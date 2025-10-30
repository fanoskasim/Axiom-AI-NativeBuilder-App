import { logger } from '@axiom/shared-layer/observability/logger';
import { APBPhase, Blueprint } from '@axiom/shared-layer';
import { AgentType } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';

/**
 * Scaffolding Phase Result
 */
export interface ScaffoldingPhaseResult {
  phase: APBPhase.SCAFFOLDING;
  status: 'COMPLETED' | 'FAILED';
  scaffolding: {
    directories: string[];
    files: Array<{ path: string; content: string; type: string }>;
    configFiles: Array<{ path: string; content: string }>;
    dependencies: Record<string, string>;
    scripts: Record<string, string>;
  };
  reasoning: string;
  duration: number;
  error?: string;
}

/**
 * ScaffoldingPhase
 * 
 * Second phase of the APB lifecycle - generates project structure and boilerplate code.
 * 
 * Process:
 * 1. Load blueprint from previous phase
 * 2. Generate directory structure
 * 3. Create configuration files (package.json, tsconfig.json, etc.)
 * 4. Generate boilerplate files
 * 5. Set up dependencies and scripts
 * 6. Create README and documentation templates
 * 7. Validate scaffolding completeness
 * 
 * Output:
 * - Complete directory structure
 * - Configuration files (package.json, tsconfig.json, .env.example, etc.)
 * - Boilerplate files (entry points, basic components, utils)
 * - Dependency manifest
 * - Build and dev scripts
 * - Documentation templates
 * 
 * Success Criteria:
 * - All directories created
 * - All config files present
 * - Dependencies properly specified
 * - Scripts configured
 * - Project can be initialized and built
 */
export class ScaffoldingPhase {
  constructor(
    private prisma: PrismaClient,
    private memoryService: MemoryService,
    private geminiApiKey: string
  ) {
    logger.info('ScaffoldingPhase initialized');
  }

