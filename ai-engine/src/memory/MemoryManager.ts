/**
 * Memory Manager
 * 
 * Unified memory management system that:
 * - Consolidates all memory types (agent, council, APB, healing)
 * - Provides efficient querying and retrieval
 * - Manages memory lifecycle and cleanup
 * - Supports cross-context learning
 * - Handles memory prioritization
 * - Enables memory sharing between agents
 * 
 * Memory Types:
 * - Agent execution memories
 * - Council decisions
 * - APB phase results
 * - Healing sessions
 * - Code generation patterns
 * - Error resolutions
 */

import { logger, AgentType, MemoryType } from '@axiom/shared-layer';
import { DecisionType } from '../explainability/explainabilityEngine';

// ============================================================================
// Types and Interfaces
// ============================================================================

// NOTE: MemoryType is now imported from @axiom/shared-layer
// This ensures single source of truth for memory type definitions

export interface Memory {
  id: string;
  type: MemoryType;
  timestamp: Date;
  content: MemoryContent;
  metadata: MemoryMetadata;
  embedding?: number[]; // Vector embedding for semantic search
  tags: string[];
  priority: number; // 0-100, affects retention
  accessCount: number;
  lastAccessed: Date;
  expiresAt?: Date;
}

export interface MemoryContent {
  summary: string;
  details: Record<string, any>;
  outcome: 'success' | 'failure' | 'partial' | 'unknown';
  confidence?: number;
  learnings?: string[];
  warnings?: string[];
  related?: string[]; // IDs of related memories
}

export interface MemoryMetadata {
  projectId?: string;
  userId?: string;
  agent?: AgentType;
  decisionType?: DecisionType;
  phase?: string;
  sessionId?: string;
  cost?: {
    tokens?: number;
    duration?: number;
    apiCalls?: number;
  };
  context?: Record<string, any>;
}

export interface MemoryQuery {
  type?: MemoryType | MemoryType[];
  agent?: AgentType;
  projectId?: string;
  tags?: string[];
  outcome?: 'success' | 'failure' | 'partial';
  dateRange?: { start: Date; end: Date };
  minPriority?: number;
  minConfidence?: number;
  limit?: number;
  offset?: number;
  sortBy?: 'timestamp' | 'priority' | 'accessCount' | 'confidence';
  sortOrder?: 'asc' | 'desc';
  searchText?: string;
  includeExpired?: boolean;
}

export interface MemoryStats {
  totalMemories: number;
  byType: Map<MemoryType, number>;
  byOutcome: Map<string, number>;
  averagePriority: number;
  averageAccessCount: number;
  oldestMemory?: Date;
  newestMemory?: Date;
  totalSize: number; // Estimated bytes
  expiringCount: number; // Memories expiring within 7 days
}

export interface MemoryCleanupConfig {
  maxMemories: number;
  maxAge: number; // Days
  minPriority: number; // Remove memories below this priority
  minAccessCount: number; // Remove rarely accessed memories
  preserveTypes?: MemoryType[]; // Never delete these types
}

export interface MemoryInsight {
  pattern: string;
  frequency: number;
  successRate: number;
  examples: string[]; // Memory IDs
  recommendation: string;
}

// ============================================================================
// Memory Manager
// ============================================================================

export class MemoryManager {
  private memories: Map<string, Memory> = new Map();
  private readonly defaultMaxMemories = 100000;
  private readonly defaultMaxAge = 90; // days
  private readonly defaultMinPriority = 20;

  /**
   * Store a new memory
   */
  async storeMemory(
    type: MemoryType,
    content: MemoryContent,
    metadata: MemoryMetadata,
    options: {
      tags?: string[];
      priority?: number;
      expiresIn?: number; // Days
      embedding?: number[];
    } = {}
  ): Promise<Memory> {
    try {
      const id = this.generateMemoryId(type);
      const now = new Date();

      const memory: Memory = {
        id,
        type,
        timestamp: now,
        content,
        metadata,
        embedding: options.embedding,
        tags: options.tags || [],
        priority: options.priority ?? this.calculateDefaultPriority(type, content),
        accessCount: 0,
        lastAccessed: now,
        expiresAt: options.expiresIn
          ? new Date(now.getTime() + options.expiresIn * 24 * 60 * 60 * 1000)
          : undefined,
      };

      this.memories.set(id, memory);

      logger.info('Memory stored', {
        id,
        type,
        priority: memory.priority,
        tags: memory.tags,
      });

      return memory;
    } catch (error) {
      logger.error('Failed to store memory', { error, type });
      throw error;
    }
  }

