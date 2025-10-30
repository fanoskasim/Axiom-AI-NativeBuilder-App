import { Router } from 'express';
import authRoutes from './authRoutes';
import projectRoutes from './projectRoutes';
import apbRoutes from './apbRoutes';
import aiEngineRoutes from './aiEngineRoutes';
import gitRoutes from './gitRoutes';
import studioRoutes from './studioRoutes';
import debuggerRoutes from './debuggerRoutes';
import { getMetrics } from '@axiom/shared-layer';

/**
 * Main API Router
 * Aggregates all route modules
 */

const router = Router();

// Metrics endpoint (for Prometheus scraping)
router.get('/metrics', async (req, res) => {
  try {
    const metrics = await getMetrics();
    res.set('Content-Type', 'text/plain');
    res.send(metrics);
  } catch (error) {
    res.status(500).send('Error collecting metrics');
  }
});

// Route modules
router.use('/auth', authRoutes);
router.use('/projects', projectRoutes);
router.use('/apb', apbRoutes);
router.use('/ai-engine', aiEngineRoutes);
router.use('/git', gitRoutes);
router.use('/studio', studioRoutes);
router.use('/debugger', debuggerRoutes);

// API info endpoint
router.get('/', (req, res) => {
  res.json({
    name: 'Axiom API',
    version: '1.0.0',
    description: 'Autonomous Application Builder API Gateway',
    endpoints: {
      auth: '/api/auth',
      projects: '/api/projects',
      apb: '/api/apb',
      aiEngine: '/api/ai-engine',
      git: '/api/git',
      studio: '/api/studio',
      debugger: '/api/debugger',
      metrics: '/api/metrics',
    },
    aiEngineCapabilities: {
      apb: 'Autonomous Project Builder with 6-phase lifecycle',
      agents: 'Multi-agent system with 8 specialized agents',
      council: 'Collaborative decision-making through debates',
      healing: 'Autonomous bug detection and fixing',
      memory: 'Cross-context learning and pattern recognition',
      explainability: 'Full transparency into AI decisions',
      quality: 'Code quality analysis and security scanning',
      monitoring: 'Real-time health and performance metrics',
    },
  });
});

export default router;
