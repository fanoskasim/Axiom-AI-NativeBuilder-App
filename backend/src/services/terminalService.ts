import * as pty from 'node-pty';
import { EventEmitter } from 'events';
import * as os from 'os';
import * as path from 'path';
import { TerminalSession, ErrorCode } from '@axiom/shared-layer';
import { AppError } from '../middleware/errorHandler';

/**
 * TerminalService
 * Manages PTY (pseudo-terminal) sessions for interactive shell access
 * 
 * Features:
 * - Real PTY terminals with node-pty
 * - Shell detection (bash, zsh, powershell, cmd)
 * - Multiple concurrent terminals per project
 * - Input/output streaming
 * - Terminal resizing
 * - Session persistence
 * - Output buffering for reconnection
 */

export interface TerminalOptions {
  id: string;
  projectId: string;
  name?: string;
  cwd: string;
  shell?: string;
  cols?: number;
  rows?: number;
  env?: Record<string, string>;
}

export interface TerminalInfo extends TerminalSession {
  ptyProcess?: pty.IPty;
}

/**
 * Terminal events emitted by TerminalService
 */
export interface TerminalServiceEvents {
  'terminal:created': (terminal: TerminalInfo) => void;
  'terminal:data': (terminalId: string, data: string) => void;
  'terminal:exit': (terminalId: string, exitCode: number) => void;
  'terminal:error': (terminalId: string, error: Error) => void;
}

/**
 * TerminalService - Singleton service for managing all PTY terminals
 */
class TerminalService extends EventEmitter {
  private terminals: Map<string, TerminalInfo> = new Map();
  private projectTerminals: Map<string, Set<string>> = new Map(); // projectId -> Set<terminalId>
  private outputBuffers: Map<string, string[]> = new Map(); // For reconnection support
  private readonly MAX_BUFFER_SIZE = 10000; // Max characters per terminal buffer

