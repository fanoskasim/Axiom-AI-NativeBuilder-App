/**
 * Decision Tracker
 * 
 * Tracks and analyzes all AI decisions across the system:
 * - Records decision history with full context
 * - Analyzes decision patterns and trends
 * - Tracks decision quality and outcomes
 * - Identifies decision bottlenecks
 * - Provides decision audit trail
 * - Enables decision replay and what-if analysis
 * 
 * Use Cases:
 * - Audit trail for compliance
 * - Performance analysis
 * - Decision quality improvement
 * - Pattern recognition
 * - Failure analysis
 */

import { logger, AgentType, MemoryType } from '@axiom/shared-layer';
import { DecisionType, DecisionExplanation } from '../explainability/explainabilityEngine';
import { memoryManager } from './MemoryManager';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface DecisionRecord {
  id: string;
  timestamp: Date;
  decisionType: DecisionType;
  description: string;
  maker: DecisionMaker;
  context: DecisionContext;
  outcome: DecisionOutcome;
  explanation?: DecisionExplanation;
  relatedDecisions: string[]; // IDs of related decisions
  impactScore: number; // 0-100, how important this decision was
  qualityScore?: number; // 0-100, assessed after outcome
  metadata: Record<string, any>;
}

export interface DecisionMaker {
  type: 'agent' | 'council' | 'human' | 'automated';
  agent?: AgentType;
  councilSession?: string;
  userId?: string;
}

export interface DecisionContext {
  projectId?: string;
  phase?: string;
  sessionId?: string;
  parentDecision?: string; // ID of decision that led to this one
  constraints: string[];
  requirements: string[];
  availableOptions: number;
}

export interface DecisionOutcome {
  status: 'pending' | 'executed' | 'succeeded' | 'failed' | 'reverted';
  actualImpact?: string;
  metricsChange?: Record<string, number>;
  userSatisfaction?: number; // 1-5 stars
  errorsCaused?: number;
  issuesResolved?: number;
  timeTaken?: number; // milliseconds
  costIncurred?: number;
}

export interface DecisionQuery {
  decisionType?: DecisionType;
  maker?: Partial<DecisionMaker>;
  projectId?: string;
  dateRange?: { start: Date; end: Date };
  outcome?: string;
  minImpactScore?: number;
  minQualityScore?: number;
  includeRelated?: boolean;
  limit?: number;
}

export interface DecisionPattern {
  pattern: string;
  description: string;
  frequency: number;
  successRate: number;
  avgQualityScore: number;
  examples: string[]; // Decision IDs
  recommendation: string;
}

export interface DecisionTrend {
  period: 'hour' | 'day' | 'week' | 'month';
  dataPoints: Array<{
    timestamp: Date;
    decisionCount: number;
    successRate: number;
    avgQualityScore: number;
    avgImpactScore: number;
  }>;
}

export interface DecisionAnalysis {
  totalDecisions: number;
  byType: Map<DecisionType, number>;
  byMaker: Map<string, number>;
  byOutcome: Map<string, number>;
  averageQuality: number;
  averageImpact: number;
  successRate: number;
  topPatterns: DecisionPattern[];
  bottlenecks: Array<{
    type: DecisionType;
    avgTimeTaken: number;
    failureRate: number;
  }>;
  improvements: string[];
}

export interface DecisionReplay {
  originalDecision: DecisionRecord;
  alternativeScenarios: Array<{
    scenario: string;
    predictedOutcome: string;
    confidence: number;
  }>;
  optimalDecision?: string;
  reasoning: string;
}

// ============================================================================
// Decision Tracker
// ============================================================================

export class DecisionTracker {
  private decisions: Map<string, DecisionRecord> = new Map();
  private readonly maxDecisions = 50000;

