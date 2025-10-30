import { z } from 'zod';

/**
 * Studio Contracts
 * Type definitions and schemas for Replit-style IDE features
 * 
 * This contract layer ensures type safety between:
 * - Frontend StudioStore state management
 * - Backend studio controllers and services
 * - WebSocket real-time updates
 */

// ============================================================================
// ENUMS
// ============================================================================

/**
 * Sidebar tab identifiers for the left panel
 */
export enum SidebarTab {
  FILES = 'files',
  AI_CHAT = 'ai_chat',
  SEARCH = 'search',
  GIT = 'git',
  PACKAGES = 'packages',
  SETTINGS = 'settings',
}

/**
 * Output panel tab identifiers for the right panel
 */
export enum OutputPanelTab {
  PREVIEW = 'preview',
  CONSOLE = 'console',
  TERMINAL = 'terminal',
  LOGS = 'logs',
}

/**
 * Process status for dev servers and build processes
 */
export enum ProcessStatus {
  IDLE = 'idle',
  STARTING = 'starting',
  RUNNING = 'running',
  STOPPING = 'stopping',
  STOPPED = 'stopped',
  ERROR = 'error',
  CRASHED = 'crashed',
}

/**
 * Console log levels
 */
export enum ConsoleLogLevel {
  LOG = 'log',
  INFO = 'info',
  WARN = 'warn',
  ERROR = 'error',
  DEBUG = 'debug',
}

/**
 * Search scope options
 */
export enum SearchScope {
  ALL_FILES = 'all_files',
  OPEN_FILES = 'open_files',
  CURRENT_FILE = 'current_file',
}

// ============================================================================
// FILE TAB SCHEMAS (Monaco Editor Tabs)
// ============================================================================

/**
 * File tab schema - represents an open file in Monaco Editor
 * Replaces the old EditorTab interface
 */
export const FileTabSchema = z.object({
  id: z.string().uuid(),
  path: z.string(), // Relative path from project root
  name: z.string(), // File name with extension
  content: z.string(),
  originalContent: z.string(), // For dirty state detection
  language: z.string(), // Monaco language ID (typescript, javascript, etc.)
  isPinned: z.boolean().default(false),
  isActive: z.boolean().default(false),
  isDirty: z.boolean().default(false), // Has unsaved changes
  cursorPosition: z.object({
    line: z.number().int().nonnegative(),
    column: z.number().int().nonnegative(),
  }).optional(),
  scrollPosition: z.number().int().nonnegative().optional(),
});

export type FileTab = z.infer<typeof FileTabSchema>;

/**
 * File tab create request
 */
export const FileTabCreateRequestSchema = z.object({
  path: z.string(),
  content: z.string().optional(),
  makeActive: z.boolean().default(true),
});

export type FileTabCreateRequest = z.infer<typeof FileTabCreateRequestSchema>;

/**
 * File tab update request
 */
export const FileTabUpdateRequestSchema = z.object({
  content: z.string().optional(),
  isPinned: z.boolean().optional(),
  cursorPosition: z.object({
    line: z.number().int().nonnegative(),
    column: z.number().int().nonnegative(),
  }).optional(),
  scrollPosition: z.number().int().nonnegative().optional(),
});

export type FileTabUpdateRequest = z.infer<typeof FileTabUpdateRequestSchema>;

// ============================================================================
// BUILD PROCESS SCHEMAS
// ============================================================================

/**
 * Build process schema - tracks dev server and build processes
 */
export const BuildProcessSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  type: z.enum(['dev', 'build', 'test', 'lint']),
  status: z.nativeEnum(ProcessStatus),
  command: z.string(),
  args: z.array(z.string()).default([]),
  cwd: z.string(), // Working directory
  pid: z.number().int().positive().nullable(),
  port: z.number().int().positive().nullable(), // For dev servers
  startedAt: z.string().datetime().nullable(),
  stoppedAt: z.string().datetime().nullable(),
  exitCode: z.number().int().nullable(),
  error: z.string().nullable(),
});

export type BuildProcess = z.infer<typeof BuildProcessSchema>;

/**
 * Start process request
 */
export const StartProcessRequestSchema = z.object({
  projectId: z.string().uuid(),
  type: z.enum(['dev', 'build', 'test', 'lint']),
  command: z.string(),
  args: z.array(z.string()).default([]),
  cwd: z.string().optional(),
  port: z.number().int().positive().optional(),
  env: z.record(z.string()).optional(),
});

