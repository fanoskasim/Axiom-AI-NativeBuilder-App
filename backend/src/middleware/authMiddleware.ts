import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JWTPayloadSchema, ErrorCode, UserRole } from '@axiom/shared-layer';
import { AppError } from './errorHandler';
import env from '../config/env';

/**
 * Extend Express Request to include user
 */
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        userId: string;
        email: string;
        role: string;
        roles?: string[];
      };
    }
  }
}

/**
 * Authentication Middleware
 * Verifies JWT token and attaches user to request
 */
export function authenticate(req: Request, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(
        401,
        ErrorCode.AUTHENTICATION_ERROR,
        'No token provided'
      );
    }

    const token = authHeader.substring(7);

    // 🔥 DEMO MODE: Accept demo tokens for testing
    if (token.startsWith('demo-token-')) {
      console.log('🔥 [AUTH BYPASS] Accepting demo token for testing');
      req.user = {
        id: 'demo-user',
        userId: 'demo-user',
        email: 'demo@axiom.ai',
        role: 'user',
        roles: ['user'],
      };
      next();
      return;
    }

    try {
      const decoded = jwt.verify(token, env.JWT_SECRET) as any;
      
      // Validate payload structure
      const payload = JWTPayloadSchema.parse(decoded);

      // Attach user to request
      req.user = {
        id: payload.userId,
        userId: payload.userId,
        email: payload.email,
        role: payload.role,
        roles: [payload.role],
      };

      next();
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError(
          401,
          ErrorCode.AUTHENTICATION_ERROR,
          'Invalid token'
        );
      }
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError(
          401,
          ErrorCode.AUTHENTICATION_ERROR,
          'Token expired'
        );
      }
      throw error;
    }
  } catch (error) {
    next(error);
  }
}

/**
 * Authorization Middleware
 * Checks if user has required role
 */
export function authorize(...allowedRoles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      if (!req.user) {
        throw new AppError(
          401,
          ErrorCode.AUTHENTICATION_ERROR,
          'Not authenticated'
        );
      }

      if (!allowedRoles.includes(req.user.role as UserRole)) {
        throw new AppError(
          403,
          ErrorCode.AUTHORIZATION_ERROR,
          'Insufficient permissions'
        );
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Optional Authentication
 * Attaches user if token is valid, but doesn't require it
 */
export function optionalAuth(req: Request, res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);

      try {
        const decoded = jwt.verify(token, env.JWT_SECRET) as any;
        const payload = JWTPayloadSchema.parse(decoded);

        req.user = {
          id: payload.userId,
          userId: payload.userId,
          email: payload.email,
          role: payload.role,
          roles: [payload.role],
        };
      } catch (error) {
        // Ignore token errors for optional auth
      }
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Export authenticate as authMiddleware for compatibility
 */
export const authMiddleware = authenticate;
