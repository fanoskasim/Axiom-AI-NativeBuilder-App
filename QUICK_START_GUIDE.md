# 🚀 Axiom Symbiotic IDE - Quick Start Guide

## ✅ System Status: OPERATIONAL

All three services are currently running and accessible!

---

## 🌐 Access Your Application

### 🎨 Frontend (Main Application)
**https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai**

This is your main application interface. Open this URL in your browser to start using Axiom!

### 🔌 Backend API
**https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai**

Health check: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/health

### 🤖 AI Engine
**https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai**

Health check: https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/health

---

## 🧪 Quick Tests

### Test 1: Backend Health
```bash
curl https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/health
```

### Test 2: AI Agent
```bash
curl -X POST https://3002-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api/agents/execute \
  -H "Content-Type: application/json" \
  -d '{"agentType":"developer","prompt":"Hello"}'
```

### Test 3: Create Project (Mock)
```bash
curl -X POST https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/api/projects \
  -H "Content-Type: application/json" \
  -d '{"name":"Test","description":"Testing"}'
```

---

## 📊 Service Ports

| Service | Port | Status |
|---------|------|--------|
| Frontend | 3001 | ✅ Running |
| Backend | 3000 | ✅ Running |
| AI Engine | 3002 | ✅ Running |

---

## 🤖 Available AI Agents

The AI Engine provides 8 specialized agents:

1. **Strategist** - High-level planning and architecture
2. **Developer** - Code implementation and best practices
3. **QA** - Testing strategies and quality assurance
4. **Security** - Security analysis and recommendations
5. **DevOps** - Infrastructure and deployment
6. **UI** - User interface and UX design
7. **Debugging** - Troubleshooting and problem-solving
8. **Coordinator** - Workflow orchestration

---

## 🔧 Current Mode

**Minimal Testing Mode**

The system is running in minimal mode for testing:
- ✅ All API endpoints work
- ✅ All AI agents respond (mock mode)
- ✅ Frontend can communicate with backend
- ⚠️ No database (mock data only)
- ⚠️ No real AI (simulated responses)

This is perfect for:
- Testing the user interface
- Exploring the application flow
- API integration testing
- Frontend development

---

## 📱 Using the Application

1. **Open the frontend URL** in your browser
2. **Explore the UI** - navigate through different sections
3. **Try creating a project** - the backend will respond with mock data
4. **Test AI agents** - interact with the agent system
5. **Check the APB** - see the Autonomous Project Builder in action

---

## 🛑 If Services Need Restart

### Backend
```bash
cd /home/user/axiom-monorepo/backend
node server-minimal.js &
```

### AI Engine
```bash
cd /home/user/axiom-monorepo/ai-engine
node server-minimal.js &
```

### Frontend
```bash
cd /home/user/axiom-monorepo/frontend
npm run dev &
```

---

## 📖 More Information

- **Full System Status**: See `SYSTEM_READY_FOR_TESTING.md`
- **API Documentation**: Check the `/api` endpoint of each service
- **Project Structure**: See root `README.md`

---

**Ready to test!** 🎉

Start by opening the frontend URL in your browser:
👉 **https://3001-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai**
