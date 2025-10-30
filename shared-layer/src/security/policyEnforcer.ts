/**
 * Policy Enforcer - Runtime policy enforcement engine
 * 
 * This module provides runtime enforcement of security, quality,
 * and compliance policies across the system.
 */

import { z } from 'zod';
import {
  Policy,
  PolicyType,
  PolicySeverity,
  PolicyAction,
  PolicyRule,
  PolicyViolation,
  PolicyViolationSchema,
} from '../contracts/policyContracts';
import { logger } from '../observability/logger';

/**
 * Policy evaluation context
 */
export interface PolicyContext {
  /** Resource being evaluated */
  resource: {
    type: string;
    id: string;
    data: Record<string, any>;
  };
  
  /** User performing the action */
  user?: {
    id: string;
    email?: string;
    roles?: string[];
  };
  
  /** Action being performed */
  action?: string;
  
  /** Additional metadata */
  metadata?: Record<string, any>;
}

/**
 * Runtime policy evaluation result
 */
export interface RuntimePolicyEvaluationResult {
  /** Policy that was evaluated */
  policy: Policy;
  
  /** Whether policy passed */
  passed: boolean;
  
  /** Violations found (if any) */
  violations: PolicyViolation[];
  
  /** Actions to take */
  actions: PolicyAction[];
  
  /** Evaluation time in milliseconds */
  evaluationTimeMs: number;
}

/**
 * Policy enforcer class
 */
export class PolicyEnforcer {
  private policies: Map<string, Policy> = new Map();
  private enabledPolicies: Policy[] = [];
  
  /**
   * Register a policy
   */
  registerPolicy(policy: Policy): void {
    this.policies.set(policy.id, policy);
    this.refreshEnabledPolicies();
    
    logger.info('Policy registered', {
      policyId: policy.id,
      policyName: policy.name,
      policyType: policy.type,
    });
  }
  
  /**
   * Unregister a policy
   */
  unregisterPolicy(policyId: string): boolean {
    const deleted = this.policies.delete(policyId);
    if (deleted) {
      this.refreshEnabledPolicies();
      logger.info('Policy unregistered', { policyId });
    }
    return deleted;
  }
  
  /**
   * Get a policy by ID
   */
  getPolicy(policyId: string): Policy | undefined {
    return this.policies.get(policyId);
  }
  
  /**
   * Get all policies
   */
  getAllPolicies(): Policy[] {
    return Array.from(this.policies.values());
  }
  
  /**
   * Get policies by type
   */
  getPoliciesByType(type: PolicyType): Policy[] {
    return this.enabledPolicies.filter(p => p.type === type);
  }
  
  /**
   * Evaluate a context against all enabled policies
   */
  async evaluate(context: PolicyContext): Promise<RuntimePolicyEvaluationResult[]> {
    const startTime = Date.now();
    const results: RuntimePolicyEvaluationResult[] = [];
    
    for (const policy of this.enabledPolicies) {
      const result = await this.evaluatePolicy(policy, context);
      results.push(result);
      
      // Log violations
      if (result.violations.length > 0) {
        logger.warn('Policy violations detected', {
          policyId: policy.id,
          policyName: policy.name,
          violationCount: result.violations.length,
          resourceType: context.resource.type,
          resourceId: context.resource.id,
        });
      }
    }
    
    const totalTime = Date.now() - startTime;
    logger.debug('Policy evaluation completed', {
      policiesEvaluated: this.enabledPolicies.length,
      totalViolations: results.reduce((sum, r) => sum + r.violations.length, 0),
      evaluationTimeMs: totalTime,
    });
    
    return results;
  }
  
  /**
   * Evaluate a specific policy against context
   */
  async evaluatePolicy(
    policy: Policy,
    context: PolicyContext
  ): Promise<RuntimePolicyEvaluationResult> {
    const startTime = Date.now();
    const violations: PolicyViolation[] = [];
    const actions: Set<PolicyAction> = new Set();
    
    // Evaluate each rule in the policy
    for (const rule of policy.rules) {
      const violation = this.evaluateRule(rule, policy, context);
      
      if (violation) {
        violations.push(violation);
        actions.add(rule.action);
      }
    }
    
    const evaluationTimeMs = Date.now() - startTime;
    
    return {
      policy,
      passed: violations.length === 0,
      violations,
      actions: Array.from(actions),
      evaluationTimeMs,
    };
  }
  
  /**
   * Evaluate a single rule
   */
  private evaluateRule(
    rule: PolicyRule,
    policy: Policy,
    context: PolicyContext
  ): PolicyViolation | null {
    const { resource } = context;
    const { condition } = rule;
    
    // Get the actual value from resource data
    const actualValue = this.getNestedValue(resource.data, condition.field);
    
    // Evaluate condition
    const violated = this.evaluateCondition(
      actualValue,
      condition.operator,
      condition.value
    );
    
    if (!violated) {
      return null;
    }
    
    // Create violation
    const violation: PolicyViolation = {
      id: crypto.randomUUID(),
      policyId: policy.id,
      policyName: policy.name,
      ruleId: rule.id,
      ruleName: rule.name,
      severity: rule.severity,
      resource: {
        type: resource.type,
        id: resource.id,
        name: resource.data.name,
      },
      details: {
        field: condition.field,
        actualValue,
        expectedValue: condition.value,
        message: rule.description,
      },
      action: rule.action,
      status: 'open',
      timestamp: new Date(),
    };
    
    return violation;
  }
  
