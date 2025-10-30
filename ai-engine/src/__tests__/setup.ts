/**
 * Test Setup and Utilities
 * 
 * Provides common test configuration, mock data, and helper functions
 * for all test suites in the AI Engine.
 */

import { AgentType, AgentStatus, MemoryType } from '@axiom/shared-layer';
import { DecisionType } from '../explainability/explainabilityEngine';

// ============================================================================
// Test Configuration
// ============================================================================

export const testConfig = {
  timeout: 30000, // 30 seconds for async tests
  retries: 2, // Retry flaky tests
  verbose: false, // Set to true for debugging
};

// ============================================================================
// Mock Data Generators
// ============================================================================

/**
 * Create mock agent
 */
export function createMockAgent(type: AgentType = AgentType.DEVELOPER) {
  return {
    type,
    status: AgentStatus.IDLE,
    lastExecution: new Date(),
    successRate: 0.85,
    averageExecutionTime: 5000,
  };
}

/**
 * Create test blueprint
 */
export function createTestBlueprint() {
  return {
    id: 'test-blueprint-1',
    projectId: 'test-project-1',
    name: 'Test Project',
    description: 'A test project for unit testing',
    architecture: {
      pattern: 'layered' as const,
      layers: ['presentation', 'business', 'data'],
      reasoning: 'Layered architecture for clear separation of concerns',
    },
    techStack: {
      frontend: {
        framework: 'React',
        language: 'TypeScript',
        styling: 'TailwindCSS',
      },
      backend: {
        framework: 'Express',
        language: 'TypeScript',
        database: 'PostgreSQL',
      },
      infrastructure: {
        hosting: 'AWS',
        containerization: 'Docker',
        cicd: 'GitHub Actions',
      },
    },
    fileStructure: {
      '/src': 'Source code directory',
      '/src/components': 'React components',
      '/src/services': 'Business logic',
      '/src/models': 'Data models',
    },
    apiEndpoints: [
      {
        path: '/api/users',
        method: 'GET',
        description: 'Get all users',
        authentication: true,
      },
      {
        path: '/api/users/:id',
        method: 'GET',
        description: 'Get user by ID',
        authentication: true,
      },
      {
        path: '/api/users',
        method: 'POST',
        description: 'Create new user',
        authentication: true,
      },
    ],
    security: {
      authentication: 'JWT',
      authorization: 'RBAC',
      dataEncryption: true,
      inputValidation: true,
    },
    deployment: {
      strategy: 'blue-green',
      environments: ['dev', 'staging', 'production'],
      scaling: 'horizontal',
    },
    confidence: 90,
    createdAt: new Date(),
  };
}

/**
 * Create test project data
 */
