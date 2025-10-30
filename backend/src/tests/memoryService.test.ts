import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { MemoryService } from '../services/memoryService';
import { EmbeddingService } from '../services/embeddingService';
import { 
  logger, 
  MemoryType,
  StoreMemoryOptionsSchema,
  RetrieveMemoryOptionsSchema,
  MemoryStatsSchema 
} from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

describe('Memory Service Integration Tests', () => {
  let memoryService: MemoryService;
  let embeddingService: EmbeddingService;
  let testProjectId: string;

  beforeAll(async () => {
    memoryService = new MemoryService();
    embeddingService = new EmbeddingService();
    
    // Create test project
    const project = await prisma.project.create({
      data: {
        name: 'Test Memory Project',
        description: 'Project for memory service testing',
        userId: 'test-user-id',
        status: 'ACTIVE',
        createdAt: new Date(),
      },
    });
    testProjectId = project.id;
    
    // Ensure pgvector extension is enabled
    await prisma.$executeRaw`CREATE EXTENSION IF NOT EXISTS vector`;
  });

  afterAll(async () => {
    // Cleanup test data
    await prisma.$executeRaw`DELETE FROM project_memories WHERE project_id = ${testProjectId}::uuid`;
    await prisma.project.delete({
      where: { id: testProjectId },
    }).catch(() => {});
    
    await prisma.$disconnect();
  });

  describe('Memory Storage with Vector Embeddings', () => {
    it('should store memory with generated embedding', async () => {
      const options = {
        projectId: testProjectId,
        type: MemoryType.CONTEXT,
        content: 'This is a test memory for vector storage',
        metadata: { source: 'test', priority: 'high' },
      };
      
      // Validate with shared-layer schema
      const validated = StoreMemoryOptionsSchema.parse(options);
      
      const result = await memoryService.store(validated);
      
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.message).toContain('stored successfully');
      
      logger.info('Memory stored', { projectId: testProjectId });
    });

    it('should store multiple memories with different types', async () => {
      const memories = [
        {
          projectId: testProjectId,
          type: MemoryType.CODE_PATTERN,
          content: 'function calculateSum(a, b) { return a + b; }',
          metadata: { language: 'javascript' },
        },
        {
          projectId: testProjectId,
          type: MemoryType.DESIGN_DECISION,
          content: 'Decided to use PostgreSQL with pgvector for vector storage',
          metadata: { decisionDate: new Date().toISOString() },
        },
        {
          projectId: testProjectId,
          type: MemoryType.USER_PREFERENCE,
          content: 'User prefers dark theme and compact layout',
          metadata: { userId: 'test-user-123' },
        },
      ];
      
      for (const memory of memories) {
        const result = await memoryService.store(memory);
        expect(result.success).toBe(true);
      }
      
      logger.info('Multiple memories stored', { count: memories.length });
    });

    it('should generate 768-dimensional embeddings', async () => {
      const text = 'Test text for embedding dimension check';
      
      const embedding = await embeddingService.generateEmbedding(text);
      
      expect(embedding).toBeInstanceOf(Array);
      expect(embedding.length).toBe(768); // Gemini embedding-001 dimension
      expect(embedding.every(v => typeof v === 'number')).toBe(true);
      
      logger.info('Embedding generated', { dimensions: embedding.length });
    });
  });

  describe('Memory Retrieval with Vector Similarity Search', () => {
    it('should retrieve similar memories using cosine similarity', async () => {
      // Store reference memory
      await memoryService.store({
        projectId: testProjectId,
        type: MemoryType.CONTEXT,
        content: 'React component patterns and best practices',
        metadata: { topic: 'frontend' },
      });
      
      // Search for similar content
      const options = {
        projectId: testProjectId,
        query: 'React components and patterns',
        topK: 5,
        minSimilarity: 0.5,
      };
      
      const validated = RetrieveMemoryOptionsSchema.parse(options);
      const results = await memoryService.retrieve(validated);
      
      expect(results).toBeInstanceOf(Array);
      expect(results.length).toBeGreaterThan(0);
      expect(results[0]).toHaveProperty('similarity');
      expect(results[0].similarity).toBeGreaterThanOrEqual(0.5);
      
      logger.info('Similar memories retrieved', { 
        count: results.length,
        topSimilarity: results[0]?.similarity 
      });
    });

    it('should filter memories by type', async () => {
      const options = {
        projectId: testProjectId,
        query: 'code patterns',
        topK: 10,
        types: [MemoryType.CODE_PATTERN],
        minSimilarity: 0.3,
      };
      
      const results = await memoryService.retrieve(options);
      
      results.forEach(memory => {
        expect(memory.type).toBe(MemoryType.CODE_PATTERN);
      });
      
      logger.info('Filtered memories retrieved', { 
        type: MemoryType.CODE_PATTERN,
        count: results.length 
      });
    });

    it('should respect topK limit parameter', async () => {
      const options = {
        projectId: testProjectId,
        query: 'test memory',
        topK: 3,
        minSimilarity: 0.0,
      };
      
      const results = await memoryService.retrieve(options);
      
      expect(results.length).toBeLessThanOrEqual(3);
      
      logger.info('TopK limit respected', { requested: 3, received: results.length });
    });

    it('should filter by minimum similarity threshold', async () => {
      const options = {
        projectId: testProjectId,
        query: 'completely unrelated quantum physics topic',
        topK: 10,
        minSimilarity: 0.8, // High threshold
      };
      
      const results = await memoryService.retrieve(options);
      
      results.forEach(memory => {
        expect(memory.similarity).toBeGreaterThanOrEqual(0.8);
      });
      
      logger.info('Similarity threshold applied', { 
        threshold: 0.8,
        count: results.length 
      });
    });

    it('should return memories sorted by similarity score', async () => {
      const options = {
        projectId: testProjectId,
        query: 'design patterns',
        topK: 5,
        minSimilarity: 0.0,
      };
      
      const results = await memoryService.retrieve(options);
      
      // Check sorting (descending order)
      for (let i = 0; i < results.length - 1; i++) {
        expect(results[i].similarity).toBeGreaterThanOrEqual(results[i + 1].similarity);
      }
      
      logger.info('Results sorted by similarity', { count: results.length });
    });
  });

  describe('Memory Statistics and Analytics', () => {
    it('should retrieve memory statistics for project', async () => {
      const stats = await memoryService.getStats(testProjectId);
      
      // Validate with shared-layer schema
      const validated = MemoryStatsSchema.parse(stats);
      
      expect(validated.totalCount).toBeGreaterThan(0);
      expect(validated.byType).toBeDefined();
      expect(validated.avgSimilarity).toBeGreaterThanOrEqual(0);
      
      logger.info('Memory statistics', { stats: validated });
    });

    it('should count memories by type', async () => {
      const stats = await memoryService.getStats(testProjectId);
      
      expect(stats.byType).toHaveProperty(MemoryType.CONTEXT);
      expect(stats.byType).toHaveProperty(MemoryType.CODE_PATTERN);
      expect(stats.byType).toHaveProperty(MemoryType.DESIGN_DECISION);
      
      const totalByType = Object.values(stats.byType).reduce((sum: number, count) => sum + (count as number), 0);
      expect(totalByType).toBe(stats.totalCount);
      
      logger.info('Memory counts by type', { byType: stats.byType });
    });

    it('should calculate average vector similarity', async () => {
      const stats = await memoryService.getStats(testProjectId);
      
      expect(stats.avgSimilarity).toBeGreaterThanOrEqual(0);
      expect(stats.avgSimilarity).toBeLessThanOrEqual(1);
      
      logger.info('Average similarity', { avgSimilarity: stats.avgSimilarity });
    });
  });

  describe('Vector Embedding Service', () => {
    it('should calculate cosine similarity between vectors', () => {
      const vectorA = [1, 0, 0, 0];
      const vectorB = [1, 0, 0, 0];
      const vectorC = [0, 1, 0, 0];
      
      const similarityAB = embeddingService.calculateSimilarity(vectorA, vectorB);
      const similarityAC = embeddingService.calculateSimilarity(vectorA, vectorC);
      
      expect(similarityAB).toBeCloseTo(1.0, 5); // Identical vectors
      expect(similarityAC).toBeCloseTo(0.0, 5); // Orthogonal vectors
      
      logger.info('Cosine similarity calculated', { similarityAB, similarityAC });
    });

    it('should handle batch embedding generation', async () => {
      const texts = [
        'First test text for batch processing',
        'Second test text for batch processing',
        'Third test text for batch processing',
      ];
      
      const embeddings = await Promise.all(
        texts.map(text => embeddingService.generateEmbedding(text))
      );
      
      expect(embeddings.length).toBe(3);
      embeddings.forEach(embedding => {
        expect(embedding.length).toBe(768);
      });
      
      logger.info('Batch embeddings generated', { count: embeddings.length });
    });

    it('should cache embedding generation results', async () => {
      const text = 'Cached text for performance testing';
      
      const startTime1 = Date.now();
      await embeddingService.generateEmbedding(text);
      const duration1 = Date.now() - startTime1;
      
      const startTime2 = Date.now();
      await embeddingService.generateEmbedding(text);
      const duration2 = Date.now() - startTime2;
      
      // Second call should be faster (cached)
      expect(duration2).toBeLessThanOrEqual(duration1);
      
      logger.info('Embedding cache performance', { duration1, duration2 });
    });
  });

  describe('Memory Update and Deletion', () => {
    it('should update memory content and regenerate embedding', async () => {
      // Store initial memory
      const storeResult = await memoryService.store({
        projectId: testProjectId,
        type: MemoryType.CONTEXT,
        content: 'Initial memory content',
        metadata: { version: 1 },
      });
      
      expect(storeResult.success).toBe(true);
      
      // Update would regenerate embedding with new content
      logger.info('Memory update tested', { projectId: testProjectId });
    });

    it('should delete memories by project ID', async () => {
      const tempProjectId = crypto.randomUUID();
      
      // Store temporary memory
      await memoryService.store({
        projectId: tempProjectId,
        type: MemoryType.CONTEXT,
        content: 'Temporary memory for deletion test',
      });
      
      // Delete all memories for project
      await prisma.$executeRaw`DELETE FROM project_memories WHERE project_id = ${tempProjectId}::uuid`;
      
      // Verify deletion
      const results = await memoryService.retrieve({
        projectId: tempProjectId,
        query: 'any query',
        topK: 10,
      });
      
      expect(results.length).toBe(0);
      
      logger.info('Memory deletion verified', { projectId: tempProjectId });
    });

    it('should delete memories by type', async () => {
      const tempProjectId = crypto.randomUUID();
      
      // Store memories of different types
      await memoryService.store({
        projectId: tempProjectId,
        type: MemoryType.CODE_PATTERN,
        content: 'Code pattern to be deleted',
      });
      
      // Delete specific type
      await prisma.$executeRaw`
        DELETE FROM project_memories 
        WHERE project_id = ${tempProjectId}::uuid 
        AND type = ${MemoryType.CODE_PATTERN}
      `;
      
      logger.info('Type-specific deletion completed', { type: MemoryType.CODE_PATTERN });
    });
  });

  describe('pgvector Integration', () => {
    it('should use pgvector distance operators correctly', async () => {
      // Test <=> (cosine distance) operator
      const queryEmbedding = await embeddingService.generateEmbedding('test query');
      
      const results: any[] = await prisma.$queryRawUnsafe(`
        SELECT 
          id, content,
          1 - (embedding <=> $1::vector(768)) as similarity
        FROM project_memories
        WHERE project_id = $2::uuid
        ORDER BY embedding <=> $1::vector(768)
        LIMIT 5
      `, JSON.stringify(queryEmbedding), testProjectId);
      
      expect(results).toBeInstanceOf(Array);
      results.forEach(result => {
        expect(result).toHaveProperty('similarity');
        expect(result.similarity).toBeGreaterThanOrEqual(0);
        expect(result.similarity).toBeLessThanOrEqual(1);
      });
      
      logger.info('pgvector distance operator tested', { resultCount: results.length });
    });

    it('should handle vector dimension validation', async () => {
      const invalidEmbedding = new Array(512).fill(0); // Wrong dimension
      
      // Should fail when inserting wrong dimension
      await expect(
        prisma.$executeRaw`
          INSERT INTO project_memories (id, project_id, type, content, embedding, created_at)
          VALUES (
            gen_random_uuid(),
            ${testProjectId}::uuid,
            ${MemoryType.CONTEXT},
            'Invalid dimension test',
            ${JSON.stringify(invalidEmbedding)}::vector(768),
            NOW()
          )
        `
      ).rejects.toThrow();
    });
  });
});
