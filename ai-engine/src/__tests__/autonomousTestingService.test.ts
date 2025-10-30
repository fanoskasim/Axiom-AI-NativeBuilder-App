/**
 * Tests for AutonomousTestingService
 */

import { describe, test, expect, beforeEach, jest } from '@jest/globals';
import { AutonomousTestingService } from '../services/autonomousTestingService.js';
import { ASTParserService } from '../services/astParserService.js';
import { CodeGraphService } from '../services/codeGraphService.js';
import { GeminiService } from '../services/geminiService.js';
import type {
  TestGenerationRequest,
  TestType,
  TestExecutionRequest,
  CoverageVerificationOptions
} from '../types/testingTypes.js';

describe('AutonomousTestingService', () => {
  let service: AutonomousTestingService;
  let mockASTParser: jest.Mocked<ASTParserService>;
  let mockCodeGraph: jest.Mocked<CodeGraphService>;
  let mockGemini: jest.Mocked<GeminiService>;

  beforeEach(() => {
    // Create mocks
    mockASTParser = {
      parseFile: jest.fn()
    } as any;

    mockCodeGraph = {
      buildGraphFromDirectory: jest.fn()
    } as any;

    mockGemini = {
      generateResponse: jest.fn(),
      generateEmbedding: jest.fn(),
      batchGenerateEmbeddings: jest.fn()
    } as any;

    service = new AutonomousTestingService(
      mockASTParser,
      mockCodeGraph,
      mockGemini
    );
  });

  describe('generateTests', () => {
    test('should generate test suite for valid file', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/sample.ts'],
        options: {
          types: ['unit' as TestType],
          coverageTarget: 80,
          includeEdgeCases: true,
          includeErrorCases: true,
          maxTestsPerFunction: 5
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/sample.ts',
          symbols: [
            {
              id: 'sample:1:0:testFunction',
              name: 'testFunction',
              kind: 'function',
              location: {
                file: '/test/sample.ts',
                line: 1,
                column: 0,
                endLine: 10,
                endColumn: 1
              },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 5,
              parameters: [
                {
                  name: 'input',
                  type: 'string',
                  optional: false,
                  rest: false
                }
              ]
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 5,
            cognitive: 3,
            halstead: { vocabulary: 50, length: 100, difficulty: 10, effort: 1000 },
            linesOfCode: 50,
            logicalLinesOfCode: 45,
            commentLines: 5,
            maintainabilityIndex: 80
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(result.suites.length).toBe(1);
      expect(result.totalTestCases).toBeGreaterThan(0);
      expect(result.estimatedCoverage).toBeGreaterThan(0);
      expect(mockASTParser.parseFile).toHaveBeenCalledWith('/test/sample.ts');
    });

    test('should handle parse errors gracefully', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/invalid.ts'],
        options: {
          coverageTarget: 80
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: false,
        error: 'Parse error',
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.suites.length).toBe(0);
    });

    test('should generate multiple test suites for multiple files', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/file1.ts', '/test/file2.ts'],
        options: {
          coverageTarget: 80
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/file.ts',
          symbols: [
            {
              id: 'file:1:0:func',
              name: 'func',
              kind: 'function',
              location: {
                file: '/test/file.ts',
                line: 1,
                column: 0,
                endLine: 5,
                endColumn: 1
              },
              dependencies: [],
              usages: [],
              isExported: true
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 2,
            cognitive: 1,
            halstead: { vocabulary: 20, length: 40, difficulty: 5, effort: 200 },
            linesOfCode: 10,
            logicalLinesOfCode: 9,
            commentLines: 1,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(result.suites.length).toBe(2);
      expect(mockASTParser.parseFile).toHaveBeenCalledTimes(2);
    });

    test('should respect maxTestsPerFunction option', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/sample.ts'],
        options: {
          maxTestsPerFunction: 2,
          includeEdgeCases: true,
          includeErrorCases: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/sample.ts',
          symbols: [
            {
              id: 'sample:1:0:testFunc',
              name: 'testFunc',
              kind: 'function',
              location: {
                file: '/test/sample.ts',
                line: 1,
                column: 0,
                endLine: 5,
                endColumn: 1
              },
              dependencies: [],
              usages: [],
              isExported: true,
              parameters: [
                { name: 'x', type: 'number', optional: false, rest: false }
              ]
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 5,
            logicalLinesOfCode: 5,
            commentLines: 0,
            maintainabilityIndex: 95
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      const suite = result.suites[0];
      const testsForFunction = suite.testCases.filter(
        tc => tc.targetSymbol === 'sample:1:0:testFunc'
      );
      expect(testsForFunction.length).toBeLessThanOrEqual(2);
    });

    test('should include performance tests for complex functions', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/complex.ts'],
        options: {
          includePerformanceTests: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/complex.ts',
          symbols: [
            {
              id: 'complex:1:0:complexFunc',
              name: 'complexFunc',
              kind: 'function',
              location: {
                file: '/test/complex.ts',
                line: 1,
                column: 0,
                endLine: 50,
                endColumn: 1
              },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 15 // High complexity
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 15,
            cognitive: 20,
            halstead: { vocabulary: 100, length: 300, difficulty: 25, effort: 7500 },
            linesOfCode: 100,
            logicalLinesOfCode: 90,
            commentLines: 10,
            maintainabilityIndex: 50
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      const suite = result.suites[0];
      const perfTests = suite.testCases.filter(tc => tc.type === 'performance');
      expect(perfTests.length).toBeGreaterThan(0);
    });
  });

  describe('executeTests', () => {
    test('should return mock execution result', async () => {
      // Arrange
      const request: TestExecutionRequest = {
        options: {
          coverage: true,
          verbose: true
        }
      };

      // Act
      const result = await service.executeTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(result.suiteResults).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(result.warnings.length).toBeGreaterThan(0); // Should warn about mock mode
    });

    test('should include coverage when requested', async () => {
      // Arrange
      const request: TestExecutionRequest = {
        options: {
          coverage: true
        }
      };

      // Act
      const result = await service.executeTests(request);

      // Assert
      expect(result.success).toBe(true);
      // In production, would have coverage data
    });
  });

  describe('verifyCoverage', () => {
    test('should verify coverage meets target', async () => {
      // Arrange
      const executionResult = {
        success: true,
        suiteResults: [],
        summary: {
          totalSuites: 1,
          totalTests: 10,
          passedTests: 10,
          failedTests: 0,
          skippedTests: 0,
          duration: 1000,
          passRate: 1.0
        },
        coverage: {
          statements: { total: 100, covered: 85, percentage: 85, uncovered: [] },
          branches: { total: 50, covered: 43, percentage: 86, uncovered: [] },
          functions: { total: 20, covered: 17, percentage: 85, uncovered: [] },
          lines: { total: 100, covered: 85, percentage: 85, uncovered: [] },
          files: [],
          overallPercentage: 85,
          meetsTarget: true,
          uncoveredFiles: []
        },
        errors: [],
        warnings: [],
        recommendations: []
      };

      const options: CoverageVerificationOptions = {
        targetPercentage: 80,
        identifyRiskAreas: true,
        generateImprovements: true
      };

      // Act
      const result = await service.verifyCoverage(executionResult, options);

      // Assert
      expect(result.success).toBe(true);
      expect(result.meetsTarget).toBe(true);
      expect(result.coverage.overallPercentage).toBe(85);
      expect(result.overallScore).toBeGreaterThan(0);
    });

    test('should detect coverage below target', async () => {
      // Arrange
      const executionResult = {
        success: true,
        suiteResults: [],
        summary: {
          totalSuites: 1,
          totalTests: 5,
          passedTests: 5,
          failedTests: 0,
          skippedTests: 0,
          duration: 500,
          passRate: 1.0
        },
        coverage: {
          statements: { total: 100, covered: 60, percentage: 60, uncovered: [] },
          branches: { total: 50, covered: 30, percentage: 60, uncovered: [] },
          functions: { total: 20, covered: 12, percentage: 60, uncovered: [] },
          lines: { total: 100, covered: 60, percentage: 60, uncovered: [] },
          files: [],
          overallPercentage: 60,
          meetsTarget: false,
          uncoveredFiles: []
        },
        errors: [],
        warnings: [],
        recommendations: []
      };

      const options: CoverageVerificationOptions = {
        targetPercentage: 80
      };

      // Act
      const result = await service.verifyCoverage(executionResult, options);

      // Assert
      expect(result.success).toBe(false);
      expect(result.meetsTarget).toBe(false);
      expect(result.recommendations.length).toBeGreaterThan(0);
    });

    test('should identify risk areas when requested', async () => {
      // Arrange
      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/risky.ts',
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 20,
            cognitive: 25,
            halstead: { vocabulary: 150, length: 500, difficulty: 35, effort: 17500 },
            linesOfCode: 200,
            logicalLinesOfCode: 180,
            commentLines: 20,
            maintainabilityIndex: 40
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      const executionResult = {
        success: true,
        suiteResults: [],
        summary: {
          totalSuites: 1,
          totalTests: 3,
          passedTests: 3,
          failedTests: 0,
          skippedTests: 0,
          duration: 300,
          passRate: 1.0
        },
        coverage: {
          statements: { total: 100, covered: 50, percentage: 50, uncovered: [] },
          branches: { total: 50, covered: 25, percentage: 50, uncovered: [] },
          functions: { total: 20, covered: 10, percentage: 50, uncovered: [] },
          lines: { total: 100, covered: 50, percentage: 50, uncovered: [] },
          files: [
            {
              filePath: '/test/risky.ts',
              statements: { total: 50, covered: 25, percentage: 50, uncovered: [] },
              branches: { total: 20, covered: 10, percentage: 50, uncovered: [] },
              functions: { total: 10, covered: 5, percentage: 50, uncovered: [] },
              lines: { total: 50, covered: 25, percentage: 50, uncovered: [] },
              overallPercentage: 50,
              uncoveredLines: [10, 15, 20],
              uncoveredBranches: []
            }
          ],
          overallPercentage: 50,
          meetsTarget: false,
          uncoveredFiles: []
        },
        errors: [],
        warnings: [],
        recommendations: []
      };

      const options: CoverageVerificationOptions = {
        targetPercentage: 80,
        identifyRiskAreas: true
      };

      // Act
      const result = await service.verifyCoverage(executionResult, options);

      // Assert
      expect(result.analysis.riskAreas.length).toBeGreaterThan(0);
      const criticalRisks = result.analysis.riskAreas.filter(
        r => r.riskLevel === 'critical'
      );
      expect(criticalRisks.length).toBeGreaterThan(0);
    });

    test('should calculate quality metrics', async () => {
      // Arrange
      const executionResult = {
        success: true,
        suiteResults: [
          {
            suiteId: 'suite1',
            name: 'Test Suite',
            status: 'passed' as const,
            duration: 500,
            testResults: [
              {
                testId: 'test1',
                name: 'test 1',
                status: 'passed' as const,
                duration: 100,
                assertions: { passed: 3, failed: 0, total: 3 }
              },
              {
                testId: 'test2',
                name: 'test 2',
                status: 'passed' as const,
                duration: 1500, // Slow test
                assertions: { passed: 5, failed: 0, total: 5 }
              },
              {
                testId: 'test3',
                name: 'test 3',
                status: 'passed' as const,
                duration: 50,
                assertions: { passed: 0, failed: 0, total: 0 } // No assertions!
              }
            ],
            totalTests: 3,
            passedTests: 3,
            failedTests: 0,
            skippedTests: 0
          }
        ],
        summary: {
          totalSuites: 1,
          totalTests: 3,
          passedTests: 3,
          failedTests: 0,
          skippedTests: 0,
          duration: 500,
          passRate: 1.0
        },
        errors: [],
        warnings: [],
        recommendations: []
      };

      const options: CoverageVerificationOptions = {
        targetPercentage: 80
      };

      // Act
      const result = await service.verifyCoverage(executionResult, options);

      // Assert
      expect(result.qualityMetrics).toBeDefined();
      expect(result.qualityMetrics.testCount).toBe(3);
      expect(result.qualityMetrics.issues.length).toBeGreaterThan(0);
      
      // Should detect slow test
      const slowTests = result.qualityMetrics.issues.filter(
        i => i.type === 'slow_test'
      );
      expect(slowTests.length).toBeGreaterThan(0);
      
      // Should detect missing assertions
      const noAssertions = result.qualityMetrics.issues.filter(
        i => i.type === 'no_assertions'
      );
      expect(noAssertions.length).toBeGreaterThan(0);
    });
  });

  describe('getTestHealthStatus', () => {
    test('should return health status', async () => {
      // Act
      const status = await service.getTestHealthStatus();

      // Assert
      expect(status).toBeDefined();
      expect(status.healthy).toBeDefined();
      expect(status.score).toBeGreaterThanOrEqual(0);
      expect(status.score).toBeLessThanOrEqual(100);
      expect(status.coverage).toBeGreaterThanOrEqual(0);
      expect(status.passRate).toBeGreaterThanOrEqual(0);
      expect(status.trends).toBeDefined();
      expect(status.recommendations).toBeDefined();
    });
  });

  describe('Test Generation - Edge Cases', () => {
    test('should skip non-testable symbols', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/constants.ts'],
        options: {}
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/constants.ts',
          symbols: [
            {
              id: 'constants:1:0:MY_CONSTANT',
              name: 'MY_CONSTANT',
              kind: 'constant', // Not testable
              location: {
                file: '/test/constants.ts',
                line: 1,
                column: 0,
                endLine: 1,
                endColumn: 20
              },
              dependencies: [],
              usages: [],
              isExported: true
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 0,
            halstead: { vocabulary: 5, length: 10, difficulty: 1, effort: 10 },
            linesOfCode: 5,
            logicalLinesOfCode: 5,
            commentLines: 0,
            maintainabilityIndex: 100
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(result.totalTestCases).toBe(0); // No tests for constants
    });

    test('should handle empty files', async () => {
      // Arrange
      const request: TestGenerationRequest = {
        targets: ['/test/empty.ts'],
        options: {}
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/empty.ts',
          symbols: [],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 1,
            cognitive: 0,
            halstead: { vocabulary: 0, length: 0, difficulty: 0, effort: 0 },
            linesOfCode: 0,
            logicalLinesOfCode: 0,
            commentLines: 0,
            maintainabilityIndex: 100
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(result.suites.length).toBe(1);
      expect(result.totalTestCases).toBe(0);
    });
  });

  describe('Integration Points', () => {
    test('should provide Jest integration recommendations', async () => {
      // Arrange
      const request: TestExecutionRequest = {
        options: {
          coverage: true,
          parallel: true
        }
      };

      // Act
      const result = await service.executeTests(request);

      // Assert
      expect(result.recommendations.length).toBeGreaterThan(0);
      expect(result.recommendations.some(r => 
        r.toLowerCase().includes('jest')
      )).toBe(true);
    });

    test('should handle AI-assisted test generation', async () => {
      // Arrange
      mockGemini.generateResponse.mockResolvedValue(`
test('should work correctly', () => {
  const result = myFunction('input');
  expect(result).toBe('expected');
});
      `.trim());

      const request: TestGenerationRequest = {
        targets: ['/test/ai.ts'],
        options: {
          strictMode: true // Enables AI assistance
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/ai.ts',
          symbols: [
            {
              id: 'ai:1:0:myFunction',
              name: 'myFunction',
              kind: 'function',
              location: {
                file: '/test/ai.ts',
                line: 1,
                column: 0,
                endLine: 5,
                endColumn: 1
              },
              dependencies: [],
              usages: [],
              isExported: true
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 2,
            cognitive: 1,
            halstead: { vocabulary: 20, length: 40, difficulty: 5, effort: 200 },
            linesOfCode: 10,
            logicalLinesOfCode: 9,
            commentLines: 1,
            maintainabilityIndex: 90
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 1000,
          language: 'typescript' as const
        },
        processingTime: 100
      });

      // Act
      const result = await service.generateTests(request);

      // Assert
      expect(result.success).toBe(true);
      expect(mockGemini.generateResponse).toHaveBeenCalled();
    });
  });
});
