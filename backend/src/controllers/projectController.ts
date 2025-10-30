import { Request, Response } from 'express';
import { ProjectCreateRequestSchema, ProjectUpdateRequestSchema, ErrorCode } from '@axiom/shared-layer';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { promises as fs } from 'fs';
import path from 'path';

// Projects directory - all project files stored here
// Using __dirname ensures correct path regardless of where process is started from
const PROJECTS_DIR = path.join(__dirname, '..', '..', '..', 'projects');

/**
 * Project Controller
 */

/**
 * List all projects for authenticated user
 */
export async function listProjects(req: Request, res: Response): Promise<void> {
  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const skip = (page - 1) * limit;

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where: { userId: req.user!.userId },
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        name: true,
        description: true,
        status: true,
        progress: true,
        targetPlatform: true,
        visibility: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.project.count({
      where: { userId: req.user!.userId },
    }),
  ]);

  res.json({
    success: true,
    data: {
      items: projects,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    },
  });
}

/**
 * Create a new project
 */
export async function createProject(req: Request, res: Response): Promise<void> {
  const data = ProjectCreateRequestSchema.parse(req.body);

  const project = await prisma.project.create({
    data: {
      userId: req.user!.userId,
      name: data.name,
      description: data.description,
      requirements: data.requirements,
      techStack: data.techStack || [],
      targetPlatform: data.targetPlatform,
      visibility: data.visibility,
      status: 'initializing',
    },
  });

  res.status(201).json({
    success: true,
    data: project,
  });
}

/**
 * Get project by ID
 */
export async function getProject(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          files: true,
          agentTasks: true,
        },
      },
    },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  // Check authorization
  if (project.userId !== req.user!.userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  res.json({
    success: true,
    data: project,
  });
}

/**
 * Update project
 */
export async function updateProject(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const data = ProjectUpdateRequestSchema.parse(req.body);

  // Check if project exists and user has access
  const existing = await prisma.project.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (existing.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Update project
  const project = await prisma.project.update({
    where: { id },
    data,
  });

  res.json({
    success: true,
    data: project,
  });
}

/**
 * Delete project
 */
export async function deleteProject(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  // Check if project exists and user has access
  const existing = await prisma.project.findUnique({
    where: { id },
  });

  if (!existing) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (existing.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Delete project (cascade will delete related records)
  await prisma.project.delete({
    where: { id },
  });

  res.json({
    success: true,
    data: { message: 'Project deleted successfully' },
  });
}

/**
 * Get project files
 */
export async function getProjectFiles(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  const files = await prisma.projectFile.findMany({
    where: { projectId: id },
    orderBy: { path: 'asc' },
  });

  res.json({
    success: true,
    data: files,
  });
}

/**
 * Get file content
 */
export async function getFileContent(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const filePath = req.query.path as string;

  if (!filePath) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'File path is required');
  }

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Get file
  const file = await prisma.projectFile.findFirst({
    where: {
      projectId: id,
      path: filePath,
    },
  });

  if (!file) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  res.json({
    success: true,
    data: {
      content: file.content,
      language: file.language,
    },
  });
}

/**
 * Create or update file
 */
export async function saveFile(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { path, content, language } = req.body;

  if (!path || content === undefined) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Path and content are required');
  }

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Upsert file (create or update)
  const file = await prisma.projectFile.upsert({
    where: {
      projectId_path: {
        projectId: id,
        path,
      },
    },
    update: {
      content,
      language: language || inferLanguageFromPath(path),
      updatedAt: new Date(),
    },
    create: {
      projectId: id,
      path,
      content,
      language: language || inferLanguageFromPath(path),
    },
  });

  // Write to filesystem
  try {
    const projectDir = path.join(PROJECTS_DIR, id);
    const filePath = path.join(projectDir, path);
    const fileDir = path.dirname(filePath);

    // Ensure directory exists
    await fs.mkdir(fileDir, { recursive: true });

    // Write file content
    await fs.writeFile(filePath, content, 'utf8');

    console.log(`[saveFile] Written to filesystem: ${filePath}`);
  } catch (fsError) {
    console.error('[saveFile] Filesystem write error:', fsError);
    // Database already updated, log error but don't fail the request
  }

  res.json({
    success: true,
    data: file,
  });
}

/**
 * Create new file
 */
