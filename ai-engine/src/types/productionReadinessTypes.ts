/**
 * Types for Production Readiness Verification
 * Validates environment, error handling, documentation, and deployment readiness
 */

/**
 * Severity levels for readiness issues
 */
export type ReadinessSeverity = 'critical' | 'high' | 'medium' | 'low';

/**
 * Categories of readiness checks
 */
export type ReadinessCategory =
  | 'environment'
  | 'error-handling'
  | 'logging'
  | 'monitoring'
  | 'security'
  | 'performance'
  | 'documentation'
  | 'testing'
  | 'deployment';

/**
 * Individual readiness issue
 */
export interface ReadinessIssue {
  id: string;
  severity: ReadinessSeverity;
  category: ReadinessCategory;
  title: string;
  description: string;
  file?: string;
  line?: number;
  recommendation: string;
  autoFixable: boolean;
  blocksProduction: boolean;
}

/**
 * Environment configuration check
 */
export interface EnvironmentCheck {
  name: string;
  required: boolean;
  found: boolean;
  value?: string; // Masked if sensitive
  source?: string; // .env, env variable, config file
  recommendation?: string;
}

/**
 * Error handling verification
 */
export interface ErrorHandlingCheck {
  location: {
    file: string;
    function: string;
    line: number;
  };
  hasErrorHandling: boolean;
  handlingType?: 'try-catch' | 'error-callback' | 'promise-catch' | 'async-error';
  issues: string[];
  recommendation?: string;
}

/**
 * Logging verification
 */
export interface LoggingCheck {
  hasLogger: boolean;
  loggerType?: 'winston' | 'bunyan' | 'pino' | 'console' | 'custom';
  logLevels: string[];
  structuredLogging: boolean;
  issues: string[];
  recommendation?: string;
}

/**
 * Monitoring check
 */
export interface MonitoringCheck {
  hasMonitoring: boolean;
  monitoringTools: string[];
  healthEndpoint: boolean;
  metricsEndpoint: boolean;
  alertingConfigured: boolean;
  issues: string[];
  recommendation?: string;
}

/**
 * Security configuration check
 */
export interface SecurityCheck {
  httpsEnabled: boolean;
  corsConfigured: boolean;
  helmetConfigured: boolean;
  rateLimitingEnabled: boolean;
  inputValidation: boolean;
  authenticationPresent: boolean;
  secretsManagement: 'environment' | 'vault' | 'hardcoded' | 'none';
  issues: string[];
  recommendation?: string;
}

/**
 * Performance configuration
 */
export interface PerformanceCheck {
  compressionEnabled: boolean;
  cachingStrategy?: string;
  databasePooling: boolean;
  asyncOperations: boolean;
  issues: string[];
  recommendation?: string;
}

/**
 * Documentation check
 */
export interface DocumentationCheck {
  hasReadme: boolean;
  readmeQuality?: number; // 0-100
  hasApiDocs: boolean;
  apiDocsType?: 'openapi' | 'swagger' | 'jsdoc' | 'custom';
  hasDeploymentDocs: boolean;
  hasArchitectureDocs: boolean;
  codeDocumentation: number; // Percentage
  missingDocs: string[];
  recommendation?: string;
}

/**
 * Testing readiness
 */
export interface TestingReadiness {
  hasTests: boolean;
  testCoverage: number; // Percentage
  hasIntegrationTests: boolean;
  hasE2ETests: boolean;
  ciConfigured: boolean;
  testsPassing: boolean;
  issues: string[];
  recommendation?: string;
}

/**
 * Deployment configuration
 */
export interface DeploymentConfig {
  platform?: 'docker' | 'kubernetes' | 'heroku' | 'aws' | 'cloudflare' | 'vercel' | 'netlify';
  hasDockerfile: boolean;
  hasCI: boolean;
  ciProvider?: string;
  hasHealthCheck: boolean;
  hasRollbackStrategy: boolean;
  hasStagingEnvironment: boolean;
  issues: string[];
  recommendation?: string;
}

/**
 * Options for production readiness verification
 */
export interface ProductionReadinessOptions {
  // What to check
  checkEnvironment?: boolean;
  checkErrorHandling?: boolean;
  checkLogging?: boolean;
  checkMonitoring?: boolean;
  checkSecurity?: boolean;
  checkPerformance?: boolean;
  checkDocumentation?: boolean;
  checkTesting?: boolean;
  checkDeployment?: boolean;

  // Thresholds
  minTestCoverage?: number; // Default: 70
  minDocumentation?: number; // Default: 60
  requireHealthCheck?: boolean; // Default: true
  requireCI?: boolean; // Default: false

  // Environment variables to check
  requiredEnvVars?: string[];
  optionalEnvVars?: string[];
}

/**
 * Result of production readiness verification
 */
export interface ProductionReadinessResult {
  ready: boolean;
  score: number; // 0-100
  issues: ReadinessIssue[];
  blockers: ReadinessIssue[]; // Critical issues that block production
  warnings: ReadinessIssue[]; // Important but non-blocking

