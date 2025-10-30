# Phase 2B: Autonomous Billing System Integration

## Overview
Integrate a fully autonomous, AI-driven billing system that makes Axiom Studio financially self-sustaining. The billing engine is woven into the AI Orchestrator, understanding context, resources, and cost in every decision.

**Philosophy**: "Axiom doesn't just build apps intelligently — it bills intelligently, too."

---

## Architecture Integration

### Current Studio Architecture (Phase 1 + 2)
```
UI Layer (Chat, Files, Workspace)
       ↓
Autonomous AI Layer (Code Analysis, Self-Healing, Agents)
       ↓
Execution Layer (Sandbox, Git, Collaboration)
```

### Enhanced with Billing Layer
```
UI Layer (Chat, Files, Workspace) + Billing Dashboard
       ↓
Autonomous AI Layer (Code Analysis, Self-Healing, Agents) ← Billing Orchestrator
       ↓
Execution Layer (Sandbox, Git, Collaboration) + Usage Tracking
       ↓
Financial Intelligence Layer (Billing Engine)
```

---

## Directory Structure

```
backend/src/
├── core/
│   └── billing/
│       ├── billingOrchestrator.ts      # Central AI-driven billing controller
│       ├── usageTracker.ts             # Tracks compute, API, storage usage
│       ├── pricingEngine.ts            # AI-based dynamic pricing
│       ├── paymentManager.ts           # Stripe + bank/card integration
│       ├── invoiceGenerator.ts         # PDF invoices + email
│       ├── billingSecurity.ts          # Encryption + PCI-DSS compliance
│       ├── financeAnalytics.ts         # Predictive financial intelligence
│       └── billingUtils.ts             # Shared helpers
├── services/
│   └── billingService.ts               # API service layer
└── routes/
    └── billing.routes.ts               # REST API endpoints

frontend/src/
├── pages/
│   └── billing/
│       ├── BillingDashboard.tsx        # Main billing interface
│       ├── UsageMetrics.tsx            # Real-time usage display
│       ├── PlanSelector.tsx            # Upgrade/downgrade plans
│       ├── PaymentMethods.tsx          # Manage cards/banks
│       ├── InvoiceHistory.tsx          # Download invoices
│       └── UsageAlerts.tsx             # Quota warnings
├── components/
│   └── billing/
│       ├── UsageGraph.tsx              # Visual usage charts
│       ├── PlanComparison.tsx          # Plan features table
│       ├── PaymentForm.tsx             # Stripe checkout
│       └── InvoiceCard.tsx             # Invoice display card
└── store/
    └── billingStore.ts                 # Zustand billing state

shared/
└── types/
    └── billing.types.ts                # Shared TypeScript types
```

---

## Database Schema

### New Tables

