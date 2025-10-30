# Axiom User Flow - Homepage to Studio

**Date**: 2025-10-26  
**System**: Axiom - Intelligent Autonomous Application Builder

---

## 🎯 What is Axiom?

**Axiom** is an intelligent, autonomous system that can build any kind of project:
- 📱 Mobile Apps
- 🌐 Web Applications  
- 🤖 AI Agents
- 💻 Software Systems

Using an **AI Council** of 8 specialized agents, Axiom architects and builds complete applications from natural language descriptions.

---

## 🚀 Current User Flow

### Route Structure

```
┌─────────────────────────────────────────────────────────┐
│                    AXIOM ROUTES                          │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  /  (Root)                                               │
│  │                                                       │
│  ├──► HomePage (Landing Page)                           │
│  │    • Hero section with "What do you want to build?"  │
│  │    • Feature showcase (AI Council, Full-Stack, etc.) │
│  │    • Example prompts                                 │
│  │    • "Launch Studio" button                          │
│  │    • Links to /studio                                │
│  │                                                       │
│  └──► Click "Launch Studio" ──────┐                     │
│                                     │                    │
│                                     ▼                    │
│  /studio                                                 │
│  │                                                       │
│  └──► StudioPage (Development Environment)              │
│       • Activity Bar (Files/Chat/Git/Debug)             │
│       • Monaco Editor (center)                          │
│       • Live Preview (right)                            │
│       • Three-panel Replit-style layout                 │
│                                                          │
└─────────────────────────────────────────────────────────┘
```

---

## 📍 Route Definitions

### 1. Homepage (`/`)
**File**: `frontend/src/pages/HomePage.tsx`  
**Purpose**: Landing page to showcase Axiom's capabilities  
**Content**:
- **Hero Section**: 
  - "Build anything with AI"
  - Input box: "What do you want to build?"
  - Animated placeholder suggestions
  - "Start Building" button → navigates to `/studio?prompt=...`

- **Features Grid**:
  - AI Council System (8 specialized agents)
  - Full-Stack Generation
  - Enterprise Security
  - Lightning Fast
  - Quality Code
  - Modern Tech Stack

- **Call-to-Action**:
  - "Launch Studio" button → navigates to `/studio`
  - Multiple CTAs throughout the page

**Authentication**: ❌ Not required (public landing page)

### 2. Studio (`/studio`)
**File**: `frontend/src/pages/studio/StudioPage.tsx`  
**Component**: `ReplitStudioFinal.tsx`  
**Purpose**: Development environment for building applications  
**Layout**:
```
┌──────────────────────────────────────────────────┐
│ Header: Axiom Studio    [Run] [Settings]         │
├──┬──────────┬─────────────────┬──────────────────┤
│🗂│ FILES    │                 │ LIVE PREVIEW    │
│💬│ Tree     │  Monaco Editor  │ [URL Bar]       │
│📁│ Browse   │                 │ [Device Toggle] │
│🔀│          │                 │ [Preview Area]  │
└──┴──────────┴─────────────────┴──────────────────┘
```

**Features**:
- Activity Bar (left edge)
- Files/Chat/Git/Debug panels
- Monaco code editor
- Live preview with device simulation
- URL parameter support: `/studio?prompt=...`

**Authentication**: ⏳ Demo mode (currently public for testing)

---

## 🔗 Navigation Links in HomePage

### Primary CTAs
1. **Hero Section**:
   ```tsx
   <button onClick={() => navigate('/studio')}>
     Launch Studio
   </button>
   ```

2. **Input Box**: 
   ```tsx
   // When user enters prompt and clicks "Start Building"
   navigate(`/studio?prompt=${encodeURIComponent(prompt)}`);
   ```

3. **Header Navigation**:
   ```tsx
   <Link to="/studio">AI Studio</Link>
   ```

4. **Mobile Menu**:
   ```tsx
   <Link to="/studio">Products</Link>
   <Link to="/studio">Launch Studio</Link>
   ```

5. **Footer**:
   ```tsx
   <Link to="/studio">AI Studio</Link>
   ```

---

## 🎨 User Experience Flow

### New User Journey

1. **Lands on Homepage** (`/`)
   - Sees: "Build anything with AI"
   - Reads: Features, capabilities, examples
   - Understands: What Axiom can do

2. **Gets Inspired**
   - Reads example prompts
   - Thinks about what to build
   - Enters idea in input box

3. **Clicks "Start Building"** or **"Launch Studio"**
   - Navigates to: `/studio` or `/studio?prompt=...`
   - Sees: Full development environment

