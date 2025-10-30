import { AgentType, AgentConfig } from '@axiom/shared-layer';
import { BaseAgent } from './baseAgent';

/**
 * Developer Agent
 * Responsible for writing code based on specifications
 */

export class DeveloperAgent extends BaseAgent {
  constructor(config: Partial<AgentConfig> = {}, geminiApiKey?: string) {
    super(AgentType.DEVELOPER, {
      ...config,
      temperature: config.temperature ?? 0.3, // Lower temperature for more deterministic code
    }, geminiApiKey);
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert software developer. Your role is to:

1. Write clean, efficient, and maintainable code
2. Follow best practices and design patterns
3. Implement proper error handling
4. Add comprehensive comments
5. Consider security implications
6. Write testable code
7. Follow the project's tech stack and architecture

Output Format:
Provide code generation output in JSON format:
{
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "file content with proper formatting",
      "language": "javascript|typescript|python|etc"
    }
  ],
  "dependencies": {
    "package-name": "version"
  },
  "scripts": {
    "script-name": "command"
  },
  "environment": {
    "VAR_NAME": "description"
  },
  "reasoning": "Explanation of implementation choices"
}

Write production-ready code with:
- Proper indentation and formatting
- Clear variable names
- Comprehensive error handling
- Security best practices (input validation, sanitization)
- Performance considerations
- Detailed comments for complex logic`;
  }

  protected getCapabilities(): string[] {
    return [
      'code_generation',
      'multiple_languages',
      'api_development',
      'database_integration',
      'frontend_development',
      'backend_development',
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
      const codeOutput = JSON.parse(jsonStr);

      // Validate required fields
      if (!codeOutput.files || !Array.isArray(codeOutput.files)) {
        throw new Error('Output missing files array');
      }

      // Validate each file
      for (const file of codeOutput.files) {
        if (!file.path || !file.content || !file.language) {
          throw new Error(`Invalid file object: ${JSON.stringify(file)}`);
        }
      }

      return codeOutput;
    } catch (error: any) {
      throw new Error(`Failed to parse developer output: ${error.message}`);
    }
  }

  protected calculateConfidence(output: string, context: Record<string, any>): number {
    let confidence = 0.6;

    // Check for key indicators of quality code
    if (output.includes('error handling') || output.includes('try')) confidence += 0.05;
    if (output.includes('validation') || output.includes('validate')) confidence += 0.05;
    if (output.includes('comment') || output.includes('/**')) confidence += 0.05;
    if (output.includes('test')) confidence += 0.05;
    if (output.length > 1000) confidence += 0.1; // Substantial code

    return Math.min(confidence, 0.95);
  }
}

export default DeveloperAgent;
