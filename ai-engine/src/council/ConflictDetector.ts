import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';
import { v4 as uuidv4 } from 'uuid';

export interface DetectedConflict {
  id: string;
  type: 'file_modification' | 'architectural_decision' | 'dependency' | 'priority' | 'resource_allocation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  involvedAgents: AgentType[];
  conflictingItems: {
    agentType: AgentType;
    item: any;
    timestamp: Date;
  }[];
  autoResolvable: boolean;
  suggestedResolutions: ResolutionStrategy[];
  detectedAt: Date;
}

export interface ResolutionStrategy {
  name: string;
  description: string;
  confidence: number;
  pros: string[];
  cons: string[];
  requiresDebate: boolean;
}

export interface FileModification {
  agentType: AgentType;
  filePath: string;
  modificationType: 'create' | 'update' | 'delete';
  timestamp: Date;
  content?: string;
}

export interface ArchitecturalDecision {
  agentType: AgentType;
  decision: string;
  category: 'pattern' | 'technology' | 'structure' | 'security';
  impact: 'low' | 'medium' | 'high';
  timestamp: Date;
}

/**
 * Conflict Detector
 * 
 * Proactively identifies conflicts between agent actions:
 * - File-level conflicts (two agents modifying same file)
 * - Architectural conflicts (contradictory design decisions)
 * - Security vs Performance trade-offs
 * - Dependency conflicts (incompatible versions)
 * - Priority conflicts (resource allocation)
 * 
 * Features:
 * - Real-time conflict detection
 * - Automatic resolution for simple conflicts
 * - Escalation to Council for complex conflicts
 * - Conflict prevention through prediction
 */
export class ConflictDetector {
  private fileModifications: Map<string, FileModification[]>;
  private architecturalDecisions: Map<string, ArchitecturalDecision[]>;
  private detectedConflicts: Map<string, DetectedConflict>;

  constructor() {
    this.fileModifications = new Map();
    this.architecturalDecisions = new Map();
    this.detectedConflicts = new Map();

    logger.info('ConflictDetector initialized');
  }

  /**
   * Track a file modification
   */
  trackFileModification(modification: FileModification): void {
    const filePath = modification.filePath;

    if (!this.fileModifications.has(filePath)) {
      this.fileModifications.set(filePath, []);
    }

    this.fileModifications.get(filePath)!.push(modification);

    logger.debug('File modification tracked', {
      agentType: modification.agentType,
      filePath,
      modificationType: modification.modificationType,
    });

    // Check for conflicts
    this.detectFileConflicts(filePath);
  }

  /**
   * Track an architectural decision
   */
  trackArchitecturalDecision(decision: ArchitecturalDecision): void {
    const category = decision.category;

    if (!this.architecturalDecisions.has(category)) {
      this.architecturalDecisions.set(category, []);
    }

    this.architecturalDecisions.get(category)!.push(decision);

    logger.debug('Architectural decision tracked', {
      agentType: decision.agentType,
      category,
      impact: decision.impact,
    });

    // Check for conflicts
    this.detectArchitecturalConflicts(category);
  }

  /**
   * Detect file-level conflicts
   */
  private detectFileConflicts(filePath: string): void {
    const modifications = this.fileModifications.get(filePath) || [];

    if (modifications.length < 2) {
      return; // No conflict with single modification
    }

    // Check for concurrent modifications by different agents
    const recentModifications = modifications.filter((mod) => {
      const timeSinceModification = Date.now() - mod.timestamp.getTime();
      return timeSinceModification < 300000; // Within last 5 minutes
    });

    if (recentModifications.length < 2) {
      return;
    }

    // Get unique agents
    const uniqueAgents = [
      ...new Set(recentModifications.map((m) => m.agentType)),
    ];

    if (uniqueAgents.length < 2) {
      return; // Same agent, no conflict
    }

    // Conflict detected!
    const conflict: DetectedConflict = {
      id: uuidv4(),
      type: 'file_modification',
      severity: this.calculateFileSeverity(filePath, modifications),
      description: `Multiple agents attempting to modify ${filePath}`,
      involvedAgents: uniqueAgents,
      conflictingItems: recentModifications.map((mod) => ({
        agentType: mod.agentType,
        item: mod,
        timestamp: mod.timestamp,
      })),
      autoResolvable: this.isAutoResolvable(modifications),
      suggestedResolutions: this.suggestFileResolutions(modifications),
      detectedAt: new Date(),
    };

    this.detectedConflicts.set(conflict.id, conflict);

    logger.warn('File conflict detected', {
      conflictId: conflict.id,
      filePath,
      involvedAgents: uniqueAgents,
      severity: conflict.severity,
    });
  }

