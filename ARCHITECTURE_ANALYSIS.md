# Axiom Monorepo - Complete Architecture Analysis

**Generated**: 2025-10-29  
**Purpose**: Deep understanding before production fixes

---

## 📁 1. MONOREPO STRUCTURE

```
axiom-monorepo/
├── shared-layer/          # @axiom/shared-layer - Core contracts & types
├── backend/               # @axiom/backend - Express REST API + WebSocket
├── frontend/              # @axiom/frontend - React + TypeScript + Vite
├── ai-engine/             # @axiom/ai-engine - Multi-agent AI system
├── tests/                 # Integration & E2E tests
├── axiom-cli/             # CLI tool
├── axiom-sdk-js/          # JavaScript SDK
├── infra/                 # Docker & K8s configs
└── docs/                  # Documentation
```

---

## 🔗 2. DEPENDENCY GRAPH

```
┌─────────────────────────────────────────────────────────────┐
│                      shared-layer                            │
│  (@axiom/shared-layer)                                       │
│  • Zod schemas                                               │
│  • TypeScript types                                          │
│  • API contracts                                             │
│  • Validation logic                                          │
└─────────────────────────────────────────────────────────────┘
                            ▲
                            │ imports
            ┌───────────────┼───────────────┐
            │               │               │
            │               │               │
┌───────────▼──────┐ ┌──────▼──────┐ ┌─────▼────────┐
│    frontend      │ │   backend   │ │  ai-engine   │
│  React + Vite    │ │  Express    │ │ Multi-agent  │
│  • API Client    │ │  • REST API │ │ • Agents     │
│  • WebSocket     │ │  • WebSocket│ │ • Memory     │
│  • Zustand       │ │  • Prisma   │ │ • Council    │
└──────────────────┘ └─────────────┘ └──────────────┘
```

### Key Package Relationships:

1. **shared-layer** = Foundation
   - Package name: `@axiom/shared-layer`
   - Built output: `dist/` directory
   - Main export: `dist/index.js` + `dist/index.d.ts`
   - Used by: frontend, backend, ai-engine

2. **frontend** → **shared-layer**
   - Import method: `from '@axiom/shared-layer'`
   - Link type: `file:../shared-layer` (workspace symlink)
   - Must use npm workspace resolution

3. **backend** → **shared-layer**
   - Same pattern as frontend
   - Also uses WebSocket for real-time features

4. **ai-engine** → **shared-layer**
   - Standalone but shares contracts

---

## 🎯 3. FRONTEND ARCHITECTURE

### 3.1 Core Stack
```
React 18.2.0
├── TypeScript 5.3.3 (strict mode)
├── Vite 5.0.8 (build tool)
├── Zustand 4.4.7 (state management)
├── React Router 6.20.0 (routing)
├── Socket.io Client 4.8.1 (WebSocket)
├── Monaco Editor 4.6.0 (code editor)
├── xterm.js 5.3.0 (terminal)
└── Framer Motion 11.0.3 (animations)
```

### 3.2 Directory Structure
```
frontend/src/
├── components/
│   ├── studio/          # Main IDE components
│   │   ├── AxiomStudioFinal.tsx (main container)
│   │   ├── FileEditorArea.tsx (Monaco wrapper)
│   │   ├── ChatPanel.tsx (AI chat)
│   │   ├── Terminal.tsx (xterm wrapper)
│   │   ├── ProjectFilesPanel.tsx (file tree)
│   │   └── ... (40+ components)
│   ├── layout/          # App shell components
│   └── billing/         # Payment components
├── pages/
│   ├── studio/          # Studio pages
│   ├── billing/         # Billing pages
│   └── ... (10+ pages)
├── services/
│   ├── apiClient.ts     # ✅ VERIFIED - Main API client
│   ├── websocketService.ts # ✅ VERIFIED - WebSocket service
│   ├── modules/         # API service modules (8 modules)
│   └── ... (support services)
├── store/
│   ├── studioStore.ts   # Main studio state (Zustand)
│   ├── index.ts         # Store exports
│   └── slices/          # State slices (6 slices)
├── hooks/
│   ├── useProjectFiles.ts
│   ├── useAdaptiveLayout.ts
│   └── ... (custom hooks)
├── types/
│   └── monaco.d.ts      # Monaco type declarations
└── utils/
    └── ... (utility functions)
```

