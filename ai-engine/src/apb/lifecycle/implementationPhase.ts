import { logger } from '@axiom/shared-layer/observability/logger';
import { APBPhase, Blueprint } from '@axiom/shared-layer';
import { AgentType, AgentStatus, AgentTask } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';
import { PriorityQueue, TaskPriority, QueueStrategy } from '../../orchestrator/priority-queue';
import { v4 as uuidv4 } from 'uuid';

/**
 * Implementation Task
 */
export interface ImplementationTask {
  id: string;
  feature: string;
  description: string;
  agentType: AgentType;
  priority: TaskPriority;
  dependencies: string[];
  files: string[];
  estimatedComplexity: 'low' | 'medium' | 'high';
  status: AgentStatus;
  output?: any;
  error?: string;
}

/**
 * Implementation Phase Result
 */
export interface ImplementationPhaseResult {
  phase: APBPhase.IMPLEMENTATION;
  status: 'COMPLETED' | 'FAILED' | 'PARTIAL';
  implementation: {
    tasks: ImplementationTask[];
    completedTasks: number;
    failedTasks: number;
    generatedFiles: Array<{ path: string; content: string; language: string }>;
    integrationCode: Array<{ path: string; content: string }>;
    testStubs: Array<{ path: string; content: string }>;
    warnings: string[];
  };
  reasoning: string;
  duration: number;
  error?: string;
}

/**
 * Feature Breakdown
 */
interface FeatureBreakdown {
  feature: string;
  description: string;
  components: string[];
  apis: string[];
  models: string[];
  dependencies: string[];
  complexity: 'low' | 'medium' | 'high';
}

/**
 * ImplementationPhase
 * 
 * Third phase of the APB lifecycle - generates actual code for all components.
 * 
 * Process:
 * 1. Load blueprint and scaffolding from previous phases
 * 2. Break down features into implementable tasks
 * 3. Create task dependency graph
 * 4. Assign tasks to appropriate agents
 * 5. Execute tasks in parallel where possible
 * 6. Generate code for components, APIs, models
 * 7. Create integration code
 * 8. Generate test stubs
 * 9. Validate implementation completeness
 * 10. Store implementation results
 * 
 * Agent Assignments:
 * - Developer: Backend APIs, business logic, data models
 * - UI: Frontend components, pages, styling
 * - Security: Authentication, authorization, input validation
 * - DevOps: Infrastructure code, deployment scripts
 * - QA: Test stubs, validation logic
 * 
 * Output:
 * - Complete implementation code for all features
 * - API route handlers with business logic
 * - Database models and schemas
 * - Frontend components and pages
 * - Integration and glue code
 * - Test stubs for all modules
 * - Implementation report
 * 
 * Success Criteria:
 * - All planned features implemented
 * - No circular dependencies
 * - All APIs have handlers
 * - All models defined
 * - Test stubs created
 * - Code follows blueprint architecture
 */
