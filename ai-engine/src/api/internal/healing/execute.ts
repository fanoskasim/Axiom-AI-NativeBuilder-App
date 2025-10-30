import { Request, Response } from "express";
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

