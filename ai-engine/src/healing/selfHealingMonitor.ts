import { logger } from '@axiom/shared-layer/observability/logger';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../memory/MemoryService';
import { HealingOrchestrator } from './healingOrchestrator';

/**
 * Health Metric
 */
export interface HealthMetric {
  timestamp: Date;
  projectId: string;
  metrics: {
    errorRate: number;
    testPassRate: number;
    performanceScore: number;
    securityScore: number;
    availabilityPercent: number;
  };
  alerts: HealthAlert[];
}

/**
 * Health Alert
 */
export interface HealthAlert {
  severity: 'critical' | 'high' | 'medium' | 'low';
  type: string;
  message: string;
  timestamp: Date;
  autoHealing: boolean;
}

/**
 * Healing Trend
 */
export interface HealingTrend {
  period: '1h' | '24h' | '7d' | '30d';
  totalIssues: number;
  autoFixed: number;
  manualFixed: number;
  unresolved: number;
  meanTimeToFix: number;
  selfHealingRate: number;
}

/**
 * SelfHealingMonitor
 * 
 * Continuously monitors system health and triggers self-healing automatically.
 * Tracks healing effectiveness and provides insights.
 */
export class SelfHealingMonitor {
  private monitoringInterval: NodeJS.Timeout | null = null;
  private healthHistory: HealthMetric[] = [];

  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private healingOrchestrator: HealingOrchestrator
  ) {
    logger.info('SelfHealingMonitor initialized');
  }

  /**
   * Start continuous monitoring
   */
  start(intervalMs: number = 60000): void {
    if (this.monitoringInterval) {
      logger.warn('Monitor already running');
      return;
    }

    logger.info('Starting self-healing monitor', { intervalMs });

    this.monitoringInterval = setInterval(async () => {
      await this.checkHealth();
    }, intervalMs);
  }

  /**
   * Stop monitoring
   */
  stop(): void {
    if (this.monitoringInterval) {
      clearInterval(this.monitoringInterval);
      this.monitoringInterval = null;
      logger.info('Self-healing monitor stopped');
    }
  }

  /**
   * Check system health
   */
  private async checkHealth(): Promise<void> {
    try {
      // Get all active projects
      const projects = await this.getActiveProjects();

      for (const project of projects) {
        const healthMetric = await this.collectHealthMetrics(project.id);
        this.healthHistory.push(healthMetric);

        // Analyze alerts
        for (const alert of healthMetric.alerts) {
          if (alert.autoHealing && alert.severity in ['critical', 'high']) {
            await this.triggerAutoHealing(project.id, alert);
          }
        }

        // Cleanup old history (keep last 1000)
        if (this.healthHistory.length > 1000) {
          this.healthHistory = this.healthHistory.slice(-1000);
        }
      }
    } catch (error: any) {
      logger.error('Health check failed', { error: error.message });
    }
  }

  /**
   * Collect health metrics
   */
  private async collectHealthMetrics(projectId: string): Promise<HealthMetric> {
    const alerts: HealthAlert[] = [];

    // In real implementation, would collect from:
    // - Error tracking systems
    // - Test results
    // - Performance monitoring
    // - Security scans
    // - Uptime monitoring

    return {
      timestamp: new Date(),
      projectId,
      metrics: {
        errorRate: 0,
        testPassRate: 100,
        performanceScore: 95,
        securityScore: 90,
        availabilityPercent: 99.9,
      },
      alerts,
    };
  }

  /**
   * Trigger auto-healing
   */
  private async triggerAutoHealing(projectId: string, alert: HealthAlert): Promise<void> {
    logger.info('Triggering auto-healing', {
      projectId,
      alert: alert.type,
      severity: alert.severity,
    });

    try {
      await this.healingOrchestrator.reportIssue(projectId, {
        type: alert.type as any,
        priority: alert.severity as any,
        title: alert.message,
        description: `Auto-detected by monitoring: ${alert.message}`,
        location: { file: 'auto-detected' },
        context: { alert },
      });
    } catch (error: any) {
      logger.error('Auto-healing trigger failed', {
        projectId,
        error: error.message,
      });
    }
  }

  /**
   * Get healing trends
   */
  async getTrends(projectId: string, period: HealingTrend['period']): Promise<HealingTrend> {
    // In real implementation, would aggregate from database
    return {
      period,
      totalIssues: 0,
      autoFixed: 0,
      manualFixed: 0,
      unresolved: 0,
      meanTimeToFix: 0,
      selfHealingRate: 0,
    };
  }

  /**
   * Get current health status
   */
  async getHealthStatus(projectId: string): Promise<HealthMetric | null> {
    const recent = this.healthHistory
      .filter((h) => h.projectId === projectId)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    return recent[0] || null;
  }

  /**
   * Get active projects
   */
  private async getActiveProjects(): Promise<Array<{ id: string }>> {
    // In real implementation, would query database
    return [];
  }
}
