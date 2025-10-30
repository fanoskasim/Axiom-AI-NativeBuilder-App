import { spawn, ChildProcess } from 'child_process';
import { EventEmitter } from 'events';
import treeKill from 'tree-kill';
import getPort from 'get-port';
import { BuildProcess, ProcessStatus, ConsoleLog, ConsoleLogLevel, ErrorCode } from '@axiom/shared-layer';
import { AppError } from '../middleware/errorHandler';

/**
 * ProcessManager Service
 * Manages development processes (dev servers, builds, tests, lints)
 * 
 * Features:
 * - Spawn processes with child_process
 * - Capture stdout/stderr in real-time
 * - Auto port detection for dev servers
 * - Tree-kill for killing process trees
 * - Health checks and auto-restart
 * - Process lifecycle events
 */

export interface ProcessOptions {
  id: string;
  projectId: string;
  type: 'dev' | 'build' | 'test' | 'lint';
  command: string;
  args: string[];
  cwd: string;
  port?: number;
  env?: Record<string, string>;
}

export interface ProcessInfo extends BuildProcess {
  childProcess?: ChildProcess;
}

/**
 * Process events emitted by ProcessManager
 */
export interface ProcessManagerEvents {
  'process:started': (process: ProcessInfo) => void;
  'process:output': (processId: string, log: ConsoleLog) => void;
  'process:stopped': (processId: string, exitCode: number | null, signal: string | null) => void;
  'process:error': (processId: string, error: Error) => void;
  'process:crashed': (processId: string, exitCode: number) => void;
}

/**
 * ProcessManager - Singleton service for managing all build processes
 */
class ProcessManager extends EventEmitter {
  private processes: Map<string, ProcessInfo> = new Map();
  private projectProcesses: Map<string, string> = new Map(); // projectId -> processId
  private logBuffers: Map<string, ConsoleLog[]> = new Map();
  private readonly MAX_LOGS_PER_PROCESS = 1000;

  /**
   * Start a new process
   */
  async startProcess(options: ProcessOptions): Promise<ProcessInfo> {
    // Check if project already has a running process
    const existingProcessId = this.projectProcesses.get(options.projectId);
    if (existingProcessId) {
      const existingProcess = this.processes.get(existingProcessId);
      if (existingProcess && ['starting', 'running'].includes(existingProcess.status)) {
        throw new AppError(
          409,
          ErrorCode.VALIDATION_ERROR,
          'Project already has a running process. Stop it first.'
        );
      }
    }

    // Auto-detect available port for dev servers
    let port = options.port;
    if (options.type === 'dev' && !port) {
      port = await this.findAvailablePort();
    }

    // Create process info
    const processInfo: ProcessInfo = {
      id: options.id,
      projectId: options.projectId,
      type: options.type,
      status: ProcessStatus.STARTING,
      command: options.command,
      args: options.args,
      cwd: options.cwd,
      pid: null,
      port: port || null,
      startedAt: new Date().toISOString(),
      stoppedAt: null,
      exitCode: null,
      error: null,
    };

    // Store process info
    this.processes.set(processInfo.id, processInfo);
    this.projectProcesses.set(options.projectId, processInfo.id);
    this.logBuffers.set(processInfo.id, []);

    try {
      // Spawn the child process
      const childProcess = this.spawnProcess(processInfo, options);
      processInfo.childProcess = childProcess;
      processInfo.pid = childProcess.pid || null;

      // Set up event listeners
      this.setupProcessListeners(processInfo, childProcess);

      // Update status to running after a brief delay
      setTimeout(() => {
        if (processInfo.status === ProcessStatus.STARTING) {
          processInfo.status = ProcessStatus.RUNNING;
          this.emit('process:started', processInfo);
        }
      }, 500);

      return processInfo;
    } catch (error) {
      processInfo.status = ProcessStatus.ERROR;
      processInfo.error = error instanceof Error ? error.message : 'Unknown error';
      this.emit('process:error', processInfo.id, error as Error);
      throw error;
    }
  }

