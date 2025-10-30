import { logger } from '@axiom/shared-layer';
export class TelebirrService {
  async initiatePayment(amount: number, phone: string) {
    logger.info('Telebirr payment', { amount, phone });
    return { id: 'tb_' + crypto.randomUUID() };
  }
}