  /**
   * Retrieve a memory by ID
   */
  getMemory(id: string): Memory | undefined {
    const memory = this.memories.get(id);
    
    if (memory) {
      // Update access tracking
      memory.accessCount++;
      memory.lastAccessed = new Date();
      
      // Check if expired
      if (memory.expiresAt && new Date() > memory.expiresAt) {
        this.memories.delete(id);
        logger.info('Expired memory accessed and removed', { id });
        return undefined;
      }
    }

    return memory;
  }

  /**
   * Query memories based on criteria
   */
  queryMemories(query: MemoryQuery): Memory[] {
    let results = Array.from(this.memories.values());

    // Filter by type
    if (query.type) {
      const types = Array.isArray(query.type) ? query.type : [query.type];
      results = results.filter(m => types.includes(m.type));
    }

    // Filter by agent
    if (query.agent) {
      results = results.filter(m => m.metadata.agent === query.agent);
    }

    // Filter by project
    if (query.projectId) {
      results = results.filter(m => m.metadata.projectId === query.projectId);
    }

    // Filter by tags
    if (query.tags && query.tags.length > 0) {
      results = results.filter(m =>
        query.tags!.some(tag => m.tags.includes(tag))
      );
    }

    // Filter by outcome
    if (query.outcome) {
      results = results.filter(m => m.content.outcome === query.outcome);
    }

    // Filter by date range
    if (query.dateRange) {
      results = results.filter(m =>
        m.timestamp >= query.dateRange!.start &&
        m.timestamp <= query.dateRange!.end
      );
    }

    // Filter by priority
    if (query.minPriority !== undefined) {
      results = results.filter(m => m.priority >= query.minPriority!);
    }

    // Filter by confidence
    if (query.minConfidence !== undefined) {
      results = results.filter(m =>
        m.content.confidence !== undefined &&
        m.content.confidence >= query.minConfidence!
      );
    }

    // Filter expired
    if (!query.includeExpired) {
      const now = new Date();
      results = results.filter(m => !m.expiresAt || m.expiresAt > now);
    }

    // Search text
    if (query.searchText) {
      const searchLower = query.searchText.toLowerCase();
      results = results.filter(m =>
        m.content.summary.toLowerCase().includes(searchLower) ||
        JSON.stringify(m.content.details).toLowerCase().includes(searchLower)
      );
    }

    // Sort
    const sortBy = query.sortBy || 'timestamp';
    const sortOrder = query.sortOrder || 'desc';
    results.sort((a, b) => {
      let aVal: any, bVal: any;

      switch (sortBy) {
        case 'timestamp':
          aVal = a.timestamp.getTime();
          bVal = b.timestamp.getTime();
          break;
        case 'priority':
          aVal = a.priority;
          bVal = b.priority;
          break;
        case 'accessCount':
          aVal = a.accessCount;
          bVal = b.accessCount;
          break;
        case 'confidence':
          aVal = a.content.confidence || 0;
          bVal = b.content.confidence || 0;
          break;
        default:
          aVal = a.timestamp.getTime();
          bVal = b.timestamp.getTime();
      }

      return sortOrder === 'asc' ? aVal - bVal : bVal - aVal;
    });

    // Pagination
    if (query.offset !== undefined) {
      results = results.slice(query.offset);
    }
    if (query.limit !== undefined) {
      results = results.slice(0, query.limit);
    }

    return results;
  }

  /**
   * Update an existing memory
   */
  updateMemory(
    id: string,
    updates: {
      content?: Partial<MemoryContent>;
      metadata?: Partial<MemoryMetadata>;
      tags?: string[];
      priority?: number;
      expiresAt?: Date;
    }
  ): Memory | undefined {
    const memory = this.memories.get(id);
    
    if (!memory) {
      logger.warn('Memory not found for update', { id });
      return undefined;
    }

    if (updates.content) {
      memory.content = { ...memory.content, ...updates.content };
    }

    if (updates.metadata) {
      memory.metadata = { ...memory.metadata, ...updates.metadata };
    }

    if (updates.tags) {
      memory.tags = updates.tags;
    }

    if (updates.priority !== undefined) {
      memory.priority = updates.priority;
    }

    if (updates.expiresAt !== undefined) {
      memory.expiresAt = updates.expiresAt;
    }

    logger.info('Memory updated', { id, updates: Object.keys(updates) });
    return memory;
  }

  /**
   * Delete a memory
   */
  deleteMemory(id: string): boolean {
    const deleted = this.memories.delete(id);
    
    if (deleted) {
      logger.info('Memory deleted', { id });
    }

    return deleted;
  }