  /**
   * Spawn the child process with proper environment
   */
  private spawnProcess(processInfo: ProcessInfo, options: ProcessOptions): ChildProcess {
    const env = {
      ...process.env,
      ...options.env,
    };

    // Add PORT environment variable for dev servers
    if (processInfo.port) {
      env.PORT = processInfo.port.toString();
    }

    // Spawn process
    const childProcess = spawn(options.command, options.args, {
      cwd: options.cwd,
      env,
      shell: true,
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    return childProcess;
  }

  /**
   * Set up event listeners for child process
   */
  private setupProcessListeners(processInfo: ProcessInfo, childProcess: ChildProcess): void {
    // Handle stdout
    childProcess.stdout?.on('data', (data: Buffer) => {
      this.handleProcessOutput(processInfo.id, 'stdout', data.toString());
    });

    // Handle stderr
    childProcess.stderr?.on('data', (data: Buffer) => {
      this.handleProcessOutput(processInfo.id, 'stderr', data.toString());
    });

    // Handle process exit
    childProcess.on('exit', (code, signal) => {
      this.handleProcessExit(processInfo.id, code, signal);
    });

    // Handle process error
    childProcess.on('error', (error) => {
      this.handleProcessError(processInfo.id, error);
    });

    // Handle spawn error
    childProcess.on('spawn', () => {
      this.addSystemLog(
        processInfo.id,
        ConsoleLogLevel.INFO,
        `Process spawned: ${processInfo.command} ${processInfo.args.join(' ')}`
      );
    });
  }

  /**
   * Handle stdout/stderr output
   */
  private handleProcessOutput(processId: string, source: 'stdout' | 'stderr', data: string): void {
    const lines = data.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      const level = source === 'stderr' ? ConsoleLogLevel.ERROR : ConsoleLogLevel.LOG;
      
      const log: ConsoleLog = {
        id: crypto.randomUUID(),
        processId,
        level,
        message: line,
        timestamp: new Date().toISOString(),
        source,
      };

      // Add to buffer
      const buffer = this.logBuffers.get(processId) || [];
      buffer.push(log);

      // Trim buffer if too large
      if (buffer.length > this.MAX_LOGS_PER_PROCESS) {
        buffer.shift();
      }

      this.logBuffers.set(processId, buffer);

      // Emit event
      this.emit('process:output', processId, log);
    }
  }

  /**
   * Handle process exit
   */
  private handleProcessExit(processId: string, code: number | null, signal: string | null): void {
    const processInfo = this.processes.get(processId);
    if (!processInfo) return;

    processInfo.exitCode = code;
    processInfo.stoppedAt = new Date().toISOString();

    if (code === 0 || signal === 'SIGTERM' || signal === 'SIGINT') {
      // Normal exit
      processInfo.status = ProcessStatus.STOPPED;
      this.addSystemLog(processId, ConsoleLogLevel.INFO, `Process exited with code ${code}`);
    } else {
      // Abnormal exit (crashed)
      processInfo.status = ProcessStatus.CRASHED;
      this.addSystemLog(processId, ConsoleLogLevel.ERROR, `Process crashed with code ${code}`);
      this.emit('process:crashed', processId, code || -1);
    }

    // Clean up
    delete processInfo.childProcess;
    this.emit('process:stopped', processId, code, signal);
  }

  /**
   * Handle process error
   */
  private handleProcessError(processId: string, error: Error): void {
    const processInfo = this.processes.get(processId);
    if (!processInfo) return;

    processInfo.status = ProcessStatus.ERROR;
    processInfo.error = error.message;
    processInfo.stoppedAt = new Date().toISOString();

    this.addSystemLog(processId, ConsoleLogLevel.ERROR, `Process error: ${error.message}`);
    this.emit('process:error', processId, error);
  }

  /**
   * Stop a running process
   */
  async stopProcess(processId: string, signal: 'SIGTERM' | 'SIGKILL' = 'SIGTERM'): Promise<void> {
    const processInfo = this.processes.get(processId);
    if (!processInfo) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Process not found');
    }

    if (processInfo.status === ProcessStatus.STOPPED || processInfo.status === ProcessStatus.STOPPING) {
      return; // Already stopped or stopping
    }

    processInfo.status = ProcessStatus.STOPPING;
    this.addSystemLog(processId, ConsoleLogLevel.INFO, `Stopping process with ${signal}...`);

    const { pid } = processInfo;
    if (!pid) {
      processInfo.status = ProcessStatus.STOPPED;
      return;
    }

    try {
      // Use tree-kill to kill the entire process tree
      await new Promise<void>((resolve, reject) => {
        treeKill(pid, signal, (error) => {
          if (error) {
            // Process might already be dead
            if (error.message.includes('No such process')) {
              resolve();
            } else {
              reject(error);
            }
          } else {
            resolve();
          }
        });
      });

      // Wait a bit for the process to exit
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Force update status if still not stopped
      if (processInfo.status === ProcessStatus.STOPPING) {
        processInfo.status = ProcessStatus.STOPPED;
        processInfo.stoppedAt = new Date().toISOString();
      }
    } catch (error) {
      processInfo.status = ProcessStatus.ERROR;
      processInfo.error = error instanceof Error ? error.message : 'Failed to stop process';
      throw new AppError(500, ErrorCode.INTERNAL_ERROR, `Failed to stop process: ${processInfo.error}`);
    }
  }

  /**
   * Kill a process forcefully
   */
  async killProcess(processId: string): Promise<void> {
    return this.stopProcess(processId, 'SIGKILL');
  }

  /**
   * Get process info
   */
  getProcess(processId: string): ProcessInfo | undefined {
    const process = this.processes.get(processId);
    if (!process) return undefined;

    // Return copy without childProcess reference
    const { childProcess, ...processData } = process;
    return processData as ProcessInfo;
  }

