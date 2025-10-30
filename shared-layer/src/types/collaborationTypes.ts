import { z } from 'zod';

// ==========================================
// ZOD SCHEMAS
// ==========================================

export const CursorPositionSchema = z.object({
  line: z.number().int().positive(),
  column: z.number().int().nonnegative(),
});

export const SelectionSchema = z.object({
  start: CursorPositionSchema,
  end: CursorPositionSchema,
});

export const CollaborationUserSchema = z.object({
  userId: z.string().uuid(),
  socketId: z.string(),
  username: z.string().min(1),
  email: z.string().email(),
  color: z.string().regex(/^hsl\(\d+,\s*\d+%,\s*\d+%\)$/),
  cursor: CursorPositionSchema.optional(),
  selection: SelectionSchema.optional(),
  activeFile: z.string().optional(),
  joinedAt: z.date(),
});

export const TextChangeRangeSchema = z.object({
  startLine: z.number(),
  startColumn: z.number(),
  endLine: z.number(),
  endColumn: z.number(),
});

export const TextChangeSchema = z.object({
  userId: z.string().uuid(),
  fileId: z.string(),
  changes: z.array(z.object({
    range: TextChangeRangeSchema,
    text: z.string(),
    rangeOffset: z.number(),
    rangeLength: z.number(),
  })),
  timestamp: z.number(),
  version: z.number(), // REQUIRED for OT conflict resolution
  operationId: z.string().optional(), // Unique ID for tracking acknowledgments
});

// ==========================================
// TYPESCRIPT TYPES
// ==========================================

export type CursorPosition = z.infer<typeof CursorPositionSchema>;
export type Selection = z.infer<typeof SelectionSchema>;
export type CollaborationUser = z.infer<typeof CollaborationUserSchema>;
export type TextChange = z.infer<typeof TextChangeSchema>;
export type TextChangeRange = z.infer<typeof TextChangeRangeSchema>;

export interface CollaborationRoom {
  projectId: string;
  users: Map<string, CollaborationUser>;
  createdAt: Date;
}

// ==========================================
// WEBSOCKET EVENT PAYLOADS
// ==========================================

export interface JoinCollaborationPayload {
  projectId: string;
  userId: string;
  username: string;
  email: string;
}

export interface LeaveCollaborationPayload {
  projectId: string;
  userId: string;
}

export interface CursorUpdatePayload {
  projectId: string;
  userId: string;
  cursor: CursorPosition;
  file: string;
}

export interface SelectionUpdatePayload {
  projectId: string;
  userId: string;
  selection: Selection;
  file: string;
}

export interface TextChangePayload {
  projectId: string;
  change: TextChange;
}

export interface GetUsersPayload {
  projectId: string;
}

export interface UserJoinedPayload {
  user: CollaborationUser;
}

export interface UserLeftPayload {
  userId: string;
}

export interface UsersListPayload {
  users: CollaborationUser[];
}

export interface CollaborationErrorPayload {
  message: string;
  code?: string;
}

export interface ChangeAcknowledgmentPayload {
  operationId: string;
  version: number;
}

export interface TransformedChangePayload {
  change: TextChange;
  originalOperationId?: string;
}

// ==========================================
// WEBSOCKET EVENT NAMES (for type safety)
// ==========================================

export const CollaborationEvents = {
  // Client -> Server
  JOIN: 'collaboration:join',
  LEAVE: 'collaboration:leave',
  CURSOR: 'collaboration:cursor',
  SELECTION: 'collaboration:selection',
  CHANGE: 'collaboration:change',
  GET_USERS: 'collaboration:get-users',
  
  // Server -> Client
  USER_JOINED: 'collaboration:user-joined',
  USER_LEFT: 'collaboration:user-left',
  USERS: 'collaboration:users',
  ERROR: 'collaboration:error',
  
  // OT-specific events
  CHANGE_ACK: 'collaboration:change-ack', // Server acknowledges client operation
  CHANGE_TRANSFORMED: 'collaboration:change-transformed', // Server sends transformed operation
} as const;

export type CollaborationEventName = typeof CollaborationEvents[keyof typeof CollaborationEvents];
