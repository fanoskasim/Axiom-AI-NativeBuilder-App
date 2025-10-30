# 🎨 Visual Architecture Comparison

**Phase 0 Audit**: Current vs Target Architecture

---

## 🔴 CURRENT ARCHITECTURE (Problems)

```
┌─────────────────────────────────────────────────────────────────┐
│              TopNav (Fixed) + LeftSidebar (Fixed)                │
├────────────┬──────────────┬────────────────────────────────────┤
│            │              │                                     │
│  ChatPanel │ ProjectFiles │      MainWorkspace                 │
│   (Left)   │  (Middle)    │                                     │
│            │              │  ┌───────────────────────────────┐ │
│  AI Chat   │  File Tree   │  │  Workspace Tabs:              │ │
│  Messages  │              │  │  [Editor][Blueprint][Council] │ │
│            │  📁 Files    │  │  [Memory][Preview]            │ │
│  32KB      │  📂 Folders  │  └───────────────────────────────┘ │
│  Component │              │                                     │
│            │  Context     │  {Current Tab Content:}            │
│  [Takes    │  Menu        │                                     │
│   up       │              │  - Editor: Monaco ✅               │
│   prime    │  20KB        │  - Blueprint: Viz ❌ (Remove)      │
│   left     │  Component   │  - Council: Viz ❌ (Remove)        │
│   space]   │              │  - Memory: Search ❌ (Remove)      │
│            │              │  - Preview: Iframe ⚠️ (Move)       │
│            │              │                                     │
│  Resizable │  Resizable   │  [No Terminal] ❌                  │
│  Handle    │  Handle      │  [No Console] ❌                   │
│            │              │  [No Build Logs] ❌                │
└────────────┴──────────────┴────────────────────────────────────┘

Problems:
❌ Chat Panel wastes horizontal space
❌ No dedicated output/preview area
❌ Visualizations clutter workspace
❌ Preview buried in tabs
❌ No terminal access
❌ No console output
```

---

## 🟢 TARGET ARCHITECTURE (Replit-Style)

```
┌──────────────────────────────────────────────────────────────────┐
│  StudioHeader: [Project Name] ▶️ Run | ⏹️ Stop | 🚀 Deploy | ⚙️   │
├──────────┬───────────────────────────────────────┬───────────────┤
│          │                                       │               │
│ Sidebar  │         Monaco Editor Area            │ Output Panel  │
│ (Tabs)   │                                       │ (Tabs)        │
│          │  ┌─────────────────────────────────┐  │               │
│ 📁 Files │  │ file.ts │ app.tsx │ style.css │  │ 🖥️ Preview    │
│          │  └─────────────────────────────────┘  │               │
│ Files    │                                       │ ┌───────────┐ │
│ Tree &   │  ┌─────────────────────────────────┐  │ │  Iframe   │ │
│ Context  │  │                                 │  │ │  Live     │ │
│ Menu     │  │     Monaco Editor               │  │ │  Preview  │ │
│          │  │                                 │  │ │           │ │
├──────────┤  │     - Syntax Highlighting       │  │ └───────────┘ │
│          │  │     - Autocomplete              │  │               │
│ 💬 AI    │  │     - Error Detection           │  │ Webview with │
│          │  │     - IntelliSense              │  │ hot reload   │
│ AI Chat  │  │     - Split View Support        │  │               │
│ (Moved   │  │                                 │  ├───────────────┤
│ to tab)  │  │     {Code Content}              │  │ 📝 Console    │
│          │  │                                 │  │               │
│ Full AI  │  │                                 │  │ > Building... │
│ Features │  └─────────────────────────────────┘  │ > Server      │
│ Intact   │                                       │   started     │
│          │  ┌─────────────────────────────────┐  │ > Port: 3000  │
├──────────┤  │  Breadcrumbs: src > components │  │               │
│          │  └─────────────────────────────────┘  ├───────────────┤
│ 🔍Search │                                       │ 💻 Terminal   │
│          │  Toolbar: Save | Format | AI Help    │               │
│ Find in  │                                       │ $ npm install │
│ Files    │                                       │ $ npm run dev │
│          │                                       │ $ git status  │
│ Regex    │                                       │               │
│ Replace  │                                       │ Interactive   │
│          │                                       │ xterm.js      │
├──────────┤                                       │               │
│          │                                       ├───────────────┤
│ 🌿 Git   │                                       │ 📊 Logs       │
│          │                                       │               │
│ Status   │                                       │ [APB] Phase 1 │
│ Branches │                                       │ [Build] 50%   │
│ Commits  │                                       │ [Deploy] ✅   │
│          │                                       │               │
├──────────┤                                       │ Build logs &  │
│          │                                       │ AI status     │
│ 📦 Deps  │                                       │               │
│          │                                       │               │
│ Package  │                                       │               │
│ Manager  │                                       │               │
│          │                                       │               │
├──────────┤                                       │               │
│          │                                       │               │
│ ⚙️Config │                                       │               │
│          │                                       │               │
│ Settings │                                       │               │
│          │                                       │               │
└──────────┴───────────────────────────────────────┴───────────────┘

Benefits:
✅ Sidebar: Space-efficient tabs for all tools
✅ Editor: Maximum horizontal space for code
✅ Output: Dedicated panel for preview/console/terminal
✅ Header: Run/Stop/Deploy always accessible
✅ AI: Accessible but not intrusive
✅ Professional: Matches Replit/VS Code layout
```