export function createTestProject() {
  return {
    id: 'test-project-1',
    name: 'Test Project',
    description: 'A test project',
    userId: 'test-user-1',
    status: 'active' as const,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

/**
 * Create test code snippet
 */
export function createTestCode(language: 'javascript' | 'typescript' | 'python' = 'typescript') {
  const snippets = {
    javascript: `
function calculateSum(a, b) {
  return a + b;
}

module.exports = { calculateSum };
`,
    typescript: `
export function calculateSum(a: number, b: number): number {
  return a + b;
}

export class Calculator {
  add(a: number, b: number): number {
    return a + b;
  }
  
  subtract(a: number, b: number): number {
    return a - b;
  }
}
`,
    python: `
def calculate_sum(a, b):
    return a + b

class Calculator:
    def add(self, a, b):
        return a + b
    
    def subtract(self, a, b):
        return a - b
`,
  };

  return snippets[language];
}

/**
 * Create test error
 */
export function createTestError(type: 'runtime' | 'syntax' | 'logic' = 'runtime') {
  const errors = {
    runtime: {
      message: 'Cannot read property "foo" of undefined',
      stack: 'TypeError: Cannot read property "foo" of undefined\n    at Object.<anonymous> (/app/src/index.ts:10:5)',
      type: 'TypeError',
    },
    syntax: {
      message: 'Unexpected token }',
      stack: 'SyntaxError: Unexpected token }\n    at Module._compile (internal/modules/cjs/loader.js:723:23)',
      type: 'SyntaxError',
    },
    logic: {
      message: 'Expected 10 but got 15',
      stack: 'AssertionError: Expected 10 but got 15\n    at Context.<anonymous> (/app/tests/unit.test.ts:25:8)',
      type: 'AssertionError',
    },
  };

  return errors[type];
}

/**
 * Create test memory entry
 */
export function createTestMemory(type: MemoryType = MemoryType.AGENT_EXECUTION) {
  return {
    id: `memory-${Date.now()}`,
    type,
    timestamp: new Date(),
    content: {
      summary: 'Test memory entry',
      details: {
        action: 'test-action',
        result: 'success',
      },
      outcome: 'success' as const,
      confidence: 85,
      learnings: ['Test learning 1', 'Test learning 2'],
    },
    metadata: {
      projectId: 'test-project-1',
      agent: AgentType.DEVELOPER,
      sessionId: 'test-session-1',
    },
    tags: ['test', 'unit-test'],
    priority: 75,
    accessCount: 0,
    lastAccessed: new Date(),
  };
}

/**
 * Create test decision
 */
export function createTestDecision(type: DecisionType = DecisionType.TECH_STACK) {
  return {
    id: `decision-${Date.now()}`,
    timestamp: new Date(),
    decisionType: type,
    description: 'Test decision',
    maker: {
      type: 'agent' as const,
      agent: AgentType.STRATEGIST,
    },
    context: {
      projectId: 'test-project-1',
      phase: 'blueprint',
      constraints: ['Budget: $10k', 'Timeline: 3 months'],
      requirements: ['Scalable', 'Secure', 'Fast'],
      availableOptions: 3,
    },
    outcome: {
      status: 'executed' as const,
      actualImpact: 'Positive',
      userSatisfaction: 4,
      timeTaken: 5000,
    },
    relatedDecisions: [],
    impactScore: 85,
    qualityScore: 90,
    metadata: {},
  };
}

// ============================================================================
// Test Helpers
// ============================================================================

/**
 * Wait for specified milliseconds
 */
export function wait(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 */
export async function retry<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  delayMs: number = 1000
): Promise<T> {
  let lastError: Error | undefined;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      if (attempt < maxRetries - 1) {
        await wait(delayMs * Math.pow(2, attempt));
      }
    }
  }

  throw lastError || new Error('Retry failed');
}

/**
 * Create spy function
 */
export function createSpy<T extends (...args: any[]) => any>() {
  const calls: Array<{ args: Parameters<T>; result?: ReturnType<T>; error?: Error }> = [];

  const spy = ((...args: Parameters<T>) => {
    const call: any = { args };
    try {
      const result = undefined; // Would call actual function in real implementation
      call.result = result;
      calls.push(call);
      return result;
    } catch (error) {
      call.error = error instanceof Error ? error : new Error(String(error));
      calls.push(call);
      throw error;
    }
  }) as T & {
    calls: typeof calls;
    callCount: number;
    reset: () => void;
  };

  Object.defineProperty(spy, 'calls', { get: () => calls });
  Object.defineProperty(spy, 'callCount', { get: () => calls.length });
  spy.reset = () => calls.length = 0;

  return spy;
}

/**
 * Assert throws async
 */
export async function assertThrowsAsync(
  fn: () => Promise<any>,
  expectedError?: string | RegExp
): Promise<void> {
  try {
    await fn();
    throw new Error('Expected function to throw but it did not');
  } catch (error) {
    if (error instanceof Error && error.message === 'Expected function to throw but it did not') {
      throw error;
    }

    if (expectedError) {
      const message = error instanceof Error ? error.message : String(error);
      if (typeof expectedError === 'string') {
        if (!message.includes(expectedError)) {
          throw new Error(`Expected error message to include "${expectedError}" but got "${message}"`);
        }
      } else {
        if (!expectedError.test(message)) {
          throw new Error(`Expected error message to match ${expectedError} but got "${message}"`);
        }
      }
    }
  }
}

