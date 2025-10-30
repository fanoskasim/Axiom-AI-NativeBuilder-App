/**
 * Tests for ProductionReadinessService
 */

import { describe, test, expect, beforeEach, jest } from '@jest/globals';
import { ProductionReadinessService } from '../services/productionReadinessService.js';
import { ASTParserService } from '../services/astParserService.js';
import type { ProductionReadinessRequest } from '../types/productionReadinessTypes.js';

describe('ProductionReadinessService', () => {
  let service: ProductionReadinessService;
  let mockASTParser: jest.Mocked<ASTParserService>;

  beforeEach(() => {
    mockASTParser = {
      parseFile: jest.fn()
    } as any;

    service = new ProductionReadinessService(mockASTParser);
  });

  describe('verifyReadiness', () => {
    test('should verify production readiness with all checks', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          checkErrorHandling: true,
          checkLogging: true,
          checkMonitoring: true,
          checkSecurity: true,
          checkPerformance: true,
          checkDocumentation: true,
          checkTesting: true,
          checkDeployment: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'index:1:0:handler',
              name: 'handler',
              kind: 'function',
              location: { file: '/test/project/index.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              isAsync: true,
              documentation: 'Request handler'
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 3,
            cognitive: 2,
            halstead: { vocabulary: 20, length: 50, difficulty: 5, effort: 250 },
            linesOfCode: 50,
            logicalLinesOfCode: 45,
            commentLines: 5,
            maintainabilityIndex: 85
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1500
        },
        processingTime: 100
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result).toBeDefined();
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.environment).toBeDefined();
      expect(result.logging).toBeDefined();
      expect(result.monitoring).toBeDefined();
      expect(result.security).toBeDefined();
      expect(result.documentation).toBeDefined();
      expect(result.testing).toBeDefined();
      expect(result.deployment).toBeDefined();
      expect(result.summary).toBeDefined();
    });

    test('should identify critical blockers', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          checkSecurity: true,
          requiredEnvVars: ['DATABASE_URL', 'API_KEY', 'SECRET_KEY']
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.blockers).toBeDefined();
      expect(result.blockers.length).toBeGreaterThan(0); // Should have missing env var blockers
      expect(result.ready).toBe(false);
    });

    test('should calculate readiness score', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          checkSecurity: true,
          checkTesting: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'index:1:0:func',
              name: 'func',
              kind: 'function',
              location: { file: '/test/project/index.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              documentation: 'Well documented function'
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 2,
            cognitive: 1,
            halstead: { vocabulary: 15, length: 30, difficulty: 3, effort: 90 },
            linesOfCode: 30,
            logicalLinesOfCode: 28,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 800
        },
        processingTime: 80
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.score).toBeGreaterThanOrEqual(0);
      expect(result.score).toBeLessThanOrEqual(100);
      expect(result.summary.environmentScore).toBeDefined();
      expect(result.summary.securityScore).toBeDefined();
      expect(result.summary.testingScore).toBeDefined();
    });

    test('should generate deployment checklist', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          checkSecurity: true,
          checkTesting: true,
          checkDocumentation: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);
      const checklist = await service.generateChecklist(result);

      // Assert
      expect(checklist).toBeDefined();
      expect(checklist.items.length).toBeGreaterThan(0);
      expect(checklist.completionRate).toBeGreaterThanOrEqual(0);
      expect(checklist.completionRate).toBeLessThanOrEqual(100);
      expect(checklist.readyToDeploy).toBeDefined();
    });

    test('should provide actionable recommendations', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          checkSecurity: true,
          checkTesting: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.recommendations).toBeDefined();
      expect(Array.isArray(result.recommendations)).toBe(true);
      expect(result.deploymentGuidance).toBeDefined();
      expect(Array.isArray(result.deploymentGuidance)).toBe(true);
    });
  });

  describe('Category Checks', () => {
    test('should check environment configuration', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkEnvironment: true,
          requiredEnvVars: ['NODE_ENV', 'DATABASE_URL']
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.environment.length).toBeGreaterThan(0);
      expect(result.environment.some(e => e.name === 'NODE_ENV')).toBe(true);
      expect(result.environment.some(e => e.name === 'DATABASE_URL')).toBe(true);
    });

    test('should check security configuration', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkSecurity: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.security).toBeDefined();
      expect(result.security.secretsManagement).toBeDefined();
      expect(['environment', 'vault', 'hardcoded', 'none']).toContain(result.security.secretsManagement);
    });

    test('should check testing readiness', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkTesting: true,
          minTestCoverage: 70
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.testing).toBeDefined();
      expect(result.testing.testCoverage).toBeGreaterThanOrEqual(0);
      expect(result.testing.hasTests).toBeDefined();
    });

    test('should check documentation quality', async () => {
      // Arrange
      const request: ProductionReadinessRequest = {
        projectPath: '/test/project',
        options: {
          checkDocumentation: true,
          minDocumentation: 60
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/index.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'index:1:0:func',
              name: 'func',
              kind: 'function',
              location: { file: '/test/project/index.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              documentation: 'Documented function'
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 500
        },
        processingTime: 50
      });

      // Act
      const result = await service.verifyReadiness(request);

      // Assert
      expect(result.documentation).toBeDefined();
      expect(result.documentation.codeDocumentation).toBeGreaterThanOrEqual(0);
      expect(result.documentation.codeDocumentation).toBeLessThanOrEqual(100);
    });
  });
});
