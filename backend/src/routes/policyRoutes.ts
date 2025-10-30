import { Router } from 'express';
import * as policyController from '../controllers/policyController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.get('/', authMiddleware, policyController.listPolicies);
router.post('/evaluate', authMiddleware, policyController.evaluatePolicy);
router.post('/', authMiddleware, policyController.createPolicy);

export default router;
