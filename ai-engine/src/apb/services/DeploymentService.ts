import { CommandExecutor, CommandResult } from './CommandExecutor';
import { logger } from '@axiom/shared-layer';
import * as path from 'path';

/**
 * Result of a deployment operation
 */
export interface DeploymentResult {
  /** Whether deployment was successful */
  success: boolean;
  /** Deployment URL (if successful) */
  url: string;
  /** Platform deployed to */
  platform: string;
  /** Build time in milliseconds */
  buildTime: number;
  /** Deployment time in milliseconds */
  deployTime: number;
  /** Total time (build + deploy) in milliseconds */
  totalTime: number;
  /** Error message (if failed) */
  error?: string;
  /** Additional deployment details */
  details?: {
    projectName?: string;
    branch?: string;
    commitHash?: string;
    buildOutput?: string;
  };
}

/**
 * Deployment platform options
 */
export type DeploymentPlatform = 
  | 'cloudflare-pages'
  | 'vercel'
  | 'netlify'
  | 'none';

/**
 * DeploymentService - Handle automated project deployment to various platforms
 * 
 * Supported Platforms:
 * - Cloudflare Pages (primary)
 * - Vercel (optional)
 * - Netlify (optional)
 * 
 * Features:
 * - Build project before deployment
 * - Extract deployment URLs
 * - Platform-specific configuration
 * - Error handling and logging
 * - Timeout protection
 * 
 * Usage:
 * ```typescript
 * const service = new DeploymentService();
 * const result = await service.deploy(
 *   'proj-123',
 *   '/path/to/project',
 *   'cloudflare-pages'
 * );
 * 
 * if (result.success) {
 *   console.log('Deployed to:', result.url);
 * }
 * ```
 */
export class DeploymentService {
  private executor: CommandExecutor;

  constructor() {
    this.executor = new CommandExecutor();
  }

  /**
   * Deploy a project to the specified platform
   * 
   * @param projectId - Unique project identifier
   * @param projectDir - Absolute path to project directory
   * @param platform - Target deployment platform
   * @returns Promise<DeploymentResult> - Deployment result with URL
   * 
   * @example
   * ```typescript
   * const result = await deploymentService.deploy(
   *   'proj-abc123',
   *   '/home/user/projects/proj-abc123',
   *   'cloudflare-pages'
   * );
   * ```
   */
  async deploy(
    projectId: string,
    projectDir: string,
    platform: DeploymentPlatform
  ): Promise<DeploymentResult> {
    const startTime = Date.now();

    logger.info('[DeploymentService] Starting deployment', {
      projectId,
      platform,
      projectDir,
    });

    try {
      // Handle no deployment case
      if (platform === 'none') {
        return {
          success: true,
          url: '',
          platform: 'none',
          buildTime: 0,
          deployTime: 0,
          totalTime: 0,
        };
      }

      // Select deployment method based on platform
      switch (platform) {
        case 'cloudflare-pages':
          return await this.deployToCloudflare(projectId, projectDir, startTime);
        
        case 'vercel':
          return await this.deployToVercel(projectId, projectDir, startTime);
        
        case 'netlify':
          return await this.deployToNetlify(projectId, projectDir, startTime);
        
        default:
          return {
            success: false,
            url: '',
            platform,
            buildTime: 0,
            deployTime: 0,
            totalTime: Date.now() - startTime,
            error: `Unsupported platform: ${platform}`,
          };
      }
    } catch (error: any) {
      const totalTime = Date.now() - startTime;

      logger.error('[DeploymentService] Deployment failed', {
        projectId,
        platform,
        error: error.message,
        totalTime,
      });

      return {
        success: false,
        url: '',
        platform,
        buildTime: 0,
        deployTime: 0,
        totalTime,
        error: error.message,
      };
    }
  }

