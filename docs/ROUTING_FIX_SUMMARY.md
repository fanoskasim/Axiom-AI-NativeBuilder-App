# Axiom Studio - SPA Routing Fix Summary

## 🐛 Problem: 404 Errors on All Routes

**Issue:** After enabling demo mode and removing authentication, users still couldn't access `/studio` route. All routes except `/` returned `404 Not Found`.

**Root Cause:** The `serve` static file server was treating each route as a file path lookup instead of serving the React SPA's `index.html` for all routes (client-side routing).

---

## 🔍 Diagnosis

### Test Results Before Fix:
```bash
GET /         → HTTP 200 ✅
GET /studio   → HTTP 404 ❌
GET /login    → HTTP 404 ❌
GET /projects → HTTP 404 ❌
```

### Why This Happened:
React Router uses **client-side routing** - all routes are handled by JavaScript in the browser. For this to work, the web server must:
1. Serve `index.html` for ALL routes (not just `/`)
2. Let React Router handle the URL routing in the browser

Without SPA mode, `serve` tried to find files at:
- `/studio` → Looking for `dist/studio/index.html` (doesn't exist) → 404
- `/login` → Looking for `dist/login/index.html` (doesn't exist) → 404

---

## ✅ Solution: Enable SPA Mode

### Modified: `ecosystem.config.cjs`

**Before (Non-working):**
```javascript
module.exports = {
  apps: [{
    name: 'axiom-frontend',
    script: 'npx',
    args: 'serve dist -l tcp://0.0.0.0:3000',  // ❌ No SPA mode
    // ...
  }]
};
```

**After (Working):**
```javascript
module.exports = {
  apps: [{
    name: 'axiom-frontend',
    script: 'npx',
    args: 'serve dist -p 3000 -s',  // ✅ -s enables SPA mode
    env: {
      NODE_ENV: 'production',
      HOST: '0.0.0.0'  // Allow external connections
    },
    // ...
  }]
};
```

### Key Flag: `-s` (or `--single`)
This flag tells `serve` to:
- Serve `index.html` for ALL routes
- Allow React Router to handle client-side routing
- Only return 404 for actual missing static assets (JS, CSS, images)

---

## 🧪 Verification

### Test Results After Fix:
```bash
GET /         → HTTP 200 ✅ (serves index.html)
GET /studio   → HTTP 200 ✅ (serves index.html → React Router handles)
GET /login    → HTTP 200 ✅ (serves index.html → React Router handles)
GET /projects → HTTP 200 ✅ (serves index.html → React Router handles)
```

### Content Verification:
```bash
$ curl -s http://localhost:3000/studio | grep title
<title>Axiom - Autonomous Application Builder</title>
```

All routes correctly serve the React app, and React Router takes over to show the appropriate page.

---

## 📊 Server Configuration

### PM2 Process:
```
┌────┬───────────────────┬─────────┬────────┬──────┬───────────┐
│ id │ name              │ mode    │ pid    │ ↺    │ status    │
├────┼───────────────────┼─────────┼────────┼──────┼───────────┤
│ 0  │ axiom-frontend    │ fork    │ 76809  │ 0    │ online    │
└────┴───────────────────┴─────────┴────────┴──────┴───────────┘
```

### Server Configuration:
- **Port:** 3000
- **Host:** 0.0.0.0 (accepts external connections)
- **Mode:** Single Page Application (SPA)
- **Serves:** `dist/index.html` for all routes

---

## 🎯 How It Works Now

### Request Flow:
1. **Browser requests:** `https://domain.com/studio`
2. **Nginx/Proxy forwards to:** `http://localhost:3000/studio`
3. **Serve (SPA mode):** Returns `dist/index.html` (HTTP 200)
4. **Browser loads:** React app + JavaScript bundle
5. **React Router:** Detects `/studio` URL and renders StudioPage component

### What Gets Served:
```
ANY route (/, /studio, /login, /xyz) 
  ↓
dist/index.html (849 B)
  ↓
Loads: dist/assets/index-BSqo1txV.js (887 KB)
Loads: dist/assets/index-C9v_CTOp.css (68 KB)
  ↓
React app initializes
  ↓
React Router matches URL to component
```

---

## 📝 Important Notes

### This Works For:
✅ **All React Router routes** defined in `App.tsx`
✅ **Direct URL access** (e.g., typing `/studio` in browser)
✅ **Browser refresh** on any route (won't lose page)
✅ **Deep links** shared by users

### This Doesn't Affect:
- Static assets (still served from `/assets/`)
- API endpoints (would need separate backend server)
- WebSocket connections (need Socket.io server)

### Production Deployment:
For production (Nginx, Apache, etc.), you need similar configuration:

**Nginx Example:**
```nginx
location / {
    try_files $uri $uri/ /index.html;
}
```

**Apache Example:**
```apache
<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase /
  RewriteRule ^index\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . /index.html [L]
</IfModule>
```

---

## 🚀 Commands

### Restart Server:
```bash
cd /home/user/axiom-monorepo/frontend
pm2 restart axiom-frontend
```

### Test Routes:
```bash
curl -I http://localhost:3000/studio
# Should return: HTTP 200
```

### Check Logs:
```bash
pm2 logs axiom-frontend --nostream
```

### Stop Server:
```bash
pm2 stop axiom-frontend
```

---

## ✅ Status: FIXED

All routes now work correctly:
- ✅ Homepage accessible
- ✅ Studio accessible (no authentication required)
- ✅ All React Router routes functional
- ✅ Direct URL access works
- ✅ Browser refresh works on any route

**Public URL:** https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai

---

**Last Updated:** 2025-10-26 02:20 UTC  
**Status:** ✅ RESOLVED - SPA Routing Working Correctly
