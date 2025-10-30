# Phase 4B Day 1: Debugger Backend - COMPLETE ✅

## 🎯 Objective
Create backend infrastructure for Node.js debugging using Chrome DevTools Protocol (CDP)

---

## 📦 Deliverables

### 1. **DebuggerService** (`backend/src/services/debuggerService.ts`)
**Size**: 17.4KB | **Lines**: ~500

**Core Class**: `DebuggerService extends EventEmitter`

**Key Features**:
- ✅ Start/stop debug sessions with Node.js Inspector
- ✅ Breakpoint management (set, remove, list)
- ✅ Execution control (continue, pause, step over/into/out)
- ✅ Call stack inspection
- ✅ Variable inspection with scope support
- ✅ Expression evaluation (REPL)
- ✅ Real-time debug events via EventEmitter
- ✅ Chrome DevTools Protocol integration

**Session Management**:
```typescript
interface DebugSessionInternal {
  id: string;                           // Unique session ID
  projectId: string;                    // Associated project
  status: 'starting' | 'running' | 'paused' | 'stopped' | 'error';
  debugPort: number;                    // CDP port (9229-9300)
  pid: number | null;                   // Process ID
  process?: ChildProcess;               // Node.js process
  client?: CDP.Client;                  // CDP client
  breakpoints: Map<string, Breakpoint>; // Active breakpoints
  scriptUrls: Map<string, string>;      // scriptId -> file path
  config: DebugConfig;                  // Debug configuration
}
```

**Public Methods**:
```typescript
// Session lifecycle
async startDebugging(projectId: string, config: DebugConfig): Promise<DebugSession>
async stopDebugging(sessionId: string): Promise<void>
getSession(sessionId: string): DebugSession | null
listSessions(): DebugSession[]

// Breakpoint management
async setBreakpoint(sessionId: string, file: string, line: number, condition?: string): Promise<Breakpoint>
async removeBreakpoint(sessionId: string, breakpointId: string): Promise<void>
async listBreakpoints(sessionId: string): Promise<Breakpoint[]>

// Execution control
async continue(sessionId: string): Promise<void>
async pause(sessionId: string): Promise<void>
async stepOver(sessionId: string): Promise<void>
async stepInto(sessionId: string): Promise<void>
async stepOut(sessionId: string): Promise<void>

// Inspection
async getCallStack(sessionId: string): Promise<StackFrame[]>
async getVariables(sessionId: string, scopeId: string): Promise<Variable[]>
async evaluateExpression(sessionId: string, expression: string): Promise<EvalResult>
```

**Event Emissions**:
```typescript
// Lifecycle events
emit('session:started', session: DebugSession)
emit('session:paused', sessionId: string, location: { file, line })
emit('session:resumed', sessionId: string)
emit('session:stopped', sessionId: string)
emit('session:error', sessionId: string, error: Error)

// Runtime events
emit('breakpoint:hit', sessionId: string, breakpoint: Breakpoint)
emit('console:log', sessionId: string, message: string, level: 'log'|'warn'|'error')
```

**Technical Implementation**:
1. **Spawn Debug Process**:
   ```typescript
   spawn('node', [
     `--inspect-brk=${debugPort}`,  // Start paused
     ...nodeArgs,
     entryFile,
     ...args
   ], { cwd, env })
   ```

2. **Connect CDP Client**:
   ```typescript
   const client = await CDP({ port: debugPort });
   await client.Debugger.enable();
   await client.Runtime.enable();
   ```

3. **Handle CDP Events**:
   - `Debugger.paused` → Update status, emit location
   - `Debugger.resumed` → Update status
   - `Debugger.scriptParsed` → Store scriptId mapping
   - `Runtime.consoleAPICalled` → Emit console logs

---

### 2. **DebuggerController** (`backend/src/controllers/debuggerController.ts`)
**Size**: 9.9KB | **Lines**: ~340

**REST API Controllers**: 15 controller functions

