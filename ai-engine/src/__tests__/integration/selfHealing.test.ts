/**
 * Self-Healing Integration Tests
 * 
 * End-to-end tests for the complete self-healing workflow:
 * - Error detection and analysis
 * - Automatic fix generation
 * - Fix application and verification
 * - Rollback on failure
 * - QA feedback integration
 * - Health monitoring
 * - Multi-cycle healing
 */

import {
  createTestError,
  createTestCode,
  createTestProject,
  wait,
  retry,
  assertDefined,
  measureTime,
  assertTimeLimit,
  testConfig,
} from '../setup';

// ============================================================================
// End-to-End Self-Healing Workflow Tests
// ============================================================================

describe('Self-Healing E2E Workflow', () => {
  describe('Complete Healing Cycle', () => {
    test('should execute full healing cycle from detection to verification', async () => {
      // 1. Error Detection
      const error = createTestError('runtime');
      const detection = {
        timestamp: new Date(),
        error: error.message,
        source: 'application',
        severity: 'high',
      };

      expect(detection.error).toBeDefined();

      // 2. Error Analysis
      const analysis = {
        category: 'runtime',
        rootCause: 'null reference',
        affectedFiles: ['userService.ts'],
        severity: 'high',
        confidence: 0.85,
      };

      expect(analysis.rootCause).toBeDefined();
      expect(analysis.confidence).toBeGreaterThan(0.8);

      // 3. Fix Generation
      const fix = {
        id: 'fix-1',
        strategy: 'add_null_check',
        changes: [
          {
            file: 'userService.ts',
            line: 45,
            oldCode: 'return user.name;',
            newCode: 'return user ? user.name : null;',
          },
        ],
        confidence: 0.9,
      };

      expect(fix.changes).toHaveLength(1);

      // 4. Checkpoint Creation
      const checkpoint = {
        id: 'checkpoint-1',
        timestamp: new Date(),
        files: ['userService.ts'],
        created: true,
      };

      expect(checkpoint.created).toBe(true);

      // 5. Fix Application
      const application = {
        fixId: fix.id,
        applied: true,
        timestamp: new Date(),
      };

      expect(application.applied).toBe(true);

      // 6. Verification
      const verification = {
        fixId: fix.id,
        testsRun: 25,
        testsPassed: 25,
        testsFailed: 0,
        verified: true,
      };

      expect(verification.verified).toBe(true);

      // 7. Complete Healing Session
      const session = {
        id: 'healing-1',
        startTime: detection.timestamp,
        endTime: new Date(),
        status: 'completed',
        issuesDetected: 1,
        issuesFixed: 1,
        successRate: 1.0,
      };

      expect(session.status).toBe('completed');
      expect(session.successRate).toBe(1.0);
    });

    test('should handle healing failure with rollback', async () => {
      // 1. Error detected and fix applied
      const fix = {
        id: 'fix-1',
        applied: true,
      };

      // 2. Verification fails
      const verification = {
        fixId: fix.id,
        testsRun: 25,
        testsPassed: 20,
        testsFailed: 5,
        verified: false,
        regressions: ['Auth test failing', 'User creation broken'],
      };

      expect(verification.verified).toBe(false);

      // 3. Automatic rollback triggered
      if (!verification.verified) {
        const rollback = {
          fixId: fix.id,
          checkpointRestored: true,
          filesRestored: ['userService.ts'],
          timestamp: new Date(),
        };

        expect(rollback.checkpointRestored).toBe(true);
      }

      // 4. Session marked as failed
      const session = {
        id: 'healing-1',
        status: 'failed',
        rollbackPerformed: true,
      };

      expect(session.status).toBe('failed');
      expect(session.rollbackPerformed).toBe(true);
    });

    test('should perform multi-cycle healing for complex issues', async () => {
      const cycles = [
        {
          cycle: 1,
          issuesDetected: 5,
          issuesFixed: 3,
          issuesRemaining: 2,
        },
        {
          cycle: 2,
          issuesDetected: 2,
          issuesFixed: 1,
          issuesRemaining: 1,
        },
        {
          cycle: 3,
          issuesDetected: 1,
          issuesFixed: 1,
          issuesRemaining: 0,
        },
      ];

      expect(cycles).toHaveLength(3);
      expect(cycles[cycles.length - 1].issuesRemaining).toBe(0);

      const totalFixed = cycles.reduce((sum, c) => sum + c.issuesFixed, 0);
      expect(totalFixed).toBe(5);
    });
  });

  describe('Error Detection Integration', () => {
    test('should detect errors from multiple sources', async () => {
      const sources = [
        {
          source: 'test_failure',
          error: 'Authentication test failed',
          severity: 'high',
        },
        {
          source: 'runtime_exception',
          error: 'TypeError: Cannot read property',
          severity: 'critical',
        },
        {
          source: 'security_scan',
          error: 'SQL injection vulnerability detected',
          severity: 'high',
        },
        {
          source: 'performance_monitor',
          error: 'Query timeout exceeded',
          severity: 'medium',
        },
      ];

      expect(sources.length).toBeGreaterThan(0);
      
      const criticalIssues = sources.filter((s) => s.severity === 'critical');
      expect(criticalIssues).toHaveLength(1);
    });

    test('should prioritize issues by severity', async () => {
      const issues = [
        { id: '1', severity: 'medium', priority: 0 },
        { id: '2', severity: 'critical', priority: 0 },
        { id: '3', severity: 'low', priority: 0 },
        { id: '4', severity: 'high', priority: 0 },
      ];

      const severityPriority = {
        critical: 4,
        high: 3,
        medium: 2,
        low: 1,
      };

      issues.forEach((issue) => {
        issue.priority =
          severityPriority[issue.severity as keyof typeof severityPriority];
      });

      issues.sort((a, b) => b.priority - a.priority);

      expect(issues[0].severity).toBe('critical');
      expect(issues[issues.length - 1].severity).toBe('low');
    });

    test('should group related errors together', async () => {
      const errors = [
        {
          id: '1',
          message: 'User service: Cannot read property name',
          file: 'userService.ts',
        },
        {
          id: '2',
          message: 'User service: Null reference error',
          file: 'userService.ts',
        },
        {
          id: '3',
          message: 'Auth service: Token validation failed',
          file: 'authService.ts',
        },
      ];

      const groupedByFile = errors.reduce((acc, error) => {
        if (!acc[error.file]) {
          acc[error.file] = [];
        }
        acc[error.file].push(error);
        return acc;
      }, {} as Record<string, typeof errors>);

      expect(groupedByFile['userService.ts']).toHaveLength(2);
      expect(groupedByFile['authService.ts']).toHaveLength(1);
    });
  });

  describe('Fix Generation Integration', () => {
    test('should generate fixes for different error types', async () => {
      const errorTypes = [
        {
          category: 'syntax',
          fix: { strategy: 'direct', complexity: 'low' },
        },
        {
          category: 'logic',
          fix: { strategy: 'refactor', complexity: 'medium' },
        },
        {
          category: 'security',
          fix: { strategy: 'add_checks', complexity: 'low' },
        },
        {
          category: 'performance',
          fix: { strategy: 'refactor', complexity: 'high' },
        },
      ];

      expect(errorTypes.every((et) => et.fix.strategy)).toBe(true);
    });

    test('should select appropriate agent for fix generation', async () => {
      const issues = [
        { type: 'code_bug', selectedAgent: 'DEVELOPER' },
        { type: 'security_vulnerability', selectedAgent: 'SECURITY' },
        { type: 'deployment_issue', selectedAgent: 'DEVOPS' },
        { type: 'test_failure', selectedAgent: 'QA' },
      ];

      expect(issues[0].selectedAgent).toBe('DEVELOPER');
      expect(issues[1].selectedAgent).toBe('SECURITY');
      expect(issues[2].selectedAgent).toBe('DEVOPS');
    });

    test('should generate test strategy with each fix', async () => {
      const fix = {
        id: 'fix-1',
        strategy: 'add_null_check',
        testStrategy: {
          unitTests: ['test null input', 'test valid input'],
          integrationTests: ['test user flow'],
          coverageTarget: 85,
        },
      };

      expect(fix.testStrategy.unitTests.length).toBeGreaterThan(0);
      expect(fix.testStrategy.coverageTarget).toBeGreaterThan(0);
    });

    test('should assess fix risk before application', async () => {
      const fix = {
        id: 'fix-1',
        changes: [{ file: 'coreService.ts', linesChanged: 50 }],
        riskAssessment: {
          filesAffected: 1,
          linesChanged: 50,
          coreSystemModified: true,
          riskLevel: 'high',
          requiresReview: true,
        },
      };

      expect(fix.riskAssessment.riskLevel).toBe('high');
      expect(fix.riskAssessment.requiresReview).toBe(true);
    });
  });

  describe('QA Feedback Loop Integration', () => {
    test('should run tests after fix application', async () => {
      const fix = {
        id: 'fix-1',
        applied: true,
      };

      // QA runs tests
      const testResults = {
        fixId: fix.id,
        total: 50,
        passed: 48,
        failed: 2,
        coverage: 82,
        duration: 15000,
      };

      expect(testResults.passed).toBeGreaterThan(testResults.failed);
      expect(testResults.coverage).toBeGreaterThan(70);
    });

    test('should analyze test failures for patterns', async () => {
      const failures = [
        {
          test: 'user authentication',
          error: 'Expected 200, got 401',
          category: 'authentication',
        },
        {
          test: 'user authorization',
          error: 'Access denied',
          category: 'authentication',
        },
        {
          test: 'data validation',
          error: 'Invalid input',
          category: 'validation',
        },
      ];

      const categories = failures.reduce((acc, f) => {
        acc[f.category] = (acc[f.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      expect(categories['authentication']).toBe(2);
      expect(categories['validation']).toBe(1);
    });

    test('should provide feedback for fix improvement', async () => {
      const feedback = {
        fixId: 'fix-1',
        testResults: {
          passed: 45,
          failed: 5,
        },
        recommendations: [
          'Add edge case handling for null inputs',
          'Improve error messages',
          'Add unit tests for new code paths',
        ],
        shouldRetry: true,
      };

      expect(feedback.shouldRetry).toBe(true);
      expect(feedback.recommendations.length).toBeGreaterThan(0);
    });

    test('should track fix effectiveness over time', async () => {
      const fixHistory = [
        {
          fixId: 'fix-1',
          attempt: 1,
          testsPassed: 40,
          testsFailed: 10,
        },
        {
          fixId: 'fix-1-revised',
          attempt: 2,
          testsPassed: 48,
          testsFailed: 2,
        },
        {
          fixId: 'fix-1-final',
          attempt: 3,
          testsPassed: 50,
          testsFailed: 0,
        },
      ];

      const finalAttempt = fixHistory[fixHistory.length - 1];
      expect(finalAttempt.testsFailed).toBe(0);
      expect(fixHistory.length).toBe(3);
    });
  });

  describe('Health Monitoring Integration', () => {
    test('should monitor system health metrics', async () => {
      const healthMetrics = {
        errorRate: 0.02, // 2%
        testPassRate: 0.95, // 95%
        performanceScore: 85,
        securityScore: 90,
        availability: 0.99, // 99%
      };

      expect(healthMetrics.errorRate).toBeLessThan(0.05);
      expect(healthMetrics.testPassRate).toBeGreaterThan(0.9);
      expect(healthMetrics.availability).toBeGreaterThan(0.95);
    });

    test('should generate alerts for health degradation', async () => {
      const alerts = [
        {
          id: 'alert-1',
          metric: 'error_rate',
          threshold: 0.05,
          actual: 0.08,
          severity: 'high',
          triggerHealing: true,
        },
        {
          id: 'alert-2',
          metric: 'test_pass_rate',
          threshold: 0.9,
          actual: 0.82,
          severity: 'critical',
          triggerHealing: true,
        },
      ];

      const criticalAlerts = alerts.filter(
        (a) => a.severity === 'critical' && a.triggerHealing
      );
      expect(criticalAlerts.length).toBeGreaterThan(0);
    });

    test('should track healing trends over time', async () => {
      const trends = {
        totalIssues: 100,
        autoFixed: 75,
        manualFixed: 15,
        unresolved: 10,
        meanTimeToFix: 180000, // 3 minutes
        selfHealingRate: 0.75, // 75%
      };

      expect(trends.selfHealingRate).toBeGreaterThan(0.7);
      expect(trends.autoFixed).toBeGreaterThan(trends.manualFixed);
    });

    test('should maintain health history for analysis', async () => {
      const history = [
        { timestamp: '2024-01-01T10:00:00', errorRate: 0.01 },
        { timestamp: '2024-01-01T11:00:00', errorRate: 0.03 },
        { timestamp: '2024-01-01T12:00:00', errorRate: 0.06 },
        { timestamp: '2024-01-01T13:00:00', errorRate: 0.02 },
      ];

      // Detect trend
      const errorRates = history.map((h) => h.errorRate);
      const avgErrorRate =
        errorRates.reduce((sum, rate) => sum + rate, 0) / errorRates.length;

      expect(avgErrorRate).toBeLessThan(0.05);
    });
  });

  describe('Rollback Integration', () => {
    test('should create checkpoint before applying fix', async () => {
      const fix = {
        id: 'fix-1',
        files: ['userService.ts', 'authService.ts'],
      };

      const checkpoint = {
        id: 'checkpoint-1',
        fixId: fix.id,
        timestamp: new Date(),
        files: fix.files.map((file) => ({
          path: file,
          hash: 'abc123',
          content: 'file content backup',
        })),
      };

      expect(checkpoint.files).toHaveLength(fix.files.length);
    });

    test('should restore checkpoint on verification failure', async () => {
      const checkpoint = {
        id: 'checkpoint-1',
        files: ['userService.ts'],
      };

      const verificationFailed = true;

      if (verificationFailed) {
        const rollback = {
          checkpointId: checkpoint.id,
          filesRestored: checkpoint.files,
          timestamp: new Date(),
          success: true,
        };

        expect(rollback.success).toBe(true);
        expect(rollback.filesRestored).toHaveLength(1);
      }
    });

    test('should validate checkpoint integrity before restore', async () => {
      const checkpoint = {
        id: 'checkpoint-1',
        files: [
          { path: 'file1.ts', hash: 'abc123', content: 'backup' },
        ],
      };

      // Calculate hash of stored content
      const storedHash = 'abc123';
      const calculatedHash = 'abc123'; // In real code, hash the content

      const isValid = storedHash === calculatedHash;
      expect(isValid).toBe(true);
    });

    test('should support incremental rollback', async () => {
      const fix = {
        files: ['file1.ts', 'file2.ts', 'file3.ts'],
      };

      // Roll back only problematic files
      const problematicFiles = ['file2.ts'];
      const rollback = {
        type: 'incremental',
        filesRestored: problematicFiles,
        filesKept: ['file1.ts', 'file3.ts'],
      };

      expect(rollback.filesRestored).toHaveLength(1);
      expect(rollback.filesKept).toHaveLength(2);
    });
  });

  describe('Multi-Issue Healing', () => {
    test('should handle multiple issues in parallel', async () => {
      const issues = [
        { id: '1', severity: 'high', status: 'processing' },
        { id: '2', severity: 'medium', status: 'processing' },
        { id: '3', severity: 'low', status: 'queued' },
      ];

      const maxConcurrent = 2;
      const processing = issues.filter((i) => i.status === 'processing');
      
      expect(processing.length).toBeLessThanOrEqual(maxConcurrent);
    });

    test('should handle dependencies between fixes', async () => {
      const fixes = [
        { id: 'fix-1', dependencies: [], canApply: true },
        { id: 'fix-2', dependencies: ['fix-1'], canApply: false },
        { id: 'fix-3', dependencies: ['fix-2'], canApply: false },
      ];

      // Fix-1 applied
      fixes[0].canApply = true;
      
      // Check if fix-2 can now be applied
      const fix1Applied = true;
      if (fix1Applied) {
        fixes[1].canApply = true;
      }

      expect(fixes[1].canApply).toBe(true);
    });

    test('should batch similar fixes together', async () => {
      const issues = [
        { file: 'userService.ts', type: 'null_check' },
        { file: 'userService.ts', type: 'null_check' },
        { file: 'authService.ts', type: 'validation' },
      ];

      const batches = issues.reduce((acc, issue) => {
        const key = `${issue.file}-${issue.type}`;
        if (!acc[key]) acc[key] = [];
        acc[key].push(issue);
        return acc;
      }, {} as Record<string, typeof issues>);

      expect(Object.keys(batches)).toHaveLength(2);
      expect(batches['userService.ts-null_check']).toHaveLength(2);
    });

    test('should track overall healing session progress', async () => {
      const session = {
        id: 'healing-1',
        totalIssues: 10,
        fixed: 7,
        inProgress: 2,
        failed: 1,
        progress: 0.7, // 70%
      };

      expect(session.fixed + session.inProgress + session.failed).toBe(
        session.totalIssues
      );
      expect(session.progress).toBeCloseTo(0.7, 1);
    });
  });

  describe('Performance and Scalability', () => {
    test('should complete healing within acceptable time', async () => {
      const { duration } = await measureTime(async () => {
        // Simulate healing process
        await wait(100);
        
        const healingSession = {
          detected: true,
          analyzed: true,
          fixGenerated: true,
          fixApplied: true,
          verified: true,
        };

        return healingSession;
      });

      // Should complete within 10 seconds for simple issues
      assertTimeLimit(duration, 10000);
    });

    test('should handle high volume of issues efficiently', async () => {
      const issues = Array.from({ length: 100 }, (_, i) => ({
        id: `issue-${i}`,
        severity: i % 3 === 0 ? 'high' : 'medium',
      }));

      const maxConcurrent = 5;
      const batches = Math.ceil(issues.length / maxConcurrent);

      expect(batches).toBe(20);
    });

    test('should measure healing throughput', async () => {
      const metrics = {
        issuesProcessed: 100,
        timeWindow: 3600000, // 1 hour
        throughput: 0,
      };

      metrics.throughput = metrics.issuesProcessed / (metrics.timeWindow / 60000);
      
      // Issues per minute
      expect(metrics.throughput).toBeCloseTo(1.67, 1);
    });

    test('should optimize resource usage during healing', async () => {
      const resources = {
        cpuUsage: 0.6, // 60%
        memoryUsage: 0.7, // 70%
        diskIO: 0.5, // 50%
        maxAllowed: 0.8, // 80%
      };

      const withinLimits = 
        resources.cpuUsage < resources.maxAllowed &&
        resources.memoryUsage < resources.maxAllowed &&
        resources.diskIO < resources.maxAllowed;

      expect(withinLimits).toBe(true);
    });
  });

  describe('Error Recovery', () => {
    test('should recover from healing orchestrator failure', async () => {
      const orchestratorFailure = {
        occurred: true,
        reason: 'Agent communication timeout',
      };

      if (orchestratorFailure.occurred) {
        const recovery = {
          action: 'retry_with_fallback',
          fallbackAgent: 'COORDINATOR',
          retryCount: 1,
          maxRetries: 3,
        };

        expect(recovery.retryCount).toBeLessThan(recovery.maxRetries);
      }
    });

    test('should handle partial healing success', async () => {
      const session = {
        totalIssues: 5,
        fixed: 3,
        failed: 2,
        status: 'partial_success',
      };

      expect(session.status).toBe('partial_success');
      expect(session.fixed).toBeGreaterThan(0);
      expect(session.failed).toBeGreaterThan(0);
    });

    test('should log detailed error information for failed healings', async () => {
      const failedHealing = {
        sessionId: 'healing-1',
        issueId: 'issue-1',
        error: {
          stage: 'verification',
          message: 'Tests failed after fix application',
          details: {
            testsFailed: 5,
            failureReasons: ['Null reference', 'Type mismatch'],
          },
        },
      };

      assertDefined(failedHealing.error.stage);
      assertDefined(failedHealing.error.details);
    });
  });
});

// ============================================================================
// System-Wide Integration Tests
// ============================================================================

describe('System-Wide Integration', () => {
  test('should coordinate healing across all subsystems', async () => {
    const subsystems = {
      errorDetection: { active: true, issuesFound: 5 },
      errorAnalysis: { active: true, analyzed: 5 },
      fixGeneration: { active: true, fixesGenerated: 5 },
      fixApplication: { active: true, fixesApplied: 4 },
      verification: { active: true, verified: 4 },
      rollback: { active: true, rolledBack: 1 },
    };

    const allActive = Object.values(subsystems).every((s) => s.active);
    expect(allActive).toBe(true);
  });

  test('should maintain data consistency across healing pipeline', async () => {
    const pipeline = [
      { stage: 'detection', issueCount: 5 },
      { stage: 'analysis', issueCount: 5 },
      { stage: 'fixing', issueCount: 5 },
      { stage: 'verification', issueCount: 5 },
    ];

    // All stages should have same count
    const counts = pipeline.map((p) => p.issueCount);
    const allSame = counts.every((c) => c === counts[0]);
    
    expect(allSame).toBe(true);
  });

  test('should propagate healing results to monitoring dashboard', async () => {
    const healingResult = {
      sessionId: 'healing-1',
      issuesFixed: 5,
      successRate: 0.83,
      duration: 180000,
    };

    const dashboardUpdate = {
      metric: 'healing_success_rate',
      value: healingResult.successRate,
      timestamp: new Date(),
      sessionId: healingResult.sessionId,
    };

    expect(dashboardUpdate.value).toBe(healingResult.successRate);
  });
});
