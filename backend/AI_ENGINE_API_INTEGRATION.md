# AI Engine API Integration Documentation

## Overview

This document describes the comprehensive integration between the Axiom Backend and the AI Engine (Option A). The integration provides full access to all AI Engine capabilities through RESTful API endpoints.

## Architecture

```
Frontend → Backend API Gateway → AI Engine
         (Authentication)      (Internal APIs)
         (Authorization)       (Business Logic)
         (Validation)          (AI Operations)
```

## Base URL

All AI Engine endpoints are prefixed with `/api/ai-engine`

Example: `https://api.axiom.dev/api/ai-engine/apb/start`

## Authentication

All endpoints require authentication via JWT token:

```bash
Authorization: Bearer <your_jwt_token>
```

## API Categories

### 1. APB (Autonomous Project Builder)

Complete 6-phase project building workflow.

**Endpoints:**

- `POST /api/ai-engine/apb/start` - Start APB build
- `GET /api/ai-engine/apb/status/:projectId` - Get build status
- `POST /api/ai-engine/apb/cancel/:projectId` - Cancel build
- `GET /api/ai-engine/apb/phases/:projectId` - Get phase details

**Example: Start APB Build**

```bash
POST /api/ai-engine/apb/start
Content-Type: application/json
Authorization: Bearer <token>

{
  "projectId": "proj_123",
  "goal": "Build a task management web application",
  "requirements": {
    "features": ["user auth", "task CRUD", "categories"],
    "techStack": {
      "frontend": "React",
      "backend": "Node.js",
      "database": "PostgreSQL"
    }
  },
  "preferences": {
    "architecture": "microservices",
    "testing": "comprehensive"
  }
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "sessionId": "apb_session_xyz",
    "status": "INITIALIZING",
    "message": "APB project build started"
  }
}
```

### 2. Agent Execution

Execute individual agents for specific tasks.

**Endpoints:**

- `POST /api/ai-engine/agents/execute` - Execute agent
- `GET /api/ai-engine/agents/status` - Get all agent statuses
- `GET /api/ai-engine/agents/history/:agentType` - Get agent history
- `GET /api/ai-engine/agents/metrics` - Get agent metrics

**Example: Execute Developer Agent**

```bash
POST /api/ai-engine/agents/execute
Content-Type: application/json
Authorization: Bearer <token>

{
  "agentType": "DEVELOPER",
  "task": "Create a user authentication service with JWT",
  "context": {
    "language": "TypeScript",
    "framework": "Express"
  },
  "projectId": "proj_123"
}
```

**Available Agent Types:**
- `DEVELOPER` - Code generation and implementation
- `STRATEGIST` - Architecture and design decisions
- `QA` - Test generation and quality assurance
- `SECURITY` - Security analysis and vulnerability detection
- `DEVOPS` - Deployment and infrastructure
- `UI` - Frontend component design
- `COORDINATOR` - Task coordination and orchestration
- `DEBUGGING` - Error analysis and debugging

### 3. Council Debates

Collaborative decision-making through multi-agent debates.

**Endpoints:**

- `POST /api/ai-engine/council/debate` - Start debate
- `GET /api/ai-engine/council/session/:sessionId` - Get session details
- `GET /api/ai-engine/council/history` - Get debate history
- `GET /api/ai-engine/council/decisions/:projectId` - Get project decisions

**Example: Start Council Debate**

```bash
POST /api/ai-engine/council/debate
Content-Type: application/json
Authorization: Bearer <token>

{
  "topic": "Database Selection",
  "description": "Choose the best database for our application",
  "context": {
    "projectType": "web-app",
    "dataVolume": "high",
    "consistency": "strong"
  },
  "requiredAgents": ["STRATEGIST", "DEVELOPER", "DEVOPS"],
  "projectId": "proj_123"
}
```

### 4. Self-Healing & Debugging

Autonomous error detection, analysis, and fixing.

**Endpoints:**

- `POST /api/ai-engine/healing/analyze` - Analyze error
- `POST /api/ai-engine/healing/execute` - Execute healing
- `GET /api/ai-engine/healing/status/:sessionId` - Get healing status
- `GET /api/ai-engine/healing/history/:projectId` - Get healing history
- `GET /api/ai-engine/healing/metrics/:projectId` - Get healing metrics
- `POST /api/ai-engine/debug/start` - Start debugging session
- `GET /api/ai-engine/debug/session/:sessionId` - Get debug session

**Example: Analyze Error**

