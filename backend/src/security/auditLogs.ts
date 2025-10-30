import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class AuditService {
  async log(data: {
    userId?: string;
    action: string;
    resource: string;
    statusCode: number;
    duration: number;
    ipAddress?: string;
    userAgent?: string;
  }): Promise<void> {
    try {
      await prisma.auditLog.create({
        data: {
          userId: data.userId,
          action: data.action,
          resource: data.resource,
          details: {
            statusCode: data.statusCode,
            duration: data.duration,
            userAgent: data.userAgent,
          },
          ipAddress: data.ipAddress,
          timestamp: new Date(),
        },
      });
    } catch (error) {
      logger.error('Failed to create audit log', { error });
    }
  }
  
  async query(filters: any): Promise<any[]> {
    return prisma.auditLog.findMany({
      where: filters,
      orderBy: { timestamp: 'desc' },
      take: 100,
    });
  }
}
