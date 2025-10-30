# APB System - Fix Implementation Guide

**Quick Reference for Implementing Critical Fixes**

---

## Overview

This guide provides step-by-step instructions to fix the **3 critical blockers** preventing APB builds from generating visible files.

**Fixes Required:**
1. ✅ Add filesystem writes (30 min)
2. ✅ Initialize TaskQueue (45 min)
3. ✅ Initialize ErrorRecovery (30 min)

**Total Time:** ~2 hours

---

## Fix #1: Add Filesystem Writes (P0 - CRITICAL)

### File to Modify
`/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

### Add Imports at Top of File

```typescript
import * as fs from 'fs/promises';
import * as path from 'path';
```

### Modify storeGeneratedFiles() Method (Lines 966-980)

**BEFORE:**
```typescript
private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
  for (const file of files) {
    await this.prisma.projectFile.create({
      data: {
        projectId,
        path: file.path,
        content: file.content,
        language: file.language || this.detectLanguage(file.path),
        version: '1.0',
      },
    });
  }

  logger.debug('Stored generated files', { projectId, count: files.length });
}
```

**AFTER:**
```typescript
private async storeGeneratedFiles(projectId: string, files: any[]): Promise<void> {
  // Define projects directory
  const PROJECTS_DIR = process.env.PROJECTS_DIR || path.join(__dirname, '../../../../projects');
  const projectDir = path.join(PROJECTS_DIR, projectId);

  // Create project root directory
  await fs.mkdir(projectDir, { recursive: true });

  for (const file of files) {
    try {
      // 1. Store in database (existing)
      await this.prisma.projectFile.create({
        data: {
          projectId,
          path: file.path,
          content: file.content,
          language: file.language || this.detectLanguage(file.path),
          version: '1.0',
        },
      });

      // 2. Write to filesystem (NEW)
      const filePath = path.join(projectDir, file.path);
      const fileDir = path.dirname(filePath);
      
      // Create parent directories
      await fs.mkdir(fileDir, { recursive: true });
      
      // Write file content
      await fs.writeFile(filePath, file.content, 'utf8');
      
      logger.debug('Wrote file to disk', { 
        projectId, 
        path: file.path,
        size: file.content.length 
      });
    } catch (error: any) {
      logger.error('Failed to store file', { 
        projectId, 
        path: file.path, 
        error: error.message 
      });
      // Continue with other files even if one fails
    }
  }

  logger.info('Stored generated files', { 
    projectId, 
    count: files.length,
    location: projectDir 
  });
}
```

### Test After Fix

```bash
# After build completes
ls -la /home/user/axiom-monorepo/projects/

# Should see project directories:
# drwxr-xr-x proj-abc123/
# drwxr-xr-x proj-def456/

# Check project contents
ls -la /home/user/axiom-monorepo/projects/proj-abc123/

# Should see:
# drwxr-xr-x src/
# drwxr-xr-x public/
# -rw-r--r-- package.json
# -rw-r--r-- README.md
```

---

## Fix #2: Initialize TaskQueue (P0 - CRITICAL)

### Files to Modify
1. `/home/user/axiom-monorepo/backend/src/services/apbService.ts`
2. `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

### Step 2.1: Modify apbService.ts

**Add Import:**
```typescript
import { TaskQueue } from '../../../ai-engine/src/queue/TaskQueue';
```

**Add Property to Class:**
```typescript
export class APBService {
  private orchestrator: APBOrchestrator;
  private redisService: RedisService;
  private memoryService: MemoryService;
  private taskQueue: TaskQueue;  // ✅ ADD THIS
```

**Modify Constructor:**

**BEFORE:**
```typescript
constructor(env: any) {
  const prisma = new PrismaClient();
  this.redisService = new RedisService(env.REDIS_URL);
  this.memoryService = new MemoryService(prisma, env.GEMINI_API_KEY);

  this.orchestrator = new APBOrchestrator(
    env.GEMINI_API_KEY,
    this.redisService,
    undefined,  // ❌ taskQueue not passed
    prisma,
    this.memoryService
  );
}
```

