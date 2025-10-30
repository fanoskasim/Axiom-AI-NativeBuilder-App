import { Router, Request, Response } from 'express';
import { billingService } from '../services/billingService';
import { paymentManager } from '../core/billing/paymentManager';
import { billingOrchestrator } from '../core/billing/billingOrchestrator';

const router = Router();

/**
 * Authentication middleware (assumes you have auth middleware)
 * Replace with your actual auth middleware
 */
const authenticate = (req: Request, res: Response, next: any) => {
  // For now, get userId from header
  // In production, this should come from JWT token or session
  const userId = req.headers['x-user-id'] as string || req.body.userId;
  
  if (!userId) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  
  req.userId = userId;
  next();
};

// Extend Request type to include userId
declare global {
  namespace Express {
    interface Request {
      userId?: string;
    }
  }
}

/**
 * GET /api/billing/summary
 * Get comprehensive billing dashboard data
 */
router.get('/summary', authenticate, async (req: Request, res: Response) => {
  try {
    const summary = await billingService.getBillingSummary(req.userId!);
    res.json(summary);
  } catch (error) {
    console.error('[BillingRoutes] Error getting summary:', error);
    res.status(500).json({ error: 'Failed to get billing summary' });
  }
});

/**
 * GET /api/billing/usage
 * Get current usage for user
 */
router.get('/usage', authenticate, async (req: Request, res: Response) => {
  try {
    const usage = await billingService.getCurrentUsage(req.userId!);
    res.json(usage);
  } catch (error) {
    console.error('[BillingRoutes] Error getting usage:', error);
    res.status(500).json({ error: 'Failed to get usage' });
  }
});

/**
 * GET /api/billing/usage/history
 * Get usage history
 */
router.get('/usage/history', authenticate, async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 100;
    const history = await billingService.getUsageHistory(req.userId!, limit);
    res.json(history);
  } catch (error) {
    console.error('[BillingRoutes] Error getting usage history:', error);
    res.status(500).json({ error: 'Failed to get usage history' });
  }
});

/**
 * GET /api/billing/usage/statistics
 * Get usage statistics and analytics
 */
router.get('/usage/statistics', authenticate, async (req: Request, res: Response) => {
  try {
    const statistics = await billingService.getUsageStatistics(req.userId!);
    res.json(statistics);
  } catch (error) {
    console.error('[BillingRoutes] Error getting statistics:', error);
    res.status(500).json({ error: 'Failed to get statistics' });
  }
});

/**
 * GET /api/billing/plans
 * Get all available plans
 */
router.get('/plans', async (req: Request, res: Response) => {
  try {
    const plans = await billingService.getPlans();
    res.json(plans);
  } catch (error) {
    console.error('[BillingRoutes] Error getting plans:', error);
    res.status(500).json({ error: 'Failed to get plans' });
  }
});

/**
 * POST /api/billing/subscription
 * Create or update subscription
 */
router.post('/subscription', authenticate, async (req: Request, res: Response) => {
  try {
    const { planType, paymentMethodId } = req.body;

    if (!planType) {
      return res.status(400).json({ error: 'planType is required' });
    }

    const result = await billingService.updateSubscription(
      req.userId!,
      planType,
      paymentMethodId
    );

    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error updating subscription:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to update subscription' });
  }
});

/**
 * DELETE /api/billing/subscription
 * Cancel subscription
 */
router.delete('/subscription', authenticate, async (req: Request, res: Response) => {
  try {
    const { cancelAtPeriodEnd = true } = req.body;
    
    const result = await billingService.cancelSubscription(req.userId!, cancelAtPeriodEnd);
    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error cancelling subscription:', error);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

/**
 * GET /api/billing/payment-methods
 * Get user payment methods
 */
router.get('/payment-methods', authenticate, async (req: Request, res: Response) => {
  try {
    const paymentMethods = await billingService.getPaymentMethods(req.userId!);
    res.json(paymentMethods);
  } catch (error) {
    console.error('[BillingRoutes] Error getting payment methods:', error);
    res.status(500).json({ error: 'Failed to get payment methods' });
  }
});

/**
 * POST /api/billing/payment-methods
 * Add payment method
 */
router.post('/payment-methods', authenticate, async (req: Request, res: Response) => {
  try {
    const { paymentMethodId, setAsDefault = false } = req.body;

    if (!paymentMethodId) {
      return res.status(400).json({ error: 'paymentMethodId is required' });
    }

    const result = await billingService.addPaymentMethod(
      req.userId!,
      paymentMethodId,
      setAsDefault
    );

    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error adding payment method:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to add payment method' });
  }
});

/**
 * DELETE /api/billing/payment-methods/:id
 * Remove payment method
 */
router.delete('/payment-methods/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const result = await billingService.removePaymentMethod(req.userId!, id);
    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error removing payment method:', error);
    res.status(500).json({ error: 'Failed to remove payment method' });
  }
});

/**
 * GET /api/billing/invoices
 * Get user invoices
 */
router.get('/invoices', authenticate, async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const invoices = await billingService.getInvoices(req.userId!, limit);
    res.json(invoices);
  } catch (error) {
    console.error('[BillingRoutes] Error getting invoices:', error);
    res.status(500).json({ error: 'Failed to get invoices' });
  }
});

