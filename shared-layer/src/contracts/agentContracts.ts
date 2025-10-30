import { z } from 'zod';

/**
 * Agent Types
 */
export enum AgentType {
  STRATEGIST = 'strategist',
  DEVELOPER = 'developer',
  QA = 'qa',
  SECURITY = 'security',
  DEVOPS = 'devops',
  UI = 'ui',
  DEBUGGING = 'debugging',
  COORDINATOR = 'coordinator',
}

/**
 * Agent Status
 */
export enum AgentStatus {
  IDLE = 'idle',
  WORKING = 'working',
  COMPLETED = 'completed',
  FAILED = 'failed',
  BLOCKED = 'blocked',
}

/**
 * Agent Task Schema
 */
export const AgentTaskSchema = z.object({
  id: z.string().uuid(),
  agentType: z.nativeEnum(AgentType),
  description: z.string(),
  context: z.record(z.any()),
  priority: z.number().int().min(1).max(10).default(5),
  dependencies: z.array(z.string().uuid()).default([]),
  createdAt: z.string().datetime(),
  deadline: z.string().datetime().optional(),
});

export type AgentTask = z.infer<typeof AgentTaskSchema>;

/**
 * Agent Result Schema
 */
export const AgentResultSchema = z.object({
  taskId: z.string().uuid(),
  agentType: z.nativeEnum(AgentType),
  status: z.nativeEnum(AgentStatus),
  output: z.any(),
  reasoning: z.string().optional(),
  confidence: z.number().min(0).max(1).optional(),
  executionTimeMs: z.number().int().positive(),
  tokensUsed: z.number().int().nonnegative().optional(),
  errors: z.array(z.string()).default([]),
  warnings: z.array(z.string()).default([]),
  createdAt: z.string().datetime(),
});

export type AgentResult = z.infer<typeof AgentResultSchema>;

/**
 * Agent Configuration Schema
 */
export const AgentConfigSchema = z.object({
  agentType: z.nativeEnum(AgentType),
  model: z.string().default('gemini-2.0-flash-exp'),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().positive().default(8192),
  systemPrompt: z.string().optional(),
  capabilities: z.array(z.string()).default([]),
  enabled: z.boolean().default(true),
});

export type AgentConfig = z.infer<typeof AgentConfigSchema>;

/**
 * Agent Execute Request Schema
 */
export const AgentExecuteRequestSchema = z.object({
  agentType: z.nativeEnum(AgentType),
  prompt: z.string(),
  context: z.record(z.any()).default({}),
  projectId: z.string().uuid().optional(),
  config: AgentConfigSchema.partial().optional(),
});

export type AgentExecuteRequest = z.infer<typeof AgentExecuteRequestSchema>;