**AFTER:**
```typescript
constructor(env: any) {
  const prisma = new PrismaClient();
  this.redisService = new RedisService(env.REDIS_URL);
  this.memoryService = new MemoryService(prisma, env.GEMINI_API_KEY);

  // ✅ Initialize TaskQueue
  this.taskQueue = new TaskQueue({
    redisUrl: env.REDIS_URL || 'redis://localhost:6379',
    concurrency: 5,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    },
  });

  // ✅ Initialize queues asynchronously (don't await in constructor)
  this.initializeTaskQueue();

  // ✅ Pass real taskQueue instance
  this.orchestrator = new APBOrchestrator(
    env.GEMINI_API_KEY,
    this.redisService,
    this.taskQueue,  // ✅ Real instance
    prisma,
    this.memoryService
  );
}

// ✅ Add initialization method
private async initializeTaskQueue(): Promise<void> {
  try {
    await this.taskQueue.initialize();
    logger.info('TaskQueue initialized successfully');
  } catch (error: any) {
    logger.error('Failed to initialize TaskQueue', { error: error.message });
  }
}
```

### Step 2.2: Modify APBOrchestrator.ts Constructor

**Find Constructor (around line 45):**

**BEFORE:**
```typescript
constructor(
  private geminiApiKey: string,
  private redisService: RedisService,
  private taskQueue?: TaskQueue,  // ❌ Optional
  private prisma?: PrismaClient,
  private memoryService?: MemoryService
) {
  this.prisma = prisma || new PrismaClient();
  this.memoryService = memoryService || new MemoryService(this.prisma, geminiApiKey);
  this.taskQueue = taskQueue || ({} as TaskQueue);  // ❌ Empty object cast
  this.errorRecovery = {} as APBErrorRecovery;
  this.progressTracker = {} as APBProgressTracker;
}
```

**AFTER:**
```typescript
constructor(
  private geminiApiKey: string,
  private redisService: RedisService,
  private taskQueue: TaskQueue,  // ✅ Required, not optional
  private prisma?: PrismaClient,
  private memoryService?: MemoryService
) {
  this.prisma = prisma || new PrismaClient();
  this.memoryService = memoryService || new MemoryService(this.prisma, geminiApiKey);
  
  // ✅ Remove empty object cast - use passed instance
  // this.taskQueue is already set via parameter
  
  this.errorRecovery = {} as APBErrorRecovery;  // Will fix in next step
  this.progressTracker = {} as APBProgressTracker;
}
```

### Test After Fix

```bash
# Build should progress past 40%
# Check logs for implementation phase:
tail -f /var/log/axiom/apb.log | grep -i "implementation"

# Should see:
# "Implementation phase started"
# "Processing task 1/5"
# "Task task-abc completed"
# "Implementation phase completed"
```

---

## Fix #3: Initialize ErrorRecovery (P0 - CRITICAL)

### Files to Modify
1. `/home/user/axiom-monorepo/backend/src/services/apbService.ts`
2. `/home/user/axiom-monorepo/ai-engine/src/apb/APBOrchestrator.ts`

### Step 3.1: Modify apbService.ts

**Add Import:**
```typescript
import { APBErrorRecovery } from '../../../ai-engine/src/apb/APBErrorRecovery';
```

**Add Property:**
```typescript
export class APBService {
  private orchestrator: APBOrchestrator;
  private redisService: RedisService;
  private memoryService: MemoryService;
  private taskQueue: TaskQueue;
  private errorRecovery: APBErrorRecovery;  // ✅ ADD THIS
```

**Modify Constructor (after taskQueue initialization):**

```typescript
constructor(env: any) {
  const prisma = new PrismaClient();
  this.redisService = new RedisService(env.REDIS_URL);
  this.memoryService = new MemoryService(prisma, env.GEMINI_API_KEY);

  // Initialize TaskQueue
  this.taskQueue = new TaskQueue({
    redisUrl: env.REDIS_URL || 'redis://localhost:6379',
    concurrency: 5,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      removeOnComplete: true,
      removeOnFail: false,
    },
  });

  this.initializeTaskQueue();

  // ✅ Initialize ErrorRecovery
  this.errorRecovery = new APBErrorRecovery(prisma, this.taskQueue);

  // ✅ Pass errorRecovery to orchestrator
  this.orchestrator = new APBOrchestrator(
    env.GEMINI_API_KEY,
    this.redisService,
    this.taskQueue,
    prisma,
    this.memoryService,
    this.errorRecovery  // ✅ Pass as parameter
  );
}
```

### Step 3.2: Modify APBOrchestrator.ts Constructor

**Update Constructor Signature:**

**BEFORE:**
```typescript
constructor(
  private geminiApiKey: string,
  private redisService: RedisService,
  private taskQueue: TaskQueue,
  private prisma?: PrismaClient,
  private memoryService?: MemoryService
) {
  this.prisma = prisma || new PrismaClient();
  this.memoryService = memoryService || new MemoryService(this.prisma, geminiApiKey);
  this.errorRecovery = {} as APBErrorRecovery;  // ❌ Empty object
  this.progressTracker = {} as APBProgressTracker;
}
```

