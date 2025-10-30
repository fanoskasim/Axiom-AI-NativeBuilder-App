# 🧹 Axiom Project Cleanup Plan

## Objective
Consolidate everything into **AxiomStudioFinal.tsx** as the single source of truth and remove all redundant files for a clean, well-organized project.

---

## ✅ Current State Analysis

### AxiomStudioFinal.tsx Features (KEEP - Main Component)
✅ **Chat Panel** with Bonny AI integration  
✅ **User Profile Menu** with credits tracking  
✅ **Dashboard** with all sections (Overview, Users, Security, Settings)  
✅ **Live Preview** with device responsive testing  
✅ **File Editor** with multi-tab support  
✅ **Git Panel** integration  
✅ **Terminal** and Console output  
✅ **Global Search** functionality  
✅ **Command Palette** (Cmd+Shift+P)  
✅ **Theme Editor**  
✅ **Build Error Overlay**  
✅ **Context Panel**  
✅ **Keyboard Shortcuts**  
✅ **WebSocket** real-time updates  
✅ **GitHub, Share, Deploy** buttons in header  
✅ **Notifications** system  
✅ **Refresh, Open in New Tab** controls  

---

## 🗑️ Files to REMOVE (Redundant)

### 1. ReplitStudioFinal.tsx (44K)
**Reason**: Redundant - all features already in AxiomStudioFinal
**Action**: Delete completely

### 2. MainWorkspace.tsx (15K)
**Reason**: Old workspace component, replaced by AxiomStudioFinal
**Action**: Delete

### 3. Unused/Old Components
These might be experimental or legacy:
- `AICodeLensProvider.tsx` (5.9K) - Check if used
- `AICodeSuggestionPanel.tsx` (9.4K) - Check if used
- `AIProgressIndicator.tsx` (1.7K) - Check if used
- `AdaptivePanelContainer.tsx` (8.9K) - Check if used
- `AdaptiveResizeHandle.tsx` (5.1K) - Currently commented out in AxiomStudioFinal
- `IntentIndicator.tsx` (8.2K) - Check if used
- `SmartSuggestionsPanel.tsx` (11K) - Check if used
- `SplitViewEditor.tsx` (11K) - Check if used
- `TerminalPanel.tsx` (16K) - Replaced by Terminal.tsx
- `VariablesInspector.tsx` (9.0K) - Debug feature, check usage

### 4. Old/Unused Dialog Components (Check Usage)
- `DeleteConfirmationDialog.tsx` (12K)
- `NewFileDialog.tsx` (11K)
- `RenameFileDialog.tsx` (16K)

---

## ✅ Files to KEEP (Essential)

### Core Studio Components
- ✅ **AxiomStudioFinal.tsx** - Main studio component
- ✅ **ChatPanel.tsx** - Bonny AI chat interface
- ✅ **UserProfileMenu.tsx** - User profile & credits
- ✅ **BonnyIcon.tsx** - Brand icon component

### Dashboard Components
- ✅ **dashboard/AppOverview.tsx**
- ✅ **dashboard/UsersSection.tsx**
- ✅ **dashboard/SecuritySection.tsx**
- ✅ **dashboard/AppSettingsSection.tsx**

### Editor & Files
- ✅ **FileEditorArea.tsx** - Code editor with Monaco
- ✅ **EditorTabBar.tsx** - File tabs
- ✅ **EditorToolbar.tsx** - Editor controls
- ✅ **ProjectFilesPanel.tsx** - File tree
- ✅ **FileContextMenu.tsx** - Right-click menu
- ✅ **FileSearchPanel.tsx** - Find in files

### Git Integration
- ✅ **GitPanel.tsx** - Complete git interface
- ✅ **GitStatusIndicator.tsx** - Status badges
- ✅ **BranchDialog.tsx** - Branch management
- ✅ **CommitDialog.tsx** - Commit interface
- ✅ **CommitHistoryPanel.tsx** - Git history
- ✅ **ConflictResolutionPanel.tsx** - Merge conflicts
- ✅ **DiffViewer.tsx** - Side-by-side diff
- ✅ **RemoteDialog.tsx** - Remote repositories

### Debug & Development
- ✅ **DebugPanel.tsx** - Complete debug interface
- ✅ **DebugControls.tsx** - Debug toolbar
- ✅ **DebugConsole.tsx** - Debug output
- ✅ **BreakpointsPanel.tsx** - Breakpoint management
- ✅ **CallStackViewer.tsx** - Call stack
- ✅ **Terminal.tsx** - Integrated terminal
- ✅ **ConsoleOutput.tsx** - Build console
- ✅ **ProcessConsolePanel.tsx** - Process logs

### Utilities & Tools
- ✅ **GlobalSearch.tsx** - Search across project
- ✅ **CommandPalette.tsx** - Quick commands
- ✅ **ThemeEditor.tsx** - Theme customization
- ✅ **LayoutManager.tsx** - Layout state management
- ✅ **ContextPanel.tsx** - Context-aware help
- ✅ **BuildErrorOverlay.tsx** - Error display
- ✅ **KeyboardShortcutsCheatsheet.tsx** - Shortcuts help
- ✅ **ResizeHandle.tsx** - Panel resizing