```sql
-- User subscription plans
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  plan_type VARCHAR(50) NOT NULL, -- 'free', 'starter', 'pro', 'enterprise'
  status VARCHAR(20) NOT NULL, -- 'active', 'paused', 'cancelled', 'past_due'
  stripe_subscription_id VARCHAR(255),
  current_period_start TIMESTAMP NOT NULL,
  current_period_end TIMESTAMP NOT NULL,
  cancel_at_period_end BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Usage tracking (real-time metering)
CREATE TABLE billing_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  session_id VARCHAR(255),
  
  -- Compute metrics
  cpu_time DECIMAL(10, 4) DEFAULT 0, -- in seconds
  memory_mb DECIMAL(10, 2) DEFAULT 0,
  storage_mb DECIMAL(10, 2) DEFAULT 0,
  bandwidth_mb DECIMAL(10, 2) DEFAULT 0,
  
  -- AI metrics
  ai_calls INTEGER DEFAULT 0,
  tokens_used INTEGER DEFAULT 0,
  
  -- Build/Deploy metrics
  builds INTEGER DEFAULT 0,
  deployments INTEGER DEFAULT 0,
  
  -- Calculated cost
  total_cost DECIMAL(10, 4) DEFAULT 0,
  
  timestamp TIMESTAMP DEFAULT NOW(),
  metadata JSONB DEFAULT '{}'
);

-- Create index for fast queries
CREATE INDEX idx_billing_usage_user_time ON billing_usage(user_id, timestamp DESC);
CREATE INDEX idx_billing_usage_session ON billing_usage(session_id);

-- Payment methods
CREATE TABLE payment_methods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  stripe_payment_method_id VARCHAR(255) NOT NULL,
  type VARCHAR(20) NOT NULL, -- 'card', 'bank_account'
  last4 VARCHAR(4),
  brand VARCHAR(50), -- 'visa', 'mastercard', etc.
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Invoices
CREATE TABLE invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  invoice_number VARCHAR(50) UNIQUE NOT NULL,
  stripe_invoice_id VARCHAR(255),
  
  -- Amount details
  subtotal DECIMAL(10, 2) NOT NULL,
  tax DECIMAL(10, 2) DEFAULT 0,
  total DECIMAL(10, 2) NOT NULL,
  
  -- Status
  status VARCHAR(20) NOT NULL, -- 'draft', 'paid', 'void', 'uncollectible'
  paid_at TIMESTAMP,
  
  -- PDF
  pdf_url TEXT,
  
  -- Period
  period_start TIMESTAMP NOT NULL,
  period_end TIMESTAMP NOT NULL,
  
  created_at TIMESTAMP DEFAULT NOW()
);

-- Usage quotas (per plan)
CREATE TABLE plan_quotas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_type VARCHAR(50) UNIQUE NOT NULL,
  
  -- Limits
  max_cpu_seconds INTEGER,
  max_ai_calls INTEGER,
  max_storage_mb INTEGER,
  max_projects INTEGER,
  max_deployments INTEGER,
  
  -- Pricing (per unit)
  price_per_cpu_second DECIMAL(10, 6),
  price_per_ai_call DECIMAL(10, 6),
  price_per_storage_mb DECIMAL(10, 6),
  
  -- Monthly base price
  base_price DECIMAL(10, 2) NOT NULL,
  
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Insert default plan quotas
INSERT INTO plan_quotas (plan_type, max_cpu_seconds, max_ai_calls, max_storage_mb, max_projects, max_deployments, base_price) VALUES
('free', 3600, 100, 500, 3, 5, 0.00),
('starter', 36000, 1000, 5000, 10, 50, 29.00),
('pro', 360000, 10000, 50000, 50, 500, 99.00),
('enterprise', NULL, NULL, NULL, NULL, NULL, 499.00); -- unlimited

-- Billing alerts
CREATE TABLE billing_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(50) NOT NULL, -- 'quota_warning', 'payment_failed', 'upgrade_suggestion'
  severity VARCHAR(20) NOT NULL, -- 'info', 'warning', 'critical'
  message TEXT NOT NULL,
  metadata JSONB DEFAULT '{}',
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);
```

---

## Implementation - Backend

### 1. Billing Orchestrator

