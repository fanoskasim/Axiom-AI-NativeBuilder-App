import simpleGit, { SimpleGit, StatusResult, BranchSummary, LogResult } from 'simple-git';
import path from 'path';
import fs from 'fs/promises';

/**
 * Git Service
 * Handles all Git operations for projects
 */

export interface GitStatusResponse {
  branch: string;
  modified: string[];
  staged: string[];
  untracked: string[];
  conflicted: string[];
  ahead: number;
  behind: number;
  isClean: boolean;
  hasRemote: boolean;
  remoteUrl?: string;
}

export interface GitCommitInfo {
  hash: string;
  author: string;
  email: string;
  date: Date;
  message: string;
  abbreviated: string;
}

export interface GitBranchInfo {
  name: string;
  current: boolean;
  remote: boolean;
  upstream?: string;
}

class GitService {
  /**
   * Get SimpleGit instance for a project path
   */
  private getGit(projectPath: string): SimpleGit {
    return simpleGit(projectPath);
  }

  /**
   * Check if directory is a Git repository
   */
  async isGitRepo(projectPath: string): Promise<boolean> {
    try {
      const git = this.getGit(projectPath);
      await git.status();
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Initialize a new Git repository
   */
  async initRepository(projectPath: string): Promise<void> {
    const git = this.getGit(projectPath);
    await git.init();
    
    // Create initial .gitignore if it doesn't exist
    const gitignorePath = path.join(projectPath, '.gitignore');
    try {
      await fs.access(gitignorePath);
    } catch {
      // File doesn't exist, create it
      const defaultGitignore = `# Dependencies
node_modules/
.pnp
.pnp.js

# Testing
/coverage

# Production
/build
/dist

# Misc
.DS_Store
.env
.env.local
.env.development.local
.env.test.local
.env.production.local

# Logs
npm-debug.log*
yarn-debug.log*
yarn-error.log*
lerna-debug.log*

# IDE
.vscode/
.idea/
*.swp
*.swo
*~

# OS
Thumbs.db
`;
      await fs.writeFile(gitignorePath, defaultGitignore, 'utf-8');
    }
  }

  /**
   * Get Git status
   */
  async getStatus(projectPath: string): Promise<GitStatusResponse> {
    const git = this.getGit(projectPath);
    const status: StatusResult = await git.status();

    let remoteUrl: string | undefined;
    let hasRemote = false;

    try {
      const remotes = await git.getRemotes(true);
      if (remotes.length > 0 && remotes[0].refs.fetch) {
        remoteUrl = remotes[0].refs.fetch;
        hasRemote = true;
      }
    } catch (error) {
      // No remote configured
    }

    return {
      branch: status.current || 'main',
      modified: status.modified,
      staged: status.staged,
      untracked: status.not_added,
      conflicted: status.conflicted,
      ahead: status.ahead,
      behind: status.behind,
      isClean: status.isClean(),
      hasRemote,
      remoteUrl,
    };
  }

  /**
   * Stage files
   */
  async stageFiles(projectPath: string, files: string[]): Promise<void> {
    const git = this.getGit(projectPath);
    if (files.length === 0 || files.includes('.')) {
      await git.add('.');
    } else {
      await git.add(files);
    }
  }

  /**
   * Unstage files
   */
  async unstageFiles(projectPath: string, files: string[]): Promise<void> {
    const git = this.getGit(projectPath);
    if (files.length === 0 || files.includes('.')) {
      await git.reset(['HEAD']);
    } else {
      await git.reset(['HEAD', ...files]);
    }
  }

  /**
   * Commit changes
   */
  async commit(projectPath: string, message: string, author?: { name: string; email: string }): Promise<string> {
    const git = this.getGit(projectPath);
    
    if (author) {
      await git.addConfig('user.name', author.name);
      await git.addConfig('user.email', author.email);
    }
    
    const result = await git.commit(message);
    return result.commit;
  }

  /**
   * Get commit history
   */
  async getCommitHistory(projectPath: string, limit: number = 50): Promise<GitCommitInfo[]> {
    const git = this.getGit(projectPath);
    const log: LogResult = await git.log({ maxCount: limit });

    return log.all.map((commit) => ({
      hash: commit.hash,
      author: commit.author_name,
      email: commit.author_email,
      date: new Date(commit.date),
      message: commit.message,
      abbreviated: commit.hash.substring(0, 7),
    }));
  }

  /**
   * Get all branches
   */
  async getBranches(projectPath: string): Promise<GitBranchInfo[]> {
    const git = this.getGit(projectPath);
    const branches: BranchSummary = await git.branch(['-a']);

    return Object.entries(branches.branches).map(([name, branch]) => ({
      name: name.replace('remotes/origin/', ''),
      current: branch.current,
      remote: name.startsWith('remotes/'),
      upstream: branch.name,
    }));
  }

  /**
   * Create a new branch
   */
  async createBranch(projectPath: string, branchName: string, checkout: boolean = true): Promise<void> {
    const git = this.getGit(projectPath);
    
    if (checkout) {
      await git.checkoutLocalBranch(branchName);
    } else {
      await git.branch([branchName]);
    }
  }

  /**
   * Switch to a branch
   */
  async switchBranch(projectPath: string, branchName: string): Promise<void> {
    const git = this.getGit(projectPath);
    await git.checkout(branchName);
  }

  /**
   * Delete a branch
   */
  async deleteBranch(projectPath: string, branchName: string, force: boolean = false): Promise<void> {
    const git = this.getGit(projectPath);
    await git.branch([force ? '-D' : '-d', branchName]);
  }

  /**
   * Add remote repository
   */
  async addRemote(projectPath: string, remoteName: string, remoteUrl: string): Promise<void> {
    const git = this.getGit(projectPath);
    
    try {
      // Remove existing remote if it exists
      await git.removeRemote(remoteName);
    } catch {
      // Remote doesn't exist, that's fine
    }
    
    await git.addRemote(remoteName, remoteUrl);
  }

  /**
   * Push to remote
   */
  async push(projectPath: string, remote: string = 'origin', branch?: string, setUpstream: boolean = false): Promise<void> {
    const git = this.getGit(projectPath);
    const status = await git.status();
    const currentBranch = branch || status.current || 'main';

    if (setUpstream) {
      await git.push(['-u', remote, currentBranch]);
    } else {
      await git.push([remote, currentBranch]);
    }
  }

  /**
   * Pull from remote
   */
  async pull(projectPath: string, remote: string = 'origin', branch?: string): Promise<void> {
    const git = this.getGit(projectPath);
    const status = await git.status();
    const currentBranch = branch || status.current || 'main';

    await git.pull(remote, currentBranch);
  }

  /**
   * Fetch from remote
   */
  async fetch(projectPath: string, remote: string = 'origin'): Promise<void> {
    const git = this.getGit(projectPath);
    await git.fetch(remote);
  }

  /**
   * Get file diff
   */
  async getDiff(projectPath: string, filePath?: string): Promise<string> {
    const git = this.getGit(projectPath);
    
    if (filePath) {
      return await git.diff(['--', filePath]);
    }
    
    return await git.diff();
  }

  /**
   * Get staged diff
   */
  async getStagedDiff(projectPath: string, filePath?: string): Promise<string> {
    const git = this.getGit(projectPath);
    
    if (filePath) {
      return await git.diff(['--cached', '--', filePath]);
    }
    
    return await git.diff(['--cached']);
  }

  /**
   * Discard changes to a file
   */
  async discardChanges(projectPath: string, filePath: string): Promise<void> {
    const git = this.getGit(projectPath);
    await git.checkout(['--', filePath]);
  }

  /**
   * Clone a repository
   */
  async clone(repoUrl: string, targetPath: string, options?: { depth?: number; branch?: string }): Promise<void> {
    const git = simpleGit();
    const args: string[] = [];
    
    if (options?.depth) {
      args.push('--depth', options.depth.toString());
    }
    
    if (options?.branch) {
      args.push('--branch', options.branch);
    }
    
    await git.clone(repoUrl, targetPath, args);
  }

  /**
   * Get remote info
   */
  async getRemotes(projectPath: string): Promise<Array<{ name: string; url: string }>> {
    const git = this.getGit(projectPath);
    const remotes = await git.getRemotes(true);
    
    return remotes.map((remote) => ({
      name: remote.name,
      url: remote.refs.fetch || remote.refs.push || '',
    }));
  }

  /**
   * Get file content at a specific commit (for diff viewing)
   */
  async getFileContent(projectPath: string, filePath: string, commit: string = 'HEAD'): Promise<string> {
    const git = this.getGit(projectPath);
    try {
      const content = await git.show([`${commit}:${filePath}`]);
      return content;
    } catch (error) {
      // File doesn't exist at this commit
      return '';
    }
  }

  /**
   * Get file diff for specific file
   */
  async getFileDiff(
    projectPath: string, 
    filePath: string, 
    staged: boolean = false
  ): Promise<{ 
    filePath: string; 
    oldContent: string; 
    newContent: string; 
    diff: string;
  }> {
    const git = this.getGit(projectPath);
    
    // Get the diff
    const diffArgs = staged 
      ? ['--cached', '--', filePath]
      : ['--', filePath];
    
    const diff = await git.diff(diffArgs);
    
    // Get old content (HEAD version)
    let oldContent = '';
    try {
      oldContent = await this.getFileContent(projectPath, filePath, 'HEAD');
    } catch {
      // File might be new
    }
    
    // Get new content (working directory version)
    let newContent = '';
    try {
      const fullPath = path.join(projectPath, filePath);
      newContent = await fs.readFile(fullPath, 'utf-8');
    } catch {
      // File might be deleted
    }
    
    return {
      filePath,
      oldContent,
      newContent,
      diff,
    };
  }

  /**
   * Get commit diff (all files changed in a commit)
   */
  async getCommitDiff(projectPath: string, commitHash: string): Promise<Array<{
    filePath: string;
    status: 'added' | 'modified' | 'deleted' | 'renamed';
    additions: number;
    deletions: number;
    oldPath?: string; // For renames
  }>> {
    const git = this.getGit(projectPath);
    
    // Get commit details
    const show = await git.show([
      '--pretty=format:',
      '--numstat',
      commitHash
    ]);
    
    const files: Array<{
      filePath: string;
      status: 'added' | 'modified' | 'deleted' | 'renamed';
      additions: number;
      deletions: number;
      oldPath?: string;
    }> = [];
    
    const lines = show.split('\n').filter(line => line.trim());
    
    for (const line of lines) {
      const parts = line.split('\t');
      if (parts.length >= 3) {
        const additions = parts[0] === '-' ? 0 : parseInt(parts[0], 10);
        const deletions = parts[1] === '-' ? 0 : parseInt(parts[1], 10);
        const filePath = parts[2];
        
        // Determine status
        let status: 'added' | 'modified' | 'deleted' | 'renamed' = 'modified';
        if (additions > 0 && deletions === 0) {
          status = 'added';
        } else if (additions === 0 && deletions > 0) {
          status = 'deleted';
        }
        
        files.push({
          filePath,
          status,
          additions,
          deletions,
        });
      }
    }
    
    return files;
  }

  /**
   * Get conflicts (files with merge conflicts)
   */
  async getConflicts(projectPath: string): Promise<Array<{
    filePath: string;
    status: string;
  }>> {
    const git = this.getGit(projectPath);
    const status = await git.status();
    
    return status.conflicted.map(filePath => ({
      filePath,
      status: 'conflicted',
    }));
  }

  /**
   * Check if file has conflicts
   */
  async hasConflicts(projectPath: string, filePath: string): Promise<boolean> {
    try {
      const fullPath = path.join(projectPath, filePath);
      const content = await fs.readFile(fullPath, 'utf-8');
      
      // Check for Git conflict markers
      return (
        content.includes('<<<<<<<') &&
        content.includes('=======') &&
        content.includes('>>>>>>>')
      );
    } catch {
      return false;
    }
  }

  /**
   * Resolve conflict by accepting one side
   */
  async resolveConflict(
    projectPath: string, 
    filePath: string, 
    resolution: 'ours' | 'theirs' | 'manual'
  ): Promise<void> {
    const git = this.getGit(projectPath);
    
    if (resolution === 'manual') {
      // Just stage the file (user has manually resolved)
      await git.add(filePath);
    } else {
      // Use git checkout to accept one side
      const strategy = resolution === 'ours' ? '--ours' : '--theirs';
      await git.raw(['checkout', strategy, '--', filePath]);
      await git.add(filePath);
    }
  }
}

export default new GitService();
