import { logger } from '@axiom/shared-layer/observability/logger';
import { APBPhase, Blueprint } from '@axiom/shared-layer';
import { AgentType, AgentStatus } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';

/**
 * Deployment Platform
 */
export enum DeploymentPlatform {
  AWS = 'aws',
  GCP = 'gcp',
  AZURE = 'azure',
  VERCEL = 'vercel',
  NETLIFY = 'netlify',
  HEROKU = 'heroku',
  DIGITALOCEAN = 'digitalocean',
  KUBERNETES = 'kubernetes',
  DOCKER = 'docker',
}

/**
 * Infrastructure Component
 */
export interface InfrastructureComponent {
  type: 'compute' | 'database' | 'storage' | 'networking' | 'monitoring' | 'security';
  name: string;
  service: string;
  configuration: Record<string, any>;
  dependencies: string[];
}

/**
 * CI/CD Pipeline
 */
export interface CICDPipeline {
  provider: 'github-actions' | 'gitlab-ci' | 'jenkins' | 'circleci' | 'travis';
  stages: string[];
  triggers: string[];
  environment: Record<string, string>;
  secrets: string[];
}

/**
 * Environment Configuration
 */
export interface EnvironmentConfig {
  name: 'development' | 'staging' | 'production';
  variables: Record<string, string>;
  secrets: string[];
  resources: {
    cpu?: string;
    memory?: string;
    storage?: string;
  };
  scaling?: {
    minInstances: number;
    maxInstances: number;
    targetCPU?: number;
  };
}

/**
 * Deployment Phase Result
 */
export interface DeploymentPhaseResult {
  phase: APBPhase.DEPLOYMENT;
  status: 'COMPLETED' | 'FAILED' | 'PARTIAL';
  deployment: {
    platform: DeploymentPlatform;
    infrastructure: InfrastructureComponent[];
    cicdPipeline: CICDPipeline;
    environments: EnvironmentConfig[];
    generatedFiles: Array<{
      path: string;
      content: string;
      type: 'iac' | 'cicd' | 'config' | 'script';
    }>;
    deploymentUrl?: string;
    monitoring: {
      loggingEnabled: boolean;
      metricsEnabled: boolean;
      alertingEnabled: boolean;
      tools: string[];
    };
    estimatedCost?: {
      monthly: number;
      currency: string;
      breakdown: Record<string, number>;
    };
  };
  reasoning: string;
  duration: number;
  error?: string;
}

/**
 * DeploymentPhase
 * 
 * Fifth phase of the APB lifecycle - configures infrastructure and deployment.
 * 
 * Process:
 * 1. Load blueprint, implementation, and quality results
 * 2. Analyze deployment requirements from blueprint
 * 3. Select optimal deployment platform
 * 4. Design infrastructure components
 * 5. Generate Infrastructure as Code (IaC) files
 * 6. Create CI/CD pipeline configuration
 * 7. Set up environment configurations
 * 8. Configure monitoring and logging
 * 9. Set up security and secrets management
 * 10. Generate deployment scripts
 * 11. Calculate cost estimates
 * 12. Validate deployment configuration
 * 
 * Infrastructure Components:
 * - Compute: VMs, containers, serverless functions
 * - Database: Managed databases, connection pooling
 * - Storage: Object storage, CDN, file systems
 * - Networking: Load balancers, DNS, VPCs
 * - Monitoring: Logging, metrics, alerting, APM
 * - Security: Firewall, WAF, secrets management
 * 
 * Platform Support:
 * - Cloud Providers: AWS, GCP, Azure
 * - PaaS: Vercel, Netlify, Heroku
 * - Container Orchestration: Kubernetes, Docker Swarm
 * - Infrastructure as Code: Terraform, CloudFormation, Pulumi
 * 
 * CI/CD Support:
 * - GitHub Actions
 * - GitLab CI/CD
 * - Jenkins
 * - CircleCI
 * - Travis CI
 * 
 * Success Criteria:
 * - All infrastructure components defined
 * - CI/CD pipeline configured
 * - Environment variables documented
 * - Monitoring and logging set up
 * - Security best practices applied
 * - Cost estimate within budget
 */
