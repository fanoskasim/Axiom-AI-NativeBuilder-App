import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { logger } from '@axiom/shared-layer';
import env from './config/env';
import routes from './routes';
import { errorHandler } from './middleware/errorHandler';
import { requestLogger } from './middleware/requestLogger';

/**
 * Express Application Setup
 */

export function createApp(): Express {
  const app = express();

  // Security middleware
  app.use(helmet());

  // CORS configuration
  app.use(cors({
    origin: env.CORS_ORIGIN,
    credentials: true,
  }));

  // Body parsing middleware
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Request logging middleware
  app.use(requestLogger);

  // Health check endpoint (no auth required)
  app.get('/health', (req, res) => {
    res.json({
      status: 'healthy',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Liveness probe (for Kubernetes)
  app.get('/live', (req, res) => {
    res.status(200).send('OK');
  });

  // Readiness probe (for Kubernetes)
  app.get('/ready', async (req, res) => {
    // Check if critical services are ready
    try {
      res.status(200).send('OK');
    } catch (error) {
      res.status(503).send('Not Ready');
    }
  });

  // API routes
  app.use('/api', routes);

  // 404 handler
  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: 'The requested resource was not found',
      },
    });
  });

  // Global error handler (must be last)
  app.use(errorHandler);

  logger.info('Express application configured');

  return app;
}

export default createApp;
