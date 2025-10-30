import Stripe from 'stripe';
import { PrismaClient } from '@prisma/client';
import { EventEmitter } from 'events';

const prisma = new PrismaClient();

// Initialize Stripe with API key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2025-09-30.clover',
  typescript: true,
});

export interface CreateCustomerParams {
  userId: string;
  email: string;
  name: string;
  metadata?: Record<string, string>;
}

export interface CreateSubscriptionParams {
  userId: string;
  planType: 'free' | 'starter' | 'pro' | 'enterprise';
  paymentMethodId?: string;
}

export interface ProcessPaymentParams {
  userId: string;
  amount: number; // in dollars
  currency?: string;
  description?: string;
  invoiceId?: string;
  metadata?: Record<string, string>;
}

export interface AddPaymentMethodParams {
  userId: string;
  paymentMethodId: string; // From Stripe.js on frontend
  setAsDefault?: boolean;
}

export interface PaymentResult {
  success: boolean;
  transactionId?: string;
  error?: string;
  metadata?: Record<string, any>;
}

/**
 * PaymentManager - Stripe Payment Integration
 * 
 * Handles all payment-related operations:
 * - Customer creation and management
 * - Payment method storage (cards, bank accounts)
 * - One-time payments and charges
 * - Subscription management
 * - Webhook handling for payment events
 * - Refunds and disputes
 * 
 * Security: PCI-DSS compliant through Stripe
 */
class PaymentManager extends EventEmitter {
  private readonly DEFAULT_CURRENCY = 'usd';

  /**
   * Create Stripe customer
   */
  async createCustomer(params: CreateCustomerParams): Promise<string> {
    try {
      console.log(`[PaymentManager] Creating Stripe customer for user: ${params.userId}`);

      // Check if customer already exists
      const subscription = await prisma.subscription.findFirst({
        where: { userId: params.userId },
      });

      if (subscription?.stripeCustomerId) {
        console.log(`[PaymentManager] Customer already exists: ${subscription.stripeCustomerId}`);
        return subscription.stripeCustomerId;
      }

      // Create Stripe customer
      const customer = await stripe.customers.create({
        email: params.email,
        name: params.name,
        metadata: {
          userId: params.userId,
          ...params.metadata,
        },
      });

      console.log(`[PaymentManager] ✅ Stripe customer created: ${customer.id}`);

      // Store customer ID in database
      if (subscription) {
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { stripeCustomerId: customer.id },
        });
      } else {
        // Create default free subscription
        await prisma.subscription.create({
          data: {
            userId: params.userId,
            planType: 'free',
            status: 'active',
            stripeCustomerId: customer.id,
            currentPeriodStart: new Date(),
            currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
          },
        });
      }

