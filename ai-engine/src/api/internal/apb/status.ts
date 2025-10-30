import { Request, Response } from "express";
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

