/**
 * Post-Deployment Verification Service
 * 
 * Provides comprehensive post-deployment verification including health checks,
 * API testing, frontend verification, and performance monitoring.
 */

import {
  IPostDeploymentService,
  HealthCheckConfig,
  HealthCheckResult,
  HealthCheckSummary,
  HealthStatus,
  APIEndpoint,
  APITestResult,
  APITestSuite,
  APITestReport,
  FrontendCheckConfig,
  FrontendCheckResult,
  FrontendIssue,
  PerformanceMetrics,
  PerformanceBaseline,
  PerformanceComparison,
  PerformanceRegression,
  DeploymentVerificationConfig,
  DeploymentVerificationResult,
  DeploymentIssue,
  VerificationStatus,
  CheckSeverity,
  TimingBreakdown
} from '../types/postDeploymentTypes';

export class PostDeploymentService implements IPostDeploymentService {
  private verificationHistory: Map<string, DeploymentVerificationResult[]> = new Map();
  private performanceBaselines: Map<string, PerformanceBaseline> = new Map();

  // ============================================================================
  // Health Check Methods
  // ============================================================================

  async performHealthCheck(config: HealthCheckConfig): Promise<HealthCheckResult> {
    const checkId = this.generateId('health');
    const startTime = Date.now();

    try {
      const response = await this.makeHttpRequest(config);
      const responseTime = Date.now() - startTime;

      const status = this.determineHealthStatus(
        response.statusCode,
        responseTime,
        config.expectedStatus,
        config.expectedBody,
        response.body
      );

      return {
        checkId,
        url: config.url,
        status,
        responseTime,
        statusCode: response.statusCode,
        timestamp: new Date(),
        details: {
          headers: response.headers,
          body: response.body?.substring(0, 500), // First 500 chars
          ...response.timing
        }
      };
    } catch (error) {
      return {
        checkId,
        url: config.url,
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        timestamp: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async performHealthChecks(configs: HealthCheckConfig[]): Promise<HealthCheckSummary> {
    const results = await Promise.all(
      configs.map(config => this.performHealthCheck(config))
    );

    const summary: HealthCheckSummary = {
      totalChecks: results.length,
      healthy: results.filter(r => r.status === 'healthy').length,
      degraded: results.filter(r => r.status === 'degraded').length,
      unhealthy: results.filter(r => r.status === 'unhealthy').length,
      averageResponseTime: this.calculateAverage(results.map(r => r.responseTime))
    };

    // Find slowest endpoint
    const slowest = results.reduce((prev, current) => 
      current.responseTime > prev.responseTime ? current : prev
    );
    summary.slowestEndpoint = {
      url: slowest.url,
      responseTime: slowest.responseTime
    };

    return summary;
  }

  // ============================================================================
  // API Testing Methods
  // ============================================================================

  async testAPIEndpoint(baseUrl: string, endpoint: APIEndpoint): Promise<APITestResult> {
    const testId = this.generateId('api-test');
    const startTime = Date.now();

    const url = this.buildUrl(baseUrl, endpoint.path, endpoint.queryParams);
    const config: HealthCheckConfig = {
      url,
      method: endpoint.method,
      headers: endpoint.headers,
      timeout: endpoint.timeout || 10000,
      expectedStatus: endpoint.expectedStatus
    };

    try {
      const response = await this.makeHttpRequest(config, endpoint.body);
      const responseTime = Date.now() - startTime;

      // Validate response
      const validationErrors: string[] = [];
      if (endpoint.expectedResponse) {
        const errors = this.validateResponse(response.body, endpoint.expectedResponse);
        validationErrors.push(...errors);
      }

      const status: VerificationStatus = 
        response.statusCode === endpoint.expectedStatus && validationErrors.length === 0
          ? 'passed'
          : validationErrors.length > 0
          ? 'warning'
          : 'failed';

      return {
        testId,
        endpoint,
        status,
        responseTime,
        statusCode: response.statusCode,
        timestamp: new Date(),
        validationErrors: validationErrors.length > 0 ? validationErrors : undefined,
        response: {
          headers: response.headers,
          body: response.body,
          size: JSON.stringify(response.body).length
        }
      };
    } catch (error) {
      return {
        testId,
        endpoint,
        status: 'failed',
        responseTime: Date.now() - startTime,
        timestamp: new Date(),
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  async runAPITestSuite(suite: APITestSuite): Promise<APITestReport> {
    const startTime = Date.now();
    
    // Run all endpoint tests
    const results = await Promise.all(
      suite.endpoints.map(endpoint => {
        // Merge global headers with endpoint-specific headers
        const mergedEndpoint = {
          ...endpoint,
          headers: { ...suite.globalHeaders, ...endpoint.headers }
        };
        return this.testAPIEndpoint(suite.baseUrl, mergedEndpoint);
      })
    );

    const duration = Date.now() - startTime;

    // Calculate summary
    const passed = results.filter(r => r.status === 'passed').length;
    const failed = results.filter(r => r.status === 'failed').length;
    const warnings = results.filter(r => r.status === 'warning').length;

    const criticalFailures = results.filter(
      r => r.status === 'failed' && r.endpoint.severity === 'critical'
    ).length;

    const highPriorityFailures = results.filter(
      r => r.status === 'failed' && r.endpoint.severity === 'high'
    ).length;

    return {
      suiteId: suite.suiteId,
      totalTests: results.length,
      passed,
      failed,
      warnings,
      duration,
      results,
      summary: {
        successRate: (passed / results.length) * 100,
        averageResponseTime: this.calculateAverage(results.map(r => r.responseTime)),
        criticalFailures,
        highPriorityFailures
      }
    };
  }

  // ============================================================================
  // Frontend Verification Methods
  // ============================================================================

  async verifyFrontend(config: FrontendCheckConfig): Promise<FrontendCheckResult> {
    const checkId = this.generateId('frontend');
    const startTime = Date.now();
    const issues: FrontendIssue[] = [];

    try {
      // Mock implementation - In production, integrate with Playwright service
      const mockResult: FrontendCheckResult = {
        checkId,
        url: config.url,
        status: 'passed',
        timestamp: new Date(),
        duration: Date.now() - startTime,
        issues: [],
        metrics: {
          loadTime: 1200,
          domSize: 450,
          consoleErrorCount: 0,
          consoleWarningCount: 2,
          lcp: 1500,
          fid: 50,
          cls: 0.05
        }
      };

      // Check console errors
      if (config.checks.consoleErrors) {
        const maxErrors = config.checks.consoleErrors.maxErrors || 0;
        if (mockResult.metrics && mockResult.metrics.consoleErrorCount > maxErrors) {
          issues.push({
            severity: 'high',
            category: 'console',
            message: `Found ${mockResult.metrics.consoleErrorCount} console errors`,
            recommendation: 'Review browser console logs and fix JavaScript errors'
          });
        }
      }

      // Check performance metrics
      if (config.checks.performance) {
        const maxLoadTime = config.checks.performance.maxLoadTime || 3000;
        if (mockResult.metrics && mockResult.metrics.loadTime > maxLoadTime) {
          issues.push({
            severity: 'medium',
            category: 'performance',
            message: `Page load time (${mockResult.metrics.loadTime}ms) exceeds threshold (${maxLoadTime}ms)`,
            recommendation: 'Optimize assets, enable caching, use CDN'
          });
        }

        // Check Core Web Vitals
        if (config.checks.performance.checkLCP && mockResult.metrics?.lcp && mockResult.metrics.lcp > 2500) {
          issues.push({
            severity: 'medium',
            category: 'performance',
            message: `Largest Contentful Paint (${mockResult.metrics.lcp}ms) exceeds recommended threshold (2500ms)`,
            recommendation: 'Optimize largest content element, improve server response time'
          });
        }

        if (config.checks.performance.checkCLS && mockResult.metrics?.cls && mockResult.metrics.cls > 0.1) {
          issues.push({
            severity: 'low',
            category: 'performance',
            message: `Cumulative Layout Shift (${mockResult.metrics.cls}) exceeds threshold (0.1)`,
            recommendation: 'Add size attributes to images/videos, avoid injecting content above existing content'
          });
        }
      }

      mockResult.issues = issues;
      mockResult.status = issues.some(i => i.severity === 'critical' || i.severity === 'high')
        ? 'failed'
        : issues.length > 0
        ? 'warning'
        : 'passed';

      return mockResult;
    } catch (error) {
      return {
        checkId,
        url: config.url,
        status: 'failed',
        timestamp: new Date(),
        duration: Date.now() - startTime,
        issues: [{
          severity: 'critical',
          category: 'functionality',
          message: error instanceof Error ? error.message : 'Frontend verification failed',
          recommendation: 'Check if the deployment is accessible and functioning correctly'
        }]
      };
    }
  }

  // ============================================================================
  // Performance Monitoring Methods
  // ============================================================================

  async measurePerformance(url: string, sampleCount: number = 10): Promise<PerformanceMetrics> {
    const responseTimes: number[] = [];

    // Take multiple samples
    for (let i = 0; i < sampleCount; i++) {
      try {
        const startTime = Date.now();
        await this.makeHttpRequest({ url, method: 'GET', timeout: 5000 });
        responseTimes.push(Date.now() - startTime);
      } catch (error) {
        // Count failed requests in error rate calculation
        responseTimes.push(-1); // Mark as failed
      }
    }

    // Filter out failed requests for response time calculation
    const successfulTimes = responseTimes.filter(t => t > 0);
    const sortedTimes = [...successfulTimes].sort((a, b) => a - b);

    const metrics: PerformanceMetrics = {
      responseTime: {
        min: sortedTimes.length > 0 ? sortedTimes[0] : 0,
        max: sortedTimes.length > 0 ? sortedTimes[sortedTimes.length - 1] : 0,
        avg: this.calculateAverage(successfulTimes),
        p50: this.calculatePercentile(sortedTimes, 50),
        p95: this.calculatePercentile(sortedTimes, 95),
        p99: this.calculatePercentile(sortedTimes, 99)
      },
      throughput: successfulTimes.length > 0 
        ? (successfulTimes.length / (successfulTimes.reduce((a, b) => a + b, 0) / 1000))
        : 0,
      errorRate: ((responseTimes.length - successfulTimes.length) / responseTimes.length) * 100,
      availabilityRate: (successfulTimes.length / responseTimes.length) * 100
    };

    return metrics;
  }

  comparePerformance(
    current: PerformanceMetrics,
    baseline: PerformanceMetrics,
    thresholds: Record<string, number> = {}
  ): PerformanceComparison {
    const defaultThresholds = {
      responseTime: 20, // 20% increase is a regression
      throughput: 20,
      errorRate: 10,
      availabilityRate: 5,
      ...thresholds
    };

    const changes = {
      responseTime: this.calculatePercentageChange(
        current.responseTime.avg,
        baseline.responseTime.avg
      ),
      throughput: this.calculatePercentageChange(
        current.throughput,
        baseline.throughput
      ),
      errorRate: this.calculatePercentageChange(
        current.errorRate,
        baseline.errorRate
      ),
      availabilityRate: this.calculatePercentageChange(
        current.availabilityRate,
        baseline.availabilityRate
      )
    };

    const regressions: PerformanceRegression[] = [];

    // Check for response time regression (increase is bad)
    if (changes.responseTime > defaultThresholds.responseTime) {
      regressions.push({
        metric: 'Response Time',
        severity: this.calculateRegressionSeverity(changes.responseTime, defaultThresholds.responseTime),
        currentValue: current.responseTime.avg,
        baselineValue: baseline.responseTime.avg,
        percentageChange: changes.responseTime,
        threshold: defaultThresholds.responseTime,
        recommendation: 'Investigate recent changes that may have increased response time. Check for new dependencies, database queries, or API calls.'
      });
    }

    // Check for throughput regression (decrease is bad)
    if (changes.throughput < -defaultThresholds.throughput) {
      regressions.push({
        metric: 'Throughput',
        severity: this.calculateRegressionSeverity(Math.abs(changes.throughput), defaultThresholds.throughput),
        currentValue: current.throughput,
        baselineValue: baseline.throughput,
        percentageChange: changes.throughput,
        threshold: defaultThresholds.throughput,
        recommendation: 'Review recent code changes for performance bottlenecks. Consider load balancing or scaling.'
      });
    }

    // Check for error rate regression (increase is bad)
    if (changes.errorRate > defaultThresholds.errorRate) {
      regressions.push({
        metric: 'Error Rate',
        severity: 'critical',
        currentValue: current.errorRate,
        baselineValue: baseline.errorRate,
        percentageChange: changes.errorRate,
        threshold: defaultThresholds.errorRate,
        recommendation: 'Critical: Error rate has increased significantly. Check logs immediately and consider rollback.'
      });
    }

    // Check for availability regression (decrease is bad)
    if (changes.availabilityRate < -defaultThresholds.availabilityRate) {
      regressions.push({
        metric: 'Availability',
        severity: 'critical',
        currentValue: current.availabilityRate,
        baselineValue: baseline.availabilityRate,
        percentageChange: changes.availabilityRate,
        threshold: defaultThresholds.availabilityRate,
        recommendation: 'Critical: Availability has dropped. Investigate infrastructure issues immediately.'
      });
    }

    return {
      current,
      baseline,
      changes,
      regressions
    };
  }

  // ============================================================================
  // Full Deployment Verification
  // ============================================================================

  async verifyDeployment(config: DeploymentVerificationConfig): Promise<DeploymentVerificationResult> {
    const verificationId = this.generateId('verification');
    const startTime = new Date();
    const issues: DeploymentIssue[] = [];
    const recommendations: string[] = [];

    let healthCheckResult;
    let apiTestResult;
    let frontendCheckResult;
    let performanceComparisonResult;

    // Perform health checks
    if (config.checks.healthChecks && config.checks.healthChecks.length > 0) {
      const healthSummary = await this.performHealthChecks(config.checks.healthChecks);
      const healthResults = await Promise.all(
        config.checks.healthChecks.map(c => this.performHealthCheck(c))
      );

      healthCheckResult = {
        status: this.getOverallHealthStatus(healthSummary),
        summary: healthSummary,
        results: healthResults
      };

      // Add issues for unhealthy endpoints
      healthResults.filter(r => r.status === 'unhealthy').forEach(result => {
        issues.push({
          severity: 'critical',
          category: 'health',
          title: 'Endpoint Unhealthy',
          description: `${result.url} returned status ${result.statusCode || 'error'}`,
          affectedComponent: result.url,
          recommendation: 'Check endpoint configuration and server logs',
          blocking: true
        });
      });
    }

    // Run API tests
    if (config.checks.apiTests) {
      apiTestResult = await this.runAPITestSuite(config.checks.apiTests);

      // Add issues for failed API tests
      apiTestResult.results.filter(r => r.status === 'failed').forEach(result => {
        const severity = result.endpoint.severity || 'medium';
        issues.push({
          severity,
          category: 'api',
          title: 'API Test Failed',
          description: `${result.endpoint.method} ${result.endpoint.path} failed`,
          affectedComponent: result.endpoint.path,
          recommendation: result.error || 'Review API response and fix endpoint',
          blocking: severity === 'critical'
        });
      });

      if (apiTestResult.summary.successRate < 100) {
        recommendations.push(
          `API test success rate is ${apiTestResult.summary.successRate.toFixed(1)}%. Review failed tests and fix issues.`
        );
      }
    }

    // Verify frontend
    if (config.checks.frontendChecks) {
      frontendCheckResult = await this.verifyFrontend(config.checks.frontendChecks);

      // Add frontend issues
      frontendCheckResult.issues.forEach(issue => {
        issues.push({
          severity: issue.severity,
          category: 'frontend',
          title: `Frontend ${issue.category} Issue`,
          description: issue.message,
          affectedComponent: issue.selector,
          recommendation: issue.recommendation || 'Review frontend logs',
          blocking: issue.severity === 'critical'
        });
      });
    }

    // Compare performance with baseline
    if (config.checks.performanceBaseline) {
      const baseline = this.performanceBaselines.get(config.checks.performanceBaseline);
      if (baseline) {
        const currentMetrics = await this.measurePerformance(config.deployment.deploymentUrl);
        performanceComparisonResult = this.comparePerformance(
          currentMetrics,
          baseline.metrics
        );

        // Add performance regressions as issues
        performanceComparisonResult.regressions.forEach(regression => {
          issues.push({
            severity: regression.severity,
            category: 'performance',
            title: `Performance Regression: ${regression.metric}`,
            description: `${regression.metric} changed by ${regression.percentageChange.toFixed(1)}%`,
            recommendation: regression.recommendation,
            blocking: regression.severity === 'critical'
          });
        });
      }
    }

    // General recommendations
    if (issues.length === 0) {
      recommendations.push('All checks passed successfully. Deployment is healthy.');
    } else {
      const criticalCount = issues.filter(i => i.severity === 'critical').length;
      if (criticalCount > 0) {
        recommendations.push(`${criticalCount} critical issues found. Consider rolling back deployment.`);
      }
    }

    const endTime = new Date();
    const status: VerificationStatus = 
      issues.some(i => i.blocking) ? 'failed'
      : issues.some(i => i.severity === 'high' || i.severity === 'critical') ? 'warning'
      : 'passed';

    const result: DeploymentVerificationResult = {
      verificationId,
      deployment: config.deployment,
      status,
      startTime,
      endTime,
      duration: endTime.getTime() - startTime.getTime(),
      healthCheck: healthCheckResult,
      apiTests: apiTestResult,
      frontendCheck: frontendCheckResult,
      performanceComparison: performanceComparisonResult,
      issues,
      recommendations
    };

    // Save to history
    if (!this.verificationHistory.has(config.deployment.deploymentId)) {
      this.verificationHistory.set(config.deployment.deploymentId, []);
    }
    this.verificationHistory.get(config.deployment.deploymentId)!.push(result);

    return result;
  }

  // ============================================================================
  // History and Baseline Methods
  // ============================================================================

  async getVerificationHistory(deploymentId: string): Promise<DeploymentVerificationResult[]> {
    return this.verificationHistory.get(deploymentId) || [];
  }

  async savePerformanceBaseline(deploymentId: string, metrics: PerformanceMetrics): Promise<void> {
    this.performanceBaselines.set(deploymentId, {
      deploymentId,
      environment: 'production',
      metrics,
      timestamp: new Date()
    });
  }

  async getPerformanceBaseline(deploymentId: string): Promise<PerformanceBaseline | null> {
    return this.performanceBaselines.get(deploymentId) || null;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private async makeHttpRequest(
    config: HealthCheckConfig,
    body?: any
  ): Promise<{
    statusCode: number;
    headers: Record<string, string>;
    body: any;
    timing: Partial<TimingBreakdown>;
  }> {
    // Mock implementation - In production, use actual HTTP client with timing
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({
          statusCode: config.expectedStatus || 200,
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ status: 'ok' }),
          timing: {
            dns: 10,
            tcp: 20,
            tls: 30,
            request: 5,
            response: 35,
            total: 100
          }
        });
      }, 100);
    });
  }

  private determineHealthStatus(
    statusCode: number,
    responseTime: number,
    expectedStatus?: number,
    expectedBody?: string | RegExp,
    actualBody?: string
  ): HealthStatus {
    // Check status code
    if (expectedStatus && statusCode !== expectedStatus) {
      return 'unhealthy';
    }

    // Check response time (degraded if > 3 seconds)
    if (responseTime > 3000) {
      return 'degraded';
    }

    // Check body content if specified
    if (expectedBody && actualBody) {
      if (typeof expectedBody === 'string') {
        if (!actualBody.includes(expectedBody)) {
          return 'unhealthy';
        }
      } else if (expectedBody instanceof RegExp) {
        if (!expectedBody.test(actualBody)) {
          return 'unhealthy';
        }
      }
    }

    // Check for error status codes
    if (statusCode >= 500) {
      return 'unhealthy';
    } else if (statusCode >= 400) {
      return 'degraded';
    }

    return 'healthy';
  }

  private validateResponse(
    body: any,
    expected: NonNullable<APIEndpoint['expectedResponse']>
  ): string[] {
    const errors: string[] = [];

    if (expected.contains && typeof body === 'string') {
      if (!body.includes(expected.contains)) {
        errors.push(`Response body does not contain expected string: ${expected.contains}`);
      }
    }

    if (expected.matches && typeof body === 'string') {
      if (!expected.matches.test(body)) {
        errors.push(`Response body does not match expected pattern: ${expected.matches}`);
      }
    }

    // Schema validation would go here in production
    if (expected.schema) {
      // Mock: In production, use JSON schema validator like Ajv
    }

    return errors;
  }

  private buildUrl(baseUrl: string, path: string, queryParams?: Record<string, string>): string {
    const url = new URL(path, baseUrl);
    if (queryParams) {
      Object.entries(queryParams).forEach(([key, value]) => {
        url.searchParams.append(key, value);
      });
    }
    return url.toString();
  }

  private getOverallHealthStatus(summary: HealthCheckSummary): HealthStatus {
    if (summary.unhealthy > 0) return 'unhealthy';
    if (summary.degraded > 0) return 'degraded';
    return 'healthy';
  }

  private calculateAverage(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  }

  private calculatePercentile(sortedNumbers: number[], percentile: number): number {
    if (sortedNumbers.length === 0) return 0;
    const index = Math.ceil((percentile / 100) * sortedNumbers.length) - 1;
    return sortedNumbers[Math.max(0, index)];
  }

  private calculatePercentageChange(current: number, baseline: number): number {
    if (baseline === 0) return 0;
    return ((current - baseline) / baseline) * 100;
  }

  private calculateRegressionSeverity(change: number, threshold: number): CheckSeverity {
    if (change > threshold * 3) return 'critical';
    if (change > threshold * 2) return 'high';
    if (change > threshold * 1.5) return 'medium';
    return 'low';
  }

  private generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
}
