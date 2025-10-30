import pino from 'pino';

/**
 * Centralized Logger Configuration
 * Uses Pino for structured JSON logging with performance in mind
 */

const LOG_LEVEL = process.env.LOG_LEVEL || 'info';
const NODE_ENV = process.env.NODE_ENV || 'development';

export const logger = pino({
  level: LOG_LEVEL,
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  // Basic JSON logging without pino-pretty to avoid dependency issues
});

/**
 * Create a child logger with additional context
 */
export function createLogger(context: Record<string, any>) {
  return logger.child(context);
}

/**
 * Log request/response for HTTP
 */
export function logRequest(req: any) {
  logger.info({
    type: 'request',
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('user-agent'),
  }, 'Incoming request');
}

export function logResponse(req: any, res: any, responseTime: number) {
  logger.info({
    type: 'response',
    method: req.method,
    url: req.url,
    statusCode: res.statusCode,
    responseTime,
  }, 'Request completed');
}

/**
 * Log errors with full context
 */
export function logError(error: Error, context?: Record<string, any>) {
  logger.error({
    type: 'error',
    error: {
      name: error.name,
      message: error.message,
      stack: error.stack,
    },
    ...context,
  }, 'Error occurred');
}

/**
 * Log AI agent activity
 */
export function logAgentActivity(agentType: string, action: string, details?: Record<string, any>) {
  logger.info({
    type: 'agent_activity',
    agentType,
    action,
    ...details,
  }, `Agent ${agentType}: ${action}`);
}

/**
 * Log security events
 */
export function logSecurityEvent(event: string, severity: 'low' | 'medium' | 'high' | 'critical', details?: Record<string, any>) {
  logger.warn({
    type: 'security_event',
    event,
    severity,
    ...details,
  }, `Security event: ${event}`);
}

export default logger;
