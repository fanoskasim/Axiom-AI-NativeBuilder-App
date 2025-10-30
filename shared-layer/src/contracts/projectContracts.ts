import { z } from 'zod';

/**
 * Project Status
 */
export enum ProjectStatus {
  INITIALIZING = 'initializing',
  BLUEPRINT = 'blueprint',
  SCAFFOLDING = 'scaffolding',
  IMPLEMENTATION = 'implementation',
  QUALITY_CHECK = 'quality_check',
  DEPLOYMENT = 'deployment',
  COMPLETED = 'completed',
  FAILED = 'failed',
  PAUSED = 'paused',
}

/**
 * Project Create Request Schema
 */
export const ProjectCreateRequestSchema = z.object({
  name: z.string().min(1).max(255),
  description: z.string().min(10).max(5000),
  requirements: z.string().min(20),
  techStack: z.array(z.string()).optional(),
  targetPlatform: z.enum(['web', 'mobile', 'desktop', 'api', 'cli']).default('web'),
  visibility: z.enum(['private', 'public']).default('private'),
});

export type ProjectCreateRequest = z.infer<typeof ProjectCreateRequestSchema>;

/**
 * Project Schema
 */
export const ProjectSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  name: z.string(),
  description: z.string(),
  requirements: z.string(),
  status: z.nativeEnum(ProjectStatus),
  techStack: z.array(z.string()).default([]),
  targetPlatform: z.string(),
  visibility: z.string(),
  progress: z.number().min(0).max(100).default(0),
  blueprint: z.any().nullable(),
  fileStructure: z.any().nullable(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  completedAt: z.string().datetime().nullable(),
});

export type Project = z.infer<typeof ProjectSchema>;

/**
 * Project Update Request Schema
 */
export const ProjectUpdateRequestSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().min(10).max(5000).optional(),
  status: z.nativeEnum(ProjectStatus).optional(),
  visibility: z.enum(['private', 'public']).optional(),
});

export type ProjectUpdateRequest = z.infer<typeof ProjectUpdateRequestSchema>;

/**
 * Project File Schema
 */
export const ProjectFileSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  path: z.string(),
  content: z.string(),
  language: z.string(),
  size: z.number().int().nonnegative(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type ProjectFile = z.infer<typeof ProjectFileSchema>;
