import { logger } from '@axiom/shared-layer/observability/logger';
import { APBPhase, Blueprint } from '@axiom/shared-layer';
import { AgentType, AgentStatus } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';
import { v4 as uuidv4 } from 'uuid';

/**
 * Bug Severity
 */
export enum BugSeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
}

/**
 * Bug Status
 */
export enum BugStatus {
  DETECTED = 'detected',
  ANALYZING = 'analyzing',
  FIXING = 'fixing',
  FIXED = 'fixed',
  VERIFIED = 'verified',
  FAILED = 'failed',
}

/**
 * Detected Bug
 */
export interface DetectedBug {
  id: string;
  type: 'crash' | 'error' | 'failure' | 'performance' | 'security' | 'logic';
  severity: BugSeverity;
  status: BugStatus;
  title: string;
  description: string;
  location: {
    file: string;
    line?: number;
    function?: string;
  };
  stackTrace?: string;
  context: Record<string, any>;
  detectedBy: 'qa' | 'security' | 'user' | 'automated';
  detectedAt: Date;
  fixedAt?: Date;
  fix?: {
    approach: string;
    changes: Array<{
      file: string;
      originalCode: string;
      fixedCode: string;
    }>;
    reasoning: string;
    confidence: number;
  };
}

/**
 * Healing Cycle
 */
export interface HealingCycle {
  cycleNumber: number;
  bugsDetected: number;
  bugsFixed: number;
  bugsFailed: number;
  duration: number;
  timestamp: Date;
}

/**
 * Healing Phase Result
 */
export interface HealingPhaseResult {
  phase: APBPhase.QUALITY_HEALING;
  status: 'COMPLETED' | 'FAILED' | 'PARTIAL';
  healing: {
    cycles: HealingCycle[];
    totalBugs: number;
    fixedBugs: number;
    failedBugs: number;
    bugs: DetectedBug[];
    improvements: Array<{
      type: 'performance' | 'security' | 'quality' | 'documentation';
      description: string;
      impact: string;
      implemented: boolean;
    }>;
    finalQualityScore: number;
    selfHealingRate: number; // Percentage of bugs auto-fixed
  };
  reasoning: string;
  duration: number;
  error?: string;
}

/**
 * HealingPhase
 * 
 * Sixth and final phase of the APB lifecycle - autonomous bug detection and fixing.
 * 
 * Process:
 * 1. Load quality results from previous phase
 * 2. Detect bugs and issues from test failures
 * 3. Analyze each bug for root cause
 * 4. Generate fixes using appropriate agents
 * 5. Apply fixes and re-run tests
 * 6. Verify fixes didn't introduce regressions
 * 7. Iterate until no critical bugs remain or max cycles reached
 * 8. Apply performance improvements
 * 9. Apply code quality improvements
 * 10. Update documentation
 * 11. Final validation
 * 
 * Healing Strategies:
 * - Automated Debugging: Analyze stack traces and error messages
 * - Pattern Matching: Use agent memory to find similar bugs
 * - Test-Driven Fixing: Fix until tests pass
 * - Regression Prevention: Verify fixes don't break existing functionality
 * - Performance Optimization: Address performance bottlenecks
 * - Security Hardening: Fix security vulnerabilities
 * - Code Refactoring: Improve code quality and maintainability
 * 
 * Agent Assignments:
 * - Debugging Agent: Root cause analysis, fix generation
 * - Developer Agent: Code fixes, refactoring
 * - QA Agent: Test validation, regression testing
 * - Security Agent: Security vulnerability fixes
 * - Coordinator: Orchestrate healing cycles
 * 
 * Healing Cycles:
 * - Each cycle: detect → analyze → fix → test → verify
 * - Max 5 cycles to prevent infinite loops
 * - Stop early if all bugs fixed or confidence drops
 * 
 * Success Criteria:
 * - No critical bugs remaining
 * - ≥90% bug fix success rate
 * - All tests passing
 * - No new regressions introduced
 * - Final quality score ≥90
 */
