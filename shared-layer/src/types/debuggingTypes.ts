/**
 * Debugging Types - Debugging and error handling type definitions
 * 
 * This module contains types for debugging, error tracking, and
 * diagnostic operations.
 */

import { z } from 'zod';

/**
 * Debug level
 */
export enum DebugLevel {
  VERBOSE = 'verbose',
  DEBUG = 'debug',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
}

export const DebugLevelSchema = z.nativeEnum(DebugLevel);

/**
 * Error severity
 */
export enum ErrorSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export const ErrorSeveritySchema = z.nativeEnum(ErrorSeverity);

/**
 * Error category
 */
export enum ErrorCategory {
  SYNTAX = 'syntax',
  RUNTIME = 'runtime',
  TYPE = 'type',
  LOGIC = 'logic',
  SECURITY = 'security',
  PERFORMANCE = 'performance',
  NETWORK = 'network',
  DATABASE = 'database',
  CONFIGURATION = 'configuration',
  EXTERNAL_SERVICE = 'external_service',
}

export const ErrorCategorySchema = z.nativeEnum(ErrorCategory);

/**
 * Stack frame
 */
export const StackFrameSchema = z.object({
  /** File path */
  file: z.string(),
  
  /** Line number */
  line: z.number().int().positive(),
  
  /** Column number */
  column: z.number().int().positive().optional(),
  
  /** Function name */
  functionName: z.string().optional(),
  
  /** Source code snippet */
  codeSnippet: z.string().optional(),
});

export type StackFrame = z.infer<typeof StackFrameSchema>;

/**
 * Error details
 */
export const ErrorDetailsSchema = z.object({
  /** Error ID */
  id: z.string().uuid(),
  
  /** Error message */
  message: z.string(),
  
  /** Error name/type */
  name: z.string(),
  
  /** Error severity */
  severity: ErrorSeveritySchema,
  
  /** Error category */
  category: ErrorCategorySchema,
  
  /** Stack trace */
  stack: z.array(StackFrameSchema).optional(),
  
  /** Raw stack string */
  stackString: z.string().optional(),
  
  /** Timestamp */
  timestamp: z.date(),
  
  /** Context information */
  context: z.record(z.any()).optional(),
  
  /** User ID (if applicable) */
  userId: z.string().uuid().optional(),
  
  /** Request ID (for correlation) */
  requestId: z.string().uuid().optional(),
  
  /** Additional metadata */
  metadata: z.record(z.any()).optional(),
});

export type ErrorDetails = z.infer<typeof ErrorDetailsSchema>;

/**
 * Debug session
 */
export const DebugSessionSchema = z.object({
  /** Session ID */
  id: z.string().uuid(),
  
  /** Project ID */
  projectId: z.string().uuid(),
  
  /** Session name */
  name: z.string(),
  
  /** Debug level */
  level: DebugLevelSchema,
  
  /** Start time */
  startTime: z.date(),
  
  /** End time */
  endTime: z.date().optional(),
  
  /** Active */
  active: z.boolean().default(true),
  
  /** Breakpoints */
  breakpoints: z.array(z.object({
    file: z.string(),
    line: z.number().int().positive(),
    condition: z.string().optional(),
    enabled: z.boolean().default(true),
  })).default([]),
  
  /** Watch expressions */
  watchExpressions: z.array(z.string()).default([]),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type DebugSession = z.infer<typeof DebugSessionSchema>;

/**
 * Debug log entry
 */
export const DebugLogEntrySchema = z.object({
  /** Entry ID */
  id: z.string().uuid(),
  
  /** Session ID */
  sessionId: z.string().uuid(),
  
  /** Log level */
  level: DebugLevelSchema,
  
  /** Timestamp */
  timestamp: z.date(),
  
  /** Message */
  message: z.string(),
  
  /** Source location */
  source: z.object({
    file: z.string(),
    line: z.number().int().positive().optional(),
    column: z.number().int().positive().optional(),
  }).optional(),
  
  /** Data payload */
  data: z.record(z.any()).optional(),
  
  /** Stack trace (for errors) */
  stack: z.array(StackFrameSchema).optional(),
});

export type DebugLogEntry = z.infer<typeof DebugLogEntrySchema>;

/**
 * Diagnostic report
 */
export const DiagnosticReportSchema = z.object({
  /** Report ID */
  id: z.string().uuid(),
  
  /** Project ID */
  projectId: z.string().uuid(),
  
  /** Report type */
  reportType: z.enum([
    'error_analysis',
    'performance_analysis',
    'dependency_analysis',
    'security_analysis',
    'code_quality',
  ]),
  
  /** Generated at */
  generatedAt: z.date(),
  
  /** Summary */
  summary: z.string(),
  
  /** Findings */
  findings: z.array(z.object({
    severity: ErrorSeveritySchema,
    category: z.string(),
    description: z.string(),
    location: z.object({
      file: z.string(),
      line: z.number().int().positive().optional(),
    }).optional(),
    recommendation: z.string().optional(),
  })),
  
  /** Statistics */
  statistics: z.record(z.number()),
  
  /** Recommendations */
  recommendations: z.array(z.string()),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type DiagnosticReport = z.infer<typeof DiagnosticReportSchema>;

/**
 * Debugging configuration
 */
export const DebugConfigSchema = z.object({
  /** Enable debugging */
  enabled: z.boolean().default(false),
  
  /** Debug level */
  level: DebugLevelSchema.default(DebugLevel.INFO),
  
  /** Log to console */
  logToConsole: z.boolean().default(true),
  
  /** Log to file */
  logToFile: z.boolean().default(false),
  
  /** Log file path */
  logFilePath: z.string().optional(),
  
  /** Max log size in bytes */
  maxLogSize: z.number().int().positive().default(10 * 1024 * 1024), // 10MB
  
  /** Enable stack traces */
  enableStackTraces: z.boolean().default(true),
  
  /** Stack trace depth */
  stackTraceDepth: z.number().int().positive().default(10),
  
  /** Enable source maps */
  enableSourceMaps: z.boolean().default(true),
  
  /** Capture context */
  captureContext: z.boolean().default(true),
});

export type DebugConfig = z.infer<typeof DebugConfigSchema>;

/**
 * Default debug configuration
 */
export const DEFAULT_DEBUG_CONFIG: DebugConfig = {
  enabled: false,
  level: DebugLevel.INFO,
  logToConsole: true,
  logToFile: false,
  maxLogSize: 10 * 1024 * 1024,
  enableStackTraces: true,
  stackTraceDepth: 10,
  enableSourceMaps: true,
  captureContext: true,
};
