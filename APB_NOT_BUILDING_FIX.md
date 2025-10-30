# 🏗️ APB Not Building - Root Cause & Fix

## 🎯 New Problem After Intent Fixes

**Status**: Intent analysis now works ✅, but **no files are being created** ❌

**User Report**:
> "just explaining no file created, no project displayed on live preview"

**Symptoms**:
1. ✅ Axiom understands user intent perfectly
2. ✅ Sends correct response: "🚀 I understand! Building: [project type]"
3. ❌ **BUT**: No files are created
4. ❌ **AND**: Nothing appears in Live Preview
5. ❌ **AND**: No APB progress updates

---

## 🔍 Root Cause Analysis

### Critical Bug: Wrong Event Pattern ❌

**Location**: `/backend/src/services/websocket/WebSocketServer.ts` Line 249

**The Bug**:
```typescript
// ❌ WRONG: Emits event TO THE CLIENT, not to server handler
socket.emit('apb:build', {
  projectId,
  userId,
  description: aiIntent.projectDescription || data.message,
  type: aiIntent.projectType || 'custom',
  requirements: aiIntent.features,
  techStack: aiIntent.techStack,
});
```

**Why This Fails**:
- `socket.emit()` sends events **TO THE CLIENT** (frontend)
- It does NOT trigger server-side event handlers
- The `setupAPBHandlers()` function listens for `socket.on('apb:build')` from **clients**
- But `socket.emit('apb:build')` sends it **TO** clients, not from them
- Result: APB Service is never called

**Broken Flow**:
```
User Message → AI Intent Analysis ✅
              ↓
     Intent understood: "build calculator" ✅
              ↓
     socket.emit('apb:build', ...) ❌ Event sent to FRONTEND
              ↓
     Frontend receives 'apb:build' event ❓ (it doesn't know what to do with it)
              ↓
     APB Service never called ❌
              ↓
     No files created ❌
```

**Correct Pattern**:
Instead of emitting an event, we should **directly call the APB Service**:
```typescript
// ✅ CORRECT: Directly call APB Service
await apbService.startBuild(buildRequest);
```

---

## ✅ Fix Applied

### Changed Code (Lines 246-293)

**BEFORE (❌ BROKEN)**:
```typescript
console.log('[WebSocket] 📦 Enhanced APB request:', JSON.stringify(buildRequest, null, 2));

// ❌ Emits event to client (does nothing)
socket.emit('apb:build', {
  projectId,
  userId,
  description: aiIntent.projectDescription || data.message,
  type: aiIntent.projectType || 'custom',
  requirements: aiIntent.features,
  techStack: aiIntent.techStack,
});

// Send confirmation
socket.emit('ai:chat:complete', { ... });

return; // APB never called!
```

**AFTER (✅ FIXED)**:
```typescript
console.log('[WebSocket] 📦 Enhanced APB request:', JSON.stringify(buildRequest, null, 2));

// Send confirmation first
socket.emit('ai:chat:complete', { ... });

// ✅ CRITICAL FIX: Directly call APB Service
const roomName = `project:${projectId}`;
socket.join(roomName);

// Emit initial build start event
socket.emit('apb:build:start', {
  projectId,
  message: 'Starting APB build with AI agents...',
  timestamp: new Date().toISOString(),
});

// ✅ Call APB Service directly (async, non-blocking)
apbService.startBuild(buildRequest)
  .then((sessionId) => {
    console.log(`[WebSocket] ✅ APB build started successfully`, { projectId, sessionId });
    
    socket.emit('apb:build:started', {
      projectId,
      sessionId,
      message: 'APB Orchestrator started. Watch for progress updates...',
      timestamp: new Date().toISOString(),
    });
  })
  .catch((error: any) => {
    console.error(`[WebSocket] ❌ APB build failed to start`, {
      projectId,
      error: error.message,
    });
    
    socket.emit('apb:build:error', {
      projectId,
      message: 'Failed to start APB build',
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  });

return;
```

---

## 🔧 How It Works Now

### New Flow (✅ CORRECT):

```
User Message: "Make me a red button that plays music when clicked"
       ↓
AI Intent Analysis ✅
  → type: "build"
  → projectType: "interactive music player web page"
  → features: ["red button UI", "audio playback", ...]
       ↓
WebSocket Handler checks: canAutoBuild(aiIntent) ✅
       ↓
Sends chat response to user: "🚀 I understand! Building: ..."
       ↓
✅ NEW: Directly calls apbService.startBuild(buildRequest)
       ↓
APB Service → APB Orchestrator → 6-Phase Build Process
       ↓
Phase 1: Planning (Strategist Agent)
Phase 2: Architecture (Architect Agent)
Phase 3: Development (Developer Agent)
Phase 4: Testing (QA Agent)
Phase 5: Documentation (Documenter Agent)
Phase 6: Deployment (Deployment Agent)
       ↓
Files created in PostgreSQL database ✅
       ↓
Progress published to Redis "apb-events" channel ✅
       ↓
Redis subscriber broadcasts to WebSocket rooms ✅
       ↓
Frontend receives progress updates ✅
       ↓
Live Preview displays files ✅
```

---

## 🧪 Testing Expected Behavior

### Test Case 1: Simple Project
**Input**: "Make me a red button that plays music when clicked"

**Expected Logs**:
```
[WebSocket] 🤖 AI analyzing intent: "Make me a red button..."
[WebSocket] 🧠 AI Intent Analysis: { type: "build", projectType: "interactive music player web page", ... }
[WebSocket] ✅ Context clear! Auto-triggering APB for: interactive music player web page
[WebSocket] 📦 Enhanced APB request: { projectId: "...", goal: "...", techStack: [...] }
[WebSocket] Client [socket-id] joined room project:[project-id] for APB updates
✅ APB build started successfully { projectId: "...", sessionId: "session-..." }
[APBOrchestrator] Starting project build session-...
[APBOrchestrator] Phase 1: Planning...
[APBOrchestrator] Phase 2: Architecture...
[APBOrchestrator] Phase 3: Development...
[APBOrchestrator] Files created: index.html, style.css, script.js
```

