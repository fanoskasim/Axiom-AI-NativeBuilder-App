# APB-Studio Integration Gap Analysis

## Executive Summary

**Problem**: APB (the "brain") generates files and progress events, but Studio UI (the "hands") doesn't display them. Users trigger builds but see no progress updates or generated files.

**Root Cause**: The WebSocket server implements a **SIMULATED APB** instead of calling the real APB Orchestrator. Files are never stored in the database, and no Redis events are published.

---

## Current Architecture Overview

### The Brain (APB - ai-engine service)

**Location**: `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

**Key Components**:
- 6-phase build process (Blueprint → Scaffolding → Implementation → Quality → Deployment → Completion)
- Multi-agent system (Strategist, Developer, Coordinator, QA, Security, DevOps, UI agents)
- Redis pub/sub for real-time progress events
- Prisma ORM for database file storage

**Storage Flow**:
```typescript
// APB stores files in database
await this.prisma.projectFile.create({
  data: {
    projectId,
    path: file.path,
    content: file.content,
    language: file.language,
    version: '1.0',
  },
});

// APB publishes progress to Redis
await this.redisService.publish('apb-events', JSON.stringify({
  projectId,
  phase,
  progress,
  message,
  timestamp: new Date().toISOString(),
}));
```

**Database Schema** (from `backend/prisma/schema.prisma`):
```prisma
model ProjectFile {
  id        String   @id @default(uuid())
  projectId String   @map("project_id")
  path      String
  content   String   @db.Text
  language  String
  size      Int      @default(0)
  version   String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  
  project Project @relation(fields: [projectId], references: [id], onDelete: Cascade)
  
  @@unique([projectId, path])
  @@index([projectId])
}
```

---

### The Hands (Studio UI - frontend service)

**Key Components**:

#### 1. **ProjectFilesPanel** (`frontend/src/components/studio/ProjectFilesPanel.tsx`)
- **Purpose**: Display file tree and allow file navigation
- **Data Source**: Uses `fileTree` from Zustand store (`useStudioStore`)
- **Current State**: Uses MOCK DATA (lines 163-247)
  ```typescript
  const mockFileTree: FileNode[] = [
    { id: '1', name: 'src', path: '/src', type: 'folder', ... }
  ];
  const displayTree = fileTree.length > 0 ? fileTree : mockFileTree;
  ```
- **Problem**: `fileTree` is never populated with real data from database

#### 2. **MainWorkspace** (`frontend/src/components/studio/MainWorkspace.tsx`)
- **Purpose**: Code editor and preview tabs
- **Data Source**: Uses `activeFile` from Zustand store
- **Current State**: Shows hardcoded Todo app example
- **Problem**: Never loads file content from database

#### 3. **ChatPanel** (`frontend/src/components/studio/ChatPanel.tsx`)
- **Purpose**: Chat interface with AI, shows progress updates
- **Event Listeners**: 
  - ✅ `ai:intent:detected` - IMPLEMENTED
  - ✅ `ai:chat:start/chunk/complete` - IMPLEMENTED
  - ❌ `apb:build:start` - NOT IMPLEMENTED
  - ❌ `apb:progress` - NOT IMPLEMENTED
  - ❌ `apb:build:complete` - NOT IMPLEMENTED
- **Problem**: No listeners for APB progress events

#### 4. **Frontend Services**

**ProjectsService** (`frontend/src/services/modules/projects.ts`):
- ✅ Has `getProjectFiles(id)` method
- ✅ Calls `/projects/${id}/files` REST endpoint
- ❌ Never called from UI components

**WebSocketService** (`frontend/src/services/websocketService.ts`):
- ✅ Handles AI chat events
- ❌ No event listeners for APB events (`apb:build:start`, `apb:progress`, `apb:build:complete`)
- ❌ No method to emit `apb:build` event

**Zustand Store** (`frontend/src/store/studioStore.ts`):
- Has `fileTree` state
- Has `setFileTree()` action
- ❌ Never called with real data

---

### The Bridge (WebSocket Server - backend service)

**Location**: `/home/user/axiom-monorepo/backend/src/services/websocket/WebSocketServer.ts`

**Current Implementation**: 🚨 **CRITICAL GAP IDENTIFIED**

The `setupAPBHandlers()` method implements a **SIMULATED BUILD PROCESS** instead of calling the real APB:

```typescript
private setupAPBHandlers(socket: Socket): void {
  socket.on('apb:build', async (data) => {
    // ❌ SIMULATED PROGRESS - NOT CALLING REAL APB
    socket.emit('apb:progress', {
      phase: 'blueprint',
      progress: 10,
      message: 'Analyzing requirements...',
    });
    
    await new Promise(resolve => setTimeout(resolve, 1000)); // Fake delay
    
    socket.emit('apb:progress', {
      phase: 'blueprint',
      progress: 25,
      message: 'Blueprint created successfully',
    });
    
    // ... more fake progress updates ...
    
    // ❌ GENERATES FILES IN-MEMORY - NEVER STORES IN DATABASE
    socket.emit('apb:build:complete', {
      files: this.generateProjectFiles(data.type, data.description), // Memory only!
    });
  });
}
```

**What's Wrong**:
1. ❌ Never calls `APBOrchestrator.startProject()` or `APBOrchestrator.executeBuild()`
2. ❌ Never stores files in database via Prisma
3. ❌ Never subscribes to Redis `apb-events` channel
4. ❌ Files are generated in-memory only and lost immediately
5. ❌ Progress updates are fake (hardcoded delays)

**What Should Happen**:
```typescript
private setupAPBHandlers(socket: Socket): void {
  socket.on('apb:build', async (data) => {
    // ✅ Call real APB orchestrator
    const apbOrchestrator = new APBOrchestrator();
    const buildId = await apbOrchestrator.startProject({
      projectId: data.projectId,
      userId: data.userId,
      goal: data.description,
      projectType: data.type,
      requirements: data.requirements,
    });
    
    // ✅ Subscribe to Redis for real-time progress
    this.redisService.subscribe('apb-events', (message) => {
      const event = JSON.parse(message);
      if (event.projectId === data.projectId) {
        socket.emit('apb:progress', event);
      }
    });
  });
}
```

---

## Data Flow Analysis

### Expected Flow (NOT WORKING):
```
User: "build calculator"
  ↓
