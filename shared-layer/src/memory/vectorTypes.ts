/**
 * Vector Types - Type definitions for vector embeddings and operations
 * 
 * This module contains types for vector embeddings, similarity operations,
 * and vector database interactions.
 */

import { z } from 'zod';

/**
 * Vector embedding representation
 */
export const VectorEmbeddingSchema = z.object({
  /** Unique identifier for the embedding */
  id: z.string().uuid(),
  
  /** The vector values (768 dimensions for Gemini embedding-001) */
  vector: z.array(z.number()).length(768),
  
  /** Source text that was embedded */
  sourceText: z.string(),
  
  /** Embedding model used */
  model: z.string().default('embedding-001'),
  
  /** Dimension count */
  dimensions: z.number().int().default(768),
  
  /** Timestamp when embedding was created */
  createdAt: z.date(),
  
  /** Optional metadata */
  metadata: z.record(z.any()).optional(),
});

export type VectorEmbedding = z.infer<typeof VectorEmbeddingSchema>;

/**
 * Vector similarity search result
 */
export const VectorSearchResultSchema = z.object({
  /** ID of the matched vector */
  id: z.string().uuid(),
  
  /** Similarity score (0-1, higher is more similar) */
  similarity: z.number().min(0).max(1),
  
  /** Distance metric value (depends on metric used) */
  distance: z.number(),
  
  /** The matched vector */
  vector: z.array(z.number()),
  
  /** Source text */
  sourceText: z.string(),
  
  /** Optional metadata */
  metadata: z.record(z.any()).optional(),
});

export type VectorSearchResult = z.infer<typeof VectorSearchResultSchema>;

/**
 * Vector search options
 */
export const VectorSearchOptionsSchema = z.object({
  /** Query vector */
  queryVector: z.array(z.number()).length(768),
  
  /** Number of results to return */
  topK: z.number().int().positive().default(5),
  
  /** Minimum similarity threshold (0-1) */
  minSimilarity: z.number().min(0).max(1).default(0.5),
  
  /** Distance metric to use */
  distanceMetric: z.enum(['cosine', 'euclidean', 'dot_product']).default('cosine'),
  
  /** Filter conditions */
  filters: z.record(z.any()).optional(),
  
  /** Include vectors in results */
  includeVectors: z.boolean().default(false),
  
  /** Include metadata in results */
  includeMetadata: z.boolean().default(true),
});

export type VectorSearchOptions = z.infer<typeof VectorSearchOptionsSchema>;

/**
 * Vector distance metrics
 */
export enum VectorDistanceMetric {
  /** Cosine similarity (1 - cosine distance) */
  COSINE = 'cosine',
  
  /** Euclidean distance (L2 norm) */
  EUCLIDEAN = 'euclidean',
  
  /** Dot product similarity */
  DOT_PRODUCT = 'dot_product',
  
  /** Manhattan distance (L1 norm) */
  MANHATTAN = 'manhattan',
}

export const VectorDistanceMetricSchema = z.nativeEnum(VectorDistanceMetric);

/**
 * Vector index statistics
 */
export const VectorIndexStatsSchema = z.object({
  /** Total number of vectors indexed */
  totalVectors: z.number().int().min(0),
  
  /** Index size in bytes */
  indexSizeBytes: z.number().int().min(0),
  
  /** Average query time in milliseconds */
  avgQueryTimeMs: z.number().min(0),
  
  /** Index build time in milliseconds */
  indexBuildTimeMs: z.number().min(0).optional(),
  
  /** Last updated timestamp */
  lastUpdatedAt: z.date(),
  
  /** Index type */
  indexType: z.enum(['hnsw', 'ivfflat', 'flat']),
  
  /** Index parameters */
  parameters: z.record(z.any()),
});

export type VectorIndexStats = z.infer<typeof VectorIndexStatsSchema>;

/**
 * Batch vector operation
 */
