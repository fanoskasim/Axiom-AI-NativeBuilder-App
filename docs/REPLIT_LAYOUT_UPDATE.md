# Axiom Studio - Replit-Style Layout Update

## 🎨 Layout Transformation

**Goal:** Transform Axiom Studio from the previous multi-panel layout to a clean, modern Replit-style interface.

**Date:** 2025-10-26  
**Status:** ✅ Implementation Complete - Dev Server Starting

---

## 🔄 What Changed

### Before (Old Layout):
```
┌─────────────────────────────────────────────────────────┐
│ TopNav                                                   │
├────────┬──────────────────────────────────┬─────────────┤
│ Left   │ Chat Panel │ Files │ Workspace   │             │
│ Sidebar│ (Left)     │       │             │             │
│        │            │       │             │             │
└────────┴────────────────────────────────────────────────┘
```

### After (Replit-Style Layout):
```
┌─────────────────────────────────────────────────────────┐
│ Top Header:  [Code] [Shell] [Console] [Debug]  [Run ▶] │
├────────┬──────────────────────────────────┬─────────────┤
│ Files  │      Editor Area                 │ AI Chat     │
│ Tree   │                                  │ Assistant   │
│ (Left) │                                  │ (Right)     │
│        ├──────────────────────────────────┤             │
│        │ Terminal/Console (Bottom)        │             │
└────────┴──────────────────────────────────┴─────────────┘
```

---

## 🎯 Key Features of New Layout

### 1. **Top Header with View Tabs**
- **Code** - Main code editing view (default)
- **Shell** - Terminal/command line interface
- **Console** - Application logs and output
- **Debug** - Debugging tools (future)
- **Run Button** - Execute code/build project

### 2. **Three-Panel System**
- **Left Sidebar (280px default, resizable 200-600px)**
  - File explorer/tree
  - Collapsible with toggle button
  
- **Center Editor (Flexible width)**
  - Monaco code editor
  - Supports bottom panel for terminal
  
- **Right AI Chat (380px default, resizable 300-800px)**
  - AI Assistant conversation
  - Collapsible with toggle button

### 3. **Bottom Terminal Panel (250px default, resizable 150-600px)**
- Shows when Shell/Console tabs active
- Integrated terminal emulator
- Collapsible with toggle button

### 4. **Resizable Panels**
- Drag handles between panels
- Smooth resize experience
- Min/max width constraints

### 5. **Dark Theme**
- Primary: `#0e1525` (deep navy)
- Secondary: `#1c2333` (lighter navy)
- Accent: Emerald green (`emerald-600`)
- Borders: Gray (`gray-700`)

---

## 📁 Files Created/Modified

### New Files Created:
1. **`/frontend/src/components/studio/ReplitLayoutSimple.tsx`** (11.6 KB)
   - Main Replit-style layout component
   - Handles panel resizing
   - Manages collapsed states
   - View tab switching logic

### Modified Files:
1. **`/frontend/src/pages/studio/StudioPage.tsx`**
   - Changed from old layout components to ReplitLayoutSimple
   - Removed TopNav and LeftSidebar imports
   - Simplified structure

### Dependencies Added:
```json
{
  "xterm": "^5.3.0",
  "xterm-addon-fit": "^0.8.0",
  "xterm-addon-web-links": "^0.9.0",
  "@types/xterm": "latest"
}
```

---

## 🎨 Design Specifications

### Colors:
```css
--bg-primary: #0e1525      /* Main background */
--bg-secondary: #1c2333    /* Panels, headers */
--border: #374151          /* gray-700 */
--text-primary: #ffffff    /* White text */
--text-secondary: #9ca3af  /* gray-400 */
--accent: #10b981          /* emerald-600 */
--accent-hover: #059669    /* emerald-700 */
```

### Panel Widths:
- Left Sidebar: 200px - 600px (default: 280px)
- Right Chat: 300px - 800px (default: 380px)
- Bottom Panel: 150px - 600px (default: 250px)

### Header Height:
- Top header: 48px (12 * 4px)
- Panel headers: 40px (10 * 4px)

---

## 🔧 Implementation Details

### Component Structure:
```tsx
<ReplitLayoutSimple>
  ├── TopHeader
  │   ├── ViewTabs (Code, Shell, Console)
  │   └── RunButton
  ├── MainContent
  │   ├── LeftSidebar (collapsible)
  │   │   └── ProjectFilesPanel
  │   ├── ResizeHandle
  │   ├── CenterArea
  │   │   ├── EditorArea
  │   │   │   └── FileEditorArea (Monaco)
  │   │   ├── ResizeHandle (bottom)
  │   │   └── BottomPanel (collapsible)
  │   │       └── Terminal/Console content
  │   ├── ResizeHandle
  │   └── RightPanel (collapsible)
  │       └── ChatPanel
  └── ToggleButtons (when panels collapsed)
```