---

## 🎯 Cleanup Actions

### Step 1: Verify AxiomStudioFinal Completeness
- [ ] Check all features are working
- [ ] Verify all imports are used
- [ ] Test Dashboard, Chat, Git, Debug panels
- [ ] Confirm GitHub, Deploy, Share buttons work

### Step 2: Identify True Redundancy
- [ ] Search codebase for ReplitStudioFinal imports
- [ ] Check which components are actually imported/used
- [ ] Verify nothing depends on files marked for deletion

### Step 3: Safe Removal
- [ ] Move to be-deleted files to a backup folder first
- [ ] Build project to check for errors
- [ ] Test all features still work
- [ ] Permanently delete if no issues

### Step 4: Clean Up Imports
- [ ] Remove unused imports from AxiomStudioFinal
- [ ] Update index files if needed
- [ ] Clean up package.json if packages are unused

### Step 5: Documentation Update
- [ ] Update README with final structure
- [ ] Document which components do what
- [ ] Create architecture diagram

---

## 📁 Final Clean Directory Structure

```
frontend/src/components/studio/
├── AxiomStudioFinal.tsx           # MAIN COMPONENT
├── BonnyIcon.tsx                   # Brand icon
│
├── chat/
│   ├── ChatPanel.tsx               # Bonny AI chat
│   └── UserProfileMenu.tsx         # User profile
│
├── dashboard/
│   ├── AppOverview.tsx             # Dashboard overview
│   ├── UsersSection.tsx            # User management
│   ├── SecuritySection.tsx         # Security settings
│   └── AppSettingsSection.tsx      # App configuration
│
├── editor/
│   ├── FileEditorArea.tsx          # Monaco editor
│   ├── EditorTabBar.tsx            # Tabs
│   ├── EditorToolbar.tsx           # Toolbar
│   └── ProjectFilesPanel.tsx       # File tree
│
├── git/
│   ├── GitPanel.tsx                # Main git interface
│   ├── BranchDialog.tsx            # Branch management
│   ├── CommitDialog.tsx            # Commits
│   ├── CommitHistoryPanel.tsx      # History
│   ├── ConflictResolutionPanel.tsx # Merges
│   ├── DiffViewer.tsx              # Diff viewer
│   ├── GitStatusIndicator.tsx      # Status badges
│   └── RemoteDialog.tsx            # Remotes
│
├── debug/
│   ├── DebugPanel.tsx              # Debug interface
│   ├── DebugControls.tsx           # Controls
│   ├── DebugConsole.tsx            # Output
│   ├── BreakpointsPanel.tsx        # Breakpoints
│   └── CallStackViewer.tsx         # Call stack
│
├── tools/
│   ├── Terminal.tsx                # Terminal
│   ├── ConsoleOutput.tsx           # Console
│   ├── ProcessConsolePanel.tsx     # Process logs
│   ├── GlobalSearch.tsx            # Search
│   ├── CommandPalette.tsx          # Commands
│   ├── ThemeEditor.tsx             # Themes
│   ├── ContextPanel.tsx            # Context help
│   ├── FileSearchPanel.tsx         # Find in files
│   ├── FileContextMenu.tsx         # Context menu
│   ├── BuildErrorOverlay.tsx       # Errors
│   └── KeyboardShortcutsCheatsheet.tsx # Shortcuts
│
└── utils/
    ├── LayoutManager.tsx           # Layout state
    └── ResizeHandle.tsx            # Resizing
```

---

## ⚠️ Before Deletion Checklist

For each file to be deleted, verify:
1. [ ] Not imported anywhere in codebase
2. [ ] Not referenced in tests
3. [ ] Not used in routes
4. [ ] Build succeeds without it
5. [ ] All features still work

---

## 🔍 Search Commands

```bash
# Find all imports of ReplitStudioFinal
grep -r "ReplitStudioFinal" frontend/src/

# Find all imports of specific component
grep -r "ComponentName" frontend/src/

# Check if file is imported anywhere
grep -r "from.*./ComponentName" frontend/src/
```

---

## 📊 Expected Outcome

### Before Cleanup
- **Total Studio Components**: 46 files
- **Total Size**: ~500 KB
- **Redundant**: ~150 KB (30%)

### After Cleanup
- **Total Studio Components**: ~30-35 files
- **Total Size**: ~350 KB
- **Organization**: Clear structure by feature
- **Maintainability**: 100% improved

---

## 🎯 Success Criteria

✅ Single main component (AxiomStudioFinal.tsx)  
✅ No duplicate functionality  
✅ All features working perfectly  
✅ Clean, organized directory structure  
✅ Zero build errors or warnings  
✅ All tests passing  
✅ Comprehensive documentation  
✅ Easy to understand and maintain  

---

**Ready to execute cleanup when approved!**
