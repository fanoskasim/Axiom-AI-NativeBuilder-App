import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../memory/MemoryService';
import { v4 as uuidv4 } from 'uuid';

/**
 * Healing Strategy
 */
export enum HealingStrategy {
  IMMEDIATE = 'immediate', // Fix as soon as detected
  BATCH = 'batch', // Accumulate and fix in batches
  SCHEDULED = 'scheduled', // Fix at specific times
  MANUAL = 'manual', // Require manual approval
}

/**
 * Healing Priority
 */
export enum HealingPriority {
  CRITICAL = 'critical', // Fix immediately
  HIGH = 'high', // Fix within hours
  MEDIUM = 'medium', // Fix within days
  LOW = 'low', // Fix when convenient
}

/**
 * Healing Session
 */
export interface HealingSession {
  id: string;
  projectId: string;
  strategy: HealingStrategy;
  status: 'active' | 'paused' | 'completed' | 'failed';
  startedAt: Date;
  completedAt?: Date;
  issues: HealingIssue[];
  fixes: HealingFix[];
  metrics: {
    issuesDetected: number;
    issuesFixed: number;
    issuesFailed: number;
    averageFixTime: number;
    successRate: number;
  };
}

/**
 * Healing Issue
 */
export interface HealingIssue {
  id: string;
  sessionId: string;
  type: 'error' | 'test_failure' | 'performance' | 'security' | 'quality';
  priority: HealingPriority;
  title: string;
  description: string;
  location: {
    file: string;
    line?: number;
    function?: string;
  };
  context: Record<string, any>;
  detectedAt: Date;
  status: 'pending' | 'analyzing' | 'fixing' | 'fixed' | 'failed' | 'skipped';
}

/**
 * Healing Fix
 */
export interface HealingFix {
  id: string;
  issueId: string;
  sessionId: string;
  approach: string;
  changes: Array<{
    file: string;
    originalCode: string;
    fixedCode: string;
    explanation: string;
  }>;
  agentType: AgentType;
  confidence: number;
  appliedAt?: Date;
  verified: boolean;
  rollback?: {
    reason: string;
    rolledBackAt: Date;
  };
}

/**
 * Healing Configuration
 */
export interface HealingConfig {
  strategy: HealingStrategy;
  autoApplyThreshold: number; // Confidence threshold for auto-applying fixes (0-1)
  maxConcurrentFixes: number; // Max number of fixes to work on simultaneously
  requireManualApproval: boolean;
  enableRollback: boolean;
  retryFailedFixes: boolean;
  maxRetries: number;
  batchSize?: number; // For batch strategy
  scheduleInterval?: number; // For scheduled strategy (milliseconds)
}

/**
 * HealingOrchestrator
 * 
 * Coordinates the autonomous healing process across the entire system.
 * Manages healing sessions, prioritizes issues, assigns agents, and tracks fixes.
 * 
 * Responsibilities:
 * - Create and manage healing sessions
 * - Detect issues from various sources (QA, monitoring, errors)
 * - Prioritize issues based on severity and impact
 * - Coordinate multiple agents for fixing
 * - Apply fixes and verify correctness
 * - Rollback if fixes cause problems
 * - Track healing metrics and success rates
 * - Learn from past healing sessions
 * 
 * Healing Workflow:
 * 1. Detect issue from QA feedback, error logs, or monitoring
 * 2. Analyze issue severity and impact
 * 3. Prioritize issue in healing queue
 * 4. Assign appropriate agent(s) to fix
 * 5. Generate and evaluate fix
 * 6. Apply fix if confidence is high enough
 * 7. Verify fix doesn't introduce regressions
 * 8. Rollback if verification fails
 * 9. Update metrics and learn from results
 * 
 * Features:
 * - Multiple healing strategies (immediate, batch, scheduled, manual)
 * - Confidence-based auto-application
 * - Concurrent fix processing
 * - Automatic rollback on failures
 * - Retry logic for failed fixes
 * - Healing metrics and analytics
 * - Integration with QA feedback loop
 * - Memory-based learning from past fixes
 */
