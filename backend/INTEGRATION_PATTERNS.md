# Backend Integration Patterns Guide

Quick reference for common integration patterns used throughout the axiom-monorepo backend.

---

## 1. Shared-Layer Integration Patterns

### Import Pattern
```typescript
// ✅ CORRECT: Import types, schemas, and utilities from shared-layer
import { 
  logger,
  AgentType,
  AgentStatus,
  AgentExecutionRequestSchema,
  policyEnforcer
} from '@axiom/shared-layer';

// ❌ WRONG: Don't define types locally if they exist in shared-layer
type AgentType = 'ARCHITECT' | 'CODER'; // Don't do this!
```

### Schema Validation Pattern
```typescript
import { AgentExecutionRequestSchema } from '@axiom/shared-layer';

export async function executeAgent(req: Request, res: Response) {
  try {
    // Validate request with shared-layer schema
    const validated = AgentExecutionRequestSchema.parse(req.body);
    
    // Use validated data
    const result = await agentService.executeAgent(validated);
    
    res.json({ success: true, data: result });
  } catch (error: any) {
    if (error instanceof ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation failed',
        details: error.errors
      });
    }
    throw error;
  }
}
```

### Logger Pattern
```typescript
import { logger } from '@axiom/shared-layer';

// ✅ Use logger from shared-layer consistently
logger.info('Agent execution started', { agentId, projectId });
logger.error('Agent execution failed', { error: error.message, stack: error.stack });
logger.debug('Memory retrieved', { count: memories.length });
logger.warn('Rate limit approaching', { userId, remaining: 10 });

// ❌ Don't use console.log
console.log('Something happened'); // Don't do this!
```

---

## 2. AI Engine Integration Patterns

### Agent Execution Pattern
```typescript
import axios from 'axios';
import { AgentExecutionRequestSchema } from '@axiom/shared-layer';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:3001';

export async function executeAgent(request: {
  agentType: AgentType;
  prompt: string;
  context?: any;
  projectId?: string;
}) {
  // 1. Validate request
  const validated = AgentExecutionRequestSchema.parse(request);
  
  // 2. Call AI Engine
  const response = await axios.post(
    `${AI_ENGINE_URL}/api/internal/agent/execute`,
    validated,
    {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30000 // 30 second timeout
    }
  );
  
  // 3. Store result in database
  await prisma.agentExecution.create({
    data: {
      agentType: validated.agentType,
      projectId: validated.projectId,
      status: 'COMPLETED',
      result: response.data,
      executedAt: new Date(),
    }
  });
  
  // 4. Return result
  return response.data;
}
```

### Error Handling for AI Engine Calls
```typescript
try {
  const response = await axios.post(`${AI_ENGINE_URL}/api/internal/agent/execute`, data);
  return response.data;
} catch (error: any) {
  if (error.response) {
    // AI Engine returned error response
    logger.error('AI Engine error', {
      status: error.response.status,
      data: error.response.data
    });
    throw new Error(`AI Engine error: ${error.response.data.message}`);
  } else if (error.request) {
    // No response received (timeout, network error)
    logger.error('AI Engine unreachable', { error: error.message });
    throw new Error('AI Engine is unreachable');
  } else {
    // Request setup error
    logger.error('Request error', { error: error.message });
    throw error;
  }
}
```

---

## 3. Database Integration Patterns (Prisma + pgvector)

### Standard CRUD Pattern
```typescript
import { PrismaClient } from '@prisma/client';
import { ProjectCreateRequestSchema } from '@axiom/shared-layer';

const prisma = new PrismaClient();

// CREATE
export async function createProject(data: ProjectCreateRequest) {
  const validated = ProjectCreateRequestSchema.parse(data);
  
  const project = await prisma.project.create({
    data: {
      name: validated.name,
      description: validated.description,
      userId: validated.userId,
      status: ProjectStatus.ACTIVE,
      createdAt: new Date(),
    }
  });
  
  return project;
}

// READ
export async function getProject(id: string) {
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      user: true,
      memories: true,
      agentExecutions: true,
    }
  });
  
  return project;
}

// UPDATE
export async function updateProject(id: string, data: Partial<ProjectUpdateRequest>) {
  const validated = ProjectUpdateRequestSchema.partial().parse(data);
  
  const project = await prisma.project.update({
    where: { id },
    data: {
      ...validated,
      updatedAt: new Date(),
    }
  });
  
  return project;
}

// DELETE
export async function deleteProject(id: string) {
  await prisma.project.delete({
    where: { id }
  });
}
```

### Vector Storage Pattern (pgvector)
```typescript
import { embeddingService } from './embeddingService';

export async function storeMemoryWithEmbedding(options: {
  projectId: string;
  type: MemoryType;
  content: string;
  metadata?: any;
}) {
  // 1. Generate embedding (768 dimensions)
  const embedding = await embeddingService.generateEmbedding(options.content);
  
  // 2. Store with raw SQL (pgvector)
  await prisma.$executeRaw`
    INSERT INTO project_memories (
      id, project_id, type, content, embedding, metadata, created_at
    ) VALUES (
      gen_random_uuid(),
      ${options.projectId}::uuid,
      ${options.type},
      ${options.content},
      ${JSON.stringify(embedding)}::vector(768),
      ${JSON.stringify(options.metadata || {})}::jsonb,
      NOW()
    )
  `;
  
  return { success: true };
}
```