  /**
   * Detect architectural conflicts
   */
  private detectArchitecturalConflicts(category: string): void {
    const decisions = this.architecturalDecisions.get(category) || [];

    if (decisions.length < 2) {
      return;
    }

    // Check for contradictory decisions
    const recentDecisions = decisions.filter((dec) => {
      const timeSinceDecision = Date.now() - dec.timestamp.getTime();
      return timeSinceDecision < 600000; // Within last 10 minutes
    });

    if (recentDecisions.length < 2) {
      return;
    }

    // Analyze for contradictions
    const hasContradiction = this.analyzeContradictions(recentDecisions);

    if (!hasContradiction) {
      return;
    }

    const uniqueAgents = [
      ...new Set(recentDecisions.map((d) => d.agentType)),
    ];

    const conflict: DetectedConflict = {
      id: uuidv4(),
      type: 'architectural_decision',
      severity: this.calculateArchitecturalSeverity(recentDecisions),
      description: `Contradictory architectural decisions in ${category}`,
      involvedAgents: uniqueAgents,
      conflictingItems: recentDecisions.map((dec) => ({
        agentType: dec.agentType,
        item: dec,
        timestamp: dec.timestamp,
      })),
      autoResolvable: false, // Architectural conflicts need debate
      suggestedResolutions: this.suggestArchitecturalResolutions(
        recentDecisions
      ),
      detectedAt: new Date(),
    };

    this.detectedConflicts.set(conflict.id, conflict);

    logger.warn('Architectural conflict detected', {
      conflictId: conflict.id,
      category,
      involvedAgents: uniqueAgents,
      severity: conflict.severity,
    });
  }

  /**
   * Detect dependency conflicts
   */
  detectDependencyConflicts(
    dependencies: {
      agentType: AgentType;
      package: string;
      version: string;
    }[]
  ): DetectedConflict | null {
    // Group by package name
    const byPackage = new Map<
      string,
      { agentType: AgentType; version: string }[]
    >();

    for (const dep of dependencies) {
      if (!byPackage.has(dep.package)) {
        byPackage.set(dep.package, []);
      }
      byPackage.get(dep.package)!.push({
        agentType: dep.agentType,
        version: dep.version,
      });
    }

    // Check for version conflicts
    for (const [pkg, versions] of byPackage) {
      const uniqueVersions = [...new Set(versions.map((v) => v.version))];

      if (uniqueVersions.length > 1) {
        // Version conflict detected
        const conflict: DetectedConflict = {
          id: uuidv4(),
          type: 'dependency',
          severity: 'high',
          description: `Version conflict for package ${pkg}: ${uniqueVersions.join(' vs ')}`,
          involvedAgents: versions.map((v) => v.agentType),
          conflictingItems: versions.map((v) => ({
            agentType: v.agentType,
            item: { package: pkg, version: v.version },
            timestamp: new Date(),
          })),
          autoResolvable: true,
          suggestedResolutions: this.suggestDependencyResolutions(
            pkg,
            uniqueVersions
          ),
          detectedAt: new Date(),
        };

        this.detectedConflicts.set(conflict.id, conflict);

        logger.warn('Dependency conflict detected', {
          conflictId: conflict.id,
          package: pkg,
          versions: uniqueVersions,
        });

        return conflict;
      }
    }

    return null;
  }

