import { Request, Response, NextFunction } from 'express';
import { policyEnforcer } from '@axiom/shared-layer';

export function policyMiddleware(resourceType: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const context = {
        resource: {
          type: resourceType,
          id: req.params.id || 'new',
          data: req.body,
        },
        user: req.user ? {
          id: req.user.id,
          email: req.user.email,
          roles: req.user.roles,
        } : undefined,
        action: req.method,
      };
      
      const { allowed, violations } = await policyEnforcer.enforce(context);
      
      if (!allowed) {
        return res.status(403).json({
          success: false,
          error: 'Policy violation',
          violations: violations.map(v => ({
            policy: v.policyName,
            message: v.details.message,
            severity: v.severity,
          })),
        });
      }
      
      next();
    } catch (error) {
      next(error);
    }
  };
}