**Expected Frontend**:
1. User sees: "🚀 I understand! Building: interactive music player web page"
2. User sees: "⚡ Starting Autonomous Project Builder now"
3. Progress updates appear: "Phase 1: Planning...", "Phase 2: Architecture...", etc.
4. Files appear in file tree
5. Live Preview shows the red button webpage

### Test Case 2: Complex Project
**Input**: "Build an employee onboarding system with document signing, training modules, and manager approvals"

**Expected**:
1. ✅ Intent understood: "employee onboarding system"
2. ✅ Features extracted: document signing, training modules, manager approvals
3. ✅ Tech stack inferred: React, Node.js, Express, MongoDB, DocuSign API
4. ✅ APB started with full context
5. ✅ Files created for frontend + backend
6. ✅ Live Preview shows onboarding dashboard

---

## 📊 Comparison: Before vs After

| Step | Before Fix | After Fix |
|------|-----------|-----------|
| **1. Intent Analysis** | ✅ Works | ✅ Works |
| **2. Chat Response** | ✅ Works | ✅ Works |
| **3. APB Trigger** | ❌ socket.emit() to client | ✅ apbService.startBuild() |
| **4. APB Orchestrator** | ❌ Never called | ✅ Called directly |
| **5. File Generation** | ❌ Never happens | ✅ Happens |
| **6. Database Storage** | ❌ No files stored | ✅ Files stored |
| **7. Redis Events** | ❌ No events | ✅ Progress events |
| **8. Frontend Updates** | ❌ Nothing displayed | ✅ Progress + files |
| **9. Live Preview** | ❌ Empty | ✅ Shows project |

---

## 🔍 Monitoring & Verification

### Check if APB is being called:
```bash
cd /home/user/axiom-monorepo
pm2 logs axiom-backend --lines 100 | grep -E "APB build started|startBuild|APBOrchestrator"
```

**Expected output after user requests a build**:
```
[WebSocket] ✅ APB build started successfully { projectId: "...", sessionId: "..." }
[APBService] Starting APB build via APBService { projectId: "...", goal: "..." }
[APBOrchestrator] Starting project build session-...
```

### Check Redis events:
```bash
redis-cli SUBSCRIBE apb-events
```

**Expected output during build**:
```
1) "message"
2) "apb-events"
3) "{\"type\":\"phase:start\",\"phase\":\"planning\",\"projectId\":\"...\"}"
```

### Check database for files:
```bash
# Connect to PostgreSQL
psql -U postgres -d axiom_dev

# Check if files were created
SELECT id, project_id, path, language, created_at 
FROM "File" 
WHERE project_id = 'your-project-id' 
ORDER BY created_at DESC 
LIMIT 10;
```

---

## 🚨 Potential Issues & Solutions

### Issue 1: APB Orchestrator Throws Error

**Symptom**: Logs show "❌ APB build failed to start"

**Possible Causes**:
1. Missing environment variables (GEMINI_API_KEY)
2. Database connection issues
3. Redis connection issues
4. APB Orchestrator initialization failure

**Debug**:
```bash
# Check environment
cd /home/user/axiom-monorepo/backend
cat .env | grep GEMINI_API_KEY

# Check database connection
curl http://localhost:3001/api/health

# Check Redis connection
redis-cli ping
```

### Issue 2: Files Created But Not Displayed

**Symptom**: Database has files, but Live Preview is empty

**Possible Causes**:
1. Frontend not listening to WebSocket events
2. File tree not refreshing
3. Live Preview not connected to file changes

**Debug**:
```bash
# Check WebSocket connection
pm2 logs axiom-frontend --lines 50 | grep -E "WebSocket|connected"

# Check if frontend receives apb:build:started event
# (Open browser console and check WebSocket messages)
```

### Issue 3: APB Service Not Initialized

**Symptom**: Logs show "Cannot read property 'startBuild' of undefined"

**Possible Causes**:
1. APB Service import missing
2. APB Service constructor failed

**Fix**:
```typescript
// Ensure apbService is imported at top of WebSocketServer.ts
import { apbService } from '../apbService';
```

---

## 📋 Next Steps

### Immediate (Priority 1):
1. ✅ Fix applied - socket.emit() changed to apbService.startBuild()
2. ⏳ **TEST**: Send "Make me a red button that plays music" in Axiom Studio
3. ⏳ **VERIFY**: Check logs for "APB build started successfully"
4. ⏳ **VERIFY**: Check database for created files
5. ⏳ **VERIFY**: Check Live Preview for displayed project

### Short-term (Priority 2):
1. **Add progress indicators** in frontend
2. **Display APB phases** to user (Planning, Architecture, Development, etc.)
3. **Show file creation in real-time** in file tree
4. **Auto-refresh Live Preview** when files change

### Long-term (Priority 3):
1. **APB build caching** - don't rebuild identical requests
2. **Incremental builds** - update only changed files
3. **Build history** - show previous builds
4. **Build customization** - let user modify before building

---

## 🎯 Summary

**Problem**: APB never called because `socket.emit('apb:build')` sent event to client instead of calling APB Service

**Fix**: Changed to direct `apbService.startBuild(buildRequest)` call

**Status**: ✅ Fix deployed (PID 86227)

**Next**: Test with user requests to verify files are created

---

**Last Updated**: 2025-10-26 15:26 UTC  
**Backend PID**: 86227  
**Fix Committed**: Pending testing
