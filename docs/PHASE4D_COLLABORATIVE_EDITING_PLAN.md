# Phase 4D: Collaborative Editing - Implementation Plan

## 🎯 Overview

**Goal**: Enable real-time collaborative editing with multi-user support, cursor tracking, and live synchronization

**Duration**: 3-4 Days  
**Complexity**: High (real-time sync, conflict resolution)

---

## 📋 Architecture Design

### **System Components**

```
Frontend                    Backend                     Database
────────                    ───────                     ────────
Monaco Editor          ←→   CollaborationService   ←→   Redis (Presence)
  ↓ Events                       ↓ Socket.io                ↓
CursorManager          ←→   WebSocket Server       ←→   Prisma (Projects)
  ↓                              ↓                          ↓
CollaborationPanel     ←→   PresenceTracker        ←→   User Sessions
  ↓                              ↓
SyncEngine             ←→   ConflictResolver
```

### **Data Flow**

```
User Types in Editor
      ↓
1. Local Change Applied (immediate)
2. Change Event → WebSocket
      ↓
3. Backend Receives Change
4. Broadcast to Other Users
      ↓
5. Other Clients Receive Change
6. Apply Remote Change (with conflict resolution)
7. Update Cursor Positions
```

---

## 🏗️ Implementation Phases

### **Day 1: Foundation (Current)**

**Backend Services**:
1. ✅ **CollaborationService** - Core collaboration logic
   - User session management
   - Room-based project collaboration
   - Presence tracking
   
2. ✅ **WebSocket Event Handlers** - Real-time events
   - `collaboration:join` - Join project room
   - `collaboration:leave` - Leave project room
   - `collaboration:cursor` - Cursor position updates
   - `collaboration:change` - Text change events
   - `collaboration:users` - Active user list

**Data Models**:
```typescript
interface CollaborationUser {
  userId: string;
  socketId: string;
  username: string;
  email: string;
  color: string;        // Unique color for cursor/selection
  cursor?: CursorPosition;
  selection?: Selection;
  activeFile?: string;
  joinedAt: Date;
}

interface CursorPosition {
  line: number;
  column: number;
}

interface Selection {
  start: CursorPosition;
  end: CursorPosition;
}

interface TextChange {
  userId: string;
  fileId: string;
  changes: {
    range: Range;
    text: string;
    rangeOffset: number;
    rangeLength: number;
  }[];
  timestamp: number;
}
```

---

### **Day 2: Frontend Integration**

**Frontend Services**:
1. ✅ **CollaborationService** - Client-side collaboration
   - Join/leave project rooms
   - Send cursor updates
   - Handle remote changes
   
2. ✅ **CursorManager** - Multi-user cursor tracking
   - Render remote cursors in Monaco
   - Update cursor positions
   - Show user names/colors

**Monaco Integration**:
```typescript
// Cursor decorations
editor.deltaDecorations(oldDecorations, [
  {
    range: new Range(line, column, line, column),
    options: {
      className: `remote-cursor cursor-${userId}`,
      hoverMessage: { value: username },
      afterContentClassName: `cursor-label cursor-${userId}`,
    }
  }
]);

// Selection decorations
editor.deltaDecorations(oldDecorations, [
  {
    range: new Range(startLine, startCol, endLine, endCol),
    options: {
      className: `remote-selection selection-${userId}`,
      isWholeLine: false,
    }
  }
]);
```

---

### **Day 3: Advanced Features**

**Components**:
1. ✅ **CollaborationPanel** - User list UI
   - Active users with avatars
   - User colors
   - Current file indicator
   - Follow mode toggle
   
2. ✅ **FollowMode** - Follow another user's cursor
   - Track followed user's file/cursor
   - Auto-scroll to their position
   - Exit follow on user interaction

**Features**:
- Avatar generation (initials + color)
- User presence indicators
- Active file tracking
- Real-time user list updates

---

### **Day 4: Conflict Resolution**

**Synchronization Strategy**: **Operational Transform (OT)** (simpler than CRDT)

**OT Basics**:
```typescript
// Transform operation against concurrent operation
function transform(op1: Operation, op2: Operation): Operation {
  // If operations conflict, transform them
  // to maintain consistency across all clients
}

// Apply operation
function apply(operation: Operation, document: string): string {
  // Apply the operation to the document
}
```

**Conflict Resolution**:
1. **Client Generates Operation**: User types "hello"
2. **Send to Server**: Operation + version number
3. **Server Receives**: Check version, transform if needed
4. **Broadcast**: Send transformed op to other clients
5. **Clients Apply**: Apply transformed operation

**Implementation**:
- Use Monaco's built-in change events
- Track document version/revision
- Queue operations when offline
- Retry failed operations

---

## 📦 Deliverables

