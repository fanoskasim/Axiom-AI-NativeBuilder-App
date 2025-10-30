# Phase 4B: Debugger Integration - Quick Start Guide

## 🎯 What We Built (Day 1)

**Backend debugging infrastructure using Chrome DevTools Protocol**

### **Files Created**
```
backend/src/
├── services/debuggerService.ts       (17.4KB) ✅
├── controllers/debuggerController.ts  (9.9KB) ✅
└── routes/debuggerRoutes.ts          (1.9KB) ✅

shared-layer/src/types/
└── cdpDebuggerTypes.ts               (6.0KB) ✅
```

---

## 🚀 API Endpoints

### **Start Debug Session**
```bash
POST /api/debugger/:projectId/debug/start
{
  "entryFile": "src/index.js",
  "args": ["--port", "3000"],
  "env": { "NODE_ENV": "dev" },
  "nodeArgs": ["--require", "./dotenv.js"]
}

Response:
{
  "id": "debug-1698765432-abc123",
  "projectId": "proj-123",
  "status": "running",
  "debugPort": 9229,
  "pid": 54321,
  "startedAt": "2024-10-25T12:00:00Z",
  "config": { ... }
}
```

### **Set Breakpoint**
```bash
POST /api/debugger/:projectId/debug/:sessionId/breakpoint
{
  "file": "/path/to/src/app.js",
  "line": 42,
  "condition": "user.id === 123"  // Optional
}

Response:
{
  "id": "bp-xyz789",
  "file": "/path/to/src/app.js",
  "line": 42,
  "enabled": true,
  "condition": "user.id === 123"
}
```

### **Execution Control**
```bash
POST /api/debugger/:projectId/debug/:sessionId/continue   # Resume
POST /api/debugger/:projectId/debug/:sessionId/pause      # Pause
POST /api/debugger/:projectId/debug/:sessionId/step-over  # Next line
POST /api/debugger/:projectId/debug/:sessionId/step-into  # Enter function
POST /api/debugger/:projectId/debug/:sessionId/step-out   # Exit function
```

### **Inspection**
```bash
GET /api/debugger/:projectId/debug/:sessionId/stack
Response: { "stack": [ { id, name, file, line, column, scopeId }, ... ] }

GET /api/debugger/:projectId/debug/:sessionId/variables?scopeId=SCOPE_ID
Response: { "variables": [ { name, value, type, objectId, expandable }, ... ] }

POST /api/debugger/:projectId/debug/:sessionId/evaluate
{ "expression": "user.name + ' is ' + user.age" }
Response: { "result": "Alice is 25", "type": "string" }
```

### **Session Management**
```bash
GET  /api/debugger/:projectId/debug/:sessionId           # Get session info
GET  /api/debugger/:projectId/debug/sessions             # List all sessions
POST /api/debugger/:projectId/debug/:sessionId/stop      # Stop session
```

---

## 🔧 Usage Examples

### **Basic Debug Session**
```typescript
import debuggerService from './services/debuggerService';

// Start debugging
const session = await debuggerService.startDebugging('proj-123', {
  entryFile: 'src/index.js',
  cwd: '/path/to/project',
});

// Set breakpoint
const breakpoint = await debuggerService.setBreakpoint(
  session.id,
  '/path/to/project/src/app.js',
  42
);

// Continue execution
await debuggerService.continue(session.id);

// When paused at breakpoint:
const stack = await debuggerService.getCallStack(session.id);
const variables = await debuggerService.getVariables(session.id, stack[0].scopeId);

// Evaluate expression
const result = await debuggerService.evaluateExpression(
  session.id,
  'user.name'
);
console.log(result.result); // "Alice"

// Stop debugging
await debuggerService.stopDebugging(session.id);
```

### **Listen to Debug Events**
```typescript
import debuggerService from './services/debuggerService';

debuggerService.on('session:started', (session) => {
  console.log('Debug session started:', session.id);
});

debuggerService.on('session:paused', (sessionId, location) => {
  console.log(`Paused at ${location.file}:${location.line}`);
});

debuggerService.on('session:resumed', (sessionId) => {
  console.log('Execution resumed:', sessionId);
});

debuggerService.on('breakpoint:hit', (sessionId, breakpoint) => {
  console.log('Breakpoint hit:', breakpoint);
});

debuggerService.on('console:log', (sessionId, message, level) => {
  console.log(`[${level}] ${message}`);
});
```

