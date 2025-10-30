/**
 * Explainability Engine
 * 
 * Provides transparency into AI decision-making by:
 * - Explaining why decisions were made
 * - Showing which factors influenced decisions
 * - Tracking decision paths and reasoning chains
 * - Generating human-readable explanations
 * - Creating confidence breakdowns
 * 
 * Supports multiple explanation types:
 * - Feature importance
 * - Decision paths
 * - Counterfactual explanations
 * - Agent reasoning chains
 */

import { logger, AgentType, AgentStatus } from '@axiom/shared-layer';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface DecisionExplanation {
  id: string;
  decisionType: DecisionType;
  timestamp: Date;
  summary: string;
  reasoning: string;
  confidence: number;
  factors: DecisionFactor[];
  alternativesConsidered: Alternative[];
  agentContributions: AgentContribution[];
  decisionPath: DecisionStep[];
  counterfactuals?: Counterfactual[];
  metadata: Record<string, any>;
}

export enum DecisionType {
  ARCHITECTURE = 'architecture',
  TECH_STACK = 'tech_stack',
  FEATURE_IMPLEMENTATION = 'feature_implementation',
  BUG_FIX = 'bug_fix',
  SECURITY_MEASURE = 'security_measure',
  DEPLOYMENT_STRATEGY = 'deployment_strategy',
  CODE_PATTERN = 'code_pattern',
  TEST_STRATEGY = 'test_strategy',
  HEALING_APPROACH = 'healing_approach',
  COUNCIL_DECISION = 'council_decision',
}

export interface DecisionFactor {
  name: string;
  description: string;
  importance: number; // 0-100
  category: FactorCategory;
  value: any;
  impact: 'positive' | 'negative' | 'neutral';
  reasoning: string;
}

export enum FactorCategory {
  TECHNICAL = 'technical',
  SECURITY = 'security',
  PERFORMANCE = 'performance',
  MAINTAINABILITY = 'maintainability',
  SCALABILITY = 'scalability',
  COST = 'cost',
  TIME = 'time',
  RISK = 'risk',
  USER_REQUIREMENT = 'user_requirement',
  BEST_PRACTICE = 'best_practice',
}

export interface Alternative {
  option: string;
  description: string;
  score: number;
  pros: string[];
  cons: string[];
  rejectionReason: string;
}

export interface AgentContribution {
  agent: AgentType;
  role: string;
  reasoning: string;
  confidence: number;
  vote?: 'approve' | 'reject' | 'abstain';
  keyInsights: string[];
  concernsRaised: string[];
}

export interface DecisionStep {
  step: number;
  action: string;
  reasoning: string;
  outcome: string;
  timestamp: Date;
  agent?: AgentType;
  confidence?: number;
}

export interface Counterfactual {
  scenario: string;
  description: string;
  probability: number;
  outcomeChange: string;
  reasoning: string;
}

export interface ExplanationQuery {
  decisionId?: string;
  decisionType?: DecisionType;
  agentType?: AgentType;
  dateRange?: { start: Date; end: Date };
  minConfidence?: number;
  factorCategory?: FactorCategory;
}

export interface ExplanationTemplate {
  type: DecisionType;
  format: 'technical' | 'business' | 'user_friendly';
  includeAlternatives: boolean;
  includeCounterfactuals: boolean;
  detailLevel: 'summary' | 'detailed' | 'comprehensive';
}

// ============================================================================
// Explainability Engine
// ============================================================================

export class ExplainabilityEngine {
  private explanations: Map<string, DecisionExplanation> = new Map();
  private readonly maxStoredExplanations = 10000;

