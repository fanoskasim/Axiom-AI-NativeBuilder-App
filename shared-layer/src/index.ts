/**
 * @axiom/shared-layer
 * Single source of truth for contracts, types, and shared utilities
 */

// Configuration
export * from './config/loader';
export * from './config/qualityGates';
export * from './config/schema';

// Contracts (Zod schemas and inferred types)
export * from './contracts/apiContracts';
export * from './contracts/agentContracts';
export * from './contracts/projectContracts';
export * from './contracts/apbContracts';
export * from './contracts/memoryContracts';
export * from './contracts/aiEngineContracts';
export * from './contracts/billingContracts';
export * from './contracts/paymentContracts';
export * from './contracts/policyContracts';
export * from './contracts/studioContracts';

// Memory
export * from './memory';
export * from './memory/memoryTypes';
export * from './memory/vectorTypes';

// Observability (Node.js-only)
export * from './observability/logger';
export * from './observability/metrics';
export * from './observability/performance';
export * from './observability/tracing';

// Security
export * from './security/auditTypes';
export * from './security/policyEnforcer';
export * from './security/roles';

// Schema Validation
export * from './schema/validationSchemas';

// Types (Additional type definitions)
export * from './types/debuggingTypes';
export * from './types/cdpDebuggerTypes';
export * from './types/collaborationTypes';
export * from './types/marketplaceTypes';

// Note: UI Components like Button.tsx are available but not exported from main index
// Import directly if needed: import { Button } from '@axiom/shared-layer/ui/Button';

// Re-export commonly used types
export type {
  ApiResponse,
  Pagination,
  HealthCheck,
} from './contracts/apiContracts';

export type {
  AgentTask,
  AgentResult,
  AgentConfig,
  AgentExecuteRequest,
} from './contracts/agentContracts';

export type {
  Project,
  ProjectCreateRequest,
  ProjectUpdateRequest,
  ProjectFile,
} from './contracts/projectContracts';

export type {
  APBBuildRequest,
  APBProgressEvent,
  APBTask,
  Blueprint,
  CodeGenerationOutput,
} from './contracts/apbContracts';

export type {
  Memory,
  StoreMemoryOptions,
  RetrieveMemoryOptions,
  RetrievedMemory,
  EnrichedContext,
  ContextQuery,
  MemoryStats,
  EmbeddingResult,
  BatchEmbeddingResult,
} from './contracts/memoryContracts';

// Enums
export {
  ErrorCode,
} from './contracts/apiContracts';

export {
  AgentType,
  AgentStatus,
} from './contracts/agentContracts';

export {
  ProjectStatus,
} from './contracts/projectContracts';

export {
  APBPhase,
} from './contracts/apbContracts';

export {
  MemoryType,
} from './contracts/memoryContracts';

export type {
  FileTab,
  BuildProcess,
  ConsoleLog,
  TerminalSession,
  PreviewConfig,
  SearchQuery,
  SearchResult,
  SearchResponse,
  PackageInfo,
  GitStatus,
  GitCommit,
  GitBranch,
  PanelDimensions,
  ActiveTabs,
  StudioState,
} from './contracts/studioContracts';

export {
  SidebarTab,
  OutputPanelTab,
  ProcessStatus,
  ConsoleLogLevel,
  SearchScope,
  StudioEventType,
} from './contracts/studioContracts';
