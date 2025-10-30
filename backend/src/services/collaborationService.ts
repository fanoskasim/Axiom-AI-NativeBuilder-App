import { EventEmitter } from 'events';
import type {
  CollaborationUser,
  CollaborationRoom,
  CursorPosition,
  Selection,
} from '@axiom/shared-layer';

/**
 * CollaborationService
 * 
 * Manages real-time collaboration for Axiom Studio projects.
 * 
 * Features:
 * - Room-based collaboration (one room per project)
 * - User presence tracking
 * - Cursor and selection synchronization
 * - User color assignment (HSL rotation for distinct colors)
 * - Event-driven architecture for real-time updates
 * 
 * Events:
 * - 'user:joined' - When a user joins a collaboration room
 * - 'user:left' - When a user leaves a collaboration room
 * - 'cursor:updated' - When a user's cursor position changes
 * - 'selection:updated' - When a user's selection changes
 */
class CollaborationService extends EventEmitter {
  // Room storage: projectId -> CollaborationRoom
  private rooms: Map<string, CollaborationRoom> = new Map();
  
  // User session tracking: socketId -> CollaborationUser
  private userSessions: Map<string, CollaborationUser> = new Map();
  
  // User color assignments: userId -> color (persists across reconnections)
  private userColors: Map<string, string> = new Map();
  
  // Color index for HSL rotation (golden angle for distinct colors)
  private colorIndex = 0;

  // ==========================================
  // ROOM MANAGEMENT
  // ==========================================

  /**
   * Join a collaboration room
   * 
   * Creates the room if it doesn't exist, assigns a color to the user,
   * and adds them to the room's user list.
   * 
   * @param projectId - The project ID to join
   * @param userId - The user's unique ID
   * @param socketId - The socket connection ID
   * @param username - The user's display name
   * @param email - The user's email
   * @returns The created CollaborationUser object
   */
  async joinRoom(
    projectId: string,
    userId: string,
    socketId: string,
    username: string,
    email: string
  ): Promise<CollaborationUser> {
    // Create room if doesn't exist
    if (!this.rooms.has(projectId)) {
      this.rooms.set(projectId, {
        projectId,
        users: new Map(),
        createdAt: new Date(),
      });
      console.log(`[CollaborationService] Created new room for project: ${projectId}`);
    }

    const room = this.rooms.get(projectId)!;
    
    // Assign color if new user (persists across reconnections)
    if (!this.userColors.has(userId)) {
      this.userColors.set(userId, this.assignUserColor());
      console.log(`[CollaborationService] Assigned color to user ${userId}: ${this.userColors.get(userId)}`);
    }

    // Create user object
    const user: CollaborationUser = {
      userId,
      socketId,
      username,
      email,
      color: this.userColors.get(userId)!,
      joinedAt: new Date(),
    };

    // Add to room and session tracking
    room.users.set(userId, user);
    this.userSessions.set(socketId, user);

    console.log(`[CollaborationService] User ${username} (${userId}) joined room ${projectId}`);
    console.log(`[CollaborationService] Room ${projectId} now has ${room.users.size} user(s)`);

    // Emit event
    this.emit('user:joined', projectId, user);

    return user;
  }

  /**
   * Leave a collaboration room
   * 
   * Removes the user from the room and cleans up empty rooms.
   * 
   * @param projectId - The project ID to leave
   * @param userId - The user's unique ID
   * @param socketId - The socket connection ID
   */
  async leaveRoom(projectId: string, userId: string, socketId: string): Promise<void> {
    const room = this.rooms.get(projectId);
    if (!room) {
      console.log(`[CollaborationService] Room ${projectId} not found for leave operation`);
      return;
    }

    // Remove user from room
    room.users.delete(userId);
    this.userSessions.delete(socketId);

    console.log(`[CollaborationService] User ${userId} left room ${projectId}`);
    console.log(`[CollaborationService] Room ${projectId} now has ${room.users.size} user(s)`);

    // Clean up empty rooms
    if (room.users.size === 0) {
      this.rooms.delete(projectId);
      console.log(`[CollaborationService] Deleted empty room ${projectId}`);
    }

    // Emit event
    this.emit('user:left', projectId, userId);
  }

