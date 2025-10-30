# Internal API Folder Analysis

**Date**: 2025-01-XX  
**Status**: ✅ Complete  
**Analysis Path**: `/home/user/axiom-monorepo/ai-engine/src/api/internal`

---

## Executive Summary

The `/ai-engine/src/api/internal/` directory contains **orphaned code** that is **NOT being used** by the application. The actual API routes are defined directly in `/ai-engine/src/server.ts`. These internal API files can be safely **deleted** or **refactored** to match the current architecture.

---

## Directory Structure

```
ai-engine/src/api/internal/
├── agents/
│   └── execute.ts        ❌ ORPHANED - Not used
├── apb/
│   ├── start.ts          ❌ ORPHANED - Not used
│   └── status.ts         ❌ ORPHANED - Not used
├── council/
│   └── session.ts        ❌ ORPHANED - Not used (and has a bug)
├── debugging/
│   └── analyze.ts        ❌ ORPHANED - Not used
└── healing/
    └── execute.ts        ❌ ORPHANED - Not used
```

---

## Problems Identified

### 1. ❌ **Files Are Not Being Used**

**Evidence**:
- No route registrations found importing these files
- No Express router setup using these handler functions
- Actual API routes are defined inline in `/ai-engine/src/server.ts` lines 53-291

**Search Results**:
```bash
# No imports found
grep -r "from.*api/internal" --include="*.ts"  # 0 matches
grep -r "require.*api/internal" --include="*.ts"  # 0 matches

# No function calls found
grep -r "executeAgent|startAPB|getAPBStatus" --include="*.ts"  # 0 matches
```

**Actual Implementation Location**:
- `/ai-engine/src/server.ts` contains the real API routes:
  - Line 53: `POST /api/internal/apb/build`
  - Line 82: `POST /api/internal/apb/cancel`
  - Line 109: `POST /api/internal/agents/execute`
  - Lines 138-291: Memory API endpoints

---

### 2. ❌ **Incorrect Dependency Injection**

#### **apb/start.ts** (Lines 3-5)
```typescript
import { APBOrchestrator } from '../../../apb/APBOrchestrator';

const apbOrchestrator = new APBOrchestrator(); // ❌ No dependencies passed!
```

**Problem**: Creates APBOrchestrator without required dependencies:
- No `geminiApiKey`
- No `redisService`
- No `taskQueue`
- No `prisma`
- No `memoryService`

**Correct Pattern** (from `/backend/src/services/apbService.ts` lines 19-33):
```typescript
constructor() {
  this.redisService = new RedisService(env.REDIS_URL);
  this.memoryService = new MemoryService(prisma, env.GEMINI_API_KEY);
  
  this.orchestrator = new APBOrchestrator(
    env.GEMINI_API_KEY,
    this.redisService,
    undefined, // taskQueue
    prisma,
    this.memoryService
  );
}
```

#### **apb/status.ts** (Lines 3-5)
Same problem - creates bare `APBOrchestrator()` without dependencies.

---

### 3. ❌ **Missing Method Error**

#### **council/session.ts** (Line 16)
```typescript
const result = await councilOrchestrator.conductDebate(validated.topic, validated.participants);
```

**Problem**: `CouncilOrchestrator` does NOT have a `conductDebate()` method!

**Actual Methods** (from `/ai-engine/src/orchestrator/councilOrchestrator.ts`):
- ✅ `startSession(config: CouncilSessionConfig)`
- ✅ `runSession(config: CouncilSessionConfig)`
- ✅ `getSession(sessionId: string)`
- ✅ `getActiveSessions()`
- ✅ `cancelSession(sessionId: string)`

**Correct Usage**:
```typescript
const result = await councilOrchestrator.runSession({
  topic: validated.topic,
  description: "Council debate",
  context: {},
  requiredAgents: validated.participants,
});
```

---

### 4. ⚠️ **Constructor Signature Mismatch**

#### **healing/execute.ts** (Lines 1-5)
```typescript
import { HealingOrchestrator } from '../../../debugging/healingOrchestrator';

const healingOrchestrator = new HealingOrchestrator(); // ❌ Missing required parameters
```

**Problem**: There are TWO different `HealingOrchestrator` classes:

**Option 1**: `/ai-engine/src/debugging/healingOrchestrator.ts` (Lines 6-15)
```typescript
export class HealingOrchestrator {
  private errorAnalyzer: ErrorAnalyzer;
  private fixGenerator: FixGenerator;
  private debugger: AutonomousDebugger;

  constructor() {
    // ✅ No parameters - this one works
    this.errorAnalyzer = new ErrorAnalyzer();
    this.fixGenerator = new FixGenerator();
    this.debugger = new AutonomousDebugger();
  }
}
```

