import { PrismaClient } from '@prisma/client';
import { logger } from '@axiom/shared-layer';

/**
 * Prisma Client Instance
 * Singleton pattern to ensure only one instance across the application
 */

const prismaClientSingleton = () => {
  return new PrismaClient({
    log: [
      { level: 'query', emit: 'event' },
      { level: 'error', emit: 'event' },
      { level: 'warn', emit: 'event' },
    ],
  });
};

declare global {
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = prisma;
}

// Log database queries in development
prisma.$on('query' as never, (e: any) => {
  logger.debug({
    query: e.query,
    params: e.params,
    duration: e.duration,
  }, 'Database query executed');
});

// Log database errors
prisma.$on('error' as never, (e: any) => {
  logger.error({
    message: e.message,
    target: e.target,
  }, 'Database error');
});

/**
 * Test database connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    logger.info('✅ Database connection successful');
    return true;
  } catch (error) {
    logger.error(error, '❌ Database connection failed');
    return false;
  }
}

/**
 * Gracefully disconnect from database
 */
export async function disconnectDatabase(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Database disconnected');
}

export default prisma;
