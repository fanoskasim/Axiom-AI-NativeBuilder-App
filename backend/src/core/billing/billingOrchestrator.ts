import { EventEmitter } from 'events';
import { PrismaClient } from '@prisma/client';
import Redis from 'ioredis';
import { usageTracker, UsageData, AggregatedUsage } from './usageTracker';
import { pricingEngine, PricingResult } from './pricingEngine';

const prisma = new PrismaClient();

// Create Redis client with silent error handling
const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
  lazyConnect: true,
  enableOfflineQueue: false,
  maxRetriesPerRequest: 0,
  retryStrategy: () => null, // Don't retry connections
  reconnectOnError: () => false, // Don't reconnect
});

// Silently handle all Redis errors
redis.on('error', () => {});
redis.on('connect', () => {});
redis.on('ready', () => {});
redis.on('close', () => {});
redis.on('reconnecting', () => {});

export interface BillingEvent {
  type: 
    | 'ai:call:start'
    | 'ai:call:complete'
    | 'project:created'
    | 'project:build:start'
    | 'project:build:complete'
    | 'deployment:start'
    | 'deployment:complete'
    | 'file:uploaded'
    | 'storage:updated'
    | 'bandwidth:used';
  userId: string;
  projectId?: string;
  sessionId?: string;
  metadata: Record<string, any>;
  timestamp: Date;
}

export interface QuotaCheckResult {
  allowed: boolean;
  remaining: number;
  limit: number | null;
  usagePercentage: number;
  shouldWarn: boolean;
}

export interface BillingAlert {
  userId: string;
  type: 'quota_warning' | 'quota_exceeded' | 'payment_failed' | 'upgrade_suggestion' | 'billing_cycle_end';
  severity: 'info' | 'warning' | 'critical';
  message: string;
  metadata: Record<string, any>;
}

/**
 * BillingOrchestrator - Central AI-driven billing controller
 * 
 * This is the "economic brain" of Axiom Studio that:
 * 1. Listens to all system events (AI calls, builds, deployments, file operations)
 * 2. Tracks usage in real-time using UsageTracker
 * 3. Calculates costs using PricingEngine
 * 4. Enforces quota limits
 * 5. Sends alerts when approaching limits
 * 6. Triggers automatic billing cycles
 * 7. Processes end-of-period invoicing
 * 
 * Philosophy: "Every action has a cost, every cost has intelligence behind it"
 */
class BillingOrchestrator extends EventEmitter {
  private isInitialized = false;
  private billingCycleInterval: NodeJS.Timeout | null = null;
  private quotaMonitoringInterval: NodeJS.Timeout | null = null;
  private analyticsInterval: NodeJS.Timeout | null = null;

  // Configuration
  private readonly BILLING_CYCLE_CHECK_INTERVAL = 3600000; // 1 hour
  private readonly QUOTA_CHECK_INTERVAL = 300000; // 5 minutes
  private readonly ANALYTICS_INTERVAL = 900000; // 15 minutes
  private readonly QUOTA_WARNING_THRESHOLD = 0.8; // Warn at 80% usage
  private readonly QUOTA_CRITICAL_THRESHOLD = 0.95; // Critical at 95% usage

  /**
   * Initialize the billing orchestrator
   * Call this once when the application starts
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      console.log('[BillingOrchestrator] Already initialized');
      return;
    }

    console.log('[BillingOrchestrator] Initializing...');

    // Setup event listeners
    this.setupEventListeners();

    // Start background jobs
    this.startBillingCycle();
    this.startQuotaMonitoring();
    this.startAnalytics();

    this.isInitialized = true;
    console.log('[BillingOrchestrator] ✅ Initialized successfully');
  }

  /**
   * Shutdown gracefully
   */
  async shutdown(): Promise<void> {
    console.log('[BillingOrchestrator] Shutting down...');

    if (this.billingCycleInterval) {
      clearInterval(this.billingCycleInterval);
    }
    if (this.quotaMonitoringInterval) {
      clearInterval(this.quotaMonitoringInterval);
    }
    if (this.analyticsInterval) {
      clearInterval(this.analyticsInterval);
    }

    this.removeAllListeners();
    this.isInitialized = false;

    console.log('[BillingOrchestrator] Shutdown complete');
  }

