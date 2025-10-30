import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType, AgentTask } from '@axiom/shared-layer';
import { v4 as uuidv4 } from 'uuid';

/**
 * Task Priority Levels
 */
export enum TaskPriority {
  CRITICAL = 10,
  HIGH = 8,
  NORMAL = 5,
  LOW = 3,
  BACKGROUND = 1,
}

/**
 * Priority Queue Node
 */
interface PriorityQueueNode<T> {
  item: T;
  priority: number;
  timestamp: Date;
  deadline?: Date;
}

/**
 * Queue Strategy
 */
export enum QueueStrategy {
  PRIORITY_ONLY = 'priority_only', // Pure priority-based
  FIFO_WITH_PRIORITY = 'fifo_with_priority', // FIFO within same priority
  DEADLINE_AWARE = 'deadline_aware', // Consider deadlines
  FAIR_SHARE = 'fair_share', // Balance between agents
  ADAPTIVE = 'adaptive', // Adjust based on system load
}

/**
 * Queue Statistics
 */
export interface QueueStatistics {
  totalTasks: number;
  tasksByPriority: Record<TaskPriority, number>;
  tasksByAgent: Record<AgentType, number>;
  averageWaitTime: number;
  oldestTask: Date | null;
  queueUtilization: number;
}

/**
 * PriorityQueue
 * 
 * A sophisticated priority queue for managing agent tasks with support for:
 * - Dynamic priority adjustment
 * - Deadline-aware scheduling
 * - Fair-share between agents
 * - Starvation prevention
 * - Load balancing
 * 
 * Features:
 * - Multiple queuing strategies
 * - Automatic priority escalation for aged tasks
 * - Deadline monitoring
 * - Agent fairness (prevent single agent monopolization)
 * - Statistics and monitoring
 * - Overflow handling
 */
export class PriorityQueue<T> {
  private queue: PriorityQueueNode<T>[] = [];
  private strategy: QueueStrategy;
  private maxSize: number;
  private agingFactor: number; // How much to boost priority per minute
  private agingInterval: NodeJS.Timeout | null = null;

  // Statistics
  private totalEnqueued: number = 0;
  private totalDequeued: number = 0;
  private totalWaitTime: number = 0;

  constructor(
    strategy: QueueStrategy = QueueStrategy.PRIORITY_ONLY,
    maxSize: number = 1000,
    agingFactor: number = 0.5
  ) {
    this.strategy = strategy;
    this.maxSize = maxSize;
    this.agingFactor = agingFactor;

    logger.info('PriorityQueue initialized', {
      strategy,
      maxSize,
      agingFactor,
    });

    // Start aging process for starvation prevention
    if (strategy === QueueStrategy.DEADLINE_AWARE || strategy === QueueStrategy.ADAPTIVE) {
      this.startAgingProcess();
    }
  }

  /**
   * Enqueue an item with priority
   */
  enqueue(item: T, priority: number, deadline?: Date): void {
    if (this.queue.length >= this.maxSize) {
      throw new Error(`Queue is full (max size: ${this.maxSize})`);
    }

    const node: PriorityQueueNode<T> = {
      item,
      priority,
      timestamp: new Date(),
      deadline,
    };

    this.queue.push(node);
    this.totalEnqueued++;

    // Sort queue based on strategy
    this.sortQueue();

    logger.debug('Item enqueued', {
      priority,
      queueSize: this.queue.length,
      deadline: deadline?.toISOString(),
    });
  }

  /**
   * Dequeue highest priority item
   */
  dequeue(): T | null {
    if (this.queue.length === 0) {
      return null;
    }

    // Re-sort to ensure correct order (priorities may have changed due to aging)
    this.sortQueue();

    const node = this.queue.shift();
    if (!node) {
      return null;
    }

    this.totalDequeued++;

    // Calculate wait time
    const waitTime = Date.now() - node.timestamp.getTime();
    this.totalWaitTime += waitTime;

    logger.debug('Item dequeued', {
      priority: node.priority,
      waitTime,
      queueSize: this.queue.length,
    });

    return node.item;
  }

