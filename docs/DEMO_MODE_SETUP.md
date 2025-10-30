# Axiom Studio - Demo Mode Setup

## 🎭 Demo Mode Enabled

**Issue:** Users clicking "Go to Studio" from the homepage were redirected to `/login` because the Studio route was protected by authentication, and no backend server was running.

**Solution:** Temporarily disabled authentication requirement for the Studio route to enable frontend-only exploration and UI testing.

---

## 🔧 Changes Made

### 1. Modified File: `src/App.tsx`

**Before (Lines 84-90):**
```typescript
{/* Studio - Protected route, requires authentication */}
<Route
  path="/studio"
  element={
    isAuthenticated ? <StudioPage /> : <Navigate to="/login" replace />
  }
/>
```

**After:**
```typescript
{/* Studio - Demo mode enabled (no authentication required for frontend-only testing) */}
<Route
  path="/studio"
  element={<StudioPage />}
/>
```

### 2. Modified File: `ecosystem.config.cjs`

**Issue:** The `serve` static file server was not configured for Single Page Application (SPA) routing, causing 404 errors for routes like `/studio`, `/login`, etc.

**Before:**
```javascript
args: 'serve dist -l tcp://0.0.0.0:3000',
```

**After:**
```javascript
args: 'serve dist -p 3000 -s',  // -s flag enables SPA mode
env: {
  NODE_ENV: 'production',
  HOST: '0.0.0.0'
}
```

**Key Changes:**
- Added `-s` flag to enable SPA mode (all routes serve index.html)
- Simplified port configuration with `-p 3000`
- Added `HOST: '0.0.0.0'` environment variable for external access

### 3. Rebuild and Restart
1. ✅ Rebuilt frontend with `npm run build`
2. ✅ Updated PM2 configuration with SPA routing support
3. ✅ Restarted PM2 server: `pm2 restart axiom-frontend`
4. ✅ Verified HTTP 200 responses for all routes
5. ✅ Updated documentation

---

## 🌐 Access URLs

**Frontend Application (Demo Mode):**
- **Public URL:** https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
- **Local URL:** http://localhost:3000

**Navigation Flow:**
1. Homepage (/) → Click "Go to Studio" or navigation links
2. **Direct access to Studio (/studio)** - No login required
3. UI loads with all Phase 4D features visible

---

## ✅ What Works in Demo Mode

### Fully Functional:
- ✅ **Homepage** - Landing page with features, testimonials, pricing
- ✅ **Studio UI** - Complete interface layout and navigation
- ✅ **Monaco Editor** - Code editor with syntax highlighting
- ✅ **Phase 4D UI Components** - All real-time collaboration UI elements
- ✅ **File Tree** - UI structure for project files
- ✅ **Agent Panel** - Visual display of AI agents
- ✅ **Blueprint Panel** - Architecture visualization UI
- ✅ **Chat Interface** - Message input and display area

### Limited Functionality (Requires Backend):
- ❌ **Authentication** - No login/signup (bypassed in demo mode)
- ❌ **Project Creation** - Cannot create/save projects without database
- ❌ **File Operations** - Cannot save/load files without backend API
- ❌ **Real-Time Collaboration** - WebSocket features need Socket.io server
- ❌ **AI Code Generation** - Requires AI Engine and API endpoints
- ❌ **OT Synchronization** - Needs backend to coordinate operations

---

## 🎯 Use Cases for Demo Mode

### ✅ Perfect For:
1. **UI/UX Exploration** - Navigate and explore the interface
2. **Frontend Testing** - Test React components and interactions
3. **Design Review** - Review layout, styling, and responsiveness
4. **Phase 4D UI Showcase** - Demonstrate real-time collaboration interface
5. **Client Demos** - Show the application's look and feel
6. **Development** - Frontend development without backend dependency

### ❌ Not Suitable For:
1. **End-to-End Testing** - Requires full backend integration
2. **Real Collaboration** - Cannot test actual multi-user editing
3. **Production Use** - No data persistence or authentication
4. **API Testing** - Backend endpoints not available

