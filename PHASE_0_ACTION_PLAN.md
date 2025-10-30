# ✅ PHASE 0 COMPLETE - Action Plan for Phase 1

**Date**: 2025-10-25  
**Phase 0 Status**: ✅ COMPLETE  
**Phase 1 Status**: 🎯 READY TO START  
**Estimated Duration**: 3-5 days

---

## 🎉 Phase 0 Accomplishments

### ✅ **Deliverables**
1. ✅ `PHASE_0_ARCHITECTURE_AUDIT.md` - Complete 752-line audit
2. ✅ `PHASE_0_SUMMARY.md` - Quick reference summary
3. ✅ `PHASE_0_VISUAL_COMPARISON.md` - Visual diagrams
4. ✅ `PHASE_0_ACTION_PLAN.md` - This document

### ✅ **Key Findings**
- **Backend**: 9/10 contract usage ✅
- **Frontend**: 3/10 contract usage ⚠️ (needs improvement)
- **Architecture**: Solid foundation, ready for enhancement
- **Components**: 217KB to keep, 32KB to remove, 120KB to create

### ✅ **Decisions Made**
- Use Replit-style 3-panel layout
- Move Chat to Sidebar tab
- Create dedicated Output Panel
- Remove Blueprint/Council visualizations
- Add Terminal, Console, Preview tabs

---

## 🚀 PHASE 1: Shared-Layer Contract Integration

**Priority**: CRITICAL  
**Duration**: 3-5 days  
**Dependencies**: None (Foundation work)

---

## 📋 Phase 1 Task Breakdown

### **Day 1: Create Studio Contracts** (4-6 hours)

#### Task 1.1: Create `studioContracts.ts`
**File**: `/shared-layer/src/contracts/studioContracts.ts`

