/**
 * Billing Controller
 * Handles billing, subscriptions, payments, and usage tracking
 */

import { Request, Response, NextFunction } from 'express';
import { BillingService } from '../services/billing/billingService';
import { logger } from '@axiom/shared-layer';

const billingService = new BillingService();

/**
 * Get user subscription
 */
export async function getSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    
    const subscription = await billingService.getSubscription(userId);
    
    res.json({
      success: true,
      data: subscription,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Subscribe to a plan
 */
export async function subscribeToPlan(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { planId, paymentMethodId } = req.body;
    
    logger.info('User subscribing to plan', { userId, planId });
    
    const subscription = await billingService.createSubscription({
      userId,
      planId,
      paymentMethodId,
    });
    
    res.json({
      success: true,
      data: subscription,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Cancel subscription
 */
export async function cancelSubscription(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { immediate = false } = req.body;
    
    logger.info('User canceling subscription', { userId, immediate });
    
    await billingService.cancelSubscription(userId, immediate);
    
    res.json({
      success: true,
      message: immediate ? 'Subscription canceled immediately' : 'Subscription will cancel at period end',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get usage metrics
 */
export async function getUsageMetrics(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { startDate, endDate } = req.query;
    
    const metrics = await billingService.getUsageMetrics(userId, {
      startDate: startDate ? new Date(startDate as string) : undefined,
      endDate: endDate ? new Date(endDate as string) : undefined,
    });
    
    res.json({
      success: true,
      data: metrics,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get billing history (invoices)
 */
export async function getBillingHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { page = 1, pageSize = 20 } = req.query;
    
    const history = await billingService.getInvoices(userId, {
      page: Number(page),
      pageSize: Number(pageSize),
    });
    
    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Add payment method
 */
export async function addPaymentMethod(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { provider, token } = req.body;
    
    const paymentMethod = await billingService.addPaymentMethod({
      userId,
      provider,
      token,
    });
    
    res.json({
      success: true,
      data: paymentMethod,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List payment methods
 */
export async function listPaymentMethods(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    
    const methods = await billingService.getPaymentMethods(userId);
    
    res.json({
      success: true,
      data: methods,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Remove payment method
 */
export async function removePaymentMethod(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { paymentMethodId } = req.params;
    
    await billingService.removePaymentMethod(userId, paymentMethodId);
    
    res.json({
      success: true,
      message: 'Payment method removed',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List available plans
 */
export async function listPlans(req: Request, res: Response, next: NextFunction) {
  try {
    const plans = await billingService.getAvailablePlans();
    
    res.json({
      success: true,
      data: plans,
    });
  } catch (error) {
    next(error);
  }
}
