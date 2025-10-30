import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer/observability/logger';
import { v4 as uuidv4 } from 'uuid';

export interface ErrorPattern {
  patternId: string;
  errorPattern: string; // Regex or string pattern
  stackTracePattern?: string;
  rootCause: string;
  solution: string;
  fixTemplate: string; // Code patch template
  confidence: number; // 0-1
  successCount: number; // How many times this fix worked
  totalAttempts: number; // How many times this pattern was tried
  category: string; // Error type category
  tags?: string[];
  createdAt: Date;
  lastUsedAt?: Date;
}

export interface PatternMatch {
  patternId: string;
  confidence: number;
  similarity: number;
  solution: string;
  fixTemplate: string;
  successRate: number;
}

/**
 * Error Pattern Matcher
 * 
 * Maintains a database of known error patterns and their solutions
 * for fast error resolution without full AI analysis
 * 
 * Features:
 * - Pattern matching using string similarity
 * - Confidence scoring based on past success
 * - Learning from successful fixes
 * - Pattern evolution over time
 * - Fast lookup for common errors
 */
export class ErrorPatternMatcher {
  private prisma: PrismaClient;
  private patterns: Map<string, ErrorPattern>;
  private readonly minConfidenceThreshold = 0.6;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
    this.patterns = new Map();

