# Phase 2: Backend Integration & Real API Connectivity

## Overview
Connect the Studio frontend to real backend services, enabling true AI-powered autonomous development.

---

## 2.1 WebSocket Streaming for Real-time Axiom Responses

### Implementation Files

#### 1. Enhanced WebSocket Service (`frontend/src/services/studioWebSocket.ts`)

```typescript
import { io, Socket } from 'socket.io-client';
import { ChatMessage } from '../store/studioStore';

interface StreamChunk {
  id: string;
  chunk: string;
  isComplete: boolean;
  metadata?: {
    agentType: string;
    progress?: number;
    fileChanges?: string[];
  };
}

interface AIProgress {
  phase: string;
  progress: number;
  currentAgent: string;
  message: string;
  status: 'analyzing' | 'generating' | 'testing' | 'complete' | 'error';
}

class StudioWebSocket {
  private socket: Socket | null = null;
  private messageCallbacks: Map<string, (chunk: StreamChunk) => void> = new Map();
  private progressCallbacks: Set<(progress: AIProgress) => void> = new Set();
  private fileChangeCallbacks: Set<(change: FileChange) => void> = new Set();
  
  connect(token: string, projectId: string) {
    this.socket = io(process.env.REACT_APP_WS_URL || 'ws://localhost:3001', {
      auth: { token },
      query: { projectId },
      transports: ['websocket'],
    });

    this.socket.on('connect', () => {
      console.log('[StudioWS] Connected to Axiom Studio');
    });

    // Stream AI responses chunk by chunk
    this.socket.on('ai:message:chunk', (chunk: StreamChunk) => {
      const callback = this.messageCallbacks.get(chunk.id);
      if (callback) {
        callback(chunk);
      }
    });

    // AI progress updates (analyzing, generating, testing)
    this.socket.on('ai:progress', (progress: AIProgress) => {
      this.progressCallbacks.forEach(cb => cb(progress));
    });

    // File changes from AI
    this.socket.on('file:changed', (change: FileChange) => {
      this.fileChangeCallbacks.forEach(cb => cb(change));
    });

    // Error handling
    this.socket.on('error', (error) => {
      console.error('[StudioWS] Error:', error);
    });

    this.socket.on('disconnect', () => {
      console.log('[StudioWS] Disconnected');
    });
  }

  // Send message to Axiom and stream response
  sendMessage(
    message: string,
    context: {
      projectId: string;
      currentFile?: string;
      selectedFiles?: string[];
      conversationHistory?: ChatMessage[];
    },
    onChunk: (chunk: StreamChunk) => void
  ): string {
    if (!this.socket) throw new Error('WebSocket not connected');

    const messageId = `msg_${Date.now()}_${Math.random()}`;
    this.messageCallbacks.set(messageId, onChunk);

    this.socket.emit('ai:message:send', {
      id: messageId,
      message,
      context,
    });

    return messageId;
  }

  // Subscribe to AI progress updates
  onProgress(callback: (progress: AIProgress) => void) {
    this.progressCallbacks.add(callback);
    return () => this.progressCallbacks.delete(callback);
  }

  // Subscribe to file changes
  onFileChange(callback: (change: FileChange) => void) {
    this.fileChangeCallbacks.add(callback);
    return () => this.fileChangeCallbacks.delete(callback);
  }

  // Execute command (debug, test, deploy)
  executeCommand(command: string, args: any) {
    if (!this.socket) throw new Error('WebSocket not connected');
    
    this.socket.emit('command:execute', { command, args });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
    this.messageCallbacks.clear();
    this.progressCallbacks.clear();
    this.fileChangeCallbacks.clear();
  }
}

export const studioWS = new StudioWebSocket();
```

#### 2. Update ChatPanel to use streaming

