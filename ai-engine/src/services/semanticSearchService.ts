/**
 * Semantic Search Service
 * 
 * Enables natural language code search using vector embeddings.
 * Search for code by what it does, not just what it's called.
 * 
 * Examples:
 * - "find authentication middleware" → finds auth functions even if not named "auth"
 * - "database connection logic" → finds DB setup code
 * - "error handling" → finds try-catch blocks and error handlers
 * 
 * Architecture:
 * - Vector embeddings using Gemini API
 * - Cosine similarity for relevance scoring
 * - In-memory vector store with persistence option
 * - Semantic + lexical hybrid search
 * 
 * @author Bonny (Axiom AI Architect)
 */

import { GeminiService } from './geminiService';
import { CodeGraphService } from './codeGraphService';
import {
  SymbolInfo,
  SymbolSearchQuery,
  SymbolSearchResult,
} from '../types/astTypes';

/**
 * Vector embedding for a code symbol
 */
interface SymbolEmbedding {
  symbolId: string;
  embedding: number[]; // Vector representation
  text: string; // Original text used for embedding
  metadata: {
    name: string;
    kind: string;
    file: string;
    documentation?: string;
  };
}

/**
 * Semantic search result with relevance score
 */
interface SemanticSearchResult {
  symbol: SymbolInfo;
  score: number; // Cosine similarity (0-1, higher is better)
  matchReason: string; // Why this matched
}

/**
 * Search options for semantic search
 */
interface SemanticSearchOptions {
  // Minimum similarity threshold (0-1)
  minSimilarity?: number;
  
  // Maximum results to return
  limit?: number;
  
  // Include lexical search results
  hybridSearch?: boolean;
  
  // Weight for semantic vs lexical (0-1, 0=all lexical, 1=all semantic)
  semanticWeight?: number;
  
  // Filter by file path pattern
  filePattern?: string;
  
  // Filter by symbol kinds
  kinds?: string[];
}

/**
 * Similar code pattern result
 */
interface SimilarCodeResult {
  symbol1: SymbolInfo;
  symbol2: SymbolInfo;
  similarity: number;
  reason: string;
}

export class SemanticSearchService {
  private geminiService: GeminiService;
  private codeGraphService: CodeGraphService;
  
  // Vector store
  private embeddings: Map<string, SymbolEmbedding> = new Map();
  
  // Cache for embeddings to avoid re-computing
  private embeddingCache: Map<string, number[]> = new Map();

  constructor(codeGraphService: CodeGraphService) {
    this.geminiService = new GeminiService();
    this.codeGraphService = codeGraphService;
  }