  /**
   * Create a new terminal session
   */
  async createTerminal(options: TerminalOptions): Promise<TerminalInfo> {
    // Detect shell if not specified
    const shell = options.shell || this.detectShell();
    
    // Prepare environment
    const env = {
      ...process.env,
      ...options.env,
      TERM: 'xterm-256color',
    };

    // Create terminal info
    const terminalInfo: TerminalInfo = {
      id: options.id,
      projectId: options.projectId,
      name: options.name || `Terminal ${Date.now()}`,
      pid: null,
      cwd: options.cwd,
      shell,
      cols: options.cols || 80,
      rows: options.rows || 24,
      isActive: true,
      createdAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
    };

    try {
      // Spawn PTY process
      const ptyProcess = pty.spawn(shell, [], {
        name: 'xterm-256color',
        cols: terminalInfo.cols,
        rows: terminalInfo.rows,
        cwd: options.cwd,
        env: env as any,
      });

      terminalInfo.pid = ptyProcess.pid;
      terminalInfo.ptyProcess = ptyProcess;

      // Set up event listeners
      this.setupTerminalListeners(terminalInfo, ptyProcess);

      // Store terminal info
      this.terminals.set(terminalInfo.id, terminalInfo);
      
      // Add to project terminals
      if (!this.projectTerminals.has(options.projectId)) {
        this.projectTerminals.set(options.projectId, new Set());
      }
      this.projectTerminals.get(options.projectId)!.add(terminalInfo.id);

      // Initialize output buffer
      this.outputBuffers.set(terminalInfo.id, []);

      this.emit('terminal:created', terminalInfo);

      return terminalInfo;
    } catch (error) {
      throw new AppError(
        500,
        ErrorCode.INTERNAL_ERROR,
        `Failed to create terminal: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  /**
   * Detect the default shell for the current OS
   */
  private detectShell(): string {
    const platform = os.platform();

    if (platform === 'win32') {
      // Windows: try powershell, then cmd
      return process.env.SHELL || 'powershell.exe';
    } else {
      // Unix-like: try user's shell, then fallback to bash
      return process.env.SHELL || '/bin/bash';
    }
  }

  /**
   * Set up event listeners for PTY process
   */
  private setupTerminalListeners(terminalInfo: TerminalInfo, ptyProcess: pty.IPty): void {
    // Handle output data
    ptyProcess.onData((data: string) => {
      this.handleTerminalOutput(terminalInfo.id, data);
      terminalInfo.lastActivityAt = new Date().toISOString();
    });

    // Handle process exit
    ptyProcess.onExit(({ exitCode }) => {
      this.handleTerminalExit(terminalInfo.id, exitCode);
    });
  }

  /**
   * Handle terminal output
   */
  private handleTerminalOutput(terminalId: string, data: string): void {
    // Add to buffer for reconnection support
    const buffer = this.outputBuffers.get(terminalId) || [];
    buffer.push(data);

    // Trim buffer if too large (keep last MAX_BUFFER_SIZE characters)
    const bufferStr = buffer.join('');
    if (bufferStr.length > this.MAX_BUFFER_SIZE) {
      const trimmed = bufferStr.slice(-this.MAX_BUFFER_SIZE);
      this.outputBuffers.set(terminalId, [trimmed]);
    } else {
      this.outputBuffers.set(terminalId, buffer);
    }

    // Emit event for real-time streaming
    this.emit('terminal:data', terminalId, data);
  }

  /**
   * Handle terminal exit
   */
  private handleTerminalExit(terminalId: string, exitCode: number): void {
    const terminalInfo = this.terminals.get(terminalId);
    if (!terminalInfo) return;

    terminalInfo.isActive = false;
    delete terminalInfo.ptyProcess;

    this.emit('terminal:exit', terminalId, exitCode);
  }

  /**
   * Write input to terminal
   */
  writeInput(terminalId: string, data: string): void {
    const terminalInfo = this.terminals.get(terminalId);
    if (!terminalInfo) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
    }

    if (!terminalInfo.ptyProcess) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Terminal is not active');
    }

    terminalInfo.ptyProcess.write(data);
    terminalInfo.lastActivityAt = new Date().toISOString();
  }

  /**
   * Resize terminal
   */
  resizeTerminal(terminalId: string, cols: number, rows: number): void {
    const terminalInfo = this.terminals.get(terminalId);
    if (!terminalInfo) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
    }

    if (!terminalInfo.ptyProcess) {
      throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Terminal is not active');
    }

    terminalInfo.ptyProcess.resize(cols, rows);
    terminalInfo.cols = cols;
    terminalInfo.rows = rows;
    terminalInfo.lastActivityAt = new Date().toISOString();
  }

  /**
   * Kill a terminal session
   */
  async killTerminal(terminalId: string): Promise<void> {
    const terminalInfo = this.terminals.get(terminalId);
    if (!terminalInfo) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
    }

    if (terminalInfo.ptyProcess) {
      try {
        terminalInfo.ptyProcess.kill();
      } catch (error) {
        // Ignore errors if process already dead
        console.warn(`Error killing terminal ${terminalId}:`, error);
      }
    }

    terminalInfo.isActive = false;
    delete terminalInfo.ptyProcess;

    // Remove from project terminals
    const projectTerminalsSet = this.projectTerminals.get(terminalInfo.projectId);
    if (projectTerminalsSet) {
      projectTerminalsSet.delete(terminalId);
      if (projectTerminalsSet.size === 0) {
        this.projectTerminals.delete(terminalInfo.projectId);
      }
    }

    // Clean up after a delay to allow clients to get final output
    setTimeout(() => {
      this.terminals.delete(terminalId);
      this.outputBuffers.delete(terminalId);
    }, 5000);
  }

  /**
   * Get terminal info
   */
  getTerminal(terminalId: string): TerminalInfo | undefined {
    const terminal = this.terminals.get(terminalId);
    if (!terminal) return undefined;

    // Return copy without ptyProcess reference
    const { ptyProcess, ...terminalData } = terminal;
    return terminalData as TerminalInfo;
  }

  /**
   * Get all terminals for a project
   */
  getProjectTerminals(projectId: string): TerminalInfo[] {
    const terminalIds = this.projectTerminals.get(projectId);
    if (!terminalIds) return [];

    const terminals: TerminalInfo[] = [];
    for (const terminalId of terminalIds) {
      const terminal = this.getTerminal(terminalId);
      if (terminal) {
        terminals.push(terminal);
      }
    }

    return terminals;
  }

  /**
   * Get terminal status
   */
  getTerminalStatus(terminalId: string): {
    id: string;
    isActive: boolean;
    pid: number | null;
    uptime: number;
    lastActivity: string | null;
  } {
    const terminal = this.terminals.get(terminalId);
    if (!terminal) {
      throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
    }

    const uptime = Date.now() - new Date(terminal.createdAt).getTime();

    return {
      id: terminal.id,
      isActive: terminal.isActive,
      pid: terminal.pid,
      uptime,
      lastActivity: terminal.lastActivityAt,
    };
  }

  /**
   * Get buffered output for reconnection
   */
  getBufferedOutput(terminalId: string): string {
    const buffer = this.outputBuffers.get(terminalId);
    return buffer ? buffer.join('') : '';
  }

  /**
   * Clear terminal buffer
   */
  clearBuffer(terminalId: string): void {
    this.outputBuffers.set(terminalId, []);
  }

  /**
   * Check if terminal is active
   */
  isTerminalActive(terminalId: string): boolean {
    const terminal = this.terminals.get(terminalId);
    return terminal?.isActive || false;
  }

  /**
   * Kill all terminals for a project
   */
  async killProjectTerminals(projectId: string): Promise<number> {
    const terminalIds = this.projectTerminals.get(projectId);
    if (!terminalIds) return 0;

    const terminalsToKill = Array.from(terminalIds);
    let killedCount = 0;

    for (const terminalId of terminalsToKill) {
      try {
        await this.killTerminal(terminalId);
        killedCount++;
      } catch (error) {
        console.error(`Error killing terminal ${terminalId}:`, error);
      }
    }

    return killedCount;
  }

  /**
   * Clean up inactive terminals (garbage collection)
   */
  cleanup(olderThanMinutes: number = 60): void {
    const cutoffTime = Date.now() - olderThanMinutes * 60 * 1000;

    for (const [terminalId, terminal] of this.terminals.entries()) {
      if (!terminal.isActive) {
        const lastActivity = terminal.lastActivityAt
          ? new Date(terminal.lastActivityAt).getTime()
          : new Date(terminal.createdAt).getTime();

        if (lastActivity < cutoffTime) {
          // Kill and remove terminal
          this.killTerminal(terminalId).catch(err =>
            console.error(`Error cleaning up terminal ${terminalId}:`, err)
          );
        }
      }
    }
  }

  /**
   * Get statistics
   */
  getStats(): {
    totalTerminals: number;
    activeTerminals: number;
    inactiveTerminals: number;
    terminalsPerProject: Record<string, number>;
    totalBufferSize: number;
  } {
    let active = 0;
    let inactive = 0;
    let totalBufferSize = 0;
    const terminalsPerProject: Record<string, number> = {};

    for (const terminal of this.terminals.values()) {
      if (terminal.isActive) {
        active++;
      } else {
        inactive++;
      }

      // Count terminals per project
      terminalsPerProject[terminal.projectId] =
        (terminalsPerProject[terminal.projectId] || 0) + 1;
    }

    // Calculate total buffer size
    for (const buffer of this.outputBuffers.values()) {
      totalBufferSize += buffer.join('').length;
    }

    return {
      totalTerminals: this.terminals.size,
      activeTerminals: active,
      inactiveTerminals: inactive,
      terminalsPerProject,
      totalBufferSize,
    };
  }

  /**
   * Execute a command in a terminal and return output
   * Useful for one-off commands
   */
  async executeCommand(
    projectId: string,
    command: string,
    cwd: string,
    timeout: number = 30000
  ): Promise<{ stdout: string; stderr: string; exitCode: number }> {
    const terminalId = crypto.randomUUID();
    let stdout = '';
    let stderr = '';

    // Create terminal
    const terminal = await this.createTerminal({
      id: terminalId,
      projectId,
      name: `Command: ${command}`,
      cwd,
    });

    return new Promise((resolve, reject) => {
      const timeoutId = setTimeout(() => {
        this.killTerminal(terminalId).catch(() => {});
        reject(new Error(`Command timed out after ${timeout}ms`));
      }, timeout);

      // Collect output
      const dataListener = (tId: string, data: string) => {
        if (tId === terminalId) {
          stdout += data;
        }
      };

      const exitListener = (tId: string, exitCode: number) => {
        if (tId === terminalId) {
          clearTimeout(timeoutId);
          this.removeListener('terminal:data', dataListener);
          this.removeListener('terminal:exit', exitListener);
          
          resolve({ stdout, stderr, exitCode });
        }
      };

      this.on('terminal:data', dataListener);
      this.on('terminal:exit', exitListener);

      // Execute command
      this.writeInput(terminalId, command + '\n');
      
      // Exit after command completes
      setTimeout(() => {
        try {
          this.writeInput(terminalId, 'exit\n');
        } catch (error) {
          // Ignore if terminal already closed
        }
      }, 100);
    });
  }
}

// Export singleton instance
export const terminalService = new TerminalService();

// Clean up inactive terminals every hour
setInterval(() => {
  terminalService.cleanup(60);
}, 60 * 60 * 1000);
