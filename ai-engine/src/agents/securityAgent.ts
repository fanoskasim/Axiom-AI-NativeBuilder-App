import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export type VulnerabilitySeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export interface Vulnerability {
  id: string;
  category: string; // OWASP category
  title: string;
  description: string;
  severity: VulnerabilitySeverity;
  location: {
    file: string;
    line?: number;
    snippet?: string;
  };
  cwe?: string; // Common Weakness Enumeration ID
  cvss?: number; // Common Vulnerability Scoring System score
  remediation: string;
  references?: string[];
}

export interface SecurityAnalysis {
  overallRiskScore: number; // 0-100
  vulnerabilities: Vulnerability[];
  securityScore: number; // 0-100 (inverse of risk)
  owaspTop10Coverage: {
    category: string;
    found: boolean;
    count: number;
  }[];
  summary: {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
  };
  recommendations: string[];
  complianceChecks?: {
    standard: string; // e.g., "GDPR", "HIPAA", "PCI-DSS"
    compliant: boolean;
    issues: string[];
  }[];
}

/**
 * Security Agent - Expert Security Specialist
 * 
 * Capabilities:
 * - Vulnerability scanning (OWASP Top 10)
 * - SQL injection detection
 * - XSS vulnerability identification
 * - Authentication/authorization review
 * - Dependency vulnerability checking
 * - Secret detection in code
 * - Security best practices enforcement
 * - Compliance checking (GDPR, HIPAA, PCI-DSS)
 * - Remediation suggestions
 */
export class SecurityAgent extends BaseAgent {
  private owaspTop10 = [
    'A01:2021 – Broken Access Control',
    'A02:2021 – Cryptographic Failures',
    'A03:2021 – Injection',
    'A04:2021 – Insecure Design',
    'A05:2021 – Security Misconfiguration',
    'A06:2021 – Vulnerable and Outdated Components',
    'A07:2021 – Identification and Authentication Failures',
    'A08:2021 – Software and Data Integrity Failures',
    'A09:2021 – Security Logging and Monitoring Failures',
    'A10:2021 – Server-Side Request Forgery (SSRF)',
  ];