  // Detailed checks
  environment: EnvironmentCheck[];
  errorHandling: ErrorHandlingCheck[];
  logging: LoggingCheck;
  monitoring: MonitoringCheck;
  security: SecurityCheck;
  performance: PerformanceCheck;
  documentation: DocumentationCheck;
  testing: TestingReadiness;
  deployment: DeploymentConfig;

  // Summary
  summary: ReadinessSummary;
  recommendations: string[];
  deploymentGuidance: string[];
}

/**
 * Summary of readiness verification
 */
export interface ReadinessSummary {
  totalChecks: number;
  passedChecks: number;
  failedChecks: number;
  passRate: number; // Percentage

  // By category
  checksByCategory: Record<ReadinessCategory, {
    total: number;
    passed: number;
    failed: number;
  }>;

  // By severity
  issuesBySeverity: Record<ReadinessSeverity, number>;

  // Key metrics
  environmentScore: number; // 0-100
  securityScore: number; // 0-100
  testingScore: number; // 0-100
  documentationScore: number; // 0-100
  deploymentScore: number; // 0-100
}

/**
 * Request for production readiness verification
 */
export interface ProductionReadinessRequest {
  projectPath: string;
  options: ProductionReadinessOptions;
}

/**
 * Checklist item for production deployment
 */
export interface DeploymentChecklistItem {
  id: string;
  category: ReadinessCategory;
  title: string;
  description: string;
  completed: boolean;
  required: boolean;
  verificationMethod: string;
  documentation?: string;
}

/**
 * Complete deployment checklist
 */
export interface DeploymentChecklist {
  items: DeploymentChecklistItem[];
  completionRate: number; // Percentage
  requiredCompleted: boolean;
  optionalCompleted: number;
  readyToDeploy: boolean;
}

/**
 * Environment validation result
 */
export interface EnvironmentValidation {
  valid: boolean;
  environment: 'development' | 'staging' | 'production';
  missingRequired: string[];
  missingOptional: string[];
  invalidValues: Array<{
    variable: string;
    reason: string;
    expectedFormat?: string;
  }>;
  recommendations: string[];
}

/**
 * Rollback plan
 */
export interface RollbackPlan {
  hasStrategy: boolean;
  strategyType?: 'blue-green' | 'canary' | 'rolling' | 'manual';
  automated: boolean;
  backupExists: boolean;
  estimatedRollbackTime?: number; // Minutes
  steps: string[];
  risks: string[];
}

/**
 * Health check configuration
 */
export interface HealthCheckConfig {
  configured: boolean;
  endpoint?: string;
  interval?: number; // Seconds
  timeout?: number; // Seconds
  checks: Array<{
    name: string;
    type: 'liveness' | 'readiness' | 'startup';
    configured: boolean;
  }>;
  recommendation?: string;
}

/**
 * Monitoring and alerting configuration
 */
export interface MonitoringConfig {
  provider?: string;
  metricsConfigured: boolean;
  logsConfigured: boolean;
  tracingConfigured: boolean;
  alertsConfigured: boolean;
  dashboardsConfigured: boolean;
  criticalAlerts: string[];
  missingAlerts: string[];
  recommendation?: string;
}

/**
 * Disaster recovery readiness
 */
export interface DisasterRecoveryReadiness {
  backupStrategy: boolean;
  backupFrequency?: string;
  backupRetention?: string;
  recoveryPlanDocumented: boolean;
  rtoDocumented: boolean; // Recovery Time Objective
  rpoDocumented: boolean; // Recovery Point Objective
  lastBackupTested?: Date;
  issues: string[];
  recommendation?: string;
}

/**
 * Scalability assessment
 */
export interface ScalabilityAssessment {
  horizontalScaling: boolean;
  verticalScaling: boolean;
  loadBalancerConfigured: boolean;
  autoscalingConfigured: boolean;
  databaseScalable: boolean;
  stateless: boolean;
  bottlenecks: string[];
  recommendations: string[];
}

/**
 * Production readiness report
 */
export interface ProductionReadinessReport {
  timestamp: Date;
  projectName: string;
  version?: string;
  result: ProductionReadinessResult;
  checklist: DeploymentChecklist;
  rollbackPlan: RollbackPlan;
  healthCheck: HealthCheckConfig;
  monitoring: MonitoringConfig;
  disasterRecovery: DisasterRecoveryReadiness;
  scalability: ScalabilityAssessment;
  signOff?: {
    approvedBy?: string;
    approvedAt?: Date;
    notes?: string;
  };
}

/**
 * Production environment validation
 */
export interface ProductionEnvironmentValidation {
  nodeVersion: {
    current: string;
    required: string;
    compatible: boolean;
  };
  dependencies: {
    production: number;
    development: number;
    vulnerabilities: number;
    outdated: number;
  };
  buildProcess: {
    hasScript: boolean;
    tested: boolean;
    outputVerified: boolean;
  };
  configuration: {
    valid: boolean;
    environment: string;
    issues: string[];
  };
}