ChatPanel → WebSocket: ai:chat
  ↓
Backend: Intent Recognition → Detects "build" intent
  ↓
Backend: Auto-triggers apb:build event
  ↓
WebSocket: setupAPBHandlers receives apb:build
  ↓
❌ SHOULD: Call APBOrchestrator.startProject()
✅ ACTUALLY: Runs fake simulation with setTimeout()
  ↓
❌ SHOULD: APB stores files in database via Prisma
✅ ACTUALLY: Generates files in memory and sends via WebSocket
  ↓
❌ SHOULD: APB publishes progress to Redis "apb-events"
✅ ACTUALLY: Emits fake progress directly to single socket
  ↓
Frontend receives apb:build:complete with files
  ↓
❌ SHOULD: Frontend calls getProjectFiles() to fetch from DB
✅ ACTUALLY: Files are in event payload but never stored
  ↓
❌ SHOULD: Frontend calls setFileTree() to update UI
✅ ACTUALLY: Frontend has no listener for apb:build:complete
  ↓
Result: User sees confirmation message but NO FILES, NO PROGRESS
```

### Actual Flow (WHAT HAPPENS NOW):
```
User: "build calculator"
  ↓
Backend: Intent recognition works ✅
Backend: Emits ai:intent:detected ✅
Frontend: Shows "Detected request to build calculator" ✅
  ↓
Backend: Emits apb:build event (internal) ✅
WebSocket: setupAPBHandlers receives it ✅
  ↓
⚠️ WebSocket runs FAKE simulation:
  - setTimeout delays (1000ms, 500ms, etc.)
  - Hardcoded progress messages
  - In-memory file generation
  - Single socket emit (not Redis)
  ↓
Frontend: No listener for apb:build:complete ❌
Frontend: FileTree never updated ❌
Frontend: Editor never shows generated files ❌
  ↓
