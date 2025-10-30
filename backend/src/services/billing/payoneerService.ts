import { logger } from '@axiom/shared-layer';
export class PayoneerService {
  async createPayment(amount: number) {
    logger.info('Payoneer payment', { amount });
    return { id: 'pay_' + crypto.randomUUID() };
  }
}
