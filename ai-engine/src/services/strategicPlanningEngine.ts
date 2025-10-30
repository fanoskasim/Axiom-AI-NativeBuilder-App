import { logger } from '@axiom/shared-layer';
import { IntentType } from './enhancedIntentSystem';

/**
 * Strategic Planning Engine
 * Creates comprehensive project plans with phases, tasks, dependencies, and risk analysis
 */

export interface ProjectRequirement {
  id: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  type: 'functional' | 'non-functional' | 'technical' | 'business';
  acceptance_criteria: string[];
}

export interface ProjectPhase {
  id: string;
  name: string;
  description: string;
  duration_estimate: number; // in hours
  dependencies: string[]; // phase IDs
  tasks: ProjectTask[];
  deliverables: string[];
  risks: ProjectRisk[];
}

export interface ProjectTask {
  id: string;
  title: string;
  description: string;
  phase_id: string;
  priority: 'high' | 'medium' | 'low';
  status: 'pending' | 'in_progress' | 'completed' | 'blocked';
  estimated_hours: number;
  dependencies: string[]; // task IDs
  assigned_agent?: string;
  skills_required: string[];
  acceptance_criteria: string[];
}

export interface ProjectRisk {
  id: string;
  description: string;
  probability: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  mitigation_strategy: string;
  contingency_plan: string;
}

export interface TechStackDecision {
  category: 'frontend' | 'backend' | 'database' | 'infrastructure' | 'testing' | 'deployment';
  technology: string;
  reason: string;
  alternatives_considered: string[];
  trade_offs: string;
}

export interface ArchitectureDecision {
  id: string;
  title: string;
  context: string;
  decision: string;
  rationale: string;
  consequences: string[];
  alternatives: string[];
  status: 'proposed' | 'accepted' | 'rejected' | 'deprecated';
}

export interface ComprehensivePlan {
  project_overview: {
    name: string;
    goal: string;
    description: string;
    project_type: string;
    estimated_duration: number; // total hours
    complexity: 'simple' | 'moderate' | 'complex' | 'very_complex';
  };
  requirements: {
    functional: ProjectRequirement[];
    non_functional: ProjectRequirement[];
    technical: ProjectRequirement[];
    business: ProjectRequirement[];
  };
  tech_stack: TechStackDecision[];
  architecture_decisions: ArchitectureDecision[];
  phases: ProjectPhase[];
  overall_risks: ProjectRisk[];
  success_criteria: string[];
  milestones: Array<{
    id: string;
    name: string;
    description: string;
    target_phase: string;
    criteria: string[];
  }>;
  resource_requirements: {
    agents_needed: string[];
    external_dependencies: string[];
    api_keys_needed: string[];
  };
}

/**
 * Strategic Planning Engine
 */
export class StrategicPlanningEngine {
  /**
   * Analyze project requirements and extract key information
   */
  async analyzeRequirements(userGoal: string, context?: {
    projectType?: string;
    techStack?: string[];
    constraints?: Record<string, any>;
  }): Promise<{
    requirements: ProjectRequirement[];
    complexity: string;
    estimated_duration: number;
    recommended_tech_stack: string[];
  }> {
    logger.info('[PlanningEngine] Analyzing requirements', { goal: userGoal.substring(0, 100) });

    // Extract requirements using pattern matching and NLP
    const requirements = this.extractRequirements(userGoal, context);

    // Assess complexity
    const complexity = this.assessComplexity(requirements, userGoal);

    // Estimate duration
    const estimated_duration = this.estimateDuration(complexity, requirements.length);

    // Recommend tech stack if not provided
    const recommended_tech_stack = context?.techStack || this.recommendTechStack(userGoal, context?.projectType);

    return {
      requirements,
      complexity,
      estimated_duration,
      recommended_tech_stack,
    };
  }