Result: Build appears to start but no real work happens
Files are generated but immediately lost
No database persistence
No Redis events for monitoring
```

---

## Gap Summary

### 1. **Backend WebSocket Server**
| Component | Status | Issue |
|-----------|--------|-------|
| APB Orchestrator Integration | ❌ Missing | Never calls real APB |
| Redis Subscription | ❌ Missing | No subscription to `apb-events` |
| Database File Storage | ❌ Missing | Files never stored in DB |
| Progress Broadcasting | ❌ Incomplete | Only emits to single socket, not Redis |

### 2. **Frontend WebSocket Service**
| Component | Status | Issue |
|-----------|--------|-------|
| APB Event Listeners | ❌ Missing | No handlers for `apb:build:start`, `apb:progress`, `apb:build:complete` |
| File Fetching | ❌ Missing | `getProjectFiles()` exists but never called |
| Store Updates | ❌ Missing | `setFileTree()` never called with real data |

### 3. **Frontend UI Components**
| Component | Status | Issue |
|-----------|--------|-------|
| ProjectFilesPanel | ⚠️ Uses Mock Data | Displays hardcoded file tree |
| MainWorkspace Editor | ⚠️ Uses Mock Data | Shows hardcoded Todo example |
| ChatPanel Progress | ❌ Incomplete | Shows intent detection but no progress updates |

### 4. **REST API Endpoints**
| Endpoint | Status | Usage |
|----------|--------|-------|
| `GET /projects/:id/files` | ✅ Exists | ❌ Never called from frontend |
| `POST /apb/build` | ❓ Unknown | Need to verify if exists |
| `GET /apb/status/:projectId` | ❓ Unknown | Need to verify if exists |

---

## Critical Missing Pieces

### A. Backend Integration Layer
1. **APB Service Wrapper** - Need to create a service that:
   - Imports and instantiates APBOrchestrator
   - Provides async method to start builds
   - Handles APB lifecycle (start, monitor, cancel)
   - Bridges WebSocket events to APB calls

2. **Redis Event Subscriber** - Need to implement:
   - Subscribe to `apb-events` channel on server startup
   - Parse events and broadcast to relevant WebSocket rooms
   - Handle multiple concurrent builds

3. **WebSocket Room Management** - Need to add:
   - Join clients to project-specific rooms
   - Broadcast APB progress to room members
   - Handle disconnection and reconnection

### B. Frontend Event Handling
1. **WebSocket APB Listeners** - Need to add in `websocketService.ts`:
   ```typescript
   setupEventListeners() {
     // APB events
     this.socket.on('apb:build:start', (data) => {
       this.notifyHandlers('apb:build:start', data);
     });
     
     this.socket.on('apb:progress', (data) => {
       this.notifyHandlers('apb:progress', data);
     });
     
     this.socket.on('apb:build:complete', (data) => {
       this.notifyHandlers('apb:build:complete', data);
     });
   }
   ```

2. **ChatPanel Progress Display** - Need to add in `ChatPanel.tsx`:
   ```typescript
   useEffect(() => {
     const unsubBuildStart = websocketService.on('apb:build:start', (data) => {
       addMessage({
         role: 'system',
         content: `🚀 Starting build for ${data.projectType}...`,
       });
     });
     
     const unsubProgress = websocketService.on('apb:progress', (data) => {
       addMessage({
         role: 'system',
         content: `⚙️ [${data.progress}%] ${data.message}`,
       });
     });
     
     const unsubComplete = websocketService.on('apb:build:complete', (data) => {
       addMessage({
         role: 'system',
         content: `✅ Build completed! ${data.files.length} files generated.`,
       });
       
       // Fetch files from database and update file tree
       fetchAndUpdateFiles(data.projectId);
     });
     
     return () => {
       unsubBuildStart();
       unsubProgress();
       unsubComplete();
     };
   }, []);
   ```

3. **File Tree Update Logic** - Need to add:
   ```typescript
   async function fetchAndUpdateFiles(projectId: string) {
     const response = await projectsService.getProjectFiles(projectId);
     const files = response.data;
     
     // Convert flat file list to tree structure
     const fileTree = buildFileTree(files);
     
     // Update Zustand store
     useStudioStore.getState().setFileTree(fileTree);
   }
   ```

### C. File Tree Conversion Logic
Need utility function to convert database files to tree structure:
```typescript
function buildFileTree(files: ProjectFile[]): FileNode[] {
  const root: Map<string, FileNode> = new Map();
  
  files.forEach(file => {
    const parts = file.path.split('/');
    let currentLevel = root;
    
    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      const path = parts.slice(0, index + 1).join('/');
      
      if (!currentLevel.has(part)) {
        currentLevel.set(part, {
          id: file.id,
          name: part,
          path: path,
          type: isFile ? 'file' : 'folder',
          children: isFile ? undefined : [],
        });
      }
      
      if (!isFile) {
        currentLevel = new Map(); // Move to next level
      }
    });
  });
  
  return Array.from(root.values());
}
```

---

## Recommended Fix Priority

### Phase 1: Backend Integration (HIGHEST PRIORITY)
1. ✅ Create `APBService` wrapper class
2. ✅ Modify `setupAPBHandlers()` to call real APB
3. ✅ Implement Redis subscriber for `apb-events`
4. ✅ Add WebSocket room management for projects
5. ✅ Test: "build calculator" should store files in DB and publish Redis events

### Phase 2: Frontend Event Handling
1. ✅ Add APB event listeners to `websocketService.ts`
2. ✅ Add progress display to `ChatPanel.tsx`
3. ✅ Implement file fetching after build completion
4. ✅ Test: Progress updates should appear in chat

### Phase 3: File Tree Display
1. ✅ Implement `buildFileTree()` utility
2. ✅ Update `ProjectFilesPanel` to fetch real files
3. ✅ Update `MainWorkspace` to load file content
4. ✅ Remove mock data
5. ✅ Test: Generated files should appear in file tree

### Phase 4: Polish & Error Handling
1. ✅ Add loading states
2. ✅ Add error recovery
3. ✅ Add build cancellation
4. ✅ Add file editing capabilities
5. ✅ End-to-end testing

---

## Testing Strategy

### Test Case 1: Calculator Build
```
1. User types: "build calculator"
2. Expected:
   - ✅ Intent detected: "build" + "calculator"
   - ✅ APB Orchestrator called with projectType="calculator"
   - ✅ Progress updates: 0% → 25% → 40% → 70% → 85% → 95% → 100%
   - ✅ Files stored in database: index.html, style.css, script.js
   - ✅ Files appear in ProjectFilesPanel
   - ✅ Clicking file loads content in editor
   - ✅ Preview tab shows working calculator