  /**
   * Deploy to Cloudflare Pages
   * 
   * Requirements:
   * - wrangler CLI installed
   * - CLOUDFLARE_API_TOKEN environment variable set
   * - package.json with "build" script
   * - wrangler.toml or wrangler.jsonc configuration
   */
  private async deployToCloudflare(
    projectId: string,
    projectDir: string,
    startTime: number
  ): Promise<DeploymentResult> {
    logger.info('[DeploymentService] Deploying to Cloudflare Pages', { projectId });

    // 1. Check if wrangler is available
    const hasWrangler = await this.executor.isCommandAvailable('wrangler') ||
                        await this.executor.isCommandAvailable('npx');
    
    if (!hasWrangler) {
      throw new Error('wrangler CLI not available. Install with: npm install -g wrangler');
    }

    // 2. Check for API token
    if (!process.env.CLOUDFLARE_API_TOKEN && !process.env.CLOUDFLARE_ACCOUNT_ID) {
      logger.warn('[DeploymentService] CLOUDFLARE_API_TOKEN not set, deployment may require manual authentication');
    }

    // 3. Build the project
    const buildStartTime = Date.now();
    
    const buildResult = await this.executor.execute('npm run build', {
      cwd: projectDir,
      timeout: 300000, // 5 minutes
      label: 'npm run build',
    });

    const buildTime = Date.now() - buildStartTime;

    if (!buildResult.success) {
      throw new Error(`Build failed: ${buildResult.stderr}`);
    }

    logger.info('[DeploymentService] Build completed', {
      projectId,
      buildTime,
    });

    // 4. Deploy to Cloudflare Pages
    const deployStartTime = Date.now();

    // Use npx wrangler to ensure it's available even if not globally installed
    const deployCommand = `npx wrangler pages deploy dist --project-name=${projectId}`;

    const deployResult = await this.executor.execute(deployCommand, {
      cwd: projectDir,
      timeout: 300000, // 5 minutes
      env: {
        CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN || '',
        CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID || '',
      },
      label: 'wrangler pages deploy',
    });

    const deployTime = Date.now() - deployStartTime;
    const totalTime = Date.now() - startTime;

    if (!deployResult.success) {
      throw new Error(`Cloudflare deployment failed: ${deployResult.stderr}`);
    }

    // 5. Extract deployment URL from output
    const url = this.extractCloudflareUrl(deployResult.stdout);

    if (!url) {
      logger.warn('[DeploymentService] Could not extract deployment URL from output', {
        projectId,
        stdout: deployResult.stdout.substring(0, 500),
      });
    }

    logger.info('[DeploymentService] Cloudflare deployment successful', {
      projectId,
      url,
      buildTime,
      deployTime,
      totalTime,
    });

    return {
      success: true,
      url: url || `https://${projectId}.pages.dev`,
      platform: 'cloudflare-pages',
      buildTime,
      deployTime,
      totalTime,
      details: {
        projectName: projectId,
        buildOutput: deployResult.stdout.substring(0, 1000),
      },
    };
  }

  /**
   * Deploy to Vercel
   * 
   * Requirements:
   * - vercel CLI installed
   * - VERCEL_TOKEN environment variable set
   * - vercel.json configuration (optional)
   */
  private async deployToVercel(
    projectId: string,
    projectDir: string,
    startTime: number
  ): Promise<DeploymentResult> {
    logger.info('[DeploymentService] Deploying to Vercel', { projectId });

    // Check if vercel is available
    const hasVercel = await this.executor.isCommandAvailable('vercel') ||
                      await this.executor.isCommandAvailable('npx');
    
    if (!hasVercel) {
      throw new Error('vercel CLI not available. Install with: npm install -g vercel');
    }

    // Check for token
    if (!process.env.VERCEL_TOKEN) {
      throw new Error('VERCEL_TOKEN environment variable not set');
    }

    // Build is handled by Vercel
    const buildStartTime = Date.now();
    
    // Deploy with Vercel (includes build)
    const deployCommand = 'npx vercel deploy --prod --yes';
    
    const deployResult = await this.executor.execute(deployCommand, {
      cwd: projectDir,
      timeout: 600000, // 10 minutes (Vercel builds can be slow)
      env: {
        VERCEL_TOKEN: process.env.VERCEL_TOKEN,
      },
      label: 'vercel deploy',
    });

    const totalTime = Date.now() - startTime;
    const buildTime = Date.now() - buildStartTime;

    if (!deployResult.success) {
      throw new Error(`Vercel deployment failed: ${deployResult.stderr}`);
    }

    // Extract URL (Vercel outputs the URL directly)
    const url = this.extractVercelUrl(deployResult.stdout);

    logger.info('[DeploymentService] Vercel deployment successful', {
      projectId,
      url,
      totalTime,
    });

    return {
      success: true,
      url: url || '',
      platform: 'vercel',
      buildTime,
      deployTime: totalTime - buildTime,
      totalTime,
      details: {
        buildOutput: deployResult.stdout.substring(0, 1000),
      },
    };
  }