```typescript
import { z } from 'zod';

/**
 * File Tab Schema
 * Represents an open editor tab
 */
export const FileTabSchema = z.object({
  id: z.string().uuid(),
  path: z.string(),
  filename: z.string(),
  content: z.string(),
  language: z.string(),
  isDirty: z.boolean().default(false),
  savedContent: z.string().optional(),
  cursorPosition: z.object({
    line: z.number().int().min(1),
    column: z.number().int().min(0),
  }).optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type FileTab = z.infer<typeof FileTabSchema>;

/**
 * Process Status Enum
 */
export enum ProcessStatus {
  IDLE = 'idle',
  STARTING = 'starting',
  RUNNING = 'running',
  STOPPING = 'stopping',
  STOPPED = 'stopped',
  ERROR = 'error',
  CRASHED = 'crashed',
}

/**
 * Build Process Schema
 * Represents a running development server
 */
export const BuildProcessSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  status: z.nativeEnum(ProcessStatus),
  port: z.number().int().positive().optional(),
  url: z.string().url().optional(),
  pid: z.number().int().positive().optional(),
  command: z.string(),
  workingDirectory: z.string(),
  startedAt: z.string().datetime().optional(),
  stoppedAt: z.string().datetime().optional(),
  exitCode: z.number().int().optional(),
  memory: z.number().int().nonnegative().optional(), // bytes
  cpu: z.number().min(0).max(100).optional(), // percentage
});

export type BuildProcess = z.infer<typeof BuildProcessSchema>;

/**
 * Console Log Level Enum
 */
export enum ConsoleLogLevel {
  LOG = 'log',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug',
}

/**
 * Console Log Schema
 * Represents a log entry in the console
 */
export const ConsoleLogSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  level: z.nativeEnum(ConsoleLogLevel),
  message: z.string(),
  timestamp: z.string().datetime(),
  source: z.string().optional(),
  stackTrace: z.string().optional(),
  metadata: z.record(z.any()).optional(),
});

export type ConsoleLog = z.infer<typeof ConsoleLogSchema>;

/**
 * Terminal Session Schema
 * Represents an interactive terminal session
 */
export const TerminalSessionSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  title: z.string().default('Terminal'),
  workingDirectory: z.string(),
  isActive: z.boolean().default(true),
  shell: z.string().default('/bin/bash'),
  rows: z.number().int().positive().default(24),
  cols: z.number().int().positive().default(80),
  createdAt: z.string().datetime(),
});

export type TerminalSession = z.infer<typeof TerminalSessionSchema>;

/**
 * Terminal Output Schema
 */
export const TerminalOutputSchema = z.object({
  sessionId: z.string().uuid(),
  data: z.string(),
  timestamp: z.string().datetime(),
});

export type TerminalOutput = z.infer<typeof TerminalOutputSchema>;

/**
 * Terminal Input Schema
 */
export const TerminalInputSchema = z.object({
  sessionId: z.string().uuid(),
  data: z.string(),
});

export type TerminalInput = z.infer<typeof TerminalInputSchema>;

/**
 * Preview Configuration Schema
 */
export const PreviewConfigSchema = z.object({
  projectId: z.string().uuid(),
  url: z.string().url(),
  port: z.number().int().positive(),
  isRunning: z.boolean(),
  autoRefresh: z.boolean().default(true),
  refreshInterval: z.number().int().positive().optional(), // ms
  isMobileView: z.boolean().default(false),
  deviceWidth: z.number().int().positive().optional(),
});

export type PreviewConfig = z.infer<typeof PreviewConfigSchema>;

/**
 * Search Result Schema
 */
export const SearchResultSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  filePath: z.string(),
  line: z.number().int().positive(),
  column: z.number().int().nonnegative(),
  matchText: z.string(),
  lineContent: z.string(),
  beforeContext: z.array(z.string()).optional(),
  afterContext: z.array(z.string()).optional(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;

/**
 * Search Query Schema
 */
export const SearchQuerySchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1),
  isRegex: z.boolean().default(false),
  isCaseSensitive: z.boolean().default(false),
  isWholeWord: z.boolean().default(false),
  includePatterns: z.array(z.string()).optional(),
  excludePatterns: z.array(z.string()).optional(),
  maxResults: z.number().int().positive().max(1000).default(100),
});

export type SearchQuery = z.infer<typeof SearchQuerySchema>;

/**
 * Package Info Schema
 * npm package information
 */
export const PackageInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  author: z.string().optional(),
  license: z.string().optional(),
  homepage: z.string().url().optional(),
  repository: z.string().url().optional(),
  keywords: z.array(z.string()).optional(),
  dependencies: z.record(z.string()).optional(),
  devDependencies: z.record(z.string()).optional(),
  isInstalled: z.boolean(),
  latestVersion: z.string().optional(),
  outdated: z.boolean().default(false),
});

export type PackageInfo = z.infer<typeof PackageInfoSchema>;

/**
 * Package Operation Schema
 */
export const PackageOperationSchema = z.object({
  projectId: z.string().uuid(),
  operation: z.enum(['install', 'uninstall', 'update']),
  packageName: z.string(),
  version: z.string().optional(),
  isDev: z.boolean().default(false),
});

export type PackageOperation = z.infer<typeof PackageOperationSchema>;

/**
 * Sidebar Tab Enum
 */
export enum SidebarTab {
  FILES = 'files',
  CHAT = 'chat',
  SEARCH = 'search',
  GIT = 'git',
  PACKAGES = 'packages',
  SETTINGS = 'settings',
}

/**
 * Output Panel Tab Enum
 */
export enum OutputPanelTab {
  PREVIEW = 'preview',
  CONSOLE = 'console',
  TERMINAL = 'terminal',
  LOGS = 'logs',
  AI_STATUS = 'ai_status',
}

/**
 * Keyboard Shortcut Schema
 */
export const KeyboardShortcutSchema = z.object({
  id: z.string(),
  key: z.string(),
  description: z.string(),
  action: z.string(),
  modifiers: z.object({
    ctrl: z.boolean().default(false),
    shift: z.boolean().default(false),
    alt: z.boolean().default(false),
    meta: z.boolean().default(false),
  }),
});

export type KeyboardShortcut = z.infer<typeof KeyboardShortcutSchema>;

/**
 * Command Palette Item Schema
 */
export const CommandPaletteItemSchema = z.object({
  id: z.string(),
  label: z.string(),
  description: z.string().optional(),
  category: z.string(),
  icon: z.string().optional(),
  shortcut: z.string().optional(),
  action: z.function().args().returns(z.promise(z.void())),
});

export type CommandPaletteItem = z.infer<typeof CommandPaletteItemSchema>;
```

**Action Items**:
- [ ] Create file `/shared-layer/src/contracts/studioContracts.ts`
- [ ] Add all schemas listed above
- [ ] Export from `/shared-layer/src/index.ts`

#### Task 1.2: Export from Shared-Layer Index
**File**: `/shared-layer/src/index.ts`