```

### Test Case 2: Website Build with Typo
```
1. User types: "build portifolio website for nejat yassin"
2. Expected:
   - ✅ Intent detected despite typo (portifolio → portfolio)
   - ✅ APB extracts requirements: name="nejat yassin"
   - ✅ Progress updates shown in chat
   - ✅ Personalized website generated
   - ✅ Files appear in file tree
```

### Test Case 3: Dashboard Build
```
1. User types: "build social media dashboard"
2. Expected:
   - ✅ Intent detected: "build" + "dashboard"
   - ✅ Progress updates visible
   - ✅ Dashboard HTML/CSS/JS generated
   - ✅ Files stored and displayed
   - ✅ Working dashboard in preview
```

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER INTERACTION                         │
└──────────────────────────┬──────────────────────────────────────┘
                           │ "build calculator"
                           ↓
┌─────────────────────────────────────────────────────────────────┐
│                      FRONTEND (Studio UI)                        │
│  ┌────────────────┐  ┌─────────────────┐  ┌──────────────────┐ │
│  │  ChatPanel     │  │ ProjectFilesPanel│  │ MainWorkspace    │ │
│  │  - User input  │  │ - File tree      │  │ - Code editor    │ │
│  │  - AI messages │  │ - Mock data ❌   │  │ - Mock data ❌   │ │
│  │  - Progress ❌ │  │                  │  │                  │ │
│  └────────┬───────┘  └──────────────────┘  └──────────────────┘ │
│           │                                                       │
│           │ WebSocket: ai:chat                                   │
│           ↓                                                       │
│  ┌─────────────────────────────────────────────────────────────┐ │
│  │         websocketService.ts (Event Bus)                     │ │
│  │  ✅ AI chat events    ❌ APB events (missing)              │ │
│  └──────────────────────────┬──────────────────────────────────┘ │
└────────────────────────────┼────────────────────────────────────┘
                              │
                              ↓ WebSocket Connection
┌─────────────────────────────────────────────────────────────────┐
│                    BACKEND (WebSocket Server)                    │
│  ┌──────────────────────────────────────────────────────────────┐│
│  │ WebSocketServer.ts                                           ││
│  │  ✅ Intent Recognition (intentRecognizer)                    ││
│  │  ✅ Conversation Memory (conversationMemory)                 ││
│  │  ⚠️  setupAPBHandlers() - SIMULATED, NOT REAL ❌            ││
│  │                                                              ││
│  │  Current (WRONG):                                            ││
│  │    socket.on('apb:build') → setTimeout() → fake progress    ││
│  │                                                              ││
│  │  Should be (FIX):                                            ││
│  │    socket.on('apb:build') → APBOrchestrator.startProject()  ││
│  └──────────────────────────┬───────────────────────────────────┘│
└────────────────────────────┼────────────────────────────────────┘
                              │
                  ┌───────────┴────────────┐
                  │                        │
                  ↓ MISSING               ↓ SHOULD EXIST
        ❌ Redis Subscribe         ✅ Call APBOrchestrator
        to "apb-events"           
                                           │
                                           ↓
┌─────────────────────────────────────────────────────────────────┐
│                  AI-ENGINE (APB Orchestrator)                    │
│  ┌──────────────────────────────────────────────────────────────┐│
│  │ APBOrchestrator.ts (THE BRAIN)                              ││
│  │  ✅ 6-phase build process                                    ││
│  │  ✅ Multi-agent system (Strategist, Developer, QA, etc.)    ││
│  │  ✅ storeGeneratedFiles() → Prisma → Database               ││
│  │  ✅ publishProgress() → Redis → "apb-events"                ││
│  └──────────────────────────┬───────────────────────────────────┘│
└────────────────────────────┼────────────────────────────────────┘
                              │
              ┌───────────────┴───────────────┐
              │                               │
              ↓                               ↓
    ┌─────────────────┐           ┌──────────────────┐
    │ PostgreSQL DB   │           │ Redis Pub/Sub    │
    │                 │           │                  │
    │ ProjectFile     │           │ Channel:         │
    │  - id           │           │  "apb-events"    │
    │  - projectId    │           │                  │
    │  - path         │           │ Publishes:       │
    │  - content      │           │  - phase         │
    │  - language     │           │  - progress      │
    │  - version      │           │  - message       │
    └─────────────────┘           └──────────────────┘
        ❌ Written                    ❌ Published
        but never read                but never subscribed

KEY:
✅ = Working correctly
❌ = Missing/Broken
⚠️  = Partially implemented
```