    this.loadPatternsFromDatabase();
    logger.info('ErrorPatternMatcher initialized');
  }

  /**
   * Match an error against known patterns
   */
  async match(
    errorMessage: string,
    stackTrace?: string
  ): Promise<PatternMatch | null> {
    logger.debug('Matching error pattern', {
      errorMessageLength: errorMessage.length,
      hasStackTrace: !!stackTrace,
    });

    let bestMatch: PatternMatch | null = null;
    let highestScore = this.minConfidenceThreshold;

    for (const pattern of this.patterns.values()) {
      const score = this.calculateMatchScore(
        errorMessage,
        stackTrace || '',
        pattern
      );

      if (score > highestScore) {
        highestScore = score;
        const successRate =
          pattern.successCount / Math.max(pattern.totalAttempts, 1);

        bestMatch = {
          patternId: pattern.patternId,
          confidence: pattern.confidence,
          similarity: score,
          solution: pattern.solution,
          fixTemplate: pattern.fixTemplate,
          successRate,
        };
      }
    }

    if (bestMatch) {
      logger.info('Pattern match found', {
        patternId: bestMatch.patternId,
        confidence: bestMatch.confidence,
        similarity: bestMatch.similarity,
        successRate: bestMatch.successRate,
      });

      // Update last used timestamp
      const pattern = this.patterns.get(bestMatch.patternId);
      if (pattern) {
        pattern.lastUsedAt = new Date();
        await this.updatePattern(pattern);
      }
    } else {
      logger.debug('No pattern match found', {
        errorMessage: errorMessage.substring(0, 100),
      });
    }

    return bestMatch;
  }

  /**
   * Add a new pattern from a successful fix
   */
  async addPattern(patternData: Omit<ErrorPattern, 'patternId' | 'createdAt'>): Promise<string> {
    const patternId = uuidv4();

    const pattern: ErrorPattern = {
      patternId,
      ...patternData,
      createdAt: new Date(),
    };

    // Store in memory
    this.patterns.set(patternId, pattern);

    // Store in database (using AuditLog for pattern storage)
    await this.prisma.auditLog.create({
      data: {
        userId: 'system',
        action: 'error_pattern_learned',
        resource: 'error_pattern',
        resourceId: patternId,
        details: {
          errorPattern: pattern.errorPattern,
          rootCause: pattern.rootCause,
          solution: pattern.solution,
          confidence: pattern.confidence,
          category: pattern.category,
        } as any,
        ipAddress: 'internal',
        userAgent: 'autonomous-debugger',
        timestamp: new Date(),
      },
    });

    logger.info('New error pattern added', {
      patternId,
      category: pattern.category,
      confidence: pattern.confidence,
    });

    return patternId;
  }

  /**
   * Update pattern statistics after use
   */
  async updatePattern(pattern: ErrorPattern): Promise<void> {
    this.patterns.set(pattern.patternId, pattern);

    // Update in database
    await this.prisma.auditLog.updateMany({
      where: {
        action: 'error_pattern_learned',
        resourceId: pattern.patternId,
      },
      data: {
        details: {
          errorPattern: pattern.errorPattern,
          rootCause: pattern.rootCause,
          solution: pattern.solution,
          confidence: pattern.confidence,
          category: pattern.category,
          successCount: pattern.successCount,
          totalAttempts: pattern.totalAttempts,
          lastUsedAt: pattern.lastUsedAt,
        } as any,
      },
    });
  }

  /**
   * Record successful use of a pattern
   */
  async recordSuccess(patternId: string): Promise<void> {
    const pattern = this.patterns.get(patternId);
    if (!pattern) {
      return;
    }

    pattern.successCount++;
    pattern.totalAttempts++;
    pattern.lastUsedAt = new Date();

    // Update confidence based on success rate
    const successRate = pattern.successCount / pattern.totalAttempts;
    pattern.confidence = Math.min(
      0.95,
      pattern.confidence * 0.7 + successRate * 0.3
    );

    await this.updatePattern(pattern);

    logger.info('Pattern success recorded', {
      patternId,
      successCount: pattern.successCount,
      totalAttempts: pattern.totalAttempts,
      newConfidence: pattern.confidence,
    });
  }

  /**
   * Record failed use of a pattern
   */
  async recordFailure(patternId: string): Promise<void> {
    const pattern = this.patterns.get(patternId);
    if (!pattern) {
      return;
    }

    pattern.totalAttempts++;
    pattern.lastUsedAt = new Date();

    // Lower confidence
    const successRate = pattern.successCount / pattern.totalAttempts;
    pattern.confidence = Math.max(
      0.3,
      pattern.confidence * 0.7 + successRate * 0.3
    );

    await this.updatePattern(pattern);

    logger.warn('Pattern failure recorded', {
      patternId,
      successCount: pattern.successCount,
      totalAttempts: pattern.totalAttempts,
      newConfidence: pattern.confidence,
    });
  }

  /**
   * Get all patterns for a category
   */
  getPatternsByCategory(category: string): ErrorPattern[] {
    return Array.from(this.patterns.values()).filter(
      (p) => p.category === category
    );
  }

  /**
   * Get top performing patterns
   */
  getTopPatterns(limit: number = 10): ErrorPattern[] {
    return Array.from(this.patterns.values())
      .sort((a, b) => {
        const aSuccessRate = a.successCount / Math.max(a.totalAttempts, 1);
        const bSuccessRate = b.successCount / Math.max(b.totalAttempts, 1);
        return bSuccessRate - aSuccessRate;
      })
      .slice(0, limit);
  }

  /**
   * Get pattern count
   */
  async getPatternCount(): Promise<number> {
    return this.patterns.size;
  }

  /**
   * Get pattern statistics
   */
  getStatistics(): {
    totalPatterns: number;
    averageConfidence: number;
    categoryCounts: Record<string, number>;
    topCategories: { category: string; count: number }[];
  } {
    const patterns = Array.from(this.patterns.values());

    const categoryCounts: Record<string, number> = {};
    let totalConfidence = 0;

    for (const pattern of patterns) {
      categoryCounts[pattern.category] =
        (categoryCounts[pattern.category] || 0) + 1;
      totalConfidence += pattern.confidence;
    }

    const topCategories = Object.entries(categoryCounts)
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalPatterns: patterns.length,
      averageConfidence: patterns.length > 0 ? totalConfidence / patterns.length : 0,
      categoryCounts,
      topCategories,
    };
  }

  /**
   * Remove low-confidence patterns (cleanup)
   */
  async cleanupLowConfidencePatterns(
    minConfidence: number = 0.3,
    minAttempts: number = 5
  ): Promise<number> {
    const patternsToRemove: string[] = [];

    for (const pattern of this.patterns.values()) {
      if (
        pattern.confidence < minConfidence &&
        pattern.totalAttempts >= minAttempts
      ) {
        patternsToRemove.push(pattern.patternId);
      }
    }

    for (const patternId of patternsToRemove) {
      this.patterns.delete(patternId);

      // Remove from database
      await this.prisma.auditLog.deleteMany({
        where: {
          action: 'error_pattern_learned',
          resourceId: patternId,
        },
      });
    }

    logger.info('Low confidence patterns cleaned up', {
      count: patternsToRemove.length,
      minConfidence,
      minAttempts,
    });

    return patternsToRemove.length;
  }

  // Private helper methods

  /**
   * Load patterns from database on initialization
   */
  private async loadPatternsFromDatabase(): Promise<void> {
    try {
      const auditLogs = await this.prisma.auditLog.findMany({
        where: {
          action: 'error_pattern_learned',
        },
      });

      for (const log of auditLogs) {
        const details = log.details as any;

        const pattern: ErrorPattern = {
          patternId: log.resourceId!,
          errorPattern: details.errorPattern,
          rootCause: details.rootCause,
          solution: details.solution,
          fixTemplate: details.fixTemplate || '',
          confidence: details.confidence,
          successCount: details.successCount || 1,
          totalAttempts: details.totalAttempts || 1,
          category: details.category,
          tags: details.tags,
          createdAt: log.timestamp,
          lastUsedAt: details.lastUsedAt,
        };

        this.patterns.set(pattern.patternId, pattern);
      }

      logger.info('Patterns loaded from database', {
        count: this.patterns.size,
      });
    } catch (error: any) {
      logger.error('Failed to load patterns from database', {
        error: error.message,
      });
    }
  }

  /**
   * Calculate similarity score between error and pattern
   */
  private calculateMatchScore(
    errorMessage: string,
    stackTrace: string,
    pattern: ErrorPattern
  ): number {
    // Normalize strings
    const normalizedError = errorMessage.toLowerCase().trim();
    const normalizedPattern = pattern.errorPattern.toLowerCase().trim();

    // Calculate string similarity
    const messageSimilarity = this.stringSimilarity(
      normalizedError,
      normalizedPattern
    );

    // If pattern has stack trace, also check that
    let stackSimilarity = 1.0;
    if (pattern.stackTracePattern && stackTrace) {
      const normalizedStack = stackTrace.toLowerCase().trim();
      const normalizedStackPattern = pattern.stackTracePattern
        .toLowerCase()
        .trim();
      stackSimilarity = this.stringSimilarity(
        normalizedStack,
        normalizedStackPattern
      );
    }

    // Weighted average (message more important than stack)
    const similarity = messageSimilarity * 0.7 + stackSimilarity * 0.3;

    // Factor in pattern confidence and success rate
    const successRate =
      pattern.successCount / Math.max(pattern.totalAttempts, 1);
    const finalScore = similarity * 0.6 + pattern.confidence * 0.3 + successRate * 0.1;

    return finalScore;
  }

  /**
   * Calculate string similarity using Levenshtein-based approach
   */
  private stringSimilarity(str1: string, str2: string): number {
    if (str1 === str2) return 1.0;
    if (str1.length === 0 || str2.length === 0) return 0.0;

    // Use simplified Jaccard similarity for performance
    const set1 = new Set(str1.split(/\s+/));
    const set2 = new Set(str2.split(/\s+/));

    const intersection = new Set([...set1].filter((x) => set2.has(x)));
    const union = new Set([...set1, ...set2]);

    return intersection.size / union.size;
  }
}