  /**
   * Deploy to Netlify
   * 
   * Requirements:
   * - netlify CLI installed
   * - NETLIFY_AUTH_TOKEN environment variable set
   * - netlify.toml configuration (optional)
   */
  private async deployToNetlify(
    projectId: string,
    projectDir: string,
    startTime: number
  ): Promise<DeploymentResult> {
    logger.info('[DeploymentService] Deploying to Netlify', { projectId });

    // Check if netlify is available
    const hasNetlify = await this.executor.isCommandAvailable('netlify') ||
                       await this.executor.isCommandAvailable('npx');
    
    if (!hasNetlify) {
      throw new Error('netlify CLI not available. Install with: npm install -g netlify-cli');
    }

    // Check for token
    if (!process.env.NETLIFY_AUTH_TOKEN) {
      throw new Error('NETLIFY_AUTH_TOKEN environment variable not set');
    }

    // Build the project
    const buildStartTime = Date.now();
    
    const buildResult = await this.executor.execute('npm run build', {
      cwd: projectDir,
      timeout: 300000, // 5 minutes
      label: 'npm run build',
    });

    const buildTime = Date.now() - buildStartTime;

    if (!buildResult.success) {
      throw new Error(`Build failed: ${buildResult.stderr}`);
    }

    // Deploy to Netlify
    const deployStartTime = Date.now();
    
    const deployCommand = 'npx netlify deploy --prod --dir=dist';
    
    const deployResult = await this.executor.execute(deployCommand, {
      cwd: projectDir,
      timeout: 300000, // 5 minutes
      env: {
        NETLIFY_AUTH_TOKEN: process.env.NETLIFY_AUTH_TOKEN,
      },
      label: 'netlify deploy',
    });

    const deployTime = Date.now() - deployStartTime;
    const totalTime = Date.now() - startTime;

    if (!deployResult.success) {
      throw new Error(`Netlify deployment failed: ${deployResult.stderr}`);
    }

    // Extract URL
    const url = this.extractNetlifyUrl(deployResult.stdout);

    logger.info('[DeploymentService] Netlify deployment successful', {
      projectId,
      url,
      buildTime,
      deployTime,
      totalTime,
    });

    return {
      success: true,
      url: url || '',
      platform: 'netlify',
      buildTime,
      deployTime,
      totalTime,
      details: {
        buildOutput: deployResult.stdout.substring(0, 1000),
      },
    };
  }

  /**
   * Extract Cloudflare Pages URL from deployment output
   * 
   * Example output:
   * "✨ Deployment complete! Take a peek over at https://abc123.proj-name.pages.dev"
   */
  private extractCloudflareUrl(stdout: string): string {
    // Look for https://...pages.dev URLs
    const match = stdout.match(/https:\/\/[^\s]+\.pages\.dev/i);
    return match ? match[0] : '';
  }

  /**
   * Extract Vercel URL from deployment output
   * 
   * Example output:
   * "https://project-name-abc123.vercel.app"
   */
  private extractVercelUrl(stdout: string): string {
    // Vercel outputs the URL on the last line typically
    const lines = stdout.trim().split('\n');
    const lastLine = lines[lines.length - 1];
    
    // Look for https://...vercel.app URLs
    const match = lastLine.match(/https:\/\/[^\s]+\.vercel\.app/i);
    return match ? match[0] : '';
  }

  /**
   * Extract Netlify URL from deployment output
   * 
   * Example output:
   * "Website URL: https://abc123.netlify.app"
   */
  private extractNetlifyUrl(stdout: string): string {
    // Look for https://...netlify.app URLs
    const match = stdout.match(/https:\/\/[^\s]+\.netlify\.app/i);
    return match ? match[0] : '';
  }

  /**
   * Check if a platform is available for deployment
   * 
   * @param platform - Platform to check
   * @returns Promise<boolean> - True if platform can be used
   */
  async isPlatformAvailable(platform: DeploymentPlatform): Promise<boolean> {
    if (platform === 'none') {
      return true;
    }

    switch (platform) {
      case 'cloudflare-pages':
        return await this.executor.isCommandAvailable('wrangler') ||
               await this.executor.isCommandAvailable('npx');
      
      case 'vercel':
        return (await this.executor.isCommandAvailable('vercel') ||
                await this.executor.isCommandAvailable('npx')) &&
               !!process.env.VERCEL_TOKEN;
      
      case 'netlify':
        return (await this.executor.isCommandAvailable('netlify') ||
                await this.executor.isCommandAvailable('npx')) &&
               !!process.env.NETLIFY_AUTH_TOKEN;
      
      default:
        return false;
    }
  }
}