**AFTER:**
```typescript
constructor(
  private geminiApiKey: string,
  private redisService: RedisService,
  private taskQueue: TaskQueue,
  private prisma?: PrismaClient,
  private memoryService?: MemoryService,
  private errorRecovery?: APBErrorRecovery  // ✅ Add parameter
) {
  this.prisma = prisma || new PrismaClient();
  this.memoryService = memoryService || new MemoryService(this.prisma, geminiApiKey);
  
  // ✅ Use passed instance or create new one
  this.errorRecovery = errorRecovery || new APBErrorRecovery(this.prisma, this.taskQueue);
  
  this.progressTracker = {} as APBProgressTracker;  // Optional, can leave for now
}
```

### Test After Fix

```bash
# Simulate error (e.g., invalid API key temporarily)
# Check logs for error recovery:
tail -f /var/log/axiom/apb.log | grep -i "error\|recovery"

# Should see:
# "Build execution failed: [error message]"
# "Attempting error recovery for project..."
# "Retry attempt 1/3"
# "Recovery strategy: exponential_backoff"
```

---

## Complete Test Suite

### Test 1: File Generation

```bash
# Start build
curl -X POST http://localhost:3000/api/apb/build \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "test-files-001",
    "goal": "Create a simple Express.js REST API with TypeScript and PostgreSQL"
  }'

# Wait 2-3 minutes for completion

# Check filesystem
cd /home/user/axiom-monorepo/projects/test-files-001
ls -la

# Expected structure:
# src/
#   ├── index.ts
#   ├── routes/
#   ├── controllers/
#   └── models/
# package.json
# tsconfig.json
# .gitignore
# README.md

# Verify files have content
cat src/index.ts
cat package.json
```

### Test 2: Build Progress

```bash
# Monitor build progress
tail -f /var/log/axiom/apb.log

# Expected sequence:
# [BLUEPRINT 0-25%]
# ✅ "Blueprint phase started"
# ✅ "Analyzing user goal..."
# ✅ "Strategist agent completed"
# ✅ "Blueprint phase completed"

# [SCAFFOLDING 25-40%]
# ✅ "Scaffolding phase started"
# ✅ "Generating file structure..."
# ✅ "Scaffolding phase completed"

# [IMPLEMENTATION 40-70%] - SHOULD NOT CRASH ANYMORE
# ✅ "Implementation phase started"
# ✅ "Adding task to queue: task-1"
# ✅ "Task task-1 completed"
# ✅ "Implementation progress: 5/12 tasks"
# ✅ "Implementation phase completed"

# [QUALITY & HEALING 70-85%]
# ✅ "Quality healing phase started"
# ✅ "QA agent analyzing code..."
# ✅ "Security scan completed"
# ✅ "Quality healing phase completed"

# [DEPLOYMENT 85-95%]
# ✅ "Deployment phase started"
# ✅ "DevOps agent generating configs..."
# ✅ "Deployment phase completed"

# [COMPLETION 95-100%]
# ✅ "Completion phase started"
# ✅ "Build completed successfully"
# ✅ "Total files generated: 15"
```

### Test 3: Error Recovery

```bash
# Temporarily set invalid API key
export GEMINI_API_KEY="invalid-key-for-testing"

# Start build
curl -X POST http://localhost:3000/api/apb/build \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "test-error-001",
    "goal": "Create a React todo app"
  }'

# Check error handling
tail -f /var/log/axiom/apb.log | grep -i "error\|recovery\|retry"

# Expected:
# ✅ "API request failed: Invalid API key"
# ✅ "Attempting error recovery..."
# ✅ "Retry attempt 1/3"
# ✅ "Using exponential backoff: 2000ms"
# ✅ "Retry attempt 2/3"
# ✅ "Using exponential backoff: 4000ms"
# ✅ "Recovery failed after 3 attempts"
# ✅ "Build failed with graceful error handling"

# Restore valid API key
export GEMINI_API_KEY="your-real-key"
```

---

## Verification Checklist

After implementing all fixes, verify:

- [ ] **Filesystem writes work**
  - [ ] Project directory created in `/home/user/axiom-monorepo/projects/`
  - [ ] Files exist on disk (not just in database)
  - [ ] Files have correct content
  - [ ] Directory structure matches blueprint

