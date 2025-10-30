import { Request, Response } from 'express';
import debuggerService from '../services/debuggerService';
import { PrismaClient } from '@prisma/client';
import path from 'path';

const prisma = new PrismaClient();

/**
 * Debugger Controller
 * Handles HTTP requests for Node.js debugging operations
 */

/**
 * Get project path from project ID
 */
async function getProjectPath(projectId: string, userId: string): Promise<string> {
  const project = await prisma.project.findFirst({
    where: {
      id: projectId,
      userId: userId,
    },
  });

  if (!project) {
    throw new Error('Project not found');
  }

  if (!project.path) {
    throw new Error('Project path not configured');
  }

  return project.path;
}

/**
 * Start a debug session
 * POST /api/projects/:id/debug/start
 */
export async function startDebugSession(req: Request, res: Response): Promise<void> {
  try {
    const { id: projectId } = req.params;
    const userId = (req as any).user.id;
    const { entryFile, args, env, nodeArgs } = req.body;

    // Validate entry file
    if (!entryFile) {
      res.status(400).json({ error: 'Entry file is required' });
      return;
    }

    const projectPath = await getProjectPath(projectId, userId);

    const session = await debuggerService.startDebugging(projectId, {
      entryFile,
      cwd: projectPath,
      args,
      env,
      nodeArgs,
    });

    res.json(session);
  } catch (error: any) {
    console.error('Error starting debug session:', error);
    
    if (error.statusCode === 409) {
      res.status(409).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Stop a debug session
 * POST /api/projects/:id/debug/:sessionId/stop
 */
export async function stopDebugSession(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.stopDebugging(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error stopping debug session:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Set a breakpoint
 * POST /api/projects/:id/debug/:sessionId/breakpoint
 */
export async function setBreakpoint(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;
    const { file, line, condition } = req.body;

    if (!file || !line) {
      res.status(400).json({ error: 'File and line are required' });
      return;
    }

    const breakpoint = await debuggerService.setBreakpoint(
      sessionId,
      file,
      parseInt(line, 10),
      condition
    );

    res.json(breakpoint);
  } catch (error: any) {
    console.error('Error setting breakpoint:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: error.message });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Remove a breakpoint
 * DELETE /api/projects/:id/debug/:sessionId/breakpoint/:breakpointId
 */
export async function removeBreakpoint(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId, breakpointId } = req.params;

    await debuggerService.removeBreakpoint(sessionId, breakpointId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error removing breakpoint:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * List breakpoints
 * GET /api/projects/:id/debug/:sessionId/breakpoints
 */
export async function listBreakpoints(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    const breakpoints = await debuggerService.listBreakpoints(sessionId);

    res.json({ breakpoints });
  } catch (error: any) {
    console.error('Error listing breakpoints:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Continue execution (resume)
 * POST /api/projects/:id/debug/:sessionId/continue
 */
export async function continueExecution(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.continue(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error continuing execution:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Pause execution
 * POST /api/projects/:id/debug/:sessionId/pause
 */
export async function pauseExecution(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.pause(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error pausing execution:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Step over (next line)
 * POST /api/projects/:id/debug/:sessionId/step-over
 */
export async function stepOver(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.stepOver(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error stepping over:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Step into (enter function)
 * POST /api/projects/:id/debug/:sessionId/step-into
 */
export async function stepInto(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.stepInto(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error stepping into:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Step out (exit function)
 * POST /api/projects/:id/debug/:sessionId/step-out
 */
export async function stepOut(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    await debuggerService.stepOut(sessionId);

    res.json({ success: true });
  } catch (error: any) {
    console.error('Error stepping out:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Get call stack
 * GET /api/projects/:id/debug/:sessionId/stack
 */
export async function getCallStack(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    const stack = await debuggerService.getCallStack(sessionId);

    res.json({ stack });
  } catch (error: any) {
    console.error('Error getting call stack:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Get variables in scope
 * GET /api/projects/:id/debug/:sessionId/variables
 */
export async function getVariables(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;
    const { scopeId } = req.query;

    if (!scopeId) {
      res.status(400).json({ error: 'Scope ID is required' });
      return;
    }

    const variables = await debuggerService.getVariables(sessionId, scopeId as string);

    res.json({ variables });
  } catch (error: any) {
    console.error('Error getting variables:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Evaluate expression (REPL)
 * POST /api/projects/:id/debug/:sessionId/evaluate
 */
export async function evaluateExpression(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;
    const { expression } = req.body;

    if (!expression) {
      res.status(400).json({ error: 'Expression is required' });
      return;
    }

    const result = await debuggerService.evaluateExpression(sessionId, expression);

    res.json(result);
  } catch (error: any) {
    console.error('Error evaluating expression:', error);
    
    if (error.statusCode === 404) {
      res.status(404).json({ error: 'Debug session not found' });
    } else {
      res.status(500).json({ error: error.message });
    }
  }
}

/**
 * Get debug session info
 * GET /api/projects/:id/debug/:sessionId
 */
export async function getDebugSession(req: Request, res: Response): Promise<void> {
  try {
    const { sessionId } = req.params;

    const session = debuggerService.getSession(sessionId);

    if (!session) {
      res.status(404).json({ error: 'Debug session not found' });
      return;
    }

    res.json(session);
  } catch (error: any) {
    console.error('Error getting debug session:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * List all debug sessions
 * GET /api/projects/:id/debug/sessions
 */
export async function listDebugSessions(req: Request, res: Response): Promise<void> {
  try {
    const sessions = debuggerService.listSessions();
    res.json({ sessions });
  } catch (error: any) {
    console.error('Error listing debug sessions:', error);
    res.status(500).json({ error: error.message });
  }
}
