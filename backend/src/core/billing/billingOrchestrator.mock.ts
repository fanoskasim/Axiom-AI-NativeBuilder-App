import { EventEmitter } from 'events';

/**
 * Mock BillingOrchestrator for development without database/Redis
 * Returns successful responses for all billing operations
 */

export interface BillingEvent {
  type: string;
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
  type: string;
  severity: string;
  message: string;
  metadata: Record<string, any>;
}

class BillingOrchestratorMock extends EventEmitter {
  async initialize(): Promise<void> {
    console.log('[BillingOrchestrator] Mock mode - all billing operations allowed');
  }

  async shutdown(): Promise<void> {}

  async checkQuota(userId: string, quotaType: string): Promise<QuotaCheckResult> {
    return {
      allowed: true,
      remaining: 1000000,
      limit: null, // Unlimited
      usagePercentage: 0,
      shouldWarn: false,
    };
  }

  emitBillingEvent(event: BillingEvent): void {
    // Silently accept all billing events
  }

  async getUsage(userId: string, startDate: Date, endDate: Date): Promise<any> {
    return {
      cpuTime: 0,
      memoryMb: 0,
      storageMb: 0,
      bandwidthMb: 0,
      aiCalls: 0,
      tokensUsed: 0,
      builds: 0,
      deployments: 0,
    };
  }

  async getCurrentPlan(userId: string): Promise<any> {
    return {
      planId: 'dev-unlimited',
      name: 'Development (Unlimited)',
      tier: 'development',
    };
  }
}

export const billingOrchestrator = new BillingOrchestratorMock();
