import { z } from 'zod';
import { logger } from '../observability/logger';

/**
 * Configuration Loader
 * Centralized configuration management with validation
 */

/**
 * Environment Schema
 */
export const EnvironmentSchema = z.enum(['development', 'staging', 'production', 'test']);
export type Environment = z.infer<typeof EnvironmentSchema>;

/**
 * Application Configuration Schema
 */
export const AppConfigSchema = z.object({
  // Environment
  env: EnvironmentSchema.default('development'),
  nodeEnv: z.string().default('development'),
  
  // Server
  port: z.number().int().positive().default(3000),
  host: z.string().default('0.0.0.0'),
  
  // Database
  databaseUrl: z.string().url(),
  databasePoolMin: z.number().int().min(0).default(2),
  databasePoolMax: z.number().int().positive().default(10),
  
  // Redis
  redisUrl: z.string().url(),
  redisPassword: z.string().optional(),
  redisTls: z.boolean().default(false),
  
  // AI Services
  geminiApiKey: z.string().min(1),
  geminiModel: z.string().default('gemini-2.0-flash-exp'),
  embeddingModel: z.string().default('embedding-001'),
  embeddingDimensions: z.number().int().default(768),
  
  // Memory System
  memoryMaxPerProject: z.number().int().positive().default(1000),
  memoryDefaultTopK: z.number().int().positive().default(5),
  memoryMinSimilarity: z.number().min(0).max(1).default(0.5),
  memoryRecencyWeight: z.number().min(0).max(1).default(0.1),
  
  // APB System
  apbMaxConcurrentBuilds: z.number().int().positive().default(5),
  apbDefaultTimeout: z.number().int().positive().default(3600000), // 1 hour
  apbMaxRetries: z.number().int().min(0).default(3),
  
  // Security
  jwtSecret: z.string().min(32),
  jwtExpiresIn: z.string().default('7d'),
  corsOrigins: z.array(z.string()).default(['http://localhost:3000']),
  
  // Observability
  metricsEnabled: z.boolean().default(true),
  metricsPort: z.number().int().positive().default(9090),
  logLevel: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),
  
  // Feature Flags
  features: z.object({
    memorySystem: z.boolean().default(true),
    autonomousHealing: z.boolean().default(true),
    councilDebates: z.boolean().default(true),
    vectorSearch: z.boolean().default(true),
  }).default({}),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

/**
 * Load and validate configuration from environment variables
 */
export function loadConfig(): AppConfig {
  const rawConfig = {
    // Environment
    env: process.env.NODE_ENV || 'development',
    nodeEnv: process.env.NODE_ENV || 'development',
    
    // Server
    port: parseInt(process.env.PORT || '3000', 10),
    host: process.env.HOST || '0.0.0.0',
    
    // Database
    databaseUrl: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/axiom',
    databasePoolMin: parseInt(process.env.DATABASE_POOL_MIN || '2', 10),
    databasePoolMax: parseInt(process.env.DATABASE_POOL_MAX || '10', 10),
    
    // Redis
    redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
    redisPassword: process.env.REDIS_PASSWORD,
    redisTls: process.env.REDIS_TLS === 'true',
    
    // AI Services
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash-exp',
    embeddingModel: process.env.EMBEDDING_MODEL || 'embedding-001',
    embeddingDimensions: parseInt(process.env.EMBEDDING_DIMENSIONS || '768', 10),
    
    // Memory System
    memoryMaxPerProject: parseInt(process.env.MEMORY_MAX_PER_PROJECT || '1000', 10),
    memoryDefaultTopK: parseInt(process.env.MEMORY_DEFAULT_TOP_K || '5', 10),
    memoryMinSimilarity: parseFloat(process.env.MEMORY_MIN_SIMILARITY || '0.5'),
    memoryRecencyWeight: parseFloat(process.env.MEMORY_RECENCY_WEIGHT || '0.1'),
    
    // APB System
    apbMaxConcurrentBuilds: parseInt(process.env.APB_MAX_CONCURRENT_BUILDS || '5', 10),
    apbDefaultTimeout: parseInt(process.env.APB_DEFAULT_TIMEOUT || '3600000', 10),
    apbMaxRetries: parseInt(process.env.APB_MAX_RETRIES || '3', 10),
    
    // Security
    jwtSecret: process.env.JWT_SECRET || 'development-secret-change-in-production',
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    corsOrigins: process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : ['http://localhost:3000'],
    
    // Observability
    metricsEnabled: process.env.METRICS_ENABLED !== 'false',
    metricsPort: parseInt(process.env.METRICS_PORT || '9090', 10),
    logLevel: (process.env.LOG_LEVEL || 'info') as any,
    
    // Feature Flags
    features: {
      memorySystem: process.env.FEATURE_MEMORY_SYSTEM !== 'false',
      autonomousHealing: process.env.FEATURE_AUTONOMOUS_HEALING !== 'false',
      councilDebates: process.env.FEATURE_COUNCIL_DEBATES !== 'false',
      vectorSearch: process.env.FEATURE_VECTOR_SEARCH !== 'false',
    },
  };

  try {
    const config = AppConfigSchema.parse(rawConfig);
    logger.info('Configuration loaded and validated successfully');
    return config;
  } catch (error) {
    if (error instanceof z.ZodError) {
      logger.error({ errors: error.errors }, 'Configuration validation failed');
      throw new Error(`Invalid configuration: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
    }
    throw error;
  }
}

/**
 * Get configuration value by path
 */
export function getConfigValue<K extends keyof AppConfig>(key: K, config?: AppConfig): AppConfig[K] {
  const cfg = config || loadConfig();
  return cfg[key];
}

/**
 * Check if feature is enabled
 */
export function isFeatureEnabled(feature: keyof AppConfig['features'], config?: AppConfig): boolean {
  const cfg = config || loadConfig();
  return cfg.features[feature] ?? false;
}

/**
 * Get environment
 */
export function getEnvironment(config?: AppConfig): Environment {
  const cfg = config || loadConfig();
  return cfg.env;
}

/**
 * Check if production environment
 */
export function isProduction(config?: AppConfig): boolean {
  return getEnvironment(config) === 'production';
}

/**
 * Check if development environment
 */
export function isDevelopment(config?: AppConfig): boolean {
  return getEnvironment(config) === 'development';
}
