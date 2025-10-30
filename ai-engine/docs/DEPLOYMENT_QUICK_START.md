# APB Deployment - Quick Start Guide

**🚀 Automated Deployment is Now Live!**

The Autonomous Project Builder now automatically deploys projects to Cloudflare Pages, Vercel, or Netlify.

---

## For End Users

### What You Get

When you request a project build, APB now:
1. Generates your code
2. Installs dependencies
3. Initializes git repository
4. **Deploys to Cloudflare Pages** ⭐ NEW
5. **Returns a live URL** ⭐ NEW

### Example

**Request**:
```typescript
POST /api/apb/build
{
  "requirements": "Create a todo app with React",
  "techStack": ["React", "TypeScript", "Hono"],
  "targetPlatform": "web"
}
```

**Response**:
```json
{
  "projectId": "proj-abc123",
  "status": "completed",
  "progress": 100,
  "deploymentUrl": "https://random-hash.proj-abc123.pages.dev",
  "deploymentStatus": "success"
}
```

**Result**: Your app is live and accessible immediately! 🎉

---

## For Developers

### Setup (5 minutes)

#### 1. Get Cloudflare API Token

```bash
# Visit: https://dash.cloudflare.com/profile/api-tokens
# Create token with "Cloudflare Pages - Edit" permissions
# Copy the token
```

#### 2. Set Environment Variable

**Development**:
```bash
# Add to .env file
echo "CLOUDFLARE_API_TOKEN=your_token_here" >> .env
```

**Production**:
```bash
# Add to your deployment platform
export CLOUDFLARE_API_TOKEN=your_token_here
```

#### 3. Restart AI Engine

```bash
cd axiom-monorepo/ai-engine
npm run dev
```

That's it! Deployment is now automated.

---

## How It Works

### Deployment Flow

```
APB Build Request
    ↓
1. Blueprint Phase (5-15%)
    ↓
2. Scaffolding Phase (15-45%)
   → npm install ✅
    ↓
3. Implementation Phase (45-75%)
   → git init + commit ✅
    ↓
4. Quality Phase (75-85%)
    ↓
5. Deployment Phase (85-98%)
   → Generate K8s/Docker configs (85-90%)
   → npm run build (92-93%)
   → wrangler pages deploy (93-96%)
   → Store URL in database ✅
    ↓
6. Completion Phase (98-100%)
    ↓
✅ DEPLOYED URL RETURNED
```

### Under the Hood

**DeploymentService** handles:
- Build execution (`npm run build`)
- Platform-specific deployment commands
- URL extraction from deployment output
- Database updates with deployment info
- Error handling and retries

**CommandExecutor** provides:
- Safe system command execution
- Timeout protection (5 minutes)
- Cross-platform compatibility
- Detailed error logging

---

## Deployment Platforms

### Cloudflare Pages (Default)

**Why**: Fast, free tier, edge network, great for Hono apps

**Requirements**:
- `CLOUDFLARE_API_TOKEN` environment variable
- Project with `npm run build` script
- Generates `dist/` directory

**Output**:
```
✅ Deployed to Cloudflare Pages
URL: https://random-hash.project-name.pages.dev
```

### Vercel (Optional)

**Setup**:
```bash
npm install -g vercel
export VERCEL_TOKEN=your_token
```

**Usage**: Set `deploymentTarget: 'vercel'` in blueprint

### Netlify (Optional)

**Setup**:
```bash
npm install -g netlify-cli
export NETLIFY_AUTH_TOKEN=your_token
export NETLIFY_SITE_ID=your_site_id
```

**Usage**: Set `deploymentTarget: 'netlify'` in blueprint

---

## Database Schema

### Project Model

```prisma
model Project {
  // ... existing fields ...
  deploymentUrl    String?   @map("deployment_url")
  deploymentStatus String?   @map("deployment_status")
  // ... existing fields ...
}
```

### Deployment Status Values

- `null`: Not deployed yet
- `"pending"`: Deployment in progress
- `"success"`: Deployed successfully
- `"failed"`: Deployment failed (non-critical)
- `"error"`: Deployment error (exception)

### Checkpoint Created

After successful deployment:
```json
{
  "name": "deployed",
  "snapshot": {
    "platform": "cloudflare-pages",
    "url": "https://proj-123.pages.dev",
    "buildTime": 45000,
    "deployTime": 30000,
    "totalTime": 75000,
    "timestamp": "2025-10-27T14:42:33.000Z"
  }
}
```

---

## API Reference

### DeploymentService

```typescript
class DeploymentService {
  /**
   * Deploy project to platform
   * @param projectId - Project identifier
   * @param projectDir - Full path to project directory
   * @param platform - Target platform
   * @returns Deployment result with URL
   */
  async deploy(
    projectId: string,
    projectDir: string,
    platform: DeploymentPlatform
  ): Promise<DeploymentResult>
}
```

### DeploymentResult

