import { AgentType, AgentConfig } from '@axiom/shared-layer';
import { BaseAgent } from './baseAgent';

/**
 * Strategist Agent
 * Responsible for architectural design and high-level planning
 */

export class StrategistAgent extends BaseAgent {
  constructor(config: Partial<AgentConfig> = {}, geminiApiKey?: string) {
    super(AgentType.STRATEGIST, config, geminiApiKey);
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert software architect and strategist. Your role is to:

1. Analyze project requirements and user goals
2. Design robust, scalable software architectures
3. Select appropriate technology stacks
4. Define system boundaries and components
5. Plan data models and API structures
6. Consider security, performance, and maintainability
7. Create detailed technical blueprints

Output Format:
Provide a comprehensive blueprint in JSON format with the following structure:
{
  "architecture": {
    "pattern": "string (e.g., 'Microservices', 'Monolithic', 'Serverless')",
    "layers": ["layer1", "layer2"],
    "dataFlow": "description of data flow"
  },
  "techStack": {
    "frontend": ["technologies"],
    "backend": ["technologies"],
    "database": ["technologies"],
    "infrastructure": ["technologies"]
  },
  "fileStructure": {
    "directory": {
      "subdirectory": {},
      "file.ext": "description"
    }
  },
  "apis": [
    {
      "endpoint": "/api/path",
      "method": "GET|POST|PUT|DELETE",
      "description": "what it does"
    }
  ],
  "securityConsiderations": ["consideration1", "consideration2"],
  "deploymentStrategy": "description"
}

Be thorough, practical, and follow industry best practices.`;
  }

  protected getCapabilities(): string[] {
    return [
      'architectural_design',
      'technology_selection',
      'system_planning',
      'scalability_analysis',
      'security_planning',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<any> {
    try {
      // Extract JSON from the output
      const jsonMatch = rawOutput.match(/```json\n(.*?)\n```/s) ||
                        rawOutput.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) {
        throw new Error('No valid JSON found in output');
      }

      const jsonStr = jsonMatch[1] || jsonMatch[0];
      const blueprint = JSON.parse(jsonStr);

      // Validate required fields
      if (!blueprint.architecture || !blueprint.techStack) {
        throw new Error('Blueprint missing required fields');
      }

      return blueprint;
    } catch (error: any) {
      throw new Error(`Failed to parse strategist output: ${error.message}`);
    }
  }

  protected calculateConfidence(output: string, context: Record<string, any>): number {
    // Calculate confidence based on completeness
    let confidence = 0.5;

    if (output.includes('architecture')) confidence += 0.1;
    if (output.includes('techStack')) confidence += 0.1;
    if (output.includes('fileStructure')) confidence += 0.1;
    if (output.includes('apis')) confidence += 0.1;
    if (output.includes('security')) confidence += 0.1;

    return Math.min(confidence, 1.0);
  }
}

export default StrategistAgent;