      return customer.id;
    } catch (error) {
      console.error('[PaymentManager] Error creating customer:', error);
      throw new Error(`Failed to create customer: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Add payment method to customer
   */
  async addPaymentMethod(params: AddPaymentMethodParams): Promise<void> {
    try {
      console.log(`[PaymentManager] Adding payment method for user: ${params.userId}`);

      // Get subscription with customer ID
      const subscription = await prisma.subscription.findFirst({
        where: { userId: params.userId },
      });

      if (!subscription?.stripeCustomerId) {
        throw new Error('Customer not found. Please create customer first.');
      }

      // Attach payment method to customer
      await stripe.paymentMethods.attach(params.paymentMethodId, {
        customer: subscription.stripeCustomerId,
      });

      // Get payment method details
      const paymentMethod = await stripe.paymentMethods.retrieve(params.paymentMethodId);

      // Store in database
      await prisma.paymentMethod.create({
        data: {
          userId: params.userId,
          stripePaymentMethodId: params.paymentMethodId,
          type: paymentMethod.type, // 'card' or 'bank_account'
          last4: paymentMethod.card?.last4 || '',
          brand: paymentMethod.card?.brand || '',
          isDefault: params.setAsDefault || false,
        },
      });

      // Set as default if requested
      if (params.setAsDefault) {
        await stripe.customers.update(subscription.stripeCustomerId, {
          invoice_settings: {
            default_payment_method: params.paymentMethodId,
          },
        });

        // Update other payment methods to not be default
        await prisma.paymentMethod.updateMany({
          where: {
            userId: params.userId,
            stripePaymentMethodId: { not: params.paymentMethodId },
          },
          data: { isDefault: false },
        });
      }

      console.log(`[PaymentManager] ✅ Payment method added: ${params.paymentMethodId}`);

      // Emit event
      this.emit('payment:method:added', { userId: params.userId, paymentMethodId: params.paymentMethodId });
    } catch (error) {
      console.error('[PaymentManager] Error adding payment method:', error);
      throw new Error(`Failed to add payment method: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Remove payment method
   */
  async removePaymentMethod(userId: string, paymentMethodId: string): Promise<void> {
    try {
      console.log(`[PaymentManager] Removing payment method: ${paymentMethodId}`);

      // Detach from Stripe
      await stripe.paymentMethods.detach(paymentMethodId);

      // Remove from database
      await prisma.paymentMethod.delete({
        where: {
          userId,
          stripePaymentMethodId: paymentMethodId,
        },
      });

      console.log(`[PaymentManager] ✅ Payment method removed`);

      this.emit('payment:method:removed', { userId, paymentMethodId });
    } catch (error) {
      console.error('[PaymentManager] Error removing payment method:', error);
      throw new Error(`Failed to remove payment method: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Get user payment methods
   */
  async getPaymentMethods(userId: string): Promise<any[]> {
    try {
      return await prisma.paymentMethod.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });
    } catch (error) {
      console.error('[PaymentManager] Error getting payment methods:', error);
      throw error;
    }
  }

  /**
   * Process one-time payment
   */
  async processPayment(params: ProcessPaymentParams): Promise<PaymentResult> {
    try {
      console.log(`[PaymentManager] Processing payment for user: ${params.userId}, amount: $${params.amount}`);

      // Get subscription with customer ID
      const subscription = await prisma.subscription.findFirst({
        where: { userId: params.userId },
      });

      if (!subscription?.stripeCustomerId) {
        throw new Error('Customer not found');
      }

      // Convert dollars to cents
      const amountInCents = Math.round(params.amount * 100);

      // Create payment intent
      const paymentIntent = await stripe.paymentIntents.create({
        amount: amountInCents,
        currency: params.currency || this.DEFAULT_CURRENCY,
        customer: subscription.stripeCustomerId,
        description: params.description || `Payment for Axiom Studio`,
        metadata: {
          userId: params.userId,
          invoiceId: params.invoiceId || '',
          ...params.metadata,
        },
        automatic_payment_methods: {
          enabled: true,
        },
      });

      console.log(`[PaymentManager] Payment intent created: ${paymentIntent.id}`);

      // If payment succeeded immediately
      if (paymentIntent.status === 'succeeded') {
        await this.handleSuccessfulPayment(paymentIntent);

        return {
          success: true,
          transactionId: paymentIntent.id,
          metadata: {
            amount: params.amount,
            currency: params.currency || this.DEFAULT_CURRENCY,
            status: paymentIntent.status,
          },
        };
      }

      // Payment requires further action (3D Secure, etc.)
      return {
        success: false,
        error: 'Payment requires confirmation',
        metadata: {
          clientSecret: paymentIntent.client_secret,
          paymentIntentId: paymentIntent.id,
        },
      };
    } catch (error) {
      console.error('[PaymentManager] Error processing payment:', error);
      const errorMsg = error instanceof Error ? error.message : String(error);
      
      this.emit('payment:failed', {
        userId: params.userId,
        amount: params.amount,
        error: errorMsg,
      });

      return {
        success: false,
        error: errorMsg,
      };
    }
  }

  /**
   * Create subscription (for recurring billing)
   */
  async createSubscription(params: CreateSubscriptionParams): Promise<PaymentResult> {
    try {
      console.log(`[PaymentManager] Creating subscription for user: ${params.userId}, plan: ${params.planType}`);

      // Get subscription record
      const subscription = await prisma.subscription.findFirst({
        where: { userId: params.userId },
        include: { planQuota: true },
      });

      if (!subscription?.stripeCustomerId) {
        throw new Error('Customer not found');
      }

      // Get plan pricing
      const planQuota = subscription.planQuota;
      if (!planQuota) {
        throw new Error('Plan not found');
      }

      // Free plan - no Stripe subscription needed
      if (params.planType === 'free') {
        await prisma.subscription.update({
          where: { id: subscription.id },
          data: {
            planType: 'free',
            status: 'active',
            stripeSubscriptionId: null,
          },
        });

        return { success: true };
      }

      // Create Stripe price for the plan (if not exists)
      // In production, you'd create these prices once in Stripe Dashboard
      const priceInCents = Math.round(planQuota.basePrice * 100);

      // Create Stripe subscription
      const stripeSubscription = await stripe.subscriptions.create({
        customer: subscription.stripeCustomerId,
        items: [
          {
            price_data: {
              currency: this.DEFAULT_CURRENCY,
              product: `Axiom Studio ${params.planType.charAt(0).toUpperCase() + params.planType.slice(1)} Plan`,
              unit_amount: priceInCents,
              recurring: {
                interval: 'month',
              },
            },
          },
        ],
        default_payment_method: params.paymentMethodId,
        metadata: {
          userId: params.userId,
          planType: params.planType,
        },
      });

      // Update database
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          planType: params.planType,
          status: 'active',
          stripeSubscriptionId: stripeSubscription.id,
          currentPeriodStart: (stripeSubscription as any).current_period_start 
            ? new Date((stripeSubscription as any).current_period_start * 1000) 
            : null,
          currentPeriodEnd: (stripeSubscription as any).current_period_end 
            ? new Date((stripeSubscription as any).current_period_end * 1000) 
            : null,
        },
      });

      console.log(`[PaymentManager] ✅ Subscription created: ${stripeSubscription.id}`);

      this.emit('subscription:created', {
        userId: params.userId,
        planType: params.planType,
        subscriptionId: stripeSubscription.id,
      });

      return {
        success: true,
        transactionId: stripeSubscription.id,
        metadata: {
          planType: params.planType,
          amount: planQuota.basePrice,
        },
      };
    } catch (error) {
      console.error('[PaymentManager] Error creating subscription:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(userId: string, cancelAtPeriodEnd: boolean = true): Promise<void> {
    try {
      console.log(`[PaymentManager] Canceling subscription for user: ${userId}`);

      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
      });

      if (!subscription?.stripeSubscriptionId) {
        throw new Error('No active subscription found');
      }

      // Cancel in Stripe
      if (cancelAtPeriodEnd) {
        await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
          cancel_at_period_end: true,
        });

        await prisma.subscription.update({
          where: { id: subscription.id },
          data: { cancelAtPeriodEnd: true },
        });

        console.log(`[PaymentManager] ✅ Subscription will cancel at period end`);
      } else {
        await stripe.subscriptions.cancel(subscription.stripeSubscriptionId);

        await prisma.subscription.update({
          where: { id: subscription.id },
          data: {
            status: 'cancelled',
            cancelAtPeriodEnd: false,
          },
        });

        console.log(`[PaymentManager] ✅ Subscription cancelled immediately`);
      }

      this.emit('subscription:cancelled', { userId });
    } catch (error) {
      console.error('[PaymentManager] Error canceling subscription:', error);
      throw error;
    }
  }

  /**
   * Update subscription plan
   */
  async updateSubscription(userId: string, newPlanType: string): Promise<PaymentResult> {
    try {
      console.log(`[PaymentManager] Updating subscription for user: ${userId} to plan: ${newPlanType}`);

      const subscription = await prisma.subscription.findFirst({
        where: { userId },
      });

      if (!subscription?.stripeSubscriptionId) {
        // No existing subscription, create new one
        return await this.createSubscription({
          userId,
          planType: newPlanType as any,
        });
      }

      // Get new plan pricing - use findFirst since planType is not unique
      const newPlanQuota = await prisma.planQuota.findFirst({
        where: { planType: newPlanType },
      });

      if (!newPlanQuota) {
        throw new Error('Plan not found');
      }

      // Update Stripe subscription
      const stripeSubscription = await stripe.subscriptions.retrieve(subscription.stripeSubscriptionId);
      
      await stripe.subscriptions.update(subscription.stripeSubscriptionId, {
        items: [
          {
            id: stripeSubscription.items.data[0].id,
            price_data: {
              currency: this.DEFAULT_CURRENCY,
              product: `Axiom Studio ${newPlanType.charAt(0).toUpperCase() + newPlanType.slice(1)} Plan`,
              unit_amount: Math.round(newPlanQuota.basePrice * 100),
              recurring: {
                interval: 'month',
              },
            },
          },
        ],
        proration_behavior: 'always_invoice', // Prorate the difference
      });

      // Update database
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { planType: newPlanType },
      });

      console.log(`[PaymentManager] ✅ Subscription updated to ${newPlanType}`);

      this.emit('subscription:updated', { userId, planType: newPlanType });

      return { success: true };
    } catch (error) {
      console.error('[PaymentManager] Error updating subscription:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Handle Stripe webhooks
   */
  async handleWebhook(event: Stripe.Event): Promise<void> {
    try {
      console.log(`[PaymentManager] Handling webhook: ${event.type}`);

      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.handleSuccessfulPayment(event.data.object as Stripe.PaymentIntent);
          break;

        case 'payment_intent.payment_failed':
          await this.handleFailedPayment(event.data.object as Stripe.PaymentIntent);
          break;

        case 'customer.subscription.updated':
          await this.handleSubscriptionUpdated(event.data.object as Stripe.Subscription);
          break;

        case 'customer.subscription.deleted':
          await this.handleSubscriptionDeleted(event.data.object as Stripe.Subscription);
          break;

        case 'invoice.paid':
          await this.handleInvoicePaid(event.data.object as Stripe.Invoice);
          break;

        case 'invoice.payment_failed':
          await this.handleInvoicePaymentFailed(event.data.object as Stripe.Invoice);
          break;

        default:
          console.log(`[PaymentManager] Unhandled webhook: ${event.type}`);
      }
    } catch (error) {
      console.error('[PaymentManager] Error handling webhook:', error);
      throw error;
    }
  }

  /**
   * Handle successful payment
   */
  private async handleSuccessfulPayment(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    try {
      const userId = paymentIntent.metadata.userId;
      const invoiceId = paymentIntent.metadata.invoiceId;

      console.log(`[PaymentManager] Payment succeeded for user: ${userId}`);

      // Get subscription for transaction record
      const subscription = await prisma.subscription.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      // Create billing transaction record
      if (subscription) {
        await prisma.billingTransaction.create({
          data: {
            subscriptionId: subscription.id,
            userId,
            type: 'payment',
            amount: paymentIntent.amount / 100, // Convert cents to dollars
            currency: paymentIntent.currency,
            status: 'completed',
            stripePaymentId: paymentIntent.id,
            metadata: paymentIntent.metadata as any,
          },
        });
      }

      // Update invoice if exists
      if (invoiceId) {
        await prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            status: 'paid',
            paidAt: new Date(),
          },
        });
      }

      this.emit('payment:succeeded', { userId, amount: paymentIntent.amount / 100 });
    } catch (error) {
      console.error('[PaymentManager] Error handling successful payment:', error);
    }
  }

  /**
   * Handle failed payment
   */
  private async handleFailedPayment(paymentIntent: Stripe.PaymentIntent): Promise<void> {
    try {
      const userId = paymentIntent.metadata.userId;

      console.log(`[PaymentManager] Payment failed for user: ${userId}`);

      // Get subscription for transaction record
      const subscription = await prisma.subscription.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      // Create billing transaction record
      if (subscription) {
        await prisma.billingTransaction.create({
          data: {
            subscriptionId: subscription.id,
            userId,
            type: 'payment',
            amount: paymentIntent.amount / 100,
            currency: paymentIntent.currency,
            status: 'failed',
            stripePaymentId: paymentIntent.id,
            metadata: paymentIntent.metadata as any,
          },
        });
      }

      // Create alert
      await prisma.billingAlert.create({
        data: {
          userId,
          type: 'payment_failed',
          severity: 'critical',
          message: 'Payment failed. Please update your payment method.',
          metadata: {
            amount: paymentIntent.amount / 100,
            error: paymentIntent.last_payment_error?.message || 'Unknown error',
          },
        },
      });

      this.emit('payment:failed', { userId, amount: paymentIntent.amount / 100 });
    } catch (error) {
      console.error('[PaymentManager] Error handling failed payment:', error);
    }
  }

  /**
   * Handle subscription updated
   */
  private async handleSubscriptionUpdated(subscription: Stripe.Subscription): Promise<void> {
    try {
      const userId = subscription.metadata.userId;

      await prisma.subscription.updateMany({
        where: {
          userId,
          stripeSubscriptionId: subscription.id,
        },
        data: {
          status: subscription.status === 'active' ? 'active' : subscription.status as any,
          currentPeriodStart: (subscription as any).current_period_start 
            ? new Date((subscription as any).current_period_start * 1000) 
            : null,
          currentPeriodEnd: (subscription as any).current_period_end 
            ? new Date((subscription as any).current_period_end * 1000) 
            : null,
        },
      });

      console.log(`[PaymentManager] Subscription updated for user: ${userId}`);
    } catch (error) {
      console.error('[PaymentManager] Error handling subscription updated:', error);
    }
  }

  /**
   * Handle subscription deleted
   */
  private async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
    try {
      const userId = subscription.metadata.userId;

      await prisma.subscription.updateMany({
        where: {
          userId,
          stripeSubscriptionId: subscription.id,
        },
        data: {
          status: 'cancelled',
          stripeSubscriptionId: null,
        },
      });

      console.log(`[PaymentManager] Subscription deleted for user: ${userId}`);

      this.emit('subscription:deleted', { userId });
    } catch (error) {
      console.error('[PaymentManager] Error handling subscription deleted:', error);
    }
  }

  /**
   * Handle invoice paid
   */
  private async handleInvoicePaid(invoice: Stripe.Invoice): Promise<void> {
    try {
      console.log(`[PaymentManager] Invoice paid: ${invoice.id}`);

      // Update invoice in database if exists
      await prisma.invoice.updateMany({
        where: { stripeInvoiceId: invoice.id },
        data: {
          status: 'paid',
          paidAt: new Date(),
        },
      });
    } catch (error) {
      console.error('[PaymentManager] Error handling invoice paid:', error);
    }
  }

  /**
   * Handle invoice payment failed
   */
  private async handleInvoicePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
    try {
      console.log(`[PaymentManager] Invoice payment failed: ${invoice.id}`);

      // Update subscription status
      const invoiceAny = invoice as any;
      const subscriptionId = typeof invoiceAny.subscription === 'string' 
        ? invoiceAny.subscription 
        : invoiceAny.subscription?.id;
        
      if (subscriptionId) {
        await prisma.subscription.updateMany({
          where: { stripeSubscriptionId: subscriptionId },
          data: { status: 'past_due' },
        });
      }

      // Create alert
      if (invoice.customer_email && subscriptionId) {
        const subscription = await prisma.subscription.findFirst({
          where: { stripeSubscriptionId: subscriptionId },
        });

        if (subscription) {
          await prisma.billingAlert.create({
            data: {
              userId: subscription.userId,
              type: 'payment_failed',
              severity: 'critical',
              message: 'Invoice payment failed. Please update your payment method.',
              metadata: {
                invoiceId: invoice.id,
                amount: invoice.amount_due / 100,
              },
            },
          });
        }
      }
    } catch (error) {
      console.error('[PaymentManager] Error handling invoice payment failed:', error);
    }
  }

  /**
   * Create Stripe checkout session (for frontend redirect)
   */
  async createCheckoutSession(params: {
    userId: string;
    planType: string;
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ sessionId: string; url: string }> {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: { userId: params.userId },
        include: { planQuota: true },
      });

      if (!subscription?.stripeCustomerId) {
        throw new Error('Customer not found');
      }

      const planQuota = await prisma.planQuota.findFirst({
        where: { planType: params.planType },
      });

      if (!planQuota) {
        throw new Error('Plan not found');
      }

      const session = await stripe.checkout.sessions.create({
        customer: subscription.stripeCustomerId,
        mode: 'subscription',
        line_items: [
          {
            price_data: {
              currency: this.DEFAULT_CURRENCY,
              product: `Axiom Studio ${params.planType.charAt(0).toUpperCase() + params.planType.slice(1)} Plan`,
              unit_amount: Math.round(planQuota.basePrice * 100),
              recurring: {
                interval: 'month',
              },
            },
            quantity: 1,
          },
        ],
        success_url: params.successUrl,
        cancel_url: params.cancelUrl,
        metadata: {
          userId: params.userId,
          planType: params.planType,
        },
      });

      return {
        sessionId: session.id,
        url: session.url!,
      };
    } catch (error) {
      console.error('[PaymentManager] Error creating checkout session:', error);
      throw error;
    }
  }

  /**
   * Verify Stripe webhook signature
   */
  verifyWebhookSignature(payload: string | Buffer, signature: string): Stripe.Event {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';
    return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
  }
}

// Export singleton instance
export const paymentManager = new PaymentManager();
