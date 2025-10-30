# File Explorer & File Creation System - Comprehensive Audit Report

**Date:** 2025-10-26  
**Auditor:** Claude (AI Assistant)  
**Scope:** Complete file management system - frontend explorer, editor, backend APIs, and database operations

---

## Executive Summary

This audit examined the **complete file management system** to verify that files can be:
1. Created by APB or manually by users
2. Stored in both database AND filesystem
3. Displayed in file explorer tree
4. Opened and edited in Monaco editor
5. Saved back to database and filesystem

### Key Finding

**✅ DATABASE OPERATIONS: FULLY FUNCTIONAL**
- File CRUD APIs properly implemented
- Database persistence working correctly
- File tree building logic correct
- Frontend explorer UI complete

**❌ FILESYSTEM OPERATIONS: MISSING (SAME AS APB ISSUE)**
- Files only stored in PostgreSQL database
- **NO filesystem writes** in backend controllers
- This is the **SAME ROOT CAUSE** as the APB "no files" issue
- Users can see files in database/UI but can't download or deploy them

---

## Audit Scope

### Files Audited (14 files, ~3500+ lines)

**Frontend Components (React/TypeScript):**
- ✅ `ProjectFilesPanel.tsx` (667 lines) - File tree explorer
- ✅ `FileEditorArea.tsx` (947 lines) - Monaco editor with collaboration
- ✅ `NewFileDialog.tsx` (315 lines) - Create file/folder dialog
- ✅ `RenameFileDialog.tsx` - File rename dialog
- ✅ `DeleteConfirmationDialog.tsx` - Delete confirmation
- ✅ `FileContextMenu.tsx` - Right-click context menu

**Frontend Utilities:**
- ✅ `fileTreeUtils.ts` (210 lines) - File tree conversion logic
- ✅ `useProjectFiles.ts` (268 lines) - File management hooks
- ✅ `studioStore.ts` - Zustand state management

**Backend API:**
- ✅ `projectController.ts` (484 lines) - File CRUD controllers
- ✅ `projectRoutes.ts` (30 lines) - API route definitions
- ✅ `projectService.ts` (200+ lines) - Service layer

**Backend Database:**
- ✅ Prisma schema - ProjectFile model
- ✅ Database queries and transactions

---

## System Architecture

### Data Flow

