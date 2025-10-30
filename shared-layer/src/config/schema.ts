import { z } from 'zod';

/**
 * Configuration Schemas
 * Centralized schema definitions for configuration validation
 */

/**
 * Agent Runtime Configuration Schema (distinct from AgentConfig in contracts)
 */
export const AgentRuntimeConfigSchema = z.object({
  agentType: z.string(),
  model: z.string().default('gemini-2.0-flash-exp'),
  temperature: z.number().min(0).max(2).default(0.7),
  maxTokens: z.number().int().positive().default(8192),
  systemPrompt: z.string().optional(),
  capabilities: z.array(z.string()).default([]),
  enabled: z.boolean().default(true),
});

export type AgentRuntimeConfig = z.infer<typeof AgentRuntimeConfigSchema>;

/**
 * Memory Configuration Schema
 */
export const MemoryConfigSchema = z.object({
  // Embedding settings
  embeddingModel: z.string().default('embedding-001'),
  embeddingDimensions: z.number().int().default(768),
  embeddingBatchSize: z.number().int().positive().default(10),
  
  // Cache settings
  cacheEnabled: z.boolean().default(true),
  cacheMaxSize: z.number().int().positive().default(1000),
  cacheTTL: z.number().int().positive().default(3600000), // 1 hour
  
  // Storage settings
  maxMemoriesPerProject: z.number().int().positive().default(1000),
  pruneOldMemories: z.boolean().default(true),
  pruneThreshold: z.number().int().positive().default(1200),
  
  // Retrieval settings
  defaultTopK: z.number().int().positive().default(5),
  minSimilarity: z.number().min(0).max(1).default(0.5),
  recencyWeight: z.number().min(0).max(1).default(0.1),
  
  // Vector search settings
  vectorSearchAlgorithm: z.enum(['cosine', 'euclidean', 'dot_product']).default('cosine'),
  vectorIndexType: z.enum(['ivfflat', 'hnsw']).default('ivfflat'),
});

export type MemoryConfig = z.infer<typeof MemoryConfigSchema>;

/**
 * APB Configuration Schema
 */
export const APBConfigSchema = z.object({
  // Build settings
  maxConcurrentBuilds: z.number().int().positive().default(5),
  defaultTimeout: z.number().int().positive().default(3600000), // 1 hour
  maxRetries: z.number().int().min(0).default(3),
  retryDelay: z.number().int().positive().default(5000), // 5 seconds
  
  // Phase timeouts (in milliseconds)
  phaseTimeouts: z.object({
    blueprint: z.number().int().positive().default(300000), // 5 minutes
    scaffolding: z.number().int().positive().default(600000), // 10 minutes
    implementation: z.number().int().positive().default(1800000), // 30 minutes
    quality: z.number().int().positive().default(900000), // 15 minutes
    deployment: z.number().int().positive().default(600000), // 10 minutes
    completion: z.number().int().positive().default(300000), // 5 minutes
  }).default({}),
  
  // Feature flags
  enableMemoryIntegration: z.boolean().default(true),
  enableAutonomousHealing: z.boolean().default(true),
  enableCouncilDebates: z.boolean().default(true),
  enableProgressTracking: z.boolean().default(true),
  enableErrorRecovery: z.boolean().default(true),
  
  // Council settings
  councilMinAgents: z.number().int().min(2).default(3),
  councilMaxAgents: z.number().int().positive().default(7),
  councilConsensusThreshold: z.number().min(0).max(1).default(0.6),
  
  // Healing settings
  healingMaxAttempts: z.number().int().positive().default(3),
  healingTimeout: z.number().int().positive().default(300000), // 5 minutes
  healingConfidenceThreshold: z.number().min(0).max(1).default(0.7),
});

export type APBConfig = z.infer<typeof APBConfigSchema>;

/**
 * Database Configuration Schema
 */
export const DatabaseConfigSchema = z.object({
  url: z.string().url(),
  poolMin: z.number().int().min(0).default(2),
  poolMax: z.number().int().positive().default(10),
  connectionTimeout: z.number().int().positive().default(30000),
  idleTimeout: z.number().int().positive().default(10000),
  ssl: z.boolean().default(false),
  enableLogging: z.boolean().default(false),
});

export type DatabaseConfig = z.infer<typeof DatabaseConfigSchema>;

/**
 * Redis Configuration Schema
 */
export const RedisConfigSchema = z.object({
  url: z.string().url(),
  password: z.string().optional(),
  tls: z.boolean().default(false),
  maxRetries: z.number().int().min(0).default(3),
  retryDelay: z.number().int().positive().default(1000),
  connectionTimeout: z.number().int().positive().default(10000),
  keyPrefix: z.string().default('axiom:'),
});

export type RedisConfig = z.infer<typeof RedisConfigSchema>;

/**
 * Task Queue Configuration Schema
 */
export const TaskQueueConfigSchema = z.object({
  redisUrl: z.string().url(),
  defaultConcurrency: z.number().int().positive().default(5),
  defaultRetryAttempts: z.number().int().min(0).default(3),
  defaultBackoff: z.object({
    type: z.enum(['exponential', 'fixed']).default('exponential'),
    delay: z.number().int().positive().default(1000),
  }).default({}),
  jobTimeoutMs: z.number().int().positive().default(300000), // 5 minutes
  removeOnComplete: z.boolean().default(true),
  removeOnFail: z.boolean().default(false),
});