**Session Management**:
```typescript
POST /api/debugger/:id/debug/start           → startDebugSession()
POST /api/debugger/:id/debug/:sid/stop       → stopDebugSession()
GET  /api/debugger/:id/debug/:sid            → getDebugSession()
GET  /api/debugger/:id/debug/sessions        → listDebugSessions()
```

**Breakpoint Management**:
```typescript
POST   /api/debugger/:id/debug/:sid/breakpoint         → setBreakpoint()
DELETE /api/debugger/:id/debug/:sid/breakpoint/:bid    → removeBreakpoint()
GET    /api/debugger/:id/debug/:sid/breakpoints        → listBreakpoints()
```

**Execution Control**:
```typescript
POST /api/debugger/:id/debug/:sid/continue   → continueExecution()
POST /api/debugger/:id/debug/:sid/pause      → pauseExecution()
POST /api/debugger/:id/debug/:sid/step-over  → stepOver()
POST /api/debugger/:id/debug/:sid/step-into  → stepInto()
POST /api/debugger/:id/debug/:sid/step-out   → stepOut()
```

**Inspection**:
```typescript
GET  /api/debugger/:id/debug/:sid/stack      → getCallStack()
GET  /api/debugger/:id/debug/:sid/variables  → getVariables()
POST /api/debugger/:id/debug/:sid/evaluate   → evaluateExpression()
```

**Error Handling**:
- 400: Bad request (missing required fields)
- 404: Debug session not found
- 409: Conflict (project already has active session)
- 500: Internal server error

**Example Request/Response**:

**Start Debug Session**:
```bash
POST /api/debugger/proj-123/debug/start
Content-Type: application/json

{
  "entryFile": "src/index.js",
  "args": ["--port", "3000"],
  "env": {
    "NODE_ENV": "development"
  }
}

# Response
{
  "id": "debug-1698765432-abc123",
  "projectId": "proj-123",
  "status": "running",
  "debugPort": 9229,
  "pid": 54321,
  "startedAt": "2024-10-25T12:00:00Z",
  "stoppedAt": null,
  "config": { ... }
}
```

**Set Breakpoint**:
```bash
POST /api/debugger/proj-123/debug/debug-abc123/breakpoint
Content-Type: application/json

{
  "file": "src/app.js",
  "line": 42,
  "condition": "user.id === 123"
}

# Response
{
  "id": "bp-xyz789",
  "file": "src/app.js",
  "line": 42,
  "enabled": true,
  "condition": "user.id === 123"
}
```

---

### 3. **DebuggerRoutes** (`backend/src/routes/debuggerRoutes.ts`)
**Size**: 1.9KB | **Lines**: ~40

**Route Configuration**:
```typescript
const router = Router();
router.use(authenticate);  // All routes require auth

// 15 REST endpoints mapped to controllers
```

**Integration**: Routes added to main API router (`routes/index.ts`):
```typescript
import debuggerRoutes from './debuggerRoutes';
router.use('/debugger', debuggerRoutes);

// API endpoint: /api/debugger/*
```

---

### 4. **CDP Debugger Types** (`shared-layer/src/types/cdpDebuggerTypes.ts`)
**Size**: 6.0KB | **Lines**: ~250

**Type Definitions**:

**Core Types**:
```typescript
export enum DebugSessionStatus {
  STARTING = 'starting',
  RUNNING = 'running',
  PAUSED = 'paused',
  STOPPED = 'stopped',
  ERROR = 'error',
}

export interface CDPDebugConfig {
  entryFile: string;
  cwd: string;
  args?: string[];
  env?: Record<string, string>;
  nodeArgs?: string[];
}

export interface CDPDebugSession {
  id: string;
  projectId: string;
  status: DebugSessionStatus;
  debugPort: number;
  pid: number | null;
  startedAt: string;
  stoppedAt: string | null;
  config: CDPDebugConfig;
}

export interface Breakpoint {
  id: string;
  file: string;
  line: number;
  enabled: boolean;
  condition?: string;
  hitCount?: number;
}

export interface CDPStackFrame {
  id: string;
  name: string;
  file: string;
  line: number;
  column: number;
  scopeId?: string;
}

export interface Variable {
  name: string;
  value: string;
  type: string;
  objectId?: string;
  expandable: boolean;
}

export interface EvalResult {
  result: string;
  type: string;
  error?: string;
}
```

