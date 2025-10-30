/**
 * Comprehensive types for autonomous testing service
 * Supports test generation, execution, coverage analysis
 */

/**
 * Types of tests that can be generated
 */
export enum TestType {
  UNIT = 'unit',
  INTEGRATION = 'integration',
  E2E = 'e2e',
  SNAPSHOT = 'snapshot',
  PERFORMANCE = 'performance'
}

/**
 * Test case structure generated from code analysis
 */
export interface GeneratedTestCase {
  id: string;
  name: string;
  description: string;
  type: TestType;
  targetSymbol: string; // Symbol ID from AST
  testCode: string;
  imports: string[];
  setup?: string;
  teardown?: string;
  expectedBehavior: string;
  edgeCases: string[];
  mocksRequired: MockRequirement[];
}

/**
 * Mock requirement for a test
 */
export interface MockRequirement {
  type: 'dependency' | 'api' | 'database' | 'filesystem' | 'time' | 'random';
  target: string;
  mockImplementation?: string;
  reason: string;
}

/**
 * Test suite generated for a file or module
 */
export interface GeneratedTestSuite {
  id: string;
  name: string;
  targetFile: string;
  description: string;
  testCases: GeneratedTestCase[];
  sharedSetup?: string;
  sharedTeardown?: string;
  totalTests: number;
  estimatedDuration: number; // seconds
  dependencies: string[];
}

/**
 * Options for test generation
 */
export interface TestGenerationOptions {
  types?: TestType[];
  coverageTarget?: number; // 0-100
  includeEdgeCases?: boolean;
  includeErrorCases?: boolean;
  includePerformanceTests?: boolean;
  maxTestsPerFunction?: number;
  generateMocks?: boolean;
  testFramework?: 'jest' | 'vitest' | 'mocha';
  strictMode?: boolean; // Generate more rigorous tests
}

/**
 * Result of test generation
 */
export interface TestGenerationResult {
  success: boolean;
  suites: GeneratedTestSuite[];
  totalTestCases: number;
  estimatedCoverage: number;
  filesAnalyzed: number;
  warnings: string[];
  errors: string[];
  generationTime: number; // milliseconds
  recommendations: string[];
}

/**
 * Options for test execution
 */
export interface TestExecutionOptions {
  suites?: string[]; // Specific suite IDs to run
  types?: TestType[];
  coverage?: boolean;
  watch?: boolean;
  bail?: boolean; // Stop on first failure
  timeout?: number; // milliseconds
  verbose?: boolean;
  parallel?: boolean;
  maxWorkers?: number;
}

/**
 * Individual test result
 */
export interface TestCaseResult {
  testId: string;
  name: string;
  status: 'passed' | 'failed' | 'skipped' | 'pending';
  duration: number; // milliseconds
  error?: {
    message: string;
    stack?: string;
    type: string;
  };
  output?: string;
  assertions: {
    passed: number;
    failed: number;
    total: number;
  };
}

/**
 * Test suite execution result
 */
export interface TestSuiteResult {
  suiteId: string;
  name: string;
  status: 'passed' | 'failed' | 'skipped';
  duration: number;
  testResults: TestCaseResult[];
  totalTests: number;
  passedTests: number;
  failedTests: number;
  skippedTests: number;
  coverage?: SuiteCoverage;
}

/**
 * Coverage metrics for a test suite
 */
export interface SuiteCoverage {
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
}

/**
 * Individual coverage metric
 */
export interface CoverageMetric {
  total: number;
  covered: number;
  percentage: number;
  uncovered: number[];
}

/**
 * Overall test execution result
 */
export interface TestExecutionResult {
  success: boolean;
  suiteResults: TestSuiteResult[];
  summary: {
    totalSuites: number;
    totalTests: number;
    passedTests: number;
    failedTests: number;
    skippedTests: number;
    duration: number;
    passRate: number;
  };
  coverage?: TestCoverage;
  errors: string[];
  warnings: string[];
  recommendations: string[];
}

/**
 * Overall test coverage
 */
export interface TestCoverage {
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
  files: FileCoverage[];
  overallPercentage: number;
  meetsTarget: boolean;
  uncoveredFiles: string[];
}

/**
 * Coverage for a single file
 */
export interface FileCoverage {
  filePath: string;
  statements: CoverageMetric;
  branches: CoverageMetric;
  functions: CoverageMetric;
  lines: CoverageMetric;
  overallPercentage: number;
  uncoveredLines: number[];
  uncoveredBranches: number[];
}

/**
 * Coverage analysis result
 */
export interface CoverageAnalysis {
  coverage: TestCoverage;
  gaps: CoverageGap[];
  improvements: CoverageImprovement[];
  riskAreas: RiskArea[];
  recommendations: string[];
}

/**
 * Gap in test coverage
 */
export interface CoverageGap {
  type: 'statement' | 'branch' | 'function' | 'line';
  file: string;
  location: {
    start: { line: number; column: number };
    end: { line: number; column: number };
  };
  symbolName?: string;
  reason: string;
  priority: 'critical' | 'high' | 'medium' | 'low';
  suggestedTests: string[];
}