---

## 🔄 Reverting to Protected Mode

To re-enable authentication (when backend is ready):

### 1. Restore Protected Route in `src/App.tsx`:
```typescript
{/* Studio - Protected route, requires authentication */}
<Route
  path="/studio"
  element={
    isAuthenticated ? <StudioPage /> : <Navigate to="/login" replace />
  }
/>
```

### 2. Rebuild and Restart:
```bash
cd /home/user/axiom-monorepo/frontend
npm run build
pm2 restart axiom-frontend
```

### 3. Start Backend Services:
```bash
# Backend (Express + Socket.io)
cd /home/user/axiom-monorepo/backend
npm run dev

# AI Engine (Node.js + Bull + Redis)
cd /home/user/axiom-monorepo/ai-engine
npm run dev
```

### 4. Configure Environment Variables:
Create `.env` files with:
- Database URLs (PostgreSQL)
- Redis connection
- JWT secrets
- API keys

---

## 🚀 Next Steps for Full Functionality

### Option 1: Enable Backend (Full Experience)
1. **Set up PostgreSQL database**
   ```bash
   # Install PostgreSQL
   # Create database: axiom_production
   # Run migrations: npx prisma migrate deploy
   ```

2. **Set up Redis server**
   ```bash
   # Install Redis
   # Start Redis: redis-server
   ```

3. **Configure environment variables**
   ```bash
   # backend/.env
   DATABASE_URL=postgresql://user:pass@localhost:5432/axiom_production
   REDIS_URL=redis://localhost:6379
   JWT_SECRET=your-secret-key
   PORT=4000
   
   # ai-engine/.env
   DATABASE_URL=postgresql://user:pass@localhost:5432/axiom_production
   REDIS_URL=redis://localhost:6379
   OPENAI_API_KEY=your-openai-key
   ```

4. **Start all services**
   ```bash
   # Backend
   cd /home/user/axiom-monorepo/backend
   npm run dev
   
   # AI Engine
   cd /home/user/axiom-monorepo/ai-engine
   npm run dev
   
   # Frontend (already running)
   # Running on port 3000
   ```

5. **Update frontend API configuration**
   ```typescript
   // frontend/src/services/apiClient.ts
   const API_BASE_URL = 'http://localhost:4000/api';
   ```

### Option 2: Continue Frontend-Only Development
- Keep demo mode enabled
- Develop and test UI components
- Mock API responses for testing
- Use static data for development

---

## 📊 Current Status Summary

| Component | Status | Mode | Functionality |
|-----------|--------|------|---------------|
| **Frontend** | ✅ ONLINE | 🎭 DEMO | UI Only |
| **Backend** | ❌ OFFLINE | - | Not Started |
| **AI Engine** | ❌ OFFLINE | - | Not Started |
| **Database** | ❌ NOT CONFIGURED | - | Not Set Up |
| **Redis** | ❌ NOT CONFIGURED | - | Not Set Up |

**Overall Status:** Frontend-only demo mode, suitable for UI exploration and development.

---

## 🎨 Phase 4D Features Included in Frontend

All UI components for Phase 4D real-time collaboration are present:

### ✅ UI Components Ready:
- **Operational Transform Client** - TypeScript implementation (31 unit tests)
- **Monaco Editor Integration** - Code editor with OT hooks
- **Cursor Sharing UI** - Visual indicators for other users' cursors
- **Selection Sharing UI** - Highlight selections from other users
- **Follow Mode UI** - Follow button and auto-scroll interface
- **Presence Indicators** - Show active users in document
- **WebSocket Connection UI** - Connection status indicators

### ⚠️ Requires Backend for Full Functionality:
- WebSocket server (Socket.io) for real-time communication
- Operation broadcast and reception
- User presence tracking
- Document versioning and conflict resolution
- Multi-client synchronization

---

**Last Updated:** 2025-10-26 02:11 UTC  
**Status:** ✅ Demo Mode Active - Studio Accessible Without Authentication  
**Build:** dist/assets/index-BSqo1txV.js (887 KB)