```typescript
// backend/src/core/billing/billingOrchestrator.ts
import { EventEmitter } from 'events';
import { usageTracker } from './usageTracker';
import { pricingEngine } from './pricingEngine';
import { paymentManager } from './paymentManager';
import { invoiceGenerator } from './invoiceGenerator';
import { financeAnalytics } from './financeAnalytics';

interface BillingEvent {
  type: 'project_created' | 'build_started' | 'ai_call' | 'deployment' | 'file_upload';
  userId: string;
  projectId?: string;
  sessionId?: string;
  metadata: Record<string, any>;
  timestamp: Date;
}

class BillingOrchestrator extends EventEmitter {
  private isInitialized = false;

  async initialize() {
    if (this.isInitialized) return;

    // Listen to all system events
    this.setupEventListeners();

    // Start background jobs
    this.startBillingCycle();
    this.startQuotaMonitoring();
    this.startAnalytics();

    this.isInitialized = true;
    console.log('[Billing] Orchestrator initialized');
  }

  // Listen to system events
  private setupEventListeners() {
    // AI Engine events
    this.on('ai:call:start', this.handleAICall.bind(this));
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
  }

  // Handle AI call tracking
  private async handleAICall(event: BillingEvent) {
    const usage = {
      userId: event.userId,
      sessionId: event.sessionId,
      aiCalls: 1,
      tokensUsed: event.metadata.tokensUsed || 0,
    };

    await usageTracker.track(usage);

    // Check quota
    const quota = await this.checkQuota(event.userId, 'ai_calls');
    if (!quota.allowed) {
      await this.sendQuotaAlert(event.userId, 'ai_calls');
      throw new Error('AI call quota exceeded. Please upgrade your plan.');
    }
  }

  // Handle build tracking
  private async handleBuildStart(event: BillingEvent) {
    const startTime = Date.now();
    
    // Store start time for duration calculation
    await redis.set(`build:${event.sessionId}:start`, startTime);
  }

  private async handleBuildComplete(event: BillingEvent) {
    const startTime = await redis.get(`build:${event.sessionId}:start`);
    const endTime = Date.now();
    const cpuTime = (endTime - startTime) / 1000; // Convert to seconds

    const usage = {
      userId: event.userId,
      projectId: event.projectId,
      sessionId: event.sessionId,
      cpuTime,
      builds: 1,
      memoryMb: event.metadata.memoryMb || 0,
    };

    await usageTracker.track(usage);

    // Calculate cost in real-time
    const cost = await pricingEngine.calculateCost(event.userId, usage);
    
    // Update user's total usage
    await this.updateTotalUsage(event.userId, cost);

    // Check if payment threshold is reached
    await this.checkPaymentThreshold(event.userId);
  }

  // Check quota for user action
  private async checkQuota(userId: string, resource: string): Promise<{ allowed: boolean; remaining: number }> {
    const subscription = await db.subscription.findFirst({
      where: { userId, status: 'active' },
      include: { planQuotas: true },
    });

    if (!subscription) {
      return { allowed: false, remaining: 0 };
    }

    const usage = await usageTracker.getCurrentUsage(userId);
    const quota = subscription.planQuotas;

    switch (resource) {
      case 'ai_calls':
        const remaining = quota.maxAiCalls - usage.aiCalls;
        return { allowed: remaining > 0, remaining };
      
      case 'cpu_time':
        const cpuRemaining = quota.maxCpuSeconds - usage.cpuTime;
        return { allowed: cpuRemaining > 0, remaining: cpuRemaining };
      
      case 'storage':
        const storageRemaining = quota.maxStorageMb - usage.storageMb;
        return { allowed: storageRemaining > 0, remaining: storageRemaining };
      
      default:
        return { allowed: true, remaining: Infinity };
    }
  }

  // Send quota alert to user
  private async sendQuotaAlert(userId: string, resource: string) {
    const subscription = await db.subscription.findFirst({
      where: { userId, status: 'active' },
    });

    await db.billingAlert.create({
      data: {
        userId,
        type: 'quota_warning',
        severity: 'warning',
        message: `You've reached 100% of your ${resource} quota. Upgrade to continue.`,
        metadata: {
          resource,
          currentPlan: subscription.planType,
          suggestedPlan: this.suggestUpgrade(subscription.planType),
        },
      },
    });

    // Notify via WebSocket
    wsService.sendToUser(userId, 'billing:quota_exceeded', {
      resource,
      currentPlan: subscription.planType,
    });
  }

  // Suggest plan upgrade
  private suggestUpgrade(currentPlan: string): string {
    const plans = ['free', 'starter', 'pro', 'enterprise'];
    const currentIndex = plans.indexOf(currentPlan);
    return plans[currentIndex + 1] || 'enterprise';
  }

  // Check if payment threshold is reached
  private async checkPaymentThreshold(userId: string) {
    const unpaidAmount = await this.getUnpaidAmount(userId);
    const threshold = 100; // $100

    if (unpaidAmount >= threshold) {
      await this.triggerPayment(userId);
    }
  }

  // Trigger payment for accumulated usage
  private async triggerPayment(userId: string) {
    const subscription = await db.subscription.findFirst({
      where: { userId, status: 'active' },
      include: { user: true },
    });

    if (!subscription) return;

    // Generate invoice
    const invoice = await invoiceGenerator.generate(userId, {
      periodStart: subscription.currentPeriodStart,
      periodEnd: new Date(),
    });

    // Process payment via Stripe
    await paymentManager.processPayment(userId, invoice.total);

    // Mark invoice as paid
    await db.invoice.update({
      where: { id: invoice.id },
      data: { status: 'paid', paidAt: new Date() },
    });
  }

  // Background billing cycle (runs every hour)
  private startBillingCycle() {
    setInterval(async () => {
      console.log('[Billing] Running billing cycle...');
      
      // Get all active subscriptions
      const subscriptions = await db.subscription.findMany({
        where: { status: 'active' },
      });

      for (const subscription of subscriptions) {
        // Check if billing period ended
        if (new Date() >= subscription.currentPeriodEnd) {
          await this.processEndOfPeriod(subscription.userId);
        }
      }
    }, 3600000); // Every hour
  }

  // Process end of billing period
  private async processEndOfPeriod(userId: string) {
    // Generate final invoice for period
    const invoice = await invoiceGenerator.generate(userId);

    // Process payment
    await paymentManager.processPayment(userId, invoice.total);

    // Reset usage counters
    await usageTracker.reset(userId);

    // Update subscription period
    await db.subscription.update({
      where: { userId },
      data: {
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // +30 days
      },
    });
  }

  // Start quota monitoring
  private startQuotaMonitoring() {
    setInterval(async () => {
      const subscriptions = await db.subscription.findMany({
        where: { status: 'active' },
      });

      for (const subscription of subscriptions) {
        await this.monitorUserQuota(subscription.userId);
      }
    }, 60000); // Every minute
  }

  // Monitor user quota and send alerts
  private async monitorUserQuota(userId: string) {
    const quota = await this.checkQuota(userId, 'ai_calls');
    
    // Alert at 80% usage
    if (quota.remaining / quota.allowed <= 0.2 && quota.remaining > 0) {
      await this.sendQuotaAlert(userId, 'ai_calls');
    }
  }

  // Start financial analytics
  private startAnalytics() {
    setInterval(async () => {
      await financeAnalytics.analyze();
    }, 86400000); // Every 24 hours
  }

  // Get current unpaid amount
  private async getUnpaidAmount(userId: string): Promise<number> {
    const usage = await usageTracker.getCurrentUsage(userId);
    const cost = await pricingEngine.calculateCost(userId, usage);
    return cost;
  }

  // Update total usage for user
  private async updateTotalUsage(userId: string, cost: number) {
    // Implementation to update running total
  }
}