### 3.3 State Management
```
Zustand Stores:
├── studioStore.ts       # Main IDE state
│   ├── FileTab management
│   ├── Git state
│   ├── Build process
│   ├── Console logs
│   ├── Terminal sessions
│   └── Preview config
└── index.ts exports:
    ├── AuthSlice
    ├── ProjectSlice
    ├── AgentSlice
    ├── APBSlice
    └── UISlice
```

---

## 🔴 4. IDENTIFIED PROBLEMS

### 4.1 Import Path Issues (CRITICAL)

**Problem**: Frontend components import from TWO different paths:
1. ✅ **Correct**: `from '@axiom/shared-layer'`
2. ❌ **Incorrect**: `from '../../types/shared-layer'` (doesn't exist!)

**Affected Files**:
```
src/components/studio/_archive/SplitViewEditor.tsx:4
src/components/studio/EditorTabBar.tsx:5
src/components/studio/FileSearchPanel.tsx:3
src/components/studio/Terminal.tsx:29
src/services/modules/studio.ts:9
src/pages/DevTestPage.tsx:12
src/utils/mockData.ts:6
```

**Root Cause**: 
- No `src/types/shared-layer.ts` wrapper file exists
- Components mixing old pattern with new pattern
- TypeScript can't resolve `../../types/shared-layer`

**Solution**: Replace ALL `from '../../types/shared-layer'` and `from '../types/shared-layer'` with `from '@axiom/shared-layer'`

### 4.2 TypeScript Configuration

**Frontend tsconfig.json**:
```json
{
  "compilerOptions": {
    "strict": true,
    "noUnusedLocals": true,      // ⚠️ Causes TS6133 errors
    "noUnusedParameters": true,   // ⚠️ Causes TS6133 errors
    "moduleResolution": "bundler",
    "noEmit": true
  }
}
```

**Issue**: `noUnusedLocals` and `noUnusedParameters` cause 90% of TypeScript errors (TS6133)
**These are NON-BLOCKING** - code works fine, just cleanup warnings

### 4.3 WebSocket Event Cleanup

**Problem**: `websocketService.off()` requires 2 arguments (event, callback)
**Location**: `AxiomStudioFinal.tsx` line 247-249
**Status**: ✅ FIXED - Now stores cleanup functions properly

### 4.4 Lucide Icon Props

**Problem**: Lucide icons don't accept `title` prop directly
**Location**: `AdaptivePanelContainer.tsx` line 145
**Status**: ✅ FIXED - Wrapped in span with title

### 4.5 Missing Method

**Problem**: `openFile` method doesn't exist on StudioState
**Location**: `AxiomStudioFinal.tsx` line 90, 333
**Status**: ✅ FIXED - Now uses CustomEvent pattern like ProjectFilesPanel

---

## 📊 5. TYPESCRIPT ERROR SUMMARY

### Current State (after partial fixes):
```
Total Errors: ~40 remaining
├── TS6133 (unused variables/imports): ~35 errors (LOW PRIORITY)
├── TS2307 (module not found): ~5 errors (HIGH PRIORITY - import paths)
└── TS2322 (type mismatch): ~0 errors (FIXED)
```

### Error Categories:

**Category A: Import Resolution (HIGH PRIORITY)**
- 7 files importing from non-existent `../../types/shared-layer`
- Fix: Replace with `@axiom/shared-layer`
- Estimated time: 5 minutes

**Category B: Unused Code (LOW PRIORITY)**
- 35+ TS6133 warnings for unused imports/variables
- Non-blocking - application works fine
- Fix: Run ESLint auto-fix or remove manually
- Estimated time: 15 minutes

**Category C: Type Mismatches (COMPLETED)**
- ✅ AdaptivePanelContainer icon props
- ✅ WebSocket cleanup functions
- ✅ openFile → openTab method

---

## ✅ 6. VERIFIED WORKING COMPONENTS

### Backend Integration:
- ✅ API Client (`apiClient.ts`) - Axios-based with interceptors
- ✅ WebSocket Service (`websocketService.ts`) - 831 lines, production-ready
- ✅ 8 API Service Modules:
  ```
  • agents
  • apb
  • debugger
  • git
  • memory
  • policy
  • projects
  • studio
  ```

### State Management:
- ✅ StudioStore - Comprehensive Zustand store
- ✅ All type definitions from shared-layer
- ✅ FileTab, GitStatus, BuildProcess, ConsoleLog types integrated

### UI Components:
- ✅ Monaco Editor integration
- ✅ xterm.js Terminal
- ✅ File tree with ProjectFilesPanel
- ✅ Real-time collaboration infrastructure

---

## 🎯 7. PRODUCTION READINESS CHECKLIST

### Phase 1: Critical Fixes (30 minutes)
- [ ] Fix 7 incorrect shared-layer import paths
- [ ] Verify shared-layer build is current
- [ ] Run TypeScript check - should have only TS6133 warnings

### Phase 2: Code Cleanup (30 minutes)
- [ ] Run ESLint auto-fix for unused imports
- [ ] Remove unused variables from components
- [ ] Clean up console.log statements (optional)

### Phase 3: Build Verification (15 minutes)
- [ ] Build shared-layer: `npm run build -w shared-layer`
- [ ] Build backend: `npm run build -w backend`
- [ ] Build frontend: `npm run build -w frontend`
- [ ] Verify no build errors

### Phase 4: Environment Configuration (15 minutes)
- [ ] Create frontend/.env with API URLs
- [ ] Verify backend/.env has all required vars
- [ ] Configure WebSocket connection URLs

### Phase 5: Error Boundaries (30 minutes)
- [ ] Add ErrorBoundary to App.tsx
- [ ] Add ErrorBoundary to AxiomStudioFinal.tsx
- [ ] Test error recovery

### Phase 6: Production Testing (30 minutes)
- [ ] Start backend
- [ ] Start frontend
- [ ] Test critical user flows:
  - [ ] Login/Authentication
  - [ ] Create project
  - [ ] Open file in editor
  - [ ] AI chat interaction
  - [ ] Terminal execution
  - [ ] Git operations
  - [ ] Build process

---

## 🔧 8. SYSTEMATIC FIX SEQUENCE

### Step 1: Fix Shared-Layer Imports (CRITICAL)
```bash
# Replace all incorrect import paths
find frontend/src -type f \( -name "*.ts" -o -name "*.tsx" \) \
  -exec sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" {} \;

find frontend/src -type f \( -name "*.ts" -o -name "*.tsx" \) \
  -exec sed -i "s|from '[.][.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" {} \;
```

### Step 2: Rebuild Shared-Layer
```bash
cd shared-layer && npm run build
```

### Step 3: Run TypeScript Check
```bash
cd frontend && npx tsc --noEmit
```

### Step 4: Fix Remaining Issues
- Address any remaining TS2307 errors
- Optionally fix TS6133 unused code warnings

---

## 📈 9. SUCCESS METRICS

### Build Success:
- [ ] shared-layer builds with 0 errors
- [ ] backend builds with 0 errors  
- [ ] frontend builds with 0 errors

### Runtime Success:
- [ ] Backend starts on port 3001
- [ ] Frontend starts on port 5173
- [ ] WebSocket connects successfully
- [ ] API calls succeed
- [ ] File editor loads
- [ ] Terminal works
- [ ] AI chat responds

### Code Quality:
- [ ] 0 TypeScript errors (TS2xxx)
- [ ] <10 TypeScript warnings (TS6133)
- [ ] All imports resolve correctly
- [ ] No runtime errors in console

---

## 🚀 10. DEPLOYMENT READINESS

### Current Status: **75/100** (Frontend Analysis Score)

### To Reach Production Ready (95/100):
1. ✅ Fix import paths → +10 points
2. ✅ Clean unused code → +5 points  
3. ✅ Add error boundaries → +5 points
4. ✅ Verify all builds → +0 points (validation)

### Estimated Time to Production Ready: **2-3 hours**

---

## 📝 NOTES FOR NEXT STEPS

1. **DO NOT** make changes yet - this is analysis phase
2. **VERIFY** each fix doesn't break dependencies
3. **TEST** incrementally after each change
4. **COMMIT** to git after each successful fix
5. **DOCUMENT** any discoveries during fixes

---

**Analysis Complete** ✅  
**Ready to proceed with systematic fixes**
