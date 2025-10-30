/**
 * Post-Deployment Verification Types
 * 
 * Comprehensive types for automated post-deployment health checks, API testing,
 * and frontend verification to ensure deployment success and catch issues early.
 */

// ============================================================================
// Core Types
// ============================================================================

export type HealthStatus = 'healthy' | 'degraded' | 'unhealthy' | 'unknown';
export type CheckSeverity = 'critical' | 'high' | 'medium' | 'low';
export type VerificationStatus = 'pending' | 'running' | 'passed' | 'failed' | 'warning';

export interface DeploymentInfo {
  deploymentId: string;
  projectName: string;
  environment: 'production' | 'staging' | 'development';
  deploymentUrl: string;
  deployedAt: Date;
  version?: string;
  branch?: string;
  commit?: string;
}

// ============================================================================
// Health Check Types
// ============================================================================

export interface HealthCheckConfig {
  url: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD';
  timeout?: number; // milliseconds
  expectedStatus?: number;
  expectedBody?: string | RegExp;
  headers?: Record<string, string>;
  retryCount?: number;
  retryDelay?: number; // milliseconds
}

export interface HealthCheckResult {
  checkId: string;
  url: string;
  status: HealthStatus;
  responseTime: number; // milliseconds
  statusCode?: number;
  timestamp: Date;
  error?: string;
  details?: {
    headers?: Record<string, string>;
    body?: string;
    dnsLookup?: number;
    tcpConnection?: number;
    tlsHandshake?: number;
    firstByte?: number;
  };
}

export interface HealthCheckSummary {
  totalChecks: number;
  healthy: number;
  degraded: number;
  unhealthy: number;
  averageResponseTime: number;
  slowestEndpoint?: {
    url: string;
    responseTime: number;
  };
}

// ============================================================================
// API Testing Types
// ============================================================================

export interface APIEndpoint {
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  description?: string;
  headers?: Record<string, string>;
  body?: any;
  queryParams?: Record<string, string>;
  expectedStatus: number;
  expectedResponse?: {
    type?: 'json' | 'text' | 'html';
    schema?: any; // JSON schema for validation
    contains?: string;
    matches?: RegExp;
  };
  timeout?: number;
  severity?: CheckSeverity;
}

export interface APITestResult {
  testId: string;
  endpoint: APIEndpoint;
  status: VerificationStatus;
  responseTime: number;
  statusCode?: number;
  timestamp: Date;
  error?: string;
  validationErrors?: string[];
  response?: {
    headers: Record<string, string>;
    body: any;
    size: number; // bytes
  };
}

export interface APITestSuite {
  suiteId: string;
  name: string;
  baseUrl: string;
  endpoints: APIEndpoint[];
  globalHeaders?: Record<string, string>;
  timeout?: number;
}

export interface APITestReport {
  suiteId: string;
  totalTests: number;
  passed: number;
  failed: number;
  warnings: number;
  duration: number; // milliseconds
  results: APITestResult[];
  summary: {
    successRate: number;
    averageResponseTime: number;
    criticalFailures: number;
    highPriorityFailures: number;
  };
}

// ============================================================================
// Frontend Verification Types
// ============================================================================

export interface FrontendCheckConfig {
  url: string;
  checks: {
    consoleErrors?: {
      maxErrors?: number;
      ignorePatterns?: string[];
    };
    performance?: {
      maxLoadTime?: number; // milliseconds
      maxDOMSize?: number;
      checkLCP?: boolean; // Largest Contentful Paint
      checkFID?: boolean; // First Input Delay
      checkCLS?: boolean; // Cumulative Layout Shift
    };
    accessibility?: {
      checkContrast?: boolean;
      checkLabels?: boolean;
      checkHeadings?: boolean;
      wcagLevel?: 'A' | 'AA' | 'AAA';
    };
    functionality?: {
      selectors?: string[]; // Elements that must exist
      clickTests?: Array<{
        selector: string;
        expectedResult?: string;
      }>;
    };
  };
  viewport?: {
    width: number;
    height: number;
  };
  timeout?: number;
}

export interface FrontendCheckResult {
  checkId: string;
  url: string;
  status: VerificationStatus;
  timestamp: Date;
  duration: number;
  issues: FrontendIssue[];
  metrics?: {
    loadTime: number;
    domSize: number;
    consoleErrorCount: number;
    consoleWarningCount: number;
    lcp?: number; // Largest Contentful Paint
    fid?: number; // First Input Delay
    cls?: number; // Cumulative Layout Shift
  };
  screenshot?: string; // Base64 or URL
}