  /**
   * Detect security vs performance tradeoffs
   */
  detectTradeoffConflicts(
    securityRecommendations: { item: string; reason: string }[],
    performanceRecommendations: { item: string; reason: string }[]
  ): DetectedConflict | null {
    // Find items that appear in both lists (indicating a tradeoff)
    const securityItems = new Set(
      securityRecommendations.map((r) => r.item.toLowerCase())
    );
    const performanceItems = new Set(
      performanceRecommendations.map((r) => r.item.toLowerCase())
    );

    const conflicts: string[] = [];

    for (const item of securityItems) {
      if (performanceItems.has(item)) {
        conflicts.push(item);
      }
    }

    if (conflicts.length > 0) {
      const conflict: DetectedConflict = {
        id: uuidv4(),
        type: 'architectural_decision',
        severity: 'medium',
        description: `Security vs Performance tradeoff: ${conflicts.join(', ')}`,
        involvedAgents: [AgentType.SECURITY, AgentType.DEVELOPER],
        conflictingItems: [
          {
            agentType: AgentType.SECURITY,
            item: securityRecommendations,
            timestamp: new Date(),
          },
          {
            agentType: AgentType.DEVELOPER,
            item: performanceRecommendations,
            timestamp: new Date(),
          },
        ],
        autoResolvable: false,
        suggestedResolutions: [
          {
            name: 'prioritize_security',
            description: 'Implement security measures, accept performance cost',
            confidence: 0.7,
            pros: ['Better security', 'Compliance'],
            cons: ['Slower performance'],
            requiresDebate: true,
          },
          {
            name: 'balanced_approach',
            description: 'Find middle ground with optimized security',
            confidence: 0.8,
            pros: ['Balanced', 'Acceptable performance'],
            cons: ['Requires more effort'],
            requiresDebate: true,
          },
        ],
        detectedAt: new Date(),
      };

      this.detectedConflicts.set(conflict.id, conflict);

      logger.warn('Tradeoff conflict detected', {
        conflictId: conflict.id,
        conflicts,
      });

      return conflict;
    }

    return null;
  }

  /**
   * Get all detected conflicts
   */
  getAllConflicts(): DetectedConflict[] {
    return Array.from(this.detectedConflicts.values());
  }

  /**
   * Get unresolved conflicts
   */
  getUnresolvedConflicts(): DetectedConflict[] {
    // For now, all conflicts are unresolved
    // In a real implementation, we'd track resolution status
    return this.getAllConflicts();
  }

  /**
   * Get conflicts by severity
   */
  getConflictsBySeverity(
    severity: DetectedConflict['severity']
  ): DetectedConflict[] {
    return Array.from(this.detectedConflicts.values()).filter(
      (c) => c.severity === severity
    );
  }

  /**
   * Mark conflict as resolved
   */
  markResolved(conflictId: string): void {
    this.detectedConflicts.delete(conflictId);
    logger.info('Conflict marked as resolved', { conflictId });
  }

  /**
   * Clear all conflicts
   */
  clearConflicts(): void {
    this.detectedConflicts.clear();
    logger.info('All conflicts cleared');
  }

  // Private helper methods

  private calculateFileSeverity(
    filePath: string,
    modifications: FileModification[]
  ): DetectedConflict['severity'] {
    // Critical files (config, core logic)
    const criticalPatterns = [
      'package.json',
      'tsconfig.json',
      'config',
      'core',
      'index',
      'main',
    ];

    if (criticalPatterns.some((pattern) => filePath.includes(pattern))) {
      return 'critical';
    }

    // Check for delete operations
    const hasDelete = modifications.some(
      (m) => m.modificationType === 'delete'
    );
    if (hasDelete) {
      return 'high';
    }

    return 'medium';
  }