  /**
   * Get all users in a collaboration room
   * 
   * @param projectId - The project ID
   * @returns Array of CollaborationUser objects
   */
  getRoomUsers(projectId: string): CollaborationUser[] {
    const room = this.rooms.get(projectId);
    return room ? Array.from(room.users.values()) : [];
  }

  /**
   * Check if a room exists
   * 
   * @param projectId - The project ID
   * @returns True if the room exists
   */
  roomExists(projectId: string): boolean {
    return this.rooms.has(projectId);
  }

  /**
   * Get room statistics
   * 
   * @returns Object with room count and total users
   */
  getStats(): { roomCount: number; totalUsers: number } {
    let totalUsers = 0;
    for (const room of this.rooms.values()) {
      totalUsers += room.users.size;
    }
    return {
      roomCount: this.rooms.size,
      totalUsers,
    };
  }

  // ==========================================
  // PRESENCE TRACKING
  // ==========================================

  /**
   * Update a user's cursor position
   * 
   * @param userId - The user's unique ID
   * @param cursor - The cursor position (line, column)
   * @param file - The active file path
   */
  updateUserCursor(userId: string, cursor: CursorPosition, file: string): void {
    // Find user in any room
    for (const room of this.rooms.values()) {
      const user = room.users.get(userId);
      if (user) {
        user.cursor = cursor;
        user.activeFile = file;
        this.emit('cursor:updated', room.projectId, userId, cursor, file);
        return;
      }
    }
    console.warn(`[CollaborationService] User ${userId} not found for cursor update`);
  }

  /**
   * Update a user's selection
   * 
   * @param userId - The user's unique ID
   * @param selection - The selection range (start, end)
   * @param file - The active file path
   */
  updateUserSelection(userId: string, selection: Selection, file: string): void {
    // Find user in any room
    for (const room of this.rooms.values()) {
      const user = room.users.get(userId);
      if (user) {
        user.selection = selection;
        user.activeFile = file;
        this.emit('selection:updated', room.projectId, userId, selection, file);
        return;
      }
    }
    console.warn(`[CollaborationService] User ${userId} not found for selection update`);
  }

  /**
   * Update a user's active file
   * 
   * @param userId - The user's unique ID
   * @param file - The active file path
   */
  updateUserActiveFile(userId: string, file: string): void {
    // Find user in any room
    for (const room of this.rooms.values()) {
      const user = room.users.get(userId);
      if (user) {
        user.activeFile = file;
        return;
      }
    }
  }

  // ==========================================
  // USER LOOKUP
  // ==========================================

  /**
   * Get a user by their socket ID
   * 
   * @param socketId - The socket connection ID
   * @returns The CollaborationUser object or undefined
   */
  getUserBySocketId(socketId: string): CollaborationUser | undefined {
    return this.userSessions.get(socketId);
  }

  /**
   * Get the room ID (project ID) that a user is in
   * 
   * @param userId - The user's unique ID
   * @returns The project ID or undefined
   */
  getRoomByUserId(userId: string): string | undefined {
    for (const [projectId, room] of this.rooms.entries()) {
      if (room.users.has(userId)) {
        return projectId;
      }
    }
    return undefined;
  }

  /**
   * Get a user's assigned color
   * 
   * @param userId - The user's unique ID
   * @returns The HSL color string or undefined
   */
  getUserColor(userId: string): string | undefined {
    return this.userColors.get(userId);
  }

  // ==========================================
  // COLOR ASSIGNMENT
  // ==========================================

