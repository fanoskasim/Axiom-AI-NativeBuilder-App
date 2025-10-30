import { logger } from "@axiom/shared-layer";
import { Checkpoint, APBPhase } from "../types";

export class CheckpointManager {
  private checkpoints: Map<string, Checkpoint[]> = new Map();
  
  async createCheckpoint(sessionId: string, phase: APBPhase, data: any): Promise<Checkpoint> {
    const checkpoint: Checkpoint = {
      id: crypto.randomUUID(),
      sessionId,
      phase,
      data,
      createdAt: new Date(),
    };
    
    if (!this.checkpoints.has(sessionId)) {
      this.checkpoints.set(sessionId, []);
    }
    
    this.checkpoints.get(sessionId)!.push(checkpoint);
    
    logger.info("Checkpoint created", {
      sessionId,
      phase,
      checkpointId: checkpoint.id,
    });
    
    return checkpoint;
  }
  
  async getCheckpoints(sessionId: string): Promise<Checkpoint[]> {
    return this.checkpoints.get(sessionId) || [];
  }
  
  async getLatestCheckpoint(sessionId: string, phase?: APBPhase): Promise<Checkpoint | null> {
    const checkpoints = this.checkpoints.get(sessionId) || [];
    
    const filtered = phase
      ? checkpoints.filter(c => c.phase === phase)
      : checkpoints;
    
    return filtered[filtered.length - 1] || null;
  }
  
  async restoreFromCheckpoint(checkpointId: string): Promise<Checkpoint | null> {
    for (const [sessionId, checkpoints] of this.checkpoints.entries()) {
      const checkpoint = checkpoints.find(c => c.id === checkpointId);
      if (checkpoint) {
        logger.info("Restoring from checkpoint", {
          sessionId,
          checkpointId,
          phase: checkpoint.phase,
        });
        return checkpoint;
      }
    }
    
    return null;
  }
}
