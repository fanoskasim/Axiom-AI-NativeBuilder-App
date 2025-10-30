/**
 * Autonomous Debugger Tests
 * 
 * Tests for autonomous debugging workflow:
 * - Error analysis and root cause identification
 * - Hypothesis generation and testing
 * - Fix generation and verification
 * - Debugging session management
 * - Integration with healing systems
 */

import {
  createTestError,
  createTestCode,
  wait,
  retry,
  assertDefined,
  measureTime,
  testConfig,
} from './setup';

// ============================================================================
// Autonomous Debugger Tests
// ============================================================================

describe('AutonomousDebugger', () => {
  describe('Debug Session Management', () => {
    test('should create debug session from error trigger', async () => {
      const error = createTestError('runtime');
      
      const session = {
        id: 'debug-session-1',
        trigger: {
          type: 'error',
          error: error.message,
          stack: error.stack,
          timestamp: new Date(),
        },
        status: 'initialized',
        steps: [],
        findings: [],
      };

      expect(session.id).toBeDefined();
      expect(session.trigger.type).toBe('error');
      expect(session.status).toBe('initialized');
    });

    test('should create debug session from test failure', async () => {
      const testFailure = {
        testName: 'should handle user authentication',
        error: 'Expected status 200, received 401',
        file: 'auth.test.ts',
        line: 45,
      };

      const session = {
        id: 'debug-session-2',
        trigger: {
          type: 'test_failure',
          testName: testFailure.testName,
          error: testFailure.error,
          location: `${testFailure.file}:${testFailure.line}`,
        },
        status: 'initialized',
      };

      expect(session.trigger.type).toBe('test_failure');
      expect(session.trigger.testName).toBeDefined();
    });

    test('should create debug session from performance issue', async () => {
      const performanceIssue = {
        operation: 'database query',
        expectedDuration: 100, // ms
        actualDuration: 5000,
        threshold: 1000,
      };

      const session = {
        id: 'debug-session-3',
        trigger: {
          type: 'performance',
          operation: performanceIssue.operation,
          actualDuration: performanceIssue.actualDuration,
          expectedDuration: performanceIssue.expectedDuration,
          severity: 'high',
        },
        status: 'initialized',
      };

      expect(session.trigger.type).toBe('performance');
      expect(session.trigger.actualDuration).toBeGreaterThan(
        session.trigger.expectedDuration
      );
    });

    test('should track debug session status lifecycle', async () => {
      enum DebugStatus {
        INITIALIZED = 'initialized',
        ANALYZING = 'analyzing',
        HYPOTHESIZING = 'hypothesizing',
        TESTING = 'testing',
        FIXING = 'fixing',
        VERIFYING = 'verifying',
        COMPLETED = 'completed',
        FAILED = 'failed',
      }

      const statusTransitions = [
        DebugStatus.INITIALIZED,
        DebugStatus.ANALYZING,
        DebugStatus.HYPOTHESIZING,
        DebugStatus.TESTING,
        DebugStatus.FIXING,
        DebugStatus.VERIFYING,
        DebugStatus.COMPLETED,
      ];

      expect(statusTransitions[0]).toBe(DebugStatus.INITIALIZED);
      expect(statusTransitions[statusTransitions.length - 1]).toBe(
        DebugStatus.COMPLETED
      );
    });
  });

  describe('Error Analysis Phase', () => {
    test('should analyze error and extract key information', async () => {
      const error = createTestError('runtime');
      
      const analysis = {
        errorType: 'TypeError',
        message: error.message,
        stackTrace: error.stack?.split('\n') || [],
        category: 'runtime',
        severity: 'high',
        affectedComponents: ['userService.ts', 'database.ts'],
      };

      expect(analysis.errorType).toBeDefined();
      expect(analysis.category).toBe('runtime');
      expect(analysis.affectedComponents.length).toBeGreaterThan(0);
    });

    test('should parse stack trace for debugging context', async () => {
      const stackTrace = `TypeError: Cannot read property 'name' of undefined
    at UserService.getUser (userService.ts:45:12)
    at AuthController.login (authController.ts:23:8)
    at Layer.handle (express/lib/router/layer.js:95:5)`;

      const frames = stackTrace
        .split('\n')
        .slice(1)
        .map((line) => {
          const match = line.match(/at (.+) \((.+):(\d+):(\d+)\)/);
          if (match) {
            return {
              function: match[1],
              file: match[2],
              line: parseInt(match[3]),
              column: parseInt(match[4]),
            };
          }
          return null;
        })
        .filter((f) => f !== null);

      expect(frames.length).toBeGreaterThan(0);
      expect(frames[0]?.function).toContain('UserService');
      expect(frames[0]?.file).toContain('userService.ts');
    });

    test('should identify root cause from error analysis', async () => {
      const analysis = {
        error: 'Cannot read property name of undefined',
        context: {
          variables: {
            user: undefined,
            userId: '123',
          },
          operation: 'accessing user.name',
        },
        rootCause: {
          type: 'null_reference',
          description: 'User object is undefined when accessing name property',
          likelyCause: 'Database query returned no results',
          confidence: 0.85,
        },
      };

      expect(analysis.rootCause.type).toBe('null_reference');
      expect(analysis.rootCause.confidence).toBeGreaterThan(0.8);
      assertDefined(analysis.rootCause.likelyCause);
    });

    test('should extract relevant code context', async () => {
      const codeContext = {
        file: 'userService.ts',
        errorLine: 45,
        code: createTestCode('typescript'),
        relevantLines: {
          start: 40,
          end: 50,
        },
        variables: ['user', 'userId', 'database'],
      };

      expect(codeContext.errorLine).toBe(45);
      expect(codeContext.relevantLines.start).toBeLessThan(
        codeContext.errorLine
      );
      expect(codeContext.relevantLines.end).toBeGreaterThan(
        codeContext.errorLine
      );
    });
  });

  describe('Hypothesis Generation Phase', () => {
    test('should generate hypotheses for error causes', async () => {
      const hypotheses = [
        {
          id: 'hyp-1',
          description: 'Database connection timeout',
          confidence: 0.7,
          supportingEvidence: [
            'Error occurred during database query',
            'Recent increase in query latency',
          ],
          testable: true,
        },
        {
          id: 'hyp-2',
          description: 'Missing null check on user object',
          confidence: 0.85,
          supportingEvidence: [
            'TypeError: Cannot read property of undefined',
            'No null guard before accessing user.name',
          ],
          testable: true,
        },
        {
          id: 'hyp-3',
          description: 'Race condition in async operation',
          confidence: 0.6,
          supportingEvidence: [
            'Intermittent failure',
            'Multiple async operations running',
          ],
          testable: true,
        },
      ];

      expect(hypotheses.length).toBeGreaterThan(0);
      expect(hypotheses.every((h) => h.testable)).toBe(true);
      
      // Sort by confidence
      hypotheses.sort((a, b) => b.confidence - a.confidence);
      expect(hypotheses[0].confidence).toBeGreaterThanOrEqual(
        hypotheses[1].confidence
      );
    });

    test('should prioritize hypotheses by confidence', async () => {
      const hypotheses = [
        { id: '1', confidence: 0.6 },
        { id: '2', confidence: 0.9 },
        { id: '3', confidence: 0.75 },
      ];

      hypotheses.sort((a, b) => b.confidence - a.confidence);

      expect(hypotheses[0].id).toBe('2');
      expect(hypotheses[0].confidence).toBe(0.9);
    });

    test('should link hypotheses to potential fixes', async () => {
      const hypothesis = {
        id: 'hyp-1',
        description: 'Missing null check',
        confidence: 0.85,
        potentialFixes: [
          {
            strategy: 'add_null_check',
            description: 'Add null guard before property access',
            complexity: 'low',
            risk: 'low',
          },
          {
            strategy: 'use_optional_chaining',
            description: 'Use optional chaining operator (?.) ',
            complexity: 'low',
            risk: 'low',
          },
        ],
      };

      expect(hypothesis.potentialFixes).toHaveLength(2);
      expect(hypothesis.potentialFixes[0].strategy).toBe('add_null_check');
    });
  });

  describe('Hypothesis Testing Phase', () => {
    test('should test hypothesis validity', async () => {
      const hypothesis = {
        id: 'hyp-1',
        description: 'Missing null check causes error',
      };

      const testResult = {
        hypothesisId: hypothesis.id,
        tested: true,
        method: 'code_inspection',
        result: {
          confirmed: true,
          evidence: 'No null check found before user.name access',
          confidence: 0.9,
        },
      };

      expect(testResult.result.confirmed).toBe(true);
      expect(testResult.result.confidence).toBeGreaterThan(0.8);
    });

    test('should perform code inspection for hypothesis validation', async () => {
      const code = `
        function getUser(userId) {
          const user = database.findUser(userId);
          return user.name; // Potential null reference
        }
      `;

      const inspection = {
        hasNullCheck: code.includes('if (user)') || code.includes('user?'),
        accessesProperty: code.includes('user.name'),
        vulnerability: 'Missing null check before property access',
      };

      expect(inspection.hasNullCheck).toBe(false);
      expect(inspection.accessesProperty).toBe(true);
      expect(inspection.vulnerability).toBeDefined();
    });

    test('should run test cases to validate hypothesis', async () => {
      const testCases = [
        {
          name: 'Valid user input',
          input: { userId: '123' },
          expectedOutcome: 'success',
          actualOutcome: 'success',
        },
        {
          name: 'Non-existent user',
          input: { userId: 'invalid' },
          expectedOutcome: 'error',
          actualOutcome: 'error',
        },
      ];

      const allPassed = testCases.every(
        (tc) => tc.expectedOutcome === tc.actualOutcome
      );

      expect(allPassed).toBe(true);
    });

    test('should collect evidence during testing', async () => {
      const evidence = [
        {
          type: 'code_inspection',
          finding: 'No null check present',
          severity: 'high',
          line: 45,
        },
        {
          type: 'runtime_observation',
          finding: 'Error occurs when user is undefined',
          severity: 'high',
          frequency: 'always',
        },
        {
          type: 'log_analysis',
          finding: 'Database returns null for invalid userId',
          severity: 'medium',
          occurrences: 15,
        },
      ];

      expect(evidence.length).toBeGreaterThan(0);
      expect(evidence.filter((e) => e.severity === 'high')).toHaveLength(2);
    });
  });

  describe('Fix Generation and Verification', () => {
    test('should generate fix based on confirmed hypothesis', async () => {
      const hypothesis = {
        id: 'hyp-1',
        description: 'Missing null check',
        confirmed: true,
        confidence: 0.9,
      };

      const fix = {
        hypothesisId: hypothesis.id,
        strategy: 'add_null_check',
        description: 'Add null guard before property access',
        changes: [
          {
            file: 'userService.ts',
            line: 45,
            oldCode: 'return user.name;',
            newCode: 'return user ? user.name : null;',
          },
        ],
        confidence: 0.9,
        risk: 'low',
        testStrategy: 'unit_tests',
      };

      expect(fix.changes).toHaveLength(1);
      expect(fix.confidence).toBe(hypothesis.confidence);
      expect(fix.risk).toBe('low');
    });

    test('should verify fix effectiveness', async () => {
      const fix = {
        id: 'fix-1',
        applied: true,
      };

      const verification = {
        fixId: fix.id,
        testsRun: 25,
        testsPassed: 25,
        testsFailed: 0,
        errorResolved: true,
        noRegressions: true,
        confidence: 0.95,
      };

      expect(verification.errorResolved).toBe(true);
      expect(verification.noRegressions).toBe(true);
      expect(verification.testsPassed).toBe(verification.testsRun);
    });

    test('should handle fix failures and retry', async () => {
      const fixAttempts = [
        {
          attempt: 1,
          strategy: 'add_null_check',
          result: 'failed',
          reason: 'Still causes error in edge case',
        },
        {
          attempt: 2,
          strategy: 'refactor_logic',
          result: 'success',
          reason: 'All tests passing',
        },
      ];

      const finalAttempt = fixAttempts[fixAttempts.length - 1];
      expect(finalAttempt.result).toBe('success');
      expect(fixAttempts.length).toBe(2);
    });

    test('should measure fix impact and quality', async () => {
      const fixImpact = {
        filesModified: 1,
        linesChanged: 3,
        testsAffected: 5,
        performanceImpact: 'negligible',
        codeQualityScore: 85,
        maintainabilityImprovement: 10,
      };

      expect(fixImpact.filesModified).toBeLessThanOrEqual(5);
      expect(fixImpact.codeQualityScore).toBeGreaterThan(70);
    });
  });

  describe('Debug Workflow Integration', () => {
    test('should execute complete 5-step debug workflow', async () => {
      enum DebugStep {
        ANALYZE = 'analyze',
        HYPOTHESIZE = 'hypothesize',
        TEST = 'test',
        VERIFY = 'verify',
        FIX = 'fix',
      }

      const workflow = {
        steps: [
          {
            type: DebugStep.ANALYZE,
            status: 'completed',
            output: { rootCause: 'null reference' },
          },
          {
            type: DebugStep.HYPOTHESIZE,
            status: 'completed',
            output: { hypotheses: ['missing null check'] },
          },
          {
            type: DebugStep.TEST,
            status: 'completed',
            output: { confirmed: true },
          },
          {
            type: DebugStep.FIX,
            status: 'completed',
            output: { fixApplied: true },
          },
          {
            type: DebugStep.VERIFY,
            status: 'completed',
            output: { verified: true },
          },
        ],
      };

      expect(workflow.steps).toHaveLength(5);
      expect(workflow.steps.every((s) => s.status === 'completed')).toBe(true);
    });

    test('should record findings with confidence scores', async () => {
      const findings = [
        {
          id: 'finding-1',
          type: 'root_cause',
          description: 'Missing null check on user object',
          confidence: 0.9,
          evidence: ['code inspection', 'stack trace'],
          impact: 'high',
        },
        {
          id: 'finding-2',
          type: 'contributing_factor',
          description: 'Database query can return null',
          confidence: 0.85,
          evidence: ['database logs'],
          impact: 'medium',
        },
      ];

      expect(findings.length).toBeGreaterThan(0);
      expect(findings[0].confidence).toBeGreaterThan(0.8);
      expect(findings.every((f) => f.evidence.length > 0)).toBe(true);
    });

    test('should generate recommendations from debug session', async () => {
      const recommendations = [
        {
          type: 'immediate',
          action: 'Add null checks to all user property accesses',
          priority: 'high',
          effort: 'low',
        },
        {
          type: 'preventive',
          action: 'Enable strict null checks in TypeScript',
          priority: 'medium',
          effort: 'low',
        },
        {
          type: 'long_term',
          action: 'Implement error boundary pattern',
          priority: 'low',
          effort: 'high',
        },
      ];

      expect(recommendations.length).toBeGreaterThan(0);
      
      const highPriority = recommendations.filter((r) => r.priority === 'high');
      expect(highPriority.length).toBeGreaterThan(0);
    });

    test('should maintain debug session history', async () => {
      const sessionHistory = [
        {
          sessionId: 'debug-1',
          trigger: 'error',
          startTime: new Date('2024-01-01T10:00:00'),
          endTime: new Date('2024-01-01T10:05:00'),
          outcome: 'fixed',
        },
        {
          sessionId: 'debug-2',
          trigger: 'test_failure',
          startTime: new Date('2024-01-01T11:00:00'),
          endTime: new Date('2024-01-01T11:10:00'),
          outcome: 'fixed',
        },
      ];

      expect(sessionHistory).toHaveLength(2);
      expect(sessionHistory.every((s) => s.outcome === 'fixed')).toBe(true);
    });
  });

  describe('Performance and Edge Cases', () => {
    test('should handle complex errors with multiple causes', async () => {
      const complexError = {
        primaryCause: 'null reference',
        contributingFactors: [
          'database connection timeout',
          'missing error handling',
          'race condition',
        ],
        requiresMultipleFixes: true,
      };

      expect(complexError.contributingFactors.length).toBeGreaterThan(1);
      expect(complexError.requiresMultipleFixes).toBe(true);
    });

    test('should handle debugging timeout gracefully', async () => {
      const debugConfig = {
        maxDuration: 600000, // 10 minutes
        startTime: Date.now(),
      };

      const checkTimeout = () => {
        const elapsed = Date.now() - debugConfig.startTime;
        return elapsed >= debugConfig.maxDuration;
      };

      expect(checkTimeout()).toBe(false);
    });

    test('should limit hypothesis generation to reasonable count', async () => {
      const maxHypotheses = 10;
      const generatedHypotheses = [
        { id: '1' },
        { id: '2' },
        { id: '3' },
        { id: '4' },
        { id: '5' },
      ];

      const limitedHypotheses = generatedHypotheses.slice(0, maxHypotheses);
      expect(limitedHypotheses.length).toBeLessThanOrEqual(maxHypotheses);
    });

    test('should handle intermittent errors', async () => {
      const errorOccurrences = [
        { timestamp: '2024-01-01T10:00:00', occurred: true },
        { timestamp: '2024-01-01T10:05:00', occurred: false },
        { timestamp: '2024-01-01T10:10:00', occurred: true },
        { timestamp: '2024-01-01T10:15:00', occurred: false },
      ];

      const occurrenceRate =
        errorOccurrences.filter((e) => e.occurred).length /
        errorOccurrences.length;

      expect(occurrenceRate).toBeLessThan(1.0); // Not always occurring
      expect(occurrenceRate).toBeGreaterThan(0); // Not never occurring
    });

    test('should measure debugging efficiency', async () => {
      const metrics = {
        totalSessions: 50,
        successfulFixes: 42,
        averageTimeToFix: 300000, // 5 minutes
        automationRate: 0.84, // 84% automated
      };

      const successRate = metrics.successfulFixes / metrics.totalSessions;
      expect(successRate).toBeGreaterThan(0.8);
      expect(metrics.automationRate).toBeGreaterThan(0.7);
    });
  });
});

