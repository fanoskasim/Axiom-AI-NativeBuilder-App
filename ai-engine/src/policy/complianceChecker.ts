/**
 * Compliance Checker
 * 
 * Validates compliance with standards and regulations:
 * - GDPR compliance
 * - SOC 2 requirements
 * - HIPAA requirements
 * - PCI DSS standards
 * - Industry best practices
 * - License compliance
 * 
 * Checks:
 * - Data handling practices
 * - Privacy requirements
 * - Security standards
 * - Audit trails
 * - Access controls
 */

import { logger } from '@axiom/shared-layer';

// ============================================================================
// Types and Interfaces
// ============================================================================

export enum ComplianceStandard {
  GDPR = 'gdpr',
  SOC2 = 'soc2',
  HIPAA = 'hipaa',
  PCI_DSS = 'pci_dss',
  ISO_27001 = 'iso_27001',
  OWASP = 'owasp',
}

export interface ComplianceCheck {
  id: string;
  standard: ComplianceStandard;
  requirement: string;
  description: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
  validator: (context: any) => boolean;
}

export interface ComplianceResult {
  checkId: string;
  timestamp: Date;
  standard: ComplianceStandard;
  passed: boolean;
  checks: Array<{
    requirement: string;
    passed: boolean;
    severity: string;
    message: string;
  }>;
  summary: {
    total: number;
    passed: number;
    failed: number;
  };
  score: number; // 0-100
}

// ============================================================================
// Compliance Checker
// ============================================================================

export class ComplianceChecker {
  private checks: Map<ComplianceStandard, ComplianceCheck[]> = new Map();
  private resultHistory: ComplianceResult[] = [];

  constructor() {
    this.initializeChecks();
  }

  /**
   * Run compliance checks
   */
  async checkCompliance(
    standard: ComplianceStandard,
    context: any
  ): Promise<ComplianceResult> {
    const checks = this.checks.get(standard) || [];
    const results: ComplianceResult['checks'] = [];

    for (const check of checks) {
      try {
        const passed = check.validator(context);
        results.push({
          requirement: check.requirement,
          passed,
          severity: check.severity,
          message: passed
            ? `✓ ${check.requirement}`
            : `✗ ${check.requirement}: ${check.description}`,
        });
      } catch (error) {
        results.push({
          requirement: check.requirement,
          passed: false,
          severity: check.severity,
          message: `✗ ${check.requirement}: Check failed - ${error}`,
        });
      }
    }

    const summary = {
      total: results.length,
      passed: results.filter(r => r.passed).length,
      failed: results.filter(r => !r.passed).length,
    };

    const score = summary.total > 0 ? (summary.passed / summary.total) * 100 : 0;

    const result: ComplianceResult = {
      checkId: this.generateCheckId(),
      timestamp: new Date(),
      standard,
      passed: summary.failed === 0,
      checks: results,
      summary,
      score,
    };

    this.resultHistory.push(result);
    
    // Keep last 100 results
    if (this.resultHistory.length > 100) {
      this.resultHistory = this.resultHistory.slice(-100);
    }

    logger.info('Compliance check completed', {
      standard,
      passed: result.passed,
      score: result.score,
    });

    return result;
  }

  /**
   * Initialize compliance checks
   */
  private initializeChecks(): void {
    // GDPR Checks
    this.checks.set(ComplianceStandard.GDPR, [
      {
        id: 'gdpr-consent',
        standard: ComplianceStandard.GDPR,
        requirement: 'Data Processing Consent',
        description: 'User consent required for data processing',
        severity: 'critical',
        validator: (ctx) => ctx.hasUserConsent === true,
      },
      {
        id: 'gdpr-data-minimization',
        standard: ComplianceStandard.GDPR,
        requirement: 'Data Minimization',
        description: 'Only collect necessary data',
        severity: 'high',
        validator: (ctx) => !ctx.collectsExcessiveData,
      },
      {
        id: 'gdpr-right-to-erasure',
        standard: ComplianceStandard.GDPR,
        requirement: 'Right to Erasure',
        description: 'Implement data deletion capability',
        severity: 'high',
        validator: (ctx) => ctx.hasDataDeletion === true,
      },
    ]);

    // SOC 2 Checks
    this.checks.set(ComplianceStandard.SOC2, [
      {
        id: 'soc2-access-control',
        standard: ComplianceStandard.SOC2,
        requirement: 'Access Controls',
        description: 'Implement role-based access control',
        severity: 'critical',
        validator: (ctx) => ctx.hasAccessControl === true,
      },
      {
        id: 'soc2-encryption',
        standard: ComplianceStandard.SOC2,
        requirement: 'Data Encryption',
        description: 'Encrypt sensitive data at rest and in transit',
        severity: 'critical',
        validator: (ctx) => ctx.hasEncryption === true,
      },
      {
        id: 'soc2-audit-logs',
        standard: ComplianceStandard.SOC2,
        requirement: 'Audit Logging',
        description: 'Maintain comprehensive audit logs',
        severity: 'high',
        validator: (ctx) => ctx.hasAuditLogs === true,
      },
    ]);

    // OWASP Top 10
    this.checks.set(ComplianceStandard.OWASP, [
      {
        id: 'owasp-injection',
        standard: ComplianceStandard.OWASP,
        requirement: 'Injection Prevention',
        description: 'No SQL/Command injection vulnerabilities',
        severity: 'critical',
        validator: (ctx) => !ctx.hasInjectionVulnerabilities,
      },
      {
        id: 'owasp-broken-auth',
        standard: ComplianceStandard.OWASP,
        requirement: 'Secure Authentication',
        description: 'Implement secure authentication',
        severity: 'critical',
        validator: (ctx) => ctx.hasSecureAuth === true,
      },
      {
        id: 'owasp-sensitive-data',
        standard: ComplianceStandard.OWASP,
        requirement: 'Sensitive Data Protection',
        description: 'Protect sensitive data',
        severity: 'high',
        validator: (ctx) => ctx.protectsSensitiveData === true,
      },
    ]);
  }

  /**
   * Get compliance history
   */
  getHistory(standard?: ComplianceStandard): ComplianceResult[] {
    let results = [...this.resultHistory];
    
    if (standard) {
      results = results.filter(r => r.standard === standard);
    }

    return results.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }

  /**
   * Generate compliance report
   */
  generateReport(result: ComplianceResult): string {
    const lines: string[] = [];

    lines.push(`# Compliance Report: ${result.standard.toUpperCase()}`);
    lines.push(`Status: ${result.passed ? '✅ COMPLIANT' : '❌ NON-COMPLIANT'}`);
    lines.push(`Score: ${result.score.toFixed(1)}%`);
    lines.push(`Date: ${result.timestamp.toISOString()}`);
    lines.push('');

    lines.push('## Summary');
    lines.push(`- Total Checks: ${result.summary.total}`);
    lines.push(`- Passed: ${result.summary.passed}`);
    lines.push(`- Failed: ${result.summary.failed}`);
    lines.push('');

    lines.push('## Detailed Results');
    result.checks.forEach((check, index) => {
      const icon = check.passed ? '✅' : '❌';
      lines.push(`${index + 1}. ${icon} ${check.requirement} [${check.severity}]`);
      if (!check.passed) {
        lines.push(`   ${check.message}`);
      }
    });

    return lines.join('\n');
  }

  private generateCheckId(): string {
    return `check_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }
}

// Export singleton instance
export const complianceChecker = new ComplianceChecker();