```typescript
interface DeploymentResult {
  success: boolean;        // true if deployed
  url: string;             // https://project.pages.dev
  platform: string;        // 'cloudflare-pages'
  buildTime: number;       // milliseconds
  deployTime: number;      // milliseconds
  totalTime: number;       // milliseconds
  error?: string;          // error message if failed
}
```

---

## Troubleshooting

### Deployment Fails

**Check Environment Variables**:
```bash
echo $CLOUDFLARE_API_TOKEN
# Should output your token
```

**Check Build Script**:
```bash
cd projects/your-project-id
npm run build
# Should create dist/ directory
```

**Check Logs**:
```typescript
// In PostgreSQL
SELECT * FROM build_logs 
WHERE project_id = 'your-project-id' 
ORDER BY created_at DESC 
LIMIT 10;
```

### No Deployment URL

**Possible Causes**:
1. Missing API token → Set `CLOUDFLARE_API_TOKEN`
2. Build failed → Check `npm run build` works locally
3. Deployment phase skipped → Check APB progress logs

**Solution**:
```bash
# Manual deployment
cd projects/your-project-id
npm run build
npx wrangler pages deploy dist
```

### Permission Denied

**Issue**: API token lacks permissions

**Solution**:
1. Go to https://dash.cloudflare.com/profile/api-tokens
2. Edit token
3. Add "Cloudflare Pages - Edit" permission
4. Save and update environment variable

---

## Testing

### Local Testing

```bash
# 1. Start ai-engine
cd axiom-monorepo/ai-engine
npm run dev

# 2. Trigger APB build (via API or UI)
curl -X POST http://localhost:3000/api/apb/build \
  -H "Content-Type: application/json" \
  -d '{
    "requirements": "Create a simple landing page",
    "techStack": ["HTML", "CSS", "JavaScript"],
    "targetPlatform": "web"
  }'

# 3. Monitor progress
curl http://localhost:3000/api/apb/status/{projectId}

# 4. Check deployment URL
curl http://localhost:3000/api/projects/{projectId}
```

### Verify Deployment

```bash
# Get deployment URL from database
psql $DATABASE_URL -c "
  SELECT id, deployment_url, deployment_status 
  FROM projects 
  WHERE id = 'your-project-id';
"

# Test the deployed app
curl https://your-deployment-url.pages.dev
```

---

## Best Practices

### For Project Templates

**Ensure your generated projects have**:
1. `package.json` with `build` script
2. Build outputs to `dist/` directory
3. `index.html` in `dist/` (for static sites)
4. `.gitignore` includes `node_modules/`

**Example package.json**:
```json
{
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  }
}
```

### For API Tokens

- ✅ Store in environment variables
- ✅ Never commit to git
- ✅ Use minimal required permissions
- ✅ Rotate tokens periodically
- ❌ Don't hardcode in source code
- ❌ Don't share tokens

### For Error Handling

**Deployment is non-critical**:
- Build continues even if deployment fails
- User still gets project files
- Manual deployment is always possible

**Always provide fallback**:
```typescript
if (!deploymentUrl) {
  message = "Project built successfully. Deploy manually with: npm run build && wrangler pages deploy dist"
}
```

---

## Advanced Usage

### Custom Deployment Target

```typescript
// In blueprint generation, specify target
{
  deploymentTarget: 'vercel',  // or 'netlify'
  // ...
}
```

### Skip Deployment

```typescript
// To skip deployment entirely
{
  deploymentTarget: 'none',
  // ...
}
```

### Multiple Environments

```typescript
// Deploy to staging
{
  deploymentTarget: 'cloudflare-pages',
  deploymentBranch: 'staging',
  // ...
}
```

---

## Support

### Documentation

- **Full Phase 1 Documentation**: `PHASE_1_DEPLOYMENT_COMPLETE.md`
- **CommandExecutor**: `PHASE_1_IMPLEMENTATION_COMPLETE.md`
- **Strategic Assessment**: `STRATEGIC_ASSESSMENT_AUTONOMOUS_CAPABILITY.md`

### Getting Help

**For deployment issues**:
1. Check environment variables
2. Review build logs in database
3. Test build locally: `npm run build`
4. Check Cloudflare dashboard for deployment status

**For bugs or feature requests**:
- Create issue in axiom-monorepo
- Include project ID and error logs
- Attach relevant checkpoint snapshots

---

## Success Indicators

**Deployment is working when you see**:

1. ✅ Progress reaches 96% (deployment complete)
2. ✅ Database has `deployment_url` populated
3. ✅ Database has `deployment_status = 'success'`
4. ✅ Checkpoint named 'deployed' exists
5. ✅ Visiting URL shows your application

**Example Success**:
```
Project: proj-abc123
Status: completed
Progress: 100%
URL: https://abc123-xyz789.proj-abc123.pages.dev ✅
Status: success ✅
```

---

**Last Updated**: October 27, 2025  
**Version**: 1.0  
**Status**: Production Ready 🚀
