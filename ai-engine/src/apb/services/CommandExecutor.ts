import { exec, ExecOptions } from 'child_process';
import { promisify } from 'util';
import { logger } from '@axiom/shared-layer';

const execAsync = promisify(exec);

/**
 * Result of a command execution
 */
export interface CommandResult {
  /** Standard output from the command */
  stdout: string;
  /** Standard error from the command */
  stderr: string;
  /** Exit code (0 = success) */
  exitCode: number;
  /** Execution duration in milliseconds */
  duration: number;
  /** Whether the command succeeded (exitCode === 0) */
  success: boolean;
}

/**
 * Options for command execution
 */
export interface CommandOptions {
  /** Working directory to execute command in */
  cwd: string;
  /** Timeout in milliseconds (default: 300000 = 5 minutes) */
  timeout?: number;
  /** Environment variables to pass to the command */
  env?: Record<string, string>;
  /** Optional label for logging purposes */
  label?: string;
}

/**
 * CommandExecutor - Safely execute system commands with timeout and error handling
 * 
 * Features:
 * - Timeout protection (default 5 minutes)
 * - Error handling and logging
 * - Environment variable injection
 * - Execution duration tracking
 * - Sanitized output for security
 * 
 * Usage:
 * ```typescript
 * const executor = new CommandExecutor();
 * const result = await executor.execute('npm install', {
 *   cwd: '/path/to/project',
 *   timeout: 300000
 * });
 * 
 * if (result.success) {
 *   console.log('Success:', result.stdout);
 * } else {
 *   console.error('Failed:', result.stderr);
 * }
 * ```
 */
export class CommandExecutor {
  private readonly DEFAULT_TIMEOUT = 300000; // 5 minutes
  private readonly MAX_OUTPUT_LENGTH = 10000; // Max chars to log

