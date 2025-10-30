/**
 * Memory Types Tests
 * Tests for memory-related type schemas and validation
 */

import { describe, it, expect } from '@jest/globals';
import {
  MemorySchema,
  MemoryTypeSchema,
  StoreMemoryOptionsSchema,
  RetrieveMemoryOptionsSchema,
  MemoryStatsSchema,
} from '../contracts/memoryContracts';
import {
  MemoryPersistenceConfigSchema,
  MemoryRetrievalStrategy,
  MemoryIndexConfigSchema,
  MemoryCacheConfigSchema,
  DEFAULT_MEMORY_PERSISTENCE_CONFIG,
  DEFAULT_MEMORY_INDEX_CONFIG,
  DEFAULT_MEMORY_CACHE_CONFIG,
} from '../memory/memoryTypes';
import {
  VectorEmbeddingSchema,
  VectorSearchOptionsSchema,
  VectorDistanceMetric,
  VECTOR_DIMENSIONS,
} from '../memory/vectorTypes';

describe('Memory Schema', () => {
  it('should validate a correct memory object', () => {
    const validMemory = {
      id: crypto.randomUUID(),
      projectId: crypto.randomUUID(),
      type: 'user_goal',
      content: 'Build a todo app with React',
      embedding: new Array(768).fill(0.1),
      createdAt: new Date(),
    };
    
    const result = MemorySchema.safeParse(validMemory);
    expect(result.success).toBe(true);
  });
  
  it('should reject memory with incorrect embedding dimensions', () => {
    const invalidMemory = {
      id: crypto.randomUUID(),
      projectId: crypto.randomUUID(),
      type: 'user_goal',
      content: 'Test content',
      embedding: new Array(512).fill(0.1), // Wrong dimension
      createdAt: new Date(),
    };
    
    const result = MemorySchema.safeParse(invalidMemory);
    expect(result.success).toBe(false);
  });
  
  it('should accept valid memory types', () => {
    const validTypes = [
      'user_goal',
      'code_snippet',
      'error_message',
      'architecture_decision',
      'agent_conversation',
      'test_result',
      'security_finding',
      'deployment_config',
    ];
    
    validTypes.forEach(type => {
      const result = MemoryTypeSchema.safeParse(type);
      expect(result.success).toBe(true);
    });
  });
});

describe('Store Memory Options Schema', () => {
  it('should validate correct store options', () => {
    const validOptions = {
      projectId: crypto.randomUUID(),
      type: 'code_snippet',
      content: 'function hello() { return "world"; }',
      metadata: { language: 'typescript', file: 'utils.ts' },
    };
    
    const result = StoreMemoryOptionsSchema.safeParse(validOptions);
    expect(result.success).toBe(true);
  });
  
  it('should reject empty content', () => {
    const invalidOptions = {
      projectId: crypto.randomUUID(),
      type: 'code_snippet',
      content: '', // Empty content
    };
    
    const result = StoreMemoryOptionsSchema.safeParse(invalidOptions);
    expect(result.success).toBe(false);
  });
});

describe('Retrieve Memory Options Schema', () => {
  it('should validate correct retrieve options', () => {
    const validOptions = {
      projectId: crypto.randomUUID(),
      query: 'how to implement authentication',
      topK: 10,
      types: ['code_snippet', 'architecture_decision'],
      minSimilarity: 0.7,
    };
    
    const result = RetrieveMemoryOptionsSchema.safeParse(validOptions);
    expect(result.success).toBe(true);
  });
  
  it('should use default values for optional fields', () => {
    const minimalOptions = {
      projectId: crypto.randomUUID(),
      query: 'test query',
    };
    
    const result = RetrieveMemoryOptionsSchema.safeParse(minimalOptions);
    expect(result.success).toBe(true);
    
    if (result.success) {
      expect(result.data.topK).toBe(5);
      expect(result.data.minSimilarity).toBe(0.5);
    }
  });
});

describe('Memory Persistence Config', () => {
  it('should use correct default values', () => {
    expect(DEFAULT_MEMORY_PERSISTENCE_CONFIG.maxMemoriesPerProject).toBe(1000);
    expect(DEFAULT_MEMORY_PERSISTENCE_CONFIG.autoCleanup).toBe(true);
    expect(DEFAULT_MEMORY_PERSISTENCE_CONFIG.retentionDays).toBe(90);
    expect(DEFAULT_MEMORY_PERSISTENCE_CONFIG.compressionEnabled).toBe(true);
  });
  
  it('should validate correct config', () => {
    const result = MemoryPersistenceConfigSchema.safeParse(DEFAULT_MEMORY_PERSISTENCE_CONFIG);
    expect(result.success).toBe(true);
  });
});

