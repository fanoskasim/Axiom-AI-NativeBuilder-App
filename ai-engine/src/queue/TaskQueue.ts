import Bull, { Queue, Job, JobOptions } from 'bull';
import { createClient, RedisClientType } from 'redis';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '@axiom/shared-layer/observability/logger';
import { metrics } from '@axiom/shared-layer/observability/metrics';
import {
  AgentType,
  AgentTask,
  AgentStatus,
  AgentResult,
} from '@axiom/shared-layer/contracts/agentContracts';

export interface TaskQueueConfig {
  redisUrl: string;
  defaultConcurrency?: number;
  defaultRetryAttempts?: number;
  defaultBackoff?: {
    type: 'exponential' | 'fixed';
    delay: number;
  };
}

export interface QueuedTask {
  id: string;
  agentType: AgentType;
  description: string;
  context: Record<string, any>;
  priority: number;
  dependencies: string[];
  maxRetries?: number;
  timeout?: number;
}

export interface TaskProgress {
  taskId: string;
  progress: number;
  message: string;
  timestamp: Date;
}

/**
 * TaskQueue manages async agent task processing with Bull
 * Features:
 * - Priority-based task execution
 * - Automatic retry with exponential backoff
 * - Concurrency control per agent type
 * - Progress reporting
 * - Failed task recovery
 * - Dependency management
 */
export class TaskQueue {
  private queues: Map<AgentType, Queue<QueuedTask>>;
  private config: Required<TaskQueueConfig>;
  private taskRegistry: Map<string, QueuedTask>;
  private taskResultCache: Map<string, AgentResult>;
  private progressHandlers: Map<string, (progress: TaskProgress) => void>;

  constructor(config: TaskQueueConfig) {
    this.config = {
      redisUrl: config.redisUrl,
      defaultConcurrency: config.defaultConcurrency || 5,
      defaultRetryAttempts: config.defaultRetryAttempts || 3,
      defaultBackoff: config.defaultBackoff || {
        type: 'exponential',
        delay: 2000,
      },
    };

    this.queues = new Map();
    this.taskRegistry = new Map();
    this.taskResultCache = new Map();
    this.progressHandlers = new Map();

    logger.info('TaskQueue initialized', { config: this.config });
  }

  /**
   * Initialize all agent queues
   */
  async initialize(): Promise<void> {
    const agentTypes = Object.values(AgentType);

    for (const agentType of agentTypes) {
      const queue = new Bull<QueuedTask>(`axiom:agent:${agentType}`, this.config.redisUrl, {
        defaultJobOptions: {
          attempts: this.config.defaultRetryAttempts,
          backoff: this.config.defaultBackoff,
          removeOnComplete: 100, // Keep last 100 completed jobs
          removeOnFail: 200, // Keep last 200 failed jobs
        },
      });

      // Set concurrency based on agent type
      const concurrency = this.getAgentConcurrency(agentType);

      // Process jobs with the registered agent
      queue.process(concurrency, async (job: Job<QueuedTask>) => {
        return this.processTask(job);
      });

      // Event handlers
      queue.on('completed', (job: Job<QueuedTask>, result: AgentResult) => {
        this.onTaskCompleted(job, result);
      });

      queue.on('failed', (job: Job<QueuedTask>, err: Error) => {
        this.onTaskFailed(job, err);
      });

      queue.on('progress', (job: Job<QueuedTask>, progress: number) => {
        this.onTaskProgress(job, progress);
      });

      queue.on('stalled', (job: Job<QueuedTask>) => {
        logger.warn('Task stalled', { taskId: job.data.id, agentType: job.data.agentType });
      });

      this.queues.set(agentType, queue);
      logger.info(`Queue initialized for ${agentType}`, { concurrency });
    }

    logger.info('All agent queues initialized');
  }

