/**
 * Continuous Learning Types
 * 
 * Types for continuous learning from build patterns, success/failure analysis,
 * template generation, and recommendation improvements.
 */

// ============================================================================
// Core Types
// ============================================================================

export type PatternType = 
  | 'success' 
  | 'failure' 
  | 'performance' 
  | 'quality' 
  | 'architecture' 
  | 'technology';

export type ConfidenceLevel = 'low' | 'medium' | 'high' | 'very-high';
export type PatternCategory = 'common' | 'emerging' | 'rare' | 'anti-pattern';

export interface BuildRecord {
  buildId: string;
  projectName: string;
  projectType?: string; // e.g., 'react-app', 'nodejs-api', 'fullstack'
  timestamp: Date;
  duration: number; // milliseconds
  success: boolean;
  technologies: string[]; // e.g., ['react', 'typescript', 'vite']
  dependencies: string[]; // Package names
  metrics: {
    linesOfCode?: number;
    fileCount?: number;
    complexity?: number;
    testCoverage?: number;
    buildSize?: number; // bytes
  };
  phases: Array<{
    name: string;
    duration: number;
    success: boolean;
  }>;
  errors?: BuildError[];
  warnings?: string[];
  configuration?: Record<string, any>;
}

export interface BuildError {
  phase: string;
  type: string; // e.g., 'compile-error', 'test-failure', 'dependency-error'
  message: string;
  file?: string;
  line?: number;
  column?: number;
  stack?: string;
}

// ============================================================================
// Pattern Detection Types
// ============================================================================

export interface BuildPattern {
  patternId: string;
  type: PatternType;
  category: PatternCategory;
  name: string;
  description: string;
  confidence: ConfidenceLevel;
  occurrences: number;
  successRate: number; // Percentage (0-100)
  conditions: PatternCondition[];
  outcomes: PatternOutcome[];
  examples: string[]; // Build IDs
  firstSeen: Date;
  lastSeen: Date;
  relatedPatterns?: string[]; // Pattern IDs
}

export interface PatternCondition {
  field: string; // e.g., 'projectType', 'technologies', 'dependencies'
  operator: 'equals' | 'contains' | 'matches' | 'greaterThan' | 'lessThan';
  value: any;
  weight?: number; // Importance of this condition (0-1)
}

export interface PatternOutcome {
  type: 'success' | 'failure' | 'performance' | 'quality';
  description: string;
  probability: number; // 0-1
  impact: 'positive' | 'negative' | 'neutral';
  metrics?: {
    averageDuration?: number;
    averageQuality?: number;
    commonIssues?: string[];
  };
}

// ============================================================================
// Success Analysis Types
// ============================================================================

export interface SuccessPattern {
  patternId: string;
  name: string;
  description: string;
  confidence: ConfidenceLevel;
  successCount: number;
  characteristics: PatternCharacteristic[];
  bestPractices: BestPractice[];
  recommendations: string[];
  applicableWhen: string[];
  metrics: {
    averageBuildTime: number;
    averageQuality: number;
    consistencyScore: number; // 0-100
  };
}

export interface PatternCharacteristic {
  category: string; // e.g., 'architecture', 'dependencies', 'configuration'
  feature: string;
  value: any;
  frequency: number; // How often this appears in successful builds (0-1)
  correlation: number; // Correlation with success (-1 to 1)
}

export interface BestPractice {
  title: string;
  description: string;
  rationale: string;
  examples: string[];
  appliesTo: string[]; // Project types
  priority: 'critical' | 'high' | 'medium' | 'low';
  evidenceCount: number; // Number of builds supporting this practice
}

// ============================================================================
// Failure Analysis Types
// ============================================================================

export interface FailurePattern {
  patternId: string;
  name: string;
  description: string;
  confidence: ConfidenceLevel;
  failureCount: number;
  rootCauses: RootCause[];
  symptoms: string[];
  resolutions: Resolution[];
  preventionStrategies: string[];
  affectedProjects: string[];
  metrics: {
    averageResolutionTime?: number;
    recurrenceRate: number; // 0-1
    severity: 'critical' | 'high' | 'medium' | 'low';
  };
}

export interface RootCause {
  category: string; // e.g., 'dependency', 'configuration', 'code-quality'
  description: string;
  frequency: number; // How often this is the root cause (0-1)
  examples: Array<{
    buildId: string;
    errorMessage: string;
    resolution?: string;
  }>;
}

export interface Resolution {
  title: string;
  description: string;
  steps: string[];
  successRate: number; // 0-1
  averageTime: number; // Minutes to resolution
  applicableWhen: string[];
  preventionTips: string[];
}

// ============================================================================
// Template Generation Types
// ============================================================================