  /**
   * Generate comprehensive project plan
   */
  async generateComprehensivePlan(
    projectName: string,
    userGoal: string,
    context?: {
      projectType?: string;
      techStack?: string[];
      constraints?: Record<string, any>;
      features?: string[];
    }
  ): Promise<ComprehensivePlan> {
    logger.info('[PlanningEngine] Generating comprehensive plan', { projectName });

    // Step 1: Analyze requirements
    const analysis = await this.analyzeRequirements(userGoal, context);

    // Step 2: Create tech stack decisions
    const tech_stack = this.createTechStackDecisions(analysis.recommended_tech_stack);

    // Step 3: Create architecture decisions
    const architecture_decisions = this.createArchitectureDecisions(
      context?.projectType || 'web_application',
      tech_stack
    );

    // Step 4: Break down into phases
    const phases = this.breakdownIntoPhases(analysis.requirements, tech_stack);

    // Step 5: Identify risks
    const overall_risks = this.identifyRisks(analysis.complexity, phases);

    // Step 6: Define success criteria
    const success_criteria = this.defineSuccessCriteria(analysis.requirements);

    // Step 7: Create milestones
    const milestones = this.createMilestones(phases);

    // Step 8: Determine resource requirements
    const resource_requirements = this.determineResourceRequirements(phases, tech_stack);

    const plan: ComprehensivePlan = {
      project_overview: {
        name: projectName,
        goal: userGoal,
        description: this.generateProjectDescription(userGoal, context),
        project_type: context?.projectType || this.detectProjectType(userGoal),
        estimated_duration: analysis.estimated_duration,
        complexity: analysis.complexity,
      },
      requirements: this.categorizeRequirements(analysis.requirements),
      tech_stack,
      architecture_decisions,
      phases,
      overall_risks,
      success_criteria,
      milestones,
      resource_requirements,
    };

    logger.info('[PlanningEngine] Plan generated', {
      phases: plan.phases.length,
      tasks: plan.phases.reduce((sum, p) => sum + p.tasks.length, 0),
      duration: plan.project_overview.estimated_duration,
    });

    return plan;
  }

  /**
   * Extract requirements from user goal using pattern matching
   */
  private extractRequirements(userGoal: string, context?: any): ProjectRequirement[] {
    const requirements: ProjectRequirement[] = [];
    let idCounter = 1;

    // Functional requirements (based on features mentioned)
    const featurePatterns = [
      { pattern: /auth(entication|orization)?/i, req: 'User authentication and authorization system' },
      { pattern: /dashboard/i, req: 'Admin dashboard with analytics' },
      { pattern: /(crud|create|add|edit|delete|update).*(user|item|product|post)/i, req: 'CRUD operations for data management' },
      { pattern: /api/i, req: 'RESTful API endpoints' },
      { pattern: /search/i, req: 'Search functionality' },
      { pattern: /filter/i, req: 'Data filtering capabilities' },
      { pattern: /notif(ication)?/i, req: 'Notification system' },
      { pattern: /real.?time|websocket/i, req: 'Real-time data updates' },
      { pattern: /payment|checkout|stripe|paypal/i, req: 'Payment processing integration' },
      { pattern: /email/i, req: 'Email notification system' },
    ];

    for (const { pattern, req } of featurePatterns) {
      if (pattern.test(userGoal)) {
        requirements.push({
          id: `REQ-F-${idCounter++}`,
          description: req,
          priority: 'high',
          type: 'functional',
          acceptance_criteria: [`${req} is implemented and tested`],
        });
      }
    }

    // Non-functional requirements (quality attributes)
    const nfrPatterns = [
      { keyword: 'secure', req: 'Security: OWASP Top 10 compliance' },
      { keyword: 'fast', req: 'Performance: Page load time < 2 seconds' },
      { keyword: 'responsive', req: 'Responsiveness: Mobile-first design' },
      { keyword: 'scalable', req: 'Scalability: Handle 10K+ concurrent users' },
      { keyword: 'reliable', req: 'Reliability: 99.9% uptime' },
    ];

    for (const { keyword, req } of nfrPatterns) {
      if (userGoal.toLowerCase().includes(keyword)) {
        requirements.push({
          id: `REQ-NF-${idCounter++}`,
          description: req,
          priority: 'medium',
          type: 'non-functional',
          acceptance_criteria: [req.split(':')[1].trim()],
        });
      }
    }

    // Technical requirements (based on tech stack)
    if (context?.techStack) {
      requirements.push({
        id: `REQ-T-${idCounter++}`,
        description: `Technical: Use ${context.techStack.join(', ')} as specified`,
        priority: 'high',
        type: 'technical',
        acceptance_criteria: ['All specified technologies are properly integrated'],
      });
    }

    // Add default essential requirements
    if (requirements.length === 0) {
      requirements.push(
        {
          id: `REQ-F-1`,
          description: 'Core functionality as described in goal',
          priority: 'high',
          type: 'functional',
          acceptance_criteria: ['Core features are implemented and working'],
        },
        {
          id: `REQ-NF-1`,
          description: 'Code quality: Clean, maintainable, and well-documented code',
          priority: 'high',
          type: 'non-functional',
          acceptance_criteria: ['Code passes linting', 'Functions have documentation'],
        }
      );
    }

    return requirements;
  }

