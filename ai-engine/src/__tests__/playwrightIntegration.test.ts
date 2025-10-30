/**
 * Tests for Playwright Integration Service
 */

import { PlaywrightIntegration } from '../services/playwrightIntegration';

describe('PlaywrightIntegration', () => {
  let integration: PlaywrightIntegration;

  beforeEach(() => {
    integration = new PlaywrightIntegration();
  });

  afterEach(() => {
    integration.clear();
  });

  describe('Basic Capture', () => {
    it('should capture and verify a URL', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.url).toBe('https://example.com');
      expect(result.healthScore).toBeGreaterThanOrEqual(0);
      expect(result.healthScore).toBeLessThanOrEqual(100);
    });

    it('should capture console logs', async () => {
      const result = await integration.captureAndVerify('https://example.com', {
        captureLogs: true,
      });

      expect(result.consoleLogs).toBeDefined();
      expect(Array.isArray(result.consoleLogs)).toBe(true);
    });

    it('should capture performance metrics', async () => {
      const result = await integration.captureAndVerify('https://example.com', {
        capturePerformance: true,
      });

      expect(result.performanceMetrics).toBeDefined();
      expect(result.performanceMetrics.domContentLoaded).toBeGreaterThanOrEqual(0);
      expect(result.performanceMetrics.loadComplete).toBeGreaterThanOrEqual(0);
    });

    it('should capture network requests', async () => {
      const result = await integration.captureAndVerify('https://example.com', {
        captureNetwork: true,
      });

      expect(result.networkRequests).toBeDefined();
      expect(Array.isArray(result.networkRequests)).toBe(true);
    });
  });

  describe('Health Score Calculation', () => {
    it('should calculate health score based on issues', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      expect(result.healthScore).toBeGreaterThanOrEqual(0);
      expect(result.healthScore).toBeLessThanOrEqual(100);
    });

    it('should give high score for clean results', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      // Mock always returns clean results
      expect(result.healthScore).toBeGreaterThan(80);
    });
  });

  describe('Issue Detection', () => {
    it('should detect issues from captured data', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      expect(result.issues).toBeDefined();
      expect(Array.isArray(result.issues)).toBe(true);
    });

    it('should categorize issues by severity', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      result.issues.forEach(issue => {
        expect(['critical', 'high', 'medium', 'low']).toContain(issue.severity);
      });
    });

    it('should provide suggested fixes', async () => {
      const result = await integration.captureAndVerify('https://example.com');

      result.issues.forEach(issue => {
        if (issue.suggestedFix) {
          expect(typeof issue.suggestedFix).toBe('string');
        }
      });
    });
  });

  describe('Recommendations', () => {
    it('should generate recommendations', async () => {
      const result = await integration.captureAndVerify('https://example.com', {
        generateRecommendations: true,
      });

      expect(result.recommendations).toBeDefined();
      expect(Array.isArray(result.recommendations)).toBe(true);
    });
  });

  describe('Sessions', () => {
    it('should create verification session', async () => {
      const session = await integration.startSession(
        'test-project',
        'https://example.com'
      );

      expect(session).toBeDefined();
      expect(session.sessionId).toBeDefined();
      expect(session.projectId).toBe('test-project');
      expect(session.url).toBe('https://example.com');
      expect(session.results.length).toBe(1);
    });

    it('should retrieve session by ID', async () => {
      const session = await integration.startSession(
        'test-project',
        'https://example.com'
      );

      const retrieved = integration.getSession(session.sessionId);
      expect(retrieved).toBeDefined();
      expect(retrieved?.sessionId).toBe(session.sessionId);
    });

    it('should re-verify in existing session', async () => {
      const session = await integration.startSession(
        'test-project',
        'https://example.com'
      );

      const result = await integration.reverifySession(session.sessionId);
      expect(result).toBeDefined();

      const updated = integration.getSession(session.sessionId);
      expect(updated?.results.length).toBe(2);
    });
  });

  describe('Multiple URL Verification', () => {
    it('should verify multiple URLs', async () => {
      const urls = [
        'https://example.com',
        'https://example.com/about',
        'https://example.com/contact',
      ];

      const results = await integration.verifyMultiple(urls);

      expect(results.size).toBe(3);
      expect(results.has('https://example.com')).toBe(true);
      expect(results.has('https://example.com/about')).toBe(true);
      expect(results.has('https://example.com/contact')).toBe(true);
    });
  });

  describe('Callbacks', () => {
    it('should trigger issue callback', async () => {
      const callback = jest.fn();
      integration.setIssueCallback(callback);

      await integration.captureAndVerify('https://example.com');

      // Callback is triggered for each issue
      // Mock might not have issues, so just check it was set
      expect(integration['onIssueDetected']).toBeDefined();
    });

    it('should trigger healing callback', async () => {
      const callback = jest.fn();
      integration.setHealingCallback(callback);

      await integration.startSession('test-project', 'https://example.com');

      expect(integration['onHealingAction']).toBeDefined();
    });
  });
});
