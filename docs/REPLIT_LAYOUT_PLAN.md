# Axiom Studio - Replit Layout Transformation Plan

## 🎯 Goal
Transform Axiom Studio from the current complex layout to a clean Replit-style interface.

## ✅ What We Want (Replit-Style)

### Layout Structure:
```
┌─────────────────────────────────────────────────────────────┐
│  [Logo] Axiom Studio  │  2 files open  │    [▶ Run] [⚙]    │  <- Top Header
├──┬────────────────────┬─────────────────────┬───────────────┤
│  │  FILES             │                     │ AI ASSISTANT  │
│🗂 ├────────────────────┤                     ├───────────────┤
│📁│  └─ src/           │                     │               │
│🔀│    ├─ index.ts     │   Monaco Editor     │  Chat with AI │
│🐛│    └─ app.ts       │   (Code editing)    │  messages     │
│  │                    │                     │  & input      │
│  │  File tree with    │   Multiple tabs     │               │
│  │  collapsible       │   Syntax highlight  │  Collapsible  │
│  │  folders           │   Git decorations   │  panel        │
└──┴────────────────────┴─────────────────────┴───────────────┘
   Activity Bar (12px)   Left Panel (280px)    Center (flex)   Right Panel (380px)
```

### Key Features:
1. **Activity Bar (Left)**: Icon buttons for Files, Git, Debug
2. **Left Panel**: Switchable between Files/Git/Debug
3. **Center**: Monaco Editor with file tabs
4. **Right Panel**: AI Chat (collapsible)
5. **No Top/Bottom bars** cluttering the interface
6. **Dark Theme**: #0e1525 background, #1c2333 panels

## 📁 Files Created

### New Layout Components:
1. **`ReplitStudio.tsx`** - Full version with Git & Debug (lazy loaded)
   - Status: ❌ Causes memory issues during build
   - Reason: GitPanel and DebugPanel too large

2. **`ReplitStudioFinal.tsx`** - Lightweight version with placeholders
   - Status: ✅ Successfully created
   - Features: Files panel works, Git/Debug show "Coming Soon" messages
   - Build Status: ❌ Still causes OOM (out of memory)

3. **`ReplitLayoutSimple.tsx`** - Early attempt
   - Status: Superseded by ReplitStudioFinal

4. **`ReplitLayout.tsx`** - Original attempt with Terminal
   - Status: ❌ Too heavy, abandoned

## 🔧 Existing Components We Use

### ✅ Working Components (Lightweight):
- `FileEditorArea.tsx` - Monaco editor with Phase 4D OT features
- `ProjectFilesPanel.tsx` - File tree
- `ChatPanel.tsx` - AI assistant chat
- `EditorTabBar.tsx` - File tabs
- `EditorToolbar.tsx` - Editor actions

### ⚠️ Heavy Components (Cause Build Issues):
- `GitPanel.tsx` - GitHub integration (15+ KB)
- `DebugPanel.tsx` - Debugging tools (16+ KB)
- `TerminalPanel.tsx` - xterm terminal (requires xterm packages)
- `ProcessConsolePanel.tsx` - Process output (23+ KB)
- `CommitDialog.tsx`, `BranchDialog.tsx`, etc. (Git dialogs)

## 🚫 Build Issues

### Problem: Out of Memory (OOM)
```
FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory
```

### Root Causes:
1. **Monorepo complexity**: Cross-package imports
2. **Too many heavy components**: Git, Debug, Terminal panels
3. **Large dependency tree**: Monaco + xterm + all panels
4. **Limited sandbox resources**: Not enough RAM for full build

### Attempted Solutions:
- ✅ Lazy loading with React.lazy()
- ✅ Increased NODE_OPTIONS --max-old-space-size to 6144MB
- ✅ Removed heavy imports (Terminal, Process Console)
- ❌ Still fails - even minimal version OOMs

## 💡 Solution Strategy

### Option A: Use Existing Build (CURRENT)
- ✅ We have working build from 02:10 (867KB JS bundle)
- ✅ Frontend is accessible at public URL
- ❌ Uses old layout (not Replit-style yet)
- **Status**: This is what's running now

