# CRITICAL FIX: MemoryService Undefined - APB Crashing at 20%

## Problem Discovery

**User's Observation:** APB builds were stopping at exactly 20% BLUEPRINT phase with mock progress messages, but no actual files were being generated.

### Root Cause Analysis

Deep investigation revealed the **TRUE problem**:

```typescript
// backend/src/services/apbService.ts - Line 27 (BEFORE FIX)
this.orchestrator = new APBOrchestrator(
  env.GEMINI_API_KEY,
  this.redisService,
  undefined, // taskQueue - placeholder
  prisma,
  undefined  // ❌ CRITICAL BUG: memoryService was undefined!
);
```

**What was happening:**

1. APB starts building → creates BLUEPRINT phase (0-25%)
2. At 20%, Strategist Agent completes the blueprint
3. APBOrchestrator tries to store memory at line 272:
   ```typescript
   await this.memoryService.storeMemory({ ... });
   ```
4. **CRASH!** `this.memoryService` is `{} as MemoryService` (empty object)
5. Method doesn't exist → Silent failure or unhandled promise rejection
6. Build appears stuck at 20% - never progresses to SCAFFOLDING phase

### Why It Appeared to Work (Mock Responses)

The progress updates BEFORE the crash (5%, 10%, 20%) were being published via Redis successfully:
- Line 208: `publishProgress(projectId, APBPhase.BLUEPRINT, 5, 'Analyzing...')`
- Line 239: `publishProgress(projectId, APBPhase.BLUEPRINT, 10, 'Consulting Strategist...')`  
- Line 261: `publishProgress(projectId, APBPhase.BLUEPRINT, 20, 'Blueprint created...')`

But after line 272's crash, the build silently failed:
- No error messages logged properly
- No progress updates beyond 20%
- No file generation
- Frontend shows build "in progress" forever

## The Fix

### File Modified: `/home/user/axiom-monorepo/backend/src/services/apbService.ts`

**Added MemoryService import:**
```typescript
import { MemoryService } from '../../../ai-engine/src/memory/MemoryService';
```

**Initialized MemoryService in constructor:**
```typescript
export class APBService {
  private orchestrator: APBOrchestrator;
  private redisService: RedisService;
  private memoryService: MemoryService;  // ✅ Added property

  constructor() {
    // Initialize Redis service for APB
    this.redisService = new RedisService(env.REDIS_URL);
    
    // ✅ NEW: Initialize Memory service for storing project context
    this.memoryService = new MemoryService(prisma);
    
    // Initialize APB Orchestrator with shared Prisma client and Redis
    this.orchestrator = new APBOrchestrator(
      env.GEMINI_API_KEY,
      this.redisService,
      undefined, // taskQueue - placeholder (not critical)
      prisma,
      this.memoryService  // ✅ FIXED: Pass real MemoryService
    );

    logger.info('APBService initialized');
  }
}
```

## What MemoryService Does

MemoryService stores project context in the database for AI agents to reference:

1. **User Goals** - Original build request and requirements
2. **Architecture Decisions** - Tech stack choices, patterns, data flow
3. **Code Context** - Important implementation details
4. **Error Context** - Failed attempts and lessons learned

This memory allows agents to:
- Make consistent decisions across phases
- Remember previous failures to avoid repeating them
- Provide context-aware code generation
- Maintain architectural coherence

## Testing Instructions

### Test 1: Simple Project Build

Open Axiom Studio and test with a simple request:
```
Make me a red button that plays music when clicked
```

**Expected Behavior (NOW):**
```
🤖 📐 **BLUEPRINT** [5%] █░░░░░░░░░░░░░░░░░░░ Analyzing project requirements...
🤖 📐 **BLUEPRINT** [10%] ██░░░░░░░░░░░░░░░░░░ Consulting Strategist Agent...
🤖 📐 **BLUEPRINT** [20%] ████░░░░░░░░░░░░░░░░ Blueprint created, storing metadata...
🤖 📐 **BLUEPRINT** [25%] █████░░░░░░░░░░░░░░░ Blueprint phase complete ✓

🤖 🏗️ **SCAFFOLDING** [25%] █████░░░░░░░░░░░░░░░ Generating project structure...
🤖 🏗️ **SCAFFOLDING** [28%] ██████░░░░░░░░░░░░░░ Creating directory structure...
🤖 🏗️ **SCAFFOLDING** [30%] ██████░░░░░░░░░░░░░░ Generating config files...
[... continues to 100% ...]
```

