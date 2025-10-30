# TypeScript Errors Analysis

**Date**: 2025-10-29  
**Total Errors**: 376  
**Status**: Import paths fixed, categorizing remaining errors

---

## Error Categories

### TS6133 - Unused Variables/Imports (174 errors) - ⚠️ NON-BLOCKING
**Status**: Can be ignored for now, will be auto-fixed with ESLint later

These are just code cleanup warnings. Examples:
- Unused imports
- Unused function parameters
- Unused local variables

**Action**: Skip for now, handle in cleanup phase

---

### TS2339 - Property Does Not Exist (76 errors) - 🔴 BLOCKING
**Status**: CRITICAL - Must fix

**Root Causes**:
1. **APB Store Methods Missing** (10+ errors in `useAPBWebSocket.ts`):
   - `addCouncilMessage` 
   - `addCouncilDecision`
   - `setActiveDebate`
   - `updatePhaseProgress`
   - `setCurrentPhase`
   
2. **TerminalSession Type Mismatch** (`Terminal.tsx:358`):
   - Expected: `workingDirectory`
   - Actual: `cwd`

3. **ConflictResolutionPanel** (`ConflictResolutionPanel.tsx:93`):
   - Wrong API response type structure

4. **ErrorBoundary** (`ErrorBoundary.tsx:10,149`):
   - `import.meta.env` not typed for Vite

**Fix Priority**: HIGH - These prevent compilation

---

### TS7006 - Implicit 'any' Type (52 errors) - 🟡 MEDIUM
**Status**: Can be temporarily ignored with `// @ts-ignore`

**Common patterns**:
- Monaco Editor callbacks without types
- Event handlers missing parameter types
- Archive files that may not be in use

**Action**: Add `// @ts-ignore` or proper types where needed

---

### TS2307 - Cannot Find Module (29 errors) - 🔴 BLOCKING
**Status**: CRITICAL - Module resolution issues

**Problems**:
1. **Archive files** (`_archive/` folder):
   - Importing from moved/deleted modules
   - Old file structure references
   
2. **Missing modules**:
   - `monaco-editor` - Need to check if installed
   - `../../hooks/useProject` - Need to verify path
   - `../../services/aiCodeLensService` - May be deleted

**Action**: 
- Check if archive files are needed (likely can be excluded from tsconfig)
- Verify monaco-editor is installed
- Fix or remove broken imports

---

### TS2614 - Wrong Import Syntax (2 errors) - 🔴 BLOCKING
**Files**: 
- `CommitHistoryPanel.tsx:19`
- `ConflictResolutionPanel.tsx:14`

**Problem**:
```typescript
// Wrong
import { DiffViewer } from './DiffViewer';

// Correct
import DiffViewer from './DiffViewer';
```

**Fix**: Change to default import

---

### TS2554 - Wrong Argument Count (4 errors) - 🔴 BLOCKING
**Locations**:
- `ConflictResolutionPanel.tsx:149` - 3 args instead of 2
- `Terminal.tsx:106` - 1 arg instead of 2
- `useProjectFiles.ts:222` - 2 args instead of 3

**Action**: Check function signatures and fix calls

---

### Other Errors (Low Priority)
- **TS2305** - Module has no exported member (9 errors)
- **TS6196** - Unused but declared (6 errors) - can ignore
- **TS2322** - Type assignment errors (2 errors)
- **TS2304** - Cannot find name (2 errors)

---

## Systematic Fix Plan

### Phase 1: Exclude Archive Files (5 minutes)
**Action**: Update `tsconfig.json` to exclude `_archive` folder

```json
{
  "exclude": [
    "node_modules",
    "dist",
    "build",
    "**/_archive/**"
  ]
}
```

**Expected Result**: Eliminates ~20 errors from archive files

---

### Phase 2: Fix Critical Type Errors (30 minutes)

#### 2A. Fix DiffViewer Imports (2 files)
```typescript
// Change from named to default import
import DiffViewer from './DiffViewer';
```

#### 2B. Fix TerminalSession Property
```typescript
// In Terminal.tsx:358
// Change 'workingDirectory' to 'cwd'
const cwd = terminalSession.cwd;
```

#### 2C. Add Vite Environment Types
```typescript
// In src/vite-env.d.ts (create if doesn't exist)
/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_WS_URL: string
  // Add other env variables
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
```

#### 2D. Fix APB Store Methods
**Options**:
1. Add missing methods to APB store
2. Remove calls if feature isn't implemented
3. Comment out broken hooks temporarily

**Recommendation**: Check if Council feature is actually implemented

---

### Phase 3: Fix Module Resolution (15 minutes)

#### 3A. Check Monaco Editor Installation
```bash
cd frontend
npm list monaco-editor @monaco-editor/react
```

If missing:
```bash
npm install monaco-editor @monaco-editor/react
```

#### 3B. Fix Broken Hook Imports
- Verify `useProject` hook exists and path is correct
- Check if `aiCodeLensService` is needed or can be removed

---

### Phase 4: Fix Function Signature Mismatches (15 minutes)
- Review each TS2554 error
- Check actual function signatures
- Update function calls to match

---

### Phase 5: Add Type Annotations (Optional - 20 minutes)
- Add explicit types for `any` parameters
- Can be done later if time constrained

---

## Estimated Timeline

| Phase | Time | Priority |
|-------|------|----------|
| Exclude Archive | 5 min | 🔴 Critical |
| Fix Type Errors | 30 min | 🔴 Critical |
| Fix Module Resolution | 15 min | 🔴 Critical |
| Fix Function Signatures | 15 min | 🔴 Critical |
| Add Type Annotations | 20 min | 🟡 Optional |
| **TOTAL** | **65-85 min** | |

---

## Success Criteria

After fixes:
- ✅ Zero TS2307 (module not found) errors
- ✅ Zero TS2339 (property doesn't exist) errors on production code
- ✅ Zero TS2614 (wrong import) errors
- ✅ Zero TS2554 (wrong arg count) errors
- ⚠️ TS6133 warnings acceptable (will clean up later)
- ⚠️ TS7006 warnings acceptable with `// @ts-ignore` where needed

---

## Next Steps

1. ✅ Update tsconfig.json to exclude _archive
2. ⏳ Fix DiffViewer imports
3. ⏳ Add Vite environment types
4. ⏳ Fix Terminal property access
5. ⏳ Investigate APB store methods
6. ⏳ Check monaco-editor installation
7. ⏳ Fix function signature mismatches
8. ⏳ Re-run TypeScript check
9. ⏳ Build and test

---

**Last Updated**: 2025-10-29  
**Next Action**: Update tsconfig.json to exclude archive files
