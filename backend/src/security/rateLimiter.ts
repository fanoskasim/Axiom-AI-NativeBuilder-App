import { createClient, RedisClientType } from 'redis';

export class RateLimiterService {
  private redis: RedisClientType;
  
  constructor() {
    this.redis = createClient({ url: process.env.REDIS_URL });
    this.redis.connect().catch(console.error);
  }
  
  async checkLimit(key: string, options: {
    windowMs: number;
    maxRequests: number;
  }): Promise<boolean> {
    const redisKey = `ratelimit:${key}`;
    const current = await this.redis.incr(redisKey);
    
    if (current === 1) {
      await this.redis.expire(redisKey, Math.floor(options.windowMs / 1000));
    }
    
    return current <= options.maxRequests;
  }
}
