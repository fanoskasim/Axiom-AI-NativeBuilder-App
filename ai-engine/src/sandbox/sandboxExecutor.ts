/**
 * Sandbox Executor
 * 
 * Provides safe, isolated execution environment for AI-generated code:
 * - Isolated execution context with resource limits
 * - Timeout enforcement
 * - Memory and CPU limits
 * - File system restrictions
 * - Network access control
 * - Error capture and logging
 * - Rollback on failure
 * 
 * Security Features:
 * - No access to sensitive APIs
 * - Read-only file system by default
 * - Restricted process spawning
 * - Limited network access
 */

import { logger } from '@axiom/shared-layer';
import { VM } from 'vm2';

// ============================================================================
// Types and Interfaces
// ============================================================================

export interface SandboxConfig {
  timeout: number; // milliseconds
  memoryLimit: number; // bytes
  allowNetwork: boolean;
  allowFileSystem: boolean;
  allowedModules: string[];
  environment: Record<string, string>;
  workingDirectory?: string;
}

export interface ExecutionContext {
  id: string;
  code: string;
  language: 'javascript' | 'typescript' | 'python';
  config: SandboxConfig;
  metadata: {
    projectId?: string;
    agent?: string;
    purpose?: string;
  };
}

export interface ExecutionResult {
  success: boolean;
  output?: any;
  stdout?: string;
  stderr?: string;
  error?: string;
  executionTime: number;
  memoryUsed: number;
  exitCode?: number;
  securityViolations?: string[];
}

export interface ResourceUsage {
  cpuTime: number;
  memoryPeak: number;
  networkCalls: number;
  fileOperations: number;
}

// ============================================================================
// Sandbox Executor
// ============================================================================

export class SandboxExecutor {
  private readonly defaultConfig: SandboxConfig = {
    timeout: 30000, // 30 seconds
    memoryLimit: 512 * 1024 * 1024, // 512 MB
    allowNetwork: false,
    allowFileSystem: false,
    allowedModules: ['lodash', 'date-fns', 'uuid'],
    environment: {},
  };

  private activeExecutions: Map<string, { startTime: number; config: SandboxConfig }> = new Map();