**Option 2**: `/ai-engine/src/healing/healingOrchestrator.ts` (Lines 144-168)
```typescript
export class HealingOrchestrator {
  constructor(
    private prisma: PrismaClient,        // ❌ Required
    private memoryService: MemoryService, // ❌ Required
    config?: Partial<HealingConfig>
  ) { ... }
}
```

**Current Import Path**: Uses Option 1 (debugging version), which works but is less featured.

---

### 5. ⚠️ **Inconsistent Validation**

#### **debugging/analyze.ts** (Lines 11-16)
```typescript
if (!errorMessage && !errorStack) {
  return res.status(400).json({
    success: false,
    error: "Error message or stack is required",
  });
}
```

**Problem**: Manual validation instead of Zod schema

**Better Pattern** (from other files):
```typescript
const validated = ErrorAnalysisRequestSchema.parse(req.body);
```

#### **healing/execute.ts** (Lines 11-16)
Same problem - uses manual validation instead of Zod schema.

---

## Architecture Comparison

### Current Active Architecture (✅ Works)

**File**: `/ai-engine/src/server.ts`

```typescript
// Global service instances initialized in startServer()
let prisma: PrismaClient;
let redisService: RedisService;
let taskQueue: TaskQueue;
let memoryService: MemoryService;
let apbOrchestrator: APBOrchestrator;

// Routes defined inline
app.post('/api/internal/apb/build', async (req, res) => {
  const buildRequest = req.body;
  apbOrchestrator.executeBuild(buildRequest).catch(...);
  res.json({ success: true, ... });
});
```

**Benefits**:
- ✅ Services properly initialized with dependencies
- ✅ Shared singleton instances
- ✅ Graceful shutdown handlers
- ✅ Direct access to initialized services

---

### Orphaned Architecture (❌ Doesn't Work)

**Files**: `/ai-engine/src/api/internal/**/*.ts`

```typescript
// Each file creates its own instance
const apbOrchestrator = new APBOrchestrator(); // ❌ No deps

export async function startAPB(req: Request, res: Response) {
  // Uses broken instance
  const sessionId = await apbOrchestrator.startProject(req.body);
}
```

**Problems**:
- ❌ No route registration (never called)
- ❌ Each file creates broken instances
- ❌ No shared services
- ❌ Missing dependencies
- ❌ No proper lifecycle management

---

## Recommendations

### Option 1: ✅ **Delete Orphaned Files** (Recommended)

**Rationale**: These files are not being used and are causing confusion.

```bash
cd /home/user/axiom-monorepo/ai-engine/src/api
rm -rf internal/
```

**Benefits**:
- Eliminates confusion
- Reduces maintenance burden
- No functionality lost (not being used anyway)

---

### Option 2: ⚠️ **Refactor and Integrate**

If you want to use these files, they need significant changes:

#### **Step 1**: Create a proper service factory

```typescript
// ai-engine/src/api/internal/services.ts
import { APBOrchestrator } from '../../apb/APBOrchestrator';
import { RedisService } from '../../services/RedisService';
import { PrismaClient } from '@prisma/client';
import { MemoryService } from '../../memory/MemoryService';
import { TaskQueue } from '../../queue/TaskQueue';

class ServiceFactory {
  private static instance: ServiceFactory;
  public apbOrchestrator: APBOrchestrator;
  public prisma: PrismaClient;
  public redis: RedisService;
  
  private constructor() {
    this.prisma = new PrismaClient();
    this.redis = new RedisService(process.env.REDIS_URL || 'redis://localhost:6379');
    const memoryService = new MemoryService(this.prisma, process.env.GEMINI_API_KEY || '');
    const taskQueue = new TaskQueue({ redisUrl: process.env.REDIS_URL });
    
    this.apbOrchestrator = new APBOrchestrator(
      process.env.GEMINI_API_KEY || '',
      this.redis,
      taskQueue,
      this.prisma,
      memoryService
    );
  }
  
  public static getInstance(): ServiceFactory {
    if (!ServiceFactory.instance) {
      ServiceFactory.instance = new ServiceFactory();
    }
    return ServiceFactory.instance;
  }
}

export const services = ServiceFactory.getInstance();
```

#### **Step 2**: Update API files to use factory

```typescript
// ai-engine/src/api/internal/apb/start.ts
import { Request, Response } from "express";
import { services } from "../services";

export async function startAPB(req: Request, res: Response) {
  const sessionId = await services.apbOrchestrator.startProject(req.body);
  res.json({ success: true, data: { sessionId } });
}
```

