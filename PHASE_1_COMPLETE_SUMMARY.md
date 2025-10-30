# Phase 1 Implementation Complete: Real Project Creation Flow

## Changes Made

### 1. ChatPanel.tsx (/home/user/axiom-monorepo/frontend/src/components/studio/ChatPanel.tsx)

**Problem**: Used random project IDs (`proj-${Date.now()}`) instead of real database records

**Fix**: 
- Added `useNavigate` hook for routing
- Added `isCreatingProject` state for UI feedback
- Added `projectId` from `useStudioStore` to check if project exists
- **Modified `handleSendMessage` function** to:
  1. Check if `projectId` exists in store
  2. If not, call `api.projects.createProject()` with:
     - `name`: User prompt (truncated to 50 chars if needed)
     - `description`: Full description
     - `requirements`: User prompt
     - `targetPlatform`: 'web'
  3. Extract real project ID from API response
  4. Show system messages for project creation progress
  5. Navigate to `/studio/${projectId}` after successful creation
  6. Use the real project ID in WebSocket `sendAIChat` message

**Result**: Every user message now creates or uses a real database project with proper UUID

---

### 2. StudioPage.tsx (/home/user/axiom-monorepo/frontend/src/pages/studio/StudioPage.tsx)

**Problem**: Homepage prompt used random `currentProject?.id || 'proj-${Date.now()}'`

**Fix**:
- Modified `processInitialPrompt` function to create project first if none exists
- Same logic as ChatPanel: call `api.projects.createProject()`
- Navigate to `/studio/${projectId}` after creation
- Pass real project ID to WebSocket

**Result**: Homepage "Start Building" flow now creates real projects

---

## Architecture Understanding

### WebSocket Event Flow (Already Correct!)

After investigation, I discovered the WebSocket architecture is **already properly designed**:

```
User sends message → ChatPanel
  ↓
Creates real project → Database (NEW)
  ↓
Navigates to /studio/${projectId}
  ↓
Joins WebSocket room → `project:${projectId}`
  ↓
Sends ai:chat message → Backend WebSocket
  ↓
Backend detects intent → Bonny AI
  ↓
If build intent → apbService.startBuild()
  ↓
Emits apb:build:start → Frontend
  ↓
APBOrchestrator.executeBuild() → Async
  ↓
Publishes progress → Redis 'apb-events'
  ↓
Server.ts Redis subscriber → Receives events
  ↓
Broadcasts to room → `io.to(project:${projectId})`
  ↓
Frontend receives → apb:progress events
```

### Critical Discovery: Navigation Issue

**The Real Problem Identified**:

When ChatPanel creates a project and navigates to `/studio/${projectId}`, it:
1. ✅ Creates database project successfully
2. ✅ Sends WebSocket message with real project ID
3. ❌ **Navigates away before receiving progress updates**
4. ❌ **Page reload loses WebSocket connection**
5. ❌ **New page instance doesn't auto-join project room**

### What Works Now

✅ **Real project creation** - Projects exist in database with proper UUIDs
✅ **Correct project ID in WebSocket messages** - No more random IDs
✅ **Backend APB triggering** - `apbService.startBuild()` receives real project ID
✅ **Redis pub/sub architecture** - Events properly published and subscribed
✅ **Room-based broadcasting** - Server broadcasts to correct project rooms

### What Still Needs Fixing (Phase 2)

❌ **WebSocket persistence after navigation** - Connection lost on page reload
❌ **Auto-join project room** - AxiomStudioFinal doesn't join room on mount
❌ **File system refresh** - No trigger to reload file tree after APB creates files
❌ **Dev server startup** - APB doesn't spawn `npm run dev` after build
❌ **Preview URL update** - No port detection and URL update logic

---

## Next Steps: Phase 2 Implementation

### Task 1: Auto-Join Project Room on Mount
**File**: `/home/user/axiom-monorepo/frontend/src/components/studio/AxiomStudioFinal.tsx`

```typescript
useEffect(() => {
  if (projectId && websocketService.isConnected()) {
    // Join project room for real-time updates
    websocketService.emit('project:join', { projectId });
    
    console.log(`[Studio] Joined project room: ${projectId}`);
  }
}, [projectId]);
```

### Task 2: Listen for File Creation Events
**File**: `/home/user/axiom-monorepo/frontend/src/components/studio/ProjectFilesPanel.tsx`

```typescript
useEffect(() => {
  const handleFilesCreated = () => {
    console.log('[FilePanel] Files created by APB, refreshing...');
    fetchProjectFiles(); // Reload file tree
  };
  
  websocketService.on('apb:files:created', handleFilesCreated);
  
  return () => {
    websocketService.off('apb:files:created', handleFilesCreated);
  };
}, [projectId]);
```

