import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer';

const prisma = new PrismaClient();

export class ProjectMemoryService {
  async getProjectContext(projectId: string) {
    logger.debug('Getting project context', { projectId });
    
    const memories = await prisma.projectMemory.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    
    return { projectId, memories, retrievedAt: new Date() };
  }
  
  async syncMemories(projectId: string) {
    logger.info('Syncing project memories', { projectId });
    return { success: true, synced: 0 };
  }
}