### Option B: Build Outside Sandbox
1. Clone repo to local machine with more RAM
2. Build with `npm run build`
3. Copy dist/ folder back to sandbox
4. Deploy built files

### Option C: Optimize Dependencies
1. Remove unused dependencies
2. Use tree-shaking more aggressively
3. Split code into smaller chunks
4. Build incrementally

### Option D: Simplify Phase 4D Features
1. Move OT features to separate lazy-loaded chunk
2. Reduce Monaco editor bundle size
3. Minimize collaboration features in initial bundle

## 🎨 Design Specifications

### Colors (Replit Dark Theme):
- Background: `#0e1525`
- Panels: `#1c2333`
- Activity Bar: `#1a2332`
- Borders: `#374151` / `rgba(75, 85, 99, 0.5)`
- Accent (Active): `#10b981` (emerald-600)
- Text Primary: `#ffffff`
- Text Secondary: `#9ca3af` (gray-400)

### Dimensions:
- Header Height: `56px` (14 × 4px)
- Activity Bar Width: `48px` (12 × 4px)
- Left Panel Width: `280px` (default, resizable 200-600px)
- Right Panel Width: `380px` (default, resizable 300-800px)
- Resize Handle: `4px` (1px visible, 16px hit area)

### Typography:
- Header: `font-semibold text-lg` (18px)
- Panel Titles: `font-semibold text-sm` (14px)
- Body Text: `text-sm` (14px)
- Code: `font-mono text-sm`

## 📋 Implementation Checklist

### Phase 1: Basic Layout ✅
- [x] Create ReplitStudioFinal component
- [x] Activity Bar with icon buttons
- [x] Three-panel layout (Left | Center | Right)
- [x] Resizable panels with drag handles
- [x] Collapsible sidebars
- [x] Top header with logo and actions

### Phase 2: Core Features ✅
- [x] Files panel integration
- [x] Monaco Editor integration
- [x] AI Chat panel integration
- [x] File tabs (already in FileEditorArea)
- [x] Run button in header

### Phase 3: Advanced Features (Pending)
- [ ] Git panel (placeholder exists)
- [ ] Debug panel (placeholder exists)
- [ ] Terminal integration (bottom panel)
- [ ] Search in files
- [ ] Settings panel

### Phase 4: Build & Deploy ❌
- [ ] Successful production build
- [ ] Deploy new layout
- [ ] Test all features
- [ ] Performance optimization

## 🔄 Current Status

**Layout**: ✅ Designed and coded
**Build**: ❌ Fails due to memory constraints
**Deployment**: ⏸️ Using old build (demo mode working)

**Next Steps**:
1. Try building on machine with more RAM
2. OR simplify imports further
3. OR deploy incrementally (files first, then git/debug later)

## 📝 Files to Keep

### Core Layout (New):
- `/frontend/src/components/studio/ReplitStudioFinal.tsx`

### Essential Components (Existing):
- `/frontend/src/components/studio/FileEditorArea.tsx`
- `/frontend/src/components/studio/ProjectFilesPanel.tsx`
- `/frontend/src/components/studio/ChatPanel.tsx`
- `/frontend/src/components/studio/EditorTabBar.tsx`
- `/frontend/src/components/studio/EditorToolbar.tsx`

### Future Integration (When Build Works):
- `/frontend/src/components/studio/GitPanel.tsx`
- `/frontend/src/components/studio/DebugPanel.tsx`
- `/frontend/src/components/studio/CommitDialog.tsx`
- `/frontend/src/components/studio/BranchDialog.tsx`
- `/frontend/src/components/studio/RemoteDialog.tsx`

### Phase 4D Features (Keep All):
- `/frontend/src/services/operationalTransform.ts`
- `/frontend/src/services/otClient.ts`
- `/frontend/src/components/studio/collaboration/*`

---

**Last Updated**: 2025-10-26 02:50 UTC
**Status**: Layout designed, build blocked by memory issues
**Current Deployment**: Old layout with demo mode enabled
