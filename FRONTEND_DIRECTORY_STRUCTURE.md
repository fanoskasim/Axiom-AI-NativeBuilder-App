# 📁 Axiom Frontend - Complete Project Directory Structure

## Project Root: `/home/user/axiom-monorepo/frontend/`

```
axiom-monorepo/frontend/
│
├── 📄 Configuration Files
│   ├── .env                           # Environment variables (WebSocket, API URLs)
│   ├── .env.example                   # Example environment configuration
│   ├── package.json                   # Dependencies and scripts
│   ├── tsconfig.json                  # TypeScript configuration
│   ├── tsconfig.node.json             # Node TypeScript config
│   ├── vite.config.ts                 # Vite build configuration
│   ├── vite.config.build.ts           # Production build config
│   ├── tailwind.config.js             # Tailwind CSS configuration
│   ├── postcss.config.js              # PostCSS configuration
│   ├── ecosystem.config.cjs           # PM2 process manager config
│   ├── serve-static.cjs               # Static file server
│   └── spa-server.js                  # SPA development server
│
├── 📂 public/                         # Static assets
│   ├── logo_icon.svg                  # Axiom logo icon
│   ├── logo_light.svg                 # Light theme logo
│   ├── logo_dark.svg                  # Dark theme logo
│   ├── bonny_icon.svg                 # Bonny AI base icon
│   ├── bonny_icon_chat.svg            # Bonny chat variant
│   ├── bonny_icon_heart.svg           # Bonny heart variant
│   ├── bonny_icon_minimal.svg         # Bonny minimal variant
│   ├── bonny_icon_rounded.svg         # Bonny rounded variant
│   ├── test.html                      # Test page
│   └── LOGO_README.md                 # Logo documentation
│
├── 📂 src/                            # Source code
│   │
│   ├── main.tsx                       # Application entry point
│   ├── App.tsx                        # Root application component
│   ├── polyfills.ts                   # Browser polyfills
│   │
│   ├── 📂 components/                 # React components
│   │   │
│   │   ├── BonnyIcon.tsx              # Bonny AI icon component
│   │   ├── ChatInterface.tsx          # General chat interface
│   │   ├── AgentPanel.tsx             # AI agent panel
│   │   ├── EditorArea.tsx             # Code editor area
│   │   │
│   │   ├── 📂 auth/                   # Authentication components
│   │   │
│   │   ├── 📂 layout/                 # Layout components
│   │   │   ├── MainLayout.tsx         # Main app layout
│   │   │   ├── TopNav.tsx             # Top navigation bar
│   │   │   └── LeftSidebar.tsx        # Left sidebar
│   │   │
│   │   └── 📂 studio/                 # Studio-specific components
│   │       │
│   │       ├── 🎯 Core Studio Components
│   │       ├── AxiomStudioFinal.tsx           # Main studio interface ⭐
│   │       ├── ChatPanel.tsx                  # AI chat panel (WebSocket) ⭐
│   │       ├── ProjectFilesPanel.tsx          # File tree panel
│   │       ├── FileEditorArea.tsx             # Monaco editor integration
│   │       ├── EditorTabBar.tsx               # Editor tabs
│   │       ├── EditorToolbar.tsx              # Editor toolbar
│   │       ├── Terminal.tsx                   # Integrated terminal
│   │       ├── ConsoleOutput.tsx              # Console output panel
│   │       ├── LayoutManager.tsx              # Panel layout manager
│   │       ├── ResizeHandle.tsx               # Resizable panel handle
│   │       ├── AdaptivePanelContainer.tsx     # Adaptive panels
│   │       │
│   │       ├── 🔍 Search & Navigation
│   │       ├── FileSearchPanel.tsx            # File search
│   │       ├── GlobalSearch.tsx               # Global search
│   │       ├── CommandPalette.tsx             # Command palette
│   │       ├── KeyboardShortcutsCheatsheet.tsx
│   │       │
│   │       ├── 🤖 AI Features
│   │       ├── AICodeLensProvider.tsx         # AI code suggestions
│   │       ├── ContextPanel.tsx               # Context awareness
│   │       ├── SmartSuggestionsPanel.tsx      # Smart suggestions
│   │       ├── IntentIndicator.tsx            # Intent detection
│   │       │
│   │       ├── 🔧 Git Integration
│   │       ├── GitPanel.tsx                   # Git operations
│   │       ├── GitStatusIndicator.tsx         # Git status
│   │       ├── CommitDialog.tsx               # Commit dialog
│   │       ├── CommitHistoryPanel.tsx         # Commit history
│   │       ├── BranchDialog.tsx               # Branch management
│   │       ├── RemoteDialog.tsx               # Remote management
│   │       ├── DiffViewer.tsx                 # Diff viewer
│   │       ├── ConflictResolutionPanel.tsx    # Merge conflicts
│   │       │
│   │       ├── 🐛 Debugging
│   │       ├── DebugPanel.tsx                 # Debug panel
│   │       ├── DebugControls.tsx              # Debug controls
│   │       ├── DebugConsole.tsx               # Debug console
│   │       ├── BreakpointsPanel.tsx           # Breakpoints
│   │       ├── CallStackViewer.tsx            # Call stack
│   │       ├── VariablesInspector.tsx         # Variables
│   │       │
│   │       ├── 🎨 UI & Dialogs
│   │       ├── ThemeEditor.tsx                # Theme customization
│   │       ├── UserProfileMenu.tsx            # User profile menu
│   │       ├── NewFileDialog.tsx              # New file dialog
│   │       ├── RenameFileDialog.tsx           # Rename dialog
│   │       ├── DeleteConfirmationDialog.tsx   # Delete confirmation
│   │       ├── FileContextMenu.tsx            # File context menu
│   │       ├── BuildErrorOverlay.tsx          # Build errors
│   │       ├── ProcessConsolePanel.tsx        # Process console
│   │       │
│   │       ├── 📂 collaboration/              # Real-time collaboration
│   │       │   ├── CollaborationPanel.tsx     # Collab panel
│   │       │   ├── UserAvatar.tsx             # User avatars
│   │       │   └── FollowModeIndicator.tsx    # Follow mode
│   │       │
│   │       ├── 📂 dashboard/                  # Dashboard views
│   │       │   ├── AppOverview.tsx            # App overview
│   │       │   ├── AppSettingsSection.tsx     # App settings
│   │       │   ├── SecuritySection.tsx        # Security
│   │       │   └── UsersSection.tsx           # Users
│   │       │
│   │       └── 📂 _archive/                   # Archived components
│   │           ├── AICodeSuggestionPanel.tsx
│   │           ├── AIProgressIndicator.tsx
│   │           ├── AdaptiveResizeHandle.tsx
│   │           └── SplitViewEditor.tsx
│   │
│   ├── 📂 pages/                      # Page components
│   │   │
│   │   ├── HomePage.tsx               # Landing page
│   │   ├── AuthPage.tsx               # Authentication
│   │   ├── LoginPage.tsx              # Login page
│   │   ├── DashboardPage.tsx          # Main dashboard
│   │   ├── ProjectsPage.tsx           # Projects list
│   │   ├── SettingsPage.tsx           # Settings page
│   │   ├── AdminPage.tsx              # Admin panel
│   │   ├── MarketplacePage.tsx        # Marketplace
│   │   ├── DevTestPage.tsx            # Development testing
│   │   │
│   │   ├── 📂 studio/                 # Studio pages
│   │   │   ├── StudioPage.tsx                 # Main studio page
│   │   │   ├── AdaptiveLayoutDemo.tsx         # Layout demo
│   │   │   ├── ContextAwareDemo.tsx           # Context demo
│   │   │   │
│   │   │   ├── 📂 components/                 # Studio page components
│   │   │   │   ├── AILensPanel.tsx
│   │   │   │   ├── EnhancedMonacoEditor.tsx
│   │   │   │   └── SuggestionPopover.tsx
│   │   │   │
│   │   │   └── 📂 visualizations/             # APB visualizations
│   │   │       ├── LivingBlueprint.tsx        # Blueprint viz
│   │   │       ├── PhaseProgressDashboard.tsx # Progress viz
│   │   │       ├── CouncilChamber.tsx         # Council viz
│   │   │       └── CheckpointTimeline.tsx     # Checkpoint viz
│   │   │
│   │   ├── 📂 billing/                # Billing & payments
│   │   │   ├── index.tsx
│   │   │   ├── BillingPage.tsx
│   │   │   ├── BillingDashboard.tsx
│   │   │   ├── PlanSelector.tsx
│   │   │   ├── PaymentMethods.tsx
│   │   │   ├── InvoiceHistory.tsx
│   │   │   ├── UsageMetrics.tsx
│   │   │   │
│   │   │   └── 📂 components/
│   │   │       ├── SubscriptionPlans.tsx
│   │   │       ├── PaymentMethodSelector.tsx
│   │   │       ├── PaymentHistory.tsx
│   │   │       ├── InvoiceList.tsx
│   │   │       └── UsageOverview.tsx
│   │   │
│   │   ├── 📂 memory/                 # Memory Palace
│   │   │   ├── MemorySearchPage.tsx
│   │   │   ├── MemoryTimeline.tsx
│   │   │   ├── MemoryCard.tsx
│   │   │   ├── ContextExplorer.tsx
│   │   │   └── SemanticSearch.tsx
│   │   │
│   │   └── 📂 ai-engine.disabled/     # Disabled AI engine pages
│   │       ├── AIEngineDashboard.tsx
│   │       └── 📂 components/
│   │           ├── AgentsTab.tsx
│   │           ├── APBTab.tsx
│   │           ├── CouncilTab.tsx
│   │           ├── MemoryTab.tsx
│   │           ├── SecurityTab.tsx
│   │           ├── HealingTab.tsx
│   │           ├── DecisionsTab.tsx
│   │           └── HealthTab.tsx
│   │
│   ├── 📂 services/                   # Business logic & API
│   │   │
│   │   ├── 🌐 API Services
│   │   ├── api.ts                     # Legacy API client
│   │   ├── apiClient.ts               # Main API client ⭐
│   │   ├── websocketService.ts        # WebSocket service ⭐
│   │   ├── websocket.ts               # Legacy WebSocket
│   │   ├── studioService.ts           # Studio operations
│   │   ├── aiEngineService.ts         # AI engine API
│   │   ├── billingApi.ts              # Billing API
│   │   │
│   │   ├── 🧠 AI Services
│   │   ├── aiCodeLensService.ts       # AI code lens
│   │   ├── contextDetectionService.ts # Context detection
│   │   ├── intentDetectionService.ts  # Intent detection
│   │   │
│   │   ├── 🛠️ Editor Services
│   │   ├── layoutService.ts           # Layout management
│   │   ├── themeService.ts            # Theme management
│   │   ├── keyboardShortcutService.ts # Keyboard shortcuts
│   │   ├── searchService.ts           # Search functionality
│   │   ├── terminalService.ts         # Terminal operations
│   │   │
│   │   ├── 🔄 Collaboration
│   │   ├── operationalTransform.ts    # OT algorithm
│   │   ├── cursorManager.ts           # Cursor sync
│   │   ├── diffService.ts             # Diff operations
│   │   │
│   │   ├── 📂 modules/                # API modules
│   │   │   ├── agents.ts              # Agent operations
│   │   │   ├── apb.ts                 # APB operations
│   │   │   ├── memory.ts              # Memory operations
│   │   │   ├── projects.ts            # Project operations
│   │   │   ├── git.ts                 # Git operations
│   │   │   ├── debugger.ts            # Debugger operations
│   │   │   ├── studio.ts              # Studio operations
│   │   │   ├── policy.ts              # Policy operations
│   │   │   └── payment.ts             # Payment operations
│   │   │
│   │   └── 📂 __tests__/              # Service tests
│   │       └── operationalTransform.test.ts
│   │
│   ├── 📂 store/                      # State management
│   │   │
│   │   ├── index.ts                   # Store setup
│   │   ├── appStore.ts                # Main app store
│   │   ├── studioStore.ts             # Studio state ⭐
│   │   ├── billingStore.ts            # Billing state
│   │   │
│   │   └── 📂 slices/                 # Redux slices
│   │       ├── authSlice.ts           # Authentication
│   │       ├── projectSlice.ts        # Projects
│   │       ├── agentSlice.ts          # AI agents
│   │       ├── apbSlice.ts            # APB state
│   │       └── uiSlice.ts             # UI state
│   │
│   ├── 📂 hooks/                      # Custom React hooks
│   │   ├── useAIEngine.ts             # AI engine hook
│   │   ├── useAPBWebSocket.ts         # APB WebSocket
│   │   ├── useAdaptiveLayout.ts       # Adaptive layout
│   │   ├── useContextAwareness.ts     # Context awareness
│   │   ├── useKeyboardShortcuts.ts    # Keyboard shortcuts
│   │   └── useProjectFiles.ts         # Project files
│   │
│   ├── 📂 styles/                     # CSS styles
│   │   ├── global.css                 # Global styles
│   │   ├── global.css.backup          # Backup
│   │   ├── aiCodeLens.css             # AI code lens styles
│   │   ├── collaboration.css          # Collaboration styles
│   │   └── theme.ts                   # Theme configuration
│   │
│   ├── 📂 types/                      # TypeScript types
│   │   ├── monaco.d.ts                # Monaco editor types
│   │   └── shared-layer.ts            # Shared types
│   │
│   └── 📂 utils/                      # Utility functions
│       ├── demoData.ts                # Demo data
│       ├── mockData.ts                # Mock data
│       ├── mockEditorData.ts          # Mock editor data
│       └── fileTreeUtils.ts           # File tree utilities
│
└── 📂 Documentation Files              # Project docs
    ├── AXIOM_STUDIO_TRANSFORMATION.md
    ├── BONNY_BRAND_ICONS.md
    ├── BUILD_AND_DEPLOY_INSTRUCTIONS.md
    ├── DASHBOARD_NAVIGATION.md
    ├── DASHBOARD_VISUAL_GUIDE.md
    ├── DEPLOYMENT_SUCCESS.md
    ├── EXECUTIVE_SUMMARY.md
    ├── FOUNDATION_COMPLETE.md
    ├── HOMEPAGE_COMPLETE.md
    ├── IMPLEMENTATION_STATUS.md
    ├── INSTALLATION_GUIDE.md
    ├── INSTALL_XTERM.md
    ├── PHASE4_ENHANCED_EDITOR.md
    ├── PHASE5_MEMORY_PALACE.md
    ├── PROGRESS_SUMMARY.md
    ├── QUICK_REFERENCE_AXIOM_STUDIO.md
    ├── QUICK_START.md
    ├── SESSION_SUMMARY.md
    ├── STANDARD_PROJECT_STRUCTURE.md
    ├── STUDIO_ENHANCEMENTS.md
    ├── STUDIO_FIX_COMPLETE.md
    ├── USER_PROFILE_MENU.md
    ├── VISUALIZATION_IMPLEMENTATION.md
    └── WHITE_SCREEN_FIX.md
```