### **Backend (Day 1)**
- [ ] CollaborationService (room management, presence)
- [ ] WebSocket handlers (join, leave, cursor, change)
- [ ] User color assignment
- [ ] Redis integration (optional, for scaling)

### **Frontend (Day 2)**
- [ ] CollaborationService client
- [ ] CursorManager (remote cursor rendering)
- [ ] Monaco integration (decorations)
- [ ] Cursor/selection sync

### **UI Components (Day 3)**
- [ ] CollaborationPanel (user list)
- [ ] UserAvatar component
- [ ] FollowMode toggle
- [ ] Active users indicator

### **Synchronization (Day 4)**
- [ ] OT implementation (basic)
- [ ] Conflict resolution
- [ ] Version tracking
- [ ] Retry logic

---

## 🔧 Technical Decisions

### **Synchronization Strategy**

**Option 1: Operational Transform (OT)** ✅ CHOSEN
- **Pros**: Well-understood, proven (Google Docs uses this)
- **Cons**: Complex to implement correctly
- **Libraries**: `ot.js`, `ShareDB`

**Option 2: CRDT (Conflict-free Replicated Data Types)**
- **Pros**: Eventually consistent, no central server
- **Cons**: More complex, larger data overhead
- **Libraries**: `Yjs`, `Automerge`

**Decision**: Use **Operational Transform** with `ot.js` for simplicity and Google Docs-like experience.

### **Cursor Rendering**

**Monaco Decorations API**:
```typescript
// Add cursor decoration
const decoration = {
  range: new monaco.Range(line, column, line, column),
  options: {
    className: 'remote-cursor',
    hoverMessage: { value: 'Alice (editing)' },
    afterContentClassName: 'cursor-label',
  }
};
```

**CSS Styling**:
```css
.remote-cursor {
  border-left: 2px solid var(--user-color);
  position: relative;
}

.cursor-label::after {
  content: attr(data-username);
  position: absolute;
  background: var(--user-color);
  color: white;
  padding: 2px 6px;
  border-radius: 3px;
  font-size: 11px;
  white-space: nowrap;
  z-index: 100;
}
```

### **User Colors**

**Predefined Palette**:
```typescript
const USER_COLORS = [
  '#FF6B6B', // Red
  '#4ECDC4', // Teal
  '#45B7D1', // Blue
  '#FFA07A', // Salmon
  '#98D8C8', // Mint
  '#F7DC6F', // Yellow
  '#BB8FCE', // Purple
  '#85C1E2', // Sky Blue
];

// Assign color based on user ID hash
function getUserColor(userId: string): string {
  const hash = hashString(userId);
  return USER_COLORS[hash % USER_COLORS.length];
}
```

---

## 🧪 Testing Strategy

### **Unit Tests**
- Collision Service methods
- OT transform functions
- Cursor position calculations

### **Integration Tests**
- WebSocket connection
- Room join/leave
- Cursor sync
- Change propagation

### **Manual Tests**
1. **Multi-user Editing**:
   - Open same file in 2 browsers
   - Type simultaneously
   - Verify changes appear correctly
   
2. **Cursor Tracking**:
   - Move cursor in browser 1
   - Verify cursor appears in browser 2
   
3. **Follow Mode**:
   - Enable follow mode
   - Move cursor in followed user's editor
   - Verify follower's editor scrolls

---

## 📊 Performance Considerations

### **Throttling**
- Cursor updates: 100ms throttle
- Text changes: Send immediately
- User list: 500ms debounce

### **Optimization**
- Only send changed portions
- Batch multiple operations
- Compress large changes
- Use binary protocol for cursor data

### **Scaling**
- Use Redis for presence (multi-server)
- Implement room sharding
- Rate limit per user (100 ops/sec)

---

## 🚀 Future Enhancements

### **Phase 4D+ (Optional)**
1. **Comments & Annotations**
   - Inline comments on code
   - Threaded discussions
   
2. **Voice/Video Chat**
   - WebRTC integration
   - Screen sharing
   
3. **Session Recording**
   - Record collaboration sessions
   - Replay mode
   
4. **Permissions**
   - Read-only users
   - Editor permissions
   - File locking

---

## 📚 Libraries to Use

**Backend**:
- `socket.io` ✅ (already installed)
- `ot` or `sharedb` (OT implementation)
- `redis` (optional, for presence)

**Frontend**:
- `socket.io-client` ✅ (already installed)
- `ot-text` (OT client)
- `@monaco-editor/react` ✅ (already installed)

---

## 🎯 Success Criteria

- [ ] Multiple users can edit same file simultaneously
- [ ] Changes appear in real-time (< 100ms latency)
- [ ] Cursors visible for all users
- [ ] No data loss on conflicts
- [ ] Follow mode works smoothly
- [ ] User list updates in real-time
- [ ] Graceful handling of network issues

---

**Status**: 📋 Planning Complete  
**Next**: Start Day 1 Implementation (Backend Services)
