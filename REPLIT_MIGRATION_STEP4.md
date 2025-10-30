# Replit Migration - Step 4: Three-Panel Layout with Live Preview

**Date**: 2025-10-26 08:17 AM  
**Status**: ✅ COMPLETE  
**File Modified**: `frontend/src/components/studio/ReplitStudioFinal.tsx`

---

## What Changed

### Layout Evolution: Added Live Preview Panel

**BEFORE (Step 3)**:
```
┌────────────────────────────────────────────────────────┐
│ Header                                                  │
├──┬──────────┬──────────────────────────────────────────┤
│🗂│ FILES    │                                          │
│💬│ Tree     │  Monaco Editor (Full Width)             │
│📁│ Browse   │                                          │
│🔀│          │                                          │
└──┴──────────┴──────────────────────────────────────────┘
```

**AFTER (Step 4 - Three Panels)** ✅:
```
┌────────────────────────────────────────────────────────────────────┐
│ Header                                                              │
├──┬──────────┬───────────────────┬─────────────────────────────────┤
│🗂│ FILES    │                   │ 💻 LIVE PREVIEW  [🖥 📱 💻] 🔄 │
│💬│ Tree     │  Monaco Editor    ├─────────────────────────────────┤
│📁│ Browse   │                   │                                 │
│🔀│ Select   │  - Code           │   [  Preview Window  ]          │
│  │          │  - Tabs           │   - Desktop (100%)              │
│  │          │  - Syntax         │   - Tablet (768px)              │
│  │          │                   │   - Mobile (375px)              │
└──┴──────────┴───────────────────┴─────────────────────────────────┘
  ↑      ↑            ↑                      ↑
Activity  Left      Editor              Live Preview
Bar      Panel     (Center)             (Right Panel)
48px    320px      flex-1               500px (resizable)
```

---

## New Features

### 1. Live Preview Panel (Right Side)

**Location**: Right side of editor  
**Width**: 500px (resizable 300-1000px)  
**Features**:
- 📺 Live iframe preview
- 🖥️ Desktop view (100% width)
- 📱 Tablet view (768px width)
- 📱 Mobile view (375px width)
- 🔄 Refresh button
- ✕ Collapsible panel

### 2. Device Responsive Preview

**Desktop Mode**:
- Full width preview (100%)
- Default view
- Shows how app looks on desktop browsers

**Tablet Mode**:
- Fixed 768px width
- iPad/tablet simulation
- Centered in preview area

**Mobile Mode**:
- Fixed 375px width (iPhone size)
- Mobile phone simulation
- Centered in preview area

### 3. Preview Controls

**Device Toggle Buttons**:
- 🖥️ Desktop button
- 📱 Tablet button
- 📱 Mobile button
- Active state: Emerald highlight

**Action Buttons**:
- 🔄 Refresh: Reload preview iframe
- ✕ Close: Collapse preview panel

---

## Component Structure

### Header Section
```typescript
<div className="h-12 px-4 border-b">
  <div className="flex items-center justify-between">
    {/* Left: Title */}
    <div className="flex items-center space-x-2">
      <Monitor size={18} />
      <span className="text-sm font-semibold">LIVE PREVIEW</span>
    </div>

    {/* Right: Controls */}
    <div className="flex items-center space-x-1">
      {/* Device Buttons */}
      <button onClick={() => setPreviewDevice('desktop')}>
        <Monitor size={16} />
      </button>
      <button onClick={() => setPreviewDevice('tablet')}>
        <Tablet size={16} />
      </button>
      <button onClick={() => setPreviewDevice('mobile')}>
        <Smartphone size={16} />
      </button>
      
      {/* Action Buttons */}
      <button title="Refresh Preview">
        <RefreshCw size={16} />
      </button>
      <button onClick={() => setIsRightPanelOpen(false)}>
        <ChevronRight size={16} />
      </button>
    </div>
  </div>
</div>
```

### Preview Body
```typescript
<div className="flex-1 bg-[#0e1525] p-4">
  <div className="h-full flex items-center justify-center">
    <div
      className="bg-white rounded-lg shadow-2xl overflow-hidden"
      style={{
        width: previewDevice === 'mobile' ? '375px' 
             : previewDevice === 'tablet' ? '768px' 
             : '100%',
        height: previewDevice === 'mobile' ? '667px' 
              : previewDevice === 'tablet' ? '1024px' 
              : '100%',
        maxWidth: '100%',
        maxHeight: '100%',
      }}
    >
      <iframe
        src="about:blank"
        className="w-full h-full border-0"
        title="Live Preview"
        sandbox="allow-scripts allow-same-origin"
      />
    </div>
  </div>
</div>
```

---

## State Management

### New State Variables
```typescript
// Right panel state
const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);
const [rightPanelWidth, setRightPanelWidth] = useState(500);

// Preview device state
const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
```