### Vector Similarity Search Pattern
```typescript
export async function retrieveSimilarMemories(options: {
  projectId: string;
  query: string;
  topK?: number;
  minSimilarity?: number;
}) {
  // 1. Generate query embedding
  const queryEmbedding = await embeddingService.generateEmbedding(options.query);
  
  // 2. Vector similarity search with pgvector
  const memories: any[] = await prisma.$queryRawUnsafe(`
    SELECT 
      id,
      project_id,
      type,
      content,
      metadata,
      created_at,
      1 - (embedding <=> $1::vector(768)) as similarity
    FROM project_memories
    WHERE project_id = $2::uuid
      AND (1 - (embedding <=> $1::vector(768))) >= $3
    ORDER BY embedding <=> $1::vector(768)
    LIMIT $4
  `, 
    JSON.stringify(queryEmbedding),
    options.projectId,
    options.minSimilarity || 0.5,
    options.topK || 5
  );
  
  return memories;
}
```

### Transaction Pattern
```typescript
export async function createProjectWithMemory(
  projectData: ProjectCreateRequest,
  initialMemory: string
) {
  return await prisma.$transaction(async (tx) => {
    // 1. Create project
    const project = await tx.project.create({
      data: projectData
    });
    
    // 2. Generate embedding
    const embedding = await embeddingService.generateEmbedding(initialMemory);
    
    // 3. Store memory (note: raw SQL in transactions requires special handling)
    await tx.$executeRaw`
      INSERT INTO project_memories (id, project_id, content, embedding)
      VALUES (gen_random_uuid(), ${project.id}::uuid, ${initialMemory}, ${JSON.stringify(embedding)}::vector(768))
    `;
    
    return project;
  });
}
```

---

## 4. Policy Enforcement Patterns

### Middleware Pattern
```typescript
import { policyEnforcer } from '@axiom/shared-layer';

export function policyMiddleware(resourceType: string) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const context = {
      resource: {
        type: resourceType,
        id: req.params.id,
        data: req.body
      },
      user: req.user ? {
        id: req.user.id,
        email: req.user.email,
        role: req.user.role
      } : undefined,
      action: req.method,
      metadata: {
        ipAddress: req.ip,
        userAgent: req.get('user-agent')
      }
    };
    
    const { allowed, violations } = await policyEnforcer.enforce(context);
    
    if (!allowed) {
      return res.status(403).json({
        success: false,
        error: 'Policy violation',
        violations
      });
    }
    
    next();
  };
}
```

### Service-Level Policy Check
```typescript
import { policyEnforcer, PolicyEvaluationRequestSchema } from '@axiom/shared-layer';

export async function checkPolicy(request: PolicyEvaluationRequest) {
  // Validate request
  const validated = PolicyEvaluationRequestSchema.parse(request);
  
  // Evaluate policy
  const result = await policyEnforcer.evaluate({
    resource: validated.resource,
    user: validated.user,
    action: validated.action,
    metadata: {}
  });
  
  return result;
}
```

---

## 5. Embedding Service Patterns

### Basic Embedding Generation
```typescript
import { GoogleGenerativeAI } from '@google/generative-ai';
import { logger, VectorEmbeddingSchema } from '@axiom/shared-layer';

export class EmbeddingService {
  private gemini: GoogleGenerativeAI;
  
  constructor() {
    const apiKey = process.env.GEMINI_API_KEY || '';
    this.gemini = new GoogleGenerativeAI(apiKey);
  }
  
  async generateEmbedding(text: string): Promise<number[]> {
    try {
      const model = this.gemini.getGenerativeModel({ model: 'embedding-001' });
      const result = await model.embedContent(text);
      
      // Validate with shared-layer schema
      const validated = VectorEmbeddingSchema.parse({
        id: crypto.randomUUID(),
        vector: result.embedding.values,
        sourceText: text,
        model: 'embedding-001',
        dimensions: result.embedding.values.length,
        createdAt: new Date()
      });
      
      return validated.vector;
    } catch (error: any) {
      logger.error('Embedding generation failed', { error: error.message });
      throw error;
    }
  }
}
```

### Batch Embedding Generation
```typescript
export async function generateBatchEmbeddings(texts: string[]): Promise<number[][]> {
  const embeddings = await Promise.all(
    texts.map(text => embeddingService.generateEmbedding(text))
  );
  
  return embeddings;
}
```

### Cosine Similarity Calculation
```typescript
export function calculateCosineSimilarity(vectorA: number[], vectorB: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;
  
  for (let i = 0; i < vectorA.length; i++) {
    dotProduct += vectorA[i] * vectorB[i];
    normA += vectorA[i] * vectorA[i];
    normB += vectorB[i] * vectorB[i];
  }
  
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}
```

---

## 6. Authentication Patterns

