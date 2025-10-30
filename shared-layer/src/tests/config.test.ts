/**
 * Configuration Tests
 * Tests for configuration loading, validation, and defaults
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import { AppConfigSchema, loadConfig } from '../config/loader';
import { DEFAULT_QUALITY_GATES } from '../config/qualityGates';
import {
  DEFAULT_MEMORY_CONFIG,
  DEFAULT_APB_CONFIG,
  DEFAULT_DATABASE_CONFIG,
  DEFAULT_REDIS_CONFIG,
  DEFAULT_SECURITY_CONFIG,
} from '../config/schema';

describe('Configuration Loader', () => {
  beforeEach(() => {
    // Reset environment variables before each test
    delete process.env.NODE_ENV;
    delete process.env.PORT;
    delete process.env.DATABASE_URL;
    delete process.env.REDIS_URL;
    delete process.env.GEMINI_API_KEY;
  });
  
  it('should load config with default values', () => {
    // Set minimal required env vars
    process.env.DATABASE_URL = 'postgresql://localhost:5432/test';
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.GEMINI_API_KEY = 'test-key';
    
    const config = loadConfig();
    
    expect(config.env).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.embeddingModel).toBe('embedding-001');
    expect(config.embeddingDimensions).toBe(768);
  });
  
  it('should validate config schema correctly', () => {
    const validConfig = {
      env: 'production',
      port: 8080,
      databaseUrl: 'postgresql://localhost:5432/axiom',
      redisUrl: 'redis://localhost:6379',
      geminiApiKey: 'valid-api-key',
      embeddingModel: 'embedding-001',
      embeddingDimensions: 768,
      memoryMaxPerProject: 1000,
    };
    
    const result = AppConfigSchema.safeParse(validConfig);
    expect(result.success).toBe(true);
  });
  
  it('should reject invalid config', () => {
    const invalidConfig = {
      env: 'invalid-env', // Invalid enum value
      port: -1, // Invalid negative port
      databaseUrl: 'not-a-url',
      redisUrl: 'also-not-a-url',
      geminiApiKey: '',
    };
    
    const result = AppConfigSchema.safeParse(invalidConfig);
    expect(result.success).toBe(false);
  });
});

describe('Quality Gates', () => {
  it('should have correct default code quality thresholds', () => {
    expect(DEFAULT_QUALITY_GATES.codeQuality.minTestCoverage).toBe(80);
    expect(DEFAULT_QUALITY_GATES.codeQuality.maxCyclomaticComplexity).toBe(10);
  });
  
  it('should have correct default security thresholds', () => {
    expect(DEFAULT_QUALITY_GATES.security.maxCriticalVulnerabilities).toBe(0);
    expect(DEFAULT_QUALITY_GATES.security.maxHighVulnerabilities).toBe(2);
    expect(DEFAULT_QUALITY_GATES.security.minSecurityScore).toBe(80);
  });
  
  it('should have correct default performance thresholds', () => {
    expect(DEFAULT_QUALITY_GATES.performance.maxBuildTime).toBe(300000); // 5 minutes
    expect(DEFAULT_QUALITY_GATES.performance.maxBundleSize).toBe(5242880); // 5MB
  });
});

describe('Memory Configuration', () => {
  it('should have correct default memory config', () => {
    expect(DEFAULT_MEMORY_CONFIG.embeddingModel).toBe('embedding-001');
    expect(DEFAULT_MEMORY_CONFIG.embeddingDimensions).toBe(768);
    expect(DEFAULT_MEMORY_CONFIG.maxMemoriesPerProject).toBe(1000);
    expect(DEFAULT_MEMORY_CONFIG.defaultTopK).toBe(5);
    expect(DEFAULT_MEMORY_CONFIG.minSimilarity).toBe(0.5);
  });
});

describe('APB Configuration', () => {
  it('should have correct default APB config', () => {
    expect(DEFAULT_APB_CONFIG.maxConcurrentBuilds).toBe(5);
    expect(DEFAULT_APB_CONFIG.enableMemoryIntegration).toBe(true);
    expect(DEFAULT_APB_CONFIG.healingMaxAttempts).toBe(3);
  });
  
  it('should have correct phase timeouts', () => {
    expect(DEFAULT_APB_CONFIG.phaseTimeouts.blueprint).toBe(300000); // 5 min
    expect(DEFAULT_APB_CONFIG.phaseTimeouts.implementation).toBe(1800000); // 30 min
    expect(DEFAULT_APB_CONFIG.phaseTimeouts.quality).toBe(600000); // 10 min
  });
});

describe('Database Configuration', () => {
  it('should have correct default database config', () => {
    expect(DEFAULT_DATABASE_CONFIG.poolMin).toBe(2);
    expect(DEFAULT_DATABASE_CONFIG.poolMax).toBe(10);
    expect(DEFAULT_DATABASE_CONFIG.connectionTimeout).toBe(10000);
    expect(DEFAULT_DATABASE_CONFIG.enableLogging).toBe(false);
  });
});

describe('Redis Configuration', () => {
  it('should have correct default Redis config', () => {
    expect(DEFAULT_REDIS_CONFIG.maxRetries).toBe(3);
    expect(DEFAULT_REDIS_CONFIG.retryDelay).toBe(1000);
    expect(DEFAULT_REDIS_CONFIG.enableOfflineQueue).toBe(true);
  });
  
  it('should have correct key TTLs', () => {
    expect(DEFAULT_REDIS_CONFIG.keyTTLs.session).toBe(86400); // 24 hours
    expect(DEFAULT_REDIS_CONFIG.keyTTLs.cache).toBe(3600); // 1 hour
    expect(DEFAULT_REDIS_CONFIG.keyTTLs.lock).toBe(300); // 5 minutes
  });
});

describe('Security Configuration', () => {
  it('should have correct default security config', () => {
    expect(DEFAULT_SECURITY_CONFIG.jwtExpiresIn).toBe('24h');
    expect(DEFAULT_SECURITY_CONFIG.bcryptRounds).toBe(10);
    expect(DEFAULT_SECURITY_CONFIG.enableRateLimiting).toBe(true);
  });
  
  it('should have correct rate limiting defaults', () => {
    expect(DEFAULT_SECURITY_CONFIG.rateLimitWindowMs).toBe(900000); // 15 minutes
    expect(DEFAULT_SECURITY_CONFIG.rateLimitMaxRequests).toBe(100);
  });
});