**Before Fix:**
```
🤖 📐 **BLUEPRINT** [20%] ████░░░░░░░░░░░░░░░░ Blueprint created, storing metadata...
[STUCK FOREVER - No error message]
```

### Test 2: Monitor Backend Logs

```bash
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend --lines 100
```

**Look for these NEW success messages:**
```
{\"level\":\"INFO\",\"msg\":\"Blueprint memories stored\",\"projectId\":\"proj-...\"}
{\"level\":\"INFO\",\"msg\":\"Phase 1: Blueprint completed\"}
{\"level\":\"INFO\",\"msg\":\"Phase 2: Scaffolding started\"}
{\"level\":\"INFO\",\"msg\":\"Agent starting task\"}
```

**Should NOT see:**
```
Cannot read properties of undefined (reading 'storeMemory')
TypeError: this.memoryService.storeMemory is not a function
```

### Test 3: Verify Database Memory Storage

After a build completes BLUEPRINT phase, check if memories were stored:

```bash
cd /home/user/axiom-monorepo/backend && npx ts-node -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
prisma.projectMemory.findMany({ 
  orderBy: { createdAt: 'desc' }, 
  take: 5 
})
  .then(memories => {
    console.log('Recent project memories:');
    memories.forEach(m => console.log('  -', m.type, '|', m.content.substring(0, 60)));
  })
  .finally(() => prisma.\$disconnect());
"
```

**Expected Output:**
```
Recent project memories:
  - ARCHITECTURE_DECISION | {"pattern":"MVC","layers":["Controller","Service","Model"]}...
  - USER_GOAL | Make me a red button that plays music when clicked
```

## Other Placeholders Still Remaining

### Non-Critical (Won't cause crashes):

1. **TaskQueue** - Line 55 in APBOrchestrator.ts
   ```typescript
   this.taskQueue = taskQueue || ({} as TaskQueue); // Placeholder
   ```
   **Impact:** Queue management not working, but builds still execute
   **Priority:** Low - implement when scaling to multiple concurrent builds

2. **ErrorRecovery** - Line 58 in APBOrchestrator.ts
   ```typescript
   this.errorRecovery = {} as APBErrorRecovery; // Placeholder
   ```
   **Impact:** No automatic retry on failures
   **Priority:** Medium - helpful but not blocking

3. **ProgressTracker** - Line 59 in APBOrchestrator.ts
   ```typescript
   this.progressTracker = {} as APBProgressTracker; // Placeholder
   ```
   **Impact:** Basic progress tracking still works via Redis
   **Priority:** Low - advanced tracking features unavailable

### Why These Don't Block Builds

These services are only called in error scenarios or advanced features:
- `errorRecovery.handleBuildError()` - only called in catch blocks
- `progressTracker.trackProgress()` - optional enhanced tracking
- `taskQueue.enqueue()` - only for advanced queue management

**MemoryService was critical** because it's called in the main success path of BLUEPRINT phase.

## Files Modified

1. `/home/user/axiom-monorepo/backend/src/services/apbService.ts`
   - Added `import { MemoryService }` (line 3)
   - Added `private memoryService: MemoryService` property (line 17)
   - Initialized `this.memoryService = new MemoryService(prisma)` (line 23)
   - Passed `this.memoryService` to APBOrchestrator (line 31)

## Next Steps After Testing

### If Build Still Stops (Different Issue):

1. Check Gemini API key is valid:
   ```bash
   grep GEMINI_API_KEY /home/user/axiom-monorepo/backend/.env
   ```

2. Check Strategist Agent execution:
   ```bash
   pm2 logs | grep -i "strategist\|agent"
   ```

3. Check Redis is working:
   ```bash
   redis-cli ping  # Should return "PONG"
   ```

### If Build Progresses Past BLUEPRINT:

Then check next phases:
- SCAFFOLDING (25-40%)
- IMPLEMENTATION (40-70%)
- QUALITY & HEALING (70-85%)
- DEPLOYMENT (85-95%)
- COMPLETION (95-100%)

## Summary

**The Problem:** APB was crashing silently at 20% because `memoryService` was undefined

**The Fix:** Initialize MemoryService properly in APBService constructor

**Why It Was Hard to Find:** 
- No proper error logging for async failures
- Progress messages made it look like APB was working
- Empty object casting `{} as MemoryService` passed TypeScript checks

**Impact:** This was **THE** critical blocker preventing ANY real project building. All APB builds were failing at exactly 20% BLUEPRINT phase.

---

## Test Now!

Please test with a simple build request in Axiom Studio. The APB should now progress past 20% and continue through all phases.

**Backend has been restarted with the fix applied.**
