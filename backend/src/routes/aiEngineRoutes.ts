import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as aiEngineController from '../controllers/aiEngineController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * AI Engine Routes
 * Comprehensive integration with Axiom AI Engine (Option A)
 * 
 * Provides endpoints for:
 * - APB (Autonomous Project Builder) operations
 * - Agent execution and management
 * - Council debate and decision making
 * - Self-healing and debugging
 * - Memory management
 * - Explainability and visualization
 * - Health monitoring
 */

const router = Router();

// All AI Engine routes require authentication
router.use(authenticate);

// ============================================================================
// APB (Autonomous Project Builder) Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/apb/start
 * Start a new APB project build
 */
router.post('/apb/start', asyncHandler(aiEngineController.startAPBBuild));

/**
 * GET /api/ai-engine/apb/status/:projectId
 * Get APB build status for a project
 */
router.get('/apb/status/:projectId', asyncHandler(aiEngineController.getAPBStatus));

/**
 * POST /api/ai-engine/apb/cancel/:projectId
 * Cancel an ongoing APB build
 */
router.post('/apb/cancel/:projectId', asyncHandler(aiEngineController.cancelAPBBuild));

/**
 * GET /api/ai-engine/apb/phases/:projectId
 * Get detailed phase information for APB build
 */
router.get('/apb/phases/:projectId', asyncHandler(aiEngineController.getAPBPhases));

// ============================================================================
// Agent Execution Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/agents/execute
 * Execute a specific agent with a task
 */
router.post('/agents/execute', asyncHandler(aiEngineController.executeAgent));

/**
 * GET /api/ai-engine/agents/status
 * Get status of all agents
 */
router.get('/agents/status', asyncHandler(aiEngineController.getAgentsStatus));

/**
 * GET /api/ai-engine/agents/history/:agentType
 * Get execution history for a specific agent type
 */
router.get('/agents/history/:agentType', asyncHandler(aiEngineController.getAgentHistory));

/**
 * GET /api/ai-engine/agents/metrics
 * Get performance metrics for all agents
 */
router.get('/agents/metrics', asyncHandler(aiEngineController.getAgentMetrics));

// ============================================================================
// Council & Collaboration Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/council/debate
 * Start a council debate on a topic
 */
router.post('/council/debate', asyncHandler(aiEngineController.startCouncilDebate));

/**
 * GET /api/ai-engine/council/session/:sessionId
 * Get council session details and results
 */
router.get('/council/session/:sessionId', asyncHandler(aiEngineController.getCouncilSession));

/**
 * GET /api/ai-engine/council/history
 * Get council debate history
 */
router.get('/council/history', asyncHandler(aiEngineController.getCouncilHistory));

/**
 * GET /api/ai-engine/council/decisions/:projectId
 * Get all council decisions for a project
 */
router.get('/council/decisions/:projectId', asyncHandler(aiEngineController.getCouncilDecisions));

// ============================================================================
// Self-Healing & Debugging Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/healing/analyze
 * Analyze an error and suggest fixes
 */
router.post('/healing/analyze', asyncHandler(aiEngineController.analyzeError));

/**
 * POST /api/ai-engine/healing/execute
 * Execute autonomous healing for detected issues
 */
router.post('/healing/execute', asyncHandler(aiEngineController.executeHealing));

/**
 * GET /api/ai-engine/healing/status/:sessionId
 * Get healing session status
 */
router.get('/healing/status/:sessionId', asyncHandler(aiEngineController.getHealingStatus));

/**
 * GET /api/ai-engine/healing/history/:projectId
 * Get healing history for a project
 */
router.get('/healing/history/:projectId', asyncHandler(aiEngineController.getHealingHistory));

/**
 * GET /api/ai-engine/healing/metrics/:projectId
 * Get self-healing metrics and trends
 */
router.get('/healing/metrics/:projectId', asyncHandler(aiEngineController.getHealingMetrics));

/**
 * POST /api/ai-engine/debug/start
 * Start autonomous debugging session
 */
router.post('/debug/start', asyncHandler(aiEngineController.startDebugging));

/**
 * GET /api/ai-engine/debug/session/:sessionId
 * Get debugging session details
 */
router.get('/debug/session/:sessionId', asyncHandler(aiEngineController.getDebugSession));

// ============================================================================
// Memory Management Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/memory/store
 * Store a memory entry
 */
router.post('/memory/store', asyncHandler(aiEngineController.storeMemory));

/**
 * POST /api/ai-engine/memory/query
 * Query memories with filters and similarity search
 */
