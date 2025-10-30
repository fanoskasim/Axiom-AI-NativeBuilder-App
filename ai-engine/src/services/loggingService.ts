import { logger } from '@axiom/shared-layer';

export class LoggingService {
  logAgentExecution(agentType: string, prompt: string, result: any): void {
    logger.info('Agent execution', { agentType, prompt: prompt.substring(0, 100), success: result.success });
  }

  logAPBProgress(sessionId: string, phase: string, status: string): void {
    logger.info('APB progress', { sessionId, phase, status });
  }

  logError(context: string, error: Error): void {
    logger.error(context, { error: error.message, stack: error.stack });
  }
}
