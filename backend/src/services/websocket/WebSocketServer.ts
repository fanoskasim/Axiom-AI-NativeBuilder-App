import { Server as HTTPServer } from 'http';
import { Server, Socket } from 'socket.io';
import { AIGateway } from '../aiGateway';
import { conversationMemory } from '../conversationMemory';
import { intentRecognizer } from '../intentRecognition';
import { aiIntentAnalyzer } from '../aiIntentAnalyzer';
import { apbService } from '../apbService';
import { APBBuildRequest } from '@axiom/shared-layer';
import prisma from '../../config/database';
import { v4 as uuidv4 } from 'uuid';
import { setupStudioHandlers } from './studioWebSocketHandler';
import { collaborationService } from '../collaborationService';
import { BonnyService } from '../bonnyIntegration';
import { MemoryService } from '../../../../ai-engine/src/memory/MemoryService';
import type {
  JoinCollaborationPayload,
  LeaveCollaborationPayload,
  CursorUpdatePayload,
  SelectionUpdatePayload,
  TextChangePayload,
  GetUsersPayload,
  CollaborationEvents,
} from '@axiom/shared-layer';

/**
 * WebSocket Server for Axiom Studio
 * 
 * Handles real-time communication between frontend and backend:
 * - AI chat streaming with chunked responses
 * - File change notifications
 * - Project updates
 * - Collaborative editing (future)
 */
export class WebSocketServer {
  private io: Server;
  private aiGateway: AIGateway;
  private connectedClients: Map<string, Socket>;
  private bonnyService: BonnyService;

  constructor(httpServer: HTTPServer) {
    // Initialize Socket.IO server with CORS
    this.io = new Server(httpServer, {
      cors: {
        origin: process.env.FRONTEND_URL || ['http://localhost:3000', 'http://localhost:5173'],
        methods: ['GET', 'POST'],
        credentials: true,
      },
      // Connection settings
      pingTimeout: 60000,
      pingInterval: 25000,
      transports: ['websocket', 'polling'],
    });

    // 🎭 Initialize Bonny - Unified Chat + Coordination Intelligence
    const geminiApiKey = process.env.GEMINI_API_KEY || '';
    const memoryService = new MemoryService(prisma, geminiApiKey);
    this.bonnyService = new BonnyService(geminiApiKey, prisma, memoryService);
    console.log('🎭 Bonny Service initialized - Chat and APB coordination unified');

    this.aiGateway = new AIGateway();
    this.connectedClients = new Map();

    this.setupEventHandlers();
  }

  /**
   * Setup Socket.IO event handlers
   */
  private setupEventHandlers(): void {
    this.io.on('connection', (socket: Socket) => {
      console.log(`[WebSocket] Client connected: ${socket.id}`);
      this.connectedClients.set(socket.id, socket);

      // Send connection confirmation
      socket.emit('connected', {
        socketId: socket.id,
        timestamp: new Date().toISOString(),
        message: 'Connected to Axiom Studio WebSocket',
      });

      // AI Chat handlers
      this.setupAIChatHandlers(socket);

      // File operation handlers
      this.setupFileHandlers(socket);

      // Project operation handlers
      this.setupProjectHandlers(socket);
      
      // APB (Autonomous Project Builder) handlers
      this.setupAPBHandlers(socket);

      // Studio IDE handlers (Process, Terminal, Search, Preview)
      setupStudioHandlers(socket);

      // Collaboration handlers (Real-time collaborative editing)
      this.setupCollaborationHandlers(socket);

      // Disconnect handler
      socket.on('disconnect', async (reason) => {
        console.log(`[WebSocket] Client disconnected: ${socket.id} - Reason: ${reason}`);
        this.connectedClients.delete(socket.id);
        
        // Clean up collaboration session
        await collaborationService.cleanupUserSession(socket.id);
      });

      // Error handler
      socket.on('error', (error) => {
        console.error(`[WebSocket] Socket error for ${socket.id}:`, error);
        socket.emit('error', {
          message: 'WebSocket error occurred',
          error: error.message,
        });
      });
    });
  }

