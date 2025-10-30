import Redis from 'ioredis';
import { config } from './env';
import { logger } from '@axiom/shared-layer';

let redisClient: Redis | null = null;

/**
 * Initialize Redis client with connection pooling and retry logic
 * @returns Initialized Redis client
 */
export function initializeRedis(): Redis {
  if (!redisClient) {
    redisClient = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: true,
      enableOfflineQueue: true,
      lazyConnect: false,
      retryStrategy(times) {
        const delay = Math.min(times * 50, 2000);
        logger.warn('Redis connection retry', { attempt: times, delay });
        return delay;
      },
      reconnectOnError(err) {
        const targetError = 'READONLY';
        if (err.message.includes(targetError)) {
          logger.warn('Redis reconnecting on READONLY error');
          return true;
        }
        return false;
      },
    });

    redisClient.on('connect', () => {
      logger.info('Redis connected successfully', { url: config.redisUrl });
    });

    redisClient.on('ready', () => {
      logger.info('Redis ready to accept commands');
    });

    redisClient.on('error', (err) => {
      logger.error('Redis connection error', { error: err.message, stack: err.stack });
    });

    redisClient.on('close', () => {
      logger.warn('Redis connection closed');
    });

    redisClient.on('reconnecting', () => {
      logger.info('Redis reconnecting...');
    });

    redisClient.on('end', () => {
      logger.warn('Redis connection ended');
    });
  }

  return redisClient;
}

/**
 * Get initialized Redis client
 * @returns Redis client instance
 * @throws Error if not initialized
 */
export function getRedis(): Redis {
  if (!redisClient) {
    throw new Error('Redis not initialized. Call initializeRedis() first.');
  }
  return redisClient;
}

/**
 * Close Redis connection gracefully
 */
export async function closeRedis(): Promise<void> {
  if (redisClient) {
    try {
      await redisClient.quit();
      redisClient = null;
      logger.info('Redis connection closed gracefully');
    } catch (error) {
      logger.error('Error closing Redis connection', { error });
      // Force disconnect if graceful quit fails
      if (redisClient) {
        redisClient.disconnect();
      }
      redisClient = null;
    }
  }
}

/**
 * Check if Redis is connected and ready
 * @returns True if connected, false otherwise
 */
export function isRedisConnected(): boolean {
  return redisClient?.status === 'ready';
}

/**
 * Ping Redis to check connectivity
 * @returns True if ping successful, false otherwise
 */
export async function pingRedis(): Promise<boolean> {
  try {
    const redis = getRedis();
    const result = await redis.ping();
    return result === 'PONG';
  } catch (error) {
    logger.error('Redis ping failed', { error });
    return false;
  }
}

/**
 * Get Redis client statistics
 * @returns Redis statistics object
 */
export function getRedisStats() {
  if (!redisClient) {
    return null;
  }

  return {
    status: redisClient.status,
    connected: isRedisConnected(),
    options: {
      host: redisClient.options.host,
      port: redisClient.options.port,
      db: redisClient.options.db,
    },
  };
}