  /**
   * Peek at highest priority item without removing
   */
  peek(): T | null {
    if (this.queue.length === 0) {
      return null;
    }

    this.sortQueue();
    return this.queue[0]?.item || null;
  }

  /**
   * Check if queue is empty
   */
  isEmpty(): boolean {
    return this.queue.length === 0;
  }

  /**
   * Get queue size
   */
  size(): number {
    return this.queue.length;
  }

  /**
   * Clear the queue
   */
  clear(): void {
    this.queue = [];
    logger.info('Queue cleared');
  }

  /**
   * Update priority of an item
   */
  updatePriority(predicate: (item: T) => boolean, newPriority: number): boolean {
    const node = this.queue.find((n) => predicate(n.item));
    if (node) {
      node.priority = newPriority;
      this.sortQueue();
      logger.debug('Priority updated', { newPriority });
      return true;
    }
    return false;
  }

  /**
   * Remove items matching predicate
   */
  remove(predicate: (item: T) => boolean): T[] {
    const removed: T[] = [];
    this.queue = this.queue.filter((node) => {
      if (predicate(node.item)) {
        removed.push(node.item);
        return false;
      }
      return true;
    });

    if (removed.length > 0) {
      logger.debug('Items removed from queue', { count: removed.length });
    }

    return removed;
  }

  /**
   * Find items matching predicate
   */
  find(predicate: (item: T) => boolean): T[] {
    return this.queue.filter((node) => predicate(node.item)).map((node) => node.item);
  }

  /**
   * Get all items (ordered by priority)
   */
  getAll(): T[] {
    this.sortQueue();
    return this.queue.map((node) => node.item);
  }

  /**
   * Sort queue based on strategy
   */
  private sortQueue(): void {
    switch (this.strategy) {
      case QueueStrategy.PRIORITY_ONLY:
        this.sortByPriorityOnly();
        break;

      case QueueStrategy.FIFO_WITH_PRIORITY:
        this.sortByFIFOWithPriority();
        break;

      case QueueStrategy.DEADLINE_AWARE:
        this.sortByDeadlineAware();
        break;

      case QueueStrategy.FAIR_SHARE:
        this.sortByFairShare();
        break;

      case QueueStrategy.ADAPTIVE:
        this.sortByAdaptive();
        break;

      default:
        this.sortByPriorityOnly();
    }
  }

  /**
   * Sort by priority only (highest first)
   */
  private sortByPriorityOnly(): void {
    this.queue.sort((a, b) => b.priority - a.priority);
  }

  /**
   * Sort by FIFO within same priority level
   */
  private sortByFIFOWithPriority(): void {
    this.queue.sort((a, b) => {
      // First by priority
      const priorityDiff = b.priority - a.priority;
      if (priorityDiff !== 0) {
        return priorityDiff;
      }

      // Then by timestamp (FIFO)
      return a.timestamp.getTime() - b.timestamp.getTime();
    });
  }

  /**
   * Sort with deadline awareness
   */
  private sortByDeadlineAware(): void {
    const now = Date.now();

    this.queue.sort((a, b) => {
      // Calculate urgency score for each task
      const urgencyA = this.calculateUrgency(a, now);
      const urgencyB = this.calculateUrgency(b, now);

      return urgencyB - urgencyA;
    });
  }

  /**
   * Calculate task urgency (combines priority, age, and deadline)
   */
  private calculateUrgency(node: PriorityQueueNode<T>, now: number): number {
    let urgency = node.priority;

    // Add age bonus (prevent starvation)
    const ageMinutes = (now - node.timestamp.getTime()) / 60000;
    urgency += ageMinutes * this.agingFactor;

    // Add deadline urgency
    if (node.deadline) {
      const timeUntilDeadline = node.deadline.getTime() - now;
      const hoursUntilDeadline = timeUntilDeadline / 3600000;

      if (hoursUntilDeadline < 0) {
        // Past deadline - CRITICAL
        urgency += 20;
      } else if (hoursUntilDeadline < 1) {
        // Less than 1 hour - very urgent
        urgency += 10;
      } else if (hoursUntilDeadline < 24) {
        // Less than 24 hours - urgent
        urgency += 5;
      }
    }

    return urgency;
  }

