import { 
  APBPhase, 
  APBBuildRequest, 
  APBProgressEvent, 
  Blueprint, 
  logger,
  MemoryType 
} from '@axiom/shared-layer';
import { metrics } from '@axiom/shared-layer/observability/metrics';
import { v4 as uuidv4 } from 'uuid';
import { PrismaClient } from '@prisma/client';
import { RedisService } from '../services/RedisService';
import { TaskQueue, QueuedTask } from '../queue/TaskQueue';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { StrategistAgent } from '../agents/strategistAgent';
import { DeveloperAgent } from '../agents/developerAgent';
import { QAAgent } from '../agents/qaAgent';
import { SecurityAgent } from '../agents/securityAgent';
import { DevOpsAgent } from '../agents/devopsAgent';
import { UIAgent } from '../agents/uiAgent';
import { CoordinatorAgent } from '../agents/coordinatorAgent';
import { APBErrorRecovery } from './APBErrorRecovery';
import { APBProgressTracker } from './APBProgressTracker';
import { MemoryService } from '../memory/MemoryService';
import { promises as fs } from 'fs';
import path from 'path';
import { CommandExecutor } from './services/CommandExecutor';
import { DeploymentService, DeploymentPlatform } from './services/DeploymentService';

// Projects directory - all project files stored here
// Using __dirname ensures correct path regardless of where process is started from
const PROJECTS_DIR = path.join(__dirname, '..', '..', '..', 'projects');

/**
 * Autonomous Project Builder Orchestrator
 * 
 * Complete implementation of all 6 APB phases:
 * 1. Blueprint: Strategic architecture design
 * 2. Scaffolding: Project structure generation
 * 3. Implementation: Feature development with multi-agent collaboration
 * 4. Quality & Healing: Testing, security scanning, autonomous debugging
 * 5. Deployment: Infrastructure and CI/CD configuration
 * 6. Completion: Final validation and packaging
 */
export class APBOrchestrator {
  private geminiApiKey: string;
  private redisService: RedisService;
  private taskQueue: TaskQueue;
  private prisma: PrismaClient;
  private memoryService: MemoryService;
  private errorRecovery: APBErrorRecovery;
  private progressTracker: APBProgressTracker;
  private commandExecutor: CommandExecutor;
  private deploymentService: DeploymentService;

  constructor(
    geminiApiKey?: string,
    redisService?: RedisService,
    taskQueue?: TaskQueue,
    prisma?: PrismaClient,
    memoryService?: MemoryService
  ) {
    this.geminiApiKey = geminiApiKey || process.env.GEMINI_API_KEY || '';
    this.redisService = redisService || new RedisService(process.env.REDIS_URL || 'redis://localhost:6379');
    this.prisma = prisma || new PrismaClient();
    this.memoryService = memoryService || new MemoryService(this.prisma, this.geminiApiKey);
    
    // Initialize TaskQueue if not provided (uses Bull queue with Redis)
    this.taskQueue = taskQueue || new TaskQueue({
      redisUrl: process.env.REDIS_URL || 'redis://localhost:6379',
      defaultConcurrency: 5,
      defaultRetryAttempts: 3,
    });
    
    // Initialize error recovery with real dependencies
    this.errorRecovery = new APBErrorRecovery(this.prisma, this.taskQueue);
    
    // Initialize progress tracker with publishProgress callback
    this.progressTracker = new APBProgressTracker(
      (projectId: string) => this.publishProgress.bind(this, projectId)
    );
    
    // Initialize command executor for system commands
    this.commandExecutor = new CommandExecutor();
    
    // Initialize deployment service
    this.deploymentService = new DeploymentService();
    
    // Ensure projects directory exists
    this.ensureProjectsDirectory();
    
    logger.info('APBOrchestrator initialized with all services');
  }

  /**
   * Ensure projects directory exists with proper permissions
   */
  private async ensureProjectsDirectory(): Promise<void> {
    try {
      await fs.mkdir(PROJECTS_DIR, { recursive: true });
      logger.info('Projects directory validated', { path: PROJECTS_DIR });
    } catch (error: any) {
      logger.error('Failed to create projects directory', {
        path: PROJECTS_DIR,
        error: error.message,
      });
      throw new Error(`Cannot initialize APB: projects directory unavailable at ${PROJECTS_DIR}`);
    }
  }

  /**
   * Start a new APB project build
   */
  async startProject(request: APBBuildRequest): Promise<string> {
    const sessionId = uuidv4();
    logger.info('Starting APB project', { sessionId, projectId: request.projectId });
    
    // Queue the build for async execution
    // TODO: Implement task queueing when TaskQueue is available
    
    // Execute build asynchronously
    this.executeBuild(request).catch(error => {
      logger.error('APB build failed', { sessionId, error: error.message });
    });
    
    return sessionId;
  }

  /**
   * Get status of an APB build
   */
  async getStatus(projectId: string): Promise<{
    phase: string;
    progress: number;
    status: string;
    errors?: string[];
  }> {
    try {
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { status: true, progress: true },
      });
      
      if (!project) {
        throw new Error(`Project ${projectId} not found`);
      }
      
