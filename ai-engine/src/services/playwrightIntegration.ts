/**
 * Playwright Integration Service
 * 
 * Integrates with PlaywrightConsoleCapture tool for frontend verification.
 * Captures console logs, performance metrics, network requests, and screenshots.
 * 
 * Capabilities:
 * - Verify frontend after builds
 * - Detect console errors automatically
 * - Capture performance metrics
 * - Monitor network requests
 * - Take screenshots for visual verification
 * - Calculate health scores
 * - Generate improvement recommendations
 * - Trigger auto-healing for fixable issues
 * 
 * @author Bonny (Axiom AI Architect)
 */

import {
  ConsoleLogEntry,
  PerformanceMetrics,
  NetworkRequest,
  Screenshot,
  FrontendVerificationResult,
  FrontendIssue,
  CaptureOptions,
  AutoHealingAction,
  VerificationSession,
} from '../types/frontendVerificationTypes';

/**
 * Mock Playwright integration (in production, this would call the actual tool)
 * The actual PlaywrightConsoleCapture tool would be called via the external tool interface
 */
export class PlaywrightIntegration {
  private sessions: Map<string, VerificationSession> = new Map();
  private onIssueDetected?: (issue: FrontendIssue) => void;
  private onHealingAction?: (action: AutoHealingAction) => void;

  /**
   * Set callback for issue detection
   */
  setIssueCallback(callback: (issue: FrontendIssue) => void): void {
    this.onIssueDetected = callback;
  }

  /**
   * Set callback for healing actions
   */
  setHealingCallback(callback: (action: AutoHealingAction) => void): void {
    this.onHealingAction = callback;
  }

  /**
   * Capture and verify frontend
   * 
   * In production, this would call the PlaywrightConsoleCapture tool:
   * await PlaywrightConsoleCapture(url, options)
   */
  async captureAndVerify(
    url: string,
    options: CaptureOptions = {}
  ): Promise<FrontendVerificationResult> {
    const startTime = Date.now();

    // Default options
    const opts: Required<CaptureOptions> = {
      timeout: options.timeout || 30000,
      waitForSelector: options.waitForSelector || 'body',
      captureDelay: options.captureDelay || 1000,
      captureLogs: options.captureLogs !== false,
      captureErrors: options.captureErrors !== false,
      captureWarnings: options.captureWarnings !== false,
      captureNetwork: options.captureNetwork !== false,
      capturePerformance: options.capturePerformance !== false,
      captureScreenshots: options.captureScreenshots || false,
      screenshotViewports: options.screenshotViewports || [{ width: 1920, height: 1080 }],
      screenshotFullPage: options.screenshotFullPage || false,
      blockResourceTypes: options.blockResourceTypes || [],
      slowNetwork: options.slowNetwork || false,
      performHealthCheck: options.performHealthCheck !== false,
      generateRecommendations: options.generateRecommendations !== false,
    };

    // In production, call actual PlaywrightConsoleCapture tool here
    // const rawData = await PlaywrightConsoleCapture(url, opts);
    
    // For now, simulate the capture
    const rawData = await this.simulateCapture(url, opts);

    // Process captured data
    const result = this.processCapture(rawData, url, startTime);

    // Analyze for issues
    result.issues = this.analyzeIssues(result);

    // Calculate health score
    result.healthScore = this.calculateHealthScore(result);

    // Generate recommendations
    if (opts.generateRecommendations) {
      result.recommendations = this.generateRecommendations(result);
    }

    // Trigger callbacks for detected issues
    if (this.onIssueDetected) {
      result.issues.forEach(issue => this.onIssueDetected!(issue));
    }

    return result;
  }

  /**
   * Verify multiple URLs in sequence
   */
  async verifyMultiple(
    urls: string[],
    options: CaptureOptions = {}
  ): Promise<Map<string, FrontendVerificationResult>> {
    const results = new Map<string, FrontendVerificationResult>();

    for (const url of urls) {
      try {
        const result = await this.captureAndVerify(url, options);
        results.set(url, result);
      } catch (error) {
        console.error(`Failed to verify ${url}:`, error);
      }
    }

    return results;
  }

