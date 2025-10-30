import { billingOrchestrator } from '../core/billing/billingOrchestrator';
import { usageTracker } from '../core/billing/usageTracker';
import { pricingEngine } from '../core/billing/pricingEngine';
import { paymentManager } from '../core/billing/paymentManager';
import { invoiceGenerator } from '../core/billing/invoiceGenerator';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * BillingService - API Service Layer
 * 
 * Provides high-level billing operations for API endpoints:
 * - Get billing summary (dashboard data)
 * - Get usage statistics
 * - Manage subscriptions
 * - Process payments
 * - Generate invoices
 * - Manage payment methods
 */
export class BillingService {
  /**
   * Get comprehensive billing summary for user
   */
  async getBillingSummary(userId: string) {
    try {
      const summary = await billingOrchestrator.getBillingSummary(userId);
      
      // Get subscription details
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
        include: { planQuota: true },
      });

      // Get recent transactions
      const transactions = await prisma.billingTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      });

      // Get payment methods
      const paymentMethods = await paymentManager.getPaymentMethods(userId);

      return {
        ...summary,
        subscription: {
          planType: subscription?.planType || 'free',
          status: subscription?.status || 'active',
          currentPeriodStart: subscription?.currentPeriodStart,
          currentPeriodEnd: subscription?.currentPeriodEnd,
          cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd || false,
          quota: subscription?.planQuota,
        },
        transactions,
        paymentMethods,
      };
    } catch (error) {
      console.error('[BillingService] Error getting billing summary:', error);
      throw error;
    }
  }

  /**
   * Get current usage for user
   */
  async getCurrentUsage(userId: string) {
    try {
      return await usageTracker.getCurrentUsage(userId);
    } catch (error) {
      console.error('[BillingService] Error getting current usage:', error);
      throw error;
    }
  }

  /**
   * Get usage history
   */
  async getUsageHistory(userId: string, limit: number = 100) {
    try {
      return await usageTracker.getUsageHistory(userId, limit);
    } catch (error) {
      console.error('[BillingService] Error getting usage history:', error);
      throw error;
    }
  }

  /**
   * Get all available plans
   */
  async getPlans() {
    try {
      return await pricingEngine.getAllPlans();
    } catch (error) {
      console.error('[BillingService] Error getting plans:', error);
      throw error;
    }
  }

  /**
   * Upgrade/downgrade subscription
   */
  async updateSubscription(userId: string, newPlanType: string, paymentMethodId?: string) {
    try {
      // If upgrading from free, need payment method
      const currentSubscription = await prisma.subscription.findFirst({
        where: { userId },
      });

      if (currentSubscription?.planType === 'free' && newPlanType !== 'free') {
        if (!paymentMethodId) {
          throw new Error('Payment method required for paid plans');
        }
      }

      const result = await paymentManager.updateSubscription(userId, newPlanType);

      if (result.success) {
        // Send confirmation email (would integrate with email service)
        console.log(`[BillingService] Subscription updated for user ${userId} to ${newPlanType}`);
      }

      return result;
    } catch (error) {
      console.error('[BillingService] Error updating subscription:', error);
      throw error;
    }
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(userId: string, cancelAtPeriodEnd: boolean = true) {
    try {
      await paymentManager.cancelSubscription(userId, cancelAtPeriodEnd);
      
      return {
        success: true,
        message: cancelAtPeriodEnd
          ? 'Subscription will be cancelled at the end of the current period'
          : 'Subscription cancelled immediately',
      };
    } catch (error) {
      console.error('[BillingService] Error cancelling subscription:', error);
      throw error;
    }
  }

  /**
   * Add payment method
   */
  async addPaymentMethod(userId: string, paymentMethodId: string, setAsDefault: boolean = false) {
    try {
      await paymentManager.addPaymentMethod({
        userId,
        paymentMethodId,
        setAsDefault,
      });

      return {
        success: true,
        message: 'Payment method added successfully',
      };
    } catch (error) {
      console.error('[BillingService] Error adding payment method:', error);
      throw error;
    }
  }

  /**
   * Remove payment method
   */
  async removePaymentMethod(userId: string, paymentMethodId: string) {
    try {
      await paymentManager.removePaymentMethod(userId, paymentMethodId);

      return {
        success: true,
        message: 'Payment method removed successfully',
      };
    } catch (error) {
      console.error('[BillingService] Error removing payment method:', error);
      throw error;
    }
  }

  /**
   * Get payment methods
   */
  async getPaymentMethods(userId: string) {
    try {
      return await paymentManager.getPaymentMethods(userId);
    } catch (error) {
      console.error('[BillingService] Error getting payment methods:', error);
      throw error;
    }
  }

  /**
   * Get invoices for user
   */
  async getInvoices(userId: string, limit: number = 50) {
    try {
      return await prisma.invoice.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (error) {
      console.error('[BillingService] Error getting invoices:', error);
      throw error;
    }
  }

  /**
   * Get specific invoice
   */
  async getInvoice(userId: string, invoiceId: string) {
    try {
      return await prisma.invoice.findFirst({
        where: { id: invoiceId, userId },
      });
    } catch (error) {
      console.error('[BillingService] Error getting invoice:', error);
      throw error;
    }
  }

  /**
   * Generate invoice PDF
   */
  async generateInvoicePDF(invoiceId: string) {
    try {
      return await invoiceGenerator.generateFromInvoiceId(invoiceId);
    } catch (error) {
      console.error('[BillingService] Error generating invoice PDF:', error);
      throw error;
    }
  }

  /**
   * Get billing alerts
   */
  async getAlerts(userId: string, limit: number = 50) {
    try {
      return await billingOrchestrator.getUserAlerts(userId, limit);
    } catch (error) {
      console.error('[BillingService] Error getting alerts:', error);
      throw error;
    }
  }

  /**
   * Mark alert as read
   */
  async markAlertAsRead(alertId: string) {
    try {
      await billingOrchestrator.markAlertAsRead(alertId);
      return { success: true };
    } catch (error) {
      console.error('[BillingService] Error marking alert as read:', error);
      throw error;
    }
  }

  /**
   * Check quota for resource
   */
  async checkQuota(userId: string, resource: string) {
    try {
      return await billingOrchestrator.checkQuota(userId, resource as any);
    } catch (error) {
      console.error('[BillingService] Error checking quota:', error);
      throw error;
    }
  }

  /**
   * Create Stripe customer
   */
  async createCustomer(userId: string, email: string, name: string) {
    try {
      const customerId = await paymentManager.createCustomer({
        userId,
        email,
        name,
      });

      return {
        success: true,
        customerId,
      };
    } catch (error) {
      console.error('[BillingService] Error creating customer:', error);
      throw error;
    }
  }

  /**
   * Create checkout session
   */
  async createCheckoutSession(
    userId: string,
    planType: string,
    successUrl: string,
    cancelUrl: string
  ) {
    try {
      return await paymentManager.createCheckoutSession({
        userId,
        planType,
        successUrl,
        cancelUrl,
      });
    } catch (error) {
      console.error('[BillingService] Error creating checkout session:', error);
      throw error;
    }
  }

  /**
   * Get usage statistics (for analytics)
   */
  async getUsageStatistics(userId: string) {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: { userId },
        include: { planQuota: true },
      });

      if (!subscription) {
        throw new Error('Subscription not found');
      }

      // Get usage for current period
      const currentUsage = await usageTracker.getCurrentUsage(userId);

      // Get usage by project
      const projects = await prisma.project.findMany({
        where: { userId },
        select: { id: true, name: true },
      });

      const projectUsage = await Promise.all(
        projects.map(async (project) => {
          const usage = await usageTracker.getUsageByProject(project.id);
          return {
            projectId: project.id,
            projectName: project.name,
            usage,
          };
        })
      );

      // Get predicted monthly cost
      const predictedMonthlyCost = await pricingEngine.predictMonthlyCost(userId);

      // Get upgrade suggestion
      const upgradeSuggestion = await pricingEngine.suggestPlanUpgrade(userId);

      return {
        currentPeriod: {
          start: subscription.currentPeriodStart,
          end: subscription.currentPeriodEnd,
          usage: currentUsage,
        },
        projectUsage,
        predictedMonthlyCost,
        upgradeSuggestion,
      };
    } catch (error) {
      console.error('[BillingService] Error getting usage statistics:', error);
      throw error;
    }
  }

  /**
   * Get billing transactions
   */
  async getTransactions(userId: string, limit: number = 50) {
    try {
      return await prisma.billingTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (error) {
      console.error('[BillingService] Error getting transactions:', error);
      throw error;
    }
  }
}

// Export singleton instance
export const billingService = new BillingService();
