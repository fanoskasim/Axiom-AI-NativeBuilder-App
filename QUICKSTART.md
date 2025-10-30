# Axiom Quick Start Guide

Get Axiom up and running in 5 minutes!

## Prerequisites

Ensure you have:
- ✅ Node.js >= 18.0.0
- ✅ npm >= 9.0.0  
- ✅ Docker and Docker Compose
- ✅ Google Gemini API Key ([Get one here](https://makersuite.google.com/app/apikey))

## Quick Start (5 Steps)

### Step 1: Install Dependencies (3-5 minutes)

```bash
cd /home/user/axiom-monorepo
npm install
```

### Step 2: Configure Environment

```bash
# Backend configuration
cat > backend/.env << 'EOF'
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/axiom
REDIS_URL=redis://localhost:6379
JWT_SECRET=dev-jwt-secret-change-in-production-32-chars-minimum
JWT_EXPIRY=24h
AI_ENGINE_URL=http://localhost:4000
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
LOG_LEVEL=debug
CORS_ORIGIN=*
EOF

# AI Engine configuration
cat > ai-engine/.env << 'EOF'
NODE_ENV=development
PORT=4000
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/axiom
REDIS_URL=redis://localhost:6379
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
LOG_LEVEL=debug
EOF

# ⚠️ IMPORTANT: Replace YOUR_GEMINI_API_KEY_HERE with your actual key!
```

### Step 3: Start Infrastructure Services

```bash
# Start PostgreSQL and Redis
docker-compose up -d postgres redis

# Wait for services to be ready (about 10-15 seconds)
sleep 15
```

### Step 4: Setup Database

```bash
cd backend

# Generate Prisma client
npx prisma generate

# Run migrations
npx prisma migrate dev --name init

# Go back to root
cd ..
```

### Step 5: Build and Start All Services

```bash
# Build all workspaces
npm run build

# Option A: Run all services with Docker Compose (EASIEST)
docker-compose up

# Option B: Run each service separately (for development)
# Terminal 1:
npm run dev:backend

# Terminal 2:
npm run dev:ai-engine

# Terminal 3:
npm run dev:frontend
```

## Access the Application

Once all services are running:

- 🎨 **Frontend**: http://localhost:5173
- 🔌 **Backend API**: http://localhost:3000/api
- 📊 **API Health**: http://localhost:3000/health
- 🤖 **AI Engine**: http://localhost:4000/health (internal)
- 🗄️ **PostgreSQL**: localhost:5432 (postgres/postgres)
- 💾 **Redis**: localhost:6379

## Test the System

### 1. Check Health Status

```bash
# Backend health
curl http://localhost:3000/health

# AI Engine health
curl http://localhost:4000/health
```

### 2. Create a User Account

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@axiom.dev",
    "password": "SecurePass123",
    "username": "testuser",
    "firstName": "Test",
    "lastName": "User"
  }'
```

Save the `token` from the response!

### 3. Create a Project

```bash
# Replace YOUR_JWT_TOKEN with the token from step 2
curl -X POST http://localhost:3000/api/projects \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "name": "My First App",
    "description": "A test application",
    "requirements": "Build a simple todo list app with categories and due dates",
    "targetPlatform": "web"
  }'
```

Save the `projectId` from the response!

### 4. Start an Autonomous Build

```bash
# Replace YOUR_JWT_TOKEN and PROJECT_ID
curl -X POST http://localhost:3000/api/apb/build \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -d '{
    "projectId": "PROJECT_ID",
    "goal": "Build a modern, responsive todo list application"
  }'
```

### 5. Monitor Build Progress

Watch the logs to see the AI agents at work!

```bash
# Backend logs
docker-compose logs -f backend

# AI Engine logs (watch the agents!)
docker-compose logs -f ai-engine
```

## Common Issues & Solutions

### Issue: "GEMINI_API_KEY is required"

**Solution**: Make sure you've set your Gemini API key in both `.env` files:
```bash
nano backend/.env
nano ai-engine/.env
# Replace YOUR_GEMINI_API_KEY_HERE with your actual key
```

### Issue: Database connection error

**Solution**: Check if PostgreSQL is running:
```bash
docker-compose ps postgres
docker-compose logs postgres
```

If not running, start it:
```bash
docker-compose up -d postgres
sleep 10
cd backend && npx prisma migrate dev
```

### Issue: Port already in use

**Solution**: Stop other services using those ports:
```bash
# Check what's using the ports
lsof -i :3000  # Backend
lsof -i :4000  # AI Engine
lsof -i :5173  # Frontend
lsof -i :5432  # PostgreSQL
lsof -i :6379  # Redis

# Kill the process or change ports in docker-compose.yml
```

### Issue: Build fails

**Solution**: Clean and rebuild:
```bash
npm run clean
npm install
npm run build
```

## Next Steps

Now that Axiom is running:

1. **Explore the Frontend**: http://localhost:5173
2. **Read the Full Documentation**: See [README.md](./README.md)
3. **Check Deployment Guide**: See [DEPLOYMENT.md](./DEPLOYMENT.md)
4. **Review Project Status**: See [PROJECT_SUMMARY.md](./PROJECT_SUMMARY.md)

## Development Workflow

### Watch mode for active development

```bash
# Shared layer (auto-rebuild on changes)
cd shared-layer && npm run dev

# Backend (auto-restart on changes)
cd backend && npm run dev

# AI Engine (auto-restart on changes)
cd ai-engine && npm run dev

# Frontend (hot reload)
cd frontend && npm run dev
```

### Useful Commands

```bash
# View all logs
docker-compose logs -f

# Stop all services
docker-compose down

# Reset database
docker-compose down -v
docker-compose up -d postgres
cd backend && npx prisma migrate dev

# Check metrics
curl http://localhost:3000/api/metrics
```

## Architecture Overview

```
┌─────────────────────────────────────────────────┐
│                    User Browser                  │
│              http://localhost:5173               │
└────────────────────┬────────────────────────────┘
                     │ HTTP / WebSocket
                     ▼
┌─────────────────────────────────────────────────┐
│              Backend API Gateway                 │
│              http://localhost:3000               │
│  - Authentication (JWT)                          │
│  - Project Management                            │
│  - WebSocket for Real-time Updates              │
└────────┬──────────────────────┬──────────────────┘
         │                      │
         │ Internal API         │ Redis Pub/Sub
         ▼                      ▼
┌─────────────────┐    ┌──────────────────┐
│   AI Engine     │    │      Redis       │
│   localhost:4000│◄──►│  localhost:6379  │
│                 │    │  (Pub/Sub)       │
│ - Agent System  │    └──────────────────┘
│ - APB          │
│ - Gemini API   │
└────────┬────────┘
         │
         ▼
┌─────────────────────────────────────────────────┐
│              PostgreSQL + pgvector               │
│              localhost:5432                      │
│  - User data                                     │
│  - Projects & Files                              │
│  - Agent tasks & logs                            │
│  - Vector embeddings                             │
└─────────────────────────────────────────────────┘
```

## Need Help?

- 📖 **Full Documentation**: [README.md](./README.md)
- 🚀 **Deployment Guide**: [DEPLOYMENT.md](./DEPLOYMENT.md)
- 📊 **Project Status**: [PROJECT_SUMMARY.md](./PROJECT_SUMMARY.md)
- 🐛 **Issues**: Create an issue on GitHub
- 💬 **Questions**: support@axiom.dev

---

**Estimated Setup Time**: 5-10 minutes  
**Difficulty**: Easy  
**Status**: ✅ Ready for Development