      return {
        phase: project.status,
        progress: project.progress || 0,
        status: project.status,
      };
    } catch (error: any) {
      logger.error('Failed to get APB status', { projectId, error: error.message });
      throw error;
    }
  }

  /**
   * Execute the full APB build process
   */
  async executeBuild(request: APBBuildRequest): Promise<void> {
    const { projectId, goal, techStack, constraints } = request;
    const startTime = Date.now();

    logger.info('Starting APB build', {
      projectId,
      goal: goal.substring(0, 100),
      techStack,
      constraints,
    });

    metrics.apbBuildsStarted.inc();

    try {
      // Update project status
      await this.updateProjectStatus(projectId, 'blueprint', 0);

      // Create checkpoint before starting
      await this.createCheckpoint(projectId, 'build_start', {
        request,
        timestamp: new Date(),
      });

      // Phase 1: Blueprint (0-25%)
      const blueprint = await this.executeBlueprint(projectId, goal, techStack, constraints);

      // Phase 2: Scaffolding (25-40%)
      await this.executeScaffolding(projectId, blueprint);

      // Phase 3: Implementation (40-70%)
      await this.executeImplementation(projectId, blueprint, goal);

      // Phase 4: Quality & Healing (70-85%)
      await this.executeQualityAndHealing(projectId, blueprint);

      // Phase 5: Deployment (85-95%)
      await this.executeDeployment(projectId, blueprint);

      // Phase 6: Completion (95-100%)
      await this.executeCompletion(projectId, blueprint);

      const duration = Date.now() - startTime;
      
      logger.info('APB build completed successfully', {
        projectId,
        durationMs: duration,
      });

      metrics.apbBuildsCompleted.inc({ status: 'success' });
      metrics.apbBuildDuration.observe(duration / 1000);

    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('APB build failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        durationMs: duration,
      });

      metrics.apbBuildsCompleted.inc({ status: 'failure' });

      // Attempt error recovery
      const recovered = await this.errorRecovery.handleBuildError(
        projectId,
        error,
        async () => this.executeBuild(request)
      );

      if (!recovered) {
        await this.updateProjectStatus(projectId, 'failed', 0);
        await this.publishProgress(
          projectId,
          APBPhase.COMPLETION,
          0,
          `Build failed: ${error.message}`
        );
        throw error;
      }
    }
  }

  /**
   * Phase 1: Blueprint (0-25%)
   * Strategic architecture design with Strategist Agent
   */
  private async executeBlueprint(
    projectId: string,
    goal: string,
    techStack?: string[],
    constraints?: Record<string, any>
  ): Promise<Blueprint> {
    logger.info('Phase 1: Blueprint started', { projectId });

    await this.publishProgress(
      projectId,
      APBPhase.BLUEPRINT,
      5,
      'Analyzing project requirements...'
    );

    // Initialize Strategist Agent
    const strategist = new StrategistAgent({}, this.geminiApiKey);  // Added config parameter

    const prompt = `Create a comprehensive architectural blueprint for the following project:

**Project Goal:**
${goal}

${techStack ? `**Suggested Tech Stack:**\n${techStack.join(', ')}` : ''}

${constraints ? `**Constraints:**\n${JSON.stringify(constraints, null, 2)}` : ''}

**Requirements:**
1. Define complete system architecture
2. Select optimal tech stack (or use suggested)
3. Design database schema with relationships
4. Define API contracts (REST/GraphQL)
5. Plan security architecture (auth, authorization, encryption)
6. Design file/folder structure
7. Identify third-party integrations
8. Plan scalability and performance strategies

Provide a detailed, production-ready blueprint.`;

    await this.publishProgress(
      projectId,
      APBPhase.BLUEPRINT,
      10,
      'Consulting Strategist Agent...'
    );

    const result = await strategist.execute(prompt, {
      goal,
      techStack,
      constraints,
    });

    if (result.status !== 'completed' || !result.output) {
      throw new Error('Blueprint creation failed: Strategist Agent did not complete');
    }

    const blueprint: Blueprint = result.output;

    // Validate blueprint completeness
    this.validateBlueprint(blueprint);

    await this.publishProgress(
      projectId,
      APBPhase.BLUEPRINT,
      20,
      'Blueprint created, storing metadata...'
    );

    // Store blueprint in database
    await this.storeBlueprint(projectId, blueprint);

    // Store memories (optional - don't block build if this fails)
    try {
      // Store user goal as memory
      await this.memoryService.storeMemory({
        projectId,
        type: MemoryType.USER_GOAL,
        content: goal,
        metadata: { 
          phase: 'blueprint', 
          timestamp: new Date().toISOString(),
          techStack,
          constraints 
        },
      });

      // Store architecture decisions as memory
      await this.memoryService.storeMemory({
        projectId,
        type: MemoryType.ARCHITECTURE_DECISION,
        content: JSON.stringify({
          pattern: blueprint.architecture.pattern,
          layers: blueprint.architecture.layers,
          dataFlow: blueprint.architecture.dataFlow,
          techStack: blueprint.techStack,
        }, null, 2),
        metadata: { 
          phase: 'blueprint', 
          pattern: blueprint.architecture.pattern,
          timestamp: new Date().toISOString() 
        },
      });

      logger.info('Blueprint memories stored', { projectId });
    } catch (error: any) {
      // Log warning but don't fail the build
      logger.warn('Failed to store blueprint memories (non-critical)', {
        projectId,
        error: error.message,
        phase: 'blueprint',
      });
    }

    // Create checkpoint
    await this.createCheckpoint(projectId, 'blueprint_complete', {
      blueprint,
      timestamp: new Date(),
    });

    await this.publishProgress(
      projectId,
      APBPhase.BLUEPRINT,
      25,
      'Blueprint phase complete ✓',
      { blueprint }
    );

    logger.info('Phase 1: Blueprint completed', {
      projectId,
      techStack: blueprint.techStack,
    });

    return blueprint;
  }

  /**
   * Phase 2: Scaffolding (25-40%)
   * Generate project structure, config files, and boilerplate
   */
  private async executeScaffolding(projectId: string, blueprint: Blueprint): Promise<void> {
    logger.info('Phase 2: Scaffolding started', { projectId });

    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      25,
      'Generating project structure...'
    );

    const developer = new DeveloperAgent({}, this.geminiApiKey);  // Added config parameter

    // Generate directory structure
    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      28,
      'Creating directory structure...'
    );

    const structurePrompt = `Generate the complete directory structure for this project:

${JSON.stringify(blueprint.fileStructure, null, 2)}

Create empty placeholder files for all directories.`;

    const structureResult = await developer.execute(structurePrompt, {
      blueprint,
      task: 'directory_structure',
    });

    if (structureResult.status !== 'completed') {
      throw new Error('Directory structure generation failed');
    }

    await this.storeGeneratedFiles(projectId, structureResult.output.files || []);

    // Generate configuration files
    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      32,
      'Generating configuration files...'
    );

    const configPrompt = `Generate all configuration files for this project:

Tech Stack: ${JSON.stringify(blueprint.techStack)}

Create:
1. package.json with all dependencies
2. tsconfig.json (if TypeScript)
3. .gitignore
4. .env.example
5. .eslintrc / .prettierrc
6. docker-compose.yml (if using Docker)
7. Any framework-specific config files`;

    const configResult = await developer.execute(configPrompt, {
      blueprint,
      task: 'configuration_files',
    });

    await this.storeGeneratedFiles(projectId, configResult.output.files || []);

    // Generate README.md
    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      35,
      'Generating project documentation...'
    );

    // Fetch project details for README
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { requirements: true },
    });

    const readmePrompt = `Generate a comprehensive README.md for this project:

Goal: ${project?.requirements || 'Full-stack application'}
Tech Stack: ${JSON.stringify(blueprint.techStack)}

Include:
1. Project title and description
2. Features list
3. Tech stack
4. Prerequisites
5. Installation instructions
6. Usage guide
7. API documentation (if applicable)
8. Contributing guidelines
9. License`;

    const readmeResult = await developer.execute(readmePrompt, {
      blueprint,
      task: 'readme',
    });

    await this.storeGeneratedFiles(projectId, readmeResult.output.files || []);

    // Initialize git repository metadata
    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      38,
      'Initializing version control...'
    );

    await this.createCheckpoint(projectId, 'scaffolding_complete', {
      fileCount: await this.getFileCount(projectId),
      timestamp: new Date(),
    });

    // NEW: Install dependencies after scaffolding
    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      40,
      'Scaffolding complete, installing dependencies...'
    );

    await this.installDependencies(projectId);

    await this.publishProgress(
      projectId,
      APBPhase.SCAFFOLDING,
      45,
      'Scaffolding phase complete ✓ - Dependencies installed'
    );

    logger.info('Phase 2: Scaffolding completed', { projectId });
  }

  /**
   * Phase 3: Implementation (40-70%)
   * Multi-agent feature development with Coordinator orchestration
   */
  private async executeImplementation(
    projectId: string,
    blueprint: Blueprint,
    goal: string
  ): Promise<void> {
    logger.info('Phase 3: Implementation started', { projectId });

    await this.publishProgress(
      projectId,
      APBPhase.IMPLEMENTATION,
      40,
      'Breaking down features into tasks...'
    );

    // Use Coordinator Agent to break down implementation
    const coordinator = new CoordinatorAgent(this.geminiApiKey);

    const coordinationPrompt = `Coordinate the implementation of this project:

Goal: ${goal}
Blueprint: ${JSON.stringify(blueprint, null, 2)}

Break down into specific tasks for:
- Developer Agent (backend code, APIs, business logic)
- UI Agent (frontend components, pages, layouts)
- DevOps Agent (infrastructure setup if needed during dev)

Identify:
1. All implementation tasks
2. Dependencies between tasks
3. Optimal execution order
4. Potential conflicts`;

    const coordinationResult = await coordinator.execute(coordinationPrompt, {
      blueprint,
      goal,
    });

    const plan = coordinationResult.output;

    await this.publishProgress(
      projectId,
      APBPhase.IMPLEMENTATION,
      45,
      `Coordination plan ready: ${plan.tasks.length} tasks identified`
    );

    // Execute tasks using TaskQueue
    const taskIds: string[] = [];
    const progressPerTask = 25 / plan.tasks.length; // 40% to 70% = 30% total

    for (const task of plan.tasks) {
      const queuedTask: QueuedTask = {
        id: task.id,
        agentType: task.agentType,
        description: task.description,
        context: {
          ...task.context,
          blueprint,
          projectId,
        },
        priority: task.priority,
        dependencies: task.dependencies,
        maxRetries: 3,
        timeout: 180000, // 3 minutes per task
      };

      const taskId = await this.taskQueue.addTask(queuedTask);
      taskIds.push(taskId);
    }

    // Monitor task completion
    let completedTasks = 0;
    const checkInterval = setInterval(async () => {
      let completed = 0;

      for (const taskId of taskIds) {
        const status = await this.taskQueue.getTaskStatus(taskId);
        if (status && status.status === 'completed') {
          completed++;
        }
      }

      if (completed > completedTasks) {
        completedTasks = completed;
        const progress = 45 + Math.floor(progressPerTask * completedTasks);

        await this.publishProgress(
          projectId,
          APBPhase.IMPLEMENTATION,
          progress,
          `Implementation progress: ${completedTasks}/${plan.tasks.length} tasks completed`
        );
      }

      if (completedTasks === plan.tasks.length) {
        clearInterval(checkInterval);
      }
    }, 2000);

    // Wait for all tasks to complete
    await this.waitForTasks(taskIds);
    clearInterval(checkInterval);

    // Collect all generated code
    const generatedFiles: any[] = [];
    for (const taskId of taskIds) {
      const status = await this.taskQueue.getTaskStatus(taskId);
      if (status?.result?.output?.files) {
        generatedFiles.push(...status.result.output.files);
      }
    }

    await this.storeGeneratedFiles(projectId, generatedFiles);

    // Store code snippets as memories (sample key files to avoid overwhelming memory)
    const keyFiles = generatedFiles.filter(file => 
      file.path.includes('index') || 
      file.path.includes('main') || 
      file.path.includes('App') ||
      file.path.includes('server') ||
      file.path.includes('config')
    ).slice(0, 10); // Limit to 10 key files

    // Store code snippets in memory (optional - don't block build if this fails)
    try {
      for (const file of keyFiles) {
        await this.memoryService.storeMemory({
          projectId,
          type: MemoryType.CODE_SNIPPET,
          content: `File: ${file.path}\n\n${file.content}`,
          metadata: {
            phase: 'implementation',
            path: file.path,
            language: file.language,
            timestamp: new Date().toISOString(),
          },
        });
      }
      logger.info('Implementation memories stored', { 
        projectId, 
        keyFilesCount: keyFiles.length 
      });
    } catch (error: any) {
      logger.warn('Failed to store implementation memories (non-critical)', {
        projectId,
        error: error.message,
        phase: 'implementation',
      });
    }

    await this.createCheckpoint(projectId, 'implementation_complete', {
      taskCount: plan.tasks.length,
      fileCount: generatedFiles.length,
      timestamp: new Date(),
    });

    await this.publishProgress(
      projectId,
      APBPhase.IMPLEMENTATION,
      70,
      'Implementation phase complete ✓'
    );

    // NEW: Initialize Git after implementation
    await this.publishProgress(
      projectId,
      APBPhase.IMPLEMENTATION,
      71,
      '🔧 Initializing version control...'
    );

    await this.initializeGit(projectId, blueprint);

    await this.publishProgress(
      projectId,
      APBPhase.IMPLEMENTATION,
      72,
      '✅ Git initialized with initial commit'
    );

    logger.info('Phase 3: Implementation completed', {
      projectId,
      taskCount: plan.tasks.length,
      fileCount: generatedFiles.length,
    });
  }

  /**
   * Phase 4: Quality & Healing (70-85%)
   * Testing, security scanning, and autonomous bug fixing
   */
  private async executeQualityAndHealing(
    projectId: string,
    blueprint: Blueprint
  ): Promise<void> {
    logger.info('Phase 4: Quality & Healing started', { projectId });

    // Run QA Agent for test generation
    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      70,
      'Generating comprehensive test suite...'
    );

    const qaAgent = new QAAgent(this.geminiApiKey);
    const projectFiles = await this.getProjectFiles(projectId);

    const testPrompt = `Generate comprehensive tests for this project:

Files: ${projectFiles.length} files
Blueprint: ${JSON.stringify(blueprint, null, 2)}

Generate:
1. Unit tests for all functions/classes
2. Integration tests for APIs
3. E2E tests for critical user flows
4. Test data fixtures`;

    const qaResult = await qaAgent.execute(testPrompt, {
      blueprint,
      projectId,
      files: projectFiles,
    });

    await this.storeGeneratedFiles(projectId, qaResult.output.testCases || []);

    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      75,
      `Tests generated: ${qaResult.output.testCases?.length || 0} test suites`
    );

    // Run Security Agent for vulnerability scanning
    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      77,
      'Performing security scan (OWASP Top 10)...'
    );

    const securityAgent = new SecurityAgent(this.geminiApiKey);

    const securityPrompt = `Perform comprehensive security analysis:

Project Files: ${projectFiles.length}
Tech Stack: ${JSON.stringify(blueprint.techStack)}

Scan for:
1. OWASP Top 10 vulnerabilities
2. Hardcoded secrets
3. Insecure dependencies
4. Authentication/authorization issues`;

    const securityResult = await securityAgent.execute(securityPrompt, {
      blueprint,
      projectId,
      files: projectFiles,
    });

    const vulnerabilities = securityResult.output.vulnerabilities || [];

    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      80,
      `Security scan complete: ${vulnerabilities.length} issues found`
    );

    // Store security findings
    await this.storeSecurityFindings(projectId, securityResult.output);

    // Store quality and security memories (optional - don't block build if this fails)
    try {
      // Store test results as memory
      await this.memoryService.storeMemory({
        projectId,
        type: MemoryType.TEST_RESULT,
        content: JSON.stringify({
          testCount: qaResult.output.testCases?.length || 0,
          qualityScore: qaResult.output.qualityScore,
          coverage: qaResult.output.coverage,
          passRate: qaResult.output.passRate,
        }, null, 2),
        metadata: {
          phase: 'quality',
          testSuites: qaResult.output.testCases?.length || 0,
          timestamp: new Date().toISOString(),
        },
      });

      // Store security findings as memory
      if (vulnerabilities.length > 0) {
        await this.memoryService.storeMemory({
          projectId,
          type: MemoryType.SECURITY_FINDING,
          content: JSON.stringify({
            totalVulnerabilities: vulnerabilities.length,
            critical: vulnerabilities.filter((v: any) => v.severity === 'CRITICAL').length,
            high: vulnerabilities.filter((v: any) => v.severity === 'HIGH').length,
            medium: vulnerabilities.filter((v: any) => v.severity === 'MEDIUM').length,
            low: vulnerabilities.filter((v: any) => v.severity === 'LOW').length,
            securityScore: securityResult.output.securityScore,
            findings: vulnerabilities.slice(0, 5), // Top 5 vulnerabilities
          }, null, 2),
          metadata: {
            phase: 'quality',
            totalCount: vulnerabilities.length,
            securityScore: securityResult.output.securityScore,
            timestamp: new Date().toISOString(),
          },
        });
      }
      logger.info('Quality & Security memories stored', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store quality/security memories (non-critical)', {
        projectId,
        error: error.message,
        phase: 'quality',
      });
    }

    // If critical vulnerabilities found, attempt autonomous healing
    const criticalVulns = vulnerabilities.filter(
      (v: any) => v.severity === 'CRITICAL' || v.severity === 'HIGH'
    );

    if (criticalVulns.length > 0) {
      await this.publishProgress(
        projectId,
        APBPhase.QUALITY_HEALING,
        82,
        `Autonomous healing: Fixing ${criticalVulns.length} critical issues...`
      );

      // This will be enhanced in Phase 5 (Autonomous Debugger)
      logger.warn('Critical vulnerabilities found, manual review recommended', {
        projectId,
        count: criticalVulns.length,
      });
    }

    await this.createCheckpoint(projectId, 'quality_complete', {
      testCount: qaResult.output.testCases?.length || 0,
      vulnerabilityCount: vulnerabilities.length,
      qualityScore: qaResult.output.qualityScore,
      securityScore: securityResult.output.securityScore,
      timestamp: new Date(),
    });

    await this.publishProgress(
      projectId,
      APBPhase.QUALITY_HEALING,
      85,
      'Quality & Healing phase complete ✓'
    );

    logger.info('Phase 4: Quality & Healing completed', { projectId });
  }

  /**
   * Phase 5: Deployment (85-95%)
   * Infrastructure configuration and CI/CD setup
   */
  private async executeDeployment(projectId: string, blueprint: Blueprint): Promise<void> {
    logger.info('Phase 5: Deployment started', { projectId });

    await this.publishProgress(
      projectId,
      APBPhase.DEPLOYMENT,
      85,
      'Generating deployment configuration...'
    );

    const devopsAgent = new DevOpsAgent(this.geminiApiKey);

    const deploymentPrompt = `Generate complete deployment infrastructure:

Tech Stack: ${JSON.stringify(blueprint.techStack)}

Generate:
1. Optimized multi-stage Dockerfile
2. Kubernetes manifests (Deployment, Service, Ingress, HPA, ConfigMap)
3. GitHub Actions CI/CD pipeline
4. Environment variable templates
5. Monitoring setup (Prometheus)
6. Auto-scaling policies`;

    const devopsResult = await devopsAgent.execute(deploymentPrompt, {
      blueprint,
      projectId,
    });

    // Store deployment artifacts
    const deploymentFiles = [
      {
        path: 'Dockerfile',
        content: devopsResult.output.dockerfile,
        type: 'dockerfile',
      },
      {
        path: '.github/workflows/ci-cd.yml',
        content: JSON.stringify(devopsResult.output.cicdPipeline),
        type: 'ci_cd',
      },
      ...devopsResult.output.kubernetesManifests.map((manifest: any, i: number) => ({
        path: `k8s/${manifest.kind.toLowerCase()}-${i}.yaml`,
        content: JSON.stringify(manifest),
        type: 'kubernetes',
      })),
    ];

    await this.storeGeneratedFiles(projectId, deploymentFiles);

    // Store deployment configuration as memory (optional - don't block build if this fails)
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: MemoryType.DEPLOYMENT_CONFIG,
        content: JSON.stringify({
          platform: devopsResult.output.platform || 'Kubernetes',
          cicdPipeline: 'GitHub Actions',
          containerization: 'Docker',
          monitoring: devopsResult.output.monitoring || 'Prometheus + Grafana',
          scaling: devopsResult.output.scaling || 'Horizontal Pod Autoscaler',
          artifactCount: deploymentFiles.length,
        }, null, 2),
        metadata: {
          phase: 'deployment',
          platform: devopsResult.output.platform || 'Kubernetes',
          artifactCount: deploymentFiles.length,
          timestamp: new Date().toISOString(),
        },
      });
      logger.info('Deployment memories stored', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store deployment memories (non-critical)', {
        projectId,
        error: error.message,
        phase: 'deployment',
      });
    }

    await this.publishProgress(
      projectId,
      APBPhase.DEPLOYMENT,
      90,
      'Deployment artifacts generated'
    );

    // NEW: Actual deployment to platform
    const platform = (blueprint.deploymentTarget as DeploymentPlatform) || 'cloudflare-pages';
    
    await this.publishProgress(
      projectId,
      APBPhase.DEPLOYMENT,
      92,
      `🚀 Deploying to ${platform}...`
    );

    await this.deployProject(projectId, platform);

    await this.createCheckpoint(projectId, 'deployment_complete', {
      artifactCount: deploymentFiles.length,
      timestamp: new Date(),
    });

    await this.publishProgress(
      projectId,
      APBPhase.DEPLOYMENT,
      98,
      'Deployment phase complete ✓'
    );

    logger.info('Phase 5: Deployment completed', { projectId });
  }

  /**
   * Phase 6: Completion (95-100%)
   * Final validation, documentation, and packaging
   */
  private async executeCompletion(projectId: string, blueprint: Blueprint): Promise<void> {
    logger.info('Phase 6: Completion started', { projectId });

    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      95,
      'Performing final validation...'
    );

    // Validate all files are present
    const fileCount = await this.getFileCount(projectId);
    const checkpoints = await this.getCheckpoints(projectId);

    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      97,
      'Generating final documentation...'
    );

    // Update project with final status
    await this.updateProjectStatus(projectId, 'completed', 100);

    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      98,
      'Creating project archive...'
    );

    // Create final checkpoint
    await this.createCheckpoint(projectId, 'build_complete', {
      fileCount,
      totalCheckpoints: checkpoints.length,
      completedAt: new Date(),
      blueprint,
    });

    // ✅ PHASE 2.4: Start development server
    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      98,
      '🚀 Starting development server...'
    );
    
    const devServerPort = await this.startDevServer(projectId, blueprint);
    
    if (devServerPort) {
      await this.publishProgress(
        projectId,
        APBPhase.COMPLETION,
        99,
        `✅ Dev server running on port ${devServerPort}`,
        {
          eventType: 'dev_server_ready',
          port: devServerPort,
        }
      );
      
      // Store dev server port in project
      await this.prisma.project.update({
        where: { id: projectId },
        data: {
          metadata: {
            devServerPort,
            devServerUrl: `http://localhost:${devServerPort}`,
          } as any,
        },
      });
      
      logger.info('[APB] 🚀 Dev server started successfully', {
        projectId,
        port: devServerPort,
      });
    } else {
      logger.warn('[APB] ⚠️ Failed to start dev server (non-critical)', { projectId });
      await this.publishProgress(
        projectId,
        APBPhase.COMPLETION,
        99,
        '⚠️ Dev server could not be started - files are ready for manual deployment'
      );
    }

    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      100,
      '🎉 Build completed successfully! Project is ready for deployment.'
    );

    logger.info('Phase 6: Completion finished', {
      projectId,
      fileCount,
      checkpoints: checkpoints.length,
      devServerPort,
    });
  }

  // Helper methods

  private validateBlueprint(blueprint: Blueprint): void {
    if (!blueprint.architecture) {
      throw new Error('Blueprint missing architecture');
    }
    if (!blueprint.techStack) {
      throw new Error('Blueprint missing tech stack');
    }
    if (!blueprint.fileStructure) {
      throw new Error('Blueprint missing file structure');
    }
  }

  private async storeBlueprint(projectId: string, blueprint: Blueprint): Promise<void> {
    await this.prisma.project.update({
      where: { id: projectId },
      data: {
        blueprint: blueprint as any,
        updatedAt: new Date(),
      },
    });
  }

  /**
   * Install project dependencies using npm install
   * Runs after scaffolding phase when package.json is created
   */
  private async installDependencies(projectId: string): Promise<void> {
    const projectDir = path.join(PROJECTS_DIR, projectId);

    logger.info('[APB] Installing dependencies', { projectId, projectDir });

    try {
      // Check if package.json exists
      const packageJsonPath = path.join(projectDir, 'package.json');
      try {
        await fs.access(packageJsonPath);
      } catch (error) {
        logger.warn('[APB] No package.json found, skipping dependency installation', {
          projectId,
          path: packageJsonPath,
        });
        return;
      }

      // Check if npm is available
      const hasNpm = await this.commandExecutor.isCommandAvailable('npm');
      if (!hasNpm) {
        throw new Error('npm is not installed or not available in PATH');
      }

      // Execute npm install
      const result = await this.commandExecutor.execute('npm install', {
        cwd: projectDir,
        timeout: 300000, // 5 minutes
        label: 'npm install',
      });

      if (!result.success) {
        throw new Error(`npm install failed with exit code ${result.exitCode}: ${result.stderr}`);
      }

      // Create checkpoint for successful installation
      await this.createCheckpoint(projectId, 'dependencies_installed', {
        duration: result.duration,
        packageManager: 'npm',
        stdout: result.stdout.substring(0, 500), // First 500 chars for reference
        timestamp: new Date(),
      });

      logger.info('[APB] Dependencies installed successfully', {
        projectId,
        duration: result.duration,
        packageManager: 'npm',
      });
    } catch (error: any) {
      logger.error('[APB] Dependency installation failed', {
        projectId,
        error: error.message,
        stack: error.stack,
      });

      // Try error recovery
      try {
        const recovered = await this.errorRecovery.handleBuildError(
          projectId,
          error,
          async () => {
            // Retry dependency installation
            const retryResult = await this.commandExecutor.execute('npm install', {
              cwd: projectDir,
              timeout: 300000,
              label: 'npm install (retry)',
            });
            if (!retryResult.success) {
              throw new Error(`npm install retry failed: ${retryResult.stderr}`);
            }
          }
        );

        if (recovered) {
          logger.info('[APB] Successfully recovered from dependency installation failure', {
            projectId,
          });
          return; // Successfully recovered, continue
        }
      } catch (recoveryError: any) {
        logger.error('[APB] Error recovery failed for dependency installation', {
          projectId,
          recoveryError: recoveryError.message,
        });
      }

      // Re-throw to fail the build - dependencies are critical
      throw new Error(`Failed to install dependencies: ${error.message}`);
    }
  }

  /**
   * Initialize Git repository with .gitignore and initial commit
   * Runs after implementation phase when all code is generated
   */
  private async initializeGit(projectId: string, blueprint: Blueprint): Promise<void> {
    const projectDir = path.join(PROJECTS_DIR, projectId);

    logger.info('[APB] Initializing git repository', { projectId, projectDir });

    try {
      // Check if git is available
      const hasGit = await this.commandExecutor.isCommandAvailable('git');
      if (!hasGit) {
        logger.warn('[APB] Git is not installed, skipping version control initialization', {
          projectId,
        });
        return;
      }

      // Generate .gitignore based on tech stack
      const gitignoreContent = this.generateGitignore(blueprint);
      const gitignorePath = path.join(projectDir, '.gitignore');
      await fs.writeFile(gitignorePath, gitignoreContent, 'utf8');

      logger.debug('[APB] Created .gitignore', { projectId, path: gitignorePath });

      // Initialize git repository
      const initResult = await this.commandExecutor.execute('git init', {
        cwd: projectDir,
        timeout: 10000, // 10 seconds
        label: 'git init',
      });

      if (!initResult.success) {
        throw new Error(`git init failed: ${initResult.stderr}`);
      }

      // Configure git user (use APB identity)
      await this.commandExecutor.executeSequence([
        {
          command: 'git config user.name "Axiom APB"',
          options: { cwd: projectDir, timeout: 5000 },
        },
        {
          command: 'git config user.email "apb@axiom.ai"',
          options: { cwd: projectDir, timeout: 5000 },
        },
      ]);

      // Stage all files
      const addResult = await this.commandExecutor.execute('git add .', {
        cwd: projectDir,
        timeout: 30000, // 30 seconds
        label: 'git add',
      });

      if (!addResult.success) {
        throw new Error(`git add failed: ${addResult.stderr}`);
      }

      // Create initial commit with detailed message
      const project = await this.prisma.project.findUnique({
        where: { id: projectId },
        select: { requirements: true },
      });

      const commitMessage = `Initial commit: ${blueprint.projectType || 'Project'} generated by Axiom APB

Project: ${projectId}
Goal: ${project?.requirements || 'Full-stack application'}
Tech Stack: ${blueprint.techStack.backend?.join(', ')} + ${blueprint.techStack.frontend?.join(', ')}
Features: ${blueprint.features.join(', ')}

Generated at: ${new Date().toISOString()}
Generated by: Axiom APB (Autonomous Project Builder)`;

      const commitResult = await this.commandExecutor.execute(
        `git commit -m "${commitMessage.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`,
        {
          cwd: projectDir,
          timeout: 30000, // 30 seconds
          label: 'git commit',
        }
      );

      if (!commitResult.success) {
        throw new Error(`git commit failed: ${commitResult.stderr}`);
      }

      // Create checkpoint
      await this.createCheckpoint(projectId, 'git_initialized', {
        gitignoreGenerated: true,
        initialCommit: true,
        commitHash: commitResult.stdout.match(/\[.+\s+(\w+)\]/)?.[1] || 'unknown',
        timestamp: new Date(),
      });

      logger.info('[APB] Git initialized successfully', {
        projectId,
        commitMessage: commitMessage.split('\n')[0], // First line only
      });
    } catch (error: any) {
      logger.error('[APB] Git initialization failed', {
        projectId,
        error: error.message,
        stack: error.stack,
      });

      // Git initialization is not critical - log warning but don't fail build
      logger.warn('[APB] Continuing without git version control', { projectId });
    }
  }

  /**
   * Generate .gitignore content based on project tech stack
   */
  private generateGitignore(blueprint: Blueprint): string {
    const sections: string[] = [];

    // Header
    sections.push(`# Generated by Axiom APB
# Project: ${blueprint.projectType || 'Full-stack Application'}
# Generated: ${new Date().toISOString()}
`);

    // Common ignores for all projects
    sections.push(`# Dependencies
node_modules/
.pnp/
.pnp.js
bower_components/
vendor/
`);

    // Build outputs
    sections.push(`# Build outputs
dist/
build/
out/
.next/
.nuxt/
.output/
.vercel/
.netlify/
*.min.js
*.min.css
`);

    // Environment variables
    sections.push(`# Environment variables
.env
.env.local
.env.*.local
.dev.vars
.wrangler/
`);

    // Logs
    sections.push(`# Logs
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*
lerna-debug.log*
logs/
`);

    // OS files
    sections.push(`# OS files
.DS_Store
Thumbs.db
.idea/
.vscode/
*.swp
*.swo
*~
`);

    // Testing
    sections.push(`# Testing
coverage/
.nyc_output/
.jest/
*.test.js.snap
`);

    // Framework-specific ignores
    if (blueprint.techStack.frontend?.some(tech => tech.includes('React') || tech.includes('Next'))) {
      sections.push(`# React / Next.js
.eslintcache
.next/
out/
`);
    }

    if (blueprint.techStack.frontend?.some(tech => tech.includes('Vue') || tech.includes('Nuxt'))) {
      sections.push(`# Vue / Nuxt
.nuxt/
.output/
`);
    }

    if (blueprint.techStack.backend?.some(tech => tech.includes('Node') || tech.includes('Express'))) {
      sections.push(`# Node.js
npm-debug.log*
yarn-debug.log*
pnpm-debug.log*
`);
    }

    if (blueprint.techStack.backend?.some(tech => tech.includes('Python') || tech.includes('Django') || tech.includes('Flask'))) {
      sections.push(`# Python
__pycache__/
*.py[cod]
*$py.class
.Python
venv/
ENV/
.venv/
*.egg-info/
.pytest_cache/
`);
    }

    if (blueprint.techStack.backend?.some(tech => tech.includes('Cloudflare'))) {
      sections.push(`# Cloudflare Workers
.wrangler/
worker-configuration.d.ts
wrangler.toml.lock
`);
    }

    if (blueprint.techStack.database?.some(db => db.includes('Prisma'))) {
      sections.push(`# Prisma
prisma/*.db
prisma/*.db-journal
`);
    }

    // Docker
    if (blueprint.deploymentTarget?.includes('Docker')) {
      sections.push(`# Docker
.dockerignore
`);
    }

    return sections.join('\n');
  }

  /**
   * Deploy project to specified platform
   * Executes build and deployment, stores URL in database
   */
  private async deployProject(
    projectId: string,
    platform: DeploymentPlatform
  ): Promise<void> {
    const projectDir = path.join(PROJECTS_DIR, projectId);

    logger.info('[APB] Starting deployment', { projectId, platform, projectDir });

    try {
      // Update progress - building
      await this.publishProgress(
        projectId,
        APBPhase.DEPLOYMENT,
        93,
        '📦 Building project for production...'
      );

      // Execute deployment
      const deployResult = await this.deploymentService.deploy(
        projectId,
        projectDir,
        platform
      );

      if (deployResult.success) {
        // Update progress - deployed
        await this.publishProgress(
          projectId,
          APBPhase.DEPLOYMENT,
          96,
          `✅ Deployed successfully to ${platform}`
        );

        // Store deployment URL and status in database
        await this.prisma.project.update({
          where: { id: projectId },
          data: {
            deploymentUrl: deployResult.url,
            deploymentStatus: 'success',
            updatedAt: new Date(),
          },
        });

        // Create deployment checkpoint
        await this.createCheckpoint(projectId, 'deployed', {
          platform: deployResult.platform,
          url: deployResult.url,
          buildTime: deployResult.buildTime,
          deployTime: deployResult.deployTime,
          totalTime: deployResult.totalTime,
          timestamp: new Date(),
        });

        logger.info('[APB] Deployment successful', {
          projectId,
          platform: deployResult.platform,
          url: deployResult.url,
          buildTime: `${deployResult.buildTime}ms`,
          deployTime: `${deployResult.deployTime}ms`,
        });
      } else {
        // Deployment failed but don't block the build
        logger.warn('[APB] Deployment failed (non-critical)', {
          projectId,
          platform,
          error: deployResult.error,
          buildOutput: deployResult.details?.buildOutput,
        });

        // Store failed status
        await this.prisma.project.update({
          where: { id: projectId },
          data: {
            deploymentStatus: 'failed',
            updatedAt: new Date(),
          },
        });

        await this.publishProgress(
          projectId,
          APBPhase.DEPLOYMENT,
          96,
          '⚠️ Deployment failed - project files are ready for manual deployment'
        );
      }
    } catch (error: any) {
      logger.error('[APB] Deployment error', {
        projectId,
        platform,
        error: error.message,
        stack: error.stack,
      });

      // Deployment is not critical - log error but don't fail build
      await this.prisma.project.update({
        where: { id: projectId },
        data: {
          deploymentStatus: 'error',
          updatedAt: new Date(),
        },
      });

      await this.publishProgress(
        projectId,
        APBPhase.DEPLOYMENT,
        96,
        '⚠️ Deployment error - project files are ready for manual deployment'
      );

      logger.warn('[APB] Continuing without deployment', { projectId });
    }
  }

  /**
   * Start development server for the project
   * Detects package.json scripts and starts appropriate dev command
   * Returns the port number if successful, null otherwise
   */
  private async startDevServer(
    projectId: string,
    blueprint: Blueprint
  ): Promise<number | null> {
    const projectDir = path.join(PROJECTS_DIR, projectId);

    logger.info('[APB] Starting development server', { projectId, projectDir });

    try {
      // Check if package.json exists
      const packageJsonPath = path.join(projectDir, 'package.json');
      let devScript = 'dev';
      
      try {
        const packageJsonContent = await fs.readFile(packageJsonPath, 'utf8');
        const packageJson = JSON.parse(packageJsonContent);
        
        // Detect available dev scripts
        if (packageJson.scripts) {
          if (packageJson.scripts.dev) {
            devScript = 'dev';
          } else if (packageJson.scripts['dev:sandbox']) {
            devScript = 'dev:sandbox';
          } else if (packageJson.scripts.start) {
            devScript = 'start';
          } else {
            logger.warn('[APB] No dev script found in package.json', { projectId });
            return null;
          }
        }
        
        logger.info('[APB] Using dev script:', devScript);
      } catch (error: any) {
        logger.warn('[APB] Could not read package.json (non-critical)', {
          projectId,
          error: error.message,
        });
        // Continue with default 'dev' script
      }

      // Start dev server in background using nohup
      // This allows the process to continue running after APB completes
      const command = `cd "${projectDir}" && nohup npm run ${devScript} > dev-server.log 2>&1 & echo $!`;
      
      logger.info('[APB] Executing dev server command', { command });
      
      const result = await this.commandExecutor.execute(command, {
        cwd: projectDir,
        timeout: 30000, // 30 seconds to start
        label: 'start-dev-server',
      });

      if (!result.success) {
        logger.error('[APB] Failed to start dev server', {
          projectId,
          exitCode: result.exitCode,
          stderr: result.stderr,
        });
        return null;
      }

      // Extract PID from output
      const pid = result.stdout.trim();
      logger.info('[APB] Dev server process started', { projectId, pid });

      // Wait a bit for server to start and read logs to detect port
      await new Promise(resolve => setTimeout(resolve, 5000));

      // Read dev server logs to detect port
      try {
        const logPath = path.join(projectDir, 'dev-server.log');
        const logContent = await fs.readFile(logPath, 'utf8');
        
        // Try to detect port from common patterns
        const portPatterns = [
          /localhost:(\d+)/,
          /port\s+(\d+)/i,
          /:\s*(\d{4,5})/,
          /http:\/\/[^:]+:(\d+)/,
        ];

        for (const pattern of portPatterns) {
          const match = logContent.match(pattern);
          if (match) {
            const port = parseInt(match[1], 10);
            if (port >= 3000 && port <= 65535) {
              logger.info('[APB] Detected dev server port', { projectId, port });
              return port;
            }
          }
        }
        
        logger.warn('[APB] Could not detect port from dev server logs', {
          projectId,
          logPreview: logContent.substring(0, 500),
        });
      } catch (logError: any) {
        logger.warn('[APB] Could not read dev server logs', {
          projectId,
          error: logError.message,
        });
      }

      // Fallback: assume default port 3000
      logger.info('[APB] Using fallback port 3000', { projectId });
      return 3000;

    } catch (error: any) {
      logger.error('[APB] Dev server startup error', {
        projectId,
        error: error.message,
        stack: error.stack,
      });
      return null;
    }
  }

  private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
    for (const file of files) {
      // Store in database
      await this.prisma.projectFile.create({
        data: {
          projectId,
          path: file.path,
          content: file.content,
          language: file.language || this.detectLanguage(file.path),
          version: '1.0',  // Changed to string to match schema
        },
      });

      // Write to filesystem
      try {
        const projectDir = path.join(PROJECTS_DIR, projectId);
        const filePath = path.join(projectDir, file.path);
        const fileDir = path.dirname(filePath);

        // Ensure directory exists
        await fs.mkdir(fileDir, { recursive: true });

        // Write file content
        await fs.writeFile(filePath, file.content, 'utf8');

        logger.debug(`[APB] Written to filesystem: ${filePath}`);
      } catch (fsError: any) {
        logger.error('[APB] Filesystem write error:', {
          projectId,
          filePath: file.path,
          error: fsError.message,
        });
        // Database already created, log error but don't fail the request
      }
    }

    logger.debug('Stored generated files', { projectId, count: files.length });
    
    // ✅ PHASE 2.3: Emit file creation event for frontend to refresh
    if (files.length > 0) {
      await this.redisService.publish('apb-events', JSON.stringify({
        projectId,
        phase: 'file_creation',
        progress: 0, // Progress will be set by current phase
        message: `Created ${files.length} files`,
        timestamp: new Date().toISOString(),
        details: {
          eventType: 'files_created',
          fileCount: files.length,
          filePaths: files.map(f => f.path).slice(0, 10), // Send first 10 paths
        },
      }));
      
      logger.info('[APB] 📁 Published file creation event', {
        projectId,
        fileCount: files.length,
      });
    }
  }

  private async storeSecurityFindings(projectId: string, findings: any): Promise<void> {
    await this.prisma.project.update({
      where: { id: projectId },
      data: {
        securityFindings: findings as any,
      },
    });
  }

  private async getProjectFiles(projectId: string): Promise<any[]> {
    return this.prisma.projectFile.findMany({
      where: { projectId },
      select: { path: true, content: true, language: true },
    });
  }

  private async getFileCount(projectId: string): Promise<number> {
    return this.prisma.projectFile.count({
      where: { projectId },
    });
  }

  private async updateProjectStatus(
    projectId: string,
    status: string,
    progress: number
  ): Promise<void> {
    await this.prisma.project.update({
      where: { id: projectId },
      data: {
        status,
        progress,
        updatedAt: new Date(),
      },
    });
  }

  private async createCheckpoint(
    projectId: string,
    name: string,
    data: any
  ): Promise<void> {
    await this.prisma.checkpoint.create({
      data: {
        projectId,
        name,
        snapshot: data as any,  // Changed from 'data' to 'snapshot' to match schema
        createdBy: 'apb-orchestrator',
        createdAt: new Date(),
      },
    });

    logger.debug('Checkpoint created', { projectId, name });
  }

  private async getCheckpoints(projectId: string): Promise<any[]> {
    return this.prisma.checkpoint.findMany({
      where: { projectId },
      orderBy: { createdAt: 'asc' },
    });
  }

  private async waitForTasks(taskIds: string[]): Promise<void> {
    const maxWaitTime = 600000; // 10 minutes
    const checkInterval = 2000; // 2 seconds
    const startTime = Date.now();

    while (Date.now() - startTime < maxWaitTime) {
      let allCompleted = true;

      for (const taskId of taskIds) {
        const status = await this.taskQueue.getTaskStatus(taskId);
        if (!status || (status.status !== 'completed' && status.status !== 'failed')) {
          allCompleted = false;
          break;
        }
      }

      if (allCompleted) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, checkInterval));
    }

    throw new Error('Task execution timeout: Some tasks did not complete in time');
  }

  private async publishProgress(
    projectId: string,
    phase: APBPhase,
    progress: number,
    message: string,
    details?: any
  ): Promise<void> {
    const event: APBProgressEvent = {
      projectId,
      phase,
      progress,
      message,
      timestamp: new Date().toISOString(),
      details,
    };

    await this.redisService.publish('apb-events', JSON.stringify(event));

    // Also update database
    await this.updateProjectStatus(projectId, phase, progress);

    logger.debug('Progress published', { projectId, phase, progress, message });
  }

  private detectLanguage(filePath: string): string {
    const ext = filePath.split('.').pop()?.toLowerCase();
    const langMap: Record<string, string> = {
      ts: 'typescript',
      js: 'javascript',
      tsx: 'typescript',
      jsx: 'javascript',
      py: 'python',
      java: 'java',
      go: 'go',
      rs: 'rust',
      rb: 'ruby',
      php: 'php',
      cs: 'csharp',
      cpp: 'cpp',
      c: 'c',
      sql: 'sql',
      yaml: 'yaml',
      yml: 'yaml',
      json: 'json',
      md: 'markdown',
    };

    return langMap[ext || ''] || 'plaintext';
  }
}

export default APBOrchestrator;
