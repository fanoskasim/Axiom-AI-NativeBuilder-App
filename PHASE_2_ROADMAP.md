# Phase 2 Roadmap: Backend Services Implementation

## Overview

Phase 2 focuses on implementing the actual backend services that will power the Replit-style IDE. Phase 1 established all contracts and APIs with placeholder responses. Phase 2 will replace those placeholders with real, working implementations.

**Timeline:** 1.5-2 weeks (7-11 days)
**Dependencies:** Phase 1 complete ✅
**Complexity:** Medium-High (involves process management, PTY, and file system operations)

---

## What Phase 2 Will Deliver

### 1. ProcessManager Service (2-3 days)
**Purpose:** Manage dev server, build, test, and lint processes

**Features:**
- Spawn Node.js child processes
- Monitor process lifecycle (starting, running, stopped, crashed)
- Capture stdout/stderr as console logs
- Handle process termination (SIGTERM, SIGKILL)
- Port management and conflict resolution
- Environment variable injection
- Working directory management

**Technical Approach:**
- Use Node.js `child_process.spawn()` for process creation
- Use `tree-kill` npm package for reliable process termination
- Stream stdout/stderr to console logs with timestamps
- Store process metadata in memory (optional: Prisma table)
- Emit WebSocket events for real-time status updates

**Files to Create:**
- `backend/src/services/processManager.ts` (~8-10KB)
- `backend/src/services/portManager.ts` (~2-3KB)
- Update `backend/src/controllers/studioController.ts` (integrate service)

**Success Criteria:**
- ✅ Can start `npm run dev` for a project
- ✅ Console logs stream to frontend
- ✅ Can stop process gracefully or forcefully
- ✅ Port conflicts detected and handled
- ✅ Process crashes detected and reported

---

### 2. TerminalService (2-3 days)
**Purpose:** Provide real PTY terminals in the browser

**Features:**
- Create PTY (pseudo-terminal) sessions using node-pty
- Handle terminal input/output with xterm.js protocol
- Resize terminal on window resize
- Multiple concurrent terminal sessions
- Terminal session persistence (reconnection)
- Working directory per terminal
- Shell selection (bash, zsh, sh)

**Technical Approach:**
- Use `node-pty` npm package for PTY creation
- Store terminal sessions in memory with Map<terminalId, PTY>
- WebSocket for bidirectional terminal I/O
- Handle PTY lifecycle (spawn, data, exit)
- Implement terminal resize with PTY.resize()
- Clean up terminals on disconnect

**Files to Create:**
- `backend/src/services/terminalService.ts` (~10-12KB)
- `backend/src/services/websocket/terminalHandler.ts` (~5-6KB)
- Update `backend/src/controllers/studioController.ts` (integrate service)
- Update `backend/src/services/webSocketService.ts` (add terminal events)

**NPM Dependencies to Add:**
- `node-pty` - PTY bindings for Node.js
- `node-pty-prebuilt-multiarch` - Prebuilt binaries (fallback)

**Success Criteria:**
- ✅ Can create terminal and see bash prompt
- ✅ Can type commands and see output
- ✅ Terminal supports colors and formatting (xterm compatible)
- ✅ Can resize terminal
- ✅ Multiple terminals work independently
- ✅ Terminal sessions clean up on close

---

### 3. SearchService (1-2 days)
**Purpose:** Fast file search (find-in-files) using ripgrep

**Features:**
- Full-text search across project files
- Regex support
- Case-sensitive/insensitive search
- Whole word matching
- Include/exclude patterns (glob)
- Fast performance with ripgrep
- Result limiting and pagination
- Context lines around matches

**Technical Approach:**
- Use `child_process.spawn()` to run ripgrep binary
- Parse ripgrep JSON output
- Convert to SearchResult schema format
- Handle search timeout and cancellation
- Respect .gitignore patterns
- Cache recent searches (optional)

**Files to Create:**
- `backend/src/services/searchService.ts` (~6-8KB)
- Update `backend/src/controllers/studioController.ts` (integrate service)

**System Dependencies:**
- `ripgrep` binary (install on backend server)
- Fallback to simple grep if ripgrep unavailable

**Success Criteria:**
- ✅ Can search for text across project files
- ✅ Regex patterns work correctly
- ✅ Results include file path, line number, and match context
- ✅ Search completes in <1 second for typical projects
- ✅ Respects include/exclude patterns

---

### 4. WebSocket Real-Time Events (1 day)
**Purpose:** Push updates to frontend in real-time

**Features:**
- Process status changes (started, stopped, crashed)
- Console log streaming
- Terminal output streaming
- File change notifications (optional)
- Search progress updates

**Technical Approach:**
- Extend existing WebSocketService
- Add event handlers for studio events
- Use room-based broadcasting (`project:${projectId}`)
- Define event payload schemas in studioContracts
- Handle connection/disconnection gracefully

