/**
 * Intent Recognition Service
 * Analyzes user messages to determine intent and trigger appropriate actions
 */

export interface Intent {
  type: 'build' | 'chat' | 'debug' | 'explain' | 'modify' | 'unknown';
  confidence: number;
  projectType?: 'calculator' | 'dashboard' | 'website' | 'app' | 'custom';
  action?: string;
  parameters?: Record<string, any>;
}

export class IntentRecognizer {
  /**
   * Build-related keywords and patterns
   */
  private buildPatterns = {
    calculator: [
      /\b(build|create|make|generate)\s+(a\s+)?(simple\s+)?calculator\b/i,
      /\bcalculator\s+(app|application|project)\b/i,
      /\b(math|arithmetic)\s+calculator\b/i,
    ],
    dashboard: [
      /\b(build|create|make|generate)\s+(a\s+)?(social\s+media\s+)?dashboard\b/i,
      /\bdashboard\s+(app|application|project)\b/i,
      /\b(analytics|metrics)\s+dashboard\b/i,
      /\b(admin|management)\s+panel\b/i,
    ],
    website: [
      // More flexible patterns that handle typos and variations
      /\b(build|create|make|generate).*\b(website|web\s*site|webpage|web\s*page)\b/i,
      /\b(build|create|make|generate).*\b(portfolio|portifolio|portifio|portfoli?o).*\b(website|site|page)\b/i,
      /\b(portfolio|portifolio|portifio|portfoli?o).*\b(website|site|page)\b/i,
      /\bweb(site|page)?\s+(for|as)\s+.*\b(developer|dev)\b/i,
      /\b(personal|portfolio|portifolio)\s+(website|site|page)\b/i,
      /\b(landing|home)\s+page\b/i,
      // Handle "website for [name/title]" pattern
      /\b(build|create|make).*\bsite\b.*\bfor\b/i,
    ],
    app: [
      /\b(build|create|make|generate)\s+(an?\s+)?app(lication)?\b/i,
      /\btodo\s+(app|list)\b/i,
      /\bnote(s)?\s+(app|taking)\b/i,
      /\bchat\s+(app|application)\b/i,
    ],
  };

  /**
   * Action keywords
   */
  private actionKeywords = {
    build: ['build', 'create', 'make', 'generate', 'develop', 'construct'],
    modify: ['modify', 'change', 'update', 'edit', 'fix', 'improve'],
    explain: ['explain', 'how', 'what', 'why', 'tell me', 'describe'],
    debug: ['debug', 'error', 'bug', 'issue', 'problem', 'not working'],
  };

  /**
   * Analyze user message and extract intent
   */
  recognizeIntent(message: string): Intent {
    const lowerMessage = message.toLowerCase();

    // Check for build intent
    const buildIntent = this.detectBuildIntent(message, lowerMessage);
    if (buildIntent.type === 'build') {
      return buildIntent;
    }

    // Check for other action types
    const actionType = this.detectActionType(lowerMessage);

    // Check for debug intent
    if (actionType === 'debug') {
      return {
        type: 'debug',
        confidence: 0.8,
        action: 'debug',
      };
    }

    // Check for explain intent
    if (actionType === 'explain') {
      return {
        type: 'explain',
        confidence: 0.7,
        action: 'explain',
      };
    }

    // Check for modify intent
    if (actionType === 'modify') {
      return {
        type: 'modify',
        confidence: 0.7,
        action: 'modify',
      };
    }

    // Default to chat
    return {
      type: 'chat',
      confidence: 0.5,
      action: 'chat',
    };
  }

  /**
   * Detect build intent and project type
   */
  private detectBuildIntent(message: string, lowerMessage: string): Intent {
    // Check each project type
    for (const [projectType, patterns] of Object.entries(this.buildPatterns)) {
      for (const pattern of patterns) {
        if (pattern.test(message)) {
          console.log(`[IntentRecognizer] Matched project type: ${projectType}, pattern: ${pattern}`);
          return {
            type: 'build',
            confidence: 0.9,
            projectType: projectType as any,
            action: 'build',
            parameters: {
              description: message,
            },
          };
        }
      }
    }
    
    console.log('[IntentRecognizer] No specific project type matched, checking generic build keywords');

    // Check for generic build keywords without specific type
    const hasBuildKeyword = this.actionKeywords.build.some(keyword =>
      lowerMessage.includes(keyword)
    );

    if (hasBuildKeyword) {
      return {
        type: 'build',
        confidence: 0.6,
        projectType: 'custom',
        action: 'build',
        parameters: {
          description: message,
        },
      };
    }

    return {
      type: 'unknown',
      confidence: 0,
    };
  }

  /**
   * Detect action type from message
   */
  private detectActionType(lowerMessage: string): string | null {
    for (const [action, keywords] of Object.entries(this.actionKeywords)) {
      if (keywords.some(keyword => lowerMessage.includes(keyword))) {
        return action;
      }
    }
    return null;
  }

  /**
   * Extract project requirements from message
   */
  extractRequirements(message: string): string[] {
    const requirements: string[] = [];
    const lowerMessage = message.toLowerCase();

    // Feature keywords
    const features = {
      responsive: /\b(responsive|mobile|mobile-friendly)\b/i,
      animations: /\b(animations?|animated|transitions?)\b/i,
      dark_mode: /\b(dark\s+mode|dark\s+theme)\b/i,
      authentication: /\b(auth|login|sign\s*up|authentication)\b/i,
      database: /\b(database|db|data\s+storage)\b/i,
      api: /\b(api|rest|endpoint)\b/i,
    };

    for (const [feature, pattern] of Object.entries(features)) {
      if (pattern.test(message)) {
        requirements.push(feature.replace('_', ' '));
      }
    }

    return requirements;
  }

  /**
   * Generate APB build parameters from intent
   */
  generateBuildParams(intent: Intent, userId: string, projectId: string): any | null {
    if (intent.type !== 'build' || !intent.projectType) {
      return null;
    }

    return {
      projectId,
      userId,
      description: intent.parameters?.description || 'User requested project',
      type: intent.projectType,
      requirements: this.extractRequirements(intent.parameters?.description || ''),
    };
  }
}

// Export singleton instance
export const intentRecognizer = new IntentRecognizer();
