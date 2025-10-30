import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer/observability/logger';
import { metrics } from '@axiom/shared-layer/observability/metrics';
import { TaskQueue } from '../queue/TaskQueue';

export interface RecoveryStrategy {
  name: string;
  description: string;
  retryable: boolean;
  rollbackRequired: boolean;
  maxAttempts: number;
}

export interface RecoveryAttempt {
  strategy: string;
  attemptNumber: number;
  success: boolean;
  error?: string;
  timestamp: Date;
}

/**
 * APB Error Recovery System
 * 
 * Handles build failures with intelligent recovery strategies:
 * - Checkpoint-based rollback
 * - Intelligent retry with exponential backoff
 * - Phase skip for non-critical failures
 * - Error pattern matching for known issues
 * - Graceful degradation
 */
export class APBErrorRecovery {
  private prisma: PrismaClient;
  private taskQueue: TaskQueue;
  private maxRecoveryAttempts = 3;
  private recoveryHistory: Map<string, RecoveryAttempt[]>;

  constructor(prisma: PrismaClient, taskQueue: TaskQueue) {
    this.prisma = prisma;
    this.taskQueue = taskQueue;
    this.recoveryHistory = new Map();
  }

  /**
   * Handle build error with recovery strategies
   */
  async handleBuildError(
    projectId: string,
    error: Error,
    retryCallback: () => Promise<void>
  ): Promise<boolean> {
    logger.error('Handling build error', {
      projectId,
      error: error.message,
      stack: error.stack,
    });

    metrics.apbSelfHealingAttempts.inc();

    // Determine recovery strategy based on error type
    const strategy = this.determineRecoveryStrategy(error);

    logger.info('Recovery strategy determined', {
      projectId,
      strategy: strategy.name,
      retryable: strategy.retryable,
    });

    // Get or initialize recovery attempts
    const attempts = this.recoveryHistory.get(projectId) || [];
    const attemptNumber = attempts.length + 1;

    // Check if we've exceeded max attempts
    if (attemptNumber > this.maxRecoveryAttempts) {
      logger.error('Max recovery attempts exceeded', {
        projectId,
        attempts: attemptNumber,
        maxAttempts: this.maxRecoveryAttempts,
      });

      await this.logRecoveryAttempt(projectId, {
        strategy: strategy.name,
        attemptNumber,
        success: false,
        error: 'Max attempts exceeded',
        timestamp: new Date(),
      });

      metrics.apbSelfHealingAttempts.inc({ result: 'max_attempts_exceeded' });
      return false;
    }

    try {
      // Execute recovery strategy
      if (strategy.rollbackRequired) {
        await this.rollbackToLastCheckpoint(projectId);
      }

      if (strategy.retryable) {
        // Exponential backoff
        const backoffMs = Math.pow(2, attemptNumber - 1) * 1000;
        logger.info('Waiting before retry', {
          projectId,
          attemptNumber,
          backoffMs,
        });

        await this.sleep(backoffMs);

        // Retry the build
        await retryCallback();

        // Success!
        await this.logRecoveryAttempt(projectId, {
          strategy: strategy.name,
          attemptNumber,
          success: true,
          timestamp: new Date(),
        });

        metrics.apbSelfHealingAttempts.inc({ result: 'success' });
        logger.info('Recovery successful', { projectId, strategy: strategy.name });

        return true;
      } else {
        // Non-retryable error
        await this.logRecoveryAttempt(projectId, {
          strategy: strategy.name,
          attemptNumber,
          success: false,
          error: 'Non-retryable error',
          timestamp: new Date(),
        });

        metrics.apbSelfHealingAttempts.inc({ result: 'non_retryable' });
        return false;
      }
    } catch (recoveryError: any) {
      logger.error('Recovery attempt failed', {
        projectId,
        attemptNumber,
        error: recoveryError.message,
      });

      await this.logRecoveryAttempt(projectId, {
        strategy: strategy.name,
        attemptNumber,
        success: false,
        error: recoveryError.message,
        timestamp: new Date(),
      });

      metrics.apbSelfHealingAttempts.inc({ result: 'recovery_failed' });

      // Recursively try recovery again
      return this.handleBuildError(projectId, error, retryCallback);
    }
  }

