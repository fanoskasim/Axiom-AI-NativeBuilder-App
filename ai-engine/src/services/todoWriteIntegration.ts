/**
 * TodoWrite Integration Service
 * 
 * Integrates with TodoWrite tool to provide automatic task management.
 * Converts project plans into actionable todos and tracks progress.
 * 
 * Capabilities:
 * - Convert ComprehensivePlan to TodoWrite format
 * - Track task progress and dependencies
 * - Validate task dependencies (detect circular deps)
 * - Generate task recommendations (what to work on next)
 * - Sync with APB progress
 * - Provide task statistics and analytics
 * 
 * @author Bonny (Axiom AI Architect)
 */

import {
  TodoWriteTask,
  EnhancedTask,
  TaskHierarchy,
  TaskUpdate,
  TaskStatistics,
  TaskFilter,
  TaskSortOptions,
  DependencyValidation,
  TaskRecommendation,
  BatchTaskResult,
} from '../types/taskManagementTypes';
import {
  ComprehensivePlan,
  ProjectPhase,
  ProjectTask,
} from './strategicPlanningEngine';

export class TodoWriteIntegration {
  // Task store
  private tasks: Map<string, EnhancedTask> = new Map();
  private taskHistory: TaskUpdate[] = [];
  
  // Phase tracking
  private phases: Map<string, ProjectPhase> = new Map();
  
  // Callbacks for external integration
  private onTaskUpdate?: (update: TaskUpdate) => void;

  /**
   * Set callback for task updates
   */
  setTaskUpdateCallback(callback: (update: TaskUpdate) => void): void {
    this.onTaskUpdate = callback;
  }

  /**
   * Convert ComprehensivePlan to TodoWrite tasks
   */
  convertPlanToTodos(plan: ComprehensivePlan): TodoWriteTask[] {
    const todos: TodoWriteTask[] = [];

    // Add project overview as first task
    todos.push({
      id: 'project-overview',
      content: `📋 ${plan.project_overview.name}: ${plan.project_overview.description}`,
      status: 'in_progress',
      priority: 'high',
    });

    // Convert each phase and its tasks
    for (const phase of plan.phases) {
      // Store phase for reference
      this.phases.set(phase.id, phase);

      // Add phase as a parent task
      todos.push({
        id: phase.id,
        content: `Phase: ${phase.name} (${phase.duration_estimate}h)`,
        status: 'pending',
        priority: this.calculatePhasePriority(phase),
      });

      // Add tasks under phase
      for (const task of phase.tasks) {
        // Create enhanced task
        const enhancedTask: EnhancedTask = {
          id: task.id,
          content: `  └─ ${task.title} (${task.estimated_hours}h)`,
          status: task.status,
          priority: task.priority,
          phaseId: phase.id,
          phaseName: phase.name,
          estimatedHours: task.estimated_hours,
          dependencies: task.dependencies,
          assignedAgent: task.assigned_agent,
          acceptance_criteria: task.acceptance_criteria,
          subtasks: [],
          notes: [],
          blockers: [],
        };

        // Store enhanced task
        this.tasks.set(task.id, enhancedTask);

        // Add to todos list
        todos.push({
          id: task.id,
          content: enhancedTask.content,
          status: task.status,
          priority: task.priority,
        });
      }
    }

    return todos;
  }

  /**
   * Update task status
   */
  updateTaskStatus(
    taskId: string,
    newStatus: 'pending' | 'in_progress' | 'completed',
    metadata?: { progressPercentage?: number; note?: string; blocker?: string }
  ): TaskUpdate | null {
    const task = this.tasks.get(taskId);
    if (!task) {
      return null;
    }

    const previousStatus = task.status;
    task.status = newStatus;

    // Update timestamps
    if (newStatus === 'in_progress' && !task.startedAt) {
      task.startedAt = new Date();
    }
    if (newStatus === 'completed') {
      task.completedAt = new Date();
      task.progressPercentage = 100;
    }

    // Update metadata
    if (metadata?.progressPercentage !== undefined) {
      task.progressPercentage = metadata.progressPercentage;
    }
    if (metadata?.note) {
      task.notes = task.notes || [];
      task.notes.push(metadata.note);
    }
    if (metadata?.blocker) {
      task.blockers = task.blockers || [];
      task.blockers.push(metadata.blocker);
    }

    // Create update event
    const update: TaskUpdate = {
      taskId,
      previousStatus,
      newStatus,
      timestamp: new Date(),
      metadata,
    };

    this.taskHistory.push(update);

    // Trigger callback
    if (this.onTaskUpdate) {
      this.onTaskUpdate(update);
    }

    return update;
  }

