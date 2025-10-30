import { logger } from "@axiom/shared-layer";
import { CheckpointManager } from "./checkpointManager";
import { APBPhase } from "../types";

export class RecoveryEngine {
  constructor(private checkpointManager: CheckpointManager) {}
  
  async recoverSession(sessionId: string, fromPhase: APBPhase): Promise<any> {
    logger.info("Starting recovery", { sessionId, fromPhase });
    
    const checkpoint = await this.checkpointManager.getLatestCheckpoint(sessionId, fromPhase);
    
    if (!checkpoint) {
      logger.warn("No checkpoint found for recovery", { sessionId, fromPhase });
      return null;
    }
    
    logger.info("Recovered from checkpoint", {
      sessionId,
      checkpointId: checkpoint.id,
      phase: checkpoint.phase,
    });
    
    return checkpoint.data;
  }
  
  async rollbackToPhase(sessionId: string, targetPhase: APBPhase): Promise<boolean> {
    logger.info("Rolling back to phase", { sessionId, targetPhase });
    
    const checkpoint = await this.checkpointManager.getLatestCheckpoint(sessionId, targetPhase);
    
    if (!checkpoint) {
      logger.error("Cannot rollback: checkpoint not found", { sessionId, targetPhase });
      return false;
    }
    
    await this.checkpointManager.restoreFromCheckpoint(checkpoint.id);
    
    logger.info("Rollback completed", { sessionId, targetPhase });
    return true;
  }
}
