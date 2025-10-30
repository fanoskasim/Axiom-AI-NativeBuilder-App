import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType } from '@axiom/shared-layer';
import { AgentVote, VoteType } from './councilOrchestrator';
import { v4 as uuidv4 } from 'uuid';

/**
 * Conflict Types
 */
export enum ConflictType {
  TECHNICAL_DISAGREEMENT = 'technical_disagreement',
  APPROACH_DIFFERENCE = 'approach_difference',
  PRIORITY_MISMATCH = 'priority_mismatch',
  RESOURCE_CONTENTION = 'resource_contention',
  TIMELINE_CONFLICT = 'timeline_conflict',
  QUALITY_STANDARDS = 'quality_standards',
}

/**
 * Conflict Severity
 */
export enum ConflictSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/**
 * Resolution Strategy
 */
export enum ResolutionStrategy {
  CONSENSUS = 'consensus', // Try to find middle ground
  MAJORITY_VOTE = 'majority_vote', // Go with majority decision
  EXPERT_ARBITRATION = 'expert_arbitration', // Defer to domain expert
  COORDINATOR_DECISION = 'coordinator_decision', // Coordinator makes final call
  COMPROMISE = 'compromise', // Find hybrid solution
  DEFERRED = 'deferred', // Postpone decision
  ESCALATED = 'escalated', // Escalate to human
}

/**
 * Conflict
 */
export interface Conflict {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  description: string;
  involvedAgents: AgentType[];
  positions: Map<AgentType, string>;
  context: Record<string, any>;
  createdAt: Date;
}

/**
 * Resolution
 */
export interface Resolution {
  conflictId: string;
  strategy: ResolutionStrategy;
  decision: string;
  reasoning: string;
  supportingAgents: AgentType[];
  opposingAgents: AgentType[];
  confidence: number;
  timestamp: Date;
  requiresHumanReview: boolean;
}

/**
 * ConflictResolver
 * 
 * Resolves conflicts between agents when they disagree on approaches,
 * priorities, or technical decisions.
 * 
 * Features:
 * - Conflict detection and classification
 * - Multiple resolution strategies
 * - Automatic severity assessment
 * - Expert arbitration
 * - Compromise facilitation
 * - Human escalation when needed
 * 
 * Resolution Process:
 * 1. Detect conflict from votes/opinions
 * 2. Classify conflict type and severity
 * 3. Choose resolution strategy
 * 4. Facilitate resolution
 * 5. Record decision and reasoning
 * 6. Notify involved agents
 */
export class ConflictResolver {
  private activeConflicts: Map<string, Conflict> = new Map();
  private resolutions: Map<string, Resolution> = new Map();
  private resolutionHistory: Resolution[] = [];

  constructor() {
    logger.info('ConflictResolver initialized');
  }

  /**
   * Detect conflicts from voting results
   */
  detectConflictsFromVotes(
    votes: AgentVote[],
    topic: string,
    context: Record<string, any>
  ): Conflict[] {
    const conflicts: Conflict[] = [];

    // Analyze vote distribution
    const approvals = votes.filter((v) => v.vote === VoteType.APPROVE);
    const rejections = votes.filter((v) => v.vote === VoteType.REJECT);
    const revisions = votes.filter((v) => v.vote === VoteType.REQUEST_REVISION);

    // Check for split decisions (close to 50/50)
    const totalVotes = votes.length;
    const approvalRate = approvals.length / totalVotes;
    const rejectionRate = rejections.length / totalVotes;

    if (approvalRate >= 0.4 && rejectionRate >= 0.4) {
      // Significant disagreement
      const conflict = this.createConflict({
        type: ConflictType.APPROACH_DIFFERENCE,
        severity: ConflictSeverity.HIGH,
        description: `Split decision on: ${topic}`,
        involvedAgents: votes.map((v) => v.agentType),
        positions: new Map(
          votes.map((v) => [v.agentType, `${v.vote}: ${v.reasoning}`])
        ),
        context,
      });

      conflicts.push(conflict);

      logger.info('Split decision conflict detected', {
        conflictId: conflict.id,
        approvalRate: approvalRate.toFixed(2),
        rejectionRate: rejectionRate.toFixed(2),
      });
    }

    // Check for revision requests
    if (revisions.length > 0) {
      const conflict = this.createConflict({
        type: ConflictType.QUALITY_STANDARDS,
        severity: revisions.length > totalVotes / 2 ? ConflictSeverity.HIGH : ConflictSeverity.MEDIUM,
        description: `Multiple revision requests on: ${topic}`,
        involvedAgents: revisions.map((v) => v.agentType),
        positions: new Map(
          revisions.map((v) => [v.agentType, v.reasoning])
        ),
        context,
      });

      conflicts.push(conflict);

      logger.info('Quality standards conflict detected', {
        conflictId: conflict.id,
        revisionCount: revisions.length,
      });
    }

    // Check for low confidence votes
    const lowConfidenceVotes = votes.filter((v) => v.confidence < 0.5);
    if (lowConfidenceVotes.length >= totalVotes / 2) {
      const conflict = this.createConflict({
        type: ConflictType.TECHNICAL_DISAGREEMENT,
        severity: ConflictSeverity.MEDIUM,
        description: `Low confidence across agents on: ${topic}`,
        involvedAgents: lowConfidenceVotes.map((v) => v.agentType),
        positions: new Map(
          lowConfidenceVotes.map((v) => [
            v.agentType,
            `Confidence: ${v.confidence}, Reasoning: ${v.reasoning}`,
          ])
        ),
        context,
      });

      conflicts.push(conflict);

      logger.info('Low confidence conflict detected', {
        conflictId: conflict.id,
        lowConfidenceCount: lowConfidenceVotes.length,
      });
    }

    return conflicts;
  }

