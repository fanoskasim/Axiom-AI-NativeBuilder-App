import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';
import { BaseAgent } from '../agents/baseAgent';

export interface AgentMetadata {
  type: AgentType;
  name: string;
  description: string;
  version: string;
  capabilities: string[];
  resourceIntensity: 'low' | 'medium' | 'high' | 'very-high';
  averageExecutionTimeMs: number;
  maxConcurrency: number;
  costPerExecution: number; // in credits/tokens
}

export interface AgentHealth {
  type: AgentType;
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastCheckTime: Date;
  successRate: number;
  averageLatency: number;
  activeInstances: number;
  totalExecutions: number;
  failedExecutions: number;
}

/**
 * AgentRegistry manages agent lifecycle, metadata, and discovery
 * Features:
 * - Agent registration and metadata management
 * - Dynamic agent instantiation
 * - Capability querying
 * - Health monitoring
 * - Version management
 * - Performance metrics
 */
export class AgentRegistry {
  private agents: Map<AgentType, AgentMetadata>;
  private healthStatus: Map<AgentType, AgentHealth>;
  private activeInstances: Map<AgentType, BaseAgent[]>;
  private executionStats: Map<
    AgentType,
    {
      totalExecutions: number;
      failedExecutions: number;
      totalExecutionTimeMs: number;
    }
  >;

  constructor() {
    this.agents = new Map();
    this.healthStatus = new Map();
    this.activeInstances = new Map();
    this.executionStats = new Map();

    this.registerAllAgents();
    logger.info('AgentRegistry initialized');
  }

  /**
   * Register all available agents
   */
  private registerAllAgents(): void {
    // Strategist Agent
    this.registerAgent({
      type: AgentType.STRATEGIST,
      name: 'Strategist Agent',
      description:
        'Expert software architect specializing in system design, architecture patterns, and technology selection',
      version: '1.0.0',
      capabilities: [
        'architecture_design',
        'tech_stack_selection',
        'database_schema_design',
        'api_contract_generation',
        'microservices_decomposition',
        'scalability_planning',
        'security_architecture',
      ],
      resourceIntensity: 'high',
      averageExecutionTimeMs: 30000, // 30 seconds
      maxConcurrency: 2,
      costPerExecution: 1000, // tokens
    });

    // Developer Agent
    this.registerAgent({
      type: AgentType.DEVELOPER,
      name: 'Developer Agent',
      description: 'Expert software engineer specializing in code generation, implementation, and best practices',
      version: '1.0.0',
      capabilities: [
        'code_generation',
        'api_implementation',
        'database_queries',
        'error_handling',
        'code_documentation',
        'refactoring',
        'code_review',
        'dependency_management',
      ],
      resourceIntensity: 'medium',
      averageExecutionTimeMs: 20000, // 20 seconds
      maxConcurrency: 5,
      costPerExecution: 800,
    });

    // QA Agent
    this.registerAgent({
      type: AgentType.QA,
      name: 'QA Agent',
      description: 'Expert quality assurance engineer specializing in comprehensive testing and validation',
      version: '1.0.0',
      capabilities: [
        'unit_test_generation',
        'integration_test_generation',
        'e2e_test_generation',
        'test_execution',
        'coverage_analysis',
        'mutation_testing',
        'performance_testing',
        'test_data_generation',
      ],
      resourceIntensity: 'medium',
      averageExecutionTimeMs: 25000, // 25 seconds
      maxConcurrency: 4,
      costPerExecution: 700,
    });

    // Security Agent
    this.registerAgent({
      type: AgentType.SECURITY,
      name: 'Security Agent',
      description: 'Expert security specialist focusing on OWASP Top 10 vulnerabilities and security best practices',
      version: '1.0.0',
      capabilities: [
        'vulnerability_scanning',
        'owasp_top_10_analysis',
        'dependency_vulnerability_check',
        'secret_detection',
        'authentication_review',
        'authorization_review',
        'injection_detection',
        'xss_detection',
        'security_remediation',
      ],
      resourceIntensity: 'high',
      averageExecutionTimeMs: 35000, // 35 seconds
      maxConcurrency: 3,
      costPerExecution: 900,
    });

    // DevOps Agent
    this.registerAgent({
      type: AgentType.DEVOPS,
      name: 'DevOps Agent',
      description: 'Expert DevOps engineer specializing in infrastructure, CI/CD, and deployment automation',
      version: '1.0.0',
      capabilities: [
        'dockerfile_generation',
        'kubernetes_manifests',
        'ci_cd_pipeline_generation',
        'infrastructure_as_code',
        'environment_configuration',
        'monitoring_setup',
        'logging_configuration',
        'deployment_strategy',
        'scaling_configuration',
      ],
      resourceIntensity: 'medium',
      averageExecutionTimeMs: 22000, // 22 seconds
      maxConcurrency: 3,
      costPerExecution: 750,
    });

    // UI Agent
    this.registerAgent({
      type: AgentType.UI,
      name: 'UI Agent',
      description: 'Expert frontend developer specializing in React, UX design, and accessibility',
      version: '1.0.0',
      capabilities: [
        'react_component_generation',
        'responsive_design',
        'accessibility_wcag',
        'state_management',
        'form_validation',
        'css_styling',
        'design_system_implementation',
        'animation',
        'seo_optimization',
      ],
      resourceIntensity: 'medium',
      averageExecutionTimeMs: 18000, // 18 seconds
      maxConcurrency: 4,
      costPerExecution: 650,
    });

    // Debugging Agent
    this.registerAgent({
      type: AgentType.DEBUGGING,
      name: 'Debugging Agent',
      description: 'Expert debugging specialist focusing on error analysis, root cause identification, and patching',
      version: '1.0.0',
      capabilities: [
        'error_analysis',
        'stack_trace_parsing',
        'root_cause_identification',
        'patch_generation',
        'fix_verification',
        'regression_prevention',
        'log_analysis',
        'performance_profiling',
      ],
      resourceIntensity: 'very-high',
      averageExecutionTimeMs: 40000, // 40 seconds
      maxConcurrency: 2,
      costPerExecution: 1200,
    });

    // Coordinator Agent
    this.registerAgent({
      type: AgentType.COORDINATOR,
      name: 'Coordinator Agent',
      description: 'Expert project coordinator managing task orchestration, dependencies, and conflict resolution',
      version: '1.0.0',
      capabilities: [
        'task_decomposition',
        'dependency_management',
        'agent_assignment',
        'conflict_detection',
        'conflict_resolution',
        'progress_monitoring',
        'timeline_generation',
        'resource_optimization',
      ],
      resourceIntensity: 'high',
      averageExecutionTimeMs: 28000, // 28 seconds
      maxConcurrency: 1,
      costPerExecution: 950,
    });

    logger.info('All agents registered', { count: this.agents.size });
  }

