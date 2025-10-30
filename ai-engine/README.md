# Axiom AI Engine

Multi-agent AI orchestration service for the Axiom platform. Provides intelligent agent execution, council deliberation, autonomous project building (APB), self-healing capabilities, and debugging automation.

## 🏗️ Architecture

The AI Engine is built on the **@axiom/shared-layer** foundation and integrates seamlessly with the backend and database services.

### Core Components

- **Multi-Agent System**: 9 specialized agents working collaboratively
- **Council Orchestrator**: Democratic decision-making system
- **APB (Autonomous Project Builder)**: Fully automated project generation
- **Self-Healing**: Automatic error detection and correction
- **Memory Management**: Context-aware agent memory with embeddings
- **Policy Engine**: Runtime policy enforcement and compliance

## 📦 Installation

```bash
cd ai-engine
npm install
```

## 🚀 Quick Start

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

## 🔧 Configuration

Create `.env` file:

```env
# Server
PORT=3001
NODE_ENV=development

# AI Provider
GEMINI_API_KEY=your-gemini-api-key

# Redis
REDIS_URL=redis://localhost:6379

# Backend Integration
BACKEND_URL=http://localhost:3000

# Memory & Embeddings
EMBEDDING_MODEL=embedding-001
EMBEDDING_DIMENSIONS=768

# Logging
LOG_LEVEL=info
```

## 🤖 Agents

### Specialized Agents

1. **Strategist Agent** - Architecture and system design
2. **Developer Agent** - Code implementation
3. **QA Agent** - Testing and quality assurance
4. **Security Agent** - Security analysis and hardening
5. **DevOps Agent** - Deployment and infrastructure
6. **UI Agent** - User interface design and implementation
7. **Debugging Agent** - Error analysis and fixes
8. **Coordinator Agent** - Multi-agent coordination

### Base Agent

All agents extend `BaseAgent` with:
- Shared-layer integration
- Context management
- Memory access
- Policy enforcement
- Execution tracking

## 🏛️ Council System

Democratic decision-making process:

1. **Proposal**: Agent submits proposal with evidence
2. **Debate**: All agents provide perspectives
3. **Vote**: Weighted voting based on relevance
4. **Consensus**:達成 shared decision
5. **Execution**: Implement agreed solution

## 🚧 APB (Autonomous Project Builder)

Fully automated project generation with 6 phases:

1. **Blueprint Phase**: Requirements analysis and architecture design
2. **Scaffolding Phase**: Project structure creation
3. **Implementation Phase**: Code generation
4. **Quality Phase**: Testing and validation
5. **Deployment Phase**: Build and deployment
6. **Healing Phase**: Self-healing and optimization

### APB Features

- ✅ Checkpoint system with rollback
- ✅ Explainability engine
- ✅ QA feedback loop
- ✅ Self-healing orchestrator
- ✅ Sandbox execution with security scanning
- ✅ Memory management for decisions
- ✅ Progress tracking and visualization

## 🔍 Debugging System

Autonomous debugging capabilities:

- **Error Analysis**: AI-powered error detection
- **Fix Generation**: Automatic fix proposals
- **Healing Orchestration**: Multi-step healing workflows
- **Autonomous Debugger**: End-to-end debugging automation

## 💾 Memory Management

Context-aware memory system:

- **Agent Memory Service**: Per-agent memory isolation
- **Context Manager**: Dynamic context retrieval
- **Embedding Service**: Vector embeddings for semantic search
- **Memory Service**: Persistent memory storage

## 🎯 Orchestration

Advanced task orchestration:

- **Agent Registry**: Dynamic agent discovery and management
- **Conflict Resolver**: Handle competing agent proposals
- **Council Orchestrator**: Manage council sessions
- **Priority Queue**: Task prioritization
- **Task Queue**: Asynchronous task processing with Bull

## 📜 Policy Engine

Runtime policy enforcement:

- **Compliance Checker**: Verify compliance requirements
- **Policy Engine**: Evaluate and enforce policies
- **Security Scanner**: Security policy validation

## 🔗 API Endpoints

### Internal API (Backend → AI Engine)

```
POST /api/internal/agents/execute - Execute single agent
POST /api/internal/apb/start - Start APB project build
GET  /api/internal/apb/status/:sessionId - Get APB status
POST /api/internal/council/session - Start council session
POST /api/internal/debugging/analyze - Analyze errors
POST /api/internal/healing/execute - Execute healing workflow
```

## 🧪 Testing

```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test suite
npm test -- agents.test.ts
npm test -- orchestration.test.ts
npm test -- autonomousDebugger.test.ts
npm test -- councilOrchestrator.test.ts
npm test -- integration/selfHealing.test.ts
```

## 📊 Architecture Diagram