  /**
   * Setup AI Chat event handlers
   */
  private setupAIChatHandlers(socket: Socket): void {
    /**
     * Handle AI chat messages with streaming
     * 
     * Event: 'ai:chat'
     * Payload: { message: string, conversationId?: string, projectId?: string, userId?: string }
     * 
     * Emits:
     * - 'ai:chat:start' - Chat processing started
     * - 'ai:chat:chunk' - Incremental response chunk
     * - 'ai:chat:complete' - Chat processing complete
     * - 'ai:chat:error' - Error occurred
     */
    socket.on('ai:chat', async (data: {
      message: string;
      conversationId?: string;
      projectId?: string;
      userId?: string;
      context?: any;
    }) => {
      const startTime = Date.now();
      const requestId = `chat-${socket.id}-${Date.now()}`;

      try {
        console.log(`[WebSocket] AI chat request: ${requestId}`);
        
        // Generate conversation ID if not provided
        const conversationId = data.conversationId || `conv-${data.userId || 'anon'}-${Date.now()}`;
        const userId = data.userId || 'system-user';
        const projectId = data.projectId || `proj-${uuidv4()}`;
        
        // Get conversation history for context-aware analysis
        const conversation = conversationMemory.getConversation(conversationId, userId, projectId);
        const history = conversationMemory.getFormattedHistory(conversationId, 10);
        
        // 🎭 BONNY INTEGRATION: Unified intelligence for chat and building
        console.log(`[WebSocket] 🎭 Bonny processing message: "${data.message}"`);
        
        const bonnyContext = {
          conversationId,
          projectId,
          userId,
          conversationHistory: conversation?.messages || [],
          currentPhase: undefined,
          buildProgress: undefined,
        };
        
        let bonnyResponse;
        try {
          bonnyResponse = await this.bonnyService.processMessage(data.message, bonnyContext);
          console.log('[WebSocket] 🎭 Bonny response:', {
            shouldTriggerBuild: bonnyResponse.shouldTriggerBuild,
            hasContext: !!bonnyResponse.buildContext,
          });
        } catch (error: any) {
          console.error('[WebSocket] ⚠️ Bonny processing failed:', error.message);
          // Fallback to old intent analyzer
          const aiIntent = await aiIntentAnalyzer.analyzeIntent(data.message, history);
          bonnyResponse = {
            text: 'Let me analyze your request...',
            shouldTriggerBuild: aiIntent.type === 'build',
            buildContext: aiIntent.type === 'build' ? {
              projectType: aiIntent.projectType || 'application',
              features: aiIntent.features || [],
              techStack: aiIntent.techStack || [],
              goal: aiIntent.projectDescription || data.message,
            } : undefined,
          };
        }
        
        // Convert Bonny response to old intent format for compatibility
        let aiIntent = bonnyResponse.shouldTriggerBuild ? {
          type: 'build' as const,
          confidence: 0.9,
          projectType: bonnyResponse.buildContext?.projectType || 'application',
          projectDescription: bonnyResponse.buildContext?.goal || data.message,
          features: bonnyResponse.buildContext?.features || [],
          techStack: bonnyResponse.buildContext?.techStack || [],
          needsClarification: false,
          clarificationQuestions: [],
          analysisReasoning: 'Analyzed by Bonny unified intelligence',
        } : {
          type: 'chat' as const,
          confidence: 0.8,
          needsClarification: false,
        };
        
        console.log('[WebSocket] 🧠 Processed intent:', JSON.stringify(aiIntent, null, 2));
        
        // CASUAL CHAT DETECTION: Handle greetings and casual conversation first
        if (aiIntent.type === 'chat') {
          console.log('[WebSocket] 💬 Detected casual chat - proceeding with regular AI chat');
          // Skip clarification and build logic - go directly to regular chat mode below
          // Continue to line 391+ for regular chat handling
        }
        
        // FOLLOW-UP DETECTION: Check if this is a continuation
        const lastMessages = conversationMemory.getHistory(conversationId, 3);
        const previousBuildMsg = lastMessages.find(m => 
          m.role === 'assistant' && (
            m.content.includes('Starting Autonomous Project Builder') ||
            m.content.includes('Building:') ||
            m.content.includes('I understand!')
          )
        );
        
        // If user says "build it", "just do it", "go ahead", etc. after a build message
        const isFollowUp = /^(yes|ok|okay|sure|please|just|now|build it|do it|go ahead|continue|proceed)/i.test(data.message.trim());
        
        if (previousBuildMsg && isFollowUp && aiIntent.type !== 'build') {
          console.log('[WebSocket] 🔄 Detected follow-up command, treating as build confirmation');
          aiIntent.type = 'build';
          aiIntent.needsClarification = false;
          aiIntent.confidence = 0.9;
          
          // Extract project type from previous message
          const buildMatch = previousBuildMsg.content.match(/Building:\s*([\w\s]+)/i);
          if (buildMatch) {
            aiIntent.projectType = buildMatch[1].trim();
            aiIntent.projectDescription = `Continue building ${aiIntent.projectType}`;
          }
        }
        
        // CLARIFICATION NEEDED: Ask user for more details (only for build intent)
        if (aiIntent.type === 'build' && aiIntent.needsClarification) {
          console.log('[WebSocket] 💬 Intent unclear - requesting clarification');
          
          const clarificationMsg = aiIntentAnalyzer.generateClarificationMessage(aiIntent);
          
          socket.emit('ai:chat:start', {
            requestId,
            timestamp: new Date().toISOString(),
          });
          
          socket.emit('ai:chat:complete', {
            requestId,
            fullResponse: clarificationMsg,
            chunkCount: 1,
            duration: Date.now() - startTime,
            timestamp: new Date().toISOString(),
            metadata: {
              needsClarification: true,
              projectType: aiIntent.projectType,
              questions: aiIntent.clarificationQuestions,
            },
          });
          
          // Store in conversation memory
          conversationMemory.addMessage(conversationId, 'user', data.message);
          conversationMemory.addMessage(conversationId, 'assistant', clarificationMsg);
          
          return; // Wait for user to provide more info
        }
        
        // AUTO-BUILD: Context is clear, trigger APB immediately
        const canBuild = aiIntentAnalyzer.canAutoBuild(aiIntent);
        if (canBuild) {
          console.log(`[WebSocket] ✅ Context clear! Auto-triggering APB for: ${aiIntent.projectType}`);
          
          // ✅ CRITICAL: Ensure system user exists in database BEFORE creating project
          const systemUserId = 'system-user';
          try {
            await prisma.user.upsert({
              where: { id: systemUserId },
              update: {}, // Don't modify if exists
              create: {
                id: systemUserId,
                email: 'system@axiom.local',
                username: 'system',
                passwordHash: 'N/A', // System user doesn't need authentication
                firstName: 'System',
                lastName: 'User',
                role: 'system',
                emailVerified: true,
              },
            });
            console.log(`[WebSocket] ✅ System user verified/created: ${systemUserId}`);
          } catch (userError: any) {
            console.error(`[WebSocket] ❌ Failed to create system user:`, userError.message);
            socket.emit('apb:build:error', {
              projectId,
              message: 'Failed to initialize system user',
              error: userError.message,
              timestamp: new Date().toISOString(),
            });
            return;
          }
          
          // ✅ CRITICAL: Create project in database BEFORE calling APB
          // Use upsert to handle duplicate IDs gracefully
          try {
            await prisma.project.upsert({
              where: { id: projectId },
              update: {
                name: aiIntent.projectType || 'Untitled Project',
                description: aiIntent.projectDescription || data.message,
                status: 'INITIALIZING',
                progress: 0,
                requirements: aiIntent.features?.join(', ') || '',
                updatedAt: new Date(),
              },
              create: {
                id: projectId,
                name: aiIntent.projectType || 'Untitled Project',
                description: aiIntent.projectDescription || data.message,
                userId: systemUserId, // Use system user instead of 'anonymous'
                status: 'INITIALIZING',
                progress: 0,
                requirements: aiIntent.features?.join(', ') || '',
                createdAt: new Date(),
                updatedAt: new Date(),
              },
            });
            console.log(`[WebSocket] ✅ Project created/updated in database: ${projectId}`);
          } catch (dbError: any) {
            console.error(`[WebSocket] ❌ Failed to create project in database:`, dbError.message);
            socket.emit('apb:build:error', {
              projectId,
              message: 'Failed to create project',
              error: dbError.message,
              timestamp: new Date().toISOString(),
            });
            return;
          }
          
          // Notify user that we understood their intent
          socket.emit('ai:intent:detected', {
            requestId,
            intent: aiIntent.type,
            projectType: aiIntent.projectType,
            confidence: aiIntent.confidence,
            message: `Understood! Building ${aiIntent.projectType} with the following specs...`,
            features: aiIntent.features,
            techStack: aiIntent.techStack,
            timestamp: new Date().toISOString(),
          });
          
          // Construct enhanced build request with full context
          const buildRequest: APBBuildRequest = {
            projectId,
            goal: aiIntent.projectDescription || data.message,
            techStack: aiIntent.techStack,
            constraints: {
              maxBuildTimeMinutes: 30,
              qualityThreshold: 0.85,
              securityLevel: 'standard',
            },
          };
          
          console.log('[WebSocket] 📦 Enhanced APB request:', JSON.stringify(buildRequest, null, 2));
          
          // Send confirmation with detailed context FIRST
          socket.emit('ai:chat:start', {
            requestId,
            timestamp: new Date().toISOString(),
          });
          
          const featureList = aiIntent.features?.length 
            ? '\n\n**Features I detected:**\n' + aiIntent.features.map(f => `• ${f}`).join('\n')
            : '';
          
          const techStackList = aiIntent.techStack?.length
            ? '\n\n**Tech Stack:**\n' + aiIntent.techStack.map(t => `• ${t}`).join('\n')
            : '';
          
          socket.emit('ai:chat:complete', {
            requestId,
            fullResponse: `🚀 **I understand!** Building: ${aiIntent.projectType}${featureList}${techStackList}\n\n⚡ Starting Autonomous Project Builder now. Watch the progress below!`,
            chunkCount: 1,
            duration: Date.now() - startTime,
            timestamp: new Date().toISOString(),
            metadata: {
              intentTriggered: true,
              buildStarted: true,
              aiAnalysis: aiIntent.analysisReasoning,
            },
          });
          
          // Store in conversation memory
          conversationMemory.addMessage(conversationId, 'user', data.message);
          conversationMemory.addMessage(
            conversationId,
            'assistant',
            `Building ${aiIntent.projectType} with APB...`
          );
          
          // ✅ CRITICAL FIX: Directly call APB Service instead of emitting event
          // Join the project room for progress updates
          const roomName = `project:${projectId}`;
          socket.join(roomName);
          console.log(`[WebSocket] Client ${socket.id} joined room ${roomName} for APB updates`);
          
          // Emit initial build start event
          socket.emit('apb:build:start', {
            projectId,
            message: 'Starting APB build with AI agents...',
            timestamp: new Date().toISOString(),
          });
          
          // Also broadcast to the room
          this.io.to(roomName).emit('apb:build:start', {
            projectId,
            message: 'Starting APB build with AI agents...',
            timestamp: new Date().toISOString(),
          });
          
          // Call APB Service directly (don't wait for response to avoid blocking chat)
          apbService.startBuild(buildRequest)
            .then((sessionId) => {
              console.log(`[WebSocket] ✅ APB build started successfully`, { projectId, sessionId });
              
              socket.emit('apb:build:started', {
                projectId,
                sessionId,
                message: 'APB Orchestrator started. Watch for progress updates...',
                timestamp: new Date().toISOString(),
              });
            })
            .catch((error: any) => {
              console.error(`[WebSocket] ❌ APB build failed to start`, {
                projectId,
                error: error.message,
                stack: error.stack,
              });
              
              socket.emit('apb:build:error', {
                projectId,
                message: 'Failed to start APB build',
                error: error.message,
                timestamp: new Date().toISOString(),
              });
            });
          
          return; // Exit early since APB will handle the rest
        }
        
        // REGULAR CHAT: Use Bonny's intelligent response
        console.log('[WebSocket] 💬 Chat mode - using Bonny response');
        
        // Add user message to memory
        conversationMemory.addMessage(conversationId, 'user', data.message);

        // Emit start event
        socket.emit('ai:chat:start', {
          requestId,
          timestamp: new Date().toISOString(),
        });

        // Use Bonny's response directly (already computed above)
        const fullResponse = bonnyResponse.text;
        const duration = Date.now() - startTime;

        // Store assistant response in conversation memory
        conversationMemory.addMessage(conversationId, 'assistant', fullResponse);

        // Emit completion event
        socket.emit('ai:chat:complete', {
          requestId,
          fullResponse,
          chunkCount: 1,
          duration,
          timestamp: new Date().toISOString(),
          metadata: {
            conversationId,
            messageCount: conversationMemory.getStats(conversationId)?.messageCount || 0,
            bonnyPowered: true, // Indicate this came from Bonny unified intelligence
          },
        });

        console.log(`[WebSocket] 🎭 Bonny chat completed: ${requestId} (${duration}ms)`);

      } catch (error: any) {
        console.error(`[WebSocket] AI chat error: ${requestId}`, error);

        socket.emit('ai:chat:error', {
          requestId,
          message: 'AI chat processing failed',
          error: error.message,
          timestamp: new Date().toISOString(),
        });
      }
    });

    /**
     * Handle AI chat cancellation
     */
    socket.on('ai:chat:cancel', (data: { requestId: string }) => {
      console.log(`[WebSocket] AI chat cancelled: ${data.requestId}`);
      // TODO: Implement cancellation logic
      socket.emit('ai:chat:cancelled', {
        requestId: data.requestId,
        timestamp: new Date().toISOString(),
      });
    });
  }

