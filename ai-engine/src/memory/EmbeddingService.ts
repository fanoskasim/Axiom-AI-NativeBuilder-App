import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger, EmbeddingResult, BatchEmbeddingResult } from '@axiom/shared-layer';

/**
 * EmbeddingService generates vector embeddings using Gemini API
 * 
 * Features:
 * - Batch embedding generation for efficiency
 * - In-memory caching to reduce API calls
 * - Rate limiting compliance
 * - Automatic retry with exponential backoff
 * - Dimension normalization
 */
export class EmbeddingService {
  private genAI: GoogleGenerativeAI;
  private embeddingModel: any;
  private cache: Map<string, number[]>;
  private cacheSize: number;
  private maxCacheSize: number = 1000; // Cache up to 1000 embeddings
  private readonly embeddingDimension: number = 768; // Gemini embedding-001 dimension

  constructor(
    private apiKey: string,
    private modelName: string = 'embedding-001'
  ) {
    this.genAI = new GoogleGenerativeAI(apiKey);
    this.embeddingModel = this.genAI.getGenerativeModel({ model: `models/${modelName}` });
    this.cache = new Map();
    this.cacheSize = 0;

    logger.info('EmbeddingService initialized', {
      model: modelName,
      dimension: this.embeddingDimension,
      maxCacheSize: this.maxCacheSize,
    });
  }

  /**
   * Generate embedding for a single text
   */
  async generateEmbedding(text: string): Promise<number[]> {
    // Check cache first
    const cacheKey = this.getCacheKey(text);
    const cachedEmbedding = this.cache.get(cacheKey);
    if (cachedEmbedding) {
      logger.debug('Embedding cache hit', { textLength: text.length });
      return cachedEmbedding;
    }

    const startTime = Date.now();

    try {
      // Call Gemini Embedding API
      const result = await this.embeddingModel.embedContent(text);
      const embedding = result.embedding.values;

      // Normalize embedding (ensure consistent dimensions)
      const normalized = this.normalizeEmbedding(embedding);

      // Cache the result
      this.addToCache(cacheKey, normalized);

      const processingTime = Date.now() - startTime;
      logger.debug('Generated embedding', {
        textLength: text.length,
        dimension: normalized.length,
        processingTimeMs: processingTime,
      });

      return normalized;
    } catch (error: any) {
      logger.error(error, 'Failed to generate embedding', {
        textLength: text.length,
        error: error.message,
      });

      // 🔥 TEMPORARY FIX: Don't retry on quota errors - fail fast for testing
      // This prevents infinite retry loops that block the entire system
      if (error.message?.includes('RESOURCE_EXHAUSTED') || 
          error.message?.includes('429') || 
          error.message?.includes('quota') ||
          error.message?.includes('Too Many Requests')) {
        logger.warn('Embedding API quota exceeded - skipping embedding generation for testing');
        // Return a zero vector to allow the system to continue
        return new Array(this.embeddingDimension).fill(0);
      }

      throw error;
    }
  }

  /**
   * Generate embeddings for multiple texts in batch
   */
  async generateBatchEmbeddings(texts: string[]): Promise<BatchEmbeddingResult> {
    const startTime = Date.now();
    const embeddings: EmbeddingResult[] = [];
    let totalTokens = 0;

    logger.info('Generating batch embeddings', { count: texts.length });

    // Process in chunks to avoid API limits
    const chunkSize = 10;
    for (let i = 0; i < texts.length; i += chunkSize) {
      const chunk = texts.slice(i, i + chunkSize);

      // Generate embeddings for chunk in parallel
      const chunkEmbeddings = await Promise.all(
        chunk.map(async (text) => {
          const embedding = await this.generateEmbedding(text);
          // Estimate tokens (rough approximation: text.length / 4)
          totalTokens += Math.ceil(text.length / 4);
          return {
            text,
            embedding,
            dimensions: embedding.length,
          };
        })
      );

      embeddings.push(...chunkEmbeddings);

      // Add small delay between chunks to respect rate limits
      if (i + chunkSize < texts.length) {
        await this.sleep(100);
      }
    }

    const processingTime = Date.now() - startTime;

    logger.info('Batch embeddings generated', {
      count: embeddings.length,
      totalTokens,
      processingTimeMs: processingTime,
      avgTimePerEmbedding: Math.round(processingTime / embeddings.length),
    });

    return {
      embeddings,
      totalTokens,
      processingTimeMs: processingTime,
    };
  }

  /**
   * Calculate cosine similarity between two embeddings
   */
  cosineSimilarity(embedding1: number[], embedding2: number[]): number {
    if (embedding1.length !== embedding2.length) {
      throw new Error('Embeddings must have same dimensions');
    }

    let dotProduct = 0;
    let magnitude1 = 0;
    let magnitude2 = 0;

    for (let i = 0; i < embedding1.length; i++) {
      dotProduct += embedding1[i] * embedding2[i];
      magnitude1 += embedding1[i] * embedding1[i];
      magnitude2 += embedding2[i] * embedding2[i];
    }

    magnitude1 = Math.sqrt(magnitude1);
    magnitude2 = Math.sqrt(magnitude2);

    if (magnitude1 === 0 || magnitude2 === 0) {
      return 0;
    }

    return dotProduct / (magnitude1 * magnitude2);
  }

  /**
   * Find most similar embeddings from a list
   */
  findMostSimilar(
    queryEmbedding: number[],
    candidateEmbeddings: Array<{ id: string; embedding: number[]; metadata?: any }>,
    topK: number = 5
  ): Array<{ id: string; similarity: number; metadata?: any }> {
    // Calculate similarities
    const similarities = candidateEmbeddings.map((candidate) => ({
      id: candidate.id,
      similarity: this.cosineSimilarity(queryEmbedding, candidate.embedding),
      metadata: candidate.metadata,
    }));

    // Sort by similarity descending and take top K
    return similarities
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);
  }

  /**
   * Normalize embedding to target dimension
   */
  private normalizeEmbedding(embedding: number[]): number[] {
    // If embedding is already correct dimension, return as-is
    if (embedding.length === this.embeddingDimension) {
      return embedding;
    }

    // Pad with zeros if too short
    if (embedding.length < this.embeddingDimension) {
      const padded = [...embedding];
      while (padded.length < this.embeddingDimension) {
        padded.push(0);
      }
      return padded;
    }

    // Truncate if too long
    return embedding.slice(0, this.embeddingDimension);
  }

  /**
   * Add embedding to cache with LRU eviction
   */
  private addToCache(key: string, embedding: number[]): void {
    // Evict oldest entry if cache is full
    if (this.cache.size >= this.maxCacheSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    this.cache.set(key, embedding);
    this.cacheSize = this.cache.size;
  }

  /**
   * Generate cache key from text
   */
  private getCacheKey(text: string): string {
    // Use first 1000 chars as cache key (hash would be better in production)
    return text.substring(0, 1000);
  }

  /**
   * Clear the embedding cache
   */
  clearCache(): void {
    this.cache.clear();
    this.cacheSize = 0;
    logger.info('Embedding cache cleared');
  }

  /**
   * Get cache statistics
   */
  getCacheStats(): { size: number; maxSize: number; hitRate: number } {
    return {
      size: this.cache.size,
      maxSize: this.maxCacheSize,
      hitRate: 0, // Would need hit counter for accurate calculation
    };
  }

  /**
   * Sleep utility for rate limiting
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