  /**
   * Create an explanation for a decision
   */
  async explainDecision(
    decisionType: DecisionType,
    summary: string,
    reasoning: string,
    confidence: number,
    factors: DecisionFactor[],
    options: {
      alternatives?: Alternative[];
      agentContributions?: AgentContribution[];
      decisionPath?: DecisionStep[];
      metadata?: Record<string, any>;
      generateCounterfactuals?: boolean;
    } = {}
  ): Promise<DecisionExplanation> {
    try {
      const id = this.generateExplanationId();
      
      // Generate counterfactuals if requested
      const counterfactuals = options.generateCounterfactuals
        ? await this.generateCounterfactuals(decisionType, factors, options.alternatives || [])
        : undefined;

      const explanation: DecisionExplanation = {
        id,
        decisionType,
        timestamp: new Date(),
        summary,
        reasoning,
        confidence,
        factors: this.sortFactorsByImportance(factors),
        alternativesConsidered: options.alternatives || [],
        agentContributions: options.agentContributions || [],
        decisionPath: options.decisionPath || [],
        counterfactuals,
        metadata: options.metadata || {},
      };

      // Store explanation
      this.explanations.set(id, explanation);
      this.pruneOldExplanations();

      logger.info('Decision explanation created', {
        id,
        decisionType,
        confidence,
        factorCount: factors.length,
        alternativesCount: options.alternatives?.length || 0,
      });

      return explanation;
    } catch (error) {
      logger.error('Failed to create decision explanation', { error, decisionType });
      throw error;
    }
  }

  /**
   * Get explanation by ID
   */
  getExplanation(id: string): DecisionExplanation | undefined {
    return this.explanations.get(id);
  }

  /**
   * Query explanations based on criteria
   */
  queryExplanations(query: ExplanationQuery): DecisionExplanation[] {
    let results = Array.from(this.explanations.values());

    if (query.decisionId) {
      results = results.filter(e => e.id === query.decisionId);
    }

    if (query.decisionType) {
      results = results.filter(e => e.decisionType === query.decisionType);
    }

    if (query.agentType) {
      results = results.filter(e =>
        e.agentContributions.some(c => c.agent === query.agentType)
      );
    }

    if (query.dateRange) {
      results = results.filter(e =>
        e.timestamp >= query.dateRange!.start && e.timestamp <= query.dateRange!.end
      );
    }

    if (query.minConfidence !== undefined) {
      results = results.filter(e => e.confidence >= query.minConfidence!);
    }

    if (query.factorCategory) {
      results = results.filter(e =>
        e.factors.some(f => f.category === query.factorCategory)
      );
    }

    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Generate human-readable explanation
   */
  generateReadableExplanation(
    explanation: DecisionExplanation,
    template: ExplanationTemplate
  ): string {
    const sections: string[] = [];

    // Header
    sections.push(this.formatHeader(explanation, template.format));

    // Summary
    sections.push(this.formatSummary(explanation, template.detailLevel));

    // Key factors
    sections.push(this.formatFactors(explanation.factors, template.format, template.detailLevel));

    // Agent contributions
    if (explanation.agentContributions.length > 0) {
      sections.push(this.formatAgentContributions(explanation.agentContributions, template.format));
    }

    // Alternatives
    if (template.includeAlternatives && explanation.alternativesConsidered.length > 0) {
      sections.push(this.formatAlternatives(explanation.alternativesConsidered, template.format));
    }

    // Decision path
    if (template.detailLevel === 'comprehensive' && explanation.decisionPath.length > 0) {
      sections.push(this.formatDecisionPath(explanation.decisionPath));
    }

    // Counterfactuals
    if (template.includeCounterfactuals && explanation.counterfactuals) {
      sections.push(this.formatCounterfactuals(explanation.counterfactuals, template.format));
    }

    // Confidence breakdown
    sections.push(this.formatConfidenceBreakdown(explanation, template.format));

    return sections.join('\n\n');
  }

  /**
   * Explain why an alternative was rejected
   */
  explainRejection(explanation: DecisionExplanation, alternativeOption: string): string {
    const alternative = explanation.alternativesConsidered.find(a => a.option === alternativeOption);
    
    if (!alternative) {
      return `Alternative "${alternativeOption}" was not considered in this decision.`;
    }

    const sections: string[] = [];
    sections.push(`## Why "${alternativeOption}" Was Not Chosen\n`);
    sections.push(`**Primary Reason**: ${alternative.rejectionReason}\n`);
    
    if (alternative.cons.length > 0) {
      sections.push(`**Key Concerns**:`);
      alternative.cons.forEach(con => sections.push(`- ${con}`));
      sections.push('');
    }

    sections.push(`**Score**: ${alternative.score}/100 (Selected option scored higher)\n`);

    return sections.join('\n');
  }

  /**
   * Get factor importance analysis
   */
  analyzeFactorImportance(explanation: DecisionExplanation): {
    topFactors: DecisionFactor[];
    categoryBreakdown: Map<FactorCategory, number>;
    impactDistribution: { positive: number; negative: number; neutral: number };
  } {
    const topFactors = explanation.factors
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 5);

    const categoryBreakdown = new Map<FactorCategory, number>();
    explanation.factors.forEach(factor => {
      const current = categoryBreakdown.get(factor.category) || 0;
      categoryBreakdown.set(factor.category, current + factor.importance);
    });

    const impactDistribution = {
      positive: explanation.factors.filter(f => f.impact === 'positive').length,
      negative: explanation.factors.filter(f => f.impact === 'negative').length,
      neutral: explanation.factors.filter(f => f.impact === 'neutral').length,
    };

    return { topFactors, categoryBreakdown, impactDistribution };
  }