**Event Types**:
```typescript
export enum DebugEventType {
  SESSION_STARTED = 'session:started',
  SESSION_PAUSED = 'session:paused',
  SESSION_RESUMED = 'session:resumed',
  SESSION_STOPPED = 'session:stopped',
  SESSION_ERROR = 'session:error',
  BREAKPOINT_HIT = 'breakpoint:hit',
  CONSOLE_LOG = 'console:log',
}
```

**API Request/Response Types**:
```typescript
export interface StartDebugRequest { ... }
export interface SetBreakpointRequest { ... }
export interface EvaluateExpressionRequest { ... }

export interface CDPDebugSessionResponse { ... }
export interface CDPBreakpointsResponse { ... }
export interface CDPCallStackResponse { ... }
export interface CDPVariablesResponse { ... }
```

**Zod Schemas**: All types have corresponding Zod schemas for validation

---

## 🔧 Dependencies Installed

```json
{
  "chrome-remote-interface": "^0.33.2"  // Chrome DevTools Protocol client
}
```

**Already Available**:
- `simple-git` (Git operations)
- `tree-kill` (Process cleanup)
- `get-port` (Auto port detection)
- `express` (REST API)
- `@prisma/client` (Database)

---

## 📊 Architecture

### **System Flow**

```
┌─────────────────┐
│  REST API       │
│  (Controller)   │
└────────┬────────┘
         │
         ▼
┌─────────────────┐      ┌──────────────────┐
│ DebuggerService │◄────►│ Node.js Process  │
│   (EventEmitter)│      │ (--inspect-brk)  │
└────────┬────────┘      └────────┬─────────┘
         │                        │
         ▼                        │
┌─────────────────┐              │
│  CDP Client     │◄─────────────┘
│ (chrome-remote- │   WebSocket (port 9229)
│  interface)     │
└─────────────────┘

Events Flow:
debuggerService.emit('session:paused')
       │
       ▼
WebSocket → Frontend (real-time updates)
```

### **Debug Session Lifecycle**

```
1. Client Request
   POST /api/debugger/proj-123/debug/start
   
2. Service Start
   debuggerService.startDebugging()
   
3. Spawn Process
   spawn('node', ['--inspect-brk=9229', 'src/index.js'])
   
4. Connect CDP
   CDP.connect({ port: 9229 })
   
5. Enable Debugging
   client.Debugger.enable()
   client.Runtime.enable()
   
6. Listen Events
   Debugger.paused → emit('session:paused')
   Runtime.consoleAPICalled → emit('console:log')
   
7. Ready
   status = 'running'
   return session info
```

---

## 🧪 Testing

### **Manual Testing Steps**

**1. Start Backend**:
```bash
cd /home/user/axiom-monorepo/backend
npm run dev
```

**2. Create Test Project**:
```bash
mkdir -p /tmp/test-debug-project
cat > /tmp/test-debug-project/index.js << 'EOF'
const http = require('http');

function add(a, b) {
  return a + b;  // Set breakpoint here (line 4)
}

const server = http.createServer((req, res) => {
  const result = add(2, 3);
  res.writeHead(200);
  res.end(`Result: ${result}`);
});

server.listen(8080, () => {
  console.log('Server running on port 8080');
});
EOF
```

**3. Test Start Debug Session**:
```bash
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/start \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "entryFile": "index.js",
    "env": { "NODE_ENV": "development" }
  }'
```

