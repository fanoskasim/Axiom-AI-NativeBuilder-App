/**
 * AI Gateway
 * Unified gateway for all AI model interactions (Gemini, OpenAI, etc.)
 * Built on shared-layer foundation
 * 
 * INTEGRATED WITH BILLING SYSTEM:
 * - Tracks every AI call for billing
 * - Checks quotas before allowing calls
 * - Reports token usage for cost calculation
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger } from '@axiom/shared-layer';
import { billingOrchestrator } from '../core/billing/billingOrchestrator';

export class AIGateway {
  private gemini: GoogleGenerativeAI;
  
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY || '';
    this.gemini = new GoogleGenerativeAI(apiKey);
  }
  
  /**
   * Generate text using Gemini
   * BILLING INTEGRATED: Tracks usage and enforces quotas
   */
  async generateText(options: {
    model?: string;
    prompt: string;
    temperature?: number;
    maxTokens?: number;
    userId?: string; // Required for billing
    projectId?: string;
    sessionId?: string;
  }) {
    const sessionId = options.sessionId || `session-${Date.now()}`;
    const startTime = Date.now();

    try {
      // BILLING: Check quota before making AI call
      if (options.userId) {
        const quota = await billingOrchestrator.checkQuota(options.userId, 'ai_calls');
        if (!quota.allowed) {
          throw new Error('AI call quota exceeded. Please upgrade your plan.');
        }

        // BILLING: Emit AI call start event
        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:start',
          userId: options.userId,
          projectId: options.projectId,
          sessionId,
          metadata: {
            model: options.model || 'gemini-2.0-flash-exp',
            promptLength: options.prompt.length,
          },
          timestamp: new Date(),
        });
      }

      // Make actual AI call
      const model = this.gemini.getGenerativeModel({ 
        model: options.model || 'gemini-2.0-flash-exp' 
      });
      
      const result = await model.generateContent(options.prompt);
      const response = await result.response;
      const text = response.text();
      
      const duration = Date.now() - startTime;
      
      // Estimate tokens (Gemini doesn't provide exact count)
      // Rough estimate: 1 token ≈ 4 characters
      const estimatedTokens = Math.ceil((options.prompt.length + text.length) / 4);

      // BILLING: Emit AI call complete event
      if (options.userId) {
        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:complete',
          userId: options.userId,
          projectId: options.projectId,
          sessionId,
          metadata: {
            model: options.model || 'gemini-2.0-flash-exp',
            tokensUsed: estimatedTokens,
            duration,
            promptLength: options.prompt.length,
            responseLength: text.length,
          },
          timestamp: new Date(),
        });

        logger.info('AI call tracked for billing', {
          userId: options.userId,
          tokensUsed: estimatedTokens,
          duration,
        });
      }
      
      return {
        text,
        model: options.model || 'gemini-2.0-flash-exp',
        tokensUsed: estimatedTokens,
      };
    } catch (error) {
      logger.error('Gemini text generation failed', { error });
      throw error;
    }
  }
  
  /**
   * Generate embeddings using Gemini
   * BILLING INTEGRATED: Tracks usage
   */
  async generateEmbedding(text: string, userId?: string, projectId?: string) {
    const sessionId = `embedding-${Date.now()}`;
    const startTime = Date.now();

    try {
      // BILLING: Check quota (embeddings count as AI calls)
      if (userId) {
        const quota = await billingOrchestrator.checkQuota(userId, 'ai_calls');
        if (!quota.allowed) {
          throw new Error('AI call quota exceeded. Please upgrade your plan.');
        }

        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:start',
          userId,
          projectId,
          sessionId,
          metadata: { model: 'embedding-001', type: 'embedding' },
          timestamp: new Date(),
        });
      }

      const model = this.gemini.getGenerativeModel({ model: 'embedding-001' });
      const result = await model.embedContent(text);
      const embedding = result.embedding;
      
      const duration = Date.now() - startTime;

      // BILLING: Track embedding generation
      if (userId) {
        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:complete',
          userId,
          projectId,
          sessionId,
          metadata: {
            model: 'embedding-001',
            type: 'embedding',
            tokensUsed: Math.ceil(text.length / 4), // Estimate
            duration,
          },
          timestamp: new Date(),
        });
      }
      
      return {
        embedding: embedding.values,
        dimensions: embedding.values.length,
        model: 'embedding-001',
      };
    } catch (error) {
      logger.error('Gemini embedding generation failed', { error });
      throw error;
    }
  }
  
  /**
   * Generate batch embeddings
   */
  async generateBatchEmbeddings(texts: string[]) {
    const embeddings = await Promise.all(
      texts.map(text => this.generateEmbedding(text))
    );
    
    return embeddings;
  }

  /**
   * Stream chat response with real-time chunked updates
   * BILLING INTEGRATED: Tracks usage and enforces quotas
   * 
   * Returns an async generator that yields text chunks
   */
  async *streamChat(options: {
    message: string;
    conversationId?: string;
    projectId?: string;
    userId?: string;
    context?: any;
  }): AsyncGenerator<{ text: string; done: boolean }, void, unknown> {
    const sessionId = `chat-${Date.now()}`;
    const startTime = Date.now();
    let totalTokens = 0;
    let fullResponse = '';

    try {
      // BILLING: Check quota before making AI call
      if (options.userId) {
        const quota = await billingOrchestrator.checkQuota(options.userId, 'ai_calls');
        if (!quota.allowed) {
          throw new Error('AI call quota exceeded. Please upgrade your plan.');
        }

        // BILLING: Emit AI call start event
        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:start',
          userId: options.userId,
          projectId: options.projectId,
          sessionId,
          metadata: {
            model: 'gemini-2.0-flash-exp',
            messageLength: options.message.length,
            conversationId: options.conversationId,
          },
          timestamp: new Date(),
        });
      }

      // Build enhanced prompt with conversation history and APB context
      let prompt = options.message;
      
      if (options.context) {
        // If conversation history exists, incorporate it naturally
        if (options.context.conversationHistory) {
          prompt = `You are Axiom Studio AI Assistant with Autonomous Project Builder (APB) capabilities.

IMPORTANT - YOUR CAPABILITIES:
✅ You CAN build complete, functional projects through APB
✅ APB automatically generates code when users request: "build [project type]"
✅ Supported project types: calculator, dashboard, website, web applications
✅ APB creates HTML, CSS, JavaScript files - complete, ready-to-use projects
✅ After APB builds, files are generated and displayed to the user

NEVER say you cannot build projects! You CAN through APB.
If user asks about building something, either:
1. APB will auto-trigger (you'll see intent detection), OR
2. If APB doesn't trigger, help guide them to phrase it as "build [project]"

Previous conversation:
${options.context.conversationHistory}

Current message: ${options.message}

Respond naturally and use conversation history for context. If user asks about your capabilities, emphasize that you CAN build full projects through APB. If they're frustrated about builds not working, acknowledge the issue and help troubleshoot.`;
        } else {
          // Fallback with basic APB context
          prompt = `You are Axiom Studio AI Assistant with APB (Autonomous Project Builder).

You CAN build complete projects: calculator, dashboard, website, apps.
APB generates real, functional code automatically.

Context: ${JSON.stringify(options.context)}

User: ${options.message}`;
        }
      }

      // Get Gemini model for streaming
      const model = this.gemini.getGenerativeModel({ 
        model: 'gemini-2.0-flash-exp',
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 8192,
        },
      });

      // Generate content with streaming
      const result = await model.generateContentStream(prompt);

      // Process stream chunks
      for await (const chunk of result.stream) {
        const chunkText = chunk.text();
        fullResponse += chunkText;

        // Estimate tokens for this chunk
        const chunkTokens = Math.ceil(chunkText.length / 4);
        totalTokens += chunkTokens;

        yield {
          text: chunkText,
          done: false,
        };
      }

      const duration = Date.now() - startTime;

      // Final chunk to signal completion
      yield {
        text: '',
        done: true,
      };

      // BILLING: Emit AI call complete event
      if (options.userId) {
        const estimatedTokens = Math.ceil((prompt.length + fullResponse.length) / 4);

        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:complete',
          userId: options.userId,
          projectId: options.projectId,
          sessionId,
          metadata: {
            model: 'gemini-2.0-flash-exp',
            tokensUsed: estimatedTokens,
            duration,
            messageLength: options.message.length,
            responseLength: fullResponse.length,
            conversationId: options.conversationId,
          },
          timestamp: new Date(),
        });

        logger.info('AI chat stream completed', {
          userId: options.userId,
          tokensUsed: estimatedTokens,
          duration,
          responseLength: fullResponse.length,
        });
      }

    } catch (error) {
      logger.error('Gemini chat stream failed', { error, options });
      
      // BILLING: Track failed call
      if (options.userId) {
        billingOrchestrator.emitBillingEvent({
          type: 'ai:call:complete',
          userId: options.userId,
          projectId: options.projectId,
          sessionId,
          metadata: {
            error: true,
            errorMessage: error instanceof Error ? error.message : 'Unknown error',
          },
          timestamp: new Date(),
        });
      }

      throw error;
    }
  }

  /**
   * Generate code with specific instructions
   * Optimized for code generation tasks
   */
  async generateCode(options: {
    instruction: string;
    language: string;
    context?: string;
    userId?: string;
    projectId?: string;
  }) {
    const prompt = `
Generate ${options.language} code based on the following instruction:

Instruction: ${options.instruction}

${options.context ? `Context:\n${options.context}\n` : ''}

Requirements:
- Write clean, well-commented code
- Follow ${options.language} best practices
- Include error handling where appropriate
- Use modern syntax and features

Code:
`;

    return this.generateText({
      prompt,
      model: 'gemini-2.0-flash-exp',
      temperature: 0.3, // Lower temperature for more deterministic code
      userId: options.userId,
      projectId: options.projectId,
    });
  }

  /**
   * Simple chat method for intent analysis
   * Returns plain text response (not streaming)
   * 
   * CRITICAL: This method is called by aiIntentAnalyzer.ts
   * It was missing, causing all AI intent analysis to fail!
   */
  async chat(options: {
    message: string;
    temperature?: number;
    conversationId?: string;
    projectId?: string;
    userId?: string;
  }): Promise<string> {
    try {
      const result = await this.generateText({
        prompt: options.message,
        temperature: options.temperature || 0.7,
        userId: options.userId,
        projectId: options.projectId,
        sessionId: options.conversationId,
      });

      return result.text;
    } catch (error) {
      logger.error('AI chat failed', { error, options });
      throw error;
    }
  }
}

export const aiGateway = new AIGateway();