**Files to Update:**
- `backend/src/services/webSocketService.ts` (add studio event handlers)
- `backend/src/services/processManager.ts` (emit events)
- `backend/src/services/terminalService.ts` (emit events)
- `shared-layer/src/contracts/studioContracts.ts` (event payloads if needed)

**Event Types:**
```typescript
// Already defined in studioContracts.ts
StudioEventType.PROCESS_STARTED
StudioEventType.PROCESS_STOPPED
StudioEventType.PROCESS_ERROR
StudioEventType.PROCESS_OUTPUT
StudioEventType.TERMINAL_DATA
StudioEventType.TERMINAL_CREATED
StudioEventType.TERMINAL_CLOSED
```

**Success Criteria:**
- ✅ Console logs appear in real-time
- ✅ Process status updates immediately
- ✅ Terminal output streams smoothly
- ✅ No message loss or duplication
- ✅ Handles client reconnection

---

### 5. Database Schema Updates (Optional, 1 day)
**Purpose:** Persist process and terminal session data

**Decision:** Only needed if we want to:
- Restore processes/terminals after server restart
- Show historical process runs
- Audit terminal sessions

**For Phase 2, we'll use in-memory storage:**
- ProcessManager stores processes in Map
- TerminalService stores terminals in Map
- Console logs stored in memory with max size
- State lost on server restart (acceptable for Phase 2)

**Future consideration:** Add Prisma models in Phase 3+ if persistence needed.

---

## Implementation Order

### Week 1: Core Services

**Day 1-3: ProcessManager**
1. Create ProcessManager service skeleton
2. Implement process spawning
3. Implement stdout/stderr capture
4. Implement process termination
5. Integrate with studioController
6. Test with npm run dev

**Day 4-6: TerminalService**
1. Install node-pty dependencies
2. Create TerminalService skeleton
3. Implement PTY creation
4. Implement WebSocket terminal I/O
5. Integrate with studioController
6. Test with interactive bash session

**Day 7: SearchService**
1. Install ripgrep on server
2. Create SearchService
3. Implement ripgrep integration
4. Parse results to SearchResult schema
5. Integrate with studioController
6. Test regex and glob patterns

### Week 2: Integration & Polish

**Day 8-9: WebSocket Integration**
1. Add studio event handlers to WebSocketService
2. Emit events from ProcessManager
3. Emit events from TerminalService
4. Test real-time updates
5. Handle edge cases (reconnection, etc.)

**Day 10-11: Testing & Bug Fixes**
1. Integration testing
2. Load testing (multiple processes/terminals)
3. Memory leak detection
4. Error handling improvements
5. Documentation updates

---

## Technical Challenges & Solutions

### Challenge 1: Process Management on Windows
**Problem:** Windows handles processes differently than Unix

**Solution:**
- Use `tree-kill` package for cross-platform process termination
- Test on both Windows and Unix systems
- Handle platform-specific shell commands

### Challenge 2: PTY on Windows
**Problem:** node-pty has limited Windows support

**Solution:**
- Use `node-pty` with winpty backend on Windows
- Provide fallback to simple command execution if PTY fails
- Document Windows limitations

### Challenge 3: Port Conflicts
**Problem:** Multiple dev servers trying to use same port

**Solution:**
- Implement PortManager to track port usage
- Auto-assign available ports if requested port is busy
- Use `get-port` npm package for finding free ports

### Challenge 4: Memory Leaks
**Problem:** Long-running processes and terminals can leak memory

**Solution:**
- Implement max console log buffer size
- Clean up terminated processes/terminals
- Periodic cleanup of orphaned sessions
- Monitor memory usage in production

### Challenge 5: Security
**Problem:** Terminal and process execution pose security risks

**Solution:**
- Validate all file paths (prevent directory traversal)
- Limit process execution to project directories
- Sanitize terminal input (prevent command injection)
- Rate limit process/terminal creation
- Audit all shell commands (log to AuditLog table)

---

## NPM Dependencies to Add

```json
{
  "dependencies": {
    "node-pty": "^1.0.0",
    "tree-kill": "^1.2.2",
    "get-port": "^7.0.0"
  }
}
```

**Installation:**
```bash
cd backend
npm install node-pty tree-kill get-port
```

**Note:** node-pty requires native compilation. May need:
- Python 3.x
- C++ build tools (Visual Studio on Windows, build-essential on Linux)
- node-gyp

---

## System Requirements

### Backend Server Requirements:
- Node.js 18+ (for native ES modules support)
- 2GB+ RAM (for running dev servers)
- Linux/macOS preferred (Windows supported with limitations)
- ripgrep installed (`brew install ripgrep` or `apt-get install ripgrep`)
- PTY support (native on Unix, winpty on Windows)

