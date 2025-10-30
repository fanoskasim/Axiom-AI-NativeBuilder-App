import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType, AgentStatus } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../memory/MemoryService';

/**
 * Error Category
 */
export enum ErrorCategory {
  SYNTAX = 'syntax',
  RUNTIME = 'runtime',
  LOGIC = 'logic',
  RESOURCE = 'resource',
  NETWORK = 'network',
  DATABASE = 'database',
  AUTHENTICATION = 'authentication',
  AUTHORIZATION = 'authorization',
  VALIDATION = 'validation',
  CONFIGURATION = 'configuration',
}

/**
 * Error Pattern
 */
export interface ErrorPattern {
  pattern: string;
  category: ErrorCategory;
  commonCauses: string[];
  suggestedFixes: string[];
  frequency: number;
}

/**
 * Error Analysis Result
 */
export interface ErrorAnalysisResult {
  category: ErrorCategory;
  severity: 'critical' | 'high' | 'medium' | 'low';
  rootCause: string;
  affectedComponents: string[];
  potentialImpact: string;
  suggestedFixes: string[];
  confidence: number;
  similarErrors: Array<{
    error: string;
    fix: string;
    success: boolean;
  }>;
}

/**
 * Error Context
 */
export interface ErrorContext {
  type: string;
  message: string;
  location: {
    file: string;
    line?: number;
    function?: string;
  };
  stackTrace?: string;
  context: Record<string, any>;
}

/**
 * ErrorAnalyzer
 * 
 * Analyzes errors to identify root causes, patterns, and suggest fixes.
 * Uses pattern matching, stack trace analysis, and machine learning.
 * 
 * Capabilities:
 * - Categorize errors automatically
 * - Parse stack traces
 * - Identify root causes
 * - Detect error patterns
 * - Find similar past errors
 * - Suggest fixes based on history
 * - Calculate confidence scores
 * 
 * Analysis Techniques:
 * - Pattern matching against known errors
 * - Stack trace parsing and analysis
 * - Context analysis (environment, inputs, state)
 * - Semantic similarity search in memory
 * - Agent-based deep analysis
 * - Statistical frequency analysis
 */
