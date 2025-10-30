# Axiom System Flow - Current vs. Fixed

## 🔴 CURRENT STATE (BROKEN)

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                          │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         AxiomStudioFinal.tsx                          │  │
│  │  • Shows beautiful UI ✅                             │  │
│  │  • Waits for projectId prop ❌                       │  │
│  │  • Preview stuck on 'about:blank' ❌                 │  │
│  │  • No project creation ❌                            │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │         ChatPanel.tsx                                 │  │
│  │  • Beautiful chat UI ✅                              │  │
│  │  • Sends: 'ai:chat' via WebSocket ✅                │  │
│  │  • Listens for: 'apb:build:start' ✅                │  │
│  │  • Listens for: 'apb:progress' ✅                    │  │
│  │  • BUT uses random projectId ❌                      │  │
│  └──────────────────────────────────────────────────────┘  │
│                            │ WebSocket                      │
│                            ▼                                │
└────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│              BACKEND (Express + Socket.IO)                   │
│  ┌──────────────────────────────────────────────────────┐  │
│  │      WebSocket Handler                                │  │
│  │  • Receives 'ai:chat' ✅                             │  │
│  │  • Routes to AI Engine ✅                            │  │
│  │  • Emits 'ai:chat:complete' ✅                       │  │
│  │  • But NO APB events! ❌                             │  │
│  └──────────────────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────┐  │
│  │      apbService.ts                                    │  │
│  │  • startBuild(request) ✅                            │  │
│  │  • Calls APBOrchestrator ✅                          │  │
│  │  • Returns sessionId ✅                              │  │
│  │  • But emits NOTHING! ❌                             │  │
│  └──────────────────────────────────────────────────────┘  │
│                            │                                │
│                            ▼                                │
└────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   AI ENGINE (TypeScript)                     │
│  ┌──────────────────────────────────────────────────────┐  │
│  │      APBOrchestrator.ts                               │  │
│  │  Phase 1: Blueprint      ✅ Works perfectly          │  │
│  │  Phase 2: Scaffolding    ✅ Creates files           │  │
│  │  Phase 3: Implementation ✅ Generates code           │  │
│  │  Phase 4: Quality        ✅ Runs tests              │  │
│  │  Phase 5: Deployment     ✅ Configures infra        │  │
│  │  Phase 6: Completion     ✅ Validates               │  │
│  │                                                       │  │
│  │  But NEVER tells frontend! ❌                        │  │
│  │  Files go to: /projects/{id}/ ✅                    │  │
│  │  Frontend never knows ❌                             │  │
│  └──────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   FILE SYSTEM                                │
│  /projects/random-id-123/                                    │
│    ├── package.json       ✅ Created                        │
│    ├── src/                                                  │
│    │   ├── index.ts       ✅ Created                        │
│    │   └── components/    ✅ Created                        │
│    └── public/                                               │
│                                                              │
│  BUT: Frontend FileTree is EMPTY ❌                         │
│  Preview shows: about:blank ❌                              │
│  User sees: Nothing happening ❌                            │
└─────────────────────────────────────────────────────────────┘

