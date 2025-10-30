/**
 * Memory Service
 * Manages project memories with vector embeddings
 * Built on shared-layer foundation
 */

import { PrismaClient } from '@prisma/client';
import { 
  logger, 
  MemoryType,
  StoreMemoryOptionsSchema,
  RetrieveMemoryOptionsSchema,
  MemoryStatsSchema
} from '@axiom/shared-layer';
import { embeddingService } from './embeddingService';

const prisma = new PrismaClient();

export class MemoryService {
  /**
   * Store memory with vector embedding
   */
  async store(options: {
    projectId: string;
    type: MemoryType;
    content: string;
    metadata?: any;
  }) {
    // Validate using shared-layer schema
    const validated = StoreMemoryOptionsSchema.parse(options);
    
    logger.info('Storing memory', { projectId: validated.projectId, type: validated.type });
    
    try {
      // Generate embedding
      const embedding = await embeddingService.generateEmbedding(validated.content);
      
      // Store in database using raw SQL (pgvector)
      const result = await prisma.$executeRaw`
        INSERT INTO project_memories (id, project_id, type, content, embedding, metadata, created_at)
        VALUES (
          gen_random_uuid(),
          ${validated.projectId}::uuid,
          ${validated.type},
          ${validated.content},
          ${JSON.stringify(embedding)}::vector(768),
          ${JSON.stringify(validated.metadata || {})}::jsonb,
          NOW()
        )
      `;
      
      return {
        success: true,
        message: 'Memory stored successfully',
      };
    } catch (error) {
      logger.error('Failed to store memory', { error });
      throw error;
    }
  }
  
  /**
   * Retrieve relevant memories using vector similarity
   */
  async retrieve(options: {
    projectId: string;
    query: string;
    topK?: number;
    types?: MemoryType[];
    minSimilarity?: number;
  }) {
    const validated = RetrieveMemoryOptionsSchema.parse(options);
    
    logger.info('Retrieving memories', { projectId: validated.projectId });
    
    try {
      // Generate query embedding
      const queryEmbedding = await embeddingService.generateEmbedding(validated.query);
      
      // Build SQL query with vector similarity
      const sqlQuery = `
        SELECT 
          id, project_id, type, content, metadata, created_at,
          1 - (embedding <=> $1::vector(768)) as similarity
        FROM project_memories
        WHERE project_id = $2::uuid
        ${validated.types ? `AND type = ANY($3::text[])` : ''}
        ORDER BY embedding <=> $1::vector(768)
        LIMIT ${validated.topK || 5}
      `;
      
      const params = validated.types 
        ? [JSON.stringify(queryEmbedding), validated.projectId, validated.types]
        : [JSON.stringify(queryEmbedding), validated.projectId];
      
      const memories: any[] = await prisma.$queryRawUnsafe(sqlQuery, ...params);
      
      // Filter by similarity threshold
      const filtered = memories.filter(m => m.similarity >= (validated.minSimilarity || 0.5));
      
      return filtered;
    } catch (error) {
      logger.error('Failed to retrieve memories', { error });
      throw error;
    }
  }
  
  /**
   * Get memory statistics for a project
   */
  async getStats(projectId: string) {
    const count = await prisma.projectMemory.count({ where: { projectId } });
    
    const byType = await prisma.projectMemory.groupBy({
      by: ['type'],
      where: { projectId },
      _count: true,
    });
    
    return MemoryStatsSchema.parse({
      totalMemories: count,
      memoriesByType: Object.fromEntries(
        byType.map((item: any) => [item.type, item._count])
      ),
      oldestMemory: new Date(),
      newestMemory: new Date(),
    });
  }
  
  /**
   * Enrich context with relevant memories
   */
  async enrichContext(options: {
    projectId: string;
    query: string;
    contextTypes?: string[];
  }) {
    const memories = await this.retrieve({
      projectId: options.projectId,
      query: options.query,
      topK: 5,
    });
    
    return {
      query: options.query,
      memories: memories.map(m => ({
        type: m.type,
        content: m.content,
        similarity: m.similarity,
      })),
      enrichedAt: new Date(),
    };
  }
  
  /**
   * Delete all memories for a project
   */
  async deleteProjectMemories(projectId: string) {
    await prisma.projectMemory.deleteMany({ where: { projectId } });
    logger.info('Project memories deleted', { projectId });
  }
}
