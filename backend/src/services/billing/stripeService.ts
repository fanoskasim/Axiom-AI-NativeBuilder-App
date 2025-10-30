import { logger } from '@axiom/shared-layer';
export class StripeService {
  async createPaymentIntent(amount: number, currency: string) {
    logger.info('Stripe payment intent', { amount });
    return { id: 'pi_' + crypto.randomUUID(), clientSecret: 'secret' };
  }
}