  /**
   * Assess project complexity based on requirements and scope
   */
  private assessComplexity(requirements: ProjectRequirement[], userGoal: string): 'simple' | 'moderate' | 'complex' | 'very_complex' {
    let complexity_score = 0;

    // Factor 1: Number of requirements
    complexity_score += requirements.length * 2;

    // Factor 2: Keyword analysis
    const complexityKeywords = {
      simple: ['todo', 'simple', 'basic', 'minimal'],
      moderate: ['dashboard', 'api', 'crud', 'authentication'],
      complex: ['real-time', 'payment', 'analytics', 'microservices'],
      very_complex: ['ai', 'ml', 'distributed', 'blockchain', 'scalable'],
    };

    if (complexityKeywords.very_complex.some(k => userGoal.toLowerCase().includes(k))) {
      complexity_score += 30;
    } else if (complexityKeywords.complex.some(k => userGoal.toLowerCase().includes(k))) {
      complexity_score += 20;
    } else if (complexityKeywords.moderate.some(k => userGoal.toLowerCase().includes(k))) {
      complexity_score += 10;
    }

    // Factor 3: Integration requirements
    const integrations = ['stripe', 'paypal', 'google', 'facebook', 'aws', 'azure'];
    const integration_count = integrations.filter(i => userGoal.toLowerCase().includes(i)).length;
    complexity_score += integration_count * 5;

    // Determine complexity level
    if (complexity_score < 15) return 'simple';
    if (complexity_score < 30) return 'moderate';
    if (complexity_score < 50) return 'complex';
    return 'very_complex';
  }

  /**
   * Estimate project duration based on complexity and requirements
   */
  private estimateDuration(complexity: string, requirementCount: number): number {
    const base_hours = {
      simple: 8,
      moderate: 16,
      complex: 32,
      very_complex: 64,
    };

    const base = base_hours[complexity as keyof typeof base_hours];
    const additional = requirementCount * 2;

    return base + additional;
  }

  /**
   * Recommend tech stack based on project type and requirements
   */
  private recommendTechStack(userGoal: string, projectType?: string): string[] {
    const stack: string[] = [];

    // Frontend
    if (userGoal.includes('web') || userGoal.includes('ui') || userGoal.includes('interface')) {
      stack.push('React', 'TypeScript', 'Tailwind CSS');
    }

    // Backend
    if (userGoal.includes('api') || userGoal.includes('backend') || userGoal.includes('server')) {
      stack.push('Node.js', 'Express', 'TypeScript');
    }

    // Database
    if (userGoal.includes('database') || userGoal.includes('data') || userGoal.includes('store')) {
      if (userGoal.includes('sql') || userGoal.includes('relational')) {
        stack.push('PostgreSQL', 'Prisma');
      } else {
        stack.push('Cloudflare D1', 'Prisma');
      }
    }

    // Default full-stack if no specific indication
    if (stack.length === 0) {
      stack.push('React', 'TypeScript', 'Hono', 'Cloudflare Pages');
    }

    return stack;
  }

