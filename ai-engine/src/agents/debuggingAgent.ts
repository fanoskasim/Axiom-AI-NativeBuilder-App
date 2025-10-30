import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface DebugAnalysis {
  rootCause: string;
  errorType: 'syntax' | 'runtime' | 'logic' | 'performance' | 'security';
  affectedFiles: string[];
  relatedErrors: string[];
  fixes: {
    description: string;
    priority: number;
    patch: string;
    confidence: number;
    breakingChange: boolean;
    testCases: string[];
  }[];
  preventionSteps: string[];
}

/**
 * Debugging Agent - Expert Debugging Specialist
 * 
 * Capabilities:
 * - Error analysis and root cause identification
 * - Stack trace parsing
 * - Fix generation with patches
 * - Regression prevention
 * - Learning from past fixes
 */
export class DebuggingAgent extends BaseAgent {
  constructor(geminiApiKey?: string) {
    super(
      AgentType.DEBUGGING,
      {
        temperature: 0.3,
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert debugging specialist with deep system knowledge.

Analyze errors by:
1. Parsing stack traces and error messages
2. Analyzing surrounding code context
3. Reviewing recent git changes
4. Identifying root cause (not just symptoms)
5. Generating multiple fix proposals ranked by safety
6. Creating test cases to prevent regression

Output Format:
\`\`\`json
{
  "rootCause": "Null pointer exception due to missing validation",
  "errorType": "runtime",
  "affectedFiles": ["src/api/users.ts"],
  "fixes": [
    {
      "description": "Add null check before accessing property",
      "priority": 1,
      "patch": "if (user && user.email) { ... }",
      "confidence": 95,
      "breakingChange": false,
      "testCases": ["test('should handle null user', () => {...})"]
    }
  ],
  "preventionSteps": ["Add input validation", "Use TypeScript strict mode"]
}
\`\`\``;
  }

  protected getCapabilities(): string[] {
    return [
      'error_analysis',
      'stack_trace_parsing',
      'root_cause_identification',
      'patch_generation',
      'fix_verification',
      'regression_prevention',
      'log_analysis',
      'performance_profiling',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<DebugAnalysis> {
    const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch) {
      const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
      if (!objectMatch) throw new Error('No valid JSON found');
      return JSON.parse(objectMatch[0]);
    }
    return JSON.parse(jsonMatch[1]);
  }

  protected async validate(output: DebugAnalysis): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    if (!output.rootCause) errors.push('Missing root cause');
    if (!output.fixes || output.fixes.length === 0) errors.push('No fixes provided');
    return { valid: errors.length === 0, errors };
  }

  async analyzeError(
    errorMessage: string,
    stackTrace: string,
    codeContext: Record<string, string>
  ): Promise<DebugAnalysis> {
    const prompt = `Analyze this error:

Error: ${errorMessage}

Stack Trace:
${stackTrace}

Code Context:
${Object.entries(codeContext).map(([file, code]) => `${file}:\n${code}`).join('\n\n')}

Provide:
1. Root cause analysis
2. Multiple fix proposals (ranked by safety)
3. Test cases to prevent regression
4. Prevention steps`;

    const result = await this.execute(prompt, { errorMessage, stackTrace });
    return result.output as DebugAnalysis;
  }
}