RESULT: 😞 AXIOM LOOKS LIKE IT'S WORKING BUT DOES NOTHING
```

---

## ✅ FIXED STATE (TARGET)

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                          │
│  ┌──────────────────────────────────────────────────────────┐
│  │  AxiomStudioFinal.tsx                                     │
│  │  1. User types: "Build portfolio website"                │
│  │  2. ChatPanel creates REAL project via API ✅            │
│  │  3. Gets projectId from database ✅                      │
│  │  4. Updates URL: /studio?project=abc-123 ✅             │
│  │  5. Listens for events with REAL projectId ✅           │
│  └──────────────────────────────────────────────────────────┘
│                            │                                  │
│                            ▼ WebSocket                        │
│                   'ai:chat' + projectId                      │
│                            │                                  │
└────────────────────────────┼─────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────┐
│              BACKEND       ▼                                  │
│  ┌──────────────────────────────────────────────────────────┐
│  │  WebSocket Handler                                        │
│  │  1. Receives 'ai:chat' with projectId ✅                │
│  │  2. Validates project exists ✅                          │
│  │  3. Calls APBService.startBuild() ✅                     │
│  │  4. EMITS 'apb:build:start' ✅ NEW!                     │
│  └──────────────────────────────────────────────────────────┘
│  ┌──────────────────────────────────────────────────────────┐
│  │  apbService.ts (ENHANCED)                                 │
│  │  • startBuild(request, socket) ✅                        │
│  │  • Emits events to frontend ✅ NEW!                      │
│  │  • Progress: 10%, 20%, 30%... ✅                        │
│  └──────────────────────────────────────────────────────────┘
│                            │                                  │
│                            ▼                                  │
│              Calls APBOrchestrator with callback             │
│                            │                                  │
└────────────────────────────┼─────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────┐
│           AI ENGINE        ▼                                  │
│  ┌──────────────────────────────────────────────────────────┐
│  │  APBOrchestrator.ts (ENHANCED)                            │
│  │                                                            │
│  │  constructor(apiKey, redis, queue, prisma, memory,        │
│  │              progressCallback ✅) {                       │
│  │    this.progressCallback = progressCallback;              │
│  │  }                                                         │
│  │                                                            │
│  │  async executeBuild(request) {                            │
│  │    // Phase 1: Blueprint                                  │
│  │    ➤ Emit: { phase: 'blueprint', progress: 10 } ✅      │
│  │    const blueprint = await strategist.design(request);    │
│  │    ➤ Emit: { phase: 'blueprint', progress: 20 } ✅      │
│  │                                                            │
│  │    // Phase 2: Scaffolding                                │
│  │    ➤ Emit: { phase: 'scaffolding', progress: 30 } ✅    │
│  │    await createProjectStructure(projectId);               │
│  │    ➤ Emit: { filesCreated: 25 } ✅ NEW!                 │
│  │                                                            │
│  │    // Phase 3: Implementation                             │
│  │    ➤ Emit: { phase: 'implementation', progress: 50 } ✅ │
│  │    await developer.generateCode(blueprint);               │
│  │    ➤ Emit: { fileCreated: 'src/App.tsx' } ✅           │
│  │                                                            │
│  │    // Phase 4: Quality                                    │
│  │    ➤ Emit: { phase: 'quality', progress: 70 } ✅        │
│  │    await qa.runTests();                                   │
│  │                                                            │
│  │    // Phase 5: Deployment                                 │
│  │    ➤ Emit: { phase: 'deployment', progress: 90 } ✅     │
│  │    const processInfo = await startDevServer(projectId);   │
│  │    ➤ Emit: { processReady, port: 3000 } ✅ NEW!         │
│  │                                                            │
│  │    // Phase 6: Completion                                 │
│  │    ➤ Emit: { phase: 'complete', progress: 100 } ✅      │
│  │  }                                                         │
│  └──────────────────────────────────────────────────────────┘
│                            │                                  │
│                            ▼ Callbacks                        │
│                  progressCallback(event)                      │
│                            │                                  │
└────────────────────────────┼─────────────────────────────────┘
                             │
┌────────────────────────────┼─────────────────────────────────┐
│              BACKEND       │                                  │
│                            ▼                                  │
│  apbService receives callback events                          │
│  ➤ Forwards to WebSocket: io.emit('apb:progress', data) ✅  │
│                            │                                  │
└────────────────────────────┼─────────────────────────────────┘
                             │
                             ▼ WebSocket Events
┌────────────────────────────┼─────────────────────────────────┐
│              FRONTEND      │                                  │
│  ┌───────────────────────────────────────────────────────────┐
│  │  ChatPanel.tsx                                             │
│  │  Receives: 'apb:progress' ✅                              │
│  │  • Updates message: "Phase 1: Blueprint (10%)" ✅        │
│  │  • Updates message: "Phase 2: Scaffolding (30%)" ✅      │
│  │  • Triggers file refresh ✅ NEW!                          │
│  └───────────────────────────────────────────────────────────┘
│  ┌───────────────────────────────────────────────────────────┐
│  │  ProjectFilesPanel.tsx                                     │
│  │  Hears: 'studio:refreshFiles' event ✅                   │
│  │  • Calls: api.projects.getFiles(projectId) ✅            │
│  │  • Populates file tree ✅                                │
│  │  • User sees files appearing! 🎉                          │
│  └───────────────────────────────────────────────────────────┘
│  ┌───────────────────────────────────────────────────────────┐
│  │  AxiomStudioFinal.tsx                                      │
│  │  Receives: 'process:ready' + port ✅                     │
│  │  • Updates: previewUrl = 'http://localhost:3000' ✅      │
│  │  • iframe loads working app! 🎉                           │
│  │  • User sees preview! 🎉                                  │
│  └───────────────────────────────────────────────────────────┘
└─────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────┐
│                   FILE SYSTEM                                │
│  /projects/abc-123/                                          │
│    ├── package.json       ✅ Created + Frontend knows       │
│    ├── src/                                                  │
│    │   ├── App.tsx        ✅ Created + Frontend knows       │
│    │   └── components/    ✅ Created + Frontend knows       │
│    └── dist/                                                 │
│        └── index.html     ✅ Built + Served on :3000       │
│                                                              │
│  Dev Server: npm run dev ✅ Running                         │
│  Port: 3000 ✅ Detected                                     │
│  Preview: http://localhost:3000 ✅ Loading                 │
└─────────────────────────────────────────────────────────────┘

RESULT: 😃 AXIOM WORKS END-TO-END!
  • User chats with Bonny ✅
  • Bonny builds real project ✅
  • Progress shown in real-time ✅
  • Files appear in tree ✅
  • Preview shows working app ✅
```