router.post('/memory/query', asyncHandler(aiEngineController.queryMemories));

/**
 * GET /api/ai-engine/memory/project/:projectId
 * Get all memories for a project
 */
router.get('/memory/project/:projectId', asyncHandler(aiEngineController.getProjectMemories));

/**
 * GET /api/ai-engine/memory/agent/:agentType
 * Get memories for a specific agent
 */
router.get('/memory/agent/:agentType', asyncHandler(aiEngineController.getAgentMemories));

/**
 * POST /api/ai-engine/memory/patterns/extract
 * Extract patterns from stored memories
 */
router.post('/memory/patterns/extract', asyncHandler(aiEngineController.extractMemoryPatterns));

/**
 * GET /api/ai-engine/memory/insights/:projectId
 * Get insights from project memories
 */
router.get('/memory/insights/:projectId', asyncHandler(aiEngineController.getMemoryInsights));

// ============================================================================
// Decision Tracking & Explainability Endpoints
// ============================================================================

/**
 * GET /api/ai-engine/decisions/:decisionId
 * Get detailed explanation for a decision
 */
router.get('/decisions/:decisionId', asyncHandler(aiEngineController.getDecisionExplanation));

/**
 * GET /api/ai-engine/decisions/project/:projectId
 * Get all decisions for a project
 */
router.get('/decisions/project/:projectId', asyncHandler(aiEngineController.getProjectDecisions));

/**
 * POST /api/ai-engine/decisions/compare
 * Compare multiple decisions
 */
router.post('/decisions/compare', asyncHandler(aiEngineController.compareDecisions));

/**
 * POST /api/ai-engine/decisions/what-if
 * Perform what-if analysis on a decision
 */
router.post('/decisions/what-if', asyncHandler(aiEngineController.whatIfAnalysis));

/**
 * GET /api/ai-engine/visualizations/:decisionId
 * Get decision visualization in various formats
 */
router.get('/visualizations/:decisionId', asyncHandler(aiEngineController.getDecisionVisualization));

/**
 * GET /api/ai-engine/decisions/patterns
 * Get decision patterns and trends
 */
router.get('/decisions/patterns', asyncHandler(aiEngineController.getDecisionPatterns));

// ============================================================================
// Quality & Security Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/quality/analyze
 * Analyze code quality for a project
 */
router.post('/quality/analyze', asyncHandler(aiEngineController.analyzeCodeQuality));

/**
 * POST /api/ai-engine/security/scan
 * Perform security scan on code
 */
router.post('/security/scan', asyncHandler(aiEngineController.performSecurityScan));

/**
 * POST /api/ai-engine/compliance/check
 * Check compliance against standards
 */
router.post('/compliance/check', asyncHandler(aiEngineController.checkCompliance));

/**
 * POST /api/ai-engine/tests/generate
 * Generate test cases for code
 */
router.post('/tests/generate', asyncHandler(aiEngineController.generateTests));

/**
 * POST /api/ai-engine/tests/run
 * Run tests in sandbox environment
 */
router.post('/tests/run', asyncHandler(aiEngineController.runTests));

// ============================================================================
// Monitoring & Health Endpoints
// ============================================================================

/**
 * GET /api/ai-engine/health
 * Get AI Engine health status
 */
router.get('/health', asyncHandler(aiEngineController.getHealthStatus));

/**
 * GET /api/ai-engine/health/project/:projectId
 * Get health metrics for a specific project
 */
router.get('/health/project/:projectId', asyncHandler(aiEngineController.getProjectHealth));

/**
 * GET /api/ai-engine/metrics
 * Get comprehensive AI Engine metrics
 */
router.get('/metrics', asyncHandler(aiEngineController.getAIEngineMetrics));

/**
 * GET /api/ai-engine/stats
 * Get AI Engine statistics
 */
router.get('/stats', asyncHandler(aiEngineController.getAIEngineStats));

// ============================================================================
// Configuration & Policy Endpoints
// ============================================================================

/**
 * POST /api/ai-engine/policy/evaluate
 * Evaluate a request against policies
 */
router.post('/policy/evaluate', asyncHandler(aiEngineController.evaluatePolicy));

/**
 * GET /api/ai-engine/policy/list
 * Get all active policies
 */
router.get('/policy/list', asyncHandler(aiEngineController.listPolicies));

/**
 * POST /api/ai-engine/policy/create
 * Create a new policy
 */
router.post('/policy/create', asyncHandler(aiEngineController.createPolicy));

export default router;
