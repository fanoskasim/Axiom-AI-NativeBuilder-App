import { Socket } from 'socket.io';
import { processManager } from '../processManager';
import { terminalService } from '../terminalService';
import { searchService } from '../searchService';
import { StudioEventType } from '@axiom/shared-layer';

/**
 * Studio WebSocket Handler
 * Handles real-time communication for IDE features:
 * - Process output streaming (stdout/stderr)
 * - Terminal I/O (input/output)
 * - Search progress updates
 * - Preview reload notifications
 */

/**
 * Setup studio-specific WebSocket handlers
 */
export function setupStudioHandlers(socket: Socket): void {
  console.log(`[Studio WebSocket] Setting up handlers for ${socket.id}`);

  // Room management: Join project rooms for targeted broadcasts
  setupRoomHandlers(socket);

  // Process output streaming
  setupProcessHandlers(socket);

  // Terminal I/O streaming
  setupTerminalHandlers(socket);

  // Search progress
  setupSearchHandlers(socket);

  // Preview notifications
  setupPreviewHandlers(socket);
}

/**
 * Room management for project-specific broadcasts
 */
function setupRoomHandlers(socket: Socket): void {
  /**
   * Join a project room to receive project-specific events
   * Event: 'studio:join'
   * Payload: { projectId: string }
   */
  socket.on('studio:join', (data: { projectId: string }) => {
    const { projectId } = data;
    const roomName = `project:${projectId}`;
    
    socket.join(roomName);
    console.log(`[Studio] Socket ${socket.id} joined room ${roomName}`);
    
    socket.emit('studio:joined', {
      projectId,
      roomName,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * Leave a project room
   * Event: 'studio:leave'
   * Payload: { projectId: string }
   */
  socket.on('studio:leave', (data: { projectId: string }) => {
    const { projectId } = data;
    const roomName = `project:${projectId}`;
    
    socket.leave(roomName);
    console.log(`[Studio] Socket ${socket.id} left room ${roomName}`);
    
    socket.emit('studio:left', {
      projectId,
      roomName,
      timestamp: new Date().toISOString(),
    });
  });
}

/**
 * Process output streaming handlers
 */
function setupProcessHandlers(socket: Socket): void {
  /**
   * Subscribe to process output
   * Event: 'process:subscribe'
   * Payload: { processId: string }
   */
  socket.on('process:subscribe', (data: { processId: string }) => {
    const { processId } = data;
    const roomName = `process:${processId}`;
    
    socket.join(roomName);
    console.log(`[Studio] Socket ${socket.id} subscribed to process ${processId}`);
    
    // Send existing logs
    const existingLogs = processManager.getProcessLogs(processId, 100);
    socket.emit('process:logs', {
      processId,
      logs: existingLogs,
      timestamp: new Date().toISOString(),
    });
  });

  /**
   * Unsubscribe from process output
   * Event: 'process:unsubscribe'
   * Payload: { processId: string }
   */
  socket.on('process:unsubscribe', (data: { processId: string }) => {
    const { processId } = data;
    const roomName = `process:${processId}`;
    
    socket.leave(roomName);
    console.log(`[Studio] Socket ${socket.id} unsubscribed from process ${processId}`);
  });
}

/**
 * Terminal I/O streaming handlers
 */
function setupTerminalHandlers(socket: Socket): void {
  /**
   * Subscribe to terminal output
   * Event: 'terminal:subscribe'
   * Payload: { terminalId: string }
   */
  socket.on('terminal:subscribe', (data: { terminalId: string }) => {
    const { terminalId } = data;
    const roomName = `terminal:${terminalId}`;
    
    socket.join(roomName);
    console.log(`[Studio] Socket ${socket.id} subscribed to terminal ${terminalId}`);
    
    // Send buffered output
    const bufferedOutput = terminalService.getBufferedOutput(terminalId);
    if (bufferedOutput) {
      socket.emit('terminal:output', {
        terminalId,
        data: bufferedOutput,
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * Unsubscribe from terminal output
   * Event: 'terminal:unsubscribe'
   * Payload: { terminalId: string }
   */
  socket.on('terminal:unsubscribe', (data: { terminalId: string }) => {
    const { terminalId } = data;
    const roomName = `terminal:${terminalId}`;
    
    socket.leave(roomName);
    console.log(`[Studio] Socket ${socket.id} unsubscribed from terminal ${terminalId}`);
  });

  /**
   * Send input to terminal (alternative to REST API)
   * Event: 'terminal:input'
   * Payload: { terminalId: string, data: string }
   */
  socket.on('terminal:input', (data: { terminalId: string; data: string }) => {
    const { terminalId, data: input } = data;
    
    try {
      terminalService.writeInput(terminalId, input);
      console.log(`[Studio] Sent input to terminal ${terminalId}: ${input.length} bytes`);
    } catch (error) {
      socket.emit('terminal:error', {
        terminalId,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      });
    }
  });

  /**
   * Resize terminal (alternative to REST API)
   * Event: 'terminal:resize'
   * Payload: { terminalId: string, cols: number, rows: number }
   */
  socket.on('terminal:resize', (data: { terminalId: string; cols: number; rows: number }) => {
    const { terminalId, cols, rows } = data;
    
    try {
      terminalService.resizeTerminal(terminalId, cols, rows);
      console.log(`[Studio] Resized terminal ${terminalId}: ${cols}x${rows}`);
    } catch (error) {
      socket.emit('terminal:error', {
        terminalId,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString(),
      });
    }
  });
}

/**
 * Search progress handlers
 */
function setupSearchHandlers(socket: Socket): void {
  /**
   * Subscribe to search updates
   * Event: 'search:subscribe'
   * Payload: { searchId: string }
   */
  socket.on('search:subscribe', (data: { searchId: string }) => {
    const { searchId } = data;
    const roomName = `search:${searchId}`;
    
    socket.join(roomName);
    console.log(`[Studio] Socket ${socket.id} subscribed to search ${searchId}`);
  });

  /**
   * Unsubscribe from search updates
   * Event: 'search:unsubscribe'
   * Payload: { searchId: string }
   */
  socket.on('search:unsubscribe', (data: { searchId: string }) => {
    const { searchId } = data;
    const roomName = `search:${searchId}`;
    
    socket.leave(roomName);
    console.log(`[Studio] Socket ${socket.id} unsubscribed from search ${searchId}`);
  });
}

/**
 * Preview notification handlers
 */
function setupPreviewHandlers(socket: Socket): void {
  /**
   * Subscribe to preview events
   * Event: 'preview:subscribe'
   * Payload: { projectId: string }
   */
  socket.on('preview:subscribe', (data: { projectId: string }) => {
    const { projectId } = data;
    const roomName = `preview:${projectId}`;
    
    socket.join(roomName);
    console.log(`[Studio] Socket ${socket.id} subscribed to preview for project ${projectId}`);
  });

  /**
   * Unsubscribe from preview events
   * Event: 'preview:unsubscribe'
   * Payload: { projectId: string }
   */
  socket.on('preview:unsubscribe', (data: { projectId: string }) => {
    const { projectId } = data;
    const roomName = `preview:${projectId}`;
    
    socket.leave(roomName);
    console.log(`[Studio] Socket ${socket.id} unsubscribed from preview for project ${projectId}`);
  });
}

/**
 * Broadcast process output to all subscribers
 */
export function broadcastProcessOutput(io: any, processId: string, log: any): void {
  const roomName = `process:${processId}`;
  io.to(roomName).emit('process:output', {
    processId,
    log,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Broadcast process status change to all subscribers
 */
export function broadcastProcessStatus(io: any, processId: string, status: string): void {
  const roomName = `process:${processId}`;
  io.to(roomName).emit('process:status', {
    processId,
    status,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Broadcast terminal output to all subscribers
 */
export function broadcastTerminalOutput(io: any, terminalId: string, data: string): void {
  const roomName = `terminal:${terminalId}`;
  io.to(roomName).emit('terminal:output', {
    terminalId,
    data,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Broadcast terminal exit to all subscribers
 */
export function broadcastTerminalExit(io: any, terminalId: string, exitCode: number): void {
  const roomName = `terminal:${terminalId}`;
  io.to(roomName).emit('terminal:exit', {
    terminalId,
    exitCode,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Broadcast preview reload to project subscribers
 */
export function broadcastPreviewReload(io: any, projectId: string, hardRefresh: boolean): void {
  const roomName = `preview:${projectId}`;
  io.to(roomName).emit('preview:reload', {
    projectId,
    hardRefresh,
    timestamp: new Date().toISOString(),
  });
}

/**
 * Broadcast search progress to subscribers
 */
export function broadcastSearchProgress(io: any, searchId: string, progress: any): void {
  const roomName = `search:${searchId}`;
  io.to(roomName).emit('search:progress', {
    searchId,
    progress,
    timestamp: new Date().toISOString(),
  });
}
