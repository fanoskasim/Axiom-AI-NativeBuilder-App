# Axiom Studio - Frontend Access URLs

## 🌐 Public Access URL

**Frontend Application:**
- **Public URL:** https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
- **Local URL:** http://localhost:3000
- **Status:** ✅ ONLINE
- **Mode:** 🎭 DEMO MODE (No authentication required)

## 📦 Server Configuration

**Web Server:**
- **Tool:** `serve` (static file server)
- **Process Manager:** PM2
- **Process Name:** `axiom-frontend`
- **Port:** 3000
- **Bind Address:** 0.0.0.0 (accessible from outside sandbox)

**Served Files:**
- **Build Directory:** `/home/user/axiom-monorepo/frontend/dist/`
- **Entry Point:** `index.html` (849 B)
- **JavaScript Bundle:** `assets/index-CdiO755I.js` (887 KB, 253 KB gzip)
- **CSS Bundle:** `assets/index-C9v_CTOp.css` (68 KB, 11 KB gzip)

## 🎯 Phase 4D Features Included

The frontend includes all Phase 4D real-time collaboration features:

### ✅ Operational Transform (OT) Algorithm
- 15+ transformation cases for INSERT/DELETE operations
- Position-based conflict resolution
- Tested with 31 comprehensive unit tests

### ✅ OT Client Integration
- Exponential backoff retry logic (max 5 retries)
- Document-level version tracking
- Automatic sync on reconnection
- WebSocket-based real-time synchronization (Socket.io)

### ✅ Collaborative Features
- **Cursor Sharing:** Real-time cursor position updates (100ms throttle)
- **Selection Sharing:** Visual indicators for other users' selections
- **Follow Mode:** Auto-scroll to follow another user's cursor
- **Presence Indicators:** Show active users in the document
- **Conflict-Free Editing:** OT ensures consistent state across all clients

### ✅ Monaco Editor Integration
- Full OT client initialization in FileEditorArea component
- Operation capture and application
- Remote operation handling
- Local change detection and broadcasting

## 🔄 PM2 Management Commands

```bash
# Check server status
pm2 list

# View logs (non-blocking)
pm2 logs axiom-frontend --nostream

# Restart server
pm2 restart axiom-frontend

# Stop server
pm2 stop axiom-frontend

# Remove from PM2
pm2 delete axiom-frontend
```

## 🧪 Testing the Frontend

### Basic Connectivity Test
```bash
curl -I http://localhost:3000
# Should return: HTTP/1.1 200 OK
```

### Content Verification
```bash
curl -s http://localhost:3000 | grep "Axiom"
# Should show: <title>Axiom - Autonomous Application Builder</title>
```

### Asset Loading
```bash
curl -I http://localhost:3000/assets/index-CdiO755I.js
# Should return: HTTP/1.1 200 OK with application/javascript
```

## 📝 Important Notes

### Demo Mode Enabled
- **Authentication disabled** - Studio is directly accessible without login
- **Frontend-only mode** - Backend features will not work without API server
- **UI Testing** - Perfect for exploring the interface and Phase 4D real-time collaboration UI

### Backend Integration
- **Frontend is currently standalone** - serving only static files
- For full functionality (authentication, file operations, real-time collaboration), you need to:
  1. Configure backend API endpoint in frontend `.env` file
  2. Start backend server (Express + Socket.io)
  3. Start AI Engine (Node.js + Bull + Redis)
  4. Configure PostgreSQL database
  5. Set up Redis server

### Production Deployment
- Current setup is for **development/testing only**
- For production, consider:
  - Nginx reverse proxy
  - SSL/TLS certificates
  - Database migrations
  - Environment variable configuration
  - Monitoring and logging setup

### Sandbox Lifetime
- **GetServiceUrl extends sandbox lifetime to 1 hour**
- Frontend will remain accessible as long as PM2 process is running
- After 1 hour of inactivity, sandbox may be terminated

## 🚀 Next Steps

To enable full application functionality:

1. **Start Backend Services:**
   ```bash
   cd /home/user/axiom-monorepo/backend
   npm run dev
   ```

2. **Start AI Engine:**
   ```bash
   cd /home/user/axiom-monorepo/ai-engine
   npm run dev
   ```

3. **Configure Database:**
   - Set up PostgreSQL
   - Run Prisma migrations: `npx prisma migrate deploy`
   - Seed initial data if needed

4. **Configure Environment Variables:**
   - Create `.env` files in each package
   - Set database URLs, API keys, JWT secrets, etc.

5. **Test Real-Time Collaboration:**
   - Open frontend in multiple browser windows
   - Create/open a project
   - Test simultaneous editing in Monaco Editor
   - Verify cursor sharing and follow mode

---

**Last Updated:** 2025-10-26 02:20 UTC
**Status:** ✅ Frontend Accessible and All Routes Working (SPA Mode Enabled)
