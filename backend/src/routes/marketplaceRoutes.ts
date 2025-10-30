import { Router } from 'express';
import * as marketplaceController from '../controllers/marketplaceController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.get('/search', marketplaceController.searchMarketplace);
router.get('/templates/:id', marketplaceController.getTemplateById);
router.post('/templates/install', authMiddleware, marketplaceController.installTemplate);
router.post('/templates/publish', authMiddleware, marketplaceController.publishTemplate);
router.get('/installations', authMiddleware, marketplaceController.listUserInstallations);

export default router;