  /**
   * Register an agent with metadata
   */
  registerAgent(metadata: AgentMetadata): void {
    this.agents.set(metadata.type, metadata);
    this.activeInstances.set(metadata.type, []);
    this.executionStats.set(metadata.type, {
      totalExecutions: 0,
      failedExecutions: 0,
      totalExecutionTimeMs: 0,
    });

    // Initialize health status
    this.healthStatus.set(metadata.type, {
      type: metadata.type,
      status: 'healthy',
      lastCheckTime: new Date(),
      successRate: 100,
      averageLatency: metadata.averageExecutionTimeMs,
      activeInstances: 0,
      totalExecutions: 0,
      failedExecutions: 0,
    });

    logger.info('Agent registered', {
      type: metadata.type,
      name: metadata.name,
      version: metadata.version,
    });
  }

  /**
   * Get agent metadata
   */
  getAgent(type: AgentType): AgentMetadata | null {
    return this.agents.get(type) || null;
  }

  /**
   * Get all registered agents
   */
  getAllAgents(): AgentMetadata[] {
    return Array.from(this.agents.values());
  }

  /**
   * Get agents by capability
   */
  getAgentsByCapability(capability: string): AgentMetadata[] {
    return Array.from(this.agents.values()).filter((agent) =>
      agent.capabilities.includes(capability)
    );
  }

  /**
   * Get agent health status
   */
  getAgentHealth(type: AgentType): AgentHealth | null {
    return this.healthStatus.get(type) || null;
  }

  /**
   * Get all agent health statuses
   */
  getAllAgentHealth(): AgentHealth[] {
    return Array.from(this.healthStatus.values());
  }

  /**
   * Update agent health status
   */
  updateAgentHealth(type: AgentType, status: Partial<AgentHealth>): void {
    const current = this.healthStatus.get(type);
    if (!current) {
      return;
    }

    this.healthStatus.set(type, {
      ...current,
      ...status,
      lastCheckTime: new Date(),
    });
  }

  /**
   * Record agent execution
   */
  recordExecution(type: AgentType, success: boolean, executionTimeMs: number): void {
    const stats = this.executionStats.get(type);
    if (!stats) {
      return;
    }

    stats.totalExecutions++;
    stats.totalExecutionTimeMs += executionTimeMs;
    if (!success) {
      stats.failedExecutions++;
    }

    // Update health status
    const health = this.healthStatus.get(type);
    if (health) {
      health.totalExecutions = stats.totalExecutions;
      health.failedExecutions = stats.failedExecutions;
      health.successRate = ((stats.totalExecutions - stats.failedExecutions) / stats.totalExecutions) * 100;
      health.averageLatency = stats.totalExecutionTimeMs / stats.totalExecutions;

      // Update health status based on success rate
      if (health.successRate >= 95) {
        health.status = 'healthy';
      } else if (health.successRate >= 80) {
        health.status = 'degraded';
      } else {
        health.status = 'unhealthy';
      }

      this.healthStatus.set(type, health);
    }

    logger.debug('Agent execution recorded', {
      type,
      success,
      executionTimeMs,
      successRate: health?.successRate,
    });
  }

