/**
 * Policy Engine
 * 
 * Central policy enforcement system for AI operations:
 * - Define and enforce operational policies
 * - Access control and permissions
 * - Rate limiting and quotas
 * - Compliance validation
 * - Audit logging
 * - Policy versioning
 * 
 * Policy Types:
 * - Security policies
 * - Resource policies
 * - Quality policies
 * - Compliance policies
 */

import { logger, AgentType } from '@axiom/shared-layer';

// ============================================================================
// Types and Interfaces
// ============================================================================

export enum PolicyType {
  SECURITY = 'security',
  RESOURCE = 'resource',
  QUALITY = 'quality',
  COMPLIANCE = 'compliance',
  ACCESS = 'access',
}

export enum PolicyAction {
  ALLOW = 'allow',
  DENY = 'deny',
  WARN = 'warn',
  AUDIT = 'audit',
}

export interface Policy {
  id: string;
  name: string;
  type: PolicyType;
  description: string;
  enabled: boolean;
  rules: PolicyRule[];
  version: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface PolicyRule {
  id: string;
  condition: RuleCondition;
  action: PolicyAction;
  message?: string;
  severity?: 'critical' | 'high' | 'medium' | 'low';
}

export interface RuleCondition {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'greater_than' | 'less_than' | 'in' | 'not_in';
  value: any;
}

export interface PolicyEvaluationContext {
  agent?: AgentType;
  userId?: string;
  projectId?: string;
  operation: string;
  resource?: string;
  metadata?: Record<string, any>;
}

export interface PolicyEvaluationResult {
  allowed: boolean;
  violations: PolicyViolation[];
  warnings: string[];
  auditLogs: string[];
}

export interface PolicyViolation {
  policyId: string;
  policyName: string;
  ruleId: string;
  message: string;
  severity: string;
  action: PolicyAction;
}

// ============================================================================
// Policy Engine
// ============================================================================

export class PolicyEngine {
  private policies: Map<string, Policy> = new Map();
  private evaluationHistory: Array<{
    timestamp: Date;
    context: PolicyEvaluationContext;
    result: PolicyEvaluationResult;
  }> = [];

  constructor() {
    // Initialize with default policies
    this.initializeDefaultPolicies();
  }

  /**
   * Register a policy
   */
  registerPolicy(policy: Policy): void {
    this.policies.set(policy.id, policy);
    logger.info('Policy registered', { policyId: policy.id, name: policy.name });
  }

  /**
   * Evaluate policies for a context
   */
  async evaluate(context: PolicyEvaluationContext): Promise<PolicyEvaluationResult> {
    const violations: PolicyViolation[] = [];
    const warnings: string[] = [];
    const auditLogs: string[] = [];

    const enabledPolicies = Array.from(this.policies.values()).filter(p => p.enabled);

    for (const policy of enabledPolicies) {
      for (const rule of policy.rules) {
        if (this.evaluateCondition(rule.condition, context)) {
          // Rule condition matched
          if (rule.action === PolicyAction.DENY) {
            violations.push({
              policyId: policy.id,
              policyName: policy.name,
              ruleId: rule.id,
              message: rule.message || `Policy violation: ${policy.name}`,
              severity: rule.severity || 'medium',
              action: rule.action,
            });
          } else if (rule.action === PolicyAction.WARN) {
            warnings.push(rule.message || `Policy warning: ${policy.name}`);
          } else if (rule.action === PolicyAction.AUDIT) {
            auditLogs.push(`[AUDIT] ${policy.name}: ${rule.message || 'Policy triggered'}`);
          }
        }
      }
    }

    const result: PolicyEvaluationResult = {
      allowed: violations.length === 0,
      violations,
      warnings,
      auditLogs,
    };

    // Store in history
    this.evaluationHistory.push({
      timestamp: new Date(),
      context,
      result,
    });

    // Prune old history
    if (this.evaluationHistory.length > 10000) {
      this.evaluationHistory = this.evaluationHistory.slice(-5000);
    }

    logger.info('Policy evaluation completed', {
      operation: context.operation,
      allowed: result.allowed,
      violationsCount: violations.length,
    });

    return result;
  }

