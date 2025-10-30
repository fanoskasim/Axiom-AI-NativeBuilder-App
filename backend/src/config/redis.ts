import { createClient } from 'redis';
import { logger } from '@axiom/shared-layer';
import env from './env';

/**
 * Redis Client Configuration
 */

export const redisClient = createClient({
  url: env.REDIS_URL,
});

redisClient.on('error', (err) => {
  logger.error(err, 'Redis client error');
});

redisClient.on('connect', () => {
  logger.info('✅ Redis client connected');
});

redisClient.on('ready', () => {
  logger.info('✅ Redis client ready');
});

redisClient.on('reconnecting', () => {
  logger.warn('Redis client reconnecting...');
});

/**
 * Connect to Redis
 */
export async function connectRedis(): Promise<void> {
  try {
    await redisClient.connect();
  } catch (error) {
    logger.error(error, '❌ Failed to connect to Redis');
    throw error;
  }
}

/**
 * Disconnect from Redis
 */
export async function disconnectRedis(): Promise<void> {
  try {
    await redisClient.quit();
    logger.info('Redis disconnected');
  } catch (error) {
    logger.error(error, 'Error disconnecting from Redis');
  }
}

/**
 * Subscribe to Redis channels for real-time updates
 */
export async function subscribeToChannel(
  channel: string,
  handler: (message: string) => void
): Promise<void> {
  const subscriber = redisClient.duplicate();
  
  await subscriber.connect();
  
  await subscriber.subscribe(channel, (message) => {
    try {
      handler(message);
    } catch (error) {
      logger.error(error, `Error handling message from channel ${channel}`);
    }
  });
  
  logger.info(`Subscribed to Redis channel: ${channel}`);
}

export default redisClient;