Add:
```typescript
// Studio Contracts
export * from './contracts/studioContracts';
export type {
  FileTab,
  BuildProcess,
  ConsoleLog,
  TerminalSession,
  PreviewConfig,
  SearchResult,
  SearchQuery,
  PackageInfo,
} from './contracts/studioContracts';

export {
  ProcessStatus,
  ConsoleLogLevel,
  SidebarTab,
  OutputPanelTab,
} from './contracts/studioContracts';
```

**Action Items**:
- [ ] Update `/shared-layer/src/index.ts`
- [ ] Run `npm run build` in shared-layer
- [ ] Verify types are exported

#### Task 1.3: Build Shared-Layer
```bash
cd /home/user/axiom-monorepo/shared-layer
npm run build
```

**Expected Output**:
- `dist/` folder updated
- No TypeScript errors
- All types available for import

---

### **Day 2: Migrate StudioStore** (4-6 hours)

#### Task 2.1: Update StudioStore Imports
**File**: `/frontend/src/store/studioStore.ts`

**Current**:
```typescript
// Custom interfaces (to be replaced)
export interface ChatMessage { ... }
export interface FileNode { ... }
export interface EditorTab { ... }
export interface GitStatus { ... }
```

**New**:
```typescript
import type {
  FileTab,
  BuildProcess,
  ConsoleLog,
  TerminalSession,
  PreviewConfig,
  ProcessStatus,
  ConsoleLogLevel,
  GitStatus,      // Already in shared-layer
  GitCommit,      // Already in shared-layer
  GitBranch,      // Already in shared-layer
  SidebarTab,
  OutputPanelTab,
} from '@axiom/shared-layer';

// Keep ChatMessage (AI-specific, not studio-specific)
export interface ChatMessage {
  id: string;
  role: 'user' | 'axiom' | 'system';
  content: string;
  timestamp: Date;
  metadata?: {...};
}

// Keep FileNode (UI tree structure)
export interface FileNode {
  id: string;
  name: string;
  path: string;
  type: 'file' | 'folder';
  children?: FileNode[];
  isExpanded?: boolean;
}

// Replace EditorTab with FileTab from shared-layer
// (Remove custom EditorTab interface)
```

**Action Items**:
- [ ] Import types from `@axiom/shared-layer`
- [ ] Replace `EditorTab` with `FileTab`
- [ ] Update all `EditorTab` references to `FileTab`
- [ ] Add new state: `buildProcess`, `consoleLogs`, `terminals`, `previewConfig`
- [ ] Keep `ChatMessage` and `FileNode` (UI-specific)

#### Task 2.2: Add New Studio State
```typescript
interface StudioState {
  // ... existing state ...

  // NEW: Process Management
  buildProcess: BuildProcess | null;
  consoleLogs: ConsoleLog[];
  
  // NEW: Terminal Management
  terminals: TerminalSession[];
  activeTerminalId: string | null;
  
  // NEW: Preview Configuration
  previewConfig: PreviewConfig | null;
  
  // NEW: Search
  searchQuery: string;
  searchResults: SearchResult[];
  isSearching: boolean;
  
  // NEW: Package Management
  installedPackages: PackageInfo[];
  isInstallingPackage: boolean;
  
  // NEW: UI State
  activeSidebarTab: SidebarTab;
  activeOutputTab: OutputPanelTab;
  
  // Actions for new state...
}
```

**Action Items**:
- [ ] Add all new state properties
- [ ] Add actions for process management
- [ ] Add actions for terminal management
- [ ] Add actions for preview config
- [ ] Add actions for search
- [ ] Add actions for packages

#### Task 2.3: Update Actions
```typescript
// NEW: Process Management Actions
startProcess: (config: BuildProcess) => void;
stopProcess: () => void;
updateProcessStatus: (status: ProcessStatus) => void;
addConsoleLog: (log: ConsoleLog) => void;
clearConsoleLogs: () => void;

// NEW: Terminal Actions
createTerminal: (session: TerminalSession) => void;
closeTerminal: (id: string) => void;
setActiveTerminal: (id: string) => void;

// NEW: Preview Actions
setPreviewConfig: (config: PreviewConfig) => void;
toggleAutoRefresh: () => void;
toggleMobileView: () => void;

// NEW: Search Actions
setSearchQuery: (query: string) => void;
setSearchResults: (results: SearchResult[]) => void;
clearSearch: () => void;

// NEW: Package Actions
setInstalledPackages: (packages: PackageInfo[]) => void;
addPackage: (pkg: PackageInfo) => void;
removePackage: (name: string) => void;

// NEW: UI Actions
setActiveSidebarTab: (tab: SidebarTab) => void;
setActiveOutputTab: (tab: OutputPanelTab) => void;
```