export const BatchVectorOperationSchema = z.object({
  /** Operation ID */
  operationId: z.string().uuid(),
  
  /** Operation type */
  operationType: z.enum(['insert', 'update', 'delete', 'search']),
  
  /** Vectors involved in the operation */
  vectors: z.array(VectorEmbeddingSchema),
  
  /** Batch size */
  batchSize: z.number().int().positive(),
  
  /** Status */
  status: z.enum(['pending', 'processing', 'completed', 'failed']),
  
  /** Progress (0-1) */
  progress: z.number().min(0).max(1).default(0),
  
  /** Start time */
  startedAt: z.date(),
  
  /** Completion time */
  completedAt: z.date().optional(),
  
  /** Errors */
  errors: z.array(z.string()).default([]),
});

export type BatchVectorOperation = z.infer<typeof BatchVectorOperationSchema>;

/**
 * Vector embedding request
 */
export const VectorEmbeddingRequestSchema = z.object({
  /** Text to embed */
  text: z.string().min(1),
  
  /** Model to use for embedding */
  model: z.string().default('embedding-001'),
  
  /** Truncate text if too long */
  truncate: z.boolean().default(true),
  
  /** Task type hint for the model */
  taskType: z.enum([
    'retrieval_query',
    'retrieval_document',
    'semantic_similarity',
    'classification',
    'clustering'
  ]).optional(),
  
  /** Optional metadata to associate with embedding */
  metadata: z.record(z.any()).optional(),
});

export type VectorEmbeddingRequest = z.infer<typeof VectorEmbeddingRequestSchema>;

/**
 * Vector embedding response
 */
export const VectorEmbeddingResponseSchema = z.object({
  /** The generated embedding */
  embedding: z.array(z.number()).length(768),
  
  /** Model used */
  model: z.string(),
  
  /** Dimension count */
  dimensions: z.number().int().default(768),
  
  /** Token count (if available) */
  tokenCount: z.number().int().optional(),
  
  /** Generation time in milliseconds */
  generationTimeMs: z.number().min(0),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type VectorEmbeddingResponse = z.infer<typeof VectorEmbeddingResponseSchema>;

/**
 * Vector similarity calculation utilities
 */
export interface VectorSimilarityUtils {
  /**
   * Calculate cosine similarity between two vectors
   * @param a First vector
   * @param b Second vector
   * @returns Similarity score (0-1)
   */
  cosineSimilarity(a: number[], b: number[]): number;
  
  /**
   * Calculate Euclidean distance between two vectors
   * @param a First vector
   * @param b Second vector
   * @returns Distance value
   */
  euclideanDistance(a: number[], b: number[]): number;
  
  /**
   * Calculate dot product between two vectors
   * @param a First vector
   * @param b Second vector
   * @returns Dot product value
   */
  dotProduct(a: number[], b: number[]): number;
  
  /**
   * Normalize a vector to unit length
   * @param vector Vector to normalize
   * @returns Normalized vector
   */
  normalize(vector: number[]): number[];
  
  /**
   * Calculate vector magnitude (L2 norm)
   * @param vector Input vector
   * @returns Magnitude value
   */
  magnitude(vector: number[]): number;
}

/**
 * Default vector search options
 */
export const DEFAULT_VECTOR_SEARCH_OPTIONS: Partial<VectorSearchOptions> = {
  topK: 5,
  minSimilarity: 0.5,
  distanceMetric: 'cosine',
  includeVectors: false,
  includeMetadata: true,
};

/**
 * Vector dimension constants
 */
export const VECTOR_DIMENSIONS = {
  /** Gemini embedding-001 dimension */
  GEMINI_EMBEDDING_001: 768,
  
  /** OpenAI text-embedding-ada-002 dimension */
  OPENAI_ADA_002: 1536,
  
  /** OpenAI text-embedding-3-small dimension */
  OPENAI_3_SMALL: 1536,
  
  /** OpenAI text-embedding-3-large dimension */
  OPENAI_3_LARGE: 3072,
} as const;