  /**
   * Create tech stack decisions with rationale
   */
  private createTechStackDecisions(techStack: string[]): TechStackDecision[] {
    const decisions: TechStackDecision[] = [];

    // Categorize technologies
    const categories = {
      frontend: ['React', 'Vue', 'Angular', 'Svelte', 'Next.js'],
      backend: ['Node.js', 'Express', 'Hono', 'NestJS', 'Fastify'],
      database: ['PostgreSQL', 'MySQL', 'MongoDB', 'Cloudflare D1', 'Prisma'],
      infrastructure: ['Cloudflare Pages', 'Vercel', 'AWS', 'Docker', 'Kubernetes'],
    };

    for (const tech of techStack) {
      let category: any = 'infrastructure';
      for (const [cat, techs] of Object.entries(categories)) {
        if (techs.includes(tech)) {
          category = cat;
          break;
        }
      }

      decisions.push({
        category,
        technology: tech,
        reason: this.getTechRationale(tech),
        alternatives_considered: this.getAlternatives(tech),
        trade_offs: this.getTradeOffs(tech),
      });
    }

    return decisions;
  }

  private getTechRationale(tech: string): string {
    const rationales: Record<string, string> = {
      'React': 'Industry standard with excellent ecosystem and developer experience',
      'TypeScript': 'Type safety improves code quality and developer productivity',
      'Hono': 'Lightweight, fast, and optimized for edge runtime',
      'Cloudflare Pages': 'Global edge network with zero-config deployment',
      'Tailwind CSS': 'Utility-first CSS for rapid UI development',
      'Prisma': 'Type-safe ORM with excellent DX and migrations',
    };
    return rationales[tech] || `Industry-proven technology suitable for this project`;
  }

  private getAlternatives(tech: string): string[] {
    const alternatives: Record<string, string[]> = {
      'React': ['Vue', 'Angular', 'Svelte'],
      'Hono': ['Express', 'Fastify', 'NestJS'],
      'Cloudflare Pages': ['Vercel', 'Netlify', 'AWS Amplify'],
    };
    return alternatives[tech] || [];
  }

  private getTradeOffs(tech: string): string {
    const tradeoffs: Record<string, string> = {
      'React': 'Larger bundle size vs. Vue/Svelte, but better ecosystem',
      'Hono': 'Newer framework vs. Express, but better performance',
      'Cloudflare Pages': 'Edge runtime limitations vs. traditional servers, but better performance',
    };
    return tradeoffs[tech] || 'No significant trade-offs identified';
  }

  /**
   * Create architecture decisions (ADRs)
   */
  private createArchitectureDecisions(projectType: string, techStack: TechStackDecision[]): ArchitectureDecision[] {
    const decisions: ArchitectureDecision[] = [];

    // ADR 1: Architecture Pattern
    decisions.push({
      id: 'ADR-001',
      title: 'Use JAMstack Architecture',
      context: 'Need to choose architecture pattern for web application',
      decision: 'Adopt JAMstack (JavaScript, APIs, Markup) architecture',
      rationale: 'Better performance, security, scalability, and developer experience',
      consequences: [
        'Static site generation for better performance',
        'API-first approach for backend',
        'Easier to scale and deploy',
      ],
      alternatives: ['Monolithic', 'Microservices', 'Serverless'],
      status: 'accepted',
    });

    // ADR 2: State Management (if React)
    if (techStack.some(t => t.technology === 'React')) {
      decisions.push({
        id: 'ADR-002',
        title: 'Use Zustand for State Management',
        context: 'Need client-side state management solution',
        decision: 'Use Zustand for global state management',
        rationale: 'Simpler than Redux, better DX, smaller bundle size',
        consequences: [
          'Less boilerplate code',
          'Easier learning curve',
          'Better performance',
        ],
        alternatives: ['Redux', 'Context API', 'Jotai', 'Recoil'],
        status: 'accepted',
      });
    }

    return decisions;
  }

