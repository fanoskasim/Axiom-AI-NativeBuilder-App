import { Request, Response } from "express";
import { logger, CouncilDebateRequestSchema } from "@axiom/shared-layer";
import { CouncilOrchestrator } from "../../../orchestrator/councilOrchestrator";

const councilOrchestrator = new CouncilOrchestrator();

export async function startCouncilSession(req: Request, res: Response) {
  try {
    const validated = CouncilDebateRequestSchema.parse(req.body);
    
    logger.info("Starting council session", {
      topic: validated.topic,
      participants: validated.participants,
    });
    
    const result = await councilOrchestrator.conductDebate(validated.topic, validated.participants);
    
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

