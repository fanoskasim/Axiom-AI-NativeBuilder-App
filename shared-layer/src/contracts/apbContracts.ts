import { z } from 'zod';
import { AgentType, AgentStatus } from './agentContracts';

/**
 * APB (Autonomous Project Builder) Phases
 */
export enum APBPhase {
  BLUEPRINT = 'blueprint',
  SCAFFOLDING = 'scaffolding',
  IMPLEMENTATION = 'implementation',
  QUALITY_HEALING = 'quality_healing',
  DEPLOYMENT = 'deployment',
  COMPLETION = 'completion',
}

/**
 * APB Build Request Schema
 */
export const APBBuildRequestSchema = z.object({
  projectId: z.string().uuid(),
  goal: z.string().min(20),
  techStack: z.array(z.string()).optional(),
  constraints: z.object({
    maxBuildTimeMinutes: z.number().int().positive().default(60),
    qualityThreshold: z.number().min(0).max(1).default(0.85),
    securityLevel: z.enum(['basic', 'standard', 'strict']).default('standard'),
  }).optional(),
});

export type APBBuildRequest = z.infer<typeof APBBuildRequestSchema>;

/**
 * APB Progress Event Schema
 */
export const APBProgressEventSchema = z.object({
  projectId: z.string().uuid(),
  phase: z.nativeEnum(APBPhase),
  progress: z.number().min(0).max(100),
  currentAgent: z.nativeEnum(AgentType).optional(),
  message: z.string(),
  timestamp: z.string().datetime(),
  details: z.any().optional(),
});

export type APBProgressEvent = z.infer<typeof APBProgressEventSchema>;

/**
 * APB Task Schema
 */
export const APBTaskSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  phase: z.nativeEnum(APBPhase),
  agentType: z.nativeEnum(AgentType),
  description: z.string(),
  status: z.nativeEnum(AgentStatus),
  dependencies: z.array(z.string().uuid()).default([]),
  output: z.any().nullable(),
  createdAt: z.string().datetime(),
  startedAt: z.string().datetime().nullable(),
  completedAt: z.string().datetime().nullable(),
});

export type APBTask = z.infer<typeof APBTaskSchema>;

/**
 * Blueprint Schema
 * 
 * Complete project blueprint generated during APB Phase 1.
 * Includes architecture, tech stack, file structure, and deployment configuration.
 */
export const BlueprintSchema = z.object({
  // Project identification
  projectType: z.string().optional().describe('Type of project (e.g., "Full-stack Web App", "REST API", "Mobile App")'),
  
  // Core architecture
  architecture: z.object({
    pattern: z.string().describe('Architecture pattern (e.g., "MVC", "Microservices", "Serverless")'),
    layers: z.array(z.string()).describe('Application layers (e.g., ["presentation", "business", "data"])'),
    dataFlow: z.string().describe('How data flows through the system'),
  }),
  
  // Technology stack
  techStack: z.object({
    frontend: z.array(z.string()).describe('Frontend technologies (e.g., ["React", "TypeScript", "TailwindCSS"])'),
    backend: z.array(z.string()).describe('Backend technologies (e.g., ["Node.js", "Hono", "PostgreSQL"])'),
    database: z.array(z.string()).describe('Database technologies (e.g., ["PostgreSQL", "Redis"])'),
    infrastructure: z.array(z.string()).describe('Infrastructure tools (e.g., ["Docker", "Kubernetes", "Cloudflare"])'),
  }),
  
  // Project structure
  fileStructure: z.record(z.any()).describe('Complete file and directory structure'),
  
  // Feature set
  features: z.array(z.string()).default([]).describe('List of features to implement'),
  
  // API design
  apis: z.array(z.object({
    endpoint: z.string(),
    method: z.string(),
    description: z.string(),
  })).describe('API endpoints and their specifications'),
  
  // Security
  securityConsiderations: z.array(z.string()).describe('Security requirements and best practices'),
  
  // Deployment
  deploymentStrategy: z.string().describe('Overall deployment approach (e.g., "Continuous deployment via GitHub Actions")'),
  deploymentTarget: z.string().optional().describe('Target deployment platform (e.g., "cloudflare-pages", "vercel", "aws")'),
});

export type Blueprint = z.infer<typeof BlueprintSchema>;

/**
 * Code Generation Output Schema
 */
export const CodeGenerationOutputSchema = z.object({
  files: z.array(z.object({
    path: z.string(),
    content: z.string(),
    language: z.string(),
  })),
  dependencies: z.record(z.string()),
  scripts: z.record(z.string()),
  environment: z.record(z.string()).optional(),
});

export type CodeGenerationOutput = z.infer<typeof CodeGenerationOutputSchema>;
