import { PrismaClient } from '@prisma/client';
import { logger, MarketplaceSearchQuerySchema } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class MarketplaceService {
  async search(query: any) {
    const validated = MarketplaceSearchQuerySchema.parse(query);
    logger.info('Searching marketplace', { query: validated.query });
    
    return {
      items: [],
      totalCount: 0,
      page: validated.page,
      pageSize: validated.pageSize,
      totalPages: 0,
    };
  }
  
  async getTemplateById(id: string) {
    return prisma.template.findUnique({ where: { id } });
  }
  
  async installTemplate(data: { userId: string; templateId: string; projectId?: string }) {
    logger.info('Installing template', data);
    return prisma.installation.create({
      data: { ...data, status: 'installing', createdAt: new Date() },
    });
  }
  
  async publishTemplate(data: any) {
    logger.info('Publishing template', { name: data.name });
    return prisma.template.create({ data: { ...data, createdAt: new Date() } });
  }
  
  async getUserInstallations(userId: string) {
    return prisma.installation.findMany({ where: { userId } });
  }
}