  /**
   * Add a task to the queue
   */
  async addTask(task: QueuedTask): Promise<string> {
    const queue = this.queues.get(task.agentType);
    if (!queue) {
      throw new Error(`Queue not found for agent type: ${task.agentType}`);
    }

    // Check dependencies
    if (task.dependencies.length > 0) {
      const unmetDependencies = await this.checkDependencies(task.dependencies);
      if (unmetDependencies.length > 0) {
        logger.warn('Task has unmet dependencies', {
          taskId: task.id,
          unmetDependencies,
        });
        // Delay task until dependencies complete
        return this.addDelayedTask(task, unmetDependencies);
      }
    }

    const jobOptions: JobOptions = {
      priority: 11 - task.priority, // Bull uses lower number = higher priority
      jobId: task.id,
      attempts: task.maxRetries || this.config.defaultRetryAttempts,
      timeout: task.timeout || 300000, // 5 minutes default
    };

    const job = await queue.add(task, jobOptions);
    this.taskRegistry.set(task.id, task);

    logger.info('Task added to queue', {
      taskId: task.id,
      agentType: task.agentType,
      priority: task.priority,
      dependencies: task.dependencies,
    });

    metrics.agentTasksCreated.inc({ agent_type: task.agentType });

    return job.id as string;
  }

