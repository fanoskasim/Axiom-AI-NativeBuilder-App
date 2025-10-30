import { PrismaClient } from '@prisma/client';
import { logger, SubscriptionPlanSchema } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class BillingService {
  async getSubscription(userId: string) {
    return prisma.subscription.findUnique({ where: { userId } });
  }
  
  async createSubscription(data: { userId: string; planId: string; paymentMethodId: string }) {
    logger.info('Creating subscription', { userId: data.userId, planId: data.planId });
    return prisma.subscription.create({ data: { ...data, status: 'active', createdAt: new Date() } });
  }
  
  async cancelSubscription(userId: string, immediate: boolean) {
    return prisma.subscription.update({
      where: { userId },
      data: { status: immediate ? 'canceled' : 'canceling', canceledAt: new Date() },
    });
  }
  
  async getUsageMetrics(userId: string, options: any) {
    return { userId, usage: {}, period: options };
  }
  
  async getInvoices(userId: string, options: { page: number; pageSize: number }) {
    const invoices = await prisma.invoice.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
    });
    return { items: invoices, total: await prisma.invoice.count({ where: { userId } }) };
  }
  
  async addPaymentMethod(data: { userId: string; provider: string; token: string }) {
    return prisma.paymentMethod.create({ data: { ...data, createdAt: new Date() } });
  }
  
  async getPaymentMethods(userId: string) {
    return prisma.paymentMethod.findMany({ where: { userId } });
  }
  
  async removePaymentMethod(userId: string, paymentMethodId: string) {
    await prisma.paymentMethod.deleteMany({ where: { id: paymentMethodId, userId } });
  }
  
  async getAvailablePlans() {
    return [
      { id: 'free', name: 'Free', price: 0, limits: { maxProjects: 3 } },
      { id: 'pro', name: 'Pro', price: 29, limits: { maxProjects: 100 } },
    ];
  }
}