export async function createFile(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { path, content = '', language } = req.body;

  if (!path) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Path is required');
  }

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Check if file already exists
  const existing = await prisma.projectFile.findFirst({
    where: {
      projectId: id,
      path,
    },
  });

  if (existing) {
    throw new AppError(409, ErrorCode.VALIDATION_ERROR, 'File already exists');
  }

  // Create file
  const file = await prisma.projectFile.create({
    data: {
      projectId: id,
      path,
      content,
      language: language || inferLanguageFromPath(path),
    },
  });

  // Write to filesystem
  try {
    const projectDir = path.join(PROJECTS_DIR, id);
    const filePath = path.join(projectDir, path);
    const fileDir = path.dirname(filePath);

    // Ensure directory exists
    await fs.mkdir(fileDir, { recursive: true });

    // Write file content
    await fs.writeFile(filePath, content, 'utf8');

    console.log(`[createFile] Written to filesystem: ${filePath}`);
  } catch (fsError) {
    console.error('[createFile] Filesystem write error:', fsError);
    // Database already created, log error but don't fail the request
  }

  res.status(201).json({
    success: true,
    data: file,
  });
}

/**
 * Delete file
 */
export async function deleteFile(req: Request, res: Response): Promise<void> {
  const { id, fileId } = req.params;

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Check if file exists
  const file = await prisma.projectFile.findUnique({
    where: { id: fileId },
  });

  if (!file || file.projectId !== id) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  // Delete file from database
  await prisma.projectFile.delete({
    where: { id: fileId },
  });

  // Delete from filesystem
  try {
    const projectDir = path.join(PROJECTS_DIR, id);
    const filePath = path.join(projectDir, file.path);

    // Check if file exists before deleting
    try {
      await fs.access(filePath);
      await fs.unlink(filePath);
      console.log(`[deleteFile] Deleted from filesystem: ${filePath}`);
    } catch (accessError) {
      console.log(`[deleteFile] File not found on filesystem: ${filePath}`);
    }
  } catch (fsError) {
    console.error('[deleteFile] Filesystem delete error:', fsError);
    // Database already deleted, log error but don't fail the request
  }

  res.json({
    success: true,
    data: { message: 'File deleted successfully' },
  });
}

/**
 * Rename file
 */
export async function renameFile(req: Request, res: Response): Promise<void> {
  const { id, fileId } = req.params;
  const { newPath } = req.body;

  if (!newPath) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'New path is required');
  }

  // Check if project exists and user has access
  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // Check if file exists
  const file = await prisma.projectFile.findUnique({
    where: { id: fileId },
  });

  if (!file || file.projectId !== id) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  // Check if new path already exists
  const existingAtNewPath = await prisma.projectFile.findFirst({
    where: {
      projectId: id,
      path: newPath,
    },
  });

  if (existingAtNewPath) {
    throw new AppError(409, ErrorCode.VALIDATION_ERROR, 'File already exists at new path');
  }

  // Update file path in database
  const updatedFile = await prisma.projectFile.update({
    where: { id: fileId },
    data: {
      path: newPath,
      language: inferLanguageFromPath(newPath),
    },
  });

  // Rename on filesystem
  try {
    const projectDir = path.join(PROJECTS_DIR, id);
    const oldFilePath = path.join(projectDir, file.path);
    const newFilePath = path.join(projectDir, newPath);
    const newFileDir = path.dirname(newFilePath);

    // Ensure new directory exists
    await fs.mkdir(newFileDir, { recursive: true });

    // Check if old file exists
    try {
      await fs.access(oldFilePath);
      // Rename (move) the file
      await fs.rename(oldFilePath, newFilePath);
      console.log(`[renameFile] Renamed on filesystem: ${oldFilePath} -> ${newFilePath}`);
    } catch (accessError) {
      console.log(`[renameFile] Old file not found on filesystem: ${oldFilePath}`);
      // File doesn't exist, create new file with content from database
      await fs.writeFile(newFilePath, file.content, 'utf8');
      console.log(`[renameFile] Created new file on filesystem: ${newFilePath}`);
    }
  } catch (fsError) {
    console.error('[renameFile] Filesystem rename error:', fsError);
    // Database already updated, log error but don't fail the request
  }

  res.json({
    success: true,
    data: updatedFile,
  });
}

/**
 * Helper: Infer language from file path
 */
function inferLanguageFromPath(path: string): string {
  const extension = path.split('.').pop()?.toLowerCase();
  const languageMap: Record<string, string> = {
    'ts': 'typescript',
    'tsx': 'typescript',
    'js': 'javascript',
    'jsx': 'javascript',
    'json': 'json',
    'html': 'html',
    'css': 'css',
    'scss': 'scss',
    'sass': 'sass',
    'less': 'less',
    'md': 'markdown',
    'py': 'python',
    'rb': 'ruby',
    'go': 'go',
    'java': 'java',
    'c': 'c',
    'cpp': 'cpp',
    'rs': 'rust',
    'php': 'php',
    'sh': 'shell',
    'yml': 'yaml',
    'yaml': 'yaml',
    'xml': 'xml',
    'sql': 'sql',
  };
  return languageMap[extension || ''] || 'plaintext';
}
