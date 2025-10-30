/**
 * Build Monitoring Service
 * Real-time build status tracking, progress visualization, and bottleneck detection
 */

import type {
  BuildInfo,
  BuildStatus,
  BuildPhase,
  BuildStep,
  BuildMetrics,
  Bottleneck,
  BuildProgressUpdate,
  BuildMonitoringOptions,
  BuildHistoryEntry,
  BuildStatistics,
  BuildPerformanceAnalysis,
  BuildConfiguration,
  BuildResult,
  BuildEvent,
  BuildOptimization,
  BuildVisualization,
  TimelineData,
  PhaseBreakdownData
} from '../types/buildMonitoringTypes.js';

export class BuildMonitoringService {
  private builds: Map<string, BuildInfo> = new Map();
  private buildHistory: BuildHistoryEntry[] = [];
  private subscribers: Map<string, Set<(update: BuildProgressUpdate) => void>> = new Map();
  private events: Map<string, BuildEvent[]> = new Map();

  /**
   * Start monitoring a new build
   */
  startBuild(config: BuildConfiguration): BuildInfo {
    const buildInfo: BuildInfo = {
      buildId: config.buildId,
      projectName: config.projectPath.split('/').pop() || 'unknown',
      startTime: new Date(),
      status: 'initializing',
      overallProgress: 0,
      phases: this.initializePhases(),
      metrics: this.initializeMetrics(),
      bottlenecks: [],
      warnings: [],
      errors: []
    };

    this.builds.set(config.buildId, buildInfo);
    this.events.set(config.buildId, []);
    
    this.logEvent(config.buildId, {
      buildId: config.buildId,
      timestamp: new Date(),
      type: 'start',
      message: 'Build started'
    });

    return buildInfo;
  }

  /**
   * Update build progress
   */
  updateProgress(buildId: string, update: Partial<BuildProgressUpdate>): void {
    const build = this.builds.get(buildId);
    if (!build) return;

    const progressUpdate: BuildProgressUpdate = {
      buildId,
      timestamp: new Date(),
      phase: update.phase || build.currentPhase || '',
      step: update.step,
      progress: update.progress || build.overallProgress,
      message: update.message || '',
      status: update.status || build.status
    };

    // Update build info
    if (update.progress !== undefined) {
      build.overallProgress = update.progress;
    }
    if (update.status) {
      build.status = update.status;
    }
    if (update.phase) {
      build.currentPhase = update.phase;
    }

    // Update phase
    if (update.phase) {
      const phase = build.phases.find(p => p.name === update.phase);
      if (phase) {
        if (update.status && update.status !== 'pending') {
          phase.status = update.status;
          if (!phase.startTime) {
            phase.startTime = new Date();
          }
        }
        if (update.progress !== undefined) {
          phase.progress = update.progress;
        }
      }
    }

    // Log event
    this.logEvent(buildId, {
      buildId,
      timestamp: new Date(),
      type: 'progress',
      phase: update.phase,
      step: update.step,
      message: update.message || 'Progress update'
    });

    // Notify subscribers
    this.notifySubscribers(buildId, progressUpdate);
  }

  /**
   * Complete a build phase
   */
  completePhase(buildId: string, phaseName: string, success: boolean): void {
    const build = this.builds.get(buildId);
    if (!build) return;

    const phase = build.phases.find(p => p.name === phaseName);
    if (!phase) return;

    phase.status = success ? 'completed' : 'failed';
    phase.endTime = new Date();
    if (phase.startTime) {
      phase.duration = phase.endTime.getTime() - phase.startTime.getTime();
    }
    phase.progress = 100;

    this.logEvent(buildId, {
      buildId,
      timestamp: new Date(),
      type: 'phase_end',
      phase: phaseName,
      message: `Phase ${phaseName} ${success ? 'completed' : 'failed'}`
    });

    // Calculate overall progress
    const completedPhases = build.phases.filter(p => p.status === 'completed').length;
    build.overallProgress = Math.round((completedPhases / build.phases.length) * 100);

    // Check if build is complete
    if (completedPhases === build.phases.length) {
      this.completeBuild(buildId, true);
    } else if (!success) {
      this.completeBuild(buildId, false);
    }
  }

