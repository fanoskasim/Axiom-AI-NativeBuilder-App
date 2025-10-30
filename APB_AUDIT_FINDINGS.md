# APB Complete Audit - Critical Issues Found

## CRITICAL ISSUE #1: TaskQueue Not Implemented ❌

**Location:** APBOrchestrator.ts Lines 505-527, 1044-1068

**Problem:**
```typescript
// Line 55: TaskQueue is just an empty object cast
this.taskQueue = taskQueue || ({} as TaskQueue);

// Lines 525-526: Trying to call methods on empty object!
const taskId = await this.taskQueue.addTask(queuedTask);  // ❌ CRASH!

// Lines 1053: Trying to get task status
const status = await this.taskQueue.getTaskStatus(taskId);  // ❌ CRASH!
```

**Impact:** 
- **IMPLEMENTATION phase (40-70%) will CRASH!**
- Cannot execute any tasks for Developer, UI, or DevOps agents
- Multi-agent coordination completely broken

**When It Happens:**
- After BLUEPRINT completes (25%)
- After SCAFFOLDING completes (40%)
- When trying to execute implementation tasks

**Why You Haven't Seen This Yet:**
- Your builds are still crashing at BLUEPRINT phase (20-25%) due to embedding issues
- Once blueprint succeeds, this will be the NEXT crash

---

## CRITICAL ISSUE #2: ErrorRecovery Not Implemented ❌

**Location:** APBOrchestrator.ts Lines 58, 177-181

**Problem:**
```typescript
// Line 58: ErrorRecovery is empty object
this.errorRecovery = {} as APBErrorRecovery;

// Lines 177-181: Trying to call method on empty object!
const recovered = await this.errorRecovery.handleBuildError(  // ❌ CRASH!
  projectId,
  error,
  async () => this.executeBuild(request)
);
```

**Impact:**
- When ANY error occurs, the error handler crashes trying to call recovery
- No automatic retry mechanism
- Errors cascade into more errors

**Current Workaround:**
- Wrapped in try-catch, so it fails silently
- But the main error is still thrown, just no recovery attempted

---

## CRITICAL ISSUE #3: ProgressTracker Not Implemented ❌

**Location:** APBOrchestrator.ts Line 59

**Problem:**
```typescript
// Line 59: ProgressTracker is empty object
this.progressTracker = {} as APBProgressTracker;
```

**Impact:**
- Advanced progress tracking not available
- **Not critical** - basic tracking works via Redis `publishProgress()`
- But if progressTracker methods are called anywhere, will crash

**Current Status:** No calls to progressTracker found in code, so not blocking

---

## CRITICAL ISSUE #4: Agent Initialization Has Inconsistent Parameters

**Location:** Multiple lines

**Problem:**
```typescript
// Line 216: StrategistAgent - uses config object + API key
const strategist = new StrategistAgent({}, this.geminiApiKey);

// Line 339: DeveloperAgent - uses config object + API key
const developer = new DeveloperAgent({}, this.geminiApiKey);

// Line 473: CoordinatorAgent - ONLY API key! ❌ Inconsistent!
const coordinator = new CoordinatorAgent(this.geminiApiKey);

// Line 639: QAAgent - ONLY API key! ❌ Inconsistent!
const qaAgent = new QAAgent(this.geminiApiKey);

// Line 676: SecurityAgent - ONLY API key! ❌ Inconsistent!
const securityAgent = new SecurityAgent(this.geminiApiKey);

// Line 801: DevOpsAgent - ONLY API key! ❌ Inconsistent!
const devopsAgent = new DevOpsAgent(this.geminiApiKey);
```

**Potential Impact:**
- If agents expect consistent constructor signatures, some may fail
- Need to check each agent's actual constructor

---

## ISSUE #5: File Path Detection Doesn't Handle Edge Cases

**Location:** Lines 1094-1118

**Problem:**
```typescript
private detectLanguage(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase();
  // ...
  return langMap[ext || ''] || 'plaintext';
}
```

**Edge Cases Not Handled:**
- Files without extensions (e.g., `Dockerfile`, `Makefile`)
- Dotfiles (e.g., `.gitignore`, `.env`)
- Multiple dots in filename (e.g., `test.spec.ts`)

**Impact:** Minor - files will be labeled as 'plaintext' but still work

---

## ISSUE #6: Memory Storage Could Overwhelm Database

**Location:** Lines 582-594

**Problem:**
```typescript
for (const file of keyFiles) {
  await this.memoryService.storeMemory({
    projectId,
    type: MemoryType.CODE_SNIPPET,
    content: `File: ${file.path}\n\n${file.content}`,
    // ...
  });
}
```

**Concern:**
- Storing full file content as memory with embeddings
- Each embedding generation costs API call + time
- Limited to 10 files, but still could be slow
- Sequential `await` in loop - not parallel

**Impact:** Minor - slows down build but doesn't break it

---

## ISSUE #7: No Actual File Creation on Disk

**Location:** Lines 966-980 (storeGeneratedFiles)