  /**
   * Break down project into phases with tasks
   */
  private breakdownIntoPhases(requirements: ProjectRequirement[], techStack: TechStackDecision[]): ProjectPhase[] {
    const phases: ProjectPhase[] = [];

    // Phase 1: Planning & Design
    phases.push({
      id: 'phase-1',
      name: 'Planning & Design',
      description: 'Define architecture, design system, and project structure',
      duration_estimate: 4,
      dependencies: [],
      tasks: [
        {
          id: 'task-1-1',
          title: 'Create Architecture Diagram',
          description: 'Design system architecture with component relationships',
          phase_id: 'phase-1',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: [],
          assigned_agent: 'StrategistAgent',
          skills_required: ['architecture', 'system_design'],
          acceptance_criteria: ['Architecture diagram completed', 'Component relationships defined'],
        },
        {
          id: 'task-1-2',
          title: 'Design Database Schema',
          description: 'Create database schema with tables, relationships, and indexes',
          phase_id: 'phase-1',
          priority: 'high',
          status: 'pending',
          estimated_hours: 2,
          dependencies: ['task-1-1'],
          assigned_agent: 'StrategistAgent',
          skills_required: ['database', 'schema_design'],
          acceptance_criteria: ['Schema diagram created', 'Migrations planned'],
        },
        {
          id: 'task-1-3',
          title: 'Define API Contracts',
          description: 'Specify all API endpoints with request/response schemas',
          phase_id: 'phase-1',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: ['task-1-2'],
          assigned_agent: 'DeveloperAgent',
          skills_required: ['api_design', 'openapi'],
          acceptance_criteria: ['API spec documented', 'Contracts validated'],
        },
      ],
      deliverables: ['Architecture diagram', 'Database schema', 'API specification'],
      risks: [],
    });

    // Phase 2: Setup & Scaffolding
    phases.push({
      id: 'phase-2',
      name: 'Setup & Scaffolding',
      description: 'Initialize project structure and dependencies',
      duration_estimate: 3,
      dependencies: ['phase-1'],
      tasks: [
        {
          id: 'task-2-1',
          title: 'Initialize Project Structure',
          description: 'Create folder structure and configuration files',
          phase_id: 'phase-2',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: [],
          assigned_agent: 'DeveloperAgent',
          skills_required: ['project_setup'],
          acceptance_criteria: ['Folder structure created', 'Config files added'],
        },
        {
          id: 'task-2-2',
          title: 'Install Dependencies',
          description: 'Install all required npm packages and dependencies',
          phase_id: 'phase-2',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: ['task-2-1'],
          assigned_agent: 'DevOpsAgent',
          skills_required: ['npm', 'dependency_management'],
          acceptance_criteria: ['Dependencies installed', 'No vulnerability warnings'],
        },
        {
          id: 'task-2-3',
          title: 'Setup Development Environment',
          description: 'Configure dev server, hot reload, and debugging',
          phase_id: 'phase-2',
          priority: 'medium',
          status: 'pending',
          estimated_hours: 1,
          dependencies: ['task-2-2'],
          assigned_agent: 'DevOpsAgent',
          skills_required: ['devops', 'configuration'],
          acceptance_criteria: ['Dev server runs', 'Hot reload works'],
        },
      ],
      deliverables: ['Initialized project', 'Configured development environment'],
      risks: [],
    });

    // Phase 3: Core Implementation
    const coreTaskCount = Math.max(requirements.filter(r => r.type === 'functional').length, 3);
    const coreTasks: ProjectTask[] = [];
    
    for (let i = 0; i < coreTaskCount; i++) {
      coreTasks.push({
        id: `task-3-${i + 1}`,
        title: requirements[i]?.description || `Implement Core Feature ${i + 1}`,
        description: `Develop and test ${requirements[i]?.description || `core feature ${i + 1}`}`,
        phase_id: 'phase-3',
        priority: requirements[i]?.priority || 'medium',
        status: 'pending',
        estimated_hours: 4,
        dependencies: i > 0 ? [`task-3-${i}`] : ['task-2-3'],
        assigned_agent: 'DeveloperAgent',
        skills_required: ['coding', 'testing'],
        acceptance_criteria: ['Feature implemented', 'Unit tests added', 'Integration tested'],
      });
    }

    phases.push({
      id: 'phase-3',
      name: 'Core Implementation',
      description: 'Develop all core features and functionality',
      duration_estimate: coreTaskCount * 4,
      dependencies: ['phase-2'],
      tasks: coreTasks,
      deliverables: ['Core features implemented', 'Unit tests passing'],
      risks: [
        {
          id: 'risk-3-1',
          description: 'Feature complexity higher than estimated',
          probability: 'medium',
          impact: 'medium',
          mitigation_strategy: 'Break down complex features into smaller tasks',
          contingency_plan: 'Extend timeline or reduce scope',
        },
      ],
    });

    // Phase 4: Testing & QA
    phases.push({
      id: 'phase-4',
      name: 'Testing & Quality Assurance',
      description: 'Comprehensive testing and quality checks',
      duration_estimate: 4,
      dependencies: ['phase-3'],
      tasks: [
        {
          id: 'task-4-1',
          title: 'Write Integration Tests',
          description: 'Create integration tests for all API endpoints',
          phase_id: 'phase-4',
          priority: 'high',
          status: 'pending',
          estimated_hours: 2,
          dependencies: [],
          assigned_agent: 'QAAgent',
          skills_required: ['testing', 'integration_testing'],
          acceptance_criteria: ['Integration tests written', 'All tests passing'],
        },
        {
          id: 'task-4-2',
          title: 'Security Audit',
          description: 'Scan for vulnerabilities and security issues',
          phase_id: 'phase-4',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: ['task-4-1'],
          assigned_agent: 'SecurityAgent',
          skills_required: ['security', 'owasp'],
          acceptance_criteria: ['Security scan completed', 'Critical issues resolved'],
        },
        {
          id: 'task-4-3',
          title: 'Performance Testing',
          description: 'Test application performance and optimize',
          phase_id: 'phase-4',
          priority: 'medium',
          status: 'pending',
          estimated_hours: 1,
          dependencies: ['task-4-1'],
          assigned_agent: 'DevOpsAgent',
          skills_required: ['performance', 'optimization'],
          acceptance_criteria: ['Performance benchmarks met', 'Load tests passing'],
        },
      ],
      deliverables: ['Test suite', 'Security report', 'Performance report'],
      risks: [],
    });

    // Phase 5: Deployment
    phases.push({
      id: 'phase-5',
      name: 'Deployment & Launch',
      description: 'Deploy to production and verify',
      duration_estimate: 2,
      dependencies: ['phase-4'],
      tasks: [
        {
          id: 'task-5-1',
          title: 'Setup CI/CD Pipeline',
          description: 'Configure automated deployment pipeline',
          phase_id: 'phase-5',
          priority: 'high',
          status: 'pending',
          estimated_hours: 1,
          dependencies: [],
          assigned_agent: 'DevOpsAgent',
          skills_required: ['ci_cd', 'github_actions'],
          acceptance_criteria: ['Pipeline configured', 'Auto-deploy working'],
        },
        {
          id: 'task-5-2',
          title: 'Deploy to Production',
          description: 'Deploy application to Cloudflare Pages',
          phase_id: 'phase-5',
          priority: 'high',
          status: 'pending',
          estimated_hours: 0.5,
          dependencies: ['task-5-1'],
          assigned_agent: 'DevOpsAgent',
          skills_required: ['deployment', 'cloudflare'],
          acceptance_criteria: ['Application deployed', 'Deployment URL active'],
        },
        {
          id: 'task-5-3',
          title: 'Post-Deployment Verification',
          description: 'Verify all features working in production',
          phase_id: 'phase-5',
          priority: 'high',
          status: 'pending',
          estimated_hours: 0.5,
          dependencies: ['task-5-2'],
          assigned_agent: 'QAAgent',
          skills_required: ['testing', 'verification'],
          acceptance_criteria: ['All features working', 'No critical errors'],
        },
      ],
      deliverables: ['Live application', 'Deployment documentation'],
      risks: [
        {
          id: 'risk-5-1',
          description: 'Deployment failures or downtime',
          probability: 'low',
          impact: 'high',
          mitigation_strategy: 'Test deployment in staging first',
          contingency_plan: 'Quick rollback procedure ready',
        },
      ],
    });

    return phases;
  }

