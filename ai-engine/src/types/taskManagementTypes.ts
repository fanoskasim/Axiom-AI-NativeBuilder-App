/**
 * Task Management Types
 * 
 * Defines structures for TodoWrite integration and task tracking.
 * Used to convert project plans into actionable todo lists.
 */

/**
 * TodoWrite task format (matches the tool's expected structure)
 */
export interface TodoWriteTask {
  id: string;
  content: string;
  status: 'pending' | 'in_progress' | 'completed';
  priority: 'high' | 'medium' | 'low';
}

/**
 * Enhanced task with additional metadata for internal tracking
 */
export interface EnhancedTask extends TodoWriteTask {
  // Original data
  phaseId?: string;
  phaseName?: string;
  estimatedHours?: number;
  dependencies?: string[]; // Task IDs
  assignedAgent?: string;
  
  // Tracking
  startedAt?: Date;
  completedAt?: Date;
  actualHours?: number;
  
  // Progress
  subtasks?: EnhancedTask[];
  progressPercentage?: number; // 0-100
  
  // Metadata
  acceptance_criteria?: string[];
  notes?: string[];
  blockers?: string[];
}

/**
 * Task hierarchy structure
 */
export interface TaskHierarchy {
  phase: {
    id: string;
    name: string;
    status: 'pending' | 'in_progress' | 'completed';
    progress: number; // 0-100
  };
  tasks: EnhancedTask[];
}

/**
 * Task update event
 */
export interface TaskUpdate {
  taskId: string;
  previousStatus: 'pending' | 'in_progress' | 'completed';
  newStatus: 'pending' | 'in_progress' | 'completed';
  timestamp: Date;
  metadata?: {
    progressPercentage?: number;
    note?: string;
    blocker?: string;
  };
}

/**
 * Task statistics
 */
export interface TaskStatistics {
  total: number;
  byStatus: {
    pending: number;
    in_progress: number;
    completed: number;
  };
  byPriority: {
    high: number;
    medium: number;
    low: number;
  };
  byPhase: Record<string, {
    total: number;
    completed: number;
    progress: number;
  }>;
  estimatedHoursTotal: number;
  estimatedHoursRemaining: number;
  actualHoursSpent: number;
  completionPercentage: number;
  blockedTasks: number;
}

/**
 * Task filter options
 */
export interface TaskFilter {
  status?: ('pending' | 'in_progress' | 'completed')[];
  priority?: ('high' | 'medium' | 'low')[];
  phaseId?: string[];
  assignedAgent?: string[];
  hasBlockers?: boolean;
  hasDependencies?: boolean;
}

/**
 * Task sort options
 */
export interface TaskSortOptions {
  field: 'priority' | 'status' | 'estimatedHours' | 'dependencies' | 'createdAt';
  direction: 'asc' | 'desc';
}

/**
 * Dependency validation result
 */
export interface DependencyValidation {
  valid: boolean;
  errors: Array<{
    taskId: string;
    message: string;
  }>;
  warnings: Array<{
    taskId: string;
    message: string;
  }>;
  circularDependencies: string[][]; // Array of cycles
}

/**
 * Task recommendation
 */
export interface TaskRecommendation {
  taskId: string;
  reason: string;
  action: 'start' | 'block' | 'reassign' | 'split' | 'merge';
  details: string;
  priority: 'high' | 'medium' | 'low';
}

/**
 * Batch task operation result
 */
export interface BatchTaskResult {
  success: boolean;
  processed: number;
  failed: number;
  errors: Array<{
    taskId: string;
    error: string;
  }>;
}