describe('Memory Index Config', () => {
  it('should use correct default values', () => {
    expect(DEFAULT_MEMORY_INDEX_CONFIG.indexType).toBe('hnsw');
    expect(DEFAULT_MEMORY_INDEX_CONFIG.distanceMetric).toBe('cosine');
    expect(DEFAULT_MEMORY_INDEX_CONFIG.hnswM).toBe(16);
    expect(DEFAULT_MEMORY_INDEX_CONFIG.approximateSearch).toBe(true);
  });
  
  it('should validate correct config', () => {
    const result = MemoryIndexConfigSchema.safeParse(DEFAULT_MEMORY_INDEX_CONFIG);
    expect(result.success).toBe(true);
  });
});

describe('Memory Cache Config', () => {
  it('should use correct default values', () => {
    expect(DEFAULT_MEMORY_CACHE_CONFIG.enabled).toBe(true);
    expect(DEFAULT_MEMORY_CACHE_CONFIG.ttlSeconds).toBe(3600);
    expect(DEFAULT_MEMORY_CACHE_CONFIG.maxSizeMB).toBe(100);
    expect(DEFAULT_MEMORY_CACHE_CONFIG.evictionPolicy).toBe('lru');
  });
  
  it('should validate correct config', () => {
    const result = MemoryCacheConfigSchema.safeParse(DEFAULT_MEMORY_CACHE_CONFIG);
    expect(result.success).toBe(true);
  });
});

describe('Vector Embedding Schema', () => {
  it('should validate correct vector embedding', () => {
    const validEmbedding = {
      id: crypto.randomUUID(),
      vector: new Array(768).fill(0.1),
      sourceText: 'Sample text',
      model: 'embedding-001',
      dimensions: 768,
      createdAt: new Date(),
    };
    
    const result = VectorEmbeddingSchema.safeParse(validEmbedding);
    expect(result.success).toBe(true);
  });
  
  it('should reject vector with incorrect dimensions', () => {
    const invalidEmbedding = {
      id: crypto.randomUUID(),
      vector: new Array(512).fill(0.1), // Wrong dimension
      sourceText: 'Sample text',
      model: 'embedding-001',
      dimensions: 768,
      createdAt: new Date(),
    };
    
    const result = VectorEmbeddingSchema.safeParse(invalidEmbedding);
    expect(result.success).toBe(false);
  });
});

describe('Vector Search Options', () => {
  it('should validate correct search options', () => {
    const validOptions = {
      queryVector: new Array(768).fill(0.1),
      topK: 10,
      minSimilarity: 0.7,
      distanceMetric: 'cosine' as const,
      includeVectors: false,
      includeMetadata: true,
    };
    
    const result = VectorSearchOptionsSchema.safeParse(validOptions);
    expect(result.success).toBe(true);
  });
  
  it('should use default values', () => {
    const minimalOptions = {
      queryVector: new Array(768).fill(0.1),
    };
    
    const result = VectorSearchOptionsSchema.safeParse(minimalOptions);
    expect(result.success).toBe(true);
    
    if (result.success) {
      expect(result.data.topK).toBe(5);
      expect(result.data.minSimilarity).toBe(0.5);
      expect(result.data.distanceMetric).toBe('cosine');
    }
  });
});

describe('Vector Dimensions Constants', () => {
  it('should have correct dimension values', () => {
    expect(VECTOR_DIMENSIONS.GEMINI_EMBEDDING_001).toBe(768);
    expect(VECTOR_DIMENSIONS.OPENAI_ADA_002).toBe(1536);
    expect(VECTOR_DIMENSIONS.OPENAI_3_SMALL).toBe(1536);
    expect(VECTOR_DIMENSIONS.OPENAI_3_LARGE).toBe(3072);
  });
});

describe('Memory Retrieval Strategy', () => {
  it('should have all expected strategy values', () => {
    expect(MemoryRetrievalStrategy.SEMANTIC).toBe('semantic');
    expect(MemoryRetrievalStrategy.HYBRID).toBe('hybrid');
    expect(MemoryRetrievalStrategy.TEMPORAL).toBe('temporal');
    expect(MemoryRetrievalStrategy.TYPE_FILTERED).toBe('type_filtered');
  });
});

describe('Vector Distance Metric', () => {
  it('should have all expected metric values', () => {
    expect(VectorDistanceMetric.COSINE).toBe('cosine');
    expect(VectorDistanceMetric.EUCLIDEAN).toBe('euclidean');
    expect(VectorDistanceMetric.DOT_PRODUCT).toBe('dot_product');
    expect(VectorDistanceMetric.MANHATTAN).toBe('manhattan');
  });
});
