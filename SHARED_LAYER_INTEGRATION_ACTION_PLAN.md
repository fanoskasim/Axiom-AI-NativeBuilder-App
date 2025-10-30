# Shared-Layer Integration Action Plan
## Fixing Phase 6 Memory Services Architecture

**Date**: 2025-10-22  
**Priority**: CRITICAL  
**Estimated Time**: 30-45 minutes  

---

## Problem Statement

Phase 6 Memory Services were implemented with locally-defined types and interfaces in `ai-engine/src/memory/*.ts` instead of using shared-layer Zod schemas. This violates the Axiom monorepo's architectural principle:

> **"shared-layer is the constitution of the Axiom monorepo - the single source of truth for data structures, types, and contracts"**

### Current Issues ❌

1. **No Runtime Validation**: Memory data structures lack Zod validation
2. **Type Drift Risk**: Different services could define conflicting Memory types
3. **No Contract Enforcement**: AI agents don't have machine-readable memory contracts
4. **Architectural Violation**: Phase 6 doesn't follow the monorepo constitution
5. **Frontend Isolation**: Frontend cannot safely import memory types

---

## Solution Overview

**Move all memory-related types from ai-engine to shared-layer with Zod schemas**

### Files Affected

#### Files to Create:
1. `shared-layer/src/contracts/memoryContracts.ts` - Core memory Zod schemas

#### Files to Modify:
1. `shared-layer/src/index.ts` - Add memory exports
2. `ai-engine/src/memory/EmbeddingService.ts` - Import from shared-layer
3. `ai-engine/src/memory/MemoryService.ts` - Import from shared-layer
4. `ai-engine/src/memory/ContextRetrievalService.ts` - Import from shared-layer

---

## Step-by-Step Implementation

### Step 1: Create Memory Contracts in Shared-Layer (15 min)

**File**: `shared-layer/src/contracts/memoryContracts.ts`

