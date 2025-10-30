import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class UsageTracker {
  async trackUsage(userId: string, resource: string, amount: number) {
    logger.debug('Tracking usage', { userId, resource, amount });
    await prisma.usage.create({
      data: { userId, resource, amount, timestamp: new Date() },
    });
  }
  
  async getUsage(userId: string, period: { start: Date; end: Date }) {
    return prisma.usage.findMany({
      where: {
        userId,
        timestamp: { gte: period.start, lte: period.end },
      },
    });
  }
}
