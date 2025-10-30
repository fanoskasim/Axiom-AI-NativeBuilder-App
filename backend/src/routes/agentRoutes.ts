import { Router } from 'express';
import * as agentController from '../controllers/agentController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.post('/execute', authMiddleware, agentController.executeAgent);
router.get('/:agentId/status', authMiddleware, agentController.getAgentStatus);
router.get('/list', authMiddleware, agentController.listAgents);
router.post('/council/debate', authMiddleware, agentController.startCouncilDebate);
router.get('/history/:projectId', authMiddleware, agentController.getAgentHistory);

export default router;