```typescript
import { z } from 'zod';

/**
 * Memory Type Enum Schema
 */
export const MemoryTypeSchema = z.enum([
  'user_goal',
  'code_snippet',
  'error_message',
  'architecture_decision',
  'agent_conversation',
  'test_result',
  'security_finding',
  'deployment_config',
]);

export type MemoryType = z.infer<typeof MemoryTypeSchema>;

// For backward compatibility, export as enum
export const MemoryType = {
  USER_GOAL: 'user_goal' as const,
  CODE_SNIPPET: 'code_snippet' as const,
  ERROR_MESSAGE: 'error_message' as const,
  ARCHITECTURE_DECISION: 'architecture_decision' as const,
  AGENT_CONVERSATION: 'agent_conversation' as const,
  TEST_RESULT: 'test_result' as const,
  SECURITY_FINDING: 'security_finding' as const,
  DEPLOYMENT_CONFIG: 'deployment_config' as const,
};

/**
 * Memory Schema - Core memory structure
 */
export const MemorySchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string(),
  embedding: z.array(z.number()).length(768), // Gemini embedding-001 dimension
  metadata: z.record(z.any()).optional(),
  createdAt: z.string().datetime(),
});

export type Memory = z.infer<typeof MemorySchema>;

/**
 * Store Memory Options Schema
 */
export const StoreMemoryOptionsSchema = z.object({
  projectId: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string().min(1),
  metadata: z.record(z.any()).optional(),
});

export type StoreMemoryOptions = z.infer<typeof StoreMemoryOptionsSchema>;

/**
 * Retrieve Memory Options Schema
 */
export const RetrieveMemoryOptionsSchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1),
  types: z.array(MemoryTypeSchema).optional(),
  topK: z.number().int().positive().default(5),
  minSimilarity: z.number().min(0).max(1).default(0.5),
  recencyWeight: z.number().min(0).max(1).default(0.1),
});

export type RetrieveMemoryOptions = z.infer<typeof RetrieveMemoryOptionsSchema>;

/**
 * Retrieved Memory Schema
 */
export const RetrievedMemorySchema = z.object({
  id: z.string().uuid(),
  type: MemoryTypeSchema,
  content: z.string(),
  similarity: z.number().min(0).max(1),
  metadata: z.record(z.any()).optional(),
  createdAt: z.string().datetime(),
});

export type RetrievedMemory = z.infer<typeof RetrievedMemorySchema>;

/**
 * Enriched Context Schema
 */
export const EnrichedContextSchema = z.object({
  query: z.string(),
  memories: z.array(RetrievedMemorySchema),
  summary: z.string(),
  sources: z.array(z.string()),
  relevanceScore: z.number().min(0).max(1),
});

export type EnrichedContext = z.infer<typeof EnrichedContextSchema>;

/**
 * Context Query Schema
 */
export const ContextQuerySchema = z.object({
  projectId: z.string().uuid(),
  taskDescription: z.string().min(1),
  contextTypes: z.array(MemoryTypeSchema).optional(),
  maxMemories: z.number().int().positive().default(5),
  recencyWeight: z.number().min(0).max(1).default(0.1),
});

export type ContextQuery = z.infer<typeof ContextQuerySchema>;

/**
 * Memory Statistics Schema
 */
export const MemoryStatsSchema = z.object({
  projectId: z.string().uuid(),
  totalMemories: z.number().int().nonnegative(),
  memoryTypes: z.record(z.number().int().nonnegative()),
  oldestMemory: z.string().datetime().nullable(),
  newestMemory: z.string().datetime().nullable(),
  averageContentLength: z.number().nonnegative(),
});

export type MemoryStats = z.infer<typeof MemoryStatsSchema>;

/**
 * Batch Embedding Result Schema (for EmbeddingService)
 */
export const BatchEmbeddingResultSchema = z.object({
  embeddings: z.array(z.object({
    text: z.string(),
    embedding: z.array(z.number()),
    dimensions: z.number().int().positive(),
  })),
  totalTokens: z.number().int().nonnegative(),
  processingTimeMs: z.number().int().nonnegative(),
});

export type BatchEmbeddingResult = z.infer<typeof BatchEmbeddingResultSchema>;
```

### Step 2: Update Shared-Layer Index (2 min)

**File**: `shared-layer/src/index.ts`

Add these exports:

```typescript
// Memory Contracts
export * from './contracts/memoryContracts';

// Memory Type Exports
export type {
  Memory,
  MemoryType,
  StoreMemoryOptions,
  RetrieveMemoryOptions,
  RetrievedMemory,
  EnrichedContext,
  ContextQuery,
  MemoryStats,
  BatchEmbeddingResult,
} from './contracts/memoryContracts';

// Memory Enums
export {
  MemoryType as MemoryTypeEnum,
} from './contracts/memoryContracts';
```

### Step 3: Build Shared-Layer (1 min)

```bash
cd /home/user/axiom-monorepo/shared-layer
npm run build
```

### Step 4: Update EmbeddingService (3 min)

**File**: `ai-engine/src/memory/EmbeddingService.ts`

Replace local interface with shared-layer import:

```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger, BatchEmbeddingResult } from '@axiom/shared-layer'; // ✅ Import from shared-layer

// ❌ REMOVE these local definitions:
// export interface EmbeddingResult { ... }
// export interface BatchEmbeddingResult { ... }

// ✅ Use shared-layer types
export interface EmbeddingResult {
  text: string;
  embedding: number[];
  dimensions: number;
}

// BatchEmbeddingResult now comes from shared-layer
```

### Step 5: Update MemoryService (5 min)

**File**: `ai-engine/src/memory/MemoryService.ts`

Replace all local types with shared-layer imports:

