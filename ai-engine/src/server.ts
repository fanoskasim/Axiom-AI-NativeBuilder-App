import express, { Express } from 'express';
import { logger } from '@axiom/shared-layer';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { APBOrchestrator } from './apb/APBOrchestrator';
import { RedisService } from './services/RedisService';
import { TaskQueue } from './queue/TaskQueue';
import { AgentRegistry } from './registry/AgentRegistry';
import { MemoryService } from './memory/MemoryService';
import { ContextRetrievalService } from './memory/ContextRetrievalService';

dotenv.config();

/**
 * AI Engine Server
 * Main entry point for the AI orchestration service
 */

const PORT = process.env.PORT || 4000;
const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!GEMINI_API_KEY) {
  logger.error('GEMINI_API_KEY is required');
  process.exit(1);
}

const app: Express = express();

// Middleware
app.use(express.json({ limit: '50mb' }));

// Global service instances (initialized in startServer())
let prisma: PrismaClient;
let redisService: RedisService;
let taskQueue: TaskQueue;
let agentRegistry: AgentRegistry;
let memoryService: MemoryService;
let contextRetrievalService: ContextRetrievalService;
let apbOrchestrator: APBOrchestrator;

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'ai-engine',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

// Internal API routes
app.post('/api/internal/apb/build', async (req, res) => {
  try {
    const buildRequest = req.body;

    // Start build asynchronously (don't wait for completion)
    apbOrchestrator.executeBuild(buildRequest).catch((error) => {
      logger.error(error, 'APB build error');
    });

    res.json({
      success: true,
      data: {
        message: 'Build started',
        projectId: buildRequest.projectId,
      },
    });
  } catch (error: any) {
    logger.error(error, 'Failed to start build');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Cancel build
app.post('/api/internal/apb/cancel', async (req, res) => {
  try {
    const { projectId } = req.body;

    // TODO: Implement build cancellation logic
    logger.info({ projectId }, 'Build cancellation requested');

    res.json({
      success: true,
      data: {
        message: 'Build cancelled',
        projectId,
      },
    });
  } catch (error: any) {
    logger.error(error, 'Failed to cancel build');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Agent execution endpoint
app.post('/api/internal/agents/execute', async (req, res) => {
  try {
    const { agentType, prompt, context } = req.body;

    // TODO: Implement agent execution logic
    logger.info({ agentType }, 'Agent execution requested');

    res.json({
      success: true,
      data: {
        message: 'Agent execution started',
        agentType,
      },
    });
  } catch (error: any) {
    logger.error(error, 'Agent execution failed');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Memory API endpoints

// Store memory
app.post('/api/internal/memory/store', async (req, res) => {
  try {
    const { projectId, type, content, metadata } = req.body;

    if (!projectId || !type || !content) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'projectId, type, and content are required',
        },
      });
    }

    const memory = await memoryService.storeMemory({
      projectId,
      type,
      content,
      metadata,
    });

    logger.info({ projectId, type }, 'Memory stored');

    res.json({
      success: true,
      data: memory,
    });
  } catch (error: any) {
    logger.error(error, 'Failed to store memory');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Retrieve memories
app.post('/api/internal/memory/retrieve', async (req, res) => {
  try {
    const { projectId, query, limit, types, similarityThreshold } = req.body;

    if (!projectId || !query) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'projectId and query are required',
        },
      });
    }

    const memories = await memoryService.retrieveRelevantMemories({
      projectId,
      query,
      topK: limit || 10,
      types,
      minSimilarity: similarityThreshold || 0.7,
      recencyWeight: 0.1,  // Added required parameter
    });

    logger.info({ projectId, count: memories.length }, 'Memories retrieved');

    res.json({
      success: true,
      data: memories,
    });
  } catch (error: any) {
    logger.error(error, 'Failed to retrieve memories');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Get memory statistics
app.get('/api/internal/memory/stats/:projectId', async (req, res) => {
  try {
    const { projectId } = req.params;

    if (!projectId) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'projectId is required',
        },
      });
    }

    const stats = await memoryService.getMemoryStats(projectId);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    logger.error(error, 'Failed to get memory stats');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Retrieve enriched context
app.post('/api/internal/memory/context', async (req, res) => {
  try {
    const { projectId, taskDescription, contextTypes, maxMemories, recencyWeight } = req.body;

    if (!projectId || !taskDescription) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'INVALID_REQUEST',
          message: 'projectId and taskDescription are required',
        },
      });
    }

    const context = await contextRetrievalService.getEnrichedContext({
      projectId,
      taskDescription,
      contextTypes,
      maxMemories: maxMemories || 15,
      recencyWeight: recencyWeight || 0.3,
    });

    logger.info({ projectId, memoryCount: context.memories.length }, 'Enriched context retrieved');

    res.json({
      success: true,
      data: context,
    });
  } catch (error: any) {
    logger.error(error, 'Failed to retrieve enriched context');
    res.status(500).json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: error.message,
      },
    });
  }
});