  /**
   * Sync progress from APB (Autonomous Project Builder)
   */
  syncAPBProgress(projectId: string, phaseId: string, progress: number): void {
    // Find tasks in this phase
    const phaseTasks = Array.from(this.tasks.values()).filter(
      t => t.phaseId === phaseId
    );

    // Update based on progress
    phaseTasks.forEach((task, index) => {
      const taskProgressThreshold = (index + 1) / phaseTasks.length * 100;

      if (progress >= taskProgressThreshold) {
        // Task should be completed
        if (task.status !== 'completed') {
          this.updateTaskStatus(task.id, 'completed', {
            progressPercentage: 100,
            note: `Auto-completed by APB at ${progress.toFixed(1)}% phase progress`,
          });
        }
      } else if (progress >= (taskProgressThreshold - (100 / phaseTasks.length))) {
        // Task should be in progress
        if (task.status === 'pending') {
          this.updateTaskStatus(task.id, 'in_progress', {
            progressPercentage: ((progress - (taskProgressThreshold - (100 / phaseTasks.length))) / (100 / phaseTasks.length)) * 100,
            note: `Auto-started by APB`,
          });
        }
      }
    });
  }

  /**
   * Get tasks with filters
   */
  getTasks(filter?: TaskFilter, sort?: TaskSortOptions): EnhancedTask[] {
    let tasks = Array.from(this.tasks.values());

    // Apply filters
    if (filter) {
      if (filter.status && filter.status.length > 0) {
        tasks = tasks.filter(t => filter.status!.includes(t.status));
      }
      if (filter.priority && filter.priority.length > 0) {
        tasks = tasks.filter(t => filter.priority!.includes(t.priority));
      }
      if (filter.phaseId && filter.phaseId.length > 0) {
        tasks = tasks.filter(t => t.phaseId && filter.phaseId!.includes(t.phaseId));
      }
      if (filter.assignedAgent && filter.assignedAgent.length > 0) {
        tasks = tasks.filter(t => t.assignedAgent && filter.assignedAgent!.includes(t.assignedAgent));
      }
      if (filter.hasBlockers !== undefined) {
        tasks = tasks.filter(t => filter.hasBlockers ? (t.blockers && t.blockers.length > 0) : (!t.blockers || t.blockers.length === 0));
      }
      if (filter.hasDependencies !== undefined) {
        tasks = tasks.filter(t => filter.hasDependencies ? (t.dependencies && t.dependencies.length > 0) : (!t.dependencies || t.dependencies.length === 0));
      }
    }

    // Apply sort
    if (sort) {
      tasks.sort((a, b) => {
        let aVal: any;
        let bVal: any;

        switch (sort.field) {
          case 'priority':
            const priorityOrder = { high: 3, medium: 2, low: 1 };
            aVal = priorityOrder[a.priority];
            bVal = priorityOrder[b.priority];
            break;
          case 'status':
            const statusOrder = { in_progress: 3, pending: 2, completed: 1 };
            aVal = statusOrder[a.status];
            bVal = statusOrder[b.status];
            break;
          case 'estimatedHours':
            aVal = a.estimatedHours || 0;
            bVal = b.estimatedHours || 0;
            break;
          case 'dependencies':
            aVal = a.dependencies?.length || 0;
            bVal = b.dependencies?.length || 0;
            break;
          case 'createdAt':
            aVal = a.startedAt?.getTime() || 0;
            bVal = b.startedAt?.getTime() || 0;
            break;
        }

        return sort.direction === 'asc' ? aVal - bVal : bVal - aVal;
      });
    }

    return tasks;
  }

  /**
   * Get task by ID
   */
  getTask(taskId: string): EnhancedTask | null {
    return this.tasks.get(taskId) || null;
  }

