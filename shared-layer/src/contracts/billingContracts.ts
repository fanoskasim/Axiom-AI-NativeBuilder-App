import { z } from 'zod';

/**
 * Billing Contracts
 * Schemas for billing, subscriptions, and usage tracking
 */

/**
 * Subscription Plan
 */
export const SubscriptionPlanSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string(),
  price: z.number().min(0),
  currency: z.string().default('USD'),
  interval: z.enum(['month', 'year']),
  features: z.array(z.string()),
  limits: z.object({
    maxProjects: z.number().int().positive(),
    maxBuilds: z.number().int().positive(),
    maxStorage: z.number().int().positive(), // in MB
    maxApiCalls: z.number().int().positive(),
    maxAgents: z.number().int().positive(),
    maxMemories: z.number().int().positive(),
  }),
  stripeProductId: z.string().optional(),
  stripePriceId: z.string().optional(),
});

export type SubscriptionPlan = z.infer<typeof SubscriptionPlanSchema>;

/**
 * Subscription Status
 */
export enum SubscriptionStatus {
  ACTIVE = 'active',
  PAST_DUE = 'past_due',
  CANCELED = 'canceled',
  UNPAID = 'unpaid',
  TRIALING = 'trialing',
  PAUSED = 'paused',
}

/**
 * Subscription
 */
export const SubscriptionSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  planId: z.string(),
  status: z.nativeEnum(SubscriptionStatus),
  currentPeriodStart: z.date(),
  currentPeriodEnd: z.date(),
  cancelAtPeriodEnd: z.boolean().default(false),
  stripeCustomerId: z.string().optional(),
  stripeSubscriptionId: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Subscription = z.infer<typeof SubscriptionSchema>;

/**
 * Usage Metrics
 */
export const UsageMetricsSchema = z.object({
  userId: z.string().uuid(),
  period: z.object({
    start: z.date(),
    end: z.date(),
  }),
  usage: z.object({
    projects: z.number().int().min(0),
    builds: z.number().int().min(0),
    storage: z.number().min(0), // in MB
    apiCalls: z.number().int().min(0),
    agentExecutions: z.number().int().min(0),
    memoriesStored: z.number().int().min(0),
    embeddingsGenerated: z.number().int().min(0),
  }),
  limits: z.object({
    maxProjects: z.number().int().positive(),
    maxBuilds: z.number().int().positive(),
    maxStorage: z.number().positive(),
    maxApiCalls: z.number().int().positive(),
  }),
});

export type UsageMetrics = z.infer<typeof UsageMetricsSchema>;

/**
 * Invoice
 */
export const InvoiceSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  subscriptionId: z.string().uuid(),
  amount: z.number().min(0),
  currency: z.string().default('USD'),
  status: z.enum(['draft', 'open', 'paid', 'void', 'uncollectible']),
  periodStart: z.date(),
  periodEnd: z.date(),
  dueDate: z.date(),
  paidAt: z.date().optional(),
  stripeInvoiceId: z.string().optional(),
  items: z.array(z.object({
    description: z.string(),
    amount: z.number().min(0),
    quantity: z.number().int().positive(),
  })),
  createdAt: z.date(),
});

export type Invoice = z.infer<typeof InvoiceSchema>;

/**
 * Payment Method
 */
export const PaymentMethodSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  type: z.enum(['card', 'bank_account', 'paypal', 'telebirr', 'mobile_money']),
  last4: z.string().length(4).optional(),
  brand: z.string().optional(),
  expiryMonth: z.number().int().min(1).max(12).optional(),
  expiryYear: z.number().int().min(2024).optional(),
  isDefault: z.boolean().default(false),
  stripePaymentMethodId: z.string().optional(),
  
  // Ethiopian payment methods
  telebirrPhone: z.string().optional(),
  mobileMoneyPhone: z.string().optional(),
  bankName: z.string().optional(),
  bankAccountLast4: z.string().optional(),
  
  createdAt: z.date(),
});

export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;

/**
 * Billing Event
 */
export const BillingEventSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  type: z.enum([
    'subscription_created',
    'subscription_updated',
    'subscription_canceled',
    'payment_succeeded',
    'payment_failed',
    'invoice_created',
    'invoice_paid',
    'usage_recorded',
  ]),
  metadata: z.record(z.any()),
  timestamp: z.date(),
});

export type BillingEvent = z.infer<typeof BillingEventSchema>;

/**
 * Create Subscription Request
 */
export const CreateSubscriptionRequestSchema = z.object({
  userId: z.string().uuid(),
  planId: z.string(),
  paymentMethodId: z.string().uuid().optional(),
  couponCode: z.string().optional(),
});

export type CreateSubscriptionRequest = z.infer<typeof CreateSubscriptionRequestSchema>;

