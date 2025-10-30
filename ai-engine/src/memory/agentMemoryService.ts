import { PrismaClient } from '@prisma/client';
import { logger, AgentType, MemoryType } from '@axiom/shared-layer';
import { MemoryService } from './MemoryService';
import { v4 as uuidv4 } from 'uuid';

/**
 * Agent Memory Entry
 */
export interface AgentMemoryEntry {
  id: string;
  agentType: AgentType;
  projectId: string;
  sessionId?: string;
  content: string;
  context: Record<string, any>;
  result?: any;
  success: boolean;
  executionTime: number;
  tokensUsed?: number;
  learnings?: string[];
  timestamp: Date;
}

/**
 * Memory Query Options
 */
export interface AgentMemoryQueryOptions {
  agentType?: AgentType;
  projectId?: string;
  sessionId?: string;
  similarTo?: string;
  limit?: number;
  minSimilarity?: number;
  onlySuccessful?: boolean;
  since?: Date;
}

/**
 * Agent Learning
 */
export interface AgentLearning {
  agentType: AgentType;
  pattern: string;
  successRate: number;
  occurrences: number;
  examples: string[];
  firstSeen: Date;
  lastSeen: Date;
}

/**
 * AgentMemoryService
 * 
 * Manages agent-specific memories and learnings for continuous improvement.
 * Each agent remembers its past executions, successful patterns, and failures.
 * 
 * Features:
 * - Store agent execution history
 * - Query similar past executions
 * - Extract learnings and patterns
 * - Track success rates by context
 * - Session-based memory isolation
 * - Cross-project learning (optional)
 * - Automatic pattern recognition
 * - Memory consolidation and pruning
 * 
 * Use Cases:
 * - Agent improves over time by learning from past executions
 * - Avoid repeating failed approaches
 * - Reuse successful solutions for similar problems
 * - Personalized agent behavior per project
 */
export class AgentMemoryService {
  private memoryService: MemoryService;
  private maxMemoriesPerAgent: number = 500;
  private learningCache: Map<AgentType, AgentLearning[]> = new Map();

  constructor(
    private prisma: PrismaClient,
    private geminiApiKey: string
  ) {
    this.memoryService = new MemoryService(prisma, geminiApiKey);

    logger.info('AgentMemoryService initialized', {
      maxMemoriesPerAgent: this.maxMemoriesPerAgent,
    });
  }

  /**
   * Store agent execution memory
   */
  async storeAgentMemory(entry: Omit<AgentMemoryEntry, 'id' | 'timestamp'>): Promise<AgentMemoryEntry> {
    const memoryId = uuidv4();
    const timestamp = new Date();

    logger.info('Storing agent memory', {
      agentType: entry.agentType,
      projectId: entry.projectId,
      success: entry.success,
    });

    try {
      // Create a structured memory content
      const memoryContent = this.formatMemoryContent(entry);

      // Store in memory service (will generate embeddings)
      await this.memoryService.storeMemory({
        projectId: entry.projectId,
        type: MemoryType.CODE_PATTERN, // Agent memories are patterns
        content: memoryContent,
        metadata: {
          agentType: entry.agentType,
          sessionId: entry.sessionId,
          success: entry.success,
          executionTime: entry.executionTime,
          tokensUsed: entry.tokensUsed,
          learnings: entry.learnings,
          timestamp: timestamp.toISOString(),
        },
      });

      // Also store in agent-specific table (if needed for quick queries)
      await this.prisma.$executeRaw`
        INSERT INTO agent_memories (
          id,
          agent_type,
          project_id,
          session_id,
          content,
          context,
          result,
          success,
          execution_time,
          tokens_used,
          learnings,
          created_at
        ) VALUES (
          ${memoryId}::uuid,
          ${entry.agentType},
          ${entry.projectId}::uuid,
          ${entry.sessionId || null}::uuid,
          ${memoryContent},
          ${JSON.stringify(entry.context)}::jsonb,
          ${JSON.stringify(entry.result || null)}::jsonb,
          ${entry.success},
          ${entry.executionTime},
          ${entry.tokensUsed || null},
          ${JSON.stringify(entry.learnings || [])}::jsonb,
          ${timestamp}
        )
      `;

      logger.info('Agent memory stored', {
        memoryId,
        agentType: entry.agentType,
      });

      // Extract learnings if successful
      if (entry.success && entry.learnings && entry.learnings.length > 0) {
        await this.updateLearnings(entry.agentType, entry.learnings);
      }

      return {
        id: memoryId,
        ...entry,
        timestamp,
      };
    } catch (error: any) {
      logger.error('Failed to store agent memory', {
        error: error.message,
        agentType: entry.agentType,
      });
      throw error;
    }
  }

  /**
   * Query agent memories
   */
  async queryMemories(options: AgentMemoryQueryOptions): Promise<AgentMemoryEntry[]> {
    logger.info('Querying agent memories', options);

    try {
      // If querying by similarity, use vector search
      if (options.similarTo) {
        return this.queryBySimilarity(options);
      }

      // Otherwise, use standard filtering
      return this.queryByFilters(options);
    } catch (error: any) {
      logger.error('Failed to query agent memories', {
        error: error.message,
        options,
      });
      throw error;
    }
  }