```bash
POST /api/ai-engine/healing/analyze
Content-Type: application/json
Authorization: Bearer <token>

{
  "error": {
    "message": "TypeError: Cannot read property 'name' of undefined",
    "stack": "at UserService.getUser (userService.ts:45:12)...",
    "type": "runtime"
  },
  "codeContext": "function getUser(userId) { const user = db.findUser(userId); return user.name; }",
  "projectId": "proj_123"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "analysis": {
      "category": "runtime",
      "rootCause": "null reference",
      "severity": "high",
      "confidence": 0.9
    },
    "suggestedFixes": [
      {
        "strategy": "add_null_check",
        "description": "Add null guard before property access",
        "code": "return user ? user.name : null;",
        "confidence": 0.95
      }
    ]
  }
}
```

### 5. Memory Management

Cross-context learning and pattern recognition.

**Endpoints:**

- `POST /api/ai-engine/memory/store` - Store memory
- `POST /api/ai-engine/memory/query` - Query memories
- `GET /api/ai-engine/memory/project/:projectId` - Get project memories
- `GET /api/ai-engine/memory/agent/:agentType` - Get agent memories
- `POST /api/ai-engine/memory/patterns/extract` - Extract patterns
- `GET /api/ai-engine/memory/insights/:projectId` - Get insights

**Example: Store Memory**

```bash
POST /api/ai-engine/memory/store
Content-Type: application/json
Authorization: Bearer <token>

{
  "type": "agent_execution",
  "content": {
    "agentType": "DEVELOPER",
    "task": "Create authentication service",
    "result": "success",
    "code": "...",
    "learnings": ["JWT best practices", "Error handling patterns"]
  },
  "metadata": {
    "confidence": 0.9,
    "executionTime": 5000,
    "quality": "high"
  },
  "projectId": "proj_123"
}
```

### 6. Decision Tracking & Explainability

Full transparency into AI decision-making.

**Endpoints:**

- `GET /api/ai-engine/decisions/:decisionId` - Get decision explanation
- `GET /api/ai-engine/decisions/project/:projectId` - Get project decisions
- `POST /api/ai-engine/decisions/compare` - Compare decisions
- `POST /api/ai-engine/decisions/what-if` - What-if analysis
- `GET /api/ai-engine/visualizations/:decisionId` - Get visualization
- `GET /api/ai-engine/decisions/patterns` - Get decision patterns

**Example: Get Decision Explanation**

```bash
GET /api/ai-engine/decisions/dec_xyz?format=business
Authorization: Bearer <token>
```

**Response:**

```json
{
  "success": true,
  "data": {
    "decision": {
      "id": "dec_xyz",
      "type": "tech_stack",
      "outcome": "PostgreSQL selected",
      "confidence": 0.88
    },
    "explanation": {
      "format": "business",
      "summary": "PostgreSQL was chosen for its reliability, ACID compliance, and strong community support",
      "factors": [
        {
          "name": "Reliability",
          "importance": 0.9,
          "reasoning": "Enterprise-grade stability required"
        },
        {
          "name": "Scalability",
          "importance": 0.8,
          "reasoning": "Expected growth to millions of users"
        }
      ],
      "alternatives": [
        {
          "option": "MongoDB",
          "score": 0.75,
          "reasoning": "Good for flexibility but less ACID compliance"
        }
      ]
    }
  }
}
```

**Visualization Formats:**
- `mermaid` - Mermaid diagram syntax
- `d3` - D3.js JSON format
- `ascii` - ASCII art
- `svg` - SVG image

**Visualization Types:**
- `decision_tree` - Decision flow tree
- `factor_chart` - Factor importance chart
- `agent_graph` - Agent contribution network
- `timeline` - Decision timeline

### 7. Quality & Security

Code analysis, security scanning, and compliance checking.

**Endpoints:**

- `POST /api/ai-engine/quality/analyze` - Analyze code quality
- `POST /api/ai-engine/security/scan` - Security scan
- `POST /api/ai-engine/compliance/check` - Compliance check
- `POST /api/ai-engine/tests/generate` - Generate tests
- `POST /api/ai-engine/tests/run` - Run tests

**Example: Security Scan**

```bash
POST /api/ai-engine/security/scan
Content-Type: application/json
Authorization: Bearer <token>

{
  "code": "app.get('/user', (req, res) => { const query = 'SELECT * FROM users WHERE id = ' + req.query.id; ... });",
  "language": "javascript",
  "projectId": "proj_123"
}
```

**Response:**

```json
{
  "success": true,
  "data": {
    "vulnerabilities": [
      {
        "type": "SQL_INJECTION",
        "severity": "critical",
        "line": 1,
        "description": "Unsanitized user input in SQL query",
        "cwe": "CWE-89",
        "recommendation": "Use parameterized queries or ORM"
      }
    ],
    "riskScore": 85,
    "compliant": false
  }
}
```

