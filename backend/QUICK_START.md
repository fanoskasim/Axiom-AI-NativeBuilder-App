# Backend Quick Start Guide

Get the axiom-monorepo backend up and running in minutes.

---

## Prerequisites

- Node.js 18+ and npm
- PostgreSQL 15+ with pgvector extension
- Redis 7+
- Gemini API key (for embeddings)

---

## 1. Install Dependencies

```bash
cd /home/user/axiom-monorepo/backend
npm install
```

**Key Dependencies**:
- `express` - Web framework
- `@prisma/client` - Database ORM
- `@google/generative-ai` - Gemini embeddings
- `redis` - Caching and rate limiting
- `axios` - HTTP client for AI Engine
- `jsonwebtoken` - JWT authentication
- `zod` - Runtime validation
- `@axiom/shared-layer` - Shared types and utilities

---

## 2. Environment Configuration

Create `.env` file:

```bash
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/axiom"

# AI Engine
AI_ENGINE_URL="http://localhost:3001"

# Gemini API
GEMINI_API_KEY="your-gemini-api-key"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT
JWT_SECRET="your-super-secret-jwt-key"
JWT_EXPIRATION="24h"

# Server
PORT=3000
NODE_ENV="development"

# Logging
LOG_LEVEL="info"
```

---

## 3. Database Setup

### Install PostgreSQL and pgvector

```bash
# macOS
brew install postgresql@15

# Ubuntu/Debian
sudo apt install postgresql-15 postgresql-contrib

# Enable pgvector extension
# Option 1: Using package
sudo apt install postgresql-15-pgvector

# Option 2: From source
git clone https://github.com/pgvector/pgvector.git
cd pgvector
make
make install
```

### Create Database

```sql
-- Connect to PostgreSQL
psql postgres

-- Create database
CREATE DATABASE axiom;

-- Connect to database
\c axiom

-- Enable pgvector extension
CREATE EXTENSION vector;

-- Verify extension
\dx
```

### Run Prisma Migrations

```bash
# Generate Prisma Client
npx prisma generate

# Run migrations
npx prisma migrate dev

# Seed database (if seed file exists)
npx prisma db seed
```

---

## 4. Redis Setup

### Install and Start Redis

```bash
# macOS
brew install redis
brew services start redis

# Ubuntu/Debian
sudo apt install redis-server
sudo systemctl start redis-server

# Verify Redis is running
redis-cli ping
# Should return: PONG
```

---

## 5. Start Backend Server

### Development Mode

```bash
# Start with hot reload
npm run dev
```

### Production Mode

```bash
# Build TypeScript
npm run build

# Start production server
npm start
```

---

## 6. Verify Installation

### Health Check

```bash
# Check server health
curl http://localhost:3000/health

# Response:
# {
#   "success": true,
#   "status": "healthy",
#   "timestamp": "2025-10-23T09:00:00.000Z",
#   "uptime": 42.5
# }
```

### Detailed Health Check

```bash
curl http://localhost:3000/health/detailed

# Response:
# {
#   "success": true,
#   "status": "healthy",
#   "checks": {
#     "database": true,
#     "redis": true,
#     "aiEngine": true
#   },
#   "timestamp": "2025-10-23T09:00:00.000Z"
# }
```

---

## 7. Test API Endpoints

### Register User

```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePassword123!",
    "name": "Test User"
  }'
```

### Login

```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "SecurePassword123!"
  }'

# Response includes JWT token
# {
#   "success": true,
#   "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
#   "user": { "id": "...", "email": "test@example.com", "role": "USER" }
# }
```

### Create Project (Authenticated)

```bash
TOKEN="your-jwt-token-from-login"

curl -X POST http://localhost:3000/api/projects \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "My First Project",
    "description": "A test project"
  }'
```

### Execute Agent (Authenticated)

```bash
curl -X POST http://localhost:3000/api/agents/execute \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "agentType": "ARCHITECT",
    "prompt": "Design a REST API for a todo application",
    "projectId": "your-project-id"
  }'
```

### Store Memory (Authenticated)

```bash
curl -X POST http://localhost:3000/api/memory/store \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "your-project-id",
    "type": "CONTEXT",
    "content": "This project uses React, TypeScript, and Tailwind CSS",
    "metadata": { "source": "manual" }
  }'
```

### Retrieve Similar Memories (Authenticated)

```bash
curl -X POST http://localhost:3000/api/memory/retrieve \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectId": "your-project-id",
    "query": "What technologies does this project use?",
    "topK": 5,
    "minSimilarity": 0.5
  }'
```

---

## 8. Run Tests

### Unit Tests

```bash
npm test
```

### Integration Tests

```bash
npm run test:integration
```

### Test with Coverage

```bash
npm run test:coverage
```

---

## 9. Database Management

### View Database

```bash
# Open Prisma Studio
npx prisma studio

# Access at: http://localhost:5555
```

### Reset Database

```bash
# WARNING: This will delete all data
npx prisma migrate reset
```

### Create New Migration

```bash
npx prisma migrate dev --name add_new_feature
```

---

## 10. Common Issues & Solutions

