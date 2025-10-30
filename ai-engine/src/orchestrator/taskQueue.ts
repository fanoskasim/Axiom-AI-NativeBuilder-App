import Bull, { Queue, Job } from 'bull';
import { logger } from '@axiom/shared-layer';
import { config } from '../config/env';

export interface TaskData {
  type: string;
  payload: any;
  userId?: string;
  projectId?: string;
}

export class TaskQueue {
  private queue: Queue<TaskData>;

  constructor(queueName: string = 'ai-engine-tasks') {
    this.queue = new Bull<TaskData>(queueName, config.redisUrl, {
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000,
        },
        removeOnComplete: true,
        removeOnFail: false,
      },
    });

    this.setupEventHandlers();
    logger.info('Task queue initialized', { queueName });
  }

  private setupEventHandlers(): void {
    this.queue.on('completed', (job: Job<TaskData>) => {
      logger.info('Job completed', { 
        jobId: job.id,
        type: job.data.type,
        duration: job.finishedOn ? job.finishedOn - job.processedOn! : 0,
      });
    });

    this.queue.on('failed', (job: Job<TaskData>, err: Error) => {
      logger.error('Job failed', { 
        jobId: job.id,
        type: job.data.type,
        error: err.message,
        attempts: job.attemptsMade,
      });
    });

    this.queue.on('stalled', (job: Job<TaskData>) => {
      logger.warn('Job stalled', { jobId: job.id, type: job.data.type });
    });

    this.queue.on('error', (error: Error) => {
      logger.error('Queue error', { error: error.message });
    });
  }

  async addTask(
    type: string,
    payload: any,
    options?: {
      priority?: number;
      delay?: number;
      userId?: string;
      projectId?: string;
    }
  ): Promise<Job<TaskData>> {
    const taskData: TaskData = {
      type,
      payload,
      userId: options?.userId,
      projectId: options?.projectId,
    };

    const job = await this.queue.add(taskData, {
      priority: options?.priority,
      delay: options?.delay,
    });

    logger.info('Task added to queue', { 
      jobId: job.id,
      type,
      priority: options?.priority,
    });

    return job;
  }

  async getJob(jobId: string): Promise<Job<TaskData> | null> {
    return await this.queue.getJob(jobId);
  }

  async removeJob(jobId: string): Promise<void> {
    const job = await this.getJob(jobId);
    if (job) {
      await job.remove();
      logger.info('Job removed', { jobId });
    }
  }

  async getStats() {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.queue.getWaitingCount(),
      this.queue.getActiveCount(),
      this.queue.getCompletedCount(),
      this.queue.getFailedCount(),
      this.queue.getDelayedCount(),
    ]);

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      total: waiting + active + completed + failed + delayed,
    };
  }

  async close(): Promise<void> {
    await this.queue.close();
    logger.info('Task queue closed');
  }
}
