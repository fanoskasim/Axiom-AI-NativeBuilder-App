#!/bin/bash

echo "🚀 Creating all missing AI Engine files..."
echo ""

# Track progress
TOTAL_FILES=0
CREATED_FILES=0

# Function to create file with content
create_file() {
    local filepath="$1"
    local content="$2"
    
    TOTAL_FILES=$((TOTAL_FILES + 1))
    
    # Create directory if it doesn't exist
    mkdir -p "$(dirname "$filepath")"
    
    # Create file
    echo "$content" > "$filepath"
    
    if [ $? -eq 0 ]; then
        CREATED_FILES=$((CREATED_FILES + 1))
        echo "✅ Created: $filepath"
    else
        echo "❌ Failed: $filepath"
    fi
}

echo "📁 Creating config files..."

# Config: env.ts
create_file "src/config/env.ts" 'import { logger } from "@axiom/shared-layer";
import * as dotenv from "dotenv";

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "3001", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  
  // AI Provider
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  embeddingModel: process.env.EMBEDDING_MODEL || "embedding-001",
  embeddingDimensions: parseInt(process.env.EMBEDDING_DIMENSIONS || "768", 10),
  
  // Redis
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  
  // Backend Integration
  backendUrl: process.env.BACKEND_URL || "http://localhost:3000",
  
  // Logging
  logLevel: process.env.LOG_LEVEL || "info",
  
  // APB Configuration
  apbMaxRetries: parseInt(process.env.APB_MAX_RETRIES || "3", 10),
  apbTimeout: parseInt(process.env.APB_TIMEOUT || "300000", 10), // 5 minutes
  
  // Agent Configuration
  agentTimeout: parseInt(process.env.AGENT_TIMEOUT || "60000", 10), // 1 minute
  maxConcurrentAgents: parseInt(process.env.MAX_CONCURRENT_AGENTS || "5", 10),
};