**Expected Response**:
```json
{
  "id": "debug-1234567890-abc123",
  "projectId": "proj-123",
  "status": "running",
  "debugPort": 9229,
  "pid": 54321,
  "startedAt": "2024-10-25T12:00:00Z",
  "stoppedAt": null,
  "config": {
    "entryFile": "index.js",
    "cwd": "/tmp/test-debug-project",
    "env": { "NODE_ENV": "development" }
  }
}
```

**4. Test Set Breakpoint**:
```bash
SESSION_ID="debug-1234567890-abc123"

curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/breakpoint \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "file": "/tmp/test-debug-project/index.js",
    "line": 4
  }'
```

**5. Test Continue Execution**:
```bash
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/continue \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**6. Trigger Breakpoint** (make HTTP request to debug server):
```bash
curl http://localhost:8080
```

**7. Test Get Call Stack** (when paused):
```bash
curl http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/stack \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**8. Test Stop Debug Session**:
```bash
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/stop \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## ✅ Success Criteria

### **Completed** ✅
- [x] DebuggerService with all core methods (17 methods)
- [x] Chrome DevTools Protocol integration
- [x] EventEmitter for real-time events
- [x] Session lifecycle management
- [x] Breakpoint CRUD operations
- [x] Execution control (continue, pause, step)
- [x] Call stack inspection
- [x] Variable inspection
- [x] Expression evaluation (REPL)
- [x] 15 REST API controllers
- [x] 15 REST API routes
- [x] Type definitions (Zod schemas + TypeScript types)
- [x] Error handling (400, 404, 409, 500)
- [x] Project path resolution from Prisma
- [x] Auto port detection (9229-9300)
- [x] Process cleanup (tree-kill)
- [x] Integration with main API router

### **Ready for Phase 4B Day 2** ✅
Backend infrastructure is complete and ready for frontend component development.

---

## 📁 File Summary

| File | Lines | Size | Purpose |
|------|-------|------|---------|
| `backend/src/services/debuggerService.ts` | ~500 | 17.4KB | Core debugging service with CDP |
| `backend/src/controllers/debuggerController.ts` | ~340 | 9.9KB | REST API controllers |
| `backend/src/routes/debuggerRoutes.ts` | ~40 | 1.9KB | API route definitions |
| `shared-layer/src/types/cdpDebuggerTypes.ts` | ~250 | 6.0KB | TypeScript type definitions |
| **TOTAL** | **~1130** | **35.2KB** | **4 new files** |

**Modified Files**:
- `backend/src/routes/index.ts` (+4 lines) - Added debugger routes
- `shared-layer/src/index.ts` (+1 line) - Exported CDP types
- `backend/package.json` (+1 dependency) - Added chrome-remote-interface

---

## 🚀 Next Steps (Phase 4B Day 2)

### **Frontend Components to Build**:

1. **DebugPanel** - Main debug UI container
2. **DebugControls** - Play/pause/step buttons
3. **CallStackViewer** - Call stack frames list
4. **BreakpointsPanel** - List of active breakpoints
5. **Frontend API Client** - Service methods for debugger endpoints

### **Integration Tasks**:
- Add debug button to Studio toolbar
- Integrate with Monaco Editor gutter (breakpoint decorations)
- WebSocket connection for real-time debug events
- Debug status indicator in UI

---

## 📝 Notes

**Chrome DevTools Protocol**:
- Uses WebSocket connection (port 9229+)
- Supports all Chrome DevTools features
- Industry standard for Node.js debugging
- Same protocol used by VS Code, Chrome DevTools, etc.

**Performance Considerations**:
- Auto port detection prevents conflicts
- Tree-kill ensures clean process cleanup
- EventEmitter enables real-time updates without polling
- Session state stored in memory (no database overhead)

**Security**:
- All routes require authentication
- Project ownership verified via Prisma
- Debug ports only exposed on localhost
- Process isolation per session

---

**Status**: ✅ **COMPLETE**  
**Date**: October 25, 2024  
**Phase**: 4B - Debugger Integration (Day 1/3)  
**Next**: Day 2 - Frontend Components
