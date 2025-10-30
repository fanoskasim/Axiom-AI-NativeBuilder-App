/**
 * Types for Code Quality Verification Service
 * Supports ESLint, complexity checks, security scanning, and TypeScript compliance
 */

/**
 * Severity levels for quality issues
 */
export type QualitySeverity = 'critical' | 'high' | 'medium' | 'low' | 'info';

/**
 * Categories of quality issues
 */
export type QualityCategory = 
  | 'syntax'
  | 'style'
  | 'complexity'
  | 'security'
  | 'performance'
  | 'maintainability'
  | 'type-safety'
  | 'best-practices'
  | 'documentation';

/**
 * Individual code quality issue
 */
export interface QualityIssue {
  id: string;
  severity: QualitySeverity;
  category: QualityCategory;
  message: string;
  file: string;
  line: number;
  column: number;
  endLine?: number;
  endColumn?: number;
  rule?: string; // Rule ID (e.g., 'no-unused-vars')
  ruleUrl?: string; // Link to documentation
  codeSnippet?: string;
  suggestedFix?: string;
  autoFixable: boolean;
}

/**
 * ESLint-specific issue
 */
export interface ESLintIssue extends QualityIssue {
  ruleId: string;
  nodeType?: string;
  fix?: {
    range: [number, number];
    text: string;
  };
}

/**
 * Complexity issue
 */
export interface ComplexityIssue extends QualityIssue {
  symbolName: string;
  actualComplexity: number;
  threshold: number;
  complexityType: 'cyclomatic' | 'cognitive' | 'halstead';
}

/**
 * Security vulnerability
 */
export interface SecurityVulnerability {
  id: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  title: string;
  description: string;
  file: string;
  line: number;
  cwe?: string; // Common Weakness Enumeration
  owasp?: string; // OWASP category
  recommendation: string;
  references: string[];
  autoFixable: boolean;
}

/**
 * TypeScript strict mode compliance issue
 */
export interface TypeSafetyIssue extends QualityIssue {
  strictRule: string;
  expectedType?: string;
  actualType?: string;
}

/**
 * Options for quality verification
 */
export interface QualityVerificationOptions {
  // Linting
  runESLint?: boolean;
  eslintConfig?: string; // Path to config file
  
  // Complexity
  checkComplexity?: boolean;
  cyclomaticThreshold?: number; // Default: 10
  cognitiveThreshold?: number; // Default: 15
  
  // Security
  runSecurityScan?: boolean;
  securityRules?: string[];
  
  // Type Safety
  checkTypeScript?: boolean;
  strictMode?: boolean;
  
  // Performance
  checkPerformance?: boolean;
  
  // Documentation
  requireDocumentation?: boolean;
  minDocumentationCoverage?: number; // 0-100
  
  // General
  autoFix?: boolean;
  ignoreFiles?: string[];
  includeWarnings?: boolean;
}

/**
 * Result of quality verification
 */
export interface QualityVerificationResult {
  success: boolean;
  overallScore: number; // 0-100
  issues: QualityIssue[];
  securityVulnerabilities: SecurityVulnerability[];
  metrics: QualityMetrics;
  summary: QualitySummary;
  recommendations: string[];
  fixableIssues: number;
  autoFixApplied?: boolean;
}

/**
 * Quality metrics
 */
export interface QualityMetrics {
  // Code metrics
  totalFiles: number;
  totalLines: number;
  codeLines: number;
  commentLines: number;
  blankLines: number;
  
  // Complexity
  averageCyclomatic: number;
  maxCyclomatic: number;
  averageCognitive: number;
  maxCognitive: number;
  
  // Maintainability
  maintainabilityIndex: number; // 0-100
  technicalDebt: number; // Minutes
  
  // Documentation
  documentationCoverage: number; // 0-100
  undocumentedSymbols: number;
  
  // Type Safety
  typeSafety: number; // 0-100
  anyUsage: number;
  
  // Issues
  criticalIssues: number;
  highIssues: number;
  mediumIssues: number;
  lowIssues: number;
  totalIssues: number;
}

/**
 * Summary of quality verification
 */
export interface QualitySummary {
  filesAnalyzed: number;
  filesWithIssues: number;
  passRate: number; // Percentage of files without critical issues
  
  // By category
  issuesByCategory: Record<QualityCategory, number>;
  issuesBySeverity: Record<QualitySeverity, number>;
  
  // Top issues
  mostCommonIssues: Array<{
    rule: string;
    count: number;
    severity: QualitySeverity;
  }>;
  
  // Worst files
  worstFiles: Array<{
    file: string;
    score: number;
    issueCount: number;
  }>;
}

/**
 * ESLint configuration
 */
export interface ESLintConfig {
  extends?: string[];
  plugins?: string[];
  rules?: Record<string, any>;
  env?: Record<string, boolean>;
  parserOptions?: {
    ecmaVersion?: number;
    sourceType?: 'module' | 'script';
    ecmaFeatures?: Record<string, boolean>;
  };
}

