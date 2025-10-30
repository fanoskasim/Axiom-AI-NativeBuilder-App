# Axiom Deployment Guide

## Prerequisites

- Docker and Docker Compose
- PostgreSQL 15+ with pgvector extension
- Redis 7+
- Node.js >= 18.0.0
- Google Gemini API Key
- (Optional) Kubernetes cluster for production deployment

## Environment Configuration

### 1. Backend Environment Variables

Create `backend/.env`:

```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://user:password@hostname:5432/axiom
REDIS_URL=redis://hostname:6379
JWT_SECRET=your-super-secret-jwt-key-min-32-characters
JWT_EXPIRY=24h
AI_ENGINE_URL=http://ai-engine:4000
GEMINI_API_KEY=your-gemini-api-key
LOG_LEVEL=info
CORS_ORIGIN=https://your-frontend-domain.com
```

### 2. AI Engine Environment Variables

Create `ai-engine/.env`:

```env
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://user:password@hostname:5432/axiom
REDIS_URL=redis://hostname:6379
GEMINI_API_KEY=your-gemini-api-key
LOG_LEVEL=info
```

### 3. Frontend Environment Variables

Create `frontend/.env`:

```env
VITE_API_URL=https://api.your-domain.com/api
VITE_WS_URL=wss://api.your-domain.com
```

## Local Development with Docker Compose

### 1. Set up environment

```bash
# Copy example env files
cp backend/.env.example backend/.env
cp ai-engine/.env.example ai-engine/.env

# Edit and add your GEMINI_API_KEY
nano backend/.env
nano ai-engine/.env
```

### 2. Start all services

```bash
docker-compose up -d
```

### 3. Run database migrations

```bash
cd backend
npx prisma migrate dev
npx prisma generate
```

### 4. Access services

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- AI Engine: http://localhost:4000 (internal)
- PostgreSQL: localhost:5432
- Redis: localhost:6379

### 5. View logs

```bash
docker-compose logs -f backend
docker-compose logs -f ai-engine
docker-compose logs -f frontend
```

## Production Deployment

### Option 1: Docker Compose Production

1. **Build production images**
   ```bash
   docker-compose -f infra/docker/docker-compose.prod.yml build
   ```

2. **Deploy**
   ```bash
   docker-compose -f infra/docker/docker-compose.prod.yml up -d
   ```

### Option 2: Kubernetes Deployment

1. **Create namespace**
   ```bash
   kubectl apply -f infra/k8s/00-namespace.yml
   ```

2. **Configure secrets**
   ```bash
   # Edit the secrets file with your values
   nano infra/k8s/01-secrets.yml
   
   # Apply secrets
   kubectl apply -f infra/k8s/01-secrets.yml
   ```

3. **Deploy services**
   ```bash
   # Deploy in order
   kubectl apply -f infra/k8s/02-configmaps.yml
   kubectl apply -f infra/k8s/03-postgres.yml
   kubectl apply -f infra/k8s/04-redis.yml
   kubectl apply -f infra/k8s/05-backend.yml
   kubectl apply -f infra/k8s/06-ai-engine.yml
   kubectl apply -f infra/k8s/07-frontend.yml
   ```

4. **Verify deployment**
   ```bash
   kubectl get pods -n axiom
   kubectl get services -n axiom
   ```

5. **Check logs**
   ```bash
   kubectl logs -f deployment/axiom-backend -n axiom
   kubectl logs -f deployment/axiom-ai-engine -n axiom
   kubectl logs -f deployment/axiom-frontend -n axiom
   ```

## Database Setup

### PostgreSQL with pgvector

1. **Install pgvector extension**
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```

2. **Run migrations**
   ```bash
   cd backend
   npx prisma migrate deploy
   ```

3. **Verify schema**
   ```bash
   npx prisma studio
   ```

## Monitoring Setup

### Prometheus

1. **Deploy Prometheus**
   ```bash
   kubectl apply -f infra/monitoring/prometheus.yml
   ```

2. **Access Prometheus UI**
   - Port forward: `kubectl port-forward svc/prometheus 9090:9090 -n monitoring`
   - Open: http://localhost:9090

### Grafana

1. **Deploy Grafana**
   ```bash
   kubectl apply -f infra/monitoring/grafana/provisioning/
   ```

2. **Access Grafana**
   - Port forward: `kubectl port-forward svc/grafana 3000:3000 -n monitoring`
   - Open: http://localhost:3000
   - Default credentials: admin/admin

## Health Checks

### Backend Health
```bash
curl http://localhost:3000/health
curl http://localhost:3000/ready
curl http://localhost:3000/live
```

### AI Engine Health
```bash
curl http://localhost:4000/health
```

### Metrics
```bash
curl http://localhost:3000/api/metrics
curl http://localhost:4000/api/metrics
```

## Troubleshooting

### Database Connection Issues

```bash
# Check PostgreSQL is running
docker-compose ps postgres

# View PostgreSQL logs
docker-compose logs postgres

# Test connection
psql postgresql://postgres:postgres@localhost:5432/axiom
```

### Redis Connection Issues

```bash
# Check Redis is running
docker-compose ps redis

# Test connection
redis-cli ping
```

### Build Failures

```bash
# Clean and rebuild
npm run clean
npm install
npm run build
```

### Logs Investigation

```bash
# Backend logs
docker-compose logs -f backend

# AI Engine logs
docker-compose logs -f ai-engine

# Frontend logs
docker-compose logs -f frontend
```

## Scaling

### Horizontal Scaling (Kubernetes)

```bash
# Scale backend
kubectl scale deployment axiom-backend --replicas=3 -n axiom

# Scale AI engine
kubectl scale deployment axiom-ai-engine --replicas=2 -n axiom
```

### Vertical Scaling

Edit resource limits in Kubernetes manifests:

```yaml
resources:
  requests:
    memory: "512Mi"
    cpu: "500m"
  limits:
    memory: "2Gi"
    cpu: "2000m"
```

## Backup and Recovery

### Database Backup

```bash
# Backup
pg_dump -U postgres -h localhost axiom > axiom_backup.sql

# Restore
psql -U postgres -h localhost axiom < axiom_backup.sql
```

### Redis Backup

```bash
# Backup (Redis AOF is enabled by default)
docker-compose exec redis redis-cli BGSAVE

# Copy backup
docker cp axiom-redis:/data/dump.rdb ./redis_backup.rdb
```

## Security Checklist

- [ ] Change all default passwords
- [ ] Use strong JWT secret (min 32 characters)
- [ ] Enable HTTPS/TLS for all services
- [ ] Configure firewall rules
- [ ] Enable rate limiting
- [ ] Set up audit logging
- [ ] Regular security scans
- [ ] Keep dependencies updated
- [ ] Use Kubernetes Secrets for sensitive data
- [ ] Enable RBAC in Kubernetes

## Performance Optimization

1. **Database Indexing**: Already configured in Prisma schema
2. **Redis Caching**: Implement caching for frequently accessed data
3. **Connection Pooling**: Prisma handles this automatically
4. **CDN**: Use CDN for frontend static assets
5. **Load Balancing**: Configure Kubernetes Ingress

## Support

For issues and questions:
- Check logs first
- Review this deployment guide
- Open an issue on GitHub
- Contact: support@axiom.dev

---

**Last Updated**: 2025-01-22