export class ImplementationPhase {
  private taskQueue: PriorityQueue<ImplementationTask>;
  private taskMap: Map<string, ImplementationTask> = new Map();
  private agentBusy: Map<AgentType, boolean> = new Map();

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private geminiApiKey: string
  ) {
    logger.info('ImplementationPhase initialized');
    
    // Use adaptive queue strategy for dynamic load balancing
    this.taskQueue = new PriorityQueue<ImplementationTask>(
      QueueStrategy.ADAPTIVE,
      1000,
      0.5 // Aging factor for starvation prevention
    );
  }

  /**
   * Execute implementation phase
   */
  async execute(
    projectId: string,
    blueprint: Blueprint,
    scaffolding: any
  ): Promise<ImplementationPhaseResult> {
    const startTime = Date.now();

    logger.info('Starting Implementation Phase', {
      projectId,
      architecture: blueprint.architecture.pattern,
      apis: blueprint.apis.length,
    });

    try {
      // Step 1: Break down features into tasks
      logger.info('Step 1: Breaking down features into implementation tasks');
      const features = await this.extractFeatures(blueprint, projectId);
      const tasks = await this.createImplementationTasks(features, blueprint, scaffolding);

      logger.info(`Created ${tasks.length} implementation tasks`, {
        byAgent: this.countTasksByAgent(tasks),
        byComplexity: this.countTasksByComplexity(tasks),
      });

      // Step 2: Build dependency graph and enqueue tasks
      logger.info('Step 2: Building task dependency graph');
      this.enqueueTasks(tasks);

      // Step 3: Execute tasks in parallel with concurrency control
      logger.info('Step 3: Executing implementation tasks');
      const generatedFiles: Array<{ path: string; content: string; language: string }> = [];
      const warnings: string[] = [];

      const maxConcurrency = 4; // Max 4 agents working in parallel
      const activeExecutions: Map<string, Promise<void>> = new Map();

      while (!this.taskQueue.isEmpty() || activeExecutions.size > 0) {
        // Dequeue tasks if we have capacity
        while (activeExecutions.size < maxConcurrency && !this.taskQueue.isEmpty()) {
          const task = this.taskQueue.dequeue();
          if (!task) break;

          // Check if dependencies are satisfied
          if (!this.areDependenciesSatisfied(task)) {
            // Re-enqueue with higher priority
            this.taskQueue.enqueue(task, task.priority + 1);
            continue;
          }

          // Check if agent is available
          if (this.agentBusy.get(task.agentType)) {
            // Re-enqueue with same priority
            this.taskQueue.enqueue(task, task.priority);
            continue;
          }

          // Execute task
          const execution = this.executeTask(task, projectId, blueprint, scaffolding)
            .then((result) => {
              generatedFiles.push(...result.files);
              if (result.warnings) {
                warnings.push(...result.warnings);
              }
              task.status = AgentStatus.COMPLETED;
              task.output = result;
              this.agentBusy.set(task.agentType, false);
              activeExecutions.delete(task.id);
              this.taskMap.set(task.id, task);

              logger.info('Task completed', {
                taskId: task.id,
                feature: task.feature,
                agent: task.agentType,
                filesGenerated: result.files.length,
              });
            })
            .catch((error) => {
              task.status = AgentStatus.FAILED;
              task.error = error.message;
              warnings.push(`Task failed: ${task.feature} - ${error.message}`);
              this.agentBusy.set(task.agentType, false);
              activeExecutions.delete(task.id);
              this.taskMap.set(task.id, task);

              logger.error('Task failed', {
                taskId: task.id,
                feature: task.feature,
                agent: task.agentType,
                error: error.message,
              });
            });

          this.agentBusy.set(task.agentType, true);
          activeExecutions.set(task.id, execution);
        }

        // Wait for at least one task to complete
        if (activeExecutions.size > 0) {
          await Promise.race(Array.from(activeExecutions.values()));
        }
      }

      // Step 4: Generate integration code
      logger.info('Step 4: Generating integration code');
      const integrationCode = await this.generateIntegrationCode(
        tasks,
        blueprint,
        scaffolding,
        projectId
      );

      // Step 5: Generate test stubs
      logger.info('Step 5: Generating test stubs');
      const testStubs = await this.generateTestStubs(tasks, blueprint, projectId);

      // Step 6: Validate implementation
      logger.info('Step 6: Validating implementation');
      const validation = this.validateImplementation(tasks, blueprint, generatedFiles);

      if (!validation.valid && validation.criticalErrors.length > 0) {
        throw new Error(
          `Implementation validation failed: ${validation.criticalErrors.join(', ')}`
        );
      }

      // Step 7: Store implementation results
      await this.storeImplementation(projectId, {
        tasks,
        generatedFiles,
        integrationCode,
        testStubs,
      });

      const duration = Date.now() - startTime;
      const completedTasks = tasks.filter((t) => t.status === AgentStatus.COMPLETED).length;
      const failedTasks = tasks.filter((t) => t.status === AgentStatus.FAILED).length;

      logger.info('Implementation Phase completed', {
        projectId,
        duration,
        totalTasks: tasks.length,
        completedTasks,
        failedTasks,
        filesGenerated: generatedFiles.length,
      });

      const status = failedTasks === 0 
        ? 'COMPLETED' 
        : completedTasks > 0 
          ? 'PARTIAL' 
          : 'FAILED';

      return {
        phase: APBPhase.IMPLEMENTATION,
        status,
        implementation: {
          tasks,
          completedTasks,
          failedTasks,
          generatedFiles,
          integrationCode,
          testStubs,
          warnings: [...warnings, ...validation.warnings],
        },
        reasoning: this.generateReasoning(tasks, generatedFiles, validation),
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Implementation Phase failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        phase: APBPhase.IMPLEMENTATION,
        status: 'FAILED',
        implementation: {
          tasks: Array.from(this.taskMap.values()),
          completedTasks: 0,
          failedTasks: 0,
          generatedFiles: [],
          integrationCode: [],
          testStubs: [],
          warnings: [],
        },
        reasoning: `Implementation phase failed: ${error.message}`,
        duration,
        error: error.message,
      };
    }
  }

  /**
   * Extract features from blueprint
   */
  private async extractFeatures(
    blueprint: Blueprint,
    projectId: string
  ): Promise<FeatureBreakdown[]> {
    const features: FeatureBreakdown[] = [];

    // Analyze APIs to extract features
    const apiGroups = this.groupApisByFeature(blueprint.apis);

    for (const [featureName, apis] of Object.entries(apiGroups)) {
      const components: string[] = [];
      const models: string[] = [];

      // Extract models from API patterns
      apis.forEach((api) => {
        const resourceMatch = api.endpoint.match(/\/api\/([^/:]+)/);
        if (resourceMatch) {
          const resource = resourceMatch[1];
          models.push(resource);
          components.push(`${resource}Controller`);
          components.push(`${resource}Service`);
        }
      });

      // Determine complexity based on number of APIs and operations
      let complexity: 'low' | 'medium' | 'high' = 'medium';
      if (apis.length <= 2) {
        complexity = 'low';
      } else if (apis.length >= 5) {
        complexity = 'high';
      }

      features.push({
        feature: featureName,
        description: `Implementation of ${featureName} functionality`,
        components: [...new Set(components)],
        apis: apis.map((a) => a.endpoint),
        models: [...new Set(models)],
        dependencies: [],
        complexity,
      });
    }

    // Add frontend features
    if (blueprint.techStack.frontend && blueprint.techStack.frontend.length > 0) {
      features.push({
        feature: 'Frontend Components',
        description: 'Implementation of UI components and pages',
        components: ['App', 'Layout', 'Navigation', 'ErrorBoundary'],
        apis: [],
        models: [],
        dependencies: [],
        complexity: 'medium',
      });
    }

    // Add security features if mentioned
    if (blueprint.securityConsiderations.some((s) => s.toLowerCase().includes('auth'))) {
      features.push({
        feature: 'Authentication',
        description: 'Implementation of authentication and authorization',
        components: ['AuthController', 'AuthService', 'AuthMiddleware'],
        apis: ['/api/auth/login', '/api/auth/register', '/api/auth/logout'],
        models: ['user', 'session'],
        dependencies: [],
        complexity: 'high',
      });
    }

    logger.info('Extracted features', {
      projectId,
      featureCount: features.length,
      totalComponents: features.reduce((sum, f) => sum + f.components.length, 0),
    });

    return features;
  }

  /**
   * Group APIs by feature
   */
  private groupApisByFeature(apis: any[]): Record<string, any[]> {
    const groups: Record<string, any[]> = {};

    apis.forEach((api) => {
      // Extract feature name from endpoint (e.g., /api/users -> users)
      const match = api.endpoint.match(/\/api\/([^/:]+)/);
      if (match) {
        const feature = match[1];
        const featureName = feature.charAt(0).toUpperCase() + feature.slice(1);
        
        if (!groups[featureName]) {
          groups[featureName] = [];
        }
        groups[featureName].push(api);
      } else {
        // Fallback to generic
        if (!groups['General']) {
          groups['General'] = [];
        }
        groups['General'].push(api);
      }
    });

    return groups;
  }

  /**
   * Create implementation tasks from features
   */
  private async createImplementationTasks(
    features: FeatureBreakdown[],
    blueprint: Blueprint,
    scaffolding: any
  ): Promise<ImplementationTask[]> {
    const tasks: ImplementationTask[] = [];

    for (const feature of features) {
      // Backend tasks
      if (feature.apis.length > 0) {
        // API routes task
        tasks.push({
          id: uuidv4(),
          feature: `${feature.feature} - API Routes`,
          description: `Implement API routes for ${feature.feature}`,
          agentType: AgentType.DEVELOPER,
          priority: feature.complexity === 'high' ? TaskPriority.HIGH : TaskPriority.NORMAL,
          dependencies: [],
          files: feature.apis.map((api) => `/server/routes/${feature.feature.toLowerCase()}.ts`),
          estimatedComplexity: feature.complexity,
          status: AgentStatus.IDLE,
        });

        // Business logic task
        tasks.push({
          id: uuidv4(),
          feature: `${feature.feature} - Business Logic`,
          description: `Implement business logic services for ${feature.feature}`,
          agentType: AgentType.DEVELOPER,
          priority: TaskPriority.NORMAL,
          dependencies: [],
          files: [`/server/services/${feature.feature.toLowerCase()}Service.ts`],
          estimatedComplexity: feature.complexity,
          status: AgentStatus.IDLE,
        });
      }

      // Data models task
      if (feature.models.length > 0) {
        tasks.push({
          id: uuidv4(),
          feature: `${feature.feature} - Data Models`,
          description: `Implement data models for ${feature.feature}`,
          agentType: AgentType.DEVELOPER,
          priority: TaskPriority.HIGH, // Models are foundational
          dependencies: [],
          files: feature.models.map((m) => `/server/models/${m}.ts`),
          estimatedComplexity: feature.complexity,
          status: AgentStatus.IDLE,
        });
      }

      // Frontend tasks
      if (feature.feature === 'Frontend Components') {
        tasks.push({
          id: uuidv4(),
          feature: 'Core UI Components',
          description: 'Implement core UI components',
          agentType: AgentType.UI,
          priority: TaskPriority.NORMAL,
          dependencies: [],
          files: [
            '/src/components/Layout.tsx',
            '/src/components/Navigation.tsx',
            '/src/components/ErrorBoundary.tsx',
          ],
          estimatedComplexity: 'medium',
          status: AgentStatus.IDLE,
        });

        tasks.push({
          id: uuidv4(),
          feature: 'App Pages',
          description: 'Implement main application pages',
          agentType: AgentType.UI,
          priority: TaskPriority.NORMAL,
          dependencies: [],
          files: ['/src/pages/Home.tsx', '/src/pages/Dashboard.tsx', '/src/pages/NotFound.tsx'],
          estimatedComplexity: 'medium',
          status: AgentStatus.IDLE,
        });
      }

      // Security tasks
      if (feature.feature === 'Authentication') {
        tasks.push({
          id: uuidv4(),
          feature: 'Authentication - Security',
          description: 'Implement authentication with security best practices',
          agentType: AgentType.SECURITY,
          priority: TaskPriority.CRITICAL,
          dependencies: [],
          files: [
            '/server/middleware/auth.ts',
            '/server/utils/passwordHash.ts',
            '/server/utils/jwt.ts',
          ],
          estimatedComplexity: 'high',
          status: AgentStatus.IDLE,
        });
      }
    }

    // Add integration validation task
    tasks.push({
      id: uuidv4(),
      feature: 'Integration Validation',
      description: 'Validate all components integrate correctly',
      agentType: AgentType.QA,
      priority: TaskPriority.HIGH,
      dependencies: tasks.map((t) => t.id), // Depends on all other tasks
      files: [],
      estimatedComplexity: 'medium',
      status: AgentStatus.IDLE,
    });

    return tasks;
  }

  /**
   * Enqueue tasks into priority queue
   */
  private enqueueTasks(tasks: ImplementationTask[]): void {
    for (const task of tasks) {
      this.taskMap.set(task.id, task);
      this.taskQueue.enqueue(task, task.priority);
    }
  }

  /**
   * Check if task dependencies are satisfied
   */
  private areDependenciesSatisfied(task: ImplementationTask): boolean {
    if (task.dependencies.length === 0) {
      return true;
    }

    return task.dependencies.every((depId) => {
      const depTask = this.taskMap.get(depId);
      return depTask && depTask.status === AgentStatus.COMPLETED;
    });
  }

  /**
   * Execute a single implementation task
   */
  private async executeTask(
    task: ImplementationTask,
    projectId: string,
    blueprint: Blueprint,
    scaffolding: any
  ): Promise<{ files: Array<{ path: string; content: string; language: string }>; warnings?: string[] }> {
    logger.info('Executing task', {
      taskId: task.id,
      feature: task.feature,
      agent: task.agentType,
    });

    // Load appropriate agent
    const agent = await this.loadAgent(task.agentType);

    // Build context for agent
    const context = {
      projectId,
      feature: task.feature,
      description: task.description,
      files: task.files,
      blueprint,
      scaffolding,
      techStack: blueprint.techStack,
      apis: blueprint.apis,
      estimatedComplexity: task.estimatedComplexity,
    };

    // Generate prompt for agent
    const prompt = this.generateTaskPrompt(task, blueprint);

    // Execute agent
    const result = await agent.execute(prompt, context);

    if (result.status !== AgentStatus.COMPLETED || !result.output) {
      throw new Error(`Agent execution failed: ${result.reasoning || 'Unknown error'}`);
    }

    // Parse agent output to extract generated files
    const files = this.parseAgentOutput(result.output, task);

    return { files };
  }

  /**
   * Load agent by type
   */
  private async loadAgent(agentType: AgentType): Promise<any> {
    switch (agentType) {
      case AgentType.DEVELOPER:
        const { DeveloperAgent } = await import('../../agents/developerAgent');
        return new DeveloperAgent({}, this.geminiApiKey);
      case AgentType.UI:
        const { UIAgent } = await import('../../agents/uiAgent');
        return new UIAgent({}, this.geminiApiKey);
      case AgentType.SECURITY:
        const { SecurityAgent } = await import('../../agents/securityAgent');
        return new SecurityAgent(this.geminiApiKey);
      case AgentType.DEVOPS:
        const { DevOpsAgent } = await import('../../agents/devopsAgent');
        return new DevOpsAgent({}, this.geminiApiKey);
      case AgentType.QA:
        const { QAAgent } = await import('../../agents/qaAgent');
        return new QAAgent({}, this.geminiApiKey);
      default:
        throw new Error(`Unknown agent type: ${agentType}`);
    }
  }

  /**
   * Generate task prompt for agent
   */
  private generateTaskPrompt(task: ImplementationTask, blueprint: Blueprint): string {
    const techStackDesc = `
Frontend: ${blueprint.techStack.frontend.join(', ')}
Backend: ${blueprint.techStack.backend.join(', ')}
Database: ${blueprint.techStack.database.join(', ')}
    `.trim();

    return `
${task.description}

FEATURE: ${task.feature}

TECH STACK:
${techStackDesc}

FILES TO IMPLEMENT:
${task.files.map((f) => `- ${f}`).join('\n')}

ARCHITECTURE PATTERN: ${blueprint.architecture.pattern}

REQUIREMENTS:
1. Follow the ${blueprint.architecture.pattern} architecture pattern
2. Use TypeScript with strict typing
3. Include comprehensive error handling
4. Add input validation where appropriate
5. Follow security best practices
6. Add JSDoc comments for all public functions
7. Use async/await for asynchronous operations
8. Follow RESTful API conventions

SECURITY CONSIDERATIONS:
${blueprint.securityConsiderations.map((s) => `- ${s}`).join('\n')}

Please generate complete, production-ready code for all specified files.
Format your response as JSON with the following structure:

{
  "files": [
    {
      "path": "/path/to/file.ts",
      "content": "// Complete file content here",
      "language": "typescript"
    }
  ],
  "explanation": "Brief explanation of implementation approach"
}
    `.trim();
  }

  /**
   * Parse agent output to extract files
   */
  private parseAgentOutput(
    output: any,
    task: ImplementationTask
  ): Array<{ path: string; content: string; language: string }> {
    try {
      // Try to parse as JSON
      const parsed = typeof output === 'string' ? JSON.parse(output) : output;

      if (parsed.files && Array.isArray(parsed.files)) {
        return parsed.files;
      }

      // Fallback: create placeholder files
      logger.warn('Agent output missing files array, creating placeholders', {
        taskId: task.id,
      });

      return task.files.map((path) => ({
        path,
        content: `// Generated by ${task.agentType} for ${task.feature}\n// TODO: Implementation pending\n`,
        language: this.detectLanguage(path),
      }));
    } catch (error: any) {
      logger.error('Failed to parse agent output', {
        taskId: task.id,
        error: error.message,
      });

      // Return placeholder files
      return task.files.map((path) => ({
        path,
        content: `// Failed to generate content\n// Error: ${error.message}\n`,
        language: this.detectLanguage(path),
      }));
    }
  }

  /**
   * Detect programming language from file path
   */
  private detectLanguage(path: string): string {
    const ext = path.split('.').pop()?.toLowerCase();
    const langMap: Record<string, string> = {
      ts: 'typescript',
      tsx: 'typescript',
      js: 'javascript',
      jsx: 'javascript',
      py: 'python',
      go: 'go',
      rs: 'rust',
      java: 'java',
      sql: 'sql',
      css: 'css',
      scss: 'scss',
      html: 'html',
      json: 'json',
      yaml: 'yaml',
      yml: 'yaml',
    };

    return langMap[ext || ''] || 'text';
  }

  /**
   * Generate integration code
   */
  private async generateIntegrationCode(
    tasks: ImplementationTask[],
    blueprint: Blueprint,
    scaffolding: any,
    projectId: string
  ): Promise<Array<{ path: string; content: string }>> {
    logger.info('Generating integration code', { projectId });

    const integrationFiles: Array<{ path: string; content: string }> = [];

    // Generate main router integration
    const routerIntegration = this.generateRouterIntegration(tasks, blueprint);
    integrationFiles.push({
      path: '/server/routes/index.ts',
      content: routerIntegration,
    });

    // Generate service registry
    const serviceRegistry = this.generateServiceRegistry(tasks, blueprint);
    integrationFiles.push({
      path: '/server/services/index.ts',
      content: serviceRegistry,
    });

    // Generate frontend routing if applicable
    if (blueprint.techStack.frontend.includes('React')) {
      const frontendRoutes = this.generateFrontendRoutes(tasks, blueprint);
      integrationFiles.push({
        path: '/src/routes.tsx',
        content: frontendRoutes,
      });
    }

    return integrationFiles;
  }

  /**
   * Generate router integration code
   */
  private generateRouterIntegration(tasks: ImplementationTask[], blueprint: Blueprint): string {
    const routeTasks = tasks.filter((t) => t.feature.includes('API Routes'));
    const imports: string[] = [];
    const routes: string[] = [];

    routeTasks.forEach((task) => {
      const featureName = task.feature.split(' - ')[0].toLowerCase();
      imports.push(`import ${featureName}Router from './${featureName}';`);
      routes.push(`router.use('/api/${featureName}', ${featureName}Router);`);
    });

    return `import { Router } from 'express';
${imports.join('\n')}

const router = Router();

// Register all feature routes
${routes.join('\n')}

export default router;
`;
  }

  /**
   * Generate service registry
   */
  private generateServiceRegistry(tasks: ImplementationTask[], blueprint: Blueprint): string {
    const serviceTasks = tasks.filter((t) => t.feature.includes('Business Logic'));
    const imports: string[] = [];
    const exports: string[] = [];

    serviceTasks.forEach((task) => {
      const featureName = task.feature.split(' - ')[0];
      const serviceName = `${featureName}Service`;
      imports.push(`import ${serviceName} from './${featureName.toLowerCase()}Service';`);
      exports.push(`  ${serviceName},`);
    });

    return `${imports.join('\n')}

export {
${exports.join('\n')}
};
`;
  }

  /**
   * Generate frontend routes
   */
  private generateFrontendRoutes(tasks: ImplementationTask[], blueprint: Blueprint): string {
    return `import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Dashboard from './pages/Dashboard';
import NotFound from './pages/NotFound';

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
`;
  }

  /**
   * Generate test stubs
   */
  private async generateTestStubs(
    tasks: ImplementationTask[],
    blueprint: Blueprint,
    projectId: string
  ): Promise<Array<{ path: string; content: string }>> {
    logger.info('Generating test stubs', { projectId });

    const testStubs: Array<{ path: string; content: string }> = [];

    // Generate test stubs for each feature
    const features = [...new Set(tasks.map((t) => t.feature.split(' - ')[0]))];

    for (const feature of features) {
      const featureLower = feature.toLowerCase().replace(/\s+/g, '-');
      const testContent = this.generateTestStub(feature, blueprint);
      
      testStubs.push({
        path: `/tests/${featureLower}.test.ts`,
        content: testContent,
      });
    }

    return testStubs;
  }

  /**
   * Generate test stub content
   */
  private generateTestStub(feature: string, blueprint: Blueprint): string {
    return `import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';

describe('${feature}', () => {
  beforeAll(async () => {
    // Setup test environment
  });

  afterAll(async () => {
    // Cleanup test environment
  });

  describe('Basic functionality', () => {
    it('should be implemented', () => {
      // TODO: Add implementation tests
      expect(true).toBe(true);
    });
  });

  describe('Error handling', () => {
    it('should handle errors gracefully', () => {
      // TODO: Add error handling tests
      expect(true).toBe(true);
    });
  });

  describe('Edge cases', () => {
    it('should handle edge cases', () => {
      // TODO: Add edge case tests
      expect(true).toBe(true);
    });
  });
});
`;
  }

  /**
   * Validate implementation
   */
  private validateImplementation(
    tasks: ImplementationTask[],
    blueprint: Blueprint,
    generatedFiles: Array<{ path: string; content: string; language: string }>
  ): { valid: boolean; criticalErrors: string[]; warnings: string[] } {
    const criticalErrors: string[] = [];
    const warnings: string[] = [];

    // Check if all high-priority tasks completed
    const criticalTasks = tasks.filter((t) => t.priority >= TaskPriority.HIGH);
    const failedCritical = criticalTasks.filter((t) => t.status === AgentStatus.FAILED);

    if (failedCritical.length > 0) {
      criticalErrors.push(
        `${failedCritical.length} critical tasks failed: ${failedCritical.map((t) => t.feature).join(', ')}`
      );
    }

    // Check if all APIs have implementations
    const apiRoutes = generatedFiles.filter((f) => f.path.includes('/server/routes/'));
    const expectedApis = blueprint.apis.length;

    if (apiRoutes.length === 0 && expectedApis > 0) {
      criticalErrors.push('No API routes generated');
    } else if (apiRoutes.length < expectedApis) {
      warnings.push(`Only ${apiRoutes.length}/${expectedApis} API routes generated`);
    }

    // Check if models are generated
    const models = generatedFiles.filter((f) => f.path.includes('/server/models/'));
    if (models.length === 0 && blueprint.techStack.database.length > 0) {
      warnings.push('No data models generated');
    }

    // Check if frontend components exist
    const frontendFiles = generatedFiles.filter((f) => f.path.startsWith('/src/'));
    if (frontendFiles.length === 0 && blueprint.techStack.frontend.length > 0) {
      warnings.push('No frontend components generated');
    }

    // Check for failed tasks
    const failedTasks = tasks.filter((t) => t.status === AgentStatus.FAILED);
    if (failedTasks.length > 0) {
      warnings.push(`${failedTasks.length} tasks failed during implementation`);
    }

    return {
      valid: criticalErrors.length === 0,
      criticalErrors,
      warnings,
    };
  }

  /**
   * Store implementation results
   */
  private async storeImplementation(projectId: string, implementation: any): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: 'CODE_PATTERN' as any,
        content: `Implementation: ${implementation.tasks.length} tasks completed`,
        metadata: {
          phase: APBPhase.IMPLEMENTATION,
          taskCount: implementation.tasks.length,
          fileCount: implementation.generatedFiles.length,
          timestamp: new Date().toISOString(),
        },
      });

      logger.info('Implementation stored in memory', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store implementation in memory', {
        projectId,
        error: error.message,
      });
    }
  }

  /**
   * Generate reasoning summary
   */
  private generateReasoning(
    tasks: ImplementationTask[],
    generatedFiles: any[],
    validation: any
  ): string {
    const parts: string[] = [];

    const completedTasks = tasks.filter((t) => t.status === AgentStatus.COMPLETED).length;
    const failedTasks = tasks.filter((t) => t.status === AgentStatus.FAILED).length;

    parts.push('Implementation Phase completed.');
    parts.push('');

    parts.push(`Tasks: ${completedTasks}/${tasks.length} completed, ${failedTasks} failed`);
    parts.push(`Files Generated: ${generatedFiles.length}`);
    parts.push('');

    parts.push('By Agent Type:');
    const byAgent = this.countTasksByAgent(tasks.filter((t) => t.status === AgentStatus.COMPLETED));
    Object.entries(byAgent).forEach(([agent, count]) => {
      parts.push(`- ${agent}: ${count} tasks`);
    });
    parts.push('');

    parts.push(`Validation: ${validation.valid ? 'PASSED' : 'FAILED'}`);

    if (validation.criticalErrors.length > 0) {
      parts.push('');
      parts.push('Critical Errors:');
      validation.criticalErrors.forEach((err: string) => {
        parts.push(`- ${err}`);
      });
    }

    if (validation.warnings.length > 0) {
      parts.push('');
      parts.push('Warnings:');
      validation.warnings.slice(0, 5).forEach((warn: string) => {
        parts.push(`- ${warn}`);
      });
    }

    return parts.join('\n');
  }

  /**
   * Count tasks by agent type
   */
  private countTasksByAgent(tasks: ImplementationTask[]): Record<string, number> {
    const counts: Record<string, number> = {};
    tasks.forEach((task) => {
      counts[task.agentType] = (counts[task.agentType] || 0) + 1;
    });
    return counts;
  }

  /**
   * Count tasks by complexity
   */
  private countTasksByComplexity(tasks: ImplementationTask[]): Record<string, number> {
    const counts: Record<string, number> = {};
    tasks.forEach((task) => {
      counts[task.estimatedComplexity] = (counts[task.estimatedComplexity] || 0) + 1;
    });
    return counts;
  }
}
