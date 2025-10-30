import { PrismaClient } from '@prisma/client';
import { AggregatedUsage } from './usageTracker';

const prisma = new PrismaClient();

export interface PricingResult {
  subtotal: number;
  tax: number;
  total: number;
  breakdown: {
    baseFee: number;
    cpuCost: number;
    aiCallsCost: number;
    storageCost: number;
    deploymentCost: number;
    overageCost: number;
  };
}

export interface PlanQuota {
  planType: string;
  maxCpuSeconds: number | null;
  maxAiCalls: number | null;
  maxStorageMb: number | null;
  maxProjects: number | null;
  maxDeployments: number | null;
  maxBandwidthMb: number | null;
  pricePerCpuSecond: number;
  pricePerAiCall: number;
  pricePerStorageMb: number;
  pricePerDeployment: number;
  basePrice: number;
}

class PricingEngine {
  private quotaCache: Map<string, PlanQuota> = new Map();
  private readonly TAX_RATE = 0.10; // 10% tax (configurable by region)

  constructor() {
    // Load quotas into cache on startup
    this.loadQuotas();
  }

  /**
   * Calculate cost for given usage
   * This is the core pricing logic
   */
  async calculateCost(
    userId: string,
    usage: AggregatedUsage
  ): Promise<PricingResult> {
    try {
      // Get user's subscription
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
      });

      if (!subscription) {
        throw new Error('No active subscription found');
      }

      // Get plan quotas
      const quota = await this.getQuota(subscription.planType);

      // Calculate base fee
      const baseFee = quota.basePrice;

      // Calculate usage costs
      const cpuCost = this.calculateCpuCost(usage.cpuTime, quota);
      const aiCallsCost = this.calculateAiCallsCost(usage.aiCalls, quota);
      const storageCost = this.calculateStorageCost(usage.storageMb, quota);
      const deploymentCost = this.calculateDeploymentCost(usage.deployments, quota);

      // Calculate overage (for exceeded quotas)
      const overageCost = this.calculateOverage(usage, quota);

      // Calculate subtotal
      const subtotal = baseFee + cpuCost + aiCallsCost + storageCost + deploymentCost + overageCost;

      // Calculate tax
      const tax = subtotal * this.TAX_RATE;

      // Calculate total
      const total = subtotal + tax;

