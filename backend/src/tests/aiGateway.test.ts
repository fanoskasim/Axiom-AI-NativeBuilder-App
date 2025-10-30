import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { AIGateway } from '../services/aiGateway';
import { logger, VectorEmbeddingSchema } from '@axiom/shared-layer';

describe('AIGateway Integration Tests', () => {
  let aiGateway: AIGateway;

  beforeAll(() => {
    aiGateway = new AIGateway();
  });

  afterAll(() => {
    // Cleanup if needed
  });

  describe('Gemini API Integration', () => {
    it('should generate embeddings using Gemini embedding-001 model', async () => {
      const text = 'This is a test text for embedding generation';
      
      const result = await aiGateway.generateEmbedding(text);
      
      expect(result).toBeDefined();
      expect(result.embedding).toBeInstanceOf(Array);
      expect(result.embedding.length).toBe(768); // Gemini embedding-001 dimension
      expect(result.model).toBe('embedding-001');
      expect(result.dimensions).toBe(768);
      
      // Validate with shared-layer schema
      const validated = VectorEmbeddingSchema.parse({
        id: crypto.randomUUID(),
        vector: result.embedding,
        sourceText: text,
        model: result.model,
        dimensions: result.dimensions,
        createdAt: new Date(),
      });
      
      expect(validated.vector.length).toBe(768);
    });

    it('should generate text using Gemini Pro model', async () => {
      const prompt = 'Explain what a microservice architecture is in one sentence.';
      
      const result = await aiGateway.generateText(prompt);
      
      expect(result).toBeDefined();
      expect(result.text).toBeTruthy();
      expect(typeof result.text).toBe('string');
      expect(result.text.length).toBeGreaterThan(0);
      
      logger.info('Generated text sample', { text: result.text.substring(0, 100) });
    });

    it('should handle streaming text generation', async () => {
      const prompt = 'List 3 benefits of TypeScript';
      const chunks: string[] = [];
      
      await aiGateway.streamText(prompt, (chunk) => {
        chunks.push(chunk);
      });
      
      expect(chunks.length).toBeGreaterThan(0);
      const fullText = chunks.join('');
      expect(fullText.length).toBeGreaterThan(0);
      
      logger.info('Streamed text chunks', { chunkCount: chunks.length });
    });

    it('should handle vision analysis with images', async () => {
      const imageUrl = 'https://example.com/sample-diagram.png';
      const prompt = 'Describe what you see in this image';
      
      const result = await aiGateway.analyzeImage(imageUrl, prompt);
      
      expect(result).toBeDefined();
      expect(result.description).toBeTruthy();
      expect(typeof result.description).toBe('string');
    });

    it('should calculate token usage correctly', async () => {
      const text = 'This is a sample text for token counting';
      
      const tokenCount = await aiGateway.countTokens(text);
      
      expect(tokenCount).toBeGreaterThan(0);
      expect(typeof tokenCount).toBe('number');
      
      logger.info('Token count', { text, tokenCount });
    });
  });

  describe('AI Gateway Error Handling', () => {
    it('should handle API key errors gracefully', async () => {
      const gatewayWithoutKey = new AIGateway();
      // Force invalid API key
      (gatewayWithoutKey as any).gemini = null;
      
      await expect(gatewayWithoutKey.generateEmbedding('test')).rejects.toThrow();
    });

    it('should handle rate limiting errors', async () => {
      // Simulate rate limiting by making many concurrent requests
      const promises = Array(100).fill(null).map((_, i) => 
        aiGateway.generateEmbedding(`Test text ${i}`)
      );
      
      // Some requests should succeed, some may fail with rate limit
      const results = await Promise.allSettled(promises);
      const succeeded = results.filter(r => r.status === 'fulfilled').length;
      
      expect(succeeded).toBeGreaterThan(0);
      logger.info('Rate limit test results', { succeeded, total: 100 });
    });
  });

  describe('AI Gateway Performance', () => {
    it('should generate embeddings within acceptable time', async () => {
      const text = 'Performance test text for embedding generation';
      const startTime = Date.now();
      
      await aiGateway.generateEmbedding(text);
      
      const duration = Date.now() - startTime;
      expect(duration).toBeLessThan(5000); // Should complete within 5 seconds
      
      logger.info('Embedding generation performance', { duration });
    });

    it('should cache repeated embedding requests', async () => {
      const text = 'Repeated text for caching test';
      
      const startTime1 = Date.now();
      await aiGateway.generateEmbedding(text);
      const duration1 = Date.now() - startTime1;
      
      const startTime2 = Date.now();
      await aiGateway.generateEmbedding(text);
      const duration2 = Date.now() - startTime2;
      
      // Second request should be faster (cached)
      expect(duration2).toBeLessThanOrEqual(duration1);
      
      logger.info('Caching performance', { duration1, duration2 });
    });
  });
});
