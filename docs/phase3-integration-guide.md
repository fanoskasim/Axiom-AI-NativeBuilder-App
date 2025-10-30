# Phase 3 Frontend Integration Guide

**Last Updated:** 2025-10-25  
**Phase:** Phase 3 - Frontend Integration  
**Status:** Days 1-8 Complete ✅

---

## 📦 Components Overview

### **Completed Components (Days 1-8)**

| Day | Component | Location | Status | Size |
|-----|-----------|----------|--------|------|
| 1-2 | FileEditorArea | `/frontend/src/components/studio/FileEditorArea.tsx` | ✅ Complete | 15.5KB |
| 3-4 | TerminalPanel | `/frontend/src/components/studio/TerminalPanel.tsx` | ✅ Complete | 15.5KB |
| 5-6 | ProcessConsolePanel | `/frontend/src/components/studio/ProcessConsolePanel.tsx` | ✅ Complete | 23.5KB |
| 7-8 | FileSearchPanel | `/frontend/src/components/studio/FileSearchPanel.tsx` | ✅ Complete | 16.8KB |

### **Pending Components (Days 9-12)**

| Day | Component | Description | Status |
|-----|-----------|-------------|--------|
| 9-10 | ProjectFilesPanel | File tree navigation | ⏳ Pending |
| 11-12 | E2E Testing & Polish | Integration testing | ⏳ Pending |

---

## 🔗 Component Integration Matrix

### **FileEditorArea**

**Dependencies:**
- `@monaco-editor/react` - Monaco Editor
- `useProject()` hook - Current project context
- `api.projects` - File management API

**Events:**
- **Listens:** `studio:openFile` - Opens file at specific line (from FileSearchPanel)
- **Emits:** None

**Integration Points:**
```typescript
// 1. ProjectFilesPanel should emit events to open files
const openInEditor = (filePath: string) => {
  window.dispatchEvent(new CustomEvent('studio:openFile', {
    detail: { path: filePath, line: 1, column: 0 }
  }));
};

// 2. FileSearchPanel already emits this event
// 3. FileEditorArea listens and opens file at line
```

**Required Backend APIs:**
- `GET /api/projects/:id/files/content?path=` - Get file content
- `PUT /api/projects/:id/files/save` - Save file

---

### **TerminalPanel**

**Dependencies:**
- `xterm` - Terminal emulator
- `xterm-addon-fit` - Terminal resizing
- `xterm-addon-web-links` - Clickable links
- `websocketService` - Real-time I/O
- `api.studio` - Terminal management

**Events:**
- **Listens:** 
  - `terminal:data` - Terminal output from backend
  - `terminal:exit` - Terminal closed
  - `terminal:created` - New terminal created
  - `terminal:error` - Terminal error
- **Emits:**
  - `terminal:subscribe` - Subscribe to terminal output
  - `terminal:input` - Send input to terminal
  - `terminal:resize` - Resize terminal

**Integration Points:**
```typescript
// 1. Create terminal via REST API
const terminal = await api.studio.createTerminal(projectId, {
  name: 'Terminal 1',
  cols: 80,
  rows: 24
});

// 2. Subscribe to WebSocket events
ws.emit('terminal:subscribe', { terminalId: terminal.data.id });

// 3. Handle I/O
ws.on('terminal:data', ({ terminalId, data }) => {
  xtermInstance.write(data);
});

xtermInstance.onData((data) => {
  ws.emit('terminal:input', { terminalId, data });
});
```

**Required Backend APIs:**
- `POST /api/studio/:projectId/terminal` - Create terminal
- `DELETE /api/studio/:projectId/terminal/:terminalId` - Delete terminal
- WebSocket events: `terminal:*`

**Installation Required:**
```bash
npm install xterm xterm-addon-fit xterm-addon-web-links
```

---

### **ProcessConsolePanel**

**Dependencies:**
- `websocketService` - Real-time logs
- `api.studio` - Process management

**Events:**
- **Listens:**
  - `process:output` - Log output from process
  - `process:started` - Process started
  - `process:stopped` - Process stopped
  - `process:crashed` - Process crashed
- **Emits:**
  - `process:subscribe` - Subscribe to process logs

**Integration Points:**
```typescript
// 1. Start process
const process = await api.studio.startProcess(projectId, {
  type: 'dev',
  command: 'npm',
  args: ['run', 'dev']
});

// 2. Subscribe to logs
ws.emit('process:subscribe', { processId: process.data.id });

// 3. Handle log output
ws.on('process:output', ({ processId, log }) => {
  appendLog(log);
});
```

**Required Backend APIs:**
- `POST /api/studio/:projectId/process/start` - Start process
- `POST /api/studio/:projectId/process/stop` - Stop process
- `GET /api/studio/:projectId/process/:processId/status` - Get status
- WebSocket events: `process:*`

---

### **FileSearchPanel**

**Dependencies:**
- `api.studio` - Search API
- `useProject()` hook - Current project context

**Events:**
- **Listens:** None
- **Emits:** `studio:openFile` - Opens file in FileEditorArea