export type StartProcessRequest = z.infer<typeof StartProcessRequestSchema>;

/**
 * Stop process request
 */
export const StopProcessRequestSchema = z.object({
  processId: z.string().uuid(),
  signal: z.enum(['SIGTERM', 'SIGKILL']).default('SIGTERM'),
});

export type StopProcessRequest = z.infer<typeof StopProcessRequestSchema>;

// ============================================================================
// CONSOLE LOG SCHEMAS
// ============================================================================

/**
 * Console log entry schema
 */
export const ConsoleLogSchema = z.object({
  id: z.string().uuid(),
  processId: z.string().uuid().nullable(), // null for system logs
  level: z.nativeEnum(ConsoleLogLevel),
  message: z.string(),
  timestamp: z.string().datetime(),
  source: z.enum(['stdout', 'stderr', 'system']),
  data: z.any().optional(), // Structured data if available
});

export type ConsoleLog = z.infer<typeof ConsoleLogSchema>;

/**
 * Console log query request
 */
export const ConsoleLogQuerySchema = z.object({
  processId: z.string().uuid().optional(),
  level: z.nativeEnum(ConsoleLogLevel).optional(),
  source: z.enum(['stdout', 'stderr', 'system']).optional(),
  since: z.string().datetime().optional(),
  limit: z.number().int().positive().max(1000).default(100),
});

export type ConsoleLogQuery = z.infer<typeof ConsoleLogQuerySchema>;

// ============================================================================
// TERMINAL SCHEMAS
// ============================================================================

/**
 * Terminal session schema
 */
export const TerminalSessionSchema = z.object({
  id: z.string().uuid(),
  projectId: z.string().uuid(),
  name: z.string(),
  pid: z.number().int().positive().nullable(),
  cwd: z.string(),
  shell: z.string(), // bash, zsh, etc.
  cols: z.number().int().positive().default(80),
  rows: z.number().int().positive().default(24),
  isActive: z.boolean().default(false),
  createdAt: z.string().datetime(),
  lastActivityAt: z.string().datetime().nullable(),
});

export type TerminalSession = z.infer<typeof TerminalSessionSchema>;

/**
 * Create terminal request
 */
export const CreateTerminalRequestSchema = z.object({
  projectId: z.string().uuid(),
  name: z.string().optional(),
  cwd: z.string().optional(),
  shell: z.string().optional(),
  cols: z.number().int().positive().default(80),
  rows: z.number().int().positive().default(24),
});

export type CreateTerminalRequest = z.infer<typeof CreateTerminalRequestSchema>;

/**
 * Terminal input (data to write to PTY)
 */
export const TerminalInputSchema = z.object({
  terminalId: z.string().uuid(),
  data: z.string(),
});

export type TerminalInput = z.infer<typeof TerminalInputSchema>;

/**
 * Terminal resize request
 */
export const TerminalResizeSchema = z.object({
  terminalId: z.string().uuid(),
  cols: z.number().int().positive(),
  rows: z.number().int().positive(),
});

export type TerminalResize = z.infer<typeof TerminalResizeSchema>;

// ============================================================================
// PREVIEW SCHEMAS
// ============================================================================

/**
 * Preview configuration schema
 */
export const PreviewConfigSchema = z.object({
  projectId: z.string().uuid(),
  url: z.string().url(),
  autoRefresh: z.boolean().default(true),
  refreshInterval: z.number().int().positive().default(1000), // ms
  deviceMode: z.enum(['desktop', 'tablet', 'mobile']).default('desktop'),
  customWidth: z.number().int().positive().optional(),
  customHeight: z.number().int().positive().optional(),
});

export type PreviewConfig = z.infer<typeof PreviewConfigSchema>;

/**
 * Preview refresh request
 */
export const PreviewRefreshRequestSchema = z.object({
  projectId: z.string().uuid(),
  hardRefresh: z.boolean().default(false), // Clear cache
});

export type PreviewRefreshRequest = z.infer<typeof PreviewRefreshRequestSchema>;

// ============================================================================
// SEARCH SCHEMAS
// ============================================================================

/**
 * Search query schema
 */
