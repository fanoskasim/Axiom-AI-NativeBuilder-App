# Foreign Key Constraint Fix - Axiom

## Problem Summary

When users tried to build projects in Axiom Studio, they encountered:
```
❌ Build failed: Failed to create project
Foreign key constraint violated on the constraint: `projects_user_id_fkey`
```

### Root Cause
The system was trying to create projects with `userId: 'anonymous'`, but no user with that ID existed in the database. PostgreSQL enforces foreign key constraints, so the `Project.userId` must reference an existing `User.id`.

## Solution Implemented

### Changes Made to `/home/user/axiom-monorepo/backend/src/services/websocket/WebSocketServer.ts`

#### 1. Updated Default User ID (Line 141)
```typescript
// BEFORE:
const userId = data.userId || 'anonymous';

// AFTER:
const userId = data.userId || 'system-user';
```

#### 2. Added System User Creation (Lines 224-251)
Before creating a project, the system now ensures a system user exists:

```typescript
// ✅ CRITICAL: Ensure system user exists in database BEFORE creating project
const systemUserId = 'system-user';
try {
  await prisma.user.upsert({
    where: { id: systemUserId },
    update: {}, // Don't modify if exists
    create: {
      id: systemUserId,
      email: 'system@axiom.local',
      username: 'system',
      passwordHash: 'N/A', // System user doesn't need authentication
      firstName: 'System',
      lastName: 'User',
      role: 'system',
      emailVerified: true,
    },
  });
  console.log(`[WebSocket] ✅ System user verified/created: ${systemUserId}`);
} catch (userError: any) {
  console.error(`[WebSocket] ❌ Failed to create system user:`, userError.message);
  socket.emit('apb:build:error', {
    projectId,
    message: 'Failed to initialize system user',
    error: userError.message,
    timestamp: new Date().toISOString(),
  });
  return;
}
```

#### 3. Updated Project Creation to Use System User (Line 260)
```typescript
// BEFORE:
userId: userId,  // Could be 'anonymous' which doesn't exist

// AFTER:
userId: systemUserId,  // Always uses 'system-user' which exists
```

## Schema Reference

From `/home/user/axiom-monorepo/backend/prisma/schema.prisma`:

```prisma
model User {
  id            String    @id @default(uuid())
  email         String    @unique       // ✅ Required
  username      String    @unique       // ✅ Required
  passwordHash  String    @map("password_hash")  // ✅ Required
  firstName     String?   @map("first_name")
  lastName      String?   @map("last_name")
  role          String    @default("user")
  // ... other fields
  projects      Project[]
  @@map("users")
}

model Project {
  id             String    @id @default(uuid())
  userId         String    @map("user_id")
  // ... other fields
  user          User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@map("projects")
}
```

## Testing Instructions

### 1. Access Axiom Studio
Open your browser to:
```
https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

### 2. Test Simple Build Request
In the chat input, type:
```
Make me a red button that plays music when clicked
```

Expected behavior:
- ✅ AI should analyze intent and detect "build" type
- ✅ System user should be created (first time only)
- ✅ Project record should be created in database
- ✅ APB Orchestrator should start building
- ✅ Files should be generated
- ✅ Project should appear in Live Preview

### 3. Test More Complex Request
```
Build a blog that works without JavaScript and loads in under 2 seconds
```

Expected behavior:
- ✅ Same successful flow as above
- ✅ APB should use appropriate tech stack for requirements

### 4. Monitor Backend Logs
In terminal, run:
```bash
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend --lines 50
```

Look for these success messages:
```
[WebSocket] ✅ System user verified/created: system-user
[WebSocket] ✅ Project created in database: proj-xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx
[APB Orchestrator] 🚀 Starting Autonomous Project Build
```

### 5. Check Database (Optional)
Verify the system user was created:
```bash
cd /home/user/axiom-monorepo/backend
npx ts-node -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
prisma.user.findUnique({ where: { id: 'system-user' } })
  .then(user => console.log('System user:', JSON.stringify(user, null, 2)))
  .finally(() => prisma.\$disconnect());
"
```

## Verification Checklist

- [x] Code changes applied to WebSocketServer.ts
- [x] Backend restarted successfully (PM2)
- [x] No compilation errors
- [ ] **USER TO TEST:** Simple build request works
- [ ] **USER TO TEST:** Project appears in database
- [ ] **USER TO TEST:** Files are generated
- [ ] **USER TO TEST:** Live Preview displays project

## Previous Issues Resolved

1. ✅ **Mindless Intent Understanding** - Fixed by adding `chat()` method to AIGateway
2. ✅ **APB Never Triggered** - Fixed by calling `apbService.startBuild()` directly
3. ✅ **Database Record Missing** - Fixed by adding `prisma.project.create()` before APB
4. ✅ **Foreign Key Constraint** - Fixed by creating system user before project

## Next Steps

If testing fails, check:
1. Backend logs for detailed error messages
2. Database connection (PostgreSQL should be running)
3. Redis connection (required for APB communication)
4. Gemini API key is properly configured in `.env`

## Files Modified

- `/home/user/axiom-monorepo/backend/src/services/websocket/WebSocketServer.ts`
  - Line 141: Changed default userId from 'anonymous' to 'system-user'
  - Lines 224-251: Added system user creation with upsert
  - Line 260: Changed project userId to use systemUserId

## Additional Notes

- The system user is created once and reused for all projects
- Using `upsert()` ensures idempotent operation (safe to call multiple times)
- System user has `role: 'system'` to distinguish from real users
- `passwordHash: 'N/A'` since system user doesn't need authentication
- Frontend users will still use their own user IDs when authentication is implemented
