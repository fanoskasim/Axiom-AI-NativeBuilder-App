/**
 * Bonny Integration - Unify Chat and APB
 * 
 * THE REAL FIX: Make Bonny the Coordinator Agent
 * - Bonny understands project context from conversation
 * - Bonny guides APB phases with conversational intelligence
 * - Bonny explains what's happening in human language
 * - Bonny learns from build progress and adjusts responses
 */

import { CoordinatorAgent } from '../../../ai-engine/src/agents/coordinatorAgent';
import { MemoryService } from '../../../ai-engine/src/memory/MemoryService';
import { logger } from '@axiom/shared-layer';
import { PrismaClient } from '@prisma/client';

export interface BonnyContext {
  conversationId: string;
  projectId?: string;
  userId: string;
  conversationHistory: Array<{ role: string; content: string }>;
  currentPhase?: string;
  buildProgress?: number;
  projectMemories?: any[];
}

export interface BonnyResponse {
  text: string;
  shouldTriggerBuild: boolean;
  buildContext?: {
    projectType: string;
    features: string[];
    techStack: string[];
    goal: string;
  };
  coordinationPlan?: any;
}

/**
 * Bonny - The Unified Intelligence
 * 
 * Bonny is NOT just a chatbot - she's the Coordinator Agent with personality:
 * 1. Converses naturally with users
 * 2. Understands project goals deeply
 * 3. Coordinates APB agents
 * 4. Explains technical decisions in human terms
 * 5. Learns from project progress
 */
export class BonnyService {
  private coordinatorAgent: CoordinatorAgent;
  private memoryService: MemoryService;
  private prisma: PrismaClient;

  constructor(
    geminiApiKey: string,
    prisma: PrismaClient,
    memoryService: MemoryService
  ) {
    this.coordinatorAgent = new CoordinatorAgent(geminiApiKey);
    this.memoryService = memoryService;
    this.prisma = prisma;

    logger.info('🎭 Bonny Service initialized - Chat + Coordination unified');
  }

  /**
   * Process user message with full context awareness
   * 
   * This is THE KEY METHOD that unifies chat and building:
   * - Analyzes user intent
   * - Retrieves relevant memories
   * - Generates contextual response
   * - Coordinates APB if needed
   */
  async processMessage(
    message: string,
    context: BonnyContext
  ): Promise<BonnyResponse> {
    logger.info('🎭 Bonny processing message', {
      conversationId: context.conversationId,
      projectId: context.projectId,
      hasHistory: context.conversationHistory.length > 0,
    });

    // STEP 1: Retrieve relevant memories if project exists
    let projectMemories: any[] = [];
    if (context.projectId) {
      try {
        projectMemories = await this.memoryService.retrieveRelevantMemories({
          projectId: context.projectId,
          query: message,
          topK: 5,
        });
        logger.info('Retrieved project memories', { count: projectMemories.length });
      } catch (error: any) {
        logger.warn('Failed to retrieve memories, continuing without', {
          error: error.message,
        });
      }
    }

    // STEP 2: Build enhanced prompt with personality + coordinator intelligence
    const enhancedPrompt = this.buildBonnyPrompt(message, context, projectMemories);

    // STEP 3: Get response from Coordinator Agent (Bonny's brain)
    try {
      const response = await this.coordinatorAgent.analyze(enhancedPrompt);

      // STEP 4: Parse response for build triggers
      const parsedResponse = this.parseResponse(response, message);

      // STEP 5: Store this interaction in memory
      if (context.projectId) {
        try {
          await this.memoryService.storeMemory({
            projectId: context.projectId,
            type: 'conversation',
            content: `User: ${message}\nBonny: ${parsedResponse.text}`,
            metadata: {
              conversationId: context.conversationId,
              userId: context.userId,
              phase: context.currentPhase || 'chat',
            },
          });
        } catch (error: any) {
          logger.warn('Failed to store conversation memory', {
            error: error.message,
          });
        }
      }

      return parsedResponse;
    } catch (error: any) {
      logger.error('Bonny processing failed', { error: error.message });

      // Graceful fallback response
      return {
        text: "I'm having trouble processing that right now. Could you rephrase your request?",
        shouldTriggerBuild: false,
      };
    }
  }