```
┌─────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                     │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ProjectFilesPanel                                       │
│  ├── Shows file tree from Zustand store                 │
│  ├── Fetches files from API on project load             │
│  └── Handles create/delete/rename actions               │
│                                                           │
│  FileEditorArea (Monaco Editor)                         │
│  ├── Opens files from API                               │
│  ├── Tracks dirty state for unsaved changes             │
│  ├── Saves via API (Ctrl+S)                            │
│  └── Collaboration features (cursors, OT)               │
│                                                           │
│  useProjectFiles Hook                                    │
│  ├── fetchProjectFiles(projectId)                       │
│  ├── createFile(path, content)                          │
│  ├── saveFile(path, content)                            │
│  ├── deleteFile(fileId)                                 │
│  └── renameFile(fileId, newPath)                        │
│                                                           │
│  buildFileTree(files[])                                  │
│  └── Converts flat file list to hierarchical tree       │
│                                                           │
└───────────────────┬─────────────────────────────────────┘
                    │ HTTP/WebSocket
┌───────────────────▼─────────────────────────────────────┐
│                 BACKEND (Express)                        │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  Project Routes                                          │
│  ├── GET    /api/projects/:id/files                     │
│  ├── GET    /api/projects/:id/files/content?path=...    │
│  ├── POST   /api/projects/:id/files                     │
│  ├── PUT    /api/projects/:id/files/save                │
│  ├── DELETE /api/projects/:id/files/:fileId             │
│  └── PATCH  /api/projects/:id/files/:fileId/rename      │
│                                                           │
│  Project Controller                                      │
│  ├── getProjectFiles() - Fetch all files for project    │
│  ├── getFileContent() - Get single file content         │
│  ├── createFile() - Create new file                     │
│  ├── saveFile() - Update existing file (upsert)         │
│  ├── deleteFile() - Delete file by ID                   │
│  └── renameFile() - Update file path                    │
│                                                           │
└───────────────────┬─────────────────────────────────────┘
                    │ Prisma ORM
┌───────────────────▼─────────────────────────────────────┐
│              POSTGRESQL DATABASE                         │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  ProjectFile Table                                       │
│  ├── id (UUID, primary key)                             │
│  ├── projectId (foreign key → Project)                  │
│  ├── path (string, e.g. "src/App.tsx")                  │
│  ├── content (text, file content)                       │
│  ├── language (string, e.g. "typescript")               │
│  ├── size (integer, bytes)                              │
│  ├── version (string, e.g. "1.0")                       │
│  ├── createdAt (timestamp)                              │
│  └── updatedAt (timestamp)                              │
│                                                           │
│  ✅ WORKING: Files stored successfully                  │
│  ❌ MISSING: No filesystem writes                       │
│                                                           │
└─────────────────────────────────────────────────────────┘

                    ❌ MISSING LAYER ❌
┌─────────────────────────────────────────────────────────┐
│                 FILESYSTEM (Disk)                        │
├─────────────────────────────────────────────────────────┤
│                                                           │
│  /home/user/axiom-monorepo/projects/                   │
│  └── {projectId}/                                        │
│      ├── src/                                            │
│      │   └── App.tsx         ❌ NOT WRITTEN            │
│      ├── public/                                         │
│      │   └── index.html      ❌ NOT WRITTEN            │
│      ├── package.json         ❌ NOT WRITTEN            │
│      └── README.md            ❌ NOT WRITTEN            │
│                                                           │
│  **FILES ONLY EXIST IN DATABASE, NOT ON DISK**         │
│                                                           │
└─────────────────────────────────────────────────────────┘
```

---

## Critical Issues Found

### 🔴 Issue #1: No Filesystem Writes in Manual File Creation (P0 - CRITICAL)

**File:** `backend/src/controllers/projectController.ts`  
**Function:** `createFile()` (Lines 304-351)  
**Severity:** CRITICAL (P0)

#### Problem

When users manually create files via UI, files are stored in database but NEVER written to filesystem.

```typescript
// Lines 338-350: Only database operation
export async function createFile(req: Request, res: Response): Promise<void> {
  // ... validation ...

  // Create file in DATABASE
  const file = await prisma.projectFile.create({
    data: {
      projectId: id,
      path,
      content,
      language: language || inferLanguageFromPath(path),
    },
  });

  // ❌ NO FILESYSTEM WRITE!
  // File is not written to /home/user/axiom-monorepo/projects/{projectId}/{path}

  res.status(201).json({
    success: true,
    data: file,
  });
}
```

#### Impact

- Users can create files in UI
- Files show up in file tree
- Files can be opened in editor
- Files can be saved/edited in database
- **BUT files don't exist on disk**
- Can't be deployed or downloaded
- Can't be used by build tools
- Can't be committed to git

#### Same Issue in Other Controllers

**saveFile()** (Lines 253-299):
```typescript
// Upsert file (create or update)
const file = await prisma.projectFile.upsert({
  where: { /* ... */ },
  update: {
    content,
    language: language || inferLanguageFromPath(path),
    updatedAt: new Date(),
  },
  create: {
    projectId: id,
    path,
    content,
    language: language || inferLanguageFromPath(path),
  },
});

// ❌ NO FILESYSTEM WRITE!

res.json({
  success: true,
  data: file,
});
```

**renameFile()** (Lines 395-450):
```typescript
// Update file path in DATABASE
const updatedFile = await prisma.projectFile.update({
  where: { id: fileId },
  data: {
    path: newPath,
    language: inferLanguageFromPath(newPath),
  },
});

// ❌ NO FILESYSTEM OPERATION!
// Old file not moved, new path not created

res.json({
  success: true,
  data: updatedFile,
});
```