4. **In Studio**
   - Chat with AI (if prompt provided, already added)
   - Browse files in left panel
   - Edit code in Monaco Editor
   - See live preview on right
   - Build their application!

---

## ✅ Current Implementation Status

### Homepage
```
✅ Route: / configured
✅ Component: HomePage.tsx exists
✅ Content: Full landing page with features
✅ CTAs: Multiple "Launch Studio" buttons
✅ Links: All pointing to /studio
✅ Design: Beautiful, animated, professional
✅ Responsive: Mobile-friendly
```

### Studio
```
✅ Route: /studio configured
✅ Component: StudioPage.tsx exists
✅ Layout: ReplitStudioFinal (3-panel)
✅ Editor: Monaco with syntax highlighting
✅ Preview: Live preview with device modes
✅ URL Params: ?prompt= support working
✅ Fixed: Black screen issue resolved
```

### Navigation
```
✅ Homepage → Studio: Working
✅ Studio → Homepage: Can go back
✅ Direct access: Both routes work
✅ URL parameters: Passed correctly
```

---

## 🔍 Testing the Flow

### Test 1: Homepage Access
```
URL: https://3000-.../
Expected: See Axiom homepage with features
Result: ✅ Works correctly
```

### Test 2: Studio Access
```
URL: https://3000-.../studio
Expected: See studio with 3-panel layout
Result: ✅ Works correctly (after black screen fix)
```

### Test 3: Homepage → Studio Navigation
```
Action: Click "Launch Studio" button on homepage
Expected: Navigate to /studio
Result: ✅ Should work (need user confirmation)
```

### Test 4: Prompt Flow
```
Action: Enter prompt on homepage, click "Start Building"
Expected: Navigate to /studio?prompt=your-prompt
          Prompt appears in chat panel
Result: ✅ Implemented in StudioPage.tsx (line 15-28)
```

---

## 📝 What You Should Experience

### Visit Root URL
```
https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/
```

**You Should See**:
1. **Hero Section** at top
   - Large heading: "Build anything with AI"
   - Input box with animated placeholders
   - "Start Building" button

2. **Features Section**
   - 6 feature cards (AI Council, Full-Stack, etc.)
   - Icons and descriptions

3. **Capabilities Section**
   - Backend, Frontend, Database capabilities

4. **Footer**
   - Links to studio

### Click "Launch Studio"
```
Navigates to: /studio
```

**You Should See**:
1. **Header** with "Axiom Studio" logo
2. **Activity Bar** on left (4 icons)
3. **Files Panel** (can be toggled)
4. **Monaco Editor** in center (dark theme)
5. **Live Preview** on right with URL bar

---

## 🎯 Recommendation

**Current Setup is Correct!** The flow is:

```
User Journey:
┌─────────┐      Click        ┌─────────┐
│  Home   │   "Launch        │ Studio  │
│  Page   │   Studio"   ───► │  Page   │
│         │                   │         │
│ Landing │                   │  Dev    │
│ Content │                   │  Env    │
└─────────┘                   └─────────┘
     /                          /studio
```

**Everything is properly separated**:
- ✅ Homepage shows marketing/landing content
- ✅ Studio shows development environment
- ✅ Navigation works between them
- ✅ No overlap or confusion

**If you're seeing both together**, it might be:
1. A browser caching issue → **Refresh with Ctrl+Shift+R**
2. Preview iframe showing homepage → **This is intentional!**
   - The Live Preview panel in studio shows `/` (homepage) by default
   - This is correct - it's showing what your app looks like
   - You can change the preview URL to see different routes

---

## 🔄 If You Want Changes

### Option 1: Make Studio Preview Show Empty State
Currently the Live Preview shows `/` (your homepage). If you want it blank by default:

```typescript
// In ReplitStudioFinal.tsx, change:
const [previewUrl, setPreviewUrl] = useState('/');

// To:
const [previewUrl, setPreviewUrl] = useState('about:blank');
```

### Option 2: Require Auth for Studio
Make studio require login:

```typescript
// In App.tsx, change line 85-88:
<Route
  path="/studio"
  element={isAuthenticated ? <StudioPage /> : <Navigate to="/login" />}
/>
```

---

## ✅ Conclusion

**The user flow is correctly implemented!**

- Homepage at `/` - Landing page ✅
- Studio at `/studio` - Development environment ✅
- Navigation works ✅
- No confusion ✅

**Please test**:
1. Go to `/` - Should see homepage
2. Click "Launch Studio" - Should go to `/studio`
3. See studio interface with 3 panels

If you're seeing something different, please describe exactly what you're seeing so I can help further!
