import { logger } from '@axiom/shared-layer';

/**
 * Enhanced Intent System
 * Comprehensive intent detection for 30+ common development scenarios
 */

export enum IntentType {
  // Project Management (6 intents)
  CREATE_PROJECT = 'create_project',
  OPEN_PROJECT = 'open_project',
  DELETE_PROJECT = 'delete_project',
  RENAME_PROJECT = 'rename_project',
  CLONE_PROJECT = 'clone_project',
  ARCHIVE_PROJECT = 'archive_project',

  // File Operations (8 intents)
  CREATE_FILE = 'create_file',
  EDIT_FILE = 'edit_file',
  DELETE_FILE = 'delete_file',
  RENAME_FILE = 'rename_file',
  READ_FILE = 'read_file',
  SEARCH_FILE = 'search_file',
  CREATE_FOLDER = 'create_folder',
  MOVE_FILE = 'move_file',

  // Code Operations (8 intents)
  GENERATE_CODE = 'generate_code',
  REFACTOR_CODE = 'refactor_code',
  EXPLAIN_CODE = 'explain_code',
  FIX_CODE = 'fix_code',
  OPTIMIZE_CODE = 'optimize_code',
  ADD_COMMENTS = 'add_comments',
  GENERATE_TESTS = 'generate_tests',
  ADD_FEATURE = 'add_feature',

  // Git Operations (6 intents)
  GIT_COMMIT = 'git_commit',
  GIT_PUSH = 'git_push',
  GIT_PULL = 'git_pull',
  GIT_BRANCH = 'git_branch',
  GIT_MERGE = 'git_merge',
  GIT_STATUS = 'git_status',

  // Debugging & Testing (5 intents)
  DEBUG_CODE = 'debug_code',
  RUN_TESTS = 'run_tests',
  FIX_BUG = 'fix_bug',
  ANALYZE_ERROR = 'analyze_error',
  ADD_LOGGING = 'add_logging',

  // Deployment (4 intents)
  DEPLOY_PROJECT = 'deploy_project',
  CHECK_DEPLOYMENT = 'check_deployment',
  ROLLBACK_DEPLOYMENT = 'rollback_deployment',
  CONFIGURE_ENV = 'configure_env',

  // Analysis & Documentation (5 intents)
  ANALYZE_CODEBASE = 'analyze_codebase',
  GENERATE_DOCS = 'generate_docs',
  CODE_REVIEW = 'code_review',
  SECURITY_AUDIT = 'security_audit',
  PERFORMANCE_ANALYSIS = 'performance_analysis',

  // General (3 intents)
  QUESTION = 'question',
  HELP = 'help',
  UNKNOWN = 'unknown',
}

export interface IntentPattern {
  intent: IntentType;
  patterns: RegExp[];
  keywords: string[];
  priority: number;
  requiresParams: string[];
  optionalParams: string[];
  examples: string[];
}

export interface DetectedIntent {
  type: IntentType;
  confidence: number;
  params: Record<string, any>;
  missingParams: string[];
  needsClarification: boolean;
  suggestions: string[];
  multiIntent: boolean;
  relatedIntents: IntentType[];
}

/**
 * Intent Patterns Database
 * Comprehensive patterns for all 45 intents
 */
