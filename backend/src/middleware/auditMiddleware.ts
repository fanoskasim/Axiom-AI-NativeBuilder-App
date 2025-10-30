import { Request, Response, NextFunction } from 'express';
import { AuditService } from '../security/auditLogs';
import { logger } from '@axiom/shared-layer';

const auditService = new AuditService();

export function auditMiddleware(req: Request, res: Response, next: NextFunction) {
  const startTime = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    
    auditService.log({
      userId: req.user?.id,
      action: `${req.method} ${req.path}`,
      resource: req.path,
      statusCode: res.statusCode,
      duration,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    }).catch(err => logger.error('Audit logging failed', { error: err }));
  });
  
  next();
}