/**
 * GET /api/billing/invoices/:id
 * Get specific invoice
 */
router.get('/invoices/:id', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const invoice = await billingService.getInvoice(req.userId!, id);
    
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    res.json(invoice);
  } catch (error) {
    console.error('[BillingRoutes] Error getting invoice:', error);
    res.status(500).json({ error: 'Failed to get invoice' });
  }
});

/**
 * GET /api/billing/invoices/:id/pdf
 * Generate and download invoice PDF
 */
router.get('/invoices/:id/pdf', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    // Verify invoice belongs to user
    const invoice = await billingService.getInvoice(req.userId!, id);
    if (!invoice) {
      return res.status(404).json({ error: 'Invoice not found' });
    }

    // Generate PDF
    const result = await billingService.generateInvoicePDF(id);

    if (!result.success) {
      return res.status(500).json({ error: result.error });
    }

    // Send PDF file
    res.download(result.filePath!, `invoice-${invoice.invoiceNumber}.pdf`);
  } catch (error) {
    console.error('[BillingRoutes] Error generating invoice PDF:', error);
    res.status(500).json({ error: 'Failed to generate invoice PDF' });
  }
});

/**
 * GET /api/billing/alerts
 * Get billing alerts
 */
router.get('/alerts', authenticate, async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const alerts = await billingService.getAlerts(req.userId!, limit);
    res.json(alerts);
  } catch (error) {
    console.error('[BillingRoutes] Error getting alerts:', error);
    res.status(500).json({ error: 'Failed to get alerts' });
  }
});

/**
 * PUT /api/billing/alerts/:id/read
 * Mark alert as read
 */
router.put('/alerts/:id/read', authenticate, async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const result = await billingService.markAlertAsRead(id);
    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error marking alert as read:', error);
    res.status(500).json({ error: 'Failed to mark alert as read' });
  }
});

/**
 * GET /api/billing/quota/:resource
 * Check quota for specific resource
 */
router.get('/quota/:resource', authenticate, async (req: Request, res: Response) => {
  try {
    const { resource } = req.params;
    const quota = await billingService.checkQuota(req.userId!, resource);
    res.json(quota);
  } catch (error) {
    console.error('[BillingRoutes] Error checking quota:', error);
    res.status(500).json({ error: 'Failed to check quota' });
  }
});

/**
 * POST /api/billing/customer
 * Create Stripe customer
 */
router.post('/customer', authenticate, async (req: Request, res: Response) => {
  try {
    const { email, name } = req.body;

    if (!email || !name) {
      return res.status(400).json({ error: 'email and name are required' });
    }

    const result = await billingService.createCustomer(req.userId!, email, name);
    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error creating customer:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create customer' });
  }
});

/**
 * POST /api/billing/checkout
 * Create Stripe checkout session
 */
router.post('/checkout', authenticate, async (req: Request, res: Response) => {
  try {
    const { planType, successUrl, cancelUrl } = req.body;

    if (!planType || !successUrl || !cancelUrl) {
      return res.status(400).json({
        error: 'planType, successUrl, and cancelUrl are required',
      });
    }

    const result = await billingService.createCheckoutSession(
      req.userId!,
      planType,
      successUrl,
      cancelUrl
    );

    res.json(result);
  } catch (error) {
    console.error('[BillingRoutes] Error creating checkout session:', error);
    res.status(500).json({ error: error instanceof Error ? error.message : 'Failed to create checkout session' });
  }
});

/**
 * GET /api/billing/transactions
 * Get billing transactions
 */
router.get('/transactions', authenticate, async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const transactions = await billingService.getTransactions(req.userId!, limit);
    res.json(transactions);
  } catch (error) {
    console.error('[BillingRoutes] Error getting transactions:', error);
    res.status(500).json({ error: 'Failed to get transactions' });
  }
});

/**
 * POST /api/billing/webhook
 * Handle Stripe webhooks
 */
router.post('/webhook', async (req: Request, res: Response) => {
  try {
    const signature = req.headers['stripe-signature'] as string;

    if (!signature) {
      return res.status(400).json({ error: 'Missing stripe-signature header' });
    }

    // Verify webhook signature and construct event
    const event = paymentManager.verifyWebhookSignature(
      req.body,
      signature
    );

    // Handle webhook
    await paymentManager.handleWebhook(event);

    res.json({ received: true });
  } catch (error) {
    console.error('[BillingRoutes] Webhook error:', error);
    res.status(400).json({ error: error instanceof Error ? error.message : 'Bad request' });
  }
});

/**
 * POST /api/billing/track
 * Manual usage tracking (for testing/debugging)
 */
router.post('/track', authenticate, async (req: Request, res: Response) => {
  try {
    const event = {
      type: req.body.type,
      userId: req.userId!,
      projectId: req.body.projectId,
      sessionId: req.body.sessionId,
      metadata: req.body.metadata || {},
      timestamp: new Date(),
    };

    billingOrchestrator.emitBillingEvent(event as any);

    res.json({ success: true, message: 'Event tracked' });
  } catch (error) {
    console.error('[BillingRoutes] Error tracking event:', error);
    res.status(500).json({ error: 'Failed to track event' });
  }
});

export default router;
