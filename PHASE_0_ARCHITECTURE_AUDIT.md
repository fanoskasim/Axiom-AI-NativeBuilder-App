# 📊 PHASE 0: Architecture Audit & Migration Plan

**Date**: 2025-10-25  
**Status**: ✅ COMPLETE  
**Next Phase**: Phase 1 - Shared-Layer Contract Integration

---

## 🎯 Executive Summary

This audit analyzes the current Axiom Studio architecture to plan the transformation into a Replit-style, AI-native IDE. The system has a solid foundation with proper microservice architecture, shared-layer contracts, and Git integration already in place.

**Key Findings:**
- ✅ Strong foundation with shared-layer architecture
- ✅ Backend properly uses contracts in most places
- ⚠️ Frontend has minimal shared-layer usage (needs expansion)
- ✅ Comprehensive backend services (Git, Files, Projects, AI Engine)
- ❌ UI needs restructuring (remove visualizations, add Replit-style panels)
- ✅ WebSocket infrastructure ready for real-time features

---

## 📐 Current Architecture Map

### **System Architecture**

```
┌─────────────────────────────────────────────────────────────────┐
│                    AXIOM MONOREPO                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐      ┌──────────────┐      ┌──────────────┐  │
│  │   Frontend   │◄────►│   Backend    │◄────►│  AI Engine   │  │
│  │  React/TS    │ WS   │  Node/TS     │ HTTP │  Python      │  │
│  │  Port: 3000  │      │  Port: 3001  │      │  Port: 8000  │  │
│  └──────────────┘      └──────────────┘      └──────────────┘  │
│         │                      │                      │          │
│         └──────────────────────┴──────────────────────┘          │
│                                │                                 │
│                        ┌───────▼────────┐                        │
│                        │  Shared Layer  │                        │
│                        │   TypeScript   │                        │
│                        │   - Contracts  │                        │
│                        │   - Types      │                        │
│                        │   - Schemas    │                        │
│                        │   - Zod        │                        │
│                        └────────────────┘                        │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

---

## 📦 Shared-Layer Contract Usage Analysis

### **Shared-Layer Exports**

**Available Contracts:**
- ✅ `apiContracts` - API responses, pagination, health checks
- ✅ `agentContracts` - Agent types, tasks, execution
- ✅ `projectContracts` - Projects, files, status
- ✅ `apbContracts` - APB build, phases, blueprints
- ✅ `memoryContracts` - Memory storage, retrieval
- ✅ `aiEngineContracts` - AI execution, council, healing
- ✅ `billingContracts` - Subscriptions, usage, plans
- ✅ `paymentContracts` - Stripe, PayPal, payment methods
- ✅ `policyContracts` - Access control, policies

**Available Types:**
- ✅ `AgentType`, `AgentStatus` (enums)
- ✅ `ProjectStatus`, `APBPhase` (enums)
- ✅ `MemoryType`, `ErrorCode` (enums)
- ✅ `logger`, `metrics`, `tracing` (observability)

### **Backend Usage Analysis** ✅ GOOD

**Controllers Using Shared-Layer:**
- ✅ `authController.ts` - Uses `UserRegistrationSchema`, `UserLoginSchema`, `ErrorCode`
- ✅ `projectController.ts` - Uses `ProjectCreateRequestSchema`, `ProjectUpdateRequestSchema`
- ✅ `apbController.ts` - Uses `APBBuildRequestSchema`
- ✅ `agentController.ts` - Uses `AgentType`, `AgentStatus`, `logger`
- ✅ `billingController.ts` - Uses `logger`
- ✅ All controllers use `logger` from shared-layer

**Services Using Shared-Layer:**
- ✅ `projectService.ts` - Uses project contracts
- ✅ `agentService.ts` - Uses agent contracts
- ✅ `memoryService.ts` - Uses memory contracts
- ✅ `billingService.ts` - Uses `SubscriptionPlanSchema`
- ✅ `embeddingService.ts` - Uses `VectorEmbeddingSchema`

**Middleware Using Shared-Layer:**
- ✅ `authMiddleware.ts` - Uses `JWTPayloadSchema`, `ErrorCode`, `UserRole`
- ✅ `policyMiddleware.ts` - Uses `policyEnforcer`
- ✅ `errorHandler.ts` - Uses `logger`, `ErrorCode`

**Backend Score: 9/10** ✅
- Strong contract usage
- Proper type safety
- Good observability integration

### **Frontend Usage Analysis** ⚠️ NEEDS IMPROVEMENT

**Current Shared-Layer Usage:**
```typescript
// Only 5 files use shared-layer:
1. CouncilChamber.tsx - Uses AgentType
2. DevTestPage.tsx - Uses AgentType
3. UsageOverview.tsx - Uses UsageMetrics, Subscription
4. mockData.ts - Uses AgentType
```

**Frontend Score: 3/10** ⚠️
- Minimal contract usage
- Many custom types duplicated
- StudioStore has NO shared-layer imports
- Components use custom interfaces instead of contracts

---

## 🏗️ Current Studio Architecture

### **Frontend Structure**

```
frontend/src/
├── pages/
│   └── studio/
│       ├── StudioPage.tsx (2.4KB)
│       ├── components/
│       │   ├── EnhancedMonacoEditor.tsx (15KB)
│       │   ├── AILensPanel.tsx (13KB)
│       │   └── SuggestionPopover.tsx (3.7KB)
│       └── visualizations/
│           ├── LivingBlueprint.tsx (8.9KB) ❌ TO REMOVE
│           └── CouncilChamber.tsx (9.7KB) ❌ TO REMOVE
├── components/
│   ├── layout/
│   │   ├── TopNav.tsx
│   │   └── LeftSidebar.tsx
│   └── studio/
│       ├── StudioLayout.tsx (3.7KB) ⚠️ NEEDS TRANSFORMATION
│       ├── MainWorkspace.tsx (15KB) ⚠️ NEEDS SIMPLIFICATION
│       ├── ChatPanel.tsx (32KB) ✅ KEEP - Move to Sidebar
│       ├── ProjectFilesPanel.tsx (20KB) ✅ KEEP - Stays in Sidebar
│       ├── GitPanel.tsx (20KB) ✅ KEEP - Move to Sidebar
│       ├── EditorTabBar.tsx (15KB) ✅ KEEP
│       ├── EditorToolbar.tsx (6.8KB) ✅ KEEP
│       ├── SplitViewEditor.tsx (11KB) ✅ KEEP
│       ├── ResizeHandle.tsx (3KB) ✅ KEEP
│       ├── BranchDialog.tsx (15KB) ✅ KEEP
│       ├── CommitDialog.tsx (12KB) ✅ KEEP
│       ├── RemoteDialog.tsx (17KB) ✅ KEEP
│       ├── NewFileDialog.tsx (11KB) ✅ KEEP
│       ├── RenameFileDialog.tsx (16KB) ✅ KEEP
│       ├── DeleteConfirmationDialog.tsx (12KB) ✅ KEEP
│       ├── FileContextMenu.tsx (7.4KB) ✅ KEEP
│       └── AIProgressIndicator.tsx (1.7KB) ✅ KEEP
└── store/
    └── studioStore.ts (Large) ⚠️ NEEDS CONTRACT MIGRATION
