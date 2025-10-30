import { Request, Response, NextFunction } from 'express';
import { RateLimiterService } from '../security/rateLimiter';

const rateLimiter = new RateLimiterService();

export function rateLimiterMiddleware(options?: {
  windowMs?: number;
  maxRequests?: number;
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const key = req.user?.id || req.ip || 'anonymous';
      
      const allowed = await rateLimiter.checkLimit(key, {
        windowMs: options?.windowMs || 60000,
        maxRequests: options?.maxRequests || 100,
      });
      
      if (!allowed) {
        return res.status(429).json({
          success: false,
          error: 'Rate limit exceeded',
          message: 'Too many requests, please try again later',
        });
      }
      
      next();
    } catch (error) {
      next(error);
    }
  };
}
