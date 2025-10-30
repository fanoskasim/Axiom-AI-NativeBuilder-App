# Axiom Production-Ready Roadmap

## 📋 Executive Summary

**Current Status**: Frontend has critical import path issues preventing compilation
**Root Cause**: Mixed import patterns for shared-layer types
**ETA to Production**: 2-3 hours (systematic fixes + testing)

---

## 🏗️ Architecture Overview

### Monorepo Structure (npm workspaces)
```
axiom-monorepo/
├── shared-layer/          # @axiom/shared-layer - Contracts & Types
├── backend/               # @axiom/backend - Express API Gateway
├── frontend/              # @axiom/frontend - React SPA
├── ai-engine/             # @axiom/ai-engine - AI Processing
├── axiom-cli/             # @axiom/cli - CLI Tool
├── axiom-sdk-js/          # @axiom/sdk - JavaScript SDK
└── tests/                 # E2E integration tests
```

### Dependency Flow
```
Frontend → @axiom/shared-layer (file:../shared-layer)
Backend  → @axiom/shared-layer (file:../shared-layer)
AI Engine → @axiom/shared-layer (file:../shared-layer)
```

### Build Order
1. `shared-layer` (TypeScript → dist/)
2. `backend` (TypeScript → dist/)
3. `frontend` (Vite → dist/)
4. `ai-engine` (TypeScript → dist/)

---

## 🐛 Critical Issues Found

### Issue #1: Incorrect Import Paths (BLOCKING)
**Severity**: 🔴 CRITICAL - Blocks compilation