  /**
   * Check if agent is available (not at max concurrency)
   */
  isAgentAvailable(type: AgentType): boolean {
    const metadata = this.agents.get(type);
    const instances = this.activeInstances.get(type);

    if (!metadata || !instances) {
      return false;
    }

    return instances.length < metadata.maxConcurrency;
  }

  /**
   * Register active agent instance
   */
  registerActiveInstance(type: AgentType, instance: BaseAgent): void {
    const instances = this.activeInstances.get(type);
    if (instances) {
      instances.push(instance);

      const health = this.healthStatus.get(type);
      if (health) {
        health.activeInstances = instances.length;
      }
    }
  }

  /**
   * Unregister active agent instance
   */
  unregisterActiveInstance(type: AgentType, instance: BaseAgent): void {
    const instances = this.activeInstances.get(type);
    if (instances) {
      const index = instances.indexOf(instance);
      if (index > -1) {
        instances.splice(index, 1);

        const health = this.healthStatus.get(type);
        if (health) {
          health.activeInstances = instances.length;
        }
      }
    }
  }

  /**
   * Get execution statistics
   */
  getExecutionStats(type: AgentType): {
    totalExecutions: number;
    failedExecutions: number;
    averageExecutionTimeMs: number;
    successRate: number;
  } | null {
    const stats = this.executionStats.get(type);
    if (!stats || stats.totalExecutions === 0) {
      return null;
    }

    return {
      totalExecutions: stats.totalExecutions,
      failedExecutions: stats.failedExecutions,
      averageExecutionTimeMs: stats.totalExecutionTimeMs / stats.totalExecutions,
      successRate: ((stats.totalExecutions - stats.failedExecutions) / stats.totalExecutions) * 100,
    };
  }

  /**
   * Get all execution statistics
   */
  getAllExecutionStats(): Map<
    AgentType,
    {
      totalExecutions: number;
      failedExecutions: number;
      averageExecutionTimeMs: number;
      successRate: number;
    }
  > {
    const allStats = new Map();

    for (const type of this.agents.keys()) {
      const stats = this.getExecutionStats(type);
      if (stats) {
        allStats.set(type, stats);
      }
    }

    return allStats;
  }

  /**
   * Find best agent for a task based on capabilities and availability
   */
  findBestAgent(requiredCapabilities: string[]): AgentType | null {
    let bestAgent: AgentMetadata | null = null;
    let bestScore = 0;

    for (const agent of this.agents.values()) {
      // Check if agent has all required capabilities
      const hasAllCapabilities = requiredCapabilities.every((cap) =>
        agent.capabilities.includes(cap)
      );

      if (!hasAllCapabilities) {
        continue;
      }

      // Calculate score based on:
      // 1. Availability (higher is better)
      // 2. Success rate (higher is better)
      // 3. Average execution time (lower is better)
      const health = this.healthStatus.get(agent.type);
      if (!health) {
        continue;
      }

      const availabilityScore = this.isAgentAvailable(agent.type) ? 1 : 0.5;
      const successRateScore = health.successRate / 100;
      const executionTimeScore = 1 - health.averageLatency / 60000; // Normalize to 1 minute

      const score = availabilityScore * 0.4 + successRateScore * 0.4 + executionTimeScore * 0.2;

      if (score > bestScore) {
        bestScore = score;
        bestAgent = agent;
      }
    }

    return bestAgent?.type || null;
  }

  /**
   * Get registry summary
   */
  getSummary(): {
    totalAgents: number;
    healthyAgents: number;
    degradedAgents: number;
    unhealthyAgents: number;
    totalExecutions: number;
    totalFailures: number;
    overallSuccessRate: number;
  } {
    const healthStatuses = Array.from(this.healthStatus.values());
    const allStats = Array.from(this.executionStats.values());

    const totalExecutions = allStats.reduce((sum, stats) => sum + stats.totalExecutions, 0);
    const totalFailures = allStats.reduce((sum, stats) => sum + stats.failedExecutions, 0);

    return {
      totalAgents: this.agents.size,
      healthyAgents: healthStatuses.filter((h) => h.status === 'healthy').length,
      degradedAgents: healthStatuses.filter((h) => h.status === 'degraded').length,
      unhealthyAgents: healthStatuses.filter((h) => h.status === 'unhealthy').length,
      totalExecutions,
      totalFailures,
      overallSuccessRate: totalExecutions > 0 ? ((totalExecutions - totalFailures) / totalExecutions) * 100 : 100,
    };
  }
}

// Singleton instance
export const agentRegistry = new AgentRegistry();
