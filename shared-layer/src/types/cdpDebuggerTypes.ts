/**
 * CDP Debugger Types
 * Types for Chrome DevTools Protocol based Node.js debugging
 */

import { z } from 'zod';

/**
 * Debug session status
 */
export enum DebugSessionStatus {
  STARTING = 'starting',
  RUNNING = 'running',
  PAUSED = 'paused',
  STOPPED = 'stopped',
  ERROR = 'error',
}

export const DebugSessionStatusSchema = z.nativeEnum(DebugSessionStatus);

/**
 * CDP Debug configuration for starting a debug session
 */
export const CDPDebugConfigSchema = z.object({
  /** Entry file to debug (e.g., 'src/index.js') */
  entryFile: z.string(),
  
  /** Working directory (project path) */
  cwd: z.string(),
  
  /** CLI arguments for the script */
  args: z.array(z.string()).optional(),
  
  /** Environment variables */
  env: z.record(z.string()).optional(),
  
  /** Node.js arguments (e.g., --require) */
  nodeArgs: z.array(z.string()).optional(),
});

export type CDPDebugConfig = z.infer<typeof CDPDebugConfigSchema>;

/**
 * CDP Debug session
 */
export const CDPDebugSessionSchema = z.object({
  /** Session ID */
  id: z.string(),
  
  /** Project ID */
  projectId: z.string(),
  
  /** Session status */
  status: DebugSessionStatusSchema,
  
  /** Debug port (Chrome DevTools Protocol) */
  debugPort: z.number(),
  
  /** Process ID */
  pid: z.number().nullable(),
  
  /** Started at timestamp */
  startedAt: z.string(),
  
  /** Stopped at timestamp */
  stoppedAt: z.string().nullable(),
  
  /** Debug configuration */
  config: CDPDebugConfigSchema,
});

export type CDPDebugSession = z.infer<typeof CDPDebugSessionSchema>;

/**
 * Breakpoint
 */
export const BreakpointSchema = z.object({
  /** Breakpoint ID (from CDP) */
  id: z.string(),
  
  /** Absolute file path */
  file: z.string(),
  
  /** Line number (1-indexed) */
  line: z.number().int().positive(),
  
  /** Enabled status */
  enabled: z.boolean(),
  
  /** Conditional breakpoint expression */
  condition: z.string().optional(),
  
  /** Hit count */
  hitCount: z.number().int().nonnegative().optional(),
});

export type Breakpoint = z.infer<typeof BreakpointSchema>;

/**
 * CDP Stack frame (call stack entry)
 */
export const CDPStackFrameSchema = z.object({
  /** Frame ID (for CDP operations) */
  id: z.string(),
  
  /** Function name */
  name: z.string(),
  
  /** File path */
  file: z.string(),
  
  /** Line number (1-indexed) */
  line: z.number().int().positive(),
  
  /** Column number (0-indexed) */
  column: z.number().int().nonnegative(),
  
  /** Scope ID for variable inspection */
  scopeId: z.string().optional(),
});

export type CDPStackFrame = z.infer<typeof CDPStackFrameSchema>;

/**
 * Variable (for inspection)
 */
export const VariableSchema = z.object({
  /** Variable name */
  name: z.string(),
  
  /** Variable value (formatted string) */
  value: z.string(),
  
  /** Variable type */
  type: z.string(),
  
  /** Object ID (for expandable objects) */
  objectId: z.string().optional(),
  
  /** Whether variable is expandable */
  expandable: z.boolean(),
});

export type Variable = z.infer<typeof VariableSchema>;

/**
 * Expression evaluation result (REPL)
 */
export const EvalResultSchema = z.object({
  /** Result value (formatted) */
  result: z.string(),
  
  /** Result type */
  type: z.string(),
  
  /** Error message (if evaluation failed) */
  error: z.string().optional(),
});

export type EvalResult = z.infer<typeof EvalResultSchema>;

/**
 * Debug event types
 */
export enum DebugEventType {
  SESSION_STARTED = 'session:started',
  SESSION_PAUSED = 'session:paused',
  SESSION_RESUMED = 'session:resumed',
  SESSION_STOPPED = 'session:stopped',
  SESSION_ERROR = 'session:error',
  BREAKPOINT_HIT = 'breakpoint:hit',
  CONSOLE_LOG = 'console:log',
}

/**
 * Console log level
 */
export enum ConsoleLogLevel {
  LOG = 'log',
  WARN = 'warn',
  ERROR = 'error',
}

export const ConsoleLogLevelSchema = z.nativeEnum(ConsoleLogLevel);

/**
 * CDP Debug event payloads
 */
export interface CDPDebugEvents {
  [DebugEventType.SESSION_STARTED]: CDPDebugSession;
  [DebugEventType.SESSION_PAUSED]: {
    sessionId: string;
    location: {
      file: string;
      line: number;
    };
  };
  [DebugEventType.SESSION_RESUMED]: {
    sessionId: string;
  };
  [DebugEventType.SESSION_STOPPED]: {
    sessionId: string;
  };
  [DebugEventType.SESSION_ERROR]: {
    sessionId: string;
    error: Error;
  };
  [DebugEventType.BREAKPOINT_HIT]: {
    sessionId: string;
    breakpoint: Breakpoint;
  };
  [DebugEventType.CONSOLE_LOG]: {
    sessionId: string;
    message: string;
    level: ConsoleLogLevel;
  };
}

/**
 * API request/response types
 */

// Start debug session request
export const StartDebugRequestSchema = z.object({
  entryFile: z.string(),
  args: z.array(z.string()).optional(),
  env: z.record(z.string()).optional(),
  nodeArgs: z.array(z.string()).optional(),
});

export type StartDebugRequest = z.infer<typeof StartDebugRequestSchema>;

// Set breakpoint request
export const SetBreakpointRequestSchema = z.object({
  file: z.string(),
  line: z.number().int().positive(),
  condition: z.string().optional(),
});

export type SetBreakpointRequest = z.infer<typeof SetBreakpointRequestSchema>;

// Evaluate expression request
export const EvaluateExpressionRequestSchema = z.object({
  expression: z.string(),
});

export type EvaluateExpressionRequest = z.infer<typeof EvaluateExpressionRequestSchema>;

// Get variables request
export const GetVariablesRequestSchema = z.object({
  scopeId: z.string(),
});

export type GetVariablesRequest = z.infer<typeof GetVariablesRequestSchema>;

/**
 * API response wrappers
 */
export interface CDPDebugSessionResponse {
  session: CDPDebugSession;
}

export interface CDPBreakpointsResponse {
  breakpoints: Breakpoint[];
}

export interface CDPCallStackResponse {
  stack: CDPStackFrame[];
}

export interface CDPVariablesResponse {
  variables: Variable[];
}

export interface CDPDebugSessionsResponse {
  sessions: CDPDebugSession[];
}

export interface CDPSuccessResponse {
  success: boolean;
}