      return {
        subtotal: this.roundTo2Decimals(subtotal),
        tax: this.roundTo2Decimals(tax),
        total: this.roundTo2Decimals(total),
        breakdown: {
          baseFee: this.roundTo2Decimals(baseFee),
          cpuCost: this.roundTo2Decimals(cpuCost),
          aiCallsCost: this.roundTo2Decimals(aiCallsCost),
          storageCost: this.roundTo2Decimals(storageCost),
          deploymentCost: this.roundTo2Decimals(deploymentCost),
          overageCost: this.roundTo2Decimals(overageCost),
        },
      };
    } catch (error) {
      console.error('[PricingEngine] Error calculating cost:', error);
      throw error;
    }
  }

  /**
   * Calculate CPU time cost
   */
  private calculateCpuCost(cpuTime: number, quota: PlanQuota): number {
    // For free plan, no additional charge
    if (quota.planType === 'free') {
      return 0;
    }

    // For paid plans, charge per second
    return cpuTime * quota.pricePerCpuSecond;
  }

  /**
   * Calculate AI calls cost
   */
  private calculateAiCallsCost(aiCalls: number, quota: PlanQuota): number {
    if (quota.planType === 'free') {
      return 0;
    }

    return aiCalls * quota.pricePerAiCall;
  }

  /**
   * Calculate storage cost
   */
  private calculateStorageCost(storageMb: number, quota: PlanQuota): number {
    if (quota.planType === 'free') {
      return 0;
    }

    return storageMb * quota.pricePerStorageMb;
  }

  /**
   * Calculate deployment cost
   */
  private calculateDeploymentCost(deployments: number, quota: PlanQuota): number {
    if (quota.planType === 'free') {
      return 0;
    }

    return deployments * quota.pricePerDeployment;
  }

  /**
   * Calculate overage costs (when limits are exceeded)
   */
  private calculateOverage(usage: AggregatedUsage, quota: PlanQuota): number {
    let overageCost = 0;

    // Overage rates (2x normal rate)
    const OVERAGE_MULTIPLIER = 2;

    // Check CPU overage
    if (quota.maxCpuSeconds && usage.cpuTime > quota.maxCpuSeconds) {
      const overage = usage.cpuTime - quota.maxCpuSeconds;
      overageCost += overage * quota.pricePerCpuSecond * OVERAGE_MULTIPLIER;
    }

    // Check AI calls overage
    if (quota.maxAiCalls && usage.aiCalls > quota.maxAiCalls) {
      const overage = usage.aiCalls - quota.maxAiCalls;
      overageCost += overage * quota.pricePerAiCall * OVERAGE_MULTIPLIER;
    }

    // Check storage overage
    if (quota.maxStorageMb && usage.storageMb > quota.maxStorageMb) {
      const overage = usage.storageMb - quota.maxStorageMb;
      overageCost += overage * quota.pricePerStorageMb * OVERAGE_MULTIPLIER;
    }

    return overageCost;
  }

  /**
   * Get plan quota (with caching)
   */
  private async getQuota(planType: string): Promise<PlanQuota> {
    // Check cache first
    if (this.quotaCache.has(planType)) {
      return this.quotaCache.get(planType)!;
    }

    // Load from database
    const quota = await prisma.planQuota.findUnique({
      where: { planType },
    });

    if (!quota) {
      throw new Error(`Plan quota not found for: ${planType}`);
    }

    const planQuota: PlanQuota = {
      planType: quota.planType,
      maxCpuSeconds: quota.maxCpuSeconds,
      maxAiCalls: quota.maxAiCalls,
      maxStorageMb: quota.maxStorageMb,
      maxProjects: quota.maxProjects,
      maxDeployments: quota.maxDeployments,
      maxBandwidthMb: quota.maxBandwidthMb,
      pricePerCpuSecond: quota.pricePerCpuSecond?.toNumber() || 0,
      pricePerAiCall: quota.pricePerAiCall?.toNumber() || 0,
      pricePerStorageMb: quota.pricePerStorageMb?.toNumber() || 0,
      pricePerDeployment: quota.pricePerDeployment?.toNumber() || 0,
      basePrice: quota.basePrice.toNumber(),
    };

    // Cache it
    this.quotaCache.set(planType, planQuota);

    return planQuota;
  }

  /**
   * Load all quotas into cache
   */
  private async loadQuotas(): Promise<void> {
    try {
      const quotas = await prisma.planQuota.findMany();
      
      for (const quota of quotas) {
        this.quotaCache.set(quota.planType, {
          planType: quota.planType,
          maxCpuSeconds: quota.maxCpuSeconds,
          maxAiCalls: quota.maxAiCalls,
          maxStorageMb: quota.maxStorageMb,
          maxProjects: quota.maxProjects,
          maxDeployments: quota.maxDeployments,
          maxBandwidthMb: quota.maxBandwidthMb,
          pricePerCpuSecond: quota.pricePerCpuSecond?.toNumber() || 0,
          pricePerAiCall: quota.pricePerAiCall?.toNumber() || 0,
          pricePerStorageMb: quota.pricePerStorageMb?.toNumber() || 0,
          pricePerDeployment: quota.pricePerDeployment?.toNumber() || 0,
          basePrice: quota.basePrice.toNumber(),
        });
      }

      console.log(`[PricingEngine] Loaded ${quotas.length} plan quotas into cache`);
    } catch (error) {
      console.error('[PricingEngine] Error loading quotas:', error);
    }
  }

  /**
   * Predict monthly cost based on current usage pattern
   */
  async predictMonthlyCost(userId: string): Promise<number> {
    try {
      // Get usage from last 7 days
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      
      const usage = await prisma.billingUsage.aggregate({
        where: {
          userId,
          timestamp: {
            gte: sevenDaysAgo,
          },
        },
        _sum: {
          cpuTime: true,
          aiCalls: true,
          storageMb: true,
          deployments: true,
        },
      });

      // Calculate average daily usage
      const dailyAverage: AggregatedUsage = {
        userId,
        cpuTime: (usage._sum.cpuTime || 0) / 7,
        aiCalls: (usage._sum.aiCalls || 0) / 7,
        storageMb: (usage._sum.storageMb || 0) / 7,
        deployments: (usage._sum.deployments || 0) / 7,
        memoryMb: 0,
        bandwidthMb: 0,
        builds: 0,
        tokensUsed: 0,
      };

      // Project to 30 days
      const monthlyProjection: AggregatedUsage = {
        userId,
        cpuTime: dailyAverage.cpuTime * 30,
        aiCalls: dailyAverage.aiCalls * 30,
        storageMb: dailyAverage.storageMb * 30,
        deployments: dailyAverage.deployments * 30,
        memoryMb: 0,
        bandwidthMb: 0,
        builds: 0,
        tokensUsed: 0,
      };

      // Calculate cost
      const pricing = await this.calculateCost(userId, monthlyProjection);

      return pricing.total;
    } catch (error) {
      console.error('[PricingEngine] Error predicting monthly cost:', error);
      return 0;
    }
  }

  /**
   * Suggest plan upgrade based on usage
   */
  async suggestPlanUpgrade(userId: string): Promise<{
    shouldUpgrade: boolean;
    suggestedPlan: string | null;
    reason: string;
    savingsPerMonth: number;
  }> {
    try {
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
      });

      if (!subscription) {
        return {
          shouldUpgrade: false,
          suggestedPlan: null,
          reason: 'No active subscription',
          savingsPerMonth: 0,
        };
      }

      // Get current usage
      const currentQuota = await this.getQuota(subscription.planType);
      const usage = await prisma.billingUsage.aggregate({
        where: {
          userId,
          timestamp: {
            gte: subscription.currentPeriodStart,
          },
        },
        _sum: {
          cpuTime: true,
          aiCalls: true,
          storageMb: true,
        },
      });

      const totalUsage: AggregatedUsage = {
        userId,
        cpuTime: usage._sum.cpuTime || 0,
        aiCalls: usage._sum.aiCalls || 0,
        storageMb: usage._sum.storageMb || 0,
        memoryMb: 0,
        bandwidthMb: 0,
        builds: 0,
        deployments: 0,
        tokensUsed: 0,
      };

      // Calculate current cost
      const currentCost = await this.calculateCost(userId, totalUsage);

      // Check if user is consistently exceeding limits
      const plans = ['free', 'starter', 'pro', 'enterprise'];
      const currentPlanIndex = plans.indexOf(subscription.planType);
      
      if (currentPlanIndex < plans.length - 1) {
        const nextPlan = plans[currentPlanIndex + 1];
        const nextQuota = await this.getQuota(nextPlan);

        // Would next plan save money on overages?
        if (currentCost.breakdown.overageCost > nextQuota.basePrice * 0.5) {
          return {
            shouldUpgrade: true,
            suggestedPlan: nextPlan,
            reason: `You're paying $${currentCost.breakdown.overageCost.toFixed(2)} in overage fees. Upgrading to ${nextPlan} would save you money.`,
            savingsPerMonth: currentCost.breakdown.overageCost - (nextQuota.basePrice - currentQuota.basePrice),
          };
        }
      }

      return {
        shouldUpgrade: false,
        suggestedPlan: null,
        reason: 'Current plan is optimal for your usage',
        savingsPerMonth: 0,
      };
    } catch (error) {
      console.error('[PricingEngine] Error suggesting plan upgrade:', error);
      return {
        shouldUpgrade: false,
        suggestedPlan: null,
        reason: 'Error analyzing usage',
        savingsPerMonth: 0,
      };
    }
  }

  /**
   * Get all available plans with pricing
   */
  async getAllPlans(): Promise<PlanQuota[]> {
    const quotas = await prisma.planQuota.findMany({
      orderBy: { basePrice: 'asc' },
    });

    return quotas.map(quota => ({
      planType: quota.planType,
      maxCpuSeconds: quota.maxCpuSeconds,
      maxAiCalls: quota.maxAiCalls,
      maxStorageMb: quota.maxStorageMb,
      maxProjects: quota.maxProjects,
      maxDeployments: quota.maxDeployments,
      maxBandwidthMb: quota.maxBandwidthMb,
      pricePerCpuSecond: quota.pricePerCpuSecond?.toNumber() || 0,
      pricePerAiCall: quota.pricePerAiCall?.toNumber() || 0,
      pricePerStorageMb: quota.pricePerStorageMb?.toNumber() || 0,
      pricePerDeployment: quota.pricePerDeployment?.toNumber() || 0,
      basePrice: quota.basePrice.toNumber(),
    }));
  }

  /**
   * Round to 2 decimal places
   */
  private roundTo2Decimals(num: number): number {
    return Math.round(num * 100) / 100;
  }

  /**
   * Clear quota cache (useful when plans are updated)
   */
  clearCache(): void {
    this.quotaCache.clear();
    this.loadQuotas();
  }
}

export const pricingEngine = new PricingEngine();
