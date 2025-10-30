import { 
  logger,
  MemoryType,
  RetrievedMemory,
  EnrichedContext,
  ContextQuery,
} from '@axiom/shared-layer';
import { MemoryService } from './MemoryService';

/**
 * ContextRetrievalService provides intelligent context retrieval for agent tasks
 * 
 * Features:
 * - Multi-type memory retrieval (code + decisions + errors)
 * - Recency weighting for time-sensitive contexts
 * - Context summarization
 * - Source attribution
 * - Relevance scoring
 */
export class ContextRetrievalService {
  constructor(private memoryService: MemoryService) {
    logger.info('ContextRetrievalService initialized');
  }

  /**
   * Retrieve enriched context for an agent task
   */
  async getEnrichedContext(query: ContextQuery): Promise<EnrichedContext> {
    const {
      projectId,
      taskDescription,
      contextTypes,
      maxMemories = 5,
      recencyWeight = 0.1,
    } = query;

    logger.info('Retrieving enriched context', {
      projectId,
      taskLength: taskDescription.length,
      contextTypes,
      maxMemories,
    });

    try {
      // Retrieve relevant memories
      const memories = await this.memoryService.retrieveRelevantMemories({
        projectId,
        query: taskDescription,
        types: contextTypes,
        topK: maxMemories,
        minSimilarity: 0.5,
        recencyWeight,
      });

      // Calculate overall relevance score
      const relevanceScore = memories.length > 0
        ? memories.reduce((sum, m) => sum + m.similarity, 0) / memories.length
        : 0;

      // Generate summary
      const summary = this.generateContextSummary(memories);

      // Extract sources
      const sources = this.extractSources(memories);

      logger.info('Enriched context retrieved', {
        projectId,
        memoriesCount: memories.length,
        relevanceScore: relevanceScore.toFixed(3),
        sourcesCount: sources.length,
      });

      return {
        query: taskDescription,
        memories,
        summary,
        sources,
        relevanceScore,
      };
    } catch (error: any) {
      logger.error(error, 'Failed to retrieve enriched context', {
        projectId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Retrieve context for code generation tasks
   */
  async getCodeContext(
    projectId: string,
    featureDescription: string
  ): Promise<EnrichedContext> {
    return await this.getEnrichedContext({
      projectId,
      taskDescription: featureDescription,
      contextTypes: [
        MemoryType.CODE_SNIPPET,
        MemoryType.ARCHITECTURE_DECISION,
        MemoryType.USER_GOAL,
      ],
      maxMemories: 7,
      recencyWeight: 0.15,
    });
  }

  /**
   * Retrieve context for debugging tasks
   */
  async getDebugContext(
    projectId: string,
    errorDescription: string
  ): Promise<EnrichedContext> {
    return await this.getEnrichedContext({
      projectId,
      taskDescription: errorDescription,
      contextTypes: [
        MemoryType.ERROR_MESSAGE,
        MemoryType.CODE_SNIPPET,
        MemoryType.TEST_RESULT,
      ],
      maxMemories: 5,
      recencyWeight: 0.2, // Higher weight for recent errors
    });
  }

  /**
   * Retrieve context for testing tasks
   */
  async getTestContext(
    projectId: string,
    componentDescription: string
  ): Promise<EnrichedContext> {
    return await this.getEnrichedContext({
      projectId,
      taskDescription: componentDescription,
      contextTypes: [
        MemoryType.CODE_SNIPPET,
        MemoryType.TEST_RESULT,
        MemoryType.USER_GOAL,
      ],
      maxMemories: 5,
      recencyWeight: 0.1,
    });
  }

  /**
   * Retrieve context for security analysis
   */
  async getSecurityContext(
    projectId: string,
    analysisScope: string
  ): Promise<EnrichedContext> {
    return await this.getEnrichedContext({
      projectId,
      taskDescription: analysisScope,
      contextTypes: [
        MemoryType.CODE_SNIPPET,
        MemoryType.SECURITY_FINDING,
        MemoryType.ARCHITECTURE_DECISION,
      ],
      maxMemories: 6,
      recencyWeight: 0.15,
    });
  }

  /**
   * Retrieve context for deployment configuration
   */
  async getDeploymentContext(
    projectId: string,
    deploymentTarget: string
  ): Promise<EnrichedContext> {
    return await this.getEnrichedContext({
      projectId,
      taskDescription: deploymentTarget,
      contextTypes: [
        MemoryType.DEPLOYMENT_CONFIG,
        MemoryType.ARCHITECTURE_DECISION,
        MemoryType.USER_GOAL,
      ],
      maxMemories: 5,
      recencyWeight: 0.1,
    });
  }

  /**
   * Combine multiple contexts into a unified context
   */
  async combineContexts(
    contexts: EnrichedContext[]
  ): Promise<EnrichedContext> {
    if (contexts.length === 0) {
      throw new Error('No contexts to combine');
    }

    if (contexts.length === 1) {
      return contexts[0];
    }

    // Merge all memories and remove duplicates
    const allMemories: RetrievedMemory[] = [];
    const seenIds = new Set<string>();

    for (const context of contexts) {
      for (const memory of context.memories) {
        if (!seenIds.has(memory.id)) {
          allMemories.push(memory);
          seenIds.add(memory.id);
        }
      }
    }

    // Sort by similarity and take top memories
    allMemories.sort((a, b) => b.similarity - a.similarity);
    const topMemories = allMemories.slice(0, 10);

    // Calculate combined relevance score
    const relevanceScore = topMemories.length > 0
      ? topMemories.reduce((sum, m) => sum + m.similarity, 0) / topMemories.length
      : 0;

    // Generate combined summary
    const summary = this.generateContextSummary(topMemories);

    // Extract all sources
    const sources = this.extractSources(topMemories);

    logger.info('Contexts combined', {
      inputContexts: contexts.length,
      totalMemories: allMemories.length,
      selectedMemories: topMemories.length,
      relevanceScore: relevanceScore.toFixed(3),
    });

    return {
      query: contexts.map((c) => c.query).join(' | '),
      memories: topMemories,
      summary,
      sources,
      relevanceScore,
    };
  }

  /**
   * Generate a concise summary of memories
   */
  private generateContextSummary(memories: RetrievedMemory[]): string {
    if (memories.length === 0) {
      return 'No relevant context found.';
    }

    const byType: Record<string, number> = {};
    for (const memory of memories) {
      byType[memory.type] = (byType[memory.type] || 0) + 1;
    }

    const typeSummaries = Object.entries(byType)
      .map(([type, count]) => `${count} ${type}(s)`)
      .join(', ');

    const avgSimilarity = memories.reduce((sum, m) => sum + m.similarity, 0) / memories.length;

    return `Retrieved ${memories.length} relevant memories: ${typeSummaries}. Average similarity: ${(avgSimilarity * 100).toFixed(1)}%`;
  }

  /**
   * Extract unique sources from memories
   */
  private extractSources(memories: RetrievedMemory[]): string[] {
    const sources = new Set<string>();

    for (const memory of memories) {
      // Extract source from metadata if available
      if (memory.metadata?.source) {
        sources.add(memory.metadata.source);
      } else {
        // Default source is memory type
        sources.add(`${memory.type} memory`);
      }
    }

    return Array.from(sources);
  }

  /**
   * Check if sufficient context is available
   */
  hassufficientContext(context: EnrichedContext, minRelevance: number = 0.6): boolean {
    return context.memories.length > 0 && context.relevanceScore >= minRelevance;
  }

  /**
   * Format context for LLM prompt
   */
  formatForPrompt(context: EnrichedContext): string {
    if (context.memories.length === 0) {
      return 'No relevant context available.';
    }

    const formatted = [
      '=== RELEVANT CONTEXT ===',
      '',
      `Summary: ${context.summary}`,
      `Relevance: ${(context.relevanceScore * 100).toFixed(1)}%`,
      `Sources: ${context.sources.join(', ')}`,
      '',
      '--- Memories ---',
    ];

    for (let i = 0; i < context.memories.length; i++) {
      const memory = context.memories[i];
      formatted.push('');
      formatted.push(`[${i + 1}] ${memory.type.toUpperCase()} (${(memory.similarity * 100).toFixed(1)}% match)`);
      formatted.push(`Created: ${memory.createdAt.toISOString()}`);
      formatted.push('Content:');
      formatted.push(memory.content.substring(0, 500)); // Limit content length
      if (memory.content.length > 500) {
        formatted.push('... (truncated)');
      }
    }

    formatted.push('');
    formatted.push('=== END CONTEXT ===');

    return formatted.join('\n');
  }
}
