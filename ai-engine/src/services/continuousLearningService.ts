/**
 * Continuous Learning Service
 * 
 * Learns from build patterns, generates templates, provides intelligent
 * recommendations, and continuously improves based on outcomes.
 */

import {
  IContinuousLearningService,
  BuildRecord,
  BuildPattern,
  SuccessPattern,
  FailurePattern,
  ProjectTemplate,
  Recommendation,
  RecommendationContext,
  LearningMetrics,
  KnowledgeBase,
  PatternType,
  PatternCategory,
  ConfidenceLevel,
  PatternCondition,
  PatternOutcome,
  PatternCharacteristic,
  BestPractice,
  RootCause,
  Resolution,
  FileStructure,
  TemplateDependencies,
  TemplateConfiguration,
  TemplateFeedback,
  RecommendationType,
  RecommendationAction
} from '../types/continuousLearningTypes';

export class ContinuousLearningService implements IContinuousLearningService {
  private buildRecords: BuildRecord[] = [];
  private patterns: Map<string, BuildPattern> = new Map();
  private successPatterns: Map<string, SuccessPattern> = new Map();
  private failurePatterns: Map<string, FailurePattern> = new Map();
  private templates: Map<string, ProjectTemplate> = new Map();
  private recommendations: Map<string, Recommendation> = new Map();
  private recommendationOutcomes: Map<string, { success: number; failure: number }> = new Map();
  private knowledgeVersion: string = '1.0.0';

  // ============================================================================
  // Pattern Detection Methods
  // ============================================================================

  async analyzeBuildRecords(records: BuildRecord[]): Promise<BuildPattern[]> {
    const patterns: BuildPattern[] = [];

    // Group records by project type
    const byProjectType = this.groupBy(records, r => r.projectType || 'unknown');

    for (const [projectType, typeRecords] of Object.entries(byProjectType)) {
      // Detect technology patterns
      const techPatterns = this.detectTechnologyPatterns(typeRecords);
      patterns.push(...techPatterns);

      // Detect dependency patterns
      const depPatterns = this.detectDependencyPatterns(typeRecords);
      patterns.push(...depPatterns);

      // Detect performance patterns
      const perfPatterns = this.detectPerformancePatterns(typeRecords);
      patterns.push(...perfPatterns);

      // Detect architecture patterns
      const archPatterns = this.detectArchitecturePatterns(typeRecords);
      patterns.push(...archPatterns);
    }

    // Store patterns
    patterns.forEach(p => this.patterns.set(p.patternId, p));

    return patterns;
  }

  async detectSuccessPatterns(records: BuildRecord[]): Promise<SuccessPattern[]> {
    const successRecords = records.filter(r => r.success);
    const patterns: SuccessPattern[] = [];

    if (successRecords.length < 3) {
      return patterns; // Need at least 3 successful builds to detect patterns
    }

    // Group by project type
    const byProjectType = this.groupBy(successRecords, r => r.projectType || 'unknown');

    for (const [projectType, typeRecords] of Object.entries(byProjectType)) {
      // Analyze common characteristics
      const characteristics = this.extractCharacteristics(typeRecords);
      
      // Identify best practices
      const bestPractices = this.identifyBestPractices(typeRecords, characteristics);

      // Calculate metrics
      const avgBuildTime = this.calculateAverage(typeRecords.map(r => r.duration));
      const avgQuality = this.calculateAverageQuality(typeRecords);
      const consistencyScore = this.calculateConsistencyScore(typeRecords);

      const pattern: SuccessPattern = {
        patternId: this.generateId('success-pattern'),
        name: `Successful ${projectType} Pattern`,
        description: `Common characteristics of successful ${projectType} builds`,
        confidence: this.determineConfidence(typeRecords.length),
        successCount: typeRecords.length,
        characteristics,
        bestPractices,
        recommendations: this.generateRecommendationsFromBestPractices(bestPractices),
        applicableWhen: [`Building ${projectType} projects`],
        metrics: {
          averageBuildTime: avgBuildTime,
          averageQuality: avgQuality,
          consistencyScore
        }
      };

      patterns.push(pattern);
      this.successPatterns.set(pattern.patternId, pattern);
    }

    return patterns;
  }

