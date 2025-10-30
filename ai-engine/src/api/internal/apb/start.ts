import { Request, Response } from "express";
import { logger, APBBuildRequestSchema } from "@axiom/shared-layer";
import { APBOrchestrator } from "../../../apb/APBOrchestrator";

const apbOrchestrator = new APBOrchestrator();

export async function startAPB(req: Request, res: Response) {
  try {
    const validated = APBBuildRequestSchema.parse(req.body);
    
    logger.info("Starting APB session", {
      projectId: validated.projectId,
      goal: validated.goal,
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

