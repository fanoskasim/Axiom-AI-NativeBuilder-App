# Task 7: Testing & Bug Fixes - Testing Guide

**Date**: October 27, 2025  
**Status**: 🔄 **IN PROGRESS**

---

## 🌐 Application Access

### Frontend URLs
- **Home Page**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
- **Studio (No Project)**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/studio
- **Studio (With Project)**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/studio/:projectId

### Backend API
- **Base URL**: http://localhost:3001
- **API Root**: http://localhost:3001/api/
- **Health Check**: ✅ Running (PM2)

### Test Credentials
```json
{
  "username": "testuser",
  "email": "test@axiom.dev",
  "password": "Test1234!",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VySWQiOiJlZjI3YjZjMi0yM2U4LTQ4ODEtYWZhMS1lMDMxZjJjYzI0YjMiLCJlbWFpbCI6InRlc3RAYXhpb20uZGV2Iiwicm9sZSI6InVzZXIiLCJpYXQiOjE3NjE2MDgwNzMsImV4cCI6MTc2MTY5NDQ3M30.RTdjPO8YVXmWgTcIKMDzt18JXVKFKqHGGVh03nl0DUc",
  "userId": "ef27b6c2-23e8-4881-afa1-e031f2cc24b3"
}
```

---

## 🧪 Critical Path Testing Checklist

### 1. Home Page & Navigation ✅
**Test**: Verify home page loads and navigates to studio

**Steps**:
1. Open: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
2. Verify page loads with Axiom branding
3. Click "Get Started" button
4. Verify navigation to `/studio` page

**Expected Result**:
- Home page displays with hero section
- Multiple navigation options to studio
- Smooth transition to studio page

**Status**: ⏳ Pending Manual Test

---

### 2. Studio Page Loading
**Test**: Verify studio interface loads without errors

**Steps**:
1. Navigate to studio page
2. Check browser console for errors
3. Verify all panels render (left, center, right)
4. Check for WebSocket connection

**Expected Result**:
- Studio interface loads completely
- No console errors
- WebSocket connects successfully
- All panels visible

**Status**: ⏳ Pending Manual Test

---

### 3. Project Context Management (Task 1)
**Test**: Verify project loading and initialization

**Steps**:
1. Navigate to `/studio/:projectId` with test project ID
2. Verify project state loads from backend
3. Check WebSocket connection with project context
4. Verify build process restoration (if any)
5. Check console logs initialization

**Expected Result**:
- Project loads successfully
- WebSocket connected with project context
- Build process state restored (if running)
- Console shows initialization logs

**Status**: ⏳ Pending Manual Test

**Test Project ID**: Create via API or use existing

---

### 4. File Operations (Task 2)
**Test**: Verify file CRUD operations

**Steps**:
1. **File Tree Display**
   - Verify file tree renders in left panel
   - Check folder expand/collapse
   - Verify file icons by type

2. **File Read**
   - Click a file in tree
   - Verify file opens in editor
   - Check file content loads correctly
   - Verify syntax highlighting

3. **File Create**
   - Right-click folder → "New File"
   - Enter filename
   - Verify file appears in tree
   - Verify file opens in editor

4. **File Edit**
   - Modify file content
   - Save file (Cmd/Ctrl+S)
   - Verify save success notification
   - Verify file changes persist

5. **File Delete**
   - Right-click file → "Delete"
   - Confirm deletion
   - Verify file removed from tree
   - Verify tab closes

**Expected Result**:
- All CRUD operations work smoothly
- File tree updates in real-time
- Monaco editor functions properly
- Tab management works correctly

**Status**: ⏳ Pending Manual Test

---

### 5. Process Management (Task 3)
**Test**: Verify dev server control and logging

**Steps**:
1. **Start Dev Server**
   - Click "Run" button (Play icon)
   - Verify process status shows "starting"
   - Wait for process to show "running"
   - Check console panel for logs

2. **Process Logs**
   - Verify logs appear in console panel
   - Check log timestamps
   - Verify log levels (info, warn, error)
   - Test log filtering

