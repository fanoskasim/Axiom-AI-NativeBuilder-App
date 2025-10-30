import { Request, Response, NextFunction } from 'express';
import { logger, httpRequestsTotal, httpRequestDuration } from '@axiom/shared-layer';

/**
 * Request Logging Middleware
 * Logs all incoming HTTP requests and tracks metrics
 */

export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();

  // Log request details
  logger.info({
    type: 'request',
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  }, 'Incoming request');

  // Track response
  res.on('finish', () => {
    const duration = (Date.now() - startTime) / 1000; // Convert to seconds
    const statusCode = res.statusCode;

    // Log response
    logger.info({
      type: 'response',
      method: req.method,
      url: req.url,
      statusCode,
      duration,
    }, 'Request completed');

    // Update Prometheus metrics
    const route = req.route?.path || req.path;
    
    httpRequestsTotal.inc({
      method: req.method,
      route,
      status_code: statusCode,
    });

    httpRequestDuration.observe(
      {
        method: req.method,
        route,
        status_code: statusCode,
      },
      duration
    );
  });

  next();
}
