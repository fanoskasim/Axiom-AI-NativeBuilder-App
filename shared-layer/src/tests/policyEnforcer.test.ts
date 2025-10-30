/**
 * Policy Enforcer Tests
 * Tests for policy enforcement engine
 */

import { describe, it, expect, beforeEach } from '@jest/globals';
import {
  PolicyEnforcer,
  policyEnforcer as globalPolicyEnforcer,
  PolicyContext,
} from '../security/policyEnforcer';
import {
  Policy,
  PolicyType,
  PolicySeverity,
  PolicyAction,
  PolicyRule,
} from '../contracts/policyContracts';

describe('PolicyEnforcer', () => {
  let enforcer: PolicyEnforcer;
  
  beforeEach(() => {
    enforcer = new PolicyEnforcer();
  });
  
  describe('Policy Registration', () => {
    it('should register a policy', () => {
      const policy: Policy = createTestPolicy();
      
      enforcer.registerPolicy(policy);
      
      const retrieved = enforcer.getPolicy(policy.id);
      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe(policy.id);
    });
    
    it('should unregister a policy', () => {
      const policy: Policy = createTestPolicy();
      
      enforcer.registerPolicy(policy);
      const deleted = enforcer.unregisterPolicy(policy.id);
      
      expect(deleted).toBe(true);
      expect(enforcer.getPolicy(policy.id)).toBeUndefined();
    });
    
    it('should get all policies', () => {
      const policy1 = createTestPolicy();
      const policy2 = createTestPolicy();
      
      enforcer.registerPolicy(policy1);
      enforcer.registerPolicy(policy2);
      
      const allPolicies = enforcer.getAllPolicies();
      expect(allPolicies.length).toBe(2);
    });
    
    it('should get policies by type', () => {
      const securityPolicy = createTestPolicy(PolicyType.SECURITY);
      const qualityPolicy = createTestPolicy(PolicyType.QUALITY);
      
      enforcer.registerPolicy(securityPolicy);
      enforcer.registerPolicy(qualityPolicy);
      
      const securityPolicies = enforcer.getPoliciesByType(PolicyType.SECURITY);
      expect(securityPolicies.length).toBe(1);
      expect(securityPolicies[0].type).toBe(PolicyType.SECURITY);
    });
  });
  
  describe('Rule Evaluation', () => {
    it('should detect violation for equals operator', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'status',
          operator: 'equals',
          value: 'blocked',
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'project',
          id: crypto.randomUUID(),
          data: { status: 'blocked' },
        },
      };
      
      const results = await enforcer.evaluate(context);
      expect(results[0].violations.length).toBe(1);
    });
    
    it('should not detect violation when condition not met', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'status',
          operator: 'equals',
          value: 'blocked',
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'project',
          id: crypto.randomUUID(),
          data: { status: 'active' },
        },
      };
      
      const results = await enforcer.evaluate(context);
      expect(results[0].violations.length).toBe(0);
    });
    
    it('should handle contains operator', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'content',
          operator: 'contains',
          value: 'password',
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'code',
          id: crypto.randomUUID(),
          data: { content: 'const password = "secret123";' },
        },
      };
      
      const results = await enforcer.evaluate(context);
      expect(results[0].violations.length).toBe(1);
    });
    
    it('should handle greater_than operator', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'complexity',
          operator: 'greater_than',
          value: 10,
        },
        action: PolicyAction.WARN,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'code',
          id: crypto.randomUUID(),
          data: { complexity: 15 },
        },
      };
      
      const results = await enforcer.evaluate(context);
      expect(results[0].violations.length).toBe(1);
      expect(results[0].violations[0].action).toBe(PolicyAction.WARN);
    });
    
    it('should handle regex operator', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'email',
          operator: 'regex',
          value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const validContext: PolicyContext = {
        resource: {
          type: 'user',
          id: crypto.randomUUID(),
          data: { email: 'valid@example.com' },
        },
      };
      
      const invalidContext: PolicyContext = {
        resource: {
          type: 'user',
          id: crypto.randomUUID(),
          data: { email: 'invalid-email' },
        },
      };
      
      const validResults = await enforcer.evaluate(validContext);
      expect(validResults[0].violations.length).toBe(0);
      
      const invalidResults = await enforcer.evaluate(invalidContext);
      expect(invalidResults[0].violations.length).toBe(1);
    });
    
    it('should handle nested field paths', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'settings.security.allowPublicAccess',
          operator: 'equals',
          value: true,
        },
        action: PolicyAction.WARN,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'project',
          id: crypto.randomUUID(),
          data: {
            settings: {
              security: {
                allowPublicAccess: true,
              },
            },
          },
        },
      };
      
      const results = await enforcer.evaluate(context);
      expect(results[0].violations.length).toBe(1);
    });
  });
  
  describe('Policy Enforcement', () => {
    it('should allow action when no blocking violations', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'isBlocked',
          operator: 'equals',
          value: true,
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'project',
          id: crypto.randomUUID(),
          data: { isBlocked: false },
        },
      };
      
      const result = await enforcer.enforce(context);
      expect(result.allowed).toBe(true);
      expect(result.violations.length).toBe(0);
    });
    
    it('should block action when blocking violation detected', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'isBlocked',
          operator: 'equals',
          value: true,
        },
        action: PolicyAction.BLOCK,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'project',
          id: crypto.randomUUID(),
          data: { isBlocked: true },
        },
      };
      
      const result = await enforcer.enforce(context);
      expect(result.allowed).toBe(false);
      expect(result.violations.length).toBe(1);
      expect(result.blockedBy).toBeDefined();
      expect(result.blockedBy?.length).toBe(1);
    });
    
    it('should allow action with warning violations', async () => {
      const policy = createPolicyWithRule({
        condition: {
          field: 'complexity',
          operator: 'greater_than',
          value: 10,
        },
        action: PolicyAction.WARN,
      });
      
      enforcer.registerPolicy(policy);
      
      const context: PolicyContext = {
        resource: {
          type: 'code',
          id: crypto.randomUUID(),
          data: { complexity: 15 },
        },
      };
      
      const result = await enforcer.enforce(context);
      expect(result.allowed).toBe(true); // Warning doesn't block
      expect(result.violations.length).toBe(1);
    });
  });
  
  describe('Clear Functionality', () => {
    it('should clear all policies', () => {
      const policy1 = createTestPolicy();
      const policy2 = createTestPolicy();
      
      enforcer.registerPolicy(policy1);
      enforcer.registerPolicy(policy2);
      
      enforcer.clear();
      
      expect(enforcer.getAllPolicies().length).toBe(0);
    });
  });
});

// Helper functions

function createTestPolicy(type: PolicyType = PolicyType.SECURITY): Policy {
  return {
    id: crypto.randomUUID(),
    name: 'Test Policy',
    description: 'A test policy for unit tests',
    type,
    enabled: true,
    rules: [
      {
        id: 'rule-1',
        name: 'Test Rule',
        description: 'A test rule',
        condition: {
          field: 'test',
          operator: 'equals',
          value: 'test',
        },
        action: PolicyAction.BLOCK,
        severity: PolicySeverity.HIGH,
      },
    ],
    severity: PolicySeverity.HIGH,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

function createPolicyWithRule(ruleOverrides: Partial<PolicyRule>): Policy {
  const rule: PolicyRule = {
    id: 'rule-1',
    name: 'Test Rule',
    description: 'A test rule',
    condition: {
      field: 'test',
      operator: 'equals',
      value: 'test',
    },
    action: PolicyAction.BLOCK,
    severity: PolicySeverity.HIGH,
    ...ruleOverrides,
  };
  
  return {
    id: crypto.randomUUID(),
    name: 'Test Policy',
    description: 'A test policy',
    type: PolicyType.SECURITY,
    enabled: true,
    rules: [rule],
    severity: PolicySeverity.HIGH,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}
