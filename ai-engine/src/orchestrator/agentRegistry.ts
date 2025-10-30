import { AgentType, logger } from '@axiom/shared-layer';
import { BaseAgent } from '../agents/baseAgent';
import { StrategistAgent } from '../agents/strategistAgent';
import { DeveloperAgent } from '../agents/developerAgent';
import { QAAgent } from '../agents/qaAgent';
import { SecurityAgent } from '../agents/securityAgent';
import { DevOpsAgent } from '../agents/devopsAgent';
import { UIAgent } from '../agents/uiAgent';
import { DebuggingAgent } from '../agents/debuggingAgent';
import { CoordinatorAgent } from '../agents/coordinatorAgent';

export class AgentRegistry {
  private agents: Map<AgentType, BaseAgent>;

  constructor() {
    this.agents = new Map();
    this.registerAgents();
  }

  private registerAgents(): void {
    this.register(new StrategistAgent());
    this.register(new DeveloperAgent());
    this.register(new QAAgent());
    this.register(new SecurityAgent());
    this.register(new DevOpsAgent());
    this.register(new UIAgent());
    this.register(new DebuggingAgent());
    this.register(new CoordinatorAgent());

    logger.info('Agent registry initialized', { 
      agentCount: this.agents.size,
      agents: Array.from(this.agents.keys()),
    });
  }

  private register(agent: BaseAgent): void {
    this.agents.set(agent.getType(), agent);
  }

  public getAgent(type: AgentType): BaseAgent | undefined {
    return this.agents.get(type);
  }

  public getAllAgents(): BaseAgent[] {
    return Array.from(this.agents.values());
  }

  public getAgentTypes(): AgentType[] {
    return Array.from(this.agents.keys());
  }

  public hasAgent(type: AgentType): boolean {
    return this.agents.has(type);
  }
}

// Singleton instance
export const agentRegistry = new AgentRegistry();