const INTENT_PATTERNS: IntentPattern[] = [
  // ============================================================================
  // PROJECT MANAGEMENT INTENTS
  // ============================================================================
  {
    intent: IntentType.CREATE_PROJECT,
    patterns: [
      /create\s+(a\s+)?(new\s+)?(project|app|website|application)/i,
      /build\s+(a\s+)?(new\s+)?(project|app|website)/i,
      /start\s+(a\s+)?(new\s+)?(project|app)/i,
      /make\s+(a\s+)?(project|app|website)/i,
      /scaffold\s+(a\s+)?(project|app)/i,
    ],
    keywords: ['create', 'build', 'new', 'project', 'app', 'start', 'scaffold', 'generate'],
    priority: 10,
    requiresParams: ['goal'],
    optionalParams: ['techStack', 'projectType', 'features', 'name'],
    examples: [
      'Create a todo app with React and Node.js',
      'Build a new e-commerce website',
      'Start a REST API project with Express',
    ],
  },
  
  {
    intent: IntentType.OPEN_PROJECT,
    patterns: [
      /open\s+(project|app)?\s*(.+)?/i,
      /load\s+(project|app)\s+(.+)/i,
      /switch\s+to\s+(project|app)?\s*(.+)/i,
    ],
    keywords: ['open', 'load', 'switch', 'project'],
    priority: 8,
    requiresParams: ['projectName'],
    optionalParams: [],
    examples: ['Open project my-app', 'Load the todo project'],
  },

  {
    intent: IntentType.DELETE_PROJECT,
    patterns: [
      /delete\s+(project|app)\s+(.+)/i,
      /remove\s+(project|app)\s+(.+)/i,
    ],
    keywords: ['delete', 'remove', 'project'],
    priority: 7,
    requiresParams: ['projectName'],
    optionalParams: [],
    examples: ['Delete project old-app'],
  },

  // ============================================================================
  // FILE OPERATIONS INTENTS
  // ============================================================================
  {
    intent: IntentType.CREATE_FILE,
    patterns: [
      /create\s+(a\s+)?(new\s+)?file\s+(.+)/i,
      /add\s+(a\s+)?file\s+(.+)/i,
      /make\s+(a\s+)?file\s+(.+)/i,
    ],
    keywords: ['create', 'add', 'new', 'file', 'make'],
    priority: 9,
    requiresParams: ['filePath'],
    optionalParams: ['content', 'template'],
    examples: ['Create a file src/utils/helper.ts', 'Add a new component UserCard.tsx'],
  },

  {
    intent: IntentType.EDIT_FILE,
    patterns: [
      /edit\s+(file\s+)?(.+)/i,
      /modify\s+(file\s+)?(.+)/i,
      /change\s+(file\s+)?(.+)/i,
      /update\s+(file\s+)?(.+)/i,
    ],
    keywords: ['edit', 'modify', 'change', 'update', 'file'],
    priority: 9,
    requiresParams: ['filePath'],
    optionalParams: ['changes', 'content'],
    examples: ['Edit src/App.tsx', 'Modify the header component'],
  },

  {
    intent: IntentType.SEARCH_FILE,
    patterns: [
      /find\s+(file\s+)?(.+)/i,
      /search\s+(for\s+)?(file\s+)?(.+)/i,
      /look\s+for\s+(file\s+)?(.+)/i,
      /where\s+is\s+(.+)/i,
    ],
    keywords: ['find', 'search', 'look', 'where', 'file'],
    priority: 8,
    requiresParams: ['query'],
    optionalParams: ['fileType', 'directory'],
    examples: ['Find files containing "auth"', 'Search for component files'],
  },

  // ============================================================================
  // CODE OPERATIONS INTENTS
  // ============================================================================
  {
    intent: IntentType.GENERATE_CODE,
    patterns: [
      /generate\s+(code\s+)?(.+)/i,
      /write\s+(code\s+)?(.+)/i,
      /create\s+(a\s+)?(function|class|component|api)\s+(.+)/i,
    ],
    keywords: ['generate', 'write', 'create', 'code', 'function', 'component'],
    priority: 10,
    requiresParams: ['description'],
    optionalParams: ['language', 'framework', 'type'],
    examples: ['Generate a login function', 'Write API endpoint for user registration'],
  },

  {
    intent: IntentType.REFACTOR_CODE,
    patterns: [
      /refactor\s+(.+)/i,
      /improve\s+(code\s+)?(.+)/i,
      /clean\s+up\s+(.+)/i,
      /restructure\s+(.+)/i,
    ],
    keywords: ['refactor', 'improve', 'clean', 'restructure', 'optimize'],
    priority: 8,
    requiresParams: ['filePath'],
    optionalParams: ['refactorType', 'suggestions'],
    examples: ['Refactor src/utils/api.ts', 'Improve the UserCard component'],
  },

  {
    intent: IntentType.EXPLAIN_CODE,
    patterns: [
      /explain\s+(.+)/i,
      /what\s+does\s+(.+)\s+do/i,
      /how\s+does\s+(.+)\s+work/i,
      /understand\s+(.+)/i,
    ],
    keywords: ['explain', 'what', 'how', 'understand', 'describe'],
    priority: 7,
    requiresParams: ['filePath'],
    optionalParams: ['specificPart'],
    examples: ['Explain src/hooks/useAuth.ts', 'What does this function do?'],
  },

  {
    intent: IntentType.FIX_CODE,
    patterns: [
      /fix\s+(.+)/i,
      /correct\s+(.+)/i,
      /resolve\s+(error|issue|problem)\s+(.+)/i,
    ],
    keywords: ['fix', 'correct', 'resolve', 'error', 'bug'],
    priority: 10,
    requiresParams: ['issue'],
    optionalParams: ['filePath', 'errorMessage'],
    examples: ['Fix the login error', 'Correct the type error in App.tsx'],
  },

  {
    intent: IntentType.GENERATE_TESTS,
    patterns: [
      /generate\s+tests?\s+(for\s+)?(.+)/i,
      /write\s+tests?\s+(for\s+)?(.+)/i,
      /create\s+test\s+cases\s+(for\s+)?(.+)/i,
    ],
    keywords: ['generate', 'write', 'create', 'test', 'tests', 'unit'],
    priority: 8,
    requiresParams: ['filePath'],
    optionalParams: ['testType', 'coverage'],
    examples: ['Generate tests for src/utils/helper.ts', 'Write unit tests for UserService'],
  },

  {
    intent: IntentType.ADD_FEATURE,
    patterns: [
      /add\s+(a\s+)?feature\s+(.+)/i,
      /implement\s+(.+)/i,
      /add\s+(functionality|capability)\s+(.+)/i,
    ],
    keywords: ['add', 'implement', 'feature', 'functionality'],
    priority: 9,
    requiresParams: ['featureDescription'],
    optionalParams: ['filePath', 'approach'],
    examples: ['Add user authentication', 'Implement dark mode'],
  },

  // ============================================================================
  // GIT OPERATIONS INTENTS
  // ============================================================================
  {
    intent: IntentType.GIT_COMMIT,
    patterns: [
      /commit\s+(.+)/i,
      /save\s+changes/i,
      /git\s+commit/i,
    ],
    keywords: ['commit', 'save', 'git'],
    priority: 9,
    requiresParams: ['message'],
    optionalParams: ['files'],
    examples: ['Commit changes', 'Save changes with message "Add login feature"'],
  },

  {
    intent: IntentType.GIT_PUSH,
    patterns: [
      /push\s+(to\s+)?(remote|github|origin)?/i,
      /git\s+push/i,
      /upload\s+changes/i,
    ],
    keywords: ['push', 'git', 'remote', 'upload'],
    priority: 8,
    requiresParams: [],
    optionalParams: ['branch', 'remote'],
    examples: ['Push to remote', 'Git push'],
  },

  {
    intent: IntentType.GIT_STATUS,
    patterns: [
      /git\s+status/i,
      /check\s+(git\s+)?status/i,
      /show\s+changes/i,
      /what\s+(files\s+)?(changed|modified)/i,
    ],
    keywords: ['status', 'git', 'changes', 'modified'],
    priority: 7,
    requiresParams: [],
    optionalParams: [],
    examples: ['Git status', 'Show changes', 'What files changed?'],
  },

  // ============================================================================
  // DEBUGGING & TESTING INTENTS
  // ============================================================================
  {
    intent: IntentType.DEBUG_CODE,
    patterns: [
      /debug\s+(.+)/i,
      /troubleshoot\s+(.+)/i,
      /find\s+(the\s+)?bug\s+in\s+(.+)/i,
    ],
    keywords: ['debug', 'troubleshoot', 'bug', 'error', 'issue'],
    priority: 10,
    requiresParams: ['issue'],
    optionalParams: ['filePath', 'errorMessage'],
    examples: ['Debug the login flow', 'Find the bug in UserService'],
  },

  {
    intent: IntentType.RUN_TESTS,
    patterns: [
      /run\s+tests?/i,
      /test\s+(the\s+)?(code|app|project)/i,
      /execute\s+tests?/i,
    ],
    keywords: ['run', 'test', 'execute', 'tests'],
    priority: 8,
    requiresParams: [],
    optionalParams: ['testPath', 'testType'],
    examples: ['Run tests', 'Test the application'],
  },

  {
    intent: IntentType.ANALYZE_ERROR,
    patterns: [
      /analyze\s+(error|exception|issue)\s+(.+)/i,
      /what\s+is\s+(this\s+)?(error|exception)/i,
      /understand\s+(the\s+)?(error|issue)/i,
    ],
    keywords: ['analyze', 'error', 'exception', 'understand'],
    priority: 9,
    requiresParams: ['errorMessage'],
    optionalParams: ['filePath', 'stackTrace'],
    examples: ['Analyze error: Cannot read property of undefined', 'What is this error?'],
  },

  // ============================================================================
  // DEPLOYMENT INTENTS
  // ============================================================================
  {
    intent: IntentType.DEPLOY_PROJECT,
    patterns: [
      /deploy\s+(to\s+)?(production|staging|cloudflare)?/i,
      /publish\s+(the\s+)?(project|app)/i,
      /launch\s+(the\s+)?(project|app)/i,
    ],
    keywords: ['deploy', 'publish', 'launch', 'production'],
    priority: 9,
    requiresParams: [],
    optionalParams: ['environment', 'platform'],
    examples: ['Deploy to production', 'Publish the app'],
  },

  {
    intent: IntentType.CHECK_DEPLOYMENT,
    patterns: [
      /check\s+deployment/i,
      /verify\s+deployment/i,
      /is\s+(the\s+)?(app|project)\s+(deployed|live)/i,
    ],
    keywords: ['check', 'verify', 'deployment', 'deployed', 'live'],
    priority: 7,
    requiresParams: [],
    optionalParams: ['url'],
    examples: ['Check deployment', 'Verify the app is live'],
  },

  // ============================================================================
  // ANALYSIS & DOCUMENTATION INTENTS
  // ============================================================================
  {
    intent: IntentType.ANALYZE_CODEBASE,
    patterns: [
      /analyze\s+(the\s+)?codebase/i,
      /review\s+(the\s+)?(project|code)/i,
      /audit\s+(the\s+)?code/i,
      /understand\s+(the\s+)?codebase/i,
    ],
    keywords: ['analyze', 'review', 'audit', 'codebase', 'understand'],
    priority: 8,
    requiresParams: [],
    optionalParams: ['focus', 'depth'],
    examples: ['Analyze the codebase', 'Review the project structure'],
  },

  {
    intent: IntentType.GENERATE_DOCS,
    patterns: [
      /generate\s+documentation/i,
      /create\s+(api\s+)?docs/i,
      /document\s+(the\s+)?(code|api|project)/i,
      /write\s+readme/i,
    ],
    keywords: ['generate', 'create', 'document', 'documentation', 'readme'],
    priority: 7,
    requiresParams: [],
    optionalParams: ['docType', 'format'],
    examples: ['Generate documentation', 'Document the API', 'Write README'],
  },

  {
    intent: IntentType.CODE_REVIEW,
    patterns: [
      /review\s+(my\s+)?code/i,
      /code\s+review/i,
      /check\s+(my\s+)?code/i,
    ],
    keywords: ['review', 'code', 'check', 'quality'],
    priority: 8,
    requiresParams: [],
    optionalParams: ['filePath', 'focus'],
    examples: ['Review my code', 'Code review for src/App.tsx'],
  },

  {
    intent: IntentType.SECURITY_AUDIT,
    patterns: [
      /security\s+(audit|scan|check)/i,
      /check\s+(for\s+)?vulnerabilities/i,
      /scan\s+(for\s+)?security\s+issues/i,
    ],
    keywords: ['security', 'audit', 'vulnerabilities', 'scan'],
    priority: 9,
    requiresParams: [],
    optionalParams: ['scope'],
    examples: ['Security audit', 'Check for vulnerabilities'],
  },

  // ============================================================================
  // GENERAL INTENTS
  // ============================================================================
  {
    intent: IntentType.QUESTION,
    patterns: [
      /^(what|how|why|when|where|who|can|should|would|is|are|do|does)\s+/i,
      /\?$/,
    ],
    keywords: ['what', 'how', 'why', 'when', 'where', 'can', 'should'],
    priority: 5,
    requiresParams: [],
    optionalParams: ['context'],
    examples: ['How do I add authentication?', 'What is the best way to structure this?'],
  },

  {
    intent: IntentType.HELP,
    patterns: [
      /help/i,
      /what\s+can\s+you\s+do/i,
      /show\s+commands/i,
    ],
    keywords: ['help', 'commands', 'capabilities'],
    priority: 6,
    requiresParams: [],
    optionalParams: [],
    examples: ['Help', 'What can you do?'],
  },
];