/**
 * Update Subscription Request
 */
export const UpdateSubscriptionRequestSchema = z.object({
  planId: z.string().optional(),
  cancelAtPeriodEnd: z.boolean().optional(),
});

export type UpdateSubscriptionRequest = z.infer<typeof UpdateSubscriptionRequestSchema>;

/**
 * Usage Recording Request
 */
export const RecordUsageRequestSchema = z.object({
  userId: z.string().uuid(),
  metric: z.enum([
    'project_created',
    'build_started',
    'storage_used',
    'api_call',
    'agent_execution',
    'memory_stored',
    'embedding_generated',
  ]),
  quantity: z.number().int().positive().default(1),
  metadata: z.record(z.any()).optional(),
});

export type RecordUsageRequest = z.infer<typeof RecordUsageRequestSchema>;

/**
 * Check if user has exceeded limits
 */
export function hasExceededLimits(usage: UsageMetrics['usage'], limits: UsageMetrics['limits']): {
  exceeded: boolean;
  violations: string[];
} {
  const violations: string[] = [];
  
  if (usage.projects >= limits.maxProjects) {
    violations.push(`Project limit exceeded: ${usage.projects}/${limits.maxProjects}`);
  }
  if (usage.builds >= limits.maxBuilds) {
    violations.push(`Build limit exceeded: ${usage.builds}/${limits.maxBuilds}`);
  }
  if (usage.storage >= limits.maxStorage) {
    violations.push(`Storage limit exceeded: ${usage.storage.toFixed(2)}MB/${limits.maxStorage}MB`);
  }
  if (usage.apiCalls >= limits.maxApiCalls) {
    violations.push(`API call limit exceeded: ${usage.apiCalls}/${limits.maxApiCalls}`);
  }
  
  return {
    exceeded: violations.length > 0,
    violations,
  };
}

/**
 * Calculate usage percentage
 */
export function calculateUsagePercentage(usage: number, limit: number): number {
  if (limit === 0) return 100;
  return Math.min((usage / limit) * 100, 100);
}

/**
 * Get usage status
 */
export function getUsageStatus(usage: UsageMetrics): {
  status: 'good' | 'warning' | 'critical';
  alerts: string[];
} {
  const alerts: string[] = [];
  let status: 'good' | 'warning' | 'critical' = 'good';
  
  const projectsPercent = calculateUsagePercentage(usage.usage.projects, usage.limits.maxProjects);
  const buildsPercent = calculateUsagePercentage(usage.usage.builds, usage.limits.maxBuilds);
  const storagePercent = calculateUsagePercentage(usage.usage.storage, usage.limits.maxStorage);
  const apiCallsPercent = calculateUsagePercentage(usage.usage.apiCalls, usage.limits.maxApiCalls);
  
  // Critical (>90%)
  if (projectsPercent > 90) {
    status = 'critical';
    alerts.push(`Projects at ${projectsPercent.toFixed(0)}% capacity`);
  }
  if (buildsPercent > 90) {
    status = 'critical';
    alerts.push(`Builds at ${buildsPercent.toFixed(0)}% capacity`);
  }
  if (storagePercent > 90) {
    status = 'critical';
    alerts.push(`Storage at ${storagePercent.toFixed(0)}% capacity`);
  }
  if (apiCallsPercent > 90) {
    status = 'critical';
    alerts.push(`API calls at ${apiCallsPercent.toFixed(0)}% capacity`);
  }
  
  // Warning (>75%)
  if (status === 'good') {
    if (projectsPercent > 75 || buildsPercent > 75 || storagePercent > 75 || apiCallsPercent > 75) {
      status = 'warning';
      if (projectsPercent > 75) alerts.push(`Projects at ${projectsPercent.toFixed(0)}% capacity`);
      if (buildsPercent > 75) alerts.push(`Builds at ${buildsPercent.toFixed(0)}% capacity`);
      if (storagePercent > 75) alerts.push(`Storage at ${storagePercent.toFixed(0)}% capacity`);
      if (apiCallsPercent > 75) alerts.push(`API calls at ${apiCallsPercent.toFixed(0)}% capacity`);
    }
  }
  
  return { status, alerts };
}

/**
 * Default Free Tier Plan
 */
export const FREE_TIER_PLAN: SubscriptionPlan = {
  id: 'free',
  name: 'Free Tier',
  description: 'Perfect for getting started',
  price: 0,
  currency: 'USD',
  interval: 'month',
  features: [
    '3 Projects',
    '10 Builds per month',
    '100MB Storage',
    '1,000 API Calls per month',
    'Community Support',
  ],
  limits: {
    maxProjects: 3,
    maxBuilds: 10,
    maxStorage: 100,
    maxApiCalls: 1000,
    maxAgents: 3,
    maxMemories: 100,
  },
};