// Validate required configuration
export function validateConfig() {
  const requiredEnvVars = ["GEMINI_API_KEY"];
  const missing = requiredEnvVars.filter((envVar) => !process.env[envVar]);
  
  if (missing.length > 0) {
    logger.error("Missing required environment variables", { missing });
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  
  logger.info("Configuration loaded", {
    nodeEnv: config.nodeEnv,
    port: config.port,
    backendUrl: config.backendUrl,
  });
}
'

echo ""
echo "📁 Creating API internal endpoints..."

# API: agents/execute.ts
create_file "src/api/internal/agents/execute.ts" 'import { Request, Response } from "express";
import { logger, AgentExecutionRequestSchema } from "@axiom/shared-layer";
import { AgentRegistry } from "../../../orchestrator/agentRegistry";

const agentRegistry = new AgentRegistry();

export async function executeAgent(req: Request, res: Response) {
  try {
    const validated = AgentExecutionRequestSchema.parse(req.body);
    
    logger.info("Executing agent", {
      agentType: validated.agentType,
      projectId: validated.projectId,
    });
    
    const agent = agentRegistry.getAgent(validated.agentType);
    if (!agent) {
      return res.status(404).json({
        success: false,
        error: "Agent not found",
        agentType: validated.agentType,
      });
    }
    
    const result = await agent.execute({
      prompt: validated.prompt,
      context: validated.context || {},
      projectId: validated.projectId,
    });
    
    logger.info("Agent execution completed", {
      agentType: validated.agentType,
      success: true,
    });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error("Agent execution failed", {
      error: error.message,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

# API: apb/start.ts
create_file "src/api/internal/apb/start.ts" 'import { Request, Response } from "express";
import { logger, APBRequestSchema } from "@axiom/shared-layer";
import { APBOrchestrator } from "../../../apb/APBOrchestrator";

const apbOrchestrator = new APBOrchestrator();

export async function startAPB(req: Request, res: Response) {
  try {
    const validated = APBRequestSchema.parse(req.body);
    
    logger.info("Starting APB session", {
      projectName: validated.projectName,
      userId: validated.userId,
    });
    
    const sessionId = await apbOrchestrator.startProject(validated);
    
    res.json({
      success: true,
      data: {
        sessionId,
        status: "INITIALIZING",
        message: "APB project build started",
      },
    });
  } catch (error: any) {
    logger.error("APB start failed", {
      error: error.message,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

# API: apb/status.ts
create_file "src/api/internal/apb/status.ts" 'import { Request, Response } from "express";
import { logger } from "@axiom/shared-layer";
import { APBOrchestrator } from "../../../apb/APBOrchestrator";

const apbOrchestrator = new APBOrchestrator();

export async function getAPBStatus(req: Request, res: Response) {
  try {
    const { sessionId } = req.params;
    
    if (!sessionId) {
      return res.status(400).json({
        success: false,
        error: "Session ID is required",
      });
    }
    
    const status = await apbOrchestrator.getStatus(sessionId);
    
    if (!status) {
      return res.status(404).json({
        success: false,
        error: "APB session not found",
      });
    }
    
    res.json({
      success: true,
      data: status,
    });
  } catch (error: any) {
    logger.error("Get APB status failed", {
      error: error.message,
      sessionId: req.params.sessionId,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

# API: council/session.ts
create_file "src/api/internal/council/session.ts" 'import { Request, Response } from "express";
import { logger, CouncilDebateRequestSchema } from "@axiom/shared-layer";
import { CouncilOrchestrator } from "../../../orchestrator/councilOrchestrator";

const councilOrchestrator = new CouncilOrchestrator();

export async function startCouncilSession(req: Request, res: Response) {
  try {
    const validated = CouncilDebateRequestSchema.parse(req.body);
    
    logger.info("Starting council session", {
      topic: validated.topic,
      participatingAgents: validated.participatingAgents,
    });
    
    const result = await councilOrchestrator.conductDebate(validated);
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error("Council session failed", {
      error: error.message,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

# API: debugging/analyze.ts
create_file "src/api/internal/debugging/analyze.ts" 'import { Request, Response } from "express";
import { logger } from "@axiom/shared-layer";
import { AutonomousDebugger } from "../../../debugging/autonomousDebugger";

const autonomousDebugger = new AutonomousDebugger();

export async function analyzeError(req: Request, res: Response) {
  try {
    const { errorStack, context, projectId } = req.body;
    
    if (!errorStack) {
      return res.status(400).json({
        success: false,
        error: "Error stack is required",
      });
    }
    
    logger.info("Analyzing error", { projectId });
    
    const analysis = await autonomousDebugger.analyzeAndFix({
      errorStack,
      context: context || {},
      projectId,
    });
    
    res.json({
      success: true,
      data: analysis,
    });
  } catch (error: any) {
    logger.error("Error analysis failed", {
      error: error.message,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

# API: healing/execute.ts
create_file "src/api/internal/healing/execute.ts" 'import { Request, Response } from "express";
import { logger } from "@axiom/shared-layer";
import { HealingOrchestrator } from "../../../debugging/healingOrchestrator";

const healingOrchestrator = new HealingOrchestrator();

export async function executeHealing(req: Request, res: Response) {
  try {
    const { projectId, issues, context } = req.body;
    
    if (!projectId || !issues) {
      return res.status(400).json({
        success: false,
        error: "Project ID and issues are required",
      });
    }
    
    logger.info("Executing healing workflow", {
      projectId,
      issueCount: issues.length,
    });
    
    const result = await healingOrchestrator.executeHealing({
      projectId,
      issues,
      context: context || {},
    });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    logger.error("Healing execution failed", {
      error: error.message,
      stack: error.stack,
    });
    
    res.status(500).json({
      success: false,
      error: error.message,
    });
  }
}
'

echo ""
echo "📊 Summary:"
echo "   Total files to create: $TOTAL_FILES"
echo "   Successfully created: $CREATED_FILES"
echo "   Failed: $((TOTAL_FILES - CREATED_FILES))"
echo ""
echo "✅ Batch file creation completed!"
