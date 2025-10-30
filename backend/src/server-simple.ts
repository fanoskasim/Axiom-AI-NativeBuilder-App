import { Server as HTTPServer } from 'http';
import { logger } from '@axiom/shared-layer';
import { createApp } from './app';
import env from './config/env';
import { WebSocketServer } from './services/websocket/WebSocketServer';

/**
 * Simple Axiom Backend Server (without database/Redis)
 * For testing WebSocket functionality
 */

let httpServer: HTTPServer;
let wsServer: WebSocketServer;

async function startServer(): Promise<void> {
  try {
    logger.info('🚀 Starting Axiom Backend Server (Simple Mode)...');

    // Create Express app
    const app = createApp();

    // Create HTTP server
    httpServer = app.listen(env.PORT, '0.0.0.0', () => {
      logger.info(`✅ Server listening on port ${env.PORT}`);
      logger.info(`📝 Environment: ${env.NODE_ENV}`);
      logger.info(`🔗 API URL: http://localhost:${env.PORT}/api`);
    });

    // Initialize WebSocket Server
    wsServer = new WebSocketServer(httpServer);
    logger.info('✅ WebSocket server initialized');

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

// Start the server
startServer();