## 🎯 Key Files for Understanding the System

### Frontend Entry Points
1. **`src/main.tsx`** - Application bootstrap
2. **`src/App.tsx`** - Root component with routing
3. **`src/pages/studio/StudioPage.tsx`** - Studio page wrapper
4. **`src/components/studio/AxiomStudioFinal.tsx`** - Main studio UI ⭐

### Real-Time Communication
1. **`src/services/websocketService.ts`** - WebSocket client ⭐
2. **`src/components/studio/ChatPanel.tsx`** - Chat interface ⭐
3. **`src/hooks/useAPBWebSocket.ts`** - APB WebSocket hook

### State Management
1. **`src/store/studioStore.ts`** - Studio state (messages, files, etc.) ⭐
2. **`src/store/slices/apbSlice.ts`** - APB build state
3. **`src/store/slices/authSlice.ts`** - Authentication

### API Integration
1. **`src/services/apiClient.ts`** - REST API client ⭐
2. **`src/services/modules/apb.ts`** - APB API operations
3. **`src/services/modules/projects.ts`** - Project API operations

## 📊 File Count Summary

```
Total Components: ~100+
- Studio Components: ~40
- Page Components: ~15
- Layout Components: ~5
- Archived: ~4

Services: ~20
- API Services: ~6
- Editor Services: ~5
- AI Services: ~3
- Collaboration: ~3

Hooks: ~6
Store Slices: ~5
Types: ~2
Utils: ~4

Documentation: ~25 MD files
```

