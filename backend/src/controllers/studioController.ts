import { Request, Response } from 'express';
import {
  StartProcessRequestSchema,
  StopProcessRequestSchema,
  CreateTerminalRequestSchema,
  TerminalInputSchema,
  TerminalResizeSchema,
  SearchQuerySchema,
  SearchScope,
  PreviewRefreshRequestSchema,
  ProcessStatus,
  ConsoleLogLevel,
  ErrorCode,
} from '@axiom/shared-layer';
import prisma from '../config/database';
import { AppError } from '../middleware/errorHandler';
import { processManager } from '../services/processManager';
import { terminalService } from '../services/terminalService';
import { searchService } from '../services/searchService';
import path from 'path';

/**
 * Studio Controller
 * Handles IDE-specific operations for Replit-style development environment
 * 
 * Phase 2: Real implementations integrated with ProcessManager, TerminalService, and SearchService
 */

/**
 * Helper: Get project and verify access
 */
async function getProjectWithAuth(projectId: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Project not found');
  }

  if (project.userId !== userId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Access denied');
  }

  return project;
}

/**
 * Get studio state for a project
 * Returns current processes, terminals, preview config, etc.
 */
export async function getStudioState(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;

  await getProjectWithAuth(projectId, userId);

  // Get active process for this project
  const buildProcess = processManager.getProcessByProject(projectId);
  
  // Get recent logs if process exists
  const consoleLogs = buildProcess ? processManager.getProcessLogs(buildProcess.id, 50) : [];

  // Get all terminals for this project
  const terminals = terminalService.getProjectTerminals(projectId);

  res.json({
    success: true,
    data: {
      projectId,
      buildProcess: buildProcess || null,
      terminals,
      consoleLogs,
      previewConfig: buildProcess?.port ? {
        url: `http://localhost:${buildProcess.port}`,
        autoReload: true,
        openInNewTab: false,
      } : null,
      lastUpdated: new Date().toISOString(),
    },
  });
}

/**
 * Start a development process (dev server, build, test, lint)
 * Uses ProcessManager to spawn and manage the process
 */
