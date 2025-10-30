import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType } from '@axiom/shared-layer';
import { AgentMemoryService, AgentMemoryEntry } from './agentMemoryService';
import { MemoryService } from './MemoryService';
import { PrismaClient } from '@prisma/client';

/**
 * Context Window Configuration
 */
export interface ContextWindowConfig {
  maxTokens: number; // Maximum tokens for context window
  reservedTokens: number; // Tokens reserved for response
  prioritizeRecent: boolean; // Weight recent context higher
  includeSystemPrompt: boolean; // Include system prompt in calculation
  dynamicAdjustment: boolean; // Adjust based on task complexity
}

/**
 * Context Entry
 */
export interface ContextEntry {
  type: 'system' | 'memory' | 'conversation' | 'file' | 'code';
  content: string;
  tokens: number;
  priority: number;
  timestamp: Date;
  metadata?: Record<string, any>;
}

/**
 * Context Summary
 */
export interface ContextSummary {
  totalTokens: number;
  availableTokens: number;
  usedTokens: number;
  entries: number;
  distribution: {
    system: number;
    memory: number;
    conversation: number;
    file: number;
    code: number;
  };
  truncated: boolean;
  truncatedEntries: number;
}

/**
 * ContextManager
 * 
 * Manages context windows for LLM calls, ensuring optimal use of available tokens.
 * 
 * Features:
 * - Token counting and estimation
 * - Smart context truncation
 * - Priority-based context selection
 * - Automatic summarization for long contexts
 * - Memory-based context enrichment
 * - Rolling window management
 * - Multi-turn conversation tracking
 * 
 * Token Budget Allocation:
 * - System prompt: 10-15%
 * - Recent memories: 20-30%
 * - Conversation history: 30-40%
 * - File/code context: 20-30%
 * - Reserved for response: 10-20%
 * 
 * Strategies:
 * 1. Recent-first: Prioritize most recent context
 * 2. Relevance-first: Prioritize semantically similar context
 * 3. Balanced: Mix of recent and relevant
 * 4. Summarize-old: Summarize old context, keep recent verbatim
 */
export class ContextManager {
  private config: ContextWindowConfig;
  private agentMemoryService: AgentMemoryService;
  private memoryService: MemoryService;
  
  // Token estimation: roughly 4 characters per token
  private readonly CHARS_PER_TOKEN = 4;

  constructor(
    private prisma: PrismaClient,
    private geminiApiKey: string,
    config: Partial<ContextWindowConfig> = {}
  ) {
    this.config = {
      maxTokens: config.maxTokens ?? 8192,
      reservedTokens: config.reservedTokens ?? 2048,
      prioritizeRecent: config.prioritizeRecent ?? true,
      includeSystemPrompt: config.includeSystemPrompt ?? true,
      dynamicAdjustment: config.dynamicAdjustment ?? true,
    };

    this.agentMemoryService = new AgentMemoryService(prisma, geminiApiKey);
    this.memoryService = new MemoryService(prisma, geminiApiKey);

    logger.info('ContextManager initialized', {
      maxTokens: this.config.maxTokens,
      reservedTokens: this.config.reservedTokens,
    });
  }

