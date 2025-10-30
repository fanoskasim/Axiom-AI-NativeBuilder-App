import { Router } from 'express';
import * as pluginController from '../controllers/pluginController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.get('/:projectId', authMiddleware, pluginController.listPlugins);
router.post('/install', authMiddleware, pluginController.installPlugin);
router.post('/uninstall', authMiddleware, pluginController.uninstallPlugin);
router.post('/execute', authMiddleware, pluginController.executePlugin);

export default router;
