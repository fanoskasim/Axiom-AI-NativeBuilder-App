import { z } from 'zod';

/**
 * Memory Contracts for Axiom AI Engine
 * 
 * Single source of truth for all memory-related data structures.
 * Uses Zod schemas for runtime validation and type inference.
 */

/**
 * Memory Type Enum Schema
 * 
 * Comprehensive list of all memory types used across Axiom platform.
 * Consolidated from original API types and ai-engine internal types.
 */
export const MemoryTypeSchema = z.enum([
  // Original API memory types
  'user_goal',
  'code_snippet',
  'error_message',
  'architecture_decision',
  'agent_conversation',
  'test_result',
  'security_finding',
  'deployment_config',
  
  // AI Engine internal memory types (from MemoryManager)
  'agent_execution',      // Agent task execution results
  'council_decision',     // Multi-agent council decisions
  'apb_phase',           // APB phase completion results
  'healing_session',     // Self-healing session records
  'code_pattern',        // Reusable code patterns learned
  'error_resolution',    // Error resolution strategies
  'decision_explanation', // Decision reasoning and explanations
  'deployment',          // Deployment records and outcomes
]);

export type MemoryType = z.infer<typeof MemoryTypeSchema>;

/**
 * Memory Type Constants for convenient access
 * 
 * Use these constants instead of string literals for type safety.
 * Example: MemoryType.USER_GOAL instead of 'user_goal'
 */
export const MemoryType = {
  // Original API types
  USER_GOAL: 'user_goal' as const,
  CODE_SNIPPET: 'code_snippet' as const,
  ERROR_MESSAGE: 'error_message' as const,
  ARCHITECTURE_DECISION: 'architecture_decision' as const,
  AGENT_CONVERSATION: 'agent_conversation' as const,
  TEST_RESULT: 'test_result' as const,
  SECURITY_FINDING: 'security_finding' as const,
  DEPLOYMENT_CONFIG: 'deployment_config' as const,
  
  // AI Engine internal types
  AGENT_EXECUTION: 'agent_execution' as const,
  COUNCIL_DECISION: 'council_decision' as const,
  APB_PHASE: 'apb_phase' as const,
  HEALING_SESSION: 'healing_session' as const,
  CODE_PATTERN: 'code_pattern' as const,
  ERROR_RESOLUTION: 'error_resolution' as const,
  DECISION_EXPLANATION: 'decision_explanation' as const,
  DEPLOYMENT: 'deployment' as const,
};

/**
 * Memory Schema - Core memory structure
 */
export const MemorySchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string(),
  embedding: z.array(z.number()).length(768), // Gemini embedding-001 dimension
  metadata: z.record(z.any()).optional(),
  createdAt: z.date(),
});

export type Memory = z.infer<typeof MemorySchema>;

/**
 * Store Memory Options Schema
 */
export const StoreMemoryOptionsSchema = z.object({
  projectId: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string().min(1),
  metadata: z.record(z.any()).optional(),
});

export type StoreMemoryOptions = z.infer<typeof StoreMemoryOptionsSchema>;

/**
 * Retrieve Memory Options Schema
 */
export const RetrieveMemoryOptionsSchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1),
  types: z.array(MemoryTypeSchema).optional(),
  topK: z.number().int().positive().default(5),
  minSimilarity: z.number().min(0).max(1).default(0.5),
  recencyWeight: z.number().min(0).max(1).default(0.1),
});

export type RetrieveMemoryOptions = z.infer<typeof RetrieveMemoryOptionsSchema>;

/**
 * Retrieved Memory Schema
 */
export const RetrievedMemorySchema = z.object({
  id: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string(),
  similarity: z.number().min(0).max(1),
  metadata: z.record(z.any()).optional(),
  createdAt: z.date(),
});

export type RetrievedMemory = z.infer<typeof RetrievedMemorySchema>;

/**
 * Enriched Context Schema
 */
export const EnrichedContextSchema = z.object({
  query: z.string(),
  memories: z.array(RetrievedMemorySchema),
  summary: z.string(),
  sources: z.array(z.string()),
  relevanceScore: z.number().min(0).max(1),
});

export type EnrichedContext = z.infer<typeof EnrichedContextSchema>;

/**
 * Context Query Schema
 */
export const ContextQuerySchema = z.object({
  projectId: z.string().uuid(),
  taskDescription: z.string().min(1),
  contextTypes: z.array(MemoryTypeSchema).optional(),
  maxMemories: z.number().int().positive().default(5),
  recencyWeight: z.number().min(0).max(1).default(0.1),
});

export type ContextQuery = z.infer<typeof ContextQuerySchema>;

/**
 * Memory Statistics Schema
 */
export const MemoryStatsSchema = z.object({
  projectId: z.string().uuid(),
  totalMemories: z.number().int().nonnegative(),
  memoryTypes: z.record(z.number().int().nonnegative()),
  oldestMemory: z.date().nullable(),
  newestMemory: z.date().nullable(),
  averageContentLength: z.number().nonnegative(),
});

export type MemoryStats = z.infer<typeof MemoryStatsSchema>;

/**
 * Embedding Result Schema (for EmbeddingService internal use)
 */
export const EmbeddingResultSchema = z.object({
  text: z.string(),
  embedding: z.array(z.number()),
  dimensions: z.number().int().positive(),
});

export type EmbeddingResult = z.infer<typeof EmbeddingResultSchema>;

/**
 * Batch Embedding Result Schema (for EmbeddingService)
 */
export const BatchEmbeddingResultSchema = z.object({
  embeddings: z.array(EmbeddingResultSchema),
  totalTokens: z.number().int().nonnegative(),
  processingTimeMs: z.number().int().nonnegative(),
});

export type BatchEmbeddingResult = z.infer<typeof BatchEmbeddingResultSchema>;