  /**
   * Get task statistics
   */
  getStatistics(): TaskStatistics {
    const tasks = Array.from(this.tasks.values());

    const byStatus = {
      pending: tasks.filter(t => t.status === 'pending').length,
      in_progress: tasks.filter(t => t.status === 'in_progress').length,
      completed: tasks.filter(t => t.status === 'completed').length,
    };

    const byPriority = {
      high: tasks.filter(t => t.priority === 'high').length,
      medium: tasks.filter(t => t.priority === 'medium').length,
      low: tasks.filter(t => t.priority === 'low').length,
    };

    const byPhase: Record<string, { total: number; completed: number; progress: number }> = {};
    for (const phase of this.phases.values()) {
      const phaseTasks = tasks.filter(t => t.phaseId === phase.id);
      const completedTasks = phaseTasks.filter(t => t.status === 'completed');
      byPhase[phase.id] = {
        total: phaseTasks.length,
        completed: completedTasks.length,
        progress: phaseTasks.length > 0 ? (completedTasks.length / phaseTasks.length) * 100 : 0,
      };
    }

    const estimatedHoursTotal = tasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
    const estimatedHoursRemaining = tasks
      .filter(t => t.status !== 'completed')
      .reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
    const actualHoursSpent = tasks.reduce((sum, t) => sum + (t.actualHours || 0), 0);

    const completionPercentage = tasks.length > 0 ? (byStatus.completed / tasks.length) * 100 : 0;
    const blockedTasks = tasks.filter(t => t.blockers && t.blockers.length > 0).length;

    return {
      total: tasks.length,
      byStatus,
      byPriority,
      byPhase,
      estimatedHoursTotal,
      estimatedHoursRemaining,
      actualHoursSpent,
      completionPercentage,
      blockedTasks,
    };
  }

  /**
   * Validate task dependencies
   */
  validateDependencies(): DependencyValidation {
    const errors: Array<{ taskId: string; message: string }> = [];
    const warnings: Array<{ taskId: string; message: string }> = [];
    const circularDependencies: string[][] = [];

    // Build dependency graph
    const graph = new Map<string, string[]>();
    for (const [taskId, task] of this.tasks) {
      graph.set(taskId, task.dependencies || []);
    }

    // Check for missing dependencies
    for (const [taskId, deps] of graph) {
      for (const depId of deps) {
        if (!this.tasks.has(depId)) {
          errors.push({
            taskId,
            message: `Dependency "${depId}" does not exist`,
          });
        }
      }
    }

    // Detect circular dependencies using DFS
    const visited = new Set<string>();
    const recStack = new Set<string>();

    const detectCycle = (taskId: string, path: string[]): void => {
      if (recStack.has(taskId)) {
        // Found a cycle
        const cycleStart = path.indexOf(taskId);
        const cycle = path.slice(cycleStart);
        circularDependencies.push(cycle);
        return;
      }

      if (visited.has(taskId)) {
        return;
      }

      visited.add(taskId);
      recStack.add(taskId);
      path.push(taskId);

      const deps = graph.get(taskId) || [];
      for (const depId of deps) {
        detectCycle(depId, [...path]);
      }

      recStack.delete(taskId);
    };

    for (const taskId of graph.keys()) {
      detectCycle(taskId, []);
    }

    // Check for tasks with completed dependencies but still pending
    for (const [taskId, task] of this.tasks) {
      if (task.status === 'pending' && task.dependencies && task.dependencies.length > 0) {
        const allDepsSatisfied = task.dependencies.every(depId => {
          const depTask = this.tasks.get(depId);
          return depTask && depTask.status === 'completed';
        });

        if (allDepsSatisfied) {
          warnings.push({
            taskId,
            message: 'All dependencies completed but task still pending',
          });
        }
      }
    }

    return {
      valid: errors.length === 0 && circularDependencies.length === 0,
      errors,
      warnings,
      circularDependencies,
    };
  }