/**
 * Deep clone object
 */
export function deepClone<T>(obj: T): T {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * Generate random string
 */
export function randomString(length: number = 10): string {
  return Math.random().toString(36).substring(2, 2 + length);
}

/**
 * Generate random number
 */
export function randomNumber(min: number = 0, max: number = 100): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// ============================================================================
// Test Assertions
// ============================================================================

/**
 * Assert value is defined
 */
export function assertDefined<T>(value: T | undefined | null, message?: string): asserts value is T {
  if (value === undefined || value === null) {
    throw new Error(message || 'Expected value to be defined');
  }
}

/**
 * Assert arrays are equal
 */
export function assertArraysEqual<T>(actual: T[], expected: T[], message?: string): void {
  if (actual.length !== expected.length) {
    throw new Error(message || `Array lengths differ: expected ${expected.length}, got ${actual.length}`);
  }

  for (let i = 0; i < actual.length; i++) {
    if (actual[i] !== expected[i]) {
      throw new Error(message || `Arrays differ at index ${i}: expected ${expected[i]}, got ${actual[i]}`);
    }
  }
}

/**
 * Assert object contains properties
 */
export function assertObjectContains(actual: any, expected: Partial<any>, message?: string): void {
  for (const key in expected) {
    if (!(key in actual)) {
      throw new Error(message || `Expected object to contain key "${key}"`);
    }
    if (actual[key] !== expected[key]) {
      throw new Error(message || `Expected ${key} to be ${expected[key]}, got ${actual[key]}`);
    }
  }
}

// ============================================================================
// Performance Testing
// ============================================================================

/**
 * Measure execution time
 */
export async function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
  const start = Date.now();
  const result = await fn();
  const duration = Date.now() - start;
  return { result, duration };
}

/**
 * Assert execution time within limit
 */
export async function assertTimeLimit<T>(
  fn: () => Promise<T>,
  maxMs: number,
  message?: string
): Promise<T> {
  const { result, duration } = await measureTime(fn);
  
  if (duration > maxMs) {
    throw new Error(message || `Execution took ${duration}ms, expected < ${maxMs}ms`);
  }

  return result;
}

// ============================================================================
// Mock Services
// ============================================================================

/**
 * Create mock memory service
 */
export function createMockMemoryService() {
  const memories = new Map();

  return {
    storeMemory: jest.fn(async (type, content, metadata, options) => {
      const memory = createTestMemory(type);
      memory.content = content;
      memory.metadata = metadata;
      memories.set(memory.id, memory);
      return memory;
    }),
    getMemory: jest.fn(async (id) => memories.get(id)),
    queryMemories: jest.fn(async (query) => Array.from(memories.values())),
    deleteMemory: jest.fn(async (id) => memories.delete(id)),
  };
}

/**
 * Create mock agent executor
 */
export function createMockAgentExecutor() {
  return {
    execute: jest.fn(async (agent, context) => ({
      success: true,
      output: 'Mock agent output',
      confidence: 85,
      duration: 1000,
    })),
  };
}

// ============================================================================
// Cleanup
// ============================================================================

/**
 * Cleanup resources after test
 */
export function cleanup() {
  // Clear any global state
  // Reset singletons if needed
  // Close connections
}

// Export test utilities
export default {
  config: testConfig,
  createMockAgent,
  createTestBlueprint,
  createTestProject,
  createTestCode,
  createTestError,
  createTestMemory,
  createTestDecision,
  wait,
  retry,
  createSpy,
  assertThrowsAsync,
  deepClone,
  randomString,
  randomNumber,
  assertDefined,
  assertArraysEqual,
  assertObjectContains,
  measureTime,
  assertTimeLimit,
  createMockMemoryService,
  createMockAgentExecutor,
  cleanup,
};