  /**
   * Query memories by similarity
   */
  private async queryBySimilarity(
    options: AgentMemoryQueryOptions
  ): Promise<AgentMemoryEntry[]> {
    if (!options.similarTo) {
      throw new Error('similarTo is required for similarity search');
    }

    // Use memory service for vector similarity search
    const retrieved = await this.memoryService.retrieveMemory({
      projectId: options.projectId!,
      query: options.similarTo,
      limit: options.limit || 5,
      minSimilarity: options.minSimilarity || 0.7,
      types: [MemoryType.CODE_PATTERN],
    });

    // Filter by agent type if specified
    const filtered = retrieved.memories.filter((mem) => {
      if (options.agentType && mem.metadata?.agentType !== options.agentType) {
        return false;
      }
      if (options.onlySuccessful && mem.metadata?.success !== true) {
        return false;
      }
      return true;
    });

    // Convert to AgentMemoryEntry format
    return filtered.map((mem) => ({
      id: mem.id,
      agentType: mem.metadata?.agentType,
      projectId: mem.projectId,
      sessionId: mem.metadata?.sessionId,
      content: mem.content,
      context: {},
      result: mem.metadata?.result,
      success: mem.metadata?.success || false,
      executionTime: mem.metadata?.executionTime || 0,
      tokensUsed: mem.metadata?.tokensUsed,
      learnings: mem.metadata?.learnings,
      timestamp: new Date(mem.createdAt),
    }));
  }