---

## 📊 Component Migration Visual

### Current Component Distribution

```
Frontend Components (Total: ~249KB)
┌─────────────────────────────────────────┐
│ ✅ Keep (217KB - 87%)                    │
│ ├─ ChatPanel (32KB)                     │
│ ├─ ProjectFilesPanel (20KB)             │
│ ├─ GitPanel (20KB)                      │
│ ├─ EnhancedMonacoEditor (15KB)          │
│ ├─ EditorTabBar (15KB)                  │
│ ├─ BranchDialog (15KB)                  │
│ ├─ RemoteDialog (17KB)                  │
│ ├─ RenameFileDialog (16KB)              │
│ ├─ DeleteConfirmationDialog (12KB)      │
│ ├─ CommitDialog (12KB)                  │
│ ├─ NewFileDialog (11KB)                 │
│ ├─ SplitViewEditor (11KB)               │
│ ├─ FileContextMenu (7.4KB)              │
│ ├─ EditorToolbar (6.8KB)                │
│ ├─ ResizeHandle (3KB)                   │
│ └─ AIProgressIndicator (1.7KB)          │
├─────────────────────────────────────────┤
│ ❌ Remove (32KB - 13%)                   │
│ ├─ AILensPanel (13KB)                   │
│ ├─ CouncilChamber (9.7KB)               │
│ └─ LivingBlueprint (8.9KB)              │
└─────────────────────────────────────────┘

New Components to Create (~120KB)
┌─────────────────────────────────────────┐
│ 🆕 Layout Components (40KB)              │
│ ├─ Sidebar (10KB)                       │
│ ├─ OutputPanel (10KB)                   │
│ ├─ StudioHeader (10KB)                  │
│ └─ Updated StudioLayout (10KB)          │
├─────────────────────────────────────────┤
│ 🆕 Output Tabs (50KB)                    │
│ ├─ PreviewTab (15KB)                    │
│ ├─ TerminalTab (15KB)                   │
│ ├─ ConsoleTab (10KB)                    │
│ └─ LogsTab (10KB)                       │
├─────────────────────────────────────────┤
│ 🆕 Sidebar Tabs (30KB)                   │
│ ├─ SearchTab (10KB)                     │
│ ├─ PackagesTab (10KB)                   │
│ └─ SettingsTab (10KB)                   │
└─────────────────────────────────────────┘
```

---

## 🔄 Data Flow Comparison

### Current Flow (Limited)

```
User Click File
    ↓
Frontend: ProjectFilesPanel
    ↓
API Call: GET /projects/:id/files/content
    ↓
Backend: projectController.getFileContent()
    ↓
File System: Read file
    ↓
Response: { content, language }
    ↓
Frontend: Monaco Editor displays code
```

### Target Flow (Enhanced with Live Features)

```
User Click "Run" Button
    ↓
Frontend: StudioHeader → api.studio.startDev(projectId)
    ↓
Backend: processManager.startDev()
    ├─ Spawn process: npm run dev
    ├─ Allocate port (e.g., 3000)
    ├─ Start stdout/stderr capture
    └─ Store process reference
    ↓
WebSocket Event: 'process:started'
    ↓
    ├─→ PreviewTab: Load iframe (http://localhost:3000)
    ├─→ ConsoleTab: Show "Server starting..."
    └─→ StudioHeader: Change Run → Stop button
    ↓
[Continuous Streaming]
    ↓
Backend: Process stdout/stderr
    ↓
WebSocket Event: 'process:log'
    ↓
ConsoleTab: Display logs in real-time
    ↓
[File Change Detected]
    ↓
Hot Reload: PreviewTab auto-refreshes
```

---

## 🎯 Architecture Quality Matrix

```
┌────────────────────────────────────────────────────────────┐
│                  Architecture Quality                       │
├──────────────────────────┬──────────┬─────────┬───────────┤
│ Metric                   │ Current  │ Target  │ Priority  │
├──────────────────────────┼──────────┼─────────┼───────────┤
│ Shared-Layer (Backend)   │ 9/10 ✅  │ 10/10   │ HIGH      │
│ Shared-Layer (Frontend)  │ 3/10 ⚠️  │ 10/10   │ CRITICAL  │
│ Type Safety              │ 7/10 ✅  │ 10/10   │ HIGH      │
│ Git Integration          │ 10/10 ✅ │ 10/10   │ MAINTAIN  │
│ File Management          │ 8/10 ✅  │ 10/10   │ MEDIUM    │
│ Process Management       │ 0/10 ❌  │ 10/10   │ CRITICAL  │
│ Terminal Integration     │ 0/10 ❌  │ 10/10   │ HIGH      │
│ Search Functionality     │ 0/10 ❌  │ 8/10    │ MEDIUM    │
│ Package Management       │ 0/10 ❌  │ 7/10    │ LOW       │
│ Live Preview             │ 2/10 ⚠️  │ 10/10   │ HIGH      │
│ Console Output           │ 0/10 ❌  │ 10/10   │ HIGH      │
│ AI Integration           │ 7/10 ✅  │ 10/10   │ MEDIUM    │
│ UI/UX Layout             │ 4/10 ⚠️  │ 10/10   │ HIGH      │
│ WebSocket Events         │ 6/10 ✅  │ 10/10   │ MEDIUM    │
│ Error Handling           │ 7/10 ✅  │ 10/10   │ MEDIUM    │
├──────────────────────────┼──────────┼─────────┼───────────┤
│ OVERALL SCORE            │ 7/10 ✅  │ 10/10   │           │
└──────────────────────────┴──────────┴─────────┴───────────┘

Legend:
✅ Good - Keep and maintain
⚠️ Needs Work - Prioritize improvement
❌ Missing - Must implement
```