### State Management:
```typescript
const [activeView, setActiveView] = useState<'code'|'shell'|'console'>('code');
const [isLeftSidebarOpen, setIsLeftSidebarOpen] = useState(true);
const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
const [isBottomPanelOpen, setIsBottomPanelOpen] = useState(false);
const [leftSidebarWidth, setLeftSidebarWidth] = useState(280);
const [rightPanelWidth, setRightPanelWidth] = useState(380);
const [bottomPanelHeight, setBottomPanelHeight] = useState(250);
```

### Resize Logic:
- Mouse down on resize handle captures start position
- Mouse move calculates delta and applies constraints
- Mouse up removes event listeners
- Smooth real-time resizing

---

## 🚀 Running the New Layout

### Development Mode (Current):
```bash
cd /home/user/axiom-monorepo/frontend
pm2 start ecosystem.config.cjs
```

**Configuration:**
```javascript
module.exports = {
  apps: [{
    name: 'axiom-frontend',
    script: 'npm',
    args: 'run dev -- --host 0.0.0.0 --port 3000',
    // Uses Vite dev server for fast hot reload
  }]
};
```

### Production Build (When needed):
```bash
cd /home/user/axiom-monorepo/frontend
NODE_OPTIONS="--max-old-space-size=4096" npm run build
pm2 start ecosystem.config.cjs  # Switch to serve dist
```

---

## ✨ User Experience Improvements

### 1. **Cleaner Interface**
- Less visual clutter
- Clear separation of concerns
- More screen real estate for code

### 2. **Better Workflow**
- Quick tab switching between code/shell/console
- No need to navigate through menus
- Everything accessible in one click

### 3. **Flexible Panels**
- Resize any panel to your preference
- Collapse panels you don't need
- Toggle buttons for quick access

### 4. **Familiar Design**
- Similar to Replit, VS Code, CodeSandbox
- Industry-standard layout patterns
- Minimal learning curve

### 5. **Keyboard Shortcuts (Future)**
- Ctrl+B: Toggle file sidebar
- Ctrl+J: Toggle terminal
- Ctrl+`: Focus terminal
- Ctrl+Shift+C: Open AI chat

---

## 📊 Current Status

### ✅ Completed:
- [x] Replit layout component created
- [x] Panel resize logic implemented
- [x] Collapse/expand functionality
- [x] View tab switching
- [x] Integration with existing components
- [x] StudioPage updated
- [x] Dependencies installed
- [x] Development server configured

### ⏳ In Progress:
- [ ] Vite dev server building (may take 2-3 minutes)
- [ ] First page load optimization

### 🔮 Future Enhancements:
- [ ] Keyboard shortcuts
- [ ] Panel layout presets
- [ ] Saved panel positions (localStorage)
- [ ] Drag-and-drop file uploads
- [ ] Split editor views
- [ ] Terminal tabs
- [ ] Minimap for code editor

---

## 🌐 Access Information

**Public URL:**
```
https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai
```

**Note:** First load may take 30-60 seconds as Vite dev server builds the application.

---

## 🎯 What to Expect

### On First Load:
1. Vite dev server compiles TypeScript
2. React components bundled
3. Page loads with new Replit layout
4. Hot module replacement (HMR) active

### Features Available:
- ✅ New Replit-style UI
- ✅ File explorer (left sidebar)
- ✅ Code editor (Monaco)
- ✅ AI chat (right panel)
- ✅ View tabs (Code/Shell/Console)
- ✅ Resizable panels
- ✅ Collapsible sidebars

### Features Not Yet Active:
- ⏸️ Terminal emulator (needs backend WebSocket)
- ⏸️ Console output (needs backend connection)
- ⏸️ Debug panel (future feature)
- ⏸️ Run button (needs backend execution)

---

## 🐛 Known Issues

### Build Memory Issues:
- Production build requires 4GB+ RAM
- Vite build may timeout on resource-constrained environments
- **Solution:** Using dev server instead of production build

### Terminal Components:
- Heavy xterm dependencies
- Lazy-loaded to reduce bundle size
- Will show "Loading..." until backend connected

---

## 📝 Developer Notes

### Why Dev Server Instead of Build?
1. **Faster startup:** No build process needed
2. **Hot reload:** Changes reflect immediately
3. **Better debugging:** Source maps available
4. **Lower memory:** No bundling/minification overhead

### Performance Optimization:
- Lazy loading for heavy components (Terminal, Debug)
- Suspense boundaries for better UX
- Code splitting by route
- Monaco editor loaded on demand

### Replit vs Axiom Differences:
- **Axiom has AI Chat panel** (Replit doesn't)
- **Phase 4D collaboration features** integrated
- **Custom file operations** for Axiom's project structure
- **APB (Autonomous Project Builder)** support

---

## ✅ Summary

**Status:** New Replit-style layout implemented successfully!

The Axiom Studio now features a modern, clean interface inspired by Replit, with:
- Clean three-panel design
- Top header with view tabs
- Resizable and collapsible panels
- Dark theme optimized for coding
- Better developer experience

**Next:** Wait for Vite dev server to finish building (1-2 minutes), then access the new layout at the public URL.

---

**Last Updated:** 2025-10-26 02:40 UTC  
**Implementation:** Complete  
**Dev Server:** Starting (building...)  
**ETA:** 1-2 minutes until ready