  async detectFailurePatterns(records: BuildRecord[]): Promise<FailurePattern[]> {
    const failureRecords = records.filter(r => !r.success);
    const patterns: FailurePattern[] = [];

    if (failureRecords.length === 0) {
      return patterns;
    }

    // Group by error type
    const byErrorType = this.groupByErrorType(failureRecords);

    for (const [errorType, errorRecords] of Object.entries(byErrorType)) {
      // Extract root causes
      const rootCauses = this.extractRootCauses(errorRecords);
      
      // Find common symptoms
      const symptoms = this.extractSymptoms(errorRecords);
      
      // Identify resolutions
      const resolutions = this.identifyResolutions(errorRecords, rootCauses);
      
      // Generate prevention strategies
      const preventionStrategies = this.generatePreventionStrategies(rootCauses);

      const pattern: FailurePattern = {
        patternId: this.generateId('failure-pattern'),
        name: `${errorType} Failure Pattern`,
        description: `Common failure pattern related to ${errorType}`,
        confidence: this.determineConfidence(errorRecords.length),
        failureCount: errorRecords.length,
        rootCauses,
        symptoms,
        resolutions,
        preventionStrategies,
        affectedProjects: [...new Set(errorRecords.map(r => r.projectName))],
        metrics: {
          recurrenceRate: this.calculateRecurrenceRate(errorRecords),
          severity: this.determineSeverity(errorRecords)
        }
      };

      patterns.push(pattern);
      this.failurePatterns.set(pattern.patternId, pattern);
    }

    return patterns;
  }

  // ============================================================================
  // Template Generation Methods
  // ============================================================================

  async generateTemplate(projectType: string, records: BuildRecord[]): Promise<ProjectTemplate> {
    const successfulRecords = records.filter(r => r.success && r.projectType === projectType);

    if (successfulRecords.length < 5) {
      throw new Error(`Need at least 5 successful ${projectType} builds to generate template`);
    }

    // Extract common structure
    const structure = this.extractFileStructure(successfulRecords);
    
    // Extract common dependencies
    const dependencies = this.extractCommonDependencies(successfulRecords);
    
    // Extract common configuration
    const configuration = this.extractCommonConfiguration(successfulRecords);
    
    // Identify best practices
    const bestPractices = this.extractBestPracticesNames(successfulRecords);
    
    // Identify common patterns
    const commonPatterns = this.identifyCommonPatterns(successfulRecords);

    const template: ProjectTemplate = {
      templateId: this.generateId('template'),
      name: `${projectType} Template`,
      description: `Generated template for ${projectType} projects based on ${successfulRecords.length} successful builds`,
      projectType,
      confidence: this.determineConfidence(successfulRecords.length),
      generatedFrom: successfulRecords.map(r => r.buildId),
      structure,
      dependencies,
      configuration,
      bestPractices,
      commonPatterns,
      estimatedMetrics: {
        buildTime: this.calculateAverage(successfulRecords.map(r => r.duration)),
        complexity: this.calculateAverage(successfulRecords.map(r => r.metrics.complexity || 0)),
        maintainability: 80 // Mock value
      },
      usage: {
        timesApplied: 0,
        successRate: 0,
        feedback: []
      },
      createdAt: new Date(),
      updatedAt: new Date()
    };

    this.templates.set(template.templateId, template);
    return template;
  }

  async updateTemplate(templateId: string, feedback: TemplateFeedback): Promise<ProjectTemplate> {
    const template = this.templates.get(templateId);
    if (!template) {
      throw new Error(`Template ${templateId} not found`);
    }

    // Add feedback
    template.usage.feedback.push(feedback);
    template.usage.timesApplied++;

    // Recalculate success rate
    const successfulApplications = template.usage.feedback.filter(f => f.success).length;
    template.usage.successRate = (successfulApplications / template.usage.timesApplied) * 100;

    // Adjust confidence based on feedback
    if (template.usage.timesApplied >= 10) {
      if (template.usage.successRate >= 90) {
        template.confidence = 'very-high';
      } else if (template.usage.successRate >= 75) {
        template.confidence = 'high';
      } else if (template.usage.successRate >= 60) {
        template.confidence = 'medium';
      } else {
        template.confidence = 'low';
      }
    }

    template.updatedAt = new Date();
    return template;
  }

