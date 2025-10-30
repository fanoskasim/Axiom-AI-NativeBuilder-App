/**
 * Types for Build Monitoring Service
 * Real-time build status tracking, progress visualization, and bottleneck detection
 */

/**
 * Build status
 */
export type BuildStatus = 
  | 'pending'
  | 'initializing'
  | 'installing'
  | 'building'
  | 'testing'
  | 'deploying'
  | 'completed'
  | 'failed'
  | 'cancelled';

/**
 * Build phase
 */
export interface BuildPhase {
  id: string;
  name: string;
  status: BuildStatus;
  startTime?: Date;
  endTime?: Date;
  duration?: number; // milliseconds
  progress: number; // 0-100
  steps: BuildStep[];
  logs: string[];
  error?: string;
}

/**
 * Individual build step
 */
export interface BuildStep {
  id: string;
  name: string;
  status: BuildStatus;
  startTime?: Date;
  endTime?: Date;
  duration?: number;
  command?: string;
  output?: string;
  error?: string;
}

/**
 * Real-time build information
 */
export interface BuildInfo {
  buildId: string;
  projectName: string;
  branch?: string;
  commit?: string;
  triggeredBy?: string;
  startTime: Date;
  endTime?: Date;
  status: BuildStatus;
  currentPhase?: string;
  overallProgress: number; // 0-100
  phases: BuildPhase[];
  metrics: BuildMetrics;
  bottlenecks: Bottleneck[];
  warnings: string[];
  errors: string[];
}

/**
 * Build metrics
 */
export interface BuildMetrics {
  totalDuration?: number; // milliseconds
  installDuration?: number;
  buildDuration?: number;
  testDuration?: number;
  deployDuration?: number;
  
  // Resource usage
  peakMemoryUsage?: number; // MB
  avgCpuUsage?: number; // Percentage
  diskSpaceUsed?: number; // MB
  
  // Cache effectiveness
  cacheHitRate?: number; // Percentage
  cacheSize?: number; // MB
  
  // Artifact info
  artifactSize?: number; // MB
  bundleSize?: number; // MB
  
  // Comparison with previous builds
  durationDelta?: number; // milliseconds (positive = slower)
  successRate?: number; // Last 10 builds
}

/**
 * Build bottleneck
 */
export interface Bottleneck {
  type: 'dependency-install' | 'compilation' | 'testing' | 'bundling' | 'deployment' | 'other';
  phase: string;
  step: string;
  duration: number; // milliseconds
  percentage: number; // Of total build time
  severity: 'critical' | 'high' | 'medium' | 'low';
  description: string;
  recommendations: string[];
  estimatedImprovement?: string; // e.g., "30% faster with caching"
}

/**
 * Build progress update
 */
export interface BuildProgressUpdate {
  buildId: string;
  timestamp: Date;
  phase: string;
  step?: string;
  progress: number; // 0-100
  message: string;
  status: BuildStatus;
}

/**
 * Build monitoring options
 */
export interface BuildMonitoringOptions {
  // What to track
  trackProgress?: boolean;
  trackMetrics?: boolean;
  trackBottlenecks?: boolean;
  trackResourceUsage?: boolean;
  
  // Notifications
  notifyOnComplete?: boolean;
  notifyOnFailure?: boolean;
  notifyOnWarning?: boolean;
  
  // Thresholds
  slowBuildThreshold?: number; // milliseconds
  memoryThreshold?: number; // MB
  
  // Comparison
  compareWithPrevious?: boolean;
  compareCount?: number; // Last N builds
}

/**
 * Build history entry
 */
export interface BuildHistoryEntry {
  buildId: string;
  timestamp: Date;
  status: BuildStatus;
  duration: number;
  branch?: string;
  commit?: string;
  triggeredBy?: string;
  success: boolean;
}

/**
 * Build statistics
 */
export interface BuildStatistics {
  totalBuilds: number;
  successfulBuilds: number;
  failedBuilds: number;
  successRate: number; // Percentage
  
  averageDuration: number; // milliseconds
  fastestBuild: number;
  slowestBuild: number;
  
  commonFailures: Array<{
    error: string;
    count: number;
    percentage: number;
  }>;
  
  trendData: Array<{
    date: Date;
    duration: number;
    success: boolean;
  }>;
}

/**
 * Build performance analysis
 */
export interface BuildPerformanceAnalysis {
  buildId: string;
  overallScore: number; // 0-100
  