  /**
   * Setup event listeners for all system events
   */
  private setupEventListeners(): void {
    // AI Engine events
    this.on('ai:call:start', this.handleAICallStart.bind(this));
    this.on('ai:call:complete', this.handleAICallComplete.bind(this));

    // Project events
    this.on('project:created', this.handleProjectCreated.bind(this));
    this.on('project:build:start', this.handleBuildStart.bind(this));
    this.on('project:build:complete', this.handleBuildComplete.bind(this));

    // Deployment events
    this.on('deployment:start', this.handleDeploymentStart.bind(this));
    this.on('deployment:complete', this.handleDeploymentComplete.bind(this));

    // File operations
    this.on('file:uploaded', this.handleFileUpload.bind(this));
    this.on('storage:updated', this.handleStorageUpdate.bind(this));
    this.on('bandwidth:used', this.handleBandwidthUsage.bind(this));

    console.log('[BillingOrchestrator] Event listeners configured');
  }

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  /**
   * Handle AI call start
   */
  private async handleAICallStart(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] AI call start: ${event.userId}`);

      // Check quota BEFORE allowing the call
      const quota = await this.checkQuota(event.userId, 'ai_calls');
      
      if (!quota.allowed) {
        await this.sendAlert({
          userId: event.userId,
          type: 'quota_exceeded',
          severity: 'critical',
          message: 'AI call quota exceeded. Please upgrade your plan to continue.',
          metadata: {
            resource: 'ai_calls',
            limit: quota.limit,
            current: quota.limit ? quota.limit - quota.remaining : 0,
          },
        });
        
        throw new Error('AI call quota exceeded. Please upgrade your plan.');
      }

      // Store start time for duration calculation
      const key = `ai_call:${event.sessionId || event.userId}:${Date.now()}`;
      await redis.set(key, JSON.stringify({
        userId: event.userId,
        projectId: event.projectId,
        startTime: Date.now(),
        metadata: event.metadata,
      }), 'EX', 3600); // Expire after 1 hour

    } catch (error) {
      console.error('[BillingOrchestrator] Error handling AI call start:', error);
      throw error;
    }
  }

  /**
   * Handle AI call complete
   */
  private async handleAICallComplete(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] AI call complete: ${event.userId}`);

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        sessionId: event.sessionId,
        aiCalls: 1,
        tokensUsed: event.metadata.tokensUsed || 0,
        metadata: {
          model: event.metadata.model,
          endpoint: event.metadata.endpoint,
          duration: event.metadata.duration,
        },
      };

      // Track usage
      await usageTracker.track(usage);

      // Check if warning threshold is reached
      await this.checkQuotaWarnings(event.userId);

      console.log(`[BillingOrchestrator] ✅ AI call tracked for user ${event.userId}`);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling AI call complete:', error);
      // Don't throw - we don't want to break the AI call flow
    }
  }

  /**
   * Handle project creation
   */
  private async handleProjectCreated(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Project created: ${event.projectId}`);

      // Check project count quota
      const projectCount = await prisma.project.count({
        where: { userId: event.userId },
      });

      const subscription = await prisma.subscription.findFirst({
        where: { userId: event.userId, status: 'active' },
        include: { planQuota: true },
      });

      if (subscription?.planQuota?.maxProjects && projectCount > subscription.planQuota.maxProjects) {
        await this.sendAlert({
          userId: event.userId,
          type: 'quota_exceeded',
          severity: 'critical',
          message: `Project limit reached (${subscription.planQuota.maxProjects}). Please upgrade to create more projects.`,
          metadata: {
            resource: 'projects',
            limit: subscription.planQuota.maxProjects,
            current: projectCount,
          },
        });
      }
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling project created:', error);
    }
  }

  /**
   * Handle build start
   */
  private async handleBuildStart(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Build start: ${event.projectId}`);

      // Store build start time
      const key = `build:${event.sessionId}:start`;
      await redis.set(key, JSON.stringify({
        userId: event.userId,
        projectId: event.projectId,
        startTime: Date.now(),
        metadata: event.metadata,
      }), 'EX', 7200); // Expire after 2 hours

    } catch (error) {
      console.error('[BillingOrchestrator] Error handling build start:', error);
    }
  }

  /**
   * Handle build complete
   */
  private async handleBuildComplete(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Build complete: ${event.projectId}`);

      // Get build start time
      const key = `build:${event.sessionId}:start`;
      const startDataStr = await redis.get(key);
      
      if (!startDataStr) {
        console.warn('[BillingOrchestrator] Build start time not found, using estimated duration');
      }

      const startData = startDataStr ? JSON.parse(startDataStr) : null;
      const startTime = startData?.startTime || (Date.now() - 60000); // Default to 1 minute ago
      const endTime = Date.now();
      const cpuTime = (endTime - startTime) / 1000; // Convert to seconds

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        sessionId: event.sessionId,
        cpuTime,
        builds: 1,
        memoryMb: event.metadata.memoryMb || 512, // Default to 512MB
        metadata: {
          buildStatus: event.metadata.status,
          buildDuration: cpuTime,
        },
      };

      // Track usage
      await usageTracker.track(usage);

      // Clean up Redis
      await redis.del(key);

      // Check quota warnings
      await this.checkQuotaWarnings(event.userId);

      console.log(`[BillingOrchestrator] ✅ Build tracked: ${cpuTime.toFixed(2)}s CPU time`);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling build complete:', error);
    }
  }

  /**
   * Handle deployment start
   */
  private async handleDeploymentStart(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Deployment start: ${event.projectId}`);

      // Check deployment quota
      const quota = await this.checkQuota(event.userId, 'deployments');
      
      if (!quota.allowed) {
        await this.sendAlert({
          userId: event.userId,
          type: 'quota_exceeded',
          severity: 'critical',
          message: 'Deployment quota exceeded. Please upgrade your plan.',
          metadata: {
            resource: 'deployments',
            limit: quota.limit,
            current: quota.limit ? quota.limit - quota.remaining : 0,
          },
        });
        
        throw new Error('Deployment quota exceeded. Please upgrade your plan.');
      }

      // Store deployment start time
      const key = `deployment:${event.sessionId}:start`;
      await redis.set(key, JSON.stringify({
        userId: event.userId,
        projectId: event.projectId,
        startTime: Date.now(),
        metadata: event.metadata,
      }), 'EX', 3600);

    } catch (error) {
      console.error('[BillingOrchestrator] Error handling deployment start:', error);
      throw error;
    }
  }

  /**
   * Handle deployment complete
   */
  private async handleDeploymentComplete(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Deployment complete: ${event.projectId}`);

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        sessionId: event.sessionId,
        deployments: 1,
        metadata: {
          deploymentStatus: event.metadata.status,
          deploymentUrl: event.metadata.url,
        },
      };

      // Track usage
      await usageTracker.track(usage);

      // Clean up Redis
      const key = `deployment:${event.sessionId}:start`;
      await redis.del(key);

      // Check quota warnings
      await this.checkQuotaWarnings(event.userId);

      console.log(`[BillingOrchestrator] ✅ Deployment tracked`);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling deployment complete:', error);
    }
  }

  /**
   * Handle file upload
   */
  private async handleFileUpload(event: BillingEvent): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] File uploaded: ${event.metadata.fileName}`);

      const fileSizeMb = (event.metadata.fileSize || 0) / (1024 * 1024);

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        sessionId: event.sessionId,
        storageMb: fileSizeMb,
        metadata: {
          fileName: event.metadata.fileName,
          fileSize: event.metadata.fileSize,
        },
      };

      // Track usage
      await usageTracker.track(usage);

      // Check storage quota
      await this.checkQuotaWarnings(event.userId);

      console.log(`[BillingOrchestrator] ✅ File upload tracked: ${fileSizeMb.toFixed(2)}MB`);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling file upload:', error);
    }
  }

  /**
   * Handle storage update
   */
  private async handleStorageUpdate(event: BillingEvent): Promise<void> {
    try {
      const storageMb = (event.metadata.storageBytes || 0) / (1024 * 1024);

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        storageMb,
        metadata: {
          storageType: event.metadata.storageType,
        },
      };

      await usageTracker.track(usage);
      await this.checkQuotaWarnings(event.userId);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling storage update:', error);
    }
  }

  /**
   * Handle bandwidth usage
   */
  private async handleBandwidthUsage(event: BillingEvent): Promise<void> {
    try {
      const bandwidthMb = (event.metadata.bytes || 0) / (1024 * 1024);

      const usage: UsageData = {
        userId: event.userId,
        projectId: event.projectId,
        bandwidthMb,
        metadata: {
          type: event.metadata.type, // 'upload' | 'download'
        },
      };

      await usageTracker.track(usage);
    } catch (error) {
      console.error('[BillingOrchestrator] Error handling bandwidth usage:', error);
    }
  }

  // ============================================================================
  // QUOTA MANAGEMENT
  // ============================================================================

  /**
   * Check if user has quota for a specific resource
   */
  async checkQuota(userId: string, resource: 'ai_calls' | 'cpu_time' | 'storage' | 'deployments' | 'projects'): Promise<QuotaCheckResult> {
    try {
      // DEVELOPMENT MODE: Allow unlimited access
      // TODO: Implement proper quota checking when planQuota relation is added to schema
      return {
        allowed: true,
        remaining: 1000000,
        limit: null, // Unlimited
        usagePercentage: 0,
        shouldWarn: false,
      };

      // Get subscription
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
        include: { planQuota: true },
      });

      if (!subscription || !subscription.planQuota) {
        return {
          allowed: false,
          remaining: 0,
          limit: null,
          usagePercentage: 100,
          shouldWarn: true,
        };
      }

      // Get current usage
      const usage = await usageTracker.getCurrentUsage(userId);
      const quota = subscription.planQuota;

      let limit: number | null = null;
      let current = 0;
      let remaining = 0;

      switch (resource) {
        case 'ai_calls':
          limit = quota.maxAiCalls;
          current = usage.aiCalls;
          break;
        
        case 'cpu_time':
          limit = quota.maxCpuSeconds;
          current = usage.cpuTime;
          break;
        
        case 'storage':
          limit = quota.maxStorageMb;
          current = usage.storageMb;
          break;
        
        case 'deployments':
          limit = quota.maxDeployments;
          current = usage.deployments;
          break;
        
        case 'projects':
          limit = quota.maxProjects;
          current = await prisma.project.count({ where: { userId } });
          break;
      }

      // Null limit means unlimited (enterprise plan)
      if (limit === null) {
        return {
          allowed: true,
          remaining: Infinity,
          limit: null,
          usagePercentage: 0,
          shouldWarn: false,
        };
      }

      remaining = limit !== null ? Math.max(0, limit - current) : 0;
      const usagePercentage = limit !== null && limit > 0 ? (current / limit) * 100 : 0;
      const allowed = remaining > 0;
      const shouldWarn = usagePercentage >= this.QUOTA_WARNING_THRESHOLD * 100;

      return {
        allowed,
        remaining,
        limit,
        usagePercentage,
        shouldWarn,
      };
    } catch (error) {
      console.error('[BillingOrchestrator] Error checking quota:', error);
      return {
        allowed: false,
        remaining: 0,
        limit: null,
        usagePercentage: 100,
        shouldWarn: true,
      };
    }
  }

  /**
   * Check all quotas and send warnings if needed
   */
  private async checkQuotaWarnings(userId: string): Promise<void> {
    try {
      const resources: Array<'ai_calls' | 'cpu_time' | 'storage' | 'deployments'> = [
        'ai_calls',
        'cpu_time',
        'storage',
        'deployments',
      ];

      for (const resource of resources) {
        const quota = await this.checkQuota(userId, resource);

        // Send warning at 80% usage
        if (quota.shouldWarn && quota.usagePercentage >= this.QUOTA_WARNING_THRESHOLD * 100 && quota.usagePercentage < this.QUOTA_CRITICAL_THRESHOLD * 100) {
          await this.sendAlert({
            userId,
            type: 'quota_warning',
            severity: 'warning',
            message: `You've used ${quota.usagePercentage.toFixed(0)}% of your ${resource.replace('_', ' ')} quota.`,
            metadata: {
              resource,
              limit: quota.limit,
              current: quota.limit ? quota.limit - quota.remaining : 0,
              usagePercentage: quota.usagePercentage,
            },
          });
        }

        // Send critical warning at 95% usage
        if (quota.usagePercentage >= this.QUOTA_CRITICAL_THRESHOLD * 100) {
          await this.sendAlert({
            userId,
            type: 'quota_warning',
            severity: 'critical',
            message: `CRITICAL: You've used ${quota.usagePercentage.toFixed(0)}% of your ${resource.replace('_', ' ')} quota. Consider upgrading soon.`,
            metadata: {
              resource,
              limit: quota.limit,
              current: quota.limit ? quota.limit - quota.remaining : 0,
              usagePercentage: quota.usagePercentage,
            },
          });
        }
      }
    } catch (error) {
      console.error('[BillingOrchestrator] Error checking quota warnings:', error);
    }
  }

  // ============================================================================
  // ALERTS
  // ============================================================================

  /**
   * Send billing alert to user
   */
  private async sendAlert(alert: BillingAlert): Promise<void> {
    try {
      // Store in database
      await prisma.billingAlert.create({
        data: {
          userId: alert.userId,
          type: alert.type,
          severity: alert.severity,
          message: alert.message,
          metadata: alert.metadata,
          isRead: false,
        },
      });

      // Emit event for real-time notification
      this.emit('billing:alert', alert);

      console.log(`[BillingOrchestrator] 📢 Alert sent to ${alert.userId}: ${alert.message}`);
    } catch (error) {
      console.error('[BillingOrchestrator] Error sending alert:', error);
    }
  }

  /**
   * Get user alerts
   */
  async getUserAlerts(userId: string, limit: number = 50): Promise<any[]> {
    return await prisma.billingAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  /**
   * Mark alert as read
   */
  async markAlertAsRead(alertId: string): Promise<void> {
    await prisma.billingAlert.update({
      where: { id: alertId },
      data: { isRead: true },
    });
  }

  // ============================================================================
  // BILLING CYCLES
  // ============================================================================

  /**
   * Start billing cycle monitoring
   * Runs every hour to check for billing periods that need to end
   */
  private startBillingCycle(): void {
    console.log('[BillingOrchestrator] Starting billing cycle monitoring...');

    this.billingCycleInterval = setInterval(async () => {
      try {
        await this.processBillingCycles();
      } catch (error) {
        console.error('[BillingOrchestrator] Error in billing cycle:', error);
      }
    }, this.BILLING_CYCLE_CHECK_INTERVAL);

    // Run immediately
    this.processBillingCycles();
  }

  /**
   * Process billing cycles for all users
   */
  private async processBillingCycles(): Promise<void> {
    try {
      console.log('[BillingOrchestrator] Processing billing cycles...');

      // Find all subscriptions where period has ended
      const now = new Date();
      const subscriptions = await prisma.subscription.findMany({
        where: {
          status: 'active',
          currentPeriodEnd: {
            lte: now,
          },
        },
        include: {
          user: true,
        },
      });

      console.log(`[BillingOrchestrator] Found ${subscriptions.length} subscriptions to process`);

      for (const subscription of subscriptions) {
        try {
          await this.endBillingPeriod(subscription.userId);
        } catch (error) {
          console.error(`[BillingOrchestrator] Error ending billing period for user ${subscription.userId}:`, error);
        }
      }

      console.log('[BillingOrchestrator] ✅ Billing cycles processed');
    } catch (error) {
      console.error('[BillingOrchestrator] Error processing billing cycles:', error);
    }
  }

  /**
   * End billing period for a user
   */
  private async endBillingPeriod(userId: string): Promise<void> {
    try {
      console.log(`[BillingOrchestrator] Ending billing period for user: ${userId}`);

      // Get subscription
      const subscription = await prisma.subscription.findFirst({
        where: { userId, status: 'active' },
      });

      if (!subscription) {
        console.warn(`[BillingOrchestrator] No active subscription found for user ${userId}`);
        return;
      }

      // Get usage for the period
      const usage = await usageTracker.getCurrentUsage(userId);

      // Calculate cost
      const pricing = await pricingEngine.calculateCost(userId, usage);

      // Create invoice (would integrate with invoiceGenerator here)
      const invoiceNumber = `INV-${Date.now()}-${userId.substring(0, 8)}`;
      
      await prisma.invoice.create({
        data: {
          userId,
          invoiceNumber,
          subtotal: pricing.subtotal,
          tax: pricing.tax,
          total: pricing.total,
          status: 'draft', // Will be marked as 'paid' after payment
          periodStart: subscription.currentPeriodStart,
          periodEnd: subscription.currentPeriodEnd,
        },
      });

      // Update subscription for next period
      const nextPeriodStart = subscription.currentPeriodEnd;
      const nextPeriodEnd = new Date(nextPeriodStart.getTime() + 30 * 24 * 60 * 60 * 1000); // +30 days

      await prisma.subscription.update({
        where: { id: subscription.id },
        data: {
          currentPeriodStart: nextPeriodStart,
          currentPeriodEnd: nextPeriodEnd,
        },
      });

      // Reset usage cache for new period
      await usageTracker.reset(userId);

      // Send alert
      await this.sendAlert({
        userId,
        type: 'billing_cycle_end',
        severity: 'info',
        message: `Your billing period has ended. Total cost: $${pricing.total.toFixed(2)}`,
        metadata: {
          invoiceNumber,
          total: pricing.total,
          breakdown: pricing.breakdown,
        },
      });

      console.log(`[BillingOrchestrator] ✅ Billing period ended for user ${userId}, total: $${pricing.total.toFixed(2)}`);

      // TODO: Integrate with payment processor (Stripe) here
      // await paymentManager.processPayment(userId, pricing.total, invoiceNumber);

    } catch (error) {
      console.error(`[BillingOrchestrator] Error ending billing period for user ${userId}:`, error);
      throw error;
    }
  }

  // ============================================================================
  // QUOTA MONITORING
  // ============================================================================

  /**
   * Start quota monitoring
   * Runs every 5 minutes to check quotas and send alerts
   */
  private startQuotaMonitoring(): void {
    console.log('[BillingOrchestrator] Starting quota monitoring...');

    this.quotaMonitoringInterval = setInterval(async () => {
      try {
        await this.monitorAllQuotas();
      } catch (error) {
        console.error('[BillingOrchestrator] Error in quota monitoring:', error);
      }
    }, this.QUOTA_CHECK_INTERVAL);

    // Run immediately
    this.monitorAllQuotas();
  }

  /**
   * Monitor quotas for all active users
   */
  private async monitorAllQuotas(): Promise<void> {
    try {
      // Get all active subscriptions
      const subscriptions = await prisma.subscription.findMany({
        where: { status: 'active' },
        select: { userId: true },
      });

      for (const subscription of subscriptions) {
        try {
          await this.checkQuotaWarnings(subscription.userId);
        } catch (error) {
          console.error(`[BillingOrchestrator] Error monitoring quota for user ${subscription.userId}:`, error);
        }
      }
    } catch (error) {
      console.error('[BillingOrchestrator] Error monitoring all quotas:', error);
    }
  }

  // ============================================================================
  // ANALYTICS
  // ============================================================================

  /**
   * Start analytics processing
   * Runs every 15 minutes to analyze usage patterns and suggest upgrades
   */
  private startAnalytics(): void {
    console.log('[BillingOrchestrator] Starting analytics...');

    this.analyticsInterval = setInterval(async () => {
      try {
        await this.runAnalytics();
      } catch (error) {
        console.error('[BillingOrchestrator] Error in analytics:', error);
      }
    }, this.ANALYTICS_INTERVAL);

    // Run after 1 minute (delayed start)
    setTimeout(() => {
      this.runAnalytics();
    }, 60000);
  }

  /**
   * Run analytics for all users
   */
  private async runAnalytics(): Promise<void> {
    try {
      // Get all active subscriptions
      const subscriptions = await prisma.subscription.findMany({
        where: { status: 'active' },
        select: { userId: true, planType: true },
      });

      for (const subscription of subscriptions) {
        try {
          // Check if upgrade suggestion is needed
          const suggestion = await pricingEngine.suggestPlanUpgrade(subscription.userId);
          
          if (suggestion.shouldUpgrade) {
            await this.sendAlert({
              userId: subscription.userId,
              type: 'upgrade_suggestion',
              severity: 'info',
              message: suggestion.reason,
              metadata: {
                suggestedPlan: suggestion.suggestedPlan,
                savingsPerMonth: suggestion.savingsPerMonth,
                currentPlan: subscription.planType,
              },
            });
          }
        } catch (error) {
          console.error(`[BillingOrchestrator] Error analyzing user ${subscription.userId}:`, error);
        }
      }
    } catch (error) {
      console.error('[BillingOrchestrator] Error running analytics:', error);
    }
  }

  // ============================================================================
  // PUBLIC API
  // ============================================================================

  /**
   * Get billing summary for user
   */
  async getBillingSummary(userId: string): Promise<{
    currentUsage: AggregatedUsage;
    currentCost: PricingResult;
    predictedMonthlyCost: number;
    quotas: Record<string, QuotaCheckResult>;
    alerts: any[];
  }> {
    try {
      const [currentUsage, currentCost, predictedMonthlyCost, alerts] = await Promise.all([
        usageTracker.getCurrentUsage(userId),
        usageTracker.getCurrentUsage(userId).then(usage => pricingEngine.calculateCost(userId, usage)),
        pricingEngine.predictMonthlyCost(userId),
        this.getUserAlerts(userId, 10),
      ]);

      const quotas = {
        ai_calls: await this.checkQuota(userId, 'ai_calls'),
        cpu_time: await this.checkQuota(userId, 'cpu_time'),
        storage: await this.checkQuota(userId, 'storage'),
        deployments: await this.checkQuota(userId, 'deployments'),
        projects: await this.checkQuota(userId, 'projects'),
      };

      return {
        currentUsage,
        currentCost,
        predictedMonthlyCost,
        quotas,
        alerts,
      };
    } catch (error) {
      console.error('[BillingOrchestrator] Error getting billing summary:', error);
      throw error;
    }
  }

  /**
   * Emit billing event (to be called from other services)
   */
  emitBillingEvent(event: BillingEvent): void {
    this.emit(event.type, event);
  }
}

// Export singleton instance
export const billingOrchestrator = new BillingOrchestrator();