---

## 🔑 KEY DIFFERENCES

| Aspect | BEFORE (Broken) | AFTER (Fixed) |
|--------|-----------------|---------------|
| **Project Creation** | Random ID `proj-${Date.now()}` | Real database project |
| **Event Flow** | One-way (frontend → backend) | Two-way (bidirectional) |
| **Progress Updates** | None | Every phase (10%, 20%, ...) |
| **File Awareness** | Frontend never knows | Real-time file events |
| **Dev Server** | Never starts | Auto-starts + port detected |
| **Preview** | Stuck on 'about:blank' | Shows working app |
| **File Tree** | Empty | Populated with real files |
| **User Experience** | Looks broken | Fully functional |

---

## 📦 WHAT GETS FIXED

### 1. WebSocket Event Bridge
```typescript
// BEFORE: Silent worker
APBOrchestrator.executeBuild()
  → Creates files
  → No one knows

// AFTER: Chatty worker
APBOrchestrator.executeBuild()
  → Creates files
  → Emits 'file:created' ✅
  → Emits 'progress' ✅
  → Frontend updates ✅
```

### 2. Project Lifecycle
```typescript
// BEFORE: Phantom projects
User types message
  → Random ID generated
  → No database record
  → Files created nowhere

// AFTER: Real projects
User types message
  → Project created in DB ✅
  → Real UUID assigned ✅
  → Files created in /projects/{uuid}/ ✅
  → Database tracks status ✅
```

### 3. UI Updates
```typescript
// BEFORE: Static UI
FileTree: Empty forever
Preview: 'about:blank' forever
Progress: No feedback

// AFTER: Live UI
FileTree: Updates as files created ✅
Preview: Shows app when ready ✅
Progress: Real-time percentages ✅
```

---

## 🎯 IMPLEMENTATION PRIORITY

### Must Have (2-3 hours):
1. ✅ Fix project creation in ChatPanel
2. ✅ Add WebSocket emissions to APBService
3. ✅ Add progress callbacks to APBOrchestrator
4. ✅ Connect file refresh events
5. ✅ Start dev server after build

### Should Have (4-6 hours):
6. ✅ Error boundaries
7. ✅ Retry logic
8. ✅ Progress persistence

### Nice to Have (1-2 days):
9. ✅ File watching + hot reload
10. ✅ Collaborative editing
11. ✅ Advanced error recovery

---

**Last Updated**: 2025-10-29  
**Next**: Read BONNY_APB_COMPLETE_ANALYSIS.md for detailed solution