```typescript
// In ChatPanel.tsx - handleSendMessage function
const handleSendMessage = async () => {
  if (!inputValue.trim() || !currentProject) return;

  // Add user message immediately
  const userMessage = {
    id: Date.now().toString(),
    role: 'user' as const,
    content: inputValue,
    timestamp: new Date(),
  };
  addMessage(userMessage);
  setInputValue('');
  setIsTyping(true);

  // Create placeholder for Axiom response
  const axiomMessageId = (Date.now() + 1).toString();
  let streamedContent = '';

  // Send via WebSocket with streaming
  try {
    studioWS.sendMessage(
      inputValue,
      {
        projectId: currentProject.id,
        currentFile: activeFile,
        selectedFiles,
        conversationHistory: messages.slice(-10),
      },
      (chunk) => {
        streamedContent += chunk.chunk;
        
        // Update or create message
        updateOrAddMessage({
          id: axiomMessageId,
          role: 'axiom',
          content: streamedContent,
          timestamp: new Date(),
          metadata: chunk.metadata,
        });

        if (chunk.isComplete) {
          setIsTyping(false);
        }
      }
    );
  } catch (error) {
    console.error('Failed to send message:', error);
    setIsTyping(false);
    addMessage({
      id: Date.now().toString(),
      role: 'system',
      content: `Error: ${error.message}`,
      timestamp: new Date(),
    });
  }
};
```

---

## 2.2 Load Actual Project Files from Backend

### Implementation

#### 1. Backend API Endpoints

**GET `/api/studio/projects/:projectId/files/tree`**
- Returns hierarchical file structure
- Includes file metadata (size, modified date, git status)

**GET `/api/studio/projects/:projectId/files/content`**
- Query params: `?path=/src/App.tsx`
- Returns file content with metadata

**POST `/api/studio/projects/:projectId/files`**
- Body: `{ path, content, type }`
- Creates new file or folder

**PUT `/api/studio/projects/:projectId/files/content`**
- Body: `{ path, content }`
- Updates file content

**DELETE `/api/studio/projects/:projectId/files`**
- Query params: `?path=/src/OldComponent.tsx`
- Deletes file or folder

**PUT `/api/studio/projects/:projectId/files/rename`**
- Body: `{ oldPath, newPath }`
- Renames or moves file

#### 2. Enhanced studioService with File Operations

```typescript
// Add to studioService.ts
export const studioService = {
  // ... existing methods ...

  // File tree with real data
  getFileTree: async (projectId: string): Promise<FileNode[]> => {
    const response = await api.get(`/api/studio/projects/${projectId}/files/tree`);
    return response.data;
  },

  // Get file content with caching
  getFileContent: async (projectId: string, filePath: string): Promise<{
    content: string;
    metadata: {
      size: number;
      modified: string;
      gitStatus?: 'modified' | 'added' | 'deleted' | 'untracked';
    };
  }> => {
    const response = await api.get(
      `/api/studio/projects/${projectId}/files/content`,
      { params: { path: filePath } }
    );
    return response.data;
  },

  // Watch file changes (SSE or WebSocket)
  watchFileChanges: (projectId: string, callback: (change: FileChange) => void) => {
    studioWS.onFileChange(callback);
  },
};
```

#### 3. Update ProjectFilesPanel with Real Data

```typescript
// In ProjectFilesPanel.tsx
useEffect(() => {
  if (currentProject) {
    // Load real file tree
    studioService.getFileTree(currentProject.id)
      .then(tree => setFileTree(tree))
      .catch(error => console.error('Failed to load files:', error));

    // Watch for file changes
    const unwatch = studioService.watchFileChanges(
      currentProject.id,
      (change) => {
        // Update file tree when files change
        refreshFileTree();
      }
    );

    return () => unwatch();
  }
}, [currentProject]);

const handleFileClick = async (path: string) => {
  setActiveFile(path);
  setLoadingFile(true);

  try {
    const { content, metadata } = await studioService.getFileContent(
      currentProject.id,
      path
    );
    
    // Update editor with file content
    // setFileContent, setFileMetadata, etc.
  } catch (error) {
    console.error('Failed to load file:', error);
  } finally {
    setLoadingFile(false);
  }
};
```

---

## 2.3 Enable File CRUD Operations

### Implementation

#### 1. File Context Menu Component

```typescript
// components/studio/FileContextMenu.tsx
interface FileContextMenuProps {
  file: FileNode;
  position: { x: number; y: number };
  onClose: () => void;
}

const FileContextMenu: React.FC<FileContextMenuProps> = ({ file, position, onClose }) => {
  const handleRename = () => {
    // Show rename modal
  };

  const handleDelete = async () => {
    if (confirm(`Delete ${file.name}?`)) {
      await studioService.deleteFile(currentProject.id, file.path);
      refreshFileTree();
    }
  };

  const handleDuplicate = async () => {
    const newPath = `${file.path}.copy`;
    const content = await studioService.getFileContent(currentProject.id, file.path);
    await studioService.createFile(currentProject.id, newPath, content.content);
    refreshFileTree();
  };

  return (
    <div style={{ position: 'absolute', top: position.y, left: position.x }}>
      <MenuItem onClick={handleRename}>Rename</MenuItem>
      <MenuItem onClick={handleDelete}>Delete</MenuItem>
      <MenuItem onClick={handleDuplicate}>Duplicate</MenuItem>
      <MenuItem onClick={() => /* Copy path */}>Copy Path</MenuItem>
    </div>
  );
};
```

