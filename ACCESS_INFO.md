# 🌐 Axiom System Access Information

## 🚀 Service URLs

### Frontend (Bonny Chat Interface)
**URL**: https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai  
**Port**: 3001  
**Status**: ✅ ONLINE  
**Use For**: Chat with Bonny, trigger builds, monitor APB progress

### Backend API
**URL**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai  
**Port**: 3000  
**Status**: ✅ ONLINE  
**Use For**: API endpoints, WebSocket connection

### AI Engine
**Port**: 3002 (Internal only)  
**Status**: ✅ ONLINE  
**Use For**: APB orchestration, agent coordination

---

## 📊 Service Status

```
┌────┬────────────────────┬──────────┬────────┬───────────┐
│ ID │ Name               │ PID      │ Uptime │ Status    │
├────┼────────────────────┼──────────┼────────┼───────────┤
│ 10 │ axiom-ai-engine    │ 138954   │ 2m     │ ONLINE ✅ │
│ 1  │ axiom-backend      │ 138968   │ 2m     │ ONLINE ✅ │
│ 9  │ axiom-frontend     │ 132295   │ 3h     │ ONLINE ✅ │
└────┴────────────────────┴──────────┴────────┴───────────┘
```

**Last Restart**: 2025-10-29 02:05:06 UTC  
**Reason**: Deployed APB embedding fallback fix

---

## 🎯 Quick Test Checklist

### 1. Access Frontend ✅
```
Open: https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
Expected: Bonny chat interface loads
```

### 2. Test Bonny Response ✅
```
Type in chat: "Hello Bonny"
Expected: Bonny responds with greeting
```

### 3. Test Build Request 🧪
```
Type in chat: "Build a simple calculator"
Expected: 
- "Starting autonomous build" message
- Phase progress updates (1/6, 2/6, etc.)
- ⚠️ May show warnings about embeddings, but BUILD CONTINUES
- Project files created after 5-15 minutes
```

### 4. Check Build Output 📁
```bash
ls -la /home/user/axiom-monorepo/projects/
# Should see new project directory
```

---

## 🔍 Monitoring Commands

### Check All Service Logs:
```bash
cd /home/user/axiom-monorepo
pm2 logs --lines 50
```

### Check Specific Service:
```bash
pm2 logs axiom-backend --nostream --lines 30
pm2 logs axiom-ai-engine --nostream --lines 30
pm2 logs axiom-frontend --nostream --lines 30
```

### Check for Errors:
```bash
pm2 logs --err --nostream --lines 20
```

### Monitor APB Progress:
```bash
pm2 logs axiom-backend --nostream | grep -E "(APB|Phase|Blueprint|Memory)"
```

### Check Memory/Embedding Status:
```bash
pm2 logs axiom-backend --nostream --lines 50 | grep -E "(embedding|Memory stored|429)"
```

**What to Look For**:
- ✅ GOOD: `"Memory stored successfully"` with `"withEmbedding": false` (fallback mode)
- ✅ BEST: `"Memory stored successfully"` with `"withEmbedding": true` (full mode)
- ⚠️ WARNING: `"Embedding API unavailable"` (expected without new API key)
- ❌ BAD: `"APB build failed"` immediately after start

---

## 🛠️ Service Management

### Restart All Services:
```bash
cd /home/user/axiom-monorepo
pm2 restart all
```

### Restart Individual Service:
```bash
pm2 restart axiom-backend
pm2 restart axiom-ai-engine
pm2 restart axiom-frontend
```

### Stop All Services:
```bash
pm2 stop all
```

### Start All Services:
```bash
pm2 start all
```

### View Service Details:
```bash
pm2 describe axiom-backend
pm2 describe axiom-ai-engine
pm2 describe axiom-frontend
```

---

## 📝 Configuration Files

### Environment Variables:

**Backend**: `/home/user/axiom-monorepo/backend/.env`
```bash
cat /home/user/axiom-monorepo/backend/.env | grep GEMINI
# Current: GEMINI_API_KEY=AIzaSyAF4Zg6JDnbAntDBLS_e5W2bUEJiG8_5dU (QUOTA EXHAUSTED)
# TODO: Replace with new key
```

**AI Engine**: `/home/user/axiom-monorepo/ai-engine/.env`
```bash
cat /home/user/axiom-monorepo/ai-engine/.env | grep GEMINI
```

### Process Configuration:

**Backend PM2**: `/home/user/axiom-monorepo/backend/ecosystem.config.cjs`  
**AI Engine PM2**: `/home/user/axiom-monorepo/ai-engine/ecosystem.config.cjs`  
**Frontend PM2**: `/home/user/axiom-monorepo/frontend/ecosystem.config.cjs`

---

## 🚨 Current System Status

### ✅ What's Working:
- All 3 services running and healthy
- Frontend accessible via public URL
- Backend API responding
- APB can start builds
- Graceful embedding fallback active

### ⚠️ Known Limitations:
- **Gemini API Quota**: EXHAUSTED (limit: 0)
- **Embedding Service**: Using fallback mode (zero-vectors)
- **Memory Retrieval**: Recency-based only (no semantic search)
- **Agent Intelligence**: Reduced (no semantic context)

### ❌ What's Not Working (Until API Key Fixed):
- Vector embeddings for memory storage
- Semantic similarity search
- Optimal agent context retrieval

### 🎯 Priority Action:
**Get new Gemini API key** → See QUICK_FIX_GUIDE.md for instructions

---

## 📚 Documentation

**Detailed Technical Analysis**:  
`/home/user/axiom-monorepo/BONNY_APB_FIX_SUMMARY.md`

**Quick Action Guide**:  
`/home/user/axiom-monorepo/QUICK_FIX_GUIDE.md`

**This File**:  
`/home/user/axiom-monorepo/ACCESS_INFO.md`

---

## 🎉 Success Indicators

### Build is Working When:
1. ✅ User types "Build X" in Bonny chat
2. ✅ Bonny responds: "Starting autonomous build"
3. ✅ Progress updates appear: "Phase 1/6", "Phase 2/6", etc.
4. ✅ Logs show: "APB build started successfully"
5. ✅ No immediate "APB build failed" error
6. ✅ Project directory created in `/projects/`
7. ✅ Files generated (package.json, source code, README)

### System is Healthy When:
1. ✅ All 3 PM2 services show "online"
2. ✅ Frontend URL loads Bonny interface
3. ✅ Backend logs show "Axiom Backend Server started successfully"
4. ✅ No repeated error patterns in logs
5. ✅ Memory can be stored (even with warnings)

---

## 🆘 Emergency Contacts

**Issue**: Service won't start  
**Check**: `pm2 logs <service-name> --err --nostream`

**Issue**: Frontend won't load  
**Check**: Browser console, network tab for errors

**Issue**: Builds still fail  
**Check**: Backend logs for actual error message

**Issue**: Out of memory  
**Check**: `pm2 monit` for resource usage

---

**Last Updated**: 2025-10-29 02:07:00 UTC  
**System**: Axiom Monorepo v1.0.0  
**Environment**: Development (Sandbox)  
**Health**: OPERATIONAL ✅ (with limitations)
