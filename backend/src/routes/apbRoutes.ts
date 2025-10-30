import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as apbController from '../controllers/apbController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Autonomous Project Builder (APB) Routes
 * Handles triggering and monitoring APB builds
 */

const router = Router();

// All APB routes require authentication
router.use(authenticate);

router.post('/build', asyncHandler(apbController.startBuild));
router.get('/status/:projectId', asyncHandler(apbController.getBuildStatus));
router.post('/cancel/:projectId', asyncHandler(apbController.cancelBuild));

export default router;
