import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as projectController from '../controllers/projectController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Project Routes
 * Handles CRUD operations for projects
 */

const router = Router();

// All project routes require authentication
router.use(authenticate);

// Project CRUD
router.get('/', asyncHandler(projectController.listProjects));
router.post('/', asyncHandler(projectController.createProject));
router.get('/:id', asyncHandler(projectController.getProject));
router.put('/:id', asyncHandler(projectController.updateProject));
router.delete('/:id', asyncHandler(projectController.deleteProject));

// File operations
router.get('/:id/files', asyncHandler(projectController.getProjectFiles));
router.get('/:id/files/content', asyncHandler(projectController.getFileContent));
router.post('/:id/files', asyncHandler(projectController.createFile));
router.put('/:id/files/save', asyncHandler(projectController.saveFile));
router.delete('/:id/files/:fileId', asyncHandler(projectController.deleteFile));
router.patch('/:id/files/:fileId/rename', asyncHandler(projectController.renameFile));

export default router;
