import { PrismaClient } from '@prisma/client';
import { 
  logger,
  Memory,
  MemoryType,
  StoreMemoryOptions,
  RetrieveMemoryOptions,
  RetrievedMemory,
  MemoryStats,
} from '@axiom/shared-layer';
import { EmbeddingService } from './EmbeddingService';

/**
 * MemoryService provides context storage and retrieval using vector embeddings
 * 
 * Features:
 * - Store memories with automatic embedding generation
 * - Vector similarity search using pgvector
 * - Memory type filtering
 * - Recency weighting
 * - Automatic memory pruning
 * - Session-based isolation
 */
export class MemoryService {
  private embeddingService: EmbeddingService;
  private maxMemoriesPerProject: number = 1000;
  private defaultTopK: number = 5;

  constructor(
    private prisma: PrismaClient,
    private geminiApiKey: string
  ) {
    this.embeddingService = new EmbeddingService(geminiApiKey);
    logger.info('MemoryService initialized', {
      maxMemoriesPerProject: this.maxMemoriesPerProject,
      defaultTopK: this.defaultTopK,
    });
  }

  /**
   * Store a new memory with automatic embedding generation
   */
  async storeMemory(options: StoreMemoryOptions): Promise<Memory> {
    const { projectId, type, content, metadata } = options;

    logger.info('Storing memory', {
      projectId,
      type,
      contentLength: content.length,
    });

    try {
      // Try to generate embedding for content
      let embedding: number[] | null = null;
      try {
        embedding = await this.embeddingService.generateEmbedding(content);
      } catch (embeddingError: any) {
        // If embedding fails due to quota/API issues, log warning but continue WITHOUT embedding
        if (embeddingError.message?.includes('429') || 
            embeddingError.message?.includes('quota') || 
            embeddingError.message?.includes('RESOURCE_EXHAUSTED')) {
          logger.warn('⚠️ Embedding API unavailable, storing memory WITHOUT vector embedding', {
            projectId,
            type,
            reason: 'API quota exceeded',
          });
        } else {
          // For other errors, also continue but log more details
          logger.warn('⚠️ Embedding generation failed, storing memory WITHOUT vector embedding', {
            projectId,
            type,
            error: embeddingError.message,
          });
        }
      }

      // Store in database - use zero vector if embedding failed
      const finalEmbedding = embedding || new Array(768).fill(0);

      const result = await this.prisma.$executeRaw`
        INSERT INTO project_memories (id, project_id, type, content, embedding, metadata, created_at)
        VALUES (
          gen_random_uuid(),
          ${projectId}::uuid,
          ${type},
          ${content},
          ${JSON.stringify(finalEmbedding)}::vector(768),
          ${JSON.stringify(metadata || {})}::jsonb,
          NOW()
        )
        RETURNING id, project_id, type, content, metadata, created_at
      `;

      // Fetch the created memory
      const memory = await this.prisma.$queryRaw<Array<{
        id: string;
        project_id: string;
        type: string;
        content: string;
        metadata: any;
        created_at: Date;
      }>>`
        SELECT id, project_id, type, content, metadata, created_at
        FROM project_memories
        WHERE project_id = ${projectId}::uuid
        ORDER BY created_at DESC
        LIMIT 1
      `;

      const createdMemory = memory[0];

      logger.info('Memory stored successfully', {
        memoryId: createdMemory.id,
        projectId,
        type,
        withEmbedding: embedding !== null,
        dimensions: finalEmbedding.length,
      });

      // Check if pruning is needed
      await this.pruneOldMemories(projectId);

      return {
        id: createdMemory.id,
        projectId: createdMemory.project_id,
        type: createdMemory.type as MemoryType,
        content: createdMemory.content,
        embedding: finalEmbedding,
        metadata: createdMemory.metadata as Record<string, any>,
        createdAt: createdMemory.created_at,
      };
    } catch (error: any) {
      logger.error(error, 'Failed to store memory', {
        projectId,
        type,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Store multiple memories in batch
   */
  async storeBatchMemories(memories: StoreMemoryOptions[]): Promise<Memory[]> {
    logger.info('Storing batch memories', { count: memories.length });

    // Generate embeddings in batch
    const texts = memories.map((m) => m.content);
    const batchResult = await this.embeddingService.generateBatchEmbeddings(texts);

    // Store all memories in database using raw SQL
    const storedMemories: Memory[] = [];

    for (let i = 0; i < memories.length; i++) {
      const memoryOption = memories[i];
      const embeddingResult = batchResult.embeddings[i];

      // Insert using raw SQL
      await this.prisma.$executeRaw`
        INSERT INTO project_memories (id, project_id, type, content, embedding, metadata, created_at)
        VALUES (
          gen_random_uuid(),
          ${memoryOption.projectId}::uuid,
          ${memoryOption.type},
          ${memoryOption.content},
          ${JSON.stringify(embeddingResult.embedding)}::vector(768),
          ${JSON.stringify(memoryOption.metadata || {})}::jsonb,
          NOW()
        )
      `;

      // Fetch the created memory
      const memory = await this.prisma.$queryRaw<Array<{
        id: string;
        project_id: string;
        type: string;
        content: string;
        metadata: any;
        created_at: Date;
      }>>`
        SELECT id, project_id, type, content, metadata, created_at
        FROM project_memories
        WHERE project_id = ${memoryOption.projectId}::uuid
        AND content = ${memoryOption.content}
        ORDER BY created_at DESC
        LIMIT 1
      `;

      const createdMemory = memory[0];

      storedMemories.push({
        id: createdMemory.id,
        projectId: createdMemory.project_id,
        type: createdMemory.type as MemoryType,
        content: createdMemory.content,
        embedding: embeddingResult.embedding,
        metadata: createdMemory.metadata as Record<string, any>,
        createdAt: createdMemory.created_at,
      });
    }

    logger.info('Batch memories stored', {
      count: storedMemories.length,
      processingTimeMs: batchResult.processingTimeMs,
    });

    return storedMemories;
  }

  /**
   * Retrieve relevant memories using vector similarity search
   */
  async retrieveRelevantMemories(
    options: RetrieveMemoryOptions
  ): Promise<RetrievedMemory[]> {
    const {
      projectId,
      query,
      types,
      topK = this.defaultTopK,
      minSimilarity = 0.5,
      recencyWeight = 0.1,
    } = options;

    logger.info('Retrieving relevant memories', {
      projectId,
      queryLength: query.length,
      types,
      topK,
    });

    try {
      // Try to generate query embedding, fallback to recency-based retrieval if fails
      let queryEmbedding: number[] | null = null;
      try {
        queryEmbedding = await this.embeddingService.generateEmbedding(query);
      } catch (embeddingError: any) {
        logger.warn('⚠️ Embedding API unavailable, falling back to recency-based retrieval', {
          projectId,
          reason: embeddingError.message?.includes('429') ? 'API quota exceeded' : 'Embedding failed',
        });
      }

      // If embedding failed, use simple recency-based retrieval
      if (!queryEmbedding) {
        return await this.retrieveByRecency(projectId, types, topK);
      }

      const queryVector = JSON.stringify(queryEmbedding);

      // Use raw SQL for vector similarity search with pgvector
      let sqlQuery = `
        SELECT 
          id,
          project_id,
          type,
          content,
          metadata,
          created_at,
          1 - (embedding <=> $1::vector(768)) as similarity
        FROM project_memories
        WHERE project_id = $2::uuid
      `;

      const params: any[] = [queryVector, projectId];

      // Add type filter if specified
      if (types && types.length > 0) {
        sqlQuery += ` AND type = ANY($3)`;
        params.push(types);
      }

      sqlQuery += `
        ORDER BY embedding <=> $1::vector(768)
        LIMIT 100
      `;

      const memories = await this.prisma.$queryRawUnsafe(
        sqlQuery,
        ...params
      ) as Array<{
        id: string;
        project_id: string;
        type: string;
        content: string;
        metadata: any;
        created_at: Date;
        similarity: number;
      }>;

      logger.debug('Fetched candidate memories', {
        count: memories.length,
        projectId,
      });

      // Calculate final scores with recency weighting
      const now = Date.now();
      const scoredMemories = memories.map((memory) => {
        const similarity = memory.similarity;

        // Apply recency weight (newer memories get slight boost)
        const ageInDays = (now - memory.created_at.getTime()) / (1000 * 60 * 60 * 24);
        const recencyBoost = Math.exp(-ageInDays * recencyWeight);
        const finalScore = similarity * (1 + recencyBoost * 0.1);

        return {
          id: memory.id,
          type: memory.type as MemoryType,
          content: memory.content,
          similarity,
          finalScore,
          metadata: memory.metadata as Record<string, any>,
          createdAt: memory.created_at,
        };
      });

      // Filter by minimum similarity and sort by final score
      const relevantMemories = scoredMemories
        .filter((m) => m.similarity >= minSimilarity)
        .sort((a, b) => b.finalScore - a.finalScore)
        .slice(0, topK)
        .map(({ finalScore, ...rest }) => rest);

      logger.info('Retrieved relevant memories', {
        count: relevantMemories.length,
        avgSimilarity: relevantMemories.length > 0
          ? relevantMemories.reduce((sum, m) => sum + m.similarity, 0) / relevantMemories.length
          : 0,
      });

      return relevantMemories;
    } catch (error: any) {
      logger.error(error, 'Failed to retrieve memories', {
        projectId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Retrieve memory by ID
   */
  async getMemoryById(memoryId: string): Promise<Memory | null> {
    // Use raw SQL to fetch memory with embedding (Prisma doesn't support Unsupported types)
    const memories = await this.prisma.$queryRaw<Array<{
      id: string;
      project_id: string;
      type: string;
      content: string;
      embedding: string;  // JSON string
      metadata: any;
      created_at: Date;
    }>>`
      SELECT id, project_id, type, content, embedding::text as embedding, metadata, created_at
      FROM project_memories
      WHERE id = ${memoryId}::uuid
    `;

    if (memories.length === 0) {
      return null;
    }

    const memory = memories[0];
    const embedding = JSON.parse(memory.embedding);

    return {
      id: memory.id,
      projectId: memory.project_id,
      type: memory.type as MemoryType,
      content: memory.content,
      embedding,
      metadata: memory.metadata as Record<string, any>,
      createdAt: memory.created_at,
    };
  }

  /**
   * Delete a memory
   */
  async deleteMemory(memoryId: string): Promise<void> {
    await this.prisma.projectMemory.delete({
      where: { id: memoryId },
    });

    logger.info('Memory deleted', { memoryId });
  }

  /**
   * Delete all memories for a project
   */
  async deleteProjectMemories(projectId: string): Promise<number> {
    const result = await this.prisma.projectMemory.deleteMany({
      where: { projectId },
    });

    logger.info('Project memories deleted', {
      projectId,
      count: result.count,
    });

    return result.count;
  }

  /**
   * Prune old memories to keep within limit
   */
  private async pruneOldMemories(projectId: string): Promise<void> {
    const count = await this.prisma.projectMemory.count({
      where: { projectId },
    });

    if (count <= this.maxMemoriesPerProject) {
      return;
    }

    // Delete oldest memories beyond limit
    const toDelete = count - this.maxMemoriesPerProject;

    const oldestMemories = await this.prisma.projectMemory.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
      take: toDelete,
      select: { id: true },
    });

    const idsToDelete = oldestMemories.map((m) => m.id);

    await this.prisma.projectMemory.deleteMany({
      where: {
        id: { in: idsToDelete },
      },
    });

    logger.info('Pruned old memories', {
      projectId,
      deletedCount: toDelete,
    });
  }

  /**
   * Get memory statistics for a project
   */
  async getMemoryStats(projectId: string): Promise<{
    total: number;
    byType: Record<string, number>;
    oldestMemory: Date | null;
    newestMemory: Date | null;
  }> {
    const memories = await this.prisma.projectMemory.findMany({
      where: { projectId },
      select: { type: true, createdAt: true },
    });

    const byType: Record<string, number> = {};
    let oldest: Date | null = null;
    let newest: Date | null = null;

    for (const memory of memories) {
      byType[memory.type] = (byType[memory.type] || 0) + 1;

      if (!oldest || memory.createdAt < oldest) {
        oldest = memory.createdAt;
      }
      if (!newest || memory.createdAt > newest) {
        newest = memory.createdAt;
      }
    }

    return {
      total: memories.length,
      byType,
      oldestMemory: oldest,
      newestMemory: newest,
    };
  }

  /**
   * Fallback retrieval method when embeddings are unavailable
   * Retrieves memories based on recency only
   */
  private async retrieveByRecency(
    projectId: string,
    types?: MemoryType[],
    topK: number = 5
  ): Promise<RetrievedMemory[]> {
    logger.info('Using recency-based retrieval (no embeddings)', {
      projectId,
      types,
      topK,
    });

    // Simple query to get most recent memories
    let sqlQuery = `
      SELECT 
        id,
        project_id,
        type,
        content,
        metadata,
        created_at,
        0.5 as similarity
      FROM project_memories
      WHERE project_id = $1::uuid
    `;

    const params: any[] = [projectId];

    // Add type filter if specified
    if (types && types.length > 0) {
      sqlQuery += ` AND type = ANY($2)`;
      params.push(types);
    }

    sqlQuery += `
      ORDER BY created_at DESC
      LIMIT $${params.length + 1}
    `;
    params.push(topK);

    const memories = await this.prisma.$queryRawUnsafe<Array<{
      id: string;
      project_id: string;
      type: string;
      content: string;
      metadata: any;
      created_at: Date;
      similarity: number;
    }>>(sqlQuery, ...params);

    logger.info('Retrieved memories by recency', {
      projectId,
      count: memories.length,
    });

    return memories.map((memory) => ({
      id: memory.id,
      projectId: memory.project_id,
      type: memory.type as MemoryType,
      content: memory.content,
      metadata: memory.metadata as Record<string, any>,
      createdAt: memory.created_at,
      similarity: 0.5, // Default similarity for recency-based retrieval
      relevanceScore: 0.5,
    }));
  }
}