---

## 📦 Types Reference

### **CDPDebugSession**
```typescript
interface CDPDebugSession {
  id: string;                          // Session ID
  projectId: string;                   // Project ID
  status: DebugSessionStatus;          // starting|running|paused|stopped|error
  debugPort: number;                   // CDP port (9229+)
  pid: number | null;                  // Process ID
  startedAt: string;                   // ISO timestamp
  stoppedAt: string | null;            // ISO timestamp
  config: CDPDebugConfig;              // Debug configuration
}
```

### **Breakpoint**
```typescript
interface Breakpoint {
  id: string;                          // Breakpoint ID (from CDP)
  file: string;                        // Absolute file path
  line: number;                        // Line number (1-indexed)
  enabled: boolean;                    // Active status
  condition?: string;                  // Conditional expression
  hitCount?: number;                   // Times hit
}
```

### **CDPStackFrame**
```typescript
interface CDPStackFrame {
  id: string;                          // Frame ID (for CDP)
  name: string;                        // Function name
  file: string;                        // File path
  line: number;                        // Line number (1-indexed)
  column: number;                      // Column number (0-indexed)
  scopeId?: string;                    // Scope ID for variables
}
```

### **Variable**
```typescript
interface Variable {
  name: string;                        // Variable name
  value: string;                       // Formatted value
  type: string;                        // Type (string, number, object, ...)
  objectId?: string;                   // For expandable objects
  expandable: boolean;                 // Can be expanded
}
```

---

## 🧪 Quick Test

### **1. Create Test Script**
```bash
mkdir -p /tmp/test-debug
cat > /tmp/test-debug/app.js << 'EOF'
function fibonacci(n) {
  if (n <= 1) return n;
  return fibonacci(n - 1) + fibonacci(n - 2);
}

console.log('Fib(5) =', fibonacci(5));
console.log('Fib(10) =', fibonacci(10));
EOF
```

### **2. Start Backend**
```bash
cd /home/user/axiom-monorepo/backend
npm run dev
```

### **3. Test API (with curl)**
```bash
# Start debug session
SESSION_ID=$(curl -X POST http://localhost:3000/api/debugger/proj-123/debug/start \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer TOKEN" \
  -d '{"entryFile": "app.js", "cwd": "/tmp/test-debug"}' \
  | jq -r '.id')

echo "Session ID: $SESSION_ID"

# Set breakpoint on line 2 (inside fibonacci)
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/breakpoint \
  -H "Content-Type: application/json" \
  -d '{"file": "/tmp/test-debug/app.js", "line": 2}'

# Continue execution
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/continue

# Get call stack (when paused)
curl http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/stack

# Step over
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/step-over

# Evaluate expression
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/evaluate \
  -H "Content-Type: application/json" \
  -d '{"expression": "n"}'

# Stop session
curl -X POST http://localhost:3000/api/debugger/proj-123/debug/$SESSION_ID/stop
```

---

## 🎨 Architecture Quick View

```
Frontend Components (Day 2 - Next) ──► REST API
                                       │
                                       ▼
                              ┌────────────────┐
                              │DebugController │ 15 endpoints
                              └───────┬────────┘
                                      │
                                      ▼
                              ┌────────────────┐
                              │DebuggerService │ 17 methods
                              │ (EventEmitter) │ 7 events
                              └───────┬────────┘
                                      │
                                      ▼
                              ┌────────────────┐
                              │   CDP Client   │
                              │  (WebSocket)   │
                              └───────┬────────┘
                                      │
                                      ▼
                              ┌────────────────┐
                              │ Node.js Process│
                              │ (--inspect-brk)│
                              └────────────────┘
```

---

## 📚 Documentation

- **Complete Specs**: `PHASE4B_DAY1_DEBUGGER_BACKEND_COMPLETE.md`
- **Progress Summary**: `PHASE4B_SUMMARY.md`
- **This Guide**: `PHASE4B_QUICK_START.md`

---

## 🚀 Next: Day 2 Frontend

**What's Next**:
1. Frontend API client (`frontend/src/services/modules/debugger.ts`)
2. DebugPanel component
3. DebugControls component
4. CallStackViewer component
5. BreakpointsPanel component

**Say "proceed" to start Phase 4B Day 2!**

---

**Status**: ✅ Day 1 Complete | 🔄 Day 2 Ready
