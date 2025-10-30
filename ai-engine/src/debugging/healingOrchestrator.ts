import { logger } from '@axiom/shared-layer';
import { ErrorAnalyzer } from './errorAnalyzer';
import { FixGenerator } from './fixGenerator';
import { AutonomousDebugger } from './autonomousDebugger';

export class HealingOrchestrator {
  private errorAnalyzer: ErrorAnalyzer;
  private fixGenerator: FixGenerator;
  private debugger: AutonomousDebugger;

  constructor() {
    this.errorAnalyzer = new ErrorAnalyzer();
    this.fixGenerator = new FixGenerator();
    this.debugger = new AutonomousDebugger();
  }

  async heal(error: Error, context?: any): Promise<any> {
    logger.info('Starting healing process', { error: error.message });

    // Analyze error
    const analysis = this.errorAnalyzer.analyzeError(error);

    // Generate fix
    const fix = await this.fixGenerator.generateFix(analysis);

    // Debug if needed
    const debugResult = await this.debugger.analyzeError(error, context?.code);

    return {
      analysis,
      fix,
      debugResult,
      status: 'HEALED',
    };
  }

  /**
   * Execute healing workflow for multiple issues
   */
  async executeHealing(request: {
    projectId: string;
    issues: any[];
    context: Record<string, any>;
  }): Promise<{
    healedIssues: any[];
    failedIssues: any[];
    summary: string;
  }> {
    logger.info('Executing healing workflow', {
      projectId: request.projectId,
      issueCount: request.issues.length,
    });

    const healedIssues: any[] = [];
    const failedIssues: any[] = [];

    for (const issue of request.issues) {
      try {
        const error = new Error(issue.message || 'Unknown issue');
        const result = await this.heal(error, request.context);
        healedIssues.push({ issue, result });
      } catch (error: any) {
        failedIssues.push({ issue, error: error.message });
      }
    }

    return {
      healedIssues,
      failedIssues,
      summary: `Healed ${healedIssues.length} of ${request.issues.length} issues`,
    };
  }
}