  /**
   * Evaluate a condition
   */
  private evaluateCondition(
    actualValue: any,
    operator: string,
    expectedValue: any
  ): boolean {
    switch (operator) {
      case 'equals':
        return actualValue === expectedValue;
      
      case 'not_equals':
        return actualValue !== expectedValue;
      
      case 'contains':
        if (typeof actualValue === 'string') {
          return actualValue.includes(expectedValue);
        }
        if (Array.isArray(actualValue)) {
          return actualValue.includes(expectedValue);
        }
        return false;
      
      case 'not_contains':
        if (typeof actualValue === 'string') {
          return !actualValue.includes(expectedValue);
        }
        if (Array.isArray(actualValue)) {
          return !actualValue.includes(expectedValue);
        }
        return true;
      
      case 'greater_than':
        return Number(actualValue) > Number(expectedValue);
      
      case 'less_than':
        return Number(actualValue) < Number(expectedValue);
      
      case 'in':
        if (Array.isArray(expectedValue)) {
          return expectedValue.includes(actualValue);
        }
        return false;
      
      case 'not_in':
        if (Array.isArray(expectedValue)) {
          return !expectedValue.includes(actualValue);
        }
        return true;
      
      case 'regex':
        if (typeof actualValue === 'string') {
          const regex = expectedValue instanceof RegExp
            ? expectedValue
            : new RegExp(expectedValue);
          return regex.test(actualValue);
        }
        return false;
      
      default:
        logger.warn('Unknown condition operator', { operator });
        return false;
    }
  }
  
  /**
   * Get nested value from object using dot notation
   */
  private getNestedValue(obj: Record<string, any>, path: string): any {
    const keys = path.split('.');
    let value: any = obj;
    
    for (const key of keys) {
      if (value && typeof value === 'object' && key in value) {
        value = value[key];
      } else {
        return undefined;
      }
    }
    
    return value;
  }
  
  /**
   * Refresh the list of enabled policies
   */
  private refreshEnabledPolicies(): void {
    this.enabledPolicies = Array.from(this.policies.values())
      .filter(p => p.enabled)
      .sort((a, b) => {
        // Sort by severity (critical first)
        const severityOrder = {
          [PolicySeverity.CRITICAL]: 0,
          [PolicySeverity.HIGH]: 1,
          [PolicySeverity.MEDIUM]: 2,
          [PolicySeverity.LOW]: 3,
          [PolicySeverity.INFO]: 4,
        };
        
        return severityOrder[a.severity] - severityOrder[b.severity];
      });
  }
  
  /**
   * Enforce policies (evaluate and take actions)
   */
  async enforce(context: PolicyContext): Promise<{
    allowed: boolean;
    violations: PolicyViolation[];
    blockedBy?: Policy[];
  }> {
    const results = await this.evaluate(context);
    
    // Find blocking violations
    const blockingResults = results.filter(r =>
      r.actions.includes(PolicyAction.BLOCK) && !r.passed
    );
    
    const allowed = blockingResults.length === 0;
    const allViolations = results.flatMap(r => r.violations);
    
    if (!allowed) {
      logger.warn('Action blocked by policy', {
        resourceType: context.resource.type,
        resourceId: context.resource.id,
        action: context.action,
        blockedByCount: blockingResults.length,
        violationCount: allViolations.length,
      });
    }
    
    return {
      allowed,
      violations: allViolations,
      blockedBy: blockingResults.map(r => r.policy),
    };
  }
  
  /**
   * Clear all policies
   */
  clear(): void {
    this.policies.clear();
    this.enabledPolicies = [];
    logger.info('All policies cleared');
  }
}

/**
 * Global policy enforcer instance
 */
export const policyEnforcer = new PolicyEnforcer();

/**
 * Decorator for policy enforcement on methods
 */
export function enforcePolicy(resourceType: string) {
  return function (
    target: any,
    propertyKey: string,
    descriptor: PropertyDescriptor
  ) {
    const originalMethod = descriptor.value;
    
    descriptor.value = async function (...args: any[]) {
      // Extract resource data from first argument
      const resourceData = args[0] || {};
      
      const context: PolicyContext = {
        resource: {
          type: resourceType,
          id: resourceData.id || crypto.randomUUID(),
          data: resourceData,
        },
        action: propertyKey,
      };
      
      // Enforce policies
      const { allowed, violations } = await policyEnforcer.enforce(context);
      
      if (!allowed) {
        throw new Error(
          `Action blocked by policy: ${violations.map(v => v.policyName).join(', ')}`
        );
      }
      
      // Proceed with original method
      return originalMethod.apply(this, args);
    };
    
    return descriptor;
  };
}
