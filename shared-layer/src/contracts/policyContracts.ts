import { z } from 'zod';

/**
 * Policy Contracts
 * Schemas for policy management, enforcement, and compliance
 */

/**
 * Policy Type
 */
export enum PolicyType {
  SECURITY = 'security',
  QUALITY = 'quality',
  COMPLIANCE = 'compliance',
  RESOURCE = 'resource',
  ACCESS = 'access',
  DATA = 'data',
}

/**
 * Policy Severity
 */
export enum PolicySeverity {
  CRITICAL = 'critical',
  HIGH = 'high',
  MEDIUM = 'medium',
  LOW = 'low',
  INFO = 'info',
}

/**
 * Policy Action
 */
export enum PolicyAction {
  BLOCK = 'block',
  WARN = 'warn',
  LOG = 'log',
  NOTIFY = 'notify',
}

/**
 * Policy Rule Schema
 */
export const PolicyRuleSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  condition: z.object({
    field: z.string(),
    operator: z.enum(['equals', 'not_equals', 'contains', 'not_contains', 'greater_than', 'less_than', 'in', 'not_in', 'regex']),
    value: z.any(),
  }),
  action: z.nativeEnum(PolicyAction),
  severity: z.nativeEnum(PolicySeverity),
});

export type PolicyRule = z.infer<typeof PolicyRuleSchema>;

/**
 * Policy Schema
 */
export const PolicySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(100),
  description: z.string(),
  type: z.nativeEnum(PolicyType),
  enabled: z.boolean().default(true),
  rules: z.array(PolicyRuleSchema).min(1),
  severity: z.nativeEnum(PolicySeverity),
  metadata: z.record(z.any()).optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Policy = z.infer<typeof PolicySchema>;

/**
 * Policy Violation Schema
 */
export const PolicyViolationSchema = z.object({
  id: z.string().uuid(),
  policyId: z.string().uuid(),
  policyName: z.string(),
  ruleId: z.string(),
  ruleName: z.string(),
  severity: z.nativeEnum(PolicySeverity),
  resource: z.object({
    type: z.string(),
    id: z.string(),
    name: z.string().optional(),
  }),
  details: z.object({
    field: z.string(),
    actualValue: z.any(),
    expectedValue: z.any().optional(),
    message: z.string(),
  }),
  action: z.nativeEnum(PolicyAction),
  status: z.enum(['open', 'acknowledged', 'resolved', 'ignored']).default('open'),
  timestamp: z.date(),
  resolvedAt: z.date().optional(),
  resolvedBy: z.string().uuid().optional(),
  notes: z.string().optional(),
});

export type PolicyViolation = z.infer<typeof PolicyViolationSchema>;

/**
 * Policy Evaluation Request
 */
export const PolicyEvaluationRequestSchema = z.object({
  resource: z.object({
    type: z.string(),
    id: z.string(),
    data: z.record(z.any()),
  }),
  policyTypes: z.array(z.nativeEnum(PolicyType)).optional(),
  stopOnFirstViolation: z.boolean().default(false),
});

export type PolicyEvaluationRequest = z.infer<typeof PolicyEvaluationRequestSchema>;

/**
 * Policy Evaluation Result
 */
export const PolicyEvaluationResultSchema = z.object({
  passed: z.boolean(),
  violations: z.array(PolicyViolationSchema),
  policiesEvaluated: z.number().int().min(0),
  evaluationTimeMs: z.number().int().min(0),
  timestamp: z.date(),
});

export type PolicyEvaluationResult = z.infer<typeof PolicyEvaluationResultSchema>;

/**
 * Pre-defined Security Policies
 */
