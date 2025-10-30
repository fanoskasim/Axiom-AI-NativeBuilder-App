/**
 * Memory Configuration
 * Configuration and initialization for memory services
 */

import {
  MemoryConfigSchema,
  DEFAULT_MEMORY_CONFIG,
  MemoryConfig,
} from '@axiom/shared-layer';

/**
 * Load memory configuration from environment variables
 */
export function loadMemoryConfig(): MemoryConfig {
  const config = {
    // Embedding settings
    embeddingModel: process.env.EMBEDDING_MODEL || DEFAULT_MEMORY_CONFIG.embeddingModel,
    embeddingDimensions: parseInt(
      process.env.EMBEDDING_DIMENSIONS || String(DEFAULT_MEMORY_CONFIG.embeddingDimensions),
      10
    ),
    embeddingBatchSize: parseInt(
      process.env.EMBEDDING_BATCH_SIZE || String(DEFAULT_MEMORY_CONFIG.embeddingBatchSize),
      10
    ),
    
    // Memory limits
    maxMemoriesPerProject: parseInt(
      process.env.MAX_MEMORIES_PER_PROJECT || String(DEFAULT_MEMORY_CONFIG.maxMemoriesPerProject),
      10
    ),
    
    // Caching
    cacheEnabled: process.env.ENABLE_MEMORY_CACHING !== 'false',
    cacheMaxSize: parseInt(
      process.env.CACHE_MAX_SIZE || String(DEFAULT_MEMORY_CONFIG.cacheMaxSize),
      10
    ),
    cacheTTL: parseInt(
      process.env.CACHE_TTL || String(DEFAULT_MEMORY_CONFIG.cacheTTL),
      10
    ),
    
    // Pruning
    pruneOldMemories: process.env.PRUNE_OLD_MEMORIES !== 'false',
    pruneThreshold: parseInt(
      process.env.PRUNE_THRESHOLD || String(DEFAULT_MEMORY_CONFIG.pruneThreshold),
      10
    ),
    
    // Retrieval settings
    defaultTopK: parseInt(
      process.env.DEFAULT_TOP_K || String(DEFAULT_MEMORY_CONFIG.defaultTopK),
      10
    ),
    minSimilarity: parseFloat(
      process.env.MIN_SIMILARITY || String(DEFAULT_MEMORY_CONFIG.minSimilarity)
    ),
    recencyWeight: parseFloat(
      process.env.RECENCY_WEIGHT || String(DEFAULT_MEMORY_CONFIG.recencyWeight)
    ),
    
    // Vector search
    vectorSearchAlgorithm: (process.env.VECTOR_SEARCH_ALGORITHM || DEFAULT_MEMORY_CONFIG.vectorSearchAlgorithm) as 'cosine' | 'euclidean' | 'dotProduct',
    vectorIndexType: (process.env.VECTOR_INDEX_TYPE || DEFAULT_MEMORY_CONFIG.vectorIndexType) as 'ivfflat' | 'hnsw',
  };
  
  // Validate configuration
  const validatedConfig = MemoryConfigSchema.parse(config);
  
  return validatedConfig;
}

/**
 * Memory service initialization options
 */
export interface MemoryServiceOptions {
  /** Gemini API key for embeddings */
  geminiApiKey: string;
  
  /** Memory configuration */
  config?: MemoryConfig;
  
  /** Enable debug logging */
  debug?: boolean;
}

/**
 * Get memory configuration with overrides
 */
export function getMemoryConfig(overrides?: Partial<MemoryConfig>): MemoryConfig {
  const baseConfig = loadMemoryConfig();
  
  if (!overrides) {
    return baseConfig;
  }
  
  // Merge with overrides
  const mergedConfig = {
    ...baseConfig,
    ...overrides,
  };
  
  // Validate merged configuration
  return MemoryConfigSchema.parse(mergedConfig);
}

/**
 * Validate memory configuration
 */
export function validateMemoryConfig(config: unknown): MemoryConfig {
  return MemoryConfigSchema.parse(config);
}

/**
 * Export default memory configuration
 */
export { DEFAULT_MEMORY_CONFIG };
