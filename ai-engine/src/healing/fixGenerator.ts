import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType, AgentStatus } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../memory/MemoryService';

/**
 * Fix Strategy
 */
export enum FixStrategy {
  DIRECT = 'direct', // Direct code modification
  REFACTOR = 'refactor', // Refactor code structure
  ADD_CHECKS = 'add_checks', // Add validation/null checks
  CONFIGURATION = 'configuration', // Fix configuration
  DEPENDENCY = 'dependency', // Update dependencies
  WORKAROUND = 'workaround', // Temporary workaround
}

/**
 * Code Change
 */
export interface CodeChange {
  file: string;
  originalCode: string;
  fixedCode: string;
  explanation: string;
  lineStart?: number;
  lineEnd?: number;
}

/**
 * Generated Fix
 */
export interface GeneratedFix {
  approach: string;
  strategy: FixStrategy;
  changes: CodeChange[];
  agentType: AgentType;
  confidence: number;
  estimatedImpact: 'low' | 'medium' | 'high';
  risks: string[];
  testStrategy: string;
  rollbackPlan: string;
}

/**
 * Fix Generation Context
 */
export interface FixGenerationContext {
  issue: any; // HealingIssue from healingOrchestrator
  analysis: string;
  similarFixes?: Array<{
    fix: string;
    success: boolean;
  }>;
  codeContext?: string;
}

/**
 * FixGenerator
 * 
 * Generates automated fixes for detected issues.
 * Uses multiple strategies and agents to create safe, effective fixes.
 * 
 * Capabilities:
 * - Multiple fix strategies (direct, refactor, checks, config, etc.)
 * - Agent-based fix generation
 * - Pattern-based fixes from history
 * - Confidence scoring
 * - Risk assessment
 * - Test strategy generation
 * - Rollback planning
 * 
 * Fix Generation Process:
 * 1. Analyze issue and select appropriate agent
 * 2. Query similar fixes from memory
 * 3. Generate fix using selected strategy
 * 4. Validate fix safety and correctness
 * 5. Calculate confidence score
 * 6. Assess risks
 * 7. Generate test strategy
 * 8. Create rollback plan
 * 
 * Safety Measures:
 * - Confidence thresholds
 * - Risk assessment
 * - Test requirements
 * - Rollback plans
 * - Manual approval for low confidence
 */