#### 2. New File/Folder Modal

```typescript
// components/studio/NewFileModal.tsx
const NewFileModal: React.FC = () => {
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<'file' | 'folder'>('file');

  const handleCreate = async () => {
    const fullPath = `${currentFolder}/${fileName}`;
    
    if (fileType === 'folder') {
      await studioService.createFile(currentProject.id, fullPath, '', 'folder');
    } else {
      const template = getTemplateForFileType(fileName);
      await studioService.createFile(currentProject.id, fullPath, template);
    }
    
    refreshFileTree();
    onClose();
  };

  return (
    <Modal>
      <Input 
        value={fileName}
        onChange={(e) => setFileName(e.target.value)}
        placeholder="Enter file name..."
      />
      <RadioGroup value={fileType} onChange={setFileType}>
        <Radio value="file">File</Radio>
        <Radio value="folder">Folder</Radio>
      </RadioGroup>
      <Button onClick={handleCreate}>Create</Button>
    </Modal>
  );
};
```

---

## 2.4 AI Progress Indicator

### Implementation

```typescript
// components/studio/AIProgressBar.tsx
const AIProgressBar: React.FC = () => {
  const [progress, setProgress] = useState<AIProgress | null>(null);

  useEffect(() => {
    const unsubscribe = studioWS.onProgress((prog) => {
      setProgress(prog);
    });
    return unsubscribe;
  }, []);

  if (!progress) return null;

  return (
    <div className="ai-progress-bar">
      <div className="progress-header">
        <span>{progress.currentAgent}</span>
        <span>{progress.progress}%</span>
      </div>
      <div className="progress-bar">
        <div 
          className="progress-fill"
          style={{ width: `${progress.progress}%` }}
        />
      </div>
      <div className="progress-message">{progress.message}</div>
    </div>
  );
};
```

---

## Testing Phase 2

### Manual Tests
1. ✅ Connect to WebSocket and receive streaming messages
2. ✅ Load real project files from backend
3. ✅ Create new file via UI
4. ✅ Rename file via context menu
5. ✅ Delete file with confirmation
6. ✅ Watch file changes from AI updates
7. ✅ See AI progress during code generation

### Integration Tests
```typescript
describe('Studio Backend Integration', () => {
  it('should stream AI responses in real-time', async () => {
    const chunks: string[] = [];
    await studioWS.sendMessage('Generate a component', context, (chunk) => {
      chunks.push(chunk.chunk);
    });
    expect(chunks.length).toBeGreaterThan(1);
  });

  it('should load file tree from backend', async () => {
    const tree = await studioService.getFileTree('project-123');
    expect(tree).toHaveLength(greaterThan(0));
  });

  it('should create and delete files', async () => {
    await studioService.createFile('project-123', '/test.ts', 'console.log("test")');
    const content = await studioService.getFileContent('project-123', '/test.ts');
    expect(content.content).toBe('console.log("test")');
    await studioService.deleteFile('project-123', '/test.ts');
  });
});
```

---

## Deliverables

### Backend (Node.js + Express)
1. WebSocket server for streaming (`/ws/studio`)
2. File management API endpoints
3. AI integration service
4. File watcher service

### Frontend (React + TypeScript)
1. Enhanced studioWebSocket service
2. Updated ChatPanel with streaming
3. Real-time file tree loading
4. File CRUD operations
5. AI progress indicator

### Documentation
1. API endpoint documentation
2. WebSocket event documentation
3. File operation guide
4. Testing guide

---

## Timeline

**Week 1**: WebSocket streaming + AI integration
**Week 2**: File API endpoints + frontend integration
**Week 3**: File CRUD operations + context menus
**Week 4**: Testing, bug fixes, polish

---

## Success Criteria

✅ AI responses stream word-by-word in chat
✅ File tree loads from real backend data
✅ Users can create/rename/delete files
✅ File changes from AI update UI automatically
✅ Progress bar shows AI work in real-time
✅ All operations are type-safe and error-handled

---

**Next**: Phase 3 - Advanced Autonomous Features