export const SECURITY_POLICIES = {
  /**
   * No hardcoded secrets
   */
  NO_HARDCODED_SECRETS: {
    id: 'sec-001',
    name: 'No Hardcoded Secrets',
    description: 'Code must not contain hardcoded secrets, API keys, or passwords',
    type: PolicyType.SECURITY,
    enabled: true,
    severity: PolicySeverity.CRITICAL,
    rules: [
      {
        id: 'sec-001-rule-1',
        name: 'Detect API keys',
        description: 'Check for patterns matching API keys',
        condition: {
          field: 'content',
          operator: 'regex' as const,
          value: /['"](?:api[_-]?key|apikey|access[_-]?token)['"]?\s*[:=]\s*['"][a-zA-Z0-9_-]{20,}['"]/i,
        },
        action: PolicyAction.BLOCK,
        severity: PolicySeverity.CRITICAL,
      },
      {
        id: 'sec-001-rule-2',
        name: 'Detect passwords',
        description: 'Check for hardcoded passwords',
        condition: {
          field: 'content',
          operator: 'regex' as const,
          value: /['"](?:password|passwd|pwd)['"]?\s*[:=]\s*['"][^'"]{8,}['"]/i,
        },
        action: PolicyAction.BLOCK,
        severity: PolicySeverity.CRITICAL,
      },
    ],
  },

  /**
   * SQL Injection Prevention
   */
  SQL_INJECTION_PREVENTION: {
    id: 'sec-002',
    name: 'SQL Injection Prevention',
    description: 'Code must use parameterized queries instead of string concatenation',
    type: PolicyType.SECURITY,
    enabled: true,
    severity: PolicySeverity.HIGH,
    rules: [
      {
        id: 'sec-002-rule-1',
        name: 'No string concatenation in SQL',
        description: 'Detect SQL queries using string concatenation',
        condition: {
          field: 'content',
          operator: 'regex' as const,
          value: /(?:SELECT|INSERT|UPDATE|DELETE)\s+.*\+\s*['"`]/i,
        },
        action: PolicyAction.WARN,
        severity: PolicySeverity.HIGH,
      },
    ],
  },

  /**
   * XSS Prevention
   */
  XSS_PREVENTION: {
    id: 'sec-003',
    name: 'XSS Prevention',
    description: 'Code must sanitize user input to prevent XSS attacks',
    type: PolicyType.SECURITY,
    enabled: true,
    severity: PolicySeverity.HIGH,
    rules: [
      {
        id: 'sec-003-rule-1',
        name: 'Dangerous innerHTML usage',
        description: 'Detect direct innerHTML assignments',
        condition: {
          field: 'content',
          operator: 'regex' as const,
          value: /\.innerHTML\s*=\s*(?!['"`])/i,
        },
        action: PolicyAction.WARN,
        severity: PolicySeverity.HIGH,
      },
    ],
  },
};

/**
 * Pre-defined Quality Policies
 */
export const QUALITY_POLICIES = {
  /**
   * Maximum Function Complexity
   */
  MAX_FUNCTION_COMPLEXITY: {
    id: 'qual-001',
    name: 'Maximum Function Complexity',
    description: 'Functions must not exceed cyclomatic complexity of 10',
    type: PolicyType.QUALITY,
    enabled: true,
    severity: PolicySeverity.MEDIUM,
    rules: [
      {
        id: 'qual-001-rule-1',
        name: 'Check cyclomatic complexity',
        description: 'Limit function complexity',
        condition: {
          field: 'cyclomaticComplexity',
          operator: 'greater_than' as const,
          value: 10,
        },
        action: PolicyAction.WARN,
        severity: PolicySeverity.MEDIUM,
      },
    ],
  },

  /**
   * Test Coverage Requirement
   */
  TEST_COVERAGE_REQUIREMENT: {
    id: 'qual-002',
    name: 'Test Coverage Requirement',
    description: 'Code must have at least 80% test coverage',
    type: PolicyType.QUALITY,
    enabled: true,
    severity: PolicySeverity.MEDIUM,
    rules: [
      {
        id: 'qual-002-rule-1',
        name: 'Check test coverage',
        description: 'Ensure minimum coverage',
        condition: {
          field: 'coverage',
          operator: 'less_than' as const,
          value: 80,
        },
        action: PolicyAction.WARN,
        severity: PolicySeverity.MEDIUM,
      },
    ],
  },
};

/**
 * Pre-defined Compliance Policies
 */
export const COMPLIANCE_POLICIES = {
  /**
   * GDPR Data Protection
   */
  GDPR_DATA_PROTECTION: {
    id: 'comp-001',
    name: 'GDPR Data Protection',
    description: 'Personal data must be handled according to GDPR requirements',
    type: PolicyType.COMPLIANCE,
    enabled: true,
    severity: PolicySeverity.CRITICAL,
    rules: [
      {
        id: 'comp-001-rule-1',
        name: 'Personal data encryption',
        description: 'Personal data must be encrypted',
        condition: {
          field: 'containsPersonalData',
          operator: 'equals' as const,
          value: true,
        },
        action: PolicyAction.BLOCK,
        severity: PolicySeverity.CRITICAL,
      },
    ],
  },
};

/**
 * Evaluate a single policy rule
 */
export function evaluatePolicyRule(rule: PolicyRule, data: Record<string, any>): boolean {
  const fieldValue = data[rule.condition.field];
  const expectedValue = rule.condition.value;
  
  switch (rule.condition.operator) {
    case 'equals':
      return fieldValue === expectedValue;
    case 'not_equals':
      return fieldValue !== expectedValue;
    case 'contains':
      return String(fieldValue).includes(String(expectedValue));
    case 'not_contains':
      return !String(fieldValue).includes(String(expectedValue));
    case 'greater_than':
      return Number(fieldValue) > Number(expectedValue);
    case 'less_than':
      return Number(fieldValue) < Number(expectedValue);
    case 'in':
      return Array.isArray(expectedValue) && expectedValue.includes(fieldValue);
    case 'not_in':
      return Array.isArray(expectedValue) && !expectedValue.includes(fieldValue);
    case 'regex':
      return expectedValue instanceof RegExp && expectedValue.test(String(fieldValue));
    default:
      return false;
  }
}

/**
 * Get all default policies
 */
export function getAllDefaultPolicies(): Record<string, any> {
  return {
    ...SECURITY_POLICIES,
    ...QUALITY_POLICIES,
    ...COMPLIANCE_POLICIES,
  };
}