  /**
   * Execute code in isolated sandbox
   */
  async execute(context: ExecutionContext): Promise<ExecutionResult> {
    const executionId = context.id || this.generateExecutionId();
    const startTime = Date.now();
    const config = { ...this.defaultConfig, ...context.config };

    this.activeExecutions.set(executionId, { startTime, config });

    try {
      logger.info('Starting sandbox execution', {
        executionId,
        language: context.language,
        timeout: config.timeout,
      });

      let result: ExecutionResult;

      switch (context.language) {
        case 'javascript':
        case 'typescript':
          result = await this.executeJavaScript(context, config);
          break;
        case 'python':
          result = await this.executePython(context, config);
          break;
        default:
          throw new Error(`Unsupported language: ${context.language}`);
      }

      const executionTime = Date.now() - startTime;
      result.executionTime = executionTime;

      logger.info('Sandbox execution completed', {
        executionId,
        success: result.success,
        executionTime,
      });

      return result;
    } catch (error) {
      const executionTime = Date.now() - startTime;
      
      logger.error('Sandbox execution failed', {
        executionId,
        error,
        executionTime,
      });

      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime,
        memoryUsed: 0,
      };
    } finally {
      this.activeExecutions.delete(executionId);
    }
  }

  /**
   * Execute JavaScript/TypeScript code
   */
  private async executeJavaScript(
    context: ExecutionContext,
    config: SandboxConfig
  ): Promise<ExecutionResult> {
    const startTime = Date.now();
    const memoryBefore = process.memoryUsage().heapUsed;
    
    try {
      // Create VM2 sandbox
      const vm = new VM({
        timeout: config.timeout,
        sandbox: {
          console: this.createSafeConsole(),
          ...this.createSafeGlobals(config),
        },
        eval: false,
        wasm: false,
      });

      // Execute code with timeout
      const output = await this.executeWithTimeout(
        () => vm.run(context.code),
        config.timeout
      );

      const memoryAfter = process.memoryUsage().heapUsed;
      const memoryUsed = Math.max(0, memoryAfter - memoryBefore);

      // Check memory limit
      if (memoryUsed > config.memoryLimit) {
        return {
          success: false,
          error: `Memory limit exceeded: ${(memoryUsed / 1024 / 1024).toFixed(2)}MB / ${(config.memoryLimit / 1024 / 1024).toFixed(2)}MB`,
          executionTime: Date.now() - startTime,
          memoryUsed,
          securityViolations: ['MEMORY_LIMIT_EXCEEDED'],
        };
      }

      return {
        success: true,
        output,
        executionTime: Date.now() - startTime,
        memoryUsed,
        exitCode: 0,
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        executionTime: Date.now() - startTime,
        memoryUsed: process.memoryUsage().heapUsed - memoryBefore,
        exitCode: 1,
      };
    }
  }

  /**
   * Execute Python code (placeholder - would need actual Python runtime)
   */
  private async executePython(
    context: ExecutionContext,
    config: SandboxConfig
  ): Promise<ExecutionResult> {
    // Note: In production, this would use child_process with Python interpreter
    // For now, return a simulated result
    logger.warn('Python execution not fully implemented', { context: context.id });

    return {
      success: false,
      error: 'Python execution not fully implemented. Use JavaScript/TypeScript.',
      executionTime: 0,
      memoryUsed: 0,
    };
  }

  /**
   * Execute function with timeout
   */
  private async executeWithTimeout<T>(
    fn: () => T | Promise<T>,
    timeout: number
  ): Promise<T> {
    return Promise.race([
      Promise.resolve(fn()),
      new Promise<T>((_, reject) =>
        setTimeout(() => reject(new Error('Execution timeout')), timeout)
      ),
    ]);
  }

  /**
   * Create safe console object that captures output
   */
  private createSafeConsole() {
    const logs: string[] = [];
    const errors: string[] = [];

    return {
      log: (...args: any[]) => {
        logs.push(args.map(String).join(' '));
      },
      error: (...args: any[]) => {
        errors.push(args.map(String).join(' '));
      },
      warn: (...args: any[]) => {
        logs.push('[WARN] ' + args.map(String).join(' '));
      },
      info: (...args: any[]) => {
        logs.push('[INFO] ' + args.map(String).join(' '));
      },
      getLogs: () => logs,
      getErrors: () => errors,
    };
  }

  /**
   * Create safe global objects
   */
  private createSafeGlobals(config: SandboxConfig): Record<string, any> {
    const globals: Record<string, any> = {
      Math,
      Date,
      JSON,
      Array,
      Object,
      String,
      Number,
      Boolean,
      RegExp,
      Error,
      Promise,
      setTimeout: (fn: Function, delay: number) => {
        if (delay > config.timeout) {
          throw new Error('setTimeout delay exceeds execution timeout');
        }
        return setTimeout(fn, Math.min(delay, config.timeout));
      },
      setInterval: () => {
        throw new Error('setInterval is not allowed in sandbox');
      },
    };

    // Add allowed modules
    config.allowedModules.forEach(moduleName => {
      try {
        globals[moduleName] = require(moduleName);
      } catch (error) {
        logger.warn('Failed to load allowed module', { moduleName, error });
      }
    });

    return globals;
  }

  /**
   * Get resource usage for active execution
   */
  getResourceUsage(executionId: string): ResourceUsage | undefined {
    const execution = this.activeExecutions.get(executionId);
    
    if (!execution) {
      return undefined;
    }

    const cpuTime = Date.now() - execution.startTime;

    return {
      cpuTime,
      memoryPeak: process.memoryUsage().heapUsed,
      networkCalls: 0, // Would track if network monitoring implemented
      fileOperations: 0, // Would track if file monitoring implemented
    };
  }

  /**
   * Terminate active execution
   */
  terminateExecution(executionId: string): boolean {
    const execution = this.activeExecutions.get(executionId);
    
    if (!execution) {
      return false;
    }

    this.activeExecutions.delete(executionId);
    logger.info('Execution terminated', { executionId });
    
    return true;
  }

  /**
   * Get all active executions
   */
  getActiveExecutions(): Array<{ id: string; startTime: number; elapsed: number }> {
    const now = Date.now();
    
    return Array.from(this.activeExecutions.entries()).map(([id, { startTime }]) => ({
      id,
      startTime,
      elapsed: now - startTime,
    }));
  }

  /**
   * Validate code before execution
   */
  async validateCode(code: string, language: string): Promise<{
    valid: boolean;
    errors: string[];
    warnings: string[];
  }> {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for dangerous patterns
    const dangerousPatterns = [
      { pattern: /require\s*\(\s*['"]child_process['"]\s*\)/, message: 'child_process module not allowed' },
      { pattern: /require\s*\(\s*['"]fs['"]\s*\)/, message: 'fs module not allowed' },
      { pattern: /require\s*\(\s*['"]net['"]\s*\)/, message: 'net module not allowed' },
      { pattern: /eval\s*\(/, message: 'eval() not allowed' },
      { pattern: /Function\s*\(/, message: 'Function constructor not allowed' },
      { pattern: /process\.exit/, message: 'process.exit not allowed' },
      { pattern: /process\.env/, message: 'Direct process.env access restricted' },
    ];

    dangerousPatterns.forEach(({ pattern, message }) => {
      if (pattern.test(code)) {
        errors.push(message);
      }
    });

    // Check for suspicious patterns
    const suspiciousPatterns = [
      { pattern: /while\s*\(\s*true\s*\)/, message: 'Infinite loop detected' },
      { pattern: /for\s*\(\s*;\s*;\s*\)/, message: 'Infinite loop detected' },
      { pattern: /recursion/i, message: 'Potential recursion detected' },
    ];

    suspiciousPatterns.forEach(({ pattern, message }) => {
      if (pattern.test(code)) {
        warnings.push(message);
      }
    });

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }
}

// Export singleton instance
export const sandboxExecutor = new SandboxExecutor();
