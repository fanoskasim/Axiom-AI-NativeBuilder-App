import { Request, Response, NextFunction } from 'express';
import { PolicyService } from '../services/policy/policyService';

const policyService = new PolicyService();

export async function listPolicies(req: Request, res: Response, next: NextFunction) {
  try {
    const policies = await policyService.listPolicies();
    res.json({ success: true, data: policies });
  } catch (error) {
    next(error);
  }
}

export async function evaluatePolicy(req: Request, res: Response, next: NextFunction) {
  try {
    const { resource, policyTypes } = req.body;
    const result = await policyService.evaluate({ resource, policyTypes });
    res.json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
}

export async function createPolicy(req: Request, res: Response, next: NextFunction) {
  try {
    const policyData = req.body;
    const policy = await policyService.createPolicy(policyData);
    res.json({ success: true, data: policy });
  } catch (error) {
    next(error);
  }
}