```typescript
import { PrismaClient } from '@prisma/client';
import { 
  logger,
  Memory,                    // ✅ From shared-layer
  MemoryType,                // ✅ From shared-layer
  StoreMemoryOptions,        // ✅ From shared-layer
  RetrieveMemoryOptions,     // ✅ From shared-layer
  RetrievedMemory,           // ✅ From shared-layer
  MemoryStats,               // ✅ From shared-layer
} from '@axiom/shared-layer';
import { EmbeddingService } from './EmbeddingService';

// ❌ REMOVE all local type definitions:
// export interface Memory { ... }
// export enum MemoryType { ... }
// export interface StoreMemoryOptions { ... }
// export interface RetrieveMemoryOptions { ... }
// export interface RetrievedMemory { ... }

// ✅ Types now come from shared-layer
export class MemoryService {
  // ... rest of implementation stays the same
}
```

### Step 6: Update ContextRetrievalService (5 min)

**File**: `ai-engine/src/memory/ContextRetrievalService.ts`

Replace local types with shared-layer imports:

```typescript
import { 
  logger,
  MemoryType,              // ✅ From shared-layer
  RetrievedMemory,         // ✅ From shared-layer
  EnrichedContext,         // ✅ From shared-layer
  ContextQuery,            // ✅ From shared-layer
} from '@axiom/shared-layer';
import { MemoryService } from './MemoryService';

// ❌ REMOVE all local type definitions:
// export interface EnrichedContext { ... }
// export interface ContextQuery { ... }

// ✅ Types now come from shared-layer
export class ContextRetrievalService {
  // ... rest of implementation stays the same
}
```

### Step 7: Rebuild AI Engine (2 min)

```bash
cd /home/user/axiom-monorepo/ai-engine
npm run build
```

### Step 8: Verify Imports Across Services (5 min)

Test that other services can now import memory types:

```typescript
// backend/src/controllers/memoryController.ts (future)
import { Memory, MemoryType, StoreMemoryOptions } from '@axiom/shared-layer';

// frontend/src/types/memory.ts (future)
import { Memory, RetrievedMemory, EnrichedContext } from '@axiom/shared-layer';
```

### Step 9: Git Commit (2 min)

```bash
cd /home/user/axiom-monorepo
git add shared-layer/src/contracts/memoryContracts.ts
git add shared-layer/src/index.ts
git add ai-engine/src/memory/*.ts
git commit -m "feat(phase-6): Integrate memory services with shared-layer contracts

- Create memoryContracts.ts with Zod schemas for all memory types
- Move Memory, MemoryType, and related types to shared-layer
- Update EmbeddingService, MemoryService, ContextRetrievalService to import from shared-layer
- Enable runtime validation with Zod
- Align with Axiom monorepo architecture principles

This ensures single source of truth for memory data structures across all services."
```

---

## Benefits After Integration ✅

### 1. Runtime Validation
```typescript
// Backend can now validate incoming memory data
import { StoreMemoryOptionsSchema } from '@axiom/shared-layer';

app.post('/api/memories', (req, res) => {
  const validatedData = StoreMemoryOptionsSchema.parse(req.body);
  // ✅ Guaranteed to have correct structure
});
```

### 2. Type Safety Across Services
```typescript
// Frontend knows exact memory structure
import { Memory } from '@axiom/shared-layer';

interface MemoryListProps {
  memories: Memory[];  // ✅ Same type as backend and ai-engine
}
```

### 3. Agent Communication
```typescript
// Agents have machine-readable memory contracts
import { EnrichedContext, ContextQuery } from '@axiom/shared-layer';

// ✅ Unambiguous contract for memory retrieval
async function retrieveContext(query: ContextQuery): Promise<EnrichedContext>
```

### 4. No Type Drift
```typescript
// Impossible for services to have conflicting Memory definitions
// All import from single source of truth: @axiom/shared-layer
```

### 5. Documentation Generation
```typescript
// Zod schemas can generate OpenAPI documentation automatically
import { zodToJsonSchema } from 'zod-to-json-schema';

const memoryApiSchema = zodToJsonSchema(MemorySchema);
// ✅ Auto-generated API docs
```

