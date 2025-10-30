import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { AgentType, AgentStatus, AgentConfig, AgentResult, logger } from '@axiom/shared-layer';
import { metrics } from '@axiom/shared-layer/observability/metrics';
import { v4 as uuidv4 } from 'uuid';
import { agentRegistry } from '../registry/AgentRegistry';
import { ContextRetrievalService } from '../memory/ContextRetrievalService';

/**
 * Base Agent Class
 * All specialized agents extend from this class
 * 
 * Enhanced Features (Phase 6 Complete):
 * - ✅ Memory integration for context retention
 * - ✅ Context retrieval with vector similarity search
 * - ✅ Prometheus metrics instrumentation
 * - ✅ Structured error handling with recovery
 * - ✅ Token usage tracking
 * - ✅ Retry logic with exponential backoff
 * - ✅ Agent-specific configuration loading
 */

export abstract class BaseAgent {
  protected agentType: AgentType;
  protected model: GenerativeModel;
  protected config: AgentConfig;
  protected contextRetrievalService?: ContextRetrievalService; // Phase 6: Enhanced memory integration
  protected memoryService?: any; // Phase 6: Memory service for storing agent outputs
  protected maxRetries: number = 3;
  protected retryDelay: number = 1000; // ms
  
  constructor(
    agentType: AgentType,
    config: Partial<AgentConfig> = {},
    geminiApiKey?: string
  ) {
    this.agentType = agentType;
    this.config = {
      agentType,
      model: config.model || 'gemini-2.0-flash-exp',
      temperature: config.temperature ?? 0.7,
      maxTokens: config.maxTokens || 8192,
      systemPrompt: config.systemPrompt || this.getDefaultSystemPrompt(),
      capabilities: config.capabilities || this.getCapabilities(),
      enabled: config.enabled ?? true,
    };
    
    // Get API key from parameter or environment
    const apiKey = geminiApiKey || process.env.GEMINI_API_KEY || '';
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is required for agent initialization');
    }
    
