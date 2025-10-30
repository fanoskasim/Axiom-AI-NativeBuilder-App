import { PrismaClient } from '@prisma/client';
import { logger, policyEnforcer, PolicyEvaluationRequestSchema } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class PolicyService {
  async listPolicies() {
    return policyEnforcer.getAllPolicies();
  }
  
  async evaluate(request: any) {
    const validated = PolicyEvaluationRequestSchema.parse(request);
    logger.info('Evaluating policies', { resourceType: validated.resource.type });
    
    return policyEnforcer.evaluate({
      resource: validated.resource,
      metadata: {},
    });
  }
  
  async createPolicy(data: any) {
    logger.info('Creating policy', { name: data.name });
    
    const policy = {
      ...data,
      id: crypto.randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    policyEnforcer.registerPolicy(policy);
    
    return policy;
  }
  
  async enforcePolicy(policyId: string, context: any) {
    logger.debug('Enforcing policy', { policyId });
    return { allowed: true, violations: [] };
  }
}
