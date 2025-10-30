import { Request, Response } from 'express';
import { logger, ErrorCode } from '@axiom/shared-layer';
import { AppError } from '../middleware/errorHandler';
import axios, { AxiosError } from 'axios';
import env from '../config/env';
import prisma from '../config/database';

/**
 * AI Engine Controller
 * Interfaces with the Axiom AI Engine for all autonomous operations
 */

const AI_ENGINE_URL = env.AI_ENGINE_URL || 'http://localhost:3001';
const AI_ENGINE_API_KEY = env.AI_ENGINE_API_KEY;

/**
 * Helper function to make AI Engine requests
 */
async function makeAIEngineRequest(
  method: 'get' | 'post',
  path: string,
  data?: any,
  timeout: number = 30000
) {
  try {
    const config = {
      method,
      url: `${AI_ENGINE_URL}${path}`,
      headers: {
        'Content-Type': 'application/json',
        ...(AI_ENGINE_API_KEY && { 'X-API-Key': AI_ENGINE_API_KEY }),
      },
      ...(data && { data }),
      timeout,
    };

    const response = await axios(config);
    return response.data;
  } catch (error) {
    if (axios.isAxiosError(error)) {
      const axiosError = error as AxiosError;
      logger.error('AI Engine request failed', {
        path,
        status: axiosError.response?.status,
        message: axiosError.message,
      });

      if (axiosError.code === 'ECONNREFUSED') {
        throw new AppError(
          503,
          ErrorCode.SERVICE_UNAVAILABLE,
          'AI Engine is not responding'
        );
      }

      if (axiosError.response?.status === 404) {
        throw new AppError(
          404,
          ErrorCode.NOT_FOUND,
          'AI Engine endpoint not found'
        );
      }

      throw new AppError(
        axiosError.response?.status || 500,
        ErrorCode.INTERNAL_ERROR,
        'AI Engine request failed',
        { details: axiosError.message }
      );
    }

    throw error;
  }
}

/**
 * Helper function to verify project access
 */
async function verifyProjectAccess(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== userId && project.visibility === 'private') {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  return project;
}

// ============================================================================
// APB (Autonomous Project Builder) Controllers
// ============================================================================

export async function startAPBBuild(req: Request, res: Response): Promise<void> {
  const { projectId, goal, requirements, preferences } = req.body;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  // Update project status to building
  await prisma.project.update({
    where: { id: projectId },
    data: {
      status: 'blueprint',
      progress: 0,
    },
  });

  const result = await makeAIEngineRequest('post', '/api/internal/apb/start', {
    projectId,
    goal,
    requirements,
    preferences,
  }, 60000); // 60s timeout for APB start

  res.json({
    success: true,
    data: result,
  });
}

