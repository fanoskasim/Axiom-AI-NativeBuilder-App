/**
 * Embedding Service
 * Generates vector embeddings for text using AI Gateway
 * Built on shared-layer foundation
 */

import { logger, VectorEmbeddingSchema } from '@axiom/shared-layer';
import { aiGateway } from './aiGateway';

export class EmbeddingService {
  /**
   * Generate single embedding
   */
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      logger.debug('Generating embedding', { textLength: text.length });
      
      const result = await aiGateway.generateEmbedding(text);
      
      // Validate using shared-layer schema
      const validated = VectorEmbeddingSchema.parse({
        id: crypto.randomUUID(),
        vector: result.embedding,
        sourceText: text,
        model: result.model,
        dimensions: result.dimensions,
        createdAt: new Date(),
      });
      
      return validated.vector;
    } catch (error) {
      logger.error('Embedding generation failed', { error });
      throw error;
    }
  }
  
  /**
   * Generate batch embeddings
   */
  async generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
    logger.info('Generating batch embeddings', { count: texts.length });
    
    const results = await aiGateway.generateBatchEmbeddings(texts);
    return results.map(r => r.embedding);
  }
  
  /**
   * Calculate cosine similarity between two vectors
   */
  calculateSimilarity(vectorA: number[], vectorB: number[]): number {
    if (vectorA.length !== vectorB.length) {
      throw new Error('Vectors must have same dimensions');
    }
    
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    
    for (let i = 0; i < vectorA.length; i++) {
      dotProduct += vectorA[i] * vectorB[i];
      normA += vectorA[i] * vectorA[i];
      normB += vectorB[i] * vectorB[i];
    }
    
    return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
  }
}

export const embeddingService = new EmbeddingService();
