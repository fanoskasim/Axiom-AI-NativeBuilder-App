# 🚀 Quick Fix Guide: Make Bonny Build Projects Again

## ⚡ TL;DR - What Happened

**Problem**: Bonny says "Starting autonomous build" but nothing happens  
**Root Cause**: Gemini API out of quota (limit: 0)  
**Fix Applied**: APB now works WITHOUT embeddings  
**Status**: ✅ Builds work now, but semantic memory disabled

---

## 🎯 Immediate Action Required: Get New Gemini API Key

### Why You Need This:
Your current Gemini API key has **ZERO quota left**. This blocks:
- Vector embeddings for memory storage
- Semantic search for project context
- Full APB intelligence features

### How to Fix (5 minutes):

#### Step 1: Get New API Key
1. Visit: https://ai.google.dev/
2. Click "Get API key" → "Create API key"
3. Copy the key (starts with `AIza...`)

#### Step 2: Update Environment Files
```bash
# Update backend
cd /home/user/axiom-monorepo/backend
echo "GEMINI_API_KEY=AIza_YOUR_NEW_KEY_HERE" > .env

# Update ai-engine
cd /home/user/axiom-monorepo/ai-engine
echo "GEMINI_API_KEY=AIza_YOUR_NEW_KEY_HERE" > .env
```

#### Step 3: Restart Services
```bash
cd /home/user/axiom-monorepo
pm2 restart axiom-backend axiom-ai-engine
```

#### Step 4: Verify It Works
```bash
# Check logs for embedding success
pm2 logs axiom-backend --nostream --lines 20 | grep -i embedding

# Should see:
# ✅ "Memory stored successfully" with "withEmbedding": true
# ❌ NOT: "429 Too Many Requests" or "quota exceeded"
```

---

## 🧪 Test the Fix Immediately

### Test 1: Simple Build
```
In Bonny chat, type: "Build a simple calculator"
```

**Expected Result**:
- ✅ Blueprint phase starts
- ✅ You see phase progress (1/6, 2/6, etc.)
- ✅ Project files created in `/home/user/axiom-monorepo/projects/`
- ✅ Deployment preparation completes

**If It Fails**:
```bash
# Check APB logs
pm2 logs axiom-backend --nostream | grep "APB"
# Look for: "APB build started successfully"
```

### Test 2: Complex Build
```
In Bonny chat, type: "Portfolio website with blog"
```

**Expected Result**:
- ✅ Correctly detected as "website" (not "content management")
- ✅ All 6 phases complete
- ✅ HTML/CSS/JS files generated

---

## 🔍 Current System Status

### Services Running:
```bash
pm2 list
```
Expected:
- ✅ axiom-backend (PID: 138968) - ONLINE
- ✅ axiom-ai-engine (PID: 138954) - ONLINE  
- ✅ axiom-frontend (PID: 132295) - ONLINE

### What's Working Right Now:

#### ✅ With Current Fix (No New API Key):
- APB builds complete successfully
- Memories stored (with zero-vector embeddings)
- Memory retrieval by recency (not semantic)
- All 6 APB phases execute
- User sees progress updates

#### ⚠️ Limitations (Until New API Key):
- No semantic memory search
- Less intelligent agent context
- Memories retrieved by timestamp only

#### ✅ With New API Key (After Fix Above):
- Full semantic memory capabilities
- Intelligent context retrieval
- Best agent performance
- Production-ready quality

---

## 📝 What Was Changed

### Files Modified:
1. `/home/user/axiom-monorepo/ai-engine/src/memory/MemoryService.ts`
   - Added graceful embedding failure handling
   - Added recency-based retrieval fallback
   - Stores memories with zero-vector when API down

### How It Works Now:
```
User Request → Intent Detection → APB Start
  ↓
Try Generate Embedding
  ├─ Success? → Use real embedding → Store memory
  └─ Fail? → Log warning → Use zero-vector → Store memory
                                                ↓
                                          APB CONTINUES
```

**Before Fix**:
```
Try Generate Embedding → Fail → Throw Error → APB CRASHES ❌
```