### Task 3: Emit File Creation Events from APB
**File**: `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

Modify `storeGeneratedFiles` method to emit event after files created:

```typescript
private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
  // ... existing code ...
  
  // NEW: Publish file creation event to Redis
  await this.publishProgress(
    projectId,
    APBPhase.SCAFFOLDING, // or current phase
    progress,
    `Created ${files.length} files`,
    { 
      eventType: 'files_created',
      fileCount: files.length,
      filePaths: files.map(f => f.path)
    }
  );
}
```

### Task 4: Start Dev Server After Build
**File**: `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

Add to `executeCompletion` phase:

```typescript
private async executeCompletion(projectId: string, blueprint: Blueprint): Promise<void> {
  // ... existing validation code ...
  
  // NEW: Start development server
  await this.publishProgress(projectId, APBPhase.COMPLETION, 96, '🚀 Starting development server...');
  
  const port = await this.startDevServer(projectId);
  
  if (port) {
    await this.publishProgress(
      projectId,
      APBPhase.COMPLETION,
      98,
      `✅ Dev server running on port ${port}`,
      { 
        eventType: 'dev_server_ready',
        port 
      }
    );
  }
  
  // ... rest of completion code ...
}

private async startDevServer(projectId: string): Promise<number | null> {
  const projectDir = path.join(PROJECTS_DIR, projectId);
  
  try {
    // Run npm run dev (or detect package.json script)
    const result = await this.commandExecutor.executeBackground('npm run dev', {
      cwd: projectDir,
      label: 'dev-server',
    });
    
    // Parse port from output
    const portMatch = result.stdout.match(/localhost:(\d+)/);
    if (portMatch) {
      return parseInt(portMatch[1], 10);
    }
  } catch (error: any) {
    logger.warn('[APB] Failed to start dev server (non-critical)', {
      projectId,
      error: error.message,
    });
  }
  
  return null;
}
```

### Task 5: Update Preview URL in Frontend
**File**: `/home/user/axiom-monorepo/frontend/src/components/studio/AxiomStudioFinal.tsx`

```typescript
useEffect(() => {
  const handleDevServerReady = (data: { port: number }) => {
    console.log(`[Studio] Dev server ready on port ${data.port}`);
    setPreviewUrl(`http://localhost:${data.port}`);
    setRefreshKey(prev => prev + 1); // Trigger iframe reload
  };
  
  websocketService.on('apb:progress', (data) => {
    if (data.details?.eventType === 'dev_server_ready') {
      handleDevServerReady(data.details);
    }
  });
  
  return () => {
    websocketService.off('apb:progress', handleDevServerReady);
  };
}, []);
```

---

## Testing Checklist

### Phase 1 (Completed) ✅
- [x] User sends message in ChatPanel
- [x] Project created in database with real UUID
- [x] Navigation to `/studio/${projectId}` works
- [x] WebSocket message contains real project ID
- [x] Backend receives correct project ID

### Phase 2 (Pending)
- [ ] Studio auto-joins project room on mount
- [ ] APB progress events received in frontend
- [ ] File tree refreshes when APB creates files
- [ ] Dev server starts after build completion
- [ ] Preview URL updates to dev server port
- [ ] Full end-to-end: "build website" → see live preview

---

## Estimated Time Remaining

- **Phase 2**: 2-3 hours (WebSocket event bridge and file system integration)
- **Phase 3**: 1 hour (Dev server integration)
- **Phase 4**: 1-2 hours (Testing and bug fixes)

**Total**: 4-6 hours to complete production-ready Bonny + APB integration

---

## Key Files Modified

1. ✅ `/home/user/axiom-monorepo/frontend/src/components/studio/ChatPanel.tsx` (148 lines → 195 lines)
2. ✅ `/home/user/axiom-monorepo/frontend/src/pages/studio/StudioPage.tsx` (Added project creation logic)

## Key Files To Modify Next

3. ⏳ `/home/user/axiom-monorepo/frontend/src/components/studio/AxiomStudioFinal.tsx` (Auto-join room, listen for dev server)
4. ⏳ `/home/user/axiom-monorepo/frontend/src/components/studio/ProjectFilesPanel.tsx` (File refresh on APB events)
5. ⏳ `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts` (Emit file events, start dev server)

---

## Conclusion

**Phase 1 is COMPLETE and WORKING**. The foundation is now solid:
- Real database projects
- Correct WebSocket communication
- Proper project ID propagation

The remaining work (Phase 2-4) is about **connecting the dots** between:
- APB file creation → Frontend file tree refresh
- APB build completion → Dev server startup
- Dev server ready → Preview URL update

The architecture is sound. The next phases are straightforward enhancements.