  /**
   * Setup APB (Autonomous Project Builder) event handlers
   * 
   * CRITICAL: This now calls the REAL APB Orchestrator (not simulated)
   * - Calls apbService.startBuild() to trigger actual AI-powered code generation
   * - APB stores files in database via Prisma
   * - APB publishes progress to Redis "apb-events" channel
   * - Redis subscriber in server.ts broadcasts progress to WebSocket clients
   */
  private setupAPBHandlers(socket: Socket): void {
    /**
     * Handle APB build request from chat
     */
    socket.on('apb:build', async (data: {
      projectId: string;
      userId: string;
      description: string;
      type: string; // Any project type - not limited to templates
      requirements?: string[];
      techStack?: string[];
    }) => {
      try {
        console.log(`[WebSocket] ✅ APB build request received - CALLING REAL APB`, {
          projectId: data.projectId,
          type: data.type,
          description: data.description.substring(0, 100),
        });

        // Join the project room so client receives progress updates from Redis
        const roomName = `project:${data.projectId}`;
        socket.join(roomName);
        console.log(`[WebSocket] Client ${socket.id} joined room ${roomName} for APB updates`);
        
        // Emit initial build start event
        socket.emit('apb:build:start', {
          projectId: data.projectId,
          message: 'Starting APB build with AI agents...',
          timestamp: new Date().toISOString(),
        });

        // Also broadcast to the room in case multiple clients are watching
        this.io.to(roomName).emit('apb:build:start', {
          projectId: data.projectId,
          message: 'Starting APB build with AI agents...',
          timestamp: new Date().toISOString(),
        });
        
        // Construct APB build request with enhanced tech stack
        const buildRequest: APBBuildRequest = {
          projectId: data.projectId,
          goal: data.description,
          techStack: this.inferTechStack(data.type, data.techStack),
          constraints: {
            maxBuildTimeMinutes: 30,
            qualityThreshold: 0.85,
            securityLevel: 'standard',
          },
        };

        console.log(`[WebSocket] ✅ Calling apbService.startBuild()`, {
          projectId: data.projectId,
          goal: buildRequest.goal.substring(0, 50),
          techStack: buildRequest.techStack,
        });
        
        // ✅ CALL REAL APB ORCHESTRATOR (not simulation!)
        // This triggers:
        // 1. APB Orchestrator 6-phase build process
        // 2. Multi-agent AI code generation (Strategist, Developer, QA, etc.)
        // 3. Files stored in PostgreSQL database via Prisma
        // 4. Progress events published to Redis "apb-events" channel
        // 5. Redis subscriber in server.ts broadcasts to WebSocket rooms
        const sessionId = await apbService.startBuild(buildRequest);

        console.log(`[WebSocket] ✅ APB build started successfully`, {
          projectId: data.projectId,
          sessionId,
        });

        // Send confirmation with session ID
        socket.emit('apb:build:started', {
          projectId: data.projectId,
          sessionId,
          message: 'APB Orchestrator started. Watch for progress updates...',
          timestamp: new Date().toISOString(),
        });

        // Note: Progress updates will come from Redis subscriber in server.ts
        // which broadcasts to the project room this socket just joined
        
      } catch (error: any) {
        console.error(`[WebSocket] ❌ APB build error`, {
          projectId: data.projectId,
          error: error.message,
          stack: error.stack,
        });
        
        socket.emit('apb:build:error', {
          projectId: data.projectId,
          message: 'Failed to start APB build',
          error: error.message,
          timestamp: new Date().toISOString(),
        });
      }
    });
    
    /**
     * Handle APB build cancellation
     */
    socket.on('apb:build:cancel', async (data: { projectId: string }) => {
      try {
        console.log(`[WebSocket] APB build cancellation requested: ${data.projectId}`);
        
        // Call APB service to cancel build
        await apbService.cancelBuild(data.projectId);
        
        socket.emit('apb:build:cancelled', {
          projectId: data.projectId,
          message: 'Build cancelled successfully',
          timestamp: new Date().toISOString(),
        });
        
        // Broadcast to project room
        this.io.to(`project:${data.projectId}`).emit('apb:build:cancelled', {
          projectId: data.projectId,
          message: 'Build cancelled by user',
          timestamp: new Date().toISOString(),
        });
        
      } catch (error: any) {
        console.error(`[WebSocket] Failed to cancel APB build`, {
          projectId: data.projectId,
          error: error.message,
        });
        
        socket.emit('apb:build:error', {
          projectId: data.projectId,
          message: 'Failed to cancel build',
          error: error.message,
          timestamp: new Date().toISOString(),
        });
      }
    });

    /**
     * Handle APB status request
     */
    socket.on('apb:status:request', async (data: { projectId: string }) => {
      try {
        const status = await apbService.getBuildStatus(data.projectId);
        
        socket.emit('apb:status:response', {
          projectId: data.projectId,
          ...status,
          timestamp: new Date().toISOString(),
        });
      } catch (error: any) {
        console.error(`[WebSocket] Failed to get APB status`, {
          projectId: data.projectId,
          error: error.message,
        });
        
        socket.emit('apb:status:error', {
          projectId: data.projectId,
          error: error.message,
          timestamp: new Date().toISOString(),
        });
      }
    });
  }

