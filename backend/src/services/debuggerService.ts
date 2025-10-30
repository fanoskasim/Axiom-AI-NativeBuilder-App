import { EventEmitter } from 'events';
import { spawn, ChildProcess } from 'child_process';
import CDP from 'chrome-remote-interface';
import path from 'path';
import treeKill from 'tree-kill';
import getPort from 'get-port';
import { AppError } from '../middleware/errorHandler';

/**
 * DebuggerService
 * Manages Node.js debugging sessions using Chrome DevTools Protocol
 * 
 * Features:
 * - Start/stop debug sessions with Node.js Inspector
 * - Breakpoint management (set, remove, list)
 * - Execution control (continue, pause, step over/into/out)
 * - Call stack inspection
 * - Variable inspection with scope support
 * - Expression evaluation (REPL)
 * - Real-time debug events via EventEmitter
 */

// ===== Types =====

export interface DebugConfig {
  entryFile: string;           // Main file to debug (e.g., 'src/index.js')
  cwd: string;                 // Working directory (project path)
  args?: string[];             // CLI arguments for the script
  env?: Record<string, string>; // Environment variables
  nodeArgs?: string[];         // Node.js arguments (e.g., --require)
}

export interface DebugSession {
  id: string;
  projectId: string;
  status: 'starting' | 'running' | 'paused' | 'stopped' | 'error';
  debugPort: number;
  pid: number | null;
  startedAt: string;
  stoppedAt: string | null;
  config: DebugConfig;
}

export interface Breakpoint {
  id: string;
  file: string;              // Absolute file path
  line: number;              // Line number (1-indexed)
  enabled: boolean;
  condition?: string;        // Conditional breakpoint expression
  hitCount?: number;
}

export interface StackFrame {
  id: string;
  name: string;              // Function name
  file: string;              // File path
  line: number;              // Line number
  column: number;            // Column number
  scopeId?: string;          // Scope chain ID for variable inspection
}

export interface Variable {
  name: string;
  value: string;
  type: string;              // 'string', 'number', 'object', 'function', etc.
  objectId?: string;         // For expandable objects
  expandable: boolean;
}

export interface EvalResult {
  result: string;
  type: string;
  error?: string;
}

interface DebugSessionInternal extends DebugSession {
  process?: ChildProcess;
  client?: CDP.Client;
  breakpoints: Map<string, Breakpoint>;
  scriptUrls: Map<string, string>; // scriptId -> file path
}

// ===== Events =====

export interface DebuggerEvents {
  'session:started': (session: DebugSession) => void;
  'session:paused': (sessionId: string, location: { file: string; line: number }) => void;
  'session:resumed': (sessionId: string) => void;
  'session:stopped': (sessionId: string) => void;
  'session:error': (sessionId: string, error: Error) => void;
  'breakpoint:hit': (sessionId: string, breakpoint: Breakpoint) => void;
  'console:log': (sessionId: string, message: string, level: 'log' | 'warn' | 'error') => void;
}

// ===== Service =====

class DebuggerService extends EventEmitter {
  private sessions: Map<string, DebugSessionInternal> = new Map();
  private projectSessions: Map<string, string> = new Map(); // projectId -> sessionId

