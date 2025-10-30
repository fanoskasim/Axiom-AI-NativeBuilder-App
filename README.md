# Axiom - Autonomous Application Builder Platform

**Production-ready AI-powered application builder with real-time collaboration and autonomous code generation.**

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3.3-blue)](https://www.typescriptlang.org/)

---

## 🚀 Features

### Core Capabilities
- **🤖 AI-Powered Development** - Autonomous code generation with Gemini AI
- **⚡ Real-Time Collaboration** - WebSocket-based live updates and streaming
- **🔐 OAuth Authentication** - Google and Facebook login integration
- **💾 Full-Stack Persistence** - PostgreSQL database with Prisma ORM
- **🔄 Real-Time Caching** - Redis for high-performance data access
- **📊 Billing System** - Complete usage tracking and subscription management
- **🎨 Modern UI** - React with Tailwind CSS and Framer Motion

### Technical Highlights
- **Monorepo Architecture** - Organized with shared-layer for contracts and types
- **WebSocket Streaming** - Real-time AI responses with Socket.IO
- **Type Safety** - End-to-end TypeScript with Zod validation
- **Production Ready** - PM2 process management, logging, and monitoring
- **Scalable Infrastructure** - PostgreSQL, Redis, and event-driven architecture

### 🆕 Phase 2: Replit-Style IDE Backend Services (COMPLETE ✅)

**Status**: Production-ready backend services for full IDE functionality

#### Real Process Management
- **ProcessManager** - Child process lifecycle management for dev servers, builds, tests
- **Features**: Real-time log capture, auto port detection, process tree killing
- **Performance**: 19.90ms avg spawn time, 1000 logs buffered per process

#### Real Terminal Sessions
- **TerminalService** - PTY (pseudo-terminal) sessions with full shell access
- **Features**: bash/zsh/powershell support, resize support, output buffering
- **Performance**: 7.50ms avg spawn time, 10KB buffer per terminal

#### Lightning-Fast File Search
- **SearchService** - Ripgrep integration for instant file search
- **Features**: Regex support, glob patterns, 5-minute intelligent caching
- **Performance**: 300ms avg query time, 0ms cache hits

#### Real-Time Streaming
- **WebSocket Event Bridge** - Connects service events to Socket.io broadcasts
- **Room-based Broadcasting** - Targeted event delivery (project:*, process:*, terminal:*)
- **Buffered Output** - Reconnection support with historical data

#### Test Coverage
- ✅ **17/17 integration tests passing** - Full end-to-end validation
- ✅ **Stress tested** - 10 concurrent processes, 10 concurrent terminals, 100 rapid searches
- ✅ **Memory efficient** - +18MB delta under load
- ✅ **Production validated** - 14.85s comprehensive stress test suite

**Documentation**: See [Phase 2 Complete Documentation](docs/phase2-backend-services-complete.md) for full technical details

---

## 📋 Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Development](#development)
- [Production Deployment](#production-deployment)
- [API Documentation](#api-documentation)
- [Contributing](#contributing)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│              Port 3000 - Vite Dev Server                     │
│  • HomePage (Public)  • Studio (Auth)  • Dashboard (Auth)   │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTP/WebSocket
┌────────────────────────▼────────────────────────────────────┐
│                    Backend API Gateway                       │
│               Port 3001 - Express + Socket.IO                │
│  • REST API  • WebSocket  • OAuth  • Billing  • AI Gateway  │
├─────────────────────────┬───────────────────────────────────┤
│  PostgreSQL DB          │  Redis Cache        │  AI Engine  │
│  Port 5432              │  Port 6379          │  Port 3002  │
└─────────────────────────┴─────────────────────┴─────────────┘
```

### Key Components

- **Frontend** - React 18 with TypeScript, Zustand state management
- **Backend** - Express.js with Socket.IO, Prisma ORM
- **Database** - PostgreSQL 15 with full relational schema
- **Cache** - Redis 7 for sessions and real-time pub/sub
- **AI Engine** - Gemini API integration for code generation
- **Shared Layer** - Common types, contracts, and utilities

---

## ⚙️ Prerequisites

- **Node.js** >= 18.0.0
- **npm** >= 9.0.0
- **PostgreSQL** >= 15.0
- **Redis** >= 7.0
- **Git** >= 2.30

---

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone https://github.com/fanoskasim/AxiomEth.ai.git
cd AxiomEth.ai
```

### 2. Install Dependencies

```bash
# Install root dependencies
npm install

# Install workspace dependencies
cd backend && npm install
cd ../frontend && npm install
cd ../shared-layer && npm install
cd ../ai-engine && npm install
```

### 3. Setup Database

```bash
# Start PostgreSQL
sudo service postgresql start

# Create database and user
sudo -u postgres psql -c "CREATE DATABASE axiom;"
sudo -u postgres psql -c "CREATE USER axiom_user WITH PASSWORD 'axiom_dev_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE axiom TO axiom_user;"
sudo -u postgres psql -c "ALTER USER axiom_user CREATEDB;"

# Run migrations
cd backend
npx prisma migrate dev
npx prisma generate
```

### 4. Setup Redis

```bash
# Start Redis
sudo service redis-server start

# Verify Redis is running
redis-cli ping
# Expected output: PONG
```

### 5. Configure Environment Variables

```bash
# Backend configuration
cd backend
cp .env.example .env

# Update .env with your values:
# - DATABASE_URL=postgresql://axiom_user:axiom_dev_password@localhost:5432/axiom
# - REDIS_URL=redis://localhost:6379
# - GEMINI_API_KEY=your-api-key-here
# - JWT_SECRET=your-secure-secret-key
```

### 6. Build Shared Layer

```bash
cd shared-layer
npm run build
```

### 7. Start Services

```bash
# Start all services with PM2
cd backend
pm2 start ecosystem.config.cjs

cd ../frontend
pm2 start ecosystem.config.cjs

cd ../ai-engine
pm2 start ecosystem.config.cjs

# Check status
pm2 list
```

### 8. Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:3001/api
- **AI Engine**: http://localhost:3002

---

## 📁 Project Structure

```
axiom-monorepo/
├── backend/                    # Express.js API Gateway
│   ├── src/
│   │   ├── controllers/        # Route controllers
│   │   │   └── studioController.ts  # Studio IDE endpoints
│   │   ├── services/          # Business logic
│   │   │   ├── processManager.ts    # Process lifecycle (Phase 2)
│   │   │   ├── terminalService.ts   # PTY terminals (Phase 2)
│   │   │   ├── searchService.ts     # File search (Phase 2)
│   │   │   └── websocket/     # Socket.IO WebSocket server
│   │   │       ├── studioEventBridge.ts      # Event bridge (Phase 2)
│   │   │       └── studioWebSocketHandler.ts # WS handlers (Phase 2)
│   │   ├── middleware/        # Express middleware
│   │   ├── routes/            # API routes
│   │   │   └── studioRoutes.ts      # Studio API routes (Phase 2)
│   │   ├── tests/             # Integration tests (Phase 2)
│   │   │   ├── phase2-integration.test.ts  # E2E tests
│   │   │   └── phase2-stress-test.ts       # Performance tests
│   │   ├── core/              # Core systems (billing, etc.)
│   │   ├── config/            # Configuration files
│   │   └── server.ts          # Main server entry
│   ├── prisma/                # Database schema & migrations
│   │   ├── schema.prisma      # Prisma schema
│   │   └── migrations/        # Database migrations
│   ├── ecosystem.config.cjs   # PM2 configuration
│   └── .env                   # Environment variables
│
├── frontend/                  # React Application
│   ├── src/
│   │   ├── components/        # Reusable components
│   │   │   └── studio/        # Studio-specific components
│   │   ├── pages/            # Page components
│   │   │   ├── HomePage.tsx  # Public landing page
│   │   │   ├── AuthPage.tsx  # Login/Signup
│   │   │   └── studio/       # Studio workspace
│   │   ├── services/         # API clients
│   │   │   ├── apiClient.ts  # REST API client
│   │   │   └── websocketService.ts  # WebSocket client
│   │   ├── store/            # Zustand state management
│   │   └── App.tsx           # Root component
│   ├── vite.config.ts        # Vite configuration
│   └── ecosystem.config.cjs  # PM2 configuration
│
├── ai-engine/                # AI Processing Engine
│   ├── src/
│   │   ├── agents/           # AI agent implementations
│   │   ├── services/         # AI services
│   │   └── server.ts         # AI Engine server
│   └── ecosystem.config.cjs  # PM2 configuration
│
├── shared-layer/             # Shared Code
│   ├── src/
│   │   ├── contracts/        # Zod schemas & types
│   │   ├── observability/    # Logging & metrics
│   │   ├── security/         # Auth & security
│   │   └── index.ts         # Main exports
│   └── tsconfig.json        # TypeScript config
│
└── README.md                # This file
```

---

## ⚙️ Configuration

### Backend Environment Variables

```env
# Database
DATABASE_URL=postgresql://axiom_user:axiom_dev_password@localhost:5432/axiom

# Redis
REDIS_URL=redis://localhost:6379

# Server
NODE_ENV=development
PORT=3001

# Authentication
JWT_SECRET=your-secure-secret-key-here
JWT_EXPIRY=7d

# AI Engine
AI_ENGINE_URL=http://localhost:3002
GEMINI_API_KEY=your-gemini-api-key

# OAuth (Optional)
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
FACEBOOK_APP_ID=your-facebook-app-id
FACEBOOK_APP_SECRET=your-facebook-app-secret
```

### Frontend Environment Variables

```env
# API Configuration
VITE_API_URL=http://localhost:3001/api
VITE_WS_URL=ws://localhost:3001

# OAuth (Optional)
VITE_GOOGLE_CLIENT_ID=your-google-client-id
VITE_FACEBOOK_APP_ID=your-facebook-app-id
```

---

## 🛠️ Development

### Running in Development Mode

```bash
# Terminal 1: Backend
cd backend
npm run dev

# Terminal 2: Frontend  
cd frontend
npm run dev

# Terminal 3: AI Engine
cd ai-engine
npm run dev
```

### Database Management

```bash
# Create a new migration
cd backend
npx prisma migrate dev --name description_of_changes

# Apply migrations
npx prisma migrate deploy

# Reset database (caution: deletes all data)
npx prisma migrate reset

# Open Prisma Studio (database GUI)
npx prisma studio
```

### Code Quality

```bash
# Run TypeScript compiler
npm run build

# Run tests (when implemented)
npm run test

# Lint code
npm run lint
```

### Phase 2 Integration Testing

```bash
# Run end-to-end integration tests
cd backend
npx tsx src/tests/phase2-integration.test.ts

# Expected output:
# ✅ All integration tests passed! (17/17)
# - ProcessManager: All features working
# - TerminalService: All features working
# - SearchService: All features working
# - WebSocket: Real-time events working

# Run stress/performance tests
npx tsx src/tests/phase2-stress-test.ts

# Expected output:
# ✅ Stress test completed!
# - Process spawning: 19.90ms avg
# - Terminal spawning: 7.50ms avg
# - Search queries: 300.90ms avg
# - Memory delta: +18 MB
```

---

## 🚀 Production Deployment

### 1. Build All Services

```bash
# Build shared layer
cd shared-layer && npm run build

# Build backend
cd ../backend && npm run build

# Build frontend
cd ../frontend && npm run build

# Build AI engine
cd ../ai-engine && npm run build
```

### 2. Configure Production Environment

Update `.env` files with production values:
- Secure `JWT_SECRET`
- Production database credentials
- Production Redis URL
- Production API keys

### 3. Run Migrations

```bash
cd backend
npx prisma migrate deploy
```

### 4. Start with PM2

```bash
# Start all services
pm2 start backend/ecosystem.config.cjs
pm2 start frontend/ecosystem.config.cjs
pm2 start ai-engine/ecosystem.config.cjs

# Save PM2 configuration
pm2 save

# Setup PM2 startup script
pm2 startup
```

### 5. Monitor Services

```bash
# Check status
pm2 status

# View logs
pm2 logs

# Monitor resources
pm2 monit
```

---

## 📚 API Documentation

### Authentication Endpoints

```
POST /api/auth/register          - Register new user
POST /api/auth/login             - Login user
POST /api/auth/oauth/google      - Google OAuth login
POST /api/auth/oauth/facebook    - Facebook OAuth login
GET  /api/auth/profile           - Get user profile
```

### Project Endpoints

```
GET    /api/projects             - List user projects
POST   /api/projects             - Create new project
GET    /api/projects/:id         - Get project details
PATCH  /api/projects/:id         - Update project
DELETE /api/projects/:id         - Delete project
```

### Studio IDE Endpoints (Phase 2)

```
# Process Management
POST   /api/studio/:projectId/processes          - Start process
GET    /api/studio/:projectId/processes          - List processes
GET    /api/studio/:projectId/processes/:id      - Get process
DELETE /api/studio/:projectId/processes/:id      - Stop process
POST   /api/studio/:projectId/processes/:id/restart  - Restart process
GET    /api/studio/:projectId/processes/:id/logs     - Get logs

# Terminal Management
POST   /api/studio/:projectId/terminals          - Create terminal
GET    /api/studio/:projectId/terminals          - List terminals
GET    /api/studio/:projectId/terminals/:id      - Get terminal
DELETE /api/studio/:projectId/terminals/:id      - Kill terminal
POST   /api/studio/:projectId/terminals/:id/input    - Send input
POST   /api/studio/:projectId/terminals/:id/resize   - Resize terminal
GET    /api/studio/:projectId/terminals/:id/status   - Get status

# File Search
POST   /api/studio/:projectId/search             - Search files
```

### WebSocket Events

```
Client → Server:
  ai:chat                        - Send AI chat message
  
  # Studio IDE Events (Phase 2)
  studio:join                    - Join project room
  studio:leave                   - Leave project room
  process:subscribe              - Subscribe to process output
  process:unsubscribe            - Unsubscribe from process
  terminal:subscribe             - Subscribe to terminal output
  terminal:unsubscribe           - Unsubscribe from terminal
  terminal:input                 - Send terminal input
  terminal:resize                - Resize terminal

Server → Client:
  ai:chat:start                  - Chat request started
  ai:chat:chunk                  - Stream response chunk
  ai:chat:complete               - Chat response complete
  ai:chat:error                  - Error occurred
  
  # Studio IDE Events (Phase 2)
  process:started                - Process spawned
  process:output                 - Process output line
  process:stopped                - Process exited
  process:crashed                - Process crashed
  process:logs                   - Historical logs
  terminal:created               - Terminal spawned
  terminal:data                  - Terminal output
  terminal:exit                  - Terminal closed
  terminal:output                - Buffered output
```

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'feat: add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Gemini AI** - Google's AI model for code generation
- **Prisma** - Next-generation ORM for Node.js
- **Socket.IO** - Real-time WebSocket communication
- **React** - UI library
- **Express.js** - Backend framework

---

## 📧 Support

For support, please open an issue in the [GitHub repository](https://github.com/fanoskasim/AxiomEth.ai/issues).

---

**Built with ❤️ by the Axiom Team**
