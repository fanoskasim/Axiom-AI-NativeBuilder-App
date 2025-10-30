import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';

const prisma = new PrismaClient();

// Create Redis client with silent error handling
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  lazyConnect: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  retryStrategy: () => null,
  reconnectOnError: () => false,
});

// Silently handle all Redis errors
redis.on('error', () => {});
redis.on('connect', () => {});
redis.on('ready', () => {});
redis.on('close', () => {});
redis.on('reconnecting', () => {});

export interface UsageData {
  userId: string;
  projectId?: string;
  sessionId?: string;
  cpuTime?: number;
  memoryMb?: number;
  storageMb?: number;
  bandwidthMb?: number;
  aiCalls?: number;
  tokensUsed?: number;
  builds?: number;
  deployments?: number;
  metadata?: Record<string, any>;
}

export interface AggregatedUsage {
  userId: string;
  cpuTime: number;
  memoryMb: number;
  storageMb: number;
  bandwidthMb: number;
  aiCalls: number;
  tokensUsed: number;
  builds: number;
  deployments: number;
}

class UsageTracker {
  private readonly CACHE_PREFIX = 'usage:';
  private readonly CACHE_TTL = 2592000; // 30 days

  /**
   * Track a usage event
   * This is called every time a billable action occurs
   */
  async track(usage: UsageData): Promise<void> {
    try {
      // 1. Store in database for permanent record
      await prisma.billingUsage.create({
        data: {
          userId: usage.userId,
          projectId: usage.projectId,
          sessionId: usage.sessionId,
          cpuTime: usage.cpuTime || 0,
          memoryMb: usage.memoryMb || 0,
          storageMb: usage.storageMb || 0,
          bandwidthMb: usage.bandwidthMb || 0,
          aiCalls: usage.aiCalls || 0,
          tokensUsed: usage.tokensUsed || 0,
          builds: usage.builds || 0,
          deployments: usage.deployments || 0,
          timestamp: new Date(),
          metadata: usage.metadata || {},
        },
      });

      // 2. Update Redis cache for fast real-time access
      await this.updateCache(usage.userId, usage);

      console.log(`[UsageTracker] Tracked: ${JSON.stringify(usage)}`);
    } catch (error) {
      console.error('[UsageTracker] Error tracking usage:', error);
      throw error;
    }
  }

  /**
   * Get current usage for the active billing period
   * This is optimized for speed using Redis cache
   */
  async getCurrentUsage(userId: string): Promise<AggregatedUsage> {
    try {
      // Try cache first
      const cached = await this.getFromCache(userId);
      if (cached) {
        return cached;
      }

      // Fall back to database
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
      });

      if (!subscription) {
        throw new Error('No active subscription found');
      }

      // Aggregate usage from current billing period
      const usage = await prisma.billingUsage.aggregate({
        where: {
          userId,
          timestamp: {
            gte: subscription.currentPeriodStart,
            lte: new Date(),
          },
        },
        _sum: {
          cpuTime: true,
          memoryMb: true,
          storageMb: true,
          bandwidthMb: true,
          aiCalls: true,
          tokensUsed: true,
          builds: true,
          deployments: true,
        },
      });

      const aggregated: AggregatedUsage = {
        userId,
        cpuTime: usage._sum.cpuTime || 0,
        memoryMb: usage._sum.memoryMb || 0,
        storageMb: usage._sum.storageMb || 0,
        bandwidthMb: usage._sum.bandwidthMb || 0,
        aiCalls: usage._sum.aiCalls || 0,
        tokensUsed: usage._sum.tokensUsed || 0,
        builds: usage._sum.builds || 0,
        deployments: usage._sum.deployments || 0,
      };

      // Cache the result
      await this.cacheUsage(userId, aggregated);