3. **Stop Process**
   - Click "Stop" button
   - Verify process status shows "stopped"
   - Verify logs show shutdown message

**Expected Result**:
- Process starts successfully
- Logs stream in real-time
- Process status updates correctly
- Stop command works

**Status**: ⏳ Pending Manual Test

---

### 6. Preview Panel Integration (Task 6)
**Test**: Verify auto-refresh and error overlay

**Steps**:
1. **Auto-Connect**
   - Start dev server
   - Verify preview URL updates automatically
   - Check iframe loads application

2. **Auto-Refresh**
   - Edit a file and save
   - Verify "Auto-refreshing..." indicator appears
   - Verify preview refreshes automatically after ~800ms
   - Test with multiple rapid saves (debouncing)

3. **Error Overlay**
   - Introduce a TypeScript error in code
   - Save file
   - Verify error overlay appears
   - Check error details (file, line, message)
   - Click file reference in error
   - Verify file opens in editor

4. **Error Badge**
   - Close error overlay
   - Verify error badge remains in preview header
   - Click badge
   - Verify overlay reopens

5. **Error Fix**
   - Fix the error
   - Save file
   - Verify error overlay auto-hides
   - Verify badge disappears

**Expected Result**:
- Preview auto-connects to running server
- Auto-refresh works smoothly with debouncing
- Errors display in professional overlay
- File references are clickable
- Error badge persists when overlay closed

**Status**: ⏳ Pending Manual Test

---

### 7. AI Chat Integration (Task 4)
**Test**: Verify AI chat with context and formatting

**Steps**:
1. **Basic Chat**
   - Open chat panel
   - Send a simple message
   - Verify streaming response
   - Check typing indicator

2. **Context Awareness**
   - Open multiple files in editor
   - Send message referencing current files
   - Verify AI has context of open files
   - Check project context is sent

3. **Code Formatting**
   - Ask AI to generate code
   - Verify syntax highlighting in response
   - Test code block copy button
   - Check multiple language support

4. **File References**
   - AI mentions a file with @file.ts format
   - Verify file reference is clickable
   - Click file reference
   - Verify file opens in editor

5. **Conversation Modes**
   - Test different conversation modes
   - Verify mode switching works
   - Check mode persistence

**Expected Result**:
- Chat responds with streaming
- Syntax highlighting works for 8 languages
- File references are clickable and work
- Project context is properly sent
- Code blocks are formatted professionally

**Status**: ⏳ Pending Manual Test

---

### 8. Git Integration (Task 5)
**Test**: Verify Git operations

**Steps**:
1. **Repository Status**
   - Open Git panel
   - Verify repository status loads
   - Check file categorization (staged, unstaged, untracked)
   - Verify current branch displayed

2. **Stage Files**
   - Modify a file
   - Verify file appears in unstaged
   - Click "Stage" button
   - Verify file moves to staged section

3. **Unstage Files**
   - Click "Unstage" button on staged file
   - Verify file returns to unstaged

4. **Commit**
   - Stage some files
   - Click "Commit" button
   - Enter commit message
   - Verify commit succeeds
   - Check status updates

5. **Branch Management**
   - View current branches
   - Create new branch
   - Switch branches
   - Delete branch

6. **Push/Pull**
   - Configure remote (if available)
   - Push changes
   - Pull changes
   - Verify operations complete

**Expected Result**:
- Git status loads correctly
- Stage/unstage operations work
- Commits are created successfully
- Branch operations work
- Push/pull work (if remote configured)

**Status**: ⏳ Pending Manual Test

---

## 🎨 Additional Feature Testing

### 9. Theme System
**Test**: Verify theme switching and persistence

**Steps**:
1. Open theme editor (Cmd/Ctrl+T)
2. Try each theme preset
3. Verify colors apply immediately
4. Close and reopen studio
5. Verify theme persists

**Expected Result**:
- All 5 themes work
- Colors apply smoothly
- Theme persists in LocalStorage

**Status**: ⏳ Pending Manual Test

---