---

## 🚀 Transformation Roadmap Visual

```
Phase 0: Audit ✅ COMPLETE (Current)
    │
    ├─ Architecture analysis
    ├─ Component inventory
    ├─ Shared-layer audit
    └─ Migration plan
    │
    ↓
Phase 1: Contracts (Week 1) [NEXT]
    │
    ├─ Create studioContracts.ts
    ├─ Migrate StudioStore types
    ├─ Update backend controllers
    └─ Type safety everywhere
    │
    ↓
Phase 2: Backend Services (Week 1-2)
    │
    ├─ ProcessManager service
    ├─ TerminalService with PTY
    ├─ SearchService
    └─ API endpoints
    │
    ↓
Phase 3: Layout Transform (Week 2)
    │
    ├─ Create Sidebar component
    ├─ Create OutputPanel component
    ├─ Update StudioLayout
    └─ Remove visualizations
    │
    ↓
Phase 4: Preview & Terminal (Week 2-3)
    │
    ├─ PreviewTab with iframe
    ├─ TerminalTab with xterm.js
    ├─ ConsoleTab with logs
    └─ WebSocket streaming
    │
    ↓
Phase 5: AI Integration (Week 3-4)
    │
    ├─ Move Chat to Sidebar
    ├─ AI context actions
    ├─ Inline suggestions
    └─ Error auto-fix
    │
    ↓
Phase 6: Polish (Week 4-5)
    │
    ├─ SearchTab
    ├─ PackagesTab
    ├─ Command Palette
    ├─ Performance optimization
    └─ Testing & bug fixes
    │
    ↓
✅ COMPLETE: Replit-Style AI-Native IDE
```

---

## 📦 Technology Stack Visual

```
┌──────────────────────────────────────────────────────────┐
│                 AXIOM TECHNOLOGY STACK                    │
├──────────────────────────────────────────────────────────┤
│                                                           │
│  Frontend (React/TypeScript)                             │
│  ┌───────────────────────────────────────────────────┐  │
│  │ React 18        - UI Framework                    │  │
│  │ TypeScript      - Type Safety                     │  │
│  │ Zustand         - State Management               │  │
│  │ Monaco Editor   - Code Editor ✅                  │  │
│  │ xterm.js        - Terminal 🆕                     │  │
│  │ Framer Motion   - Animations ✅                   │  │
│  │ Lucide React    - Icons ✅                        │  │
│  │ Socket.io       - WebSocket Client ✅             │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
│  Backend (Node.js/TypeScript)                            │
│  ┌───────────────────────────────────────────────────┐  │
│  │ Express         - Web Framework ✅                │  │
│  │ Socket.io       - WebSocket Server ✅             │  │
│  │ Prisma          - Database ORM ✅                 │  │
│  │ simple-git      - Git Integration ✅              │  │
│  │ node-pty        - Terminal PTY 🆕                 │  │
│  │ tree-kill       - Process Management 🆕           │  │
│  │ get-port        - Port Allocation 🆕              │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
│  Shared Layer (TypeScript)                               │
│  ┌───────────────────────────────────────────────────┐  │
│  │ Zod             - Schema Validation ✅            │  │
│  │ Contracts       - Type Definitions ✅             │  │
│  │ Types           - Shared Interfaces ✅            │  │
│  │ Observability   - Logging/Metrics ✅              │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
│  AI Engine (Python)                                      │
│  ┌───────────────────────────────────────────────────┐  │
│  │ FastAPI         - Web Framework ✅                │  │
│  │ Gemini API      - LLM Integration ✅              │  │
│  │ 8 Agents        - Specialized AI ✅               │  │
│  │ Council System  - Collaborative AI ✅             │  │
│  │ Memory System   - Context Management ✅           │  │
│  └───────────────────────────────────────────────────┘  │
│                                                           │
└──────────────────────────────────────────────────────────┘

Legend:
✅ Already Implemented
🆕 New (To Be Added)
```

---

**Phase 0 Complete**: ✅ Architecture fully audited and documented  
**Status**: Ready to proceed to Phase 1  
**Confidence Level**: HIGH 🚀
