import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as studioController from '../controllers/studioController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Studio Routes
 * Handles IDE-specific operations for Replit-style development environment
 * 
 * Phase 2: ProcessManager integrated (process management is real)
 * Future: Will integrate with TerminalService, SearchService
 */

const router = Router();

// All studio routes require authentication
router.use(authenticate);

// ============================================================================
// STUDIO STATE
// ============================================================================
/**
 * GET /api/studio/:projectId/status
 * Get complete studio state (processes, terminals, logs, preview)
 */
router.get('/:projectId/status', asyncHandler(studioController.getStudioState));

// ============================================================================
// PROCESS MANAGEMENT (Dev Server, Build, Test, Lint)
// ============================================================================
/**
 * POST /api/studio/:projectId/process/start
 * Start a development process
 * Body: { type, command, args, cwd?, port?, env? }
 */
router.post('/:projectId/process/start', asyncHandler(studioController.startProcess));

/**
 * POST /api/studio/:projectId/process/stop
 * Stop a running process
 * Body: { processId, signal? }
 */
router.post('/:projectId/process/stop', asyncHandler(studioController.stopProcess));

/**
 * GET /api/studio/:projectId/process/:processId/status
 * Get status of a specific process
 */
router.get('/:projectId/process/:processId/status', asyncHandler(studioController.getProcessStatus));

/**
 * GET /api/studio/:projectId/logs
 * Get console logs
 * Query: processId?, level?, limit?
 */
router.get('/:projectId/logs', asyncHandler(studioController.getConsoleLogs));

// ============================================================================
// TERMINAL MANAGEMENT (PTY Terminals)
// ============================================================================
/**
 * POST /api/studio/:projectId/terminal
 * Create a new terminal session
 * Body: { name?, cwd?, shell?, cols, rows }
 */
router.post('/:projectId/terminal', asyncHandler(studioController.createTerminal));

/**
 * DELETE /api/studio/:projectId/terminal/:terminalId
 * Delete a terminal session
 */
router.delete('/:projectId/terminal/:terminalId', asyncHandler(studioController.deleteTerminal));

/**
 * POST /api/studio/:projectId/terminal/:terminalId/input
 * Send input to terminal
 * Body: { terminalId, data }
 */
router.post('/:projectId/terminal/:terminalId/input', asyncHandler(studioController.sendTerminalInput));

/**
 * POST /api/studio/:projectId/terminal/:terminalId/resize
 * Resize terminal
 * Body: { terminalId, cols, rows }
 */
router.post('/:projectId/terminal/:terminalId/resize', asyncHandler(studioController.resizeTerminal));

/**
 * GET /api/studio/:projectId/terminal/:terminalId/status
 * Get terminal status
 */
router.get('/:projectId/terminal/:terminalId/status', asyncHandler(studioController.getTerminalStatus));

// ============================================================================
// SEARCH (Find in Files)
// ============================================================================
/**
 * POST /api/studio/:projectId/search
 * Search in project files
 * Body: { query, scope, caseSensitive, wholeWord, useRegex, includePatterns?, excludePatterns?, maxResults? }
 */
router.post('/:projectId/search', asyncHandler(studioController.searchFiles));

// ============================================================================
// PREVIEW MANAGEMENT (iframe Preview)
// ============================================================================
/**
 * GET /api/studio/:projectId/preview/config
 * Get preview configuration
 */
router.get('/:projectId/preview/config', asyncHandler(studioController.getPreviewConfig));

/**
 * PUT /api/studio/:projectId/preview/config
 * Update preview configuration
 * Body: { url?, autoRefresh?, refreshInterval?, deviceMode?, customWidth?, customHeight? }
 */
router.put('/:projectId/preview/config', asyncHandler(studioController.updatePreviewConfig));

/**
 * POST /api/studio/:projectId/preview/refresh
 * Trigger preview refresh
 * Body: { hardRefresh? }
 */
router.post('/:projectId/preview/refresh', asyncHandler(studioController.refreshPreview));

export default router;