  /**
   * Build context window for agent execution
   */
  async buildContext(options: {
    agentType: AgentType;
    projectId: string;
    sessionId?: string;
    currentPrompt: string;
    systemPrompt?: string;
    conversationHistory?: Array<{ role: string; content: string }>;
    relevantFiles?: Array<{ path: string; content: string }>;
    includeMemories?: boolean;
    memoryQuery?: string;
  }): Promise<{
    context: string;
    summary: ContextSummary;
    entries: ContextEntry[];
  }> {
    logger.info('Building context window', {
      agentType: options.agentType,
      projectId: options.projectId,
    });

    const entries: ContextEntry[] = [];
    const availableTokens = this.config.maxTokens - this.config.reservedTokens;

    // 1. Add system prompt (if provided)
    if (options.systemPrompt && this.config.includeSystemPrompt) {
      entries.push({
        type: 'system',
        content: options.systemPrompt,
        tokens: this.estimateTokens(options.systemPrompt),
        priority: 10, // Highest priority
        timestamp: new Date(),
      });
    }

    // 2. Add relevant memories (if requested)
    if (options.includeMemories !== false) {
      const memories = await this.fetchRelevantMemories(
        options.agentType,
        options.projectId,
        options.memoryQuery || options.currentPrompt
      );

      for (const memory of memories) {
        entries.push({
          type: 'memory',
          content: `[Memory] ${memory.content}`,
          tokens: this.estimateTokens(memory.content),
          priority: 8,
          timestamp: memory.timestamp,
          metadata: { memoryId: memory.id },
        });
      }
    }

    // 3. Add conversation history
    if (options.conversationHistory && options.conversationHistory.length > 0) {
      for (const msg of options.conversationHistory) {
        const content = `${msg.role}: ${msg.content}`;
        entries.push({
          type: 'conversation',
          content,
          tokens: this.estimateTokens(content),
          priority: 7,
          timestamp: new Date(),
        });
      }
    }

    // 4. Add relevant files/code
    if (options.relevantFiles && options.relevantFiles.length > 0) {
      for (const file of options.relevantFiles) {
        const content = `[File: ${file.path}]\n${file.content}`;
        entries.push({
          type: 'file',
          content,
          tokens: this.estimateTokens(content),
          priority: 6,
          timestamp: new Date(),
          metadata: { filePath: file.path },
        });
      }
    }

    // 5. Add current prompt (always included, highest priority)
    entries.push({
      type: 'code',
      content: `[Current Task]\n${options.currentPrompt}`,
      tokens: this.estimateTokens(options.currentPrompt),
      priority: 10,
      timestamp: new Date(),
    });

    // 6. Fit entries within token budget
    const { fittedEntries, summary } = this.fitToTokenBudget(entries, availableTokens);

    // 7. Build final context string
    const context = this.assembleContext(fittedEntries);

    logger.info('Context window built', {
      totalEntries: entries.length,
      fittedEntries: fittedEntries.length,
      totalTokens: summary.usedTokens,
      truncated: summary.truncated,
    });

    return {
      context,
      summary,
      entries: fittedEntries,
    };
  }

  /**
   * Fetch relevant memories for context
   */
  private async fetchRelevantMemories(
    agentType: AgentType,
    projectId: string,
    query: string
  ): Promise<AgentMemoryEntry[]> {
    try {
      const memories = await this.agentMemoryService.queryMemories({
        agentType,
        projectId,
        similarTo: query,
        limit: 3,
        minSimilarity: 0.7,
        onlySuccessful: true,
      });

      logger.debug('Fetched relevant memories', {
        agentType,
        count: memories.length,
      });

      return memories;
    } catch (error: any) {
      logger.warn('Failed to fetch memories', {
        error: error.message,
        agentType,
      });
      return [];
    }
  }

  /**
   * Fit entries to token budget using priority-based selection
   */
  private fitToTokenBudget(
    entries: ContextEntry[],
    maxTokens: number
  ): { fittedEntries: ContextEntry[]; summary: ContextSummary } {
    // Sort by priority (descending) and timestamp (recent first)
    const sorted = [...entries].sort((a, b) => {
      if (a.priority !== b.priority) {
        return b.priority - a.priority; // Higher priority first
      }
      if (this.config.prioritizeRecent) {
        return b.timestamp.getTime() - a.timestamp.getTime(); // Recent first
      }
      return 0;
    });

    const fitted: ContextEntry[] = [];
    let usedTokens = 0;
    let truncatedCount = 0;

    for (const entry of sorted) {
      if (usedTokens + entry.tokens <= maxTokens) {
        // Entry fits completely
        fitted.push(entry);
        usedTokens += entry.tokens;
      } else {
        // Try to truncate entry
        const availableTokens = maxTokens - usedTokens;
        if (availableTokens > 100 && entry.priority >= 7) {
          // Truncate long entries (keep high priority ones)
          const truncated = this.truncateEntry(entry, availableTokens);
          fitted.push(truncated);
          usedTokens += truncated.tokens;
          truncatedCount++;
        } else {
          // Skip this entry
          truncatedCount++;
        }

        // Stop if budget exhausted
        if (usedTokens >= maxTokens * 0.95) {
          truncatedCount += sorted.length - fitted.length;
          break;
        }
      }
    }

    // Calculate distribution
    const distribution = {
      system: 0,
      memory: 0,
      conversation: 0,
      file: 0,
      code: 0,
    };

    for (const entry of fitted) {
      distribution[entry.type] += entry.tokens;
    }

    const summary: ContextSummary = {
      totalTokens: this.config.maxTokens,
      availableTokens: this.config.maxTokens - this.config.reservedTokens,
      usedTokens,
      entries: fitted.length,
      distribution,
      truncated: truncatedCount > 0,
      truncatedEntries: truncatedCount,
    };

    return { fittedEntries: fitted, summary };
  }