---

## Testing After Integration

### 1. Build All Packages
```bash
cd /home/user/axiom-monorepo
npm run build --workspaces
```

### 2. Verify No TypeScript Errors
```bash
cd ai-engine && npm run build
cd ../backend && npm run build
cd ../frontend && npm run build
```

### 3. Test Memory Service Functionality
```typescript
// Test in ai-engine
const memoryService = new MemoryService(prisma, apiKey);

// Should still work exactly the same
const memory = await memoryService.storeMemory({
  projectId: 'test-id',
  type: MemoryType.CODE_SNIPPET,
  content: 'test code',
});
```

### 4. Verify Zod Validation
```typescript
import { StoreMemoryOptionsSchema } from '@axiom/shared-layer';

// Should pass validation
const validData = StoreMemoryOptionsSchema.parse({
  projectId: '123e4567-e89b-12d3-a456-426614174000',
  type: 'code_snippet',
  content: 'function test() {}',
});

// Should throw validation error
try {
  StoreMemoryOptionsSchema.parse({
    projectId: 'invalid-uuid',  // ❌ Not a UUID
    type: 'invalid_type',       // ❌ Not in MemoryType enum
  });
} catch (error) {
  console.log('✅ Validation correctly caught invalid data');
}
```

---

## Success Criteria

- ✅ `shared-layer/src/contracts/memoryContracts.ts` created with all Zod schemas
- ✅ All memory types exported from `shared-layer/src/index.ts`
- ✅ `ai-engine/src/memory/*.ts` import all types from shared-layer
- ✅ No local type definitions remain in ai-engine memory services
- ✅ All TypeScript builds pass without errors
- ✅ Zod validation works for memory data structures
- ✅ Backend and frontend can import memory types from shared-layer
- ✅ Git commit includes all changes with clear message

---

## Risk Mitigation

### Risk: Breaking Changes
**Mitigation**: Memory types are new in Phase 6, so no existing code depends on them yet

### Risk: Build Failures
**Mitigation**: Test build after each step, rollback if needed

### Risk: Runtime Errors
**Mitigation**: Existing functionality unchanged, only source of types changed

---

## Timeline

| Step | Task | Time | Cumulative |
|------|------|------|------------|
| 1 | Create memoryContracts.ts | 15 min | 15 min |
| 2 | Update shared-layer index | 2 min | 17 min |
| 3 | Build shared-layer | 1 min | 18 min |
| 4 | Update EmbeddingService | 3 min | 21 min |
| 5 | Update MemoryService | 5 min | 26 min |
| 6 | Update ContextRetrievalService | 5 min | 31 min |
| 7 | Rebuild ai-engine | 2 min | 33 min |
| 8 | Verify imports | 5 min | 38 min |
| 9 | Git commit | 2 min | 40 min |

**Total Estimated Time**: 40 minutes

---

## Next Steps After Integration

Once shared-layer integration is complete:

1. **Initialize Memory Services** in AI Engine server.ts
2. **Integrate Memory Storage** into APBOrchestrator build phases
3. **Create Memory API Endpoints** in backend for frontend access
4. **Build Memory Dashboard** in frontend Axiom Studio
5. **End-to-End Testing** of complete memory system

---

## Alignment with Axiom Principles

This refactoring ensures Phase 6 follows the Axiom monorepo constitution:

> **"The shared-layer is the architectural cornerstone that makes the Axiom monorepo a cohesive, robust, and scalable system. It provides the stability and predictability necessary for autonomous AI agents to build and manage complex applications effectively."**

By moving memory contracts to shared-layer:
- ✅ Single source of truth maintained
- ✅ Runtime validation with Zod enabled
- ✅ Type safety guaranteed across services
- ✅ Agent communication contracts established
- ✅ DRY principle upheld
- ✅ Service decoupling preserved

---

**Ready to Execute**: This action plan is complete and ready for implementation.