  /**
   * Create a conflict
   */
  createConflict(params: Omit<Conflict, 'id' | 'createdAt'>): Conflict {
    const conflict: Conflict = {
      id: uuidv4(),
      ...params,
      createdAt: new Date(),
    };

    this.activeConflicts.set(conflict.id, conflict);

    logger.info('Conflict created', {
      conflictId: conflict.id,
      type: conflict.type,
      severity: conflict.severity,
      involvedAgents: conflict.involvedAgents,
    });

    return conflict;
  }

  /**
   * Resolve a conflict
   */
  async resolveConflict(conflictId: string): Promise<Resolution> {
    const conflict = this.activeConflicts.get(conflictId);
    if (!conflict) {
      throw new Error(`Conflict ${conflictId} not found`);
    }

    logger.info('Resolving conflict', {
      conflictId,
      type: conflict.type,
      severity: conflict.severity,
    });

    // Choose resolution strategy based on conflict type and severity
    const strategy = this.chooseResolutionStrategy(conflict);

    // Execute resolution strategy
    const resolution = await this.executeResolutionStrategy(conflict, strategy);

    // Store resolution
    this.resolutions.set(conflictId, resolution);
    this.resolutionHistory.push(resolution);

    // Remove from active conflicts
    this.activeConflicts.delete(conflictId);

    logger.info('Conflict resolved', {
      conflictId,
      strategy: resolution.strategy,
      confidence: resolution.confidence,
      requiresHumanReview: resolution.requiresHumanReview,
    });

    return resolution;
  }

  /**
   * Choose resolution strategy based on conflict characteristics
   */
  private chooseResolutionStrategy(conflict: Conflict): ResolutionStrategy {
    // Critical severity always escalates
    if (conflict.severity === ConflictSeverity.CRITICAL) {
      return ResolutionStrategy.ESCALATED;
    }

    // Check if we have a clear domain expert
    const expertAgent = this.identifyExpertForConflict(conflict);
    if (expertAgent) {
      return ResolutionStrategy.EXPERT_ARBITRATION;
    }

    // For technical disagreements, try consensus first
    if (
      conflict.type === ConflictType.TECHNICAL_DISAGREEMENT ||
      conflict.type === ConflictType.APPROACH_DIFFERENCE
    ) {
      return ResolutionStrategy.CONSENSUS;
    }

    // For priority/timeline conflicts, use coordinator decision
    if (
      conflict.type === ConflictType.PRIORITY_MISMATCH ||
      conflict.type === ConflictType.TIMELINE_CONFLICT
    ) {
      return ResolutionStrategy.COORDINATOR_DECISION;
    }

    // For quality standards, try compromise
    if (conflict.type === ConflictType.QUALITY_STANDARDS) {
      return ResolutionStrategy.COMPROMISE;
    }

    // Default to majority vote
    return ResolutionStrategy.MAJORITY_VOTE;
  }

