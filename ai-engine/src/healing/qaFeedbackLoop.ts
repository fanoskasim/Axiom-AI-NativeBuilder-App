import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType, AgentStatus } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../memory/MemoryService';

/**
 * QA Feedback
 */
export interface QAFeedback {
  id: string;
  projectId: string;
  testRun: {
    id: string;
    timestamp: Date;
    totalTests: number;
    passed: number;
    failed: number;
    duration: number;
  };
  failures: Array<{
    test: string;
    error: string;
    stackTrace?: string;
    location?: string;
  }>;
  qualityMetrics: {
    coverage: number;
    duplications: number;
    complexity: number;
    maintainability: number;
  };
  recommendations: string[];
  status: 'pending' | 'processing' | 'resolved' | 'deferred';
}

/**
 * Feedback Action
 */
export interface FeedbackAction {
  id: string;
  feedbackId: string;
  type: 'fix_bug' | 'improve_test' | 'refactor' | 'optimize';
  description: string;
  priority: 'high' | 'medium' | 'low';
  assignedAgent: AgentType;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  result?: any;
}

/**
 * QAFeedbackLoop
 * 
 * Continuous feedback loop between QA testing and healing system.
 * Monitors test results, analyzes failures, and triggers healing automatically.
 * 
 * Responsibilities:
 * - Monitor test execution results
 * - Analyze test failures and quality metrics
 * - Generate actionable feedback
 * - Trigger healing for failures
 * - Track feedback-to-fix cycle time
 * - Measure quality improvements
 * - Provide QA insights and trends
 * 
 * Feedback Flow:
 * 1. Test execution completes
 * 2. Collect results and metrics
 * 3. Analyze failures and quality issues
 * 4. Generate feedback with recommendations
 * 5. Create actions for healing system
 * 6. Monitor fix application
 * 7. Re-run tests to verify
 * 8. Measure improvement
 * 9. Learn from cycle
 * 
 * Integration Points:
 * - QA Agent: Test execution and analysis
 * - Healing Orchestrator: Issue reporting
 * - Error Analyzer: Failure root cause
 * - Fix Generator: Automated fixes
 * - Memory: Store feedback patterns
 */