```

### **Current Layout**

```
┌─────────────────────────────────────────────────────────────┐
│  TopNav + LeftSidebar                                        │
├──────────┬──────────────┬─────────────────────────────────┐
│ Chat     │ Project      │  MainWorkspace                   │
│ Panel    │ Files        │                                   │
│ (Left)   │ (Middle)     │  Active Tab:                     │
│          │              │  - editor ✅ KEEP                 │
│ AI       │ File Tree    │  - blueprint ❌ REMOVE           │
│ Messages │              │  - council ❌ REMOVE             │
│          │ Context Menu │  - memory ❌ REMOVE              │
│          │              │  - preview ⚠️ MOVE TO RIGHT PANEL│
│ Resize   │ Resize       │                                   │
│ Handle   │ Handle       │  EnhancedMonacoEditor            │
│          │              │  + Split View Support            │
└──────────┴──────────────┴─────────────────────────────────┘
```

**Issues with Current Layout:**
1. ❌ Chat Panel takes up left side (should be sidebar tab)
2. ❌ No dedicated output/preview panel
3. ❌ Workspace tabs include visualizations (should be Monaco-only)
4. ❌ No terminal integration
5. ❌ No console output panel
6. ⚠️ Preview is in workspace tabs (should be right panel)

---

## 🔧 Backend Infrastructure Analysis

### **Available Services** ✅

**Project Management:**
- ✅ `projectService.ts` - CRUD operations, file structure
- ✅ File operations (create, read, update, delete)
- ✅ Project status tracking

**Git Integration:**
- ✅ `gitService.ts` - Full Git wrapper (init, commit, push, pull, branches)
- ✅ `gitController.ts` - 16 REST endpoints
- ✅ Status, branches, commits, remotes

**AI Engine Integration:**
- ✅ `aiEngineService.ts` - HTTP client to AI Engine
- ✅ `agentService.ts` - Agent execution
- ✅ `memoryService.ts` - Memory storage/retrieval
- ✅ `apbService.ts` - APB build orchestration

**Real-Time Communication:**
- ✅ `webSocketService.ts` - WebSocket server
- ✅ `realtimeService.ts` - Live updates
- ✅ Project subscriptions
- ✅ Build progress events

**File Management:**
- ✅ GET `/projects/:id/files` - List files
- ✅ GET `/projects/:id/files/content?path=` - Get file content
- ✅ POST `/projects/:id/files` - Create file
- ✅ PUT `/projects/:id/files/save` - Save file
- ✅ DELETE `/projects/:id/files/:fileId` - Delete file

### **Missing Services** ❌

**Process Management:**
- ❌ No service to run `npm run dev`
- ❌ No process lifecycle management
- ❌ No port allocation system
- ❌ No console output capture
- ❌ No process stop/restart endpoints

**Terminal Service:**
- ❌ No PTY (pseudo-terminal) integration
- ❌ No WebSocket terminal endpoint
- ❌ No command execution service

**Search Service:**
- ❌ No find-in-files API
- ❌ No regex search
- ❌ No replace functionality

**Package Management:**
- ❌ No npm install/uninstall API
- ❌ No package.json parsing
- ❌ No dependency listing

**Deployment:**
- ❌ No deployment orchestration service
- ❌ No Cloudflare Pages integration
- ❌ No build artifact management

---

## 📊 Component Migration Matrix

### **Components to KEEP** ✅

| Component | Size | Purpose | Action |
|-----------|------|---------|--------|
| `ChatPanel.tsx` | 32KB | AI Chat | Move to Sidebar tab |
| `ProjectFilesPanel.tsx` | 20KB | File Tree | Keep in Sidebar |
| `GitPanel.tsx` | 20KB | Git Status | Move to Sidebar tab |
| `EnhancedMonacoEditor.tsx` | 15KB | Code Editor | Keep as-is |
| `EditorTabBar.tsx` | 15KB | Tab Management | Keep as-is |
| `SplitViewEditor.tsx` | 11KB | Split View | Keep as-is |
| `BranchDialog.tsx` | 15KB | Git Branches | Keep as-is |
| `CommitDialog.tsx` | 12KB | Git Commits | Keep as-is |
| `RemoteDialog.tsx` | 17KB | Git Remote | Keep as-is |
| `ResizeHandle.tsx` | 3KB | Panel Resize | Keep as-is |
| `NewFileDialog.tsx` | 11KB | Create File | Keep as-is |
| `RenameFileDialog.tsx` | 16KB | Rename File | Keep as-is |
| `DeleteConfirmationDialog.tsx` | 12KB | Delete Confirm | Keep as-is |
| `FileContextMenu.tsx` | 7.4KB | Right-click Menu | Keep as-is |
| `EditorToolbar.tsx` | 6.8KB | Editor Actions | Keep as-is |
| `AIProgressIndicator.tsx` | 1.7KB | Loading State | Keep as-is |

**Total Lines to Keep: ~217KB** ✅

### **Components to REMOVE** ❌

| Component | Size | Reason |
|-----------|------|--------|
| `LivingBlueprint.tsx` | 8.9KB | Not needed in IDE |
| `CouncilChamber.tsx` | 9.7KB | Not needed in IDE |
| `AILensPanel.tsx` | 13KB | Redundant with Chat |
| Workspace tabs (blueprint, council, memory) | N/A | UI complexity |

**Total Lines to Remove: ~32KB** ❌

### **Components to CREATE** 🆕

| Component | Priority | Purpose |
|-----------|----------|---------|
| `Sidebar.tsx` | HIGH | Tab container for Files/Chat/Git/Search |
| `OutputPanel.tsx` | HIGH | Container for Preview/Console/Terminal |
| `PreviewTab.tsx` | HIGH | Live iframe preview |
| `ConsoleTab.tsx` | HIGH | Console output display |
| `TerminalTab.tsx` | HIGH | Integrated terminal (xterm.js) |
| `LogsTab.tsx` | MEDIUM | Build logs viewer |
| `SearchTab.tsx` | MEDIUM | Find in files |
| `PackagesTab.tsx` | LOW | npm package manager |
| `SettingsTab.tsx` | LOW | Project settings |
| `AIStatusTab.tsx` | LOW | AI agent status |
| `StudioHeader.tsx` | HIGH | Run/Stop/Deploy controls |
| `RunButton.tsx` | HIGH | Start dev server |
| `StopButton.tsx` | HIGH | Stop process |
| `DeployButton.tsx` | MEDIUM | Deploy to Cloudflare |

**Estimated Lines to Add: ~120KB** 🆕

---

## 🎯 Shared-Layer Contract Gaps

### **Missing Studio Contracts** ❌

The shared-layer is missing contracts specific to IDE functionality:

**Needed Contracts:**
```typescript
// /shared-layer/src/contracts/studioContracts.ts (TO CREATE)

