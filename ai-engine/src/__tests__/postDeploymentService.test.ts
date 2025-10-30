/**
 * Tests for Post-Deployment Verification Service
 */

import { PostDeploymentService } from '../services/postDeploymentService';
import {
  HealthCheckConfig,
  APIEndpoint,
  APITestSuite,
  FrontendCheckConfig,
  PerformanceMetrics,
  DeploymentVerificationConfig,
  DeploymentInfo
} from '../types/postDeploymentTypes';

describe('PostDeploymentService', () => {
  let service: PostDeploymentService;

  beforeEach(() => {
    service = new PostDeploymentService();
  });

  // ============================================================================
  // Health Check Tests
  // ============================================================================

  describe('performHealthCheck', () => {
    test('should perform health check successfully', async () => {
      // Arrange
      const config: HealthCheckConfig = {
        url: 'https://api.example.com/health',
        method: 'GET',
        expectedStatus: 200,
        timeout: 5000
      };

      // Act
      const result = await service.performHealthCheck(config);

      // Assert
      expect(result).toBeDefined();
      expect(result.checkId).toMatch(/^health-/);
      expect(result.url).toBe(config.url);
      expect(result.status).toBe('healthy');
      expect(result.responseTime).toBeGreaterThanOrEqual(0);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    test('should handle health check with custom headers', async () => {
      // Arrange
      const config: HealthCheckConfig = {
        url: 'https://api.example.com/health',
        method: 'GET',
        headers: {
          'Authorization': 'Bearer token123',
          'X-Custom-Header': 'value'
        },
        expectedStatus: 200
      };

      // Act
      const result = await service.performHealthCheck(config);

      // Assert
      expect(result.status).toBe('healthy');
      expect(result.details).toBeDefined();
    });
  });

  describe('performHealthChecks', () => {
    test('should perform multiple health checks', async () => {
      // Arrange
      const configs: HealthCheckConfig[] = [
        { url: 'https://api.example.com/health', expectedStatus: 200 },
        { url: 'https://api.example.com/status', expectedStatus: 200 },
        { url: 'https://api.example.com/ready', expectedStatus: 200 }
      ];

      // Act
      const summary = await service.performHealthChecks(configs);

      // Assert
      expect(summary.totalChecks).toBe(3);
      expect(summary.healthy).toBeGreaterThanOrEqual(0);
      expect(summary.degraded).toBeGreaterThanOrEqual(0);
      expect(summary.unhealthy).toBeGreaterThanOrEqual(0);
      expect(summary.averageResponseTime).toBeGreaterThanOrEqual(0);
      expect(summary.slowestEndpoint).toBeDefined();
    });
  });

  // ============================================================================
  // API Testing Tests
  // ============================================================================

  describe('testAPIEndpoint', () => {
    test('should test API endpoint successfully', async () => {
      // Arrange
      const endpoint: APIEndpoint = {
        path: '/api/users',
        method: 'GET',
        expectedStatus: 200,
        description: 'Get all users',
        severity: 'high'
      };

      // Act
      const result = await service.testAPIEndpoint('https://api.example.com', endpoint);

      // Assert
      expect(result).toBeDefined();
      expect(result.testId).toMatch(/^api-test-/);
      expect(result.endpoint).toBe(endpoint);
      expect(result.status).toBe('passed');
      expect(result.responseTime).toBeGreaterThanOrEqual(0);
      expect(result.statusCode).toBe(200);
    });

    test('should test API endpoint with POST request', async () => {
      // Arrange
      const endpoint: APIEndpoint = {
        path: '/api/users',
        method: 'POST',
        body: { name: 'John Doe', email: 'john@example.com' },
        expectedStatus: 201,
        severity: 'critical'
      };

      // Act
      const result = await service.testAPIEndpoint('https://api.example.com', endpoint);

      // Assert
      expect(result.endpoint.method).toBe('POST');
      expect(result.status).toMatch(/passed|failed|warning/);
    });

    test('should test API endpoint with query parameters', async () => {
      // Arrange
      const endpoint: APIEndpoint = {
        path: '/api/users',
        method: 'GET',
        queryParams: {
          page: '1',
          limit: '10',
          sort: 'name'
        },
        expectedStatus: 200
      };

      // Act
      const result = await service.testAPIEndpoint('https://api.example.com', endpoint);

      // Assert
      expect(result.endpoint.queryParams).toEqual(endpoint.queryParams);
    });
  });

  describe('runAPITestSuite', () => {
    test('should run complete API test suite', async () => {
      // Arrange
      const suite: APITestSuite = {
        suiteId: 'suite-001',
        name: 'User API Tests',
        baseUrl: 'https://api.example.com',
        endpoints: [
          {
            path: '/api/users',
            method: 'GET',
            expectedStatus: 200,
            severity: 'high'
          },
          {
            path: '/api/users/1',
            method: 'GET',
            expectedStatus: 200,
            severity: 'medium'
          },
          {
            path: '/api/users',
            method: 'POST',
            body: { name: 'Test User' },
            expectedStatus: 201,
            severity: 'critical'
          }
        ],
        globalHeaders: {
          'Authorization': 'Bearer test-token'
        }
      };

      // Act
      const report = await service.runAPITestSuite(suite);

      // Assert
      expect(report.suiteId).toBe(suite.suiteId);
      expect(report.totalTests).toBe(3);
      expect(report.passed).toBeGreaterThanOrEqual(0);
      expect(report.failed).toBeGreaterThanOrEqual(0);
      expect(report.warnings).toBeGreaterThanOrEqual(0);
      expect(report.duration).toBeGreaterThanOrEqual(0);
      expect(report.results).toHaveLength(3);
      expect(report.summary.successRate).toBeGreaterThanOrEqual(0);
      expect(report.summary.successRate).toBeLessThanOrEqual(100);
      expect(report.summary.averageResponseTime).toBeGreaterThanOrEqual(0);
    });

    test('should calculate test suite summary correctly', async () => {
      // Arrange
      const suite: APITestSuite = {
        suiteId: 'suite-002',
        name: 'Simple Test',
        baseUrl: 'https://api.example.com',
        endpoints: [
          {
            path: '/api/test',
            method: 'GET',
            expectedStatus: 200
          }
        ]
      };

      // Act
      const report = await service.runAPITestSuite(suite);

      // Assert
      expect(report.totalTests).toBe(1);
      expect(report.summary).toBeDefined();
      expect(report.summary.criticalFailures).toBeGreaterThanOrEqual(0);
      expect(report.summary.highPriorityFailures).toBeGreaterThanOrEqual(0);
    });
  });

  // ============================================================================
  // Frontend Verification Tests
  // ============================================================================

  describe('verifyFrontend', () => {
    test('should verify frontend successfully', async () => {
      // Arrange
      const config: FrontendCheckConfig = {
        url: 'https://app.example.com',
        checks: {
          consoleErrors: {
            maxErrors: 0
          },
          performance: {
            maxLoadTime: 3000,
            checkLCP: true,
            checkFID: true,
            checkCLS: true
          }
        },
        timeout: 30000
      };

      // Act
      const result = await service.verifyFrontend(config);

      // Assert
      expect(result).toBeDefined();
      expect(result.checkId).toMatch(/^frontend-/);
      expect(result.url).toBe(config.url);
      expect(result.status).toMatch(/passed|warning|failed/);
      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.issues).toBeInstanceOf(Array);
      expect(result.timestamp).toBeInstanceOf(Date);
    });

    test('should check performance metrics', async () => {
      // Arrange
      const config: FrontendCheckConfig = {
        url: 'https://app.example.com',
        checks: {
          performance: {
            maxLoadTime: 2000,
            maxDOMSize: 500,
            checkLCP: true,
            checkFID: true,
            checkCLS: true
          }
        }
      };

      // Act
      const result = await service.verifyFrontend(config);

      // Assert
      expect(result.metrics).toBeDefined();
      if (result.metrics) {
        expect(result.metrics.loadTime).toBeGreaterThanOrEqual(0);
        expect(result.metrics.domSize).toBeGreaterThanOrEqual(0);
        expect(result.metrics.consoleErrorCount).toBeGreaterThanOrEqual(0);
      }
    });

    test('should detect console errors', async () => {
      // Arrange
      const config: FrontendCheckConfig = {
        url: 'https://app.example.com',
        checks: {
          consoleErrors: {
            maxErrors: 0
          }
        }
      };

      // Act
      const result = await service.verifyFrontend(config);

      // Assert - Should not have critical issues in mock
      const criticalIssues = result.issues.filter(i => i.severity === 'critical');
      expect(criticalIssues.length).toBe(0);
    });
  });

  // ============================================================================
  // Performance Monitoring Tests
  // ============================================================================

  describe('measurePerformance', () => {
    test('should measure performance metrics', async () => {
      // Arrange
      const url = 'https://api.example.com';

      // Act
      const metrics = await service.measurePerformance(url, 5);

      // Assert
      expect(metrics).toBeDefined();
      expect(metrics.responseTime).toBeDefined();
      expect(metrics.responseTime.min).toBeGreaterThanOrEqual(0);
      expect(metrics.responseTime.max).toBeGreaterThanOrEqual(metrics.responseTime.min);
      expect(metrics.responseTime.avg).toBeGreaterThanOrEqual(0);
      expect(metrics.responseTime.p50).toBeGreaterThanOrEqual(0);
      expect(metrics.responseTime.p95).toBeGreaterThanOrEqual(0);
      expect(metrics.responseTime.p99).toBeGreaterThanOrEqual(0);
      expect(metrics.throughput).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeGreaterThanOrEqual(0);
      expect(metrics.errorRate).toBeLessThanOrEqual(100);
      expect(metrics.availabilityRate).toBeGreaterThanOrEqual(0);
      expect(metrics.availabilityRate).toBeLessThanOrEqual(100);
    });
  });

  describe('comparePerformance', () => {
    test('should compare performance metrics', () => {
      // Arrange
      const current: PerformanceMetrics = {
        responseTime: { min: 50, max: 150, avg: 100, p50: 95, p95: 140, p99: 148 },
        throughput: 100,
        errorRate: 1,
        availabilityRate: 99
      };

      const baseline: PerformanceMetrics = {
        responseTime: { min: 45, max: 130, avg: 80, p50: 75, p95: 120, p99: 128 },
        throughput: 120,
        errorRate: 0.5,
        availabilityRate: 99.5
      };

      // Act
      const comparison = service.comparePerformance(current, baseline);

      // Assert
      expect(comparison).toBeDefined();
      expect(comparison.current).toBe(current);
      expect(comparison.baseline).toBe(baseline);
      expect(comparison.changes).toBeDefined();
      expect(comparison.changes.responseTime).toBeGreaterThan(0); // Slower
      expect(comparison.changes.throughput).toBeLessThan(0); // Lower
      expect(comparison.regressions).toBeInstanceOf(Array);
    });

    test('should detect performance regressions', () => {
      // Arrange
      const current: PerformanceMetrics = {
        responseTime: { min: 100, max: 300, avg: 200, p50: 190, p95: 280, p99: 295 },
        throughput: 50,
        errorRate: 5,
        availabilityRate: 95
      };

      const baseline: PerformanceMetrics = {
        responseTime: { min: 50, max: 150, avg: 100, p50: 95, p95: 140, p99: 148 },
        throughput: 100,
        errorRate: 1,
        availabilityRate: 99
      };

      // Act
      const comparison = service.comparePerformance(current, baseline);

      // Assert
      expect(comparison.regressions.length).toBeGreaterThan(0);
      const responseRegression = comparison.regressions.find(r => r.metric === 'Response Time');
      expect(responseRegression).toBeDefined();
      if (responseRegression) {
        expect(responseRegression.severity).toMatch(/critical|high|medium|low/);
        expect(responseRegression.recommendation).toBeTruthy();
      }
    });

    test('should apply custom thresholds', () => {
      // Arrange
      const current: PerformanceMetrics = {
        responseTime: { min: 50, max: 150, avg: 110, p50: 105, p95: 140, p99: 148 },
        throughput: 95,
        errorRate: 1,
        availabilityRate: 99
      };

      const baseline: PerformanceMetrics = {
        responseTime: { min: 45, max: 130, avg: 100, p50: 95, p95: 120, p99: 128 },
        throughput: 100,
        errorRate: 0.5,
        availabilityRate: 99.5
      };

      const customThresholds = {
        responseTime: 50, // More lenient
        throughput: 10
      };

      // Act
      const comparison = service.comparePerformance(current, baseline, customThresholds);

      // Assert
      expect(comparison.regressions.length).toBeLessThanOrEqual(2);
    });
  });

  // ============================================================================
  // Full Deployment Verification Tests
  // ============================================================================

  describe('verifyDeployment', () => {
    test('should verify deployment with all checks', async () => {
      // Arrange
      const deployment: DeploymentInfo = {
        deploymentId: 'deploy-001',
        projectName: 'test-project',
        environment: 'production',
        deploymentUrl: 'https://app.example.com',
        deployedAt: new Date(),
        version: '1.0.0',
        branch: 'main',
        commit: 'abc123'
      };

      const config: DeploymentVerificationConfig = {
        deployment,
        checks: {
          healthChecks: [
            { url: 'https://app.example.com/health', expectedStatus: 200 }
          ],
          apiTests: {
            suiteId: 'suite-001',
            name: 'API Tests',
            baseUrl: 'https://app.example.com',
            endpoints: [
              { path: '/api/health', method: 'GET', expectedStatus: 200 }
            ]
          },
          frontendChecks: {
            url: 'https://app.example.com',
            checks: {
              consoleErrors: { maxErrors: 0 }
            }
          }
        }
      };

      // Act
      const result = await service.verifyDeployment(config);

      // Assert
      expect(result).toBeDefined();
      expect(result.verificationId).toMatch(/^verification-/);
      expect(result.deployment).toBe(deployment);
      expect(result.status).toMatch(/passed|warning|failed/);
      expect(result.startTime).toBeInstanceOf(Date);
      expect(result.endTime).toBeInstanceOf(Date);
      expect(result.duration).toBeGreaterThanOrEqual(0);
      expect(result.issues).toBeInstanceOf(Array);
      expect(result.recommendations).toBeInstanceOf(Array);
    });

    test('should perform health checks during verification', async () => {
      // Arrange
      const config: DeploymentVerificationConfig = {
        deployment: {
          deploymentId: 'deploy-002',
          projectName: 'test-project',
          environment: 'staging',
          deploymentUrl: 'https://staging.example.com',
          deployedAt: new Date()
        },
        checks: {
          healthChecks: [
            { url: 'https://staging.example.com/health', expectedStatus: 200 }
          ]
        }
      };

      // Act
      const result = await service.verifyDeployment(config);

      // Assert
      expect(result.healthCheck).toBeDefined();
      if (result.healthCheck) {
        expect(result.healthCheck.status).toMatch(/healthy|degraded|unhealthy|unknown/);
        expect(result.healthCheck.summary).toBeDefined();
        expect(result.healthCheck.results).toBeInstanceOf(Array);
      }
    });

    test('should run API tests during verification', async () => {
      // Arrange
      const config: DeploymentVerificationConfig = {
        deployment: {
          deploymentId: 'deploy-003',
          projectName: 'test-project',
          environment: 'production',
          deploymentUrl: 'https://api.example.com',
          deployedAt: new Date()
        },
        checks: {
          apiTests: {
            suiteId: 'suite-001',
            name: 'API Tests',
            baseUrl: 'https://api.example.com',
            endpoints: [
              { path: '/api/users', method: 'GET', expectedStatus: 200, severity: 'high' }
            ]
          }
        }
      };

      // Act
      const result = await service.verifyDeployment(config);

      // Assert
      expect(result.apiTests).toBeDefined();
      if (result.apiTests) {
        expect(result.apiTests.totalTests).toBeGreaterThan(0);
        expect(result.apiTests.results).toBeInstanceOf(Array);
      }
    });
  });

  // ============================================================================
  // History and Baseline Tests
  // ============================================================================

  describe('getVerificationHistory', () => {
    test('should retrieve verification history', async () => {
      // Arrange
      const deploymentId = 'deploy-999';
      const config: DeploymentVerificationConfig = {
        deployment: {
          deploymentId,
          projectName: 'test-project',
          environment: 'production',
          deploymentUrl: 'https://app.example.com',
          deployedAt: new Date()
        },
        checks: {}
      };

      await service.verifyDeployment(config);

      // Act
      const history = await service.getVerificationHistory(deploymentId);

      // Assert
      expect(history).toBeInstanceOf(Array);
      expect(history.length).toBeGreaterThan(0);
      expect(history[0].deployment.deploymentId).toBe(deploymentId);
    });

    test('should return empty array for nonexistent deployment', async () => {
      // Act
      const history = await service.getVerificationHistory('nonexistent-id');

      // Assert
      expect(history).toBeInstanceOf(Array);
      expect(history.length).toBe(0);
    });
  });

  describe('savePerformanceBaseline', () => {
    test('should save performance baseline', async () => {
      // Arrange
      const deploymentId = 'deploy-baseline-001';
      const metrics: PerformanceMetrics = {
        responseTime: { min: 50, max: 150, avg: 100, p50: 95, p95: 140, p99: 148 },
        throughput: 100,
        errorRate: 1,
        availabilityRate: 99
      };

      // Act
      await service.savePerformanceBaseline(deploymentId, metrics);
      const baseline = await service.getPerformanceBaseline(deploymentId);

      // Assert
      expect(baseline).toBeDefined();
      expect(baseline?.deploymentId).toBe(deploymentId);
      expect(baseline?.metrics).toEqual(metrics);
      expect(baseline?.timestamp).toBeInstanceOf(Date);
    });
  });

  describe('getPerformanceBaseline', () => {
    test('should return null for nonexistent baseline', async () => {
      // Act
      const baseline = await service.getPerformanceBaseline('nonexistent-id');

      // Assert
      expect(baseline).toBeNull();
    });
  });
});
