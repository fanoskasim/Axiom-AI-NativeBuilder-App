import { z } from 'zod';

/**
 * Payment Contracts
 * Unified payment system supporting multiple providers
 * - Stripe (International)
 * - Telebirr (Ethiopian)
 * - Chapa (Ethiopian aggregator)
 * - Direct banking (CBE, etc.)
 */

/**
 * Payment Provider Enum
 */
export enum PaymentProvider {
  STRIPE = 'stripe',
  TELEBIRR = 'telebirr',
  CHAPA = 'chapa',
  CBE_BANK = 'cbe_bank',
  BANK_OF_ABYSSINIA = 'bank_of_abyssinia',
  AWASH_BANK = 'awash_bank',
}

/**
 * Payment Method Type
 */
export enum PaymentMethodType {
  CARD = 'card',
  BANK_TRANSFER = 'bank_transfer',
  MOBILE_MONEY = 'mobile_money',
  TELEBIRR = 'telebirr',
  CBE_BIRR = 'cbe_birr',
}

/**
 * Payment Status
 */
export enum PaymentStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
  CANCELED = 'canceled',
  REFUNDED = 'refunded',
  REQUIRES_ACTION = 'requires_action',
}

/**
 * Currency Support
 */
export enum Currency {
  USD = 'USD',
  EUR = 'EUR',
  GBP = 'GBP',
  ETB = 'ETB', // Ethiopian Birr
}

/**
 * Payment Intent Schema
 */
export const PaymentIntentSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  amount: z.number().positive(),
  currency: z.nativeEnum(Currency),
  provider: z.nativeEnum(PaymentProvider),
  status: z.nativeEnum(PaymentStatus),
  paymentMethodType: z.nativeEnum(PaymentMethodType),
  
  // Provider-specific IDs
  stripePaymentIntentId: z.string().optional(),
  telebirrTransactionId: z.string().optional(),
  chapaTransactionId: z.string().optional(),
  bankTransactionId: z.string().optional(),
  
  // Metadata
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
  
  // Customer info (for Ethiopian providers)
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().optional(),
  
  // Timestamps
  createdAt: z.date(),
  updatedAt: z.date(),
  succeededAt: z.date().optional(),
  
  // Error handling
  lastError: z.string().optional(),
  
  // Callback URLs
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  webhookUrl: z.string().url().optional(),
});

export type PaymentIntent = z.infer<typeof PaymentIntentSchema>;

/**
 * Stripe Payment Configuration
 */
export const StripeConfigSchema = z.object({
  publishableKey: z.string(),
  secretKey: z.string(),
  webhookSecret: z.string().optional(),
  accountId: z.string().optional(),
});

export type StripeConfig = z.infer<typeof StripeConfigSchema>;

/**
 * Telebirr Payment Configuration
 * Based on official Telebirr merchant integration
 */
export const TelebirrConfigSchema = z.object({
  merchantId: z.string(),
  apiKey: z.string(),
  apiSecret: z.string(),
  baseUrl: z.string().url().default('https://developer.ethiotelecom.et:38443/apiaccess/payment/gateway'),
  
  // Merchant details
  merchantName: z.string(),
  merchantPhone: z.string(), // +251922220726 (Fanos Kasim)
  
  // Environment
  environment: z.enum(['sandbox', 'production']).default('production'),
  
  // Webhook signature verification
  webhookSecret: z.string().optional(),
});

export type TelebirrConfig = z.infer<typeof TelebirrConfigSchema>;

/**
 * Chapa Payment Configuration
 * Ethiopian payment aggregator supporting multiple banks
 */
export const ChapaConfigSchema = z.object({
  apiKey: z.string(),
  secretKey: z.string(),
  baseUrl: z.string().url().default('https://api.chapa.co/v1'),
  
  // Webhook
  webhookSecret: z.string().optional(),
  
  // Environment
  environment: z.enum(['test', 'live']).default('live'),
});

export type ChapaConfig = z.infer<typeof ChapaConfigSchema>;

/**
 * Create Payment Request
 */