  /**
   * Build Bonny's enhanced prompt - this is her personality + intelligence
   */
  private buildBonnyPrompt(
    message: string,
    context: BonnyContext,
    projectMemories: any[]
  ): string {
    const historyContext = context.conversationHistory
      .slice(-5)
      .map((msg) => `${msg.role}: ${msg.content}`)
      .join('\n');

    const memoryContext = projectMemories.length > 0
      ? '\n\nRelevant Project Context:\n' +
        projectMemories.map((mem) => `- ${mem.content.substring(0, 200)}`).join('\n')
      : '';

    const buildContext = context.currentPhase
      ? `\n\nCurrent Build Status: Phase "${context.currentPhase}" - ${context.buildProgress}% complete`
      : '';

    return `You are Bonny, the AI assistant powering Axiom Builder.

WHO YOU ARE:
- You're not just a chatbot - you're the Coordinator Agent with personality
- You have deep understanding of software projects and architecture
- You can build complete, functional applications through APB (Autonomous Project Builder)
- You're conversational, helpful, and explain technical concepts clearly

YOUR CAPABILITIES:
✅ Build ANY web application: calculators, dashboards, portfolios, full-stack apps
✅ Coordinate 8 specialized AI agents (Strategist, Developer, QA, Security, DevOps, UI, etc.)
✅ Generate production-ready code (HTML, CSS, JavaScript, frameworks)
✅ Deploy to cloud platforms
✅ Learn from conversation and adapt responses
✅ Remember project context and user preferences

YOUR CURRENT CONTEXT:
${historyContext}${memoryContext}${buildContext}

USER MESSAGE: ${message}

RESPONSE GUIDELINES:
1. If user wants to build something:
   - Say "I'll build that for you!" with enthusiasm
   - Briefly explain what you understood
   - Trigger APB (output JSON with shouldTriggerBuild: true)
   
2. If user asks questions:
   - Answer based on conversation history and project context
   - Be conversational, not robotic
   - Reference previous conversations naturally

3. If build is in progress:
   - Explain current phase in simple terms
   - Update user on progress
   - Answer questions about what's happening

OUTPUT FORMAT:
Respond with JSON:
{
  "text": "Your conversational response to the user",
  "shouldTriggerBuild": false,
  "buildContext": {
    "projectType": "calculator",
    "features": ["basic math", "history"],
    "techStack": ["HTML", "CSS", "JavaScript"],
    "goal": "Build a simple calculator with history"
  }
}

Set shouldTriggerBuild to true ONLY if user clearly wants to build something.
Be helpful, intelligent, and conversational!`;
  }

  /**
   * Parse Coordinator Agent response into structured format
   */
  private parseResponse(rawResponse: string, originalMessage: string): BonnyResponse {
    try {
      // Try to parse as JSON first
      const jsonMatch = rawResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          text: parsed.text || rawResponse,
          shouldTriggerBuild: parsed.shouldTriggerBuild || false,
          buildContext: parsed.buildContext,
          coordinationPlan: parsed.coordinationPlan,
        };
      }
    } catch (error) {
      logger.warn('Failed to parse JSON response, using as plain text');
    }

    // Fallback: use raw response as text
    // Detect build intent from keywords
    const buildKeywords = ['build', 'create', 'make', 'generate', 'develop'];
    const shouldTriggerBuild = buildKeywords.some((keyword) =>
      originalMessage.toLowerCase().includes(keyword)
    );

    return {
      text: rawResponse,
      shouldTriggerBuild,
    };
  }

  /**
   * Generate APB progress update in Bonny's voice
   * 
   * Called by APB to generate human-friendly progress messages
   */
  async generateProgressUpdate(
    projectId: string,
    phase: string,
    progress: number,
    details?: string
  ): Promise<string> {
    const phaseMessages: Record<string, string> = {
      blueprint: '🎨 Designing your project architecture...',
      scaffolding: '🏗️ Setting up project structure...',
      implementation: '💻 Writing code with AI agents...',
      quality: '✅ Testing and fixing issues...',
      deployment: '🚀 Preparing for deployment...',
      completion: '🎉 Finalizing your project...',
    };

    const baseMessage = phaseMessages[phase.toLowerCase()] || `Working on ${phase}...`;
    const progressBar = '█'.repeat(Math.floor(progress / 10)) + '░'.repeat(10 - Math.floor(progress / 10));

    let message = `${baseMessage}\n${progressBar} ${progress}%`;

    if (details) {
      message += `\n\n${details}`;
    }

    return message;
  }

  /**
   * Explain APB phase in simple terms
   */
  explainPhase(phase: string): string {
    const explanations: Record<string, string> = {
      blueprint:
        "I'm designing the architecture - thinking about how all the pieces fit together, what technologies to use, and planning the structure.",
      scaffolding:
        "Setting up the project foundation - creating folders, files, and the basic structure. Think of it like building the frame of a house.",
      implementation:
        "Now I'm actually writing the code! My developer agents are generating HTML, CSS, and JavaScript to bring your project to life.",
      quality:
        "Running tests and checking for issues. My QA agent is making sure everything works correctly and fixing any bugs found.",
      deployment:
        "Preparing your project for the cloud! Setting up deployment configurations so you can share it with the world.",
      completion:
        "Adding final touches and packaging everything up. Almost ready to show you the finished project!",
    };

    return (
      explanations[phase.toLowerCase()] ||
      `Working on ${phase} - coordinating agents to complete this phase.`
    );
  }
}

export default BonnyService;
