import { z } from 'zod';
import { AgentType, AgentStatus } from './agentContracts';
import { MemoryType } from './memoryContracts';

/**
 * AI Engine Contracts
 * Schemas for AI Engine service requests and responses
 */

/**
 * Agent Execution Request
 */
export const AgentExecutionRequestSchema = z.object({
  agentType: z.nativeEnum(AgentType),
  prompt: z.string().min(1),
  context: z.record(z.any()).default({}),
  projectId: z.string().uuid().optional(),
  timeout: z.number().int().positive().optional(),
  maxRetries: z.number().int().min(0).optional(),
});

export type AgentExecutionRequest = z.infer<typeof AgentExecutionRequestSchema>;

/**
 * Agent Execution Response
 */
export const AgentExecutionResponseSchema = z.object({
  taskId: z.string().uuid(),
  agentType: z.nativeEnum(AgentType),
  status: z.nativeEnum(AgentStatus),
  output: z.any().nullable(),
  reasoning: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  tokensUsed: z.number().int().positive().optional(),
  executionTimeMs: z.number().int().positive(),
  errors: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
});

export type AgentExecutionResponse = z.infer<typeof AgentExecutionResponseSchema>;

/**
 * Batch Agent Execution Request
 */
export const BatchAgentExecutionRequestSchema = z.object({
  tasks: z.array(AgentExecutionRequestSchema).min(1).max(100),
  parallel: z.boolean().default(false),
  stopOnError: z.boolean().default(false),
});

export type BatchAgentExecutionRequest = z.infer<typeof BatchAgentExecutionRequestSchema>;

/**
 * Memory Store Request
 */
export const MemoryStoreRequestSchema = z.object({
  projectId: z.string().uuid(),
  type: z.nativeEnum(MemoryType),
  content: z.string().min(1),
  metadata: z.record(z.any()).optional(),
});

export type MemoryStoreRequest = z.infer<typeof MemoryStoreRequestSchema>;

/**
 * Memory Retrieve Request
 */
export const MemoryRetrieveRequestSchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1),
  limit: z.number().int().positive().max(100).default(10),
  types: z.array(z.nativeEnum(MemoryType)).optional(),
  similarityThreshold: z.number().min(0).max(1).default(0.7),
});

export type MemoryRetrieveRequest = z.infer<typeof MemoryRetrieveRequestSchema>;

/**
 * Context Enrichment Request
 */
export const ContextEnrichmentRequestSchema = z.object({
  projectId: z.string().uuid(),
  taskDescription: z.string().min(1),
  maxMemories: z.number().int().positive().max(20).default(5),
  includeTypes: z.array(z.nativeEnum(MemoryType)).optional(),
  recencyWeight: z.number().min(0).max(1).default(0.1),
});

export type ContextEnrichmentRequest = z.infer<typeof ContextEnrichmentRequestSchema>;

/**
 * Council Debate Request
 */
export const CouncilDebateRequestSchema = z.object({
  topic: z.string().min(1),
  context: z.record(z.any()).default({}),
  participants: z.array(z.nativeEnum(AgentType)).min(2).max(7),
  maxRounds: z.number().int().positive().max(10).default(3),
  consensusThreshold: z.number().min(0).max(1).default(0.6),
  timeout: z.number().int().positive().optional(),
});

export type CouncilDebateRequest = z.infer<typeof CouncilDebateRequestSchema>;

/**
 * Council Debate Response
 */
export const CouncilDebateResponseSchema = z.object({
  debateId: z.string().uuid(),
  topic: z.string(),
  participants: z.array(z.nativeEnum(AgentType)),
  rounds: z.array(z.object({
    roundNumber: z.number().int().positive(),
    proposals: z.array(z.object({
      agent: z.nativeEnum(AgentType),
      proposal: z.string(),
      reasoning: z.string(),
      confidence: z.number().min(0).max(1),
    })),
    votes: z.array(z.object({
      agent: z.nativeEnum(AgentType),
      votedFor: z.nativeEnum(AgentType),
      reasoning: z.string(),
    })),
  })),
  consensus: z.object({
    reached: z.boolean(),
    decision: z.string(),
    confidence: z.number().min(0).max(1),
    supportingAgents: z.array(z.nativeEnum(AgentType)),
  }),
  durationMs: z.number().int().positive(),
  createdAt: z.string().datetime(),
});

export type CouncilDebateResponse = z.infer<typeof CouncilDebateResponseSchema>;

/**
 * Autonomous Healing Request
 */
export const AutonomousHealingRequestSchema = z.object({
  projectId: z.string().uuid(),
  errorContext: z.object({
    errorId: z.string().uuid(),
    errorType: z.string(),
    errorMessage: z.string(),
    stackTrace: z.string().optional(),
    affectedFiles: z.array(z.string()),
    timestamp: z.string().datetime(),
  }),
  maxAttempts: z.number().int().positive().max(5).default(3),
  timeout: z.number().int().positive().optional(),
});

export type AutonomousHealingRequest = z.infer<typeof AutonomousHealingRequestSchema>;

/**
 * Autonomous Healing Response
 */
export const AutonomousHealingResponseSchema = z.object({
  healingId: z.string().uuid(),
  projectId: z.string().uuid(),
  errorId: z.string().uuid(),
  success: z.boolean(),
  attempts: z.array(z.object({
    attemptNumber: z.number().int().positive(),
    strategy: z.string(),
    patch: z.string(),
    confidence: z.number().min(0).max(1),
    verificationResult: z.object({
      success: z.boolean(),
      testsPass: z.boolean(),
      newErrors: z.array(z.string()),
    }).optional(),
  })),
  finalPatch: z.string().optional(),
  healingTimeMs: z.number().int().positive(),
  createdAt: z.string().datetime(),
});

export type AutonomousHealingResponse = z.infer<typeof AutonomousHealingResponseSchema>;

/**
 * Health Check Response
 */
export const HealthCheckResponseSchema = z.object({
  status: z.enum(['healthy', 'degraded', 'unhealthy']),
  version: z.string(),
  uptime: z.number().int().positive(),
  services: z.object({
    database: z.enum(['up', 'down', 'degraded']),
    redis: z.enum(['up', 'down', 'degraded']),
    gemini: z.enum(['up', 'down', 'degraded']),
    memory: z.enum(['up', 'down', 'degraded']),
    queue: z.enum(['up', 'down', 'degraded']),
  }),
  metrics: z.object({
    activeAgents: z.number().int().min(0),
    activeTasks: z.number().int().min(0),
    memoryCount: z.number().int().min(0),
    queueSize: z.number().int().min(0),
  }),
  timestamp: z.string().datetime(),
});

export type HealthCheckResponse = z.infer<typeof HealthCheckResponseSchema>;

/**
 * Error Response
 */
export const ErrorResponseSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.any()).optional(),
    timestamp: z.string().datetime(),
  }),
});

export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

/**
 * Success Response Wrapper
 */
export function createSuccessResponse<T>(data: T) {
  return {
    success: true,
    data,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Error Response Helper
 */
export function createErrorResponse(code: string, message: string, details?: Record<string, any>) {
  return {
    success: false,
    error: {
      code,
      message,
      details,
      timestamp: new Date().toISOString(),
    },
  };
}