  phaseScores: Record<string, {
    score: number;
    duration: number;
    expectedDuration: number;
    efficiency: number; // Percentage
  }>;
  
  bottlenecks: Bottleneck[];
  
  recommendations: Array<{
    category: string;
    priority: 'high' | 'medium' | 'low';
    description: string;
    expectedImpact: string;
    implementation: string;
  }>;
  
  comparison: {
    fasterThanAverage: boolean;
    percentile: number; // 0-100
    deltaFromAverage: number; // milliseconds
  };
}

/**
 * Real-time build monitor
 */
export interface BuildMonitor {
  subscribe(buildId: string, callback: (update: BuildProgressUpdate) => void): void;
  unsubscribe(buildId: string): void;
  getCurrentStatus(buildId: string): Promise<BuildInfo>;
  getHistory(limit?: number): Promise<BuildHistoryEntry[]>;
  getStatistics(): Promise<BuildStatistics>;
}

/**
 * Build visualization data
 */
export interface BuildVisualization {
  buildId: string;
  timeline: TimelineData;
  resourceUsage: ResourceUsageData;
  phaseBreakdown: PhaseBreakdownData;
  bottleneckChart: BottleneckChartData;
}

/**
 * Timeline data for visualization
 */
export interface TimelineData {
  phases: Array<{
    name: string;
    start: number; // milliseconds from build start
    end: number;
    duration: number;
    status: BuildStatus;
  }>;
  totalDuration: number;
}

/**
 * Resource usage data
 */
export interface ResourceUsageData {
  timestamps: number[]; // milliseconds from build start
  memoryUsage: number[]; // MB
  cpuUsage: number[]; // Percentage
  diskUsage: number[]; // MB
}

/**
 * Phase breakdown data
 */
export interface PhaseBreakdownData {
  phases: Array<{
    name: string;
    duration: number;
    percentage: number;
    status: BuildStatus;
  }>;
}

/**
 * Bottleneck chart data
 */
export interface BottleneckChartData {
  bottlenecks: Array<{
    name: string;
    duration: number;
    percentage: number;
    severity: 'critical' | 'high' | 'medium' | 'low';
  }>;
}

/**
 * Build event for logging
 */
export interface BuildEvent {
  buildId: string;
  timestamp: Date;
  type: 'start' | 'phase_start' | 'phase_end' | 'step_start' | 'step_end' | 'progress' | 'warning' | 'error' | 'complete';
  phase?: string;
  step?: string;
  message: string;
  metadata?: Record<string, any>;
}

/**
 * Build configuration
 */
export interface BuildConfiguration {
  buildId: string;
  projectPath: string;
  outputPath?: string;
  
  // Commands
  installCommand?: string;
  buildCommand?: string;
  testCommand?: string;
  deployCommand?: string;
  
  // Environment
  nodeVersion?: string;
  packageManager?: 'npm' | 'yarn' | 'pnpm';
  environment?: Record<string, string>;
  
  // Options
  skipTests?: boolean;
  skipLinting?: boolean;
  useCache?: boolean;
  parallel?: boolean;
  
  // Monitoring
  monitoringOptions: BuildMonitoringOptions;
}

/**
 * Build result
 */
export interface BuildResult {
  buildId: string;
  success: boolean;
  status: BuildStatus;
  startTime: Date;
  endTime: Date;
  duration: number;
  
  phases: BuildPhase[];
  metrics: BuildMetrics;
  bottlenecks: Bottleneck[];
  
  artifacts?: Array<{
    name: string;
    path: string;
    size: number;
    type: string;
  }>;
  
  logs: string[];
  warnings: string[];
  errors: string[];
  
  performanceAnalysis?: BuildPerformanceAnalysis;
}

/**
 * Build cache information
 */
export interface BuildCacheInfo {
  enabled: boolean;
  location?: string;
  size: number; // MB
  entries: number;
  hitRate: number; // Percentage
  lastCleared?: Date;
  
  recommendations: Array<{
    action: 'clear' | 'optimize' | 'expand';
    reason: string;
    expectedImpact: string;
  }>;
}

/**
 * Build optimization suggestions
 */
export interface BuildOptimization {
  category: 'caching' | 'parallelization' | 'dependency' | 'bundling' | 'testing';
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  currentState: string;
  proposedState: string;
  estimatedTimeReduction: number; // milliseconds
  estimatedTimeSavings: string; // Human readable
  implementation: string[];
  difficulty: 'easy' | 'medium' | 'hard';
}
