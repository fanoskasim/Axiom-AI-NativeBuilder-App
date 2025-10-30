import { APBPhase } from '@axiom/shared-layer/contracts/apbContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface SubTask {
  id: string;
  name: string;
  phase: APBPhase;
  progress: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  startTime?: Date;
  endTime?: Date;
  estimatedDuration?: number; // in seconds
}

export interface ProgressSnapshot {
  phase: APBPhase;
  progress: number;
  message: string;
  timestamp: Date;
  estimatedTimeRemaining?: number; // in seconds
  subTasks?: SubTask[];
}

/**
 * APB Progress Tracker
 * 
 * Features:
 * - Fine-grained progress tracking within phases
 * - Sub-task progress management
 * - Estimated time remaining calculation
 * - Progress smoothing to avoid jumps
 * - Real-time progress snapshots
 */
export class APBProgressTracker {
  private progressHistory: Map<string, ProgressSnapshot[]>;
  private activeSubTasks: Map<string, SubTask[]>;
  private phaseStartTimes: Map<string, Date>;
  private publishCallback: (projectId: string) => (
    projectId: string,
    phase: APBPhase,
    progress: number,
    message: string,
    details?: any
  ) => Promise<void>;

  // Phase duration estimates (in seconds)
  private phaseDurations: Record<APBPhase, number> = {
    [APBPhase.BLUEPRINT]: 30,
    [APBPhase.SCAFFOLDING]: 20,
    [APBPhase.IMPLEMENTATION]: 120,
    [APBPhase.QUALITY_HEALING]: 60,
    [APBPhase.DEPLOYMENT]: 30,
    [APBPhase.COMPLETION]: 10,
  };

  // Phase progress ranges
  private phaseRanges: Record<APBPhase, { start: number; end: number }> = {
    [APBPhase.BLUEPRINT]: { start: 0, end: 25 },
    [APBPhase.SCAFFOLDING]: { start: 25, end: 40 },
    [APBPhase.IMPLEMENTATION]: { start: 40, end: 70 },
    [APBPhase.QUALITY_HEALING]: { start: 70, end: 85 },
    [APBPhase.DEPLOYMENT]: { start: 85, end: 95 },
    [APBPhase.COMPLETION]: { start: 95, end: 100 },
  };

  constructor(
    publishCallback: (projectId: string) => (
      projectId: string,
      phase: APBPhase,
      progress: number,
      message: string,
      details?: any
    ) => Promise<void>
  ) {
    this.progressHistory = new Map();
    this.activeSubTasks = new Map();
    this.phaseStartTimes = new Map();
    this.publishCallback = publishCallback;
  }

  /**
   * Start tracking a phase
   */
  startPhase(projectId: string, phase: APBPhase): void {
    const key = `${projectId}:${phase}`;
    this.phaseStartTimes.set(key, new Date());

    logger.debug('Phase started', { projectId, phase });
  }

  /**
   * Complete a phase
   */
  completePhase(projectId: string, phase: APBPhase): void {
    const key = `${projectId}:${phase}`;
    const startTime = this.phaseStartTimes.get(key);

    if (startTime) {
      const duration = (Date.now() - startTime.getTime()) / 1000;
      logger.info('Phase completed', {
        projectId,
        phase,
        durationSeconds: duration.toFixed(2),
      });

      // Update estimated duration for future builds
      this.updatePhaseDurationEstimate(phase, duration);
    }
  }

  /**
   * Add a sub-task to track
   */
  addSubTask(
    projectId: string,
    subTask: Omit<SubTask, 'progress' | 'status'>
  ): void {
    const tasks = this.activeSubTasks.get(projectId) || [];

    const newTask: SubTask = {
      ...subTask,
      progress: 0,
      status: 'pending',
    };

    tasks.push(newTask);
    this.activeSubTasks.set(projectId, tasks);

    logger.debug('Sub-task added', {
      projectId,
      subTaskId: newTask.id,
      name: newTask.name,
    });
  }