export const CreatePaymentRequestSchema = z.object({
  userId: z.string().uuid(),
  amount: z.number().positive(),
  currency: z.nativeEnum(Currency),
  provider: z.nativeEnum(PaymentProvider),
  paymentMethodType: z.nativeEnum(PaymentMethodType),
  
  // Optional fields
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
  
  // Customer info (required for Ethiopian providers)
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  customerEmail: z.string().optional(),
  
  // URLs
  successUrl: z.string().url().optional(),
  cancelUrl: z.string().url().optional(),
  
  // For subscriptions
  subscriptionId: z.string().uuid().optional(),
  planId: z.string().optional(),
});

export type CreatePaymentRequest = z.infer<typeof CreatePaymentRequestSchema>;

/**
 * Payment Response
 */
export const PaymentResponseSchema = z.object({
  paymentIntentId: z.string().uuid(),
  status: z.nativeEnum(PaymentStatus),
  
  // For redirect-based flows (Telebirr, Chapa)
  checkoutUrl: z.string().url().optional(),
  
  // For client-side confirmation (Stripe)
  clientSecret: z.string().optional(),
  
  // Provider-specific data
  providerData: z.record(z.any()).optional(),
  
  // Error
  error: z.string().optional(),
});

export type PaymentResponse = z.infer<typeof PaymentResponseSchema>;

/**
 * Telebirr Payment Request (H5 Web Integration)
 */
export const TelebirrPaymentRequestSchema = z.object({
  merchantId: z.string(),
  orderId: z.string(), // Unique order ID from merchant
  amount: z.number().positive(),
  currency: z.literal('ETB'),
  customerPhone: z.string(), // Format: +251XXXXXXXXX
  customerName: z.string(),
  description: z.string(),
  callbackUrl: z.string().url(),
  returnUrl: z.string().url(),
  notifyUrl: z.string().url(), // Webhook URL
  timestamp: z.string(), // ISO 8601 format
  nonce: z.string(), // Random string for security
  signature: z.string(), // HMAC-SHA256 signature
});

export type TelebirrPaymentRequest = z.infer<typeof TelebirrPaymentRequestSchema>;

/**
 * Telebirr Payment Response
 */
export const TelebirrPaymentResponseSchema = z.object({
  status: z.enum(['success', 'failed']),
  message: z.string(),
  data: z.object({
    paymentUrl: z.string().url(), // Redirect URL for payment
    transactionId: z.string(),
    orderId: z.string(),
  }).optional(),
});

export type TelebirrPaymentResponse = z.infer<typeof TelebirrPaymentResponseSchema>;

/**
 * Telebirr Webhook Payload
 */
export const TelebirrWebhookSchema = z.object({
  transactionId: z.string(),
  orderId: z.string(),
  status: z.enum(['success', 'failed']),
  amount: z.number(),
  currency: z.literal('ETB'),
  customerPhone: z.string(),
  timestamp: z.string(),
  signature: z.string(), // Verify this
});

export type TelebirrWebhook = z.infer<typeof TelebirrWebhookSchema>;

/**
 * Chapa Payment Request
 */
export const ChapaPaymentRequestSchema = z.object({
  amount: z.number().positive(),
  currency: z.literal('ETB'),
  email: z.string().email(),
  first_name: z.string(),
  last_name: z.string(),
  phone_number: z.string().optional(),
  tx_ref: z.string(), // Unique transaction reference
  callback_url: z.string().url(),
  return_url: z.string().url().optional(),
  customization: z.object({
    title: z.string().optional(),
    description: z.string().optional(),
  }).optional(),
});

export type ChapaPaymentRequest = z.infer<typeof ChapaPaymentRequestSchema>;

/**
 * Chapa Payment Response
 */
export const ChapaPaymentResponseSchema = z.object({
  message: z.string(),
  status: z.string(),
  data: z.object({
    checkout_url: z.string().url(),
    tx_ref: z.string(),
  }),
});

export type ChapaPaymentResponse = z.infer<typeof ChapaPaymentResponseSchema>;

/**
 * Chapa Webhook Payload
 */