  /**
   * Execute a system command with proper error handling and timeout
   * 
   * @param command - The command to execute (e.g., 'npm install')
   * @param options - Execution options (cwd, timeout, env, label)
   * @returns Promise<CommandResult> - Result including stdout, stderr, exit code, duration
   * 
   * @example
   * ```typescript
   * const result = await executor.execute('npm install', {
   *   cwd: '/home/user/project',
   *   timeout: 300000,
   *   label: 'Installing dependencies'
   * });
   * ```
   */
  async execute(
    command: string,
    options: CommandOptions
  ): Promise<CommandResult> {
    const startTime = Date.now();
    const timeout = options.timeout || this.DEFAULT_TIMEOUT;
    const label = options.label || command.split(' ')[0];

    logger.info(`[CommandExecutor] Starting: ${label}`, {
      command: this.sanitizeCommand(command),
      cwd: options.cwd,
      timeout,
    });

    try {
      // Prepare execution options
      const execOptions: ExecOptions = {
        cwd: options.cwd,
        timeout,
        maxBuffer: 10 * 1024 * 1024, // 10MB buffer
        env: {
          ...process.env,
          ...options.env,
        },
      };

      // Execute command
      const { stdout, stderr } = await execAsync(command, execOptions);
      const duration = Date.now() - startTime;

      logger.info(`[CommandExecutor] Completed: ${label}`, {
        duration,
        stdoutLength: stdout.length,
        stderrLength: stderr.length,
      });

      return {
        stdout: stdout.toString(),
        stderr: stderr.toString(),
        exitCode: 0,
        duration,
        success: true,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      // Handle timeout
      if (error.killed && error.signal === 'SIGTERM') {
        logger.error(`[CommandExecutor] Timeout: ${label}`, {
          command: this.sanitizeCommand(command),
          timeout,
          duration,
        });

        return {
          stdout: error.stdout || '',
          stderr: `Command timed out after ${timeout}ms`,
          exitCode: 124, // Standard timeout exit code
          duration,
          success: false,
        };
      }

      // Handle execution error
      logger.error(`[CommandExecutor] Failed: ${label}`, {
        command: this.sanitizeCommand(command),
        exitCode: error.code,
        duration,
        error: error.message,
        stderr: this.truncateOutput(error.stderr || error.message),
      });

      return {
        stdout: error.stdout || '',
        stderr: error.stderr || error.message,
        exitCode: error.code || 1,
        duration,
        success: false,
      };
    }
  }

  /**
   * Execute multiple commands in sequence
   * Stops on first failure unless continueOnError is true
   * 
   * @param commands - Array of { command, options } objects
   * @param continueOnError - If true, continues even if a command fails
   * @returns Promise<CommandResult[]> - Results for all commands
   * 
   * @example
   * ```typescript
   * const results = await executor.executeSequence([
   *   { command: 'npm install', options: { cwd: '/path' } },
   *   { command: 'npm run build', options: { cwd: '/path' } }
   * ]);
   * ```
   */
  async executeSequence(
    commands: Array<{ command: string; options: CommandOptions }>,
    continueOnError: boolean = false
  ): Promise<CommandResult[]> {
    const results: CommandResult[] = [];

    for (const { command, options } of commands) {
      const result = await this.execute(command, options);
      results.push(result);

      if (!result.success && !continueOnError) {
        logger.warn('[CommandExecutor] Stopping sequence due to failure', {
          failedCommand: this.sanitizeCommand(command),
          exitCode: result.exitCode,
        });
        break;
      }
    }

    return results;
  }

  /**
   * Check if a command is available in the system
   * 
   * @param command - Command name to check (e.g., 'npm', 'git', 'wrangler')
   * @returns Promise<boolean> - True if command is available
   * 
   * @example
   * ```typescript
   * const hasNpm = await executor.isCommandAvailable('npm');
   * if (!hasNpm) {
   *   throw new Error('npm is not installed');
   * }
   * ```
   */
  async isCommandAvailable(command: string): Promise<boolean> {
    try {
      const checkCommand = process.platform === 'win32' 
        ? `where ${command}` 
        : `which ${command}`;

      const result = await this.execute(checkCommand, {
        cwd: process.cwd(),
        timeout: 5000, // 5 seconds
        label: `Checking ${command}`,
      });

      return result.success;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get version of a command (if it supports --version)
   * 
   * @param command - Command name (e.g., 'npm', 'node', 'git')
   * @returns Promise<string | null> - Version string or null if unavailable
   * 
   * @example
   * ```typescript
   * const nodeVersion = await executor.getCommandVersion('node');
   * console.log('Node version:', nodeVersion); // "v18.17.0"
   * ```
   */
  async getCommandVersion(command: string): Promise<string | null> {
    try {
      const result = await this.execute(`${command} --version`, {
        cwd: process.cwd(),
        timeout: 5000,
        label: `Getting ${command} version`,
      });

      if (result.success) {
        return result.stdout.trim();
      }

      return null;
    } catch (error) {
      return null;
    }
  }

  /**
   * Sanitize command for logging (remove sensitive data)
   * Hides environment variables, API keys, tokens, etc.
   */
  private sanitizeCommand(command: string): string {
    return command
      .replace(/--token[=\s]+[^\s]+/gi, '--token=***')
      .replace(/--key[=\s]+[^\s]+/gi, '--key=***')
      .replace(/--password[=\s]+[^\s]+/gi, '--password=***')
      .replace(/--secret[=\s]+[^\s]+/gi, '--secret=***')
      .replace(/CLOUDFLARE_API_TOKEN=\S+/gi, 'CLOUDFLARE_API_TOKEN=***')
      .replace(/GITHUB_TOKEN=\S+/gi, 'GITHUB_TOKEN=***');
  }

  /**
   * Truncate output for logging to prevent overwhelming logs
   */
  private truncateOutput(output: string): string {
    if (output.length <= this.MAX_OUTPUT_LENGTH) {
      return output;
    }

    const truncated = output.substring(0, this.MAX_OUTPUT_LENGTH);
    return `${truncated}\n... (truncated ${output.length - this.MAX_OUTPUT_LENGTH} characters)`;
  }
}
