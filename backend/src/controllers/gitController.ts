import { Request, Response } from 'express';
import gitService from '../services/gitService';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/**
 * Git Controller
 * Handles HTTP requests for Git operations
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
 * Initialize Git repository
 */
export async function initRepository(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    
    // Check if already a Git repo
    const isRepo = await gitService.isGitRepo(projectPath);
    if (isRepo) {
      res.status(400).json({ error: 'Repository already initialized' });
      return;
    }

    await gitService.initRepository(projectPath);
    
    res.json({
      success: true,
      message: 'Git repository initialized successfully',
    });
  } catch (error: any) {
    console.error('Error initializing repository:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get Git status
 */
export async function getStatus(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    
    const isRepo = await gitService.isGitRepo(projectPath);
    if (!isRepo) {
      res.status(400).json({ error: 'Not a Git repository' });
      return;
    }

    const status = await gitService.getStatus(projectPath);
    
    res.json(status);
  } catch (error: any) {
    console.error('Error getting status:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Stage files
 */
export async function stageFiles(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { files } = req.body;
    const userId = (req as any).user.id;

    if (!Array.isArray(files)) {
      res.status(400).json({ error: 'Files must be an array' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.stageFiles(projectPath, files);
    
    res.json({
      success: true,
      message: 'Files staged successfully',
    });
  } catch (error: any) {
    console.error('Error staging files:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Unstage files
 */
export async function unstageFiles(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { files } = req.body;
    const userId = (req as any).user.id;

    if (!Array.isArray(files)) {
      res.status(400).json({ error: 'Files must be an array' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.unstageFiles(projectPath, files);
    
    res.json({
      success: true,
      message: 'Files unstaged successfully',
    });
  } catch (error: any) {
    console.error('Error unstaging files:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Commit changes
 */
export async function commit(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { message, author } = req.body;
    const userId = (req as any).user.id;

    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Commit message is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    const commitHash = await gitService.commit(projectPath, message, author);
    
    res.json({
      success: true,
      commitHash,
      message: 'Changes committed successfully',
    });
  } catch (error: any) {
    console.error('Error committing changes:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get commit history
 */
export async function getCommitHistory(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { limit = 50 } = req.query;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    const commits = await gitService.getCommitHistory(projectPath, Number(limit));
    
    res.json(commits);
  } catch (error: any) {
    console.error('Error getting commit history:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get branches
 */
export async function getBranches(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    const branches = await gitService.getBranches(projectPath);
    
    res.json(branches);
  } catch (error: any) {
    console.error('Error getting branches:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Create branch
 */
export async function createBranch(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { branchName, checkout = true } = req.body;
    const userId = (req as any).user.id;

    if (!branchName || typeof branchName !== 'string') {
      res.status(400).json({ error: 'Branch name is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.createBranch(projectPath, branchName, checkout);
    
    res.json({
      success: true,
      message: `Branch '${branchName}' created successfully`,
    });
  } catch (error: any) {
    console.error('Error creating branch:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Switch branch
 */
export async function switchBranch(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { branchName } = req.body;
    const userId = (req as any).user.id;

    if (!branchName || typeof branchName !== 'string') {
      res.status(400).json({ error: 'Branch name is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.switchBranch(projectPath, branchName);
    
    res.json({
      success: true,
      message: `Switched to branch '${branchName}'`,
    });
  } catch (error: any) {
    console.error('Error switching branch:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Delete branch
 */
export async function deleteBranch(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { branchName, force = false } = req.body;
    const userId = (req as any).user.id;

    if (!branchName || typeof branchName !== 'string') {
      res.status(400).json({ error: 'Branch name is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.deleteBranch(projectPath, branchName, force);
    
    res.json({
      success: true,
      message: `Branch '${branchName}' deleted successfully`,
    });
  } catch (error: any) {
    console.error('Error deleting branch:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Add remote
 */
export async function addRemote(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { remoteName = 'origin', remoteUrl } = req.body;
    const userId = (req as any).user.id;

    if (!remoteUrl || typeof remoteUrl !== 'string') {
      res.status(400).json({ error: 'Remote URL is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.addRemote(projectPath, remoteName, remoteUrl);
    
    res.json({
      success: true,
      message: `Remote '${remoteName}' added successfully`,
    });
  } catch (error: any) {
    console.error('Error adding remote:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Push to remote
 */
export async function push(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { remote = 'origin', branch, setUpstream = false } = req.body;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    await gitService.push(projectPath, remote, branch, setUpstream);
    
    res.json({
      success: true,
      message: 'Pushed successfully',
    });
  } catch (error: any) {
    console.error('Error pushing:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Pull from remote
 */
export async function pull(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { remote = 'origin', branch } = req.body;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    await gitService.pull(projectPath, remote, branch);
    
    res.json({
      success: true,
      message: 'Pulled successfully',
    });
  } catch (error: any) {
    console.error('Error pulling:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Fetch from remote
 */
export async function fetch(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { remote = 'origin' } = req.body;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    await gitService.fetch(projectPath, remote);
    
    res.json({
      success: true,
      message: 'Fetched successfully',
    });
  } catch (error: any) {
    console.error('Error fetching:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get diff
 */
export async function getDiff(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { filePath, staged = false } = req.query;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    
    let diff: string;
    if (staged === 'true') {
      diff = await gitService.getStagedDiff(projectPath, filePath as string | undefined);
    } else {
      diff = await gitService.getDiff(projectPath, filePath as string | undefined);
    }
    
    res.json({ diff });
  } catch (error: any) {
    console.error('Error getting diff:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Discard changes
 */
export async function discardChanges(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { filePath } = req.body;
    const userId = (req as any).user.id;

    if (!filePath || typeof filePath !== 'string') {
      res.status(400).json({ error: 'File path is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.discardChanges(projectPath, filePath);
    
    res.json({
      success: true,
      message: 'Changes discarded successfully',
    });
  } catch (error: any) {
    console.error('Error discarding changes:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get remotes
 */
export async function getRemotes(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    const remotes = await gitService.getRemotes(projectPath);
    
    res.json(remotes);
  } catch (error: any) {
    console.error('Error getting remotes:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get file diff (for DiffViewer)
 */
export async function getFileDiff(req: Request, res: Response): Promise<void> {
  try {
    const { id, filePath } = req.params;
    const { staged = 'false' } = req.query;
    const userId = (req as any).user.id;

    if (!filePath) {
      res.status(400).json({ error: 'File path is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    const diffData = await gitService.getFileDiff(
      projectPath, 
      filePath, 
      staged === 'true'
    );
    
    res.json(diffData);
  } catch (error: any) {
    console.error('Error getting file diff:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get commit diff (all files changed in commit)
 */
export async function getCommitDiff(req: Request, res: Response): Promise<void> {
  try {
    const { id, commitHash } = req.params;
    const userId = (req as any).user.id;

    if (!commitHash) {
      res.status(400).json({ error: 'Commit hash is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    const files = await gitService.getCommitDiff(projectPath, commitHash);
    
    res.json({ commitHash, files });
  } catch (error: any) {
    console.error('Error getting commit diff:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Get conflicts
 */
export async function getConflicts(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const userId = (req as any).user.id;

    const projectPath = await getProjectPath(id, userId);
    const conflicts = await gitService.getConflicts(projectPath);
    
    res.json({ conflicts });
  } catch (error: any) {
    console.error('Error getting conflicts:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Check if file has conflicts
 */
export async function checkFileConflicts(req: Request, res: Response): Promise<void> {
  try {
    const { id, filePath } = req.params;
    const userId = (req as any).user.id;

    if (!filePath) {
      res.status(400).json({ error: 'File path is required' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    const hasConflicts = await gitService.hasConflicts(projectPath, filePath);
    
    res.json({ hasConflicts });
  } catch (error: any) {
    console.error('Error checking file conflicts:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * Resolve conflict
 */
export async function resolveConflict(req: Request, res: Response): Promise<void> {
  try {
    const { id } = req.params;
    const { filePath, resolution } = req.body;
    const userId = (req as any).user.id;

    if (!filePath || typeof filePath !== 'string') {
      res.status(400).json({ error: 'File path is required' });
      return;
    }

    if (!resolution || !['ours', 'theirs', 'manual'].includes(resolution)) {
      res.status(400).json({ error: 'Invalid resolution type. Must be "ours", "theirs", or "manual"' });
      return;
    }

    const projectPath = await getProjectPath(id, userId);
    await gitService.resolveConflict(projectPath, filePath, resolution);
    
    res.json({
      success: true,
      message: `Conflict resolved: ${resolution}`,
    });
  } catch (error: any) {
    console.error('Error resolving conflict:', error);
    res.status(500).json({ error: error.message });
  }
}