**Integration Points:**
```typescript
// 1. Perform search
const results = await api.studio.searchFiles(projectId, {
  projectId,
  query: 'useState',
  scope: 'all_files',
  caseSensitive: false,
  wholeWord: false,
  useRegex: false,
  maxResults: 500
});

// 2. Open file from results
const openFileAtLine = (filePath: string, line: number) => {
  window.dispatchEvent(new CustomEvent('studio:openFile', {
    detail: { path: filePath, line, column: 0 }
  }));
};
```

**Required Backend APIs:**
- `POST /api/studio/:projectId/search` - Search files

**FileEditorArea Integration:**
FileEditorArea already has the event listener implemented to handle `studio:openFile` events.

---

## 🎯 Sidebar Integration

### **Current Sidebar Tabs**
The studio uses a sidebar with multiple tabs. The search panel should be integrated as one of these tabs:

```typescript
// StudioLayout.tsx or MainWorkspace.tsx
import FileSearchPanel from './FileSearchPanel';
import ProjectFilesPanel from './ProjectFilesPanel'; // Pending
import ChatPanel from './ChatPanel'; // Existing
import GitPanel from './GitPanel'; // Existing

const SidebarContent: React.FC = () => {
  const [activeTab, setActiveTab] = useState('files');

  return (
    <div className="sidebar">
      {/* Tab Navigation */}
      <div className="tab-nav">
        <button onClick={() => setActiveTab('files')}>
          <i className="fas fa-folder" />
        </button>
        <button onClick={() => setActiveTab('search')}>
          <i className="fas fa-search" />
        </button>
        <button onClick={() => setActiveTab('git')}>
          <i className="fas fa-code-branch" />
        </button>
        <button onClick={() => setActiveTab('chat')}>
          <i className="fas fa-comments" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="tab-content">
        {activeTab === 'files' && <ProjectFilesPanel />}
        {activeTab === 'search' && <FileSearchPanel />}
        {activeTab === 'git' && <GitPanel />}
        {activeTab === 'chat' && <ChatPanel />}
      </div>
    </div>
  );
};
```

---

## 🔧 Backend Services Required

### **Services Status**

| Service | Location | Status | Description |
|---------|----------|--------|-------------|
| FileService | `/backend/src/services/fileService.ts` | ✅ Ready | File CRUD operations |
| TerminalService | `/backend/src/services/terminalService.ts` | ✅ Ready | PTY terminal management |
| ProcessManager | `/backend/src/services/processManager.ts` | ✅ Ready | Process lifecycle management |
| SearchService | `/backend/src/services/searchService.ts` | ✅ Ready | Ripgrep file search |

### **REST API Routes**

| Route | Method | Service | Status |
|-------|--------|---------|--------|
| `/api/projects/:id/files/content` | GET | FileService | ✅ |
| `/api/projects/:id/files/save` | PUT | FileService | ✅ |
| `/api/studio/:projectId/terminal` | POST | TerminalService | ✅ |
| `/api/studio/:projectId/terminal/:id` | DELETE | TerminalService | ✅ |
| `/api/studio/:projectId/process/start` | POST | ProcessManager | ✅ |
| `/api/studio/:projectId/process/stop` | POST | ProcessManager | ✅ |
| `/api/studio/:projectId/search` | POST | SearchService | ✅ |

### **WebSocket Events**

| Event | Direction | Service | Status |
|-------|-----------|---------|--------|
| `terminal:data` | Server → Client | TerminalService | ✅ |
| `terminal:input` | Client → Server | TerminalService | ✅ |
| `terminal:exit` | Server → Client | TerminalService | ✅ |
| `process:output` | Server → Client | ProcessManager | ✅ |
| `process:started` | Server → Client | ProcessManager | ✅ |
| `process:stopped` | Server → Client | ProcessManager | ✅ |
| `process:crashed` | Server → Client | ProcessManager | ✅ |

---

## 📋 Integration Checklist

### **Phase 3 Day 1-8 (Complete)**

#### FileEditorArea ✅
- [x] Component created with Monaco Editor
- [x] File loading from backend
- [x] Save functionality
- [x] Dirty state tracking
- [x] Keyboard shortcuts (Ctrl+S)
- [x] Event listener for `studio:openFile`

#### TerminalPanel ✅
- [x] Component created with xterm.js
- [x] Terminal creation via API
- [x] WebSocket I/O integration
- [x] Multiple terminal tabs
- [x] Terminal resizing

#### ProcessConsolePanel ✅
- [x] Component created
- [x] Process management (start/stop/restart)
- [x] Real-time log streaming
- [x] Log filtering by level
- [x] Multiple process tabs (Dev/Build/Test/Lint)

#### FileSearchPanel ✅
- [x] Component created
- [x] Search input with options
- [x] Advanced filters (include/exclude patterns)
- [x] Results display with highlighting
- [x] Click to open in editor
- [x] Event emission for file opening

### **Phase 3 Day 9-10 (Pending)**

#### ProjectFilesPanel ⏳
- [ ] File tree component
- [ ] Directory navigation
- [ ] File/folder icons
- [ ] Context menu (new file, delete, rename)
- [ ] Drag and drop support
- [ ] File filtering/search
- [ ] Event emission for file opening