  /**
   * Execute resolution strategy
   */
  private async executeResolutionStrategy(
    conflict: Conflict,
    strategy: ResolutionStrategy
  ): Promise<Resolution> {
    switch (strategy) {
      case ResolutionStrategy.CONSENSUS:
        return this.resolveByConsensus(conflict);

      case ResolutionStrategy.MAJORITY_VOTE:
        return this.resolveByMajorityVote(conflict);

      case ResolutionStrategy.EXPERT_ARBITRATION:
        return this.resolveByExpertArbitration(conflict);

      case ResolutionStrategy.COORDINATOR_DECISION:
        return this.resolveByCoordinatorDecision(conflict);

      case ResolutionStrategy.COMPROMISE:
        return this.resolveByCompromise(conflict);

      case ResolutionStrategy.DEFERRED:
        return this.resolveByDeferring(conflict);

      case ResolutionStrategy.ESCALATED:
        return this.resolveByEscalation(conflict);

      default:
        throw new Error(`Unknown resolution strategy: ${strategy}`);
    }
  }

  /**
   * Resolve by finding consensus
   */
  private async resolveByConsensus(conflict: Conflict): Promise<Resolution> {
    logger.info('Attempting consensus resolution', { conflictId: conflict.id });

    // Analyze all positions
    const positions = Array.from(conflict.positions.entries());
    const commonGround = this.findCommonGround(positions);

    if (commonGround) {
      return {
        conflictId: conflict.id,
        strategy: ResolutionStrategy.CONSENSUS,
        decision: commonGround.decision,
        reasoning: commonGround.reasoning,
        supportingAgents: conflict.involvedAgents,
        opposingAgents: [],
        confidence: 0.85,
        timestamp: new Date(),
        requiresHumanReview: false,
      };
    }

    // If consensus fails, fall back to compromise
    return this.resolveByCompromise(conflict);
  }