**Action Items**:
- [ ] Implement all new actions
- [ ] Update existing actions to use shared-layer types
- [ ] Test state management

---

### **Day 3: Backend Controller Updates** (3-4 hours)

#### Task 3.1: Create Studio Controller
**File**: `/backend/src/controllers/studioController.ts`

```typescript
import { BuildProcessSchema, ConsoleLogSchema } from '@axiom/shared-layer';

export const studioController = {
  // Process Management
  async startDev(req, res) {
    const { projectId } = req.params;
    const process = await processManager.startDev(projectId);
    res.json(BuildProcessSchema.parse(process));
  },
  
  async stopProcess(req, res) {
    const { projectId } = req.params;
    await processManager.stop(projectId);
    res.json({ success: true });
  },
  
  async getProcessStatus(req, res) {
    const { projectId } = req.params;
    const status = await processManager.getStatus(projectId);
    res.json(BuildProcessSchema.parse(status));
  },
  
  // Console Logs
  async getConsoleLogs(req, res) {
    const { projectId } = req.params;
    const logs = await processManager.getLogs(projectId);
    res.json(logs.map(log => ConsoleLogSchema.parse(log)));
  },
};
```

**Action Items**:
- [ ] Create `studioController.ts`
- [ ] Add process management endpoints
- [ ] Add console log endpoints
- [ ] Use shared-layer schemas for validation

#### Task 3.2: Create Studio Routes
**File**: `/backend/src/routes/studioRoutes.ts`

```typescript
import express from 'express';
import { studioController } from '../controllers/studioController';
import { authenticate } from '../middleware/authMiddleware';

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Process Management
router.post('/projects/:projectId/start', studioController.startDev);
router.post('/projects/:projectId/stop', studioController.stopProcess);
router.get('/projects/:projectId/status', studioController.getProcessStatus);

// Console Logs
router.get('/projects/:projectId/logs', studioController.getConsoleLogs);

export default router;
```

**Action Items**:
- [ ] Create `studioRoutes.ts`
- [ ] Add all studio routes
- [ ] Register in main routes index

#### Task 3.3: Update Main Routes
**File**: `/backend/src/routes/index.ts`

```typescript
import studioRoutes from './studioRoutes';

// Add to existing routes
router.use('/api/studio', studioRoutes);
```

**Action Items**:
- [ ] Import studio routes
- [ ] Register at `/api/studio`

---

### **Day 4: Frontend API Client** (2-3 hours)

#### Task 4.1: Create Studio API Module
**File**: `/frontend/src/services/modules/studio.ts`

```typescript
import type {
  BuildProcess,
  ConsoleLog,
  ProcessStatus,
} from '@axiom/shared-layer';
import { apiClient } from '../apiClient';

export const studioApi = {
  // Process Management
  async startDev(projectId: string): Promise<BuildProcess> {
    const { data } = await apiClient.post(`/studio/projects/${projectId}/start`);
    return data;
  },
  
  async stopProcess(projectId: string): Promise<void> {
    await apiClient.post(`/studio/projects/${projectId}/stop`);
  },
  
  async getProcessStatus(projectId: string): Promise<BuildProcess> {
    const { data } = await apiClient.get(`/studio/projects/${projectId}/status`);
    return data;
  },
  
  async getConsoleLogs(projectId: string): Promise<ConsoleLog[]> {
    const { data } = await apiClient.get(`/studio/projects/${projectId}/logs`);
    return data;
  },
};
```

**Action Items**:
- [ ] Create `studio.ts` API module
- [ ] Add all studio API calls
- [ ] Use shared-layer types
- [ ] Export from main API file

#### Task 4.2: Update API Index
**File**: `/frontend/src/services/api.ts`

```typescript
import { studioApi } from './modules/studio';

export const api = {
  // ... existing modules ...
  studio: studioApi,
};
```

**Action Items**:
- [ ] Import studio API
- [ ] Add to API exports

---

### **Day 5: Testing & Validation** (2-3 hours)

