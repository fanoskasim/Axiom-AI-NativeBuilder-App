/**
 * Tests for TodoWrite Integration Service
 * 
 * Comprehensive test suite covering:
 * - Plan to todo conversion
 * - Task status updates
 * - APB progress sync
 * - Task filtering and sorting
 * - Dependency validation
 * - Task recommendations
 * - Task hierarchy
 * - Statistics calculation
 */

import { TodoWriteIntegration } from '../services/todoWriteIntegration';
import { ComprehensivePlan } from '../services/strategicPlanningEngine';

describe('TodoWriteIntegration', () => {
  let integration: TodoWriteIntegration;
  let samplePlan: ComprehensivePlan;

  beforeEach(() => {
    integration = new TodoWriteIntegration();

    // Create sample plan
    samplePlan = {
      project_overview: {
        name: 'Test Project',
        goal: 'Build test application',
        description: 'A test project for TodoWrite integration',
        project_type: 'web',
        estimated_duration: 40,
        complexity: 'moderate',
      },
      requirements: {
        functional: [],
        non_functional: [],
        technical: [],
        business: [],
      },
      tech_stack: [],
      architecture_decisions: [],
      phases: [
        {
          id: 'phase-1',
          name: 'Setup',
          description: 'Initial setup',
          duration_estimate: 10,
          dependencies: [],
          tasks: [
            {
              id: 'task-1',
              title: 'Initialize project',
              description: 'Set up project structure',
              phase_id: 'phase-1',
              priority: 'high',
              status: 'pending',
              estimated_hours: 5,
              dependencies: [],
              skills_required: ['setup'],
              acceptance_criteria: ['Project initialized'],
            },
            {
              id: 'task-2',
              title: 'Install dependencies',
              description: 'Install required packages',
              phase_id: 'phase-1',
              priority: 'high',
              status: 'pending',
              estimated_hours: 5,
              dependencies: ['task-1'],
              skills_required: ['npm'],
              acceptance_criteria: ['Dependencies installed'],
            },
          ],
          deliverables: [],
          risks: [],
        },
        {
          id: 'phase-2',
          name: 'Implementation',
          description: 'Build features',
          duration_estimate: 30,
          dependencies: ['phase-1'],
          tasks: [
            {
              id: 'task-3',
              title: 'Build feature A',
              description: 'Implement feature A',
              phase_id: 'phase-2',
              priority: 'medium',
              status: 'pending',
              estimated_hours: 15,
              dependencies: ['task-2'],
              skills_required: ['coding'],
              acceptance_criteria: ['Feature A works'],
            },
            {
              id: 'task-4',
              title: 'Build feature B',
              description: 'Implement feature B',
              phase_id: 'phase-2',
              priority: 'low',
              status: 'pending',
              estimated_hours: 15,
              dependencies: ['task-3'],
              skills_required: ['coding'],
              acceptance_criteria: ['Feature B works'],
            },
          ],
          deliverables: [],
          risks: [],
        },
      ],
      overall_risks: [],
      success_criteria: [],
      milestones: [],
      resource_requirements: {
        agents_needed: [],
        external_dependencies: [],
        api_keys_needed: [],
      },
    } as ComprehensivePlan;
  });

  afterEach(() => {
    integration.clear();
  });

  describe('Plan to Todo Conversion', () => {
    it('should convert plan to TodoWrite format', () => {
      const todos = integration.convertPlanToTodos(samplePlan);

      expect(todos.length).toBeGreaterThan(0);
      expect(todos[0].id).toBe('project-overview');
      expect(todos[0].content).toContain('Test Project');
    });

    it('should create phase tasks', () => {
      const todos = integration.convertPlanToTodos(samplePlan);

      const phaseTasks = todos.filter(t => t.id.startsWith('phase-'));
      expect(phaseTasks.length).toBe(2);
    });

    it('should create individual tasks under phases', () => {
      const todos = integration.convertPlanToTodos(samplePlan);

      const individualTasks = todos.filter(t => t.id.startsWith('task-'));
      expect(individualTasks.length).toBe(4);
    });

    it('should indent task content under phases', () => {
      const todos = integration.convertPlanToTodos(samplePlan);

      const task = todos.find(t => t.id === 'task-1');
      expect(task?.content).toContain('└─');
    });

    it('should preserve task priorities', () => {
      const todos = integration.convertPlanToTodos(samplePlan);

      const task1 = todos.find(t => t.id === 'task-1');
      expect(task1?.priority).toBe('high');

      const task4 = todos.find(t => t.id === 'task-4');
      expect(task4?.priority).toBe('low');
    });

    it('should store enhanced task data internally', () => {
      integration.convertPlanToTodos(samplePlan);

      const task = integration.getTask('task-1');
      expect(task).toBeDefined();
      expect(task?.phaseId).toBe('phase-1');
      expect(task?.estimatedHours).toBe(5);
    });
  });

  describe('Task Status Updates', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should update task status', () => {
      const update = integration.updateTaskStatus('task-1', 'in_progress');

      expect(update).toBeDefined();
      expect(update?.newStatus).toBe('in_progress');
      expect(update?.previousStatus).toBe('pending');

      const task = integration.getTask('task-1');
      expect(task?.status).toBe('in_progress');
    });

    it('should set started timestamp when task starts', () => {
      integration.updateTaskStatus('task-1', 'in_progress');

      const task = integration.getTask('task-1');
      expect(task?.startedAt).toBeDefined();
    });

    it('should set completed timestamp when task completes', () => {
      integration.updateTaskStatus('task-1', 'completed');

      const task = integration.getTask('task-1');
      expect(task?.completedAt).toBeDefined();
      expect(task?.progressPercentage).toBe(100);
    });

    it('should track progress percentage', () => {
      integration.updateTaskStatus('task-1', 'in_progress', {
        progressPercentage: 50,
      });

      const task = integration.getTask('task-1');
      expect(task?.progressPercentage).toBe(50);
    });

    it('should add notes to tasks', () => {
      integration.updateTaskStatus('task-1', 'in_progress', {
        note: 'Working on setup',
      });

      const task = integration.getTask('task-1');
      expect(task?.notes).toContain('Working on setup');
    });

    it('should track blockers', () => {
      integration.updateTaskStatus('task-1', 'in_progress', {
        blocker: 'Waiting for API keys',
      });

      const task = integration.getTask('task-1');
      expect(task?.blockers).toContain('Waiting for API keys');
    });

    it('should trigger callback on update', () => {
      const callback = jest.fn();
      integration.setTaskUpdateCallback(callback);

      integration.updateTaskStatus('task-1', 'in_progress');

      expect(callback).toHaveBeenCalledWith(
        expect.objectContaining({
          taskId: 'task-1',
          newStatus: 'in_progress',
        })
      );
    });
  });

  describe('APB Progress Sync', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should auto-complete tasks based on APB progress', () => {
      // 100% progress should complete all tasks in phase
      integration.syncAPBProgress('test-project', 'phase-1', 100);

      const task1 = integration.getTask('task-1');
      const task2 = integration.getTask('task-2');

      expect(task1?.status).toBe('completed');
      expect(task2?.status).toBe('completed');
    });

    it('should auto-start tasks based on APB progress', () => {
      // 25% progress should start first task
      integration.syncAPBProgress('test-project', 'phase-1', 25);

      const task1 = integration.getTask('task-1');
      expect(task1?.status).toBe('in_progress');
    });

    it('should not affect tasks in other phases', () => {
      integration.syncAPBProgress('test-project', 'phase-1', 100);

      const task3 = integration.getTask('task-3');
      expect(task3?.status).toBe('pending');
    });
  });

  describe('Task Filtering and Sorting', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
      integration.updateTaskStatus('task-1', 'completed');
      integration.updateTaskStatus('task-2', 'in_progress');
    });

    it('should filter tasks by status', () => {
      const pending = integration.getTasks({ status: ['pending'] });
      expect(pending.every(t => t.status === 'pending')).toBe(true);

      const inProgress = integration.getTasks({ status: ['in_progress'] });
      expect(inProgress.every(t => t.status === 'in_progress')).toBe(true);
    });

    it('should filter tasks by priority', () => {
      const highPriority = integration.getTasks({ priority: ['high'] });
      expect(highPriority.every(t => t.priority === 'high')).toBe(true);
    });

    it('should filter tasks by phase', () => {
      const phase1Tasks = integration.getTasks({ phaseId: ['phase-1'] });
      expect(phase1Tasks.every(t => t.phaseId === 'phase-1')).toBe(true);
    });

    it('should sort tasks by priority', () => {
      const tasks = integration.getTasks(undefined, {
        field: 'priority',
        direction: 'desc',
      });

      // High priority should come first
      const priorities = tasks.map(t => t.priority);
      const firstHigh = priorities.indexOf('high');
      const firstLow = priorities.indexOf('low');

      if (firstHigh !== -1 && firstLow !== -1) {
        expect(firstHigh).toBeLessThan(firstLow);
      }
    });

    it('should sort tasks by estimated hours', () => {
      const tasks = integration.getTasks(undefined, {
        field: 'estimatedHours',
        direction: 'asc',
      });

      // Should be sorted ascending
      for (let i = 1; i < tasks.length; i++) {
        const prev = tasks[i - 1].estimatedHours || 0;
        const curr = tasks[i].estimatedHours || 0;
        expect(curr).toBeGreaterThanOrEqual(prev);
      }
    });
  });

  describe('Dependency Validation', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should validate dependencies successfully', () => {
      const validation = integration.validateDependencies();

      expect(validation.valid).toBe(true);
      expect(validation.errors.length).toBe(0);
    });

    it('should detect missing dependencies', () => {
      // Manually add a task with non-existent dependency
      const task = integration.getTask('task-1');
      if (task) {
        task.dependencies = ['non-existent-task'];
      }

      const validation = integration.validateDependencies();

      expect(validation.valid).toBe(false);
      expect(validation.errors.length).toBeGreaterThan(0);
      expect(validation.errors[0].message).toContain('does not exist');
    });

    it('should detect circular dependencies', () => {
      // Create circular dependency: task-1 -> task-2 -> task-1
      const task1 = integration.getTask('task-1');
      const task2 = integration.getTask('task-2');

      if (task1 && task2) {
        task1.dependencies = ['task-2'];
        task2.dependencies = ['task-1'];
      }

      const validation = integration.validateDependencies();

      expect(validation.valid).toBe(false);
      expect(validation.circularDependencies.length).toBeGreaterThan(0);
    });

    it('should warn about ready tasks still pending', () => {
      // Complete dependency but leave dependent task pending
      integration.updateTaskStatus('task-1', 'completed');

      const validation = integration.validateDependencies();

      const warnings = validation.warnings.filter(w => w.taskId === 'task-2');
      expect(warnings.length).toBeGreaterThan(0);
    });
  });

  describe('Task Recommendations', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should recommend starting tasks with no dependencies', () => {
      const recommendations = integration.getRecommendations();

      const startRecs = recommendations.filter(r => r.action === 'start');
      expect(startRecs.length).toBeGreaterThan(0);
    });

    it('should recommend high priority tasks first', () => {
      const recommendations = integration.getRecommendations();

      const startRecs = recommendations.filter(r => r.action === 'start');
      if (startRecs.length > 0) {
        expect(startRecs[0].priority).toBe('high');
      }
    });

    it('should recommend splitting large tasks', () => {
      // Add a large task
      const task = integration.getTask('task-3');
      if (task) {
        task.estimatedHours = 20; // Large task
      }

      const recommendations = integration.getRecommendations();

      const splitRecs = recommendations.filter(r => r.action === 'split');
      expect(splitRecs.length).toBeGreaterThan(0);
    });

    it('should flag blocked tasks', () => {
      integration.updateTaskStatus('task-1', 'in_progress', {
        blocker: 'Waiting for API keys',
      });

      const recommendations = integration.getRecommendations();

      const blockRecs = recommendations.filter(r => r.action === 'block');
      expect(blockRecs.length).toBeGreaterThan(0);
    });
  });

  describe('Task Statistics', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should calculate total tasks', () => {
      const stats = integration.getStatistics();

      expect(stats.total).toBe(4);
    });

    it('should calculate tasks by status', () => {
      integration.updateTaskStatus('task-1', 'completed');
      integration.updateTaskStatus('task-2', 'in_progress');

      const stats = integration.getStatistics();

      expect(stats.byStatus.completed).toBe(1);
      expect(stats.byStatus.in_progress).toBe(1);
      expect(stats.byStatus.pending).toBe(2);
    });

    it('should calculate tasks by priority', () => {
      const stats = integration.getStatistics();

      expect(stats.byPriority.high).toBe(2);
      expect(stats.byPriority.medium).toBe(1);
      expect(stats.byPriority.low).toBe(1);
    });

    it('should calculate phase progress', () => {
      integration.updateTaskStatus('task-1', 'completed');
      integration.updateTaskStatus('task-2', 'completed');

      const stats = integration.getStatistics();

      expect(stats.byPhase['phase-1'].progress).toBe(100);
      expect(stats.byPhase['phase-2'].progress).toBe(0);
    });

    it('should calculate estimated hours', () => {
      const stats = integration.getStatistics();

      expect(stats.estimatedHoursTotal).toBe(40);
      expect(stats.estimatedHoursRemaining).toBe(40);
    });

    it('should calculate completion percentage', () => {
      integration.updateTaskStatus('task-1', 'completed');
      integration.updateTaskStatus('task-2', 'completed');

      const stats = integration.getStatistics();

      expect(stats.completionPercentage).toBe(50);
    });

    it('should count blocked tasks', () => {
      integration.updateTaskStatus('task-1', 'in_progress', {
        blocker: 'Test blocker',
      });

      const stats = integration.getStatistics();

      expect(stats.blockedTasks).toBe(1);
    });
  });

  describe('Task Hierarchy', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should organize tasks by phase', () => {
      const hierarchy = integration.getTaskHierarchy();

      expect(hierarchy.length).toBe(2);
      expect(hierarchy[0].phase.id).toBe('phase-1');
      expect(hierarchy[1].phase.id).toBe('phase-2');
    });

    it('should calculate phase progress', () => {
      integration.updateTaskStatus('task-1', 'completed');

      const hierarchy = integration.getTaskHierarchy();
      const phase1 = hierarchy.find(h => h.phase.id === 'phase-1');

      expect(phase1?.phase.progress).toBe(50);
    });

    it('should determine phase status', () => {
      integration.updateTaskStatus('task-1', 'completed');
      integration.updateTaskStatus('task-2', 'completed');

      const hierarchy = integration.getTaskHierarchy();
      const phase1 = hierarchy.find(h => h.phase.id === 'phase-1');

      expect(phase1?.phase.status).toBe('completed');
    });
  });

  describe('Batch Operations', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
    });

    it('should batch update multiple tasks', () => {
      const result = integration.batchUpdateTasks([
        { taskId: 'task-1', status: 'completed' },
        { taskId: 'task-2', status: 'in_progress' },
        { taskId: 'task-3', priority: 'high' },
      ]);

      expect(result.success).toBe(true);
      expect(result.processed).toBe(3);
      expect(result.failed).toBe(0);

      expect(integration.getTask('task-1')?.status).toBe('completed');
      expect(integration.getTask('task-2')?.status).toBe('in_progress');
      expect(integration.getTask('task-3')?.priority).toBe('high');
    });

    it('should handle errors in batch operations', () => {
      const result = integration.batchUpdateTasks([
        { taskId: 'task-1', status: 'completed' },
        { taskId: 'non-existent', status: 'completed' },
      ]);

      expect(result.success).toBe(false);
      expect(result.processed).toBe(1);
      expect(result.failed).toBe(1);
      expect(result.errors.length).toBe(1);
    });
  });

  describe('Import/Export', () => {
    beforeEach(() => {
      integration.convertPlanToTodos(samplePlan);
      integration.updateTaskStatus('task-1', 'completed');
    });

    it('should export tasks to JSON', () => {
      const json = integration.exportTasks();

      expect(json).toBeDefined();
      expect(typeof json).toBe('string');

      const parsed = JSON.parse(json);
      expect(parsed.tasks).toBeDefined();
      expect(parsed.phases).toBeDefined();
      expect(parsed.history).toBeDefined();
    });

    it('should import tasks from JSON', () => {
      const json = integration.exportTasks();

      // Clear and import
      integration.clear();
      expect(integration.getStatistics().total).toBe(0);

      integration.importTasks(json);
      expect(integration.getStatistics().total).toBe(4);
    });

    it('should preserve task state after import', () => {
      const json = integration.exportTasks();

      integration.clear();
      integration.importTasks(json);

      const task1 = integration.getTask('task-1');
      expect(task1?.status).toBe('completed');
    });
  });
});
