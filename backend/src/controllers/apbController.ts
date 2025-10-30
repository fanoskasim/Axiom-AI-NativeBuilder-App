import { Request, Response } from 'express';
import { APBBuildRequestSchema, ErrorCode } from '@axiom/shared-layer';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import axios from 'axios';
import env from '../config/env';

/**
 * Autonomous Project Builder Controller
 * Interfaces with the AI Engine to trigger and monitor builds
 */

/**
 * Start APB build for a project
 */
export async function startBuild(req: Request, res: Response): Promise<void> {
  const data = APBBuildRequestSchema.parse(req.body);

  // Verify project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id: data.projectId },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Check if project is already building
  if (['blueprint', 'scaffolding', 'implementation', 'quality_check'].includes(project.status)) {
    throw new AppError(
      409,
      ErrorCode.CONFLICT,
      'Project build is already in progress'
    );
  }

  // Update project status
  await prisma.project.update({
    where: { id: data.projectId },
    data: {
      status: 'blueprint',
      progress: 0,
    },
  });

  try {
    // Forward request to AI Engine
    const response = await axios.post(
      `${env.AI_ENGINE_URL}/api/internal/apb/build`,
      data,
      {
        headers: {
          'Content-Type': 'application/json',
          ...(env.AI_ENGINE_API_KEY && {
            'X-API-Key': env.AI_ENGINE_API_KEY,
          }),
        },
        timeout: 10000,
      }
    );

    res.json({
      success: true,
      data: response.data,
    });
  } catch (error: any) {
    // Update project status to failed
    await prisma.project.update({
      where: { id: data.projectId },
      data: { status: 'failed' },
    });

    if (axios.isAxiosError(error)) {
      throw new AppError(
        503,
        ErrorCode.SERVICE_UNAVAILABLE,
        'AI Engine is currently unavailable',
        { details: error.message }
      );
    }

    throw error;
  }
}

/**
 * Get build status for a project
 */
export async function getBuildStatus(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      agentTasks: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
      buildLogs: {
        orderBy: { timestamp: 'desc' },
        take: 50,
      },
    },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  res.json({
    success: true,
    data: {
      projectId: project.id,
      status: project.status,
      progress: project.progress,
      recentTasks: project.agentTasks,
      recentLogs: project.buildLogs,
      blueprint: project.blueprint,
      fileStructure: project.fileStructure,
    },
  });
}

/**
 * Cancel ongoing build
 */
export async function cancelBuild(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Update project status to paused
  await prisma.project.update({
    where: { id: projectId },
    data: { status: 'paused' },
  });

  try {
    // Notify AI Engine to cancel build
    await axios.post(
      `${env.AI_ENGINE_URL}/api/internal/apb/cancel`,
      { projectId },
      {
        headers: {
          'Content-Type': 'application/json',
          ...(env.AI_ENGINE_API_KEY && {
            'X-API-Key': env.AI_ENGINE_API_KEY,
          }),
        },
        timeout: 5000,
      }
    );
  } catch (error) {
    // Log error but don't fail the request
    console.error('Failed to notify AI Engine of cancellation:', error);
  }

  res.json({
    success: true,
    data: { message: 'Build cancelled successfully' },
  });
}