  /**
   * Compare two decisions
   */
  compareDecisions(
    explanation1: DecisionExplanation,
    explanation2: DecisionExplanation
  ): {
    commonFactors: DecisionFactor[];
    uniqueFactors1: DecisionFactor[];
    uniqueFactors2: DecisionFactor[];
    confidenceDelta: number;
    summary: string;
  } {
    const factors1Set = new Set(explanation1.factors.map(f => f.name));
    const factors2Set = new Set(explanation2.factors.map(f => f.name));

    const commonFactorNames = new Set(
      [...factors1Set].filter(f => factors2Set.has(f))
    );

    const commonFactors = explanation1.factors.filter(f => commonFactorNames.has(f.name));
    const uniqueFactors1 = explanation1.factors.filter(f => !factors2Set.has(f.name));
    const uniqueFactors2 = explanation2.factors.filter(f => !factors1Set.has(f.name));

    const confidenceDelta = explanation1.confidence - explanation2.confidence;

    const summary = this.generateComparisonSummary(
      explanation1,
      explanation2,
      commonFactors.length,
      confidenceDelta
    );

    return {
      commonFactors,
      uniqueFactors1,
      uniqueFactors2,
      confidenceDelta,
      summary,
    };
  }

  /**
   * Get decision statistics
   */
  getStatistics(): {
    totalExplanations: number;
    byType: Map<DecisionType, number>;
    averageConfidence: number;
    topFactorCategories: Array<{ category: FactorCategory; count: number }>;
    mostActiveAgents: Array<{ agent: AgentType; contributions: number }>;
  } {
    const explanations = Array.from(this.explanations.values());

    const byType = new Map<DecisionType, number>();
    const factorCategories = new Map<FactorCategory, number>();
    const agentContributions = new Map<AgentType, number>();
    let totalConfidence = 0;

    explanations.forEach(exp => {
      // Count by type
      byType.set(exp.decisionType, (byType.get(exp.decisionType) || 0) + 1);

      // Sum confidence
      totalConfidence += exp.confidence;

      // Count factor categories
      exp.factors.forEach(factor => {
        factorCategories.set(factor.category, (factorCategories.get(factor.category) || 0) + 1);
      });

      // Count agent contributions
      exp.agentContributions.forEach(contrib => {
        agentContributions.set(contrib.agent, (agentContributions.get(contrib.agent) || 0) + 1);
      });
    });

    const averageConfidence = explanations.length > 0 ? totalConfidence / explanations.length : 0;

    const topFactorCategories = Array.from(factorCategories.entries())
      .map(([category, count]) => ({ category, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const mostActiveAgents = Array.from(agentContributions.entries())
      .map(([agent, contributions]) => ({ agent, contributions }))
      .sort((a, b) => b.contributions - a.contributions)
      .slice(0, 5);

    return {
      totalExplanations: explanations.length,
      byType,
      averageConfidence,
      topFactorCategories,
      mostActiveAgents,
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private generateExplanationId(): string {
    return `exp_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private sortFactorsByImportance(factors: DecisionFactor[]): DecisionFactor[] {
    return [...factors].sort((a, b) => b.importance - a.importance);
  }

  private async generateCounterfactuals(
    decisionType: DecisionType,
    factors: DecisionFactor[],
    alternatives: Alternative[]
  ): Promise<Counterfactual[]> {
    const counterfactuals: Counterfactual[] = [];

    // Generate counterfactuals for top negative factors
    const negativeFactors = factors
      .filter(f => f.impact === 'negative')
      .sort((a, b) => b.importance - a.importance)
      .slice(0, 3);

    for (const factor of negativeFactors) {
      counterfactuals.push({
        scenario: `If ${factor.name} was not a concern`,
        description: `Without the constraint of ${factor.description.toLowerCase()}`,
        probability: 0.6,
        outcomeChange: `Decision confidence could increase by ${Math.round(factor.importance * 0.5)}%`,
        reasoning: `${factor.name} was a negative factor with ${factor.importance}% importance`,
      });
    }

    // Generate counterfactuals for top alternatives
    const topAlternatives = alternatives
      .sort((a, b) => b.score - a.score)
      .slice(0, 2);

    for (const alt of topAlternatives) {
      counterfactuals.push({
        scenario: `If we chose "${alt.option}"`,
        description: alt.description,
        probability: alt.score / 100,
        outcomeChange: `Would have different trade-offs: ${alt.cons[0] || 'unknown impacts'}`,
        reasoning: alt.rejectionReason,
      });
    }

    return counterfactuals;
  }

  private formatHeader(explanation: DecisionExplanation, format: string): string {
    const timestamp = explanation.timestamp.toISOString();
    const type = explanation.decisionType.replace(/_/g, ' ').toUpperCase();
    
    if (format === 'technical') {
      return `# Decision Explanation: ${type}\nID: ${explanation.id}\nTimestamp: ${timestamp}\nConfidence: ${explanation.confidence}%`;
    } else if (format === 'business') {
      return `# ${type} Decision\nMade on ${timestamp}\nConfidence Level: ${explanation.confidence}%`;
    } else {
      return `# Why We Made This Decision\n${explanation.summary}`;
    }
  }

  private formatSummary(explanation: DecisionExplanation, detailLevel: string): string {
    if (detailLevel === 'summary') {
      return `## Summary\n${explanation.summary}`;
    } else {
      return `## Summary\n${explanation.summary}\n\n## Detailed Reasoning\n${explanation.reasoning}`;
    }
  }

  private formatFactors(factors: DecisionFactor[], format: string, detailLevel: string): string {
    const sections: string[] = ['## Key Factors'];

    const topFactors = detailLevel === 'summary' ? factors.slice(0, 5) : factors;

    topFactors.forEach((factor, index) => {
      const impactEmoji = factor.impact === 'positive' ? '✅' : factor.impact === 'negative' ? '⚠️' : 'ℹ️';
      
      if (format === 'user_friendly') {
        sections.push(
          `\n**${index + 1}. ${factor.name}** ${impactEmoji}`,
          `${factor.description}`,
          `*Importance: ${factor.importance}% | ${factor.reasoning}*`
        );
      } else {
        sections.push(
          `\n**${factor.name}** (${factor.importance}% importance) ${impactEmoji}`,
          `Category: ${factor.category}`,
          `Impact: ${factor.impact}`,
          `${factor.reasoning}`
        );
      }
    });

    return sections.join('\n');
  }

  private formatAgentContributions(contributions: AgentContribution[], format: string): string {
    const sections: string[] = ['## Agent Contributions'];

    contributions.forEach(contrib => {
      sections.push(
        `\n**${contrib.agent}** (${contrib.role})`,
        `Confidence: ${contrib.confidence}%`,
        contrib.vote ? `Vote: ${contrib.vote}` : '',
        `Reasoning: ${contrib.reasoning}`
      );

      if (contrib.keyInsights.length > 0) {
        sections.push('Key Insights:');
        contrib.keyInsights.forEach(insight => sections.push(`- ${insight}`));
      }

      if (contrib.concernsRaised.length > 0) {
        sections.push('Concerns:');
        contrib.concernsRaised.forEach(concern => sections.push(`- ${concern}`));
      }
    });

    return sections.join('\n');
  }

  private formatAlternatives(alternatives: Alternative[], format: string): string {
    const sections: string[] = ['## Alternatives Considered'];

    alternatives.forEach(alt => {
      sections.push(
        `\n**${alt.option}** (Score: ${alt.score}/100)`,
        alt.description,
        '\nPros:',
        ...alt.pros.map(pro => `- ${pro}`),
        '\nCons:',
        ...alt.cons.map(con => `- ${con}`),
        `\n*Why not chosen*: ${alt.rejectionReason}`
      );
    });

    return sections.join('\n');
  }

  private formatDecisionPath(path: DecisionStep[]): string {
    const sections: string[] = ['## Decision Path'];

    path.forEach(step => {
      sections.push(
        `\n**Step ${step.step}**: ${step.action}`,
        `Reasoning: ${step.reasoning}`,
        `Outcome: ${step.outcome}`,
        step.agent ? `Agent: ${step.agent}` : '',
        step.confidence !== undefined ? `Confidence: ${step.confidence}%` : ''
      );
    });

    return sections.join('\n');
  }

  private formatCounterfactuals(counterfactuals: Counterfactual[], format: string): string {
    const sections: string[] = ['## What If Scenarios'];

    counterfactuals.forEach(cf => {
      sections.push(
        `\n**${cf.scenario}** (${Math.round(cf.probability * 100)}% likelihood)`,
        cf.description,
        `Potential outcome: ${cf.outcomeChange}`,
        `Reasoning: ${cf.reasoning}`
      );
    });

    return sections.join('\n');
  }

  private formatConfidenceBreakdown(explanation: DecisionExplanation, format: string): string {
    const analysis = this.analyzeFactorImportance(explanation);
    
    const sections: string[] = ['## Confidence Breakdown'];
    sections.push(`\nOverall Confidence: ${explanation.confidence}%`);
    
    sections.push('\nTop Contributing Factors:');
    analysis.topFactors.forEach(factor => {
      sections.push(`- ${factor.name}: ${factor.importance}%`);
    });

    sections.push('\nFactor Categories:');
    Array.from(analysis.categoryBreakdown.entries())
      .sort((a, b) => b[1] - a[1])
      .forEach(([category, importance]) => {
        sections.push(`- ${category}: ${Math.round(importance)}%`);
      });

    return sections.join('\n');
  }

  private generateComparisonSummary(
    exp1: DecisionExplanation,
    exp2: DecisionExplanation,
    commonFactorsCount: number,
    confidenceDelta: number
  ): string {
    const sections: string[] = [];
    
    sections.push(`Comparing ${exp1.decisionType} decisions:`);
    sections.push(`- Decision 1: ${exp1.summary} (${exp1.confidence}% confidence)`);
    sections.push(`- Decision 2: ${exp2.summary} (${exp2.confidence}% confidence)`);
    sections.push(`\nConfidence difference: ${Math.abs(confidenceDelta).toFixed(1)}%`);
    sections.push(`Common factors: ${commonFactorsCount}`);
    
    if (confidenceDelta > 10) {
      sections.push('\nDecision 1 was significantly more confident.');
    } else if (confidenceDelta < -10) {
      sections.push('\nDecision 2 was significantly more confident.');
    } else {
      sections.push('\nBoth decisions had similar confidence levels.');
    }

    return sections.join('\n');
  }

  private pruneOldExplanations(): void {
    if (this.explanations.size <= this.maxStoredExplanations) {
      return;
    }

    // Keep most recent explanations
    const sorted = Array.from(this.explanations.entries())
      .sort((a, b) => b[1].timestamp.getTime() - a[1].timestamp.getTime());

    this.explanations.clear();
    sorted.slice(0, this.maxStoredExplanations).forEach(([id, exp]) => {
      this.explanations.set(id, exp);
    });

    logger.info('Pruned old explanations', {
      kept: this.explanations.size,
      removed: sorted.length - this.explanations.size,
    });
  }
}

// Export singleton instance
export const explainabilityEngine = new ExplainabilityEngine();
