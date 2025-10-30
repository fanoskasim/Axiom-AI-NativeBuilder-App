/**
 * Frontend Verification Types
 * 
 * Defines structures for PlaywrightConsoleCapture integration.
 * Used to verify frontend functionality after builds.
 */

/**
 * Console log entry captured by Playwright
 */
export interface ConsoleLogEntry {
  type: 'log' | 'info' | 'warn' | 'error' | 'debug';
  message: string;
  timestamp: Date;
  location?: {
    url: string;
    line?: number;
    column?: number;
  };
  stackTrace?: string;
}

/**
 * Performance metrics captured by Playwright
 */
export interface PerformanceMetrics {
  // Navigation timing
  domContentLoaded: number; // ms
  loadComplete: number; // ms
  firstPaint?: number; // ms
  firstContentfulPaint?: number; // ms
  
  // Resource timing
  totalResources: number;
  failedResources: number;
  resourceSizes: {
    total: number; // bytes
    javascript: number;
    css: number;
    images: number;
    fonts: number;
    other: number;
  };
  
  // Memory (if available)
  memoryUsage?: {
    usedJSHeapSize: number; // bytes
    totalJSHeapSize: number; // bytes
    jsHeapSizeLimit: number; // bytes
  };
}

/**
 * Network request captured by Playwright
 */
export interface NetworkRequest {
  url: string;
  method: string;
  status?: number;
  statusText?: string;
  duration?: number; // ms
  size?: number; // bytes
  resourceType: 'document' | 'stylesheet' | 'script' | 'image' | 'font' | 'xhr' | 'fetch' | 'other';
  failed: boolean;
  errorText?: string;
}

/**
 * Screenshot metadata
 */
export interface Screenshot {
  path?: string; // Local file path
  buffer?: Buffer; // Image buffer
  timestamp: Date;
  viewport: {
    width: number;
    height: number;
  };
  url: string; // Page URL when screenshot was taken
}

/**
 * Frontend verification result
 */
export interface FrontendVerificationResult {
  success: boolean;
  url: string;
  capturedAt: Date;
  duration: number; // Total capture duration in ms
  
  // Console logs
  consoleLogs: ConsoleLogEntry[];
  consoleErrors: ConsoleLogEntry[];
  consoleWarnings: ConsoleLogEntry[];
  
  // Performance
  performanceMetrics: PerformanceMetrics;
  
  // Network
  networkRequests: NetworkRequest[];
  failedRequests: NetworkRequest[];
  
  // Screenshots
  screenshots: Screenshot[];
  
  // Analysis
  issues: FrontendIssue[];
  recommendations: string[];
  
  // Health score (0-100)
  healthScore: number;
}

/**
 * Frontend issue detected
 */
export interface FrontendIssue {
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: 'console_error' | 'network_failure' | 'performance' | 'accessibility' | 'security';
  message: string;
  details: string;
  location?: {
    url: string;
    line?: number;
    column?: number;
  };
  suggestedFix?: string;
  autoFixable: boolean;
}

/**
 * Capture options
 */
export interface CaptureOptions {
  // Timing
  timeout?: number; // ms, default 30000
  waitForSelector?: string; // Wait for specific element
  captureDelay?: number; // Additional delay after load, ms
  
  // What to capture
  captureLogs?: boolean; // default true
  captureErrors?: boolean; // default true
  captureWarnings?: boolean; // default true
  captureNetwork?: boolean; // default true
  capturePerformance?: boolean; // default true
  captureScreenshots?: boolean; // default false
  
  // Screenshot settings
  screenshotViewports?: Array<{ width: number; height: number }>; // Different sizes
  screenshotFullPage?: boolean; // Capture full page scroll
  
  // Network settings
  blockResourceTypes?: string[]; // Block certain resource types
  slowNetwork?: boolean; // Simulate slow 3G
  
  // Analysis settings
  performHealthCheck?: boolean; // Calculate health score, default true
  generateRecommendations?: boolean; // Generate improvement suggestions, default true
}

/**
 * Auto-healing action
 */
export interface AutoHealingAction {
  issueId: string;
  action: 'fix_code' | 'update_dependency' | 'add_error_handler' | 'optimize_resource' | 'manual_intervention';
  description: string;
  estimatedTime: number; // minutes
  risk: 'low' | 'medium' | 'high';
  automated: boolean;
}

/**
 * Verification session
 */
export interface VerificationSession {
  sessionId: string;
  projectId: string;
  url: string;
  startedAt: Date;
  completedAt?: Date;
  results: FrontendVerificationResult[];
  overallHealthScore: number;
  totalIssues: number;
  criticalIssues: number;
  autoHealingActions: AutoHealingAction[];
}