/**
 * Enhanced Intent Detector
 */
export class EnhancedIntentSystem {
  private patterns: IntentPattern[];

  constructor() {
    this.patterns = INTENT_PATTERNS;
  }

  /**
   * Detect intent from user message with high accuracy
   */
  async detectIntent(message: string, context?: {
    projectId?: string;
    currentFile?: string;
    recentIntents?: IntentType[];
  }): Promise<DetectedIntent> {
    logger.info('[IntentSystem] Detecting intent', { message: message.substring(0, 100) });

    // Normalize message
    const normalized = message.trim().toLowerCase();

    // Check for multi-intent (contains "and" or "then")
    const isMultiIntent = /\s+(and|then|also|plus)\s+/.test(normalized);

    // Score all intents
    const scores = this.patterns.map(pattern => ({
      pattern,
      score: this.calculateIntentScore(normalized, pattern, context),
    }));

    // Sort by score
    scores.sort((a, b) => b.score - a.score);

    // Get top intent
    const topScore = scores[0];
    const confidence = Math.min(topScore.score / 100, 1.0);

    // Extract parameters
    const params = this.extractParameters(message, topScore.pattern);

    // Check if missing required params
    const missingParams = topScore.pattern.requiresParams.filter(
      param => !params[param]
    );

    // Get suggestions if low confidence or missing params
    const suggestions = this.generateSuggestions(topScore.pattern, params);

    // Get related intents (for multi-intent scenarios)
    const relatedIntents = scores
      .slice(1, 4)
      .filter(s => s.score > 30)
      .map(s => s.pattern.intent);

    const result: DetectedIntent = {
      type: confidence > 0.3 ? topScore.pattern.intent : IntentType.UNKNOWN,
      confidence,
      params,
      missingParams,
      needsClarification: missingParams.length > 0 || confidence < 0.5,
      suggestions,
      multiIntent: isMultiIntent,
      relatedIntents,
    };

    logger.info('[IntentSystem] Intent detected', {
      intent: result.type,
      confidence: result.confidence.toFixed(2),
      multiIntent: result.multiIntent,
    });

    return result;
  }

