# Axiom Production Fix Plan

**Created**: 2025-10-29  
**Status**: Ready to Execute  
**Estimated Time**: 2-3 hours  
**Current Score**: 75/100 → Target: 95/100

---

## 🎯 EXECUTIVE SUMMARY

After deep analysis of the Axiom monorepo, I've identified the root causes of all issues:

### Primary Issues:
1. **7 files** import from non-existent `../../types/shared-layer` path
2. **35+ warnings** for unused imports/variables (non-blocking)
3. **Missing error boundaries** for production resilience
4. **Environment configuration** needs setup

### Good News:
- ✅ Core architecture is solid and well-designed
- ✅ API Client & WebSocket service are production-ready
- ✅ All type definitions properly exported from shared-layer
- ✅ State management (Zustand) is comprehensive
- ✅ Recent fixes resolved critical TypeScript errors

---

## 📋 DETAILED FIX SEQUENCE

### PHASE 1: Fix Import Paths (CRITICAL - 15 minutes)

**Problem**: 7 files import from non-existent path  
**Impact**: TypeScript compilation fails  
**Priority**: MUST FIX FIRST

#### Files to Fix:
```
1. src/components/studio/_archive/SplitViewEditor.tsx
2. src/components/studio/EditorTabBar.tsx
3. src/components/studio/FileSearchPanel.tsx
4. src/components/studio/Terminal.tsx
5. src/services/modules/studio.ts
6. src/pages/DevTestPage.tsx
7. src/utils/mockData.ts
```

#### Fix Pattern:
```typescript
// ❌ WRONG
import { Type } from '../../types/shared-layer';
import { Type } from '../types/shared-layer';

// ✅ CORRECT
import { Type } from '@axiom/shared-layer';
```

#### Execution Commands:
```bash
cd /home/user/axiom-monorepo/frontend

# Fix specific files
sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/components/studio/_archive/SplitViewEditor.tsx

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/components/studio/EditorTabBar.tsx

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/components/studio/FileSearchPanel.tsx

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/components/studio/Terminal.tsx

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/services/modules/studio.ts

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/pages/DevTestPage.tsx

sed -i "s|from '[.][.]/types/shared-layer'|from '@axiom/shared-layer'|g" \
  src/utils/mockData.ts
```

#### Verification:
```bash
# Should return 0 results
grep -rn "from.*'[.][.]/types/shared-layer'" src/ --include="*.ts" --include="*.tsx"
grep -rn "from.*'[.][.][.]/types/shared-layer'" src/ --include="*.ts" --include="*.tsx"
```

---

### PHASE 2: Rebuild Shared-Layer (5 minutes)

**Purpose**: Ensure all type definitions are up-to-date

```bash
cd /home/user/axiom-monorepo/shared-layer
npm run build

# Verify build output
ls -la dist/
ls -la dist/contracts/
```

**Expected Output**:
- `dist/index.js` and `dist/index.d.ts` exist
- `dist/contracts/*.js` and `dist/contracts/*.d.ts` exist
- No build errors

---

### PHASE 3: TypeScript Compilation Check (5 minutes)

```bash
cd /home/user/axiom-monorepo/frontend
npx tsc --noEmit 2>&1 | tee /tmp/tsc-output.txt
```