export async function startProcess(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const data = StartProcessRequestSchema.parse(req.body);

  const project = await getProjectWithAuth(projectId, userId);

  // Determine working directory
  const projectPath = project.path || path.join(process.cwd(), 'projects', projectId);
  const cwd = data.cwd ? path.join(projectPath, data.cwd) : projectPath;

  try {
    // Start the process using ProcessManager
    const processInfo = await processManager.startProcess({
      id: crypto.randomUUID(),
      projectId,
      type: data.type,
      command: data.command,
      args: data.args || [],
      cwd,
      port: data.port,
      env: data.env,
    });

    res.status(201).json({
      success: true,
      data: processInfo,
      message: `Process ${data.type} started successfully`,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to start process: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Stop a running process
 * Uses ProcessManager to gracefully terminate the process
 */
export async function stopProcess(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const data = StopProcessRequestSchema.parse(req.body);

  await getProjectWithAuth(projectId, userId);

  try {
    // Stop the process using ProcessManager
    await processManager.stopProcess(data.processId, data.signal);
    
    // Get updated process info
    const processInfo = processManager.getProcess(data.processId);

    res.json({
      success: true,
      data: processInfo,
      message: 'Process stopped successfully',
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to stop process: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Get process status
 */
export async function getProcessStatus(req: Request, res: Response): Promise<void> {
  const { projectId, processId } = req.params;
  const userId = req.user!.userId;

  await getProjectWithAuth(projectId, userId);

  // Get process from ProcessManager
  const processInfo = processManager.getProcess(processId);
  
  if (!processInfo) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Process not found');
  }

  // Verify process belongs to this project
  if (processInfo.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Process does not belong to this project');
  }

  res.json({
    success: true,
    data: processInfo,
  });
}

/**
 * Get console logs for a process
 */
export async function getConsoleLogs(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const { processId, level, limit = 100 } = req.query;

  await getProjectWithAuth(projectId, userId);

  if (!processId || typeof processId !== 'string') {
    throw new AppError(400, ErrorCode.VALIDATION_ERROR, 'processId is required');
  }

  // Get process to verify it belongs to this project
  const processInfo = processManager.getProcess(processId);
  if (!processInfo) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Process not found');
  }
  if (processInfo.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Process does not belong to this project');
  }

  // Get logs from ProcessManager
  let logs = processManager.getProcessLogs(processId, Number(limit));

  // Filter by level if specified
  if (level && level !== 'all' && typeof level === 'string') {
    logs = logs.filter(log => log.level === level);
  }

  res.json({
    success: true,
    data: logs,
    meta: {
      total: logs.length,
      limit: Number(limit),
      processId,
      level: level || 'all',
    },
  });
}

/**
 * Create a new terminal session
 * Uses TerminalService with node-pty for real PTY terminals
 */
export async function createTerminal(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const data = CreateTerminalRequestSchema.parse(req.body);

  const project = await getProjectWithAuth(projectId, userId);

  // Determine working directory
  const projectPath = project.path || path.join(process.cwd(), 'projects', projectId);
  const cwd = data.cwd ? path.join(projectPath, data.cwd) : projectPath;

  try {
    // Create terminal using TerminalService
    const terminal = await terminalService.createTerminal({
      id: crypto.randomUUID(),
      projectId,
      name: data.name,
      cwd,
      shell: data.shell,
      cols: data.cols,
      rows: data.rows,
    });

    res.status(201).json({
      success: true,
      data: terminal,
      message: 'Terminal created successfully',
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to create terminal: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Delete a terminal session
 * Uses TerminalService to kill PTY terminal
 */
export async function deleteTerminal(req: Request, res: Response): Promise<void> {
  const { projectId, terminalId } = req.params;
  const userId = req.user!.userId;

  await getProjectWithAuth(projectId, userId);

  // Verify terminal belongs to this project
  const terminal = terminalService.getTerminal(terminalId);
  if (!terminal) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
  }
  if (terminal.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Terminal does not belong to this project');
  }

  try {
    await terminalService.killTerminal(terminalId);

    res.json({
      success: true,
      data: {
        terminalId,
        message: 'Terminal deleted successfully',
      },
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to delete terminal: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Send input to terminal
 * Writes data to PTY stdin
 */
export async function sendTerminalInput(req: Request, res: Response): Promise<void> {
  const { projectId, terminalId } = req.params;
  const userId = req.user!.userId;
  const data = TerminalInputSchema.parse(req.body);

  await getProjectWithAuth(projectId, userId);

  // Verify terminal belongs to this project
  const terminal = terminalService.getTerminal(terminalId);
  if (!terminal) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
  }
  if (terminal.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Terminal does not belong to this project');
  }

  try {
    terminalService.writeInput(data.terminalId, data.data);

    res.json({
      success: true,
      data: {
        terminalId: data.terminalId,
        bytesWritten: data.data.length,
      },
      message: 'Input sent successfully',
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to send terminal input: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Resize terminal
 * Calls PTY resize to adjust terminal dimensions
 */
export async function resizeTerminal(req: Request, res: Response): Promise<void> {
  const { projectId, terminalId } = req.params;
  const userId = req.user!.userId;
  const data = TerminalResizeSchema.parse(req.body);

  await getProjectWithAuth(projectId, userId);

  // Verify terminal belongs to this project
  const terminal = terminalService.getTerminal(terminalId);
  if (!terminal) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
  }
  if (terminal.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Terminal does not belong to this project');
  }

  try {
    terminalService.resizeTerminal(data.terminalId, data.cols, data.rows);

    res.json({
      success: true,
      data: {
        terminalId: data.terminalId,
        cols: data.cols,
        rows: data.rows,
      },
      message: 'Terminal resized successfully',
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to resize terminal: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Get terminal status
 * Returns status information about a specific terminal
 */
export async function getTerminalStatus(req: Request, res: Response): Promise<void> {
  const { projectId, terminalId } = req.params;
  const userId = req.user!.userId;

  await getProjectWithAuth(projectId, userId);

  // Verify terminal belongs to this project
  const terminal = terminalService.getTerminal(terminalId);
  if (!terminal) {
    throw new AppError(404, ErrorCode.NOT_FOUND, 'Terminal not found');
  }
  if (terminal.projectId !== projectId) {
    throw new AppError(403, ErrorCode.AUTHORIZATION_ERROR, 'Terminal does not belong to this project');
  }

  try {
    const status = terminalService.getTerminalStatus(terminalId);

    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Failed to get terminal status: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Search in project files
 * Uses SearchService with ripgrep for fast regex search
 */
export async function searchFiles(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const data = SearchQuerySchema.parse(req.body);

  const project = await getProjectWithAuth(projectId, userId);

  // Determine project path
  const projectPath = project.path || path.join(process.cwd(), 'projects', projectId);

  try {
    let searchResponse;

    // Handle different search scopes
    if (data.scope === SearchScope.ALL_FILES) {
      // Search all files in project
      searchResponse = await searchService.searchFiles(data, projectPath);
    } else if (data.scope === SearchScope.CURRENT_FILE) {
      // Search only in current file (needs file path from query)
      // For now, return empty results as this requires file context
      searchResponse = {
        query: data,
        results: [],
        totalMatches: 0,
        totalFiles: 0,
        duration: 0,
        hasMore: false,
      };
    } else if (data.scope === SearchScope.OPEN_FILES) {
      // Search only in open files (needs open files list from query)
      // For now, return empty results as this requires open files context
      searchResponse = {
        query: data,
        results: [],
        totalMatches: 0,
        totalFiles: 0,
        duration: 0,
        hasMore: false,
      };
    } else {
      // Default to all files
      searchResponse = await searchService.searchFiles(data, projectPath);
    }

    res.json({
      success: true,
      data: searchResponse,
      message: `Search complete - found ${searchResponse.totalMatches} matches in ${searchResponse.totalFiles} files`,
    });
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError(
      500,
      ErrorCode.INTERNAL_ERROR,
      `Search failed: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

/**
 * Refresh preview iframe
 * Phase 1: Returns acknowledgment
 * Phase 2: Will trigger preview reload via WebSocket
 */
export async function refreshPreview(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const data = PreviewRefreshRequestSchema.parse(req.body);

  await getProjectWithAuth(projectId, userId);

  // Phase 1: Acknowledge refresh
  // Phase 2: Emit WebSocket event to frontend
  res.json({
    success: true,
    data: {
      projectId,
      hardRefresh: data.hardRefresh,
      timestamp: new Date().toISOString(),
    },
    message: 'Preview refresh requested (Phase 1 placeholder)',
  });
}

/**
 * Get preview configuration
 */
export async function getPreviewConfig(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;

  await getProjectWithAuth(projectId, userId);

  // Phase 1: Return default preview config
  res.json({
    success: true,
    data: {
      projectId,
      url: `http://localhost:3000`, // Default dev server URL
      autoRefresh: true,
      refreshInterval: 1000,
      deviceMode: 'desktop',
      customWidth: null,
      customHeight: null,
    },
  });
}

/**
 * Update preview configuration
 */
export async function updatePreviewConfig(req: Request, res: Response): Promise<void> {
  const { projectId } = req.params;
  const userId = req.user!.userId;
  const { url, autoRefresh, refreshInterval, deviceMode, customWidth, customHeight } = req.body;

  await getProjectWithAuth(projectId, userId);

  // Phase 1: Return updated config
  // Phase 2: Store in database or cache
  res.json({
    success: true,
    data: {
      projectId,
      url: url || `http://localhost:3000`,
      autoRefresh: autoRefresh !== undefined ? autoRefresh : true,
      refreshInterval: refreshInterval || 1000,
      deviceMode: deviceMode || 'desktop',
      customWidth: customWidth || null,
      customHeight: customHeight || null,
    },
    message: 'Preview config updated (Phase 1 placeholder)',
  });
}
