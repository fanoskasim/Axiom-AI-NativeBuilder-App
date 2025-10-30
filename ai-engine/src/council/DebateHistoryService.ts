import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer/observability/logger';
import { ConsensusResult, DebateTopic } from './CouncilOrchestrator';

export interface DebateRecord {
  id: string;
  topic: DebateTopic;
  result: ConsensusResult;
  createdAt: Date;
  category?: string;
  tags?: string[];
}

export interface DebatePattern {
  category: string;
  commonResolutions: string[];
  averageRounds: number;
  consensusRate: number;
  participantPatterns: {
    agentType: string;
    proposalSuccessRate: number;
    averageConfidence: number;
  }[];
}

/**
 * Debate History Service
 * 
 * Stores and retrieves past debates for learning and pattern recognition:
 * - Save debate sessions to database
 * - Index by topic/category
 * - Similarity search for related past debates
 * - Extract patterns from successful decisions
 * - Provide context to future debates
 */
export class DebateHistoryService {
  private prisma: PrismaClient;
  private inMemoryCache: Map<string, DebateRecord>;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.inMemoryCache = new Map();

    logger.info('DebateHistoryService initialized');
  }

  /**
   * Save a debate session
   */
  async saveDebate(
    topic: DebateTopic,
    result: ConsensusResult,
    category?: string,
    tags?: string[]
  ): Promise<string> {
    const debateId = topic.id;

    const record: DebateRecord = {
      id: debateId,
      topic,
      result,
      createdAt: new Date(),
      category,
      tags,
    };

    try {
      // Save to database (using AuditLog table for debate history)
      await this.prisma.auditLog.create({
        data: {
          userId: 'system',
          action: 'council_debate',
          resource: 'debate',
          resourceId: debateId,
          details: {
            topic: topic.question,
            category,
            tags,
            result: {
              consensusReached: result.reached,
              finalDecision: result.finalDecision,
              debateRounds: result.debateRounds,
              totalDuration: result.totalDuration,
            },
          } as any,
          ipAddress: 'internal',
          userAgent: 'council-orchestrator',
          timestamp: new Date(),
        },
      });

      // Cache in memory
      this.inMemoryCache.set(debateId, record);

      logger.info('Debate saved to history', {
        debateId,
        category,
        consensusReached: result.reached,
        rounds: result.debateRounds,
      });

      return debateId;
    } catch (error: any) {
      logger.error('Failed to save debate', {
        debateId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Retrieve a debate by ID
   */
  async getDebate(debateId: string): Promise<DebateRecord | null> {
    // Check cache first
    if (this.inMemoryCache.has(debateId)) {
      return this.inMemoryCache.get(debateId)!;
    }

    try {
      const auditLog = await this.prisma.auditLog.findFirst({
        where: {
          action: 'council_debate',
          resourceId: debateId,
        },
      });

      if (!auditLog || !auditLog.details) {
        return null;
      }

      const details = auditLog.details as any;

      const record: DebateRecord = {
        id: debateId,
        topic: {
          id: debateId,
          question: details.topic,
          context: {},
          participantTypes: [],
          priority: 'medium',
        },
        result: details.result,
        createdAt: auditLog.timestamp,
        category: details.category,
        tags: details.tags,
      };

      // Cache it
      this.inMemoryCache.set(debateId, record);

      return record;
    } catch (error: any) {
      logger.error('Failed to retrieve debate', {
        debateId,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Find debates by category
   */
  async findByCategory(
    category: string,
    limit: number = 10
  ): Promise<DebateRecord[]> {
    try {
      const auditLogs = await this.prisma.auditLog.findMany({
        where: {
          action: 'council_debate',
          details: {
            path: ['category'],
            equals: category,
          },
        },
        orderBy: {
          timestamp: 'desc',
        },
        take: limit,
      });

      return auditLogs.map((log) => {
        const details = log.details as any;
        return {
          id: log.resourceId!,
          topic: {
            id: log.resourceId!,
            question: details.topic,
            context: {},
            participantTypes: [],
            priority: 'medium',
          },
          result: details.result,
          createdAt: log.timestamp,
          category: details.category,
          tags: details.tags,
        };
      });
    } catch (error: any) {
      logger.error('Failed to find debates by category', {
        category,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Find debates by tags
   */
  async findByTags(
    tags: string[],
    limit: number = 10
  ): Promise<DebateRecord[]> {
    try {
      // Get all debates and filter by tags (Prisma doesn't support array contains well)
      const allDebates = await this.getAllDebates(100);

      const matchingDebates = allDebates.filter((debate) => {
        if (!debate.tags) return false;
        return tags.some((tag) => debate.tags!.includes(tag));
      });

      return matchingDebates.slice(0, limit);
    } catch (error: any) {
      logger.error('Failed to find debates by tags', {
        tags,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Get all debates (with pagination)
   */
  async getAllDebates(limit: number = 50): Promise<DebateRecord[]> {
    try {
      const auditLogs = await this.prisma.auditLog.findMany({
        where: {
          action: 'council_debate',
        },
        orderBy: {
          timestamp: 'desc',
        },
        take: limit,
      });

      return auditLogs.map((log) => {
        const details = log.details as any;
        return {
          id: log.resourceId!,
          topic: {
            id: log.resourceId!,
            question: details.topic,
            context: {},
            participantTypes: [],
            priority: 'medium',
          },
          result: details.result,
          createdAt: log.timestamp,
          category: details.category,
          tags: details.tags,
        };
      });
    } catch (error: any) {
      logger.error('Failed to get all debates', {
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Find similar debates (simple keyword matching for now)
   * TODO: Implement vector similarity search with embeddings
   */
  async findSimilar(
    question: string,
    limit: number = 5
  ): Promise<DebateRecord[]> {
    try {
      // Extract keywords from question
      const keywords = this.extractKeywords(question);

      // Get recent debates
      const allDebates = await this.getAllDebates(100);

      // Score by keyword matches
      const scoredDebates = allDebates.map((debate) => {
        const topicKeywords = this.extractKeywords(debate.topic.question);
        const matchScore = this.calculateKeywordMatchScore(
          keywords,
          topicKeywords
        );

        return { debate, score: matchScore };
      });

      // Sort by score and return top matches
      scoredDebates.sort((a, b) => b.score - a.score);

      return scoredDebates.slice(0, limit).map((item) => item.debate);
    } catch (error: any) {
      logger.error('Failed to find similar debates', {
        question,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Extract patterns from successful debates
   */
  async extractPatterns(category?: string): Promise<DebatePattern[]> {
    try {
      const debates = category
        ? await this.findByCategory(category, 100)
        : await this.getAllDebates(100);

      if (debates.length === 0) {
        return [];
      }

      // Group by category
      const byCategory = new Map<string, DebateRecord[]>();

      for (const debate of debates) {
        const cat = debate.category || 'uncategorized';
        if (!byCategory.has(cat)) {
          byCategory.set(cat, []);
        }
        byCategory.get(cat)!.push(debate);
      }

      // Extract patterns for each category
      const patterns: DebatePattern[] = [];

      for (const [cat, categoryDebates] of byCategory) {
        const consensusDebates = categoryDebates.filter(
          (d) => d.result.reached
        );

        const pattern: DebatePattern = {
          category: cat,
          commonResolutions: this.extractCommonResolutions(consensusDebates),
          averageRounds:
            categoryDebates.reduce(
              (sum, d) => sum + d.result.debateRounds,
              0
            ) / categoryDebates.length,
          consensusRate: consensusDebates.length / categoryDebates.length,
          participantPatterns: [],
        };

        patterns.push(pattern);
      }

      logger.info('Patterns extracted', {
        categoryCount: patterns.length,
        totalDebates: debates.length,
      });

      return patterns;
    } catch (error: any) {
      logger.error('Failed to extract patterns', {
        category,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Get debate statistics
   */
  async getStatistics(): Promise<{
    totalDebates: number;
    consensusRate: number;
    averageRounds: number;
    averageDuration: number;
    categoryCounts: Record<string, number>;
  }> {
    try {
      const allDebates = await this.getAllDebates(1000);

      const consensusDebates = allDebates.filter((d) => d.result.reached);

      const categoryCounts: Record<string, number> = {};
      for (const debate of allDebates) {
        const cat = debate.category || 'uncategorized';
        categoryCounts[cat] = (categoryCounts[cat] || 0) + 1;
      }

      return {
        totalDebates: allDebates.length,
        consensusRate: consensusDebates.length / allDebates.length,
        averageRounds:
          allDebates.reduce((sum, d) => sum + d.result.debateRounds, 0) /
          allDebates.length,
        averageDuration:
          allDebates.reduce((sum, d) => sum + d.result.totalDuration, 0) /
          allDebates.length,
        categoryCounts,
      };
    } catch (error: any) {
      logger.error('Failed to get statistics', {
        error: error.message,
      });
      return {
        totalDebates: 0,
        consensusRate: 0,
        averageRounds: 0,
        averageDuration: 0,
        categoryCounts: {},
      };
    }
  }

  /**
   * Clear old debates (retention policy)
   */
  async clearOldDebates(daysToKeep: number = 90): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const result = await this.prisma.auditLog.deleteMany({
        where: {
          action: 'council_debate',
          timestamp: {
            lt: cutoffDate,
          },
        },
      });

      logger.info('Old debates cleared', {
        count: result.count,
        daysToKeep,
      });

      // Clear from cache
      for (const [id, record] of this.inMemoryCache.entries()) {
        if (record.createdAt < cutoffDate) {
          this.inMemoryCache.delete(id);
        }
      }

      return result.count;
    } catch (error: any) {
      logger.error('Failed to clear old debates', {
        error: error.message,
      });
      return 0;
    }
  }

  // Private helper methods

  private extractKeywords(text: string): string[] {
    // Simple keyword extraction (remove common words)
    const commonWords = new Set([
      'the',
      'a',
      'an',
      'and',
      'or',
      'but',
      'in',
      'on',
      'at',
      'to',
      'for',
      'of',
      'with',
      'by',
      'from',
      'as',
      'is',
      'was',
      'are',
      'were',
      'be',
      'been',
      'being',
      'have',
      'has',
      'had',
      'do',
      'does',
      'did',
      'will',
      'would',
      'should',
      'could',
      'may',
      'might',
      'can',
      'this',
      'that',
      'these',
      'those',
      'how',
      'what',
      'when',
      'where',
      'which',
      'who',
      'why',
    ]);

    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter((word) => word.length > 2 && !commonWords.has(word));
  }

  private calculateKeywordMatchScore(
    keywords1: string[],
    keywords2: string[]
  ): number {
    if (keywords1.length === 0 || keywords2.length === 0) {
      return 0;
    }

    const set1 = new Set(keywords1);
    const set2 = new Set(keywords2);

    let matches = 0;
    for (const keyword of set1) {
      if (set2.has(keyword)) {
        matches++;
      }
    }

    // Jaccard similarity
    const union = new Set([...keywords1, ...keywords2]);
    return matches / union.size;
  }

  private extractCommonResolutions(debates: DebateRecord[]): string[] {
    // Extract common themes from successful resolutions
    const resolutions = debates.map((d) => d.result.finalDecision);

    // Count keyword frequency
    const keywordFrequency = new Map<string, number>();

    for (const resolution of resolutions) {
      const keywords = this.extractKeywords(resolution);
      for (const keyword of keywords) {
        keywordFrequency.set(
          keyword,
          (keywordFrequency.get(keyword) || 0) + 1
        );
      }
    }

    // Return top 10 most common keywords
    return Array.from(keywordFrequency.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([keyword]) => keyword);
  }
}
