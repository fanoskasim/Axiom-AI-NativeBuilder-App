import { Server } from 'socket.io';
import { processManager } from '../processManager';
import { terminalService } from '../terminalService';
import {
  broadcastProcessOutput,
  broadcastProcessStatus,
  broadcastTerminalOutput,
  broadcastTerminalExit,
} from './studioWebSocketHandler';

/**
 * Studio Event Bridge
 * Connects service EventEmitters to WebSocket broadcasts
 * 
 * This service listens to events from:
 * - ProcessManager (process output, status changes)
 * - TerminalService (terminal output, exit events)
 * - SearchService (search progress)
 * 
 * And broadcasts them to connected WebSocket clients
 */

let bridgeInitialized = false;

/**
 * Initialize the event bridge
 * Should be called once when the WebSocket server starts
 */
export function initializeStudioEventBridge(io: Server): void {
  if (bridgeInitialized) {
    console.log('[Studio Event Bridge] Already initialized, skipping...');
    return;
  }

  console.log('[Studio Event Bridge] Initializing event listeners...');

  // Connect ProcessManager events
  setupProcessManagerBridge(io);

  // Connect TerminalService events
  setupTerminalServiceBridge(io);

  // Connect SearchService events (if needed in future)
  // setupSearchServiceBridge(io);

  bridgeInitialized = true;
  console.log('[Studio Event Bridge] Initialization complete');
}

/**
 * Setup ProcessManager event bridge
 */
function setupProcessManagerBridge(io: Server): void {
  // Broadcast process output in real-time
  processManager.on('process:output', (processId: string, log: any) => {
    broadcastProcessOutput(io, processId, log);
  });

  // Broadcast process status changes
  processManager.on('process:started', (process: any) => {
    broadcastProcessStatus(io, process.id, 'running');
    
    // Also broadcast to project room
    io.to(`project:${process.projectId}`).emit('process:started', {
      processId: process.id,
      projectId: process.projectId,
      type: process.type,
      command: process.command,
      args: process.args,
      pid: process.pid,
      port: process.port,
      timestamp: new Date().toISOString(),
    });
  });

  processManager.on('process:stopped', (processId: string, exitCode: number | null, signal: string | null) => {
    broadcastProcessStatus(io, processId, 'stopped');
    
    const process = processManager.getProcess(processId);
    if (process) {
      io.to(`project:${process.projectId}`).emit('process:stopped', {
        processId,
        projectId: process.projectId,
        exitCode,
        signal,
        timestamp: new Date().toISOString(),
      });
    }
  });

  processManager.on('process:crashed', (processId: string, exitCode: number) => {
    broadcastProcessStatus(io, processId, 'crashed');
    
    const process = processManager.getProcess(processId);
    if (process) {
      io.to(`project:${process.projectId}`).emit('process:crashed', {
        processId,
        projectId: process.projectId,
        exitCode,
        timestamp: new Date().toISOString(),
      });
    }
  });

  processManager.on('process:error', (processId: string, error: Error) => {
    const process = processManager.getProcess(processId);
    if (process) {
      io.to(`project:${process.projectId}`).emit('process:error', {
        processId,
        projectId: process.projectId,
        error: error.message,
        timestamp: new Date().toISOString(),
      });
    }
  });

  console.log('[Studio Event Bridge] ProcessManager events connected');
}

/**
 * Setup TerminalService event bridge
 */
function setupTerminalServiceBridge(io: Server): void {
  // Broadcast terminal output in real-time
  terminalService.on('terminal:data', (terminalId: string, data: string) => {
    broadcastTerminalOutput(io, terminalId, data);
  });

  // Broadcast terminal creation
  terminalService.on('terminal:created', (terminal: any) => {
    io.to(`project:${terminal.projectId}`).emit('terminal:created', {
      terminalId: terminal.id,
      projectId: terminal.projectId,
      name: terminal.name,
      shell: terminal.shell,
      pid: terminal.pid,
      cols: terminal.cols,
      rows: terminal.rows,
      timestamp: new Date().toISOString(),
    });
  });

  // Broadcast terminal exit
  terminalService.on('terminal:exit', (terminalId: string, exitCode: number) => {
    broadcastTerminalExit(io, terminalId, exitCode);
    
    // Also broadcast to project room if we can find the terminal
    const terminals = Array.from((terminalService as any).terminals.values());
    const terminal = terminals.find((t: any) => t.id === terminalId);
    if (terminal) {
      io.to(`project:${(terminal as any).projectId}`).emit('terminal:closed', {
        terminalId,
        projectId: (terminal as any).projectId,
        exitCode,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Broadcast terminal errors
  terminalService.on('terminal:error', (terminalId: string, error: Error) => {
    io.to(`terminal:${terminalId}`).emit('terminal:error', {
      terminalId,
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  });

  console.log('[Studio Event Bridge] TerminalService events connected');
}

/**
 * Check if bridge is initialized
 */
export function isStudioEventBridgeInitialized(): boolean {
  return bridgeInitialized;
}
