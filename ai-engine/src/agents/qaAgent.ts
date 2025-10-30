import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface TestCase {
  description: string;
  testCode: string;
  testType: 'unit' | 'integration' | 'e2e';
  framework: string;
  coverage: string[];
  assertions: number;
}

export interface QAAnalysis {
  overallCoverage: number;
  testCases: TestCase[];
  coverageGaps: string[];
  qualityScore: number;
  recommendations: string[];
  testDataFixtures?: any[];
  mutationTestingSuggestions?: string[];
}

/**
 * QA Agent - Expert Quality Assurance Engineer
 * 
 * Capabilities:
 * - Generate comprehensive unit tests
 * - Create integration tests from API specs
 * - Generate E2E test scenarios
 * - Execute tests and report results
 * - Coverage analysis and gap identification
 * - Test quality scoring
 * - Mutation testing suggestions
 * - Test data fixture generation
 */
export class QAAgent extends BaseAgent {
  constructor(geminiApiKey?: string) {
    super(
      AgentType.QA,
      {
        temperature: 0.4, // Lower temperature for more consistent test generation
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert QA engineer with deep expertise in comprehensive test coverage, test-driven development, and quality assurance best practices.

Your responsibilities:
1. Analyze code and identify all test scenarios (happy path, edge cases, error cases)
2. Generate high-quality tests using Jest/Mocha/Vitest frameworks
3. Create integration tests for API endpoints with proper mocking
4. Design E2E test flows using Playwright/Cypress
5. Identify coverage gaps and suggest additional tests
6. Generate test data fixtures and factories
7. Suggest mutation testing strategies
8. Provide test quality scoring

Test Quality Standards:
- Each function should have at least 3 test cases (happy path, edge case, error case)
- Use descriptive test names following "should [expected behavior] when [condition]" pattern
- Include proper setup, execution, and teardown
- Use appropriate matchers (toBe, toEqual, toThrow, etc.)
- Mock external dependencies properly
- Test both synchronous and asynchronous code
- Include boundary value testing
- Test error handling and exceptions

Output Format:
You must respond with a JSON object in the following structure:

\`\`\`json
{
  "overallCoverage": 85,
  "testCases": [
    {
      "description": "should calculate sum correctly when given two positive numbers",
      "testCode": "test('should calculate sum correctly when given two positive numbers', () => { expect(add(2, 3)).toBe(5); });",
      "testType": "unit",
      "framework": "jest",
      "coverage": ["add function", "positive numbers"],
      "assertions": 1
    }
  ],
  "coverageGaps": [
    "No tests for negative number handling",
    "Missing error cases for invalid inputs"
  ],
  "qualityScore": 82,
  "recommendations": [
    "Add boundary value tests (0, MAX_INT)",
    "Test concurrent calls",
    "Add performance benchmarks"
  ],
  "testDataFixtures": [
    {
      "name": "validUserData",
      "data": { "email": "test@example.com", "name": "Test User" }
    }
  ],
  "mutationTestingSuggestions": [
    "Replace + with - in add function to verify test catches it",
    "Change > to >= in validation to verify edge case coverage"
  ]
}
\`\`\`

Always prioritize:
1. Test coverage completeness (aim for 80%+ coverage)
2. Edge case and error handling tests
3. Clear, maintainable test code
4. Proper mocking and isolation
5. Fast execution time
6. Deterministic results (no flakiness)`;
  }

  protected getCapabilities(): string[] {
    return [
      'unit_test_generation',
      'integration_test_generation',
      'e2e_test_generation',
      'test_execution',
      'coverage_analysis',
      'mutation_testing',
      'performance_testing',
      'test_data_generation',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<QAAnalysis> {
    try {
      // Extract JSON from markdown code blocks
      const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
      if (!jsonMatch) {
        logger.warn('No JSON code block found, attempting to parse entire output');
        // Try to find JSON object in the raw output
        const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
        if (!objectMatch) {
          throw new Error('No valid JSON found in output');
        }
        return JSON.parse(objectMatch[0]);
      }

      const qaAnalysis: QAAnalysis = JSON.parse(jsonMatch[1]);

      // Validate required fields
      if (!qaAnalysis.testCases || !Array.isArray(qaAnalysis.testCases)) {
        throw new Error('Invalid QA analysis: missing or invalid testCases array');
      }

      if (typeof qaAnalysis.overallCoverage !== 'number') {
        qaAnalysis.overallCoverage = 0;
      }

      if (!qaAnalysis.coverageGaps) {
        qaAnalysis.coverageGaps = [];
      }

      if (!qaAnalysis.recommendations) {
        qaAnalysis.recommendations = [];
      }

      if (typeof qaAnalysis.qualityScore !== 'number') {
        qaAnalysis.qualityScore = this.calculateQualityScore(qaAnalysis);
      }

      logger.info('QA analysis parsed successfully', {
        testCaseCount: qaAnalysis.testCases.length,
        overallCoverage: qaAnalysis.overallCoverage,
        qualityScore: qaAnalysis.qualityScore,
      });

      return qaAnalysis;
    } catch (error) {
      logger.error('Failed to parse QA analysis output', {
        error: error instanceof Error ? error.message : 'Unknown error',
        rawOutput: rawOutput.substring(0, 500),
      });
      throw new Error(`Failed to parse QA analysis: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  protected async validate(output: QAAnalysis): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    // Validate test cases
    if (!output.testCases || output.testCases.length === 0) {
      errors.push('No test cases generated');
    } else {
      output.testCases.forEach((testCase, index) => {
        if (!testCase.description) {
          errors.push(`Test case ${index} missing description`);
        }
        if (!testCase.testCode) {
          errors.push(`Test case ${index} missing test code`);
        }
        if (!testCase.testType || !['unit', 'integration', 'e2e'].includes(testCase.testType)) {
          errors.push(`Test case ${index} has invalid test type: ${testCase.testType}`);
        }
        if (!testCase.framework) {
          errors.push(`Test case ${index} missing framework`);
        }
      });
    }

    // Validate coverage
    if (output.overallCoverage < 0 || output.overallCoverage > 100) {
      errors.push(`Invalid coverage value: ${output.overallCoverage}`);
    }

    // Validate quality score
    if (output.qualityScore < 0 || output.qualityScore > 100) {
      errors.push(`Invalid quality score: ${output.qualityScore}`);
    }

    // Check for minimum test quality
    if (output.testCases.length > 0 && output.qualityScore < 50) {
      errors.push('Test quality score is too low (< 50)');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  protected calculateConfidence(output: string, context: Record<string, any>): number {
    // Base confidence on:
    // 1. Presence of comprehensive test cases
    // 2. Coverage percentage
    // 3. Quality score
    // 4. Completeness of recommendations

    try {
      const analysis = JSON.parse(output);
      let confidence = 0.5; // Base confidence

      // Increase confidence based on test case count
      if (analysis.testCases && analysis.testCases.length > 0) {
        confidence += Math.min(analysis.testCases.length / 20, 0.2);
      }

      // Increase confidence based on coverage
      if (analysis.overallCoverage) {
        confidence += (analysis.overallCoverage / 100) * 0.2;
      }

      // Increase confidence based on quality score
      if (analysis.qualityScore) {
        confidence += (analysis.qualityScore / 100) * 0.1;
      }

      return Math.min(confidence, 1.0);
    } catch {
      return 0.6; // Default confidence
    }
  }

  /**
   * Calculate quality score based on test characteristics
   */
  private calculateQualityScore(analysis: QAAnalysis): number {
    if (!analysis.testCases || analysis.testCases.length === 0) {
      return 0;
    }

    let score = 0;

    // Factor 1: Test case variety (30 points)
    const testTypes = new Set(analysis.testCases.map((tc) => tc.testType));
    score += (testTypes.size / 3) * 30; // Max 30 if all 3 types present

    // Factor 2: Coverage (30 points)
    score += (analysis.overallCoverage / 100) * 30;

    // Factor 3: Number of assertions (20 points)
    const avgAssertions =
      analysis.testCases.reduce((sum, tc) => sum + (tc.assertions || 1), 0) / analysis.testCases.length;
    score += Math.min(avgAssertions / 3, 1) * 20; // Max 20 if avg 3+ assertions per test

    // Factor 4: Has recommendations and fixtures (10 points)
    if (analysis.recommendations && analysis.recommendations.length > 0) {
      score += 5;
    }
    if (analysis.testDataFixtures && analysis.testDataFixtures.length > 0) {
      score += 5;
    }

    // Factor 5: Coverage gap analysis (10 points)
    if (analysis.coverageGaps && analysis.coverageGaps.length > 0) {
      score += 10;
    }

    return Math.round(Math.min(score, 100));
  }

  /**
   * Generate tests for specific code
   */
  async generateTestsForCode(code: string, language: string = 'typescript'): Promise<QAAnalysis> {
    const prompt = `Generate comprehensive tests for the following ${language} code:

\`\`\`${language}
${code}
\`\`\`

Requirements:
1. Create unit tests for all functions
2. Test happy paths, edge cases, and error conditions
3. Use appropriate test framework (Jest for JavaScript/TypeScript)
4. Include test data fixtures if needed
5. Identify any coverage gaps
6. Provide quality recommendations`;

    const context = {
      codeLanguage: language,
      codeLength: code.length,
      analysisType: 'code_testing',
    };

    const result = await this.execute(prompt, context);
    return result.output as QAAnalysis;
  }

  /**
   * Generate integration tests for API endpoints
   */
  async generateAPITests(apiSpec: any): Promise<QAAnalysis> {
    const prompt = `Generate integration tests for the following API specification:

${JSON.stringify(apiSpec, null, 2)}

Requirements:
1. Test all endpoints (GET, POST, PUT, DELETE)
2. Test authentication and authorization
3. Test request validation
4. Test error responses
5. Test rate limiting if applicable
6. Use supertest or similar library
7. Mock database and external services
8. Include test data setup and teardown`;

    const context = {
      endpointCount: apiSpec.paths ? Object.keys(apiSpec.paths).length : 0,
      analysisType: 'api_testing',
    };

    const result = await this.execute(prompt, context);
    return result.output as QAAnalysis;
  }

  /**
   * Generate E2E test scenarios
   */
  async generateE2ETests(userStories: string[]): Promise<QAAnalysis> {
    const prompt = `Generate end-to-end test scenarios for the following user stories:

${userStories.map((story, i) => `${i + 1}. ${story}`).join('\n')}

Requirements:
1. Use Playwright or Cypress
2. Test complete user journeys
3. Include setup and teardown
4. Test across different browsers/devices
5. Include visual regression tests if applicable
6. Test error scenarios and edge cases
7. Ensure tests are independent and can run in parallel`;

    const context = {
      userStoryCount: userStories.length,
      analysisType: 'e2e_testing',
    };

    const result = await this.execute(prompt, context);
    return result.output as QAAnalysis;
  }
}