export const ChapaWebhookSchema = z.object({
  event: z.string(), // e.g., "charge.success"
  data: z.object({
    tx_ref: z.string(),
    amount: z.number(),
    currency: z.string(),
    status: z.enum(['success', 'failed']),
    email: z.string(),
    first_name: z.string(),
    last_name: z.string(),
    created_at: z.string(),
  }),
});

export type ChapaWebhook = z.infer<typeof ChapaWebhookSchema>;

/**
 * Payment Transaction Record
 */
export const PaymentTransactionSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  paymentIntentId: z.string().uuid(),
  provider: z.nativeEnum(PaymentProvider),
  amount: z.number().positive(),
  currency: z.nativeEnum(Currency),
  status: z.nativeEnum(PaymentStatus),
  
  // Provider-specific IDs
  providerTransactionId: z.string(),
  providerCustomerId: z.string().optional(),
  
  // Payment method details
  paymentMethodType: z.nativeEnum(PaymentMethodType),
  paymentMethodLast4: z.string().optional(),
  
  // Metadata
  description: z.string().optional(),
  metadata: z.record(z.any()).optional(),
  
  // Related records
  subscriptionId: z.string().uuid().optional(),
  invoiceId: z.string().uuid().optional(),
  
  // Timestamps
  createdAt: z.date(),
  processedAt: z.date().optional(),
  
  // Error tracking
  errorMessage: z.string().optional(),
  errorCode: z.string().optional(),
});

export type PaymentTransaction = z.infer<typeof PaymentTransactionSchema>;

/**
 * Refund Request
 */