  /**
   * Complete entire build
   */
  completeBuild(buildId: string, success: boolean): void {
    const build = this.builds.get(buildId);
    if (!build) return;

    build.status = success ? 'completed' : 'failed';
    build.endTime = new Date();
    build.overallProgress = 100;

    // Calculate metrics
    build.metrics = this.calculateMetrics(build);

    // Detect bottlenecks
    build.bottlenecks = this.detectBottlenecks(build);

    // Add to history
    this.buildHistory.push({
      buildId,
      timestamp: build.startTime,
      status: build.status,
      duration: build.endTime.getTime() - build.startTime.getTime(),
      branch: build.branch,
      commit: build.commit,
      triggeredBy: build.triggeredBy,
      success
    });

    this.logEvent(buildId, {
      buildId,
      timestamp: new Date(),
      type: 'complete',
      message: `Build ${success ? 'completed successfully' : 'failed'}`
    });

    // Notify subscribers
    this.notifySubscribers(buildId, {
      buildId,
      timestamp: new Date(),
      phase: 'complete',
      progress: 100,
      message: success ? 'Build completed' : 'Build failed',
      status: build.status
    });
  }

  /**
   * Get current build status
   */
  async getCurrentStatus(buildId: string): Promise<BuildInfo | null> {
    return this.builds.get(buildId) || null;
  }

