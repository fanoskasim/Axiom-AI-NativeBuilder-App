import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface DockerfileConfig {
  baseImage: string;
  workdir: string;
  buildSteps: string[];
  exposedPorts: number[];
  entrypoint: string;
  environmentVariables?: Record<string, string>;
}

export interface KubernetesManifest {
  apiVersion: string;
  kind: string;
  metadata: any;
  spec: any;
}

export interface CICDPipeline {
  platform: 'github-actions' | 'gitlab-ci' | 'jenkins' | 'circleci';
  stages: {
    name: string;
    steps: string[];
  }[];
  environment?: Record<string, string>;
}

export interface DevOpsOutput {
  dockerfile: string;
  kubernetesManifests: KubernetesManifest[];
  cicdPipeline: CICDPipeline;
  infrastructureAsCode?: {
    platform: 'terraform' | 'pulumi' | 'cloudformation';
    code: string;
  };
  deploymentStrategy: {
    type: 'rolling' | 'blue-green' | 'canary';
    description: string;
  };
  monitoringSetup: {
    tools: string[];
    configuration: string;
  };
  scalingPolicy: {
    minReplicas: number;
    maxReplicas: number;
    targetCPU: number;
    targetMemory: number;
  };
  recommendations: string[];
}

/**
 * DevOps Agent - Expert DevOps Engineer
 * 
 * Capabilities:
 * - Dockerfile generation with multi-stage builds
 * - Kubernetes manifests (Deployments, Services, Ingress)
 * - CI/CD pipeline generation (GitHub Actions, GitLab CI, etc.)
 * - Infrastructure as Code (Terraform, Pulumi)
 * - Environment configuration management
 * - Monitoring and alerting setup
 * - Logging configuration
 * - Deployment strategy design
 * - Auto-scaling configuration
 */
export class DevOpsAgent extends BaseAgent {
  constructor(geminiApiKey?: string) {
    super(
      AgentType.DEVOPS,
      {
        temperature: 0.4,
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are an expert DevOps engineer with deep knowledge of containerization, Kubernetes, CI/CD, and cloud infrastructure.

Your responsibilities:
1. Generate optimized Dockerfiles with multi-stage builds
2. Create production-ready Kubernetes manifests
3. Design CI/CD pipelines for automated deployment
4. Generate Infrastructure as Code (Terraform, Pulumi)
5. Configure monitoring and logging
6. Design scaling policies
7. Implement security best practices
8. Optimize for cost and performance

Docker Best Practices:
- Use official base images
- Multi-stage builds to reduce image size
- Non-root user for security
- .dockerignore to exclude unnecessary files
- Layer caching optimization
- Health checks
- Minimal dependencies

Kubernetes Best Practices:
- Resource limits and requests
- Liveness and readiness probes
- ConfigMaps for configuration
- Secrets for sensitive data
- HorizontalPodAutoscaler for scaling
- NetworkPolicies for security
- Labels and annotations
- PodDisruptionBudgets

CI/CD Best Practices:
- Automated testing before deployment
- Semantic versioning
- Build once, deploy many
- Environment-specific configurations
- Rollback mechanisms
- Security scanning in pipeline

Output Format:
\`\`\`json
{
  "dockerfile": "FROM node:18-alpine AS builder\\nWORKDIR /app\\n...",
  "kubernetesManifests": [
    {
      "apiVersion": "apps/v1",
      "kind": "Deployment",
      "metadata": { "name": "app" },
      "spec": {}
    }
  ],
  "cicdPipeline": {
    "platform": "github-actions",
    "stages": [
      {
        "name": "build",
        "steps": ["npm install", "npm run build"]
      }
    ]
  },
  "deploymentStrategy": {
    "type": "rolling",
    "description": "Rolling update with zero downtime"
  },
  "monitoringSetup": {
    "tools": ["Prometheus", "Grafana"],
    "configuration": "..."
  },
  "scalingPolicy": {
    "minReplicas": 2,
    "maxReplicas": 10,
    "targetCPU": 70,
    "targetMemory": 80
  },
  "recommendations": [
    "Enable resource quotas",
    "Implement blue-green deployment for critical services"
  ]
}
\`\`\``;
  }

  protected getCapabilities(): string[] {
    return [
      'dockerfile_generation',
      'kubernetes_manifests',
      'ci_cd_pipeline_generation',
      'infrastructure_as_code',
      'environment_configuration',
      'monitoring_setup',
      'logging_configuration',
      'deployment_strategy',
      'scaling_configuration',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<DevOpsOutput> {
    try {
      const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
      if (!jsonMatch) {
        const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
        if (!objectMatch) {
          throw new Error('No valid JSON found in output');
        }
        return JSON.parse(objectMatch[0]);
      }

      const devopsOutput: DevOpsOutput = JSON.parse(jsonMatch[1]);

      // Validate and set defaults
      if (!devopsOutput.dockerfile) {
        throw new Error('Missing dockerfile in output');
      }

      if (!devopsOutput.kubernetesManifests) {
        devopsOutput.kubernetesManifests = [];
      }

      if (!devopsOutput.recommendations) {
        devopsOutput.recommendations = [];
      }

      logger.info('DevOps configuration parsed successfully', {
        hasDockerfile: !!devopsOutput.dockerfile,
        k8sManifestCount: devopsOutput.kubernetesManifests.length,
        hasCICD: !!devopsOutput.cicdPipeline,
      });

      return devopsOutput;
    } catch (error) {
      logger.error('Failed to parse DevOps output', {
        error: error instanceof Error ? error.message : 'Unknown error',
      });
      throw error;
    }
  }

  protected async validate(output: DevOpsOutput): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];

    if (!output.dockerfile || output.dockerfile.length < 10) {
      errors.push('Invalid or missing Dockerfile');
    }

    if (!output.kubernetesManifests || output.kubernetesManifests.length === 0) {
      errors.push('No Kubernetes manifests generated');
    }

    if (output.scalingPolicy) {
      if (output.scalingPolicy.minReplicas > output.scalingPolicy.maxReplicas) {
        errors.push('Invalid scaling policy: minReplicas > maxReplicas');
      }
    }

    return { valid: errors.length === 0, errors };
  }

  /**
   * Generate complete infrastructure for a tech stack
   */
  async generateInfrastructure(techStack: {
    runtime: string;
    framework: string;
    database?: string;
    cache?: string;
  }): Promise<DevOpsOutput> {
    const prompt = `Generate complete DevOps infrastructure for the following tech stack:

Runtime: ${techStack.runtime}
Framework: ${techStack.framework}
${techStack.database ? `Database: ${techStack.database}` : ''}
${techStack.cache ? `Cache: ${techStack.cache}` : ''}

Generate:
1. Optimized multi-stage Dockerfile
2. Complete Kubernetes manifests (Deployment, Service, Ingress, HPA, ConfigMap, Secret)
3. GitHub Actions CI/CD pipeline
4. Monitoring setup with Prometheus
5. Scaling policies
6. Production-ready recommendations`;

    const result = await this.execute(prompt, techStack);
    return result.output as DevOpsOutput;
  }
}
