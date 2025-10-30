import { Router } from 'express';
import * as memoryController from '../controllers/memoryController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.post('/store', authMiddleware, memoryController.storeMemory);
router.post('/retrieve', authMiddleware, memoryController.retrieveMemories);
router.get('/stats/:projectId', authMiddleware, memoryController.getMemoryStats);
router.post('/enrich', authMiddleware, memoryController.enrichContext);
router.delete('/:projectId', authMiddleware, memoryController.deleteProjectMemories);

export default router;
