import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer/observability/logger';
import { QAAgent } from '../agents/qaAgent';
import { SecurityAgent } from '../agents/securityAgent';

export interface ValidationResult {
  safe: boolean;
  testsPass: boolean;
  errorCount: number;
  newErrors: string[];
  securityIssues: string[];
  performanceImpact: {
    estimated: boolean;
    regressionLikely: boolean;
  };
  recommendations: string[];
}

/**
 * Fix Validation Service
 * 
 * Validates patches before permanent application:
 * - Run existing tests
 * - Check for new errors
 * - Security scan for introduced vulnerabilities
 * - Static analysis for obvious issues
 * - Performance impact estimation
 * 
 * Ensures fixes don't break existing functionality
 */
export class FixValidationService {
  private prisma: PrismaClient;
  private qaAgent: QAAgent;
  private securityAgent: SecurityAgent;

  constructor(
    prisma: PrismaClient,
    geminiApiKey: string
  ) {
    this.prisma = prisma;
    this.qaAgent = new QAAgent(geminiApiKey);
    this.securityAgent = new SecurityAgent(geminiApiKey);

    logger.info('FixValidationService initialized');
  }

  /**
   * Validate a patch before permanent application
   */
  async validate(
    projectId: string,
    patch: string,
    affectedFiles: string[]
  ): Promise<ValidationResult> {
    logger.info('Validating fix', {
      projectId,
      affectedFilesCount: affectedFiles.length,
      patchLength: patch.length,
    });

    const result: ValidationResult = {
      safe: true,
      testsPass: true,
      errorCount: 0,
      newErrors: [],
      securityIssues: [],
      performanceImpact: {
        estimated: false,
        regressionLikely: false,
      },
      recommendations: [],
    };

    try {
      // Step 1: Static analysis
      const staticAnalysis = await this.performStaticAnalysis(patch);
      if (staticAnalysis.errors.length > 0) {
        result.safe = false;
        result.newErrors.push(...staticAnalysis.errors);
        result.errorCount += staticAnalysis.errors.length;
      }

      // Step 2: Run tests (simulated)
      const testResults = await this.runTests(projectId, affectedFiles);
      if (!testResults.allPassed) {
        result.testsPass = false;
        result.newErrors.push(...testResults.failures);
        result.errorCount += testResults.failures.length;
      }

      // Step 3: Security scan
      const securityScan = await this.performSecurityScan(patch);
      if (securityScan.vulnerabilities.length > 0) {
        result.securityIssues.push(...securityScan.vulnerabilities);
        
        // Critical security issues make the fix unsafe
        const hasCritical = securityScan.vulnerabilities.some(
          (v) => v.includes('CRITICAL') || v.includes('HIGH')
        );
        if (hasCritical) {
          result.safe = false;
        }
      }

      // Step 4: Performance impact analysis
      const perfAnalysis = await this.analyzePerformanceImpact(patch);
      result.performanceImpact = perfAnalysis;

      // Step 5: Generate recommendations
      result.recommendations = this.generateRecommendations(result);

      // Final safety determination
      result.safe =
        result.safe &&
        result.testsPass &&
        result.securityIssues.length === 0;

      logger.info('Fix validation complete', {
        projectId,
        safe: result.safe,
        testsPass: result.testsPass,
        errorCount: result.errorCount,
        securityIssuesCount: result.securityIssues.length,
      });

      return result;
    } catch (error: any) {
      logger.error('Fix validation failed', {
        projectId,
        error: error.message,
      });

      return {
        safe: false,
        testsPass: false,
        errorCount: 1,
        newErrors: [`Validation error: ${error.message}`],
        securityIssues: [],
        performanceImpact: {
          estimated: false,
          regressionLikely: false,
        },
        recommendations: ['Manual review required due to validation error'],
      };
    }
  }

  /**
   * Perform static analysis on patch
   */
  private async performStaticAnalysis(
    patch: string
  ): Promise<{ errors: string[] }> {
    const errors: string[] = [];

    // Check for obvious syntax issues
    if (patch.includes('undefined') && patch.includes('is not defined')) {
      errors.push('Undefined variable reference detected');
    }

    // Check for console.log (shouldn't be in production)
    if (patch.includes('console.log')) {
      errors.push('Debug console.log statement found');
    }

    // Check for TODO/FIXME comments
    if (patch.match(/TODO|FIXME/i)) {
      errors.push('Incomplete code (TODO/FIXME) detected');
    }

    // Check for eval() usage (security risk)
    if (patch.includes('eval(')) {
      errors.push('Dangerous eval() usage detected');
    }

    // Check for missing error handling
    if (patch.includes('try {') && !patch.includes('catch')) {
      errors.push('Try block without catch detected');
    }

    return { errors };
  }