**Expected Result**:
- ✅ 0 TS2307 errors (module not found)
- ✅ 0 TS2339 errors (property doesn't exist)  
- ✅ 0 TS2554 errors (argument count mismatch)
- ⚠️ Only TS6133 warnings (unused variables) - acceptable

**If Errors Remain**:
- Check if specific types are exported from shared-layer
- Verify import paths are correct
- Ensure shared-layer build completed successfully

---

### PHASE 4: Clean Up Unused Code (OPTIONAL - 20 minutes)

**Note**: This is LOW PRIORITY - application works fine with TS6133 warnings

#### Option A: Auto-fix with ESLint (Recommended)
```bash
cd /home/user/axiom-monorepo/frontend
npx eslint --fix src/ --ext .ts,.tsx
```

#### Option B: Manual cleanup
Review each TS6133 warning and:
1. Remove unused imports
2. Remove unused variables
3. Add underscore prefix for intentionally unused params: `_param`

#### Files with Most Warnings:
```
• AxiomStudioFinal.tsx - 15 warnings
• AICodeLensProvider.tsx - 7 warnings
• Various other components - 1-3 warnings each
```

---

### PHASE 5: Add Error Boundaries (20 minutes)

#### 5.1 Install react-error-boundary (if not present)
```bash
cd /home/user/axiom-monorepo/frontend
# Already installed - verify
npm list react-error-boundary
```

#### 5.2 Create ErrorBoundary Component
```bash
# Create file: src/components/ErrorBoundary.tsx
```

**Code**:
```typescript
import React from 'react';
import { ErrorBoundary as ReactErrorBoundary, FallbackProps } from 'react-error-boundary';

function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  return (
    <div className="min-h-screen bg-[#0e1525] flex items-center justify-center p-4">
      <div className="bg-[#1c2333] border border-red-500/30 rounded-lg p-8 max-w-2xl w-full">
        <h1 className="text-2xl font-bold text-red-400 mb-4">
          Something went wrong
        </h1>
        <pre className="text-sm text-gray-300 bg-[#0e1525] p-4 rounded overflow-auto mb-4">
          {error.message}
        </pre>
        <button
          onClick={resetErrorBoundary}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

export function ErrorBoundary({ children }: ErrorBoundaryProps) {
  return (
    <ReactErrorBoundary
      FallbackComponent={ErrorFallback}
      onError={(error, info) => {
        console.error('Error caught by boundary:', error, info);
        // TODO: Send to error tracking service (Sentry, etc.)
      }}
    >
      {children}
    </ReactErrorBoundary>
  );
}
```

#### 5.3 Wrap App.tsx
```typescript
// In App.tsx, wrap the entire app
import { ErrorBoundary } from './components/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        {/* existing routes */}
      </BrowserRouter>
    </ErrorBoundary>
  );
}
```

#### 5.4 Wrap AxiomStudioFinal.tsx
```typescript
// In pages/studio/StudioPage.tsx or wherever AxiomStudioFinal is used
import { ErrorBoundary } from '../../components/ErrorBoundary';

function StudioPage() {
  return (
    <ErrorBoundary>
      <AxiomStudioFinal projectId={projectId} />
    </ErrorBoundary>
  );
}
```

---

### PHASE 6: Environment Configuration (15 minutes)

#### 6.1 Frontend .env
```bash
cd /home/user/axiom-monorepo/frontend
cat > .env << 'EOF'
# API Configuration
VITE_API_BASE_URL=http://localhost:3001
VITE_API_TIMEOUT=30000

# WebSocket Configuration  
VITE_WEBSOCKET_URL=http://localhost:3001

# Feature Flags
VITE_ENABLE_COLLABORATION=true
VITE_ENABLE_AI_CHAT=true
VITE_ENABLE_TERMINAL=true

# Environment
VITE_ENV=development
EOF
```

#### 6.2 Backend .env (verify exists)
```bash
cd /home/user/axiom-monorepo/backend
ls -la .env
cat .env
```

**Required Variables**:
```env
PORT=3001
NODE_ENV=development
DATABASE_URL=postgresql://...
JWT_SECRET=...
STRIPE_SECRET_KEY=...
OPENAI_API_KEY=...
```

#### 6.3 Update API Client to use env vars
```typescript
// In frontend/src/services/apiClient.ts
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3001';
const API_TIMEOUT = import.meta.env.VITE_API_TIMEOUT || 30000;
```

---

### PHASE 7: Build All Packages (15 minutes)

```bash
cd /home/user/axiom-monorepo

# Build in dependency order
echo "Building shared-layer..."
npm run build:shared

echo "Building backend..."
npm run build:backend

echo "Building frontend..."
npm run build:frontend

echo "Building ai-engine..."
npm run build:ai-engine
```

**Success Criteria**:
- All builds complete with exit code 0
- No TypeScript errors in output
- dist/ directories created for each package

**If Build Fails**:
1. Check error message for specific file/line
2. Verify import paths are correct
3. Ensure shared-layer built successfully first
4. Check for circular dependencies

---

### PHASE 8: Integration Testing (30 minutes)

#### 8.1 Start Backend
```bash
cd /home/user/axiom-monorepo/backend
npm run dev

# Verify in another terminal
curl http://localhost:3001/health
```

**Expected**: `{"status":"ok"}`

#### 8.2 Start Frontend
```bash
cd /home/user/axiom-monorepo/frontend
npm run dev

# Should start on port 5173
```

**Expected**: Vite dev server running, no console errors

#### 8.3 Test Critical Flows

**Test 1: Authentication**
- Navigate to http://localhost:5173
- Click Login
- Enter credentials
- Verify successful login

**Test 2: Project Creation**
- Click "New Project"
- Enter project details
- Verify project appears in list

**Test 3: Studio**
- Open a project
- Verify file tree loads
- Click on a file
- Verify Monaco editor opens file
- Make an edit
- Verify file marked as dirty

**Test 4: AI Chat**
- Type a message in chat panel
- Verify message sent
- Verify response received from AI

**Test 5: Terminal**
- Open terminal panel
- Type `ls` command
- Verify output appears

**Test 6: WebSocket**
- Open browser DevTools → Network → WS
- Verify WebSocket connection established
- Verify messages flowing

---

### PHASE 9: Production Build (10 minutes)

```bash
cd /home/user/axiom-monorepo/frontend
npm run build

# Check dist/ directory
ls -la dist/
du -sh dist/

# Preview production build
npm run preview
```

**Expected**:
- Build completes successfully
- dist/ directory contains index.html, assets/, etc.
- Bundle size reasonable (<5MB for main bundle)
- Preview server starts on port 4173

---

### PHASE 10: Final Verification (10 minutes)

#### Checklist:
- [ ] No TypeScript errors (`npx tsc --noEmit`)
- [ ] All imports from `@axiom/shared-layer` work
- [ ] Backend starts without errors
- [ ] Frontend dev server starts without errors
- [ ] Production build succeeds
- [ ] WebSocket connects successfully
- [ ] API calls succeed (check Network tab)
- [ ] File editor loads and works
- [ ] Terminal executes commands
- [ ] AI chat responds
- [ ] Error boundaries catch errors gracefully
- [ ] No console errors during normal usage

#### Performance Checks:
- [ ] Initial page load < 3 seconds
- [ ] File opens < 500ms
- [ ] WebSocket latency < 100ms
- [ ] AI response starts < 2 seconds

---

## 🚨 TROUBLESHOOTING

### Issue: TypeScript still shows TS2307 after fixing imports
**Solution**:
```bash
# Clear TypeScript cache
cd frontend
rm -rf node_modules/.vite
rm -rf dist
npm run build
```

### Issue: "Cannot find module '@axiom/shared-layer'"
**Solution**:
```bash
# Rebuild shared-layer and reinstall
cd /home/user/axiom-monorepo
cd shared-layer && npm run build
cd ..
npm install
```

### Issue: WebSocket connection fails
**Solution**:
1. Check backend is running on port 3001
2. Verify CORS is enabled in backend
3. Check browser console for WebSocket errors
4. Verify WebSocket URL in frontend matches backend

### Issue: Error boundaries not catching errors
**Solution**:
1. Verify react-error-boundary is installed
2. Check ErrorBoundary is wrapping components
3. Test by throwing an error: `throw new Error('test')`

---

## 📊 SUCCESS METRICS

### Before Fixes:
- TypeScript errors: ~40
- Build status: ❌ Fails
- Production ready: 75/100

### After Fixes:
- TypeScript errors: 0 (only TS6133 warnings)
- Build status: ✅ Success
- Production ready: 95/100

---

## 🎉 COMPLETION CHECKLIST

- [ ] Phase 1: Import paths fixed (7 files)
- [ ] Phase 2: Shared-layer rebuilt
- [ ] Phase 3: TypeScript check passes
- [ ] Phase 4: Unused code cleaned (optional)
- [ ] Phase 5: Error boundaries added
- [ ] Phase 6: Environment variables configured
- [ ] Phase 7: All packages build successfully
- [ ] Phase 8: Integration tests pass
- [ ] Phase 9: Production build succeeds
- [ ] Phase 10: Final verification complete

---

## 📝 POST-COMPLETION TASKS

1. **Git Commit**:
```bash
cd /home/user/axiom-monorepo
git add .
git commit -m "fix: resolve import paths and make production ready

- Fix 7 files importing from non-existent shared-layer path
- Add error boundaries for production resilience  
- Configure environment variables
- Clean up unused imports/variables
- Verify all builds pass
- Test critical user flows

Production Ready Score: 95/100"
```

2. **Update Documentation**:
- Update README.md with build instructions
- Document environment variable requirements
- Add troubleshooting section

3. **Deploy**:
- Push to staging environment
- Run smoke tests
- Deploy to production

---

**Plan Created By**: AI Assistant  
**Ready to Execute**: YES ✅  
**Estimated Total Time**: 2-3 hours  
**Risk Level**: LOW (fixes are straightforward)