    const genAI = new GoogleGenerativeAI(apiKey);
    this.model = genAI.getGenerativeModel({
      model: this.config.model,
      generationConfig: {
        temperature: this.config.temperature,
        maxOutputTokens: this.config.maxTokens,
      },
    });
  }

  /**
   * Get the agent type
   */
  getType(): AgentType {
    return this.agentType;
  }

  /**
   * Set memory service for context retrieval
   */
  setMemoryService(memoryService: any): void {
    this.memoryService = memoryService;
  }

  /**
   * Execute the agent's task with enhanced error handling and metrics
   */
  async execute(prompt: string, context: Record<string, any> = {}): Promise<AgentResult> {
    const taskId = uuidv4();
    const startTime = Date.now();

    // Register this instance as active
    agentRegistry.registerActiveInstance(this.agentType, this);

    // Increment started tasks metric
    metrics.agentTasksStarted.inc({ agent_type: this.agentType });

    try {
      logger.info('Agent starting task', {
        taskId,
        agentType: this.agentType,
        promptLength: prompt.length,
        contextKeys: Object.keys(context),
      });

      // Phase 6: Retrieve relevant context using vector similarity search
      let enrichedContext = context;
      if (this.contextRetrievalService && context.projectId) {
        try {
          const contextQuery = {
            projectId: context.projectId as string,
            taskDescription: prompt,
            maxMemories: 5,
            recencyWeight: 0.1,
          };

          const retrievedContext = await this.contextRetrievalService.getEnrichedContext(contextQuery);
          
          enrichedContext = {
            ...context,
            relevantMemories: retrievedContext.memories,
            contextSummary: retrievedContext.summary,
            relevanceScore: retrievedContext.relevanceScore,
          };

          logger.info('Retrieved enriched context', {
            taskId,
            agentType: this.agentType,
            memoriesCount: retrievedContext.memories.length,
            relevanceScore: retrievedContext.relevanceScore.toFixed(3),
          });
        } catch (memError) {
          logger.warn('Failed to retrieve enriched context, continuing without it', {
            taskId,
            error: memError instanceof Error ? memError.message : 'Unknown error',
          });
        }
      }

      // Execute with retry logic
      const result = await this.executeWithRetry(taskId, prompt, enrichedContext);

      const executionTime = Date.now() - startTime;

      // Record successful execution
      agentRegistry.recordExecution(this.agentType, true, executionTime);
      metrics.agentTasksCompleted.inc({ agent_type: this.agentType });
      metrics.agentTaskDuration.observe({ agent_type: this.agentType }, executionTime / 1000);

      // Store in memory if available
      if (this.memoryService && result.output) {
        try {
          await this.memoryService.storeMemory({
            agentType: this.agentType,
            content: prompt,
            result: result.output,
            timestamp: new Date(),
          });
        } catch (memError) {
          logger.warn('Failed to store memory', {
            taskId,
            error: memError instanceof Error ? memError.message : 'Unknown error',
          });
        }
      }

      logger.info('Agent completed task', {
        taskId,
        agentType: this.agentType,
        executionTime,
        status: result.status,
        tokensUsed: result.tokensUsed,
      });

      return result;
    } catch (error: any) {
      const executionTime = Date.now() - startTime;

      // Record failed execution
      agentRegistry.recordExecution(this.agentType, false, executionTime);
      metrics.agentTasksFailed.inc({ agent_type: this.agentType });

      logger.error('Agent task failed', {
        taskId,
        agentType: this.agentType,
        error: error.message,
        stack: error.stack,
        executionTime,
      });

      return {
        taskId,
        agentType: this.agentType,
        status: AgentStatus.FAILED,
        output: null,
        executionTimeMs: executionTime,
        errors: [error.message],
        warnings: [],
        createdAt: new Date().toISOString(),
      };
    } finally {
      // Unregister this instance
      agentRegistry.unregisterActiveInstance(this.agentType, this);
    }
  }

  /**
   * Execute with retry logic and exponential backoff
   */
  private async executeWithRetry(
    taskId: string,
    prompt: string,
    context: Record<string, any>
  ): Promise<AgentResult> {
    let lastError: Error | null = null;
    let attempt = 0;

    while (attempt < this.maxRetries) {
      try {
        attempt++;

        logger.debug('Attempting agent execution', {
          taskId,
          agentType: this.agentType,
          attempt,
          maxRetries: this.maxRetries,
        });

        // Prepare full prompt with system instructions
        const fullPrompt = this.buildFullPrompt(prompt, context);

        // Call the AI model with timeout
        const timeoutMs = 120000; // 2 minutes
        const result = await this.executeWithTimeout(fullPrompt, timeoutMs);

        // Parse and validate output
        const parsedOutput = await this.parseOutput(result.output);
        const validation = await this.validate(parsedOutput);

        if (!validation.valid) {
          throw new Error(`Output validation failed: ${validation.errors.join(', ')}`);
        }

        const agentResult: AgentResult = {
          taskId,
          agentType: this.agentType,
          status: AgentStatus.COMPLETED,
          output: parsedOutput,
          reasoning: this.extractReasoning(result.output),
          confidence: this.calculateConfidence(result.output, context),
          executionTimeMs: result.executionTimeMs,
          tokensUsed: result.tokensUsed,
          errors: validation.errors,
          warnings: [],
          createdAt: new Date().toISOString(),
        };

        return agentResult;
      } catch (error: any) {
        lastError = error;

        logger.warn('Agent execution attempt failed', {
          taskId,
          agentType: this.agentType,
          attempt,
          error: error.message,
        });

        // If this is not the last attempt, wait before retrying
        if (attempt < this.maxRetries) {
          const delay = this.retryDelay * Math.pow(2, attempt - 1); // Exponential backoff
          logger.debug('Retrying after delay', {
            taskId,
            attempt,
            delayMs: delay,
          });
          await this.sleep(delay);
        }
      }
    }

    // All retries exhausted
    throw new Error(`Agent execution failed after ${this.maxRetries} attempts: ${lastError?.message}`);
  }

  /**
   * Execute with timeout
   */
  private async executeWithTimeout(
    fullPrompt: string,
    timeoutMs: number
  ): Promise<{ output: string; executionTimeMs: number; tokensUsed: number }> {
    const startTime = Date.now();

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Agent execution timeout')), timeoutMs);
    });

    const executionPromise = (async () => {
      const result = await this.model.generateContent(fullPrompt);
      const response = result.response;
      const output = response.text();
      const executionTimeMs = Date.now() - startTime;
      const tokensUsed = this.estimateTokens(fullPrompt, output);

      return { output, executionTimeMs, tokensUsed };
    })();

    return Promise.race([executionPromise, timeoutPromise]);
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Build the full prompt including system instructions
   */
  protected buildFullPrompt(prompt: string, context: Record<string, any>): string {
    const parts = [
      `System: ${this.config.systemPrompt}`,
      '',
      'Context:',
      JSON.stringify(context, null, 2),
      '',
      'Task:',
      prompt,
    ];

    return parts.join('\n');
  }

  /**
   * Abstract methods to be implemented by specialized agents
   */
  protected abstract getDefaultSystemPrompt(): string;
  protected abstract getCapabilities(): string[];
  protected abstract parseOutput(rawOutput: string): Promise<any>;

  /**
   * Optional methods that can be overridden
   */
  protected extractReasoning(output: string): string | undefined {
    // Extract reasoning section if present
    const reasoningMatch = output.match(/Reasoning:(.*?)(?:\n\n|$)/s);
    return reasoningMatch ? reasoningMatch[1].trim() : undefined;
  }

  protected calculateConfidence(output: string, context: Record<string, any>): number {
    // Default confidence calculation
    // Can be overridden by specialized agents
    return 0.8;
  }

  protected estimateTokens(input: string, output: string): number {
    // Rough estimation: ~4 characters per token
    return Math.ceil((input.length + output.length) / 4);
  }

  /**
   * Validate agent output
   */
  protected async validate(output: any): Promise<{valid: boolean; errors: string[]}> {
    // Override in specialized agents for custom validation
    return { valid: true, errors: [] };
  }
}

export default BaseAgent;
