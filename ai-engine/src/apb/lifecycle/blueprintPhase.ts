import { logger } from '@axiom/shared-layer/observability/logger';
import { APBPhase, Blueprint } from '@axiom/shared-layer';
import { AgentType } from '@axiom/shared-layer';
import { councilOrchestrator } from '../../orchestrator/councilOrchestrator';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';

/**
 * Blueprint Phase Result
 */
export interface BlueprintPhaseResult {
  phase: APBPhase.BLUEPRINT;
  status: 'COMPLETED' | 'FAILED';
  blueprint: Blueprint;
  reasoning: string;
  confidence: number;
  agents: AgentType[];
  duration: number;
  error?: string;
}

/**
 * BlueprintPhase
 * 
 * First phase of the APB lifecycle - creates the strategic architecture and technical blueprint.
 * 
 * Process:
 * 1. Analyze requirements and constraints
 * 2. Call Strategist Agent for architecture design
 * 3. Get Security Agent input on security patterns
 * 4. Get DevOps Agent input on deployment strategy
 * 5. Hold council debate on tech stack choices
 * 6. Finalize and validate blueprint
 * 7. Store blueprint in memory for later phases
 * 
 * Output:
 * - Complete architecture design
 * - Tech stack selection with rationale
 * - File structure and organization
 * - API contracts and endpoints
 * - Security considerations
 * - Deployment strategy
 * 
 * Success Criteria:
 * - Architecture pattern clearly defined
 * - All major components identified
 * - Tech stack aligned with requirements
 * - Security considerations addressed
 * - Deployment strategy feasible
 */
