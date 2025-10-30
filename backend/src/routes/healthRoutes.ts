import { Router } from 'express';
import * as healthController from '../controllers/healthController';

const router = Router();

router.get('/', healthController.healthCheck);
router.get('/detailed', healthController.detailedHealthCheck);
router.get('/ready', healthController.readinessCheck);
router.get('/live', healthController.livenessCheck);

export default router;