## 🔥 Critical Files Modified (Recent Session)

1. ✅ **`src/components/studio/ChatPanel.tsx`**
   - Removed fake validation logic
   - Now uses ONLY WebSocket communication
   - Self-contained, no prop dependencies

2. ✅ **`src/components/studio/AxiomStudioFinal.tsx`**
   - Removed fake `handlePromptSubmit`
   - Removed `onPromptSubmit` prop from ChatPanel

3. ✅ **`src/services/websocketService.ts`**
   - Fixed to use `VITE_WS_URL` environment variable
   - Configured for `http://localhost:3001`

4. ⚠️ **`src/pages/studio/StudioPage.tsx`**
   - Still contains fake validation logic (needs cleanup)

## 🚀 Build & Deployment

### Build Output
```
dist/
├── index.html                 # Entry HTML
├── assets/
│   ├── index-[hash].js        # Bundled JavaScript (~736KB)
│   └── index-[hash].css       # Bundled CSS (~0.5KB)
```

### PM2 Process
- **Name**: `axiom-frontend`
- **Port**: 3000
- **Command**: `npm run serve` or `node spa-server.js`
- **Config**: `ecosystem.config.cjs`

## 🔗 Environment Variables (.env)

```env
# Backend API URL
VITE_API_URL=http://localhost:3001/api

# AI Engine URL
VITE_AI_ENGINE_URL=http://localhost:3002/api

# WebSocket URL (NO /api suffix)
VITE_WS_URL=http://localhost:3001

# Environment
VITE_NODE_ENV=development
```

## 📝 Notes

- **MonoRepo Structure**: Frontend is part of `axiom-monorepo`
- **Shared Layer**: Uses `@axiom/shared-layer` for types
- **Real-time Features**: WebSocket for chat, APB progress, collaboration
- **Code Editor**: Monaco Editor integration
- **Terminal**: Xterm.js integration
- **State**: Zustand for state management
- **Styling**: Tailwind CSS + custom CSS
- **Icons**: Lucide React + custom Bonny icons

---

**Last Updated**: 2025-10-29  
**Status**: Fake response logic removed, WebSocket configured  
**Location**: `/home/user/axiom-monorepo/frontend/`
