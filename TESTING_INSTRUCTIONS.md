# Axiom Testing Instructions - Foreign Key Fix Verification

## ✅ Pre-Test Verification Complete

### Database Tests Passed:
1. ✅ **System user created successfully** (id: `system-user`)
2. ✅ **Project creation works** with system user (no foreign key violation)

## 🧪 Live Testing Instructions

### Step 1: Access Axiom Studio
Open your browser to:
```
https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

### Step 2: Test Build Requests

Try these three test cases:

#### Test Case 1: Simple Interactive App
```
Make me a red button that plays music when clicked
```

**Expected Results:**
- Chat interface should show AI understanding the request
- Should NOT show generic clarification questions
- Should trigger APB build automatically
- Backend logs should show: `✅ System user verified/created`
- Backend logs should show: `✅ Project created in database`
- APB should start generating files
- Live Preview should display the project

#### Test Case 2: Performance-Focused Static Site
```
Build a blog that works without JavaScript and loads in under 2 seconds
```

**Expected Results:**
- AI should detect "build" intent
- Should suggest HTML/CSS static approach (no JS requirement)
- APB should generate appropriate files
- Project should appear in Live Preview

#### Test Case 3: Business Application
```
Build something for my small business that helps customers book appointments
```

**Expected Results:**
- AI should intelligently infer: appointment booking system
- Should NOT ask endless clarification questions
- Should auto-build with reasonable assumptions
- APB should generate a functional booking interface

### Step 3: Monitor Backend Logs

Open a terminal and run:
```bash
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend --lines 100
```

**Look for these success indicators:**
```
[WebSocket] AI chat request: ...
[WebSocket] 🤖 AI analyzing intent: "..."
[WebSocket] 🧠 AI Intent Analysis: { type: 'build', confidence: 0.9, ... }
[WebSocket] ✅ Context clear! Auto-triggering APB for: ...
[WebSocket] ✅ System user verified/created: system-user
[WebSocket] ✅ Project created in database: proj-...
[APB Orchestrator] 🚀 Starting Autonomous Project Build
[APB Orchestrator] Phase: BLUEPRINT
[APB Orchestrator] Phase: SCAFFOLDING
[APB Orchestrator] Phase: IMPLEMENTATION
```

**Error indicators to watch for (should NOT appear):**
```
❌ Foreign key constraint violated on the constraint: projects_user_id_fkey
❌ Failed to create project in database
❌ Failed to initialize system user
```

### Step 4: Verify Files Were Generated

After a build completes, check if files exist:
```bash
# List all project directories created
ls -la /home/user/axiom-monorepo/projects/

# Check a specific project's files (replace PROJECT_ID)
ls -la /home/user/axiom-monorepo/projects/proj-*/
```

### Step 5: Check Live Preview

In Axiom Studio:
1. Look at the "Live Preview" panel on the right
2. You should see your project listed
3. Click on the project to view it
4. The generated files should be displayed

## 🐛 Troubleshooting

### If Build Still Fails:

#### Problem: "Failed to create project"
**Check:**
```bash
# Verify system user exists
cd /home/user/axiom-monorepo/backend
npx ts-node -e "
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
prisma.user.findUnique({ where: { id: 'system-user' } })
  .then(u => console.log(u ? '✅ System user exists' : '❌ System user missing'))
  .finally(() => prisma.\$disconnect());
"
```

#### Problem: APB Doesn't Start
**Check:**
```bash
# Verify APB service is initialized
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend --nostream | grep -i "apb"
```

#### Problem: AI Returns Generic Responses
**Check:**
```bash
# Verify Gemini API key is configured
cd /home/user/axiom-monorepo/backend && grep GOOGLE_API_KEY .env
```

If missing, add to `/home/user/axiom-monorepo/backend/.env`:
```
GOOGLE_API_KEY=your-gemini-api-key-here
```

#### Problem: Database Connection Error
**Check:**
```bash
# Verify PostgreSQL is running
pg_isready

# Check database connection in logs
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend --nostream | grep -i database
```

## 📊 Success Criteria

- [x] Backend starts without errors
- [x] System user created in database
- [x] Test project creation succeeds
- [ ] **USER TEST:** Simple build request generates files
- [ ] **USER TEST:** Projects appear in Live Preview
- [ ] **USER TEST:** No foreign key constraint errors
- [ ] **USER TEST:** AI understands vague requests intelligently

## 🎯 What Changed?

### Issue Timeline:
1. ❌ **Original Issue:** AI couldn't understand any requests → "mindless" responses
2. ✅ **Fix 1:** Added `chat()` method to AIGateway → AI analysis works
3. ✅ **Fix 2:** Fixed APB trigger mechanism → APB starts when needed
4. ✅ **Fix 3:** Added project creation before APB → Database records created
5. ✅ **Fix 4:** Added system user creation → Foreign key constraint satisfied

### Files Modified:
- `/home/user/axiom-monorepo/backend/src/services/aiGateway.ts`
- `/home/user/axiom-monorepo/backend/src/services/aiIntentAnalyzer.ts`
- `/home/user/axiom-monorepo/backend/src/services/websocket/WebSocketServer.ts`

### Key Code Changes:
```typescript
// 1. Default user is now 'system-user' instead of 'anonymous'
const userId = data.userId || 'system-user';

// 2. System user is created/verified before project creation
await prisma.user.upsert({
  where: { id: 'system-user' },
  update: {},
  create: {
    id: 'system-user',
    email: 'system@axiom.local',
    username: 'system',
    passwordHash: 'N/A',
    firstName: 'System',
    lastName: 'User',
    role: 'system',
    emailVerified: true,
  },
});

// 3. Projects reference system user ID
await prisma.project.create({
  data: {
    id: projectId,
    userId: systemUserId, // ← References existing user
    // ... other fields
  },
});
```

## 📞 Next Steps After Testing

If tests pass:
- ✅ Mark foreign key issue as resolved
- ✅ Update project documentation
- ✅ Consider implementing real user authentication

If tests fail:
- Check backend logs for specific error messages
- Verify all services are running (PostgreSQL, Redis, Backend)
- Review Gemini API key configuration
- Check network connectivity between frontend and backend

## 🔗 Useful Commands

```bash
# Restart backend
cd /home/user/axiom-monorepo/backend && pm2 restart axiom-backend

# View logs
cd /home/user/axiom-monorepo/backend && pm2 logs axiom-backend

# Check all PM2 services
pm2 list

# Test database connection
cd /home/user/axiom-monorepo/backend && npx prisma db push

# Clear PM2 logs
pm2 flush
```

---

**Good luck with testing!** 🚀

If you encounter any issues, the backend logs will provide detailed information about what went wrong.