  /**
   * Get process by project ID
   */
  getProcessByProject(projectId: string): ProcessInfo | undefined {
    const processId = this.projectProcesses.get(projectId);
    if (!processId) return undefined;
    return this.getProcess(processId);
  }

  /**
   * Get all processes for a project (including stopped)
   */
  getProjectProcesses(projectId: string): ProcessInfo[] {
    const processes: ProcessInfo[] = [];
    for (const process of this.processes.values()) {
      if (process.projectId === projectId) {
        const { childProcess, ...processData } = process;
        processes.push(processData as ProcessInfo);
      }
    }
    return processes;
  }

  /**
   * Get process logs
   */
  getProcessLogs(processId: string, limit: number = 100): ConsoleLog[] {
    const logs = this.logBuffers.get(processId) || [];
    return logs.slice(-limit);
  }

  /**
   * Clear process logs
   */
  clearProcessLogs(processId: string): void {
    this.logBuffers.set(processId, []);
  }

  /**
   * Check if process is running
   */
  isProcessRunning(processId: string): boolean {
    const process = this.processes.get(processId);
    return process?.status === ProcessStatus.RUNNING || process?.status === ProcessStatus.STARTING || false;
  }

  /**
   * Get health status of a process
   */
  async getProcessHealth(processId: string): Promise<{
    status: ProcessStatus;
    uptime: number;
    memoryUsage?: number;
  }> {
    const process = this.processes.get(processId);
    if (!process) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Process not found');
    }

    const uptime = process.startedAt
      ? Date.now() - new Date(process.startedAt).getTime()
      : 0;

    return {
      status: process.status,
      uptime,
    };
  }

  /**
   * Restart a process
   */
  async restartProcess(processId: string): Promise<ProcessInfo> {
    const process = this.processes.get(processId);
    if (!process) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Process not found');
    }

    // Stop the existing process
    await this.stopProcess(processId);

    // Wait a bit for cleanup
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Start a new process with the same options
    return this.startProcess({
      id: crypto.randomUUID(),
      projectId: process.projectId,
      type: process.type,
      command: process.command,
      args: process.args,
      cwd: process.cwd,
      port: process.port || undefined,
    });
  }

  /**
   * Clean up stopped processes (garbage collection)
   */
  cleanup(olderThanMinutes: number = 60): void {
    const cutoffTime = Date.now() - olderThanMinutes * 60 * 1000;

    for (const [processId, process] of this.processes.entries()) {
      if (
        process.status === ProcessStatus.STOPPED ||
        process.status === ProcessStatus.CRASHED ||
        process.status === ProcessStatus.ERROR
      ) {
        const stoppedAt = process.stoppedAt ? new Date(process.stoppedAt).getTime() : 0;
        if (stoppedAt && stoppedAt < cutoffTime) {
          this.processes.delete(processId);
          this.logBuffers.delete(processId);
          
          // Clean up project mapping if it points to this process
          for (const [projId, procId] of this.projectProcesses.entries()) {
            if (procId === processId) {
              this.projectProcesses.delete(projId);
            }
          }
        }
      }
    }
  }

  /**
   * Find an available port
   */
  private async findAvailablePort(): Promise<number> {
    return await getPort({ port: [3000, 3001, 3002, 3003, 4000, 5000, 8000, 8080] });
  }

  /**
   * Add a system log entry
   */
  private addSystemLog(processId: string, level: ConsoleLogLevel, message: string): void {
    const log: ConsoleLog = {
      id: crypto.randomUUID(),
      processId,
      level,
      message,
      timestamp: new Date().toISOString(),
      source: 'system',
    };

    const buffer = this.logBuffers.get(processId) || [];
    buffer.push(log);
    this.logBuffers.set(processId, buffer);

    this.emit('process:output', processId, log);
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalProcesses: number;
    runningProcesses: number;
    stoppedProcesses: number;
    crashedProcesses: number;
    totalLogs: number;
  } {
    let running = 0;
    let stopped = 0;
    let crashed = 0;
    let totalLogs = 0;

    for (const process of this.processes.values()) {
      if (process.status === ProcessStatus.RUNNING || process.status === ProcessStatus.STARTING) {
        running++;
      } else if (process.status === ProcessStatus.STOPPED) {
        stopped++;
      } else if (process.status === ProcessStatus.CRASHED) {
        crashed++;
      }
    }

    for (const logs of this.logBuffers.values()) {
      totalLogs += logs.length;
    }

    return {
      totalProcesses: this.processes.size,
      runningProcesses: running,
      stoppedProcesses: stopped,
      crashedProcesses: crashed,
      totalLogs,
    };
  }
}

// Export singleton instance
export const processManager = new ProcessManager();

// Clean up processes every hour
setInterval(() => {
  processManager.cleanup(60);
}, 60 * 60 * 1000);