  /**
   * Get task recommendations (what to work on next)
   */
  getRecommendations(): TaskRecommendation[] {
    const recommendations: TaskRecommendation[] = [];
    const tasks = Array.from(this.tasks.values());

    // Find tasks ready to start (all dependencies completed)
    const readyTasks = tasks.filter(task => {
      if (task.status !== 'pending') {
        return false;
      }

      if (!task.dependencies || task.dependencies.length === 0) {
        return true;
      }

      return task.dependencies.every(depId => {
        const depTask = this.tasks.get(depId);
        return depTask && depTask.status === 'completed';
      });
    });

    // Sort by priority
    readyTasks.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      return priorityOrder[b.priority] - priorityOrder[a.priority];
    });

    // Recommend starting high priority tasks
    readyTasks.slice(0, 3).forEach(task => {
      recommendations.push({
        taskId: task.id,
        reason: 'All dependencies completed',
        action: 'start',
        details: `${task.content} - Ready to start (${task.estimatedHours}h estimated)`,
        priority: task.priority,
      });
    });

    // Find blocked tasks
    const blockedTasks = tasks.filter(t => t.blockers && t.blockers.length > 0);
    blockedTasks.forEach(task => {
      recommendations.push({
        taskId: task.id,
        reason: `Blocked: ${task.blockers!.join(', ')}`,
        action: 'block',
        details: 'Resolve blockers before proceeding',
        priority: 'high',
      });
    });

    // Find tasks with very high estimates (should be split)
    const largeTasks = tasks.filter(t => t.estimatedHours && t.estimatedHours > 8);
    largeTasks.forEach(task => {
      recommendations.push({
        taskId: task.id,
        reason: `Large task (${task.estimatedHours}h)`,
        action: 'split',
        details: 'Consider breaking into smaller subtasks',
        priority: 'medium',
      });
    });

    return recommendations;
  }

  /**
   * Get task hierarchy by phase
   */
  getTaskHierarchy(): TaskHierarchy[] {
    const hierarchies: TaskHierarchy[] = [];

    for (const phase of this.phases.values()) {
      const phaseTasks = this.getTasks({ phaseId: [phase.id] });
      const completedTasks = phaseTasks.filter(t => t.status === 'completed').length;
      const progress = phaseTasks.length > 0 ? (completedTasks / phaseTasks.length) * 100 : 0;

      // Determine phase status
      let phaseStatus: 'pending' | 'in_progress' | 'completed';
      if (progress === 100) {
        phaseStatus = 'completed';
      } else if (progress > 0) {
        phaseStatus = 'in_progress';
      } else {
        phaseStatus = 'pending';
      }

      hierarchies.push({
        phase: {
          id: phase.id,
          name: phase.name,
          status: phaseStatus,
          progress,
        },
        tasks: phaseTasks,
      });
    }

    return hierarchies;
  }

  /**
   * Batch update tasks
   */
  batchUpdateTasks(
    updates: Array<{ taskId: string; status?: 'pending' | 'in_progress' | 'completed'; priority?: 'high' | 'medium' | 'low' }>
  ): BatchTaskResult {
    let processed = 0;
    let failed = 0;
    const errors: Array<{ taskId: string; error: string }> = [];

    for (const update of updates) {
      try {
        const task = this.tasks.get(update.taskId);
        if (!task) {
          throw new Error('Task not found');
        }

        if (update.status) {
          this.updateTaskStatus(update.taskId, update.status);
        }
        if (update.priority) {
          task.priority = update.priority;
        }

        processed++;
      } catch (error) {
        failed++;
        errors.push({
          taskId: update.taskId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    return {
      success: failed === 0,
      processed,
      failed,
      errors,
    };
  }

  /**
   * Calculate phase priority based on dependencies
   */
  private calculatePhasePriority(phase: ProjectPhase): 'high' | 'medium' | 'low' {
    // Phases with no dependencies are high priority
    if (phase.dependencies.length === 0) {
      return 'high';
    }

    // Phases with many tasks are higher priority
    if (phase.tasks.length > 10) {
      return 'high';
    }

    return 'medium';
  }

  /**
   * Clear all tasks
   */
  clear(): void {
    this.tasks.clear();
    this.phases.clear();
    this.taskHistory = [];
  }

  /**
   * Export tasks to JSON
   */
  exportTasks(): string {
    return JSON.stringify({
      tasks: Array.from(this.tasks.values()),
      phases: Array.from(this.phases.values()),
      history: this.taskHistory,
    }, null, 2);
  }

  /**
   * Import tasks from JSON
   */
  importTasks(json: string): void {
    const data = JSON.parse(json);
    
    this.tasks.clear();
    this.phases.clear();
    this.taskHistory = [];

    if (data.tasks) {
      for (const task of data.tasks) {
        this.tasks.set(task.id, task);
      }
    }

    if (data.phases) {
      for (const phase of data.phases) {
        this.phases.set(phase.id, phase);
      }
    }

    if (data.history) {
      this.taskHistory = data.history;
    }
  }
}