### **Phase 3 Day 11-12 (Pending)**

#### End-to-End Testing ⏳
- [ ] FileEditorArea integration test
- [ ] TerminalPanel integration test
- [ ] ProcessConsolePanel integration test
- [ ] FileSearchPanel integration test
- [ ] ProjectFilesPanel integration test
- [ ] Cross-component communication test
- [ ] WebSocket event flow test

#### UI/UX Polish ⏳
- [ ] Consistent styling across components
- [ ] Loading states and animations
- [ ] Error handling improvements
- [ ] Keyboard shortcuts documentation
- [ ] Accessibility improvements
- [ ] Mobile responsiveness

---

## 🚀 Quick Start Guide

### **1. Install Dependencies**
```bash
cd /home/user/axiom-monorepo/frontend
npm install xterm xterm-addon-fit xterm-addon-web-links
```

### **2. Import Components**
```typescript
// In StudioLayout.tsx or MainWorkspace.tsx
import FileEditorArea from './components/studio/FileEditorArea';
import TerminalPanel from './components/studio/TerminalPanel';
import ProcessConsolePanel from './components/studio/ProcessConsolePanel';
import FileSearchPanel from './components/studio/FileSearchPanel';
```

### **3. Add to Layout**
```typescript
const StudioLayout: React.FC = () => {
  return (
    <div className="studio-layout">
      {/* Left Sidebar */}
      <aside className="sidebar">
        {activeSidebarTab === 'files' && <ProjectFilesPanel />}
        {activeSidebarTab === 'search' && <FileSearchPanel />}
      </aside>

      {/* Main Editor Area */}
      <main className="editor-area">
        <FileEditorArea />
      </main>

      {/* Right Panel */}
      <aside className="output-panel">
        {activeOutputTab === 'terminal' && <TerminalPanel />}
        {activeOutputTab === 'console' && <ProcessConsolePanel />}
      </aside>
    </div>
  );
};
```

### **4. Start Backend Services**
```bash
cd /home/user/axiom-monorepo/backend
npm run dev
```

### **5. Start Frontend**
```bash
cd /home/user/axiom-monorepo/frontend
npm run dev
```

### **6. Test Integration**
1. Open FileSearchPanel sidebar tab
2. Search for "useState"
3. Click a match - verify file opens in FileEditorArea
4. Open TerminalPanel - create terminal - verify I/O works
5. Open ProcessConsolePanel - start dev server - verify logs stream

---

## 📚 Documentation Files

### **Component Documentation**
- `/docs/phase3-day1-2-monaco-integration.md` - FileEditorArea
- `/docs/phase3-day3-4-terminal-integration.md` - TerminalPanel
- `/docs/phase3-day5-6-process-console.md` - ProcessConsolePanel
- `/docs/phase3-day7-8-file-search.md` - FileSearchPanel

### **Backend Documentation**
- `/backend/src/services/fileService.ts` - File operations
- `/backend/src/services/terminalService.ts` - Terminal management
- `/backend/src/services/processManager.ts` - Process management
- `/backend/src/services/searchService.ts` - File search

---

## 🐛 Troubleshooting

### **xterm.js not working**
```bash
# Install dependencies
npm install xterm xterm-addon-fit xterm-addon-web-links

# Verify imports
import { Terminal } from 'xterm';
import { FitAddon } from 'xterm-addon-fit';
import { WebLinksAddon } from 'xterm-addon-web-links';
import 'xterm/css/xterm.css';
```

### **WebSocket not connecting**
```typescript
// Check WebSocket service initialization
import { websocketService } from '../../services/websocketService';

// Verify connection
console.log('WebSocket connected:', websocketService.isConnected());

// Check event handlers
websocketService.on('terminal:data', (data) => {
  console.log('Terminal data received:', data);
});
```

### **File operations failing**
```typescript
// Check API service
import { api } from '../../services/api';

// Test file API
const response = await api.projects.getFileContent(projectId, 'src/App.tsx');
console.log('File content:', response.data);
```

### **Search not returning results**
```bash
# Backend: Verify ripgrep installed
rg --version

# Backend: Check SearchService logs
# Frontend: Check search request payload
const response = await api.studio.searchFiles(projectId, {
  projectId,
  query: 'test',
  scope: 'all_files',
  caseSensitive: false,
  useRegex: false,
  maxResults: 100
});
console.log('Search results:', response.data);
```

---

## ✅ Next Steps

1. **Complete Phase 3 Day 9-10:** ProjectFilesPanel component
2. **Complete Phase 3 Day 11-12:** End-to-end testing
3. **Backend Integration Testing:** Test all components with real backend
4. **Performance Optimization:** Virtual scrolling, lazy loading
5. **UI/UX Polish:** Animations, loading states, error handling
6. **Documentation:** User guide, keyboard shortcuts
7. **Deployment:** Production build and testing

---

**Integration Guide Status:** ✅ Complete for Days 1-8  
**Last Updated:** 2025-10-25  
**Next Milestone:** Phase 3 Day 9-10 - ProjectFilesPanel