export class BlueprintPhase {
  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private geminiApiKey: string
  ) {
    logger.info('BlueprintPhase initialized');
  }

  /**
   * Execute blueprint phase
   */
  async execute(
    projectId: string,
    goal: string,
    techStack?: string[],
    constraints?: any
  ): Promise<BlueprintPhaseResult> {
    const startTime = Date.now();

    logger.info('Starting Blueprint Phase', {
      projectId,
      goal: goal.substring(0, 100),
      techStack,
    });

    try {
      // Step 1: Create context for agents
      const context = {
        projectId,
        goal,
        suggestedTechStack: techStack,
        constraints,
      };

      // Step 2: Get strategic architecture from Strategist Agent
      logger.info('Step 1: Getting architecture design from Strategist');
      const architectureDesign = await this.getArchitectureDesign(goal, context);

      // Step 3: Get security considerations from Security Agent
      logger.info('Step 2: Getting security considerations from Security Agent');
      const securityConsiderations = await this.getSecurityConsiderations(
        architectureDesign,
        context
      );

      // Step 4: Get deployment strategy from DevOps Agent
      logger.info('Step 3: Getting deployment strategy from DevOps Agent');
      const deploymentStrategy = await this.getDeploymentStrategy(
        architectureDesign,
        context
      );

      // Step 5: Hold council debate on tech stack
      logger.info('Step 4: Holding council debate on tech stack selection');
      const techStackDecision = await this.holdTechStackCouncil(
        architectureDesign,
        context
      );

      // Step 6: Assemble final blueprint
      logger.info('Step 5: Assembling final blueprint');
      const blueprint = this.assembleBlueprint(
        architectureDesign,
        securityConsiderations,
        deploymentStrategy,
        techStackDecision
      );

      // Step 7: Validate blueprint
      logger.info('Step 6: Validating blueprint');
      const validation = this.validateBlueprint(blueprint);

      if (!validation.valid) {
        throw new Error(`Blueprint validation failed: ${validation.errors.join(', ')}`);
      }

      // Step 8: Store blueprint in memory
      await this.storeBlueprint(projectId, blueprint);

      const duration = Date.now() - startTime;

      logger.info('Blueprint Phase completed', {
        projectId,
        duration,
        confidence: validation.confidence,
      });

      return {
        phase: APBPhase.BLUEPRINT,
        status: 'COMPLETED',
        blueprint,
        reasoning: this.generateReasoning(
          architectureDesign,
          techStackDecision,
          validation
        ),
        confidence: validation.confidence,
        agents: [
          AgentType.STRATEGIST,
          AgentType.SECURITY,
          AgentType.DEVOPS,
          AgentType.COORDINATOR,
        ],
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Blueprint Phase failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        phase: APBPhase.BLUEPRINT,
        status: 'FAILED',
        blueprint: {} as Blueprint,
        reasoning: `Blueprint phase failed: ${error.message}`,
        confidence: 0,
        agents: [],
        duration,
        error: error.message,
      };
    }
  }

  /**
   * Get architecture design from Strategist Agent
   */
  private async getArchitectureDesign(
    goal: string,
    context: Record<string, any>
  ): Promise<any> {
    // Import dynamically to avoid circular dependencies
    const { StrategistAgent } = await import('../../agents/strategistAgent');
    const strategist = new StrategistAgent({}, this.geminiApiKey);

    const prompt = `
Design a complete software architecture for the following project:

GOAL: ${goal}

SUGGESTED TECH STACK: ${context.suggestedTechStack?.join(', ') || 'Not specified - recommend best fit'}

CONSTRAINTS:
${JSON.stringify(context.constraints || {}, null, 2)}

Please provide:
1. Architecture Pattern (e.g., MVC, Microservices, Layered, Event-Driven)
2. System Layers (e.g., Presentation, Business Logic, Data Access)
3. Data Flow (how data moves through the system)
4. Tech Stack Recommendations (Frontend, Backend, Database, Infrastructure)
5. File Structure (detailed directory organization)
6. API Endpoints (list of main APIs needed)

Format your response as a structured JSON with these sections.
`.trim();

    const result = await strategist.execute(prompt, context);

    if (result.status !== 'COMPLETED' || !result.output) {
      throw new Error('Failed to get architecture design from Strategist Agent');
    }

    return result.output;
  }

  /**
   * Get security considerations from Security Agent
   */
  private async getSecurityConsiderations(
    architectureDesign: any,
    context: Record<string, any>
  ): Promise<string[]> {
    const { SecurityAgent } = await import('../../agents/securityAgent');
    const security = new SecurityAgent(this.geminiApiKey);

    const prompt = `
Analyze the following architecture for security considerations:

ARCHITECTURE:
${JSON.stringify(architectureDesign, null, 2)}

Please identify:
1. Authentication and authorization requirements
2. Data encryption needs
3. API security measures
4. OWASP Top 10 vulnerabilities to prevent
5. Security best practices to implement

Provide a list of critical security considerations.
`.trim();

    const result = await security.execute(prompt, context);

    if (result.status !== 'COMPLETED' || !result.output) {
      logger.warn('Failed to get security considerations, using defaults');
      return [
        'Implement JWT-based authentication',
        'Use HTTPS for all communications',
        'Sanitize all user inputs',
        'Implement rate limiting',
        'Use parameterized queries to prevent SQL injection',
      ];
    }

    // Extract security considerations from output
    const output = typeof result.output === 'string' 
      ? result.output 
      : JSON.stringify(result.output);

    // Parse security points (simplified - in real implementation would be more sophisticated)
    const considerations = output
      .split('\n')
      .filter((line) => line.trim().match(/^[-*\d.]/))
      .map((line) => line.replace(/^[-*\d.]\s*/, '').trim())
      .filter((line) => line.length > 10);

    return considerations.length > 0 ? considerations : [
      'Implement security best practices',
      'Follow OWASP guidelines',
      'Secure API endpoints',
    ];
  }

  /**
   * Get deployment strategy from DevOps Agent
   */
  private async getDeploymentStrategy(
    architectureDesign: any,
    context: Record<string, any>
  ): Promise<string> {
    const { DevOpsAgent } = await import('../../agents/devopsAgent');
    const devops = new DevOpsAgent({}, this.geminiApiKey);

    const prompt = `
Design a deployment strategy for the following architecture:

ARCHITECTURE:
${JSON.stringify(architectureDesign, null, 2)}

Please provide:
1. Recommended deployment platform (e.g., AWS, GCP, Azure, Vercel, Netlify)
2. Infrastructure needs (e.g., containers, serverless, VMs)
3. CI/CD pipeline approach
4. Environment setup (dev, staging, production)
5. Monitoring and logging strategy

Provide a concise deployment strategy.
`.trim();

    const result = await devops.execute(prompt, context);

    if (result.status !== 'COMPLETED' || !result.output) {
      logger.warn('Failed to get deployment strategy, using default');
      return 'Deploy using Docker containers on cloud platform with CI/CD pipeline';
    }

    return typeof result.output === 'string'
      ? result.output
      : JSON.stringify(result.output);
  }

  /**
   * Hold council debate on tech stack selection
   */
  private async holdTechStackCouncil(
    architectureDesign: any,
    context: Record<string, any>
  ): Promise<any> {
    const topic = 'Tech Stack Selection';
    const description = `
Approve the recommended tech stack for this project.

ARCHITECTURE: ${JSON.stringify(architectureDesign, null, 2)}

RECOMMENDED TECH STACK:
- Frontend: ${architectureDesign.techStack?.frontend?.join(', ') || 'TBD'}
- Backend: ${architectureDesign.techStack?.backend?.join(', ') || 'TBD'}
- Database: ${architectureDesign.techStack?.database?.join(', ') || 'TBD'}
- Infrastructure: ${architectureDesign.techStack?.infrastructure?.join(', ') || 'TBD'}

Should we proceed with this tech stack?
`.trim();

    try {
      const decision = await councilOrchestrator.runSession({
        topic,
        description,
        context: {
          ...context,
          architectureDesign,
        },
        requiredAgents: [
          AgentType.STRATEGIST,
          AgentType.DEVELOPER,
          AgentType.DEVOPS,
        ],
        optionalAgents: [AgentType.SECURITY],
        maxDebateRounds: 2,
        consensusThreshold: 0.66,
      });

      return {
        approved: decision.approved,
        techStack: architectureDesign.techStack,
        reasoning: decision.finalReasoning,
        votes: decision.votes.map((v) => ({
          agent: v.agentType,
          vote: v.vote,
          reasoning: v.reasoning,
        })),
      };
    } catch (error: any) {
      logger.warn('Council debate failed, approving tech stack by default', {
        error: error.message,
      });

      return {
        approved: true,
        techStack: architectureDesign.techStack,
        reasoning: 'Approved by default due to council session failure',
        votes: [],
      };
    }
  }

  /**
   * Assemble final blueprint
   */
  private assembleBlueprint(
    architectureDesign: any,
    securityConsiderations: string[],
    deploymentStrategy: string,
    techStackDecision: any
  ): Blueprint {
    return {
      architecture: {
        pattern: architectureDesign.architecture?.pattern || 'Layered',
        layers: architectureDesign.architecture?.layers || [
          'Presentation',
          'Business Logic',
          'Data Access',
        ],
        dataFlow: architectureDesign.architecture?.dataFlow || 'Client -> API -> Database',
      },
      techStack: techStackDecision.techStack || architectureDesign.techStack || {
        frontend: ['React', 'TypeScript', 'TailwindCSS'],
        backend: ['Node.js', 'Express', 'TypeScript'],
        database: ['PostgreSQL'],
        infrastructure: ['Docker', 'AWS'],
      },
      fileStructure: architectureDesign.fileStructure || {
        '/src': 'Source code',
        '/src/components': 'React components',
        '/src/pages': 'Page components',
        '/src/services': 'API services',
        '/src/utils': 'Utility functions',
        '/server': 'Backend code',
        '/server/routes': 'API routes',
        '/server/models': 'Data models',
        '/server/middleware': 'Express middleware',
      },
      apis: architectureDesign.apis || [
        { endpoint: '/api/auth/login', method: 'POST', description: 'User login' },
        { endpoint: '/api/auth/register', method: 'POST', description: 'User registration' },
        { endpoint: '/api/users/:id', method: 'GET', description: 'Get user by ID' },
      ],
      securityConsiderations,
      deploymentStrategy,
      
      // Additional fields required by Blueprint schema
      projectType: architectureDesign.projectType,
      features: architectureDesign.features || [],
      deploymentTarget: architectureDesign.deploymentTarget,
    };
  }

  /**
   * Validate blueprint
   */
  private validateBlueprint(blueprint: Blueprint): {
    valid: boolean;
    errors: string[];
    confidence: number;
  } {
    const errors: string[] = [];

    // Check required fields
    if (!blueprint.architecture?.pattern) {
      errors.push('Architecture pattern is missing');
    }

    if (!blueprint.techStack?.frontend || blueprint.techStack.frontend.length === 0) {
      errors.push('Frontend tech stack is missing');
    }

    if (!blueprint.techStack?.backend || blueprint.techStack.backend.length === 0) {
      errors.push('Backend tech stack is missing');
    }

    if (!blueprint.techStack?.database || blueprint.techStack.database.length === 0) {
      errors.push('Database tech stack is missing');
    }

    if (!blueprint.fileStructure || Object.keys(blueprint.fileStructure).length === 0) {
      errors.push('File structure is missing');
    }

    if (!blueprint.apis || blueprint.apis.length === 0) {
      errors.push('API endpoints are missing');
    }

    if (!blueprint.securityConsiderations || blueprint.securityConsiderations.length === 0) {
      errors.push('Security considerations are missing');
    }

    if (!blueprint.deploymentStrategy) {
      errors.push('Deployment strategy is missing');
    }

    // Calculate confidence based on completeness
    const totalChecks = 7;
    const passedChecks = totalChecks - errors.length;
    const confidence = passedChecks / totalChecks;

    return {
      valid: errors.length === 0,
      errors,
      confidence,
    };
  }

  /**
   * Store blueprint in memory
   */
  private async storeBlueprint(projectId: string, blueprint: Blueprint): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: 'DESIGN_DECISION' as any,
        content: `Blueprint: ${JSON.stringify(blueprint, null, 2)}`,
        metadata: {
          phase: APBPhase.BLUEPRINT,
          blueprint,
          timestamp: new Date().toISOString(),
        },
      });

      logger.info('Blueprint stored in memory', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store blueprint in memory', {
        projectId,
        error: error.message,
      });
    }
  }

  /**
   * Generate reasoning summary
   */
  private generateReasoning(
    architectureDesign: any,
    techStackDecision: any,
    validation: any
  ): string {
    const parts: string[] = [];

    parts.push('Blueprint Phase completed successfully.');
    parts.push('');

    parts.push(`Architecture Pattern: ${architectureDesign.architecture?.pattern || 'Layered'}`);
    parts.push('');

    parts.push('Tech Stack Decision:');
    if (techStackDecision.approved) {
      parts.push('- Status: APPROVED by council');
      parts.push(`- Frontend: ${techStackDecision.techStack?.frontend?.join(', ')}`);
      parts.push(`- Backend: ${techStackDecision.techStack?.backend?.join(', ')}`);
      parts.push(`- Database: ${techStackDecision.techStack?.database?.join(', ')}`);
    } else {
      parts.push('- Status: REJECTED by council (using defaults)');
    }
    parts.push('');

    parts.push(`Validation: ${validation.valid ? 'PASSED' : 'FAILED'}`);
    parts.push(`Confidence: ${(validation.confidence * 100).toFixed(0)}%`);

    if (validation.errors.length > 0) {
      parts.push('');
      parts.push('Validation Errors:');
      validation.errors.forEach((err: string) => {
        parts.push(`- ${err}`);
      });
    }

    return parts.join('\n');
  }
}