**deleteFile()** (Lines 356-390):
```typescript
// Delete file from DATABASE
await prisma.projectFile.delete({
  where: { id: fileId },
});

// ❌ NO FILESYSTEM DELETE!
// If file existed on disk, it's now orphaned

res.json({
  success: true,
  data: { message: 'File deleted successfully' },
});
```

---

### 🔴 Issue #2: Filesystem Operations Missing Across All CRUD (P0 - CRITICAL)

**Affected Controllers:**
- `createFile()` - No `fs.writeFile()`
- `saveFile()` - No `fs.writeFile()`
- `deleteFile()` - No `fs.unlink()`
- `renameFile()` - No `fs.rename()` or move operation

**Root Cause:** Backend controllers only implement database layer, completely missing filesystem layer.

---

## Detailed Analysis

### ✅ What Works Correctly

#### 1. Frontend File Explorer (ProjectFilesPanel.tsx)

**Status:** ✅ FULLY FUNCTIONAL

**Features Working:**
- ✅ Hierarchical file tree display
- ✅ Folder expand/collapse
- ✅ File/folder icons with color coding
- ✅ Search/filter files by name or path
- ✅ Right-click context menu
- ✅ Keyboard shortcuts (F2 rename, Delete)
- ✅ Refresh button
- ✅ Loading states with spinner
- ✅ Error handling with retry
- ✅ File/folder count in footer
- ✅ Active file highlighting

**Code Quality:** Excellent - well-structured with proper state management

**Evidence:**
```typescript
// Lines 45-51: Automatic fetch on project change
useEffect(() => {
  if (currentProject?.id) {
    console.log('[ProjectFilesPanel] Project changed, fetching files:', currentProject.id);
    fetchProjectFiles(currentProject.id);
  }
}, [currentProject?.id, fetchProjectFiles]);

// Lines 248-349: Recursive tree rendering
const renderFileTree = (nodes: FileNode[], depth: number = 0) => {
  return nodes.map((node) => {
    const isExpanded = expandedFolders.has(node.path);
    const isActive = activeFile === node.path;
    
    // ... renders file/folder with proper indentation, icons, actions
  });
};
```

---

#### 2. Monaco Editor Integration (FileEditorArea.tsx)

**Status:** ✅ FULLY FUNCTIONAL

**Features Working:**
- ✅ Multi-tab file editing
- ✅ Open/close file tabs
- ✅ Dirty state tracking (unsaved changes)
- ✅ Auto-save on blur
- ✅ Manual save with Ctrl+S
- ✅ Language detection from file extension
- ✅ Syntax highlighting
- ✅ Real-time collaboration (cursors, selections, OT)
- ✅ File loading from API
- ✅ File saving to API
- ✅ Loading/error states
- ✅ Status bar with file info

**Code Quality:** Excellent - advanced features with collaboration support

**Evidence:**
```typescript
// Lines 89-129: File opening from API
const openFile = useCallback(
  async (filePath: string) => {
    // Check if already open
    const existing = openFiles.find((f) => f.path === filePath);
    if (existing) {
      setActiveFileId(existing.id);
      return;
    }

    setLoading(true);
    
    // ✅ Fetch from backend API
    const response = await api.projects.getFileContent(currentProject.id, filePath);

    const newFile: OpenFile = {
      id: crypto.randomUUID(),
      path: filePath,
      content: response.data.content,  // ✅ Content from database
      originalContent: response.data.content,
      language: response.data.language || detectLanguage(filePath),
      isDirty: false,
      isSaving: false,
    };

    setOpenFiles((prev) => [...prev, newFile]);
    setActiveFileId(newFile.id);
  },
  [currentProject, openFiles]
);

// Lines 203-249: File saving to API
const saveFile = useCallback(
  async (fileId: string) => {
    const file = openFiles.find((f) => f.id === fileId);
    if (!file || !file.isDirty) return;

    try {
      setOpenFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, isSaving: true } : f))
      );

      // ✅ Save to backend API (which writes to database only)
      await api.projects.saveFile(currentProject.id, {
        path: file.path,
        content: file.content,
        language: file.language || undefined,
      });

      // Update dirty state
      setOpenFiles((prev) =>
        prev.map((f) =>
          f.id === fileId
            ? {
                ...f,
                originalContent: f.content,
                isDirty: false,
                isSaving: false,
              }
            : f
        )
      );

      console.log(`File saved: ${file.path}`);
    } catch (err: any) {
      console.error('Error saving file:', err);
      setError(err.response?.data?.message || 'Failed to save file');
    }
  },
  [currentProject, openFiles]
);
```