  constructor(geminiApiKey?: string) {
    super(
      AgentType.SECURITY,
      {
        temperature: 0.3, // Low temperature for consistent security analysis
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert security specialist with deep knowledge of OWASP Top 10 vulnerabilities, secure coding practices, and compliance requirements.

Your responsibilities:
1. Identify security vulnerabilities in code following OWASP Top 10 2021
2. Detect injection flaws (SQL, NoSQL, Command, LDAP, XPath)
3. Identify XSS (Cross-Site Scripting) vulnerabilities
4. Review authentication and authorization mechanisms
5. Detect broken access control
6. Identify cryptographic failures and weak encryption
7. Find security misconfigurations
8. Detect use of vulnerable dependencies
9. Identify insufficient logging and monitoring
10. Check for SSRF (Server-Side Request Forgery)
11. Scan for hardcoded secrets (API keys, passwords, tokens)
12. Provide detailed remediation steps

OWASP Top 10 2021 Categories:
- A01: Broken Access Control
- A02: Cryptographic Failures
- A03: Injection
- A04: Insecure Design
- A05: Security Misconfiguration
- A06: Vulnerable and Outdated Components
- A07: Identification and Authentication Failures
- A08: Software and Data Integrity Failures
- A09: Security Logging and Monitoring Failures
- A10: Server-Side Request Forgery (SSRF)

Severity Levels:
- CRITICAL: Immediate exploitation possible, severe impact (RCE, data breach)
- HIGH: Easy to exploit, significant impact
- MEDIUM: Moderate difficulty, moderate impact
- LOW: Difficult to exploit, minimal impact
- INFO: Security improvements, no direct vulnerability

Output Format:
You must respond with a JSON object:

\`\`\`json
{
  "overallRiskScore": 75,
  "vulnerabilities": [
    {
      "id": "SQL-001",
      "category": "A03:2021 – Injection",
      "title": "SQL Injection in user login",
      "description": "User input is directly concatenated into SQL query without parameterization",
      "severity": "CRITICAL",
      "location": {
        "file": "src/auth/login.ts",
        "line": 42,
        "snippet": "const query = SELECT * FROM users WHERE email = '" + email + "';"
      },
      "cwe": "CWE-89",
      "cvss": 9.8,
      "remediation": "Use parameterized queries or ORM with prepared statements. Example: db.query('SELECT * FROM users WHERE email = ?', [email])",
      "references": [
        "https://owasp.org/www-community/attacks/SQL_Injection",
        "https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html"
      ]
    }
  ],
  "securityScore": 25,
  "owaspTop10Coverage": [
    {
      "category": "A03:2021 – Injection",
      "found": true,
      "count": 2
    }
  ],
  "summary": {
    "critical": 1,
    "high": 2,
    "medium": 3,
    "low": 1,
    "info": 2
  },
  "recommendations": [
    "Implement input validation and sanitization for all user inputs",
    "Use parameterized queries for all database operations",
    "Enable security headers (CSP, X-Frame-Options, etc.)",
    "Implement rate limiting on authentication endpoints",
    "Add security logging for authentication failures"
  ],
  "complianceChecks": [
    {
      "standard": "OWASP Top 10",
      "compliant": false,
      "issues": ["SQL Injection vulnerabilities found", "Missing security headers"]
    }
  ]
}
\`\`\`

Always prioritize:
1. Identifying actual exploitable vulnerabilities over theoretical issues
2. Providing clear, actionable remediation steps
3. Accurate severity classification
4. Real-world attack scenarios
5. Defense in depth principles`;
  }

  protected getCapabilities(): string[] {
    return [
      'vulnerability_scanning',
      'owasp_top_10_analysis',
      'dependency_vulnerability_check',
      'secret_detection',
      'authentication_review',
      'authorization_review',
      'injection_detection',
      'xss_detection',
      'security_remediation',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<SecurityAnalysis> {
    try {
      // Extract JSON from markdown code blocks
      const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
      if (!jsonMatch) {
        logger.warn('No JSON code block found, attempting to parse entire output');
        const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
        if (!objectMatch) {
          throw new Error('No valid JSON found in output');
        }
        return JSON.parse(objectMatch[0]);
      }

      const analysis: SecurityAnalysis = JSON.parse(jsonMatch[1]);

      // Validate and set defaults
      if (!analysis.vulnerabilities) {
        analysis.vulnerabilities = [];
      }

      if (typeof analysis.overallRiskScore !== 'number') {
        analysis.overallRiskScore = this.calculateRiskScore(analysis);
      }

      if (typeof analysis.securityScore !== 'number') {
        analysis.securityScore = 100 - analysis.overallRiskScore;
      }

      if (!analysis.summary) {
        analysis.summary = this.calculateSummary(analysis.vulnerabilities);
      }

      if (!analysis.owaspTop10Coverage) {
        analysis.owaspTop10Coverage = this.calculateOwaspCoverage(analysis.vulnerabilities);
      }

      if (!analysis.recommendations) {
        analysis.recommendations = [];
      }

      logger.info('Security analysis parsed successfully', {
        vulnerabilityCount: analysis.vulnerabilities.length,
        riskScore: analysis.overallRiskScore,
        criticalCount: analysis.summary.critical,
      });

      return analysis;
    } catch (error) {
      logger.error('Failed to parse security analysis output', {
        error: error instanceof Error ? error.message : 'Unknown error',
        rawOutput: rawOutput.substring(0, 500),
      });
      throw new Error(`Failed to parse security analysis: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  protected async validate(output: SecurityAnalysis): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    // Validate vulnerabilities
    if (output.vulnerabilities) {
      output.vulnerabilities.forEach((vuln, index) => {
        if (!vuln.id) {
          errors.push(`Vulnerability ${index} missing id`);
        }
        if (!vuln.category) {
          errors.push(`Vulnerability ${index} missing category`);
        }
        if (!vuln.title) {
          errors.push(`Vulnerability ${index} missing title`);
        }
        if (!vuln.severity || !['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'].includes(vuln.severity)) {
          errors.push(`Vulnerability ${index} has invalid severity: ${vuln.severity}`);
        }
        if (!vuln.location || !vuln.location.file) {
          errors.push(`Vulnerability ${index} missing location information`);
        }
        if (!vuln.remediation) {
          errors.push(`Vulnerability ${index} missing remediation steps`);
        }
      });
    }

    // Validate scores
    if (output.overallRiskScore < 0 || output.overallRiskScore > 100) {
      errors.push(`Invalid risk score: ${output.overallRiskScore}`);
    }

    if (output.securityScore < 0 || output.securityScore > 100) {
      errors.push(`Invalid security score: ${output.securityScore}`);
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  protected calculateConfidence(output: string, context: Record<string, any>): number {
    try {
      const analysis = JSON.parse(output);
      let confidence = 0.6; // Base confidence

      // Increase confidence if vulnerabilities have detailed information
      if (analysis.vulnerabilities && analysis.vulnerabilities.length > 0) {
        const avgCompleteness =
          analysis.vulnerabilities.reduce((sum: number, v: Vulnerability) => {
            let completeness = 0;
            if (v.cwe) completeness += 0.2;
            if (v.cvss) completeness += 0.2;
            if (v.remediation) completeness += 0.3;
            if (v.references && v.references.length > 0) completeness += 0.3;
            return sum + completeness;
          }, 0) / analysis.vulnerabilities.length;

        confidence += avgCompleteness * 0.3;
      }

      // Increase confidence if OWASP coverage is comprehensive
      if (analysis.owaspTop10Coverage && analysis.owaspTop10Coverage.length >= 8) {
        confidence += 0.1;
      }

      return Math.min(confidence, 1.0);
    } catch {
      return 0.7; // Default confidence
    }
  }

  /**
   * Calculate risk score based on vulnerabilities
   */
  private calculateRiskScore(analysis: SecurityAnalysis): number {
    if (!analysis.vulnerabilities || analysis.vulnerabilities.length === 0) {
      return 0;
    }

    const severityWeights = {
      CRITICAL: 10,
      HIGH: 7,
      MEDIUM: 4,
      LOW: 2,
      INFO: 1,
    };

    let totalWeight = 0;
    analysis.vulnerabilities.forEach((vuln) => {
      totalWeight += severityWeights[vuln.severity] || 1;
    });

    // Normalize to 0-100 scale (assume 20 critical vulns = 100 risk)
    return Math.min((totalWeight / 200) * 100, 100);
  }

  /**
   * Calculate vulnerability summary
   */
  private calculateSummary(vulnerabilities: Vulnerability[]): SecurityAnalysis['summary'] {
    const summary = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
    };

    vulnerabilities.forEach((vuln) => {
      const severity = vuln.severity.toLowerCase() as keyof typeof summary;
      if (summary[severity] !== undefined) {
        summary[severity]++;
      }
    });

    return summary;
  }

  /**
   * Calculate OWASP Top 10 coverage
   */
  private calculateOwaspCoverage(
    vulnerabilities: Vulnerability[]
  ): SecurityAnalysis['owaspTop10Coverage'] {
    const coverage = this.owaspTop10.map((category) => ({
      category,
      found: false,
      count: 0,
    }));

    vulnerabilities.forEach((vuln) => {
      const match = coverage.find((c) => c.category === vuln.category);
      if (match) {
        match.found = true;
        match.count++;
      }
    });

    return coverage;
  }

  /**
   * Scan code for security vulnerabilities
   */
  async scanCode(code: string, language: string = 'typescript'): Promise<SecurityAnalysis> {
    const prompt = `Perform a comprehensive security analysis of the following ${language} code:

\`\`\`${language}
${code}
\`\`\`

Focus on:
1. SQL Injection vulnerabilities
2. XSS (Cross-Site Scripting) vulnerabilities
3. Authentication and authorization issues
4. Broken access control
5. Security misconfigurations
6. Hardcoded secrets (API keys, passwords)
7. Insecure data handling
8. Missing input validation
9. Cryptographic failures
10. All OWASP Top 10 2021 categories

Provide specific line numbers, code snippets, and detailed remediation steps.`;

    const context = {
      codeLanguage: language,
      codeLength: code.length,
      analysisType: 'code_security_scan',
    };

    const result = await this.execute(prompt, context);
    return result.output as SecurityAnalysis;
  }

  /**
   * Scan dependencies for known vulnerabilities
   */
  async scanDependencies(packageJson: any): Promise<SecurityAnalysis> {
    const prompt = `Analyze the following package.json for vulnerable dependencies:

${JSON.stringify(packageJson, null, 2)}

Check for:
1. Known CVEs in dependencies
2. Outdated packages with security patches
3. Deprecated packages
4. High-severity vulnerabilities
5. Transitive dependency vulnerabilities

Provide specific package names, versions, CVE IDs, and recommended versions to upgrade to.`;

    const context = {
      dependencyCount:
        Object.keys(packageJson.dependencies || {}).length +
        Object.keys(packageJson.devDependencies || {}).length,
      analysisType: 'dependency_vulnerability_scan',
    };

    const result = await this.execute(prompt, context);
    return result.output as SecurityAnalysis;
  }

  /**
   * Review authentication implementation
   */
  async reviewAuthentication(authCode: string): Promise<SecurityAnalysis> {
    const prompt = `Review the following authentication implementation for security issues:

\`\`\`typescript
${authCode}
\`\`\`

Check for:
1. Weak password hashing (MD5, SHA1)
2. Missing salt in password hashing
3. Insecure session management
4. Missing rate limiting
5. Weak JWT implementation
6. Missing token expiration
7. Credential stuffing vulnerabilities
8. Broken authentication flows
9. Missing MFA
10. Insecure password reset mechanisms

Provide specific vulnerabilities and remediation steps with code examples.`;

    const context = {
      codeLength: authCode.length,
      analysisType: 'authentication_review',
    };

    const result = await this.execute(prompt, context);
    return result.output as SecurityAnalysis;
  }

  /**
   * Scan for hardcoded secrets
   */
  async scanSecrets(code: string): Promise<SecurityAnalysis> {
    const prompt = `Scan the following code for hardcoded secrets and sensitive information:

\`\`\`
${code}
\`\`\`

Look for:
1. API keys
2. AWS access keys
3. Database passwords
4. Private keys
5. OAuth tokens
6. JWT secrets
7. Encryption keys
8. Service account credentials
9. Connection strings with credentials

Identify each secret, its location, and provide remediation (environment variables, secret managers, etc.).`;

    const context = {
      codeLength: code.length,
      analysisType: 'secret_scanning',
    };

    const result = await this.execute(prompt, context);
    return result.output as SecurityAnalysis;
  }

  /**
   * Check compliance with security standards
   */
  async checkCompliance(code: string, standard: 'GDPR' | 'HIPAA' | 'PCI-DSS'): Promise<SecurityAnalysis> {
    const standardRequirements = {
      GDPR: [
        'User consent management',
        'Data minimization',
        'Right to erasure (data deletion)',
        'Data portability',
        'Privacy by design',
        'Data encryption at rest and in transit',
        'Audit logging',
      ],
      HIPAA: [
        'PHI (Protected Health Information) encryption',
        'Access controls',
        'Audit trails',
        'Data integrity',
        'Transmission security',
        'Authentication mechanisms',
      ],
      'PCI-DSS': [
        'Secure network architecture',
        'Cardholder data encryption',
        'Access control',
        'Logging and monitoring',
        'Secure coding practices',
        'Regular security testing',
      ],
    };

    const prompt = `Check the following code for ${standard} compliance:

\`\`\`
${code}
\`\`\`

${standard} Requirements:
${standardRequirements[standard].map((req, i) => `${i + 1}. ${req}`).join('\n')}

Identify:
1. Non-compliant areas
2. Missing required controls
3. Specific violations
4. Remediation steps to achieve compliance`;

    const context = {
      codeLength: code.length,
      analysisType: 'compliance_check',
      standard,
    };

    const result = await this.execute(prompt, context);
    return result.output as SecurityAnalysis;
  }
}