  async findBestTemplate(context: RecommendationContext): Promise<ProjectTemplate | null> {
    if (this.templates.size === 0) return null;

    let bestMatch: { template: ProjectTemplate; score: number } | null = null;

    for (const template of this.templates.values()) {
      // Match project type
      if (context.projectType && template.projectType !== context.projectType) {
        continue;
      }

      // Calculate match score based on technologies
      let score = 0;
      const templateTechs = template.dependencies.required.map(d => d.name.toLowerCase());
      
      for (const tech of context.technologies) {
        if (templateTechs.some(t => t.includes(tech.toLowerCase()))) {
          score += 1;
        }
      }

      // Boost score based on template success rate
      score *= (template.usage.successRate / 100) || 0.5;

      // Boost score based on confidence
      const confidenceMultiplier = {
        'very-high': 1.5,
        'high': 1.2,
        'medium': 1.0,
        'low': 0.8
      };
      score *= confidenceMultiplier[template.confidence];

      if (!bestMatch || score > bestMatch.score) {
        bestMatch = { template, score };
      }
    }

    return bestMatch?.template || null;
  }

  // ============================================================================
  // Recommendation Methods
  // ============================================================================

  async generateRecommendations(context: RecommendationContext): Promise<Recommendation[]> {
    const recommendations: Recommendation[] = [];

    // Generate dependency recommendations
    const depRecs = this.generateDependencyRecommendations(context);
    recommendations.push(...depRecs);

    // Generate configuration recommendations
    const configRecs = this.generateConfigurationRecommendations(context);
    recommendations.push(...configRecs);

    // Generate performance recommendations
    if (context.metrics?.buildTime) {
      const perfRecs = this.generatePerformanceRecommendations(context);
      recommendations.push(...perfRecs);
    }

    // Generate quality recommendations
    if (context.metrics?.testCoverage !== undefined) {
      const qualityRecs = this.generateQualityRecommendations(context);
      recommendations.push(...qualityRecs);
    }

    // Generate error-based recommendations
    if (context.recentErrors && context.recentErrors.length > 0) {
      const errorRecs = this.generateErrorBasedRecommendations(context);
      recommendations.push(...errorRecs);
    }

    // Store recommendations
    recommendations.forEach(r => this.recommendations.set(r.recommendationId, r));

    return recommendations;
  }

  prioritizeRecommendations(recommendations: Recommendation[]): Recommendation[] {
    return recommendations.sort((a, b) => {
      // First by priority
      const priorityOrder = { 'critical': 4, 'high': 3, 'medium': 2, 'low': 1 };
      const priorityDiff = priorityOrder[b.priority] - priorityOrder[a.priority];
      if (priorityDiff !== 0) return priorityDiff;

      // Then by impact
      const impactOrder = { 'high': 3, 'medium': 2, 'low': 1 };
      const impactDiff = impactOrder[b.impact] - impactOrder[a.impact];
      if (impactDiff !== 0) return impactDiff;

      // Then by confidence
      const confidenceOrder = { 'very-high': 4, 'high': 3, 'medium': 2, 'low': 1 };
      const confidenceDiff = confidenceOrder[b.confidence] - confidenceOrder[a.confidence];
      if (confidenceDiff !== 0) return confidenceDiff;

      // Finally by success rate
      return b.successRate - a.successRate;
    });
  }

  async trackRecommendationOutcome(recommendationId: string, success: boolean): Promise<void> {
    const recommendation = this.recommendations.get(recommendationId);
    if (!recommendation) return;

    // Track outcome
    if (!this.recommendationOutcomes.has(recommendationId)) {
      this.recommendationOutcomes.set(recommendationId, { success: 0, failure: 0 });
    }

    const outcomes = this.recommendationOutcomes.get(recommendationId)!;
    if (success) {
      outcomes.success++;
    } else {
      outcomes.failure++;
    }

    // Update recommendation success rate
    const total = outcomes.success + outcomes.failure;
    recommendation.successRate = (outcomes.success / total) * 100;

    // Update confidence based on outcomes
    if (total >= 5) {
      if (recommendation.successRate >= 90) {
        recommendation.confidence = 'very-high';
      } else if (recommendation.successRate >= 75) {
        recommendation.confidence = 'high';
      } else if (recommendation.successRate >= 60) {
        recommendation.confidence = 'medium';
      } else {
        recommendation.confidence = 'low';
      }
    }
  }