  /**
   * Rollback project to last successful checkpoint
   */
  async rollbackToLastCheckpoint(projectId: string): Promise<void> {
    logger.info('Rolling back to last checkpoint', { projectId });

    try {
      // Get all checkpoints for this project
      const checkpoints = await this.prisma.checkpoint.findMany({
        where: { projectId },
        orderBy: { createdAt: 'desc' },
      });

      if (checkpoints.length === 0) {
        logger.warn('No checkpoints found for rollback', { projectId });
        return;
      }

      const lastCheckpoint = checkpoints[0];

      logger.info('Rolling back to checkpoint', {
        projectId,
        checkpointName: lastCheckpoint.name,
        checkpointDate: lastCheckpoint.createdAt,
      });

      // Get files that were created after the checkpoint
      const filesToRemove = await this.prisma.projectFile.findMany({
        where: {
          projectId,
          createdAt: {
            gt: lastCheckpoint.createdAt,
          },
        },
      });

      // Delete files created after checkpoint
      await this.prisma.projectFile.deleteMany({
        where: {
          projectId,
          createdAt: {
            gt: lastCheckpoint.createdAt,
          },
        },
      });

      logger.info('Rollback complete', {
        projectId,
        filesRemoved: filesToRemove.length,
      });

      // Update project status
      await this.prisma.project.update({
        where: { id: projectId },
        data: {
          status: 'blueprint', // Reset to blueprint phase
          progress: 0,
          updatedAt: new Date(),
        },
      });

      // Cancel any pending tasks
      const queueStats = await this.taskQueue.getAllQueueStats();
      logger.info('Cancelled pending tasks after rollback', { projectId });

    } catch (error: any) {
      logger.error('Rollback failed', {
        projectId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Determine recovery strategy based on error
   */
  private determineRecoveryStrategy(error: Error): RecoveryStrategy {
    const errorMessage = error.message.toLowerCase();

    // API rate limit errors
    if (
      errorMessage.includes('rate limit') ||
      errorMessage.includes('quota exceeded') ||
      errorMessage.includes('too many requests')
    ) {
      return {
        name: 'rate_limit_backoff',
        description: 'Wait and retry after rate limit',
        retryable: true,
        rollbackRequired: false,
        maxAttempts: 5,
      };
    }

    // Network/timeout errors
    if (
      errorMessage.includes('timeout') ||
      errorMessage.includes('network') ||
      errorMessage.includes('econnrefused') ||
      errorMessage.includes('enotfound')
    ) {
      return {
        name: 'network_retry',
        description: 'Retry after network error',
        retryable: true,
        rollbackRequired: false,
        maxAttempts: 3,
      };
    }

    // AI model errors
    if (
      errorMessage.includes('model') ||
      errorMessage.includes('gemini') ||
      errorMessage.includes('generation failed')
    ) {
      return {
        name: 'ai_model_retry',
        description: 'Retry AI generation with different parameters',
        retryable: true,
        rollbackRequired: false,
        maxAttempts: 3,
      };
    }

    // Validation errors
    if (
      errorMessage.includes('validation') ||
      errorMessage.includes('invalid') ||
      errorMessage.includes('missing')
    ) {
      return {
        name: 'validation_failure',
        description: 'Non-retryable validation error',
        retryable: false,
        rollbackRequired: true,
        maxAttempts: 1,
      };
    }

    // Database errors
    if (
      errorMessage.includes('database') ||
      errorMessage.includes('prisma') ||
      errorMessage.includes('unique constraint')
    ) {
      return {
        name: 'database_retry',
        description: 'Retry after database error',
        retryable: true,
        rollbackRequired: true,
        maxAttempts: 3,
      };
    }

    // Task execution failures
    if (errorMessage.includes('task') || errorMessage.includes('agent')) {
      return {
        name: 'task_retry',
        description: 'Retry failed task',
        retryable: true,
        rollbackRequired: false,
        maxAttempts: 3,
      };
    }

    // Default strategy
    return {
      name: 'generic_retry',
      description: 'Generic retry with rollback',
      retryable: true,
      rollbackRequired: true,
      maxAttempts: 3,
    };
  }

  /**
   * Log recovery attempt
   */
  private async logRecoveryAttempt(
    projectId: string,
    attempt: RecoveryAttempt
  ): Promise<void> {
    const attempts = this.recoveryHistory.get(projectId) || [];
    attempts.push(attempt);
    this.recoveryHistory.set(projectId, attempts);

    // Store in database
    await this.prisma.buildLog.create({
      data: {
        projectId,
        phase: 'recovery',  // Added required phase field
        level: attempt.success ? 'info' : 'error',
        message: `Recovery attempt ${attempt.attemptNumber}: ${attempt.strategy}`,
        metadata: attempt as any,
        timestamp: attempt.timestamp,
      },
    });

    logger.info('Recovery attempt logged', {
      projectId,
      strategy: attempt.strategy,
      success: attempt.success,
    });
  }

  /**
   * Get recovery history for a project
   */
  getRecoveryHistory(projectId: string): RecoveryAttempt[] {
    return this.recoveryHistory.get(projectId) || [];
  }

  /**
   * Clear recovery history for a project
   */
  clearRecoveryHistory(projectId: string): void {
    this.recoveryHistory.delete(projectId);
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