  /**
   * Get build history
   */
  async getHistory(limit: number = 10): Promise<BuildHistoryEntry[]> {
    return this.buildHistory
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, limit);
  }

  /**
   * Get build statistics
   */
  async getStatistics(): Promise<BuildStatistics> {
    const totalBuilds = this.buildHistory.length;
    const successfulBuilds = this.buildHistory.filter(b => b.success).length;
    const failedBuilds = totalBuilds - successfulBuilds;
    const successRate = totalBuilds > 0 ? (successfulBuilds / totalBuilds) * 100 : 0;

    const durations = this.buildHistory.map(b => b.duration);
    const averageDuration = durations.length > 0
      ? durations.reduce((sum, d) => sum + d, 0) / durations.length
      : 0;
    const fastestBuild = durations.length > 0 ? Math.min(...durations) : 0;
    const slowestBuild = durations.length > 0 ? Math.max(...durations) : 0;

    // Analyze common failures
    const failureMap = new Map<string, number>();
    for (const build of this.buildHistory.filter(b => !b.success)) {
      const buildInfo = this.builds.get(build.buildId);
      if (buildInfo && buildInfo.errors.length > 0) {
        const error = buildInfo.errors[0];
        failureMap.set(error, (failureMap.get(error) || 0) + 1);
      }
    }

    const commonFailures = Array.from(failureMap.entries())
      .map(([error, count]) => ({
        error,
        count,
        percentage: (count / failedBuilds) * 100
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalBuilds,
      successfulBuilds,
      failedBuilds,
      successRate,
      averageDuration,
      fastestBuild,
      slowestBuild,
      commonFailures,
      trendData: this.buildHistory.slice(-20).map(b => ({
        date: b.timestamp,
        duration: b.duration,
        success: b.success
      }))
    };
  }

  /**
   * Analyze build performance
   */
  async analyzePerformance(buildId: string): Promise<BuildPerformanceAnalysis | null> {
    const build = this.builds.get(buildId);
    if (!build || !build.endTime) return null;

    const stats = await this.getStatistics();
    const duration = build.endTime.getTime() - build.startTime.getTime();

    // Calculate phase scores
    const phaseScores: Record<string, any> = {};
    for (const phase of build.phases) {
      if (phase.duration) {
        const expectedDuration = this.getExpectedPhaseDuration(phase.name, stats);
        const efficiency = expectedDuration > 0
          ? Math.max(0, Math.min(100, (expectedDuration / phase.duration) * 100))
          : 100;
        
        phaseScores[phase.name] = {
          score: Math.round(efficiency),
          duration: phase.duration,
          expectedDuration,
          efficiency
        };
      }
    }

    // Calculate overall score
    const phaseScoreValues = Object.values(phaseScores).map((p: any) => p.score);
    const overallScore = phaseScoreValues.length > 0
      ? Math.round(phaseScoreValues.reduce((sum, s) => sum + s, 0) / phaseScoreValues.length)
      : 0;

    // Generate recommendations
    const recommendations = this.generateOptimizationRecommendations(build, stats);

    // Compare with average
    const deltaFromAverage = duration - stats.averageDuration;
    const fasterThanAverage = deltaFromAverage < 0;
    const sortedDurations = this.buildHistory.map(b => b.duration).sort((a, b) => a - b);
    const percentile = sortedDurations.length > 0
      ? (sortedDurations.filter(d => d <= duration).length / sortedDurations.length) * 100
      : 50;

    return {
      buildId,
      overallScore,
      phaseScores,
      bottlenecks: build.bottlenecks,
      recommendations,
      comparison: {
        fasterThanAverage,
        percentile: Math.round(percentile),
        deltaFromAverage
      }
    };
  }

  /**
   * Generate visualization data
   */
  async generateVisualization(buildId: string): Promise<BuildVisualization | null> {
    const build = this.builds.get(buildId);
    if (!build) return null;

    return {
      buildId,
      timeline: this.generateTimelineData(build),
      resourceUsage: {
        timestamps: [],
        memoryUsage: [],
        cpuUsage: [],
        diskUsage: []
      },
      phaseBreakdown: this.generatePhaseBreakdown(build),
      bottleneckChart: {
        bottlenecks: build.bottlenecks.slice(0, 5).map(b => ({
          name: b.step,
          duration: b.duration,
          percentage: b.percentage,
          severity: b.severity
        }))
      }
    };
  }

  /**
   * Subscribe to build updates
   */
  subscribe(buildId: string, callback: (update: BuildProgressUpdate) => void): void {
    if (!this.subscribers.has(buildId)) {
      this.subscribers.set(buildId, new Set());
    }
    this.subscribers.get(buildId)!.add(callback);
  }

  /**
   * Unsubscribe from build updates
   */
  unsubscribe(buildId: string, callback?: (update: BuildProgressUpdate) => void): void {
    if (!callback) {
      this.subscribers.delete(buildId);
    } else {
      const subs = this.subscribers.get(buildId);
      if (subs) {
        subs.delete(callback);
      }
    }
  }

  // === Helper Methods ===

  private initializePhases(): BuildPhase[] {
    return [
      {
        id: 'install',
        name: 'install',
        status: 'pending',
        progress: 0,
        steps: [],
        logs: []
      },
      {
        id: 'build',
        name: 'build',
        status: 'pending',
        progress: 0,
        steps: [],
        logs: []
      },
      {
        id: 'test',
        name: 'test',
        status: 'pending',
        progress: 0,
        steps: [],
        logs: []
      },
      {
        id: 'deploy',
        name: 'deploy',
        status: 'pending',
        progress: 0,
        steps: [],
        logs: []
      }
    ];
  }

  private initializeMetrics(): BuildMetrics {
    return {
      cacheHitRate: 0,
      successRate: 0
    };
  }

  private calculateMetrics(build: BuildInfo): BuildMetrics {
    const metrics: BuildMetrics = {
      totalDuration: 0,
      installDuration: 0,
      buildDuration: 0,
      testDuration: 0,
      deployDuration: 0,
      cacheHitRate: 0,
      successRate: 0
    };

    if (build.endTime) {
      metrics.totalDuration = build.endTime.getTime() - build.startTime.getTime();
    }

    for (const phase of build.phases) {
      if (phase.duration) {
        switch (phase.name) {
          case 'install':
            metrics.installDuration = phase.duration;
            break;
          case 'build':
            metrics.buildDuration = phase.duration;
            break;
          case 'test':
            metrics.testDuration = phase.duration;
            break;
          case 'deploy':
            metrics.deployDuration = phase.duration;
            break;
        }
      }
    }

    return metrics;
  }

  private detectBottlenecks(build: BuildInfo): Bottleneck[] {
    const bottlenecks: Bottleneck[] = [];
    const totalDuration = build.metrics.totalDuration || 0;

    if (totalDuration === 0) return bottlenecks;

    // Check each phase
    for (const phase of build.phases) {
      if (phase.duration) {
        const percentage = (phase.duration / totalDuration) * 100;
        
        // If phase takes more than 40% of total time, it's a bottleneck
        if (percentage > 40) {
          bottlenecks.push({
            type: this.getBottleneckType(phase.name),
            phase: phase.name,
            step: phase.name,
            duration: phase.duration,
            percentage,
            severity: percentage > 60 ? 'critical' : percentage > 50 ? 'high' : 'medium',
            description: `${phase.name} phase takes ${percentage.toFixed(1)}% of total build time`,
            recommendations: this.getBottleneckRecommendations(phase.name),
            estimatedImprovement: this.estimateImprovement(phase.name)
          });
        }
      }
    }

    return bottlenecks.sort((a, b) => b.percentage - a.percentage);
  }

  private getBottleneckType(phaseName: string): Bottleneck['type'] {
    switch (phaseName) {
      case 'install': return 'dependency-install';
      case 'build': return 'bundling';
      case 'test': return 'testing';
      case 'deploy': return 'deployment';
      default: return 'other';
    }
  }

  private getBottleneckRecommendations(phaseName: string): string[] {
    switch (phaseName) {
      case 'install':
        return [
          'Enable dependency caching',
          'Use npm ci instead of npm install',
          'Consider using pnpm for faster installs',
          'Audit and remove unused dependencies'
        ];
      case 'build':
        return [
          'Enable webpack/vite caching',
          'Use esbuild for faster builds',
          'Reduce bundle size',
          'Enable parallel compilation'
        ];
      case 'test':
        return [
          'Run tests in parallel',
          'Use test sharding',
          'Skip unnecessary tests in CI',
          'Optimize slow tests'
        ];
      case 'deploy':
        return [
          'Optimize deployment process',
          'Use incremental deployments',
          'Enable CDN caching',
          'Parallelize deployment tasks'
        ];
      default:
        return ['Analyze and optimize this phase'];
    }
  }

  private estimateImprovement(phaseName: string): string {
    switch (phaseName) {
      case 'install': return '50% faster with caching';
      case 'build': return '30% faster with optimization';
      case 'test': return '40% faster with parallelization';
      case 'deploy': return '25% faster with optimization';
      default: return '20% faster with optimization';
    }
  }

  private getExpectedPhaseDuration(phaseName: string, stats: BuildStatistics): number {
    // Rough heuristics - in production would use historical data
    const avgTotal = stats.averageDuration;
    switch (phaseName) {
      case 'install': return avgTotal * 0.3;
      case 'build': return avgTotal * 0.4;
      case 'test': return avgTotal * 0.2;
      case 'deploy': return avgTotal * 0.1;
      default: return avgTotal * 0.25;
    }
  }

  private generateOptimizationRecommendations(
    build: BuildInfo,
    stats: BuildStatistics
  ): Array<{
    category: string;
    priority: 'high' | 'medium' | 'low';
    description: string;
    expectedImpact: string;
    implementation: string;
  }> {
    const recommendations: Array<any> = [];

    // Check install duration
    if (build.metrics.installDuration && build.metrics.installDuration > 60000) {
      recommendations.push({
        category: 'Dependencies',
        priority: 'high',
        description: 'Dependency installation is slow',
        expectedImpact: 'Reduce install time by 50%',
        implementation: 'Enable caching and use npm ci'
      });
    }

    // Check build duration
    if (build.metrics.buildDuration && build.metrics.buildDuration > 120000) {
      recommendations.push({
        category: 'Build',
        priority: 'high',
        description: 'Build process is slow',
        expectedImpact: 'Reduce build time by 30%',
        implementation: 'Enable webpack caching and use esbuild'
      });
    }

    // Check test duration
    if (build.metrics.testDuration && build.metrics.testDuration > 60000) {
      recommendations.push({
        category: 'Testing',
        priority: 'medium',
        description: 'Test execution is slow',
        expectedImpact: 'Reduce test time by 40%',
        implementation: 'Run tests in parallel with --maxWorkers'
      });
    }

    return recommendations;
  }

  private generateTimelineData(build: BuildInfo): TimelineData {
    const phases = build.phases
      .filter(p => p.startTime && p.endTime)
      .map(p => ({
        name: p.name,
        start: p.startTime!.getTime() - build.startTime.getTime(),
        end: p.endTime!.getTime() - build.startTime.getTime(),
        duration: p.duration || 0,
        status: p.status
      }));

    const totalDuration = build.endTime
      ? build.endTime.getTime() - build.startTime.getTime()
      : 0;

    return {
      phases,
      totalDuration
    };
  }

  private generatePhaseBreakdown(build: BuildInfo): PhaseBreakdownData {
    const totalDuration = build.metrics.totalDuration || 0;
    
    return {
      phases: build.phases
        .filter(p => p.duration)
        .map(p => ({
          name: p.name,
          duration: p.duration!,
          percentage: totalDuration > 0 ? (p.duration! / totalDuration) * 100 : 0,
          status: p.status
        }))
    };
  }

  private notifySubscribers(buildId: string, update: BuildProgressUpdate): void {
    const subs = this.subscribers.get(buildId);
    if (subs) {
      subs.forEach(callback => {
        try {
          callback(update);
        } catch (error) {
          // Ignore callback errors
        }
      });
    }
  }

  private logEvent(buildId: string, event: BuildEvent): void {
    const events = this.events.get(buildId);
    if (events) {
      events.push(event);
    }
  }
}
