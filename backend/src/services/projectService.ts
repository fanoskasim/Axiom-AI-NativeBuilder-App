/**
 * Project Service
 * Manages project lifecycle and operations
 * Built on shared-layer foundation
 * 
 * BILLING INTEGRATED:
 * - Checks project count quota before creating
 * - Emits project creation events for billing
 * - Tracks build operations
 */

import { PrismaClient } from '@prisma/client';
import { 
  logger, 
  ProjectStatus,
  ProjectCreateRequestSchema,
  ProjectUpdateRequestSchema 
} from '@axiom/shared-layer';
import { billingOrchestrator } from '../core/billing/billingOrchestrator';

const prisma = new PrismaClient();

export class ProjectService {
  /**
   * Create new project
   * BILLING INTEGRATED: Checks project quota
   */
  async create(data: {
    name: string;
    description?: string;
    userId: string;
    templateId?: string;
  }) {
    const validated = ProjectCreateRequestSchema.parse(data);
    
    logger.info('Creating project', { name: validated.name, userId: data.userId });

    // BILLING: Check project count quota
    const quota = await billingOrchestrator.checkQuota(data.userId, 'projects');
    if (!quota.allowed) {
      throw new Error(`Project limit reached (${quota.limit}). Please upgrade your plan to create more projects.`);
    }
    
    const project = await prisma.project.create({
      data: {
        name: validated.name,
        description: validated.description,
        requirements: validated.description, // Use description as requirements
        userId: data.userId,
        status: ProjectStatus.INITIALIZING,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    // BILLING: Emit project created event
    billingOrchestrator.emitBillingEvent({
      type: 'project:created',
      userId: data.userId,
      projectId: project.id,
      metadata: {
        name: validated.name,
        templateId: data.templateId,
      },
      timestamp: new Date(),
    });

    logger.info('Project created and tracked for billing', {
      projectId: project.id,
      userId: data.userId,
    });
    
    return project;
  }
  
  /**
   * Get project by ID
   */
  async getById(id: string, userId: string) {
    const project = await prisma.project.findFirst({
      where: { 
        id,
        userId,
      },
      include: {
        files: true,
        buildLogs: {
          orderBy: { timestamp: 'desc' },
          take: 10,
        },
      },
    });
    
    if (!project) {
      throw new Error('Project not found or access denied');
    }
    
    return project;
  }
  
  /**
   * List user projects
   */
  async list(userId: string, options: { page: number; pageSize: number }) {
    const projects = await prisma.project.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
    });
    
    const total = await prisma.project.count({ where: { userId } });
    
    return {
      items: projects,
      total,
      page: options.page,
      pageSize: options.pageSize,
      totalPages: Math.ceil(total / options.pageSize),
    };
  }
  
  /**
   * Update project
   */
  async update(id: string, userId: string, data: {
    name?: string;
    description?: string;
    status?: ProjectStatus;
  }) {
    const validated = ProjectUpdateRequestSchema.parse(data);
    
    const project = await prisma.project.updateMany({
      where: { id, userId },
      data: {
        ...validated,
        updatedAt: new Date(),
      },
    });
    
    if (project.count === 0) {
      throw new Error('Project not found or access denied');
    }
    
    return this.getById(id, userId);
  }
  
  /**
   * Delete project
   */
  async delete(id: string, userId: string) {
    const result = await prisma.project.deleteMany({
      where: { id, userId },
    });
    
    if (result.count === 0) {
      throw new Error('Project not found or access denied');
    }
    
    logger.info('Project deleted', { id, userId });
  }
  
  /**
   * Add file to project
   * BILLING INTEGRATED: Tracks storage usage
   */
  async addFile(projectId: string, data: {
    path: string;
    content: string;
    language?: string;
  }, userId?: string) {
    const file = await prisma.projectFile.create({
      data: {
        projectId,
        path: data.path,
        content: data.content,
        language: data.language || 'plaintext',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    // BILLING: Track file upload and storage
    if (userId) {
      const fileSizeBytes = Buffer.byteLength(data.content, 'utf8');
      const fileSizeMb = fileSizeBytes / (1024 * 1024);

      billingOrchestrator.emitBillingEvent({
        type: 'file:uploaded',
        userId,
        projectId,
        metadata: {
          fileName: data.path,
          fileSize: fileSizeBytes,
          language: data.language,
        },
        timestamp: new Date(),
      });

      logger.info('File upload tracked for billing', {
        userId,
        projectId,
        fileName: data.path,
        sizeMb: fileSizeMb.toFixed(2),
      });
    }

    return file;
  }

  /**
   * Build project
   * BILLING INTEGRATED: Tracks build time and resources
   */
  async buildProject(projectId: string, userId?: string) {
    const sessionId = `build-${Date.now()}`;
    const startTime = Date.now();

    try {
      logger.info('Building project', { projectId, userId });

      // BILLING: Emit build start event
      if (userId) {
        billingOrchestrator.emitBillingEvent({
          type: 'project:build:start',
          userId,
          projectId,
          sessionId,
          metadata: {},
          timestamp: new Date(),
        });
      }

      // Update project status
      await prisma.project.update({
        where: { id: projectId },
        data: { 
          status: ProjectStatus.IMPLEMENTATION,
          updatedAt: new Date(),
        },
      });

      // Simulate build process (in production, this would trigger actual build)
      await new Promise(resolve => setTimeout(resolve, 3000));

      // Update to complete
      await prisma.project.update({
        where: { id: projectId },
        data: { 
          status: ProjectStatus.COMPLETED,
          updatedAt: new Date(),
        },
      });

      const duration = Date.now() - startTime;
      const cpuTime = duration / 1000; // Convert to seconds

      // BILLING: Emit build complete event
      if (userId) {
        billingOrchestrator.emitBillingEvent({
          type: 'project:build:complete',
          userId,
          projectId,
          sessionId,
          metadata: {
            status: 'success',
            duration,
            memoryMb: 512, // Estimated memory usage
          },
          timestamp: new Date(),
        });

        logger.info('Build tracked for billing', {
          userId,
          projectId,
          cpuTime: cpuTime.toFixed(2),
        });
      }

      return {
        success: true,
        duration,
        cpuTime,
      };
    } catch (error) {
      // Update to failed status
      await prisma.project.update({
        where: { id: projectId },
        data: { 
          status: ProjectStatus.FAILED,
          updatedAt: new Date(),
        },
      });

      logger.error('Build failed', { error, projectId });
      throw error;
    }
  }
}