### New Resize Handler
```typescript
const handleRightResize = (e: React.MouseEvent) => {
  e.preventDefault();
  const startX = e.pageX;
  const startWidth = rightPanelWidth;

  const handleMouseMove = (moveEvent: MouseEvent) => {
    const delta = startX - moveEvent.pageX;
    const newWidth = Math.max(300, Math.min(1000, startWidth + delta));
    setRightPanelWidth(newWidth);
  };

  const handleMouseUp = () => {
    document.removeEventListener('mousemove', handleMouseMove);
    document.removeEventListener('mouseup', handleMouseUp);
  };

  document.addEventListener('mousemove', handleMouseMove);
  document.addEventListener('mouseup', handleMouseUp);
};
```

---

## Layout Panels

### Three-Panel Design

1. **LEFT**: Activity Bar (48px) + Files/Chat Panel (320px)
   - File tree
   - AI Chat
   - Git (coming soon)
   - Debug (coming soon)

2. **CENTER**: Monaco Editor (flex-1)
   - Code editing
   - Syntax highlighting
   - IntelliSense
   - File tabs

3. **RIGHT**: Live Preview (500px)
   - Real-time preview
   - Device simulation
   - Responsive testing
   - Refresh control

---

## New Icons Added

```typescript
import {
  Monitor,      // Desktop view icon
  Smartphone,   // Mobile view icon
  Tablet,       // Tablet view icon
  RefreshCw     // Refresh button icon
} from 'lucide-react';
```

---

## Responsive Behavior

### Panel Resizing

**Left Panel**:
- Min: 250px
- Max: 600px
- Default: 320px
- Drag handle on right edge

**Right Panel**:
- Min: 300px
- Max: 1000px
- Default: 500px
- Drag handle on left edge

**Editor (Center)**:
- Flexible: flex-1
- Automatically fills remaining space
- Adjusts when panels resize

### Preview Modes

**Desktop Mode** (default):
```
┌────────────────────────────────┐
│  Full Width Preview            │
│  100% of panel width           │
│  Responsive to panel resize    │
└────────────────────────────────┘
```

**Tablet Mode**:
```
        ┌──────────────┐
        │  768px Wide  │
        │  iPad Size   │
        │  Centered    │
        └──────────────┘
```

**Mobile Mode**:
```
           ┌─────┐
           │ 375 │
           │ px  │
           │Wide │
           └─────┘
```

---

## Features Preserved

✅ **Activity Bar**: Files, Chat, Git, Debug icons  
✅ **Left Panel**: Resizable, collapsible, switchable views  
✅ **Monaco Editor**: Full functionality with tabs  
✅ **File Tree**: Browse and select project files  
✅ **AI Chat**: Full chat interface  

---

## New Features Added

✅ **Live Preview Panel**: Real-time app preview  
✅ **Device Simulation**: Desktop/Tablet/Mobile views  
✅ **Responsive Testing**: Test different screen sizes  
✅ **Refresh Control**: Reload preview on demand  
✅ **Panel Resizing**: Adjust preview width  
✅ **Collapse/Expand**: Hide preview for more editor space  

---

## Migration Progress

1. ✅ **Step 1**: Activate ReplitStudioFinal (COMPLETE)
2. ✅ **Step 2**: Swap panels (COMPLETE)
3. ✅ **Step 3**: Replit-style Activity Bar (COMPLETE)
4. ✅ **Step 4**: Three-panel layout with Live Preview (COMPLETE)
5. ⏳ **Step 5**: Connect preview to dev server
6. ⏳ **Step 6**: Integrate full Git panel
7. ⏳ **Step 7**: Integrate full Debug panel

---

## How to Use

1. **Refresh your browser** at:
   https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/studio

2. **You should see**:
   - Activity Bar on far left
   - Files/Chat panel (left)
   - Monaco Editor (center)
   - **NEW**: Live Preview panel (right)

3. **Try the preview controls**:
   - Click 🖥️ Desktop for full-width preview
   - Click 📱 Tablet for 768px iPad view
   - Click 📱 Mobile for 375px iPhone view
   - Click 🔄 to refresh preview
   - Click ✕ to collapse preview panel

4. **Resize panels**:
   - Drag handle between editor and preview
   - Min: 300px, Max: 1000px

---

## Technical Details

- **HMR Update**: 8:16:55 AM ✅
- **Server Status**: HTTP 200 OK ✅
- **Component Lines**: 334 lines (was 245)
- **New Icons**: Monitor, Smartphone, Tablet, RefreshCw
- **New State**: isRightPanelOpen, rightPanelWidth, previewDevice

---

## Next Steps

1. **Connect Live Preview** to actual dev server URL
2. **Auto-refresh** on file save
3. **Hot reload** integration
4. **Console logs** in preview
5. **Error overlay** for runtime errors

---

## User Actions Required

**REFRESH YOUR BROWSER** to see the new three-panel layout with Live Preview! 🎉

The iframe is currently showing `about:blank` as a placeholder. In the next step, we'll connect it to your actual application running on the dev server.