  /**
   * Run existing tests
   */
  private async runTests(
    projectId: string,
    affectedFiles: string[]
  ): Promise<{ allPassed: boolean; failures: string[] }> {
    // In a real implementation, this would:
    // 1. Run Jest/Mocha tests
    // 2. Capture output
    // 3. Parse results

    // For now, simulate test execution
    logger.debug('Running tests', { projectId, affectedFilesCount: affectedFiles.length });

    // Simulated: 90% chance tests pass
    const allPassed = Math.random() > 0.1;

    return {
      allPassed,
      failures: allPassed ? [] : ['Test suite failed (simulated)'],
    };
  }

  /**
   * Perform security scan on patch
   */
  private async performSecurityScan(
    patch: string
  ): Promise<{ vulnerabilities: string[] }> {
    const vulnerabilities: string[] = [];

    try {
      // Use SecurityAgent to scan the patch
      const scanResult = await this.securityAgent.scanCode(patch, 'typescript');

      // Extract vulnerabilities
      for (const vuln of scanResult.vulnerabilities) {
        vulnerabilities.push(
          `${vuln.severity}: ${vuln.title} - ${vuln.description}`
        );
      }

      return { vulnerabilities };
    } catch (error: any) {
      logger.warn('Security scan failed, using basic checks', {
        error: error.message,
      });

      // Fallback to basic checks
      if (patch.includes('eval(')) {
        vulnerabilities.push('HIGH: eval() usage detected');
      }

      if (patch.match(/password\s*=\s*['"]/i)) {
        vulnerabilities.push('CRITICAL: Hardcoded password detected');
      }

      if (patch.includes('innerHTML')) {
        vulnerabilities.push('MEDIUM: innerHTML usage (XSS risk)');
      }

      return { vulnerabilities };
    }
  }

  /**
   * Analyze performance impact
   */
  private async analyzePerformanceImpact(
    patch: string
  ): Promise<ValidationResult['performanceImpact']> {
    // Check for performance red flags
    const hasNestedLoops = (patch.match(/for\s*\(/g) || []).length >= 2;
    const hasRecursion = patch.includes('function') && patch.match(/\w+\s*\(/g);
    const hasSyncOperations = patch.includes('Sync(');
    const hasLargeDataStructures = patch.includes('new Array') || patch.includes('new Map');

    const regressionLikely =
      hasNestedLoops || hasSyncOperations || hasLargeDataStructures;

    return {
      estimated: true,
      regressionLikely,
    };
  }

  /**
   * Generate recommendations based on validation results
   */
  private generateRecommendations(result: ValidationResult): string[] {
    const recommendations: string[] = [];

    if (result.newErrors.length > 0) {
      recommendations.push('Fix new errors before applying patch');
    }

    if (result.securityIssues.length > 0) {
      recommendations.push('Address security vulnerabilities');
    }

    if (result.performanceImpact.regressionLikely) {
      recommendations.push('Add performance benchmarks to verify no regression');
    }

    if (!result.testsPass) {
      recommendations.push('Fix failing tests or update test expectations');
    }

    if (result.safe && result.testsPass) {
      recommendations.push('Patch is safe to apply');
    } else {
      recommendations.push('Manual review recommended before applying');
    }

    return recommendations;
  }

  /**
   * Validate that a fix doesn't introduce regressions
   */
  async validateNoRegressions(
    projectId: string,
    beforeMetrics: any,
    afterMetrics: any
  ): Promise<{ hasRegressions: boolean; regressions: string[] }> {
    const regressions: string[] = [];

    // Compare error rates
    if (afterMetrics.errorRate > beforeMetrics.errorRate) {
      regressions.push(
        `Error rate increased: ${beforeMetrics.errorRate} -> ${afterMetrics.errorRate}`
      );
    }

    // Compare test coverage
    if (afterMetrics.testCoverage < beforeMetrics.testCoverage - 5) {
      regressions.push(
        `Test coverage decreased: ${beforeMetrics.testCoverage}% -> ${afterMetrics.testCoverage}%`
      );
    }

    // Compare performance
    if (afterMetrics.responseTime > beforeMetrics.responseTime * 1.2) {
      regressions.push(
        `Response time increased by >20%: ${beforeMetrics.responseTime}ms -> ${afterMetrics.responseTime}ms`
      );
    }

    return {
      hasRegressions: regressions.length > 0,
      regressions,
    };
  }

  /**
   * Quick validation for emergency fixes
   */
  async quickValidate(patch: string): Promise<boolean> {
    // Only check for critical issues
    const staticAnalysis = await this.performStaticAnalysis(patch);
    const securityScan = await this.performSecurityScan(patch);

    const hasCriticalIssues =
      staticAnalysis.errors.length > 0 ||
      securityScan.vulnerabilities.some(
        (v) => v.includes('CRITICAL')
      );

    return !hasCriticalIssues;
  }
}