  /**
   * Infer tech stack based on project type
   * Enhanced to handle any project type dynamically
   */
  private inferTechStack(type: string, providedStack?: string[]): string[] {
    // If tech stack was provided by AI analysis, use it
    if (providedStack && providedStack.length > 0) {
      return providedStack;
    }
    
    // Otherwise, infer from common patterns
    const typeLower = type.toLowerCase();
    
    // Simple templates (backward compatibility)
    if (typeLower.includes('calculator')) {
      return ['HTML', 'CSS', 'JavaScript', 'Vanilla JS'];
    }
    if (typeLower.includes('dashboard')) {
      return ['HTML', 'CSS', 'JavaScript', 'Chart.js', 'REST API'];
    }
    if (typeLower.includes('website') || typeLower.includes('portfolio')) {
      return ['HTML', 'CSS', 'JavaScript', 'Responsive Design'];
    }
    
    // Web applications
    if (typeLower.includes('web app') || typeLower.includes('webapp')) {
      return ['React', 'TypeScript', 'Node.js', 'Express', 'REST API'];
    }
    
    // Mobile apps
    if (typeLower.includes('mobile') || typeLower.includes('ios') || typeLower.includes('android')) {
      return ['React Native', 'TypeScript', 'Expo'];
    }
    
    // Backend/API
    if (typeLower.includes('api') || typeLower.includes('backend') || typeLower.includes('server')) {
      return ['Node.js', 'Express', 'TypeScript', 'PostgreSQL'];
    }
    
    // AI/ML projects
    if (typeLower.includes('ai') || typeLower.includes('ml') || typeLower.includes('chatbot')) {
      return ['Python', 'FastAPI', 'LangChain', 'OpenAI API'];
    }
    
    // E-commerce
    if (typeLower.includes('e-commerce') || typeLower.includes('shop') || typeLower.includes('store')) {
      return ['React', 'TypeScript', 'Node.js', 'Stripe', 'PostgreSQL'];
    }
    
    // Default: Modern web stack
    return ['React', 'TypeScript', 'Node.js', 'REST API'];
  }
  
  /**
   * Generate project files based on type
   */
  private generateProjectFiles(type: string, description: string): any[] {
    const files: any[] = [];
    
    switch (type) {
      case 'calculator':
        files.push(
          {
            path: 'index.html',
            content: this.getCalculatorHTML(),
            type: 'file',
          },
          {
            path: 'style.css',
            content: this.getCalculatorCSS(),
            type: 'file',
          },
          {
            path: 'script.js',
            content: this.getCalculatorJS(),
            type: 'file',
          }
        );
        break;
        
      case 'dashboard':
        files.push(
          {
            path: 'index.html',
            content: this.getDashboardHTML(),
            type: 'file',
          },
          {
            path: 'style.css',
            content: this.getDashboardCSS(),
            type: 'file',
          },
          {
            path: 'dashboard.js',
            content: this.getDashboardJS(),
            type: 'file',
          }
        );
        break;
        
      case 'website':
        files.push(
          {
            path: 'index.html',
            content: this.getWebsiteHTML(description),
            type: 'file',
          },
          {
            path: 'style.css',
            content: this.getWebsiteCSS(),
            type: 'file',
          },
          {
            path: 'script.js',
            content: this.getWebsiteJS(),
            type: 'file',
          }
        );
        break;
        
      default:
        files.push(
          {
            path: 'index.html',
            content: '<h1>Project Created!</h1><p>Your custom project is ready.</p>',
            type: 'file',
          }
        );
    }
    
    return files;
  }
  