  /**
   * Identify project risks
   */
  private identifyRisks(complexity: string, phases: ProjectPhase[]): ProjectRisk[] {
    const risks: ProjectRisk[] = [];

    if (complexity === 'complex' || complexity === 'very_complex') {
      risks.push({
        id: 'risk-overall-1',
        description: 'High complexity may lead to scope creep',
        probability: 'medium',
        impact: 'high',
        mitigation_strategy: 'Clear requirements and regular reviews',
        contingency_plan: 'Prioritize features and defer non-critical ones',
      });
    }

    risks.push({
      id: 'risk-overall-2',
      description: 'Third-party dependencies may have breaking changes',
      probability: 'low',
      impact: 'medium',
      mitigation_strategy: 'Pin dependency versions',
      contingency_plan: 'Maintain update log and test before upgrading',
    });

    return risks;
  }

  /**
   * Define success criteria
   */
  private defineSuccessCriteria(requirements: ProjectRequirement[]): string[] {
    return [
      'All functional requirements implemented and tested',
      'Code quality score > 80% (ESLint, complexity)',
      'Test coverage > 80%',
      'No critical security vulnerabilities',
      'Application deployed and accessible',
      'Documentation complete (README, API docs)',
      ...requirements.filter(r => r.priority === 'high').map(r => r.acceptance_criteria[0]),
    ];
  }