### Development Environment:
- Git installed
- Node.js and npm
- Terminal access
- Write permissions to project directories

---

## Testing Strategy

### Unit Tests:
- ProcessManager: spawn, capture output, terminate
- TerminalService: PTY lifecycle, resize, I/O
- SearchService: ripgrep integration, result parsing

### Integration Tests:
- Start dev server → see logs → stop server
- Create terminal → run commands → see output
- Search files → verify results match expected

### Manual Testing Checklist:
- [ ] Start npm run dev for a React project
- [ ] See console logs in real-time
- [ ] Stop dev server gracefully
- [ ] Create terminal and run `ls` command
- [ ] Type in terminal and see output
- [ ] Resize terminal window
- [ ] Search for "function" in project files
- [ ] Verify search results are accurate
- [ ] Test with multiple concurrent processes
- [ ] Test with multiple concurrent terminals
- [ ] Test port conflict handling
- [ ] Test process crash handling
- [ ] Test memory usage over time

---

## Frontend Integration (Phase 3 Preview)

Once Phase 2 services are complete, Phase 3 will build the UI:

**Phase 3 Components to Build:**
1. **OutputPanel** - Tabbed panel with Preview, Console, Terminal, Logs
2. **ConsoleTab** - Display console logs with filtering
3. **TerminalTab** - xterm.js integration for terminal I/O
4. **PreviewTab** - iframe with dev server preview
5. **HeaderControls** - Run/Stop/Deploy buttons
6. **ProcessIndicator** - Show running process status

---

## Success Criteria for Phase 2

### ProcessManager ✅
- [ ] Can start any npm script
- [ ] Console logs stream in real-time
- [ ] Can stop process with SIGTERM
- [ ] Can force kill with SIGKILL
- [ ] Port conflicts handled gracefully
- [ ] Process crashes detected and reported
- [ ] Multiple processes can run concurrently
- [ ] Memory usage is stable

### TerminalService ✅
- [ ] Can create PTY terminal
- [ ] Terminal is interactive (type commands, see output)
- [ ] Terminal supports colors and formatting
- [ ] Can resize terminal
- [ ] Multiple terminals work independently
- [ ] Terminals clean up on close
- [ ] Works on Linux/macOS (Windows best-effort)

### SearchService ✅
- [ ] Can search for text in files
- [ ] Regex patterns work
- [ ] Case-sensitive/insensitive works
- [ ] Include/exclude patterns work
- [ ] Results are accurate
- [ ] Search is fast (<1s for typical projects)

### WebSocket Events ✅
- [ ] Console logs stream to frontend
- [ ] Process status updates in real-time
- [ ] Terminal output streams smoothly
- [ ] No message loss
- [ ] Handles reconnection gracefully

---

## Risk Assessment

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| node-pty build fails | Medium | High | Provide prebuilt binaries, document build requirements |
| PTY doesn't work on Windows | High | Medium | Provide fallback to simple command execution |
| Memory leaks from long-running processes | Medium | High | Implement cleanup, monitoring, buffer limits |
| Process zombie (can't kill) | Low | Medium | Use tree-kill, platform-specific kill commands |
| ripgrep not installed | Medium | Low | Fallback to Node.js file search (slower but works) |
| Port conflicts | Medium | Low | Use get-port to find available ports |
| Security vulnerabilities | Medium | High | Input validation, sandboxing, audit logging |

---

## After Phase 2: What's Next?

### Phase 3: Replit-Style UI (Week 2-3)
- Build 3-panel layout (Sidebar | Editor | Output)
- Create OutputPanel with tabs
- Integrate xterm.js for terminal UI
- Build preview iframe with hot reload
- Create HeaderControls (Run/Stop buttons)

### Phase 4: Preview & Hot Reload (Week 3-4)
- Implement live preview in iframe
- File watcher for hot reload
- Auto-refresh on file save
- Dev server proxy configuration

### Phase 5: AI Integration (Week 3-4)
- Move Chat to Sidebar tab
- AI context menu in Monaco
- Inline AI suggestions
- Error auto-fix

### Phase 6: Polish (Week 4-5)
- SearchTab UI
- PackagesTab UI
- Command Palette (Ctrl+K)
- Performance optimization
- Testing and bug fixes

---

## Conclusion

Phase 2 will transform the placeholder APIs from Phase 1 into fully functional backend services. By the end of Phase 2, developers will be able to:

✅ Start dev servers and see real-time console output
✅ Use interactive terminals in the browser
✅ Search across project files quickly
✅ Manage multiple processes and terminals concurrently

This establishes the foundation for the Replit-style IDE experience in Phase 3.

**Estimated Completion:** 1.5-2 weeks after Phase 1 approval
**Status:** Ready to begin after Phase 1 review ✅