  /**
   * Query memories by filters
   */
  private async queryByFilters(
    options: AgentMemoryQueryOptions
  ): Promise<AgentMemoryEntry[]> {
    const conditions: string[] = [];
    const params: any[] = [];

    if (options.agentType) {
      conditions.push(`agent_type = $${params.length + 1}`);
      params.push(options.agentType);
    }

    if (options.projectId) {
      conditions.push(`project_id = $${params.length + 1}::uuid`);
      params.push(options.projectId);
    }

    if (options.sessionId) {
      conditions.push(`session_id = $${params.length + 1}::uuid`);
      params.push(options.sessionId);
    }

    if (options.onlySuccessful) {
      conditions.push('success = TRUE');
    }

    if (options.since) {
      conditions.push(`created_at >= $${params.length + 1}`);
      params.push(options.since);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const limit = options.limit || 10;

    const query = `
      SELECT 
        id, agent_type, project_id, session_id, content,
        context, result, success, execution_time, tokens_used,
        learnings, created_at
      FROM agent_memories
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT ${limit}
    `;

    const memories = await this.prisma.$queryRawUnsafe<Array<{
      id: string;
      agent_type: string;
      project_id: string;
      session_id: string | null;
      content: string;
      context: any;
      result: any;
      success: boolean;
      execution_time: number;
      tokens_used: number | null;
      learnings: any;
      created_at: Date;
    }>>(query, ...params);

    return memories.map((mem) => ({
      id: mem.id,
      agentType: mem.agent_type as AgentType,
      projectId: mem.project_id,
      sessionId: mem.session_id || undefined,
      content: mem.content,
      context: mem.context,
      result: mem.result,
      success: mem.success,
      executionTime: mem.execution_time,
      tokensUsed: mem.tokens_used || undefined,
      learnings: mem.learnings,
      timestamp: mem.created_at,
    }));
  }

  /**
   * Get learnings for an agent
   */
  async getLearnings(agentType: AgentType): Promise<AgentLearning[]> {
    // Check cache first
    if (this.learningCache.has(agentType)) {
      return this.learningCache.get(agentType)!;
    }

    logger.info('Loading learnings for agent', { agentType });

    try {
      // Query all successful memories for this agent
      const memories = await this.queryMemories({
        agentType,
        onlySuccessful: true,
        limit: 100,
      });

      // Extract patterns from learnings
      const patternMap = new Map<string, AgentLearning>();

      for (const memory of memories) {
        if (memory.learnings) {
          for (const learning of memory.learnings) {
            if (patternMap.has(learning)) {
              const existing = patternMap.get(learning)!;
              existing.occurrences++;
              existing.lastSeen = memory.timestamp;
              existing.examples.push(memory.content.substring(0, 100));
            } else {
              patternMap.set(learning, {
                agentType,
                pattern: learning,
                successRate: 100, // Will be calculated later
                occurrences: 1,
                examples: [memory.content.substring(0, 100)],
                firstSeen: memory.timestamp,
                lastSeen: memory.timestamp,
              });
            }
          }
        }
      }

      const learnings = Array.from(patternMap.values())
        .sort((a, b) => b.occurrences - a.occurrences);

      // Cache the learnings
      this.learningCache.set(agentType, learnings);

      logger.info('Learnings loaded', {
        agentType,
        count: learnings.length,
      });

      return learnings;
    } catch (error: any) {
      logger.error('Failed to load learnings', {
        error: error.message,
        agentType,
      });
      return [];
    }
  }

  /**
   * Update learnings for an agent
   */
  private async updateLearnings(agentType: AgentType, newLearnings: string[]): Promise<void> {
    // Invalidate cache
    this.learningCache.delete(agentType);

    logger.debug('Updated learnings', {
      agentType,
      learningsCount: newLearnings.length,
    });
  }

  /**
   * Get agent statistics
   */
  async getAgentStatistics(agentType: AgentType, projectId?: string): Promise<{
    totalExecutions: number;
    successfulExecutions: number;
    failedExecutions: number;
    successRate: number;
    averageExecutionTime: number;
    totalTokensUsed: number;
    learningsCount: number;
  }> {
    logger.info('Getting agent statistics', { agentType, projectId });

    try {
      const conditions = [`agent_type = '${agentType}'`];
      if (projectId) {
        conditions.push(`project_id = '${projectId}'::uuid`);
      }

      const whereClause = `WHERE ${conditions.join(' AND ')}`;

      const stats = await this.prisma.$queryRawUnsafe<Array<{
        total: number;
        successful: number;
        failed: number;
        avg_execution_time: number;
        total_tokens: number;
      }>>(`
        SELECT
          COUNT(*)::int as total,
          SUM(CASE WHEN success THEN 1 ELSE 0 END)::int as successful,
          SUM(CASE WHEN NOT success THEN 1 ELSE 0 END)::int as failed,
          AVG(execution_time)::float as avg_execution_time,
          SUM(COALESCE(tokens_used, 0))::int as total_tokens
        FROM agent_memories
        ${whereClause}
      `);

      const result = stats[0];
      const successRate = result.total > 0
        ? (result.successful / result.total) * 100
        : 0;

      const learnings = await this.getLearnings(agentType);

      return {
        totalExecutions: result.total || 0,
        successfulExecutions: result.successful || 0,
        failedExecutions: result.failed || 0,
        successRate,
        averageExecutionTime: result.avg_execution_time || 0,
        totalTokensUsed: result.total_tokens || 0,
        learningsCount: learnings.length,
      };
    } catch (error: any) {
      logger.error('Failed to get agent statistics', {
        error: error.message,
        agentType,
      });

      return {
        totalExecutions: 0,
        successfulExecutions: 0,
        failedExecutions: 0,
        successRate: 0,
        averageExecutionTime: 0,
        totalTokensUsed: 0,
        learningsCount: 0,
      };
    }
  }

  /**
   * Clear memories for a session
   */
  async clearSessionMemories(sessionId: string): Promise<number> {
    logger.info('Clearing session memories', { sessionId });

    try {
      const result = await this.prisma.$executeRaw`
        DELETE FROM agent_memories
        WHERE session_id = ${sessionId}::uuid
      `;

      logger.info('Session memories cleared', {
        sessionId,
        deletedCount: result,
      });

      return typeof result === 'number' ? result : 0;
    } catch (error: any) {
      logger.error('Failed to clear session memories', {
        error: error.message,
        sessionId,
      });
      throw error;
    }
  }

  /**
   * Prune old memories
   */
  async pruneOldMemories(agentType: AgentType, keepLast: number = 500): Promise<number> {
    logger.info('Pruning old memories', { agentType, keepLast });

    try {
      const result = await this.prisma.$executeRaw`
        DELETE FROM agent_memories
        WHERE id IN (
          SELECT id FROM agent_memories
          WHERE agent_type = ${agentType}
          ORDER BY created_at DESC
          OFFSET ${keepLast}
        )
      `;

      logger.info('Old memories pruned', {
        agentType,
        deletedCount: result,
      });

      // Invalidate cache
      this.learningCache.delete(agentType);

      return typeof result === 'number' ? result : 0;
    } catch (error: any) {
      logger.error('Failed to prune old memories', {
        error: error.message,
        agentType,
      });
      throw error;
    }
  }

  /**
   * Format memory content
   */
  private formatMemoryContent(entry: Omit<AgentMemoryEntry, 'id' | 'timestamp'>): string {
    const parts: string[] = [];

    parts.push(`Agent: ${entry.agentType}`);
    parts.push(`Success: ${entry.success}`);
    parts.push(`Execution Time: ${entry.executionTime}ms`);
    
    if (entry.tokensUsed) {
      parts.push(`Tokens Used: ${entry.tokensUsed}`);
    }

    parts.push('\nContext:');
    parts.push(JSON.stringify(entry.context, null, 2));

    parts.push('\nContent:');
    parts.push(entry.content);

    if (entry.result) {
      parts.push('\nResult:');
      parts.push(JSON.stringify(entry.result, null, 2));
    }

    if (entry.learnings && entry.learnings.length > 0) {
      parts.push('\nLearnings:');
      entry.learnings.forEach((learning) => {
        parts.push(`- ${learning}`);
      });
    }

    return parts.join('\n');
  }
}