#### **Step 3**: Register routes in server.ts

```typescript
// ai-engine/src/server.ts
import { startAPB } from './api/internal/apb/start';
import { getAPBStatus } from './api/internal/apb/status';

app.post('/api/internal/apb/build', startAPB);
app.get('/api/internal/apb/status/:sessionId', getAPBStatus);
```

**But this is much more work than necessary since the inline approach works fine!**

---

## Detailed File Analysis

### 1. **agents/execute.ts**

**Status**: ❌ Not used  
**Problems**: None (but not used)  
**Code Quality**: ✅ Good - uses AgentRegistry pattern correctly

```typescript
const agentRegistry = new AgentRegistry();
const agent = agentRegistry.getAgent(validated.agentType);
const result = await agent.execute(validated.prompt, context);
```

---

### 2. **apb/start.ts**

**Status**: ❌ Not used  
**Problems**: 
- ❌ Creates bare `APBOrchestrator()` without dependencies
- ❌ No route registration

**Fix Required**:
```typescript
// Current (WRONG)
const apbOrchestrator = new APBOrchestrator();

// Should be (RIGHT)
import { services } from '../services';
const apbOrchestrator = services.apbOrchestrator;
```

---

### 3. **apb/status.ts**

**Status**: ❌ Not used  
**Problems**: Same as start.ts - bare constructor

---

### 4. **council/session.ts**

**Status**: ❌ Not used  
**Problems**:
- ❌ Calls non-existent `conductDebate()` method
- ✅ Constructor is fine (takes no parameters)

**Fix Required**:
```typescript
// Current (WRONG)
const result = await councilOrchestrator.conductDebate(validated.topic, validated.participants);

// Should be (RIGHT)
const result = await councilOrchestrator.runSession({
  topic: validated.topic,
  description: "Council debate",
  context: {},
  requiredAgents: validated.participants,
});
```

---

### 5. **debugging/analyze.ts**

**Status**: ❌ Not used  
**Problems**:
- ⚠️ Manual validation instead of Zod schema
- ✅ Constructor is fine (takes no parameters)

**Improvement**:
```typescript
// Add schema validation
const ErrorAnalysisRequestSchema = z.object({
  errorMessage: z.string().optional(),
  errorStack: z.string().optional(),
  context: z.record(z.any()).optional(),
  projectId: z.string().optional(),
}).refine(data => data.errorMessage || data.errorStack, {
  message: "Either errorMessage or errorStack is required",
});

const validated = ErrorAnalysisRequestSchema.parse(req.body);
```

---

### 6. **healing/execute.ts**

**Status**: ❌ Not used  
**Problems**:
- ⚠️ Manual validation instead of Zod schema
- ⚠️ Uses simpler HealingOrchestrator (from debugging/), not the full-featured one (from healing/)

**Note**: This actually works because it imports from `debugging/healingOrchestrator` which has a no-parameter constructor. But it's using the wrong class.

---

## Summary Table

| File | Used? | Has Bugs? | Bug Type | Severity |
|------|-------|-----------|----------|----------|
| agents/execute.ts | ❌ No | ✅ No | N/A | Low |
| apb/start.ts | ❌ No | ❌ Yes | Missing dependencies | High |
| apb/status.ts | ❌ No | ❌ Yes | Missing dependencies | High |
| council/session.ts | ❌ No | ❌ Yes | Method doesn't exist | High |
| debugging/analyze.ts | ❌ No | ⚠️ Minor | Manual validation | Low |
| healing/execute.ts | ❌ No | ⚠️ Minor | Wrong class import | Low |

---

## Conclusion

**Recommended Action**: **Delete the entire `/api/internal/` directory**

**Rationale**:
1. ✅ No functionality lost (not being used)
2. ✅ Eliminates confusion and maintenance burden
3. ✅ Actual working implementation exists in `server.ts`
4. ✅ Prevents future bugs from attempting to use broken code

**Alternative**: If you want to keep them for future use, they need significant refactoring (see Option 2 above).

---

## Next Steps

If you decide to delete:
```bash
cd /home/user/axiom-monorepo/ai-engine/src/api
rm -rf internal/
git add -A
git commit -m "Remove orphaned internal API files"
```

If you decide to refactor:
1. Create service factory (see Option 2)
2. Fix all constructor calls
3. Fix council/session.ts method call
4. Add Zod schemas for validation
5. Register routes in server.ts
6. Test thoroughly

---

**Analysis Complete** ✅