export async function getAPBStatus(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/apb/status/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function cancelAPBBuild(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  // Update project status
  await prisma.project.update({
    where: { id: projectId },
    data: { status: 'paused' },
  });

  const result = await makeAIEngineRequest('post', `/api/internal/apb/cancel`, {
    projectId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function getAPBPhases(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/apb/phases/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Agent Execution Controllers
// ============================================================================

export async function executeAgent(req: Request, res: Response): Promise<void> {
  const { agentType, task, context, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/agents/execute', {
    agentType,
    task,
    context,
    projectId,
    userId: req.user!.userId,
  }, 120000); // 2 minute timeout for agent execution

  res.json({
    success: true,
    data: result,
  });
}

export async function getAgentsStatus(req: Request, res: Response): Promise<void> {
  const result = await makeAIEngineRequest('get', '/api/internal/agents/status');

  res.json({
    success: true,
    data: result,
  });
}

export async function getAgentHistory(req: Request, res: Response): Promise<void> {
  const { agentType } = req.params;
  const { limit = 50, offset = 0 } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/agents/history/${agentType}?limit=${limit}&offset=${offset}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function getAgentMetrics(req: Request, res: Response): Promise<void> {
  const result = await makeAIEngineRequest('get', '/api/internal/agents/metrics');

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Council & Collaboration Controllers
// ============================================================================

export async function startCouncilDebate(req: Request, res: Response): Promise<void> {
  const { topic, description, context, requiredAgents, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/council/debate', {
    topic,
    description,
    context,
    requiredAgents,
    projectId,
  }, 180000); // 3 minute timeout for debates

  res.json({
    success: true,
    data: result,
  });
}

export async function getCouncilSession(req: Request, res: Response): Promise<void> {
  const { sessionId } = req.params;

  const result = await makeAIEngineRequest('get', `/api/internal/council/session/${sessionId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function getCouncilHistory(req: Request, res: Response): Promise<void> {
  const { limit = 50, offset = 0 } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/council/history?limit=${limit}&offset=${offset}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function getCouncilDecisions(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/council/decisions/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Self-Healing & Debugging Controllers
// ============================================================================

export async function analyzeError(req: Request, res: Response): Promise<void> {
  const { error, codeContext, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/debugging/analyze', {
    error,
    codeContext,
    projectId,
  }, 60000);

  res.json({
    success: true,
    data: result,
  });
}

export async function executeHealing(req: Request, res: Response): Promise<void> {
  const { issues, strategy, projectId } = req.body;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('post', '/api/internal/healing/execute', {
    issues,
    strategy,
    projectId,
  }, 180000); // 3 minute timeout for healing

  res.json({
    success: true,
    data: result,
  });
}

export async function getHealingStatus(req: Request, res: Response): Promise<void> {
  const { sessionId } = req.params;

  const result = await makeAIEngineRequest('get', `/api/internal/healing/status/${sessionId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function getHealingHistory(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/healing/history/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function getHealingMetrics(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/healing/metrics/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function startDebugging(req: Request, res: Response): Promise<void> {
  const { trigger, context, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/debugging/start', {
    trigger,
    context,
    projectId,
  }, 120000);

  res.json({
    success: true,
    data: result,
  });
}

export async function getDebugSession(req: Request, res: Response): Promise<void> {
  const { sessionId } = req.params;

  const result = await makeAIEngineRequest('get', `/api/internal/debugging/session/${sessionId}`);

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Memory Management Controllers
// ============================================================================

export async function storeMemory(req: Request, res: Response): Promise<void> {
  const { type, content, metadata, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/memory/store', {
    type,
    content,
    metadata,
    projectId,
    userId: req.user!.userId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function queryMemories(req: Request, res: Response): Promise<void> {
  const { filters, similarity, limit = 50 } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/memory/query', {
    filters,
    similarity,
    limit,
    userId: req.user!.userId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function getProjectMemories(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const { limit = 100, offset = 0 } = req.query;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/memory/project/${projectId}?limit=${limit}&offset=${offset}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function getAgentMemories(req: Request, res: Response): Promise<void> {
  const { agentType } = req.params;
  const { limit = 50 } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/memory/agent/${agentType}?limit=${limit}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function extractMemoryPatterns(req: Request, res: Response): Promise<void> {
  const { filters, minSupport = 3 } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/memory/patterns', {
    filters,
    minSupport,
    userId: req.user!.userId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function getMemoryInsights(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/memory/insights/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Decision Tracking & Explainability Controllers
// ============================================================================

export async function getDecisionExplanation(req: Request, res: Response): Promise<void> {
  const { decisionId } = req.params;
  const { format = 'technical' } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/decisions/${decisionId}?format=${format}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function getProjectDecisions(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const { limit = 50, offset = 0 } = req.query;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/decisions/project/${projectId}?limit=${limit}&offset=${offset}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function compareDecisions(req: Request, res: Response): Promise<void> {
  const { decisionIds } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/decisions/compare', {
    decisionIds,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function whatIfAnalysis(req: Request, res: Response): Promise<void> {
  const { decisionId, changes } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/decisions/what-if', {
    decisionId,
    changes,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function getDecisionVisualization(req: Request, res: Response): Promise<void> {
  const { decisionId } = req.params;
  const { format = 'mermaid', type = 'decision_tree' } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/visualizations/${decisionId}?format=${format}&type=${type}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function getDecisionPatterns(req: Request, res: Response): Promise<void> {
  const { timeRange = 'week', limit = 10 } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/decisions/patterns?timeRange=${timeRange}&limit=${limit}`
  );

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Quality & Security Controllers
// ============================================================================

export async function analyzeCodeQuality(req: Request, res: Response): Promise<void> {
  const { code, language, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/quality/analyze', {
    code,
    language,
    projectId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function performSecurityScan(req: Request, res: Response): Promise<void> {
  const { code, language, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/security/scan', {
    code,
    language,
    projectId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function checkCompliance(req: Request, res: Response): Promise<void> {
  const { standards, code, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/compliance/check', {
    standards,
    code,
    projectId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function generateTests(req: Request, res: Response): Promise<void> {
  const { code, language, framework, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/tests/generate', {
    code,
    language,
    framework,
    projectId,
  }, 120000);

  res.json({
    success: true,
    data: result,
  });
}

export async function runTests(req: Request, res: Response): Promise<void> {
  const { tests, framework, projectId } = req.body;

  // Verify project access if projectId provided
  if (projectId) {
    await verifyProjectAccess(projectId, req.user!.userId);
  }

  const result = await makeAIEngineRequest('post', '/api/internal/tests/run', {
    tests,
    framework,
    projectId,
  }, 180000);

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Monitoring & Health Controllers
// ============================================================================

export async function getHealthStatus(req: Request, res: Response): Promise<void> {
  const result = await makeAIEngineRequest('get', '/health');

  res.json({
    success: true,
    data: result,
  });
}

export async function getProjectHealth(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;

  // Verify project access
  await verifyProjectAccess(projectId, req.user!.userId);

  const result = await makeAIEngineRequest('get', `/api/internal/health/project/${projectId}`);

  res.json({
    success: true,
    data: result,
  });
}

export async function getAIEngineMetrics(req: Request, res: Response): Promise<void> {
  const result = await makeAIEngineRequest('get', '/api/internal/metrics');

  res.json({
    success: true,
    data: result,
  });
}

export async function getAIEngineStats(req: Request, res: Response): Promise<void> {
  const result = await makeAIEngineRequest('get', '/api/internal/stats');

  res.json({
    success: true,
    data: result,
  });
}

// ============================================================================
// Configuration & Policy Controllers
// ============================================================================

export async function evaluatePolicy(req: Request, res: Response): Promise<void> {
  const { policyType, request, context } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/policy/evaluate', {
    policyType,
    request,
    context,
    userId: req.user!.userId,
  });

  res.json({
    success: true,
    data: result,
  });
}

export async function listPolicies(req: Request, res: Response): Promise<void> {
  const { type, active = true } = req.query;

  const result = await makeAIEngineRequest(
    'get',
    `/api/internal/policy/list?type=${type || ''}&active=${active}`
  );

  res.json({
    success: true,
    data: result,
  });
}

export async function createPolicy(req: Request, res: Response): Promise<void> {
  const { type, name, rules, priority, enabled } = req.body;

  const result = await makeAIEngineRequest('post', '/api/internal/policy/create', {
    type,
    name,
    rules,
    priority,
    enabled,
    createdBy: req.user!.userId,
  });

  res.json({
    success: true,
    data: result,
  });
}
