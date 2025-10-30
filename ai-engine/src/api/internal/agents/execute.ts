import { Request, Response } from "express";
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
    
    const context = validated.context || {};
    if (validated.projectId) {
      context.projectId = validated.projectId;
    }
    
    const result = await agent.execute(validated.prompt, context);
    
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