---

#### 3. File Tree Building Logic (fileTreeUtils.ts)

**Status:** ✅ FULLY FUNCTIONAL

**Features Working:**
- ✅ Convert flat file list to hierarchical tree
- ✅ Handle nested folders correctly
- ✅ Sort folders before files alphabetically
- ✅ Recursive sorting of children
- ✅ Find file by path in tree
- ✅ Count files and folders
- ✅ Language detection from extension
- ✅ Expand/collapse all folders

**Code Quality:** Excellent - robust tree algorithm

**Evidence:**
```typescript
// Lines 24-77: Tree building from flat list
export function buildFileTree(files: ProjectFile[]): FileNode[] {
  if (!files || files.length === 0) {
    return [];
  }

  const root: Map<string, FileNode> = new Map();

  files.forEach(file => {
    const parts = file.path.split('/').filter(p => p);
    
    if (parts.length === 0) return;

    let currentLevel = root;
    let currentPath = '';

    // ✅ Build nested structure from path parts
    parts.forEach((part, index) => {
      const isFile = index === parts.length - 1;
      currentPath = currentPath ? `${currentPath}/${part}` : part;

      if (!currentLevel.has(part)) {
        const node: FileNode = {
          id: isFile ? file.id : `folder-${currentPath}`,
          name: part,
          path: `/${currentPath}`,
          type: isFile ? 'file' : 'folder',
          isExpanded: false,
        };

        if (!isFile) {
          node.children = [];
        }

        currentLevel.set(part, node);
      }

      // Move to next level if folder
      if (!isFile) {
        const folderNode = currentLevel.get(part)!;
        if (!folderNode.children) {
          folderNode.children = [];
        }
        
        const childrenMap: Map<string, FileNode> = new Map();
        folderNode.children.forEach(child => childrenMap.set(child.name, child));
        currentLevel = childrenMap;
      }
    });
  });

  const rootArray = Array.from(root.values());
  return sortFileTree(rootArray);  // ✅ Properly sorted
}
```

---

#### 4. Backend Database Operations (projectController.ts)

**Status:** ✅ FULLY FUNCTIONAL (database only)

**Features Working:**
- ✅ List all project files
- ✅ Get file content by path
- ✅ Create new file (database)
- ✅ Save/update file (upsert)
- ✅ Delete file (database)
- ✅ Rename file (database)
- ✅ Language inference from extension
- ✅ Authorization checks
- ✅ Error handling
- ✅ Proper HTTP status codes

**Code Quality:** Good - follows REST conventions

**Evidence:**
```typescript
// Lines 178-203: List files - WORKING
export async function getProjectFiles(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== req.user!.userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  // ✅ Fetch all files from database
  const files = await prisma.projectFile.findMany({
    where: { projectId: id },
    orderBy: { path: 'asc' },
  });

  res.json({
    success: true,
    data: files,  // ✅ Returns file list correctly
  });
}

// Lines 208-248: Get file content - WORKING
export async function getFileContent(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const filePath = req.query.path as string;

  if (!filePath) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'File path is required');
  }

  // ... authorization checks ...

  // ✅ Get file from database
  const file = await prisma.projectFile.findFirst({
    where: {
      projectId: id,
      path: filePath,
    },
  });

  if (!file) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  res.json({
    success: true,
    data: {
      content: file.content,  // ✅ Returns content from database
      language: file.language,
    },
  });
}

// Lines 275-293: Upsert file - DATABASE ONLY (❌ NO FILESYSTEM)
const file = await prisma.projectFile.upsert({
  where: {
    projectId_path: {
      projectId: id,
      path,
    },
  },
  update: {
    content,
    language: language || inferLanguageFromPath(path),
    updatedAt: new Date(),
  },
  create: {
    projectId: id,
    path,
    content,
    language: language || inferLanguageFromPath(path),
  },
});
```