  /**
   * Record a new decision
   */
  async recordDecision(
    decisionType: DecisionType,
    description: string,
    maker: DecisionMaker,
    context: DecisionContext,
    options: {
      explanation?: DecisionExplanation;
      impactScore?: number;
      metadata?: Record<string, any>;
    } = {}
  ): Promise<DecisionRecord> {
    try {
      const id = this.generateDecisionId();
      
      const decision: DecisionRecord = {
        id,
        timestamp: new Date(),
        decisionType,
        description,
        maker,
        context,
        outcome: {
          status: 'pending',
        },
        explanation: options.explanation,
        relatedDecisions: [],
        impactScore: options.impactScore ?? this.estimateImpactScore(decisionType, context),
        metadata: options.metadata || {},
      };

      this.decisions.set(id, decision);

      // Store in memory system
      await memoryManager.storeMemory(
        MemoryType.DECISION_EXPLANATION,
        {
          summary: description,
          details: { decisionType, maker, context },
          outcome: 'unknown',
        },
        {
          projectId: context.projectId,
          agent: maker.agent,
          decisionType,
          sessionId: context.sessionId,
        },
        {
          tags: [decisionType, maker.type],
          priority: decision.impactScore,
        }
      );

      logger.info('Decision recorded', {
        id,
        decisionType,
        maker: maker.type,
        impactScore: decision.impactScore,
      });

      return decision;
    } catch (error) {
      logger.error('Failed to record decision', { error, decisionType });
      throw error;
    }
  }

  /**
   * Update decision outcome
   */
  updateOutcome(
    decisionId: string,
    outcome: Partial<DecisionOutcome>,
    qualityScore?: number
  ): DecisionRecord | undefined {
    const decision = this.decisions.get(decisionId);
    
    if (!decision) {
      logger.warn('Decision not found for outcome update', { decisionId });
      return undefined;
    }

    decision.outcome = { ...decision.outcome, ...outcome };
    
    if (qualityScore !== undefined) {
      decision.qualityScore = qualityScore;
    }

    logger.info('Decision outcome updated', {
      decisionId,
      status: decision.outcome.status,
      qualityScore,
    });

    return decision;
  }

  /**
   * Link related decisions
   */
  linkDecisions(decisionId: string, relatedIds: string[]): void {
    const decision = this.decisions.get(decisionId);
    
    if (!decision) {
      logger.warn('Decision not found for linking', { decisionId });
      return;
    }

    decision.relatedDecisions = [
      ...new Set([...decision.relatedDecisions, ...relatedIds])
    ];

    logger.info('Decisions linked', {
      decisionId,
      linkedCount: relatedIds.length,
      totalRelated: decision.relatedDecisions.length,
    });
  }

  /**
   * Get decision by ID
   */
  getDecision(id: string, includeRelated: boolean = false): DecisionRecord | undefined {
    const decision = this.decisions.get(id);
    
    if (!decision || !includeRelated) {
      return decision;
    }

    // Include related decisions in metadata
    const related = decision.relatedDecisions
      .map(rid => this.decisions.get(rid))
      .filter(d => d !== undefined) as DecisionRecord[];

    return {
      ...decision,
      metadata: {
        ...decision.metadata,
        relatedDecisions: related,
      },
    };
  }

  /**
   * Query decisions
   */
  queryDecisions(query: DecisionQuery): DecisionRecord[] {
    let results = Array.from(this.decisions.values());

    if (query.decisionType) {
      results = results.filter(d => d.decisionType === query.decisionType);
    }

    if (query.maker) {
      if (query.maker.type) {
        results = results.filter(d => d.maker.type === query.maker!.type);
      }
      if (query.maker.agent) {
        results = results.filter(d => d.maker.agent === query.maker!.agent);
      }
    }

    if (query.projectId) {
      results = results.filter(d => d.context.projectId === query.projectId);
    }

    if (query.dateRange) {
      results = results.filter(d =>
        d.timestamp >= query.dateRange!.start &&
        d.timestamp <= query.dateRange!.end
      );
    }

    if (query.outcome) {
      results = results.filter(d => d.outcome.status === query.outcome);
    }

    if (query.minImpactScore !== undefined) {
      results = results.filter(d => d.impactScore >= query.minImpactScore!);
    }

    if (query.minQualityScore !== undefined) {
      results = results.filter(d =>
        d.qualityScore !== undefined &&
        d.qualityScore >= query.minQualityScore!
      );
    }

    // Sort by timestamp descending
    results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    if (query.limit) {
      results = results.slice(0, query.limit);
    }

    return results;
  }