### JWT Generation
```typescript
import jwt from 'jsonwebtoken';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRATION = '24h';

export function generateToken(payload: {
  userId: string;
  email: string;
  role: UserRole;
}, expiresIn: string = JWT_EXPIRATION): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn });
}
```

### JWT Verification Middleware
```typescript
import jwt from 'jsonwebtoken';

export async function authMiddleware(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }
    
    const token = authHeader.substring(7);
    const payload = jwt.verify(token, JWT_SECRET) as TokenPayload;
    
    // Attach user to request
    req.user = {
      id: payload.userId,
      email: payload.email,
      role: payload.role
    };
    
    next();
  } catch (error: any) {
    return res.status(401).json({ success: false, error: 'Invalid token' });
  }
}
```

### Role-Based Access Control
```typescript
export function requireRole(...roles: UserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Unauthorized' });
    }
    
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }
    
    next();
  };
}

// Usage
router.get('/admin/users', authMiddleware, requireRole(UserRole.ADMIN), listUsers);
```

---

## 7. Error Handling Patterns

### Global Error Handler
```typescript
export function errorHandler(err: any, req: Request, res: Response, next: NextFunction) {
  logger.error('Error occurred', {
    error: err.message,
    stack: err.stack,
    path: req.path,
    method: req.method
  });
  
  if (err instanceof ZodError) {
    return res.status(400).json({
      success: false,
      error: 'Validation error',
      details: err.errors
    });
  }
  
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({ success: false, error: 'Unauthorized' });
  }
  
  // Default error response
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
}
```

### Service-Level Error Handling
```typescript
export async function executeAgentSafely(request: AgentExecutionRequest) {
  try {
    const result = await agentService.executeAgent(request);
    return { success: true, data: result };
  } catch (error: any) {
    logger.error('Agent execution failed', {
      error: error.message,
      agentType: request.agentType,
      projectId: request.projectId
    });
    
    return {
      success: false,
      error: error.message,
      code: 'AGENT_EXECUTION_FAILED'
    };
  }
}
```

---

## 8. Redis Patterns

### Rate Limiting Pattern
```typescript
import { createClient } from 'redis';

const redis = createClient({ url: process.env.REDIS_URL });

export async function checkRateLimit(
  key: string,
  limit: number,
  window: number
): Promise<{ allowed: boolean; remaining: number }> {
  await redis.connect();
  
  const current = await redis.incr(key);
  
  if (current === 1) {
    await redis.expire(key, window);
  }
  
  const ttl = await redis.ttl(key);
  const allowed = current <= limit;
  const remaining = Math.max(0, limit - current);
  
  return { allowed, remaining };
}
```

### Caching Pattern
```typescript
export async function getCachedOrFetch<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number = 3600
): Promise<T> {
  // Try cache first
  const cached = await redis.get(key);
  
  if (cached) {
    return JSON.parse(cached) as T;
  }
  
  // Fetch fresh data
  const data = await fetchFn();
  
  // Store in cache
  await redis.set(key, JSON.stringify(data), { EX: ttl });
  
  return data;
}
```

---

## 9. WebSocket Patterns

### Event Emission Pattern
```typescript
import { WebSocketServer } from 'ws';

export class RealtimeService {
  private wss: WebSocketServer;
  
  emitAgentStatus(agentId: string, status: AgentStatus, data: any) {
    this.wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          event: 'agent:status',
          data: { agentId, status, ...data }
        }));
      }
    });
  }
  
  emitMemoryUpdate(projectId: string, memoryId: string, type: MemoryType) {
    this.wss.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify({
          event: 'memory:update',
          data: { projectId, memoryId, type }
        }));
      }
    });
  }
}
```

---

## 10. Testing Patterns

### Unit Test Pattern
```typescript
import { describe, it, expect, beforeAll, afterAll } from '@jest/globals';
import { MemoryService } from '../services/memoryService';
import { logger } from '@axiom/shared-layer';

describe('Memory Service Tests', () => {
  let memoryService: MemoryService;
  
  beforeAll(() => {
    memoryService = new MemoryService();
  });
  
  it('should store memory with embedding', async () => {
    const result = await memoryService.store({
      projectId: 'test-project-id',
      type: MemoryType.CONTEXT,
      content: 'Test memory content',
      metadata: { source: 'test' }
    });
    
    expect(result.success).toBe(true);
  });
});
```

### Integration Test Pattern
```typescript
describe('AI Engine Integration', () => {
  it('should execute agent via AI Engine', async () => {
    const request = {
      agentType: AgentType.ARCHITECT,
      prompt: 'Design a REST API',
      projectId: testProjectId
    };
    
    const result = await agentService.executeAgent(request);
    
    expect(result).toBeDefined();
    expect(result.status).toBe('COMPLETED');
  });
});
```

---

## Summary

These patterns ensure:
- ✅ Consistent use of shared-layer foundation
- ✅ Proper integration with AI Engine, database, and other systems
- ✅ Type safety with TypeScript and runtime validation with Zod
- ✅ Error handling and logging best practices
- ✅ Clean separation of concerns
- ✅ Testable and maintainable code

**Always refer to shared-layer for types, schemas, and utilities rather than redefining them locally.**