  /**
   * Execute scaffolding phase
   */
  async execute(
    projectId: string,
    blueprint: Blueprint
  ): Promise<ScaffoldingPhaseResult> {
    const startTime = Date.now();

    logger.info('Starting Scaffolding Phase', {
      projectId,
      architecture: blueprint.architecture.pattern,
    });

    try {
      // Step 1: Generate directory structure
      logger.info('Step 1: Generating directory structure');
      const directories = this.generateDirectoryStructure(blueprint);

      // Step 2: Generate configuration files
      logger.info('Step 2: Generating configuration files');
      const configFiles = await this.generateConfigFiles(blueprint, projectId);

      // Step 3: Generate boilerplate files
      logger.info('Step 3: Generating boilerplate files');
      const boilerplateFiles = await this.generateBoilerplateFiles(blueprint, projectId);

      // Step 4: Extract dependencies and scripts
      logger.info('Step 4: Extracting dependencies and scripts');
      const dependencies = this.extractDependencies(blueprint, configFiles);
      const scripts = this.extractScripts(blueprint);

      // Step 5: Validate scaffolding
      logger.info('Step 5: Validating scaffolding');
      const validation = this.validateScaffolding(
        directories,
        configFiles,
        boilerplateFiles,
        dependencies
      );

      if (!validation.valid) {
        throw new Error(`Scaffolding validation failed: ${validation.errors.join(', ')}`);
      }

      // Step 6: Store scaffolding in memory
      await this.storeScaffolding(projectId, {
        directories,
        files: boilerplateFiles,
        configFiles,
        dependencies,
        scripts,
      });

      const duration = Date.now() - startTime;

      logger.info('Scaffolding Phase completed', {
        projectId,
        duration,
        directoriesCreated: directories.length,
        filesCreated: boilerplateFiles.length + configFiles.length,
      });

      return {
        phase: APBPhase.SCAFFOLDING,
        status: 'COMPLETED',
        scaffolding: {
          directories,
          files: boilerplateFiles,
          configFiles,
          dependencies,
          scripts,
        },
        reasoning: this.generateReasoning(directories, boilerplateFiles, configFiles),
        duration,
      };
    } catch (error: any) {
      const duration = Date.now() - startTime;

      logger.error('Scaffolding Phase failed', {
        projectId,
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        phase: APBPhase.SCAFFOLDING,
        status: 'FAILED',
        scaffolding: {
          directories: [],
          files: [],
          configFiles: [],
          dependencies: {},
          scripts: {},
        },
        reasoning: `Scaffolding phase failed: ${error.message}`,
        duration,
        error: error.message,
      };
    }
  }

  /**
   * Generate directory structure from blueprint
   */
  private generateDirectoryStructure(blueprint: Blueprint): string[] {
    const directories: string[] = [];

    // Base directories
    directories.push('/');
    directories.push('/src');
    directories.push('/public');
    directories.push('/tests');

    // Add directories from file structure
    if (blueprint.fileStructure) {
      for (const dir of Object.keys(blueprint.fileStructure)) {
        if (!directories.includes(dir)) {
          directories.push(dir);
        }
      }
    }

    // Frontend directories
    if (blueprint.techStack.frontend && blueprint.techStack.frontend.length > 0) {
      directories.push('/src/components');
      directories.push('/src/pages');
      directories.push('/src/hooks');
      directories.push('/src/utils');
      directories.push('/src/services');
      directories.push('/src/types');
      directories.push('/src/styles');
      directories.push('/src/assets');
    }

    // Backend directories
    if (blueprint.techStack.backend && blueprint.techStack.backend.length > 0) {
      directories.push('/server');
      directories.push('/server/routes');
      directories.push('/server/controllers');
      directories.push('/server/models');
      directories.push('/server/middleware');
      directories.push('/server/services');
      directories.push('/server/utils');
      directories.push('/server/config');
    }

    // Database directories
    if (blueprint.techStack.database && blueprint.techStack.database.length > 0) {
      directories.push('/database');
      directories.push('/database/migrations');
      directories.push('/database/seeds');
    }

    // Infrastructure directories
    if (blueprint.techStack.infrastructure && blueprint.techStack.infrastructure.length > 0) {
      directories.push('/infra');
      directories.push('/infra/docker');
      directories.push('/infra/k8s');
      directories.push('/.github');
      directories.push('/.github/workflows');
    }

    return directories.sort();
  }

  /**
   * Generate configuration files
   */
  private async generateConfigFiles(
    blueprint: Blueprint,
    projectId: string
  ): Promise<Array<{ path: string; content: string }>> {
    const configFiles: Array<{ path: string; content: string }> = [];

    // Generate package.json
    const packageJson = this.generatePackageJson(blueprint);
    configFiles.push({
      path: '/package.json',
      content: JSON.stringify(packageJson, null, 2),
    });

    // Generate TypeScript config if TypeScript is used
    if (this.usesTypeScript(blueprint)) {
      const tsConfig = this.generateTsConfig(blueprint);
      configFiles.push({
        path: '/tsconfig.json',
        content: JSON.stringify(tsConfig, null, 2),
      });
    }

    // Generate .env.example
    const envExample = this.generateEnvExample(blueprint);
    configFiles.push({
      path: '/.env.example',
      content: envExample,
    });

    // Generate .gitignore
    const gitignore = this.generateGitignore(blueprint);
    configFiles.push({
      path: '/.gitignore',
      content: gitignore,
    });

    // Generate README.md
    const readme = this.generateReadme(blueprint, projectId);
    configFiles.push({
      path: '/README.md',
      content: readme,
    });

    // Generate Docker files if needed
    if (blueprint.techStack.infrastructure?.includes('Docker')) {
      const dockerfile = this.generateDockerfile(blueprint);
      configFiles.push({
        path: '/Dockerfile',
        content: dockerfile,
      });

      const dockerCompose = this.generateDockerCompose(blueprint);
      configFiles.push({
        path: '/docker-compose.yml',
        content: dockerCompose,
      });
    }

    // Generate CI/CD config if needed
    if (blueprint.deploymentStrategy.includes('CI/CD')) {
      const githubWorkflow = this.generateGithubWorkflow(blueprint);
      configFiles.push({
        path: '/.github/workflows/ci.yml',
        content: githubWorkflow,
      });
    }

    return configFiles;
  }

  /**
   * Generate boilerplate files
   */
  private async generateBoilerplateFiles(
    blueprint: Blueprint,
    projectId: string
  ): Promise<Array<{ path: string; content: string; type: string }>> {
    const files: Array<{ path: string; content: string; type: string }> = [];

    // Frontend entry point
    if (blueprint.techStack.frontend && blueprint.techStack.frontend.length > 0) {
      const mainFile = this.generateFrontendEntry(blueprint);
      files.push({
        path: this.usesTypeScript(blueprint) ? '/src/main.tsx' : '/src/main.jsx',
        content: mainFile,
        type: 'frontend',
      });

      const appComponent = this.generateAppComponent(blueprint);
      files.push({
        path: this.usesTypeScript(blueprint) ? '/src/App.tsx' : '/src/App.jsx',
        content: appComponent,
        type: 'frontend',
      });
    }

    // Backend entry point
    if (blueprint.techStack.backend && blueprint.techStack.backend.length > 0) {
      const serverFile = this.generateBackendEntry(blueprint);
      files.push({
        path: this.usesTypeScript(blueprint) ? '/server/index.ts' : '/server/index.js',
        content: serverFile,
        type: 'backend',
      });

      // Generate sample API routes
      for (const api of blueprint.apis.slice(0, 3)) {
        const routeFile = this.generateApiRoute(api, blueprint);
        const routeName = api.endpoint.split('/').pop() || 'default';
        files.push({
          path: this.usesTypeScript(blueprint) 
            ? `/server/routes/${routeName}.ts` 
            : `/server/routes/${routeName}.js`,
          content: routeFile,
          type: 'backend',
        });
      }
    }

    // Database setup
    if (blueprint.techStack.database && blueprint.techStack.database.length > 0) {
      const dbConfig = this.generateDatabaseConfig(blueprint);
      files.push({
        path: this.usesTypeScript(blueprint) 
          ? '/server/config/database.ts' 
          : '/server/config/database.js',
        content: dbConfig,
        type: 'backend',
      });
    }

    // Utility files
    const utilsFile = this.generateUtilsFile(blueprint);
    files.push({
      path: this.usesTypeScript(blueprint) ? '/src/utils/index.ts' : '/src/utils/index.js',
      content: utilsFile,
      type: 'utility',
    });

    return files;
  }

  /**
   * Generate package.json
   */
  private generatePackageJson(blueprint: Blueprint): any {
    const hasFrontend = blueprint.techStack.frontend?.length > 0;
    const hasBackend = blueprint.techStack.backend?.length > 0;
    const usesTS = this.usesTypeScript(blueprint);

    return {
      name: 'axiom-generated-project',
      version: '1.0.0',
      description: 'Project generated by Axiom APB',
      scripts: {
        ...(hasFrontend && {
          'dev:frontend': usesTS ? 'vite' : 'vite',
          'build:frontend': 'vite build',
        }),
        ...(hasBackend && {
          'dev:backend': usesTS ? 'ts-node server/index.ts' : 'node server/index.js',
          'build:backend': usesTS ? 'tsc' : 'echo "No build needed"',
        }),
        dev: hasFrontend && hasBackend 
          ? 'concurrently "npm run dev:frontend" "npm run dev:backend"'
          : hasFrontend ? 'npm run dev:frontend' : 'npm run dev:backend',
        build: 'npm run build:frontend && npm run build:backend',
        test: 'jest',
        lint: 'eslint src server',
      },
      dependencies: this.getBaseDependencies(blueprint),
      devDependencies: this.getDevDependencies(blueprint),
    };
  }

  /**
   * Generate TypeScript config
   */
  private generateTsConfig(blueprint: Blueprint): any {
    return {
      compilerOptions: {
        target: 'ES2020',
        module: 'ESNext',
        lib: ['ES2020', 'DOM'],
        jsx: 'react-jsx',
        strict: true,
        esModuleInterop: true,
        skipLibCheck: true,
        moduleResolution: 'bundler',
        resolveJsonModule: true,
        isolatedModules: true,
        outDir: './dist',
        baseUrl: './src',
        paths: {
          '@/*': ['*'],
        },
      },
      include: ['src/**/*', 'server/**/*'],
      exclude: ['node_modules', 'dist'],
    };
  }

  /**
   * Helper methods for file generation
   */
  private usesTypeScript(blueprint: Blueprint): boolean {
    return blueprint.techStack.frontend?.includes('TypeScript') ||
           blueprint.techStack.backend?.includes('TypeScript');
  }

  private generateEnvExample(blueprint: Blueprint): string {
    return `# Database
DATABASE_URL=postgresql://user:password@localhost:5432/dbname

# API Keys
API_SECRET_KEY=your_secret_key_here

# Server
PORT=3000
NODE_ENV=development

# Frontend
VITE_API_URL=http://localhost:3000/api
`;
  }

  private generateGitignore(blueprint: Blueprint): string {
    return `node_modules/
dist/
build/
.env
.env.local
*.log
.DS_Store
coverage/
`;
  }

  private generateReadme(blueprint: Blueprint, projectId: string): string {
    return `# Axiom Generated Project

This project was automatically generated by Axiom APB.

## Architecture

- **Pattern**: ${blueprint.architecture.pattern}
- **Tech Stack**: ${JSON.stringify(blueprint.techStack, null, 2)}

## Setup

\`\`\`bash
npm install
npm run dev
\`\`\`

## Deployment

${blueprint.deploymentStrategy}

## Security Considerations

${blueprint.securityConsiderations.map(c => `- ${c}`).join('\n')}
`;
  }

  private generateDockerfile(blueprint: Blueprint): string {
    return `FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
`;
  }

  private generateDockerCompose(blueprint: Blueprint): string {
    return `version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
`;
  }

  private generateGithubWorkflow(blueprint: Blueprint): string {
    return `name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v2
      - uses: actions/setup-node@v2
      - run: npm install
      - run: npm test
`;
  }

  private generateFrontendEntry(blueprint: Blueprint): string {
    return `import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
`;
  }

  private generateAppComponent(blueprint: Blueprint): string {
    return `import React from 'react'

function App() {
  return (
    <div className="App">
      <h1>Welcome to Axiom Generated App</h1>
    </div>
  )
}

export default App
`;
  }

  private generateBackendEntry(blueprint: Blueprint): string {
    return `import express from 'express'
import cors from 'cors'

const app = express()
const PORT = process.env.PORT || 3000

app.use(cors())
app.use(express.json())

// Routes
${blueprint.apis.map(api => `// ${api.method} ${api.endpoint} - ${api.description}`).join('\n')}

app.listen(PORT, () => {
  console.log(\`Server running on port \${PORT}\`)
})
`;
  }

  private generateApiRoute(api: any, blueprint: Blueprint): string {
    return `import { Router } from 'express'
const router = Router()

router.${api.method.toLowerCase()}('${api.endpoint}', (req, res) => {
  // ${api.description}
  res.json({ message: 'Not implemented yet' })
})

export default router
`;
  }

  private generateDatabaseConfig(blueprint: Blueprint): string {
    return `export const dbConfig = {
  url: process.env.DATABASE_URL,
  // Add database configuration here
}
`;
  }

  private generateUtilsFile(blueprint: Blueprint): string {
    return `export const formatDate = (date: Date): string => {
  return date.toISOString()
}

export const logger = {
  info: (message: string) => console.log(message),
  error: (message: string) => console.error(message),
}
`;
  }

  private getBaseDependencies(blueprint: Blueprint): Record<string, string> {
    const deps: Record<string, string> = {};

    if (blueprint.techStack.frontend?.includes('React')) {
      deps['react'] = '^18.2.0';
      deps['react-dom'] = '^18.2.0';
    }

    if (blueprint.techStack.backend?.includes('Express')) {
      deps['express'] = '^4.18.2';
      deps['cors'] = '^2.8.5';
    }

    return deps;
  }

  private getDevDependencies(blueprint: Blueprint): Record<string, string> {
    const deps: Record<string, string> = {
      'vite': '^4.0.0',
    };

    if (this.usesTypeScript(blueprint)) {
      deps['typescript'] = '^5.0.0';
      deps['@types/node'] = '^18.0.0';
      deps['@types/react'] = '^18.0.0';
      deps['@types/express'] = '^4.17.17';
    }

    return deps;
  }

  private extractDependencies(blueprint: Blueprint, configFiles: any[]): Record<string, string> {
    const packageJson = configFiles.find(f => f.path === '/package.json');
    if (packageJson) {
      const pkg = JSON.parse(packageJson.content);
      return { ...pkg.dependencies, ...pkg.devDependencies };
    }
    return {};
  }

  private extractScripts(blueprint: Blueprint): Record<string, string> {
    return {
      dev: 'npm run dev',
      build: 'npm run build',
      test: 'npm test',
    };
  }

  private validateScaffolding(
    directories: string[],
    configFiles: any[],
    boilerplateFiles: any[],
    dependencies: Record<string, string>
  ): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (directories.length === 0) {
      errors.push('No directories generated');
    }

    if (configFiles.length === 0) {
      errors.push('No configuration files generated');
    }

    if (!configFiles.find(f => f.path === '/package.json')) {
      errors.push('package.json missing');
    }

    if (boilerplateFiles.length === 0) {
      errors.push('No boilerplate files generated');
    }

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  private async storeScaffolding(projectId: string, scaffolding: any): Promise<void> {
    try {
      await this.memoryService.storeMemory({
        projectId,
        type: 'CODE_PATTERN' as any,
        content: `Scaffolding: ${JSON.stringify(scaffolding, null, 2)}`,
        metadata: {
          phase: APBPhase.SCAFFOLDING,
          scaffolding,
          timestamp: new Date().toISOString(),
        },
      });

      logger.info('Scaffolding stored in memory', { projectId });
    } catch (error: any) {
      logger.warn('Failed to store scaffolding in memory', {
        projectId,
        error: error.message,
      });
    }
  }

  private generateReasoning(
    directories: string[],
    boilerplateFiles: any[],
    configFiles: any[]
  ): string {
    return `Scaffolding Phase completed successfully.

Created:
- ${directories.length} directories
- ${configFiles.length} configuration files
- ${boilerplateFiles.length} boilerplate files

The project structure is ready for implementation.`;
  }
}