```
┌─────────────────────────────────────────────────────────────┐
│                       Backend (Port 3000)                    │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Controllers (Agent, APB, Memory, Policy)            │   │
│  └─────────────────┬────────────────────────────────────┘   │
│                    │ HTTP/REST                               │
└────────────────────┼───────────────────────────────────────-─┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│                   AI Engine (Port 3001)                      │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Internal API Endpoints                              │   │
│  └─────────────────┬────────────────────────────────────┘   │
│                    │                                         │
│  ┌─────────────────┴────────────────────────────────────┐   │
│  │         Council Orchestrator                         │   │
│  │    ┌──────────────────────────────────────────┐      │   │
│  │    │  9 Specialized Agents                    │      │   │
│  │    │  (Strategist, Developer, QA, Security,   │      │   │
│  │    │   DevOps, UI, Debugging, Coordinator)    │      │   │
│  │    └──────────────────┬───────────────────────┘      │   │
│  │                       │                              │   │
│  │    ┌──────────────────┴───────────────────────┐      │   │
│  │    │  APB Orchestrator (6 Lifecycle Phases)   │      │   │
│  │    │  - Blueprint, Scaffold, Implement,       │      │   │
│  │    │    Quality, Deployment, Healing          │      │   │
│  │    └──────────────────┬───────────────────────┘      │   │
│  │                       │                              │   │
│  │    ┌──────────────────┴───────────────────────┐      │   │
│  │    │  Memory Manager & Context Manager        │      │   │
│  │    └──────────────────┬───────────────────────┘      │   │
│  │                       │                              │   │
│  │    ┌──────────────────┴───────────────────────┐      │   │
│  │    │  Policy Engine & Compliance Checker      │      │   │
│  │    └──────────────────────────────────────────┘      │   │
│  └───────────────────────────────────────────────────────┘   │
│                                                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  Services                                            │   │
│  │  - Redis Service (Task Queue, Caching)              │   │
│  │  - Agent Communication Service                       │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              External Services                               │
│  ┌──────────────────────────────────────────────────────┐   │
│  │  - Gemini API (embeddings, text generation)         │   │
│  │  - Redis (task queue, caching, pub/sub)             │   │
│  │  - PostgreSQL + pgvector (via Backend)              │   │
│  └──────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────┘
```

## 🔑 Key Features

- ✅ **Multi-Agent Collaboration**: 9 specialized agents working together
- ✅ **Council Decision-Making**: Democratic consensus building
- ✅ **Autonomous Project Building**: Fully automated project generation
- ✅ **Self-Healing**: Automatic error detection and correction
- ✅ **Context-Aware Memory**: Semantic memory with embeddings
- ✅ **Policy Enforcement**: Runtime policy checks
- ✅ **Task Queuing**: Asynchronous task processing
- ✅ **Explainability**: Transparent decision-making
- ✅ **Checkpoint & Rollback**: Safe experimentation
- ✅ **Security Scanning**: Automated security checks

## 📚 Documentation

- **Integration Patterns**: See backend `INTEGRATION_PATTERNS.md`
- **Shared Layer**: See `../shared-layer/README.md`
- **API Specification**: OpenAPI spec (coming soon)

## 🛠️ Development

### Project Structure

```
ai-engine/
├── src/
│   ├── agents/          # 9 specialized agents
│   ├── api/internal/    # Internal API endpoints
│   ├── apb/             # Autonomous Project Builder
│   ├── config/          # Configuration management
│   ├── debugging/       # Debugging system
│   ├── memory/          # Memory management
│   ├── orchestrator/    # Orchestration logic
│   ├── policies/        # Policy engine
│   ├── services/        # Support services
│   └── tests/           # Test suites
├── scripts/             # Build and utility scripts
├── package.json
├── tsconfig.json
└── jest.config.js
```

### Adding New Agents

1. Extend `BaseAgent` class
2. Implement `execute()` method
3. Register in `AgentRegistry`
4. Add agent-specific logic
5. Write tests

### Adding New APB Phases

1. Create phase file in `src/apb/lifecycle/`
2. Implement phase interface
3. Register in `APBOrchestrator`
4. Add checkpoint support
5. Write phase tests

## 🚀 Deployment

### Docker

```bash
docker build -t axiom-ai-engine .
docker run -p 3001:3001 axiom-ai-engine
```

### Kubernetes

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: ai-engine
spec:
  replicas: 3
  selector:
    matchLabels:
      app: ai-engine
  template:
    metadata:
      labels:
        app: ai-engine
    spec:
      containers:
      - name: ai-engine
        image: axiom-ai-engine:latest
        ports:
        - containerPort: 3001
        env:
        - name: GEMINI_API_KEY
          valueFrom:
            secretKeyRef:
              name: ai-engine-secrets
              key: gemini-api-key
```

## 📈 Monitoring

Health check endpoint:

```bash
curl http://localhost:3001/health
```

Metrics (Prometheus format):

```bash
curl http://localhost:3001/metrics
```

## 🤝 Contributing

1. Follow TypeScript best practices
2. Use shared-layer for types and schemas
3. Write comprehensive tests
4. Document new features
5. Follow existing patterns

## 📄 License

Proprietary - Axiom Platform

## 🔗 Related

- **Backend**: `../backend/`
- **Shared Layer**: `../shared-layer/`
- **Frontend**: `../frontend/`

---

**Built with** ❤️ **using @axiom/shared-layer foundation**
