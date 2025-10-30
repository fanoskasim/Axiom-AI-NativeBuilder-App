import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface Task {
  id: string;
  agentType: AgentType;
  description: string;
  priority: number;
  dependencies: string[];
  estimatedDuration: number;
  context: Record<string, any>;
}

export interface Conflict {
  type: 'file_modification' | 'architectural_decision' | 'dependency' | 'priority';
  description: string;
  involvedAgents: AgentType[];
  resolution: string;
}

export interface CoordinationPlan {
  tasks: Task[];
  timeline: {
    phase: string;
    tasks: string[];
    duration: number;
  }[];
  conflicts: Conflict[];
  resourceAllocation: {
    agentType: AgentType;
    concurrentTasks: number;
  }[];
  criticalPath: string[];
  recommendations: string[];
}

/**
 * Coordinator Agent - Expert Project Coordinator
 * 
 * Capabilities:
 * - Task decomposition from goals
 * - Agent assignment based on capabilities
 * - Dependency management
 * - Conflict detection and resolution
 * - Timeline generation
 * - Resource optimization
 */
export class CoordinatorAgent extends BaseAgent {
  constructor(geminiApiKey?: string) {
    super(
      AgentType.COORDINATOR,
      {
        temperature: 0.5,
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are a project coordinator managing a team of AI agents.

Your responsibilities:
1. Decompose complex goals into agent tasks
2. Identify task dependencies (must run before/after)
3. Assign tasks to most suitable agents based on capabilities
4. Detect conflicts (e.g., two agents modifying same file)
5. Propose conflict resolution strategies
6. Generate execution timeline
7. Optimize for parallel execution
8. Monitor progress and replan if needed

Available Agents:
- Strategist: Architecture design, tech stack selection
- Developer: Code generation, implementation
- QA: Test generation, quality assurance
- Security: Vulnerability scanning, security review
- DevOps: Infrastructure, CI/CD, deployment
- UI: Frontend components, UX design
- Debugging: Error analysis, fix generation
- Coordinator: Task orchestration (you)

Output Format:
\`\`\`json
{
  "tasks": [
    {
      "id": "task-1",
      "agentType": "strategist",
      "description": "Design system architecture",
      "priority": 10,
      "dependencies": [],
      "estimatedDuration": 30,
      "context": {}
    }
  ],
  "timeline": [
    {
      "phase": "Planning",
      "tasks": ["task-1"],
      "duration": 30
    }
  ],
  "conflicts": [
    {
      "type": "file_modification",
      "description": "Developer and QA both modifying same test file",
      "involvedAgents": ["developer", "qa"],
      "resolution": "Developer writes code first, then QA adds tests"
    }
  ],
  "criticalPath": ["task-1", "task-3", "task-7"],
  "recommendations": ["Run tasks 2,4,5 in parallel for faster completion"]
}
\`\`\``;
  }

  protected getCapabilities(): string[] {
    return [
      'task_decomposition',
      'dependency_management',
      'agent_assignment',
      'conflict_detection',
      'conflict_resolution',
      'progress_monitoring',
      'timeline_generation',
      'resource_optimization',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<CoordinationPlan> {
    const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch) {
      const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
      if (!objectMatch) throw new Error('No valid JSON found');
      return JSON.parse(objectMatch[0]);
    }
    return JSON.parse(jsonMatch[1]);
  }

  protected async validate(output: CoordinationPlan): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    if (!output.tasks || output.tasks.length === 0) {
      errors.push('No tasks generated');
    }

    // Validate dependencies exist
    const taskIds = new Set(output.tasks.map((t) => t.id));
    output.tasks.forEach((task) => {
      task.dependencies.forEach((depId) => {
        if (!taskIds.has(depId)) {
          errors.push(`Task ${task.id} has invalid dependency: ${depId}`);
        }
      });
    });

    return { valid: errors.length === 0, errors };
  }

  async coordinateProject(goal: string, constraints?: Record<string, any>): Promise<CoordinationPlan> {
    const prompt = `Coordinate the following project:

Goal: ${goal}

${constraints ? `Constraints: ${JSON.stringify(constraints)}` : ''}

Create a comprehensive plan with:
1. All necessary tasks decomposed from the goal
2. Optimal agent assignment
3. Clear dependencies
4. Timeline with phases
5. Conflict detection and resolution
6. Critical path identification`;

    const result = await this.execute(prompt, { goal, constraints });
    return result.output as CoordinationPlan;
  }
}