  /**
   * Start a new debug session
   */
  async startDebugging(projectId: string, config: DebugConfig): Promise<DebugSession> {
    // Check if project already has a debug session
    const existingSessionId = this.projectSessions.get(projectId);
    if (existingSessionId) {
      const existingSession = this.sessions.get(existingSessionId);
      if (existingSession && ['starting', 'running', 'paused'].includes(existingSession.status)) {
        throw new AppError(409, 'VALIDATION_ERROR', 'Project already has an active debug session');
      }
    }

    // Generate session ID
    const sessionId = `debug-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    // Find available debug port
    const debugPort = await getPort({ port: getPort.makeRange(9229, 9300) });

    // Create session
    const session: DebugSessionInternal = {
      id: sessionId,
      projectId,
      status: 'starting',
      debugPort,
      pid: null,
      startedAt: new Date().toISOString(),
      stoppedAt: null,
      config,
      breakpoints: new Map(),
      scriptUrls: new Map(),
    };

    this.sessions.set(sessionId, session);
    this.projectSessions.set(projectId, sessionId);

    // Start Node.js with Inspector
    try {
      await this.spawnDebugProcess(session);
      await this.connectDebugger(session);
      
      session.status = 'running';
      this.emit('session:started', this.serializeSession(session));
      
      return this.serializeSession(session);
    } catch (error) {
      session.status = 'error';
      this.emit('session:error', sessionId, error);
      throw error;
    }
  }

  /**
   * Stop a debug session
   */
  async stopDebugging(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    try {
      // Close CDP client
      if (session.client) {
        await session.client.close();
      }

      // Kill process
      if (session.process && session.process.pid) {
        await new Promise<void>((resolve) => {
          treeKill(session.process!.pid!, 'SIGTERM', (err) => {
            if (err) console.error('Error killing debug process:', err);
            resolve();
          });
        });
      }

      session.status = 'stopped';
      session.stoppedAt = new Date().toISOString();
      
      this.projectSessions.delete(session.projectId);
      this.emit('session:stopped', sessionId);
    } catch (error) {
      console.error('Error stopping debug session:', error);
      throw error;
    }
  }

  /**
   * Set a breakpoint
   */
  async setBreakpoint(
    sessionId: string,
    file: string,
    line: number,
    condition?: string
  ): Promise<Breakpoint> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found or not connected');
    }

    const { Debugger } = session.client;

    // Convert file path to scriptId
    const scriptId = await this.getScriptId(session, file);

    // Set breakpoint via CDP
    const response = await Debugger.setBreakpoint({
      location: {
        scriptId,
        lineNumber: line - 1, // CDP uses 0-indexed lines
        columnNumber: 0,
      },
      condition,
    });

    const breakpoint: Breakpoint = {
      id: response.breakpointId,
      file,
      line,
      enabled: true,
      condition,
      hitCount: 0,
    };

    session.breakpoints.set(breakpoint.id, breakpoint);
    return breakpoint;
  }

  /**
   * Remove a breakpoint
   */
  async removeBreakpoint(sessionId: string, breakpointId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.removeBreakpoint({ breakpointId });
    session.breakpoints.delete(breakpointId);
  }

  /**
   * List all breakpoints
   */
  async listBreakpoints(sessionId: string): Promise<Breakpoint[]> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    return Array.from(session.breakpoints.values());
  }

  /**
   * Continue execution (resume)
   */
  async continue(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.resume();
    session.status = 'running';
    this.emit('session:resumed', sessionId);
  }

  /**
   * Pause execution
   */
  async pause(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.pause();
    session.status = 'paused';
  }

  /**
   * Step over (next line, skip function calls)
   */
  async stepOver(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.stepOver();
  }

  /**
   * Step into (enter function calls)
   */
  async stepInto(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.stepInto();
  }

  /**
   * Step out (exit current function)
   */
  async stepOut(sessionId: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    await Debugger.stepOut();
  }

  /**
   * Get call stack
   */
  async getCallStack(sessionId: string): Promise<StackFrame[]> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Debugger } = session.client;
    
    // Get call frames from current pause
    const { callFrames } = await Debugger.getCallFrames();

    const frames: StackFrame[] = callFrames.map((frame) => ({
      id: frame.callFrameId,
      name: frame.functionName || '(anonymous)',
      file: this.getFileFromScriptId(session, frame.location.scriptId),
      line: frame.location.lineNumber + 1, // Convert to 1-indexed
      column: frame.location.columnNumber,
      scopeId: frame.scopeChain[0]?.object?.objectId,
    }));

    return frames;
  }

  /**
   * Get variables in a scope
   */
  async getVariables(sessionId: string, scopeId: string): Promise<Variable[]> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Runtime } = session.client;

    // Get object properties
    const { result } = await Runtime.getProperties({
      objectId: scopeId,
      ownProperties: true,
    });

    const variables: Variable[] = result.map((prop) => ({
      name: prop.name,
      value: this.formatValue(prop.value),
      type: prop.value?.type || 'undefined',
      objectId: prop.value?.objectId,
      expandable: prop.value?.type === 'object' && prop.value?.subtype !== 'null',
    }));

    return variables;
  }

  /**
   * Evaluate an expression in debug context (REPL)
   */
  async evaluateExpression(sessionId: string, expression: string): Promise<EvalResult> {
    const session = this.sessions.get(sessionId);
    if (!session || !session.client) {
      throw new AppError(404, 'NOT_FOUND', 'Debug session not found');
    }

    const { Runtime } = session.client;

    try {
      const { result, exceptionDetails } = await Runtime.evaluate({
        expression,
        includeCommandLineAPI: true,
      });

      if (exceptionDetails) {
        return {
          result: '',
          type: 'error',
          error: exceptionDetails.text || 'Unknown error',
        };
      }

      return {
        result: this.formatValue(result),
        type: result.type,
      };
    } catch (error: any) {
      return {
        result: '',
        type: 'error',
        error: error.message,
      };
    }
  }

  /**
   * Get session info
   */
  getSession(sessionId: string): DebugSession | null {
    const session = this.sessions.get(sessionId);
    return session ? this.serializeSession(session) : null;
  }

  /**
   * List all active sessions
   */
  listSessions(): DebugSession[] {
    return Array.from(this.sessions.values()).map((s) => this.serializeSession(s));
  }

  // ===== Private Helpers =====

  /**
   * Spawn Node.js process with Inspector
   */
  private async spawnDebugProcess(session: DebugSessionInternal): Promise<void> {
    const { config, debugPort } = session;

    // Build Node.js arguments
    const nodeArgs = [
      `--inspect-brk=${debugPort}`, // Start paused, wait for debugger
      ...(config.nodeArgs || []),
      path.resolve(config.cwd, config.entryFile),
      ...(config.args || []),
    ];

    // Spawn Node.js process
    const process = spawn('node', nodeArgs, {
      cwd: config.cwd,
      env: { ...process.env, ...config.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    session.process = process;
    session.pid = process.pid || null;

    // Capture stdout
    process.stdout?.on('data', (data) => {
      const message = data.toString();
      this.emit('console:log', session.id, message, 'log');
    });

    // Capture stderr
    process.stderr?.on('data', (data) => {
      const message = data.toString();
      this.emit('console:log', session.id, message, 'error');
    });

    // Handle process exit
    process.on('exit', (code, signal) => {
      console.log(`Debug process exited with code ${code}, signal ${signal}`);
      session.status = 'stopped';
      session.stoppedAt = new Date().toISOString();
      this.emit('session:stopped', session.id);
    });

    // Handle process errors
    process.on('error', (error) => {
      console.error('Debug process error:', error);
      session.status = 'error';
      this.emit('session:error', session.id, error);
    });
  }

  /**
   * Connect to Node.js Inspector via CDP
   */
  private async connectDebugger(session: DebugSessionInternal): Promise<void> {
    // Wait for debugger to be ready
    await new Promise((resolve) => setTimeout(resolve, 1000));

    try {
      const client = await CDP({ port: session.debugPort });
      session.client = client;

      const { Debugger, Runtime } = client;

      // Enable debugging domains
      await Promise.all([
        Debugger.enable(),
        Runtime.enable(),
      ]);

      // Set up event listeners
      Debugger.paused((params) => {
        session.status = 'paused';
        const location = params.callFrames[0]?.location;
        if (location) {
          const file = this.getFileFromScriptId(session, location.scriptId);
          const line = location.lineNumber + 1;
          this.emit('session:paused', session.id, { file, line });
        }
      });

      Debugger.resumed(() => {
        session.status = 'running';
        this.emit('session:resumed', session.id);
      });

      Debugger.scriptParsed((params) => {
        // Store script URL mapping
        if (params.url && params.url.startsWith('file://')) {
          const filePath = params.url.replace('file://', '');
          session.scriptUrls.set(params.scriptId, filePath);
        }
      });

      Runtime.consoleAPICalled((params) => {
        const message = params.args.map((arg) => this.formatValue(arg)).join(' ');
        const level = params.type as 'log' | 'warn' | 'error';
        this.emit('console:log', session.id, message, level);
      });

    } catch (error) {
      console.error('Failed to connect debugger:', error);
      throw new AppError(500, 'INTERNAL_ERROR', 'Failed to connect to Node.js Inspector');
    }
  }

  /**
   * Get scriptId from file path
   */
  private async getScriptId(session: DebugSessionInternal, file: string): Promise<string> {
    const absolutePath = path.resolve(session.config.cwd, file);
    
    // Find scriptId by file path
    for (const [scriptId, url] of session.scriptUrls.entries()) {
      if (url === absolutePath) {
        return scriptId;
      }
    }

    throw new AppError(404, 'NOT_FOUND', `Script not found: ${file}`);
  }

  /**
   * Get file path from scriptId
   */
  private getFileFromScriptId(session: DebugSessionInternal, scriptId: string): string {
    return session.scriptUrls.get(scriptId) || scriptId;
  }

  /**
   * Format CDP RemoteObject value for display
   */
  private formatValue(value: any): string {
    if (!value) return 'undefined';

    if (value.type === 'string') {
      return `"${value.value}"`;
    }

    if (value.type === 'number' || value.type === 'boolean') {
      return String(value.value);
    }

    if (value.type === 'object') {
      if (value.subtype === 'null') return 'null';
      if (value.subtype === 'array') return `Array(${value.description})`;
      if (value.className) return value.className;
      return value.description || 'Object';
    }

    if (value.type === 'function') {
      return value.description || 'function()';
    }

    return value.description || String(value.value);
  }

  /**
   * Serialize session (remove internal fields)
   */
  private serializeSession(session: DebugSessionInternal): DebugSession {
    return {
      id: session.id,
      projectId: session.projectId,
      status: session.status,
      debugPort: session.debugPort,
      pid: session.pid,
      startedAt: session.startedAt,
      stoppedAt: session.stoppedAt,
      config: session.config,
    };
  }
}

// Export singleton instance
export default new DebuggerService();