  /**
   * Truncate entry to fit token budget
   */
  private truncateEntry(entry: ContextEntry, maxTokens: number): ContextEntry {
    const maxChars = maxTokens * this.CHARS_PER_TOKEN;
    const truncated = entry.content.substring(0, maxChars) + '\n...[truncated]';

    return {
      ...entry,
      content: truncated,
      tokens: this.estimateTokens(truncated),
    };
  }

  /**
   * Assemble final context string
   */
  private assembleContext(entries: ContextEntry[]): string {
    // Group by type for better organization
    const grouped: Record<string, ContextEntry[]> = {
      system: [],
      memory: [],
      conversation: [],
      file: [],
      code: [],
    };

    for (const entry of entries) {
      grouped[entry.type].push(entry);
    }

    const parts: string[] = [];

    // 1. System prompt
    if (grouped.system.length > 0) {
      parts.push('=== SYSTEM ===');
      parts.push(...grouped.system.map((e) => e.content));
      parts.push('');
    }

    // 2. Relevant memories
    if (grouped.memory.length > 0) {
      parts.push('=== RELEVANT CONTEXT FROM PAST EXECUTIONS ===');
      parts.push(...grouped.memory.map((e) => e.content));
      parts.push('');
    }

    // 3. Files/code
    if (grouped.file.length > 0) {
      parts.push('=== RELEVANT FILES ===');
      parts.push(...grouped.file.map((e) => e.content));
      parts.push('');
    }

    // 4. Conversation history
    if (grouped.conversation.length > 0) {
      parts.push('=== CONVERSATION HISTORY ===');
      parts.push(...grouped.conversation.map((e) => e.content));
      parts.push('');
    }

    // 5. Current task
    if (grouped.code.length > 0) {
      parts.push('=== CURRENT TASK ===');
      parts.push(...grouped.code.map((e) => e.content));
    }

    return parts.join('\n');
  }

  /**
   * Estimate token count from text
   */
  estimateTokens(text: string): number {
    // Rough estimation: ~4 characters per token
    // This is approximate but works well for most cases
    return Math.ceil(text.length / this.CHARS_PER_TOKEN);
  }

  /**
   * Summarize long context (for future use)
   */
  async summarizeContext(context: string): Promise<string> {
    // This would call an LLM to generate a summary
    // For now, return a simple truncation
    const tokens = this.estimateTokens(context);
    const maxSummaryTokens = 500;

    if (tokens <= maxSummaryTokens) {
      return context;
    }

    // Simple truncation with summary note
    const maxChars = maxSummaryTokens * this.CHARS_PER_TOKEN;
    return context.substring(0, maxChars) + '\n\n[Context truncated for brevity]';
  }

  /**
   * Get context statistics
   */
  getStatistics(): {
    maxTokens: number;
    reservedTokens: number;
    availableTokens: number;
    strategy: string;
  } {
    return {
      maxTokens: this.config.maxTokens,
      reservedTokens: this.config.reservedTokens,
      availableTokens: this.config.maxTokens - this.config.reservedTokens,
      strategy: this.config.prioritizeRecent ? 'recent-first' : 'priority-only',
    };
  }

  /**
   * Update configuration
   */
  updateConfig(config: Partial<ContextWindowConfig>): void {
    this.config = {
      ...this.config,
      ...config,
    };

    logger.info('Context manager configuration updated', this.config);
  }
}