  /**
   * Create project milestones
   */
  private createMilestones(phases: ProjectPhase[]): Array<{
    id: string;
    name: string;
    description: string;
    target_phase: string;
    criteria: string[];
  }> {
    return [
      {
        id: 'milestone-1',
        name: 'Design Complete',
        description: 'All design and planning artifacts completed',
        target_phase: 'phase-1',
        criteria: ['Architecture approved', 'Database schema finalized', 'API spec documented'],
      },
      {
        id: 'milestone-2',
        name: 'MVP Ready',
        description: 'Minimum viable product with core features',
        target_phase: 'phase-3',
        criteria: ['Core features working', 'Basic tests passing', 'Local demo possible'],
      },
      {
        id: 'milestone-3',
        name: 'Production Ready',
        description: 'Application ready for production deployment',
        target_phase: 'phase-4',
        criteria: ['All tests passing', 'Security audit complete', 'Performance acceptable'],
      },
      {
        id: 'milestone-4',
        name: 'Launch',
        description: 'Application deployed and live',
        target_phase: 'phase-5',
        criteria: ['Application deployed', 'No critical issues', 'Documentation published'],
      },
    ];
  }

  /**
   * Determine resource requirements
   */
  private determineResourceRequirements(phases: ProjectPhase[], techStack: TechStackDecision[]): {
    agents_needed: string[];
    external_dependencies: string[];
    api_keys_needed: string[];
  } {
    // Get unique agents from all tasks
    const agents_needed = Array.from(
      new Set(
        phases.flatMap(p => p.tasks.map(t => t.assigned_agent).filter(Boolean))
      )
    ) as string[];

    // Identify external dependencies
    const external_dependencies: string[] = [];
    if (techStack.some(t => t.technology.includes('Stripe'))) {
      external_dependencies.push('Stripe API');
    }
    if (techStack.some(t => t.technology.includes('PayPal'))) {
      external_dependencies.push('PayPal API');
    }

    // Identify API keys needed
    const api_keys_needed: string[] = ['GEMINI_API_KEY'];
    if (external_dependencies.includes('Stripe API')) {
      api_keys_needed.push('STRIPE_API_KEY', 'STRIPE_PUBLISHABLE_KEY');
    }

    return {
      agents_needed,
      external_dependencies,
      api_keys_needed,
    };
  }