- FileTabSchema - Open editor tabs
- PreviewConfigSchema - Preview panel config
- TerminalSessionSchema - Terminal sessions
- ConsoleLogSchema - Console output
- BuildProcessSchema - Process status
- SearchResultSchema - Search results
- PackageInfoSchema - npm packages
- CommandPaletteSchema - Quick actions
```

**Current StudioStore Types (Custom):**
```typescript
// These should move to shared-layer:
- ChatMessage ✅ (exists in aiEngineContracts)
- FileNode ⚠️ (custom, should standardize)
- EditorTab ❌ (needs contract)
- GitStatus ✅ (exists but not imported)
- GitCommit ✅ (exists but not imported)
- GitBranch ✅ (exists but not imported)
```

---

## 📋 Data Flow Analysis

### **Current Flow** (Simple)

```
User Action → Frontend Component → Backend API → Database/Service → Response
```

**Example: Open File**
```
1. User clicks file in ProjectFilesPanel
2. Component calls useProjectFiles hook
3. Hook calls api.projects.getFileContent(projectId, path)
4. Backend projectController.getFileContent()
5. Backend reads from file system
6. Returns { content, language }
7. Frontend opens in Monaco Editor
```

### **Required Flow for Replit Features**

**Example: Run Project**
```
1. User clicks "Run" button in StudioHeader
2. Frontend calls api.studio.startDev(projectId)
3. Backend processManager.startDev()
   - Spawns `npm run dev` process
   - Allocates port
   - Captures stdout/stderr