  /**
   * Evaluate a single condition
   */
  private evaluateCondition(
    condition: RuleCondition,
    context: PolicyEvaluationContext
  ): boolean {
    const fieldValue = this.getFieldValue(condition.field, context);

    switch (condition.operator) {
      case 'equals':
        return fieldValue === condition.value;
      case 'not_equals':
        return fieldValue !== condition.value;
      case 'contains':
        return String(fieldValue).includes(String(condition.value));
      case 'greater_than':
        return Number(fieldValue) > Number(condition.value);
      case 'less_than':
        return Number(fieldValue) < Number(condition.value);
      case 'in':
        return Array.isArray(condition.value) && condition.value.includes(fieldValue);
      case 'not_in':
        return Array.isArray(condition.value) && !condition.value.includes(fieldValue);
      default:
        return false;
    }
  }

  /**
   * Get field value from context
   */
  private getFieldValue(field: string, context: PolicyEvaluationContext): any {
    const parts = field.split('.');
    let value: any = context;

    for (const part of parts) {
      if (value && typeof value === 'object' && part in value) {
        value = value[part];
      } else {
        return undefined;
      }
    }

    return value;
  }

  /**
   * Get policy by ID
   */
  getPolicy(id: string): Policy | undefined {
    return this.policies.get(id);
  }

  /**
   * Update policy
   */
  updatePolicy(id: string, updates: Partial<Policy>): Policy | undefined {
    const policy = this.policies.get(id);
    
    if (!policy) {
      return undefined;
    }

    const updated = {
      ...policy,
      ...updates,
      updatedAt: new Date(),
      version: this.incrementVersion(policy.version),
    };

    this.policies.set(id, updated);
    logger.info('Policy updated', { policyId: id });

    return updated;
  }

  /**
   * Delete policy
   */
  deletePolicy(id: string): boolean {
    const deleted = this.policies.delete(id);
    if (deleted) {
      logger.info('Policy deleted', { policyId: id });
    }
    return deleted;
  }

  /**
   * Get all policies
   */
  getAllPolicies(): Policy[] {
    return Array.from(this.policies.values());
  }

  /**
   * Get evaluation history
   */
  getEvaluationHistory(limit?: number): typeof this.evaluationHistory {
    const sorted = [...this.evaluationHistory].sort(
      (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
    );
    return limit ? sorted.slice(0, limit) : sorted;
  }

  /**
   * Initialize default policies
   */
  private initializeDefaultPolicies(): void {
    // Security policy: No hardcoded secrets
    this.registerPolicy({
      id: 'security-no-secrets',
      name: 'No Hardcoded Secrets',
      type: PolicyType.SECURITY,
      description: 'Prevent hardcoded passwords, API keys, and secrets',
      enabled: true,
      rules: [
        {
          id: 'rule-1',
          condition: {
            field: 'metadata.hasSecrets',
            operator: 'equals',
            value: true,
          },
          action: PolicyAction.DENY,
          message: 'Code contains hardcoded secrets',
          severity: 'critical',
        },
      ],
      version: '1.0.0',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Resource policy: Memory limits
    this.registerPolicy({
      id: 'resource-memory-limit',
      name: 'Memory Usage Limit',
      type: PolicyType.RESOURCE,
      description: 'Enforce memory usage limits',
      enabled: true,
      rules: [
        {
          id: 'rule-1',
          condition: {
            field: 'metadata.memoryMB',
            operator: 'greater_than',
            value: 1024,
          },
          action: PolicyAction.DENY,
          message: 'Memory limit exceeded (max: 1024MB)',
          severity: 'high',
        },
      ],
      version: '1.0.0',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Quality policy: Code coverage
    this.registerPolicy({
      id: 'quality-coverage',
      name: 'Minimum Code Coverage',
      type: PolicyType.QUALITY,
      description: 'Enforce minimum code coverage threshold',
      enabled: true,
      rules: [
        {
          id: 'rule-1',
          condition: {
            field: 'metadata.coverage',
            operator: 'less_than',
            value: 70,
          },
          action: PolicyAction.WARN,
          message: 'Code coverage below 70%',
          severity: 'medium',
        },
      ],
      version: '1.0.0',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  /**
   * Increment semantic version
   */
  private incrementVersion(version: string): string {
    const parts = version.split('.').map(Number);
    parts[2]++; // Increment patch version
    return parts.join('.');
  }
}

// Export singleton instance
export const policyEngine = new PolicyEngine();