/**
 * Complexity thresholds
 */
export interface ComplexityThresholds {
  cyclomatic: number;
  cognitive: number;
  halstead: {
    difficulty: number;
    effort: number;
  };
  linesPerFunction: number;
  parametersPerFunction: number;
}

/**
 * Security scan configuration
 */
export interface SecurityScanConfig {
  rules: SecurityRule[];
  checkDependencies?: boolean;
  checkHardcodedSecrets?: boolean;
  checkSqlInjection?: boolean;
  checkXss?: boolean;
  checkCsrf?: boolean;
}

/**
 * Security rule definition
 */
export interface SecurityRule {
  id: string;
  name: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  pattern: RegExp;
  message: string;
  recommendation: string;
  cwe?: string;
  owasp?: string;
}

/**
 * Code quality report
 */
export interface QualityReport {
  timestamp: Date;
  projectPath: string;
  result: QualityVerificationResult;
  trend?: QualityTrend;
  comparisonWithPrevious?: QualityComparison;
}

/**
 * Quality trend over time
 */
export interface QualityTrend {
  scoreHistory: Array<{
    timestamp: Date;
    score: number;
  }>;
  issueHistory: Array<{
    timestamp: Date;
    issues: number;
  }>;
  trend: 'improving' | 'declining' | 'stable';
  changePercentage: number;
}

/**
 * Comparison with previous scan
 */
export interface QualityComparison {
  scoreDelta: number;
  newIssues: number;
  resolvedIssues: number;
  unchangedIssues: number;
  improvement: boolean;
}

/**
 * Auto-fix result
 */
export interface AutoFixResult {
  success: boolean;
  filesModified: string[];
  issuesFixed: number;
  issuesRemaining: number;
  changes: Array<{
    file: string;
    issueId: string;
    rule: string;
    applied: boolean;
    error?: string;
  }>;
}

/**
 * Documentation quality
 */
export interface DocumentationQuality {
  coverage: number; // 0-100
  undocumentedSymbols: Array<{
    file: string;
    name: string;
    kind: string;
    line: number;
  }>;
  poorDocumentation: Array<{
    file: string;
    name: string;
    reason: string;
    suggestion: string;
  }>;
  score: number; // 0-100
}

/**
 * Performance issue
 */
export interface PerformanceIssue extends QualityIssue {
  type: 'inefficient-loop' | 'excessive-nesting' | 'memory-leak' | 
        'blocking-operation' | 'inefficient-algorithm';
  impact: 'high' | 'medium' | 'low';
  estimatedCost?: string; // e.g., "O(n²)"
}

/**
 * Best practice violation
 */
export interface BestPracticeViolation extends QualityIssue {
  practice: string;
  reason: string;
  betterApproach: string;
  examples?: string[];
}

/**
 * Request for quality verification
 */
export interface QualityVerificationRequest {
  projectPath: string;
  files?: string[]; // Specific files to check, or all if not specified
  options: QualityVerificationOptions;
  generateReport?: boolean;
}

/**
 * Quality gate definition
 */
export interface QualityGate {
  name: string;
  enabled: boolean;
  thresholds: {
    minScore: number;
    maxCriticalIssues: number;
    maxHighIssues: number;
    maxComplexity: number;
    minCoverage?: number;
    minDocumentation?: number;
  };
  blockOnFailure: boolean;
}

/**
 * Quality gate result
 */
export interface QualityGateResult {
  passed: boolean;
  gate: QualityGate;
  checks: Array<{
    name: string;
    passed: boolean;
    actual: number;
    threshold: number;
    message: string;
  }>;
  blocksDeployment: boolean;
}

/**
 * Code smell detection
 */
export interface CodeSmell {
  type: 'long-method' | 'large-class' | 'duplicate-code' | 
        'dead-code' | 'god-object' | 'feature-envy' |
        'data-clumps' | 'primitive-obsession';
  severity: QualitySeverity;
  file: string;
  location: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
  description: string;
  refactoringAdvice: string;
  estimatedEffort: 'low' | 'medium' | 'high';
}

/**
 * Refactoring opportunity
 */
export interface RefactoringOpportunity {
  type: string;
  priority: 'high' | 'medium' | 'low';
  file: string;
  description: string;
  benefits: string[];
  estimatedImpact: number; // Quality score improvement
  estimatedEffort: number; // Hours
}

/**
 * Quality improvement plan
 */
export interface QualityImprovementPlan {
  currentScore: number;
  targetScore: number;
  estimatedTime: number; // Hours
  priorities: Array<{
    category: QualityCategory;
    issues: number;
    impact: number;
    effort: number;
    priority: number; // 1-10
  }>;
  quickWins: QualityIssue[]; // Easy fixes with high impact
  recommendations: string[];
}
