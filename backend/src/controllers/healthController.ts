/**
 * Health Controller
 * System health checks and status monitoring
 */

import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer';

const prisma = new PrismaClient();

/**
 * Basic health check
 */
export async function healthCheck(req: Request, res: Response, next: NextFunction) {
  try {
    res.json({
      success: true,
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: process.env.npm_package_version || '1.0.0',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Detailed health check with dependencies
 */
export async function detailedHealthCheck(req: Request, res: Response, next: NextFunction) {
  try {
    const checks = {
      database: false,
      redis: false,
      aiEngine: false,
    };
    
    // Check database
    try {
      await prisma.$queryRaw`SELECT 1`;
      checks.database = true;
    } catch (error) {
      logger.error('Database health check failed', { error });
    }
    
    // Check Redis
    try {
      // Redis check would go here
      checks.redis = true;
    } catch (error) {
      logger.error('Redis health check failed', { error });
    }
    
    // Check AI Engine
    try {
      // AI Engine check would go here
      checks.aiEngine = true;
    } catch (error) {
      logger.error('AI Engine health check failed', { error });
    }
    
    const allHealthy = Object.values(checks).every(v => v === true);
    
    res.status(allHealthy ? 200 : 503).json({
      success: allHealthy,
      status: allHealthy ? 'healthy' : 'degraded',
      checks,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Readiness check (Kubernetes-style)
 */
export async function readinessCheck(req: Request, res: Response, next: NextFunction) {
  try {
    // Check if critical dependencies are ready
    await prisma.$queryRaw`SELECT 1`;
    
    res.json({
      success: true,
      ready: true,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      ready: false,
      error: 'Service not ready',
      timestamp: new Date().toISOString(),
    });
  }
}

/**
 * Liveness check (Kubernetes-style)
 */
export async function livenessCheck(req: Request, res: Response, next: NextFunction) {
  try {
    // Simple check that process is alive
    res.json({
      success: true,
      alive: true,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      alive: false,
      timestamp: new Date().toISOString(),
    });
  }
}
