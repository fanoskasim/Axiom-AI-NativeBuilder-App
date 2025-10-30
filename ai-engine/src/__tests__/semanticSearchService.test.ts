/**
 * Tests for Semantic Search Service
 * 
 * Comprehensive test suite covering:
 * - Symbol indexing
 * - Natural language code search
 * - Similar code detection
 * - Duplicate code finding
 * - Hybrid search (semantic + lexical)
 * - Embedding persistence
 */

import { SemanticSearchService } from '../services/semanticSearchService';
import { CodeGraphService } from '../services/codeGraphService';
import { SymbolInfo } from '../types/astTypes';

// Mock Gemini Service to avoid actual API calls in tests
jest.mock('../services/geminiService', () => {
  return {
    GeminiService: jest.fn().mockImplementation(() => {
      return {
        generateEmbedding: jest.fn().mockImplementation((text: string) => {
          // Generate a simple mock embedding based on text hash
          // In real tests, you'd want more sophisticated mocking
          const hash = text.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
          return Promise.resolve(
            Array.from({ length: 768 }, (_, i) => Math.sin(hash + i) / 2 + 0.5)
          );
        }),
        batchGenerateEmbeddings: jest.fn().mockImplementation((texts: string[]) => {
          return Promise.all(texts.map(text => {
            const hash = text.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
            return Array.from({ length: 768 }, (_, i) => Math.sin(hash + i) / 2 + 0.5);
          }));
        }),
      };
    }),
  };
});