  /**
   * Template generators for different project types
   */
  private getCalculatorHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Calculator</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="calculator">
        <div class="display" id="display">0</div>
        <div class="buttons">
            <button class="btn clear" onclick="clearDisplay()">C</button>
            <button class="btn operator" onclick="appendOperator('/')">/</button>
            <button class="btn operator" onclick="appendOperator('*')">*</button>
            <button class="btn operator" onclick="deleteDigit()">⌫</button>
            
            <button class="btn number" onclick="appendNumber('7')">7</button>
            <button class="btn number" onclick="appendNumber('8')">8</button>
            <button class="btn number" onclick="appendNumber('9')">9</button>
            <button class="btn operator" onclick="appendOperator('-')">-</button>
            
            <button class="btn number" onclick="appendNumber('4')">4</button>
            <button class="btn number" onclick="appendNumber('5')">5</button>
            <button class="btn number" onclick="appendNumber('6')">6</button>
            <button class="btn operator" onclick="appendOperator('+')">+</button>
            
            <button class="btn number" onclick="appendNumber('1')">1</button>
            <button class="btn number" onclick="appendNumber('2')">2</button>
            <button class="btn number" onclick="appendNumber('3')">3</button>
            <button class="btn equals" onclick="calculate()">=</button>
            
            <button class="btn number zero" onclick="appendNumber('0')">0</button>
            <button class="btn number" onclick="appendNumber('.')">.</button>
        </div>
    </div>
    <script src="script.js"></script>
</body>
</html>`;
  }
  
  private getCalculatorCSS(): string {
    return `* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    display: flex;
    justify-content: center;
    align-items: center;
    min-height: 100vh;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
}

.calculator {
    background: #fff;
    border-radius: 20px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
    padding: 20px;
    width: 320px;
}

.display {
    background: #f0f0f0;
    border-radius: 10px;
    padding: 20px;
    text-align: right;
    font-size: 2rem;
    margin-bottom: 20px;
    min-height: 60px;
    word-wrap: break-word;
    color: #333;
}

.buttons {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 10px;
}

.btn {
    border: none;
    border-radius: 10px;
    padding: 20px;
    font-size: 1.2rem;
    cursor: pointer;
    transition: all 0.3s ease;
    font-weight: 600;
}

.btn:hover {
    transform: scale(1.05);
}

.btn:active {
    transform: scale(0.95);
}

.btn.number {
    background: #f0f0f0;
    color: #333;
}

.btn.number:hover {
    background: #e0e0e0;
}

.btn.operator {
    background: #667eea;
    color: white;
}

.btn.operator:hover {
    background: #5568d3;
}

.btn.clear {
    background: #ff6b6b;
    color: white;
}

.btn.clear:hover {
    background: #ff5252;
}

.btn.equals {
    background: #51cf66;
    color: white;
    grid-row: span 2;
}

.btn.equals:hover {
    background: #40c057;
}

.btn.zero {
    grid-column: span 2;
}`;
  }
  
  private getCalculatorJS(): string {
    return `let currentInput = '0';
let previousInput = '';
let operation = null;

function updateDisplay() {
    document.getElementById('display').textContent = currentInput;
}

function appendNumber(num) {
    if (currentInput === '0' && num !== '.') {
        currentInput = num;
    } else if (num === '.' && currentInput.includes('.')) {
        return;
    } else {
        currentInput += num;
    }
    updateDisplay();
}

function appendOperator(op) {
    if (operation !== null) {
        calculate();
    }
    previousInput = currentInput;
    currentInput = '0';
    operation = op;
}

function calculate() {
    let result;
    const prev = parseFloat(previousInput);
    const current = parseFloat(currentInput);
    
    if (isNaN(prev) || isNaN(current)) return;
    
    switch (operation) {
        case '+':
            result = prev + current;
            break;
        case '-':
            result = prev - current;
            break;
        case '*':
            result = prev * current;
            break;
        case '/':
            if (current === 0) {
                alert('Cannot divide by zero!');
                clearDisplay();
                return;
            }
            result = prev / current;
            break;
        default:
            return;
    }
    
    currentInput = result.toString();
    operation = null;
    previousInput = '';
    updateDisplay();
}

function clearDisplay() {
    currentInput = '0';
    previousInput = '';
    operation = null;
    updateDisplay();
}

function deleteDigit() {
    if (currentInput.length > 1) {
        currentInput = currentInput.slice(0, -1);
    } else {
        currentInput = '0';
    }
    updateDisplay();
}