export interface FrontendIssue {
  severity: CheckSeverity;
  category: 'console' | 'performance' | 'accessibility' | 'functionality';
  message: string;
  details?: string;
  selector?: string;
  recommendation?: string;
}

// ============================================================================
// Performance Monitoring Types
// ============================================================================

export interface PerformanceMetrics {
  responseTime: {
    min: number;
    max: number;
    avg: number;
    p50: number; // Median
    p95: number;
    p99: number;
  };
  throughput: number; // Requests per second
  errorRate: number; // Percentage
  availabilityRate: number; // Percentage (uptime)
}

export interface PerformanceBaseline {
  deploymentId: string;
  environment: string;
  metrics: PerformanceMetrics;
  timestamp: Date;
}

export interface PerformanceComparison {
  current: PerformanceMetrics;
  baseline: PerformanceMetrics;
  changes: {
    responseTime: number; // Percentage change
    throughput: number;
    errorRate: number;
    availabilityRate: number;
  };
  regressions: PerformanceRegression[];
}

export interface PerformanceRegression {
  metric: string;
  severity: CheckSeverity;
  currentValue: number;
  baselineValue: number;
  percentageChange: number;
  threshold: number; // What percentage change is considered a regression
  recommendation: string;
}

// ============================================================================
// Deployment Verification Report
// ============================================================================

export interface DeploymentVerificationConfig {
  deployment: DeploymentInfo;
  checks: {
    healthChecks?: HealthCheckConfig[];
    apiTests?: APITestSuite;
    frontendChecks?: FrontendCheckConfig;
    performanceBaseline?: string; // Deployment ID to compare against
  };
  notifications?: {
    onFailure?: boolean;
    onWarning?: boolean;
    channels?: Array<'email' | 'slack' | 'webhook'>;
  };
}

export interface DeploymentVerificationResult {
  verificationId: string;
  deployment: DeploymentInfo;
  status: VerificationStatus;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  healthCheck?: {
    status: HealthStatus;
    summary: HealthCheckSummary;
    results: HealthCheckResult[];
  };
  apiTests?: APITestReport;
  frontendCheck?: FrontendCheckResult;
  performanceComparison?: PerformanceComparison;
  issues: DeploymentIssue[];
  recommendations: string[];
}

export interface DeploymentIssue {
  severity: CheckSeverity;
  category: 'health' | 'api' | 'frontend' | 'performance';
  title: string;
  description: string;
  affectedComponent?: string;
  recommendation: string;
  blocking?: boolean; // Should block deployment
}

// ============================================================================
// Service Interface
// ============================================================================

export interface IPostDeploymentService {
  // Health checks
  performHealthCheck(config: HealthCheckConfig): Promise<HealthCheckResult>;
  performHealthChecks(configs: HealthCheckConfig[]): Promise<HealthCheckSummary>;
  
  // API testing
  testAPIEndpoint(baseUrl: string, endpoint: APIEndpoint): Promise<APITestResult>;
  runAPITestSuite(suite: APITestSuite): Promise<APITestReport>;
  
  // Frontend verification
  verifyFrontend(config: FrontendCheckConfig): Promise<FrontendCheckResult>;
  
  // Performance monitoring
  measurePerformance(url: string, sampleCount?: number): Promise<PerformanceMetrics>;
  comparePerformance(
    current: PerformanceMetrics,
    baseline: PerformanceMetrics,
    thresholds?: Record<string, number>
  ): PerformanceComparison;
  
  // Full deployment verification
  verifyDeployment(config: DeploymentVerificationConfig): Promise<DeploymentVerificationResult>;
  
  // History and baselines
  getVerificationHistory(deploymentId: string): Promise<DeploymentVerificationResult[]>;
  savePerformanceBaseline(deploymentId: string, metrics: PerformanceMetrics): Promise<void>;
  getPerformanceBaseline(deploymentId: string): Promise<PerformanceBaseline | null>;
}

// ============================================================================
// Utility Types
// ============================================================================

export interface RetryConfig {
  maxRetries: number;
  retryDelay: number; // milliseconds
  backoffMultiplier?: number; // For exponential backoff
  retryOn?: number[]; // HTTP status codes to retry on
}

export interface TimingBreakdown {
  dns: number;
  tcp: number;
  tls: number;
  request: number;
  response: number;
  total: number;
}