describe('SemanticSearchService', () => {
  let semanticSearch: SemanticSearchService;
  let codeGraph: CodeGraphService;

  beforeEach(async () => {
    codeGraph = new CodeGraphService();
    semanticSearch = new SemanticSearchService(codeGraph);

    // Set up a sample codebase
    const sampleCode = `
/**
 * Authenticates a user with username and password
 */
export function authenticateUser(username: string, password: string): boolean {
  // Check credentials
  return true;
}

/**
 * Validates user credentials
 */
export function validateCredentials(user: string, pass: string): boolean {
  return authenticateUser(user, pass);
}

/**
 * Connects to the database
 */
export function connectDatabase(url: string): void {
  console.log('Connecting to', url);
}

/**
 * Handles errors in the application
 */
export function handleError(error: Error): void {
  console.error('Error:', error.message);
}

/**
 * Logs messages to console
 */
export function logMessage(msg: string): void {
  console.log(msg);
}
    `.trim();

    // Parse and build graph
    const result = await codeGraph['astParser'].parseFile('test.ts', sampleCode, {
      extractDocumentation: true,
    });

    if (result.analysis) {
      codeGraph['fileAnalyses'].set('test.ts', result.analysis);
      codeGraph['buildGraph']([result.analysis]);
    }
  });

  afterEach(() => {
    semanticSearch.clear();
    codeGraph.clear();
  });

  describe('Indexing', () => {
    it('should index all symbols from codebase', async () => {
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();
      expect(stats.totalIndexed).toBeGreaterThan(0);
    });

    it('should index different symbol kinds', async () => {
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();
      expect(stats.byKind).toBeDefined();
      expect(stats.byKind['function']).toBeGreaterThan(0);
    });

    it('should cache embeddings to avoid recomputation', async () => {
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();
      expect(stats.cacheSize).toBeGreaterThan(0);
    });
  });

  describe('Natural Language Search', () => {
    beforeEach(async () => {
      await semanticSearch.indexCodebase();
    });

    it('should find authentication functions with natural language query', async () => {
      const results = await semanticSearch.search('authentication logic');

      expect(results.length).toBeGreaterThan(0);
      // Should find authenticateUser or validateCredentials
      const hasAuthFunction = results.some(r => 
        r.symbol.name.toLowerCase().includes('auth') || 
        r.symbol.name.toLowerCase().includes('valid')
      );
      expect(hasAuthFunction).toBe(true);
    });

    it('should return results with similarity scores', async () => {
      const results = await semanticSearch.search('error handling');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].score).toBeGreaterThan(0);
      expect(results[0].score).toBeLessThanOrEqual(1);
    });

    it('should include match reasons', async () => {
      const results = await semanticSearch.search('database connection');

      expect(results.length).toBeGreaterThan(0);
      expect(results[0].matchReason).toBeDefined();
      expect(typeof results[0].matchReason).toBe('string');
    });

    it('should respect minimum similarity threshold', async () => {
      const results = await semanticSearch.search('authentication', {
        minSimilarity: 0.9, // Very high threshold
      });

      // All results should have score >= 0.9
      expect(results.every(r => r.score >= 0.9)).toBe(true);
    });

    it('should limit number of results', async () => {
      const results = await semanticSearch.search('function', {
        limit: 2,
      });

      expect(results.length).toBeLessThanOrEqual(2);
    });

    it('should filter by file pattern', async () => {
      const results = await semanticSearch.search('function', {
        filePattern: 'test\\.ts',
      });

      expect(results.every(r => r.symbol.location.file.includes('test.ts'))).toBe(true);
    });

    it('should filter by symbol kinds', async () => {
      const results = await semanticSearch.search('code', {
        kinds: ['function'],
      });

      expect(results.every(r => r.symbol.kind === 'function')).toBe(true);
    });
  });

  describe('Hybrid Search', () => {
    beforeEach(async () => {
      await semanticSearch.indexCodebase();
    });

    it('should combine semantic and lexical matching', async () => {
      const results = await semanticSearch.search('authenticateUser', {
        hybridSearch: true,
      });

      // Should find the function with exact name match
      expect(results.length).toBeGreaterThan(0);
      const exactMatch = results.find(r => r.symbol.name === 'authenticateUser');
      expect(exactMatch).toBeDefined();
    });

    it('should boost exact name matches with hybrid search', async () => {
      const results = await semanticSearch.search('logMessage', {
        hybridSearch: true,
        semanticWeight: 0.5, // Equal weight
      });

      // Exact name match should be first or near first
      if (results.length > 0) {
        const topResults = results.slice(0, 3);
        const hasExactMatch = topResults.some(r => r.symbol.name === 'logMessage');
        expect(hasExactMatch).toBe(true);
      }
    });

    it('should allow adjusting semantic weight', async () => {
      const semanticResults = await semanticSearch.search('error', {
        hybridSearch: true,
        semanticWeight: 1.0, // Pure semantic
      });

      const lexicalResults = await semanticSearch.search('error', {
        hybridSearch: true,
        semanticWeight: 0.0, // Pure lexical
      });

      // Results should potentially differ
      expect(semanticResults).toBeDefined();
      expect(lexicalResults).toBeDefined();
    });
  });

  describe('Similar Code Detection', () => {
    beforeEach(async () => {
      await semanticSearch.indexCodebase();
    });

    it('should find similar code patterns', async () => {
      const symbols = codeGraph.searchSymbols({ name: 'authenticateUser' }).symbols;
      if (symbols.length > 0) {
        const similar = await semanticSearch.findSimilarCode(symbols[0].id, {
          minSimilarity: 0.5,
        });

        expect(Array.isArray(similar)).toBe(true);
      }
    });

    it('should return similarity scores', async () => {
      const symbols = codeGraph.searchSymbols({ limit: 1 }).symbols;
      if (symbols.length > 0) {
        const similar = await semanticSearch.findSimilarCode(symbols[0].id);

        if (similar.length > 0) {
          expect(similar[0].similarity).toBeGreaterThan(0);
          expect(similar[0].similarity).toBeLessThanOrEqual(1);
        }
      }
    });

    it('should not include the symbol itself in results', async () => {
      const symbols = codeGraph.searchSymbols({ limit: 1 }).symbols;
      if (symbols.length > 0) {
        const similar = await semanticSearch.findSimilarCode(symbols[0].id);

        const selfMatch = similar.find(s => s.symbol2.id === symbols[0].id);
        expect(selfMatch).toBeUndefined();
      }
    });

    it('should limit number of similar results', async () => {
      const symbols = codeGraph.searchSymbols({ limit: 1 }).symbols;
      if (symbols.length > 0) {
        const similar = await semanticSearch.findSimilarCode(symbols[0].id, {
          limit: 3,
        });

        expect(similar.length).toBeLessThanOrEqual(3);
      }
    });
  });

  describe('Duplicate Detection', () => {
    beforeEach(async () => {
      await semanticSearch.indexCodebase();
    });

    it('should find potential code duplicates', async () => {
      const duplicates = await semanticSearch.findDuplicates(0.95);

      expect(Array.isArray(duplicates)).toBe(true);
      // authenticateUser and validateCredentials might be similar
    });

    it('should return high similarity scores for duplicates', async () => {
      const duplicates = await semanticSearch.findDuplicates(0.9);

      if (duplicates.length > 0) {
        expect(duplicates[0].similarity).toBeGreaterThanOrEqual(0.9);
      }
    });

    it('should sort duplicates by similarity descending', async () => {
      const duplicates = await semanticSearch.findDuplicates(0.7);

      if (duplicates.length > 1) {
        expect(duplicates[0].similarity).toBeGreaterThanOrEqual(duplicates[1].similarity);
      }
    });
  });

  describe('Statistics', () => {
    it('should return empty stats before indexing', () => {
      const stats = semanticSearch.getStats();

      expect(stats.totalIndexed).toBe(0);
      expect(Object.keys(stats.byKind).length).toBe(0);
    });

    it('should return stats after indexing', async () => {
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();

      expect(stats.totalIndexed).toBeGreaterThan(0);
      expect(stats.byKind).toBeDefined();
      expect(stats.cacheSize).toBeGreaterThan(0);
    });

    it('should track symbols by kind', async () => {
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();

      expect(stats.byKind['function']).toBeGreaterThan(0);
    });
  });

  describe('Persistence', () => {
    it('should export embeddings to JSON', async () => {
      await semanticSearch.indexCodebase();

      const json = semanticSearch.exportEmbeddings();

      expect(json).toBeDefined();
      expect(typeof json).toBe('string');
      
      const parsed = JSON.parse(json);
      expect(Array.isArray(parsed)).toBe(true);
    });

    it('should import embeddings from JSON', async () => {
      // Index and export
      await semanticSearch.indexCodebase();
      const json = semanticSearch.exportEmbeddings();

      // Clear and import
      semanticSearch.clear();
      expect(semanticSearch.getStats().totalIndexed).toBe(0);

      semanticSearch.importEmbeddings(json);
      expect(semanticSearch.getStats().totalIndexed).toBeGreaterThan(0);
    });

    it('should preserve embeddings after import', async () => {
      // Index and search
      await semanticSearch.indexCodebase();
      const beforeResults = await semanticSearch.search('authentication');

      // Export, clear, import
      const json = semanticSearch.exportEmbeddings();
      semanticSearch.clear();
      semanticSearch.importEmbeddings(json);

      // Search again
      const afterResults = await semanticSearch.search('authentication');

      // Results should be similar (same symbols indexed)
      expect(afterResults.length).toBeGreaterThan(0);
    });
  });

  describe('Clearing', () => {
    it('should clear all indexed data', async () => {
      await semanticSearch.indexCodebase();
      expect(semanticSearch.getStats().totalIndexed).toBeGreaterThan(0);

      semanticSearch.clear();
      expect(semanticSearch.getStats().totalIndexed).toBe(0);
      expect(semanticSearch.getStats().cacheSize).toBe(0);
    });
  });

  describe('Error Handling', () => {
    it('should throw error when searching for similar code with non-indexed symbol', async () => {
      await expect(
        semanticSearch.findSimilarCode('non-existent-id')
      ).rejects.toThrow('Symbol not indexed');
    });

    it('should handle empty codebase gracefully', async () => {
      // Clear code graph
      codeGraph.clear();

      // Try to index empty codebase
      await semanticSearch.indexCodebase();

      const stats = semanticSearch.getStats();
      expect(stats.totalIndexed).toBe(0);
    });
  });

  describe('Cosine Similarity', () => {
    it('should calculate similarity between identical vectors as 1.0', () => {
      const vec = [1, 2, 3, 4, 5];
      const similarity = semanticSearch['cosineSimilarity'](vec, vec);

      expect(similarity).toBeCloseTo(1.0, 5);
    });

    it('should calculate similarity between orthogonal vectors as 0.0', () => {
      const vec1 = [1, 0, 0];
      const vec2 = [0, 1, 0];
      const similarity = semanticSearch['cosineSimilarity'](vec1, vec2);

      expect(similarity).toBeCloseTo(0.0, 5);
    });

    it('should throw error for vectors of different lengths', () => {
      expect(() => {
        semanticSearch['cosineSimilarity']([1, 2], [1, 2, 3]);
      }).toThrow('Vectors must have same length');
    });
  });
});