  /**
   * Link related memories
   */
  linkMemories(memoryId: string, relatedIds: string[]): void {
    const memory = this.memories.get(memoryId);
    
    if (!memory) {
      logger.warn('Memory not found for linking', { memoryId });
      return;
    }

    const existing = memory.content.related || [];
    memory.content.related = [...new Set([...existing, ...relatedIds])];

    logger.info('Memories linked', {
      memoryId,
      linkedCount: relatedIds.length,
      totalRelated: memory.content.related.length,
    });
  }

  /**
   * Get related memories
   */
  getRelatedMemories(memoryId: string, maxDepth: number = 2): Memory[] {
    const visited = new Set<string>();
    const related: Memory[] = [];

    const traverse = (id: string, depth: number) => {
      if (depth > maxDepth || visited.has(id)) {
        return;
      }

      visited.add(id);
      const memory = this.memories.get(id);
      
      if (!memory) {
        return;
      }

      if (id !== memoryId) {
        related.push(memory);
      }

      if (memory.content.related) {
        memory.content.related.forEach(relId => traverse(relId, depth + 1));
      }
    };

    traverse(memoryId, 0);
    return related;
  }

  /**
   * Extract patterns and insights from memories
   */
  extractInsights(query: MemoryQuery): MemoryInsight[] {
    const memories = this.queryMemories(query);
    const insights: MemoryInsight[] = [];

    // Group by tags for pattern recognition
    const tagGroups = new Map<string, Memory[]>();
    memories.forEach(memory => {
      memory.tags.forEach(tag => {
        if (!tagGroups.has(tag)) {
          tagGroups.set(tag, []);
        }
        tagGroups.get(tag)!.push(memory);
      });
    });

    // Analyze each tag group
    tagGroups.forEach((group, tag) => {
      if (group.length >= 3) { // Minimum for pattern
        const successCount = group.filter(m => m.content.outcome === 'success').length;
        const successRate = successCount / group.length;

        let recommendation = '';
        if (successRate > 0.8) {
          recommendation = `Pattern "${tag}" has high success rate. Continue using this approach.`;
        } else if (successRate < 0.3) {
          recommendation = `Pattern "${tag}" has low success rate. Consider alternative approaches.`;
        } else {
          recommendation = `Pattern "${tag}" has mixed results. Analyze individual cases for improvement.`;
        }

        insights.push({
          pattern: tag,
          frequency: group.length,
          successRate,
          examples: group.slice(0, 5).map(m => m.id),
          recommendation,
        });
      }
    });

    return insights.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Get memory statistics
   */
  getStatistics(): MemoryStats {
    const memories = Array.from(this.memories.values());
    
    const byType = new Map<MemoryType, number>();
    const byOutcome = new Map<string, number>();
    let totalPriority = 0;
    let totalAccessCount = 0;
    let oldestMemory: Date | undefined;
    let newestMemory: Date | undefined;
    let totalSize = 0;
    let expiringCount = 0;

    const sevenDaysFromNow = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    memories.forEach(memory => {
      // Count by type
      byType.set(memory.type, (byType.get(memory.type) || 0) + 1);

      // Count by outcome
      byOutcome.set(memory.content.outcome, (byOutcome.get(memory.content.outcome) || 0) + 1);

      // Sum for averages
      totalPriority += memory.priority;
      totalAccessCount += memory.accessCount;

      // Track oldest/newest
      if (!oldestMemory || memory.timestamp < oldestMemory) {
        oldestMemory = memory.timestamp;
      }
      if (!newestMemory || memory.timestamp > newestMemory) {
        newestMemory = memory.timestamp;
      }

      // Estimate size
      totalSize += JSON.stringify(memory).length;

      // Count expiring
      if (memory.expiresAt && memory.expiresAt < sevenDaysFromNow) {
        expiringCount++;
      }
    });

    return {
      totalMemories: memories.length,
      byType,
      byOutcome,
      averagePriority: memories.length > 0 ? totalPriority / memories.length : 0,
      averageAccessCount: memories.length > 0 ? totalAccessCount / memories.length : 0,
      oldestMemory,
      newestMemory,
      totalSize,
      expiringCount,
    };
  }

  /**
   * Clean up old/low-priority memories
   */
  async cleanup(config?: Partial<MemoryCleanupConfig>): Promise<{
    removed: number;
    kept: number;
    memoryIds: string[];
  }> {
    const fullConfig: MemoryCleanupConfig = {
      maxMemories: config?.maxMemories || this.defaultMaxMemories,
      maxAge: config?.maxAge || this.defaultMaxAge,
      minPriority: config?.minPriority || this.defaultMinPriority,
      minAccessCount: config?.minAccessCount || 1,
      preserveTypes: config?.preserveTypes || [],
    };

    const now = new Date();
    const maxAgeDate = new Date(now.getTime() - fullConfig.maxAge * 24 * 60 * 60 * 1000);
    const toRemove: string[] = [];

    this.memories.forEach((memory, id) => {
      // Preserve certain types
      if (fullConfig.preserveTypes!.includes(memory.type)) {
        return;
      }

      // Remove if expired
      if (memory.expiresAt && now > memory.expiresAt) {
        toRemove.push(id);
        return;
      }

      // Remove if too old
      if (memory.timestamp < maxAgeDate) {
        toRemove.push(id);
        return;
      }

      // Remove if low priority and rarely accessed
      if (
        memory.priority < fullConfig.minPriority &&
        memory.accessCount < fullConfig.minAccessCount
      ) {
        toRemove.push(id);
        return;
      }
    });

    // If still over limit, remove lowest priority
    if (this.memories.size - toRemove.length > fullConfig.maxMemories) {
      const sorted = Array.from(this.memories.entries())
        .filter(([id]) => !toRemove.includes(id))
        .filter(([, memory]) => !fullConfig.preserveTypes!.includes(memory.type))
        .sort((a, b) => a[1].priority - b[1].priority);

      const excess = this.memories.size - toRemove.length - fullConfig.maxMemories;
      sorted.slice(0, excess).forEach(([id]) => toRemove.push(id));
    }

    // Remove memories
    toRemove.forEach(id => this.memories.delete(id));

    logger.info('Memory cleanup completed', {
      removed: toRemove.length,
      kept: this.memories.size,
      config: fullConfig,
    });

    return {
      removed: toRemove.length,
      kept: this.memories.size,
      memoryIds: toRemove,
    };
  }

  /**
   * Export memories for backup
   */
  exportMemories(query?: MemoryQuery): string {
    const memories = query ? this.queryMemories(query) : Array.from(this.memories.values());
    return JSON.stringify(memories, null, 2);
  }

  /**
   * Import memories from backup
   */
  importMemories(json: string): { imported: number; errors: number } {
    try {
      const memories: Memory[] = JSON.parse(json);
      let imported = 0;
      let errors = 0;

      memories.forEach(memory => {
        try {
          // Restore timestamps as Date objects
          memory.timestamp = new Date(memory.timestamp);
          memory.lastAccessed = new Date(memory.lastAccessed);
          if (memory.expiresAt) {
            memory.expiresAt = new Date(memory.expiresAt);
          }

          this.memories.set(memory.id, memory);
          imported++;
        } catch (error) {
          logger.error('Failed to import memory', { error, memoryId: memory.id });
          errors++;
        }
      });

      logger.info('Memories imported', { imported, errors });
      return { imported, errors };
    } catch (error) {
      logger.error('Failed to parse import JSON', { error });
      throw error;
    }
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private generateMemoryId(type: MemoryType): string {
    return `mem_${type}_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private calculateDefaultPriority(type: MemoryType, content: MemoryContent): number {
    let priority = 50; // Base priority

    // Adjust by type importance
    const typeMultipliers: Record<MemoryType, number> = {
      // AI Engine internal types
      [MemoryType.COUNCIL_DECISION]: 1.5,
      [MemoryType.ERROR_RESOLUTION]: 1.4,
      [MemoryType.APB_PHASE]: 1.3,
      [MemoryType.AGENT_EXECUTION]: 1.0,
      [MemoryType.CODE_PATTERN]: 1.2,
      [MemoryType.HEALING_SESSION]: 1.3,
      [MemoryType.DECISION_EXPLANATION]: 1.1,
      [MemoryType.TEST_RESULT]: 0.8,
      [MemoryType.DEPLOYMENT]: 1.2,
      
      // API memory types
      [MemoryType.USER_GOAL]: 1.4,
      [MemoryType.CODE_SNIPPET]: 1.0,
      [MemoryType.ERROR_MESSAGE]: 1.3,
      [MemoryType.ARCHITECTURE_DECISION]: 1.5,
      [MemoryType.AGENT_CONVERSATION]: 0.9,
      [MemoryType.SECURITY_FINDING]: 1.4,
      [MemoryType.DEPLOYMENT_CONFIG]: 1.2,
    };

    priority *= typeMultipliers[type] || 1.0;

    // Boost successful outcomes
    if (content.outcome === 'success') {
      priority *= 1.2;
    } else if (content.outcome === 'failure' && content.learnings) {
      priority *= 1.1; // Failures with learnings are valuable
    }

    // Boost high confidence
    if (content.confidence && content.confidence > 80) {
      priority *= 1.1;
    }

    return Math.min(Math.round(priority), 100);
  }
}

// Export singleton instance
export const memoryManager = new MemoryManager();