  /**
   * Analyze decision patterns
   */
  analyzePatterns(query?: DecisionQuery): DecisionPattern[] {
    const decisions = query ? this.queryDecisions(query) : Array.from(this.decisions.values());
    const patterns: DecisionPattern[] = [];

    // Group by decision type
    const typeGroups = new Map<DecisionType, DecisionRecord[]>();
    decisions.forEach(decision => {
      if (!typeGroups.has(decision.decisionType)) {
        typeGroups.set(decision.decisionType, []);
      }
      typeGroups.get(decision.decisionType)!.push(decision);
    });

    // Analyze each type
    typeGroups.forEach((group, type) => {
      const successCount = group.filter(d => d.outcome.status === 'succeeded').length;
      const qualityScores = group.filter(d => d.qualityScore !== undefined);
      const avgQuality = qualityScores.length > 0
        ? qualityScores.reduce((sum, d) => sum + d.qualityScore!, 0) / qualityScores.length
        : 0;

      let recommendation = '';
      const successRate = successCount / group.length;
      
      if (successRate > 0.9 && avgQuality > 80) {
        recommendation = `Excellent pattern. Continue this approach for ${type} decisions.`;
      } else if (successRate < 0.5 || avgQuality < 50) {
        recommendation = `Pattern needs improvement. Review failed cases and adjust strategy.`;
      } else {
        recommendation = `Moderate success. Analyze specific failure cases for optimization.`;
      }

      patterns.push({
        pattern: type,
        description: `Decision type: ${type}`,
        frequency: group.length,
        successRate,
        avgQualityScore: avgQuality,
        examples: group.slice(0, 5).map(d => d.id),
        recommendation,
      });
    });

    return patterns.sort((a, b) => b.frequency - a.frequency);
  }

  /**
   * Generate decision trends over time
   */
  generateTrends(
    period: 'hour' | 'day' | 'week' | 'month',
    query?: DecisionQuery
  ): DecisionTrend {
    const decisions = query ? this.queryDecisions(query) : Array.from(this.decisions.values());
    
    const dataPoints = this.groupByPeriod(decisions, period);

    return { period, dataPoints };
  }

  /**
   * Comprehensive analysis of decisions
   */
  analyzeDecisions(query?: DecisionQuery): DecisionAnalysis {
    const decisions = query ? this.queryDecisions(query) : Array.from(this.decisions.values());

    const byType = new Map<DecisionType, number>();
    const byMaker = new Map<string, number>();
    const byOutcome = new Map<string, number>();
    let totalQuality = 0;
    let qualityCount = 0;
    let totalImpact = 0;
    let successCount = 0;

    decisions.forEach(decision => {
      // Count by type
      byType.set(decision.decisionType, (byType.get(decision.decisionType) || 0) + 1);

      // Count by maker
      const makerKey = decision.maker.agent || decision.maker.type;
      byMaker.set(makerKey, (byMaker.get(makerKey) || 0) + 1);

      // Count by outcome
      byOutcome.set(decision.outcome.status, (byOutcome.get(decision.outcome.status) || 0) + 1);

      // Sum quality
      if (decision.qualityScore !== undefined) {
        totalQuality += decision.qualityScore;
        qualityCount++;
      }

      // Sum impact
      totalImpact += decision.impactScore;

      // Count success
      if (decision.outcome.status === 'succeeded') {
        successCount++;
      }
    });

    const topPatterns = this.analyzePatterns(query);
    const bottlenecks = this.identifyBottlenecks(decisions);
    const improvements = this.suggestImprovements(topPatterns, bottlenecks);

    return {
      totalDecisions: decisions.length,
      byType,
      byMaker,
      byOutcome,
      averageQuality: qualityCount > 0 ? totalQuality / qualityCount : 0,
      averageImpact: decisions.length > 0 ? totalImpact / decisions.length : 0,
      successRate: decisions.length > 0 ? successCount / decisions.length : 0,
      topPatterns,
      bottlenecks,
      improvements,
    };
  }

  /**
   * Replay a decision with what-if analysis
   */
  replayDecision(decisionId: string): DecisionReplay | undefined {
    const decision = this.decisions.get(decisionId);
    
    if (!decision) {
      return undefined;
    }

    // Generate alternative scenarios
    const alternativeScenarios = this.generateAlternativeScenarios(decision);
    
    // Identify optimal decision
    const optimal = alternativeScenarios.find(s => s.confidence > 0.9);
    
    // Generate reasoning
    const reasoning = this.generateReplayReasoning(decision, alternativeScenarios);

    return {
      originalDecision: decision,
      alternativeScenarios,
      optimalDecision: optimal?.scenario,
      reasoning,
    };
  }