  /**
   * Sort with fair-share algorithm
   */
  private sortByFairShare(): void {
    // Count tasks per agent (assuming T has agentType property)
    const agentCounts = new Map<string, number>();

    for (const node of this.queue) {
      const item = node.item as any;
      if (item.agentType) {
        const count = agentCounts.get(item.agentType) || 0;
        agentCounts.set(item.agentType, count + 1);
      }
    }

    // Sort with fairness adjustment
    this.queue.sort((a, b) => {
      // Base priority
      let scoreA = a.priority;
      let scoreB = b.priority;

      // Apply fairness penalty (agents with more tasks get lower priority)
      const itemA = a.item as any;
      const itemB = b.item as any;

      if (itemA.agentType && agentCounts.has(itemA.agentType)) {
        const count = agentCounts.get(itemA.agentType)!;
        scoreA -= count * 0.5; // Penalty for having many tasks
      }

      if (itemB.agentType && agentCounts.has(itemB.agentType)) {
        const count = agentCounts.get(itemB.agentType)!;
        scoreB -= count * 0.5;
      }

      return scoreB - scoreA;
    });
  }

  /**
   * Sort with adaptive algorithm (combines all strategies)
   */
  private sortByAdaptive(): void {
    const now = Date.now();
    const queueUtilization = this.queue.length / this.maxSize;

    // High load: prioritize by urgency
    if (queueUtilization > 0.8) {
      this.sortByDeadlineAware();
    }
    // Medium load: balance fairness and priority
    else if (queueUtilization > 0.5) {
      this.sortByFairShare();
    }
    // Low load: simple FIFO with priority
    else {
      this.sortByFIFOWithPriority();
    }
  }

  /**
   * Start aging process to prevent starvation
   */
  private startAgingProcess(): void {
    this.agingInterval = setInterval(() => {
      // Boost priority of old tasks
      const now = Date.now();
      let boosted = 0;

      for (const node of this.queue) {
        const ageMinutes = (now - node.timestamp.getTime()) / 60000;

        // If task is older than 5 minutes, boost priority
        if (ageMinutes > 5) {
          node.priority += this.agingFactor;
          boosted++;
        }
      }

      if (boosted > 0) {
        logger.debug('Priority aging applied', { boostedTasks: boosted });
        this.sortQueue();
      }
    }, 60000); // Run every minute

    logger.info('Aging process started');
  }

  /**
   * Stop aging process
   */
  stopAgingProcess(): void {
    if (this.agingInterval) {
      clearInterval(this.agingInterval);
      this.agingInterval = null;
      logger.info('Aging process stopped');
    }
  }

  /**
   * Get statistics
   */
  getStatistics(): QueueStatistics {
    // Calculate tasks by priority
    const tasksByPriority: Record<TaskPriority, number> = {
      [TaskPriority.CRITICAL]: 0,
      [TaskPriority.HIGH]: 0,
      [TaskPriority.NORMAL]: 0,
      [TaskPriority.LOW]: 0,
      [TaskPriority.BACKGROUND]: 0,
    };

    // Calculate tasks by agent
    const tasksByAgent: Record<AgentType, number> = {
      [AgentType.STRATEGIST]: 0,
      [AgentType.DEVELOPER]: 0,
      [AgentType.QA]: 0,
      [AgentType.SECURITY]: 0,
      [AgentType.DEVOPS]: 0,
      [AgentType.UI]: 0,
      [AgentType.DEBUGGING]: 0,
      [AgentType.COORDINATOR]: 0,
    };

    let oldestTimestamp: Date | null = null;

    for (const node of this.queue) {
      // Count by priority
      const priorityKey = this.getPriorityKey(node.priority);
      if (priorityKey) {
        tasksByPriority[priorityKey]++;
      }

      // Count by agent (if applicable)
      const item = node.item as any;
      if (item.agentType && item.agentType in tasksByAgent) {
        tasksByAgent[item.agentType]++;
      }

      // Track oldest
      if (!oldestTimestamp || node.timestamp < oldestTimestamp) {
        oldestTimestamp = node.timestamp;
      }
    }

    const averageWaitTime =
      this.totalDequeued > 0 ? this.totalWaitTime / this.totalDequeued : 0;

    const queueUtilization = this.queue.length / this.maxSize;

    return {
      totalTasks: this.queue.length,
      tasksByPriority,
      tasksByAgent,
      averageWaitTime,
      oldestTask: oldestTimestamp,
      queueUtilization,
    };
  }