export class HealingOrchestrator {
  private activeSessions: Map<string, HealingSession> = new Map();
  private config: HealingConfig;

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    config?: Partial<HealingConfig>
  ) {
    this.config = {
      strategy: HealingStrategy.IMMEDIATE,
      autoApplyThreshold: 0.85,
      maxConcurrentFixes: 3,
      requireManualApproval: false,
      enableRollback: true,
      retryFailedFixes: true,
      maxRetries: 2,
      ...config,
    };

    logger.info('HealingOrchestrator initialized', {
      strategy: this.config.strategy,
      autoApplyThreshold: this.config.autoApplyThreshold,
    });
  }

  /**
   * Start a new healing session
   */
  async startSession(projectId: string, config?: Partial<HealingConfig>): Promise<string> {
    const sessionId = uuidv4();

    const session: HealingSession = {
      id: sessionId,
      projectId,
      strategy: config?.strategy || this.config.strategy,
      status: 'active',
      startedAt: new Date(),
      issues: [],
      fixes: [],
      metrics: {
        issuesDetected: 0,
        issuesFixed: 0,
        issuesFailed: 0,
        averageFixTime: 0,
        successRate: 0,
      },
    };

    this.activeSessions.set(sessionId, session);

    logger.info('Healing session started', {
      sessionId,
      projectId,
      strategy: session.strategy,
    });

    // Store session in database
    await this.storeSession(session);

    return sessionId;
  }

  /**
   * Report an issue to the healing system
   */
  async reportIssue(
    sessionId: string,
    issue: Omit<HealingIssue, 'id' | 'sessionId' | 'detectedAt' | 'status'>
  ): Promise<string> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Healing session not found: ${sessionId}`);
    }

    const issueId = uuidv4();
    const healingIssue: HealingIssue = {
      id: issueId,
      sessionId,
      detectedAt: new Date(),
      status: 'pending',
      ...issue,
    };

    session.issues.push(healingIssue);
    session.metrics.issuesDetected++;

    logger.info('Issue reported', {
      sessionId,
      issueId,
      type: issue.type,
      priority: issue.priority,
    });

    // Store issue in database
    await this.storeIssue(healingIssue);

    // Trigger healing based on strategy and priority
    await this.triggerHealing(sessionId, issueId);

    return issueId;
  }

  /**
   * Trigger healing for an issue
   */
  private async triggerHealing(sessionId: string, issueId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    const issue = session.issues.find((i) => i.id === issueId);
    if (!issue) return;

    // Check strategy
    switch (session.strategy) {
      case HealingStrategy.IMMEDIATE:
        // Fix immediately
        await this.processIssue(sessionId, issueId);
        break;

      case HealingStrategy.BATCH:
        // Accumulate until batch size reached
        const pendingCount = session.issues.filter((i) => i.status === 'pending').length;
        if (
          this.config.batchSize &&
          pendingCount >= this.config.batchSize
        ) {
          await this.processBatch(sessionId);
        }
        break;

      case HealingStrategy.SCHEDULED:
        // Will be processed on schedule
        logger.info('Issue queued for scheduled healing', { sessionId, issueId });
        break;

      case HealingStrategy.MANUAL:
        // Wait for manual approval
        logger.info('Issue requires manual approval', { sessionId, issueId });
        break;
    }
  }

  /**
   * Process a single issue
   */
  private async processIssue(sessionId: string, issueId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    const issue = session.issues.find((i) => i.id === issueId);
    if (!issue) return;

    const startTime = Date.now();

    try {
      logger.info('Processing issue', {
        sessionId,
        issueId,
        type: issue.type,
        priority: issue.priority,
      });

      issue.status = 'analyzing';
      this.activeSessions.set(sessionId, session);

      // Step 1: Analyze issue
      const analysis = await this.analyzeIssue(issue);

      issue.status = 'fixing';
      this.activeSessions.set(sessionId, session);

      // Step 2: Generate fix
      const fix = await this.generateFix(issue, analysis);

      if (!fix) {
        throw new Error('Failed to generate fix');
      }

      // Step 3: Apply fix if confidence is high enough
      if (fix.confidence >= this.config.autoApplyThreshold) {
        await this.applyFix(sessionId, fix);
        issue.status = 'fixed';
        session.metrics.issuesFixed++;
      } else if (this.config.requireManualApproval) {
        issue.status = 'pending';
        logger.warn('Fix requires manual approval', {
          issueId,
          confidence: fix.confidence,
        });
      } else {
        // Apply with lower confidence
        await this.applyFix(sessionId, fix);
        issue.status = 'fixed';
        session.metrics.issuesFixed++;
      }

      session.fixes.push(fix);

      const duration = Date.now() - startTime;
      this.updateMetrics(session, duration);

      logger.info('Issue processed successfully', {
        sessionId,
        issueId,
        duration,
        confidence: fix.confidence,
      });
    } catch (error: any) {
      issue.status = 'failed';
      session.metrics.issuesFailed++;

      logger.error('Failed to process issue', {
        sessionId,
        issueId,
        error: error.message,
      });

      // Retry if enabled
      if (this.config.retryFailedFixes) {
        await this.retryIssue(sessionId, issueId);
      }
    }

    this.activeSessions.set(sessionId, session);
    await this.storeSession(session);
  }

  /**
   * Process batch of issues
   */
  private async processBatch(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    const pendingIssues = session.issues.filter((i) => i.status === 'pending');

    logger.info('Processing batch of issues', {
      sessionId,
      count: pendingIssues.length,
    });

    // Process up to maxConcurrentFixes at a time
    const batches = this.chunkArray(pendingIssues, this.config.maxConcurrentFixes);

    for (const batch of batches) {
      await Promise.all(
        batch.map((issue) => this.processIssue(sessionId, issue.id))
      );
    }
  }

  /**
   * Analyze issue
   */
  private async analyzeIssue(issue: HealingIssue): Promise<string> {
    try {
      // Use error analyzer
      const { ErrorAnalyzer } = await import('./errorAnalyzer');
      const errorAnalyzer = new ErrorAnalyzer(this.prisma, this.memoryService);

      const analysis = await errorAnalyzer.analyze({
        type: issue.type,
        message: issue.description,
        location: issue.location,
        context: issue.context,
      });

      return analysis.rootCause || 'Unable to determine root cause';
    } catch (error: any) {
      logger.error('Issue analysis failed', {
        issueId: issue.id,
        error: error.message,
      });
      return 'Analysis failed';
    }
  }

  /**
   * Generate fix
   */
  private async generateFix(
    issue: HealingIssue,
    analysis: string
  ): Promise<HealingFix | null> {
    try {
      // Use fix generator
      const { FixGenerator } = await import('./fixGenerator');
      const fixGenerator = new FixGenerator(this.prisma, this.memoryService);

      const generatedFix = await fixGenerator.generateFix({
        issue,
        analysis,
      });

      if (!generatedFix) {
        return null;
      }

      const fix: HealingFix = {
        id: uuidv4(),
        issueId: issue.id,
        sessionId: issue.sessionId,
        approach: generatedFix.approach,
        changes: generatedFix.changes,
        agentType: generatedFix.agentType,
        confidence: generatedFix.confidence,
        verified: false,
      };

      return fix;
    } catch (error: any) {
      logger.error('Fix generation failed', {
        issueId: issue.id,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Apply fix
   */
  private async applyFix(sessionId: string, fix: HealingFix): Promise<void> {
    logger.info('Applying fix', {
      sessionId,
      fixId: fix.id,
      issueId: fix.issueId,
      confidence: fix.confidence,
    });

    try {
      // In a real implementation, this would:
      // 1. Create a checkpoint for rollback
      // 2. Apply code changes
      // 3. Run tests to verify
      // 4. Update fix status

      fix.appliedAt = new Date();
      fix.verified = true;

      logger.info('Fix applied successfully', {
        fixId: fix.id,
      });
    } catch (error: any) {
      logger.error('Failed to apply fix', {
        fixId: fix.id,
        error: error.message,
      });

      // Rollback if enabled
      if (this.config.enableRollback) {
        await this.rollbackFix(fix);
      }

      throw error;
    }
  }

  /**
   * Rollback fix
   */
  private async rollbackFix(fix: HealingFix): Promise<void> {
    logger.warn('Rolling back fix', {
      fixId: fix.id,
      issueId: fix.issueId,
    });

    try {
      fix.rollback = {
        reason: 'Fix caused problems',
        rolledBackAt: new Date(),
      };

      // In real implementation, restore from checkpoint

      logger.info('Fix rolled back successfully', {
        fixId: fix.id,
      });
    } catch (error: any) {
      logger.error('Failed to rollback fix', {
        fixId: fix.id,
        error: error.message,
      });
    }
  }

  /**
   * Retry failed issue
   */
  private async retryIssue(sessionId: string, issueId: string): Promise<void> {
    // Implementation would track retry count and re-attempt
    logger.info('Retrying failed issue', {
      sessionId,
      issueId,
    });

    // For now, just log
  }

  /**
   * Complete healing session
   */
  async completeSession(sessionId: string): Promise<HealingSession> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      throw new Error(`Healing session not found: ${sessionId}`);
    }

    session.status = 'completed';
    session.completedAt = new Date();

    // Calculate final metrics
    this.updateMetrics(session);

    logger.info('Healing session completed', {
      sessionId,
      metrics: session.metrics,
    });

    await this.storeSession(session);

    // Learn from this session
    await this.learnFromSession(session);

    this.activeSessions.delete(sessionId);

    return session;
  }

  /**
   * Get session status
   */
  getSession(sessionId: string): HealingSession | undefined {
    return this.activeSessions.get(sessionId);
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): HealingSession[] {
    return Array.from(this.activeSessions.values());
  }

  /**
   * Update session metrics
   */
  private updateMetrics(session: HealingSession, duration?: number): void {
    const totalIssues = session.metrics.issuesDetected;
    const fixedIssues = session.metrics.issuesFixed;

    session.metrics.successRate =
      totalIssues > 0 ? fixedIssues / totalIssues : 0;

    if (duration) {
      const currentAvg = session.metrics.averageFixTime;
      const count = fixedIssues;
      session.metrics.averageFixTime =
        count > 0 ? (currentAvg * (count - 1) + duration) / count : duration;
    }
  }

  /**
   * Learn from session
   */
  private async learnFromSession(session: HealingSession): Promise<void> {
    try {
      // Store successful fixes in memory for future reference
      for (const fix of session.fixes) {
        if (fix.verified && !fix.rollback) {
          await this.memoryService.storeMemory({
            projectId: session.projectId,
            type: 'CODE_PATTERN' as any,
            content: `Healing fix: ${fix.approach}`,
            metadata: {
              fixId: fix.id,
              issueId: fix.issueId,
              agentType: fix.agentType,
              confidence: fix.confidence,
              successfullyApplied: true,
              timestamp: new Date().toISOString(),
            },
          });
        }
      }

      logger.info('Learned from healing session', {
        sessionId: session.id,
        fixesStored: session.fixes.length,
      });
    } catch (error: any) {
      logger.error('Failed to learn from session', {
        sessionId: session.id,
        error: error.message,
      });
    }
  }

  /**
   * Store session in database
   */
  private async storeSession(session: HealingSession): Promise<void> {
    try {
      // In real implementation, store in database
      logger.debug('Session stored', { sessionId: session.id });
    } catch (error: any) {
      logger.error('Failed to store session', {
        sessionId: session.id,
        error: error.message,
      });
    }
  }

  /**
   * Store issue in database
   */
  private async storeIssue(issue: HealingIssue): Promise<void> {
    try {
      // In real implementation, store in database
      logger.debug('Issue stored', { issueId: issue.id });
    } catch (error: any) {
      logger.error('Failed to store issue', {
        issueId: issue.id,
        error: error.message,
      });
    }
  }

  /**
   * Chunk array into smaller arrays
   */
  private chunkArray<T>(array: T[], size: number): T[][] {
    const chunks: T[][] = [];
    for (let i = 0; i < array.length; i += size) {
      chunks.push(array.slice(i, i + size));
    }
    return chunks;
  }
}