**Supported Compliance Standards:**
- `GDPR` - General Data Protection Regulation
- `SOC2` - Service Organization Control 2
- `HIPAA` - Health Insurance Portability and Accountability Act
- `PCI_DSS` - Payment Card Industry Data Security Standard
- `ISO_27001` - Information Security Management
- `OWASP` - OWASP Top 10

### 8. Monitoring & Health

Real-time health monitoring and performance metrics.

**Endpoints:**

- `GET /api/ai-engine/health` - AI Engine health
- `GET /api/ai-engine/health/project/:projectId` - Project health
- `GET /api/ai-engine/metrics` - AI Engine metrics
- `GET /api/ai-engine/stats` - AI Engine statistics

**Example: Get Project Health**

```bash
GET /api/ai-engine/health/project/proj_123
Authorization: Bearer <token>
```

**Response:**

```json
{
  "success": true,
  "data": {
    "projectId": "proj_123",
    "healthMetrics": {
      "errorRate": 0.02,
      "testPassRate": 0.95,
      "performanceScore": 85,
      "securityScore": 90,
      "availability": 0.99
    },
    "alerts": [
      {
        "severity": "low",
        "metric": "error_rate",
        "message": "Error rate slightly elevated"
      }
    ],
    "trends": {
      "selfHealingRate": 0.75,
      "meanTimeToFix": 180000
    }
  }
}
```

### 9. Policy Management

Policy-based access control and governance.

**Endpoints:**

- `POST /api/ai-engine/policy/evaluate` - Evaluate policy
- `GET /api/ai-engine/policy/list` - List policies
- `POST /api/ai-engine/policy/create` - Create policy

**Example: Evaluate Policy**

```bash
POST /api/ai-engine/policy/evaluate
Content-Type: application/json
Authorization: Bearer <token>

{
  "policyType": "security",
  "request": {
    "action": "deploy",
    "resource": "production"
  },
  "context": {
    "securityScore": 85,
    "testsPass": true
  }
}
```

**Policy Types:**
- `security` - Security policies
- `resource` - Resource usage limits
- `quality` - Code quality standards
- `compliance` - Compliance requirements
- `access` - Access control rules

## Error Handling

All endpoints return consistent error responses:

```json
{
  "success": false,
  "error": {
    "code": "AUTHORIZATION_ERROR",
    "message": "Access denied",
    "details": {}
  }
}
```

**Common Error Codes:**
- `NOT_FOUND` - Resource not found
- `AUTHORIZATION_ERROR` - Access denied
- `SERVICE_UNAVAILABLE` - AI Engine unavailable
- `INTERNAL_ERROR` - Server error
- `VALIDATION_ERROR` - Invalid request data

## Rate Limiting

- **Default**: 100 requests per minute per user
- **AI Engine operations**: 20 requests per minute per user
- **Council debates**: 5 concurrent sessions per user

## Timeouts

Different endpoints have different timeout configurations:

- Agent execution: 2 minutes
- APB build start: 1 minute
- Council debate: 3 minutes
- Healing execution: 3 minutes
- Standard queries: 30 seconds

## WebSocket Support (Future)

Real-time updates for long-running operations will be available via WebSocket:

```javascript
const ws = new WebSocket('wss://api.axiom.dev/api/ai-engine/ws');
ws.send(JSON.stringify({ subscribe: 'apb_session_xyz' }));
```

## SDK Usage

For easier integration, use the AIEngineService class:

```typescript
import { aiEngineService } from './services/aiEngineService';

// Start APB build
const result = await aiEngineService.startAPBBuild({
  projectId: 'proj_123',
  goal: 'Build task management app',
  requirements: { ... }
});

// Execute agent
const agentResult = await aiEngineService.executeAgent({
  agentType: 'DEVELOPER',
  task: 'Create authentication service',
  projectId: 'proj_123'
});

// Analyze error
const analysis = await aiEngineService.analyzeError({
  error: errorObject,
  codeContext: codeString,
  projectId: 'proj_123'
});
```

## Testing

Use the provided test endpoints:

```bash
# Health check
curl https://api.axiom.dev/api/ai-engine/health

# Get AI Engine stats
curl -H "Authorization: Bearer <token>" \
  https://api.axiom.dev/api/ai-engine/stats
```

## Best Practices

1. **Always handle errors**: AI Engine operations can fail
2. **Use appropriate timeouts**: Long-running operations need longer timeouts
3. **Monitor health**: Check AI Engine health before critical operations
4. **Store important decisions**: Keep decision IDs for later explanation
5. **Use memory wisely**: Store learnings for continuous improvement
6. **Check policies**: Evaluate policies before sensitive operations
7. **Monitor metrics**: Track performance and usage patterns

## Support

For issues or questions:
- Documentation: https://docs.axiom.dev/ai-engine
- API Status: https://status.axiom.dev
- Support: support@axiom.dev
