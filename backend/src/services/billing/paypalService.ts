import { logger } from '@axiom/shared-layer';
export class PayPalService {
  async createOrder(amount: number) {
    logger.info('PayPal order', { amount });
    return { id: 'order_' + crypto.randomUUID() };
  }
}