  /**
   * Index all symbols in the codebase for semantic search
   */
  async indexCodebase(): Promise<void> {
    console.log('🔍 Starting codebase indexing for semantic search...');
    const startTime = Date.now();

    // Get all symbols from code graph
    const searchResult = this.codeGraphService.searchSymbols({ limit: 10000 });
    const symbols = searchResult.symbols;

    console.log(`📊 Found ${symbols.length} symbols to index`);

    // Generate embeddings in batches (to avoid rate limits)
    const batchSize = 10;
    for (let i = 0; i < symbols.length; i += batchSize) {
      const batch = symbols.slice(i, i + batchSize);
      console.log(`⚙️  Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(symbols.length / batchSize)}...`);
      
      await Promise.all(
        batch.map(symbol => this.indexSymbol(symbol))
      );
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Indexed ${symbols.length} symbols in ${duration}ms`);
  }

  /**
   * Index a single symbol
   */
  private async indexSymbol(symbol: SymbolInfo): Promise<void> {
    try {
      // Build text representation for embedding
      const text = this.buildSymbolText(symbol);

      // Check cache first
      let embedding = this.embeddingCache.get(text);
      if (!embedding) {
        // Generate embedding
        embedding = await this.geminiService.generateEmbedding(text);
        this.embeddingCache.set(text, embedding);
      }

      // Store embedding
      this.embeddings.set(symbol.id, {
        symbolId: symbol.id,
        embedding,
        text,
        metadata: {
          name: symbol.name,
          kind: symbol.kind,
          file: symbol.location.file,
          documentation: symbol.documentation,
        },
      });
    } catch (error) {
      console.error(`Failed to index symbol ${symbol.name}:`, error);
    }
  }

  /**
   * Build text representation of a symbol for embedding
   */
  private buildSymbolText(symbol: SymbolInfo): string {
    const parts: string[] = [];

    // Name and kind
    parts.push(`${symbol.kind} ${symbol.name}`);

    // Signature (for functions/methods)
    if (symbol.signature) {
      parts.push(symbol.signature);
    }

    // Type (for variables/constants)
    if (symbol.type) {
      parts.push(`type: ${symbol.type}`);
    }

    // Documentation (if available)
    if (symbol.documentation) {
      parts.push(symbol.documentation);
    }

    // Source code (if available and not too long)
    if (symbol.sourceCode && symbol.sourceCode.length < 500) {
      parts.push(symbol.sourceCode);
    }

    return parts.join('\n');
  }

  /**
   * Search for code using natural language query
   */
  async search(
    query: string,
    options: SemanticSearchOptions = {}
  ): Promise<SemanticSearchResult[]> {
    const {
      minSimilarity = 0.5,
      limit = 10,
      hybridSearch = true,
      semanticWeight = 0.7,
      filePattern,
      kinds,
    } = options;

    // Generate embedding for query
    const queryEmbedding = await this.geminiService.generateEmbedding(query);

    // Calculate similarity with all indexed symbols
    const results: SemanticSearchResult[] = [];

    for (const [symbolId, symbolEmbedding] of this.embeddings) {
      // Apply filters
      if (filePattern && !symbolEmbedding.metadata.file.match(new RegExp(filePattern))) {
        continue;
      }
      if (kinds && !kinds.includes(symbolEmbedding.metadata.kind)) {
        continue;
      }

      // Calculate cosine similarity
      const similarity = this.cosineSimilarity(queryEmbedding, symbolEmbedding.embedding);

      // Calculate lexical match score if hybrid search is enabled
      let lexicalScore = 0;
      if (hybridSearch) {
        lexicalScore = this.calculateLexicalScore(query, symbolEmbedding);
      }

      // Combine semantic and lexical scores
      const finalScore = semanticWeight * similarity + (1 - semanticWeight) * lexicalScore;

      if (finalScore >= minSimilarity) {
        // Get full symbol info
        const symbol = this.codeGraphService.searchSymbols({
          name: symbolEmbedding.metadata.name,
          file: symbolEmbedding.metadata.file,
          limit: 1,
        }).symbols[0];

        if (symbol) {
          results.push({
            symbol,
            score: finalScore,
            matchReason: this.generateMatchReason(similarity, lexicalScore, symbolEmbedding),
          });
        }
      }
    }

    // Sort by score (descending)
    results.sort((a, b) => b.score - a.score);

    // Limit results
    return results.slice(0, limit);
  }

  /**
   * Find symbols similar to a given symbol
   */
  async findSimilarCode(
    symbolId: string,
    options: { limit?: number; minSimilarity?: number } = {}
  ): Promise<SimilarCodeResult[]> {
    const { limit = 10, minSimilarity = 0.7 } = options;

    // Get embedding for target symbol
    const targetEmbedding = this.embeddings.get(symbolId);
    if (!targetEmbedding) {
      throw new Error(`Symbol not indexed: ${symbolId}`);
    }

    const results: SimilarCodeResult[] = [];

    // Compare with all other symbols
    for (const [otherSymbolId, otherEmbedding] of this.embeddings) {
      if (otherSymbolId === symbolId) {
        continue; // Skip self
      }

      // Calculate similarity
      const similarity = this.cosineSimilarity(
        targetEmbedding.embedding,
        otherEmbedding.embedding
      );

      if (similarity >= minSimilarity) {
        // Get full symbol info
        const symbol1 = this.codeGraphService.searchSymbols({
          name: targetEmbedding.metadata.name,
          file: targetEmbedding.metadata.file,
          limit: 1,
        }).symbols[0];

        const symbol2 = this.codeGraphService.searchSymbols({
          name: otherEmbedding.metadata.name,
          file: otherEmbedding.metadata.file,
          limit: 1,
        }).symbols[0];

        if (symbol1 && symbol2) {
          results.push({
            symbol1,
            symbol2,
            similarity,
            reason: `Similar ${symbol1.kind} implementations (${(similarity * 100).toFixed(1)}% match)`,
          });
        }
      }
    }

    // Sort by similarity (descending)
    results.sort((a, b) => b.similarity - a.similarity);

    return results.slice(0, limit);
  }

  /**
   * Find code duplicates (very high similarity)
   */
  async findDuplicates(minSimilarity: number = 0.95): Promise<SimilarCodeResult[]> {
    const allSymbols = Array.from(this.embeddings.keys());
    const duplicates: SimilarCodeResult[] = [];
    const checked = new Set<string>();

    for (let i = 0; i < allSymbols.length; i++) {
      const symbolId1 = allSymbols[i];
      const embedding1 = this.embeddings.get(symbolId1)!;

      for (let j = i + 1; j < allSymbols.length; j++) {
        const symbolId2 = allSymbols[j];
        const pairKey = `${symbolId1}|${symbolId2}`;

        if (checked.has(pairKey)) {
          continue;
        }
        checked.add(pairKey);

        const embedding2 = this.embeddings.get(symbolId2)!;

        // Calculate similarity
        const similarity = this.cosineSimilarity(embedding1.embedding, embedding2.embedding);

        if (similarity >= minSimilarity) {
          // Get full symbol info
          const symbol1 = this.codeGraphService.searchSymbols({
            name: embedding1.metadata.name,
            file: embedding1.metadata.file,
            limit: 1,
          }).symbols[0];

          const symbol2 = this.codeGraphService.searchSymbols({
            name: embedding2.metadata.name,
            file: embedding2.metadata.file,
            limit: 1,
          }).symbols[0];

          if (symbol1 && symbol2) {
            duplicates.push({
              symbol1,
              symbol2,
              similarity,
              reason: `Potential duplicate code (${(similarity * 100).toFixed(1)}% similar)`,
            });
          }
        }
      }
    }

    return duplicates.sort((a, b) => b.similarity - a.similarity);
  }

  /**
   * Calculate cosine similarity between two vectors
   */
  private cosineSimilarity(vec1: number[], vec2: number[]): number {
    if (vec1.length !== vec2.length) {
      throw new Error('Vectors must have same length');
    }

    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;

    for (let i = 0; i < vec1.length; i++) {
      dotProduct += vec1[i] * vec2[i];
      norm1 += vec1[i] * vec1[i];
      norm2 += vec2[i] * vec2[i];
    }

    const magnitude = Math.sqrt(norm1) * Math.sqrt(norm2);
    return magnitude === 0 ? 0 : dotProduct / magnitude;
  }

  /**
   * Calculate lexical match score (keyword matching)
   */
  private calculateLexicalScore(query: string, embedding: SymbolEmbedding): number {
    const queryLower = query.toLowerCase();
    const queryTokens = queryLower.split(/\s+/);
    
    const textLower = embedding.text.toLowerCase();
    const nameLower = embedding.metadata.name.toLowerCase();

    let score = 0;

    // Exact name match
    if (nameLower.includes(queryLower)) {
      score += 0.5;
    }

    // Token matches in name
    const nameMatches = queryTokens.filter(token => nameLower.includes(token)).length;
    score += (nameMatches / queryTokens.length) * 0.3;

    // Token matches in full text
    const textMatches = queryTokens.filter(token => textLower.includes(token)).length;
    score += (textMatches / queryTokens.length) * 0.2;

    return Math.min(score, 1.0);
  }

  /**
   * Generate human-readable match reason
   */
  private generateMatchReason(
    semanticScore: number,
    lexicalScore: number,
    embedding: SymbolEmbedding
  ): string {
    const reasons: string[] = [];

    if (semanticScore > 0.8) {
      reasons.push('Strong semantic match');
    } else if (semanticScore > 0.6) {
      reasons.push('Moderate semantic match');
    }

    if (lexicalScore > 0.5) {
      reasons.push('Name/keyword match');
    }

    if (embedding.metadata.documentation) {
      reasons.push('Matched documentation');
    }

    return reasons.join(', ') || 'Semantic similarity';
  }

  /**
   * Get statistics about indexed symbols
   */
  getStats(): {
    totalIndexed: number;
    byKind: Record<string, number>;
    cacheSize: number;
  } {
    const byKind: Record<string, number> = {};

    for (const embedding of this.embeddings.values()) {
      const kind = embedding.metadata.kind;
      byKind[kind] = (byKind[kind] || 0) + 1;
    }

    return {
      totalIndexed: this.embeddings.size,
      byKind,
      cacheSize: this.embeddingCache.size,
    };
  }

  /**
   * Clear all indexed data
   */
  clear(): void {
    this.embeddings.clear();
    this.embeddingCache.clear();
  }

  /**
   * Export embeddings to JSON (for persistence)
   */
  exportEmbeddings(): string {
    const data = Array.from(this.embeddings.entries()).map(([id, embedding]) => ({
      id,
      ...embedding,
    }));
    return JSON.stringify(data, null, 2);
  }

  /**
   * Import embeddings from JSON
   */
  importEmbeddings(json: string): void {
    const data = JSON.parse(json) as Array<{ id: string } & SymbolEmbedding>;
    this.embeddings.clear();
    
    for (const item of data) {
      const { id, ...embedding } = item;
      this.embeddings.set(id, embedding as SymbolEmbedding);
      this.embeddingCache.set(embedding.text, embedding.embedding);
    }
  }
}
