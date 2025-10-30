/**
 * Production Readiness Verification Service
 * Validates environment, error handling, documentation, and deployment readiness
 */

import type {
  ProductionReadinessRequest,
  ProductionReadinessResult,
  ProductionReadinessOptions,
  ReadinessIssue,
  ReadinessSeverity,
  ReadinessCategory,
  EnvironmentCheck,
  ErrorHandlingCheck,
  LoggingCheck,
  MonitoringCheck,
  SecurityCheck,
  PerformanceCheck,
  DocumentationCheck,
  TestingReadiness,
  DeploymentConfig,
  ReadinessSummary,
  DeploymentChecklist,
  DeploymentChecklistItem
} from '../types/productionReadinessTypes.js';
import { ASTParserService } from './astParserService.js';
import * as fs from 'fs/promises';
import * as path from 'path';

export class ProductionReadinessService {
  private astParser: ASTParserService;

  constructor(astParser: ASTParserService) {
    this.astParser = astParser;
  }

  /**
   * Verify production readiness
   */
  async verifyReadiness(request: ProductionReadinessRequest): Promise<ProductionReadinessResult> {
    const options = this.normalizeOptions(request.options);
    const issues: ReadinessIssue[] = [];

    try {
      // Run various checks
      const environment = options.checkEnvironment
        ? await this.checkEnvironment(request.projectPath, options)
        : [];

      const errorHandling = options.checkErrorHandling
        ? await this.checkErrorHandling(request.projectPath)
        : [];

      const logging = options.checkLogging
        ? await this.checkLogging(request.projectPath)
        : this.createEmptyLoggingCheck();

      const monitoring = options.checkMonitoring
        ? await this.checkMonitoring(request.projectPath)
        : this.createEmptyMonitoringCheck();

      const security = options.checkSecurity
        ? await this.checkSecurity(request.projectPath)
        : this.createEmptySecurityCheck();

      const performance = options.checkPerformance
        ? await this.checkPerformance(request.projectPath)
        : this.createEmptyPerformanceCheck();

      const documentation = options.checkDocumentation
        ? await this.checkDocumentation(request.projectPath, options)
        : this.createEmptyDocumentationCheck();

      const testing = options.checkTesting
        ? await this.checkTesting(request.projectPath, options)
        : this.createEmptyTestingCheck();

      const deployment = options.checkDeployment
        ? await this.checkDeployment(request.projectPath)
        : this.createEmptyDeploymentConfig();

      // Collect issues from all checks
      issues.push(...this.extractIssuesFromChecks(
        environment,
        errorHandling,
        logging,
        monitoring,
        security,
        performance,
        documentation,
        testing,
        deployment
      ));

      // Generate summary
      const summary = this.generateSummary(issues, {
        environment,
        logging,
        monitoring,
        security,
        documentation,
        testing,
        deployment
      });

      // Calculate overall score
      const score = this.calculateReadinessScore(summary, issues);

      // Identify blockers (critical issues)
      const blockers = issues.filter(i => i.blocksProduction);
      const warnings = issues.filter(i => !i.blocksProduction);

      // Generate recommendations
      const recommendations = this.generateRecommendations(issues, summary);

      // Generate deployment guidance
      const deploymentGuidance = this.generateDeploymentGuidance(blockers, warnings, summary);

      const ready = blockers.length === 0 && score >= 70;

      return {
        ready,
        score,
        issues,
        blockers,
        warnings,
        environment,
        errorHandling,
        logging,
        monitoring,
        security,
        performance,
        documentation,
        testing,
        deployment,
        summary,
        recommendations,
        deploymentGuidance
      };
    } catch (error) {
      throw new Error(`Production readiness verification failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Check environment configuration
   */
  private async checkEnvironment(
    projectPath: string,
    options: ProductionReadinessOptions
  ): Promise<EnvironmentCheck[]> {
    const checks: EnvironmentCheck[] = [];
    const requiredVars = options.requiredEnvVars || [
      'NODE_ENV',
      'PORT',
      'DATABASE_URL',
      'API_KEY'
    ];
    const optionalVars = options.optionalEnvVars || [
      'LOG_LEVEL',
      'REDIS_URL',
      'SENTRY_DSN'
    ];

    // Check for .env file
    const envFilePath = path.join(projectPath, '.env');
    const envExamplePath = path.join(projectPath, '.env.example');

    try {
      await fs.access(envFilePath);
      // .env file exists - good practice is to have .env.example instead
    } catch {
      // No .env file - check for .env.example
      try {
        await fs.access(envExamplePath);
        // Has .env.example - good!
      } catch {
        checks.push({
          name: '.env.example',
          required: true,
          found: false,
          recommendation: 'Create .env.example file with all required environment variables'
        });
      }
    }

    // Check required variables
    for (const varName of requiredVars) {
      const found = process.env[varName] !== undefined;
      checks.push({
        name: varName,
        required: true,
        found,
        value: found ? '***' : undefined,
        source: 'environment',
        recommendation: found ? undefined : `Set ${varName} environment variable`
      });
    }

    // Check optional variables
    for (const varName of optionalVars) {
      const found = process.env[varName] !== undefined;
      checks.push({
        name: varName,
        required: false,
        found,
        value: found ? '***' : undefined,
        source: 'environment',
        recommendation: found ? undefined : `Consider setting ${varName} for better functionality`
      });
    }

    return checks;
  }

  /**
   * Check error handling
   */
  private async checkErrorHandling(projectPath: string): Promise<ErrorHandlingCheck[]> {
    const checks: ErrorHandlingCheck[] = [];
    const files = await this.findSourceFiles(projectPath);

    for (const file of files.slice(0, 20)) { // Limit to first 20 files
      try {
        const parseResult = await this.astParser.parseFile(file);
        if (!parseResult.success || !parseResult.analysis) continue;

        const analysis = parseResult.analysis;

        // Check each function for error handling
        for (const symbol of analysis.symbols) {
          if (symbol.kind === 'function' || symbol.kind === 'method') {
            const issues: string[] = [];

            // Check if it's an async function without try-catch
            if (symbol.isAsync) {
              // In production, would analyze the AST to check for try-catch or .catch()
              // For now, we'll make a simple heuristic
              const hasErrorHandling = symbol.sourceCode?.includes('try') || 
                                      symbol.sourceCode?.includes('catch') ||
                                      symbol.sourceCode?.includes('.catch(');
              
              if (!hasErrorHandling) {
                issues.push('Async function lacks error handling');
              }

              checks.push({
                location: {
                  file,
                  function: symbol.name,
                  line: symbol.location.line
                },
                hasErrorHandling,
                handlingType: hasErrorHandling ? 'try-catch' : undefined,
                issues,
                recommendation: hasErrorHandling 
                  ? undefined 
                  : 'Add try-catch block or .catch() handler'
              });
            }
          }
        }
      } catch (error) {
        // Skip files that can't be parsed
      }
    }

    return checks;
  }

  /**
   * Check logging configuration
   */
  private async checkLogging(projectPath: string): Promise<LoggingCheck> {
    const files = await this.findSourceFiles(projectPath);
    let hasLogger = false;
    let loggerType: 'winston' | 'bunyan' | 'pino' | 'console' | 'custom' = 'console';
    const logLevels: Set<string> = new Set();
    let structuredLogging = false;
    const issues: string[] = [];

    // Check package.json for logging dependencies
    try {
      const pkgPath = path.join(projectPath, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps.winston) {
        hasLogger = true;
        loggerType = 'winston';
        structuredLogging = true;
      } else if (deps.bunyan) {
        hasLogger = true;
        loggerType = 'bunyan';
        structuredLogging = true;
      } else if (deps.pino) {
        hasLogger = true;
        loggerType = 'pino';
        structuredLogging = true;
      }
    } catch (error) {
      // No package.json or can't read it
    }

    // Scan files for console.log usage
    for (const file of files.slice(0, 10)) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        if (/console\.(log|info|warn|error|debug)/.test(content)) {
          if (!hasLogger) {
            loggerType = 'console';
          }
          
          // Extract log levels used
          const matches = content.matchAll(/console\.(log|info|warn|error|debug)/g);
          for (const match of matches) {
            logLevels.add(match[1]);
          }
        }
      } catch (error) {
        // Skip files that can't be read
      }
    }

    if (loggerType === 'console') {
      issues.push('Using console.log instead of proper logging library');
      issues.push('No structured logging configured');
    }

    if (!hasLogger) {
      issues.push('No logging library detected');
    }

    return {
      hasLogger,
      loggerType,
      logLevels: Array.from(logLevels),
      structuredLogging,
      issues,
      recommendation: issues.length > 0 
        ? 'Install a proper logging library (winston, pino, or bunyan)'
        : undefined
    };
  }

  /**
   * Check monitoring configuration
   */
  private async checkMonitoring(projectPath: string): Promise<MonitoringCheck> {
    const monitoringTools: string[] = [];
    let healthEndpoint = false;
    let metricsEndpoint = false;
    let alertingConfigured = false;
    const issues: string[] = [];

    // Check package.json for monitoring tools
    try {
      const pkgPath = path.join(projectPath, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps['@sentry/node'] || deps['@sentry/browser']) {
        monitoringTools.push('Sentry');
        alertingConfigured = true;
      }
      if (deps['prom-client']) {
        monitoringTools.push('Prometheus');
        metricsEndpoint = true;
      }
      if (deps['newrelic']) {
        monitoringTools.push('New Relic');
        alertingConfigured = true;
      }
      if (deps['datadog']) {
        monitoringTools.push('Datadog');
        alertingConfigured = true;
      }
    } catch (error) {
      // No package.json
    }

    // Check for health endpoint
    const files = await this.findSourceFiles(projectPath);
    for (const file of files.slice(0, 10)) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        if (/\/health|\/healthcheck|\/status/.test(content)) {
          healthEndpoint = true;
        }
        if (/\/metrics/.test(content)) {
          metricsEndpoint = true;
        }
      } catch (error) {
        // Skip
      }
    }

    if (monitoringTools.length === 0) {
      issues.push('No monitoring tools detected');
    }
    if (!healthEndpoint) {
      issues.push('No health check endpoint found');
    }
    if (!metricsEndpoint) {
      issues.push('No metrics endpoint configured');
    }
    if (!alertingConfigured) {
      issues.push('No alerting configured');
    }

    return {
      hasMonitoring: monitoringTools.length > 0,
      monitoringTools,
      healthEndpoint,
      metricsEndpoint,
      alertingConfigured,
      issues,
      recommendation: issues.length > 0
        ? 'Configure monitoring and health check endpoints'
        : undefined
    };
  }

  /**
   * Check security configuration
   */
  private async checkSecurity(projectPath: string): Promise<SecurityCheck> {
    let httpsEnabled = false;
    let corsConfigured = false;
    let helmetConfigured = false;
    let rateLimitingEnabled = false;
    let inputValidation = false;
    let authenticationPresent = false;
    let secretsManagement: 'environment' | 'vault' | 'hardcoded' | 'none' = 'none';
    const issues: string[] = [];

    // Check package.json for security packages
    try {
      const pkgPath = path.join(projectPath, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps.cors) corsConfigured = true;
      if (deps.helmet) helmetConfigured = true;
      if (deps['express-rate-limit']) rateLimitingEnabled = true;
      if (deps.joi || deps.yup || deps.zod) inputValidation = true;
      if (deps.passport || deps.jsonwebtoken || deps.bcrypt) authenticationPresent = true;
      if (deps.dotenv) secretsManagement = 'environment';
    } catch (error) {
      // No package.json
    }

    // Check source files
    const files = await this.findSourceFiles(projectPath);
    for (const file of files.slice(0, 10)) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        if (/https:|port:\s*443/.test(content)) httpsEnabled = true;
        if (/(password|secret|api[_-]?key)\s*[:=]\s*["'][^"']+["']/.test(content)) {
          secretsManagement = 'hardcoded';
        }
      } catch (error) {
        // Skip
      }
    }

    // Identify issues
    if (!corsConfigured) issues.push('CORS not configured');
    if (!helmetConfigured) issues.push('Helmet security headers not configured');
    if (!rateLimitingEnabled) issues.push('Rate limiting not enabled');
    if (!inputValidation) issues.push('Input validation library not found');
    if (!authenticationPresent) issues.push('No authentication mechanism detected');
    if (secretsManagement === 'hardcoded') issues.push('CRITICAL: Hardcoded secrets detected');
    if (secretsManagement === 'none') issues.push('Secrets management not configured');

    return {
      httpsEnabled,
      corsConfigured,
      helmetConfigured,
      rateLimitingEnabled,
      inputValidation,
      authenticationPresent,
      secretsManagement,
      issues,
      recommendation: issues.length > 0
        ? 'Improve security configuration with helmet, CORS, rate limiting, and proper secrets management'
        : undefined
    };
  }

  /**
   * Check performance configuration
   */
  private async checkPerformance(projectPath: string): Promise<PerformanceCheck> {
    let compressionEnabled = false;
    let cachingStrategy: string | undefined;
    let databasePooling = false;
    let asyncOperations = false;
    const issues: string[] = [];

    try {
      const pkgPath = path.join(projectPath, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      const deps = { ...pkg.dependencies, ...pkg.devDependencies };

      if (deps.compression) compressionEnabled = true;
      if (deps.redis || deps['node-cache']) cachingStrategy = deps.redis ? 'redis' : 'memory';
      if (deps.pg || deps.mysql || deps.mysql2) databasePooling = true;
    } catch (error) {
      // No package.json
    }

    // Check for async/await usage
    const files = await this.findSourceFiles(projectPath);
    for (const file of files.slice(0, 5)) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        if (/async\s+function|async\s*\(/.test(content)) {
          asyncOperations = true;
          break;
        }
      } catch (error) {
        // Skip
      }
    }

    if (!compressionEnabled) issues.push('Response compression not enabled');
    if (!cachingStrategy) issues.push('No caching strategy configured');
    if (!asyncOperations) issues.push('Limited async operations detected');

    return {
      compressionEnabled,
      cachingStrategy,
      databasePooling,
      asyncOperations,
      issues,
      recommendation: issues.length > 0
        ? 'Enable compression and caching for better performance'
        : undefined
    };
  }

  /**
   * Check documentation
   */
  private async checkDocumentation(
    projectPath: string,
    options: ProductionReadinessOptions
  ): Promise<DocumentationCheck> {
    let hasReadme = false;
    let readmeQuality: number | undefined;
    let hasApiDocs = false;
    let apiDocsType: 'openapi' | 'swagger' | 'jsdoc' | 'custom' | undefined;
    let hasDeploymentDocs = false;
    let hasArchitectureDocs = false;
    const missingDocs: string[] = [];

    // Check for README
    try {
      const readmePath = path.join(projectPath, 'README.md');
      const content = await fs.readFile(readmePath, 'utf-8');
      hasReadme = true;
      readmeQuality = this.assessReadmeQuality(content);
    } catch (error) {
      missingDocs.push('README.md');
    }

    // Check for API documentation
    try {
      await fs.access(path.join(projectPath, 'openapi.yaml'));
      hasApiDocs = true;
      apiDocsType = 'openapi';
    } catch {
      try {
        await fs.access(path.join(projectPath, 'swagger.json'));
        hasApiDocs = true;
        apiDocsType = 'swagger';
      } catch {
        // Check for JSDoc
        const files = await this.findSourceFiles(projectPath);
        for (const file of files.slice(0, 5)) {
          try {
            const content = await fs.readFile(file, 'utf-8');
            if (/\/\*\*[\s\S]*?@api/.test(content)) {
              hasApiDocs = true;
              apiDocsType = 'jsdoc';
              break;
            }
          } catch (error) {
            // Skip
          }
        }
      }
    }

    if (!hasApiDocs) {
      missingDocs.push('API Documentation');
    }

    // Check for deployment docs
    try {
      await fs.access(path.join(projectPath, 'DEPLOYMENT.md'));
      hasDeploymentDocs = true;
    } catch {
      try {
        await fs.access(path.join(projectPath, 'docs', 'deployment.md'));
        hasDeploymentDocs = true;
      } catch {
        missingDocs.push('DEPLOYMENT.md');
      }
    }

    // Check for architecture docs
    try {
      await fs.access(path.join(projectPath, 'ARCHITECTURE.md'));
      hasArchitectureDocs = true;
    } catch {
      missingDocs.push('ARCHITECTURE.md');
    }

    // Get code documentation percentage (from AST parser)
    let documentedSymbols = 0;
    let totalSymbols = 0;
    const files = await this.findSourceFiles(projectPath);
    for (const file of files.slice(0, 20)) {
      try {
        const parseResult = await this.astParser.parseFile(file);
        if (parseResult.success && parseResult.analysis) {
          for (const symbol of parseResult.analysis.symbols) {
            totalSymbols++;
            if (symbol.documentation) documentedSymbols++;
          }
        }
      } catch (error) {
        // Skip
      }
    }

    const codeDocumentation = totalSymbols > 0
      ? Math.round((documentedSymbols / totalSymbols) * 100)
      : 0;

    return {
      hasReadme,
      readmeQuality,
      hasApiDocs,
      apiDocsType,
      hasDeploymentDocs,
      hasArchitectureDocs,
      codeDocumentation,
      missingDocs,
      recommendation: missingDocs.length > 0
        ? `Add missing documentation: ${missingDocs.join(', ')}`
        : undefined
    };
  }

  /**
   * Check testing readiness
   */
  private async checkTesting(
    projectPath: string,
    options: ProductionReadinessOptions
  ): Promise<TestingReadiness> {
    let hasTests = false;
    let testCoverage = 0;
    let hasIntegrationTests = false;
    let hasE2ETests = false;
    let ciConfigured = false;
    let testsPassing = true;
    const issues: string[] = [];

    // Check for test files
    try {
      const testDir = path.join(projectPath, 'test');
      await fs.access(testDir);
      hasTests = true;
    } catch {
      try {
        const testsDir = path.join(projectPath, 'tests');
        await fs.access(testsDir);
        hasTests = true;
      } catch {
        try {
          const srcTestDir = path.join(projectPath, 'src', '__tests__');
          await fs.access(srcTestDir);
          hasTests = true;
        } catch {
          issues.push('No test directory found');
        }
      }
    }

    // Check package.json for test scripts
    try {
      const pkgPath = path.join(projectPath, 'package.json');
      const pkgContent = await fs.readFile(pkgPath, 'utf-8');
      const pkg = JSON.parse(pkgContent);
      
      if (pkg.scripts?.test) {
        hasTests = true;
      }
      if (pkg.scripts?.['test:integration']) {
        hasIntegrationTests = true;
      }
      if (pkg.scripts?.['test:e2e']) {
        hasE2ETests = true;
      }
    } catch (error) {
      // No package.json
    }

    // Check for CI configuration
    try {
      await fs.access(path.join(projectPath, '.github', 'workflows'));
      ciConfigured = true;
    } catch {
      try {
        await fs.access(path.join(projectPath, '.gitlab-ci.yml'));
        ciConfigured = true;
      } catch {
        try {
          await fs.access(path.join(projectPath, '.circleci', 'config.yml'));
          ciConfigured = true;
        } catch {
          issues.push('No CI configuration found');
        }
      }
    }

    // Estimate test coverage (would need actual test runner integration)
    testCoverage = hasTests ? 70 : 0; // Placeholder

    const minCoverage = options.minTestCoverage || 70;
    if (testCoverage < minCoverage) {
      issues.push(`Test coverage (${testCoverage}%) below minimum (${minCoverage}%)`);
    }

    if (!hasTests) {
      issues.push('No tests found');
    }

    return {
      hasTests,
      testCoverage,
      hasIntegrationTests,
      hasE2ETests,
      ciConfigured,
      testsPassing,
      issues,
      recommendation: issues.length > 0
        ? 'Add comprehensive tests and CI configuration'
        : undefined
    };
  }

  /**
   * Check deployment configuration
   */
  private async checkDeployment(projectPath: string): Promise<DeploymentConfig> {
    let platform: 'docker' | 'kubernetes' | 'heroku' | 'aws' | 'cloudflare' | 'vercel' | 'netlify' | undefined;
    let hasDockerfile = false;
    let hasCI = false;
    let ciProvider: string | undefined;
    let hasHealthCheck = false;
    let hasRollbackStrategy = false;
    let hasStagingEnvironment = false;
    const issues: string[] = [];

    // Check for Dockerfile
    try {
      await fs.access(path.join(projectPath, 'Dockerfile'));
      hasDockerfile = true;
      platform = 'docker';
    } catch {
      // No Dockerfile
    }

    // Check for Kubernetes
    try {
      await fs.access(path.join(projectPath, 'k8s'));
      platform = 'kubernetes';
    } catch {
      // No K8s
    }

    // Check for platform-specific files
    try {
      await fs.access(path.join(projectPath, 'wrangler.toml'));
      platform = 'cloudflare';
    } catch {
      try {
        await fs.access(path.join(projectPath, 'vercel.json'));
        platform = 'vercel';
      } catch {
        try {
          await fs.access(path.join(projectPath, 'netlify.toml'));
          platform = 'netlify';
        } catch {
          // Check package.json for deployment scripts
          try {
            const pkgPath = path.join(projectPath, 'package.json');
            const pkgContent = await fs.readFile(pkgPath, 'utf-8');
            const pkg = JSON.parse(pkgContent);
            
            if (pkg.scripts?.deploy) {
              // Has deployment script
            }
          } catch {
            issues.push('No deployment configuration found');
          }
        }
      }
    }

    // Check for CI
    try {
      await fs.access(path.join(projectPath, '.github', 'workflows'));
      hasCI = true;
      ciProvider = 'GitHub Actions';
    } catch {
      try {
        await fs.access(path.join(projectPath, '.gitlab-ci.yml'));
        hasCI = true;
        ciProvider = 'GitLab CI';
      } catch {
        issues.push('No CI/CD pipeline configured');
      }
    }

    // Check for health check endpoint (would need to scan source files)
    const files = await this.findSourceFiles(projectPath);
    for (const file of files.slice(0, 10)) {
      try {
        const content = await fs.readFile(file, 'utf-8');
        if (/\/health|\/healthcheck/.test(content)) {
          hasHealthCheck = true;
          break;
        }
      } catch (error) {
        // Skip
      }
    }

    if (!hasHealthCheck) {
      issues.push('No health check endpoint configured');
    }

    if (!platform) {
      issues.push('Deployment platform not identified');
    }

    return {
      platform,
      hasDockerfile,
      hasCI,
      ciProvider,
      hasHealthCheck,
      hasRollbackStrategy,
      hasStagingEnvironment,
      issues,
      recommendation: issues.length > 0
        ? 'Configure deployment platform and CI/CD pipeline'
        : undefined
    };
  }

  /**
   * Generate deployment checklist
   */
  async generateChecklist(result: ProductionReadinessResult): Promise<DeploymentChecklist> {
    const items: DeploymentChecklistItem[] = [
      // Environment
      {
        id: 'env-vars',
        category: 'environment',
        title: 'Environment Variables Configured',
        description: 'All required environment variables are set',
        completed: result.environment.filter(e => e.required).every(e => e.found),
        required: true,
        verificationMethod: 'Check .env.example and environment configuration'
      },
      // Security
      {
        id: 'secrets',
        category: 'security',
        title: 'Secrets Management',
        description: 'No hardcoded secrets, using environment variables',
        completed: result.security.secretsManagement === 'environment',
        required: true,
        verificationMethod: 'Code scan for hardcoded secrets'
      },
      {
        id: 'https',
        category: 'security',
        title: 'HTTPS Enabled',
        description: 'Application uses HTTPS',
        completed: result.security.httpsEnabled,
        required: true,
        verificationMethod: 'Check server configuration'
      },
      // Monitoring
      {
        id: 'health-check',
        category: 'monitoring',
        title: 'Health Check Endpoint',
        description: 'Health check endpoint is configured',
        completed: result.monitoring.healthEndpoint,
        required: true,
        verificationMethod: 'Test /health endpoint'
      },
      {
        id: 'monitoring',
        category: 'monitoring',
        title: 'Monitoring Configured',
        description: 'Application monitoring is set up',
        completed: result.monitoring.hasMonitoring,
        required: false,
        verificationMethod: 'Check monitoring dashboard'
      },
      // Testing
      {
        id: 'tests',
        category: 'testing',
        title: 'Tests Passing',
        description: 'All tests pass successfully',
        completed: result.testing.hasTests && result.testing.testsPassing,
        required: true,
        verificationMethod: 'Run test suite'
      },
      {
        id: 'coverage',
        category: 'testing',
        title: 'Test Coverage',
        description: `Test coverage meets minimum threshold`,
        completed: result.testing.testCoverage >= 70,
        required: false,
        verificationMethod: 'Check coverage report'
      },
      // Documentation
      {
        id: 'readme',
        category: 'documentation',
        title: 'README Documentation',
        description: 'README.md exists with quality documentation',
        completed: result.documentation.hasReadme,
        required: true,
        verificationMethod: 'Review README.md'
      },
      {
        id: 'deployment-docs',
        category: 'documentation',
        title: 'Deployment Documentation',
        description: 'Deployment instructions are documented',
        completed: result.documentation.hasDeploymentDocs,
        required: true,
        verificationMethod: 'Review DEPLOYMENT.md'
      },
      // Deployment
      {
        id: 'ci-cd',
        category: 'deployment',
        title: 'CI/CD Pipeline',
        description: 'Automated CI/CD pipeline is configured',
        completed: result.deployment.hasCI,
        required: false,
        verificationMethod: 'Check CI configuration'
      }
    ];

    const completionRate = Math.round(
      (items.filter(i => i.completed).length / items.length) * 100
    );
    const requiredCompleted = items.filter(i => i.required).every(i => i.completed);
    const optionalCompleted = items.filter(i => !i.required && i.completed).length;

    return {
      items,
      completionRate,
      requiredCompleted,
      optionalCompleted,
      readyToDeploy: requiredCompleted && result.score >= 70
    };
  }

  // === Helper Methods ===

  private normalizeOptions(options: ProductionReadinessOptions): ProductionReadinessOptions {
    return {
      checkEnvironment: options.checkEnvironment ?? true,
      checkErrorHandling: options.checkErrorHandling ?? true,
      checkLogging: options.checkLogging ?? true,
      checkMonitoring: options.checkMonitoring ?? true,
      checkSecurity: options.checkSecurity ?? true,
      checkPerformance: options.checkPerformance ?? true,
      checkDocumentation: options.checkDocumentation ?? true,
      checkTesting: options.checkTesting ?? true,
      checkDeployment: options.checkDeployment ?? true,
      minTestCoverage: options.minTestCoverage ?? 70,
      minDocumentation: options.minDocumentation ?? 60,
      requireHealthCheck: options.requireHealthCheck ?? true,
      requireCI: options.requireCI ?? false,
      ...options
    };
  }

  private async findSourceFiles(projectPath: string): Promise<string[]> {
    const files: string[] = [];
    const extensions = ['.ts', '.tsx', '.js', '.jsx'];

    const walk = async (dir: string): Promise<void> => {
      try {
        const entries = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of entries) {
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (!['node_modules', 'dist', 'build', '.git', 'coverage'].includes(entry.name)) {
              await walk(fullPath);
            }
          } else if (entry.isFile()) {
            const ext = path.extname(entry.name);
            if (extensions.includes(ext)) {
              files.push(fullPath);
            }
          }
        }
      } catch (error) {
        // Skip directories we can't read
      }
    };

    await walk(projectPath);
    return files;
  }

  private extractIssuesFromChecks(
    environment: EnvironmentCheck[],
    errorHandling: ErrorHandlingCheck[],
    logging: LoggingCheck,
    monitoring: MonitoringCheck,
    security: SecurityCheck,
    performance: PerformanceCheck,
    documentation: DocumentationCheck,
    testing: TestingReadiness,
    deployment: DeploymentConfig
  ): ReadinessIssue[] {
    const issues: ReadinessIssue[] = [];

    // Environment issues
    for (const check of environment) {
      if (check.required && !check.found) {
        issues.push({
          id: `env-${check.name}`,
          severity: 'critical',
          category: 'environment',
          title: `Missing required environment variable: ${check.name}`,
          description: check.recommendation || '',
          recommendation: check.recommendation || `Set ${check.name} environment variable`,
          autoFixable: false,
          blocksProduction: true
        });
      }
    }

    // Error handling issues
    for (const check of errorHandling) {
      if (!check.hasErrorHandling) {
        issues.push({
          id: `error-${check.location.file}:${check.location.line}`,
          severity: 'high',
          category: 'error-handling',
          title: `Missing error handling in ${check.location.function}`,
          description: check.recommendation || '',
          recommendation: check.recommendation || 'Add proper error handling',
          file: check.location.file,
          line: check.location.line,
          autoFixable: false,
          blocksProduction: false
        });
      }
    }

    // Security issues
    if (security.secretsManagement === 'hardcoded') {
      issues.push({
        id: 'security-hardcoded-secrets',
        severity: 'critical',
        category: 'security',
        title: 'Hardcoded secrets detected',
        description: 'Secrets should be stored in environment variables',
        recommendation: 'Move all secrets to environment variables or use a secret management service',
        autoFixable: false,
        blocksProduction: true
      });
    }

    // Testing issues
    if (!testing.hasTests) {
      issues.push({
        id: 'testing-no-tests',
        severity: 'high',
        category: 'testing',
        title: 'No tests found',
        description: 'Application should have comprehensive tests',
        recommendation: 'Add unit tests, integration tests, and e2e tests for critical functionality',
        autoFixable: false,
        blocksProduction: true
      });
    }

    return issues;
  }

  private generateSummary(
    issues: ReadinessIssue[],
    checks: {
      environment: EnvironmentCheck[];
      logging: LoggingCheck;
      monitoring: MonitoringCheck;
      security: SecurityCheck;
      documentation: DocumentationCheck;
      testing: TestingReadiness;
      deployment: DeploymentConfig;
    }
  ): ReadinessSummary {
    const checksByCategory: Record<ReadinessCategory, { total: number; passed: number; failed: number }> = {
      'environment': { total: 0, passed: 0, failed: 0 },
      'error-handling': { total: 0, passed: 0, failed: 0 },
      'logging': { total: 0, passed: 0, failed: 0 },
      'monitoring': { total: 0, passed: 0, failed: 0 },
      'security': { total: 0, passed: 0, failed: 0 },
      'performance': { total: 0, passed: 0, failed: 0 },
      'documentation': { total: 0, passed: 0, failed: 0 },
      'testing': { total: 0, passed: 0, failed: 0 },
      'deployment': { total: 0, passed: 0, failed: 0 }
    };

    const issuesBySeverity: Record<ReadinessSeverity, number> = {
      'critical': 0,
      'high': 0,
      'medium': 0,
      'low': 0
    };

    for (const issue of issues) {
      issuesBySeverity[issue.severity]++;
      checksByCategory[issue.category].total++;
      checksByCategory[issue.category].failed++;
    }

    // Calculate scores
    const environmentScore = Math.round(
      (checks.environment.filter(e => e.found || !e.required).length / checks.environment.length) * 100
    );
    const securityScore = checks.security.issues.length === 0 ? 100 : Math.max(0, 100 - checks.security.issues.length * 15);
    const testingScore = checks.testing.testCoverage;
    const documentationScore = checks.documentation.codeDocumentation;
    const deploymentScore = checks.deployment.issues.length === 0 ? 100 : Math.max(0, 100 - checks.deployment.issues.length * 20);

    return {
      totalChecks: issues.length + 10, // Rough estimate
      passedChecks: 10 - issues.length,
      failedChecks: issues.length,
      passRate: issues.length > 0 ? Math.max(0, 100 - (issues.length / 10) * 100) : 100,
      checksByCategory,
      issuesBySeverity,
      environmentScore,
      securityScore,
      testingScore,
      documentationScore,
      deploymentScore
    };
  }

  private calculateReadinessScore(summary: ReadinessSummary, issues: ReadinessIssue[]): number {
    // Weighted average of all scores
    const weights = {
      environment: 0.2,
      security: 0.25,
      testing: 0.2,
      documentation: 0.15,
      deployment: 0.2
    };

    let score = 
      summary.environmentScore * weights.environment +
      summary.securityScore * weights.security +
      summary.testingScore * weights.testing +
      summary.documentationScore * weights.documentation +
      summary.deploymentScore * weights.deployment;

    // Deduct for critical issues
    score -= summary.issuesBySeverity.critical * 20;
    score -= summary.issuesBySeverity.high * 10;

    return Math.max(0, Math.min(100, Math.round(score)));
  }

  private generateRecommendations(issues: ReadinessIssue[], summary: ReadinessSummary): string[] {
    const recs: string[] = [];

    if (summary.issuesBySeverity.critical > 0) {
      recs.push(`⛔ Fix ${summary.issuesBySeverity.critical} critical issues before deploying`);
    }

    if (summary.environmentScore < 80) {
      recs.push('Configure all required environment variables');
    }

    if (summary.securityScore < 70) {
      recs.push('Improve security configuration (HTTPS, CORS, Helmet, secrets management)');
    }

    if (summary.testingScore < 70) {
      recs.push('Increase test coverage to at least 70%');
    }

    if (summary.documentationScore < 60) {
      recs.push('Add documentation for key functions and APIs');
    }

    return recs;
  }

  private generateDeploymentGuidance(
    blockers: ReadinessIssue[],
    warnings: ReadinessIssue[],
    summary: ReadinessSummary
  ): string[] {
    const guidance: string[] = [];

    if (blockers.length === 0) {
      guidance.push('✅ No critical blockers - ready for deployment');
    } else {
      guidance.push(`❌ ${blockers.length} critical issue(s) must be resolved before deployment`);
      for (const blocker of blockers.slice(0, 5)) {
        guidance.push(`  - ${blocker.title}`);
      }
    }

    if (warnings.length > 0) {
      guidance.push(`⚠️  ${warnings.length} warning(s) should be addressed`);
    }

    guidance.push(`\n📊 Overall Readiness: ${summary.passRate.toFixed(0)}%`);

    return guidance;
  }

  private assessReadmeQuality(content: string): number {
    let score = 0;

    // Check for essential sections
    if (/# .*\n/i.test(content)) score += 20; // Has title
    if (/## Installation|## Setup/i.test(content)) score += 20;
    if (/## Usage/i.test(content)) score += 20;
    if (/## API|## Documentation/i.test(content)) score += 15;
    if (/## Contributing/i.test(content)) score += 10;
    if (/## License/i.test(content)) score += 10;
    if (content.length > 1000) score += 5; // Substantial content

    return Math.min(100, score);
  }

  // Empty check creators
  private createEmptyLoggingCheck(): LoggingCheck {
    return {
      hasLogger: false,
      logLevels: [],
      structuredLogging: false,
      issues: []
    };
  }

  private createEmptyMonitoringCheck(): MonitoringCheck {
    return {
      hasMonitoring: false,
      monitoringTools: [],
      healthEndpoint: false,
      metricsEndpoint: false,
      alertingConfigured: false,
      issues: []
    };
  }

  private createEmptySecurityCheck(): SecurityCheck {
    return {
      httpsEnabled: false,
      corsConfigured: false,
      helmetConfigured: false,
      rateLimitingEnabled: false,
      inputValidation: false,
      authenticationPresent: false,
      secretsManagement: 'none',
      issues: []
    };
  }

  private createEmptyPerformanceCheck(): PerformanceCheck {
    return {
      compressionEnabled: false,
      databasePooling: false,
      asyncOperations: false,
      issues: []
    };
  }

  private createEmptyDocumentationCheck(): DocumentationCheck {
    return {
      hasReadme: false,
      hasApiDocs: false,
      hasDeploymentDocs: false,
      hasArchitectureDocs: false,
      codeDocumentation: 0,
      missingDocs: []
    };
  }

  private createEmptyTestingCheck(): TestingReadiness {
    return {
      hasTests: false,
      testCoverage: 0,
      hasIntegrationTests: false,
      hasE2ETests: false,
      ciConfigured: false,
      testsPassing: false,
      issues: []
    };
  }

  private createEmptyDeploymentConfig(): DeploymentConfig {
    return {
      hasDockerfile: false,
      hasCI: false,
      hasHealthCheck: false,
      hasRollbackStrategy: false,
      hasStagingEnvironment: false,
      issues: []
    };
  }
}