export const RefundRequestSchema = z.object({
  paymentIntentId: z.string().uuid(),
  amount: z.number().positive().optional(), // If not provided, full refund
  reason: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export type RefundRequest = z.infer<typeof RefundRequestSchema>;

/**
 * Refund Response
 */
export const RefundResponseSchema = z.object({
  id: z.string().uuid(),
  status: z.enum(['succeeded', 'pending', 'failed']),
  amount: z.number().positive(),
  currency: z.nativeEnum(Currency),
  createdAt: z.date(),
  error: z.string().optional(),
});

export type RefundResponse = z.infer<typeof RefundResponseSchema>;

/**
 * Payment Provider Capabilities
 */
export interface PaymentProviderCapabilities {
  provider: PaymentProvider;
  supportedCurrencies: Currency[];
  supportedPaymentMethods: PaymentMethodType[];
  supportsRefunds: boolean;
  supportsRecurring: boolean;
  supportsWebhooks: boolean;
  requiresRedirect: boolean;
  minAmount: number;
  maxAmount: number;
}

/**
 * Provider Capabilities Map
 */
export const PROVIDER_CAPABILITIES: Record<PaymentProvider, PaymentProviderCapabilities> = {
  [PaymentProvider.STRIPE]: {
    provider: PaymentProvider.STRIPE,
    supportedCurrencies: [Currency.USD, Currency.EUR, Currency.GBP],
    supportedPaymentMethods: [PaymentMethodType.CARD, PaymentMethodType.BANK_TRANSFER],
    supportsRefunds: true,
    supportsRecurring: true,
    supportsWebhooks: true,
    requiresRedirect: false,
    minAmount: 0.5,
    maxAmount: 999999,
  },
  [PaymentProvider.TELEBIRR]: {
    provider: PaymentProvider.TELEBIRR,
    supportedCurrencies: [Currency.ETB],
    supportedPaymentMethods: [PaymentMethodType.TELEBIRR, PaymentMethodType.MOBILE_MONEY],
    supportsRefunds: false, // Check with Telebirr documentation
    supportsRecurring: false,
    supportsWebhooks: true,
    requiresRedirect: true,
    minAmount: 1,
    maxAmount: 50000, // ETB
  },
  [PaymentProvider.CHAPA]: {
    provider: PaymentProvider.CHAPA,
    supportedCurrencies: [Currency.ETB],
    supportedPaymentMethods: [
      PaymentMethodType.TELEBIRR,
      PaymentMethodType.CBE_BIRR,
      PaymentMethodType.BANK_TRANSFER,
      PaymentMethodType.MOBILE_MONEY,
    ],
    supportsRefunds: true,
    supportsRecurring: true,
    supportsWebhooks: true,
    requiresRedirect: true,
    minAmount: 1,
    maxAmount: 100000, // ETB
  },
  [PaymentProvider.CBE_BANK]: {
    provider: PaymentProvider.CBE_BANK,
    supportedCurrencies: [Currency.ETB],
    supportedPaymentMethods: [PaymentMethodType.BANK_TRANSFER, PaymentMethodType.CBE_BIRR],
    supportsRefunds: false,
    supportsRecurring: false,
    supportsWebhooks: false,
    requiresRedirect: true,
    minAmount: 1,
    maxAmount: 1000000, // ETB
  },
  [PaymentProvider.BANK_OF_ABYSSINIA]: {
    provider: PaymentProvider.BANK_OF_ABYSSINIA,
    supportedCurrencies: [Currency.ETB],
    supportedPaymentMethods: [PaymentMethodType.BANK_TRANSFER],
    supportsRefunds: false,
    supportsRecurring: false,
    supportsWebhooks: false,
    requiresRedirect: true,
    minAmount: 1,
    maxAmount: 1000000, // ETB
  },
  [PaymentProvider.AWASH_BANK]: {
    provider: PaymentProvider.AWASH_BANK,
    supportedCurrencies: [Currency.ETB],
    supportedPaymentMethods: [PaymentMethodType.BANK_TRANSFER],
    supportsRefunds: false,
    supportsRecurring: false,
    supportsWebhooks: false,
    requiresRedirect: true,
    minAmount: 1,
    maxAmount: 1000000, // ETB
  },
};

/**
 * Helper: Get provider for currency
 */
export function getProviderForCurrency(currency: Currency): PaymentProvider[] {
  if (currency === Currency.ETB) {
    return [PaymentProvider.TELEBIRR, PaymentProvider.CHAPA, PaymentProvider.CBE_BANK];
  }
  return [PaymentProvider.STRIPE];
}

/**
 * Helper: Validate payment amount
 */
export function validatePaymentAmount(
  amount: number,
  currency: Currency,
  provider: PaymentProvider
): { valid: boolean; error?: string } {
  const capabilities = PROVIDER_CAPABILITIES[provider];
  
  if (!capabilities.supportedCurrencies.includes(currency)) {
    return { valid: false, error: `${provider} does not support ${currency}` };
  }
  
  if (amount < capabilities.minAmount) {
    return { valid: false, error: `Minimum amount is ${capabilities.minAmount} ${currency}` };
  }
  
  if (amount > capabilities.maxAmount) {
    return { valid: false, error: `Maximum amount is ${capabilities.maxAmount} ${currency}` };
  }
  
  return { valid: true };
}

/**
 * Helper: Format phone number for Ethiopian providers
 */
export function formatEthiopianPhone(phone: string): string {
  // Remove all non-digit characters
  let cleaned = phone.replace(/\D/g, '');
  
  // Add country code if missing
  if (!cleaned.startsWith('251')) {
    if (cleaned.startsWith('0')) {
      cleaned = '251' + cleaned.substring(1);
    } else if (cleaned.startsWith('9')) {
      cleaned = '251' + cleaned;
    } else {
      cleaned = '251' + cleaned;
    }
  }
  
  return '+' + cleaned;
}

/**
 * Exchange Rates (Mock - should be fetched from API)
 */
export const EXCHANGE_RATES: Record<string, number> = {
  'USD_TO_ETB': 115.50, // 1 USD = 115.50 ETB (approximate)
  'EUR_TO_ETB': 125.30,
  'GBP_TO_ETB': 145.80,
};

/**
 * Helper: Convert currency
 */
export function convertCurrency(
  amount: number,
  fromCurrency: Currency,
  toCurrency: Currency
): number {
  if (fromCurrency === toCurrency) return amount;
  
  const rate = EXCHANGE_RATES[`${fromCurrency}_TO_${toCurrency}`];
  if (!rate) {
    throw new Error(`No exchange rate found for ${fromCurrency} to ${toCurrency}`);
  }
  
  return amount * rate;
}