export class FixGenerator {
  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService
  ) {
    logger.info('FixGenerator initialized');
  }

  /**
   * Generate fix for an issue
   */
  async generateFix(context: FixGenerationContext): Promise<GeneratedFix | null> {
    const { issue, analysis } = context;

    logger.info('Generating fix', {
      issueId: issue.id,
      issueType: issue.type,
      priority: issue.priority,
    });

    try {
      // Step 1: Select appropriate agent
      const agentType = this.selectAgent(issue.type);

      // Step 2: Determine fix strategy
      const strategy = this.determineStrategy(issue, analysis);

      // Step 3: Query similar fixes from memory
      const similarFixes = await this.querySimilarFixes(issue);

      // Step 4: Generate fix using agent
      const generatedChanges = await this.generateWithAgent(
        agentType,
        issue,
        analysis,
        strategy,
        similarFixes
      );

      if (!generatedChanges || generatedChanges.length === 0) {
        logger.warn('No fix generated', { issueId: issue.id });
        return null;
      }

      // Step 5: Validate fix
      const validation = this.validateFix(generatedChanges, issue);
      if (!validation.valid) {
        logger.warn('Fix validation failed', {
          issueId: issue.id,
          reasons: validation.reasons,
        });
        return null;
      }

      // Step 6: Calculate confidence
      const confidence = this.calculateConfidence(
        generatedChanges,
        strategy,
        similarFixes,
        validation
      );

      // Step 7: Assess impact and risks
      const estimatedImpact = this.assessImpact(generatedChanges, issue);
      const risks = this.identifyRisks(generatedChanges, strategy, confidence);

      // Step 8: Generate test strategy
      const testStrategy = this.generateTestStrategy(generatedChanges, issue);

      // Step 9: Create rollback plan
      const rollbackPlan = this.createRollbackPlan(generatedChanges);

      const fix: GeneratedFix = {
        approach: this.describeApproach(strategy, generatedChanges),
        strategy,
        changes: generatedChanges,
        agentType,
        confidence,
        estimatedImpact,
        risks,
        testStrategy,
        rollbackPlan,
      };

      logger.info('Fix generated successfully', {
        issueId: issue.id,
        strategy,
        confidence,
        changesCount: generatedChanges.length,
      });

      return fix;
    } catch (error: any) {
      logger.error('Fix generation failed', {
        issueId: issue.id,
        error: error.message,
      });
      return null;
    }
  }

  /**
   * Select appropriate agent for fix generation
   */
  private selectAgent(issueType: string): AgentType {
    const agentMap: Record<string, AgentType> = {
      error: AgentType.DEVELOPER,
      test_failure: AgentType.DEVELOPER,
      performance: AgentType.DEVELOPER,
      security: AgentType.SECURITY,
      quality: AgentType.DEVELOPER,
    };

    return agentMap[issueType] || AgentType.DEVELOPER;
  }

  /**
   * Determine fix strategy
   */
  private determineStrategy(issue: any, analysis: string): FixStrategy {
    const analysisLower = analysis.toLowerCase();
    const descriptionLower = issue.description.toLowerCase();

    // Configuration issues
    if (
      analysisLower.includes('config') ||
      analysisLower.includes('environment') ||
      descriptionLower.includes('not found')
    ) {
      return FixStrategy.CONFIGURATION;
    }

    // Null/undefined issues
    if (
      analysisLower.includes('null') ||
      analysisLower.includes('undefined') ||
      descriptionLower.includes('cannot read property')
    ) {
      return FixStrategy.ADD_CHECKS;
    }

    // Dependency issues
    if (
      analysisLower.includes('dependency') ||
      analysisLower.includes('module') ||
      analysisLower.includes('package')
    ) {
      return FixStrategy.DEPENDENCY;
    }

    // Complex issues requiring refactoring
    if (
      analysisLower.includes('refactor') ||
      analysisLower.includes('redesign') ||
      issue.priority === 'low'
    ) {
      return FixStrategy.REFACTOR;
    }

    // Default to direct fix
    return FixStrategy.DIRECT;
  }

  /**
   * Query similar fixes from memory
   */
  private async querySimilarFixes(issue: any): Promise<any[]> {
    try {
      // In real implementation, would use vector similarity search
      // to find similar issues and their fixes from memory
      return [];
    } catch (error: any) {
      logger.warn('Failed to query similar fixes', {
        issueId: issue.id,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Generate fix using agent
   */
  private async generateWithAgent(
    agentType: AgentType,
    issue: any,
    analysis: string,
    strategy: FixStrategy,
    similarFixes: any[]
  ): Promise<CodeChange[]> {
    try {
      // Load appropriate agent
      let agent: any;
      if (agentType === AgentType.SECURITY) {
        const { SecurityAgent } = await import('../agents/securityAgent');
        agent = new SecurityAgent();
      } else {
        const { DeveloperAgent } = await import('../agents/developerAgent');
        agent = new DeveloperAgent();
      }

      const context = {
        issue,
        analysis,
        strategy,
        similarFixes,
      };

      const prompt = this.buildFixPrompt(issue, analysis, strategy, similarFixes);

      const result = await agent.execute(prompt, context);

      if (result.status !== AgentStatus.COMPLETED || !result.output) {
        return [];
      }

      // Parse agent output to extract code changes
      return this.parseAgentOutput(result.output, issue);
    } catch (error: any) {
      logger.error('Agent fix generation failed', {
        issueId: issue.id,
        agentType,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Build fix prompt for agent
   */
  private buildFixPrompt(
    issue: any,
    analysis: string,
    strategy: FixStrategy,
    similarFixes: any[]
  ): string {
    return `
Generate a fix for the following issue:

ISSUE TYPE: ${issue.type}
PRIORITY: ${issue.priority}
TITLE: ${issue.title}
DESCRIPTION: ${issue.description}
LOCATION: ${issue.location.file}${issue.location.line ? `:${issue.location.line}` : ''}

ROOT CAUSE ANALYSIS:
${analysis}

FIX STRATEGY: ${strategy}

${similarFixes.length > 0 ? `SIMILAR FIXES THAT WORKED:\n${similarFixes.map((f: any) => `- ${f.fix}`).join('\n')}\n` : ''}

Requirements:
1. Provide a clear fix approach
2. Generate specific code changes
3. Explain each change
4. Ensure changes are minimal and targeted
5. Consider edge cases
6. Maintain code style and patterns

Format your response as JSON:
{
  "approach": "Brief description of the fix approach",
  "changes": [
    {
      "file": "path/to/file",
      "originalCode": "code to replace",
      "fixedCode": "fixed code",
      "explanation": "why this change fixes the issue",
      "lineStart": 10,
      "lineEnd": 15
    }
  ]
}

IMPORTANT: Provide complete, working code that can be directly applied.
    `.trim();
  }

  /**
   * Parse agent output to extract code changes
   */
  private parseAgentOutput(output: any, issue: any): CodeChange[] {
    try {
      const parsed = typeof output === 'string' ? JSON.parse(output) : output;

      if (parsed.changes && Array.isArray(parsed.changes)) {
        return parsed.changes.map((change: any) => ({
          file: change.file || issue.location.file,
          originalCode: change.originalCode || '',
          fixedCode: change.fixedCode || '',
          explanation: change.explanation || 'No explanation provided',
          lineStart: change.lineStart,
          lineEnd: change.lineEnd,
        }));
      }

      return [];
    } catch (error: any) {
      logger.warn('Failed to parse agent output', {
        issueId: issue.id,
        error: error.message,
      });
      return [];
    }
  }

  /**
   * Validate fix
   */
  private validateFix(
    changes: CodeChange[],
    issue: any
  ): { valid: boolean; reasons: string[] } {
    const reasons: string[] = [];

    // Check if changes are provided
    if (changes.length === 0) {
      reasons.push('No code changes provided');
    }

    // Check each change
    for (const change of changes) {
      if (!change.file) {
        reasons.push('Change missing file path');
      }

      if (!change.fixedCode) {
        reasons.push(`Change for ${change.file} missing fixed code`);
      }

      if (!change.explanation) {
        reasons.push(`Change for ${change.file} missing explanation`);
      }

      // Check if fix is too large (potential for errors)
      const linesChanged = (change.fixedCode.match(/\n/g) || []).length;
      if (linesChanged > 100) {
        reasons.push(`Change for ${change.file} is very large (${linesChanged} lines)`);
      }
    }

    return {
      valid: reasons.length === 0,
      reasons,
    };
  }

  /**
   * Calculate confidence score
   */
  private calculateConfidence(
    changes: CodeChange[],
    strategy: FixStrategy,
    similarFixes: any[],
    validation: any
  ): number {
    let confidence = 0.6; // Base confidence

    // Boost for validated changes
    if (validation.valid) {
      confidence += 0.1;
    }

    // Boost for safer strategies
    if (strategy === FixStrategy.ADD_CHECKS || strategy === FixStrategy.CONFIGURATION) {
      confidence += 0.1;
    }

    // Boost if similar fixes succeeded
    if (similarFixes.length > 0) {
      const successRate =
        similarFixes.filter((f) => f.success).length / similarFixes.length;
      confidence += successRate * 0.1;
    }

    // Reduce for complex changes
    const totalLines = changes.reduce(
      (sum, c) => sum + (c.fixedCode.match(/\n/g) || []).length,
      0
    );
    if (totalLines > 50) {
      confidence -= 0.1;
    }

    // Reduce for multiple files
    const uniqueFiles = new Set(changes.map((c) => c.file)).size;
    if (uniqueFiles > 3) {
      confidence -= 0.1;
    }

    return Math.max(0.3, Math.min(confidence, 1.0));
  }

  /**
   * Assess impact of changes
   */
  private assessImpact(changes: CodeChange[], issue: any): 'low' | 'medium' | 'high' {
    const fileCount = new Set(changes.map((c) => c.file)).size;
    const totalLines = changes.reduce(
      (sum, c) => sum + (c.fixedCode.match(/\n/g) || []).length,
      0
    );

    // High impact: many files or many lines
    if (fileCount > 5 || totalLines > 100) {
      return 'high';
    }

    // Medium impact: multiple files or moderate lines
    if (fileCount > 2 || totalLines > 30) {
      return 'medium';
    }

    // Low impact: single file, few lines
    return 'low';
  }

  /**
   * Identify risks
   */
  private identifyRisks(
    changes: CodeChange[],
    strategy: FixStrategy,
    confidence: number
  ): string[] {
    const risks: string[] = [];

    // Low confidence
    if (confidence < 0.7) {
      risks.push('Low confidence - fix may not address root cause');
    }

    // Multiple files
    const fileCount = new Set(changes.map((c) => c.file)).size;
    if (fileCount > 3) {
      risks.push('Multiple files modified - increased risk of regressions');
    }

    // Refactoring
    if (strategy === FixStrategy.REFACTOR) {
      risks.push('Refactoring changes - may affect dependent code');
    }

    // Large changes
    const totalLines = changes.reduce(
      (sum, c) => sum + (c.fixedCode.match(/\n/g) || []).length,
      0
    );
    if (totalLines > 50) {
      risks.push('Large code changes - thorough testing required');
    }

    // Core file modifications
    const coreFiles = changes.filter((c) =>
      c.file.match(/\/(core|lib|shared|utils)\//i)
    );
    if (coreFiles.length > 0) {
      risks.push('Core/shared files modified - potential widespread impact');
    }

    if (risks.length === 0) {
      risks.push('Low risk - focused changes with high confidence');
    }

    return risks;
  }

  /**
   * Generate test strategy
   */
  private generateTestStrategy(changes: CodeChange[], issue: any): string {
    const strategies: string[] = [];

    // Always unit test
    strategies.push('Run unit tests for modified functions');

    // Integration tests for API/service changes
    if (changes.some((c) => c.file.includes('route') || c.file.includes('service'))) {
      strategies.push('Run integration tests for affected endpoints');
    }

    // Regression tests
    strategies.push('Run full test suite to check for regressions');

    // Manual testing for critical issues
    if (issue.priority === 'critical' || issue.priority === 'high') {
      strategies.push('Perform manual testing of affected functionality');
    }

    // Performance tests
    if (issue.type === 'performance') {
      strategies.push('Run performance benchmarks to verify improvement');
    }

    return strategies.join('; ');
  }

  /**
   * Create rollback plan
   */
  private createRollbackPlan(changes: CodeChange[]): string {
    const fileCount = new Set(changes.map((c) => c.file)).size;

    return `Rollback plan: 
1. Create checkpoint before applying fix
2. If issues detected: restore original code from checkpoint
3. Files to restore: ${fileCount} file(s)
4. Run verification tests after rollback
5. Document rollback reason for future analysis`;
  }

  /**
   * Describe fix approach
   */
  private describeApproach(strategy: FixStrategy, changes: CodeChange[]): string {
    const fileCount = new Set(changes.map((c) => c.file)).size;

    const strategyDescriptions: Record<FixStrategy, string> = {
      [FixStrategy.DIRECT]: 'Direct code modification to fix the issue',
      [FixStrategy.REFACTOR]: 'Refactor code structure to eliminate the problem',
      [FixStrategy.ADD_CHECKS]: 'Add validation and null checks to prevent the error',
      [FixStrategy.CONFIGURATION]: 'Update configuration to correct the issue',
      [FixStrategy.DEPENDENCY]: 'Update dependencies to resolve compatibility',
      [FixStrategy.WORKAROUND]: 'Implement temporary workaround until proper fix available',
    };

    return `${strategyDescriptions[strategy]} (${fileCount} file${fileCount > 1 ? 's' : ''} modified)`;
  }
}