  private calculateArchitecturalSeverity(
    decisions: ArchitecturalDecision[]
  ): DetectedConflict['severity'] {
    const highImpactCount = decisions.filter(
      (d) => d.impact === 'high'
    ).length;

    if (highImpactCount >= 2) {
      return 'critical';
    }

    return 'high';
  }

  private isAutoResolvable(modifications: FileModification[]): boolean {
    // Auto-resolvable if modifications are non-overlapping
    // For example, one agent creates, another updates different sections
    // This is simplified - real implementation would do content analysis

    const hasDelete = modifications.some(
      (m) => m.modificationType === 'delete'
    );
    if (hasDelete) {
      return false; // Delete conflicts need manual resolution
    }

    return modifications.length === 2; // Simple case
  }

  private suggestFileResolutions(
    modifications: FileModification[]
  ): ResolutionStrategy[] {
    return [
      {
        name: 'sequential_execution',
        description: 'Execute modifications in sequence based on agent priority',
        confidence: 0.8,
        pros: ['Predictable', 'No data loss'],
        cons: ['May cause delays'],
        requiresDebate: false,
      },
      {
        name: 'merge_changes',
        description: 'Merge changes from both agents intelligently',
        confidence: 0.6,
        pros: ['Faster', 'Includes all changes'],
        cons: ['Risk of conflicts'],
        requiresDebate: true,
      },
      {
        name: 'coordinator_review',
        description: 'Let Coordinator Agent decide final version',
        confidence: 0.9,
        pros: ['Expert decision', 'Context-aware'],
        cons: ['Requires extra step'],
        requiresDebate: false,
      },
    ];
  }

  private suggestArchitecturalResolutions(
    decisions: ArchitecturalDecision[]
  ): ResolutionStrategy[] {
    return [
      {
        name: 'council_debate',
        description: 'Conduct formal debate with all stakeholders',
        confidence: 0.9,
        pros: ['Thorough', 'Democratic'],
        cons: ['Time consuming'],
        requiresDebate: true,
      },
      {
        name: 'strategist_decision',
        description: 'Defer to Strategist Agent as architecture expert',
        confidence: 0.8,
        pros: ['Expert decision', 'Fast'],
        cons: ['Less input from others'],
        requiresDebate: false,
      },
    ];
  }

  private suggestDependencyResolutions(
    packageName: string,
    versions: string[]
  ): ResolutionStrategy[] {
    return [
      {
        name: 'use_latest',
        description: `Use the latest version (${versions[versions.length - 1]})`,
        confidence: 0.7,
        pros: ['Latest features', 'Security patches'],
        cons: ['May break compatibility'],
        requiresDebate: false,
      },
      {
        name: 'use_most_common',
        description: 'Use the version requested by most agents',
        confidence: 0.8,
        pros: ['Democratic', 'Likely well-tested'],
        cons: ['May not be latest'],
        requiresDebate: false,
      },
      {
        name: 'compatibility_check',
        description: 'Run compatibility tests and choose compatible version',
        confidence: 0.9,
        pros: ['Safe', 'Tested'],
        cons: ['Takes time'],
        requiresDebate: false,
      },
    ];
  }

  private analyzeContradictions(
    decisions: ArchitecturalDecision[]
  ): boolean {
    // Simplified contradiction detection
    // Real implementation would use NLP/semantic analysis

    const keywords = decisions.map((d) =>
      d.decision.toLowerCase().split(/\s+/)
    );

    // Check for opposing keywords
    const opposingPairs = [
      ['monolithic', 'microservice'],
      ['sql', 'nosql'],
      ['rest', 'graphql'],
      ['synchronous', 'asynchronous'],
      ['centralized', 'distributed'],
    ];

    for (const [word1, word2] of opposingPairs) {
      const hasWord1 = keywords.some((words) => words.includes(word1));
      const hasWord2 = keywords.some((words) => words.includes(word2));

      if (hasWord1 && hasWord2) {
        return true; // Contradiction found
      }
    }

    return false;
  }
}