  /**
   * Categorize requirements by type
   */
  private categorizeRequirements(requirements: ProjectRequirement[]): {
    functional: ProjectRequirement[];
    non_functional: ProjectRequirement[];
    technical: ProjectRequirement[];
    business: ProjectRequirement[];
  } {
    return {
      functional: requirements.filter(r => r.type === 'functional'),
      non_functional: requirements.filter(r => r.type === 'non-functional'),
      technical: requirements.filter(r => r.type === 'technical'),
      business: requirements.filter(r => r.type === 'business'),
    };
  }

  /**
   * Generate project description
   */
  private generateProjectDescription(userGoal: string, context?: any): string {
    const projectType = this.detectProjectType(userGoal);
    return `A ${projectType} that ${userGoal.toLowerCase()}. ${
      context?.features
        ? `Key features include: ${context.features.join(', ')}.`
        : ''
    }`;
  }

  /**
   * Detect project type from user goal
   */
  private detectProjectType(userGoal: string): string {
    const types: Record<string, string[]> = {
      'web application': ['web app', 'website', 'web application'],
      'REST API': ['api', 'rest api', 'backend', 'server'],
      'mobile app': ['mobile', 'ios', 'android', 'react native'],
      'dashboard': ['dashboard', 'admin panel', 'analytics'],
      'e-commerce': ['shop', 'e-commerce', 'store', 'marketplace'],
      'todo app': ['todo', 'task manager', 'task list'],
      'chat app': ['chat', 'messaging', 'real-time communication'],
    };

    const goal_lower = userGoal.toLowerCase();
    for (const [type, keywords] of Object.entries(types)) {
      if (keywords.some(k => goal_lower.includes(k))) {
        return type;
      }
    }

    return 'application';
  }

  /**
   * Convert plan to TodoWrite format
   */
  convertPlanToTodos(plan: ComprehensivePlan): Array<{
    id: string;
    content: string;
    status: 'pending' | 'in_progress' | 'completed';
    priority: 'high' | 'medium' | 'low';
  }> {
    const todos: Array<{
      id: string;
      content: string;
      status: 'pending' | 'in_progress' | 'completed';
      priority: 'high' | 'medium' | 'low';
    }> = [];

    for (const phase of plan.phases) {
      // Add phase as todo
      todos.push({
        id: phase.id,
        content: `${phase.name}: ${phase.description}`,
        status: 'pending',
        priority: 'high',
      });

      // Add tasks as sub-todos
      for (const task of phase.tasks) {
        todos.push({
          id: task.id,
          content: `  └─ ${task.title} (${task.estimated_hours}h)`,
          status: task.status,
          priority: task.priority,
        });
      }
    }

    return todos;
  }
}

export default StrategicPlanningEngine;