updateDisplay();`;
  }
  
  private getDashboardHTML(): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Social Media Dashboard</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="dashboard">
        <header>
            <h1>Social Media Dashboard</h1>
            <p class="subtitle">Track your social media performance</p>
        </header>
        
        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-icon">📱</div>
                <div class="stat-info">
                    <h3>Total Followers</h3>
                    <p class="stat-value" id="followers">12,458</p>
                    <span class="stat-change positive">+128 today</span>
                </div>
            </div>
            
            <div class="stat-card">
                <div class="stat-icon">❤️</div>
                <div class="stat-info">
                    <h3>Engagement Rate</h3>
                    <p class="stat-value" id="engagement">4.2%</p>
                    <span class="stat-change positive">+0.3%</span>
                </div>
            </div>
            
            <div class="stat-card">
                <div class="stat-icon">📊</div>
                <div class="stat-info">
                    <h3>Total Posts</h3>
                    <p class="stat-value" id="posts">342</p>
                    <span class="stat-change neutral">12 this week</span>
                </div>
            </div>
            
            <div class="stat-card">
                <div class="stat-icon">👁️</div>
                <div class="stat-info">
                    <h3>Total Reach</h3>
                    <p class="stat-value" id="reach">45.2K</p>
                    <span class="stat-change positive">+2.1K</span>
                </div>
            </div>
        </div>
        
        <div class="recent-posts">
            <h2>Recent Posts</h2>
            <div class="posts-list" id="postsList">
                <!-- Posts will be inserted here by JavaScript -->
            </div>
        </div>
    </div>
    
    <script src="dashboard.js"></script>
</body>
</html>`;
  }
  
  private getDashboardCSS(): string {
    return `* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    background: #f5f7fa;
    color: #333;
}

.dashboard {
    max-width: 1200px;
    margin: 0 auto;
    padding: 20px;
}

header {
    text-align: center;
    margin-bottom: 40px;
}

header h1 {
    font-size: 2.5rem;
    color: #2d3748;
    margin-bottom: 10px;
}

.subtitle {
    color: #718096;
    font-size: 1.1rem;
}

.stats-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
    gap: 20px;
    margin-bottom: 40px;
}

.stat-card {
    background: white;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.07);
    display: flex;
    align-items: center;
    gap: 16px;
    transition: transform 0.3s ease;
}

.stat-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 10px 20px rgba(0, 0, 0, 0.1);
}

.stat-icon {
    font-size: 3rem;
}

.stat-info h3 {
    font-size: 0.9rem;
    color: #718096;
    margin-bottom: 8px;
}

.stat-value {
    font-size: 2rem;
    font-weight: bold;
    color: #2d3748;
    margin-bottom: 4px;
}

.stat-change {
    font-size: 0.85rem;
    padding: 4px 8px;
    border-radius: 4px;
}

.stat-change.positive {
    color: #38a169;
    background: #f0fff4;
}

.stat-change.negative {
    color: #e53e3e;
    background: #fff5f5;
}

.stat-change.neutral {
    color: #718096;
    background: #f7fafc;
}

.recent-posts {
    background: white;
    border-radius: 12px;
    padding: 24px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.07);
}

.recent-posts h2 {
    margin-bottom: 20px;
    color: #2d3748;
}

.posts-list {
    display: grid;
    gap: 16px;
}

.post-item {
    padding: 16px;
    background: #f7fafc;
    border-radius: 8px;
    border-left: 4px solid #667eea;
}

.post-item h4 {
    color: #2d3748;
    margin-bottom: 8px;
}

.post-item p {
    color: #718096;
    font-size: 0.9rem;
}

.post-stats {
    display: flex;
    gap: 20px;
    margin-top: 12px;
    font-size: 0.85rem;
    color: #a0aec0;
}`;
  }
  
  private getDashboardJS(): string {
    return `// Sample posts data
const posts = [
    {
        title: "New Feature Launch",
        content: "We're excited to announce our latest feature update!",
        likes: 245,
        comments: 32,
        shares: 18,
        date: "2 hours ago"
    },
    {
        title: "Behind the Scenes",
        content: "A peek into our creative process and team culture.",
        likes: 189,
        comments: 24,
        shares: 12,
        date: "5 hours ago"
    },
    {
        title: "Customer Success Story",
        content: "How our client achieved 300% growth using our platform.",
        likes: 412,
        comments: 56,
        shares: 45,
        date: "1 day ago"
    }
];

// Render posts
function renderPosts() {
    const postsList = document.getElementById('postsList');
    
    posts.forEach(post => {
        const postElement = document.createElement('div');
        postElement.className = 'post-item';
        postElement.innerHTML = \`
            <h4>\${post.title}</h4>
            <p>\${post.content}</p>
            <div class="post-stats">
                <span>❤️ \${post.likes}</span>
                <span>💬 \${post.comments}</span>
                <span>🔄 \${post.shares}</span>
                <span>🕒 \${post.date}</span>
            </div>
        \`;
        postsList.appendChild(postElement);
    });
}

// Animate numbers on page load
function animateValue(id, start, end, duration) {
    const element = document.getElementById(id);
    const range = end - start;
    const increment = range / (duration / 16);
    let current = start;
    
    const timer = setInterval(() => {
        current += increment;
        if (current >= end) {
            current = end;
            clearInterval(timer);
        }
        
        if (id === 'engagement') {
            element.textContent = current.toFixed(1) + '%';
        } else if (id === 'reach') {
            element.textContent = (current / 1000).toFixed(1) + 'K';
        } else {
            element.textContent = Math.floor(current).toLocaleString();
        }
    }, 16);
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    renderPosts();
    
    // Animate stats
    animateValue('followers', 0, 12458, 1000);
    animateValue('engagement', 0, 4.2, 1000);
    animateValue('posts', 0, 342, 1000);
    animateValue('reach', 0, 45200, 1000);
});`;
  }
  
  private getWebsiteHTML(description: string): string {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Personal Website</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <nav>
        <div class="nav-container">
            <h1 class="logo">Your Name</h1>
            <ul class="nav-menu">
                <li><a href="#home">Home</a></li>
                <li><a href="#about">About</a></li>
                <li><a href="#projects">Projects</a></li>
                <li><a href="#contact">Contact</a></li>
            </ul>
        </div>
    </nav>
    
    <section id="home" class="hero">
        <div class="hero-content">
            <h2>Web Developer</h2>
            <p>Building amazing web experiences</p>
            <button class="cta-button">View My Work</button>
        </div>
    </section>
    
    <section id="about" class="section">
        <div class="container">
            <h2>About Me</h2>
            <p>${description || 'Passionate web developer with expertise in modern technologies.'}</p>
        </div>
    </section>
    
    <section id="projects" class="section">
        <div class="container">
            <h2>My Projects</h2>
            <div class="projects-grid">
                <div class="project-card">
                    <h3>Project 1</h3>
                    <p>Description of project 1</p>
                </div>
                <div class="project-card">
                    <h3>Project 2</h3>
                    <p>Description of project 2</p>
                </div>
                <div class="project-card">
                    <h3>Project 3</h3>
                    <p>Description of project 3</p>
                </div>
            </div>
        </div>
    </section>
    
    <section id="contact" class="section">
        <div class="container">
            <h2>Get In Touch</h2>
            <form id="contactForm">
                <input type="text" placeholder="Your Name" required>
                <input type="email" placeholder="Your Email" required>
                <textarea placeholder="Your Message" rows="5" required></textarea>
                <button type="submit">Send Message</button>
            </form>
        </div>
    </section>
    
    <footer>
        <p>&copy; 2024 Your Name. All rights reserved.</p>
    </footer>
    
    <script src="script.js"></script>
</body>
</html>`;
  }
  
  private getWebsiteCSS(): string {
    return `* {
    margin: 0;
    padding: 0;
    box-sizing: border-box;
}

body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    line-height: 1.6;
    color: #333;
}

nav {
    background: #2d3748;
    padding: 1rem 0;
    position: fixed;
    width: 100%;
    top: 0;
    z-index: 1000;
}

.nav-container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 20px;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.logo {
    color: white;
    font-size: 1.5rem;
}

.nav-menu {
    list-style: none;
    display: flex;
    gap: 2rem;
}

.nav-menu a {
    color: white;
    text-decoration: none;
    transition: color 0.3s;
}

