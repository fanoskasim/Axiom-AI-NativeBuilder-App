# 🚀 TEST BONNY RIGHT NOW

## ⚡ 30-Second Quick Test

### Step 1: Open Bonny (10 seconds)
```
URL: https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```
Click → Should see Bonny chat interface

### Step 2: Request Build (5 seconds)
Type in chat:
```
Build a simple calculator
```
Press Enter

### Step 3: Watch Progress (15 seconds)
You should see:
```
✅ "Starting autonomous build"
✅ "Phase 1/6: Blueprint"
✅ "Phase 2/6: Scaffolding"
... (continues)
```

---

## ✅ Success = You See This

1. ✅ Bonny responds immediately
2. ✅ Progress messages appear
3. ✅ Phase numbers update (1/6 → 2/6 → 3/6...)
4. ✅ No "build failed" error
5. ✅ Files created in `/projects/` directory

---

## ❌ Failure = You See This

1. ❌ "Starting autonomous build" → then nothing
2. ❌ Immediate "build failed" error
3. ❌ No progress updates
4. ❌ No files created

**If This Happens**:
```bash
# Check logs
pm2 logs axiom-backend --nostream --lines 20

# Look for actual error message
# Then contact support with log details
```

---

## 🔍 Monitor Real-Time (Optional)

### Open Terminal:
```bash
# Watch backend logs live
cd /home/user/axiom-monorepo
pm2 logs axiom-backend --lines 30
```

### What to Look For:
```
✅ GOOD: "APB build started successfully"
✅ GOOD: "Phase 1/6: Blueprint"
✅ GOOD: "Memory stored successfully"
⚠️ OK: "Embedding API unavailable" (expected without new API key)
❌ BAD: "APB build failed" (shouldn't happen with fix)
```

---

## 📁 Check Output (After 5-15 min)

### Build Location:
```bash
ls -la /home/user/axiom-monorepo/projects/
```

### Should See:
```
calculator-<timestamp>/
  ├── index.html
  ├── styles.css
  ├── script.js
  ├── README.md
  └── package.json (maybe)
```

---

## 🆘 Quick Troubleshooting

### Nothing Happens?
```bash
# Check services running
pm2 list
# All should show "online"

# Restart if needed
pm2 restart all
```

### Errors Appear?
```bash
# Check error logs
pm2 logs axiom-backend --err --nostream --lines 10

# Look for:
# - "quota" → Need new Gemini API key (see QUICK_FIX_GUIDE.md)
# - "database" → Database connection issue
# - "websocket" → Connection problem
```

### Frontend Won't Load?
```bash
# Check frontend status
pm2 describe axiom-frontend

# Restart frontend
pm2 restart axiom-frontend

# Check frontend logs
pm2 logs axiom-frontend --nostream
```

---

## ⏱️ Expected Timeline

### Simple Projects (Calculator, Todo List):
- Blueprint: 1-2 minutes
- Scaffolding: 30 seconds
- Implementation: 3-5 minutes
- Quality: 1-2 minutes
- Deployment: 1 minute
- Completion: 30 seconds
**Total**: 5-10 minutes

### Complex Projects (Dashboard, Portfolio):
- Blueprint: 2-3 minutes
- Scaffolding: 1 minute
- Implementation: 5-10 minutes
- Quality: 2-3 minutes
- Deployment: 1-2 minutes
- Completion: 1 minute
**Total**: 10-20 minutes

---

## 🎯 Example Test Prompts

### Easy Tests (2-5 min builds):
```
Build a simple calculator
Create a todo list app
Make a color picker
Generate a random quote generator
```

### Medium Tests (5-10 min builds):
```
Build a weather dashboard
Create a portfolio website
Make a blog with 3 pages
Generate a task manager
```

### Advanced Tests (10-20 min builds):
```
Build a full-stack blog with comments
Create a dashboard with charts
Make an e-commerce product page
Generate a multi-page portfolio
```

---

## 💡 Pro Tips

### Test Incrementally:
1. Start with simple calculator
2. If that works, try todo list
3. Then test portfolio website
4. Gradually increase complexity

### Watch Logs Live:
```bash
# Terminal 1: Backend logs
pm2 logs axiom-backend

# Terminal 2: AI Engine logs
pm2 logs axiom-ai-engine
```

### Compare Before/After:
```bash
# Before build
ls /home/user/axiom-monorepo/projects/

# Request build in Bonny

# After build (wait 5-15 min)
ls /home/user/axiom-monorepo/projects/
# Should see new directory
```

---

## ✅ Validation Checklist

- [ ] Frontend URL loads successfully
- [ ] Bonny responds to "Hello"
- [ ] Build request doesn't crash immediately
- [ ] Progress messages appear in UI
- [ ] Phase numbers increment (1/6 → 2/6 → 3/6...)
- [ ] No "APB build failed" error
- [ ] Project directory created
- [ ] Files exist in project directory
- [ ] README.md has project description

**All Checked?** ✅ System working correctly!

---

## 🚨 If Test FAILS

### Priority 1: Read Logs
```bash
pm2 logs axiom-backend --nostream --lines 30 | grep -E "error|Error|ERROR"
```

### Priority 2: Check Services
```bash
pm2 list
# Ensure all show "online"
```

### Priority 3: Restart Services
```bash
pm2 restart all
# Wait 30 seconds, try build again
```

### Priority 4: Contact Support
Share this info:
1. What you typed in Bonny
2. What you saw (or didn't see)
3. Output of: `pm2 logs axiom-backend --nostream --lines 50`
4. Output of: `pm2 list`

---

## 🎉 Success Actions

### Once Test Passes:

1. **Get New API Key** (5 min)
   - Restores full semantic capabilities
   - See: QUICK_FIX_GUIDE.md

2. **Test More Builds** (15 min)
   - Try different project types
   - Verify consistency

3. **Fix Intent Detection** (optional, 15 min)
   - Better project type recognition
   - See: QUICK_FIX_GUIDE.md section 3

4. **Deploy to Production** (when ready)
   - System proven stable
   - Full documentation available

---

## 📚 More Information

**Quick 5-min fix**: QUICK_FIX_GUIDE.md  
**Technical details**: BONNY_APB_FIX_SUMMARY.md  
**Access info**: ACCESS_INFO.md  
**What was done**: WORK_COMPLETED.md

---

**Ready?** Open Bonny now and type: "Build a simple calculator"

**URL**: https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai

---

**Last Updated**: 2025-10-29  
**Test Duration**: 30 seconds  
**Expected Result**: ✅ Build starts and progresses  
**If Fails**: Check logs, restart services, contact support