  /**
   * Add multiple tasks in bulk
   */
  async addBulkTasks(tasks: QueuedTask[]): Promise<string[]> {
    const taskIds: string[] = [];

    for (const task of tasks) {
      try {
        const taskId = await this.addTask(task);
        taskIds.push(taskId);
      } catch (error) {
        logger.error('Failed to add task to queue', {
          taskId: task.id,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }

    return taskIds;
  }

  /**
   * Get task status
   */
  async getTaskStatus(taskId: string): Promise<{
    status: AgentStatus;
    progress: number;
    result?: AgentResult;
  } | null> {
    const task = this.taskRegistry.get(taskId);
    if (!task) {
      return null;
    }

    const queue = this.queues.get(task.agentType);
    if (!queue) {
      return null;
    }

    const job = await queue.getJob(taskId);
    if (!job) {
      // Check cache for completed tasks
      const cachedResult = this.taskResultCache.get(taskId);
      if (cachedResult) {
        return {
          status: cachedResult.status,
          progress: 100,
          result: cachedResult,
        };
      }
      return null;
    }

    const state = await job.getState();
    const progress = job.progress() as number;

    let status: AgentStatus;
    switch (state) {
      case 'completed':
        status = AgentStatus.COMPLETED;
        break;
      case 'failed':
        status = AgentStatus.FAILED;
        break;
      case 'active':
        status = AgentStatus.WORKING;  // Changed from RUNNING to WORKING
        break;
      case 'waiting':
      case 'delayed':
        status = AgentStatus.IDLE;  // Changed from PENDING to IDLE
        break;
      default:
        status = AgentStatus.IDLE;  // Changed from PENDING to IDLE
    }

    return {
      status,
      progress,
      result: job.returnvalue as AgentResult | undefined,
    };
  }

  /**
   * Cancel a task
   */
  async cancelTask(taskId: string): Promise<boolean> {
    const task = this.taskRegistry.get(taskId);
    if (!task) {
      return false;
    }

    const queue = this.queues.get(task.agentType);
    if (!queue) {
      return false;
    }

    const job = await queue.getJob(taskId);
    if (!job) {
      return false;
    }

    await job.remove();
    this.taskRegistry.delete(taskId);

    logger.info('Task cancelled', { taskId, agentType: task.agentType });
    metrics.agentTasksCancelled.inc({ agent_type: task.agentType });

    return true;
  }

  /**
   * Register progress handler for a task
   */
  onProgress(taskId: string, handler: (progress: TaskProgress) => void): void {
    this.progressHandlers.set(taskId, handler);
  }

  /**
   * Get queue statistics
   */
  async getQueueStats(agentType: AgentType): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
  } | null> {
    const queue = this.queues.get(agentType);
    if (!queue) {
      return null;
    }

    const counts = await queue.getJobCounts();
    return counts;
  }

  /**
   * Get all queue statistics
   */
  async getAllQueueStats(): Promise<Map<AgentType, any>> {
    const stats = new Map();

    for (const agentType of this.queues.keys()) {
      const queueStats = await this.getQueueStats(agentType);
      if (queueStats) {
        stats.set(agentType, queueStats);
      }
    }

    return stats;
  }

  /**
   * Retry a failed task
   */
  async retryTask(taskId: string): Promise<boolean> {
    const task = this.taskRegistry.get(taskId);
    if (!task) {
      return false;
    }

    const queue = this.queues.get(task.agentType);
    if (!queue) {
      return false;
    }

    const job = await queue.getJob(taskId);
    if (!job) {
      return false;
    }

    await job.retry();
    logger.info('Task retried', { taskId, agentType: task.agentType });

    return true;
  }

  /**
   * Clean old completed/failed jobs
   */
  async cleanOldJobs(grace: number = 86400000): Promise<void> {
    // grace period in ms (default 24 hours)
    for (const [agentType, queue] of this.queues) {
      await queue.clean(grace, 'completed');
      await queue.clean(grace, 'failed');
      logger.info('Cleaned old jobs', { agentType, gracePeriodHours: grace / 3600000 });
    }
  }

  /**
   * Graceful shutdown
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down task queue...');

    for (const [agentType, queue] of this.queues) {
      await queue.close();
      logger.info(`Queue closed for ${agentType}`);
    }

    this.taskRegistry.clear();
    this.taskResultCache.clear();
    this.progressHandlers.clear();

    logger.info('Task queue shutdown complete');
  }

  // Private methods

  private async processTask(job: Job<QueuedTask>): Promise<AgentResult> {
    const task = job.data;
    const startTime = Date.now();

    logger.info('Processing task', {
      taskId: task.id,
      agentType: task.agentType,
      attempt: job.attemptsMade + 1,
    });

    metrics.agentTasksStarted.inc({ agent_type: task.agentType });

    try {
      // Import and instantiate the agent dynamically
      const agent = await this.getAgent(task.agentType);

      // Report initial progress
      await job.progress(0);
      this.emitProgress(task.id, 0, 'Task started');

      // Execute the agent
      const result = await agent.execute(task.description, task.context);

      // Report completion
      await job.progress(100);
      this.emitProgress(task.id, 100, 'Task completed');

      const executionTimeMs = Date.now() - startTime;
      logger.info('Task completed', {
        taskId: task.id,
        agentType: task.agentType,
        executionTimeMs,
      });

      metrics.agentTasksCompleted.inc({ agent_type: task.agentType });
      metrics.agentTaskDuration.observe({ agent_type: task.agentType }, executionTimeMs / 1000);

      return result;
    } catch (error) {
      const executionTimeMs = Date.now() - startTime;
      logger.error('Task failed', {
        taskId: task.id,
        agentType: task.agentType,
        attempt: job.attemptsMade + 1,
        error: error instanceof Error ? error.message : 'Unknown error',
        executionTimeMs,
      });

      metrics.agentTasksFailed.inc({ agent_type: task.agentType });

      throw error;
    }
  }

  private onTaskCompleted(job: Job<QueuedTask>, result: AgentResult): void {
    const task = job.data;
    this.taskResultCache.set(task.id, result);

    logger.info('Task completed event', {
      taskId: task.id,
      agentType: task.agentType,
      status: result.status,
    });
  }

  private onTaskFailed(job: Job<QueuedTask>, error: Error): void {
    const task = job.data;

    logger.error('Task failed event', {
      taskId: task.id,
      agentType: task.agentType,
      attempt: job.attemptsMade,
      maxAttempts: job.opts.attempts,
      error: error.message,
    });

    // If this was the last attempt, create a failed result
    if (job.attemptsMade >= (job.opts.attempts || 1)) {
      const failedResult: AgentResult = {
        taskId: task.id,
        agentType: task.agentType,
        status: AgentStatus.FAILED,
        output: null,
        executionTimeMs: 0,
        errors: [error.message],
        warnings: [],
        createdAt: new Date().toISOString(),
      };
      this.taskResultCache.set(task.id, failedResult);
    }
  }

  private onTaskProgress(job: Job<QueuedTask>, progress: number): void {
    const task = job.data;
    this.emitProgress(task.id, progress, `Progress: ${progress}%`);
  }

  private emitProgress(taskId: string, progress: number, message: string): void {
    const handler = this.progressHandlers.get(taskId);
    if (handler) {
      handler({
        taskId,
        progress,
        message,
        timestamp: new Date(),
      });
    }
  }

  private async getAgent(agentType: AgentType): Promise<any> {
    // Dynamic import based on agent type
    switch (agentType) {
      case AgentType.STRATEGIST:
        const { StrategistAgent } = await import('../agents/strategistAgent');
        return new StrategistAgent({}, process.env.GEMINI_API_KEY || '');
      case AgentType.DEVELOPER:
        const { DeveloperAgent } = await import('../agents/developerAgent');
        return new DeveloperAgent({}, process.env.GEMINI_API_KEY || '');
      case AgentType.QA:
        const { QAAgent } = await import('../agents/qaAgent');
        return new QAAgent();
      case AgentType.SECURITY:
        const { SecurityAgent } = await import('../agents/securityAgent');
        return new SecurityAgent();
      case AgentType.DEVOPS:
        const { DevOpsAgent } = await import('../agents/devopsAgent');
        return new DevOpsAgent();
      case AgentType.UI:
        const { UIAgent } = await import('../agents/uiAgent');
        return new UIAgent();
      case AgentType.DEBUGGING:
        const { DebuggingAgent } = await import('../agents/debuggingAgent');
        return new DebuggingAgent();
      case AgentType.COORDINATOR:
        const { CoordinatorAgent } = await import('../agents/coordinatorAgent');
        return new CoordinatorAgent();
      default:
        throw new Error(`Unknown agent type: ${agentType}`);
    }
  }

  private getAgentConcurrency(agentType: AgentType): number {
    // Set concurrency limits based on agent type and resource intensity
    switch (agentType) {
      case AgentType.STRATEGIST:
        return 2; // Strategic planning is heavy
      case AgentType.DEVELOPER:
        return 5; // Code generation can run in parallel
      case AgentType.QA:
        return 4; // Test generation is moderate
      case AgentType.SECURITY:
        return 3; // Security scanning is intensive
      case AgentType.DEVOPS:
        return 3; // Infrastructure generation
      case AgentType.UI:
        return 4; // UI generation
      case AgentType.DEBUGGING:
        return 2; // Debugging requires focus
      case AgentType.COORDINATOR:
        return 1; // Only one coordinator should run at a time
      default:
        return this.config.defaultConcurrency;
    }
  }

  private async checkDependencies(dependencyIds: string[]): Promise<string[]> {
    const unmet: string[] = [];

    for (const depId of dependencyIds) {
      const status = await this.getTaskStatus(depId);
      if (!status || status.status !== AgentStatus.COMPLETED) {
        unmet.push(depId);
      }
    }

    return unmet;
  }

  private async addDelayedTask(task: QueuedTask, unmetDependencies: string[]): Promise<string> {
    // Check dependencies every 5 seconds
    const checkInterval = 5000;
    const maxWaitTime = task.timeout || 300000; // 5 minutes default
    const startTime = Date.now();

    const queue = this.queues.get(task.agentType);
    if (!queue) {
      throw new Error(`Queue not found for agent type: ${task.agentType}`);
    }

    // Add as delayed job
    const jobOptions: JobOptions = {
      priority: 11 - task.priority,
      jobId: task.id,
      delay: checkInterval,
      attempts: Math.floor(maxWaitTime / checkInterval),
    };

    const job = await queue.add(task, jobOptions);
    this.taskRegistry.set(task.id, task);

    logger.info('Task added with delay due to dependencies', {
      taskId: task.id,
      unmetDependencies,
      checkInterval,
    });

    return job.id as string;
  }
}