export class QAFeedbackLoop {
  private activeFeedback: Map<string, QAFeedback> = new Map();

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService
  ) {
    logger.info('QAFeedbackLoop initialized');
  }

  /**
   * Process test results
   */
  async processTestResults(
    projectId: string,
    testResults: {
      testRunId: string;
      totalTests: number;
      passed: number;
      failed: number;
      duration: number;
      failures: Array<{
        test: string;
        error: string;
        stackTrace?: string;
      }>;
      coverage?: number;
    }
  ): Promise<QAFeedback> {
    logger.info('Processing test results', {
      projectId,
      testRunId: testResults.testRunId,
      passed: testResults.passed,
      failed: testResults.failed,
    });

    // Create feedback
    const feedback = await this.createFeedback(projectId, testResults);

    // Analyze failures
    if (testResults.failed > 0) {
      await this.analyzeFailures(feedback);
    }

    // Analyze quality metrics
    await this.analyzeQualityMetrics(feedback);

    // Generate recommendations
    await this.generateRecommendations(feedback);

    // Trigger healing if needed
    if (feedback.failures.length > 0) {
      await this.triggerHealing(feedback);
    }

    // Store feedback
    this.activeFeedback.set(feedback.id, feedback);
    await this.storeFeedback(feedback);

    logger.info('Test results processed', {
      feedbackId: feedback.id,
      failuresAnalyzed: feedback.failures.length,
      recommendations: feedback.recommendations.length,
    });

    return feedback;
  }

  /**
   * Create feedback from test results
   */
  private async createFeedback(
    projectId: string,
    testResults: any
  ): Promise<QAFeedback> {
    return {
      id: `feedback-${Date.now()}-${Math.random().toString(36).substring(7)}`,
      projectId,
      testRun: {
        id: testResults.testRunId,
        timestamp: new Date(),
        totalTests: testResults.totalTests,
        passed: testResults.passed,
        failed: testResults.failed,
        duration: testResults.duration,
      },
      failures: testResults.failures || [],
      qualityMetrics: {
        coverage: testResults.coverage || 0,
        duplications: 0,
        complexity: 0,
        maintainability: 0,
      },
      recommendations: [],
      status: 'pending',
    };
  }

  /**
   * Analyze test failures
   */
  private async analyzeFailures(feedback: QAFeedback): Promise<void> {
    logger.info('Analyzing test failures', {
      feedbackId: feedback.id,
      failureCount: feedback.failures.length,
    });

    for (const failure of feedback.failures) {
      try {
        // Categorize failure
        const category = this.categorizeFailure(failure);
        
        // Add to metadata
        (failure as any).category = category;

        logger.debug('Failure categorized', {
          test: failure.test,
          category,
        });
      } catch (error: any) {
        logger.warn('Failed to analyze failure', {
          test: failure.test,
          error: error.message,
        });
      }
    }
  }

  /**
   * Categorize test failure
   */
  private categorizeFailure(failure: any): string {
    const error = failure.error.toLowerCase();

    if (error.includes('assertion') || error.includes('expected')) {
      return 'assertion_failure';
    }

    if (error.includes('timeout')) {
      return 'timeout';
    }

    if (error.includes('null') || error.includes('undefined')) {
      return 'null_reference';
    }

    if (error.includes('network') || error.includes('connection')) {
      return 'network_error';
    }

    if (error.includes('database') || error.includes('query')) {
      return 'database_error';
    }

    return 'unknown';
  }

  /**
   * Analyze quality metrics
   */
  private async analyzeQualityMetrics(feedback: QAFeedback): Promise<void> {
    logger.info('Analyzing quality metrics', {
      feedbackId: feedback.id,
    });

    // In real implementation, would calculate:
    // - Code coverage from test results
    // - Code duplications using analysis tools
    // - Cyclomatic complexity
    // - Maintainability index

    feedback.qualityMetrics = {
      coverage: feedback.testRun.passed / feedback.testRun.totalTests * 100,
      duplications: 0,
      complexity: 0,
      maintainability: 100,
    };
  }

  /**
   * Generate recommendations
   */
  private async generateRecommendations(feedback: QAFeedback): Promise<void> {
    logger.info('Generating recommendations', {
      feedbackId: feedback.id,
    });

    const recommendations: string[] = [];

    // Test failures
    if (feedback.failures.length > 0) {
      recommendations.push(
        `Fix ${feedback.failures.length} failing test${feedback.failures.length > 1 ? 's' : ''}`
      );
    }

    // Coverage
    if (feedback.qualityMetrics.coverage < 70) {
      recommendations.push(
        `Increase test coverage from ${feedback.qualityMetrics.coverage.toFixed(1)}% to at least 70%`
      );
    }

    // Flaky tests
    const assertionFailures = feedback.failures.filter(
      (f: any) => f.category === 'assertion_failure'
    );
    if (assertionFailures.length > 0) {
      recommendations.push(
        `Review ${assertionFailures.length} assertion failure(s) - may indicate flaky tests or bugs`
      );
    }

    // Timeouts
    const timeouts = feedback.failures.filter(
      (f: any) => f.category === 'timeout'
    );
    if (timeouts.length > 0) {
      recommendations.push(
        `Investigate ${timeouts.length} timeout(s) - possible performance issues`
      );
    }

    feedback.recommendations = recommendations;
  }

  /**
   * Trigger healing for failures
   */
  private async triggerHealing(feedback: QAFeedback): Promise<void> {
    logger.info('Triggering healing for test failures', {
      feedbackId: feedback.id,
      failureCount: feedback.failures.length,
    });

    feedback.status = 'processing';

    try {
      // Import healing orchestrator
      const { HealingOrchestrator } = await import('./healingOrchestrator');
      const healingOrchestrator = new HealingOrchestrator(
        this.prisma,
        this.memoryService
      );

      // Start healing session
      const sessionId = await healingOrchestrator.startSession(feedback.projectId);

      // Report each failure as an issue
      for (const failure of feedback.failures) {
        await healingOrchestrator.reportIssue(sessionId, {
          type: 'test_failure',
          priority: 'high' as any,
          title: `Test failure: ${failure.test}`,
          description: failure.error,
          location: {
            file: failure.location || 'Unknown',
          },
          context: {
            testName: failure.test,
            stackTrace: failure.stackTrace,
            feedbackId: feedback.id,
          },
        });
      }

      logger.info('Healing triggered', {
        feedbackId: feedback.id,
        sessionId,
        issuesReported: feedback.failures.length,
      });
    } catch (error: any) {
      logger.error('Failed to trigger healing', {
        feedbackId: feedback.id,
        error: error.message,
      });
    }
  }

  /**
   * Monitor feedback cycle
   */
  async monitorCycle(feedbackId: string): Promise<{
    cycleTime: number;
    resolved: boolean;
    improvements: any;
  }> {
    const feedback = this.activeFeedback.get(feedbackId);
    if (!feedback) {
      throw new Error(`Feedback not found: ${feedbackId}`);
    }

    // In real implementation, would:
    // 1. Check if healing session completed
    // 2. Re-run tests to verify fixes
    // 3. Compare before/after metrics
    // 4. Calculate cycle time

    return {
      cycleTime: 0,
      resolved: feedback.status === 'resolved',
      improvements: {},
    };
  }

  /**
   * Get feedback statistics
   */
  async getStatistics(projectId: string): Promise<{
    totalFeedback: number;
    averageCycleTime: number;
    resolutionRate: number;
    topIssues: Array<{ issue: string; count: number }>;
  }> {
    // In real implementation, would query database for statistics

    return {
      totalFeedback: 0,
      averageCycleTime: 0,
      resolutionRate: 0,
      topIssues: [],
    };
  }

  /**
   * Store feedback in database
   */
  private async storeFeedback(feedback: QAFeedback): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId: feedback.projectId,
        type: 'CODE_PATTERN' as any,
        content: `QA Feedback: ${feedback.failures.length} failures`,
        metadata: {
          feedbackId: feedback.id,
          testRunId: feedback.testRun.id,
          failures: feedback.failures.length,
          coverage: feedback.qualityMetrics.coverage,
          timestamp: new Date().toISOString(),
        },
      });

      logger.debug('Feedback stored', { feedbackId: feedback.id });
    } catch (error: any) {
      logger.error('Failed to store feedback', {
        feedbackId: feedback.id,
        error: error.message,
      });
    }
  }
}
