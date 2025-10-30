import { APBOrchestrator } from '../../../ai-engine/src/apb/APBOrchestrator';
import { RedisService } from '../../../ai-engine/src/services/RedisService';
import { MemoryService } from '../../../ai-engine/src/memory/MemoryService';
import { APBBuildRequest, logger } from '@axiom/shared-layer';
import prisma from '../config/database';
import env from '../config/env';

/**
 * APB Service Wrapper
 * 
 * Bridges the WebSocket server to the APB Orchestrator in ai-engine service.
 * Provides a simplified interface for starting builds and monitoring progress.
 */
export class APBService {
  private orchestrator: APBOrchestrator;
  private redisService: RedisService;
  private memoryService: MemoryService;

  constructor() {
    // Initialize Redis service for APB
    this.redisService = new RedisService(env.REDIS_URL);
    
    // Initialize Memory service for storing project context
    this.memoryService = new MemoryService(prisma, env.GEMINI_API_KEY || '');  // ✅ FIXED: Pass API key with fallback
    
    // Initialize APB Orchestrator with shared Prisma client and Redis
    this.orchestrator = new APBOrchestrator(
      env.GEMINI_API_KEY,
      this.redisService,
      undefined, // taskQueue - placeholder
      prisma,
      this.memoryService  // ✅ FIXED: Pass real MemoryService instead of undefined
    );

    logger.info('APBService initialized');
  }

  /**
   * Start a new APB build
   * 
   * @param request - Build request with projectId, goal, techStack, constraints
   * @returns sessionId - Unique session identifier for this build
   */
  async startBuild(request: APBBuildRequest): Promise<string> {
    try {
      logger.info('Starting APB build via APBService', {
        projectId: request.projectId,
        goal: request.goal.substring(0, 100),
      });

      // Call the real APB Orchestrator
      const sessionId = await this.orchestrator.startProject(request);

      logger.info('APB build started successfully', {
        projectId: request.projectId,
        sessionId,
      });

      return sessionId;
    } catch (error: any) {
      logger.error('Failed to start APB build', {
        projectId: request.projectId,
        error: error.message,
        stack: error.stack,
      });
      throw error;
    }
  }

  /**
   * Get build status for a project
   * 
   * @param projectId - Project UUID
   * @returns Build status with phase, progress, status, and optional errors
   */
  async getBuildStatus(projectId: string): Promise<{
    phase: string;
    progress: number;
    status: string;
    errors?: string[];
  }> {
    try {
      return await this.orchestrator.getStatus(projectId);
    } catch (error: any) {
      logger.error('Failed to get APB build status', {
        projectId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Cancel an ongoing build
   * 
   * @param projectId - Project UUID
   * @returns Success status
   */
  async cancelBuild(projectId: string): Promise<boolean> {
    try {
      logger.info('Cancelling APB build', { projectId });

      // Update project status to cancelled
      await prisma.project.update({
        where: { id: projectId },
        data: { status: 'cancelled' },
      });

      // Publish cancellation event to Redis
      await this.redisService.publish('apb-events', JSON.stringify({
        projectId,
        phase: 'completion',
        progress: 0,
        message: 'Build cancelled by user',
        timestamp: new Date().toISOString(),
      }));

      logger.info('APB build cancelled', { projectId });
      return true;
    } catch (error: any) {
      logger.error('Failed to cancel APB build', {
        projectId,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get Redis service for direct access if needed
   */
  getRedisService(): RedisService {
    return this.redisService;
  }

  /**
   * Close connections
   */
  async close(): Promise<void> {
    logger.info('Closing APBService connections');
    await this.redisService.disconnect();
  }
}

// Export singleton instance
export const apbService = new APBService();