export interface ProjectTemplate {
  templateId: string;
  name: string;
  description: string;
  projectType: string;
  confidence: ConfidenceLevel;
  generatedFrom: string[]; // Build IDs used to generate this template
  structure: FileStructure;
  dependencies: TemplateDependencies;
  configuration: TemplateConfiguration;
  bestPractices: string[];
  commonPatterns: string[];
  estimatedMetrics: {
    buildTime: number;
    complexity: number;
    maintainability: number;
  };
  usage: {
    timesApplied: number;
    successRate: number;
    feedback: TemplateFeedback[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface FileStructure {
  directories: string[];
  essentialFiles: Array<{
    path: string;
    purpose: string;
    template?: string; // File content template
  }>;
  optionalFiles: Array<{
    path: string;
    purpose: string;
    whenNeeded: string;
  }>;
}

export interface TemplateDependencies {
  required: Array<{
    name: string;
    version?: string;
    purpose: string;
  }>;
  optional: Array<{
    name: string;
    version?: string;
    purpose: string;
    whenNeeded: string;
  }>;
  peerDependencies?: Record<string, string>;
}

export interface TemplateConfiguration {
  build: Record<string, any>;
  testing: Record<string, any>;
  linting: Record<string, any>;
  deployment: Record<string, any>;
  other: Record<string, Record<string, any>>;
}

export interface TemplateFeedback {
  buildId: string;
  success: boolean;
  rating?: number; // 1-5
  comments?: string;
  modifications?: string[]; // What was changed from template
  timestamp: Date;
}

// ============================================================================
// Recommendation Engine Types
// ============================================================================

export interface RecommendationContext {
  projectType?: string;
  technologies: string[];
  currentDependencies: string[];
  recentErrors?: BuildError[];
  metrics?: {
    buildTime?: number;
    testCoverage?: number;
    complexity?: number;
  };
  goals?: string[]; // e.g., 'improve-performance', 'increase-quality'
}

export interface Recommendation {
  recommendationId: string;
  type: RecommendationType;
  priority: 'critical' | 'high' | 'medium' | 'low';
  confidence: ConfidenceLevel;
  title: string;
  description: string;
  rationale: string;
  benefits: string[];
  effort: 'low' | 'medium' | 'high';
  impact: 'low' | 'medium' | 'high';
  actions: RecommendationAction[];
  relatedPatterns: string[]; // Pattern IDs
  evidenceCount: number;
  successRate: number; // Of projects that followed this recommendation
  estimatedImprovement?: {
    buildTime?: number; // Percentage
    quality?: number; // Percentage
    maintainability?: number; // Percentage
  };
}

export type RecommendationType = 
  | 'dependency-update'
  | 'dependency-add'
  | 'dependency-remove'
  | 'configuration-change'
  | 'architecture-improvement'
  | 'performance-optimization'
  | 'quality-improvement'
  | 'security-fix'
  | 'best-practice';

export interface RecommendationAction {
  step: number;
  description: string;
  command?: string;
  code?: string;
  file?: string;
  automated?: boolean; // Can this step be automated?
}

// ============================================================================
// Learning Analytics Types
// ============================================================================

export interface LearningMetrics {
  totalBuildsAnalyzed: number;
  patternsDetected: number;
  templatesGenerated: number;
  recommendationsMade: number;
  successfulPredictions: number;
  failedPredictions: number;
  accuracyRate: number; // 0-100
  coverageByProjectType: Record<string, number>; // Build count per type
  topPatterns: Array<{
    patternId: string;
    name: string;
    occurrences: number;
  }>;
  topRecommendations: Array<{
    type: RecommendationType;
    count: number;
    successRate: number;
  }>;
  improvementTrends: Array<{
    metric: string;
    trend: 'improving' | 'stable' | 'declining';
    change: number; // Percentage
  }>;
}

export interface KnowledgeBase {
  patterns: Map<string, BuildPattern>;
  successPatterns: Map<string, SuccessPattern>;
  failurePatterns: Map<string, FailurePattern>;
  templates: Map<string, ProjectTemplate>;
  recommendations: Map<string, Recommendation>;
  lastUpdated: Date;
  version: string;
}

// ============================================================================
// Service Interface
// ============================================================================

export interface IContinuousLearningService {
  // Pattern detection
  analyzeBuildRecords(records: BuildRecord[]): Promise<BuildPattern[]>;
  detectSuccessPatterns(records: BuildRecord[]): Promise<SuccessPattern[]>;
  detectFailurePatterns(records: BuildRecord[]): Promise<FailurePattern[]>;
  
  // Template generation
  generateTemplate(projectType: string, records: BuildRecord[]): Promise<ProjectTemplate>;
  updateTemplate(templateId: string, feedback: TemplateFeedback): Promise<ProjectTemplate>;
  findBestTemplate(context: RecommendationContext): Promise<ProjectTemplate | null>;
  
  // Recommendations
  generateRecommendations(context: RecommendationContext): Promise<Recommendation[]>;
  prioritizeRecommendations(recommendations: Recommendation[]): Recommendation[];
  trackRecommendationOutcome(recommendationId: string, success: boolean): Promise<void>;
  
  // Learning analytics
  getMetrics(): Promise<LearningMetrics>;
  getKnowledgeBase(): Promise<KnowledgeBase>;
  exportKnowledge(): Promise<string>; // Export as JSON
  importKnowledge(data: string): Promise<void>; // Import from JSON
  
  // Continuous improvement
  recordBuild(record: BuildRecord): Promise<void>;
  updatePatternConfidence(patternId: string, success: boolean): Promise<void>;
  pruneObsoletePatterns(maxAge: number): Promise<number>; // Returns count of pruned patterns
}

// ============================================================================
// Utility Types
// ============================================================================

export interface PatternMatchResult {
  pattern: BuildPattern;
  matchScore: number; // 0-1
  matchedConditions: PatternCondition[];
  confidence: ConfidenceLevel;
  predictions: PatternOutcome[];
}

export interface TemplateMatchResult {
  template: ProjectTemplate;
  matchScore: number; // 0-1
  relevantBestPractices: string[];
  estimatedSuccess: number; // 0-1
  requiredModifications: string[];
}

export interface LearningInsight {
  type: 'pattern' | 'trend' | 'anomaly' | 'opportunity';
  title: string;
  description: string;
  confidence: ConfidenceLevel;
  impact: 'positive' | 'negative' | 'neutral';
  actionable: boolean;
  suggestedActions?: string[];
}