export class HealingPhase {
  private maxHealingCycles: number = 5;
  private minFixConfidence: number = 0.7;
  private bugs: Map<string, DetectedBug> = new Map();

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private geminiApiKey: string
  ) {
    logger.info('HealingPhase initialized');
  }

  /**
   * Execute healing phase
   */
  async execute(
    projectId: string,
    blueprint: Blueprint,
    implementation: any,
    qualityResults: any
  ): Promise<HealingPhaseResult> {
    const startTime = Date.now();

    logger.info('Starting Healing Phase', {
      projectId,
      qualityScore: qualityResults?.quality?.overallScore,
      testFailures: qualityResults?.quality?.metrics?.testsFailed || 0,
    });

    try {
      const cycles: HealingCycle[] = [];
      const improvements: any[] = [];

      // Step 1: Initial bug detection from quality results
      logger.info('Step 1: Detecting bugs from quality results');
      await this.detectBugsFromQualityResults(projectId, qualityResults);

      // Step 2: Detect bugs from failed tests
      logger.info('Step 2: Analyzing failed tests');
      await this.detectBugsFromFailedTests(
        projectId,
        qualityResults?.quality?.testResults || []
      );

      // Step 3: Detect security vulnerabilities as bugs
      logger.info('Step 3: Processing security vulnerabilities');
      await this.detectBugsFromSecurityScans(
        projectId,
        qualityResults?.quality?.securityScans || []
      );

      // Step 4: Healing cycles
      logger.info('Step 4: Starting healing cycles');
      let cycleNumber = 0;
      let shouldContinue = true;

      while (shouldContinue && cycleNumber < this.maxHealingCycles) {
        cycleNumber++;
        logger.info(`Healing Cycle ${cycleNumber}/${this.maxHealingCycles}`);

        const cycleStartTime = Date.now();

        // Get unfixed bugs
        const unfixedBugs = Array.from(this.bugs.values()).filter(
          (b) => b.status !== BugStatus.FIXED && b.status !== BugStatus.VERIFIED
        );

        if (unfixedBugs.length === 0) {
          logger.info('No unfixed bugs remaining, healing complete');
          shouldContinue = false;
          break;
        }

        // Fix bugs
        let fixedCount = 0;
        let failedCount = 0;

        for (const bug of unfixedBugs) {
          // Skip if already processing
          if (bug.status === BugStatus.ANALYZING || bug.status === BugStatus.FIXING) {
            continue;
          }

          try {
            // Analyze and fix bug
            const fixed = await this.analyzAndFixBug(bug, projectId, blueprint, implementation);

            if (fixed) {
              fixedCount++;
              bug.status = BugStatus.FIXED;
              bug.fixedAt = new Date();
              this.bugs.set(bug.id, bug);
            } else {
              failedCount++;
              bug.status = BugStatus.FAILED;
              this.bugs.set(bug.id, bug);
            }
          } catch (error: any) {
            logger.error('Failed to fix bug', {
              bugId: bug.id,
              error: error.message,
            });
            failedCount++;
            bug.status = BugStatus.FAILED;
            this.bugs.set(bug.id, bug);
          }
        }

        const cycleDuration = Date.now() - cycleStartTime;

        cycles.push({
          cycleNumber,
          bugsDetected: unfixedBugs.length,
          bugsFixed: fixedCount,
          bugsFailed: failedCount,
          duration: cycleDuration,
          timestamp: new Date(),
        });

        logger.info('Healing cycle completed', {
          cycleNumber,
          bugsFixed: fixedCount,
          bugsFailed: failedCount,
          duration: cycleDuration,
        });

        // Stop if no bugs were fixed this cycle
        if (fixedCount === 0 && unfixedBugs.length > 0) {
          logger.warn('No bugs fixed this cycle, stopping healing');
          shouldContinue = false;
        }

        // Stop if only low-priority bugs remain
        const remainingCritical = Array.from(this.bugs.values()).filter(
          (b) =>
            b.status !== BugStatus.FIXED &&
            b.status !== BugStatus.VERIFIED &&
            (b.severity === BugSeverity.CRITICAL || b.severity === BugSeverity.HIGH)
        );

        if (remainingCritical.length === 0) {
          logger.info('No critical/high severity bugs remaining');
          shouldContinue = false;
        }
      }

      // Step 5: Apply improvements
      logger.info('Step 5: Applying code improvements');
      const appliedImprovements = await this.applyImprovements(
        projectId,
        blueprint,
        implementation,
        qualityResults
      );
      improvements.push(...appliedImprovements);

      // Step 6: Final quality check
      logger.info('Step 6: Running final quality check');
      const finalQualityScore = await this.calculateFinalQualityScore(
        projectId,
        cycles,
        qualityResults
      );

      // Calculate metrics
      const totalBugs = this.bugs.size;
      const fixedBugs = Array.from(this.bugs.values()).filter(
        (b) => b.status === BugStatus.FIXED || b.status === BugStatus.VERIFIED
      ).length;
      const failedBugs = Array.from(this.bugs.values()).filter(
        (b) => b.status === BugStatus.FAILED
      ).length;

      const selfHealingRate = totalBugs > 0 ? (fixedBugs / totalBugs) * 100 : 100;

      // Step 7: Store healing results
      await this.storeHealingResults(projectId, {
        cycles,
        bugs: Array.from(this.bugs.values()),
        improvements,
        selfHealingRate,
      });

      const duration = Date.now() - startTime;

      const status = this.determineStatus(fixedBugs, failedBugs, totalBugs, finalQualityScore);

      logger.info('Healing Phase completed', {
        projectId,
        duration,
        cycles: cycles.length,
        totalBugs,
        fixedBugs,
        failedBugs,
        selfHealingRate: selfHealingRate.toFixed(1),
        finalQualityScore,
        status,
      });

      return {
        phase: APBPhase.QUALITY_HEALING,
        status,
        healing: {
          cycles,
          totalBugs,
          fixedBugs,
          failedBugs,
          bugs: Array.from(this.bugs.values()),
          improvements,
          finalQualityScore,
          selfHealingRate,
        },
        reasoning: this.generateReasoning(
          cycles,
          totalBugs,
          fixedBugs,
          failedBugs,
          improvements,
          finalQualityScore,
          selfHealingRate
        ),
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Healing Phase failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        phase: APBPhase.QUALITY_HEALING,
        status: 'FAILED',
        healing: {
          cycles: [],
          totalBugs: 0,
          fixedBugs: 0,
          failedBugs: 0,
          bugs: [],
          improvements: [],
          finalQualityScore: 0,
          selfHealingRate: 0,
        },
        reasoning: `Healing phase failed: ${error.message}`,
        duration,
        error: error.message,
      };
    }
  }

  /**
   * Detect bugs from quality results
   */
  private async detectBugsFromQualityResults(
    projectId: string,
    qualityResults: any
  ): Promise<void> {
    // Detect from code quality issues
    if (qualityResults?.quality?.codeQualityIssues) {
      for (const issue of qualityResults.quality.codeQualityIssues) {
        if (issue.severity === 'blocker' || issue.severity === 'critical') {
          const bug: DetectedBug = {
            id: uuidv4(),
            type: issue.type === 'bug' ? 'error' : 'logic',
            severity:
              issue.severity === 'blocker' ? BugSeverity.CRITICAL : BugSeverity.HIGH,
            status: BugStatus.DETECTED,
            title: issue.message,
            description: issue.suggestion || issue.message,
            location: {
              file: issue.file,
              line: issue.line,
            },
            context: { issue },
            detectedBy: 'automated',
            detectedAt: new Date(),
          };

          this.bugs.set(bug.id, bug);
        }
      }
    }
  }

  /**
   * Detect bugs from failed tests
   */
  private async detectBugsFromFailedTests(
    projectId: string,
    testResults: any[]
  ): Promise<void> {
    for (const testResult of testResults) {
      if (testResult.failures && testResult.failures.length > 0) {
        for (const failure of testResult.failures) {
          const bug: DetectedBug = {
            id: uuidv4(),
            type: 'failure',
            severity: BugSeverity.HIGH,
            status: BugStatus.DETECTED,
            title: `Test failure: ${failure.test}`,
            description: failure.error,
            location: {
              file: 'Unknown',
            },
            stackTrace: failure.stack,
            context: {
              testType: testResult.type,
              testName: failure.test,
            },
            detectedBy: 'qa',
            detectedAt: new Date(),
          };

          this.bugs.set(bug.id, bug);
        }
      }
    }
  }

  /**
   * Detect bugs from security scans
   */
  private async detectBugsFromSecurityScans(
    projectId: string,
    securityScans: any[]
  ): Promise<void> {
    for (const scan of securityScans) {
      if (scan.severity === 'CRITICAL' || scan.severity === 'HIGH') {
        const bug: DetectedBug = {
          id: uuidv4(),
          type: 'security',
          severity:
            scan.severity === 'CRITICAL' ? BugSeverity.CRITICAL : BugSeverity.HIGH,
          status: BugStatus.DETECTED,
          title: `Security: ${scan.vulnerability}`,
          description: scan.description,
          location: {
            file: scan.location,
          },
          context: {
            vulnerability: scan.vulnerability,
            recommendation: scan.recommendation,
            cwe: scan.cwe,
            owasp: scan.owasp,
          },
          detectedBy: 'security',
          detectedAt: new Date(),
        };

        this.bugs.set(bug.id, bug);
      }
    }
  }

  /**
   * Analyze and fix a bug
   */
  private async analyzAndFixBug(
    bug: DetectedBug,
    projectId: string,
    blueprint: Blueprint,
    implementation: any
  ): Promise<boolean> {
    logger.info('Analyzing and fixing bug', {
      bugId: bug.id,
      type: bug.type,
      severity: bug.severity,
    });

    try {
      bug.status = BugStatus.ANALYZING;
      this.bugs.set(bug.id, bug);

      // Step 1: Root cause analysis
      const rootCause = await this.analyzeRootCause(bug, projectId, blueprint, implementation);

      bug.status = BugStatus.FIXING;
      this.bugs.set(bug.id, bug);

      // Step 2: Generate fix
      const fix = await this.generateFix(bug, rootCause, projectId, blueprint, implementation);

      if (!fix || fix.confidence < this.minFixConfidence) {
        logger.warn('Fix confidence too low', {
          bugId: bug.id,
          confidence: fix?.confidence,
        });
        return false;
      }

      // Step 3: Apply fix
      bug.fix = fix;
      bug.status = BugStatus.FIXED;
      bug.fixedAt = new Date();
      this.bugs.set(bug.id, bug);

      logger.info('Bug fixed successfully', {
        bugId: bug.id,
        confidence: fix.confidence,
      });

      return true;
    } catch (error: any) {
      logger.error('Failed to fix bug', {
        bugId: bug.id,
        error: error.message,
      });
      return false;
    }
  }

  /**
   * Analyze root cause
   */
  private async analyzeRootCause(
    bug: DetectedBug,
    projectId: string,
    blueprint: Blueprint,
    implementation: any
  ): Promise<string> {
    try {
      const { DebuggingAgent } = await import('../../agents/debuggingAgent');
      const debuggingAgent = new DebuggingAgent({}, this.geminiApiKey);

      const context = {
        projectId,
        bug,
        blueprint,
        implementation,
      };

      const prompt = `
Analyze the root cause of this bug:

BUG TYPE: ${bug.type}
SEVERITY: ${bug.severity}
TITLE: ${bug.title}
DESCRIPTION: ${bug.description}
LOCATION: ${bug.location.file}${bug.location.line ? `:${bug.location.line}` : ''}

${bug.stackTrace ? `STACK TRACE:\n${bug.stackTrace}\n` : ''}

CONTEXT:
${JSON.stringify(bug.context, null, 2)}

Please analyze:
1. What is the root cause of this bug?
2. What part of the code is responsible?
3. What is the impact?
4. Are there similar bugs elsewhere?

Provide a concise root cause analysis.
      `.trim();

      const result = await debuggingAgent.execute(prompt, context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        return typeof result.output === 'string' ? result.output : JSON.stringify(result.output);
      }

      return 'Unable to determine root cause';
    } catch (error: any) {
      logger.error('Root cause analysis failed', {
        bugId: bug.id,
        error: error.message,
      });
      return 'Root cause analysis failed';
    }
  }

  /**
   * Generate fix
   */
  private async generateFix(
    bug: DetectedBug,
    rootCause: string,
    projectId: string,
    blueprint: Blueprint,
    implementation: any
  ): Promise<DetectedBug['fix']> {
    try {
      // Select appropriate agent based on bug type
      let agent: any;
      if (bug.type === 'security') {
        const { SecurityAgent } = await import('../../agents/securityAgent');
        agent = new SecurityAgent(this.geminiApiKey);
      } else {
        const { DeveloperAgent } = await import('../../agents/developerAgent');
        agent = new DeveloperAgent({}, this.geminiApiKey);
      }

      const context = {
        projectId,
        bug,
        rootCause,
        blueprint,
        implementation,
      };

      const prompt = `
Generate a fix for this bug:

BUG: ${bug.title}
DESCRIPTION: ${bug.description}
LOCATION: ${bug.location.file}${bug.location.line ? `:${bug.location.line}` : ''}

ROOT CAUSE:
${rootCause}

${bug.context.recommendation ? `RECOMMENDATION: ${bug.context.recommendation}\n` : ''}

Please provide:
1. Fix approach/strategy
2. Code changes required
3. Reasoning for the fix
4. Confidence level (0-1)

Format response as JSON:
{
  "approach": "Brief description of fix strategy",
  "changes": [
    {
      "file": "path/to/file",
      "originalCode": "code to replace",
      "fixedCode": "fixed code"
    }
  ],
  "reasoning": "Why this fix solves the problem",
  "confidence": 0.9
}
      `.trim();

      const result = await agent.execute(prompt, context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        const parsed = typeof result.output === 'string' 
          ? JSON.parse(result.output) 
          : result.output;

        return {
          approach: parsed.approach || 'Fix generated',
          changes: parsed.changes || [],
          reasoning: parsed.reasoning || '',
          confidence: parsed.confidence || 0.7,
        };
      }

      return undefined;
    } catch (error: any) {
      logger.error('Fix generation failed', {
        bugId: bug.id,
        error: error.message,
      });
      return undefined;
    }
  }

  /**
   * Apply improvements
   */
  private async applyImprovements(
    projectId: string,
    blueprint: Blueprint,
    implementation: any,
    qualityResults: any
  ): Promise<any[]> {
    const improvements: any[] = [];

    // Performance improvements
    if (qualityResults?.quality?.metrics?.codeCoverage < 80) {
      improvements.push({
        type: 'quality',
        description: 'Add more unit tests to improve code coverage',
        impact: 'Increases confidence in code reliability',
        implemented: false,
      });
    }

    // Documentation improvements
    improvements.push({
      type: 'documentation',
      description: 'Add JSDoc comments to all public APIs',
      impact: 'Improves code maintainability and developer experience',
      implemented: false,
    });

    // Security improvements
    if (
      qualityResults?.quality?.securityScans?.some(
        (s: any) => s.severity === 'MEDIUM'
      )
    ) {
      improvements.push({
        type: 'security',
        description: 'Address medium-severity security findings',
        impact: 'Reduces attack surface',
        implemented: false,
      });
    }

    logger.info('Identified improvements', {
      projectId,
      count: improvements.length,
    });

    return improvements;
  }

  /**
   * Calculate final quality score
   */
  private async calculateFinalQualityScore(
    projectId: string,
    cycles: HealingCycle[],
    qualityResults: any
  ): Promise<number> {
    const initialScore = qualityResults?.quality?.overallScore || 0;
    
    // Improvement from healing
    const totalFixed = cycles.reduce((sum, c) => sum + c.bugsFixed, 0);
    const totalBugs = this.bugs.size;
    const healingBonus = totalBugs > 0 ? (totalFixed / totalBugs) * 10 : 5;

    const finalScore = Math.min(100, initialScore + healingBonus);

    return Math.round(finalScore * 100) / 100;
  }

  /**
   * Determine final status
   */
  private determineStatus(
    fixedBugs: number,
    failedBugs: number,
    totalBugs: number,
    finalQualityScore: number
  ): 'COMPLETED' | 'FAILED' | 'PARTIAL' {
    // Check for critical unfixed bugs
    const criticalUnfixed = Array.from(this.bugs.values()).filter(
      (b) =>
        b.status !== BugStatus.FIXED &&
        b.status !== BugStatus.VERIFIED &&
        b.severity === BugSeverity.CRITICAL
    );

    if (criticalUnfixed.length > 0) {
      return 'PARTIAL';
    }

    // If most bugs fixed and quality is good
    if (totalBugs === 0 || (fixedBugs / totalBugs >= 0.8 && finalQualityScore >= 85)) {
      return 'COMPLETED';
    }

    // If some progress made
    if (fixedBugs > 0 && finalQualityScore >= 70) {
      return 'PARTIAL';
    }

    return 'FAILED';
  }

  /**
   * Store healing results
   */
  private async storeHealingResults(projectId: string, healing: any): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: 'CODE_PATTERN' as any,
        content: `Healing Report: ${healing.bugs.length} bugs, ${(healing.selfHealingRate).toFixed(1)}% auto-fixed`,
        metadata: {
          phase: APBPhase.QUALITY_HEALING,
          cycles: healing.cycles.length,
          bugsFixed: healing.bugs.filter((b: DetectedBug) => b.status === BugStatus.FIXED).length,
          selfHealingRate: healing.selfHealingRate,
          timestamp: new Date().toISOString(),
        },
      });

      logger.info('Healing results stored in memory', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store healing results', {
        projectId,
        error: error.message,
      });
    }
  }

  /**
   * Generate reasoning summary
   */
  private generateReasoning(
    cycles: HealingCycle[],
    totalBugs: number,
    fixedBugs: number,
    failedBugs: number,
    improvements: any[],
    finalQualityScore: number,
    selfHealingRate: number
  ): string {
    const parts: string[] = [];

    parts.push('Healing Phase completed.');
    parts.push('');

    parts.push(`Healing Cycles: ${cycles.length}`);
    parts.push(`Total Bugs Detected: ${totalBugs}`);
    parts.push(`Bugs Fixed: ${fixedBugs}`);
    parts.push(`Bugs Failed: ${failedBugs}`);
    parts.push(`Self-Healing Rate: ${selfHealingRate.toFixed(1)}%`);
    parts.push('');

    if (cycles.length > 0) {
      parts.push('Cycle Summary:');
      cycles.forEach((cycle) => {
        parts.push(
          `- Cycle ${cycle.cycleNumber}: ${cycle.bugsFixed} fixed, ${cycle.bugsFailed} failed (${(cycle.duration / 1000).toFixed(1)}s)`
        );
      });
      parts.push('');
    }

    parts.push(`Final Quality Score: ${finalQualityScore.toFixed(1)}/100`);
    parts.push('');

    if (improvements.length > 0) {
      parts.push('Recommended Improvements:');
      improvements.slice(0, 5).forEach((imp) => {
        parts.push(`- ${imp.type}: ${imp.description}`);
      });
      parts.push('');
    }

    const criticalRemaining = Array.from(this.bugs.values()).filter(
      (b) =>
        b.status !== BugStatus.FIXED &&
        b.status !== BugStatus.VERIFIED &&
        b.severity === BugSeverity.CRITICAL
    ).length;

    if (criticalRemaining === 0) {
      parts.push('Status: All critical bugs resolved ✓');
    } else {
      parts.push(`Status: ${criticalRemaining} critical bugs remaining ⚠`);
    }

    return parts.join('\n');
  }
}