export const SearchQuerySchema = z.object({
  projectId: z.string().uuid(),
  query: z.string().min(1),
  scope: z.nativeEnum(SearchScope).default(SearchScope.ALL_FILES),
  caseSensitive: z.boolean().default(false),
  wholeWord: z.boolean().default(false),
  useRegex: z.boolean().default(false),
  includePatterns: z.array(z.string()).optional(), // Glob patterns
  excludePatterns: z.array(z.string()).optional(), // Glob patterns
  maxResults: z.number().int().positive().max(1000).default(100),
});

export type SearchQuery = z.infer<typeof SearchQuerySchema>;

/**
 * Search result match schema
 */
export const SearchMatchSchema = z.object({
  line: z.number().int().nonnegative(),
  column: z.number().int().nonnegative(),
  length: z.number().int().nonnegative(),
  lineText: z.string(),
  matchText: z.string(),
});

export type SearchMatch = z.infer<typeof SearchMatchSchema>;

/**
 * Search result schema
 */
export const SearchResultSchema = z.object({
  id: z.string().uuid(),
  path: z.string(),
  matches: z.array(SearchMatchSchema),
  matchCount: z.number().int().nonnegative(),
});

export type SearchResult = z.infer<typeof SearchResultSchema>;

/**
 * Search response schema
 */
export const SearchResponseSchema = z.object({
  query: SearchQuerySchema,
  results: z.array(SearchResultSchema),
  totalMatches: z.number().int().nonnegative(),
  totalFiles: z.number().int().nonnegative(),
  duration: z.number().nonnegative(), // ms
  hasMore: z.boolean(),
});

export type SearchResponse = z.infer<typeof SearchResponseSchema>;

// ============================================================================
// PACKAGE MANAGEMENT SCHEMAS
// ============================================================================

/**
 * Package info schema
 */
export const PackageInfoSchema = z.object({
  name: z.string(),
  version: z.string(),
  description: z.string().optional(),
  type: z.enum(['dependency', 'devDependency', 'peerDependency']),
  isInstalled: z.boolean(),
  latestVersion: z.string().optional(),
  hasUpdate: z.boolean().default(false),
});

export type PackageInfo = z.infer<typeof PackageInfoSchema>;

/**
 * Install package request
 */
export const InstallPackageRequestSchema = z.object({
  projectId: z.string().uuid(),
  packageName: z.string(),
  version: z.string().optional(),
  type: z.enum(['dependency', 'devDependency']).default('dependency'),
  packageManager: z.enum(['npm', 'yarn', 'pnpm']).default('npm'),
});

export type InstallPackageRequest = z.infer<typeof InstallPackageRequestSchema>;

/**
 * Uninstall package request
 */
export const UninstallPackageRequestSchema = z.object({
  projectId: z.string().uuid(),
  packageName: z.string(),
  packageManager: z.enum(['npm', 'yarn', 'pnpm']).default('npm'),
});

export type UninstallPackageRequest = z.infer<typeof UninstallPackageRequestSchema>;

// ============================================================================
// GIT SCHEMAS (Moving from backend to shared-layer)
// ============================================================================

/**
 * Git status response schema
 */
export const GitStatusSchema = z.object({
  branch: z.string(),
  modified: z.array(z.string()),
  staged: z.array(z.string()),
  untracked: z.array(z.string()),
  conflicted: z.array(z.string()),
  ahead: z.number().int().nonnegative(),
  behind: z.number().int().nonnegative(),
  isClean: z.boolean(),
  hasRemote: z.boolean(),
  remoteUrl: z.string().optional(),
});

export type GitStatus = z.infer<typeof GitStatusSchema>;

/**
 * Git commit info schema
 */
export const GitCommitSchema = z.object({
  hash: z.string(),
  author: z.string(),
  email: z.string().email(),
  date: z.string().datetime(),
  message: z.string(),
  abbreviated: z.string(),
});

export type GitCommit = z.infer<typeof GitCommitSchema>;

/**
 * Git branch info schema
 */
export const GitBranchSchema = z.object({
  name: z.string(),
  current: z.boolean(),
  remote: z.boolean(),
  upstream: z.string().optional(),
});

export type GitBranch = z.infer<typeof GitBranchSchema>;

/**
 * Git commit request
 */
export const GitCommitRequestSchema = z.object({
  projectId: z.string().uuid(),
  message: z.string().min(1),
  files: z.array(z.string()).optional(), // If empty, commit all staged
});

export type GitCommitRequest = z.infer<typeof GitCommitRequestSchema>;

/**
 * Git push request
 */
export const GitPushRequestSchema = z.object({
  projectId: z.string().uuid(),
  remote: z.string().default('origin'),
  branch: z.string().optional(), // If empty, use current branch
  force: z.boolean().default(false),
});

