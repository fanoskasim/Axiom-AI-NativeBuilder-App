import { logger } from "@axiom/shared-layer";
import * as dotenv from "dotenv";

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || "3001", 10),
  nodeEnv: process.env.NODE_ENV || "development",
  
  // AI Provider
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  textModel: process.env.TEXT_MODEL || "gemini-1.5-pro",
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
  
  // Council Configuration
  councilMinAgents: parseInt(process.env.COUNCIL_MIN_AGENTS || "3", 10),
  councilDebateRounds: parseInt(process.env.COUNCIL_DEBATE_ROUNDS || "3", 10),
  councilVotingThreshold: parseFloat(process.env.COUNCIL_VOTING_THRESHOLD || "0.7"), // 70% consensus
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