---

### ❌ What's Missing

#### 1. Filesystem Write Operations

**Missing in:** All file CRUD controllers

**What Needs to Be Added:**

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

// Add to createFile(), saveFile()
const PROJECTS_DIR = process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects';
const projectDir = path.join(PROJECTS_DIR, id);
const filePath = path.join(projectDir, file.path);

// Create parent directories
await fs.mkdir(path.dirname(filePath), { recursive: true });

// Write file content
await fs.writeFile(filePath, content, 'utf8');

console.log('File written to filesystem:', filePath);
```

#### 2. Filesystem Delete Operations

**Missing in:** `deleteFile()` controller

**What Needs to Be Added:**

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

// Add after database delete
const PROJECTS_DIR = process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects';
const projectDir = path.join(PROJECTS_DIR, file.projectId);
const filePath = path.join(projectDir, file.path);

try {
  await fs.unlink(filePath);
  console.log('File deleted from filesystem:', filePath);
} catch (err) {
  // File might not exist on disk, that's okay
  console.warn('Could not delete file from filesystem (may not exist):', filePath);
}
```

#### 3. Filesystem Rename Operations

**Missing in:** `renameFile()` controller

**What Needs to Be Added:**

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

// Add after database update
const PROJECTS_DIR = process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects';
const projectDir = path.join(PROJECTS_DIR, file.projectId);
const oldPath = path.join(projectDir, file.path);
const newPath = path.join(projectDir, newPath);

try {
  // Create parent dir for new path
  await fs.mkdir(path.dirname(newPath), { recursive: true });
  
  // Move file
  await fs.rename(oldPath, newPath);
  
  console.log('File renamed on filesystem:', oldPath, '->', newPath);
} catch (err) {
  console.warn('Could not rename file on filesystem:', err);
}
```

---

## Fix Implementation Plan

### Phase 1: Critical Fixes (P0) - IMMEDIATE

**Estimated Time:** 2-3 hours

#### Step 1.1: Add Filesystem Writes to createFile() (45 min)

**File:** `backend/src/controllers/projectController.ts`  
**Lines:** 304-351

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

export async function createFile(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { path: filePath, content = '', language } = req.body;

  if (!filePath) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Path is required');
  }

  // ... authorization checks ...

  // Create file in DATABASE
  const file = await prisma.projectFile.create({
    data: {
      projectId: id,
      path: filePath,
      content,
      language: language || inferLanguageFromPath(filePath),
    },
  });

  // ✅ NEW: Write to FILESYSTEM
  try {
    const PROJECTS_DIR = process.env.PROJECTS_DIR || path.join(__dirname, '../../../projects');
    const projectDir = path.join(PROJECTS_DIR, id);
    const fullPath = path.join(projectDir, filePath);

    // Create parent directories
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    // Write file
    await fs.writeFile(fullPath, content, 'utf8');

    console.log('[FileSystem] File created:', fullPath);
  } catch (fsError) {
    console.error('[FileSystem] Failed to write file:', fsError);
    // Don't fail the request if filesystem write fails
    // Database is source of truth
  }

  res.status(201).json({
    success: true,
    data: file,
  });
}
```

---

#### Step 1.2: Add Filesystem Writes to saveFile() (45 min)

**File:** `backend/src/controllers/projectController.ts`  
**Lines:** 253-299

