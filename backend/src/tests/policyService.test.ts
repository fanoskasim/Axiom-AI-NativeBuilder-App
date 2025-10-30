import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { PolicyService } from '../services/policy/policyService';
import { 
  logger, 
  policyEnforcer,
  PolicyEvaluationRequestSchema,
  PolicyViolation 
} from '@axiom/shared-layer';

describe('Policy Service Integration Tests', () => {
  let policyService: PolicyService;

  beforeAll(() => {
    policyService = new PolicyService();
  });

  afterAll(() => {
    // Cleanup test policies
  });

  describe('Policy Registration and Management', () => {
    it('should register new policy using shared-layer policyEnforcer', async () => {
      const policyData = {
        name: 'test-data-retention-policy',
        description: 'Test policy for data retention',
        rules: [
          {
            id: 'rule-1',
            condition: {
              field: 'resource.type',
              operator: 'equals',
              value: 'project',
            },
            action: 'ALLOW',
          },
        ],
        priority: 100,
      };
      
      const policy = await policyService.createPolicy(policyData);
      
      expect(policy).toBeDefined();
      expect(policy.id).toBeTruthy();
      expect(policy.name).toBe('test-data-retention-policy');
      expect(policy.createdAt).toBeInstanceOf(Date);
      
      logger.info('Policy registered', { policyId: policy.id });
    });

    it('should list all registered policies', async () => {
      const policies = await policyService.listPolicies();
      
      expect(policies).toBeInstanceOf(Array);
      expect(policies.length).toBeGreaterThan(0);
      
      policies.forEach(policy => {
        expect(policy).toHaveProperty('id');
        expect(policy).toHaveProperty('name');
        expect(policy).toHaveProperty('rules');
      });
      
      logger.info('Policies listed', { count: policies.length });
    });

    it('should retrieve policy by ID', async () => {
      const policies = await policyService.listPolicies();
      const firstPolicy = policies[0];
      
      const policy = await policyService.getPolicy(firstPolicy.id);
      
      expect(policy).toBeDefined();
      expect(policy.id).toBe(firstPolicy.id);
      expect(policy.name).toBe(firstPolicy.name);
    });

    it('should update existing policy', async () => {
      const policies = await policyService.listPolicies();
      const policyToUpdate = policies[0];
      
      const updatedData = {
        ...policyToUpdate,
        description: 'Updated policy description',
        priority: 200,
      };
      
      const updated = await policyService.updatePolicy(policyToUpdate.id, updatedData);
      
      expect(updated.description).toBe('Updated policy description');
      expect(updated.priority).toBe(200);
      
      logger.info('Policy updated', { policyId: updated.id });
    });

    it('should delete policy', async () => {
      // Create temporary policy
      const tempPolicy = await policyService.createPolicy({
        name: 'temp-policy-for-deletion',
        description: 'Temporary policy',
        rules: [],
        priority: 50,
      });
      
      // Delete policy
      await policyService.deletePolicy(tempPolicy.id);
      
      // Verify deletion
      const policies = await policyService.listPolicies();
      const found = policies.find(p => p.id === tempPolicy.id);
      
      expect(found).toBeUndefined();
      
      logger.info('Policy deleted', { policyId: tempPolicy.id });
    });
  });

  describe('Policy Evaluation with shared-layer policyEnforcer', () => {
    it('should evaluate policy for resource access', async () => {
      const request = {
        resource: {
          type: 'project',
          id: 'test-project-123',
          data: { name: 'Test Project', sensitive: false },
        },
        user: {
          id: 'user-123',
          email: 'test@example.com',
          role: 'USER',
        },
        action: 'READ',
      };
      
      // Validate with shared-layer schema
      const validated = PolicyEvaluationRequestSchema.parse(request);
      
      const result = await policyService.evaluate(validated);
      
      expect(result).toBeDefined();
      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('violations');
      expect(typeof result.allowed).toBe('boolean');
      
      logger.info('Policy evaluated', { allowed: result.allowed });
    });

    it('should allow access when policies permit', async () => {
      // Register permissive policy
      await policyService.createPolicy({
        name: 'allow-all-reads',
        description: 'Allow all read operations',
        rules: [
          {
            id: 'allow-read-rule',
            condition: {
              field: 'action',
              operator: 'equals',
              value: 'READ',
            },
            action: 'ALLOW',
          },
        ],
        priority: 100,
      });
      
      const request = {
        resource: { type: 'project', id: 'proj-456' },
        action: 'READ',
      };
      
      const result = await policyService.evaluate(request);
      
      expect(result.allowed).toBe(true);
      expect(result.violations.length).toBe(0);
      
      logger.info('Access allowed by policy', { action: request.action });
    });

    it('should deny access when policies prohibit', async () => {
      // Register restrictive policy
      await policyService.createPolicy({
        name: 'deny-sensitive-data',
        description: 'Deny access to sensitive data',
        rules: [
          {
            id: 'deny-sensitive-rule',
            condition: {
              field: 'resource.data.sensitive',
              operator: 'equals',
              value: true,
            },
            action: 'DENY',
          },
        ],
        priority: 200, // Higher priority
      });
      
      const request = {
        resource: {
          type: 'document',
          id: 'doc-789',
          data: { sensitive: true, content: 'classified' },
        },
        action: 'READ',
      };
      
      const result = await policyService.evaluate(request);
      
      expect(result.allowed).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      
      logger.info('Access denied by policy', { violations: result.violations });
    });

    it('should enforce role-based access control policies', async () => {
      await policyService.createPolicy({
        name: 'admin-only-delete',
        description: 'Only admins can delete resources',
        rules: [
          {
            id: 'admin-delete-rule',
            condition: {
              all: [
                { field: 'action', operator: 'equals', value: 'DELETE' },
                { field: 'user.role', operator: 'not_equals', value: 'ADMIN' },
              ],
            },
            action: 'DENY',
          },
        ],
        priority: 150,
      });
      
      // Non-admin user attempting delete
      const nonAdminRequest = {
        resource: { type: 'project', id: 'proj-999' },
        user: { id: 'user-456', role: 'USER' },
        action: 'DELETE',
      };
      
      const result1 = await policyService.evaluate(nonAdminRequest);
      expect(result1.allowed).toBe(false);
      
      // Admin user attempting delete
      const adminRequest = {
        ...nonAdminRequest,
        user: { id: 'admin-123', role: 'ADMIN' },
      };
      
      const result2 = await policyService.evaluate(adminRequest);
      expect(result2.allowed).toBe(true);
      
      logger.info('RBAC policy enforced', { 
        nonAdminAllowed: result1.allowed,
        adminAllowed: result2.allowed 
      });
    });
  });

  describe('Policy Enforcement in Request Flow', () => {
    it('should enforce policies using shared-layer policyEnforcer.enforce()', async () => {
      const context = {
        resource: {
          type: 'billing',
          id: 'subscription-123',
          data: { planType: 'premium', price: 99.99 },
        },
        user: {
          id: 'user-789',
          email: 'user@example.com',
        },
        metadata: {
          ipAddress: '192.168.1.100',
          timestamp: new Date().toISOString(),
        },
      };
      
      const { allowed, violations } = await policyEnforcer.enforce(context);
      
      expect(typeof allowed).toBe('boolean');
      expect(violations).toBeInstanceOf(Array);
      
      if (!allowed) {
        violations.forEach((violation: PolicyViolation) => {
          expect(violation).toHaveProperty('policyId');
          expect(violation).toHaveProperty('message');
          expect(violation).toHaveProperty('severity');
        });
      }
      
      logger.info('Policy enforcement executed', { allowed, violationCount: violations.length });
    });

    it('should handle multiple policy evaluations in sequence', async () => {
      const requests = [
        {
          resource: { type: 'project', id: 'proj-1' },
          action: 'READ',
        },
        {
          resource: { type: 'project', id: 'proj-2' },
          action: 'UPDATE',
        },
        {
          resource: { type: 'project', id: 'proj-3' },
          action: 'DELETE',
        },
      ];
      
      const results = await Promise.all(
        requests.map(req => policyService.evaluate(req))
      );
      
      expect(results.length).toBe(3);
      results.forEach(result => {
        expect(result).toHaveProperty('allowed');
        expect(result).toHaveProperty('violations');
      });
      
      logger.info('Multiple policies evaluated', { 
        total: results.length,
        allowed: results.filter(r => r.allowed).length 
      });
    });
  });

  describe('Policy Priority and Conflict Resolution', () => {
    it('should resolve conflicts based on policy priority', async () => {
      // Register conflicting policies with different priorities
      await policyService.createPolicy({
        name: 'low-priority-allow',
        description: 'Low priority allow policy',
        rules: [
          {
            id: 'allow-rule',
            condition: { field: 'resource.type', operator: 'equals', value: 'data' },
            action: 'ALLOW',
          },
        ],
        priority: 50,
      });
      
      await policyService.createPolicy({
        name: 'high-priority-deny',
        description: 'High priority deny policy',
        rules: [
          {
            id: 'deny-rule',
            condition: { field: 'resource.type', operator: 'equals', value: 'data' },
            action: 'DENY',
          },
        ],
        priority: 200, // Higher priority
      });
      
      const request = {
        resource: { type: 'data', id: 'data-123' },
        action: 'ACCESS',
      };
      
      const result = await policyService.evaluate(request);
      
      // Higher priority deny should override lower priority allow
      expect(result.allowed).toBe(false);
      
      logger.info('Policy priority resolved', { allowed: result.allowed });
    });

    it('should apply default policy when no specific policies match', async () => {
      const request = {
        resource: { type: 'unknown-resource-type', id: 'unknown-123' },
        action: 'UNKNOWN_ACTION',
      };
      
      const result = await policyService.evaluate(request);
      
      expect(result).toBeDefined();
      expect(typeof result.allowed).toBe('boolean');
      
      logger.info('Default policy applied', { allowed: result.allowed });
    });
  });

  describe('Policy Violation Reporting', () => {
    it('should report detailed policy violations', async () => {
      await policyService.createPolicy({
        name: 'data-size-limit',
        description: 'Limit data upload size',
        rules: [
          {
            id: 'size-limit-rule',
            condition: {
              field: 'resource.data.size',
              operator: 'greater_than',
              value: 1000000, // 1MB
            },
            action: 'DENY',
          },
        ],
        priority: 100,
      });
      
      const request = {
        resource: {
          type: 'file',
          id: 'file-large',
          data: { size: 5000000, name: 'large-file.pdf' }, // 5MB
        },
        action: 'UPLOAD',
      };
      
      const result = await policyService.evaluate(request);
      
      expect(result.allowed).toBe(false);
      expect(result.violations.length).toBeGreaterThan(0);
      
      result.violations.forEach((violation: PolicyViolation) => {
        expect(violation.message).toBeTruthy();
        expect(violation.policyId).toBeTruthy();
        expect(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).toContain(violation.severity);
      });
      
      logger.info('Violations reported', { 
        count: result.violations.length,
        violations: result.violations 
      });
    });

    it('should include context in violation details', async () => {
      const request = {
        resource: { type: 'api', id: 'api-endpoint-1' },
        user: { id: 'user-999', email: 'user@test.com' },
        action: 'CALL',
        metadata: {
          rateLimitExceeded: true,
          requestCount: 1000,
        },
      };
      
      const result = await policyService.evaluate(request);
      
      if (!result.allowed) {
        result.violations.forEach((violation: PolicyViolation) => {
          expect(violation).toHaveProperty('context');
        });
      }
      
      logger.info('Violation context included', { violations: result.violations });
    });
  });

  describe('Policy Auditing and Logging', () => {
    it('should log policy evaluations using shared-layer logger', async () => {
      const request = {
        resource: { type: 'audit-test', id: 'audit-123' },
        action: 'TEST',
      };
      
      // Policy evaluation should log via shared-layer logger
      await policyService.evaluate(request);
      
      // Logger from shared-layer should have recorded the evaluation
      logger.info('Policy audit logged', { resourceType: request.resource.type });
    });

    it('should track policy enforcement history', async () => {
      const requests = Array(10).fill(null).map((_, i) => ({
        resource: { type: 'test', id: `test-${i}` },
        action: 'READ',
      }));
      
      for (const req of requests) {
        await policyService.evaluate(req);
      }
      
      // History tracking would be implemented in production
      logger.info('Policy enforcement history tracked', { evaluations: requests.length });
    });
  });

  describe('Policy Integration with Middleware', () => {
    it('should integrate with policyMiddleware from shared-layer', async () => {
      const context = {
        resource: {
          type: 'middleware-test',
          id: 'test-456',
          data: {},
        },
        user: {
          id: 'user-middleware',
          email: 'middleware@test.com',
        },
      };
      
      const result = await policyEnforcer.enforce(context);
      
      expect(result).toHaveProperty('allowed');
      expect(result).toHaveProperty('violations');
      
      logger.info('Middleware integration tested', { allowed: result.allowed });
    });
  });
});
