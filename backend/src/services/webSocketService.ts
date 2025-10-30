import { Server as HTTPServer } from 'http';
import { Server as SocketIOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { logger, JWTPayloadSchema } from '@axiom/shared-layer';
import env from '../config/env';

/**
 * WebSocket Service
 * Manages real-time connections between backend and frontend clients
 */

let io: SocketIOServer;

export function initializeWebSocket(httpServer: HTTPServer): SocketIOServer {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN,
      credentials: true,
    },
  });

  // Authentication middleware for WebSocket
  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth.token;

      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const decoded = jwt.verify(token, env.JWT_SECRET) as any;
      const payload = JWTPayloadSchema.parse(decoded);

      // Attach user data to socket
      socket.data.user = {
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
      };

      next();
    } catch (error) {
      logger.error(error, 'WebSocket authentication failed');
      next(new Error('Authentication error: Invalid token'));
    }
  });

  // Connection handler
  io.on('connection', (socket: Socket) => {
    const userId = socket.data.user.userId;
    logger.info({ userId, socketId: socket.id }, 'Client connected');

    // Join user-specific room
    socket.join(`user:${userId}`);

    // Handle project subscription
    socket.on('project:subscribe', (projectId: string) => {
      // TODO: Verify user has access to this project
      socket.join(`project:${projectId}`);
      logger.info({ userId, projectId }, 'Client subscribed to project');
    });

    // Handle project unsubscription
    socket.on('project:unsubscribe', (projectId: string) => {
      socket.leave(`project:${projectId}`);
      logger.info({ userId, projectId }, 'Client unsubscribed from project');
    });

    // Handle disconnection
    socket.on('disconnect', (reason) => {
      logger.info({ userId, socketId: socket.id, reason }, 'Client disconnected');
    });

    // Handle errors
    socket.on('error', (error) => {
      logger.error(error, 'WebSocket error');
    });
  });

  logger.info('✅ WebSocket server initialized');

  return io;
}

/**
 * Broadcast message to specific user
 */
export function broadcastToUser(userId: string, event: string, data: any): void {
  if (io) {
    io.to(`user:${userId}`).emit(event, data);
  }
}

/**
 * Broadcast message to specific project room
 */
export function broadcastToProject(projectId: string, event: string, data: any): void {
  if (io) {
    io.to(`project:${projectId}`).emit(event, data);
  }
}

/**
 * Broadcast to all connected clients
 */
export function broadcastToAll(event: string, data: any): void {
  if (io) {
    io.emit(event, data);
  }
}

/**
 * Get number of connected clients
 */
export async function getConnectedClientsCount(): Promise<number> {
  if (!io) return 0;
  const sockets = await io.fetchSockets();
  return sockets.length;
}

export { io };
export default initializeWebSocket;