  /**
   * Update sub-task progress
   */
  updateSubTask(
    projectId: string,
    subTaskId: string,
    updates: Partial<SubTask>
  ): void {
    const tasks = this.activeSubTasks.get(projectId) || [];
    const task = tasks.find((t) => t.id === subTaskId);

    if (task) {
      Object.assign(task, updates);

      // Auto-set start/end times
      if (updates.status === 'running' && !task.startTime) {
        task.startTime = new Date();
      }
      if (
        (updates.status === 'completed' || updates.status === 'failed') &&
        !task.endTime
      ) {
        task.endTime = new Date();
      }

      logger.debug('Sub-task updated', {
        projectId,
        subTaskId,
        status: task.status,
        progress: task.progress,
      });
    }
  }

  /**
   * Calculate overall progress including sub-tasks
   */
  calculateProgress(projectId: string, phase: APBPhase): number {
    const tasks = this.activeSubTasks.get(projectId) || [];
    const phaseTasks = tasks.filter((t) => t.phase === phase);

    if (phaseTasks.length === 0) {
      return this.phaseRanges[phase].start;
    }

    // Calculate weighted average of sub-task progress
    const avgSubTaskProgress =
      phaseTasks.reduce((sum, task) => sum + task.progress, 0) /
      phaseTasks.length;

    // Map sub-task progress (0-100) to phase range
    const phaseRange = this.phaseRanges[phase];
    const phaseProgress =
      phaseRange.start +
      (avgSubTaskProgress / 100) * (phaseRange.end - phaseRange.start);

    return Math.floor(phaseProgress);
  }

  /**
   * Calculate estimated time remaining
   */
  calculateTimeRemaining(projectId: string, currentPhase: APBPhase): number {
    const key = `${projectId}:${currentPhase}`;
    const phaseStartTime = this.phaseStartTimes.get(key);

    if (!phaseStartTime) {
      // Return total remaining time if phase hasn't started
      return this.getTotalRemainingTime(currentPhase);
    }

    const elapsedSeconds = (Date.now() - phaseStartTime.getTime()) / 1000;
    const estimatedDuration = this.phaseDurations[currentPhase];
    const remainingInCurrentPhase = Math.max(
      0,
      estimatedDuration - elapsedSeconds
    );

    // Add estimated time for remaining phases
    const remainingPhases = this.getRemainingPhases(currentPhase);
    const remainingPhasesTime = remainingPhases.reduce(
      (sum, phase) => sum + this.phaseDurations[phase],
      0
    );

    return remainingInCurrentPhase + remainingPhasesTime;
  }

  /**
   * Record progress snapshot
   */
  recordSnapshot(
    projectId: string,
    phase: APBPhase,
    progress: number,
    message: string
  ): void {
    const snapshots = this.progressHistory.get(projectId) || [];

    const snapshot: ProgressSnapshot = {
      phase,
      progress,
      message,
      timestamp: new Date(),
      estimatedTimeRemaining: this.calculateTimeRemaining(projectId, phase),
      subTasks: this.activeSubTasks.get(projectId)?.filter(
        (t) => t.phase === phase
      ),
    };

    snapshots.push(snapshot);
    this.progressHistory.set(projectId, snapshots);

    // Keep only last 100 snapshots
    if (snapshots.length > 100) {
      this.progressHistory.set(projectId, snapshots.slice(-100));
    }
  }

  /**
   * Get progress history
   */
  getProgressHistory(projectId: string): ProgressSnapshot[] {
    return this.progressHistory.get(projectId) || [];
  }

  /**
   * Get active sub-tasks
   */
  getActiveSubTasks(projectId: string): SubTask[] {
    return this.activeSubTasks.get(projectId) || [];
  }

  /**
   * Get active sub-tasks for a specific phase
   */
  getPhaseSubTasks(projectId: string, phase: APBPhase): SubTask[] {
    const tasks = this.activeSubTasks.get(projectId) || [];
    return tasks.filter((t) => t.phase === phase);
  }