/**
 * Suggested improvement for coverage
 */
export interface CoverageImprovement {
  type: 'add_test' | 'improve_test' | 'add_edge_case' | 'add_error_case';
  target: string;
  currentCoverage: number;
  targetCoverage: number;
  description: string;
  estimatedEffort: 'low' | 'medium' | 'high';
  expectedImpact: number; // Coverage increase percentage
  suggestedTestCode?: string;
}

/**
 * High-risk area lacking coverage
 */
export interface RiskArea {
  file: string;
  symbolName: string;
  riskLevel: 'critical' | 'high' | 'medium' | 'low';
  reasons: string[];
  complexity: number;
  coverage: number;
  recommendations: string[];
  autoFixable: boolean;
}

/**
 * Test quality metrics
 */
export interface TestQualityMetrics {
  testCount: number;
  avgTestDuration: number;
  testDensity: number; // Tests per LOC
  assertionDensity: number; // Assertions per test
  mockUsage: number; // Percentage of tests using mocks
  edgeCaseCoverage: number; // Percentage
  errorCaseCoverage: number; // Percentage
  maintainabilityScore: number; // 0-100
  qualityScore: number; // 0-100
  issues: TestQualityIssue[];
  recommendations: string[];
}

/**
 * Issue with test quality
 */
export interface TestQualityIssue {
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: 'no_assertions' | 'too_many_assertions' | 'missing_edge_cases' | 
        'missing_error_cases' | 'slow_test' | 'flaky_test' | 'duplicate_test' |
        'poor_naming' | 'missing_description' | 'over_mocking';
  testId?: string;
  description: string;
  suggestedFix: string;
  autoFixable: boolean;
}

/**
 * Test mutation result (for mutation testing)
 */
export interface MutationTestResult {
  mutationId: string;
  type: 'arithmetic' | 'logical' | 'relational' | 'return' | 'conditional';
  location: {
    file: string;
    line: number;
    column: number;
  };
  original: string;
  mutated: string;
  killed: boolean; // Did tests catch the mutation?
  survivedTests: string[]; // Tests that didn't catch it
  description: string;
}

/**
 * Mutation testing analysis
 */
export interface MutationTestingAnalysis {
  totalMutations: number;
  killedMutations: number;
  survivedMutations: number;
  mutationScore: number; // 0-100
  results: MutationTestResult[];
  weakTests: string[];
  recommendations: string[];
}

/**
 * Options for coverage verification
 */
export interface CoverageVerificationOptions {
  targetPercentage?: number;
  includeUncoveredFiles?: boolean;
  analyzeMutations?: boolean;
  generateImprovements?: boolean;
  identifyRiskAreas?: boolean;
}

/**
 * Result of coverage verification
 */
export interface CoverageVerificationResult {
  success: boolean;
  meetsTarget: boolean;
  coverage: TestCoverage;
  analysis: CoverageAnalysis;
  qualityMetrics: TestQualityMetrics;
  mutationAnalysis?: MutationTestingAnalysis;
  overallScore: number; // 0-100
  recommendations: string[];
}

/**
 * Test generation strategy
 */
export interface TestGenerationStrategy {
  prioritizeComplexFunctions: boolean;
  prioritizeCriticalPaths: boolean;
  prioritizePublicAPI: boolean;
  includePrivateMethods: boolean;
  generatePropertyTests: boolean;
  generateContractTests: boolean;
  useAIAssistance: boolean;
  templateBased: boolean;
}

/**
 * Test template for common patterns
 */
export interface TestTemplate {
  id: string;
  name: string;
  description: string;
  pattern: string; // Regex pattern to match code
  templateCode: string;
  variables: TemplateVariable[];
  examples: string[];
}

/**
 * Variable in a test template
 */
export interface TemplateVariable {
  name: string;
  description: string;
  type: string;
  required: boolean;
  defaultValue?: string;
}

/**
 * Request for test generation
 */
export interface TestGenerationRequest {
  targets: string[]; // File paths or symbol IDs
  options: TestGenerationOptions;
  strategy?: TestGenerationStrategy;
  context?: {
    projectType?: string;
    testingPhilosophy?: string;
    existingPatterns?: string[];
  };
}

/**
 * Request for test execution
 */
export interface TestExecutionRequest {
  suiteIds?: string[];
  options: TestExecutionOptions;
  context?: {
    environment?: string;
    configuration?: Record<string, any>;
  };
}

/**
 * Test health status
 */
export interface TestHealthStatus {
  healthy: boolean;
  score: number; // 0-100
  coverage: number;
  passRate: number;
  avgDuration: number;
  flakiness: number; // 0-100
  issues: TestQualityIssue[];
  trends: {
    coverageChange: number;
    passRateChange: number;
    durationChange: number;
  };
  recommendations: string[];
}