---

## Conclusion

The core issue is that the WebSocket server acts as a "broken bridge" between the APB brain and Studio UI hands:

1. **The Brain (APB)** is fully functional and ready to:
   - Generate code with AI agents
   - Store files in database
   - Publish progress to Redis

2. **The Hands (Studio UI)** have all the components to:
   - Display file trees
   - Show code in editor
   - Render progress updates

3. **The Bridge (WebSocket Server)** is the problem:
   - ❌ Simulates builds instead of calling real APB
   - ❌ Never subscribes to Redis events
   - ❌ Doesn't store files in database
   - ❌ Loses generated files immediately

**Fix**: Connect the bridge by making WebSocket server call real APB and subscribe to Redis events. Then frontend can fetch files from database and display them properly.

---

## Next Steps

1. **Read** `ai-engine/src/apb/APBOrchestrator.ts` method signatures
2. **Create** `APBService` wrapper in backend
3. **Modify** `setupAPBHandlers()` to use real APB
4. **Add** Redis subscriber for progress events
5. **Test** with "build calculator" command
6. **Verify** files appear in database
7. **Update** frontend to fetch and display files
8. **Remove** mock data from UI components

This analysis provides a clear roadmap to connect the brain (APB) to the hands (Studio UI) through a properly implemented WebSocket bridge.