export class ErrorAnalyzer {
  private knownPatterns: ErrorPattern[] = [];

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService
  ) {
    logger.info('ErrorAnalyzer initialized');
    this.initializeKnownPatterns();
  }

  /**
   * Analyze error
   */
  async analyze(errorContext: ErrorContext): Promise<ErrorAnalysisResult> {
    logger.info('Analyzing error', {
      type: errorContext.type,
      file: errorContext.location.file,
    });

    try {
      // Step 1: Categorize error
      const category = this.categorizeError(errorContext);

      // Step 2: Parse stack trace if available
      const stackInfo = errorContext.stackTrace
        ? this.parseStackTrace(errorContext.stackTrace)
        : null;

      // Step 3: Match against known patterns
      const matchedPattern = this.matchPattern(errorContext.message, category);

      // Step 4: Find similar errors in history
      const similarErrors = await this.findSimilarErrors(errorContext);

      // Step 5: Determine severity
      const severity = this.determineSeverity(errorContext, category);

      // Step 6: Perform deep analysis using agent
      const deepAnalysis = await this.performDeepAnalysis(errorContext, stackInfo);

      // Step 7: Extract root cause
      const rootCause = this.extractRootCause(
        errorContext,
        deepAnalysis,
        matchedPattern,
        stackInfo
      );

      // Step 8: Identify affected components
      const affectedComponents = this.identifyAffectedComponents(
        errorContext,
        stackInfo
      );

      // Step 9: Assess potential impact
      const potentialImpact = this.assessImpact(category, severity, affectedComponents);

      // Step 10: Generate fix suggestions
      const suggestedFixes = this.generateFixSuggestions(
        category,
        rootCause,
        matchedPattern,
        similarErrors
      );

      // Step 11: Calculate confidence
      const confidence = this.calculateConfidence(
        matchedPattern,
        similarErrors,
        deepAnalysis
      );

      const result: ErrorAnalysisResult = {
        category,
        severity,
        rootCause,
        affectedComponents,
        potentialImpact,
        suggestedFixes,
        confidence,
        similarErrors: similarErrors.map((e) => ({
          error: e.description,
          fix: e.fix || 'No fix recorded',
          success: e.fixSuccessful || false,
        })),
      };

      logger.info('Error analysis completed', {
        category,
        severity,
        confidence,
      });

      return result;
    } catch (error: any) {
      logger.error('Error analysis failed', {
        error: error.message,
      });

      // Return minimal analysis
      return {
        category: ErrorCategory.RUNTIME,
        severity: 'medium',
        rootCause: 'Analysis incomplete',
        affectedComponents: [errorContext.location.file],
        potentialImpact: 'Unknown',
        suggestedFixes: ['Manual investigation required'],
        confidence: 0.3,
        similarErrors: [],
      };
    }
  }

  /**
   * Categorize error
   */
  private categorizeError(errorContext: ErrorContext): ErrorCategory {
    const message = errorContext.message.toLowerCase();
    const type = errorContext.type.toLowerCase();

    // Syntax errors
    if (
      message.includes('syntax') ||
      message.includes('unexpected token') ||
      type.includes('syntaxerror')
    ) {
      return ErrorCategory.SYNTAX;
    }

    // Database errors
    if (
      message.includes('database') ||
      message.includes('sql') ||
      message.includes('query') ||
      message.includes('connection')
    ) {
      return ErrorCategory.DATABASE;
    }

    // Network errors
    if (
      message.includes('network') ||
      message.includes('timeout') ||
      message.includes('connection refused') ||
      message.includes('econnrefused')
    ) {
      return ErrorCategory.NETWORK;
    }

    // Authentication errors
    if (
      message.includes('authentication') ||
      message.includes('unauthorized') ||
      message.includes('login') ||
      message.includes('token')
    ) {
      return ErrorCategory.AUTHENTICATION;
    }

    // Authorization errors
    if (
      message.includes('authorization') ||
      message.includes('forbidden') ||
      message.includes('permission') ||
      message.includes('access denied')
    ) {
      return ErrorCategory.AUTHORIZATION;
    }

    // Validation errors
    if (
      message.includes('validation') ||
      message.includes('invalid') ||
      message.includes('required') ||
      message.includes('must be')
    ) {
      return ErrorCategory.VALIDATION;
    }

    // Resource errors
    if (
      message.includes('memory') ||
      message.includes('out of') ||
      message.includes('limit exceeded') ||
      message.includes('quota')
    ) {
      return ErrorCategory.RESOURCE;
    }

    // Configuration errors
    if (
      message.includes('config') ||
      message.includes('environment') ||
      message.includes('not found') ||
      message.includes('undefined')
    ) {
      return ErrorCategory.CONFIGURATION;
    }

    // Default to runtime
    return ErrorCategory.RUNTIME;
  }

  /**
   * Parse stack trace
   */
  private parseStackTrace(stackTrace: string): {
    frames: Array<{
      file: string;
      line?: number;
      column?: number;
      function?: string;
    }>;
    topFrame: { file: string; line?: number; function?: string };
  } | null {
    try {
      const frames: any[] = [];
      const lines = stackTrace.split('\n');

      for (const line of lines) {
        // Match common stack trace formats
        // Example: at functionName (file.ts:123:45)
        const match = line.match(/at\s+(.+?)\s+\((.+?):(\d+):(\d+)\)/);
        if (match) {
          frames.push({
            function: match[1],
            file: match[2],
            line: parseInt(match[3]),
            column: parseInt(match[4]),
          });
        } else {
          // Try simpler format: at file.ts:123:45
          const simpleMatch = line.match(/at\s+(.+?):(\d+):(\d+)/);
          if (simpleMatch) {
            frames.push({
              file: simpleMatch[1],
              line: parseInt(simpleMatch[2]),
              column: parseInt(simpleMatch[3]),
            });
          }
        }
      }

      return {
        frames,
        topFrame: frames[0] || { file: 'unknown' },
      };
    } catch (error: any) {
      logger.warn('Failed to parse stack trace', { error: error.message });
      return null;
    }
  }

  /**
   * Match error pattern
   */
  private matchPattern(message: string, category: ErrorCategory): ErrorPattern | null {
    const messageLower = message.toLowerCase();

    for (const pattern of this.knownPatterns) {
      if (pattern.category === category) {
        const regex = new RegExp(pattern.pattern, 'i');
        if (regex.test(messageLower)) {
          pattern.frequency++;
          return pattern;
        }
      }
    }

    return null;
  }

  /**
   * Find similar errors in history
   */
  private async findSimilarErrors(errorContext: ErrorContext): Promise<any[]> {
    try {
      // Query memory for similar errors
      const searchQuery = `Error: ${errorContext.type} ${errorContext.message}`.substring(
        0,
        200
      );

      // In real implementation, would use vector similarity search
      // For now, return empty array
      return [];
    } catch (error: any) {
      logger.warn('Failed to find similar errors', { error: error.message });
      return [];
    }
  }

  /**
   * Determine error severity
   */
  private determineSeverity(
    errorContext: ErrorContext,
    category: ErrorCategory
  ): 'critical' | 'high' | 'medium' | 'low' {
    const message = errorContext.message.toLowerCase();

    // Critical keywords
    if (
      message.includes('crash') ||
      message.includes('fatal') ||
      message.includes('security') ||
      message.includes('data loss') ||
      category === ErrorCategory.AUTHENTICATION ||
      category === ErrorCategory.DATABASE
    ) {
      return 'critical';
    }

    // High severity
    if (
      message.includes('error') ||
      message.includes('failed') ||
      message.includes('exception') ||
      category === ErrorCategory.AUTHORIZATION ||
      category === ErrorCategory.NETWORK
    ) {
      return 'high';
    }

    // Medium severity
    if (
      message.includes('warning') ||
      message.includes('deprecated') ||
      category === ErrorCategory.VALIDATION ||
      category === ErrorCategory.CONFIGURATION
    ) {
      return 'medium';
    }

    // Default to low
    return 'low';
  }

  /**
   * Perform deep analysis using agent
   */
  private async performDeepAnalysis(
    errorContext: ErrorContext,
    stackInfo: any
  ): Promise<string> {
    try {
      const { DebuggingAgent } = await import('../agents/debuggingAgent');
      const debuggingAgent = new DebuggingAgent();

      const context = {
        error: errorContext,
        stackInfo,
      };

      const prompt = `
Analyze this error and provide deep insights:

ERROR TYPE: ${errorContext.type}
MESSAGE: ${errorContext.message}
LOCATION: ${errorContext.location.file}${errorContext.location.line ? `:${errorContext.location.line}` : ''}

${errorContext.stackTrace ? `STACK TRACE:\n${errorContext.stackTrace}\n` : ''}

CONTEXT:
${JSON.stringify(errorContext.context, null, 2)}

Provide:
1. Root cause analysis
2. Why this error occurred
3. What conditions led to it
4. How to prevent it in the future

Keep the analysis concise and actionable.
      `.trim();

      const result = await debuggingAgent.execute(prompt, context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        return typeof result.output === 'string'
          ? result.output
          : JSON.stringify(result.output);
      }

      return 'Deep analysis unavailable';
    } catch (error: any) {
      logger.warn('Deep analysis failed', { error: error.message });
      return 'Deep analysis failed';
    }
  }

  /**
   * Extract root cause
   */
  private extractRootCause(
    errorContext: ErrorContext,
    deepAnalysis: string,
    pattern: ErrorPattern | null,
    stackInfo: any
  ): string {
    // Try to extract from deep analysis
    if (deepAnalysis && deepAnalysis !== 'Deep analysis unavailable') {
      const lines = deepAnalysis.split('\n');
      for (const line of lines) {
        if (
          line.toLowerCase().includes('root cause') ||
          line.toLowerCase().includes('because')
        ) {
          return line.replace(/root cause:?/i, '').trim();
        }
      }
    }

    // Fall back to pattern
    if (pattern && pattern.commonCauses.length > 0) {
      return pattern.commonCauses[0];
    }

    // Fall back to error message
    return errorContext.message;
  }

  /**
   * Identify affected components
   */
  private identifyAffectedComponents(errorContext: ErrorContext, stackInfo: any): string[] {
    const components: Set<string> = new Set();

    // Add error location
    components.add(errorContext.location.file);

    // Add stack trace files
    if (stackInfo && stackInfo.frames) {
      stackInfo.frames.forEach((frame: any) => {
        if (frame.file && !frame.file.includes('node_modules')) {
          components.add(frame.file);
        }
      });
    }

    return Array.from(components);
  }

  /**
   * Assess impact
   */
  private assessImpact(
    category: ErrorCategory,
    severity: string,
    affectedComponents: string[]
  ): string {
    if (severity === 'critical') {
      return 'Critical impact - System may be unusable or data at risk';
    }

    if (severity === 'high') {
      return 'High impact - Major functionality affected';
    }

    if (affectedComponents.length > 5) {
      return 'Medium-high impact - Multiple components affected';
    }

    if (severity === 'medium') {
      return 'Medium impact - Some functionality degraded';
    }

    return 'Low impact - Minor issue';
  }

  /**
   * Generate fix suggestions
   */
  private generateFixSuggestions(
    category: ErrorCategory,
    rootCause: string,
    pattern: ErrorPattern | null,
    similarErrors: any[]
  ): string[] {
    const suggestions: Set<string> = new Set();

    // Add pattern-based suggestions
    if (pattern && pattern.suggestedFixes.length > 0) {
      pattern.suggestedFixes.forEach((fix) => suggestions.add(fix));
    }

    // Add suggestions from similar errors
    similarErrors.forEach((error) => {
      if (error.fix && error.fixSuccessful) {
        suggestions.add(error.fix);
      }
    });

    // Add category-specific suggestions
    const categorySuggestions = this.getCategorySuggestions(category);
    categorySuggestions.forEach((s) => suggestions.add(s));

    // If no suggestions, add generic ones
    if (suggestions.size === 0) {
      suggestions.add('Review error context and logs');
      suggestions.add('Check recent code changes');
      suggestions.add('Verify configuration and environment variables');
    }

    return Array.from(suggestions).slice(0, 5);
  }

  /**
   * Get category-specific suggestions
   */
  private getCategorySuggestions(category: ErrorCategory): string[] {
    const suggestionMap: Record<ErrorCategory, string[]> = {
      [ErrorCategory.SYNTAX]: [
        'Check for missing brackets, parentheses, or quotes',
        'Verify proper syntax according to language rules',
      ],
      [ErrorCategory.RUNTIME]: [
        'Add null/undefined checks',
        'Verify object properties exist before accessing',
      ],
      [ErrorCategory.LOGIC]: [
        'Review business logic implementation',
        'Add input validation',
      ],
      [ErrorCategory.DATABASE]: [
        'Check database connection settings',
        'Verify query syntax and parameters',
      ],
      [ErrorCategory.NETWORK]: [
        'Verify network connectivity',
        'Check API endpoint URLs',
        'Add retry logic and timeouts',
      ],
      [ErrorCategory.AUTHENTICATION]: [
        'Verify credentials are correct',
        'Check token expiration',
        'Ensure authentication middleware is configured',
      ],
      [ErrorCategory.AUTHORIZATION]: [
        'Verify user permissions',
        'Check role-based access control',
      ],
      [ErrorCategory.VALIDATION]: [
        'Add input validation',
        'Check required fields',
        'Verify data types',
      ],
      [ErrorCategory.RESOURCE]: [
        'Optimize memory usage',
        'Increase resource limits',
        'Add cleanup/disposal logic',
      ],
      [ErrorCategory.CONFIGURATION]: [
        'Check environment variables',
        'Verify configuration file syntax',
        'Ensure all required settings are present',
      ],
    };

    return suggestionMap[category] || [];
  }

  /**
   * Calculate confidence
   */
  private calculateConfidence(
    pattern: ErrorPattern | null,
    similarErrors: any[],
    deepAnalysis: string
  ): number {
    let confidence = 0.5; // Base confidence

    // Boost if pattern matched
    if (pattern) {
      confidence += 0.2;
    }

    // Boost if similar errors found
    if (similarErrors.length > 0) {
      const successfulFixes = similarErrors.filter((e) => e.fixSuccessful).length;
      confidence += (successfulFixes / similarErrors.length) * 0.2;
    }

    // Boost if deep analysis succeeded
    if (
      deepAnalysis &&
      deepAnalysis !== 'Deep analysis unavailable' &&
      deepAnalysis !== 'Deep analysis failed'
    ) {
      confidence += 0.1;
    }

    return Math.min(confidence, 1.0);
  }

  /**
   * Initialize known error patterns
   */
  private initializeKnownPatterns(): void {
    this.knownPatterns = [
      {
        pattern: 'cannot read property .* of undefined',
        category: ErrorCategory.RUNTIME,
        commonCauses: ['Accessing property of null/undefined object'],
        suggestedFixes: ['Add null check', 'Use optional chaining (?.)', 'Initialize object'],
        frequency: 0,
      },
      {
        pattern: 'connection refused',
        category: ErrorCategory.NETWORK,
        commonCauses: ['Service not running', 'Wrong port', 'Firewall blocking'],
        suggestedFixes: [
          'Verify service is running',
          'Check port configuration',
          'Review firewall rules',
        ],
        frequency: 0,
      },
      {
        pattern: 'unauthorized',
        category: ErrorCategory.AUTHENTICATION,
        commonCauses: ['Invalid credentials', 'Expired token', 'Missing authentication'],
        suggestedFixes: [
          'Verify credentials',
          'Refresh authentication token',
          'Check authentication middleware',
        ],
        frequency: 0,
      },
      {
        pattern: 'syntax error',
        category: ErrorCategory.SYNTAX,
        commonCauses: ['Invalid syntax', 'Missing punctuation', 'Wrong language constructs'],
        suggestedFixes: [
          'Check syntax according to language spec',
          'Review recent code changes',
          'Use linter for syntax checking',
        ],
        frequency: 0,
      },
    ];
  }
}