#### Task 5.1: Type Safety Verification
```bash
cd /home/user/axiom-monorepo

# Frontend type check
cd frontend
npm run type-check

# Backend type check
cd ../backend
npm run type-check

# Shared-layer type check
cd ../shared-layer
npm run build
```

**Expected**: Zero TypeScript errors

#### Task 5.2: Integration Testing
- [ ] Test StudioStore with new types
- [ ] Test API calls with shared-layer types
- [ ] Verify WebSocket events use correct types
- [ ] Test Git integration (unchanged)

#### Task 5.3: Documentation Update
- [ ] Update README with new architecture
- [ ] Document new contracts
- [ ] Add API endpoint documentation
- [ ] Update developer guide

---

## 📊 Phase 1 Success Criteria

### **Must Have** ✅
- [ ] All studio contracts created in shared-layer
- [ ] StudioStore uses shared-layer types
- [ ] Backend controllers use shared-layer schemas
- [ ] Frontend API uses shared-layer types
- [ ] Zero TypeScript errors
- [ ] All existing features still work

### **Should Have** ✅
- [ ] Process management endpoint stubs
- [ ] Terminal endpoint stubs
- [ ] Search endpoint stubs
- [ ] Documentation updated

### **Nice to Have** 🎯
- [ ] Unit tests for new contracts
- [ ] Integration tests
- [ ] Performance benchmarks

---

## 🎯 Phase 1 Deliverables

**Code Files**:
1. `/shared-layer/src/contracts/studioContracts.ts` - 300+ lines
2. `/shared-layer/src/index.ts` - Updated exports
3. `/frontend/src/store/studioStore.ts` - Migrated types
4. `/backend/src/controllers/studioController.ts` - New controller
5. `/backend/src/routes/studioRoutes.ts` - New routes
6. `/frontend/src/services/modules/studio.ts` - API client

**Documentation**:
1. `PHASE_1_COMPLETE.md` - Completion report
2. Updated README
3. API documentation

---

## 🚦 Go/No-Go Decision Points

### **Before Starting Phase 2**:
- [ ] All Phase 1 tasks complete
- [ ] Zero TypeScript errors
- [ ] All tests passing
- [ ] Code reviewed and approved
- [ ] Documentation updated

---

## 🔧 Tools & Commands

### **Development**
```bash
# Build shared-layer
cd shared-layer && npm run build

# Type check frontend
cd frontend && npm run type-check

# Type check backend
cd backend && npm run type-check

# Run tests
npm run test

# Start dev servers
npm run dev:all
```

### **Git Workflow**
```bash
# Create feature branch
git checkout -b feature/phase-1-contracts

# Commit frequently
git add .
git commit -m "Phase 1: Add studio contracts"

# Merge when complete
git checkout main
git merge feature/phase-1-contracts
```

---

## 📅 Timeline

```
Week 1 Schedule:
├─ Monday: Day 1 - Create Studio Contracts
├─ Tuesday: Day 2 - Migrate StudioStore
├─ Wednesday: Day 3 - Backend Controllers
├─ Thursday: Day 4 - Frontend API Client
└─ Friday: Day 5 - Testing & Validation

Weekend: Buffer for any issues
```

---

## ⚠️ Risk Mitigation

### **Risk 1**: Type conflicts with existing code
**Mitigation**: Gradual migration, keep old types temporarily

### **Risk 2**: Breaking changes in shared-layer
**Mitigation**: Semantic versioning, test thoroughly

### **Risk 3**: Performance impact
**Mitigation**: Lazy loading, code splitting

---

## ✅ Phase 0 → Phase 1 Transition Checklist

- [x] Phase 0 audit complete
- [x] Architecture documented
- [x] Component inventory done
- [x] Migration plan created
- [x] Visual diagrams complete
- [ ] Team review and approval
- [ ] Ready to start Phase 1

---

## 🎯 Next Steps

**Immediate Actions**:
1. Review this action plan
2. Get approval to proceed
3. Create feature branch: `feature/phase-1-contracts`
4. Start with Day 1: Create studio contracts

**After Phase 1**:
- Phase 2: Backend Services (processManager, terminalService)
- Phase 3: Layout Transformation
- Phase 4: Preview & Terminal UI
- Phase 5: AI Integration
- Phase 6: Polish & Testing

---

**Status**: ✅ Phase 0 COMPLETE, 🎯 Phase 1 READY TO START

**Confidence Level**: HIGH 🚀

**Let's build an amazing IDE!** 💪