      return aggregated;
    } catch (error) {
      console.error('[UsageTracker] Error getting current usage:', error);
      throw error;
    }
  }

  /**
   * Get usage for a specific time range
   */
  async getUsageByPeriod(
    userId: string,
    startDate: Date,
    endDate: Date
  ): Promise<AggregatedUsage> {
    const usage = await prisma.billingUsage.aggregate({
      where: {
        userId,
        timestamp: {
          gte: startDate,
          lte: endDate,
        },
      },
      _sum: {
        cpuTime: true,
        memoryMb: true,
        storageMb: true,
        bandwidthMb: true,
        aiCalls: true,
        tokensUsed: true,
        builds: true,
        deployments: true,
      },
    });

    return {
      userId,
      cpuTime: usage._sum.cpuTime || 0,
      memoryMb: usage._sum.memoryMb || 0,
      storageMb: usage._sum.storageMb || 0,
      bandwidthMb: usage._sum.bandwidthMb || 0,
      aiCalls: usage._sum.aiCalls || 0,
      tokensUsed: usage._sum.tokensUsed || 0,
      builds: usage._sum.builds || 0,
      deployments: usage._sum.deployments || 0,
    };
  }

  /**
   * Get usage by project
   */
  async getUsageByProject(projectId: string): Promise<AggregatedUsage> {
    const usage = await prisma.billingUsage.aggregate({
      where: { projectId },
      _sum: {
        cpuTime: true,
        memoryMb: true,
        storageMb: true,
        bandwidthMb: true,
        aiCalls: true,
        tokensUsed: true,
        builds: true,
        deployments: true,
      },
    });

    return {
      userId: '', // Not applicable for project-level usage
      cpuTime: usage._sum.cpuTime || 0,
      memoryMb: usage._sum.memoryMb || 0,
      storageMb: usage._sum.storageMb || 0,
      bandwidthMb: usage._sum.bandwidthMb || 0,
      aiCalls: usage._sum.aiCalls || 0,
      tokensUsed: usage._sum.tokensUsed || 0,
      builds: usage._sum.builds || 0,
      deployments: usage._sum.deployments || 0,
    };
  }

  /**
   * Get detailed usage history
   */
  async getUsageHistory(
    userId: string,
    limit: number = 100
  ): Promise<any[]> {
    return await prisma.billingUsage.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: limit,
      include: {
        project: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
  }

  /**
   * Reset usage counters for new billing period
   * Note: Usage data is preserved in DB for history
   * Only the cache is cleared
   */
  async reset(userId: string): Promise<void> {
    const key = `${this.CACHE_PREFIX}${userId}`;
    await redis.del(key);
    console.log(`[UsageTracker] Reset usage cache for user: ${userId}`);
  }

  /**
   * Update Redis cache with new usage data
   */
  private async updateCache(userId: string, usage: UsageData): Promise<void> {
    const key = `${this.CACHE_PREFIX}${userId}`;
    
    // Get current values
    const current = await redis.hgetall(key);

    // Increment counters
    const updates: Record<string, string> = {
      cpuTime: (
        parseFloat(current.cpuTime || '0') + (usage.cpuTime || 0)
      ).toString(),
      memoryMb: (
        parseFloat(current.memoryMb || '0') + (usage.memoryMb || 0)
      ).toString(),
      storageMb: (
        parseFloat(current.storageMb || '0') + (usage.storageMb || 0)
      ).toString(),
      bandwidthMb: (
        parseFloat(current.bandwidthMb || '0') + (usage.bandwidthMb || 0)
      ).toString(),
      aiCalls: (
        parseInt(current.aiCalls || '0') + (usage.aiCalls || 0)
      ).toString(),
      tokensUsed: (
        parseInt(current.tokensUsed || '0') + (usage.tokensUsed || 0)
      ).toString(),
      builds: (
        parseInt(current.builds || '0') + (usage.builds || 0)
      ).toString(),
      deployments: (
        parseInt(current.deployments || '0') + (usage.deployments || 0)
      ).toString(),
      lastUpdated: new Date().toISOString(),
    };

    await redis.hmset(key, updates);
    await redis.expire(key, this.CACHE_TTL);
  }

  /**
   * Get usage from cache
   */
  private async getFromCache(userId: string): Promise<AggregatedUsage | null> {
    const key = `${this.CACHE_PREFIX}${userId}`;
    const cached = await redis.hgetall(key);

    if (!cached || Object.keys(cached).length === 0) {
      return null;
    }

    return {
      userId,
      cpuTime: parseFloat(cached.cpuTime || '0'),
      memoryMb: parseFloat(cached.memoryMb || '0'),
      storageMb: parseFloat(cached.storageMb || '0'),
      bandwidthMb: parseFloat(cached.bandwidthMb || '0'),
      aiCalls: parseInt(cached.aiCalls || '0'),
      tokensUsed: parseInt(cached.tokensUsed || '0'),
      builds: parseInt(cached.builds || '0'),
      deployments: parseInt(cached.deployments || '0'),
    };
  }

  /**
   * Cache aggregated usage
   */
  private async cacheUsage(
    userId: string,
    usage: AggregatedUsage
  ): Promise<void> {
    const key = `${this.CACHE_PREFIX}${userId}`;
    
    await redis.hmset(key, {
      cpuTime: usage.cpuTime.toString(),
      memoryMb: usage.memoryMb.toString(),
      storageMb: usage.storageMb.toString(),
      bandwidthMb: usage.bandwidthMb.toString(),
      aiCalls: usage.aiCalls.toString(),
      tokensUsed: usage.tokensUsed.toString(),
      builds: usage.builds.toString(),
      deployments: usage.deployments.toString(),
      lastUpdated: new Date().toISOString(),
    });

    await redis.expire(key, this.CACHE_TTL);
  }

  /**
   * Get usage stats for all users (admin/analytics)
   */
  async getGlobalStats(): Promise<{
    totalUsers: number;
    totalAiCalls: number;
    totalCpuTime: number;
    totalStorageMb: number;
  }> {
    const [totalUsers, usage] = await Promise.all([
      prisma.user.count(),
      prisma.billingUsage.aggregate({
        _sum: {
          aiCalls: true,
          cpuTime: true,
          storageMb: true,
        },
      }),
    ]);

    return {
      totalUsers,
      totalAiCalls: usage._sum.aiCalls || 0,
      totalCpuTime: usage._sum.cpuTime || 0,
      totalStorageMb: usage._sum.storageMb || 0,
    };
  }
}

export const usageTracker = new UsageTracker();
