/**
 * Tests for BuildMonitoringService
 */

import { describe, test, expect, beforeEach } from '@jest/globals';
import { BuildMonitoringService } from '../services/buildMonitoringService.js';
import type { BuildConfiguration, BuildProgressUpdate } from '../types/buildMonitoringTypes.js';

describe('BuildMonitoringService', () => {
  let service: BuildMonitoringService;

  beforeEach(() => {
    service = new BuildMonitoringService();
  });

  describe('startBuild', () => {
    test('should initialize a new build', () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-123',
        projectPath: '/test/project',
        installCommand: 'npm install',
        buildCommand: 'npm run build',
        monitoringOptions: {
          trackProgress: true,
          trackMetrics: true,
          trackBottlenecks: true
        }
      };

      // Act
      const buildInfo = service.startBuild(config);

      // Assert
      expect(buildInfo.buildId).toBe('build-123');
      expect(buildInfo.status).toBe('initializing');
      expect(buildInfo.overallProgress).toBe(0);
      expect(buildInfo.phases.length).toBeGreaterThan(0);
      expect(buildInfo.startTime).toBeInstanceOf(Date);
    });

    test('should initialize all build phases', () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-456',
        projectPath: '/test/project',
        monitoringOptions: {}
      };

      // Act
      const buildInfo = service.startBuild(config);

      // Assert
      expect(buildInfo.phases).toHaveLength(4);
      expect(buildInfo.phases.map(p => p.name)).toEqual([
        'install',
        'build',
        'test',
        'deploy'
      ]);
      expect(buildInfo.phases.every(p => p.status === 'pending')).toBe(true);
    });
  });

  describe('updateProgress', () => {
    test('should update build progress', () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-789',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      service.updateProgress('build-789', {
        phase: 'install',
        progress: 25,
        message: 'Installing dependencies',
        status: 'installing'
      });

      // Assert
      const status = service.getCurrentStatus('build-789');
      expect(status).resolves.toMatchObject({
        buildId: 'build-789',
        overallProgress: 25,
        status: 'installing',
        currentPhase: 'install'
      });
    });

    test('should update phase status', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-101',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      service.updateProgress('build-101', {
        phase: 'install',
        status: 'installing'
      });

      // Assert
      const status = await service.getCurrentStatus('build-101');
      const installPhase = status?.phases.find(p => p.name === 'install');
      expect(installPhase?.status).toBe('installing');
      expect(installPhase?.startTime).toBeInstanceOf(Date);
    });

    test('should handle missing build gracefully', () => {
      // Act & Assert - should not throw
      expect(() => {
        service.updateProgress('nonexistent', {
          progress: 50,
          message: 'Test'
        });
      }).not.toThrow();
    });
  });

  describe('completePhase', () => {
    test('should complete a phase successfully', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-202',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);
      service.updateProgress('build-202', {
        phase: 'install',
        status: 'installing'
      });

      // Small delay to ensure measurable duration
      await new Promise(resolve => setTimeout(resolve, 5));

      // Act
      service.completePhase('build-202', 'install', true);

      // Assert
      const status = await service.getCurrentStatus('build-202');
      const installPhase = status?.phases.find(p => p.name === 'install');
      expect(installPhase?.status).toBe('completed');
      expect(installPhase?.progress).toBe(100);
      expect(installPhase?.duration).toBeGreaterThanOrEqual(0);
    });

    test('should update overall progress when phase completes', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-303',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      service.updateProgress('build-303', { phase: 'install', status: 'installing' });
      service.completePhase('build-303', 'install', true);

      // Assert
      const status = await service.getCurrentStatus('build-303');
      expect(status?.overallProgress).toBe(25); // 1 of 4 phases complete
    });

    test('should fail build when phase fails', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-404',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);
      service.updateProgress('build-404', { phase: 'build', status: 'building' });

      // Act
      service.completePhase('build-404', 'build', false);

      // Assert
      const status = await service.getCurrentStatus('build-404');
      expect(status?.status).toBe('failed');
    });
  });

  describe('completeBuild', () => {
    test('should complete build successfully', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-505',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      service.completeBuild('build-505', true);

      // Assert
      const status = await service.getCurrentStatus('build-505');
      expect(status?.status).toBe('completed');
      expect(status?.overallProgress).toBe(100);
      expect(status?.endTime).toBeInstanceOf(Date);
    });

    test('should calculate metrics on completion', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-606',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);
      service.updateProgress('build-606', { phase: 'install', status: 'installing' });
      
      // Small delay to ensure measurable duration
      await new Promise(resolve => setTimeout(resolve, 5));
      
      service.completePhase('build-606', 'install', true);

      // Act
      service.completeBuild('build-606', true);

      // Assert
      const status = await service.getCurrentStatus('build-606');
      expect(status?.metrics).toBeDefined();
      expect(status?.metrics.totalDuration).toBeGreaterThanOrEqual(0);
    });

    test('should detect bottlenecks on completion', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-707',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Simulate slow install phase
      service.updateProgress('build-707', { phase: 'install', status: 'installing' });
      await new Promise(resolve => setTimeout(resolve, 10)); // Small delay
      service.completePhase('build-707', 'install', true);

      // Act
      service.completeBuild('build-707', true);

      // Assert
      const status = await service.getCurrentStatus('build-707');
      expect(status?.bottlenecks).toBeDefined();
      expect(Array.isArray(status?.bottlenecks)).toBe(true);
    });

    test('should add to history on completion', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-808',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      service.completeBuild('build-808', true);
      const history = await service.getHistory();

      // Assert
      expect(history.length).toBeGreaterThan(0);
      expect(history[0].buildId).toBe('build-808');
      expect(history[0].success).toBe(true);
    });
  });

  describe('getStatistics', () => {
    test('should return build statistics', async () => {
      // Arrange
      const config1: BuildConfiguration = {
        buildId: 'build-901',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      const config2: BuildConfiguration = {
        buildId: 'build-902',
        projectPath: '/test/project',
        monitoringOptions: {}
      };

      service.startBuild(config1);
      await new Promise(resolve => setTimeout(resolve, 5)); // Ensure measurable duration
      service.completeBuild('build-901', true);
      
      service.startBuild(config2);
      await new Promise(resolve => setTimeout(resolve, 5)); // Ensure measurable duration
      service.completeBuild('build-902', false);

      // Act
      const stats = await service.getStatistics();

      // Assert
      expect(stats.totalBuilds).toBe(2);
      expect(stats.successfulBuilds).toBe(1);
      expect(stats.failedBuilds).toBe(1);
      expect(stats.successRate).toBe(50);
      expect(stats.averageDuration).toBeGreaterThanOrEqual(0);
    });

    test('should handle empty history', async () => {
      // Act
      const stats = await service.getStatistics();

      // Assert
      expect(stats.totalBuilds).toBe(0);
      expect(stats.successRate).toBe(0);
    });
  });

  describe('analyzePerformance', () => {
    test('should analyze completed build performance', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-1001',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);
      service.updateProgress('build-1001', { phase: 'install', status: 'installing' });
      service.completePhase('build-1001', 'install', true);
      service.completeBuild('build-1001', true);

      // Act
      const analysis = await service.analyzePerformance('build-1001');

      // Assert
      expect(analysis).not.toBeNull();
      expect(analysis?.overallScore).toBeGreaterThanOrEqual(0);
      expect(analysis?.overallScore).toBeLessThanOrEqual(100);
      expect(analysis?.phaseScores).toBeDefined();
      expect(analysis?.bottlenecks).toBeDefined();
      expect(analysis?.recommendations).toBeDefined();
      expect(analysis?.comparison).toBeDefined();
    });

    test('should return null for nonexistent build', async () => {
      // Act
      const analysis = await service.analyzePerformance('nonexistent');

      // Assert
      expect(analysis).toBeNull();
    });

    test('should return null for incomplete build', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-1002',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      // Act
      const analysis = await service.analyzePerformance('build-1002');

      // Assert
      expect(analysis).toBeNull();
    });
  });

  describe('subscription', () => {
    test('should subscribe to build updates', (done) => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-1101',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      const updates: BuildProgressUpdate[] = [];
      const callback = (update: BuildProgressUpdate) => {
        updates.push(update);
        if (updates.length === 1) {
          expect(update.buildId).toBe('build-1101');
          expect(update.progress).toBe(50);
          done();
        }
      };

      // Act
      service.subscribe('build-1101', callback);
      service.updateProgress('build-1101', {
        progress: 50,
        message: 'Test update'
      });
    });

    test('should unsubscribe from build updates', () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-1102',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);

      let callCount = 0;
      const callback = () => { callCount++; };

      // Act
      service.subscribe('build-1102', callback);
      service.updateProgress('build-1102', { progress: 25 });
      service.unsubscribe('build-1102', callback);
      service.updateProgress('build-1102', { progress: 50 });

      // Assert
      expect(callCount).toBe(1); // Only first update before unsubscribe
    });
  });

  describe('generateVisualization', () => {
    test('should generate visualization data', async () => {
      // Arrange
      const config: BuildConfiguration = {
        buildId: 'build-1201',
        projectPath: '/test/project',
        monitoringOptions: {}
      };
      service.startBuild(config);
      service.updateProgress('build-1201', { phase: 'install', status: 'installing' });
      service.completePhase('build-1201', 'install', true);
      service.completeBuild('build-1201', true);

      // Act
      const viz = await service.generateVisualization('build-1201');

      // Assert
      expect(viz).not.toBeNull();
      expect(viz?.timeline).toBeDefined();
      expect(viz?.phaseBreakdown).toBeDefined();
      expect(viz?.bottleneckChart).toBeDefined();
    });

    test('should return null for nonexistent build', async () => {
      // Act
      const viz = await service.generateVisualization('nonexistent');

      // Assert
      expect(viz).toBeNull();
    });
  });
});
