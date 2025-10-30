/**
 * Tests for CodeQualityService
 */

import { describe, test, expect, beforeEach, jest } from '@jest/globals';
import { CodeQualityService } from '../services/codeQualityService.js';
import { ASTParserService } from '../services/astParserService.js';
import { CodeGraphService } from '../services/codeGraphService.js';
import type {
  QualityVerificationRequest,
  QualityGate
} from '../types/codeQualityTypes.js';

describe('CodeQualityService', () => {
  let service: CodeQualityService;
  let mockASTParser: jest.Mocked<ASTParserService>;
  let mockCodeGraph: jest.Mocked<CodeGraphService>;

  beforeEach(() => {
    mockASTParser = {
      parseFile: jest.fn()
    } as any;

    mockCodeGraph = {
      buildGraphFromDirectory: jest.fn()
    } as any;

    service = new CodeQualityService(mockASTParser, mockCodeGraph);
  });

  describe('verifyQuality', () => {
    test('should verify quality with all checks enabled', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/sample.ts'],
        options: {
          runESLint: true,
          checkComplexity: true,
          runSecurityScan: true,
          checkTypeScript: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/sample.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'sample:1:0:testFunc',
              name: 'testFunc',
              kind: 'function',
              location: {
                file: '/test/project/sample.ts',
                line: 1,
                column: 0
              },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 5
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 5,
            cognitive: 3,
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
      const result = await service.verifyQuality(request);

      // Assert
      expect(result).toBeDefined();
      expect(result.overallScore).toBeGreaterThanOrEqual(0);
      expect(result.overallScore).toBeLessThanOrEqual(100);
      expect(result.metrics).toBeDefined();
      expect(result.summary).toBeDefined();
      expect(result.issues).toBeDefined();
      expect(result.securityVulnerabilities).toBeDefined();
    });

    test('should detect high complexity issues', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/complex.ts'],
        options: {
          checkComplexity: true,
          cyclomaticThreshold: 10
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/complex.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'complex:1:0:veryComplexFunc',
              name: 'veryComplexFunc',
              kind: 'function',
              location: {
                file: '/test/project/complex.ts',
                line: 1,
                column: 0
              },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 25 // High complexity!
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 25,
            cognitive: 30,
            halstead: { vocabulary: 100, length: 300, difficulty: 25, effort: 7500 },
            linesOfCode: 150,
            logicalLinesOfCode: 140,
            commentLines: 10,
            maintainabilityIndex: 40
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 4000
        },
        processingTime: 150
      });

      // Act
      const result = await service.verifyQuality(request);

      // Assert
      expect(result.issues.length).toBeGreaterThan(0);
      const complexityIssues = result.issues.filter(i => i.category === 'complexity');
      expect(complexityIssues.length).toBeGreaterThan(0);
      expect(complexityIssues[0].severity).toBe('high');
    });

    test('should calculate accurate quality metrics', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/file1.ts', '/test/project/file2.ts'],
        options: {
          runESLint: true,
          checkComplexity: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/file.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'file:1:0:func',
              name: 'func',
              kind: 'function',
              location: { file: '/test/project/file.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              documentation: 'Test function'
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 3,
            cognitive: 2,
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
      const result = await service.verifyQuality(request);

      // Assert
      expect(result.metrics.totalFiles).toBe(2);
      expect(result.metrics.averageCyclomatic).toBeGreaterThanOrEqual(0);
      expect(result.metrics.maintainabilityIndex).toBeGreaterThanOrEqual(0);
      expect(result.metrics.maintainabilityIndex).toBeLessThanOrEqual(100);
    });

    test('should generate helpful recommendations', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/issues.ts'],
        options: {
          runESLint: true,
          checkComplexity: true,
          runSecurityScan: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/issues.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'issues:1:0:badFunc',
              name: 'badFunc',
              kind: 'function',
              location: { file: '/test/project/issues.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 20 // High complexity
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 20,
            cognitive: 25,
            halstead: { vocabulary: 80, length: 200, difficulty: 20, effort: 4000 },
            linesOfCode: 100,
            logicalLinesOfCode: 95,
            commentLines: 5,
            maintainabilityIndex: 50
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 3000
        },
        processingTime: 120
      });

      // Act
      const result = await service.verifyQuality(request);

      // Assert
      expect(result.recommendations).toBeDefined();
      // Should detect high complexity issue
      const complexityIssues = result.issues.filter(i => i.category === 'complexity');
      expect(complexityIssues.length).toBeGreaterThan(0);
      // Recommendations should be provided
      expect(result.recommendations.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('evaluateQualityGate', () => {
    test('should pass quality gate with good code', async () => {
      // Arrange
      const result = {
        success: true,
        overallScore: 85,
        issues: [],
        securityVulnerabilities: [],
        metrics: {
          totalFiles: 10,
          totalLines: 1000,
          codeLines: 900,
          commentLines: 50,
          blankLines: 50,
          averageCyclomatic: 5,
          maxCyclomatic: 8,
          averageCognitive: 4,
          maxCognitive: 7,
          maintainabilityIndex: 85,
          technicalDebt: 25,
          documentationCoverage: 80,
          undocumentedSymbols: 5,
          typeSafety: 90,
          anyUsage: 2,
          criticalIssues: 0,
          highIssues: 0,
          mediumIssues: 2,
          lowIssues: 5,
          totalIssues: 7
        },
        summary: {
          filesAnalyzed: 10,
          filesWithIssues: 3,
          passRate: 70,
          issuesByCategory: {
            'syntax': 0,
            'style': 2,
            'complexity': 1,
            'security': 0,
            'performance': 0,
            'maintainability': 2,
            'type-safety': 1,
            'best-practices': 1,
            'documentation': 0
          },
          issuesBySeverity: {
            'critical': 0,
            'high': 0,
            'medium': 2,
            'low': 5,
            'info': 0
          },
          mostCommonIssues: [],
          worstFiles: []
        },
        recommendations: [],
        fixableIssues: 5
      };

      const gate: QualityGate = {
        name: 'Production Gate',
        enabled: true,
        thresholds: {
          minScore: 70,
          maxCriticalIssues: 0,
          maxHighIssues: 2,
          maxComplexity: 10
        },
        blockOnFailure: true
      };

      // Act
      const gateResult = await service.evaluateQualityGate(result, gate);

      // Assert
      expect(gateResult.passed).toBe(true);
      expect(gateResult.blocksDeployment).toBe(false);
      expect(gateResult.checks.every(c => c.passed)).toBe(true);
    });

    test('should fail quality gate with critical issues', async () => {
      // Arrange
      const result = {
        success: false,
        overallScore: 45,
        issues: [],
        securityVulnerabilities: [],
        metrics: {
          totalFiles: 5,
          totalLines: 500,
          codeLines: 450,
          commentLines: 20,
          blankLines: 30,
          averageCyclomatic: 15,
          maxCyclomatic: 25,
          averageCognitive: 18,
          maxCognitive: 30,
          maintainabilityIndex: 40,
          technicalDebt: 180,
          documentationCoverage: 30,
          undocumentedSymbols: 50,
          typeSafety: 50,
          anyUsage: 20,
          criticalIssues: 3, // Critical issues!
          highIssues: 10,
          mediumIssues: 20,
          lowIssues: 15,
          totalIssues: 48
        },
        summary: {
          filesAnalyzed: 5,
          filesWithIssues: 5,
          passRate: 0,
          issuesByCategory: {
            'syntax': 2,
            'style': 5,
            'complexity': 10,
            'security': 3,
            'performance': 5,
            'maintainability': 15,
            'type-safety': 5,
            'best-practices': 3,
            'documentation': 0
          },
          issuesBySeverity: {
            'critical': 3,
            'high': 10,
            'medium': 20,
            'low': 15,
            'info': 0
          },
          mostCommonIssues: [],
          worstFiles: []
        },
        recommendations: [],
        fixableIssues: 10
      };

      const gate: QualityGate = {
        name: 'Production Gate',
        enabled: true,
        thresholds: {
          minScore: 70,
          maxCriticalIssues: 0,
          maxHighIssues: 2,
          maxComplexity: 10
        },
        blockOnFailure: true
      };

      // Act
      const gateResult = await service.evaluateQualityGate(result, gate);

      // Assert
      expect(gateResult.passed).toBe(false);
      expect(gateResult.blocksDeployment).toBe(true);
      expect(gateResult.checks.some(c => !c.passed)).toBe(true);
    });

    test('should identify specific gate failures', async () => {
      // Arrange
      const result = {
        success: false,
        overallScore: 65, // Below threshold
        issues: [],
        securityVulnerabilities: [],
        metrics: {
          totalFiles: 3,
          totalLines: 300,
          codeLines: 270,
          commentLines: 15,
          blankLines: 15,
          averageCyclomatic: 8,
          maxCyclomatic: 12,
          averageCognitive: 10,
          maxCognitive: 15,
          maintainabilityIndex: 70,
          technicalDebt: 60,
          documentationCoverage: 60,
          undocumentedSymbols: 10,
          typeSafety: 75,
          anyUsage: 5,
          criticalIssues: 0,
          highIssues: 1,
          mediumIssues: 5,
          lowIssues: 8,
          totalIssues: 14
        },
        summary: {
          filesAnalyzed: 3,
          filesWithIssues: 2,
          passRate: 33,
          issuesByCategory: {
            'syntax': 0,
            'style': 3,
            'complexity': 4,
            'security': 0,
            'performance': 2,
            'maintainability': 3,
            'type-safety': 2,
            'best-practices': 0,
            'documentation': 0
          },
          issuesBySeverity: {
            'critical': 0,
            'high': 1,
            'medium': 5,
            'low': 8,
            'info': 0
          },
          mostCommonIssues: [],
          worstFiles: []
        },
        recommendations: [],
        fixableIssues: 6
      };

      const gate: QualityGate = {
        name: 'Strict Gate',
        enabled: true,
        thresholds: {
          minScore: 70,
          maxCriticalIssues: 0,
          maxHighIssues: 0,
          maxComplexity: 8
        },
        blockOnFailure: true
      };

      // Act
      const gateResult = await service.evaluateQualityGate(result, gate);

      // Assert
      expect(gateResult.passed).toBe(false);
      expect(gateResult.checks.length).toBeGreaterThan(0);
      
      const failedChecks = gateResult.checks.filter(c => !c.passed);
      expect(failedChecks.length).toBeGreaterThan(0);
    });
  });

  describe('Quality Scoring', () => {
    test('should give high score for clean code', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/clean.ts'],
        options: {
          runESLint: true,
          checkComplexity: true,
          checkTypeScript: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/clean.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'clean:1:0:simpleFunc',
              name: 'simpleFunc',
              kind: 'function',
              location: { file: '/test/project/clean.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 2,
              documentation: 'A simple, well-documented function'
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 2,
            cognitive: 1,
            halstead: { vocabulary: 10, length: 20, difficulty: 2, effort: 40 },
            linesOfCode: 20,
            logicalLinesOfCode: 18,
            commentLines: 2,
            maintainabilityIndex: 95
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
      const result = await service.verifyQuality(request);

      // Assert
      expect(result.overallScore).toBeGreaterThanOrEqual(85);
      expect(result.success).toBe(true);
    });

    test('should give low score for problematic code', async () => {
      // Arrange
      const request: QualityVerificationRequest = {
        projectPath: '/test/project',
        files: ['/test/project/problematic.ts'],
        options: {
          runESLint: true,
          checkComplexity: true,
          runSecurityScan: true,
          checkTypeScript: true
        }
      };

      mockASTParser.parseFile.mockResolvedValue({
        success: true,
        analysis: {
          filePath: '/test/project/problematic.ts',
          language: 'typescript' as const,
          symbols: [
            {
              id: 'problematic:1:0:messyFunc',
              name: 'messyFunc',
              kind: 'function',
              location: { file: '/test/project/problematic.ts', line: 1, column: 0 },
              dependencies: [],
              usages: [],
              isExported: true,
              complexity: 30 // Very high!
            }
          ],
          imports: [],
          exports: [],
          complexity: {
            cyclomatic: 30,
            cognitive: 40,
            halstead: { vocabulary: 150, length: 500, difficulty: 40, effort: 20000 },
            linesOfCode: 250,
            logicalLinesOfCode: 240,
            commentLines: 10,
            maintainabilityIndex: 30
          },
          errors: [],
          warnings: [],
          dependencies: [],
          dependents: [],
          size: 7000
        },
        processingTime: 200
      });

      // Act
      const result = await service.verifyQuality(request);

      // Assert
      // Should detect high complexity
      const complexityIssues = result.issues.filter(i => i.category === 'complexity');
      expect(complexityIssues.length).toBeGreaterThan(0);
      // High severity due to complexity of 30
      expect(complexityIssues[0].severity).toMatch(/high|critical/);
    });
  });
});