export type TaskQueueConfig = z.infer<typeof TaskQueueConfigSchema>;

/**
 * Security Configuration Schema
 */
export const SecurityConfigSchema = z.object({
  jwtSecret: z.string().min(32),
  jwtExpiresIn: z.string().default('7d'),
  bcryptRounds: z.number().int().min(10).max(15).default(12),
  corsOrigins: z.array(z.string()).default(['http://localhost:3000']),
  rateLimitWindow: z.number().int().positive().default(60000), // 1 minute
  rateLimitMaxRequests: z.number().int().positive().default(100),
  enableHelmet: z.boolean().default(true),
  enableCsrf: z.boolean().default(true),
});

export type SecurityConfig = z.infer<typeof SecurityConfigSchema>;

/**
 * Observability Configuration Schema
 */
export const ObservabilityConfigSchema = z.object({
  // Logging
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  logFormat: z.enum(['json', 'pretty']).default('json'),
  logToFile: z.boolean().default(false),
  logFilePath: z.string().optional(),
  
  // Metrics
  metricsEnabled: z.boolean().default(true),
  metricsPort: z.number().int().positive().default(9090),
  metricsPath: z.string().default('/metrics'),
  
  // Tracing
  tracingEnabled: z.boolean().default(false),
  tracingEndpoint: z.string().url().optional(),
  tracingSampleRate: z.number().min(0).max(1).default(0.1),
  
  // Health checks
  healthCheckEnabled: z.boolean().default(true),
  healthCheckPath: z.string().default('/health'),
  healthCheckInterval: z.number().int().positive().default(30000), // 30 seconds
});

export type ObservabilityConfig = z.infer<typeof ObservabilityConfigSchema>;

/**
 * Billing Configuration Schema
 */
export const BillingConfigSchema = z.object({
  // Stripe
  stripePublicKey: z.string().optional(),
  stripeSecretKey: z.string().optional(),
  stripeWebhookSecret: z.string().optional(),
  
  // Plans
  plans: z.array(z.object({
    id: z.string(),
    name: z.string(),
    price: z.number().min(0),
    currency: z.string().default('USD'),
    interval: z.enum(['month', 'year']).default('month'),
    features: z.array(z.string()),
    limits: z.object({
      projects: z.number().int().positive(),
      builds: z.number().int().positive(),
      storage: z.number().int().positive(), // in MB
      apiCalls: z.number().int().positive(),
    }),
  })).default([]),
  
  // Free tier
  freeTier: z.object({
    maxProjects: z.number().int().positive().default(3),
    maxBuilds: z.number().int().positive().default(10),
    maxStorage: z.number().int().positive().default(100), // in MB
    maxApiCalls: z.number().int().positive().default(1000),
  }).default({}),
});

export type BillingConfig = z.infer<typeof BillingConfigSchema>;

/**
 * Complete System Configuration Schema
 */
export const SystemConfigSchema = z.object({
  agent: AgentRuntimeConfigSchema.optional(),
  memory: MemoryConfigSchema.default({}),
  apb: APBConfigSchema.default({}),
  database: DatabaseConfigSchema,
  redis: RedisConfigSchema,
  taskQueue: TaskQueueConfigSchema,
  security: SecurityConfigSchema,
  observability: ObservabilityConfigSchema.default({}),
  billing: BillingConfigSchema.optional(),
});

export type SystemConfig = z.infer<typeof SystemConfigSchema>;

/**
 * Default Configurations
 */
export const DEFAULT_MEMORY_CONFIG: MemoryConfig = {
  embeddingModel: 'embedding-001',
  embeddingDimensions: 768,
  embeddingBatchSize: 10,
  cacheEnabled: true,
  cacheMaxSize: 1000,
  cacheTTL: 3600000,
  maxMemoriesPerProject: 1000,
  pruneOldMemories: true,
  pruneThreshold: 1200,
  defaultTopK: 5,
  minSimilarity: 0.5,
  recencyWeight: 0.1,
  vectorSearchAlgorithm: 'cosine',
  vectorIndexType: 'ivfflat',
};

export const DEFAULT_APB_CONFIG: APBConfig = {
  maxConcurrentBuilds: 5,
  defaultTimeout: 3600000,
  maxRetries: 3,
  retryDelay: 5000,
  phaseTimeouts: {
    blueprint: 300000,
    scaffolding: 600000,
    implementation: 1800000,
    quality: 900000,
    deployment: 600000,
    completion: 300000,
  },
  enableMemoryIntegration: true,
  enableAutonomousHealing: true,
  enableCouncilDebates: true,
  enableProgressTracking: true,
  enableErrorRecovery: true,
  councilMinAgents: 3,
  councilMaxAgents: 7,
  councilConsensusThreshold: 0.6,
  healingMaxAttempts: 3,
  healingTimeout: 300000,
  healingConfidenceThreshold: 0.7,
};