export type GitPushRequest = z.infer<typeof GitPushRequestSchema>;

/**
 * Git pull request
 */
export const GitPullRequestSchema = z.object({
  projectId: z.string().uuid(),
  remote: z.string().default('origin'),
  branch: z.string().optional(), // If empty, use current branch
});

export type GitPullRequest = z.infer<typeof GitPullRequestSchema>;

// ============================================================================
// WEBSOCKET EVENT SCHEMAS
// ============================================================================

/**
 * WebSocket event types for real-time updates
 */
export enum StudioEventType {
  // Process events
  PROCESS_STARTED = 'studio:process:started',
  PROCESS_STOPPED = 'studio:process:stopped',
  PROCESS_ERROR = 'studio:process:error',
  PROCESS_OUTPUT = 'studio:process:output',
  
  // Terminal events
  TERMINAL_DATA = 'studio:terminal:data',
  TERMINAL_CREATED = 'studio:terminal:created',
  TERMINAL_CLOSED = 'studio:terminal:closed',
  
  // File events
  FILE_CHANGED = 'studio:file:changed',
  FILE_CREATED = 'studio:file:created',
  FILE_DELETED = 'studio:file:deleted',
  
  // Preview events
  PREVIEW_READY = 'studio:preview:ready',
  PREVIEW_ERROR = 'studio:preview:error',
  
  // Search events
  SEARCH_PROGRESS = 'studio:search:progress',
  SEARCH_COMPLETE = 'studio:search:complete',
}

/**
 * Process event payload
 */
export const ProcessEventSchema = z.object({
  type: z.enum([
    StudioEventType.PROCESS_STARTED,
    StudioEventType.PROCESS_STOPPED,
    StudioEventType.PROCESS_ERROR,
    StudioEventType.PROCESS_OUTPUT,
  ]),
  process: BuildProcessSchema,
  output: z.string().optional(),
});

export type ProcessEvent = z.infer<typeof ProcessEventSchema>;

/**
 * Terminal event payload
 */
export const TerminalEventSchema = z.object({
  type: z.enum([
    StudioEventType.TERMINAL_DATA,
    StudioEventType.TERMINAL_CREATED,
    StudioEventType.TERMINAL_CLOSED,
  ]),
  terminalId: z.string().uuid(),
  data: z.string().optional(),
});

export type TerminalEvent = z.infer<typeof TerminalEventSchema>;

/**
 * File event payload
 */
export const FileEventSchema = z.object({
  type: z.enum([
    StudioEventType.FILE_CHANGED,
    StudioEventType.FILE_CREATED,
    StudioEventType.FILE_DELETED,
  ]),
  path: z.string(),
  content: z.string().optional(),
});

export type FileEvent = z.infer<typeof FileEventSchema>;

// ============================================================================
// STUDIO LAYOUT STATE SCHEMAS
// ============================================================================

/**
 * Panel dimensions schema
 */
export const PanelDimensionsSchema = z.object({
  sidebarWidth: z.number().int().positive().min(200).max(600).default(280),
  outputPanelWidth: z.number().int().positive().min(300).max(800).default(400),
  outputPanelHeight: z.number().int().positive().min(200).max(800).optional(), // For bottom panel mode
});

export type PanelDimensions = z.infer<typeof PanelDimensionsSchema>;

/**
 * Active tabs state schema
 */
export const ActiveTabsSchema = z.object({
  sidebarTab: z.nativeEnum(SidebarTab).default(SidebarTab.FILES),
  outputTab: z.nativeEnum(OutputPanelTab).default(OutputPanelTab.PREVIEW),
  activeFileTabId: z.string().uuid().nullable(),
});

export type ActiveTabs = z.infer<typeof ActiveTabsSchema>;

/**
 * Complete studio state schema (for serialization/persistence)
 */
export const StudioStateSchema = z.object({
  projectId: z.string().uuid(),
  panelDimensions: PanelDimensionsSchema,
  activeTabs: ActiveTabsSchema,
  openFileTabs: z.array(FileTabSchema),
  terminals: z.array(TerminalSessionSchema),
  buildProcess: BuildProcessSchema.nullable(),
  previewConfig: PreviewConfigSchema.nullable(),
  lastUpdated: z.string().datetime(),
});

export type StudioState = z.infer<typeof StudioStateSchema>;