  /**
   * Start a verification session
   */
  async startSession(
    projectId: string,
    url: string,
    options: CaptureOptions = {}
  ): Promise<VerificationSession> {
    const sessionId = `session-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;

    const session: VerificationSession = {
      sessionId,
      projectId,
      url,
      startedAt: new Date(),
      results: [],
      overallHealthScore: 0,
      totalIssues: 0,
      criticalIssues: 0,
      autoHealingActions: [],
    };

    this.sessions.set(sessionId, session);

    // Perform initial verification
    const result = await this.captureAndVerify(url, options);
    session.results.push(result);
    
    // Update session stats
    this.updateSessionStats(session);

    // Generate healing actions for fixable issues
    session.autoHealingActions = this.generateHealingActions(result.issues);

    return session;
  }

  /**
   * Get session by ID
   */
  getSession(sessionId: string): VerificationSession | null {
    return this.sessions.get(sessionId) || null;
  }

  /**
   * Re-verify in an existing session
   */
  async reverifySession(sessionId: string): Promise<FrontendVerificationResult> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      throw new Error(`Session not found: ${sessionId}`);
    }

    const result = await this.captureAndVerify(session.url);
    session.results.push(result);
    this.updateSessionStats(session);

    return result;
  }

  /**
   * Process captured raw data into structured result
   */
  private processCapture(
    rawData: any,
    url: string,
    startTime: number
  ): FrontendVerificationResult {
    return {
      success: true,
      url,
      capturedAt: new Date(),
      duration: Date.now() - startTime,
      consoleLogs: rawData.logs || [],
      consoleErrors: rawData.errors || [],
      consoleWarnings: rawData.warnings || [],
      performanceMetrics: rawData.performance || this.getDefaultPerformanceMetrics(),
      networkRequests: rawData.network || [],
      failedRequests: (rawData.network || []).filter((r: NetworkRequest) => r.failed),
      screenshots: rawData.screenshots || [],
      issues: [],
      recommendations: [],
      healthScore: 0,
    };
  }

  /**
   * Analyze captured data for issues
   */
  private analyzeIssues(result: FrontendVerificationResult): FrontendIssue[] {
    const issues: FrontendIssue[] = [];

    // Check console errors
    result.consoleErrors.forEach(error => {
      issues.push({
        severity: 'high',
        type: 'console_error',
        message: `Console error: ${error.message}`,
        details: error.stackTrace || error.message,
        location: error.location,
        suggestedFix: this.suggestFixForConsoleError(error),
        autoFixable: this.isAutoFixable(error),
      });
    });

    // Check failed network requests
    result.failedRequests.forEach(req => {
      issues.push({
        severity: req.resourceType === 'document' ? 'critical' : 'medium',
        type: 'network_failure',
        message: `Failed to load: ${req.url}`,
        details: `${req.method} ${req.url} - ${req.errorText || 'Unknown error'}`,
        suggestedFix: `Check if the resource exists and is accessible`,
        autoFixable: false,
      });
    });

    // Check performance issues
    const perf = result.performanceMetrics;
    if (perf.loadComplete > 3000) {
      issues.push({
        severity: perf.loadComplete > 5000 ? 'high' : 'medium',
        type: 'performance',
        message: `Slow page load: ${perf.loadComplete}ms`,
        details: `Page took ${(perf.loadComplete / 1000).toFixed(2)}s to load`,
        suggestedFix: 'Optimize bundle size, enable code splitting, lazy load images',
        autoFixable: false,
      });
    }

    if (perf.resourceSizes.javascript > 1000000) {
      issues.push({
        severity: 'medium',
        type: 'performance',
        message: `Large JavaScript bundle: ${(perf.resourceSizes.javascript / 1024).toFixed(0)}KB`,
        details: 'JavaScript bundle size exceeds 1MB',
        suggestedFix: 'Enable tree shaking, code splitting, and compression',
        autoFixable: false,
      });
    }

    return issues;
  }

  /**
   * Calculate health score (0-100)
   */
  private calculateHealthScore(result: FrontendVerificationResult): number {
    let score = 100;

    // Deduct points for console errors
    score -= result.consoleErrors.length * 10;

    // Deduct points for console warnings
    score -= result.consoleWarnings.length * 2;

    // Deduct points for failed requests
    score -= result.failedRequests.length * 5;

    // Deduct points for slow performance
    const loadTime = result.performanceMetrics.loadComplete;
    if (loadTime > 3000) {
      score -= Math.min(20, (loadTime - 3000) / 100);
    }

    // Deduct points for large bundles
    const jsSize = result.performanceMetrics.resourceSizes.javascript;
    if (jsSize > 500000) {
      score -= Math.min(10, (jsSize - 500000) / 100000);
    }

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  /**
   * Generate improvement recommendations
   */
  private generateRecommendations(result: FrontendVerificationResult): string[] {
    const recommendations: string[] = [];

    // Console errors
    if (result.consoleErrors.length > 0) {
      recommendations.push(
        `Fix ${result.consoleErrors.length} console error(s) to improve stability`
      );
    }

    // Performance
    const perf = result.performanceMetrics;
    if (perf.loadComplete > 3000) {
      recommendations.push('Optimize page load time (target: <3s)');
    }

    if (perf.resourceSizes.javascript > 500000) {
      recommendations.push('Reduce JavaScript bundle size (target: <500KB)');
    }

    if (perf.resourceSizes.images > 1000000) {
      recommendations.push('Optimize images (use WebP, lazy loading)');
    }

    // Network
    if (result.failedRequests.length > 0) {
      recommendations.push(`Fix ${result.failedRequests.length} failed network request(s)`);
    }

    // General
    if (result.healthScore < 80) {
      recommendations.push('Run detailed performance audit');
    }

    return recommendations;
  }

  /**
   * Generate auto-healing actions for fixable issues
   */
  private generateHealingActions(issues: FrontendIssue[]): AutoHealingAction[] {
    const actions: AutoHealingAction[] = [];

    issues.forEach((issue, index) => {
      if (issue.autoFixable) {
        actions.push({
          issueId: `issue-${index}`,
          action: this.determineHealingAction(issue),
          description: issue.suggestedFix || 'Auto-fix available',
          estimatedTime: this.estimateFixTime(issue),
          risk: this.assessFixRisk(issue),
          automated: true,
        });
      }
    });

    return actions;
  }

  /**
   * Suggest fix for console error
   */
  private suggestFixForConsoleError(error: ConsoleLogEntry): string {
    const msg = error.message.toLowerCase();

    if (msg.includes('undefined')) {
      return 'Add null/undefined checks or use optional chaining (?.)';
    }
    if (msg.includes('not a function')) {
      return 'Verify function exists and is properly imported';
    }
    if (msg.includes('cannot read property')) {
      return 'Add null/undefined checks before accessing property';
    }
    if (msg.includes('network')) {
      return 'Add error handling for network requests';
    }

    return 'Review error and add appropriate error handling';
  }

  /**
   * Check if error is auto-fixable
   */
  private isAutoFixable(error: ConsoleLogEntry): boolean {
    const msg = error.message.toLowerCase();
    
    // Simple syntax errors or missing checks are auto-fixable
    return msg.includes('undefined') || 
           msg.includes('cannot read property') ||
           msg.includes('not a function');
  }

  /**
   * Determine healing action type
   */
  private determineHealingAction(issue: FrontendIssue): AutoHealingAction['action'] {
    if (issue.type === 'console_error') {
      return 'add_error_handler';
    }
    if (issue.type === 'performance') {
      return 'optimize_resource';
    }
    if (issue.type === 'network_failure') {
      return 'fix_code';
    }
    return 'manual_intervention';
  }

  /**
   * Estimate fix time in minutes
   */
  private estimateFixTime(issue: FrontendIssue): number {
    switch (issue.severity) {
      case 'critical': return 30;
      case 'high': return 20;
      case 'medium': return 10;
      case 'low': return 5;
    }
  }

  /**
   * Assess risk of automated fix
   */
  private assessFixRisk(issue: FrontendIssue): 'low' | 'medium' | 'high' {
    if (issue.type === 'console_error') {
      return 'low'; // Adding error handlers is low risk
    }
    if (issue.type === 'performance') {
      return 'medium'; // Performance optimizations need testing
    }
    return 'high'; // Network and other issues are higher risk
  }

  /**
   * Update session statistics
   */
  private updateSessionStats(session: VerificationSession): void {
    if (session.results.length === 0) {
      return;
    }

    const latestResult = session.results[session.results.length - 1];
    session.overallHealthScore = latestResult.healthScore;
    session.totalIssues = latestResult.issues.length;
    session.criticalIssues = latestResult.issues.filter(i => i.severity === 'critical').length;
    session.completedAt = new Date();
  }

  /**
   * Get default performance metrics
   */
  private getDefaultPerformanceMetrics(): PerformanceMetrics {
    return {
      domContentLoaded: 0,
      loadComplete: 0,
      totalResources: 0,
      failedResources: 0,
      resourceSizes: {
        total: 0,
        javascript: 0,
        css: 0,
        images: 0,
        fonts: 0,
        other: 0,
      },
    };
  }

  /**
   * Simulate capture (mock for testing)
   * In production, this would be replaced by actual PlaywrightConsoleCapture call
   */
  private async simulateCapture(url: string, options: Required<CaptureOptions>): Promise<any> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    return {
      logs: [
        {
          type: 'log',
          message: 'Application started',
          timestamp: new Date(),
        },
      ],
      errors: [],
      warnings: [],
      performance: {
        domContentLoaded: 500,
        loadComplete: 1200,
        totalResources: 25,
        failedResources: 0,
        resourceSizes: {
          total: 800000,
          javascript: 400000,
          css: 100000,
          images: 250000,
          fonts: 50000,
          other: 0,
        },
      },
      network: [
        {
          url: `${url}/main.js`,
          method: 'GET',
          status: 200,
          duration: 150,
          size: 400000,
          resourceType: 'script',
          failed: false,
        },
      ],
      screenshots: [],
    };
  }

  /**
   * Clear all sessions
   */
  clear(): void {
    this.sessions.clear();
  }
}