### 10. Layout System
**Test**: Verify adaptive layouts

**Steps**:
1. Open layout manager
2. Try each layout preset (8 presets)
3. Verify panels resize correctly
4. Test manual resize handles
5. Verify layout persists

**Expected Result**:
- All 8 layouts work
- Panels resize smoothly
- Resize handles work
- Layout persists

**Status**: ⏳ Pending Manual Test

---

### 11. Global Search
**Test**: Verify multi-file search and replace

**Steps**:
1. Open global search (Cmd/Ctrl+Shift+F)
2. Search for a term
3. Verify results from multiple files
4. Click a result
5. Verify file opens with term highlighted
6. Test replace functionality
7. Verify replace all works

**Expected Result**:
- Search finds across all files
- Results are clickable
- File opens with highlight
- Replace functions work

**Status**: ⏳ Pending Manual Test

---

### 12. Command Palette
**Test**: Verify command palette functionality

**Steps**:
1. Open command palette (Cmd/Ctrl+K)
2. Type to filter commands
3. Execute a command
4. Verify command runs
5. Test keyboard navigation

**Expected Result**:
- All commands listed
- Filtering works
- Commands execute
- Keyboard navigation smooth

**Status**: ⏳ Pending Manual Test

---

### 13. Terminal
**Test**: Verify real terminal execution

**Steps**:
1. Open terminal panel
2. Type a command (e.g., `ls`)
3. Verify output appears
4. Try interactive commands
5. Test multiple terminal sessions

**Expected Result**:
- Commands execute
- Output streams in real-time
- Multiple sessions work
- Terminal is interactive

**Status**: ⏳ Pending Manual Test

---

### 14. Console Output
**Test**: Verify console log display

**Steps**:
1. Start a dev server
2. Verify logs appear in console
3. Test log filtering (all, info, warn, error)
4. Test auto-scroll toggle
5. Test clear logs button

**Expected Result**:
- Logs display correctly
- Filtering works
- Auto-scroll functions
- Clear works

**Status**: ⏳ Pending Manual Test

---

## 🐛 Bug Tracking

### Discovered Bugs

| # | Severity | Component | Description | Status | Fix Commit |
|---|----------|-----------|-------------|--------|------------|
| 1 | - | - | - | - | - |

---

## ⚡ Performance Testing

### Metrics to Check

1. **Page Load Time**
   - Target: < 3 seconds
   - Actual: ⏳ To be measured

2. **WebSocket Connection**
   - Target: < 1 second
   - Actual: ⏳ To be measured

3. **File Open Time**
   - Target: < 500ms
   - Actual: ⏳ To be measured

4. **Search Speed**
   - Target: < 1 second for 100 files
   - Actual: ⏳ To be measured

5. **Memory Usage**
   - Target: < 200MB after 30 minutes
   - Actual: ⏳ To be measured

---

## 🔧 Testing Tools

### Browser DevTools Checklist
- [ ] Check Console for errors
- [ ] Monitor Network requests
- [ ] Profile performance
- [ ] Check WebSocket frames
- [ ] Inspect LocalStorage
- [ ] Monitor memory usage

### API Testing
```bash
# Test API endpoints
curl http://localhost:3001/api/

# Test with auth token
curl -H "Authorization: Bearer TOKEN" http://localhost:3001/api/projects
```

---

## ✅ Test Completion Criteria

- [ ] All critical path tests pass
- [ ] No console errors on normal operation
- [ ] Performance metrics meet targets
- [ ] All bugs documented and prioritized
- [ ] High-severity bugs fixed
- [ ] Documentation updated with findings

---

## 📝 Notes

**Testing Environment**:
- Browser: Chrome/Firefox (recommend Chrome DevTools)
- OS: Any modern OS
- Connection: Stable internet for WebSocket

**Known Limitations**:
- Backend errors visible in PM2 logs (pricing engine)
- Some features may require real database for full functionality
- Authentication may have limitations without full database

---

**Last Updated**: October 27, 2025  
**Tester**: AI Assistant  
**Next Update**: After manual testing completion