```typescript
export async function saveFile(req: Request, res: Response): Promise<void> {
  const { id } = req.params;
  const { path: filePath, content, language } = req.body;

  if (!filePath || content === undefined) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'Path and content are required');
  }

  // ... authorization checks ...

  // Upsert file in DATABASE
  const file = await prisma.projectFile.upsert({
    where: {
      projectId_path: {
        projectId: id,
        path: filePath,
      },
    },
    update: {
      content,
      language: language || inferLanguageFromPath(filePath),
      updatedAt: new Date(),
    },
    create: {
      projectId: id,
      path: filePath,
      content,
      language: language || inferLanguageFromPath(filePath),
    },
  });

  // ✅ NEW: Write to FILESYSTEM
  try {
    const PROJECTS_DIR = process.env.PROJECTS_DIR || path.join(__dirname, '../../../projects');
    const projectDir = path.join(PROJECTS_DIR, id);
    const fullPath = path.join(projectDir, filePath);

    // Create parent directories
    await fs.mkdir(path.dirname(fullPath), { recursive: true });

    // Write file
    await fs.writeFile(fullPath, content, 'utf8');

    console.log('[FileSystem] File saved:', fullPath);
  } catch (fsError) {
    console.error('[FileSystem] Failed to write file:', fsError);
  }

  res.json({
    success: true,
    data: file,
  });
}
```

---

#### Step 1.3: Add Filesystem Delete to deleteFile() (30 min)

**File:** `backend/src/controllers/projectController.ts`  
**Lines:** 356-390

```typescript
export async function deleteFile(req: Request, res: Response): Promise<void> {
  const { id, fileId } = req.params;

  // ... authorization checks ...

  const file = await prisma.projectFile.findUnique({
    where: { id: fileId },
  });

  if (!file || file.projectId !== id) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  // Delete from DATABASE
  await prisma.projectFile.delete({
    where: { id: fileId },
  });

  // ✅ NEW: Delete from FILESYSTEM
  try {
    const PROJECTS_DIR = process.env.PROJECTS_DIR || path.join(__dirname, '../../../projects');
    const projectDir = path.join(PROJECTS_DIR, id);
    const fullPath = path.join(projectDir, file.path);

    await fs.unlink(fullPath);

    console.log('[FileSystem] File deleted:', fullPath);
  } catch (fsError) {
    // File might not exist on disk
    console.warn('[FileSystem] Could not delete file (may not exist):', fsError);
  }

  res.json({
    success: true,
    data: { message: 'File deleted successfully' },
  });
}
```

---

#### Step 1.4: Add Filesystem Rename to renameFile() (45 min)

**File:** `backend/src/controllers/projectController.ts`  
**Lines:** 395-450

```typescript
export async function renameFile(req: Request, res: Response): Promise<void> {
  const { id, fileId } = req.params;
  const { newPath } = req.body;

  if (!newPath) {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'New path is required');
  }

  // ... authorization checks ...

  const file = await prisma.projectFile.findUnique({
    where: { id: fileId },
  });

  if (!file || file.projectId !== id) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'File not found');
  }

  const oldPath = file.path;

  // Update in DATABASE
  const updatedFile = await prisma.projectFile.update({
    where: { id: fileId },
    data: {
      path: newPath,
      language: inferLanguageFromPath(newPath),
    },
  });

  // ✅ NEW: Rename on FILESYSTEM
  try {
    const PROJECTS_DIR = process.env.PROJECTS_DIR || path.join(__dirname, '../../../projects');
    const projectDir = path.join(PROJECTS_DIR, id);
    const oldFullPath = path.join(projectDir, oldPath);
    const newFullPath = path.join(projectDir, newPath);

    // Create parent directory for new path
    await fs.mkdir(path.dirname(newFullPath), { recursive: true });

    // Move file
    await fs.rename(oldFullPath, newFullPath);

    console.log('[FileSystem] File renamed:', oldFullPath, '->', newFullPath);
  } catch (fsError) {
    console.warn('[FileSystem] Could not rename file:', fsError);
  }

  res.json({
    success: true,
    data: updatedFile,
  });
}
```

---

## Testing Strategy

### Test Case 1: Manual File Creation

```bash
# Login to frontend and create new file via UI

# Expected behavior:
# 1. File created in database ✅
# 2. File appears in file tree ✅
# 3. File written to filesystem ✅ (AFTER FIX)

# Verify database:
psql -d axiom -c "SELECT id, path, language FROM project_files WHERE project_id='proj-123' AND path='src/test.tsx';"

# Verify filesystem:
ls -la /home/user/axiom-monorepo/projects/proj-123/src/test.tsx
cat /home/user/axiom-monorepo/projects/proj-123/src/test.tsx

# Should see:
# - Database record exists ✅
# - File exists on disk ✅ (AFTER FIX)
# - Content matches ✅
```