  /**
   * Assign a unique color to a user using HSL rotation
   * 
   * Uses the golden angle (137.5°) for maximum color distinction.
   * 
   * @returns HSL color string (e.g., "hsl(120, 70%, 60%)")
   */
  private assignUserColor(): string {
    // Golden angle rotation for distinct colors
    const hue = (this.colorIndex * 137.5) % 360;
    this.colorIndex++;
    
    // Fixed saturation and lightness for consistency
    const saturation = 70;
    const lightness = 60;
    
    return `hsl(${Math.round(hue)}, ${saturation}%, ${lightness}%)`;
  }

  // ==========================================
  // VERSION TRACKING FOR OT
  // ==========================================

  // Document versions: fileId -> version number
  private documentVersions: Map<string, number> = new Map();

  // Pending operations buffer: fileId -> array of operations waiting to be applied
  private pendingOperations: Map<string, Array<any>> = new Map();

  /**
   * Get current version of a document
   */
  getDocumentVersion(fileId: string): number {
    return this.documentVersions.get(fileId) || 0;
  }

  /**
   * Increment document version
   */
  incrementDocumentVersion(fileId: string): number {
    const currentVersion = this.getDocumentVersion(fileId);
    const newVersion = currentVersion + 1;
    this.documentVersions.set(fileId, newVersion);
    console.log(`[CollaborationService] Document ${fileId} version incremented: ${currentVersion} -> ${newVersion}`);
    return newVersion;
  }

  /**
   * Add operation to pending buffer
   * 
   * Operations are buffered when they need to be transformed against others
   */
  addPendingOperation(fileId: string, operation: any): void {
    if (!this.pendingOperations.has(fileId)) {
      this.pendingOperations.set(fileId, []);
    }
    this.pendingOperations.get(fileId)!.push(operation);
  }

  /**
   * Get pending operations for a file
   */
  getPendingOperations(fileId: string): any[] {
    return this.pendingOperations.get(fileId) || [];
  }

  /**
   * Clear pending operations for a file
   */
  clearPendingOperations(fileId: string): void {
    this.pendingOperations.delete(fileId);
  }

  /**
   * Transform operation against server version
   * 
   * This is called when a client sends an operation based on an old version.
   * We transform it against all operations that happened since that version.
   * 
   * @param operation - The operation from the client
   * @param currentVersion - The client's version
   * @returns Transformed operation that can be applied to current server state
   */
  transformOperation(operation: any, currentVersion: number): any {
    const fileId = operation.fileId;
    const serverVersion = this.getDocumentVersion(fileId);

    // If client is up to date, no transformation needed
    if (currentVersion === serverVersion) {
      return operation;
    }

    // Client is behind - need to transform against pending ops
    console.log(`[CollaborationService] Transforming operation: client version ${currentVersion}, server version ${serverVersion}`);

    // For now, we'll just accept the operation
    // In a production system, you'd transform against all operations between versions
    // This would require storing a history of operations

    return {
      ...operation,
      version: serverVersion, // Update to current server version
    };
  }

  // ==========================================
  // CLEANUP
  // ==========================================

  /**
   * Clean up a user session (called on disconnect)
   * 
   * Removes the user from their room and updates tracking.
   * 
   * @param socketId - The socket connection ID
   */
  async cleanupUserSession(socketId: string): Promise<void> {
    const user = this.getUserBySocketId(socketId);
    if (!user) {
      return;
    }

    const projectId = this.getRoomByUserId(user.userId);
    if (projectId) {
      await this.leaveRoom(projectId, user.userId, socketId);
      console.log(`[CollaborationService] Cleaned up session for user ${user.username} (${user.userId})`);
    }
  }

  /**
   * Clear all rooms and sessions (for testing)
   */
  clearAll(): void {
    this.rooms.clear();
    this.userSessions.clear();
    console.log('[CollaborationService] Cleared all rooms and sessions');
  }
}

// Export singleton instance
export const collaborationService = new CollaborationService();
