/**
 * Code Quality Verification Service
 * Provides ESLint integration, complexity checks, security scanning, and TypeScript compliance
 */

import { ASTParserService } from './astParserService.js';
import { CodeGraphService } from './codeGraphService.js';
import type {
  QualityVerificationRequest,
  QualityVerificationResult,
  QualityVerificationOptions,
  QualityIssue,
  QualitySeverity,
  QualityCategory,
  QualityMetrics,
  QualitySummary,
  ComplexityIssue,
  SecurityVulnerability,
  SecurityScanConfig,
  SecurityRule,
  ComplexityThresholds,
  DocumentationQuality,
  AutoFixResult,
  QualityGate,
  QualityGateResult,
  CodeSmell,
  RefactoringOpportunity,
  QualityImprovementPlan
} from '../types/codeQualityTypes.js';
import * as fs from 'fs/promises';
import * as path from 'path';

export class CodeQualityService {
  private astParser: ASTParserService;
  private codeGraph: CodeGraphService;
  private securityRules: SecurityRule[];

  constructor(
    astParser: ASTParserService,
    codeGraph: CodeGraphService
  ) {
    this.astParser = astParser;
    this.codeGraph = codeGraph;
    this.securityRules = this.initializeSecurityRules();
  }

  /**
   * Initialize security rules
   */
  private initializeSecurityRules(): SecurityRule[] {
    return [
      {
        id: 'hardcoded-secret',
        name: 'Hardcoded Secret',
        severity: 'critical',
        pattern: /(password|secret|api[_-]?key|token)\s*[:=]\s*["'][^"']{8,}["']/i,
        message: 'Potential hardcoded secret detected',
        recommendation: 'Use environment variables or secure secret management',
        cwe: 'CWE-798',
        owasp: 'A2:2017-Broken Authentication'
      },
      {
        id: 'sql-injection',
        name: 'SQL Injection Risk',
        severity: 'critical',
        pattern: /execute\s*\(\s*["'`].*\+.*["'`]/i,
        message: 'Potential SQL injection vulnerability',
        recommendation: 'Use parameterized queries or ORM',
        cwe: 'CWE-89',
        owasp: 'A1:2017-Injection'
      },
      {
        id: 'xss-risk',
        name: 'XSS Risk',
        severity: 'high',
        pattern: /innerHTML\s*=|dangerouslySetInnerHTML/,
        message: 'Potential XSS vulnerability',
        recommendation: 'Sanitize user input or use safe DOM methods',
        cwe: 'CWE-79',
        owasp: 'A7:2017-Cross-Site Scripting (XSS)'
      },
      {
        id: 'eval-usage',
        name: 'Dangerous Eval Usage',
        severity: 'high',
        pattern: /\beval\s*\(/,
        message: 'Usage of eval() is dangerous',
        recommendation: 'Avoid eval() or use safer alternatives',
        cwe: 'CWE-95',
        owasp: 'A1:2017-Injection'
      },
      {
        id: 'weak-crypto',
        name: 'Weak Cryptography',
        severity: 'medium',
        pattern: /\b(md5|sha1)\b/i,
        message: 'Weak cryptographic algorithm detected',
        recommendation: 'Use SHA-256 or stronger algorithms',
        cwe: 'CWE-327',
        owasp: 'A3:2017-Sensitive Data Exposure'
      },
      {
        id: 'path-traversal',
        name: 'Path Traversal Risk',
        severity: 'high',
        pattern: /\.\.[\/\\]/,
        message: 'Potential path traversal vulnerability',
        recommendation: 'Validate and sanitize file paths',
        cwe: 'CWE-22',
        owasp: 'A5:2017-Broken Access Control'
      }
    ];
  }

  /**
   * Verify code quality for a project or files
   */
  async verifyQuality(request: QualityVerificationRequest): Promise<QualityVerificationResult> {
    const options = this.normalizeOptions(request.options);
    const issues: QualityIssue[] = [];
    const securityVulnerabilities: SecurityVulnerability[] = [];

    try {
      // Determine files to analyze
      const files = request.files || await this.findSourceFiles(request.projectPath);

      // Run various checks
      if (options.runESLint) {
        const eslintIssues = await this.runESLintCheck(files, options);
        issues.push(...eslintIssues);
      }

      if (options.checkComplexity) {
        const complexityIssues = await this.checkComplexity(files, options);
        issues.push(...complexityIssues);
      }

      if (options.runSecurityScan) {
        const securityIssues = await this.runSecurityScan(files, options);
        securityVulnerabilities.push(...securityIssues);
      }

      if (options.checkTypeScript) {
        const typeIssues = await this.checkTypeScript(files, options);
        issues.push(...typeIssues);
      }

      // Calculate metrics
      const metrics = await this.calculateMetrics(files, issues, securityVulnerabilities);

      // Generate summary
      const summary = this.generateSummary(files, issues, metrics);

      // Calculate overall score
      const overallScore = this.calculateOverallScore(metrics, issues, securityVulnerabilities);

      // Generate recommendations
      const recommendations = this.generateRecommendations(issues, securityVulnerabilities, metrics);

      // Count fixable issues
      const fixableIssues = issues.filter(i => i.autoFixable).length;

      return {
        success: overallScore >= 70 && metrics.criticalIssues === 0,
        overallScore,
        issues,
        securityVulnerabilities,
        metrics,
        summary,
        recommendations,
        fixableIssues
      };
    } catch (error) {
      throw new Error(`Quality verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Run ESLint checks (mock implementation)
   */
  private async runESLintCheck(
    files: string[],
    options: QualityVerificationOptions
  ): Promise<QualityIssue[]> {
    const issues: QualityIssue[] = [];

    // In production: Use ESLint programmatically
    // const { ESLint } = require('eslint');
    // const eslint = new ESLint({ ...config });
    // const results = await eslint.lintFiles(files);

    // Mock implementation showing structure
    for (const file of files) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        
        // Simple pattern-based checks
        const lines = content.split('\n');
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];
          
          // Check for console.log
          if (/console\.(log|debug|info)/.test(line)) {
            issues.push({
              id: `${file}:${i + 1}:console`,
              severity: 'low',
              category: 'best-practices',
              message: 'Unexpected console statement',
              file,
              line: i + 1,
              column: line.indexOf('console'),
              rule: 'no-console',
              suggestedFix: 'Remove console statement or use proper logging',
              autoFixable: true
            });
          }
          
          // Check for var usage
          if (/\bvar\s+/.test(line)) {
            issues.push({
              id: `${file}:${i + 1}:var`,
              severity: 'medium',
              category: 'best-practices',
              message: 'Unexpected var, use let or const instead',
              file,
              line: i + 1,
              column: line.indexOf('var'),
              rule: 'no-var',
              suggestedFix: 'Replace var with let or const',
              autoFixable: true
            });
          }
          
          // Check for == usage
          if (/[^=!]==(?!=)/.test(line)) {
            issues.push({
              id: `${file}:${i + 1}:eqeq`,
              severity: 'medium',
              category: 'best-practices',
              message: 'Use === instead of ==',
              file,
              line: i + 1,
              column: line.indexOf('=='),
              rule: 'eqeqeq',
              suggestedFix: 'Replace == with ===',
              autoFixable: true
            });
          }
        }
      } catch (error) {
        // Skip files that can't be read
      }
    }

    return issues;
  }

  /**
   * Check code complexity
   */
  private async checkComplexity(
    files: string[],
    options: QualityVerificationOptions
  ): Promise<ComplexityIssue[]> {
    const issues: ComplexityIssue[] = [];
    const cyclomaticThreshold = options.cyclomaticThreshold || 10;
    const cognitiveThreshold = options.cognitiveThreshold || 15;

    for (const file of files) {
      try {
        const parseResult = await this.astParser.parseFile(file);
        if (!parseResult.success || !parseResult.analysis) continue;

        const analysis = parseResult.analysis;

        // Check function/method complexity
        for (const symbol of analysis.symbols) {
          if (symbol.complexity && (symbol.kind === 'function' || symbol.kind === 'method')) {
            if (symbol.complexity > cyclomaticThreshold) {
              issues.push({
                id: `${file}:${symbol.location.line}:complexity`,
                severity: this.getComplexitySeverity(symbol.complexity, cyclomaticThreshold),
                category: 'complexity',
                message: `Function "${symbol.name}" has complexity of ${symbol.complexity}, exceeds threshold of ${cyclomaticThreshold}`,
                file,
                line: symbol.location.line,
                column: symbol.location.column,
                rule: 'complexity',
                suggestedFix: 'Consider breaking this function into smaller functions',
                autoFixable: false,
                symbolName: symbol.name,
                actualComplexity: symbol.complexity,
                threshold: cyclomaticThreshold,
                complexityType: 'cyclomatic'
              });
            }
          }
        }

        // Check file complexity
        if (analysis.complexity.cyclomatic > 50) {
          issues.push({
            id: `${file}:0:file-complexity`,
            severity: 'high',
            category: 'complexity',
            message: `File has overall complexity of ${analysis.complexity.cyclomatic}, consider splitting`,
            file,
            line: 1,
            column: 0,
            rule: 'file-complexity',
            suggestedFix: 'Consider splitting this file into multiple modules',
            autoFixable: false,
            symbolName: path.basename(file),
            actualComplexity: analysis.complexity.cyclomatic,
            threshold: 50,
            complexityType: 'cyclomatic'
          });
        }
      } catch (error) {
        // Skip files that can't be parsed
      }
    }

    return issues;
  }

  /**
   * Run security scan
   */
  private async runSecurityScan(
    files: string[],
    options: QualityVerificationOptions
  ): Promise<SecurityVulnerability[]> {
    const vulnerabilities: SecurityVulnerability[] = [];

    for (const file of files) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        const lines = content.split('\n');

        // Check against security rules
        for (const rule of this.securityRules) {
          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            if (rule.pattern.test(line)) {
              vulnerabilities.push({
                id: `${file}:${i + 1}:${rule.id}`,
                severity: rule.severity,
                type: rule.id,
                title: rule.name,
                description: rule.message,
                file,
                line: i + 1,
                cwe: rule.cwe,
                owasp: rule.owasp,
                recommendation: rule.recommendation,
                references: [],
                autoFixable: false
              });
            }
          }
        }
      } catch (error) {
        // Skip files that can't be read
      }
    }

    return vulnerabilities;
  }

  /**
   * Check TypeScript compliance
   */
  private async checkTypeScript(
    files: string[],
    options: QualityVerificationOptions
  ): Promise<QualityIssue[]> {
    const issues: QualityIssue[] = [];

    for (const file of files) {
      if (!file.endsWith('.ts') && !file.endsWith('.tsx')) continue;

      try {
        const content = await fs.readFile(file, 'utf-8');
        const lines = content.split('\n');

        for (let i = 0; i < lines.length; i++) {
          const line = lines[i];

          // Check for any type usage
          if (/:\s*any\b/.test(line)) {
            issues.push({
              id: `${file}:${i + 1}:any`,
              severity: 'medium',
              category: 'type-safety',
              message: 'Avoid using "any" type',
              file,
              line: i + 1,
              column: line.indexOf('any'),
              rule: 'no-explicit-any',
              suggestedFix: 'Use a more specific type',
              autoFixable: false
            });
          }

          // Check for @ts-ignore
          if (/@ts-ignore/.test(line)) {
            issues.push({
              id: `${file}:${i + 1}:ts-ignore`,
              severity: 'high',
              category: 'type-safety',
              message: 'Avoid using @ts-ignore',
              file,
              line: i + 1,
              column: line.indexOf('@ts-ignore'),
              rule: 'ban-ts-comment',
              suggestedFix: 'Fix the TypeScript error instead of ignoring it',
              autoFixable: false
            });
          }

          // Check for non-null assertion
          if (/!\.|\!\)/.test(line) && !line.includes('!=')) {
            issues.push({
              id: `${file}:${i + 1}:non-null`,
              severity: 'medium',
              category: 'type-safety',
              message: 'Non-null assertion operator (!) should be avoided',
              file,
              line: i + 1,
              column: line.indexOf('!'),
              rule: 'no-non-null-assertion',
              suggestedFix: 'Add proper null checks instead',
              autoFixable: false
            });
          }
        }
      } catch (error) {
        // Skip files that can't be read
      }
    }

    return issues;
  }

  /**
   * Calculate quality metrics
   */
  private async calculateMetrics(
    files: string[],
    issues: QualityIssue[],
    vulnerabilities: SecurityVulnerability[]
  ): Promise<QualityMetrics> {
    let totalLines = 0;
    let codeLines = 0;
    let commentLines = 0;
    let blankLines = 0;
    let totalCyclomatic = 0;
    let maxCyclomatic = 0;
    let totalCognitive = 0;
    let maxCognitive = 0;
    let filesWithComplexity = 0;
    let anyUsage = 0;
    let undocumentedSymbols = 0;
    let totalSymbols = 0;

    for (const file of files) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        const lines = content.split('\n');
        totalLines += lines.length;

        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed === '') {
            blankLines++;
          } else if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) {
            commentLines++;
          } else {
            codeLines++;
          }
        }

        // Parse for complexity
        const parseResult = await this.astParser.parseFile(file);
        if (parseResult.success && parseResult.analysis) {
          const complexity = parseResult.analysis.complexity;
          totalCyclomatic += complexity.cyclomatic;
          totalCognitive += complexity.cognitive;
          maxCyclomatic = Math.max(maxCyclomatic, complexity.cyclomatic);
          maxCognitive = Math.max(maxCognitive, complexity.cognitive);
          filesWithComplexity++;

          // Count symbols and documentation
          for (const symbol of parseResult.analysis.symbols) {
            totalSymbols++;
            if (!symbol.documentation) {
              undocumentedSymbols++;
            }
          }

          // Count any usage
          anyUsage += (content.match(/:\s*any\b/g) || []).length;
        }
      } catch (error) {
        // Skip files that can't be processed
      }
    }

    const averageCyclomatic = filesWithComplexity > 0 ? totalCyclomatic / filesWithComplexity : 0;
    const averageCognitive = filesWithComplexity > 0 ? totalCognitive / filesWithComplexity : 0;

    // Calculate maintainability index (simplified)
    const maintainabilityIndex = Math.max(0, Math.min(100,
      100 - (averageCyclomatic * 2) - (anyUsage * 0.5)
    ));

    // Calculate technical debt (simplified - 5 minutes per issue)
    const technicalDebt = issues.length * 5 + vulnerabilities.length * 15;

    // Calculate documentation coverage
    const documentationCoverage = totalSymbols > 0
      ? Math.round((1 - undocumentedSymbols / totalSymbols) * 100)
      : 100;

    // Calculate type safety score
    const typeSafety = totalSymbols > 0
      ? Math.max(0, Math.min(100, 100 - (anyUsage / totalSymbols) * 50))
      : 100;

    // Count issues by severity
    const criticalIssues = issues.filter(i => i.severity === 'critical').length + 
                          vulnerabilities.filter(v => v.severity === 'critical').length;
    const highIssues = issues.filter(i => i.severity === 'high').length +
                      vulnerabilities.filter(v => v.severity === 'high').length;
    const mediumIssues = issues.filter(i => i.severity === 'medium').length +
                        vulnerabilities.filter(v => v.severity === 'medium').length;
    const lowIssues = issues.filter(i => i.severity === 'low').length +
                     vulnerabilities.filter(v => v.severity === 'low').length;

    return {
      totalFiles: files.length,
      totalLines,
      codeLines,
      commentLines,
      blankLines,
      averageCyclomatic: Math.round(averageCyclomatic * 10) / 10,
      maxCyclomatic,
      averageCognitive: Math.round(averageCognitive * 10) / 10,
      maxCognitive,
      maintainabilityIndex: Math.round(maintainabilityIndex),
      technicalDebt,
      documentationCoverage,
      undocumentedSymbols,
      typeSafety: Math.round(typeSafety),
      anyUsage,
      criticalIssues,
      highIssues,
      mediumIssues,
      lowIssues,
      totalIssues: issues.length + vulnerabilities.length
    };
  }

  /**
   * Generate summary
   */
  private generateSummary(
    files: string[],
    issues: QualityIssue[],
    metrics: QualityMetrics
  ): QualitySummary {
    const filesWithIssues = new Set(issues.map(i => i.file)).size;
    const passRate = files.length > 0
      ? Math.round((1 - filesWithIssues / files.length) * 100)
      : 100;

    // Group by category
    const issuesByCategory: Record<QualityCategory, number> = {
      'syntax': 0,
      'style': 0,
      'complexity': 0,
      'security': 0,
      'performance': 0,
      'maintainability': 0,
      'type-safety': 0,
      'best-practices': 0,
      'documentation': 0
    };

    for (const issue of issues) {
      issuesByCategory[issue.category]++;
    }

    // Group by severity
    const issuesBySeverity: Record<QualitySeverity, number> = {
      'critical': metrics.criticalIssues,
      'high': metrics.highIssues,
      'medium': metrics.mediumIssues,
      'low': metrics.lowIssues,
      'info': 0
    };

    // Find most common issues
    const ruleCount = new Map<string, { count: number; severity: QualitySeverity }>();
    for (const issue of issues) {
      if (issue.rule) {
        const existing = ruleCount.get(issue.rule) || { count: 0, severity: issue.severity };
        ruleCount.set(issue.rule, {
          count: existing.count + 1,
          severity: issue.severity
        });
      }
    }

    const mostCommonIssues = Array.from(ruleCount.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([rule, data]) => ({
        rule,
        count: data.count,
        severity: data.severity
      }));

    // Find worst files
    const fileIssueCount = new Map<string, number>();
    for (const issue of issues) {
      fileIssueCount.set(issue.file, (fileIssueCount.get(issue.file) || 0) + 1);
    }

    const worstFiles = Array.from(fileIssueCount.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([file, count]) => ({
        file,
        score: Math.max(0, 100 - count * 10),
        issueCount: count
      }));

    return {
      filesAnalyzed: files.length,
      filesWithIssues,
      passRate,
      issuesByCategory,
      issuesBySeverity,
      mostCommonIssues,
      worstFiles
    };
  }

  /**
   * Calculate overall quality score
   */
  private calculateOverallScore(
    metrics: QualityMetrics,
    issues: QualityIssue[],
    vulnerabilities: SecurityVulnerability[]
  ): number {
    let score = 100;

    // Deduct for issues
    score -= metrics.criticalIssues * 20;
    score -= metrics.highIssues * 10;
    score -= metrics.mediumIssues * 5;
    score -= metrics.lowIssues * 2;

    // Deduct for complexity
    if (metrics.averageCyclomatic > 10) {
      score -= (metrics.averageCyclomatic - 10) * 2;
    }

    // Deduct for poor documentation
    if (metrics.documentationCoverage < 50) {
      score -= (50 - metrics.documentationCoverage) * 0.3;
    }

    // Deduct for type safety issues
    if (metrics.typeSafety < 80) {
      score -= (80 - metrics.typeSafety) * 0.5;
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Generate recommendations
   */
  private generateRecommendations(
    issues: QualityIssue[],
    vulnerabilities: SecurityVulnerability[],
    metrics: QualityMetrics
  ): string[] {
    const recs: string[] = [];

    if (metrics.criticalIssues > 0) {
      recs.push(`Address ${metrics.criticalIssues} critical issues immediately`);
    }

    if (vulnerabilities.length > 0) {
      recs.push(`Fix ${vulnerabilities.length} security vulnerabilities`);
    }

    if (metrics.averageCyclomatic > 10) {
      recs.push(`Reduce code complexity (avg: ${metrics.averageCyclomatic}) by refactoring`);
    }

    if (metrics.documentationCoverage < 70) {
      recs.push(`Improve documentation coverage (${metrics.documentationCoverage}%) by adding JSDoc comments`);
    }

    if (metrics.anyUsage > 10) {
      recs.push(`Replace ${metrics.anyUsage} "any" types with specific types`);
    }

    const autoFixable = issues.filter(i => i.autoFixable).length;
    if (autoFixable > 0) {
      recs.push(`${autoFixable} issues can be auto-fixed`);
    }

    if (metrics.maintainabilityIndex < 50) {
      recs.push('Code maintainability is low - consider refactoring');
    }

    return recs;
  }

  /**
   * Evaluate quality gate
   */
  async evaluateQualityGate(
    result: QualityVerificationResult,
    gate: QualityGate
  ): Promise<QualityGateResult> {
    const checks: Array<{
      name: string;
      passed: boolean;
      actual: number;
      threshold: number;
      message: string;
    }> = [];

    // Check minimum score
    const scoreCheck = result.overallScore >= gate.thresholds.minScore;
    checks.push({
      name: 'Minimum Score',
      passed: scoreCheck,
      actual: result.overallScore,
      threshold: gate.thresholds.minScore,
      message: scoreCheck
        ? `Score ${result.overallScore} meets minimum ${gate.thresholds.minScore}`
        : `Score ${result.overallScore} below minimum ${gate.thresholds.minScore}`
    });

    // Check critical issues
    const criticalCheck = result.metrics.criticalIssues <= gate.thresholds.maxCriticalIssues;
    checks.push({
      name: 'Critical Issues',
      passed: criticalCheck,
      actual: result.metrics.criticalIssues,
      threshold: gate.thresholds.maxCriticalIssues,
      message: criticalCheck
        ? `${result.metrics.criticalIssues} critical issues within limit`
        : `${result.metrics.criticalIssues} critical issues exceed limit of ${gate.thresholds.maxCriticalIssues}`
    });

    // Check high issues
    const highCheck = result.metrics.highIssues <= gate.thresholds.maxHighIssues;
    checks.push({
      name: 'High Severity Issues',
      passed: highCheck,
      actual: result.metrics.highIssues,
      threshold: gate.thresholds.maxHighIssues,
      message: highCheck
        ? `${result.metrics.highIssues} high issues within limit`
        : `${result.metrics.highIssues} high issues exceed limit of ${gate.thresholds.maxHighIssues}`
    });

    // Check complexity
    const complexityCheck = result.metrics.averageCyclomatic <= gate.thresholds.maxComplexity;
    checks.push({
      name: 'Code Complexity',
      passed: complexityCheck,
      actual: result.metrics.averageCyclomatic,
      threshold: gate.thresholds.maxComplexity,
      message: complexityCheck
        ? `Complexity ${result.metrics.averageCyclomatic} within limit`
        : `Complexity ${result.metrics.averageCyclomatic} exceeds limit of ${gate.thresholds.maxComplexity}`
    });

    const passed = checks.every(c => c.passed);

    return {
      passed,
      gate,
      checks,
      blocksDeployment: !passed && gate.blockOnFailure
    };
  }

  // === Helper Methods ===

  private normalizeOptions(options: QualityVerificationOptions): QualityVerificationOptions {
    return {
      runESLint: options.runESLint ?? true,
      checkComplexity: options.checkComplexity ?? true,
      runSecurityScan: options.runSecurityScan ?? true,
      checkTypeScript: options.checkTypeScript ?? true,
      checkPerformance: options.checkPerformance ?? false,
      requireDocumentation: options.requireDocumentation ?? false,
      autoFix: options.autoFix ?? false,
      strictMode: options.strictMode ?? false,
      includeWarnings: options.includeWarnings ?? true,
      cyclomaticThreshold: options.cyclomaticThreshold ?? 10,
      cognitiveThreshold: options.cognitiveThreshold ?? 15,
      minDocumentationCoverage: options.minDocumentationCoverage ?? 70,
      ignoreFiles: options.ignoreFiles ?? [],
      ...options
    };
  }

  private async findSourceFiles(projectPath: string): Promise<string[]> {
    const files: string[] = [];
    const extensions = ['.ts', '.tsx', '.js', '.jsx'];

    const walk = async (dir: string): Promise<void> => {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });

        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);

          // Skip node_modules, dist, etc.
          if (entry.isDirectory()) {
            if (!['node_modules', 'dist', 'build', '.git', 'coverage'].includes(entry.name)) {
              await walk(fullPath);
            }
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name);
            if (extensions.includes(ext)) {
              files.push(fullPath);
            }
          }
        }
      } catch (error) {
        // Skip directories we can't read
      }
    };

    await walk(projectPath);
    return files;
  }

  private getComplexitySeverity(
    complexity: number,
    threshold: number
  ): QualitySeverity {
    const ratio = complexity / threshold;
    if (ratio >= 3) return 'critical';
    if (ratio >= 2) return 'high';
    if (ratio >= 1.5) return 'medium';
    return 'low';
  }
}
