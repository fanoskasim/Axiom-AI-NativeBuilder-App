import { logger } from '@axiom/shared-layer';
import { DebuggingAgent } from '../agents/debuggingAgent';

export class AutonomousDebugger {
  private debugAgent: DebuggingAgent;

  constructor() {
    this.debugAgent = new DebuggingAgent();
  }

  async analyzeError(error: Error, codeContext?: string): Promise<any> {
    logger.info('Analyzing error', { error: error.message });

    const prompt = `Analyze this error:
Error: ${error.message}
Stack: ${error.stack || 'N/A'}
Code Context: ${codeContext || 'N/A'}`;

    const result = await this.debugAgent.execute(prompt, {
      errorMessage: error.message,
      errorStack: error.stack || '',
      codeContext: codeContext || '',
    });

    return {
      analysis: result.output,
      suggestedFixes: this.extractFixes(result.output),
    };
  }

  private extractFixes(output: string): string[] {
    return ['Fix 1', 'Fix 2'];
  }

  /**
   * Analyze and fix errors automatically
   */
  async analyzeAndFix(error: Error, codeContext?: string): Promise<{
    analysis: any;
    fixes: string[];
    fixedCode?: string;
  }> {
    const analysis = await this.analyzeError(error, codeContext);
    
    return {
      analysis: analysis.analysis,
      fixes: analysis.suggestedFixes,
      fixedCode: undefined, // Would implement actual code fixing here
    };
  }
}