### Issue: Database Connection Error

```bash
# Check PostgreSQL is running
pg_isready

# Check connection string in .env
echo $DATABASE_URL

# Test connection
psql $DATABASE_URL
```

### Issue: pgvector Extension Missing

```sql
-- Connect to database
\c axiom

-- Check if extension exists
SELECT * FROM pg_extension WHERE extname = 'vector';

-- If not, install it
CREATE EXTENSION vector;
```

### Issue: Redis Connection Error

```bash
# Check Redis is running
redis-cli ping

# Check Redis URL in .env
echo $REDIS_URL

# Test connection
redis-cli -u $REDIS_URL ping
```

### Issue: AI Engine Connection Error

```bash
# Check AI Engine is running
curl http://localhost:3001/health

# Check AI_ENGINE_URL in .env
echo $AI_ENGINE_URL
```

### Issue: Gemini API Error

```bash
# Verify API key is set
echo $GEMINI_API_KEY

# Test API key (using curl)
curl -X POST \
  "https://generativelanguage.googleapis.com/v1beta/models/embedding-001:embedContent?key=$GEMINI_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"content": {"parts": [{"text": "test"}]}}'
```

---

## 11. Development Workflow

### Watch Mode (Auto-reload)

```bash
npm run dev
```

### TypeScript Type Checking

```bash
npm run type-check
```

### Linting

```bash
npm run lint
```

### Format Code

```bash
npm run format
```

---

## 12. Production Deployment

### Build for Production

```bash
npm run build
```

### Environment Variables

Ensure all production environment variables are set:

```bash
# Production .env
DATABASE_URL="postgresql://prod_user:prod_pass@prod_host:5432/axiom_prod"
AI_ENGINE_URL="https://ai-engine.production.com"
GEMINI_API_KEY="production-gemini-key"
REDIS_URL="redis://production-redis:6379"
JWT_SECRET="production-super-secret-key"
NODE_ENV="production"
LOG_LEVEL="warn"
```

### Start Production Server

```bash
npm start
```

### Using PM2 (Recommended)

```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start npm --name "axiom-backend" -- start

# View logs
pm2 logs axiom-backend

# Monitor
pm2 monit

# Stop
pm2 stop axiom-backend

# Restart
pm2 restart axiom-backend
```

---

## 13. Monitoring & Logging

### View Logs

```bash
# Development
npm run dev | bunyan

# Production with PM2
pm2 logs axiom-backend --lines 100
```

### Health Monitoring

```bash
# Kubernetes readiness probe
curl http://localhost:3000/health/ready

# Kubernetes liveness probe
curl http://localhost:3000/health/live
```

---

## 14. Useful Commands

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Database migrations
npx prisma migrate dev

# Prisma Studio
npx prisma studio

# Generate Prisma Client
npx prisma generate

# Type check
npm run type-check

# Lint code
npm run lint

# Format code
npm run format
```

---

## 15. API Documentation

### Interactive API Documentation

Once server is running, access Swagger UI at:

```
http://localhost:3000/api-docs
```

### API Endpoints Overview

| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/health` | Health check | No |
| GET | `/health/detailed` | Detailed health check | No |
| POST | `/api/auth/register` | Register user | No |
| POST | `/api/auth/login` | Login user | No |
| POST | `/api/auth/logout` | Logout user | Yes |
| GET | `/api/projects` | List projects | Yes |
| POST | `/api/projects` | Create project | Yes |
| GET | `/api/projects/:id` | Get project | Yes |
| PUT | `/api/projects/:id` | Update project | Yes |
| DELETE | `/api/projects/:id` | Delete project | Yes |
| POST | `/api/agents/execute` | Execute agent | Yes |
| GET | `/api/agents/:id/status` | Agent status | Yes |
| POST | `/api/memory/store` | Store memory | Yes |
| POST | `/api/memory/retrieve` | Retrieve memories | Yes |
| GET | `/api/memory/stats/:projectId` | Memory stats | Yes |
| POST | `/api/policies/evaluate` | Evaluate policy | Yes |
| GET | `/api/policies` | List policies | Yes |

---

## 16. Resources

### Documentation

- **Completion Report**: `BACKEND_COMPLETION_REPORT.md`
- **Integration Patterns**: `INTEGRATION_PATTERNS.md`
- **Quick Start**: `QUICK_START.md` (this file)

### External Resources

- [Prisma Documentation](https://www.prisma.io/docs)
- [pgvector Documentation](https://github.com/pgvector/pgvector)
- [Gemini API Documentation](https://ai.google.dev/docs)
- [Express Documentation](https://expressjs.com/)
- [Redis Documentation](https://redis.io/docs)

### Support

For issues or questions:
1. Check documentation files in `/backend` directory
2. Review integration patterns in `INTEGRATION_PATTERNS.md`
3. Check shared-layer types and utilities
4. Review test files for usage examples

---

## 🎉 You're All Set!

Your backend is now running and ready for development. Happy coding! 🚀

**Next Steps**:
1. Explore the API endpoints
2. Review the integration patterns
3. Write your first custom service
4. Add new routes and controllers
5. Expand test coverage
