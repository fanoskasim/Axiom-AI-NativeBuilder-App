# Axiom Service Configuration - Port 3000 Default

## ✅ Service Architecture

### Port Mapping
- **Frontend (React App)**: Port 3000 (DEFAULT)
- **Backend (Express API)**: Port 3001
- **AI Engine (Agents)**: Port 3002

### Why Port 3000 is Default
Port 3000 is the standard default port for web applications and is what users expect. The frontend is now accessible at the root port making it the primary entry point to the Axiom platform.

## 🌐 Public URLs

### Primary Access Point
**Frontend Homepage (DEFAULT):**
```
https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

### Supporting Services
**Backend API:**
```
https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

**AI Engine:**
```
https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

## 📁 Configuration Files

### Frontend Configuration

**File**: `/home/user/axiom-monorepo/frontend/vite.config.ts`
```typescript
server: {
  port: 3000,  // Frontend on default port
  host: '0.0.0.0',
  strictPort: true,
  // ... other config
}
```

**File**: `/home/user/axiom-monorepo/frontend/.env`
```bash
# Backend API URL
VITE_API_URL=https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api

# AI Engine URL
VITE_AI_ENGINE_URL=https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api

# WebSocket URL
VITE_WS_URL=wss://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

**File**: `/home/user/axiom-monorepo/frontend/ecosystem.config.cjs`
```javascript
module.exports = {
  apps: [{
    name: 'axiom-frontend',
    script: 'npm',
    args: 'run dev',
    env: { PORT: 3000 }
  }]
}
```

### Backend Configuration

**File**: `/home/user/axiom-monorepo/backend/server-minimal.js`
```javascript
const PORT = process.env.PORT || 3001;  // Backend on 3001
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:3002';
```

**File**: `/home/user/axiom-monorepo/backend/ecosystem.config.cjs`
```javascript
module.exports = {
  apps: [{
    name: 'axiom-backend',
    script: 'server-minimal.js',
    env: { 
      PORT: 3001,
      AI_ENGINE_URL: 'http://localhost:3002'
    }
  }]
}
```

### AI Engine Configuration

**File**: `/home/user/axiom-monorepo/ai-engine/ecosystem.config.cjs`
```javascript
module.exports = {
  apps: [{
    name: 'axiom-ai-engine',
    script: 'server-minimal.js',
    env: { PORT: 3002 }
  }]
}
```

## 🚀 Starting Services

### Using PM2 (Recommended)

Start all services in order:
```bash
# 1. Start AI Engine (no dependencies)
cd /home/user/axiom-monorepo/ai-engine && pm2 start ecosystem.config.cjs

# 2. Start Backend (depends on AI Engine)
cd /home/user/axiom-monorepo/backend && pm2 start ecosystem.config.cjs

# 3. Start Frontend (depends on Backend)
cd /home/user/axiom-monorepo/frontend && pm2 start ecosystem.config.cjs
```

### Start All at Once
```bash
cd /home/user/axiom-monorepo
pm2 start ai-engine/ecosystem.config.cjs
pm2 start backend/ecosystem.config.cjs
pm2 start frontend/ecosystem.config.cjs
```

### PM2 Management
```bash
# List all services
pm2 list

# Check logs
pm2 logs axiom-frontend --nostream
pm2 logs axiom-backend --nostream
pm2 logs axiom-ai-engine --nostream

# Restart a service
pm2 restart axiom-frontend

# Stop all services
pm2 stop all

# Delete all services
pm2 delete all
```

## 🔍 Testing Services

### Quick Test
```bash
# Frontend
curl http://localhost:3000

# Backend
curl http://localhost:3001 | jq

# AI Engine
curl http://localhost:3002 | jq
```

### Detailed Test
```bash
# Test Backend Login
curl -X POST http://localhost:3001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@test.com","password":"test"}' | jq

# Test Backend Profile
curl http://localhost:3001/api/profile | jq

# Test AI Engine Agents
curl -X POST http://localhost:3002/api/agents/execute \
  -H "Content-Type: application/json" \
  -d '{"agentType":"strategist","prompt":"test"}' | jq
```

## 📊 Service Status

Current Status:
```
✅ axiom-frontend    (Port 3000) - Online
✅ axiom-backend     (Port 3001) - Online  
✅ axiom-ai-engine   (Port 3002) - Online
```

## 🔄 Service Communication Flow

```
User Browser
    ↓
Frontend (Port 3000)
    ↓
Backend API (Port 3001)
    ↓
AI Engine (Port 3002)
```

### API Call Example

1. **User Action**: User clicks "Start Building" on homepage
2. **Frontend**: Sends request to `https://3001-.../api/agents/execute`
3. **Backend**: Proxies request to AI Engine at `http://localhost:3002/api/agents/execute`
4. **AI Engine**: Processes request, returns AI response
5. **Backend**: Forwards response to Frontend
6. **Frontend**: Displays result to user

## 🛠️ Troubleshooting

### Port Already in Use
```bash
# Check what's using the port
lsof -i :3000

# Kill process using the port
fuser -k 3000/tcp

# Restart service
pm2 restart axiom-frontend
```

### Service Not Starting
```bash
# Check logs
pm2 logs axiom-frontend --lines 50

# Check error logs
pm2 logs axiom-frontend --err

# Clear cache and restart
cd /home/user/axiom-monorepo/frontend
rm -rf node_modules/.vite
pm2 restart axiom-frontend
```

### Frontend Shows Black Screen
1. Check browser console for errors
2. Verify .env file has correct API URLs
3. Ensure backend is running and accessible
4. Clear browser cache and reload

## 📝 Environment Variables

### Frontend (.env)
```bash
VITE_API_URL=https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api
VITE_AI_ENGINE_URL=https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api
VITE_WS_URL=wss://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
VITE_NODE_ENV=development
```

### Backend (Environment)
```bash
PORT=3001
AI_ENGINE_URL=http://localhost:3002
NODE_ENV=development
```

### AI Engine (Environment)
```bash
PORT=3002
NODE_ENV=development
```

## 🎯 Key Points

1. **Port 3000 is DEFAULT** - Frontend is the main entry point
2. **All services managed by PM2** - Easy start/stop/restart
3. **Public URLs use port prefix** - Each service has unique URL
4. **Backend proxies to AI Engine** - Clean separation of concerns
5. **Environment variables configured** - Frontend knows backend URL

## ✨ Result

The Axiom platform is now fully configured with:
- ✅ Frontend as the default service on port 3000
- ✅ All services running and communicating correctly
- ✅ Professional landing page with full navigation
- ✅ Animated prompt input with suggestions
- ✅ Custom logo and branding
- ✅ Sign-in functionality working
- ✅ All services accessible via public URLs
