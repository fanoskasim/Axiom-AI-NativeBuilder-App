import { Server as HTTPServer } from 'http';
import { logger } from '@axiom/shared-layer';
import { createApp } from './app';
import env from './config/env';
import { testConnection, disconnectDatabase } from './config/database';
import { connectRedis, disconnectRedis, subscribeToChannel } from './config/redis';
import { WebSocketServer } from './services/websocket/WebSocketServer';

/**
 * Axiom Backend Server
 * Main entry point for the API Gateway
 */

let httpServer: HTTPServer;
let wsServer: WebSocketServer;

async function startServer(): Promise<void> {
  try {
    logger.info('🚀 Starting Axiom Backend Server...');

    // Test database connection (non-blocking for testing)
    const dbConnected = await testConnection();
    if (!dbConnected) {
      logger.warn('⚠️  Database not available - running in limited mode');
    } else {
      logger.info('✅ Database connected');
    }

    // Connect to Redis (non-blocking for testing)
    try {
      await connectRedis();
      logger.info('✅ Redis connected');
    } catch (error) {
      logger.warn('⚠️  Redis not available - running without pub/sub');
    }

    // Create Express app
    const app = createApp();

    // Create HTTP server
    httpServer = app.listen(env.PORT, () => {
      logger.info(`✅ Server listening on port ${env.PORT}`);
      logger.info(`📝 Environment: ${env.NODE_ENV}`);
      logger.info(`🔗 API URL: http://localhost:${env.PORT}/api`);
    });

    // Initialize WebSocket Server
    wsServer = new WebSocketServer(httpServer);
    logger.info('✅ WebSocket server initialized');

    // Initialize Studio Event Bridge (connects ProcessManager/TerminalService to WebSocket)
    const { initializeStudioEventBridge } = await import('./services/websocket/studioEventBridge');
    initializeStudioEventBridge(wsServer.getIO());
    logger.info('✅ Studio event bridge initialized');

    // Subscribe to APB events from Redis and broadcast to WebSocket clients
    try {
      await subscribeToChannel('apb-events', (message) => {
        try {
          const event = JSON.parse(message);
          logger.info('📡 APB event received from Redis', {
            projectId: event.projectId,
            phase: event.phase,
            progress: event.progress,
          });
          
          // Broadcast to all clients in the project room
          wsServer.sendToProject(event.projectId, 'apb:progress', event);
          
          logger.info('📤 APB progress broadcasted to project room', {
            projectId: event.projectId,
            roomName: `project:${event.projectId}`,
          });
        } catch (error) {
          logger.error(error, 'Error broadcasting APB event');
        }
      });
      logger.info('✅ Subscribed to Redis apb-events channel');
    } catch (error) {
      logger.warn('⚠️  Could not subscribe to APB events - builds will work but no progress updates');
    }

    logger.info('✅ Axiom Backend Server started successfully');
    logger.info(`👥 WebSocket: ws://localhost:${env.PORT}`);
  } catch (error) {
    logger.error(error, '❌ Failed to start server');
    process.exit(1);
  }
}

/**
 * Graceful shutdown
 */
async function shutdown(signal: string): Promise<void> {
  logger.info(`${signal} received, shutting down gracefully...`);

  try {
    // Close HTTP server
    if (httpServer) {
      await new Promise<void>((resolve, reject) => {
        httpServer.close((err) => {
          if (err) reject(err);
          else resolve();
        });
      });
      logger.info('HTTP server closed');
    }

    // Close WebSocket server
    if (wsServer) {
      await wsServer.close();
      logger.info('WebSocket server closed');
    }

    // Disconnect from database
    await disconnectDatabase();

    // Disconnect from Redis
    await disconnectRedis();

    logger.info('✅ Graceful shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error(error, 'Error during shutdown');
    process.exit(1);
  }
}

// Handle shutdown signals
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error(error, '❌ Uncaught exception');
  shutdown('UNCAUGHT_EXCEPTION');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error({ reason, promise }, '❌ Unhandled promise rejection');
  shutdown('UNHANDLED_REJECTION');
});

// Start the server
startServer();