  /**
   * Clear progress tracking for a project
   */
  clearProgress(projectId: string): void {
    this.progressHistory.delete(projectId);
    this.activeSubTasks.delete(projectId);

    // Clear phase start times
    Object.values(APBPhase).forEach((phase) => {
      const key = `${projectId}:${phase}`;
      this.phaseStartTimes.delete(key);
    });

    logger.info('Progress tracking cleared', { projectId });
  }

  /**
   * Apply progress smoothing to avoid jumps
   */
  smoothProgress(
    currentProgress: number,
    targetProgress: number,
    maxJump: number = 5
  ): number {
    const diff = targetProgress - currentProgress;

    if (Math.abs(diff) <= maxJump) {
      return targetProgress;
    }

    return currentProgress + Math.sign(diff) * maxJump;
  }

  /**
   * Get statistics
   */
  getStatistics(projectId: string): {
    totalSnapshots: number;
    activeSubTasks: number;
    completedSubTasks: number;
    failedSubTasks: number;
    averageProgressPerMinute: number;
  } {
    const snapshots = this.progressHistory.get(projectId) || [];
    const subTasks = this.activeSubTasks.get(projectId) || [];

    // Calculate average progress per minute
    let avgProgressPerMinute = 0;
    if (snapshots.length >= 2) {
      const firstSnapshot = snapshots[0];
      const lastSnapshot = snapshots[snapshots.length - 1];
      const timeDiffMinutes =
        (lastSnapshot.timestamp.getTime() - firstSnapshot.timestamp.getTime()) /
        60000;
      const progressDiff = lastSnapshot.progress - firstSnapshot.progress;
      avgProgressPerMinute = progressDiff / timeDiffMinutes;
    }

    return {
      totalSnapshots: snapshots.length,
      activeSubTasks: subTasks.filter(
        (t) => t.status === 'pending' || t.status === 'running'
      ).length,
      completedSubTasks: subTasks.filter((t) => t.status === 'completed')
        .length,
      failedSubTasks: subTasks.filter((t) => t.status === 'failed').length,
      averageProgressPerMinute: avgProgressPerMinute,  // Fixed typo
    };
  }

  // Private helper methods

  private updatePhaseDurationEstimate(phase: APBPhase, actualDuration: number): void {
    // Use exponential moving average to update estimate
    const alpha = 0.3; // Weight for new observation
    const currentEstimate = this.phaseDurations[phase];
    const newEstimate = alpha * actualDuration + (1 - alpha) * currentEstimate;

    this.phaseDurations[phase] = newEstimate;

    logger.debug('Phase duration estimate updated', {
      phase,
      previousEstimate: currentEstimate.toFixed(2),
      actualDuration: actualDuration.toFixed(2),
      newEstimate: newEstimate.toFixed(2),
    });
  }

  private getTotalRemainingTime(fromPhase: APBPhase): number {
    const phases = [
      APBPhase.BLUEPRINT,
      APBPhase.SCAFFOLDING,
      APBPhase.IMPLEMENTATION,
      APBPhase.QUALITY_HEALING,
      APBPhase.DEPLOYMENT,
      APBPhase.COMPLETION,
    ];

    const fromIndex = phases.indexOf(fromPhase);
    const remainingPhases = phases.slice(fromIndex);

    return remainingPhases.reduce(
      (sum, phase) => sum + this.phaseDurations[phase],
      0
    );
  }

  private getRemainingPhases(currentPhase: APBPhase): APBPhase[] {
    const phases = [
      APBPhase.BLUEPRINT,
      APBPhase.SCAFFOLDING,
      APBPhase.IMPLEMENTATION,
      APBPhase.QUALITY_HEALING,
      APBPhase.DEPLOYMENT,
      APBPhase.COMPLETION,
    ];

    const currentIndex = phases.indexOf(currentPhase);
    return phases.slice(currentIndex + 1);
  }
}
