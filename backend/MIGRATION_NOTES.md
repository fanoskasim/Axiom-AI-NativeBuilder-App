# Axiom Database Migration Notes

## Pending Migration: Fix Memory Embedding Dimension and Type

**Date**: 2025-10-22
**Status**: Schema updated, migration SQL documented below

### Changes Made to schema.prisma

1. **Changed embedding dimension**: `vector(1536)` → `vector(768)`
   - Reason: Gemini embedding-001 model produces 768-dimensional vectors, not 1536
   
2. **Renamed field**: `memoryType` → `type`
   - Reason: Consistency with shared-layer MemoryType enum
   
3. **Removed field**: `source`
   - Reason: Not part of Memory contract in shared-layer
   
4. **Added index**: `@@index([type])`
   - Reason: Optimize filtering by memory type

### Migration SQL (To Apply When Database Available)

```sql
-- Drop existing project_memories table if exists
DROP TABLE IF EXISTS project_memories CASCADE;

-- Create project_memories table with correct schema
CREATE TABLE project_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL,
  type VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  embedding vector(768) NOT NULL,  -- Gemini embedding-001 dimension
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT fk_project
    FOREIGN KEY (project_id)
    REFERENCES projects(id)
    ON DELETE CASCADE
);

-- Create indexes
CREATE INDEX idx_project_memories_project_id ON project_memories(project_id);
CREATE INDEX idx_project_memories_type ON project_memories(type);

-- Install pgvector extension if not exists
CREATE EXTENSION IF NOT EXISTS vector;
```

### Verification Steps

After applying migration:

```bash
# 1. Verify table structure
psql $DATABASE_URL -c "\d project_memories"

# 2. Verify vector dimension
psql $DATABASE_URL -c "SELECT column_name, data_type FROM information_schema.columns WHERE table_name = 'project_memories' AND column_name = 'embedding';"

# 3. Verify indexes
psql $DATABASE_URL -c "SELECT indexname FROM pg_indexes WHERE tablename = 'project_memories';"
```

### Prisma Client Status

✅ **Generated**: Prisma client has been regenerated with the updated schema
- Location: `node_modules/@prisma/client`
- Version: 6.18.0
- Generated: 2025-10-22

### Next Steps

When database is available:
1. Run the migration SQL above
2. Verify with verification steps
3. Test memory services with actual database connection
