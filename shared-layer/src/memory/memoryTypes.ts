/**
 * Memory Types - Core type definitions for memory system
 * 
 * This module contains shared type definitions for the memory system,
 * including persistence, retrieval, and context enrichment.
 */

import { z } from 'zod';

/**
 * Memory persistence layer configuration
 */
export const MemoryPersistenceConfigSchema = z.object({
  /** Maximum number of memories to store per project */
  maxMemoriesPerProject: z.number().int().positive().default(1000),
  
  /** Auto-cleanup threshold (remove old memories when limit reached) */
  autoCleanup: z.boolean().default(true),
  
  /** Days to retain memories before cleanup */
  retentionDays: z.number().int().positive().default(90),
  
  /** Enable memory compression for older entries */
  compressionEnabled: z.boolean().default(true),
  
  /** Compression threshold in days (compress memories older than this) */
  compressionThresholdDays: z.number().int().positive().default(30),
});

export type MemoryPersistenceConfig = z.infer<typeof MemoryPersistenceConfigSchema>;

/**
 * Memory retrieval strategy
 */
export enum MemoryRetrievalStrategy {
  /** Pure semantic similarity (vector distance only) */
  SEMANTIC = 'semantic',
  
  /** Hybrid: semantic + recency weight */
  HYBRID = 'hybrid',
  
  /** Temporal: prioritize recent memories */
  TEMPORAL = 'temporal',
  
  /** Type-filtered: filter by memory type first, then semantic */
  TYPE_FILTERED = 'type_filtered',
}

export const MemoryRetrievalStrategySchema = z.nativeEnum(MemoryRetrievalStrategy);

/**
 * Memory indexing configuration
 */
export const MemoryIndexConfigSchema = z.object({
  /** Vector index type (HNSW, IVFFlat, etc.) */
  indexType: z.enum(['hnsw', 'ivfflat', 'flat']).default('hnsw'),
  
  /** Distance metric for vector similarity */
  distanceMetric: z.enum(['cosine', 'euclidean', 'dot_product']).default('cosine'),
  
  /** HNSW specific: M parameter (max connections per node) */
  hnswM: z.number().int().positive().default(16),
  
  /** HNSW specific: ef_construction parameter */
  hnswEfConstruction: z.number().int().positive().default(64),
  
  /** HNSW specific: ef_search parameter */
  hnswEfSearch: z.number().int().positive().default(40),
  
  /** Enable approximate nearest neighbor search */
  approximateSearch: z.boolean().default(true),
});

export type MemoryIndexConfig = z.infer<typeof MemoryIndexConfigSchema>;

/**
 * Memory statistics and analytics
 */
export const MemoryAnalyticsSchema = z.object({
  /** Total memories stored */
  totalMemories: z.number().int().min(0),
  
  /** Memories by type breakdown */
  memoriesByType: z.record(z.string(), z.number().int().min(0)),
  
  /** Average retrieval time in milliseconds */
  avgRetrievalTimeMs: z.number().min(0),
  
  /** Average similarity score for retrieved memories */
  avgSimilarityScore: z.number().min(0).max(1),
  
  /** Cache hit rate (0-1) */
  cacheHitRate: z.number().min(0).max(1),
  
  /** Storage size in bytes */
  storageSizeBytes: z.number().int().min(0),
  
  /** Last cleanup timestamp */
  lastCleanupAt: z.date().optional(),
  
  /** Last indexing timestamp */
  lastIndexingAt: z.date().optional(),
});

export type MemoryAnalytics = z.infer<typeof MemoryAnalyticsSchema>;

/**
 * Memory batch operation
 */
export const MemoryBatchOperationSchema = z.object({
  /** Operation ID for tracking */
  operationId: z.string().uuid(),
  
  /** Batch size */
  batchSize: z.number().int().positive(),
  
  /** Operation type */
  operationType: z.enum(['store', 'retrieve', 'delete', 'update']),
  
  /** Start time */
  startedAt: z.date(),
  
  /** End time */
  completedAt: z.date().optional(),
  
  /** Success count */
  successCount: z.number().int().min(0).default(0),
  
  /** Failure count */
  failureCount: z.number().int().min(0).default(0),
  
  /** Errors encountered */
  errors: z.array(z.string()).default([]),
});

export type MemoryBatchOperation = z.infer<typeof MemoryBatchOperationSchema>;

/**
 * Memory cache configuration
 */
export const MemoryCacheConfigSchema = z.object({
  /** Enable memory caching */
  enabled: z.boolean().default(true),
  
  /** Cache TTL in seconds */
  ttlSeconds: z.number().int().positive().default(3600),
  
  /** Max cache size in MB */
  maxSizeMB: z.number().positive().default(100),
  
  /** Cache eviction policy */
  evictionPolicy: z.enum(['lru', 'lfu', 'fifo']).default('lru'),
  
  /** Warm cache on startup */
  warmOnStartup: z.boolean().default(false),
});

export type MemoryCacheConfig = z.infer<typeof MemoryCacheConfigSchema>;

/**
 * Default configurations
 */
export const DEFAULT_MEMORY_PERSISTENCE_CONFIG: MemoryPersistenceConfig = {
  maxMemoriesPerProject: 1000,
  autoCleanup: true,
  retentionDays: 90,
  compressionEnabled: true,
  compressionThresholdDays: 30,
};

export const DEFAULT_MEMORY_INDEX_CONFIG: MemoryIndexConfig = {
  indexType: 'hnsw',
  distanceMetric: 'cosine',
  hnswM: 16,
  hnswEfConstruction: 64,
  hnswEfSearch: 40,
  approximateSearch: true,
};

export const DEFAULT_MEMORY_CACHE_CONFIG: MemoryCacheConfig = {
  enabled: true,
  ttlSeconds: 3600,
  maxSizeMB: 100,
  evictionPolicy: 'lru',
  warmOnStartup: false,
};
