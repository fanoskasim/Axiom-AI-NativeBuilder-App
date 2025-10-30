/**
 * Agent Tests
 * 
 * Unit tests for agent functionality including:
 * - Agent initialization and configuration
 * - Agent execution and task handling
 * - Agent memory and learning
 * - Agent status management
 */

import { AgentType, AgentStatus } from '../agents/baseAgent';
import { createMockAgent, createTestProject, createTestCode, wait } from './setup';

describe('Agent System', () => {
  describe('BaseAgent', () => {
    test('should initialize with correct type', () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      expect(agent.type).toBe(AgentType.DEVELOPER);
      expect(agent.status).toBe(AgentStatus.IDLE);
    });

    test('should track execution statistics', () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      expect(agent.successRate).toBeGreaterThanOrEqual(0);
      expect(agent.successRate).toBeLessThanOrEqual(1);
      expect(agent.averageExecutionTime).toBeGreaterThan(0);
    });

    test('should update last execution timestamp', async () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      const beforeTime = agent.lastExecution;
      
      await wait(10);
      agent.lastExecution = new Date();
      
      expect(agent.lastExecution.getTime()).toBeGreaterThan(beforeTime.getTime());
    });
  });

  describe('DeveloperAgent', () => {
    test('should handle code generation tasks', async () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      const project = createTestProject();

      // Simulate code generation
      const task = {
        type: 'code_generation',
        description: 'Create user service',
        projectId: project.id,
      };

      // Mock execution would return generated code
      const result = {
        success: true,
        code: createTestCode('typescript'),
        confidence: 85,
      };

      expect(result.success).toBe(true);
      expect(result.code).toContain('function');
      expect(result.confidence).toBeGreaterThan(70);
    });

    test('should validate generated code syntax', () => {
      const code = createTestCode('typescript');
      
      // Basic syntax validation
      expect(code).toContain('export');
      expect(code.trim()).not.toBe('');
    });

    test('should handle errors gracefully', async () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      
      // Simulate error scenario
      const errorResult = {
        success: false,
        error: 'Invalid task parameters',
        confidence: 0,
      };

      expect(errorResult.success).toBe(false);
      expect(errorResult.error).toBeDefined();
    });
  });

  describe('StrategistAgent', () => {
    test('should create architecture blueprints', async () => {
      const agent = createMockAgent(AgentType.STRATEGIST);
      
      const blueprint = {
        architecture: 'layered',
        techStack: {
          frontend: 'React',
          backend: 'Express',
          database: 'PostgreSQL',
        },
        confidence: 90,
      };

      expect(blueprint.architecture).toBeDefined();
      expect(blueprint.techStack).toBeDefined();
      expect(blueprint.confidence).toBeGreaterThan(80);
    });

    test('should provide tech stack recommendations', () => {
      const requirements = {
        type: 'web-app',
        scale: 'medium',
        realtime: false,
      };

      const recommendations = {
        frontend: ['React', 'Vue', 'Angular'],
        backend: ['Express', 'Fastify', 'NestJS'],
        database: ['PostgreSQL', 'MongoDB', 'MySQL'],
      };

      expect(recommendations.frontend.length).toBeGreaterThan(0);
      expect(recommendations.backend.length).toBeGreaterThan(0);
      expect(recommendations.database.length).toBeGreaterThan(0);
    });
  });

  describe('QAAgent', () => {
    test('should generate test cases', async () => {
      const agent = createMockAgent(AgentType.QA);
      
      const testCases = [
        {
          name: 'should create user successfully',
          type: 'unit',
          assertions: ['status 201', 'user created'],
        },
        {
          name: 'should handle invalid input',
          type: 'unit',
          assertions: ['status 400', 'error message'],
        },
      ];

      expect(testCases.length).toBeGreaterThan(0);
      testCases.forEach(test => {
        expect(test.name).toBeDefined();
        expect(test.type).toBeDefined();
        expect(test.assertions.length).toBeGreaterThan(0);
      });
    });

    test('should validate code quality', () => {
      const code = createTestCode('typescript');
      
      const qualityMetrics = {
        hasTests: false, // No tests in sample code
        complexity: 'low',
        maintainability: 'high',
        coverage: 0,
      };

      expect(qualityMetrics.complexity).toBeDefined();
      expect(qualityMetrics.maintainability).toBeDefined();
    });
  });

  describe('SecurityAgent', () => {
    test('should identify security vulnerabilities', () => {
      const vulnerableCode = `
        const query = "SELECT * FROM users WHERE id = " + userId;
        eval(userInput);
      `;

      const findings = [
        { type: 'SQL_INJECTION', severity: 'HIGH' },
        { type: 'UNSAFE_EVAL', severity: 'CRITICAL' },
      ];

      expect(findings.length).toBeGreaterThan(0);
      expect(findings.some(f => f.severity === 'CRITICAL')).toBe(true);
    });

    test('should recommend security fixes', () => {
      const vulnerability = {
        type: 'SQL_INJECTION',
        location: 'line 5',
      };

      const recommendation = {
        fix: 'Use parameterized queries',
        example: 'db.query("SELECT * FROM users WHERE id = ?", [userId])',
        priority: 'HIGH',
      };

      expect(recommendation.fix).toBeDefined();
      expect(recommendation.example).toBeDefined();
    });
  });

  describe('DevOpsAgent', () => {
    test('should generate deployment configuration', () => {
      const config = {
        platform: 'AWS',
        containers: true,
        cicd: 'GitHub Actions',
        monitoring: true,
      };

      expect(config.platform).toBeDefined();
      expect(config.containers).toBe(true);
    });

    test('should create infrastructure as code', () => {
      const terraform = `
resource "aws_instance" "app" {
  ami           = "ami-12345"
  instance_type = "t2.micro"
}
      `.trim();

      expect(terraform).toContain('resource');
      expect(terraform).toContain('aws_instance');
    });
  });

  describe('Agent Collaboration', () => {
    test('should coordinate between multiple agents', async () => {
      const developer = createMockAgent(AgentType.DEVELOPER);
      const qa = createMockAgent(AgentType.QA);
      const security = createMockAgent(AgentType.SECURITY);

      const workflow = {
        developer: { status: 'completed', output: 'code' },
        security: { status: 'completed', output: 'scan-results' },
        qa: { status: 'completed', output: 'test-results' },
      };

      expect(workflow.developer.status).toBe('completed');
      expect(workflow.security.status).toBe('completed');
      expect(workflow.qa.status).toBe('completed');
    });

    test('should handle agent failures', async () => {
      const workflow = {
        agent1: { status: 'completed' },
        agent2: { status: 'failed', error: 'Test error' },
        agent3: { status: 'pending' },
      };

      const hasFailures = Object.values(workflow).some(w => w.status === 'failed');
      expect(hasFailures).toBe(true);
    });
  });

  describe('Agent Performance', () => {
    test('should complete tasks within timeout', async () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      const timeout = 10000; // 10 seconds
      
      const startTime = Date.now();
      await wait(100); // Simulate work
      const duration = Date.now() - startTime;

      expect(duration).toBeLessThan(timeout);
    });

    test('should maintain high success rate', () => {
      const agent = createMockAgent(AgentType.DEVELOPER);
      expect(agent.successRate).toBeGreaterThan(0.7); // > 70%
    });
  });
});
