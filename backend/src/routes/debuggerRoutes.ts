import { Router } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import * as debuggerController from '../controllers/debuggerController';
import { authenticate } from '../middleware/authMiddleware';

/**
 * Debugger Routes
 * Handles Node.js debugging operations via Chrome DevTools Protocol
 */

const router = Router();

// All debugger routes require authentication
router.use(authenticate);

// Session management
router.post('/:id/debug/start', asyncHandler(debuggerController.startDebugSession));
router.post('/:id/debug/:sessionId/stop', asyncHandler(debuggerController.stopDebugSession));
router.get('/:id/debug/:sessionId', asyncHandler(debuggerController.getDebugSession));
router.get('/:id/debug/sessions', asyncHandler(debuggerController.listDebugSessions));

// Breakpoint management
router.post('/:id/debug/:sessionId/breakpoint', asyncHandler(debuggerController.setBreakpoint));
router.delete('/:id/debug/:sessionId/breakpoint/:breakpointId', asyncHandler(debuggerController.removeBreakpoint));
router.get('/:id/debug/:sessionId/breakpoints', asyncHandler(debuggerController.listBreakpoints));

// Execution control
router.post('/:id/debug/:sessionId/continue', asyncHandler(debuggerController.continueExecution));
router.post('/:id/debug/:sessionId/pause', asyncHandler(debuggerController.pauseExecution));
router.post('/:id/debug/:sessionId/step-over', asyncHandler(debuggerController.stepOver));
router.post('/:id/debug/:sessionId/step-into', asyncHandler(debuggerController.stepInto));
router.post('/:id/debug/:sessionId/step-out', asyncHandler(debuggerController.stepOut));

// Inspection
router.get('/:id/debug/:sessionId/stack', asyncHandler(debuggerController.getCallStack));
router.get('/:id/debug/:sessionId/variables', asyncHandler(debuggerController.getVariables));
router.post('/:id/debug/:sessionId/evaluate', asyncHandler(debuggerController.evaluateExpression));

export default router;
