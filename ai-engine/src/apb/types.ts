import { AgentType } from "@axiom/shared-layer";

export interface APBSession {
  sessionId: string;
  projectName: string;
  userId: string;
  status: APBStatus;
  currentPhase: APBPhase;
  phases: PhaseResult[];
  checkpoints: Checkpoint[];
  createdAt: Date;
  updatedAt: Date;
}

export enum APBStatus {
  INITIALIZING = "INITIALIZING",
  IN_PROGRESS = "IN_PROGRESS",
  COMPLETED = "COMPLETED",
  FAILED = "FAILED",
  HEALING = "HEALING",
}

export enum APBPhase {
  BLUEPRINT = "BLUEPRINT",
  SCAFFOLDING = "SCAFFOLDING",
  IMPLEMENTATION = "IMPLEMENTATION",
  QUALITY = "QUALITY",
  DEPLOYMENT = "DEPLOYMENT",
  HEALING = "HEALING",
}

export interface PhaseResult {
  phase: APBPhase;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "FAILED";
  result?: any;
  error?: string;
  startedAt?: Date;
  completedAt?: Date;
}

export interface Checkpoint {
  id: string;
  sessionId: string;
  phase: APBPhase;
  data: any;
  createdAt: Date;
}

export interface APBRequest {
  projectName: string;
  description?: string;
  requirements?: string[];
  userId: string;
  techStack?: string[];
}