  /**
   * Resolve by majority vote
   */
  private async resolveByMajorityVote(conflict: Conflict): Promise<Resolution> {
    logger.info('Resolving by majority vote', { conflictId: conflict.id });

    // Count positions (simplified - assumes positions contain approval/rejection)
    const positions = Array.from(conflict.positions.entries());
    const supportCount = positions.filter(([agent, pos]) =>
      pos.toLowerCase().includes('approve')
    ).length;
    const opposeCount = positions.length - supportCount;

    const decision =
      supportCount > opposeCount ? 'Approved by majority' : 'Rejected by majority';
    const supportingAgents = positions
      .filter(([agent, pos]) => pos.toLowerCase().includes('approve'))
      .map(([agent]) => agent);
    const opposingAgents = positions
      .filter(([agent, pos]) => !pos.toLowerCase().includes('approve'))
      .map(([agent]) => agent);

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.MAJORITY_VOTE,
      decision,
      reasoning: `Decision made by majority vote: ${supportCount} supporting, ${opposeCount} opposing`,
      supportingAgents,
      opposingAgents,
      confidence: 0.7,
      timestamp: new Date(),
      requiresHumanReview: conflict.severity === ConflictSeverity.HIGH,
    };
  }

  /**
   * Resolve by expert arbitration
   */
  private async resolveByExpertArbitration(conflict: Conflict): Promise<Resolution> {
    logger.info('Resolving by expert arbitration', { conflictId: conflict.id });

    const expertAgent = this.identifyExpertForConflict(conflict);
    if (!expertAgent) {
      // Fall back to majority vote
      return this.resolveByMajorityVote(conflict);
    }

    const expertPosition = conflict.positions.get(expertAgent) || 'No position provided';

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.EXPERT_ARBITRATION,
      decision: `Deferred to ${expertAgent} expertise`,
      reasoning: `${expertAgent} is the domain expert for this conflict. Expert position: ${expertPosition}`,
      supportingAgents: [expertAgent],
      opposingAgents: conflict.involvedAgents.filter((a) => a !== expertAgent),
      confidence: 0.8,
      timestamp: new Date(),
      requiresHumanReview: false,
    };
  }

  /**
   * Resolve by coordinator decision
   */
  private async resolveByCoordinatorDecision(conflict: Conflict): Promise<Resolution> {
    logger.info('Resolving by coordinator decision', { conflictId: conflict.id });

    // In a real implementation, this would invoke the coordinator agent
    // For now, we'll use a simple heuristic

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.COORDINATOR_DECISION,
      decision: 'Coordinator will make final decision',
      reasoning:
        'This conflict requires coordinator oversight due to project impact. ' +
        'The coordinator will review all positions and make a decision aligned with project goals.',
      supportingAgents: [],
      opposingAgents: [],
      confidence: 0.75,
      timestamp: new Date(),
      requiresHumanReview: true,
    };
  }

  /**
   * Resolve by compromise
   */
  private async resolveByCompromise(conflict: Conflict): Promise<Resolution> {
    logger.info('Resolving by compromise', { conflictId: conflict.id });

    const positions = Array.from(conflict.positions.entries());
    const compromise = this.synthesizeCompromise(positions);

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.COMPROMISE,
      decision: compromise.decision,
      reasoning: compromise.reasoning,
      supportingAgents: conflict.involvedAgents,
      opposingAgents: [],
      confidence: 0.65,
      timestamp: new Date(),
      requiresHumanReview: conflict.severity === ConflictSeverity.HIGH,
    };
  }

  /**
   * Resolve by deferring
   */
  private async resolveByDeferring(conflict: Conflict): Promise<Resolution> {
    logger.info('Deferring conflict resolution', { conflictId: conflict.id });

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.DEFERRED,
      decision: 'Decision deferred for more information',
      reasoning:
        'This conflict requires additional context or information before making a decision. ' +
        'The decision will be revisited after gathering more data.',
      supportingAgents: [],
      opposingAgents: [],
      confidence: 0.5,
      timestamp: new Date(),
      requiresHumanReview: true,
    };
  }

  /**
   * Resolve by escalating to human
   */
  private async resolveByEscalation(conflict: Conflict): Promise<Resolution> {
    logger.warn('Escalating conflict to human review', {
      conflictId: conflict.id,
      severity: conflict.severity,
    });

    return {
      conflictId: conflict.id,
      strategy: ResolutionStrategy.ESCALATED,
      decision: 'ESCALATED TO HUMAN REVIEW',
      reasoning:
        'This conflict is too critical or complex for automated resolution. ' +
        'Human review is required to make a final decision. ' +
        `Conflict: ${conflict.description}`,
      supportingAgents: [],
      opposingAgents: [],
      confidence: 0,
      timestamp: new Date(),
      requiresHumanReview: true,
    };
  }

  /**
   * Identify expert agent for conflict type
   */
  private identifyExpertForConflict(conflict: Conflict): AgentType | null {
    // Map conflict types to expert agents
    const expertMap: Record<ConflictType, AgentType> = {
      [ConflictType.TECHNICAL_DISAGREEMENT]: AgentType.STRATEGIST,
      [ConflictType.APPROACH_DIFFERENCE]: AgentType.COORDINATOR,
      [ConflictType.PRIORITY_MISMATCH]: AgentType.COORDINATOR,
      [ConflictType.RESOURCE_CONTENTION]: AgentType.DEVOPS,
      [ConflictType.TIMELINE_CONFLICT]: AgentType.COORDINATOR,
      [ConflictType.QUALITY_STANDARDS]: AgentType.QA,
    };

    const expertType = expertMap[conflict.type];

    // Check if expert is involved in conflict
    if (expertType && conflict.involvedAgents.includes(expertType)) {
      return expertType;
    }

    return null;
  }

  /**
   * Find common ground between positions
   */
  private findCommonGround(
    positions: [AgentType, string][]
  ): { decision: string; reasoning: string } | null {
    // Extract key themes from all positions
    const allPositions = positions.map(([agent, pos]) => pos);

    // Look for repeated keywords/themes (simplified approach)
    const keywords = this.extractKeywords(allPositions);
    const commonKeywords = keywords.filter((kw) => kw.frequency >= positions.length * 0.6);

    if (commonKeywords.length > 0) {
      const decision =
        'Consensus based on shared concerns: ' +
        commonKeywords.map((kw) => kw.word).join(', ');
      const reasoning =
        'All agents expressed concern about similar themes: ' +
        commonKeywords.map((kw) => `${kw.word} (mentioned ${kw.frequency} times)`).join(', ');

      return { decision, reasoning };
    }

    return null;
  }

  /**
   * Synthesize compromise solution
   */
  private synthesizeCompromise(
    positions: [AgentType, string][]
  ): { decision: string; reasoning: string } {
    const decision =
      'Hybrid approach incorporating elements from all perspectives';
    const reasoning =
      'A compromise solution that addresses concerns raised by: ' +
      positions.map(([agent, pos]) => agent).join(', ') +
      '. Each agent\'s key concerns will be considered in the final implementation.';

    return { decision, reasoning };
  }

  /**
   * Extract keywords from text array
   */
  private extractKeywords(
    texts: string[]
  ): Array<{ word: string; frequency: number }> {
    const wordCounts = new Map<string, number>();

    // Common words to ignore
    const stopWords = new Set([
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
      'is',
      'are',
      'was',
      'were',
      'be',
      'been',
      'being',
      'this',
      'that',
      'these',
      'those',
    ]);

    for (const text of texts) {
      const words = text
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length > 3 && !stopWords.has(w));

      for (const word of words) {
        wordCounts.set(word, (wordCounts.get(word) || 0) + 1);
      }
    }

    return Array.from(wordCounts.entries())
      .map(([word, frequency]) => ({ word, frequency }))
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 10);
  }

  /**
   * Get conflict by ID
   */
  getConflict(conflictId: string): Conflict | undefined {
    return this.activeConflicts.get(conflictId);
  }

  /**
   * Get all active conflicts
   */
  getActiveConflicts(): Conflict[] {
    return Array.from(this.activeConflicts.values());
  }

  /**
   * Get resolution
   */
  getResolution(conflictId: string): Resolution | undefined {
    return this.resolutions.get(conflictId);
  }

  /**
   * Get resolution history
   */
  getResolutionHistory(): Resolution[] {
    return [...this.resolutionHistory];
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    activeConflicts: number;
    resolvedConflicts: number;
    conflictsByType: Record<ConflictType, number>;
    conflictsBySeverity: Record<ConflictSeverity, number>;
    resolutionsByStrategy: Record<ResolutionStrategy, number>;
    averageResolutionTime: number;
    humanReviewRate: number;
  } {
    const conflictsByType: Record<ConflictType, number> = {
      [ConflictType.TECHNICAL_DISAGREEMENT]: 0,
      [ConflictType.APPROACH_DIFFERENCE]: 0,
      [ConflictType.PRIORITY_MISMATCH]: 0,
      [ConflictType.RESOURCE_CONTENTION]: 0,
      [ConflictType.TIMELINE_CONFLICT]: 0,
      [ConflictType.QUALITY_STANDARDS]: 0,
    };

    const conflictsBySeverity: Record<ConflictSeverity, number> = {
      [ConflictSeverity.LOW]: 0,
      [ConflictSeverity.MEDIUM]: 0,
      [ConflictSeverity.HIGH]: 0,
      [ConflictSeverity.CRITICAL]: 0,
    };

    const resolutionsByStrategy: Record<ResolutionStrategy, number> = {
      [ResolutionStrategy.CONSENSUS]: 0,
      [ResolutionStrategy.MAJORITY_VOTE]: 0,
      [ResolutionStrategy.EXPERT_ARBITRATION]: 0,
      [ResolutionStrategy.COORDINATOR_DECISION]: 0,
      [ResolutionStrategy.COMPROMISE]: 0,
      [ResolutionStrategy.DEFERRED]: 0,
      [ResolutionStrategy.ESCALATED]: 0,
    };

    // Count conflicts
    for (const conflict of this.activeConflicts.values()) {
      conflictsByType[conflict.type]++;
      conflictsBySeverity[conflict.severity]++;
    }

    // Count resolutions
    let humanReviewCount = 0;
    for (const resolution of this.resolutionHistory) {
      resolutionsByStrategy[resolution.strategy]++;
      if (resolution.requiresHumanReview) {
        humanReviewCount++;
      }
    }

    const totalResolutions = this.resolutionHistory.length;
    const humanReviewRate =
      totalResolutions > 0 ? (humanReviewCount / totalResolutions) * 100 : 0;

    return {
      activeConflicts: this.activeConflicts.size,
      resolvedConflicts: totalResolutions,
      conflictsByType,
      conflictsBySeverity,
      resolutionsByStrategy,
      averageResolutionTime: 0, // Would need to track resolution times
      humanReviewRate,
    };
  }
}

// Singleton instance
export const conflictResolver = new ConflictResolver();
