import { Request, Response } from "express";
import { logger } from "@axiom/shared-layer";
import { AutonomousDebugger } from "../../../debugging/autonomousDebugger";

const autonomousDebugger = new AutonomousDebugger();

export async function analyzeError(req: Request, res: Response) {
  try {
    const { errorMessage, errorStack, context, projectId } = req.body;
    
    if (!errorMessage && !errorStack) {
      return res.status(400).json({
        success: false,
        error: "Error message or stack is required",
      });
    }
    
    logger.info("Analyzing error", { projectId });
    
    const error = new Error(errorMessage || 'Unknown error');
    if (errorStack) {
      error.stack = errorStack;
    }
    
    const analysis = await autonomousDebugger.analyzeAndFix(error, JSON.stringify(context || {}));
    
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