export const billingOrchestrator = new BillingOrchestrator();
```

### 2. Usage Tracker

```typescript
// backend/src/core/billing/usageTracker.ts
interface UsageData {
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
}

class UsageTracker {
  // Track usage event
  async track(usage: UsageData): Promise<void> {
    await db.billingUsage.create({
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
      },
    });

    // Also cache in Redis for fast access
    await this.updateCache(usage.userId, usage);
  }

  // Get current usage for billing period
  async getCurrentUsage(userId: string): Promise<UsageData> {
    const subscription = await db.subscription.findFirst({
      where: { userId, status: 'active' },
    });

    if (!subscription) {
      throw new Error('No active subscription found');
    }

    const usage = await db.billingUsage.aggregate({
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

  // Reset usage counters for new billing period
  async reset(userId: string): Promise<void> {
    // Usage data is preserved in DB for history
    // Only reset the cache
    await redis.del(`usage:${userId}`);
  }

  // Update Redis cache for fast access
  private async updateCache(userId: string, usage: UsageData) {
    const key = `usage:${userId}`;
    const current = await redis.hgetall(key);

    await redis.hmset(key, {
      cpuTime: (parseFloat(current.cpuTime || '0') + (usage.cpuTime || 0)).toString(),
      aiCalls: (parseInt(current.aiCalls || '0') + (usage.aiCalls || 0)).toString(),
      builds: (parseInt(current.builds || '0') + (usage.builds || 0)).toString(),
      deployments: (parseInt(current.deployments || '0') + (usage.deployments || 0)).toString(),
    });

    // Set expiry to end of billing period
    await redis.expire(key, 2592000); // 30 days
  }
}

export const usageTracker = new UsageTracker();
```

---

## Implementation - Frontend

### Billing Dashboard

```typescript
// frontend/src/pages/billing/BillingDashboard.tsx
import React, { useEffect, useState } from 'react';
import { 
  CreditCard, 
  TrendingUp, 
  AlertCircle, 
  Download,
  ArrowUpCircle 
} from 'lucide-react';
import UsageMetrics from './UsageMetrics';
import PlanSelector from './PlanSelector';
import InvoiceHistory from './InvoiceHistory';
import { useBillingStore } from '../../store/billingStore';
import { studioService } from '../../services/studioService';

const BillingDashboard: React.FC = () => {
  const {
    subscription,
    usage,
    quotas,
    alerts,
    loadSubscription,
    loadUsage,
    loadAlerts,
  } = useBillingStore();

  const [activeTab, setActiveTab] = useState<'usage' | 'plan' | 'invoices'>('usage');

  useEffect(() => {
    loadSubscription();
    loadUsage();
    loadAlerts();

    // Subscribe to real-time updates
    studioWS.on('billing:usage_update', (update) => {
      // Update usage in store
    });

    studioWS.on('billing:quota_exceeded', (alert) => {
      // Show quota exceeded alert
    });
  }, []);

  const getUsagePercentage = (resource: string) => {
    if (!usage || !quotas) return 0;
    
    switch (resource) {
      case 'ai_calls':
        return (usage.aiCalls / quotas.maxAiCalls) * 100;
      case 'cpu_time':
        return (usage.cpuTime / quotas.maxCpuSeconds) * 100;
      case 'storage':
        return (usage.storageMb / quotas.maxStorageMb) * 100;
      default:
        return 0;
    }
  };

  const renderUsageBar = (label: string, resource: string, unit: string) => {
    const percentage = getUsagePercentage(resource);
    const isWarning = percentage > 80;
    const isCritical = percentage > 95;

    return (
      <div className="usage-bar">
        <div className="usage-header">
          <span>{label}</span>
          <span className={isCritical ? 'text-red-500' : isWarning ? 'text-yellow-500' : ''}>
            {usage[resource]} / {quotas[resource]} {unit}
          </span>
        </div>
        <div className="progress-bar">
          <div 
            className={`progress-fill ${isCritical ? 'bg-red-500' : isWarning ? 'bg-yellow-500' : 'bg-blue-500'}`}
            style={{ width: `${percentage}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div className="billing-dashboard">
      {/* Header */}
      <div className="dashboard-header">
        <h1>💳 Billing & Usage</h1>
        <div className="header-actions">
          <button className="btn-secondary">
            <Download size={16} />
            Export Report
          </button>
          <button className="btn-primary">
            <ArrowUpCircle size={16} />
            Upgrade Plan
          </button>
        </div>
      </div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <div className="alerts-section">
          {alerts.map(alert => (
            <div key={alert.id} className={`alert alert-${alert.severity}`}>
              <AlertCircle size={20} />
              <span>{alert.message}</span>
              {alert.metadata.suggestedPlan && (
                <button className="btn-sm">
                  Upgrade to {alert.metadata.suggestedPlan}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Current Plan Card */}
      <div className="current-plan-card">
        <div className="plan-header">
          <div>
            <h3>{subscription.planType.toUpperCase()} Plan</h3>
            <p className="plan-price">
              ${subscription.basePrice}/month
            </p>
          </div>
          <button className="change-plan-btn">
            Change Plan
          </button>
        </div>

        {/* Usage Bars */}
        <div className="usage-section">
          <h4>Current Usage</h4>
          {renderUsageBar('AI Calls', 'ai_calls', 'calls')}
          {renderUsageBar('CPU Time', 'cpu_time', 'seconds')}
          {renderUsageBar('Storage', 'storage', 'MB')}
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs">
        <button 
          className={activeTab === 'usage' ? 'active' : ''}
          onClick={() => setActiveTab('usage')}
        >
          Usage Metrics
        </button>
        <button 
          className={activeTab === 'plan' ? 'active' : ''}
          onClick={() => setActiveTab('plan')}
        >
          Plan Details
        </button>
        <button 
          className={activeTab === 'invoices' ? 'active' : ''}
          onClick={() => setActiveTab('invoices')}
        >
          Invoices
        </button>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'usage' && <UsageMetrics />}
        {activeTab === 'plan' && <PlanSelector />}
        {activeTab === 'invoices' && <InvoiceHistory />}
      </div>
    </div>
  );
};

export default BillingDashboard;
```

---

## Integration Points

### 1. AI Engine Integration
```typescript
// When AI makes a call, track usage
await billingOrchestrator.emit('ai:call:start', {
  type: 'ai_call',
  userId: user.id,
  sessionId: session.id,
  metadata: {
    tokensUsed: completion.usage.total_tokens,
    model: 'gpt-4',
  },
  timestamp: new Date(),
});
```

### 2. Build System Integration
```typescript
// When build starts
await billingOrchestrator.emit('project:build:start', {
  type: 'build_started',
  userId: user.id,
  projectId: project.id,
  sessionId: build.id,
  metadata: {},
  timestamp: new Date(),
});

// When build completes
await billingOrchestrator.emit('project:build:complete', {
  type: 'build_started',
  userId: user.id,
  projectId: project.id,
  sessionId: build.id,
  metadata: {
    memoryMb: build.peakMemory,
    duration: build.duration,
  },
  timestamp: new Date(),
});
```

### 3. Studio UI Integration
```typescript
// Show usage in Studio header
<UsageBadge resource="ai_calls" />

// Block actions when quota exceeded
const handleAIRequest = async () => {
  try {
    const response = await aiService.generate(prompt);
  } catch (error) {
    if (error.code === 'QUOTA_EXCEEDED') {
      showUpgradeModal();
    }
  }
};
```

---

## Deliverables

### Backend
1. ✅ Billing orchestrator with event listeners
2. ✅ Usage tracker with real-time metering
3. ✅ Pricing engine with dynamic calculations
4. ✅ Payment manager (Stripe integration)
5. ✅ Invoice generator (PDF + email)
6. ✅ Billing security layer
7. ✅ Finance analytics service

### Frontend
1. ✅ Billing dashboard with usage metrics
2. ✅ Plan selector and upgrade flow
3. ✅ Payment method management
4. ✅ Invoice history and downloads
5. ✅ Real-time usage alerts
6. ✅ Quota warnings in Studio UI

### Database
1. ✅ Subscriptions table
2. ✅ Billing usage table
3. ✅ Payment methods table
4. ✅ Invoices table
5. ✅ Plan quotas table
6. ✅ Billing alerts table

---

## Testing Checklist

- [ ] Track AI call usage correctly
- [ ] Track build/deploy usage correctly
- [ ] Calculate costs accurately
- [ ] Enforce quota limits
- [ ] Send alerts at 80% usage
- [ ] Block actions when quota exceeded
- [ ] Process Stripe payments
- [ ] Generate PDF invoices
- [ ] Reset usage after billing period
- [ ] Handle payment failures gracefully

---

## Timeline

**Week 1**: Backend billing core (orchestrator, tracker, pricing)
**Week 2**: Stripe integration and payments
**Week 3**: Frontend billing dashboard
**Week 4**: Testing and production deployment

---

**Status**: Ready to implement after Phase 2 completion
**Priority**: HIGH - Core revenue system
