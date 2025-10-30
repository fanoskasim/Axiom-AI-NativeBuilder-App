/**
 * Security Scanner
 * 
 * Pre-execution security scanning for AI-generated code:
 * - Static code analysis
 * - Vulnerability detection
 * - Malicious pattern recognition
 * - Dependency security checks
 * - OWASP compliance validation
 * - Risk scoring
 * 
 * Security Checks:
 * - Injection vulnerabilities (SQL, Command, XSS)
 * - Insecure dependencies
 * - Hardcoded secrets
 * - Unsafe functions
 * - Resource exhaustion risks
 */

import { logger } from '@axiom/shared-layer';

// ============================================================================
// Types and Interfaces
// ============================================================================

export enum SecuritySeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info',
}

export enum VulnerabilityType {
  SQL_INJECTION = 'sql_injection',
  COMMAND_INJECTION = 'command_injection',
  XSS = 'xss',
  PATH_TRAVERSAL = 'path_traversal',
  INSECURE_DESERIALIZATION = 'insecure_deserialization',
  HARDCODED_SECRET = 'hardcoded_secret',
  UNSAFE_FUNCTION = 'unsafe_function',
  RESOURCE_EXHAUSTION = 'resource_exhaustion',
  INSECURE_DEPENDENCY = 'insecure_dependency',
  INSUFFICIENT_VALIDATION = 'insufficient_validation',
}

export interface SecurityFinding {
  id: string;
  type: VulnerabilityType;
  severity: SecuritySeverity;
  title: string;
  description: string;
  location: {
    file?: string;
    line?: number;
    column?: number;
    snippet?: string;
  };
  recommendation: string;
  cweId?: string; // Common Weakness Enumeration ID
  references?: string[];
}

export interface ScanResult {
  scanId: string;
  timestamp: Date;
  passed: boolean;
  riskScore: number; // 0-100
  findings: SecurityFinding[];
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  scannedFiles: number;
  duration: number;
}

export interface ScanConfig {
  includePatterns?: string[];
  excludePatterns?: string[];
  severityThreshold?: SecuritySeverity;
  failOnFindings?: boolean;
  checkDependencies?: boolean;
}

// ============================================================================
// Security Scanner
// ============================================================================

export class SecurityScanner {
  private scanHistory: Map<string, ScanResult> = new Map();
  private readonly maxHistorySize = 1000;

  /**
   * Scan code for security vulnerabilities
   */
  async scanCode(
    code: string,
    language: string,
    config: ScanConfig = {}
  ): Promise<ScanResult> {
    const scanId = this.generateScanId();
    const startTime = Date.now();

    try {
      logger.info('Starting security scan', { scanId, language });

      const findings: SecurityFinding[] = [];

      // Run all security checks
      findings.push(...this.checkInjectionVulnerabilities(code));
      findings.push(...this.checkUnsafeFunctions(code));
      findings.push(...this.checkHardcodedSecrets(code));
      findings.push(...this.checkResourceExhaustion(code));
      findings.push(...this.checkInsecurePatterns(code));

      // Filter by severity threshold if specified
      let filteredFindings = findings;
      if (config.severityThreshold) {
        filteredFindings = this.filterBySeverity(findings, config.severityThreshold);
      }

      // Calculate risk score
      const riskScore = this.calculateRiskScore(filteredFindings);

      // Build summary
      const summary = {
        critical: filteredFindings.filter(f => f.severity === SecuritySeverity.CRITICAL).length,
        high: filteredFindings.filter(f => f.severity === SecuritySeverity.HIGH).length,
        medium: filteredFindings.filter(f => f.severity === SecuritySeverity.MEDIUM).length,
        low: filteredFindings.filter(f => f.severity === SecuritySeverity.LOW).length,
        info: filteredFindings.filter(f => f.severity === SecuritySeverity.INFO).length,
      };

      const passed = config.failOnFindings
        ? filteredFindings.length === 0
        : summary.critical === 0 && summary.high === 0;

      const result: ScanResult = {
        scanId,
        timestamp: new Date(),
        passed,
        riskScore,
        findings: filteredFindings,
        summary,
        scannedFiles: 1,
        duration: Date.now() - startTime,
      };

      // Store in history
      this.scanHistory.set(scanId, result);
      this.pruneHistory();

      logger.info('Security scan completed', {
        scanId,
        passed,
        riskScore,
        findingsCount: filteredFindings.length,
      });

      return result;
    } catch (error) {
      logger.error('Security scan failed', { scanId, error });
      throw error;
    }
  }

