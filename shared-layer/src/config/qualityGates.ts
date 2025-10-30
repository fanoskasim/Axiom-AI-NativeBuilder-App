import { z } from 'zod';

/**
 * Quality Gates Configuration
 * Defines thresholds and rules for code quality, security, and performance
 */

/**
 * Code Quality Thresholds
 */
export const CodeQualityThresholdsSchema = z.object({
  minTestCoverage: z.number().min(0).max(100).default(80),
  minPassRate: z.number().min(0).max(100).default(95),
  maxCyclomaticComplexity: z.number().int().positive().default(10),
  maxFileLines: z.number().int().positive().default(500),
  maxFunctionLines: z.number().int().positive().default(50),
  maxFunctionParameters: z.number().int().positive().default(5),
});

export type CodeQualityThresholds = z.infer<typeof CodeQualityThresholdsSchema>;

/**
 * Security Quality Thresholds
 */
export const SecurityThresholdsSchema = z.object({
  maxCriticalVulnerabilities: z.number().int().min(0).default(0),
  maxHighVulnerabilities: z.number().int().min(0).default(2),
  maxMediumVulnerabilities: z.number().int().min(0).default(10),
  minSecurityScore: z.number().min(0).max(100).default(80),
  requireDependencyScan: z.boolean().default(true),
  requireLicenseCheck: z.boolean().default(true),
});

export type SecurityThresholds = z.infer<typeof SecurityThresholdsSchema>;

/**
 * Performance Thresholds
 */
export const PerformanceThresholdsSchema = z.object({
  maxBuildTime: z.number().int().positive().default(300000), // 5 minutes
  maxBundleSize: z.number().int().positive().default(5242880), // 5 MB
  maxApiResponseTime: z.number().int().positive().default(1000), // 1 second
  maxMemoryUsage: z.number().int().positive().default(536870912), // 512 MB
  minLighthouseScore: z.number().min(0).max(100).default(80),
});

export type PerformanceThresholds = z.infer<typeof PerformanceThresholdsSchema>;

/**
 * APB Build Quality Gates
 */
export const APBQualityGatesSchema = z.object({
  codeQuality: CodeQualityThresholdsSchema.default({}),
  security: SecurityThresholdsSchema.default({}),
  performance: PerformanceThresholdsSchema.default({}),
  
  // Phase-specific gates
  blueprintPhase: z.object({
    requireArchitectureReview: z.boolean().default(true),
    requireTechStackValidation: z.boolean().default(true),
    requireSecurityConsiderations: z.boolean().default(true),
  }).default({}),
  
  implementationPhase: z.object({
    requireCodeReview: z.boolean().default(true),
    requireUnitTests: z.boolean().default(true),
    minTestCoverage: z.number().min(0).max(100).default(80),
  }).default({}),
  
  qualityPhase: z.object({
    requireIntegrationTests: z.boolean().default(true),
    requireSecurityScan: z.boolean().default(true),
    requirePerformanceTest: z.boolean().default(true),
    allowAutonomousHealing: z.boolean().default(true),
    maxHealingAttempts: z.number().int().positive().default(3),
  }).default({}),
  
  deploymentPhase: z.object({
    requireCICDPipeline: z.boolean().default(true),
    requireDocumentation: z.boolean().default(true),
    requireHealthChecks: z.boolean().default(true),
  }).default({}),
});

export type APBQualityGates = z.infer<typeof APBQualityGatesSchema>;

/**
 * Quality Gate Result
 */
export const QualityGateResultSchema = z.object({
  gate: z.string(),
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  threshold: z.number().min(0).max(100),
  violations: z.array(z.object({
    rule: z.string(),
    severity: z.enum(['critical', 'high', 'medium', 'low', 'info']),
    message: z.string(),
    location: z.string().optional(),
  })),
  recommendations: z.array(z.string()),
});

export type QualityGateResult = z.infer<typeof QualityGateResultSchema>;

/**
 * Default Quality Gates
 */
export const DEFAULT_QUALITY_GATES: APBQualityGates = {
  codeQuality: {
    minTestCoverage: 80,
    minPassRate: 95,
    maxCyclomaticComplexity: 10,
    maxFileLines: 500,
    maxFunctionLines: 50,
    maxFunctionParameters: 5,
  },
  security: {
    maxCriticalVulnerabilities: 0,
    maxHighVulnerabilities: 2,
    maxMediumVulnerabilities: 10,
    minSecurityScore: 80,
    requireDependencyScan: true,
    requireLicenseCheck: true,
  },
  performance: {
    maxBuildTime: 300000,
    maxBundleSize: 5242880,
    maxApiResponseTime: 1000,
    maxMemoryUsage: 536870912,
    minLighthouseScore: 80,
  },
  blueprintPhase: {
    requireArchitectureReview: true,
    requireTechStackValidation: true,
    requireSecurityConsiderations: true,
  },
  implementationPhase: {
    requireCodeReview: true,
    requireUnitTests: true,
    minTestCoverage: 80,
  },
  qualityPhase: {
    requireIntegrationTests: true,
    requireSecurityScan: true,
    requirePerformanceTest: true,
    allowAutonomousHealing: true,
    maxHealingAttempts: 3,
  },
  deploymentPhase: {
    requireCICDPipeline: true,
    requireDocumentation: true,
    requireHealthChecks: true,
  },
};

/**
 * Evaluate if quality gate is passed
 */
export function evaluateQualityGate(
  gate: string,
  score: number,
  threshold: number,
  violations: QualityGateResult['violations'] = []
): QualityGateResult {
  const passed = score >= threshold && violations.filter(v => v.severity === 'critical').length === 0;
  
  const recommendations: string[] = [];
  if (score < threshold) {
    recommendations.push(`Improve ${gate} score from ${score.toFixed(1)} to at least ${threshold}`);
  }
  if (violations.length > 0) {
    const criticalCount = violations.filter(v => v.severity === 'critical').length;
    const highCount = violations.filter(v => v.severity === 'high').length;
    if (criticalCount > 0) {
      recommendations.push(`Fix ${criticalCount} critical violation(s)`);
    }
    if (highCount > 0) {
      recommendations.push(`Address ${highCount} high severity issue(s)`);
    }
  }
  
  return {
    gate,
    passed,
    score,
    threshold,
    violations,
    recommendations,
  };
}

/**
 * Check if all quality gates passed
 */
export function allQualityGatesPassed(results: QualityGateResult[]): boolean {
  return results.every(r => r.passed);
}

/**
 * Get failed quality gates
 */
export function getFailedGates(results: QualityGateResult[]): QualityGateResult[] {
  return results.filter(r => !r.passed);
}

/**
 * Get quality gate summary
 */
export function getQualityGateSummary(results: QualityGateResult[]): {
  totalGates: number;
  passedGates: number;
  failedGates: number;
  overallPassed: boolean;
  averageScore: number;
} {
  const totalGates = results.length;
  const passedGates = results.filter(r => r.passed).length;
  const failedGates = totalGates - passedGates;
  const overallPassed = failedGates === 0;
  const averageScore = results.reduce((sum, r) => sum + r.score, 0) / totalGates;
  
  return {
    totalGates,
    passedGates,
    failedGates,
    overallPassed,
    averageScore,
  };
}