// Start server
async function startServer() {
  try {
    logger.info('🚀 Initializing AI Engine services...');

    // 1. Initialize Prisma client
    logger.info('📦 Connecting to database...');
    prisma = new PrismaClient({
      log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
    });
    await prisma.$connect();
    logger.info('✅ Database connected');

    // 2. Initialize Redis service
    logger.info('📦 Connecting to Redis...');
    redisService = new RedisService(REDIS_URL);
    await redisService.connect();
    logger.info('✅ Redis connected');

    // 3. Initialize Task Queue
    logger.info('📦 Initializing task queue...');
    taskQueue = new TaskQueue({
      redisUrl: REDIS_URL,
      defaultConcurrency: 5,
      defaultRetryAttempts: 3,
      defaultBackoff: {
        type: 'exponential',
        delay: 2000,
      },
    });
    await taskQueue.initialize();
    logger.info('✅ Task queue initialized');

    // 4. Initialize Agent Registry
    logger.info('📦 Initializing agent registry...');
    agentRegistry = new AgentRegistry();  // Changed from getInstance() to new
    logger.info('✅ Agent registry initialized with 8 agent types');

    // 5. Initialize Memory Service
    logger.info('📦 Initializing memory service...');
    memoryService = new MemoryService(prisma, GEMINI_API_KEY || '');
    logger.info('✅ Memory service initialized with Gemini embedding-001');

    // 6. Initialize Context Retrieval Service
    logger.info('📦 Initializing context retrieval service...');
    contextRetrievalService = new ContextRetrievalService(memoryService);
    logger.info('✅ Context retrieval service initialized');

    // 7. Memory services are now available globally
    // Agents will access them when instantiated during task execution
    logger.info('✅ Memory services ready for agent usage');

    // 8. Initialize APB Orchestrator with Memory Service
    logger.info('📦 Initializing APB orchestrator...');
    apbOrchestrator = new APBOrchestrator(
      GEMINI_API_KEY || '',  // Added undefined check
      redisService,
      taskQueue,
      prisma,
      memoryService
    );
    logger.info('✅ APB orchestrator initialized with memory integration');

    // Start HTTP server
    app.listen(PORT, () => {
      logger.info(`✅ AI Engine server listening on port ${PORT}`);
      logger.info(`🤖 All 8 AI Agents ready for orchestration`);
      logger.info(`📊 Health check: http://localhost:${PORT}/health`);
    });
  } catch (error) {
    logger.error(error, '❌ Failed to start AI Engine server');
    process.exit(1);
  }
}

// Graceful shutdown
async function shutdown() {
  logger.info('⏹️  Shutting down gracefully...');
  
  try {
    // Close task queue
    if (taskQueue) {
      logger.info('Closing task queue...');
      await taskQueue.shutdown();  // Changed from close() to shutdown()
    }

    // Disconnect Redis
    if (redisService) {
      logger.info('Disconnecting Redis...');
      await redisService.disconnect();
    }

    // Disconnect Prisma
    if (prisma) {
      logger.info('Disconnecting database...');
      await prisma.$disconnect();
    }

    logger.info('✅ Shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error(error, '❌ Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

// Start the server
startServer();