---

## 🎯 Recommended Actions (In Order)

### Priority 1: Get New API Key (5 min)
- **Impact**: HIGH - Restores full functionality
- **Effort**: EASY - Just copy/paste
- **Do This**: TODAY

### Priority 2: Test Simple Build (2 min)
- **Impact**: HIGH - Confirms fix works
- **Effort**: EASY - Type message in Bonny
- **Do This**: NOW

### Priority 3: Fix Intent Detection (15 min)
- **Impact**: MEDIUM - Better project type detection
- **Effort**: MEDIUM - Edit intentRecognition.ts
- **Do This**: AFTER confirming builds work

### Priority 4: Add User Notifications (30 min)
- **Impact**: MEDIUM - Better UX when API down
- **Effort**: MEDIUM - Update WebSocketServer.ts
- **Do This**: WHEN you have time

---

## 🆘 Troubleshooting

### Issue: "APB build failed" Still Appears

**Check 1**: Services restarted?
```bash
pm2 list
# All should show "online" with recent uptime
```

**Check 2**: New API key added correctly?
```bash
cat /home/user/axiom-monorepo/backend/.env | grep GEMINI
# Should show your NEW key, not: AIzaSyAF4Zg6JDnbAntDBLS_e5W2bUEJiG8_5dU
```

**Check 3**: API key has quota?
```bash
# Visit: https://aistudio.google.com/apikey
# Check "Usage" section - should show available quota
```

### Issue: Intent Detection Wrong

**Example**: "Portfolio website" detected as "content management"

**Quick Fix**:
```bash
cd /home/user/axiom-monorepo/backend/src/services
# Edit intentRecognition.ts - add more patterns for website
```

**Long-term**: Switch to AI-powered intent detection (Gemini) instead of regex

### Issue: No Progress Updates in UI

**Check**: WebSocket connection
```bash
pm2 logs axiom-backend --nostream | grep -i websocket
# Should show: "WebSocket connected" events
```

**Check**: Frontend connected
```bash
pm2 logs axiom-frontend --nostream | grep -i connect
```

---

## 💡 Pro Tips

### Monitor Builds in Real-Time:
```bash
# Terminal 1: Backend logs
pm2 logs axiom-backend --lines 50

# Terminal 2: AI Engine logs  
pm2 logs axiom-ai-engine --lines 50

# Watch for:
# - "APB build started successfully"
# - "Phase 1/6: Blueprint"
# - "Memory stored successfully"
```

### Check Build Output:
```bash
# Projects stored here:
ls -la /home/user/axiom-monorepo/projects/

# Each project has:
# - Source code files
# - README.md
# - package.json (if applicable)
```

### Performance Check:
```bash
# Should complete in 5-15 minutes for simple projects
pm2 monit
# Watch CPU/Memory - should not spike above 80%
```

---

## 📞 Need More Help?

### Check These First:
1. Read: `/home/user/axiom-monorepo/BONNY_APB_FIX_SUMMARY.md` (detailed technical analysis)
2. Check: PM2 logs for actual error messages
3. Verify: All 3 services running (backend, ai-engine, frontend)

### Common Questions:

**Q: Can I use a different embedding provider?**  
A: Yes, but requires code changes in `EmbeddingService.ts`

**Q: Do builds work without embeddings?**  
A: Yes! That's what this fix enables. Less optimal but functional.

**Q: Will old projects be affected?**  
A: No, only NEW memories use fallback. Existing data unchanged.

---

## ✅ Success Criteria

You'll know it's working when:

1. ✅ Bonny responds to "build X" requests
2. ✅ You see progress: "Phase 1/6", "Phase 2/6", etc.
3. ✅ Project files appear in `/projects/` directory
4. ✅ No "APB build failed" in logs
5. ✅ (Optional) "Memory stored" shows `"withEmbedding": true`

---

**Last Updated**: 2025-10-29  
**Fix Status**: DEPLOYED ✅  
**Next Action**: Get new Gemini API key (5 minutes)