.nav-menu a:hover {
    color: #667eea;
}

.hero {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    text-align: center;
    padding-top: 60px;
}

.hero-content h2 {
    font-size: 3rem;
    margin-bottom: 1rem;
}

.hero-content p {
    font-size: 1.5rem;
    margin-bottom: 2rem;
}

.cta-button {
    background: white;
    color: #667eea;
    padding: 1rem 2rem;
    border: none;
    border-radius: 50px;
    font-size: 1.1rem;
    cursor: pointer;
    transition: transform 0.3s;
}

.cta-button:hover {
    transform: scale(1.05);
}

.section {
    padding: 4rem 0;
}

.container {
    max-width: 1200px;
    margin: 0 auto;
    padding: 0 20px;
}

h2 {
    text-align: center;
    font-size: 2.5rem;
    margin-bottom: 2rem;
    color: #2d3748;
}

.projects-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 2rem;
    margin-top: 2rem;
}

.project-card {
    background: white;
    padding: 2rem;
    border-radius: 10px;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
    transition: transform 0.3s;
}

.project-card:hover {
    transform: translateY(-5px);
}

form {
    max-width: 600px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

input, textarea {
    padding: 1rem;
    border: 1px solid #ddd;
    border-radius: 5px;
    font-size: 1rem;
}

button[type="submit"] {
    background: #667eea;
    color: white;
    padding: 1rem 2rem;
    border: none;
    border-radius: 5px;
    font-size: 1.1rem;
    cursor: pointer;
    transition: background 0.3s;
}

button[type="submit"]:hover {
    background: #5568d3;
}

footer {
    background: #2d3748;
    color: white;
    text-align: center;
    padding: 2rem 0;
}`;
  }
  
  private getWebsiteJS(): string {
    return `// Smooth scrolling
document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        if (target) {
            target.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }
    });
});

// Form submission
document.getElementById('contactForm').addEventListener('submit', function(e) {
    e.preventDefault();
    alert('Thank you for your message! (This is a demo)');
    this.reset();
});

