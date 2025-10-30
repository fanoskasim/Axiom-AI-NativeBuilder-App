/**
 * Performance Monitoring - Performance tracking and profiling utilities
 * 
 * This module provides utilities for tracking performance metrics,
 * profiling code execution, and identifying bottlenecks.
 */

import { z } from 'zod';

/**
 * Performance metric
 */
export const PerformanceMetricSchema = z.object({
  /** Metric name */
  name: z.string(),
  
  /** Metric value */
  value: z.number(),
  
  /** Metric unit */
  unit: z.enum(['ms', 'seconds', 'bytes', 'count', 'percentage']),
  
  /** Timestamp */
  timestamp: z.date(),
  
  /** Tags for filtering/grouping */
  tags: z.record(z.string()).optional(),
  
  /** Additional metadata */
  metadata: z.record(z.any()).optional(),
});

export type PerformanceMetric = z.infer<typeof PerformanceMetricSchema>;

/**
 * Performance profile
 */
export const PerformanceProfileSchema = z.object({
  /** Profile ID */
  id: z.string().uuid(),
  
  /** Operation name */
  operation: z.string(),
  
  /** Start time */
  startTime: z.date(),
  
  /** End time */
  endTime: z.date().optional(),
  
  /** Duration in milliseconds */
  durationMs: z.number().min(0).optional(),
  
  /** Memory usage at start (bytes) */
  memoryStartBytes: z.number().int().min(0).optional(),
  
  /** Memory usage at end (bytes) */
  memoryEndBytes: z.number().int().min(0).optional(),
  
  /** Memory delta (bytes) */
  memoryDeltaBytes: z.number().int().optional(),
  
  /** CPU usage percentage */
  cpuUsagePercent: z.number().min(0).max(100).optional(),
  
  /** Sub-operations */
  subOperations: z.array(z.any()).optional(),
  
  /** Tags */
  tags: z.record(z.string()).optional(),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type PerformanceProfile = z.infer<typeof PerformanceProfileSchema>;

/**
 * Performance tracker class
 */
export class PerformanceTracker {
  private profiles: Map<string, PerformanceProfile> = new Map();
  private metrics: PerformanceMetric[] = [];
  
  /**
   * Start tracking a performance profile
   */
  startProfile(operation: string, tags?: Record<string, string>): string {
    const id = crypto.randomUUID();
    const profile: PerformanceProfile = {
      id,
      operation,
      startTime: new Date(),
      memoryStartBytes: this.getMemoryUsage(),
      tags,
    };
    
    this.profiles.set(id, profile);
    return id;
  }
  
  /**
   * End tracking a performance profile
   */
  endProfile(id: string): PerformanceProfile | null {
    const profile = this.profiles.get(id);
    if (!profile) {
      return null;
    }
    
    const endTime = new Date();
    const memoryEndBytes = this.getMemoryUsage();
    
    const completedProfile: PerformanceProfile = {
      ...profile,
      endTime,
      durationMs: endTime.getTime() - profile.startTime.getTime(),
      memoryEndBytes,
      memoryDeltaBytes: memoryEndBytes - (profile.memoryStartBytes || 0),
    };
    
    this.profiles.set(id, completedProfile);
    return completedProfile;
  }
  
  /**
   * Record a performance metric
   */
  recordMetric(metric: PerformanceMetric): void {
    this.metrics.push(metric);
  }
  
  /**
   * Get all profiles
   */
  getProfiles(): PerformanceProfile[] {
    return Array.from(this.profiles.values());
  }
  
  /**
   * Get all metrics
   */
  getMetrics(): PerformanceMetric[] {
    return this.metrics;
  }
  
  /**
   * Get memory usage in bytes
   */
  private getMemoryUsage(): number {
    if (typeof process !== 'undefined' && process.memoryUsage) {
      return process.memoryUsage().heapUsed;
    }
    return 0;
  }
  
  /**
   * Clear all tracking data
   */
  clear(): void {
    this.profiles.clear();
    this.metrics = [];
  }
}

/**
 * Performance threshold
 */
export const PerformanceThresholdSchema = z.object({
  /** Metric name */
  metricName: z.string(),
  
  /** Warning threshold */
  warningThreshold: z.number(),
  
  /** Critical threshold */
  criticalThreshold: z.number(),
  
  /** Threshold unit */
  unit: z.enum(['ms', 'seconds', 'bytes', 'count', 'percentage']),
  
  /** Enabled */
  enabled: z.boolean().default(true),
});

export type PerformanceThreshold = z.infer<typeof PerformanceThresholdSchema>;

/**
 * Performance alert
 */
export const PerformanceAlertSchema = z.object({
  /** Alert ID */
  id: z.string().uuid(),
  
  /** Metric that triggered the alert */
  metric: PerformanceMetricSchema,
  
  /** Threshold that was exceeded */
  threshold: PerformanceThresholdSchema,
  
  /** Severity */
  severity: z.enum(['warning', 'critical']),
  
  /** Timestamp */
  timestamp: z.date(),
  
  /** Message */
  message: z.string(),
  
  /** Resolved flag */
  resolved: z.boolean().default(false),
});

export type PerformanceAlert = z.infer<typeof PerformanceAlertSchema>;

/**
 * Performance summary statistics
 */
export const PerformanceSummarySchema = z.object({
  /** Operation name */
  operation: z.string(),
  
  /** Total executions */
  totalExecutions: z.number().int().min(0),
  
  /** Average duration in milliseconds */
  avgDurationMs: z.number().min(0),
  
  /** Minimum duration in milliseconds */
  minDurationMs: z.number().min(0),
  
  /** Maximum duration in milliseconds */
  maxDurationMs: z.number().min(0),
  
  /** P50 (median) duration in milliseconds */
  p50DurationMs: z.number().min(0),
  
  /** P95 duration in milliseconds */
  p95DurationMs: z.number().min(0),
  
  /** P99 duration in milliseconds */
  p99DurationMs: z.number().min(0),
  
  /** Average memory delta in bytes */
  avgMemoryDeltaBytes: z.number().optional(),
  
  /** Success rate (0-1) */
  successRate: z.number().min(0).max(1).optional(),
  
  /** Time period for this summary */
  timePeriod: z.object({
    start: z.date(),
    end: z.date(),
  }),
});

export type PerformanceSummary = z.infer<typeof PerformanceSummarySchema>;

/**
 * Default performance thresholds
 */
export const DEFAULT_PERFORMANCE_THRESHOLDS: PerformanceThreshold[] = [
  {
    metricName: 'api_response_time',
    warningThreshold: 1000,
    criticalThreshold: 3000,
    unit: 'ms',
    enabled: true,
  },
  {
    metricName: 'database_query_time',
    warningThreshold: 500,
    criticalThreshold: 2000,
    unit: 'ms',
    enabled: true,
  },
  {
    metricName: 'memory_usage',
    warningThreshold: 500 * 1024 * 1024, // 500MB
    criticalThreshold: 1024 * 1024 * 1024, // 1GB
    unit: 'bytes',
    enabled: true,
  },
  {
    metricName: 'cpu_usage',
    warningThreshold: 70,
    criticalThreshold: 90,
    unit: 'percentage',
    enabled: true,
  },
];

/**
 * Global performance tracker instance
 */
export const performanceTracker = new PerformanceTracker();

/**
 * Decorator for tracking function performance
 */
export function trackPerformance(operationName?: string) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    const operation = operationName || `${target.constructor.name}.${propertyKey}`;
    
    descriptor.value = async function (...args: any[]) {
      const profileId = performanceTracker.startProfile(operation);
      
      try {
        const result = await originalMethod.apply(this, args);
        performanceTracker.endProfile(profileId);
        return result;
      } catch (error) {
        performanceTracker.endProfile(profileId);
        throw error;
      }
    };
    
    return descriptor;
  };
}

/**
 * Utility function to measure execution time
 */
export async function measureExecutionTime<T>(
  fn: () => Promise<T> | T,
  operationName: string
): Promise<{ result: T; durationMs: number }> {
  const profileId = performanceTracker.startProfile(operationName);
  
  try {
    const result = await fn();
    const profile = performanceTracker.endProfile(profileId);
    
    return {
      result,
      durationMs: profile?.durationMs || 0,
    };
  } catch (error) {
    performanceTracker.endProfile(profileId);
    throw error;
  }
}