- [ ] **TaskQueue operational**
  - [ ] Build progresses past 40%
  - [ ] Implementation phase completes
  - [ ] Tasks executed by agents
  - [ ] No "undefined method" errors

- [ ] **ErrorRecovery functional**
  - [ ] Errors caught and logged
  - [ ] Retry attempts executed
  - [ ] Exponential backoff applied
  - [ ] Graceful failure when retries exhausted

- [ ] **Complete build flow**
  - [ ] Blueprint (0-25%) ✅
  - [ ] Scaffolding (25-40%) ✅
  - [ ] Implementation (40-70%) ✅
  - [ ] Quality & Healing (70-85%) ✅
  - [ ] Deployment (85-95%) ✅
  - [ ] Completion (95-100%) ✅

---

## Rollback Plan

If fixes cause issues, rollback steps:

### Rollback Fix #1 (Filesystem writes)
```bash
# Revert APBOrchestrator.ts
git checkout HEAD -- ai-engine/src/apb/APBOrchestrator.ts
```

### Rollback Fix #2 (TaskQueue)
```bash
# Revert apbService.ts and APBOrchestrator.ts
git checkout HEAD -- backend/src/services/apbService.ts
git checkout HEAD -- ai-engine/src/apb/APBOrchestrator.ts
```

### Rollback Fix #3 (ErrorRecovery)
```bash
# Revert both files
git checkout HEAD -- backend/src/services/apbService.ts
git checkout HEAD -- ai-engine/src/apb/APBOrchestrator.ts
```

---

## Post-Implementation Notes

### Environment Variables Required

Add to `.env`:
```bash
# Optional: Override default projects directory
PROJECTS_DIR=/home/user/axiom-monorepo/projects

# Required: Redis URL for TaskQueue
REDIS_URL=redis://localhost:6379

# Required: Gemini API key for agents
GEMINI_API_KEY=your-key-here
```

### Directory Permissions

Ensure projects directory is writable:
```bash
mkdir -p /home/user/axiom-monorepo/projects
chmod 755 /home/user/axiom-monorepo/projects
```

### Monitoring

After fixes, monitor:
```bash
# APB logs
tail -f /var/log/axiom/apb.log

# Task queue stats
redis-cli
> KEYS axiom:agent:*
> LLEN axiom:agent:developer

# Filesystem growth
watch -n 5 'du -sh /home/user/axiom-monorepo/projects/*'
```

---

## Success Criteria

Build is successful when:
1. ✅ Progress reaches 100%
2. ✅ Files visible in `/home/user/axiom-monorepo/projects/[projectId]/`
3. ✅ Database shows project with `status='completed'`
4. ✅ No unhandled exceptions in logs
5. ✅ Live Preview displays generated files

---

## Common Issues & Solutions

### Issue: "Cannot find module 'bull'"
**Solution:**
```bash
cd ai-engine
npm install bull
```

### Issue: "Redis connection refused"
**Solution:**
```bash
# Start Redis
redis-server

# Or use Docker
docker run -d -p 6379:6379 redis:alpine
```

### Issue: "EACCES: permission denied, mkdir"
**Solution:**
```bash
# Fix permissions
sudo chown -R $USER:$USER /home/user/axiom-monorepo/projects
chmod -R 755 /home/user/axiom-monorepo/projects
```

### Issue: "TaskQueue.initialize() never completes"
**Solution:**
```bash
# Check Redis connection
redis-cli ping
# Should return: PONG

# Check Redis logs
tail -f /var/log/redis/redis.log
```

---

## Support & Debugging

If issues persist after implementing fixes:

1. **Enable debug logging:**
```typescript
// In APBOrchestrator.ts
logger.setLevel('debug');
```

2. **Check database state:**
```sql
SELECT id, name, status, created_at 
FROM projects 
ORDER BY created_at DESC 
LIMIT 10;

SELECT path, language, version
FROM project_files
WHERE project_id = 'your-project-id';
```

3. **Inspect Redis queues:**
```bash
redis-cli
> KEYS axiom:*
> LLEN axiom:agent:developer
> LRANGE axiom:agent:developer 0 -1
```

4. **Review agent outputs:**
```sql
SELECT agent_type, status, output, created_at
FROM agent_executions
WHERE project_id = 'your-project-id'
ORDER BY created_at;
```

---

**Implementation Guide Complete**  
**Estimated Total Time:** 2 hours  
**Difficulty:** Medium  
**Impact:** HIGH - Unblocks entire APB system