**Problem**: Frontend uses two different import patterns:
- ✅ Correct: `from '@axiom/shared-layer'`
- ❌ Wrong: `from '../types/shared-layer'` (doesn't exist!)

**Affected Files** (10+):
```typescript
src/store/studioStore.ts                           // Lines 12, 18
src/components/studio/BranchDialog.tsx              // Line 4
src/components/studio/CommitHistoryPanel.tsx        // Line 18
src/components/studio/FileSearchPanel.tsx           // Line 8 (mixed!)
src/components/studio/Terminal.tsx                  // TBD
src/components/studio/EditorTabBar.tsx              // TBD
src/components/studio/_archive/SplitViewEditor.tsx  // TBD
src/pages/DevTestPage.tsx                           // TBD
src/services/modules/studio.ts                      // TBD
src/utils/mockData.ts                               // TBD
```

**Fix**: Batch replace all `'../types/shared-layer'` with `'@axiom/shared-layer'`

---

### Issue #2: TypeScript Errors (MIXED)
**Severity**: 🟡 MEDIUM - Mostly non-blocking

**Categories**:
1. **TS6133** (90%): Unused imports/variables → Non-blocking, cleanup via ESLint
2. **TS2307** (5%): Cannot find module → Import path issue (Issue #1)
3. **TS2339** (3%): Property doesn't exist → Fixed (openFile → openTab)
4. **TS2322** (2%): Type mismatch → Fixed (Lucide icon title prop)

**Current Count**: ~30 errors
- **Blocking**: ~3 (import resolution)
- **Non-blocking**: ~27 (unused variables)

---

### Issue #3: Missing Type Re-exports
**Severity**: 🟢 LOW - Already handled by shared-layer

**Status**: NOT AN ISSUE
- shared-layer/src/index.ts exports all types correctly
- shared-layer/dist/ build output is correct
- Frontend just needs to use correct import path

---

## ✅ What's Already Working

### ✅ Shared Layer
- ✅ Built successfully (dist/ exists with .js, .d.ts, .d.ts.map)
- ✅ All types properly exported from index.ts
- ✅ Package.json exports configured correctly
- ✅ Zod schemas defined for validation

### ✅ Frontend Services
- ✅ API Client (apiClient.ts) - 8 service modules, correct structure
- ✅ WebSocket Service (websocketService.ts) - 831 lines, 50+ events, production-ready
- ✅ Store Architecture - 6 Zustand stores properly organized
- ✅ Component Structure - Well-organized, follows patterns

### ✅ Backend
- ✅ Express server with Socket.IO
- ✅ Process Manager, Terminal Service, Search Service
- ✅ Real-time streaming via WebSocket
- ✅ 17/17 integration tests passing

---

## 🎯 Execution Plan

### Phase 1: Fix Import Paths (30 minutes)
**Status**: PENDING
**Priority**: 🔴 CRITICAL

**Steps**:
1. ✅ Identify all files using '../types/shared-layer'
2. ⏳ Batch replace with '@axiom/shared-layer' in each file
3. ⏳ Verify imports resolve correctly
4. ⏳ Run TypeScript compiler to check errors

**Command**:
```bash
cd frontend
# Find all occurrences
grep -rn "from.*types/shared-layer" src/

# After manual fix, verify
npx tsc --noEmit
```

---

### Phase 2: Fix Remaining TypeScript Errors (30 minutes)
**Status**: PENDING
**Priority**: 🔴 HIGH

**Steps**:
1. ⏳ Run `npx tsc --noEmit` to get fresh error list
2. ⏳ Categorize errors: BLOCKING vs NON-BLOCKING
3. ⏳ Fix only BLOCKING errors (type mismatches, missing exports)
4. ⏳ Skip unused variable warnings (handle via ESLint later)

**Acceptance Criteria**:
- Zero TS2307 (module not found) errors
- Zero TS2339 (property doesn't exist) errors  
- Zero TS2322 (type mismatch) errors
- TS6133 warnings acceptable (unused vars)

---

### Phase 3: Build All Packages (20 minutes)
**Status**: PENDING
**Priority**: 🔴 HIGH

**Steps**:
```bash
# 1. Build shared-layer
cd shared-layer
npm run build

# 2. Build backend
cd ../backend
npm run build

# 3. Build frontend
cd ../frontend
npm run build

# 4. Verify builds
ls -la */dist/
```

**Success Criteria**:
- All builds complete without errors
- dist/ directories populated
- No type errors in any workspace

---

### Phase 4: Start Services & Test (30 minutes)
**Status**: PENDING
**Priority**: 🔴 HIGH

**Steps**:
```bash
# Start backend
cd backend
pm2 start ecosystem.config.cjs

# Start frontend  
cd ../frontend
pm2 start ecosystem.config.cjs

# Check status
pm2 list

# Test API
curl http://localhost:3001/api/health

# Test frontend
curl http://localhost:3000
```

**Test Checklist**:
- [ ] Backend API responds
- [ ] Frontend loads without errors
- [ ] WebSocket connection establishes
- [ ] Auth flow works (login/signup)
- [ ] Studio page loads
- [ ] File operations work
- [ ] AI chat responds
- [ ] Terminal spawns

---

### Phase 5: Clean Up Non-Critical Issues (20 minutes)
**Status**: PENDING
**Priority**: 🟡 MEDIUM

**Steps**:
```bash
cd frontend

# Auto-fix unused imports/variables
npx eslint src --ext .ts,.tsx --fix

# Verify no new errors introduced
npm run build
```

---

### Phase 6: Production Deployment (30 minutes)
**Status**: PENDING
**Priority**: 🟡 MEDIUM

**Steps**:
1. Configure production environment variables
2. Run database migrations
3. Build all services for production
4. Deploy with PM2
5. Configure monitoring & logging
6. Set up SSL/TLS
7. Configure CDN for frontend assets

---

## 📊 Progress Tracking

### Overall Progress: 35% Complete

| Phase | Status | Time Est | Priority |
|-------|--------|----------|----------|
| Import Path Fixes | ⏳ Pending | 30 min | 🔴 Critical |
| TypeScript Errors | ⏳ Pending | 30 min | 🔴 High |
| Build All Packages | ⏳ Pending | 20 min | 🔴 High |
| Start & Test | ⏳ Pending | 30 min | 🔴 High |
| Clean Up | ⏳ Pending | 20 min | 🟡 Medium |
| Production Deploy | ⏳ Pending | 30 min | 🟡 Medium |

---

## 🚀 Next Actions

### Immediate (Now)
1. Fix all import paths in 10+ frontend files
2. Run TypeScript check to verify
3. Fix any remaining blocking errors

### Short-term (Next 1-2 hours)
1. Build all workspaces
2. Start services with PM2
3. Run integration tests
4. Verify end-to-end functionality

### Medium-term (Next 2-4 hours)
1. Clean up non-critical warnings
2. Add error boundaries
3. Configure production environment
4. Deploy and monitor

---

## 📝 Notes

### Key Decisions
- Using npm workspaces (not lerna/turborepo)
- TypeScript compilation (not babel)
- PM2 for process management
- Socket.IO for WebSockets
- Zustand for state management

### Patterns to Follow
1. **Imports**: Always use `'@axiom/shared-layer'` for types
2. **Errors**: Fix blocking errors first, warnings later
3. **Testing**: Manual testing before automated tests
4. **Deployment**: Build → Test → Deploy sequence

### Common Pitfalls
- ❌ Don't create src/types/shared-layer.ts re-export
- ❌ Don't fix unused variable warnings during critical phase
- ❌ Don't skip TypeScript checks before building
- ✅ Always build shared-layer first
- ✅ Use workspace protocol for dependencies

---

**Last Updated**: 2025-10-29
**Next Review**: After Phase 1 completion