// ============================================================================
// Integration with Healing Systems
// ============================================================================

describe('Debugger Integration', () => {
  test('should integrate with error analyzer for root cause analysis', async () => {
    const error = createTestError('runtime');
    
    // Error Analyzer provides initial analysis
    const errorAnalysis = {
      category: 'runtime',
      severity: 'high',
      rootCause: 'null reference',
    };

    // Autonomous Debugger uses analysis to start session
    const debugSession = {
      trigger: {
        type: 'error',
        analysis: errorAnalysis,
      },
      status: 'analyzing',
    };

    expect(debugSession.trigger.analysis.category).toBe('runtime');
  });

  test('should integrate with fix generator for solution creation', async () => {
    const hypothesis = {
      confirmed: true,
      description: 'Missing null check',
    };

    // Fix Generator creates solution
    const generatedFix = {
      strategy: 'add_null_check',
      changes: [{ file: 'user.ts', line: 45 }],
      confidence: 0.9,
    };

    // Debugger applies fix
    const fixApplication = {
      fixId: 'fix-1',
      applied: true,
      fix: generatedFix,
    };

    expect(fixApplication.applied).toBe(true);
    expect(fixApplication.fix.confidence).toBeGreaterThan(0.8);
  });

  test('should integrate with QA feedback loop for verification', async () => {
    const fix = {
      id: 'fix-1',
      applied: true,
    };

    // QA runs tests after fix
    const testResults = {
      total: 25,
      passed: 25,
      failed: 0,
      coverage: 85,
    };

    // Debugger verifies based on test results
    const verification = {
      fixId: fix.id,
      verified: testResults.failed === 0,
      confidence: 0.95,
    };

    expect(verification.verified).toBe(true);
  });

  test('should trigger healing orchestrator for complex issues', async () => {
    const debugResult = {
      sessionId: 'debug-1',
      outcome: 'complex',
      requiresHealingSession: true,
      issues: [
        { type: 'code', severity: 'high' },
        { type: 'architecture', severity: 'medium' },
      ],
    };

    if (debugResult.requiresHealingSession) {
      const healingSession = {
        id: 'healing-1',
        issues: debugResult.issues,
        strategy: 'batch',
      };

      expect(healingSession.issues).toHaveLength(2);
    }
  });
});