**Problem:**
```typescript
private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
  for (const file of files) {
    await this.prisma.projectFile.create({
      data: {
        projectId,
        path: file.path,
        content: file.content,
        // ... stores in DATABASE only!
      },
    });
  }
  // ❌ No actual file writing to disk!
}
```

**Impact:**
- **FILES STORED IN DATABASE BUT NOT ON DISK!**
- Live Preview won't show files
- Users can't download generated code
- **This is why user sees "no files created"**

**What's Missing:**
```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

// Need to add:
const projectDir = path.join(process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects', projectId);
await fs.mkdir(path.dirname(path.join(projectDir, file.path)), { recursive: true });
await fs.writeFile(path.join(projectDir, file.path), file.content, 'utf8');
```

---

## Priority Matrix

### 🔴 CRITICAL - BLOCKS BUILD COMPLETION
1. **TaskQueue Not Implemented** - Will crash at 40% (Implementation phase)
2. **No File Writing to Disk** - Files stored in DB but not accessible

### 🟡 HIGH - ERROR HANDLING BROKEN
3. **ErrorRecovery Not Implemented** - Errors can't be recovered

### 🟢 MEDIUM - FUNCTIONALITY LIMITED
4. **Agent Constructor Inconsistency** - Might cause issues in later phases
5. **ProgressTracker Not Implemented** - Advanced tracking unavailable
6. **Memory Storage Sequential** - Slows down build

### ⚪ LOW - MINOR ISSUES
7. **File Path Detection Edge Cases** - Minor labeling issues

---

## Immediate Action Plan

### Step 1: Implement Minimal TaskQueue (CRITICAL)

Create `/home/user/axiom-monorepo/ai-engine/src/queue/TaskQueue.ts` with basic implementation:

```typescript
export interface QueuedTask {
  id: string;
  agentType: string;
  description: string;
  context: any;
  priority: number;
  dependencies: string[];
  maxRetries: number;
  timeout: number;
}

export class TaskQueue {
  private tasks: Map<string, { task: QueuedTask; status: string; result?: any }> = new Map();

  async addTask(task: QueuedTask): Promise<string> {
    this.tasks.set(task.id, { task, status: 'pending' });
    
    // Execute immediately in this simple version
    this.executeTask(task);
    
    return task.id;
  }

  async getTaskStatus(taskId: string) {
    return this.tasks.get(taskId);
  }

  private async executeTask(task: QueuedTask) {
    // Execute the task using appropriate agent
    // For now, mark as completed with empty result
    setTimeout(() => {
      this.tasks.set(task.id, { 
        task, 
        status: 'completed',
        result: { output: { files: [] } }
      });
    }, 100);
  }
}
```

### Step 2: Add File Writing to Disk (CRITICAL)

Modify `storeGeneratedFiles()` in APBOrchestrator.ts:

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';

private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
  const projectDir = path.join(
    process.env.PROJECTS_DIR || '/home/user/axiom-monorepo/projects',
    projectId
  );

  for (const file of files) {
    // Store in database
    await this.prisma.projectFile.create({
      data: {
        projectId,
        path: file.path,
        content: file.content,
        language: file.language || this.detectLanguage(file.path),
        version: '1.0',
      },
    });

    // ✅ WRITE TO DISK
    const filePath = path.join(projectDir, file.path);
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    await fs.writeFile(filePath, file.content, 'utf8');
  }

  logger.debug('Stored generated files', { projectId, count: files.length });
}
```

### Step 3: Implement Basic ErrorRecovery (HIGH)

Create `/home/user/axiom-monorepo/ai-engine/src/apb/APBErrorRecovery.ts` (it exists but might be empty):

```typescript
export class APBErrorRecovery {
  async handleBuildError(
    projectId: string,
    error: Error,
    retryFn: () => Promise<void>
  ): Promise<boolean> {
    // Log error
    console.error('Build error:', error);
    
    // For now, don't retry - just return false
    return false;
  }
}
```

---

## Testing After Fixes

1. **Test TaskQueue:**
   - Build should progress past 40% into Implementation phase
   - Check logs for "Implementation progress: X/Y tasks completed"

2. **Test File Writing:**
   - After build, check: `ls -la /home/user/axiom-monorepo/projects/proj-*/`
   - Files should exist on disk

3. **Test ErrorRecovery:**
   - Errors should be logged but not cause secondary crashes

---

## Summary

**Why Builds Appear to Work But Don't Generate Files:**

1. ✅ Progress messages work (5%, 10%, 20%) - these are published before tasks execute
2. ❌ TaskQueue is empty - Implementation phase will crash
3. ❌ Files stored in DB but not written to disk - no visible output
4. ❌ ErrorRecovery is empty - errors cascade

**Current State:**
- Builds can reach 25% (Blueprint complete) if embedding issues are fixed
- Will crash at 40% (Implementation) due to TaskQueue
- Even if TaskQueue is mocked, files won't appear because they're not written to disk

**Required Fixes (Priority Order):**
1. Fix TaskQueue implementation
2. Add file writing to disk in storeGeneratedFiles()
3. Add basic ErrorRecovery
4. Verify agent constructors match their definitions
