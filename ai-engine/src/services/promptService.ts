import { logger, AgentType } from '@axiom/shared-layer';

export class PromptService {
  buildAgentPrompt(agentType: AgentType, task: string, context?: any): string {
    const basePrompt = `You are a ${agentType} agent. Your task: ${task}`;
    if (context) {
      return `${basePrompt}\n\nContext: ${JSON.stringify(context, null, 2)}`;
    }
    return basePrompt;
  }

  buildAPBPrompt(phase: string, projectDescription: string): string {
    return `APB Phase: ${phase}\n\nProject: ${projectDescription}\n\nProvide detailed output for this phase.`;
  }
}