  /**
   * Get decision chain (parent → children)
   */
  getDecisionChain(decisionId: string): DecisionRecord[] {
    const chain: DecisionRecord[] = [];
    const visited = new Set<string>();

    const traverse = (id: string) => {
      if (visited.has(id)) return;
      
      visited.add(id);
      const decision = this.decisions.get(id);
      
      if (!decision) return;
      
      chain.push(decision);

      // Find children (decisions with this as parent)
      this.decisions.forEach(d => {
        if (d.context.parentDecision === id) {
          traverse(d.id);
        }
      });
    };

    traverse(decisionId);
    return chain;
  }

  /**
   * Calculate decision impact score retrospectively
   */
  calculateImpact(decisionId: string): number {
    const decision = this.decisions.get(decisionId);
    
    if (!decision) return 0;

    let impact = decision.impactScore;

    // Adjust based on outcome
    if (decision.outcome.status === 'succeeded') {
      impact *= 1.2;
    } else if (decision.outcome.status === 'failed') {
      impact *= 0.8;
    }

    // Adjust based on issues resolved/caused
    if (decision.outcome.issuesResolved) {
      impact += decision.outcome.issuesResolved * 5;
    }
    if (decision.outcome.errorsCaused) {
      impact -= decision.outcome.errorsCaused * 3;
    }

    // Adjust based on metrics change
    if (decision.outcome.metricsChange) {
      const metricsImpact = Object.values(decision.outcome.metricsChange).reduce((sum, val) => sum + val, 0);
      impact += metricsImpact / 10;
    }

    return Math.max(0, Math.min(100, impact));
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private generateDecisionId(): string {
    return `dec_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private estimateImpactScore(type: DecisionType, context: DecisionContext): number {
    // Base scores by type
    const baseScores: Record<DecisionType, number> = {
      [DecisionType.ARCHITECTURE]: 90,
      [DecisionType.TECH_STACK]: 85,
      [DecisionType.SECURITY_MEASURE]: 80,
      [DecisionType.DEPLOYMENT_STRATEGY]: 75,
      [DecisionType.FEATURE_IMPLEMENTATION]: 60,
      [DecisionType.BUG_FIX]: 50,
      [DecisionType.CODE_PATTERN]: 40,
      [DecisionType.TEST_STRATEGY]: 55,
      [DecisionType.HEALING_APPROACH]: 65,
      [DecisionType.COUNCIL_DECISION]: 70,
    };

    let score = baseScores[type] || 50;

    // Adjust based on constraints
    if (context.constraints.length > 5) {
      score += 10; // More constraints = higher impact
    }

    // Adjust based on available options
    if (context.availableOptions > 10) {
      score += 5; // More options = more important decision
    }

    return Math.min(100, score);
  }

  private groupByPeriod(
    decisions: DecisionRecord[],
    period: 'hour' | 'day' | 'week' | 'month'
  ): DecisionTrend['dataPoints'] {
    const grouped = new Map<string, DecisionRecord[]>();

    decisions.forEach(decision => {
      const key = this.getPeriodKey(decision.timestamp, period);
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key)!.push(decision);
    });

    return Array.from(grouped.entries()).map(([key, group]) => {
      const successCount = group.filter(d => d.outcome.status === 'succeeded').length;
      const qualityScores = group.filter(d => d.qualityScore !== undefined);
      
      return {
        timestamp: new Date(key),
        decisionCount: group.length,
        successRate: group.length > 0 ? successCount / group.length : 0,
        avgQualityScore: qualityScores.length > 0
          ? qualityScores.reduce((sum, d) => sum + d.qualityScore!, 0) / qualityScores.length
          : 0,
        avgImpactScore: group.reduce((sum, d) => sum + d.impactScore, 0) / group.length,
      };
    }).sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
  }

  private getPeriodKey(date: Date, period: 'hour' | 'day' | 'week' | 'month'): string {
    const d = new Date(date);
    
    if (period === 'hour') {
      d.setMinutes(0, 0, 0);
    } else if (period === 'day') {
      d.setHours(0, 0, 0, 0);
    } else if (period === 'week') {
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - d.getDay());
    } else {
      d.setDate(1);
      d.setHours(0, 0, 0, 0);
    }
    
    return d.toISOString();
  }

  private identifyBottlenecks(decisions: DecisionRecord[]): DecisionAnalysis['bottlenecks'] {
    const bottlenecks: DecisionAnalysis['bottlenecks'] = [];
    const typeGroups = new Map<DecisionType, DecisionRecord[]>();

    decisions.forEach(decision => {
      if (!typeGroups.has(decision.decisionType)) {
        typeGroups.set(decision.decisionType, []);
      }
      typeGroups.get(decision.decisionType)!.push(decision);
    });

    typeGroups.forEach((group, type) => {
      const timeTaken = group.filter(d => d.outcome.timeTaken !== undefined);
      const avgTime = timeTaken.length > 0
        ? timeTaken.reduce((sum, d) => sum + d.outcome.timeTaken!, 0) / timeTaken.length
        : 0;

      const failureCount = group.filter(d => d.outcome.status === 'failed').length;
      const failureRate = group.length > 0 ? failureCount / group.length : 0;

      // Consider it a bottleneck if slow OR high failure rate
      if (avgTime > 10000 || failureRate > 0.3) {
        bottlenecks.push({
          type,
          avgTimeTaken: avgTime,
          failureRate,
        });
      }
    });

    return bottlenecks.sort((a, b) => b.failureRate - a.failureRate);
  }

  private suggestImprovements(
    patterns: DecisionPattern[],
    bottlenecks: DecisionAnalysis['bottlenecks']
  ): string[] {
    const improvements: string[] = [];

    // Suggest improvements for low-success patterns
    patterns.filter(p => p.successRate < 0.6).forEach(pattern => {
      improvements.push(
        `Improve ${pattern.pattern} decision making - current success rate: ${(pattern.successRate * 100).toFixed(1)}%`
      );
    });

    // Suggest improvements for bottlenecks
    bottlenecks.forEach(bottleneck => {
      if (bottleneck.avgTimeTaken > 10000) {
        improvements.push(
          `Optimize ${bottleneck.type} decision process - currently takes ${(bottleneck.avgTimeTaken / 1000).toFixed(1)}s on average`
        );
      }
      if (bottleneck.failureRate > 0.3) {
        improvements.push(
          `Reduce ${bottleneck.type} failure rate - currently at ${(bottleneck.failureRate * 100).toFixed(1)}%`
        );
      }
    });

    return improvements;
  }

  private generateAlternativeScenarios(decision: DecisionRecord): DecisionReplay['alternativeScenarios'] {
    const scenarios: DecisionReplay['alternativeScenarios'] = [];

    // Scenario 1: What if we used a different agent?
    scenarios.push({
      scenario: 'Use different agent/approach',
      predictedOutcome: 'Potentially faster decision with different trade-offs',
      confidence: 0.6,
    });

    // Scenario 2: What if we had more options?
    scenarios.push({
      scenario: 'Consider more alternatives',
      predictedOutcome: 'Better decision quality but longer decision time',
      confidence: 0.7,
    });

    // Scenario 3: What if constraints were relaxed?
    if (decision.context.constraints.length > 0) {
      scenarios.push({
        scenario: 'Relax some constraints',
        predictedOutcome: 'More flexibility leading to potentially better solution',
        confidence: 0.5,
      });
    }

    return scenarios;
  }

  private generateReplayReasoning(
    decision: DecisionRecord,
    alternatives: DecisionReplay['alternativeScenarios']
  ): string {
    const parts: string[] = [];
    
    parts.push(`Original decision: ${decision.description}`);
    parts.push(`Outcome: ${decision.outcome.status}`);
    
    if (decision.qualityScore !== undefined) {
      parts.push(`Quality score: ${decision.qualityScore}/100`);
    }

    parts.push('\nAlternative scenarios considered:');
    alternatives.forEach(alt => {
      parts.push(`- ${alt.scenario} (${(alt.confidence * 100).toFixed(0)}% confidence)`);
      parts.push(`  Expected: ${alt.predictedOutcome}`);
    });

    const highestConfidence = Math.max(...alternatives.map(a => a.confidence));
    if (highestConfidence > 0.8) {
      const best = alternatives.find(a => a.confidence === highestConfidence);
      parts.push(`\nRecommendation: Consider ${best!.scenario} for future similar decisions.`);
    }

    return parts.join('\n');
  }
}

// Export singleton instance
export const decisionTracker = new DecisionTracker();