  /**
   * Check for injection vulnerabilities
   */
  private checkInjectionVulnerabilities(code: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];

    // SQL Injection patterns
    const sqlPatterns = [
      { pattern: /\$\{[^}]*\}.*(?:SELECT|INSERT|UPDATE|DELETE)/i, desc: 'Template literal in SQL query' },
      { pattern: /['"].*\+.*['"].*(?:SELECT|INSERT|UPDATE|DELETE)/i, desc: 'String concatenation in SQL' },
      { pattern: /query\s*\(\s*['"`].*\$\{/i, desc: 'Unsafe SQL query construction' },
    ];

    sqlPatterns.forEach(({ pattern, desc }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.SQL_INJECTION,
          severity: SecuritySeverity.HIGH,
          title: 'Potential SQL Injection',
          description: desc,
          location: this.findLocation(code, pattern),
          recommendation: 'Use parameterized queries or prepared statements',
          cweId: 'CWE-89',
          references: ['https://owasp.org/www-community/attacks/SQL_Injection'],
        });
      }
    });

    // Command Injection patterns
    const cmdPatterns = [
      { pattern: /exec\s*\(\s*['"`].*\$\{/i, desc: 'Template literal in exec()' },
      { pattern: /spawn\s*\(\s*['"`].*\+/i, desc: 'String concatenation in spawn()' },
      { pattern: /child_process\.(exec|spawn)\s*\(/i, desc: 'Potentially unsafe command execution' },
    ];

    cmdPatterns.forEach(({ pattern, desc }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.COMMAND_INJECTION,
          severity: SecuritySeverity.CRITICAL,
          title: 'Potential Command Injection',
          description: desc,
          location: this.findLocation(code, pattern),
          recommendation: 'Avoid executing shell commands with user input. Use safe APIs.',
          cweId: 'CWE-78',
          references: ['https://owasp.org/www-community/attacks/Command_Injection'],
        });
      }
    });

    // XSS patterns
    const xssPatterns = [
      { pattern: /innerHTML\s*=\s*(?!['"])/i, desc: 'Unsafe innerHTML assignment' },
      { pattern: /document\.write\s*\(/i, desc: 'Unsafe document.write()' },
      { pattern: /eval\s*\(/i, desc: 'Unsafe eval() usage' },
      { pattern: /dangerouslySetInnerHTML/i, desc: 'React dangerouslySetInnerHTML without sanitization' },
    ];

    xssPatterns.forEach(({ pattern, desc }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.XSS,
          severity: SecuritySeverity.HIGH,
          title: 'Potential Cross-Site Scripting (XSS)',
          description: desc,
          location: this.findLocation(code, pattern),
          recommendation: 'Sanitize user input and use safe DOM manipulation methods',
          cweId: 'CWE-79',
          references: ['https://owasp.org/www-community/attacks/xss/'],
        });
      }
    });

    return findings;
  }

  /**
   * Check for unsafe functions
   */
  private checkUnsafeFunctions(code: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];

    const unsafeFunctions = [
      { pattern: /eval\s*\(/i, name: 'eval()', severity: SecuritySeverity.CRITICAL },
      { pattern: /Function\s*\(/i, name: 'Function()', severity: SecuritySeverity.HIGH },
      { pattern: /setTimeout\s*\(\s*['"`]/i, name: 'setTimeout with string', severity: SecuritySeverity.MEDIUM },
      { pattern: /setInterval\s*\(\s*['"`]/i, name: 'setInterval with string', severity: SecuritySeverity.MEDIUM },
      { pattern: /\.innerHTML\s*=/i, name: 'innerHTML', severity: SecuritySeverity.MEDIUM },
      { pattern: /document\.write/i, name: 'document.write', severity: SecuritySeverity.MEDIUM },
    ];

    unsafeFunctions.forEach(({ pattern, name, severity }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.UNSAFE_FUNCTION,
          severity,
          title: `Unsafe Function: ${name}`,
          description: `Use of ${name} can lead to security vulnerabilities`,
          location: this.findLocation(code, pattern),
          recommendation: `Avoid using ${name}. Use safer alternatives.`,
          cweId: 'CWE-95',
        });
      }
    });

    return findings;
  }

  /**
   * Check for hardcoded secrets
   */
  private checkHardcodedSecrets(code: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];

    const secretPatterns = [
      { pattern: /(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]+['"]/i, name: 'Password' },
      { pattern: /(?:api[_-]?key|apikey)\s*[:=]\s*['"][^'"]+['"]/i, name: 'API Key' },
      { pattern: /(?:secret|token)\s*[:=]\s*['"][^'"]{20,}['"]/i, name: 'Secret/Token' },
      { pattern: /(?:aws|azure|gcp)[_-]?(?:key|secret)\s*[:=]\s*['"][^'"]+['"]/i, name: 'Cloud Credentials' },
      { pattern: /(?:private[_-]?key)\s*[:=]\s*['"][^'"]+['"]/i, name: 'Private Key' },
    ];

    secretPatterns.forEach(({ pattern, name }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.HARDCODED_SECRET,
          severity: SecuritySeverity.CRITICAL,
          title: `Hardcoded Secret: ${name}`,
          description: `Hardcoded ${name.toLowerCase()} detected in source code`,
          location: this.findLocation(code, pattern),
          recommendation: 'Use environment variables or secret management systems',
          cweId: 'CWE-798',
          references: ['https://owasp.org/www-community/vulnerabilities/Use_of_hard-coded_password'],
        });
      }
    });

    return findings;
  }

  /**
   * Check for resource exhaustion risks
   */
  private checkResourceExhaustion(code: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];

    const exhaustionPatterns = [
      { pattern: /while\s*\(\s*true\s*\)/i, desc: 'Infinite loop detected' },
      { pattern: /for\s*\(\s*;\s*;\s*\)/i, desc: 'Infinite loop detected' },
      { pattern: /(?:setInterval|setTimeout)\s*\([^)]*,\s*0\s*\)/i, desc: 'Zero-delay timer' },
      { pattern: /new Array\s*\(\s*\d{7,}\s*\)/i, desc: 'Large array allocation' },
      { pattern: /Buffer\.alloc\s*\(\s*\d{7,}\s*\)/i, desc: 'Large buffer allocation' },
    ];

    exhaustionPatterns.forEach(({ pattern, desc }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type: VulnerabilityType.RESOURCE_EXHAUSTION,
          severity: SecuritySeverity.HIGH,
          title: 'Resource Exhaustion Risk',
          description: desc,
          location: this.findLocation(code, pattern),
          recommendation: 'Implement resource limits and avoid unbounded operations',
          cweId: 'CWE-400',
        });
      }
    });

    return findings;
  }

  /**
   * Check for other insecure patterns
   */
  private checkInsecurePatterns(code: string): SecurityFinding[] {
    const findings: SecurityFinding[] = [];

    const insecurePatterns = [
      {
        pattern: /require\s*\(\s*['"]https?:\/\//i,
        type: VulnerabilityType.INSECURE_DEPENDENCY,
        severity: SecuritySeverity.HIGH,
        title: 'Remote Code Loading',
        desc: 'Loading code from remote URL',
      },
      {
        pattern: /JSON\.parse\s*\([^)]*req\./i,
        type: VulnerabilityType.INSECURE_DESERIALIZATION,
        severity: SecuritySeverity.MEDIUM,
        title: 'Unsafe Deserialization',
        desc: 'Parsing user input without validation',
      },
      {
        pattern: /fs\.(readFile|writeFile).*req\./i,
        type: VulnerabilityType.PATH_TRAVERSAL,
        severity: SecuritySeverity.HIGH,
        title: 'Path Traversal Risk',
        desc: 'File operation with user input',
      },
    ];

    insecurePatterns.forEach(({ pattern, type, severity, title, desc }) => {
      if (pattern.test(code)) {
        findings.push({
          id: this.generateFindingId(),
          type,
          severity,
          title,
          description: desc,
          location: this.findLocation(code, pattern),
          recommendation: 'Validate and sanitize all user input',
        });
      }
    });

    return findings;
  }

  /**
   * Calculate risk score based on findings
   */
  private calculateRiskScore(findings: SecurityFinding[]): number {
    const weights = {
      [SecuritySeverity.CRITICAL]: 40,
      [SecuritySeverity.HIGH]: 20,
      [SecuritySeverity.MEDIUM]: 10,
      [SecuritySeverity.LOW]: 5,
      [SecuritySeverity.INFO]: 1,
    };

    const score = findings.reduce((total, finding) => {
      return total + weights[finding.severity];
    }, 0);

    return Math.min(100, score);
  }

  /**
   * Filter findings by severity threshold
   */
  private filterBySeverity(
    findings: SecurityFinding[],
    threshold: SecuritySeverity
  ): SecurityFinding[] {
    const severityOrder = {
      [SecuritySeverity.CRITICAL]: 4,
      [SecuritySeverity.HIGH]: 3,
      [SecuritySeverity.MEDIUM]: 2,
      [SecuritySeverity.LOW]: 1,
      [SecuritySeverity.INFO]: 0,
    };

    const thresholdLevel = severityOrder[threshold];

    return findings.filter(f => severityOrder[f.severity] >= thresholdLevel);
  }

  /**
   * Find location of pattern in code
   */
  private findLocation(code: string, pattern: RegExp): SecurityFinding['location'] {
    const match = code.match(pattern);
    
    if (!match || !match.index) {
      return {};
    }

    const lines = code.substring(0, match.index).split('\n');
    const line = lines.length;
    const column = lines[lines.length - 1].length + 1;
    const snippet = code.substring(match.index, match.index + 100);

    return { line, column, snippet };
  }

  /**
   * Get scan history
   */
  getScanHistory(limit?: number): ScanResult[] {
    const results = Array.from(this.scanHistory.values())
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return limit ? results.slice(0, limit) : results;
  }

  /**
   * Get scan by ID
   */
  getScan(scanId: string): ScanResult | undefined {
    return this.scanHistory.get(scanId);
  }

  /**
   * Generate security report
   */
  generateReport(scanResult: ScanResult): string {
    const lines: string[] = [];
    
    lines.push('# Security Scan Report');
    lines.push(`Scan ID: ${scanResult.scanId}`);
    lines.push(`Timestamp: ${scanResult.timestamp.toISOString()}`);
    lines.push(`Status: ${scanResult.passed ? '✅ PASSED' : '❌ FAILED'}`);
    lines.push(`Risk Score: ${scanResult.riskScore}/100`);
    lines.push('');

    lines.push('## Summary');
    lines.push(`- Critical: ${scanResult.summary.critical}`);
    lines.push(`- High: ${scanResult.summary.high}`);
    lines.push(`- Medium: ${scanResult.summary.medium}`);
    lines.push(`- Low: ${scanResult.summary.low}`);
    lines.push(`- Info: ${scanResult.summary.info}`);
    lines.push('');

    if (scanResult.findings.length > 0) {
      lines.push('## Findings');
      scanResult.findings.forEach((finding, index) => {
        lines.push(`\n### ${index + 1}. ${finding.title}`);
        lines.push(`**Severity**: ${finding.severity.toUpperCase()}`);
        lines.push(`**Type**: ${finding.type}`);
        lines.push(`**Description**: ${finding.description}`);
        if (finding.location.line) {
          lines.push(`**Location**: Line ${finding.location.line}`);
        }
        lines.push(`**Recommendation**: ${finding.recommendation}`);
        if (finding.cweId) {
          lines.push(`**CWE**: ${finding.cweId}`);
        }
      });
    }

    return lines.join('\n');
  }

  // ============================================================================
  // Private Helper Methods
  // ============================================================================

  private generateScanId(): string {
    return `scan_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private generateFindingId(): string {
    return `finding_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  private pruneHistory(): void {
    if (this.scanHistory.size <= this.maxHistorySize) {
      return;
    }

    const sorted = Array.from(this.scanHistory.entries())
      .sort((a, b) => b[1].timestamp.getTime() - a[1].timestamp.getTime());

    this.scanHistory.clear();
    sorted.slice(0, this.maxHistorySize).forEach(([id, result]) => {
      this.scanHistory.set(id, result);
    });
  }
}

// Export singleton instance
export const securityScanner = new SecurityScanner();