// Add scroll effect to nav
window.addEventListener('scroll', function() {
    const nav = document.querySelector('nav');
    if (window.scrollY > 100) {
        nav.style.boxShadow = '0 2px 10px rgba(0,0,0,0.1)';
    } else {
        nav.style.boxShadow = 'none';
    }
});`;
  }

  /**
   * Setup File operation event handlers
   */
  private setupFileHandlers(socket: Socket): void {
    /**
     * File change notification
     * Broadcasts file changes to all connected clients
     */
    socket.on('file:changed', (data: {
      projectId: string;
      filePath: string;
      changeType: 'created' | 'updated' | 'deleted';
      userId?: string;
    }) => {
      // Broadcast to all other clients in the same project
      socket.broadcast.emit('file:changed', {
        ...data,
        timestamp: new Date().toISOString(),
        sourceSocketId: socket.id,
      });
    });

    /**
     * File content request
     */
    socket.on('file:get', async (data: {
      projectId: string;
      filePath: string;
    }) => {
      try {
        // TODO: Implement file reading logic
        socket.emit('file:content', {
          projectId: data.projectId,
          filePath: data.filePath,
          content: '// File content will be loaded here',
          timestamp: new Date().toISOString(),
        });
      } catch (error: any) {
        socket.emit('file:error', {
          message: 'Failed to read file',
          error: error.message,
          filePath: data.filePath,
        });
      }
    });
  }

  /**
   * Setup Project operation event handlers
   */
  private setupProjectHandlers(socket: Socket): void {
    /**
     * Join project room for collaborative features
     */
    socket.on('project:join', (data: { projectId: string; userId?: string }) => {
      const roomName = `project:${data.projectId}`;
      socket.join(roomName);

      console.log(`[WebSocket] Client ${socket.id} joined project ${data.projectId}`);

      // Notify others in the room
      socket.to(roomName).emit('project:user:joined', {
        userId: data.userId,
        socketId: socket.id,
        timestamp: new Date().toISOString(),
      });

      // Send confirmation
      socket.emit('project:joined', {
        projectId: data.projectId,
        roomName,
        timestamp: new Date().toISOString(),
      });
    });

    /**
     * Leave project room
     */
    socket.on('project:leave', (data: { projectId: string; userId?: string }) => {
      const roomName = `project:${data.projectId}`;
      socket.leave(roomName);

      console.log(`[WebSocket] Client ${socket.id} left project ${data.projectId}`);

      // Notify others in the room
      socket.to(roomName).emit('project:user:left', {
        userId: data.userId,
        socketId: socket.id,
        timestamp: new Date().toISOString(),
      });
    });

    /**
     * Project update notification
     */
    socket.on('project:update', (data: {
      projectId: string;
      updateType: string;
      payload: any;
    }) => {
      const roomName = `project:${data.projectId}`;

      // Broadcast to all clients in the project room
      socket.to(roomName).emit('project:updated', {
        ...data,
        timestamp: new Date().toISOString(),
        sourceSocketId: socket.id,
      });
    });
  }

  /**
   * Broadcast message to all connected clients
   */
  public broadcast(event: string, data: any): void {
    this.io.emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Send message to specific client
   */
  public sendToClient(socketId: string, event: string, data: any): void {
    const socket = this.connectedClients.get(socketId);
    if (socket) {
      socket.emit(event, {
        ...data,
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * Send message to all clients in a project room
   */
  public sendToProject(projectId: string, event: string, data: any): void {
    const roomName = `project:${projectId}`;
    this.io.to(roomName).emit(event, {
      ...data,
      timestamp: new Date().toISOString(),
    });
  }

  /**
   * Setup Collaboration event handlers
   * 
   * Handles real-time collaborative editing events:
   * - User join/leave project rooms
   * - Cursor position synchronization
   * - Text selection synchronization
   * - Text change broadcasting
   */
  private setupCollaborationHandlers(socket: Socket): void {
    /**
     * Join project collaboration room
     * 
     * Event: 'collaboration:join'
     * Payload: { projectId, userId, username, email }
     * Response: 'collaboration:users' with current users list
     * Broadcast: 'collaboration:user-joined' to other users
     */
    socket.on('collaboration:join', async (data: JoinCollaborationPayload) => {
      try {
        const { projectId, userId, username, email } = data;
        
        console.log(`[WebSocket] User ${username} (${userId}) joining collaboration for project ${projectId}`);
        
        // Join Socket.io room
        await socket.join(`project:${projectId}:collab`);
        
        // Add user to collaboration service
        const user = await collaborationService.joinRoom(
          projectId,
          userId,
          socket.id,
          username,
          email
        );
        
        // Notify other users in the room
        socket.to(`project:${projectId}:collab`).emit('collaboration:user-joined', { user });
        
        // Send current users list to the new user
        const users = collaborationService.getRoomUsers(projectId);
        socket.emit('collaboration:users', { users });
        
        console.log(`[WebSocket] User ${username} successfully joined collaboration for project ${projectId}`);
      } catch (error) {
        console.error('[WebSocket] Error joining collaboration:', error);
        socket.emit('collaboration:error', {
          message: 'Failed to join collaboration',
          code: 'JOIN_ERROR',
        });
      }
    });

    /**
     * Leave project collaboration room
     * 
     * Event: 'collaboration:leave'
     * Payload: { projectId, userId }
     * Broadcast: 'collaboration:user-left' to other users
     */
    socket.on('collaboration:leave', async (data: LeaveCollaborationPayload) => {
      try {
        const { projectId, userId } = data;
        
        console.log(`[WebSocket] User ${userId} leaving collaboration for project ${projectId}`);
        
        // Remove from collaboration service
        await collaborationService.leaveRoom(projectId, userId, socket.id);
        
        // Leave Socket.io room
        await socket.leave(`project:${projectId}:collab`);
        
        // Notify other users
        socket.to(`project:${projectId}:collab`).emit('collaboration:user-left', { userId });
        
        console.log(`[WebSocket] User ${userId} successfully left collaboration for project ${projectId}`);
      } catch (error) {
        console.error('[WebSocket] Error leaving collaboration:', error);
        socket.emit('collaboration:error', {
          message: 'Failed to leave collaboration',
          code: 'LEAVE_ERROR',
        });
      }
    });

    /**
     * Cursor position update
     * 
     * Event: 'collaboration:cursor'
     * Payload: { projectId, userId, cursor: { line, column }, file }
     * Broadcast: Same event to other users in the room
     */
    socket.on('collaboration:cursor', (data: CursorUpdatePayload) => {
      try {
        const { projectId, userId, cursor, file } = data;
        
        // Update in collaboration service
        collaborationService.updateUserCursor(userId, cursor, file);
        
        // Broadcast to other users (client-side throttling already applied)
        socket.to(`project:${projectId}:collab`).emit('collaboration:cursor', {
          userId,
          cursor,
          file,
        });
      } catch (error) {
        console.error('[WebSocket] Error updating cursor:', error);
      }
    });

    /**
     * Selection update
     * 
     * Event: 'collaboration:selection'
     * Payload: { projectId, userId, selection: { start, end }, file }
     * Broadcast: Same event to other users in the room
     */
    socket.on('collaboration:selection', (data: SelectionUpdatePayload) => {
      try {
        const { projectId, userId, selection, file } = data;
        
        // Update in collaboration service
        collaborationService.updateUserSelection(userId, selection, file);
        
        // Broadcast to other users
        socket.to(`project:${projectId}:collab`).emit('collaboration:selection', {
          userId,
          selection,
          file,
        });
      } catch (error) {
        console.error('[WebSocket] Error updating selection:', error);
      }
    });

    /**
     * Text change (collaborative editing with OT)
     * 
     * Event: 'collaboration:change'
     * Payload: { projectId, change: TextChange }
     * 
     * Flow:
     * 1. Receive operation from client with version number
     * 2. Transform operation if client version != server version
     * 3. Apply operation and increment server version
     * 4. Broadcast transformed operation to other clients
     * 5. Send acknowledgment to original client
     */
    socket.on('collaboration:change', (data: TextChangePayload) => {
      try {
        const { projectId, change } = data;
        
        console.log(`[WebSocket] Text change from user ${change.userId} in file ${change.fileId}, version ${change.version}`);
        
        // Get current server version
        const serverVersion = collaborationService.getDocumentVersion(change.fileId);
        console.log(`[WebSocket] Server version: ${serverVersion}, Client version: ${change.version}`);
        
        // Transform operation if needed (OT conflict resolution)
        let transformedChange = change;
        if (change.version < serverVersion) {
          console.log(`[WebSocket] ⚠️  Client behind server - transforming operation`);
          transformedChange = collaborationService.transformOperation(change, change.version);
        }
        
        // Increment server version
        const newVersion = collaborationService.incrementDocumentVersion(change.fileId);
        transformedChange = {
          ...transformedChange,
          version: newVersion,
        };
        
        // Broadcast transformed operation to other users
        socket.to(`project:${projectId}:collab`).emit('collaboration:change', transformedChange);
        
        // Send acknowledgment to original client
        if (change.operationId) {
          socket.emit('collaboration:change-ack', {
            operationId: change.operationId,
            version: newVersion,
          });
          console.log(`[WebSocket] ✅ Acknowledged operation ${change.operationId} at version ${newVersion}`);
        }
        
      } catch (error) {
        console.error('[WebSocket] Error processing text change:', error);
        socket.emit('collaboration:error', {
          message: 'Failed to process text change',
          code: 'CHANGE_ERROR',
        });
      }
    });

    /**
     * Request users list
     * 
     * Event: 'collaboration:get-users'
     * Payload: { projectId }
     * Response: 'collaboration:users' with current users list
     */
    socket.on('collaboration:get-users', (data: GetUsersPayload) => {
      try {
        const { projectId } = data;
        
        const users = collaborationService.getRoomUsers(projectId);
        socket.emit('collaboration:users', { users });
      } catch (error) {
        console.error('[WebSocket] Error getting users:', error);
        socket.emit('collaboration:error', {
          message: 'Failed to get users list',
          code: 'GET_USERS_ERROR',
        });
      }
    });

    console.log(`[WebSocket] Collaboration handlers set up for socket ${socket.id}`);
  }

  /**
   * Get number of connected clients
   */
  public getConnectedClientsCount(): number {
    return this.connectedClients.size;
  }

  /**
   * Get all connected client IDs
   */
  public getConnectedClientIds(): string[] {
    return Array.from(this.connectedClients.keys());
  }

  /**
   * Get the Socket.IO server instance (for broadcasting)
   */
  public getIO(): Server {
    return this.io;
  }

  /**
   * Close WebSocket server
   */
  public async close(): Promise<void> {
    console.log('[WebSocket] Closing server...');
    
    // Close APB service connections
    try {
      await apbService.close();
      console.log('[WebSocket] APB service closed');
    } catch (error) {
      console.error('[WebSocket] Error closing APB service:', error);
    }
    
    await this.io.close();
    this.connectedClients.clear();
    console.log('[WebSocket] Server closed');
  }
}