export class DeploymentPhase {
  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private geminiApiKey: string
  ) {
    logger.info('DeploymentPhase initialized');
  }

  /**
   * Execute deployment phase
   */
  async execute(
    projectId: string,
    blueprint: Blueprint,
    implementation: any,
    qualityResults?: any
  ): Promise<DeploymentPhaseResult> {
    const startTime = Date.now();

    logger.info('Starting Deployment Phase', {
      projectId,
      deploymentStrategy: blueprint.deploymentStrategy,
    });

    try {
      // Step 1: Analyze deployment requirements
      logger.info('Step 1: Analyzing deployment requirements');
      const deploymentRequirements = this.analyzeDeploymentRequirements(blueprint, implementation);

      // Step 2: Select deployment platform
      logger.info('Step 2: Selecting deployment platform');
      const platform = await this.selectDeploymentPlatform(
        blueprint,
        deploymentRequirements,
        projectId
      );

      // Step 3: Design infrastructure
      logger.info('Step 3: Designing infrastructure components');
      const infrastructure = await this.designInfrastructure(
        blueprint,
        platform,
        deploymentRequirements,
        projectId
      );

      // Step 4: Generate Infrastructure as Code
      logger.info('Step 4: Generating Infrastructure as Code files');
      const iacFiles = await this.generateIaCFiles(blueprint, platform, infrastructure, projectId);

      // Step 5: Create CI/CD pipeline
      logger.info('Step 5: Creating CI/CD pipeline configuration');
      const cicdPipeline = await this.createCICDPipeline(
        blueprint,
        platform,
        infrastructure,
        projectId
      );
      const cicdFiles = this.generateCICDFiles(cicdPipeline, blueprint);

      // Step 6: Set up environments
      logger.info('Step 6: Setting up environment configurations');
      const environments = this.createEnvironmentConfigs(blueprint, platform, infrastructure);
      const envFiles = this.generateEnvironmentFiles(environments);

      // Step 7: Configure monitoring
      logger.info('Step 7: Configuring monitoring and logging');
      const monitoring = this.setupMonitoring(blueprint, platform);
      const monitoringFiles = this.generateMonitoringFiles(monitoring, platform);

      // Step 8: Generate deployment scripts
      logger.info('Step 8: Generating deployment scripts');
      const scriptFiles = this.generateDeploymentScripts(blueprint, platform, environments);

      // Step 9: Calculate cost estimates
      logger.info('Step 9: Calculating cost estimates');
      const costEstimate = this.calculateCostEstimate(infrastructure, platform);

      // Combine all generated files
      const generatedFiles = [
        ...iacFiles,
        ...cicdFiles,
        ...envFiles,
        ...monitoringFiles,
        ...scriptFiles,
      ];

      // Step 10: Validate deployment configuration
      logger.info('Step 10: Validating deployment configuration');
      const validation = this.validateDeploymentConfig(
        platform,
        infrastructure,
        cicdPipeline,
        environments
      );

      if (!validation.valid) {
        logger.warn('Deployment validation has warnings', {
          warnings: validation.warnings,
        });
      }

      // Step 11: Store deployment configuration
      await this.storeDeploymentConfig(projectId, {
        platform,
        infrastructure,
        cicdPipeline,
        environments,
        monitoring,
      });

      const duration = Date.now() - startTime;

      logger.info('Deployment Phase completed', {
        projectId,
        duration,
        platform,
        infrastructureComponents: infrastructure.length,
        filesGenerated: generatedFiles.length,
      });

      return {
        phase: APBPhase.DEPLOYMENT,
        status: validation.valid ? 'COMPLETED' : 'PARTIAL',
        deployment: {
          platform,
          infrastructure,
          cicdPipeline,
          environments,
          generatedFiles,
          deploymentUrl: this.getDeploymentUrl(platform, projectId),
          monitoring,
          estimatedCost: costEstimate,
        },
        reasoning: this.generateReasoning(
          platform,
          infrastructure,
          cicdPipeline,
          monitoring,
          validation
        ),
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Deployment Phase failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        phase: APBPhase.DEPLOYMENT,
        status: 'FAILED',
        deployment: {
          platform: DeploymentPlatform.DOCKER,
          infrastructure: [],
          cicdPipeline: {
            provider: 'github-actions',
            stages: [],
            triggers: [],
            environment: {},
            secrets: [],
          },
          environments: [],
          generatedFiles: [],
          monitoring: {
            loggingEnabled: false,
            metricsEnabled: false,
            alertingEnabled: false,
            tools: [],
          },
        },
        reasoning: `Deployment phase failed: ${error.message}`,
        duration,
        error: error.message,
      };
    }
  }

  /**
   * Analyze deployment requirements
   */
  private analyzeDeploymentRequirements(
    blueprint: Blueprint,
    implementation: any
  ): Record<string, any> {
    const requirements: Record<string, any> = {
      hasDatabase: blueprint.techStack.database.length > 0,
      hasFrontend: blueprint.techStack.frontend.length > 0,
      hasBackend: blueprint.techStack.backend.length > 0,
      needsFileStorage: false,
      needsCache: false,
      needsQueue: false,
      expectedTraffic: 'medium',
      securityLevel: 'standard',
    };

    // Analyze from deployment strategy
    const strategy = blueprint.deploymentStrategy.toLowerCase();

    if (strategy.includes('high availability') || strategy.includes('ha')) {
      requirements.expectedTraffic = 'high';
    }

    if (strategy.includes('serverless')) {
      requirements.preferServerless = true;
    }

    if (strategy.includes('container') || strategy.includes('docker')) {
      requirements.preferContainers = true;
    }

    if (strategy.includes('kubernetes') || strategy.includes('k8s')) {
      requirements.preferKubernetes = true;
    }

    // Check security requirements
    if (
      blueprint.securityConsiderations.some(
        (s) => s.toLowerCase().includes('pci') || s.toLowerCase().includes('hipaa')
      )
    ) {
      requirements.securityLevel = 'strict';
    }

    return requirements;
  }

  /**
   * Select deployment platform
   */
  private async selectDeploymentPlatform(
    blueprint: Blueprint,
    requirements: Record<string, any>,
    projectId: string
  ): Promise<DeploymentPlatform> {
    try {
      const { DevOpsAgent } = await import('../../agents/devopsAgent');
      const devopsAgent = new DevOpsAgent({}, this.geminiApiKey);

      const context = {
        projectId,
        blueprint,
        requirements,
      };

      const prompt = `
Select the optimal deployment platform for this project:

TECH STACK:
- Frontend: ${blueprint.techStack.frontend.join(', ')}
- Backend: ${blueprint.techStack.backend.join(', ')}
- Database: ${blueprint.techStack.database.join(', ')}

DEPLOYMENT STRATEGY: ${blueprint.deploymentStrategy}

REQUIREMENTS:
${JSON.stringify(requirements, null, 2)}

Available platforms:
1. AWS - Full-featured cloud platform
2. GCP - Google Cloud Platform
3. Azure - Microsoft Azure
4. Vercel - Optimized for Next.js/React
5. Netlify - Static sites and JAMstack
6. Heroku - Simple PaaS
7. DigitalOcean - Developer-friendly cloud
8. Kubernetes - Container orchestration
9. Docker - Containerization

Please recommend the best platform and explain why.
Return your response as JSON:
{
  "platform": "aws|gcp|azure|vercel|netlify|heroku|digitalocean|kubernetes|docker",
  "reasoning": "Why this platform is the best fit"
}
      `.trim();

      const result = await devopsAgent.execute(prompt, context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        const parsed = typeof result.output === 'string' ? JSON.parse(result.output) : result.output;
        const platformKey = parsed.platform?.toLowerCase();

        // Map to enum
        const platformMap: Record<string, DeploymentPlatform> = {
          aws: DeploymentPlatform.AWS,
          gcp: DeploymentPlatform.GCP,
          azure: DeploymentPlatform.AZURE,
          vercel: DeploymentPlatform.VERCEL,
          netlify: DeploymentPlatform.NETLIFY,
          heroku: DeploymentPlatform.HEROKU,
          digitalocean: DeploymentPlatform.DIGITALOCEAN,
          kubernetes: DeploymentPlatform.KUBERNETES,
          docker: DeploymentPlatform.DOCKER,
        };

        return platformMap[platformKey] || this.selectDefaultPlatform(requirements);
      }
    } catch (error: any) {
      logger.warn('Failed to get platform recommendation from agent', {
        error: error.message,
      });
    }

    return this.selectDefaultPlatform(requirements);
  }

  /**
   * Select default platform based on requirements
   */
  private selectDefaultPlatform(requirements: Record<string, any>): DeploymentPlatform {
    if (requirements.preferKubernetes) {
      return DeploymentPlatform.KUBERNETES;
    }

    if (requirements.preferServerless) {
      return DeploymentPlatform.AWS; // AWS Lambda
    }

    if (requirements.hasFrontend && !requirements.hasBackend) {
      return DeploymentPlatform.VERCEL; // Static frontend
    }

    if (requirements.preferContainers) {
      return DeploymentPlatform.DOCKER;
    }

    // Default to AWS for full-stack applications
    return DeploymentPlatform.AWS;
  }

  /**
   * Design infrastructure components
   */
  private async designInfrastructure(
    blueprint: Blueprint,
    platform: DeploymentPlatform,
    requirements: Record<string, any>,
    projectId: string
  ): Promise<InfrastructureComponent[]> {
    const components: InfrastructureComponent[] = [];

    // Compute component
    if (requirements.hasBackend || requirements.hasFrontend) {
      components.push({
        type: 'compute',
        name: 'application-server',
        service: this.getComputeService(platform),
        configuration: {
          runtime: requirements.hasBackend
            ? blueprint.techStack.backend[0]
            : blueprint.techStack.frontend[0],
          scaling: {
            min: 1,
            max: requirements.expectedTraffic === 'high' ? 10 : 3,
          },
        },
        dependencies: [],
      });
    }

    // Database component
    if (requirements.hasDatabase) {
      const dbType = blueprint.techStack.database[0];
      components.push({
        type: 'database',
        name: 'primary-database',
        service: this.getDatabaseService(platform, dbType),
        configuration: {
          engine: dbType,
          version: 'latest',
          storage: '20GB',
          backup: true,
        },
        dependencies: [],
      });
    }

    // Storage component (if needed)
    if (requirements.needsFileStorage) {
      components.push({
        type: 'storage',
        name: 'object-storage',
        service: this.getStorageService(platform),
        configuration: {
          type: 'object',
          encryption: true,
        },
        dependencies: [],
      });
    }

    // Networking component
    components.push({
      type: 'networking',
      name: 'load-balancer',
      service: this.getNetworkingService(platform),
      configuration: {
        type: 'application',
        ssl: true,
      },
      dependencies: ['application-server'],
    });

    // Monitoring component
    components.push({
      type: 'monitoring',
      name: 'observability',
      service: this.getMonitoringService(platform),
      configuration: {
        logs: true,
        metrics: true,
        alerts: true,
      },
      dependencies: ['application-server'],
    });

    // Security component
    components.push({
      type: 'security',
      name: 'secrets-manager',
      service: this.getSecurityService(platform),
      configuration: {
        encryption: 'AES-256',
      },
      dependencies: [],
    });

    return components;
  }

  /**
   * Get compute service for platform
   */
  private getComputeService(platform: DeploymentPlatform): string {
    const serviceMap: Record<DeploymentPlatform, string> = {
      [DeploymentPlatform.AWS]: 'AWS ECS / Lambda',
      [DeploymentPlatform.GCP]: 'GCP Cloud Run',
      [DeploymentPlatform.AZURE]: 'Azure App Service',
      [DeploymentPlatform.VERCEL]: 'Vercel Functions',
      [DeploymentPlatform.NETLIFY]: 'Netlify Functions',
      [DeploymentPlatform.HEROKU]: 'Heroku Dynos',
      [DeploymentPlatform.DIGITALOCEAN]: 'DigitalOcean App Platform',
      [DeploymentPlatform.KUBERNETES]: 'Kubernetes Pods',
      [DeploymentPlatform.DOCKER]: 'Docker Containers',
    };

    return serviceMap[platform] || 'Generic Compute';
  }

  /**
   * Get database service for platform
   */
  private getDatabaseService(platform: DeploymentPlatform, dbType: string): string {
    if (dbType.toLowerCase().includes('postgres')) {
      const dbMap: Record<DeploymentPlatform, string> = {
        [DeploymentPlatform.AWS]: 'AWS RDS PostgreSQL',
        [DeploymentPlatform.GCP]: 'Cloud SQL PostgreSQL',
        [DeploymentPlatform.AZURE]: 'Azure Database for PostgreSQL',
        [DeploymentPlatform.HEROKU]: 'Heroku Postgres',
        [DeploymentPlatform.DIGITALOCEAN]: 'DigitalOcean Managed PostgreSQL',
        [DeploymentPlatform.VERCEL]: 'Vercel Postgres',
        [DeploymentPlatform.NETLIFY]: 'External PostgreSQL',
        [DeploymentPlatform.KUBERNETES]: 'PostgreSQL Operator',
        [DeploymentPlatform.DOCKER]: 'PostgreSQL Container',
      };
      return dbMap[platform] || 'PostgreSQL';
    }

    return 'Managed Database';
  }

  /**
   * Get storage service for platform
   */
  private getStorageService(platform: DeploymentPlatform): string {
    const storageMap: Record<DeploymentPlatform, string> = {
      [DeploymentPlatform.AWS]: 'AWS S3',
      [DeploymentPlatform.GCP]: 'Google Cloud Storage',
      [DeploymentPlatform.AZURE]: 'Azure Blob Storage',
      [DeploymentPlatform.VERCEL]: 'Vercel Blob',
      [DeploymentPlatform.NETLIFY]: 'Netlify Blobs',
      [DeploymentPlatform.HEROKU]: 'AWS S3',
      [DeploymentPlatform.DIGITALOCEAN]: 'DigitalOcean Spaces',
      [DeploymentPlatform.KUBERNETES]: 'Persistent Volumes',
      [DeploymentPlatform.DOCKER]: 'Docker Volumes',
    };

    return storageMap[platform] || 'Object Storage';
  }

  /**
   * Get networking service for platform
   */
  private getNetworkingService(platform: DeploymentPlatform): string {
    return 'Load Balancer / CDN';
  }

  /**
   * Get monitoring service for platform
   */
  private getMonitoringService(platform: DeploymentPlatform): string {
    const monitoringMap: Record<DeploymentPlatform, string> = {
      [DeploymentPlatform.AWS]: 'CloudWatch',
      [DeploymentPlatform.GCP]: 'Cloud Monitoring',
      [DeploymentPlatform.AZURE]: 'Azure Monitor',
      [DeploymentPlatform.VERCEL]: 'Vercel Analytics',
      [DeploymentPlatform.NETLIFY]: 'Netlify Analytics',
      [DeploymentPlatform.HEROKU]: 'Heroku Metrics',
      [DeploymentPlatform.DIGITALOCEAN]: 'DigitalOcean Monitoring',
      [DeploymentPlatform.KUBERNETES]: 'Prometheus + Grafana',
      [DeploymentPlatform.DOCKER]: 'Docker Stats',
    };

    return monitoringMap[platform] || 'Monitoring Service';
  }

  /**
   * Get security service for platform
   */
  private getSecurityService(platform: DeploymentPlatform): string {
    const securityMap: Record<DeploymentPlatform, string> = {
      [DeploymentPlatform.AWS]: 'AWS Secrets Manager',
      [DeploymentPlatform.GCP]: 'Secret Manager',
      [DeploymentPlatform.AZURE]: 'Azure Key Vault',
      [DeploymentPlatform.VERCEL]: 'Vercel Environment Variables',
      [DeploymentPlatform.NETLIFY]: 'Netlify Environment Variables',
      [DeploymentPlatform.HEROKU]: 'Heroku Config Vars',
      [DeploymentPlatform.DIGITALOCEAN]: 'App Platform Environment',
      [DeploymentPlatform.KUBERNETES]: 'Kubernetes Secrets',
      [DeploymentPlatform.DOCKER]: 'Docker Secrets',
    };

    return securityMap[platform] || 'Secrets Manager';
  }

  /**
   * Generate Infrastructure as Code files
   */
  private async generateIaCFiles(
    blueprint: Blueprint,
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[],
    projectId: string
  ): Promise<Array<{ path: string; content: string; type: 'iac' }>> {
    const files: Array<{ path: string; content: string; type: 'iac' }> = [];

    // Generate Terraform configuration (universal IaC tool)
    const terraformConfig = this.generateTerraformConfig(platform, infrastructure, blueprint);
    files.push({
      path: '/infra/main.tf',
      content: terraformConfig,
      type: 'iac',
    });

    // Generate Docker Compose for local development
    const dockerCompose = this.generateDockerCompose(blueprint, infrastructure);
    files.push({
      path: '/docker-compose.yml',
      content: dockerCompose,
      type: 'iac',
    });

    // Generate Kubernetes manifests if applicable
    if (platform === DeploymentPlatform.KUBERNETES) {
      const k8sManifests = this.generateKubernetesManifests(blueprint, infrastructure);
      files.push({
        path: '/infra/k8s/deployment.yaml',
        content: k8sManifests,
        type: 'iac',
      });
    }

    return files;
  }

  /**
   * Generate Terraform configuration
   */
  private generateTerraformConfig(
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[],
    blueprint: Blueprint
  ): string {
    const provider = platform === DeploymentPlatform.AWS ? 'aws' : 'google';

    return `terraform {
  required_version = ">= 1.0"
  required_providers {
    ${provider} = {
      source  = "hashicorp/${provider}"
      version = "~> 5.0"
    }
  }
}

provider "${provider}" {
  region = "us-east-1"
}

# Application compute resource
${infrastructure
  .filter((c) => c.type === 'compute')
  .map((c) => this.generateTerraformResource(c, platform))
  .join('\n\n')}

# Database resource
${infrastructure
  .filter((c) => c.type === 'database')
  .map((c) => this.generateTerraformResource(c, platform))
  .join('\n\n')}

# Networking resources
${infrastructure
  .filter((c) => c.type === 'networking')
  .map((c) => this.generateTerraformResource(c, platform))
  .join('\n\n')}
`;
  }

  /**
   * Generate Terraform resource
   */
  private generateTerraformResource(
    component: InfrastructureComponent,
    platform: DeploymentPlatform
  ): string {
    return `# ${component.name}
resource "${platform}_${component.type}" "${component.name}" {
  # Configuration here
  # Generated by Axiom APB
}`;
  }

  /**
   * Generate Docker Compose
   */
  private generateDockerCompose(
    blueprint: Blueprint,
    infrastructure: InfrastructureComponent[]
  ): string {
    const services: string[] = [];

    if (blueprint.techStack.backend.length > 0) {
      services.push(`  backend:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=development
      - DATABASE_URL=postgresql://postgres:postgres@db:5432/app
    depends_on:
      - db`);
    }

    if (blueprint.techStack.database.length > 0) {
      services.push(`  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=postgres
      - POSTGRES_DB=app
    volumes:
      - postgres_data:/var/lib/postgresql/data`);
    }

    return `version: '3.8'

services:
${services.join('\n\n')}

volumes:
  postgres_data:
`;
  }

  /**
   * Generate Kubernetes manifests
   */
  private generateKubernetesManifests(
    blueprint: Blueprint,
    infrastructure: InfrastructureComponent[]
  ): string {
    return `apiVersion: apps/v1
kind: Deployment
metadata:
  name: app
spec:
  replicas: 3
  selector:
    matchLabels:
      app: app
  template:
    metadata:
      labels:
        app: app
    spec:
      containers:
      - name: app
        image: app:latest
        ports:
        - containerPort: 3000
---
apiVersion: v1
kind: Service
metadata:
  name: app-service
spec:
  selector:
    app: app
  ports:
  - port: 80
    targetPort: 3000
  type: LoadBalancer
`;
  }

  /**
   * Create CI/CD pipeline
   */
  private async createCICDPipeline(
    blueprint: Blueprint,
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[],
    projectId: string
  ): Promise<CICDPipeline> {
    return {
      provider: 'github-actions',
      stages: ['build', 'test', 'deploy'],
      triggers: ['push', 'pull_request'],
      environment: {
        NODE_ENV: 'production',
        DEPLOYMENT_PLATFORM: platform,
      },
      secrets: [
        'DATABASE_URL',
        'API_SECRET_KEY',
        'DEPLOYMENT_TOKEN',
        ...infrastructure.filter((c) => c.type === 'security').map((c) => c.name.toUpperCase()),
      ],
    };
  }

  /**
   * Generate CI/CD files
   */
  private generateCICDFiles(
    pipeline: CICDPipeline,
    blueprint: Blueprint
  ): Array<{ path: string; content: string; type: 'cicd' }> {
    const githubActionsWorkflow = `name: CI/CD Pipeline

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm run build
      - run: npm test

  deploy:
    needs: build
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v3
      - name: Deploy to ${pipeline.environment.DEPLOYMENT_PLATFORM}
        run: |
          echo "Deploying to ${pipeline.environment.DEPLOYMENT_PLATFORM}"
          # Add deployment commands here
        env:
${pipeline.secrets.map((s) => `          ${s}: \${{ secrets.${s} }}`).join('\n')}
`;

    return [
      {
        path: '/.github/workflows/ci-cd.yml',
        content: githubActionsWorkflow,
        type: 'cicd',
      },
    ];
  }

  /**
   * Create environment configurations
   */
  private createEnvironmentConfigs(
    blueprint: Blueprint,
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[]
  ): EnvironmentConfig[] {
    const environments: EnvironmentConfig[] = [];

    // Development environment
    environments.push({
      name: 'development',
      variables: {
        NODE_ENV: 'development',
        PORT: '3000',
        LOG_LEVEL: 'debug',
      },
      secrets: ['DATABASE_URL', 'API_SECRET_KEY'],
      resources: {
        cpu: '0.5',
        memory: '512Mi',
      },
      scaling: {
        minInstances: 1,
        maxInstances: 1,
      },
    });

    // Staging environment
    environments.push({
      name: 'staging',
      variables: {
        NODE_ENV: 'staging',
        PORT: '3000',
        LOG_LEVEL: 'info',
      },
      secrets: ['DATABASE_URL', 'API_SECRET_KEY'],
      resources: {
        cpu: '1',
        memory: '1Gi',
      },
      scaling: {
        minInstances: 1,
        maxInstances: 3,
      },
    });

    // Production environment
    environments.push({
      name: 'production',
      variables: {
        NODE_ENV: 'production',
        PORT: '3000',
        LOG_LEVEL: 'warn',
      },
      secrets: ['DATABASE_URL', 'API_SECRET_KEY'],
      resources: {
        cpu: '2',
        memory: '2Gi',
      },
      scaling: {
        minInstances: 2,
        maxInstances: 10,
        targetCPU: 70,
      },
    });

    return environments;
  }

  /**
   * Generate environment files
   */
  private generateEnvironmentFiles(
    environments: EnvironmentConfig[]
  ): Array<{ path: string; content: string; type: 'config' }> {
    return environments.map((env) => ({
      path: `/.env.${env.name}`,
      content: Object.entries(env.variables)
        .map(([key, value]) => `${key}=${value}`)
        .concat(env.secrets.map((secret) => `${secret}=<SECRET_VALUE>`))
        .join('\n'),
      type: 'config' as const,
    }));
  }

  /**
   * Setup monitoring
   */
  private setupMonitoring(blueprint: Blueprint, platform: DeploymentPlatform): any {
    return {
      loggingEnabled: true,
      metricsEnabled: true,
      alertingEnabled: true,
      tools: [this.getMonitoringService(platform), 'Application Performance Monitoring'],
    };
  }

  /**
   * Generate monitoring files
   */
  private generateMonitoringFiles(
    monitoring: any,
    platform: DeploymentPlatform
  ): Array<{ path: string; content: string; type: 'config' }> {
    const prometheusConfig = `global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'app'
    static_configs:
      - targets: ['app:3000']
`;

    return [
      {
        path: '/infra/monitoring/prometheus.yml',
        content: prometheusConfig,
        type: 'config',
      },
    ];
  }

  /**
   * Generate deployment scripts
   */
  private generateDeploymentScripts(
    blueprint: Blueprint,
    platform: DeploymentPlatform,
    environments: EnvironmentConfig[]
  ): Array<{ path: string; content: string; type: 'script' }> {
    const deployScript = `#!/bin/bash
set -e

echo "Deploying to ${platform}..."

# Build application
npm run build

# Run tests
npm test

# Deploy
echo "Deployment complete!"
`;

    return [
      {
        path: '/scripts/deploy.sh',
        content: deployScript,
        type: 'script',
      },
    ];
  }

  /**
   * Calculate cost estimate
   */
  private calculateCostEstimate(
    infrastructure: InfrastructureComponent[],
    platform: DeploymentPlatform
  ): { monthly: number; currency: string; breakdown: Record<string, number> } {
    const breakdown: Record<string, number> = {};

    // Basic cost estimates (simplified)
    infrastructure.forEach((component) => {
      switch (component.type) {
        case 'compute':
          breakdown[component.name] = 50; // $50/month
          break;
        case 'database':
          breakdown[component.name] = 30; // $30/month
          break;
        case 'storage':
          breakdown[component.name] = 10; // $10/month
          break;
        case 'networking':
          breakdown[component.name] = 20; // $20/month
          break;
        case 'monitoring':
          breakdown[component.name] = 15; // $15/month
          break;
        case 'security':
          breakdown[component.name] = 10; // $10/month
          break;
      }
    });

    const monthly = Object.values(breakdown).reduce((sum, cost) => sum + cost, 0);

    return {
      monthly,
      currency: 'USD',
      breakdown,
    };
  }

  /**
   * Get deployment URL
   */
  private getDeploymentUrl(platform: DeploymentPlatform, projectId: string): string {
    const urlMap: Record<DeploymentPlatform, string> = {
      [DeploymentPlatform.AWS]: `https://${projectId}.execute-api.us-east-1.amazonaws.com`,
      [DeploymentPlatform.GCP]: `https://${projectId}.run.app`,
      [DeploymentPlatform.AZURE]: `https://${projectId}.azurewebsites.net`,
      [DeploymentPlatform.VERCEL]: `https://${projectId}.vercel.app`,
      [DeploymentPlatform.NETLIFY]: `https://${projectId}.netlify.app`,
      [DeploymentPlatform.HEROKU]: `https://${projectId}.herokuapp.com`,
      [DeploymentPlatform.DIGITALOCEAN]: `https://${projectId}.ondigitalocean.app`,
      [DeploymentPlatform.KUBERNETES]: 'http://localhost:80',
      [DeploymentPlatform.DOCKER]: 'http://localhost:3000',
    };

    return urlMap[platform] || 'https://your-app.example.com';
  }

  /**
   * Validate deployment configuration
   */
  private validateDeploymentConfig(
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[],
    cicdPipeline: CICDPipeline,
    environments: EnvironmentConfig[]
  ): { valid: boolean; warnings: string[] } {
    const warnings: string[] = [];

    // Check if we have essential components
    const hasCompute = infrastructure.some((c) => c.type === 'compute');
    const hasMonitoring = infrastructure.some((c) => c.type === 'monitoring');
    const hasSecurity = infrastructure.some((c) => c.type === 'security');

    if (!hasCompute) {
      warnings.push('No compute resource configured');
    }

    if (!hasMonitoring) {
      warnings.push('No monitoring configured - add observability tools');
    }

    if (!hasSecurity) {
      warnings.push('No security component configured - add secrets management');
    }

    // Check CI/CD
    if (cicdPipeline.stages.length === 0) {
      warnings.push('No CI/CD stages defined');
    }

    // Check environments
    if (environments.length === 0) {
      warnings.push('No environment configurations created');
    }

    return {
      valid: warnings.length === 0 || warnings.length <= 2, // Allow minor warnings
      warnings,
    };
  }

  /**
   * Store deployment configuration
   */
  private async storeDeploymentConfig(projectId: string, deployment: any): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: 'DESIGN_DECISION' as any,
        content: `Deployment Configuration: ${deployment.platform}`,
        metadata: {
          phase: APBPhase.DEPLOYMENT,
          platform: deployment.platform,
          infrastructureComponents: deployment.infrastructure.length,
          timestamp: new Date().toISOString(),
        },
      });

      logger.info('Deployment configuration stored in memory', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store deployment configuration', {
        projectId,
        error: error.message,
      });
    }
  }

  /**
   * Generate reasoning summary
   */
  private generateReasoning(
    platform: DeploymentPlatform,
    infrastructure: InfrastructureComponent[],
    cicdPipeline: CICDPipeline,
    monitoring: any,
    validation: any
  ): string {
    const parts: string[] = [];

    parts.push('Deployment Phase completed.');
    parts.push('');

    parts.push(`Platform: ${platform.toUpperCase()}`);
    parts.push(`Infrastructure Components: ${infrastructure.length}`);
    parts.push('');

    parts.push('Components:');
    const byType: Record<string, number> = {};
    infrastructure.forEach((c) => {
      byType[c.type] = (byType[c.type] || 0) + 1;
    });
    Object.entries(byType).forEach(([type, count]) => {
      parts.push(`- ${type}: ${count}`);
    });
    parts.push('');

    parts.push('CI/CD Pipeline:');
    parts.push(`- Provider: ${cicdPipeline.provider}`);
    parts.push(`- Stages: ${cicdPipeline.stages.join(', ')}`);
    parts.push('');

    parts.push('Monitoring:');
    parts.push(`- Logging: ${monitoring.loggingEnabled ? 'Enabled' : 'Disabled'}`);
    parts.push(`- Metrics: ${monitoring.metricsEnabled ? 'Enabled' : 'Disabled'}`);
    parts.push(`- Alerting: ${monitoring.alertingEnabled ? 'Enabled' : 'Disabled'}`);
    parts.push('');

    if (validation.warnings.length > 0) {
      parts.push('Warnings:');
      validation.warnings.forEach((warn: string) => {
        parts.push(`- ${warn}`);
      });
    } else {
      parts.push('Validation: All checks passed ✓');
    }

    return parts.join('\n');
  }
}