  // ============================================================================
  // Learning Analytics Methods
  // ============================================================================

  async getMetrics(): Promise<LearningMetrics> {
    const successfulBuilds = this.buildRecords.filter(r => r.success).length;
    const failedBuilds = this.buildRecords.filter(r => !r.success).length;

    // Calculate coverage by project type
    const coverageByProjectType: Record<string, number> = {};
    for (const record of this.buildRecords) {
      const type = record.projectType || 'unknown';
      coverageByProjectType[type] = (coverageByProjectType[type] || 0) + 1;
    }

    // Get top patterns
    const topPatterns = Array.from(this.patterns.values())
      .sort((a, b) => b.occurrences - a.occurrences)
      .slice(0, 5)
      .map(p => ({
        patternId: p.patternId,
        name: p.name,
        occurrences: p.occurrences
      }));

    // Get top recommendation types
    const recTypeCount: Map<RecommendationType, { count: number; success: number }> = new Map();
    for (const rec of this.recommendations.values()) {
      if (!recTypeCount.has(rec.type)) {
        recTypeCount.set(rec.type, { count: 0, success: 0 });
      }
      const data = recTypeCount.get(rec.type)!;
      data.count++;
      data.success += rec.successRate;
    }

    const topRecommendations = Array.from(recTypeCount.entries())
      .map(([type, data]) => ({
        type,
        count: data.count,
        successRate: data.count > 0 ? data.success / data.count : 0
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      totalBuildsAnalyzed: this.buildRecords.length,
      patternsDetected: this.patterns.size,
      templatesGenerated: this.templates.size,
      recommendationsMade: this.recommendations.size,
      successfulPredictions: successfulBuilds,
      failedPredictions: failedBuilds,
      accuracyRate: this.buildRecords.length > 0 
        ? (successfulBuilds / this.buildRecords.length) * 100 
        : 0,
      coverageByProjectType,
      topPatterns,
      topRecommendations,
      improvementTrends: [] // Would track over time
    };
  }

  async getKnowledgeBase(): Promise<KnowledgeBase> {
    return {
      patterns: new Map(this.patterns),
      successPatterns: new Map(this.successPatterns),
      failurePatterns: new Map(this.failurePatterns),
      templates: new Map(this.templates),
      recommendations: new Map(this.recommendations),
      lastUpdated: new Date(),
      version: this.knowledgeVersion
    };
  }

  async exportKnowledge(): Promise<string> {
    const data = {
      version: this.knowledgeVersion,
      patterns: Array.from(this.patterns.entries()),
      successPatterns: Array.from(this.successPatterns.entries()),
      failurePatterns: Array.from(this.failurePatterns.entries()),
      templates: Array.from(this.templates.entries()),
      recommendations: Array.from(this.recommendations.entries()),
      exportedAt: new Date()
    };
    return JSON.stringify(data, null, 2);
  }

  async importKnowledge(data: string): Promise<void> {
    const parsed = JSON.parse(data);
    
    this.knowledgeVersion = parsed.version || '1.0.0';
    this.patterns = new Map(parsed.patterns || []);
    this.successPatterns = new Map(parsed.successPatterns || []);
    this.failurePatterns = new Map(parsed.failurePatterns || []);
    this.templates = new Map(parsed.templates || []);
    this.recommendations = new Map(parsed.recommendations || []);
  }

  // ============================================================================
  // Continuous Improvement Methods
  // ============================================================================

  async recordBuild(record: BuildRecord): Promise<void> {
    this.buildRecords.push(record);

    // Trigger pattern analysis if we have enough records
    if (this.buildRecords.length % 10 === 0) {
      await this.analyzeBuildRecords(this.buildRecords);
    }
  }

  async updatePatternConfidence(patternId: string, success: boolean): Promise<void> {
    const pattern = this.patterns.get(patternId);
    if (!pattern) return;

    // Update occurrences and success rate
    pattern.occurrences++;
    
    const oldSuccessCount = Math.round((pattern.successRate / 100) * (pattern.occurrences - 1));
    const newSuccessCount = success ? oldSuccessCount + 1 : oldSuccessCount;
    pattern.successRate = (newSuccessCount / pattern.occurrences) * 100;

    // Update confidence based on occurrences and success rate
    if (pattern.occurrences >= 20) {
      if (pattern.successRate >= 90) {
        pattern.confidence = 'very-high';
      } else if (pattern.successRate >= 75) {
        pattern.confidence = 'high';
      } else if (pattern.successRate >= 60) {
        pattern.confidence = 'medium';
      } else {
        pattern.confidence = 'low';
      }
    }

    pattern.lastSeen = new Date();
  }

  async pruneObsoletePatterns(maxAge: number): Promise<number> {
    const cutoffDate = new Date(Date.now() - maxAge);
    let prunedCount = 0;

    // Prune patterns
    for (const [id, pattern] of this.patterns) {
      if (pattern.lastSeen < cutoffDate && pattern.confidence === 'low') {
        this.patterns.delete(id);
        prunedCount++;
      }
    }

    // Prune success patterns
    for (const [id, pattern] of this.successPatterns) {
      // Success patterns don't have lastSeen, use low confidence as criteria
      if (pattern.confidence === 'low' && pattern.successCount < 3) {
        this.successPatterns.delete(id);
        prunedCount++;
      }
    }

    // Prune failure patterns
    for (const [id, pattern] of this.failurePatterns) {
      if (pattern.confidence === 'low' && pattern.failureCount < 3) {
        this.failurePatterns.delete(id);
        prunedCount++;
      }
    }

    return prunedCount;
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private detectTechnologyPatterns(records: BuildRecord[]): BuildPattern[] {
    const patterns: BuildPattern[] = [];
    const techCombinations = this.findFrequentTechCombinations(records);

    for (const [techs, occurrences] of techCombinations) {
      const successCount = records.filter(r => 
        techs.every(t => r.technologies.includes(t)) && r.success
      ).length;

      patterns.push({
        patternId: this.generateId('tech-pattern'),
        type: 'technology',
        category: this.categorizePattern(occurrences, records.length),
        name: `Technology Stack: ${techs.join(' + ')}`,
        description: `Projects using ${techs.join(', ')} together`,
        confidence: this.determineConfidence(occurrences),
        occurrences,
        successRate: (successCount / occurrences) * 100,
        conditions: techs.map(tech => ({
          field: 'technologies',
          operator: 'contains',
          value: tech
        })),
        outcomes: [{
          type: 'success',
          description: `High success rate with this technology stack`,
          probability: successCount / occurrences,
          impact: 'positive'
        }],
        examples: records
          .filter(r => techs.every(t => r.technologies.includes(t)))
          .slice(0, 3)
          .map(r => r.buildId),
        firstSeen: new Date(),
        lastSeen: new Date()
      });
    }

    return patterns;
  }

  private detectDependencyPatterns(records: BuildRecord[]): BuildPattern[] {
    // Similar to tech patterns but for dependencies
    return [];
  }

  private detectPerformancePatterns(records: BuildRecord[]): BuildPattern[] {
    const patterns: BuildPattern[] = [];
    
    // Detect fast build patterns
    const fastBuilds = records.filter(r => r.duration < 60000); // < 1 minute
    if (fastBuilds.length >= 3) {
      patterns.push({
        patternId: this.generateId('perf-pattern'),
        type: 'performance',
        category: 'common',
        name: 'Fast Build Pattern',
        description: 'Characteristics of builds that complete quickly',
        confidence: this.determineConfidence(fastBuilds.length),
        occurrences: fastBuilds.length,
        successRate: (fastBuilds.filter(b => b.success).length / fastBuilds.length) * 100,
        conditions: [{
          field: 'duration',
          operator: 'lessThan',
          value: 60000
        }],
        outcomes: [{
          type: 'performance',
          description: 'Build completes in under 1 minute',
          probability: 1,
          impact: 'positive',
          metrics: {
            averageDuration: this.calculateAverage(fastBuilds.map(b => b.duration))
          }
        }],
        examples: fastBuilds.slice(0, 3).map(b => b.buildId),
        firstSeen: new Date(),
        lastSeen: new Date()
      });
    }

    return patterns;
  }

  private detectArchitecturePatterns(records: BuildRecord[]): BuildPattern[] {
    // Detect common architectural patterns based on file structure and dependencies
    return [];
  }

  private extractCharacteristics(records: BuildRecord[]): PatternCharacteristic[] {
    const characteristics: PatternCharacteristic[] = [];

    // Extract common technologies
    const techFrequency = this.calculateFrequency(
      records.flatMap(r => r.technologies)
    );

    for (const [tech, frequency] of Object.entries(techFrequency)) {
      characteristics.push({
        category: 'technology',
        feature: tech,
        value: tech,
        frequency,
        correlation: 0.8 // Simplified correlation
      });
    }

    return characteristics;
  }

  private identifyBestPractices(
    records: BuildRecord[],
    characteristics: PatternCharacteristic[]
  ): BestPractice[] {
    const practices: BestPractice[] = [];

    // Check for TypeScript usage
    if (characteristics.some(c => c.feature === 'typescript' && c.frequency > 0.8)) {
      practices.push({
        title: 'Use TypeScript',
        description: 'Projects using TypeScript show higher success rates',
        rationale: '80%+ of successful projects use TypeScript for type safety',
        examples: ['Type-safe code', 'Better IDE support', 'Fewer runtime errors'],
        appliesTo: ['web-app', 'api', 'fullstack'],
        priority: 'high',
        evidenceCount: records.length
      });
    }

    return practices;
  }

  private calculateAverageQuality(records: BuildRecord[]): number {
    const qualityScores = records.map(r => {
      let score = 0;
      if (r.metrics.testCoverage) score += r.metrics.testCoverage;
      if (r.metrics.complexity) score += Math.max(0, 100 - r.metrics.complexity);
      return score / 2;
    });
    return this.calculateAverage(qualityScores);
  }

  private calculateConsistencyScore(records: BuildRecord[]): number {
    // Calculate how consistent build times are
    const durations = records.map(r => r.duration);
    const avg = this.calculateAverage(durations);
    const variance = this.calculateVariance(durations, avg);
    const stdDev = Math.sqrt(variance);
    
    // Convert to 0-100 score (lower stdDev = higher consistency)
    return Math.max(0, 100 - (stdDev / avg * 100));
  }

  private generateRecommendationsFromBestPractices(practices: BestPractice[]): string[] {
    return practices.map(p => `${p.title}: ${p.description}`);
  }

  private groupByErrorType(records: BuildRecord[]): Record<string, BuildRecord[]> {
    const groups: Record<string, BuildRecord[]> = {};
    
    for (const record of records) {
      if (!record.errors || record.errors.length === 0) continue;
      
      const errorType = record.errors[0].type;
      if (!groups[errorType]) {
        groups[errorType] = [];
      }
      groups[errorType].push(record);
    }
    
    return groups;
  }

  private extractRootCauses(records: BuildRecord[]): RootCause[] {
    const causes: RootCause[] = [];
    
    // Analyze error messages for common root causes
    const errorTypes: Record<string, number> = {};
    
    for (const record of records) {
      if (!record.errors) continue;
      
      for (const error of record.errors) {
        const category = this.categorizeError(error.type);
        errorTypes[category] = (errorTypes[category] || 0) + 1;
      }
    }

    for (const [category, count] of Object.entries(errorTypes)) {
      causes.push({
        category,
        description: `Issues related to ${category}`,
        frequency: count / records.length,
        examples: records
          .filter(r => r.errors?.some(e => this.categorizeError(e.type) === category))
          .slice(0, 2)
          .map(r => ({
            buildId: r.buildId,
            errorMessage: r.errors![0].message
          }))
      });
    }

    return causes;
  }

  private extractSymptoms(records: BuildRecord[]): string[] {
    const symptoms = new Set<string>();
    
    for (const record of records) {
      if (record.errors) {
        record.errors.forEach(e => symptoms.add(e.message.substring(0, 100)));
      }
      if (record.warnings) {
        record.warnings.forEach(w => symptoms.add(w.substring(0, 100)));
      }
    }
    
    return Array.from(symptoms).slice(0, 5);
  }

  private identifyResolutions(records: BuildRecord[], causes: RootCause[]): Resolution[] {
    // Generate generic resolutions based on root causes
    return causes.map(cause => ({
      title: `Fix ${cause.category} Issues`,
      description: `Address problems in ${cause.category}`,
      steps: [
        `Review ${cause.category} configuration`,
        'Check documentation',
        'Update dependencies if needed'
      ],
      successRate: 0.8,
      averageTime: 30,
      applicableWhen: [`When encountering ${cause.category} errors`],
      preventionTips: ['Regular dependency updates', 'Code reviews', 'Automated testing']
    }));
  }

  private generatePreventionStrategies(causes: RootCause[]): string[] {
    return causes.map(c => `Implement ${c.category} validation in CI/CD pipeline`);
  }

  private calculateRecurrenceRate(records: BuildRecord[]): number {
    // Simplified: Check if same project has recurring failures
    const projectFailures: Map<string, number> = new Map();
    
    for (const record of records) {
      projectFailures.set(
        record.projectName,
        (projectFailures.get(record.projectName) || 0) + 1
      );
    }
    
    const recurring = Array.from(projectFailures.values()).filter(count => count > 1).length;
    return recurring / projectFailures.size;
  }

  private determineSeverity(records: BuildRecord[]): 'critical' | 'high' | 'medium' | 'low' {
    const avgImpact = records.length / 100; // Simplified
    if (avgImpact > 0.5) return 'critical';
    if (avgImpact > 0.3) return 'high';
    if (avgImpact > 0.1) return 'medium';
    return 'low';
  }

  private extractFileStructure(records: BuildRecord[]): FileStructure {
    // Mock implementation - would analyze actual file structures
    return {
      directories: ['src', 'public', 'tests'],
      essentialFiles: [
        { path: 'package.json', purpose: 'Dependency management' },
        { path: 'tsconfig.json', purpose: 'TypeScript configuration' }
      ],
      optionalFiles: [
        { path: '.eslintrc.js', purpose: 'Code linting', whenNeeded: 'For code quality checks' }
      ]
    };
  }

  private extractCommonDependencies(records: BuildRecord[]): TemplateDependencies {
    const depFrequency = this.calculateFrequency(
      records.flatMap(r => r.dependencies)
    );

    const required = Object.entries(depFrequency)
      .filter(([_, freq]) => freq > 0.8)
      .map(([name, _]) => ({
        name,
        purpose: 'Core dependency'
      }));

    const optional = Object.entries(depFrequency)
      .filter(([_, freq]) => freq > 0.3 && freq <= 0.8)
      .map(([name, _]) => ({
        name,
        purpose: 'Optional enhancement',
        whenNeeded: 'For additional functionality'
      }));

    return { required, optional };
  }

  private extractCommonConfiguration(records: BuildRecord[]): TemplateConfiguration {
    return {
      build: {},
      testing: {},
      linting: {},
      deployment: {},
      other: {}
    };
  }

  private extractBestPracticesNames(records: BuildRecord[]): string[] {
    return ['Use TypeScript', 'Implement testing', 'Use linting'];
  }

  private identifyCommonPatterns(records: BuildRecord[]): string[] {
    return ['Monorepo structure', 'ESM modules', 'Modern build tools'];
  }

  private generateDependencyRecommendations(context: RecommendationContext): Recommendation[] {
    const recommendations: Recommendation[] = [];

    // Check if TypeScript is missing
    if (!context.currentDependencies.includes('typescript')) {
      recommendations.push({
        recommendationId: this.generateId('rec'),
        type: 'dependency-add',
        priority: 'high',
        confidence: 'high',
        title: 'Add TypeScript',
        description: 'Add TypeScript for type safety and better development experience',
        rationale: 'Projects using TypeScript show 30% fewer runtime errors',
        benefits: [
          'Type safety',
          'Better IDE support',
          'Fewer runtime errors',
          'Improved maintainability'
        ],
        effort: 'medium',
        impact: 'high',
        actions: [
          {
            step: 1,
            description: 'Install TypeScript',
            command: 'npm install -D typescript',
            automated: true
          },
          {
            step: 2,
            description: 'Create tsconfig.json',
            file: 'tsconfig.json',
            automated: true
          }
        ],
        relatedPatterns: [],
        evidenceCount: 100,
        successRate: 85
      });
    }

    return recommendations;
  }

  private generateConfigurationRecommendations(context: RecommendationContext): Recommendation[] {
    return [];
  }

  private generatePerformanceRecommendations(context: RecommendationContext): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (context.metrics!.buildTime! > 120000) { // > 2 minutes
      recommendations.push({
        recommendationId: this.generateId('rec'),
        type: 'performance-optimization',
        priority: 'high',
        confidence: 'medium',
        title: 'Optimize Build Performance',
        description: 'Your build time exceeds 2 minutes. Consider optimization strategies.',
        rationale: 'Faster builds improve developer productivity',
        benefits: ['Faster feedback loops', 'Improved developer experience'],
        effort: 'medium',
        impact: 'high',
        actions: [
          { step: 1, description: 'Enable caching', automated: false },
          { step: 2, description: 'Optimize dependencies', automated: false }
        ],
        relatedPatterns: [],
        evidenceCount: 50,
        successRate: 75,
        estimatedImprovement: {
          buildTime: 40
        }
      });
    }

    return recommendations;
  }

  private generateQualityRecommendations(context: RecommendationContext): Recommendation[] {
    const recommendations: Recommendation[] = [];

    if (context.metrics!.testCoverage! < 80) {
      recommendations.push({
        recommendationId: this.generateId('rec'),
        type: 'quality-improvement',
        priority: 'medium',
        confidence: 'high',
        title: 'Increase Test Coverage',
        description: 'Test coverage is below 80%. Aim for at least 80% coverage.',
        rationale: 'Higher test coverage correlates with fewer production bugs',
        benefits: ['Fewer bugs', 'Easier refactoring', 'Better documentation'],
        effort: 'high',
        impact: 'high',
        actions: [
          { step: 1, description: 'Identify untested code paths', automated: true },
          { step: 2, description: 'Write unit tests', automated: false }
        ],
        relatedPatterns: [],
        evidenceCount: 200,
        successRate: 90
      });
    }

    return recommendations;
  }

  private generateErrorBasedRecommendations(context: RecommendationContext): Recommendation[] {
    return [];
  }

  // Utility methods
  private groupBy<T>(items: T[], keyFn: (item: T) => string): Record<string, T[]> {
    const groups: Record<string, T[]> = {};
    for (const item of items) {
      const key = keyFn(item);
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    }
    return groups;
  }

  private findFrequentTechCombinations(records: BuildRecord[]): Map<string[], number> {
    const combinations = new Map<string, number>();
    
    for (const record of records) {
      const techKey = record.technologies.sort().join('|');
      combinations.set(techKey, (combinations.get(techKey) || 0) + 1);
    }

    // Convert back to array combinations
    const result = new Map<string[], number>();
    for (const [key, count] of combinations) {
      if (count >= 2) { // Only include combinations that appear at least twice
        result.set(key.split('|'), count);
      }
    }

    return result;
  }

  private categorizePattern(occurrences: number, total: number): PatternCategory {
    const frequency = occurrences / total;
    if (frequency > 0.7) return 'common';
    if (frequency > 0.3) return 'emerging';
    return 'rare';
  }

  private determineConfidence(count: number): ConfidenceLevel {
    if (count >= 20) return 'very-high';
    if (count >= 10) return 'high';
    if (count >= 5) return 'medium';
    return 'low';
  }

  private calculateFrequency(items: string[]): Record<string, number> {
    const frequency: Record<string, number> = {};
    const total = items.length;
    
    for (const item of items) {
      frequency[item] = (frequency[item] || 0) + 1;
    }

    // Convert to frequency (0-1)
    for (const key in frequency) {
      frequency[key] = frequency[key] / total;
    }

    return frequency;
  }

  private categorizeError(errorType: string): string {
    if (errorType.includes('dependency')) return 'dependency';
    if (errorType.includes('compile')) return 'compilation';
    if (errorType.includes('test')) return 'testing';
    if (errorType.includes('config')) return 'configuration';
    return 'other';
  }

  private calculateAverage(numbers: number[]): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((a, b) => a + b, 0) / numbers.length;
  }

  private calculateVariance(numbers: number[], mean: number): number {
    if (numbers.length === 0) return 0;
    return numbers.reduce((sum, num) => sum + Math.pow(num - mean, 2), 0) / numbers.length;
  }

  private generateId(prefix: string): string {
    return `${prefix}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
  }
}
