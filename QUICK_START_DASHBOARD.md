# Axiom Dashboard - Quick Start Guide 🚀

## Access Dashboard

**URL**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/studio

**Steps**:
1. Navigate to `/studio` route
2. Click **Dashboard** button (top-right of Workspace Header)
3. Menu appears with 11 sections
4. Click any section to view content

---

## Available Sections

### ✅ Fully Implemented (4 sections)

| Section | Description | Key Features |
|---------|-------------|--------------|
| **Overview** | App health dashboard | Stats, quick actions, activity feed |
| **Users** | User management | User table, search, roles, actions |
| **Security** | Security compliance | 95% score, checklist, auth methods |
| **Settings** | App configuration | General, theme, database, API config |

### 🔄 Coming Soon (7 sections)

- **Data** - Database management
- **Analytics** - Metrics dashboard
- **Domains** - Domain configuration
- **Code** - Repository management
- **Agents** - AI agent config
- **Logs** - System logs viewer
- **API** - API key management

---

## Quick Actions

### Toggle Dashboard
```
Click [Dashboard] button → Menu appears
Click again → Menu hides, Live Preview returns
```

### Navigate Sections
```
Menu Item → Corresponding Section
Overview → AppOverview component
Users → UsersSection component
Security → SecuritySection component
Settings → AppSettingsSection component
Others → "Coming soon" placeholder
```

### Keyboard Shortcuts (General)
```
Cmd/Ctrl + Shift + F → Global Search
Cmd/Ctrl + Shift + P → Command Palette
Cmd/Ctrl + `         → Toggle Terminal
```

---

## Component Files

```
frontend/src/components/studio/
├── AxiomStudioFinal.tsx              # Main container
└── dashboard/
    ├── AppOverview.tsx                # Section 1
    ├── UsersSection.tsx               # Section 2
    ├── SecuritySection.tsx            # Section 3
    └── AppSettingsSection.tsx         # Section 4
```

---

## Development Commands

### Build & Deploy
```bash
cd /home/user/axiom-monorepo/frontend

# Build
npm run build

# Start with PM2
pm2 start ecosystem.config.cjs

# Check status
pm2 list

# View logs
pm2 logs axiom-frontend --nostream

# Restart
fuser -k 3000/tcp 2>/dev/null || true
pm2 restart axiom-frontend
```

### Git Operations
```bash
cd /home/user/axiom-monorepo

# Check status
git status

# Add changes
git add frontend/src/components/studio/dashboard/

# Commit
git commit -m "feat: Add new dashboard feature"

# View history
git log --oneline -5
```

---

## Design System

### Colors
- **Primary**: Emerald (`emerald-500/600`)
- **Background**: Dark Navy (`#0e1525`, `#1c2333`)
- **Text**: Light Gray (`gray-300/400`)
- **Success**: Green (`emerald-400`)
- **Warning**: Orange (`orange-400`)
- **Error**: Red (`red-400`)

### Typography
- **Headers**: `text-lg font-semibold`
- **Body**: `text-sm text-gray-400`
- **Labels**: `text-xs text-gray-500`

### Spacing
- **Page**: `p-6`
- **Sections**: `space-y-6`
- **Grid**: `gap-6`

### Icons
- Library: Lucide React
- UI size: 16-20px
- Placeholder: 48px

---

## API Integration (Future)

### Expected Endpoints
```typescript
// Overview
GET /api/projects/:id/overview
Response: { stats, activities }

// Users
GET /api/projects/:id/users
Response: { users[], total, active }

// Security
GET /api/projects/:id/security
Response: { score, checks, authMethods }

// Settings
GET /api/projects/:id/settings
PUT /api/projects/:id/settings
Response: { config }
```

---

## Troubleshooting

### Dashboard menu not showing
- Ensure `showDashboard` state is true
- Check console for errors
- Verify Dashboard button has emerald background

### Section not rendering
- Check `workspaceView` state value
- Verify component import paths
- Check browser console for errors

### Build errors
```bash
# Clean and rebuild
cd /home/user/axiom-monorepo/frontend
rm -rf dist node_modules/.vite
npm run build
```

### Port already in use
```bash
# Kill existing process
fuser -k 3000/tcp 2>/dev/null || true

# Or use PM2
pm2 delete axiom-frontend
pm2 start ecosystem.config.cjs
```

---

## Documentation

- **Technical Spec**: `frontend/STANDARD_PROJECT_STRUCTURE.md`
- **Visual Guide**: `frontend/DASHBOARD_VISUAL_GUIDE.md`
- **Complete Summary**: `INTEGRATION_COMPLETE_SUMMARY.md`
- **This Guide**: `QUICK_START_DASHBOARD.md`

---

## Contact & Support

**Project**: Axiom Studio
**Component**: Dashboard Integration
**Version**: 1.0.0
**Last Updated**: 2025-10-28

---

## Status

✅ **COMPLETE AND DEPLOYED**

- 4 sections fully implemented
- 7 placeholders ready for future development
- Fully tested and documented
- Git commits completed
- Service running and accessible

**Public URL**: https://3000-iuq8ypftvzh4d8sjoal10-ad490db5.sandbox.novita.ai/studio