  /**
   * Get priority key from priority value
   */
  private getPriorityKey(priority: number): TaskPriority | null {
    if (priority >= TaskPriority.CRITICAL) return TaskPriority.CRITICAL;
    if (priority >= TaskPriority.HIGH) return TaskPriority.HIGH;
    if (priority >= TaskPriority.NORMAL) return TaskPriority.NORMAL;
    if (priority >= TaskPriority.LOW) return TaskPriority.LOW;
    return TaskPriority.BACKGROUND;
  }

  /**
   * Get health check info
   */
  getHealth(): {
    healthy: boolean;
    queueSize: number;
    utilization: number;
    oldestTaskAge: number | null;
    issues: string[];
  } {
    const stats = this.getStatistics();
    const issues: string[] = [];
    let healthy = true;

    // Check utilization
    if (stats.queueUtilization > 0.9) {
      issues.push('Queue utilization very high (>90%)');
      healthy = false;
    } else if (stats.queueUtilization > 0.7) {
      issues.push('Queue utilization high (>70%)');
    }

    // Check oldest task
    let oldestTaskAge: number | null = null;
    if (stats.oldestTask) {
      oldestTaskAge = (Date.now() - stats.oldestTask.getTime()) / 60000; // minutes
      if (oldestTaskAge > 30) {
        issues.push(`Oldest task is ${oldestTaskAge.toFixed(0)} minutes old`);
        healthy = false;
      }
    }

    return {
      healthy,
      queueSize: stats.totalTasks,
      utilization: stats.queueUtilization,
      oldestTaskAge,
      issues,
    };
  }

  /**
   * Cleanup and destroy
   */
  destroy(): void {
    this.stopAgingProcess();
    this.clear();
    logger.info('PriorityQueue destroyed');
  }
}

/**
 * Agent Task Queue
 * 
 * Specialized priority queue for agent tasks with agent-specific features
 */
export class AgentTaskQueue extends PriorityQueue<AgentTask> {
  constructor(
    strategy: QueueStrategy = QueueStrategy.ADAPTIVE,
    maxSize: number = 1000
  ) {
    super(strategy, maxSize, 0.5);
    logger.info('AgentTaskQueue initialized');
  }

  /**
   * Enqueue agent task
   */
  enqueueTask(task: AgentTask): void {
    const deadline = task.deadline ? new Date(task.deadline) : undefined;
    this.enqueue(task, task.priority, deadline);
  }

  /**
   * Dequeue task for specific agent type
   */
  dequeueForAgent(agentType: AgentType): AgentTask | null {
    // Find highest priority task for this agent
    const task = this.find((t) => t.agentType === agentType)[0];

    if (task) {
      // Remove and return
      const removed = this.remove((t) => t.id === task.id);
      return removed[0] || null;
    }

    return null;
  }

  /**
   * Get tasks for specific agent
   */
  getTasksForAgent(agentType: AgentType): AgentTask[] {
    return this.find((t) => t.agentType === agentType);
  }

  /**
   * Cancel task by ID
   */
  cancelTask(taskId: string): boolean {
    const removed = this.remove((t) => t.id === taskId);
    return removed.length > 0;
  }

  /**
   * Get overdue tasks
   */
  getOverdueTasks(): AgentTask[] {
    const now = new Date().toISOString();
    return this.find((t) => t.deadline && t.deadline < now);
  }
}

// Export singleton instance for agent tasks
export const agentTaskQueue = new AgentTaskQueue();