4. Backend emits WebSocket event: 'process:started'
5. Frontend PreviewTab receives port and URL
6. Frontend loads iframe with preview URL
7. Backend streams console logs via WebSocket
8. Frontend ConsoleTab displays logs in real-time
```

**Missing Infrastructure:**
- ❌ Process manager service
- ❌ Port allocation system
- ❌ Console output streaming
- ❌ WebSocket events for process lifecycle

---

## 🚀 Migration Priorities

### **Phase 1: Foundation** (Week 1)
**Priority: CRITICAL**

1. **Create Studio Contracts in Shared-Layer**
   - Add `studioContracts.ts`
   - Define all IDE-specific types
   - Export from main index

2. **Migrate StudioStore to Use Contracts**
   - Replace custom types with shared-layer
   - Import Git types from shared-layer
   - Type safety across all actions

3. **Update Backend Controllers**
   - Ensure all use shared-layer schemas
   - Add studio-specific endpoints

**Deliverables:**
- [ ] `/shared-layer/src/contracts/studioContracts.ts`
- [ ] Updated `studioStore.ts` with shared-layer types
- [ ] Backend using studio contracts

### **Phase 2: Backend Services** (Week 1-2)
**Priority: HIGH**

1. **Process Manager Service**
   - Start/stop dev servers
   - Port allocation
   - Process lifecycle

2. **Terminal Service**
   - PTY integration
   - WebSocket terminal
   - Command execution

3. **Search Service**
   - Find in files
   - Regex support
   - Replace functionality

**Deliverables:**
- [ ] `processManager.ts`
- [ ] `terminalService.ts`
- [ ] `searchService.ts`
- [ ] API endpoints for all

### **Phase 3: Layout Transformation** (Week 2)
**Priority: HIGH**

1. **Create New Layout Components**
   - Sidebar with tabs
   - OutputPanel with tabs
   - StudioHeader with controls

2. **Remove Visualizations**
   - Delete Blueprint
   - Delete Council
   - Delete Memory UI

3. **Simplify MainWorkspace**
   - Monaco editor only
   - No workspace tabs

**Deliverables:**
- [ ] New Replit-style layout
- [ ] All visualizations removed
- [ ] Clean, focused IDE

### **Phase 4: Preview & Terminal** (Week 2-3)
**Priority: HIGH**

1. **Preview Panel**
   - Iframe integration
   - Auto-refresh
   - Mobile/desktop views

2. **Terminal Integration**
   - xterm.js
   - WebSocket connection
   - Full bash access

3. **Console Output**
   - Log display
   - Filtering
   - Search

**Deliverables:**
- [ ] Working preview panel
- [ ] Interactive terminal
- [ ] Console logs display

### **Phase 5: AI Integration** (Week 3-4)
**Priority: MEDIUM**

1. **Move Chat to Sidebar**
   - Sidebar tab
   - Keep all features
   - Quick toggle (Ctrl+/)

2. **AI Context Actions**
   - Monaco context menu
   - Inline suggestions
   - Error fixes

**Deliverables:**
- [ ] Chat in Sidebar
- [ ] AI code actions
- [ ] Inline AI assistance

### **Phase 6: Polish** (Week 4-5)
**Priority: MEDIUM**

1. **Search Panel**
2. **Package Manager**
3. **Settings Panel**
4. **Command Palette**
5. **Performance**
6. **Testing**

---

## 🎯 Success Metrics

### **Architecture Quality**
- [ ] 100% shared-layer contract usage
- [ ] Zero TypeScript errors
- [ ] All services using contracts
- [ ] Type safety end-to-end

### **Feature Completeness**
- [ ] Run/Stop/Deploy working
- [ ] Live preview functional
- [ ] Terminal interactive
- [ ] Git integration maintained
- [ ] AI chat accessible

### **User Experience**
- [ ] Replit-style layout
- [ ] <100ms response time
- [ ] Smooth animations
- [ ] Keyboard shortcuts
- [ ] Error handling

---

## 📦 Dependency Analysis

### **Current Dependencies** ✅

**Frontend:**
```json
{
  "@monaco-editor/react": "^4.6.0", // ✅ Monaco Editor
  "zustand": "^4.x.x", // ✅ State Management
  "framer-motion": "^x.x.x", // ✅ Animations
  "lucide-react": "^x.x.x", // ✅ Icons
  "react-router-dom": "^6.x.x" // ✅ Routing
}
```

**Backend:**
```json
{
  "express": "^4.x.x", // ✅ Web Server
  "socket.io": "^4.x.x", // ✅ WebSocket
  "simple-git": "^3.x.x", // ✅ Git Integration
  "zod": "^3.x.x" // ✅ Validation
}
```

### **Missing Dependencies** ❌

**Frontend:**
```json
{
  "xterm": "^5.x.x", // ❌ Terminal emulator
  "@xterm/addon-fit": "^0.8.x", // ❌ Terminal fit
  "@xterm/addon-web-links": "^0.9.x" // ❌ Terminal links
}
```

**Backend:**
```json
{
  "node-pty": "^1.x.x", // ❌ Pseudo-terminal
  "tree-kill": "^1.x.x", // ❌ Process management
  "get-port": "^7.x.x" // ❌ Port allocation
}
```

---

## 🎨 UI/UX Transformation Plan

### **Current UI Issues**

1. **Layout Complexity**: 3 panels but wrong distribution
2. **Hidden Features**: Preview buried in tabs
3. **No Terminal**: Missing critical dev tool
4. **Visualization Clutter**: Blueprint/Council not useful in IDE
5. **Chat Position**: Takes up valuable left side

### **Target UI (Replit-Style)**

```
┌──────────────────────────────────────────────────────────────┐
│ Header: [Project] ▶️ Run | ⏹️ Stop | 🚀 Deploy | 🤖 | ⚙️      │
├──────────┬───────────────────────────────────┬───────────────┤
│          │                                   │               │
│ Sidebar  │        Monaco Editor              │ Output Panel  │
│          │                                   │               │
│ 📁 Files │  ┌──────────────────────────┐    │ 🖥️ Preview   │
│ 💬 AI    │  │ file.ts │ app.tsx │ +  │    │ 📝 Console   │
│ 🔍Search │  └──────────────────────────┘    │ 💻 Terminal  │
│ 🌿 Git   │                                   │ 📊 Logs      │
│ 📦 Deps  │   {Monaco Editor Content}         │              │
│ ⚙️ Config│                                   │ [Tab         │
│          │   Syntax Highlighting             │  Content]    │
│ [Active  │   Autocomplete                    │              │
│  Tab     │   Error Detection                 │              │
│  Content]│                                   │              │
│          │                                   │              │
└──────────┴───────────────────────────────────┴───────────────┘
```

**Improvements:**
- ✅ Sidebar with tabbed sections (space-efficient)
- ✅ Full-width editor in center (maximum coding space)
- ✅ Dedicated output panel (preview, console, terminal)
- ✅ Run/Stop controls easily accessible
- ✅ AI chat accessible but not intrusive

---

## 🔐 Security & Performance Considerations

### **Security**

**Process Execution:**
- ⚠️ Need to sandbox dev servers
- ⚠️ Limit terminal commands
- ⚠️ Validate file paths
- ⚠️ User isolation for processes

**File Access:**
- ✅ Path traversal protection exists
- ✅ Authentication on all endpoints
- ⚠️ Need rate limiting for file operations

### **Performance**

**Frontend:**
- ⚠️ Monaco Editor can be heavy (use lazy loading)
- ⚠️ Large file trees need virtualization
- ⚠️ WebSocket reconnection logic needed

**Backend:**
- ⚠️ Process limits (max N per user)
- ⚠️ File size limits for reading
- ⚠️ Memory management for running processes
- ⚠️ WebSocket connection limits

---

## 📝 Action Items for Phase 1

### **Immediate Next Steps** (This Week)

1. **Create Studio Contracts** (2 days)
   - [ ] Create `/shared-layer/src/contracts/studioContracts.ts`
   - [ ] Define all IDE types
   - [ ] Export from shared-layer index
   - [ ] Build shared-layer

2. **Migrate StudioStore** (1 day)
   - [ ] Import Git types from shared-layer
   - [ ] Replace custom types
   - [ ] Update all actions
   - [ ] Test type safety

3. **Backend Preparation** (2 days)
   - [ ] Create process manager stub
   - [ ] Create terminal service stub
   - [ ] Add studio endpoints
   - [ ] Update controllers to use contracts

### **Dependencies to Install**

**Frontend:**
```bash
cd frontend
npm install xterm @xterm/addon-fit @xterm/addon-web-links
```

**Backend:**
```bash
cd backend
npm install node-pty tree-kill get-port
```

**Shared-Layer:**
```bash
cd shared-layer
npm run build  # After adding studioContracts
```

---

## 🎉 Audit Complete!

### **Summary Statistics**

**Codebase Size:**
- Frontend Studio Components: ~217KB to keep
- Frontend Studio Components: ~32KB to remove
- New Components to Create: ~120KB estimated
- Backend Services: Well-structured, need additions

**Shared-Layer Usage:**
- Backend: 9/10 ✅ (Excellent)
- Frontend: 3/10 ⚠️ (Needs improvement)
- Target: 10/10 for both

**Architecture Maturity:**
- Microservice separation: ✅ Excellent
- Contract-driven: ✅ Good (backend), ⚠️ Needs work (frontend)
- Real-time communication: ✅ Ready
- Git integration: ✅ Complete
- Process management: ❌ Missing
- Terminal integration: ❌ Missing

**Overall Assessment: 7/10** ✅

Solid foundation, ready for transformation!

---

## 🚀 Ready for Phase 1!

**Next Document**: `PHASE_1_SHARED_LAYER_INTEGRATION.md`

**Timeline**: 
- Phase 0 (Audit): ✅ Complete
- Phase 1 (Contracts): 3-5 days
- Phase 2 (Backend): 5-7 days
- Phase 3 (Layout): 5-7 days
- Phase 4 (Preview): 5-7 days
- Phase 5 (AI): 3-5 days
- Phase 6 (Polish): 5-7 days

**Total Estimated Time**: 26-38 days (4-6 weeks)

---

**Audit Date**: 2025-10-25  
**Audited By**: AI Assistant  
**Approved For**: Phase 1 Implementation  
**Status**: ✅ READY TO PROCEED
