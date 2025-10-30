import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as gitController from '../controllers/gitController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Git Routes
 * Handles Git operations for projects
 */

const router = Router();

// All Git routes require authentication
router.use(authenticate);

// Repository management
router.post('/:id/init', asyncHandler(gitController.initRepository));
router.get('/:id/status', asyncHandler(gitController.getStatus));

// Staging and committing
router.post('/:id/stage', asyncHandler(gitController.stageFiles));
router.post('/:id/unstage', asyncHandler(gitController.unstageFiles));
router.post('/:id/commit', asyncHandler(gitController.commit));
router.get('/:id/commits', asyncHandler(gitController.getCommitHistory));

// Branch management
router.get('/:id/branches', asyncHandler(gitController.getBranches));
router.post('/:id/branches', asyncHandler(gitController.createBranch));
router.put('/:id/branches/switch', asyncHandler(gitController.switchBranch));
router.delete('/:id/branches', asyncHandler(gitController.deleteBranch));

// Remote operations
router.get('/:id/remotes', asyncHandler(gitController.getRemotes));
router.post('/:id/remotes', asyncHandler(gitController.addRemote));
router.post('/:id/push', asyncHandler(gitController.push));
router.post('/:id/pull', asyncHandler(gitController.pull));
router.post('/:id/fetch', asyncHandler(gitController.fetch));

// Diff and changes
router.get('/:id/diff', asyncHandler(gitController.getDiff));
router.post('/:id/discard', asyncHandler(gitController.discardChanges));

// File diff (for DiffViewer)
router.get('/:id/files/:filePath/diff', asyncHandler(gitController.getFileDiff));

// Commit diff
router.get('/:id/commits/:commitHash/diff', asyncHandler(gitController.getCommitDiff));

// Conflict resolution
router.get('/:id/conflicts', asyncHandler(gitController.getConflicts));
router.get('/:id/files/:filePath/conflicts', asyncHandler(gitController.checkFileConflicts));
router.post('/:id/conflicts/resolve', asyncHandler(gitController.resolveConflict));

export default router;
