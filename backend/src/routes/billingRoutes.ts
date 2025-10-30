import { Router } from 'express';
import * as billingController from '../controllers/billingController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.get('/subscription', authMiddleware, billingController.getSubscription);
router.post('/subscribe', authMiddleware, billingController.subscribeToPlan);
router.post('/cancel', authMiddleware, billingController.cancelSubscription);
router.get('/usage', authMiddleware, billingController.getUsageMetrics);
router.get('/history', authMiddleware, billingController.getBillingHistory);
router.get('/payment-methods', authMiddleware, billingController.listPaymentMethods);
router.post('/payment-methods', authMiddleware, billingController.addPaymentMethod);
router.delete('/payment-methods/:paymentMethodId', authMiddleware, billingController.removePaymentMethod);
router.get('/plans', billingController.listPlans);

export default router;