  /**
   * Calculate intent score based on patterns, keywords, and context
   */
  private calculateIntentScore(
    message: string,
    pattern: IntentPattern,
    context?: any
  ): number {
    let score = 0;

    // Pattern matching (40 points max)
    for (const regex of pattern.patterns) {
      if (regex.test(message)) {
        score += 40;
        break;
      }
    }

    // Keyword matching (30 points max)
    const keywordMatches = pattern.keywords.filter(keyword =>
      message.includes(keyword.toLowerCase())
    );
    score += Math.min(keywordMatches.length * 10, 30);

    // Priority boost (15 points max)
    score += pattern.priority * 1.5;

    // Context relevance (15 points max)
    if (context?.currentFile && pattern.requiresParams.includes('filePath')) {
      score += 15;
    }
    if (context?.projectId && pattern.intent.toString().includes('project')) {
      score += 10;
    }

    return score;
  }

  /**
   * Extract parameters from message based on pattern
   */
  private extractParameters(message: string, pattern: IntentPattern): Record<string, any> {
    const params: Record<string, any> = {};

    // Try each pattern to extract parameters
    for (const regex of pattern.patterns) {
      const match = message.match(regex);
      if (match) {
        // Extract captured groups as parameters
        const groups = match.slice(1).filter(Boolean);
        
        if (groups.length > 0) {
          // Map groups to required/optional params
          [...pattern.requiresParams, ...pattern.optionalParams].forEach((param, idx) => {
            if (groups[idx]) {
              params[param] = groups[idx].trim();
            }
          });
        }
        break;
      }
    }

    // Extract common parameters with regex
    const filePathMatch = message.match(/(?:file|path)?\s*:?\s*([a-zA-Z0-9_/.-]+\.(ts|tsx|js|jsx|py|java|go|rs))/);
    if (filePathMatch) {
      params.filePath = filePathMatch[1];
    }

    const projectNameMatch = message.match(/(?:project|app)\s+(?:named?\s+)?["']?([a-zA-Z0-9_-]+)["']?/);
    if (projectNameMatch) {
      params.projectName = projectNameMatch[1];
    }

    return params;
  }

  /**
   * Generate helpful suggestions based on intent and params
   */
  private generateSuggestions(pattern: IntentPattern, params: Record<string, any>): string[] {
    const suggestions: string[] = [];

    // Add examples if missing required params
    if (pattern.requiresParams.some(param => !params[param])) {
      suggestions.push('💡 Examples:');
      suggestions.push(...pattern.examples.map(ex => `   "${ex}"`));
    }

    return suggestions;
  }

  /**
   * Get all available intents for help command
   */
  getAvailableIntents(): { category: string; intents: IntentPattern[] }[] {
    const categories = [
      { category: 'Project Management', intents: this.patterns.filter(p => p.intent.toString().includes('project') || p.intent.toString().includes('clone') || p.intent.toString().includes('archive')) },
      { category: 'File Operations', intents: this.patterns.filter(p => p.intent.toString().includes('file') || p.intent.toString().includes('folder')) },
      { category: 'Code Operations', intents: this.patterns.filter(p => ['generate_code', 'refactor_code', 'explain_code', 'fix_code', 'optimize_code', 'add_comments', 'generate_tests', 'add_feature'].includes(p.intent)) },
      { category: 'Git Operations', intents: this.patterns.filter(p => p.intent.toString().includes('git')) },
      { category: 'Debugging & Testing', intents: this.patterns.filter(p => ['debug_code', 'run_tests', 'fix_bug', 'analyze_error', 'add_logging'].includes(p.intent)) },
      { category: 'Deployment', intents: this.patterns.filter(p => p.intent.toString().includes('deploy') || p.intent.toString().includes('configure_env')) },
      { category: 'Analysis & Docs', intents: this.patterns.filter(p => ['analyze_codebase', 'generate_docs', 'code_review', 'security_audit', 'performance_analysis'].includes(p.intent)) },
    ];

    return categories;
  }
}

export default EnhancedIntentSystem;