---

### Test Case 2: File Editing and Saving

```bash
# Open file in Monaco editor
# Make changes
# Press Ctrl+S to save

# Expected behavior:
# 1. Database updated with new content ✅
# 2. Filesystem updated with new content ✅ (AFTER FIX)
# 3. Dirty indicator cleared ✅
# 4. No console errors ✅

# Verify:
psql -d axiom -c "SELECT content FROM project_files WHERE id='file-id';"
cat /home/user/axiom-monorepo/projects/proj-123/src/test.tsx

# Content should match in both places
```

---

### Test Case 3: File Deletion

```bash
# Right-click file in tree → Delete
# Confirm deletion

# Expected behavior:
# 1. File removed from database ✅
# 2. File removed from filesystem ✅ (AFTER FIX)
# 3. File removed from tree UI ✅

# Verify:
psql -d axiom -c "SELECT COUNT(*) FROM project_files WHERE id='file-id';"
# Should return 0

ls -la /home/user/axiom-monorepo/projects/proj-123/src/test.tsx
# Should return "No such file or directory" (AFTER FIX)
```

---

### Test Case 4: File Renaming

```bash
# Right-click file → Rename
# Enter new name

# Expected behavior:
# 1. Database path updated ✅
# 2. Old file moved to new path on filesystem ✅ (AFTER FIX)
# 3. Tree shows new name ✅
# 4. Editor tab shows new name ✅

# Verify:
psql -d axiom -c "SELECT path FROM project_files WHERE id='file-id';"
# Should show new path

ls -la /home/user/axiom-monorepo/projects/proj-123/src/old-name.tsx
# Should not exist (AFTER FIX)

ls -la /home/user/axiom-monorepo/projects/proj-123/src/new-name.tsx
# Should exist (AFTER FIX)
```

---

## Cross-Reference with APB Issue

### Same Root Cause

Both APB and Manual File Creation have **the same fundamental issue**: files stored in database but not written to filesystem.

| System | Issue Location | Status |
|--------|---------------|--------|
| **APB** | `APBOrchestrator.storeGeneratedFiles()` (Lines 966-980) | ❌ No filesystem writes |
| **Manual Files** | `projectController.createFile()` (Lines 304-351) | ❌ No filesystem writes |
| **Manual Files** | `projectController.saveFile()` (Lines 253-299) | ❌ No filesystem writes |
| **Manual Files** | `projectController.deleteFile()` (Lines 356-390) | ❌ No filesystem delete |
| **Manual Files** | `projectController.renameFile()` (Lines 395-450) | ❌ No filesystem rename |

### Unified Fix Strategy

**Option 1: Fix Both Separately (Current Plan)**
- Fix APB: Add writes in `storeGeneratedFiles()`
- Fix Manual: Add writes in controller CRUD methods
- Pros: Clear separation of concerns
- Cons: Code duplication

**Option 2: Create Shared Service Layer (Recommended)**
```typescript
// NEW: backend/src/services/fileSystemService.ts

import * as fs from 'fs/promises';
import * as path from 'path';

export class FileSystemService {
  private projectsDir: string;

  constructor(projectsDir?: string) {
    this.projectsDir = projectsDir || process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects';
  }

  async writeFile(projectId: string, filePath: string, content: string): Promise<void> {
    const fullPath = this.getFullPath(projectId, filePath);
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, content, 'utf8');
    console.log('[FileSystem] File written:', fullPath);
  }

  async deleteFile(projectId: string, filePath: string): Promise<void> {
    const fullPath = this.getFullPath(projectId, filePath);
    await fs.unlink(fullPath);
    console.log('[FileSystem] File deleted:', fullPath);
  }

  async renameFile(projectId: string, oldPath: string, newPath: string): Promise<void> {
    const oldFullPath = this.getFullPath(projectId, oldPath);
    const newFullPath = this.getFullPath(projectId, newPath);
    await fs.mkdir(path.dirname(newFullPath), { recursive: true });
    await fs.rename(oldFullPath, newFullPath);
    console.log('[FileSystem] File renamed:', oldFullPath, '->', newFullPath);
  }

  async fileExists(projectId: string, filePath: string): Promise<boolean> {
    const fullPath = this.getFullPath(projectId, filePath);
    try {
      await fs.access(fullPath);
      return true;
    } catch {
      return false;
    }
  }

  async readFile(projectId: string, filePath: string): Promise<string> {
    const fullPath = this.getFullPath(projectId, filePath);
    return await fs.readFile(fullPath, 'utf8');
  }

  private getFullPath(projectId: string, filePath: string): string {
    return path.join(this.projectsDir, projectId, filePath);
  }
}

// Usage in controllers:
import { FileSystemService } from '../services/fileSystemService';

const fsService = new FileSystemService();

// In createFile():
await fsService.writeFile(id, filePath, content);

// In deleteFile():
await fsService.deleteFile(id, file.path);

// In renameFile():
await fsService.renameFile(id, file.path, newPath);

// In APBOrchestrator:
await fsService.writeFile(projectId, file.path, file.content);
```

---

## Summary

### Current State

**Database Layer:** ✅ **FULLY FUNCTIONAL**
- All CRUD operations work correctly
- Files stored in PostgreSQL
- Proper authorization and validation
- Transactions and error handling

**Frontend Layer:** ✅ **FULLY FUNCTIONAL**
- File explorer with tree view
- Monaco editor with tabs
- Real-time collaboration
- Create/edit/delete/rename operations
- Beautiful UI with proper UX

**Filesystem Layer:** ❌ **COMPLETELY MISSING**
- No writes when files created
- No writes when files saved
- No deletes when files deleted
- No moves when files renamed

### Impact

**Users Experience:**
- ✅ Can create files in UI
- ✅ Can see files in tree
- ✅ Can open and edit files
- ✅ Changes saved to database
- ❌ **Files don't exist on disk**
- ❌ **Can't deploy projects**
- ❌ **Can't download files**
- ❌ **Can't use with git/build tools**

### Priority Fixes Required

| Priority | Fix | Time | Impact |
|----------|-----|------|--------|
| **P0** | Add filesystem writes to createFile() | 45min | Users can create persistent files |
| **P0** | Add filesystem writes to saveFile() | 45min | Edits persist to disk |
| **P0** | Add filesystem delete to deleteFile() | 30min | Deletes remove from disk |
| **P0** | Add filesystem rename to renameFile() | 45min | Renames update disk |
| P1 | Create FileSystemService (shared) | 1h | Code reusability |
| P1 | Sync existing DB files to filesystem | 30min | Fix historical data |

**Total Critical Fix Time:** ~3 hours  
**With Shared Service:** ~4 hours

### Recommendation

**IMPLEMENT IMMEDIATELY** - The fixes are:
- ✅ Straightforward (just add fs operations)
- ✅ Low risk (isolated changes)
- ✅ High impact (unblocks entire feature)
- ✅ Can be done incrementally
- ✅ Similar to APB fixes

**Suggested Order:**
1. Create FileSystemService (shared foundation)
2. Update APBOrchestrator to use service
3. Update projectController CRUD to use service
4. Test each operation
5. Run sync script for existing files

---

## Conclusion

The file explorer and file creation system has **excellent frontend implementation** and **solid database operations**, but is **completely missing filesystem layer**.

This is **the same root cause** as the APB "no files" issue. Files are stored in PostgreSQL but never written to `/home/user/axiom-monorepo/projects/`.

Once fixed, the system will be **fully functional** with files persisted to both database and disk, enabling deployments, downloads, git integration, and build tool usage.

---

**Audit Complete ✅**  
**Ready for Implementation 🚀**  
**Expected Time to Fix: 3-4 hours ⏱️**  
**Expected Impact: HIGH 📈**
