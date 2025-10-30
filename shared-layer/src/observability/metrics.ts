import { Registry, Counter, Histogram, Gauge } from 'prom-client';

/**
 * Prometheus Metrics Registry
 */
export const metricsRegistry = new Registry();

// Default labels for all metrics
metricsRegistry.setDefaultLabels({
  app: 'axiom',
  env: process.env.NODE_ENV || 'development',
});

/**
 * HTTP Metrics
 */
export const httpRequestsTotal = new Counter({
  name: 'http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code'],
  registers: [metricsRegistry],
});

export const httpRequestDuration = new Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 5, 10],
  registers: [metricsRegistry],
});

/**
 * AI Agent Metrics
 */
export const agentTasksTotal = new Counter({
  name: 'agent_tasks_total',
  help: 'Total number of agent tasks',
  labelNames: ['agent_type', 'status'],
  registers: [metricsRegistry],
});

export const agentTaskDuration = new Histogram({
  name: 'agent_task_duration_seconds',
  help: 'Duration of agent tasks in seconds',
  labelNames: ['agent_type', 'status'],
  buckets: [1, 5, 10, 30, 60, 120, 300, 600],
  registers: [metricsRegistry],
});

export const agentTokensUsed = new Counter({
  name: 'agent_tokens_used_total',
  help: 'Total tokens used by AI agents',
  labelNames: ['agent_type', 'model'],
  registers: [metricsRegistry],
});

/**
 * APB (Autonomous Project Builder) Metrics
 */
export const apbBuildsTotal = new Counter({
  name: 'apb_builds_total',
  help: 'Total number of APB builds',
  labelNames: ['status'],
  registers: [metricsRegistry],
});

export const apbBuildDuration = new Histogram({
  name: 'apb_build_duration_seconds',
  help: 'Duration of APB builds in seconds',
  labelNames: ['phase', 'status'],
  buckets: [60, 300, 600, 1800, 3600, 7200],
  registers: [metricsRegistry],
});

export const apbActiveBuilds = new Gauge({
  name: 'apb_active_builds',
  help: 'Number of currently active APB builds',
  registers: [metricsRegistry],
});

/**
 * Self-Healing Metrics
 */
export const healingAttemptsTotal = new Counter({
  name: 'healing_attempts_total',
  help: 'Total number of self-healing attempts',
  labelNames: ['error_type', 'success'],
  registers: [metricsRegistry],
});

export const healingDuration = new Histogram({
  name: 'healing_duration_seconds',
  help: 'Duration of self-healing operations',
  labelNames: ['error_type', 'success'],
  buckets: [1, 5, 10, 30, 60, 120],
  registers: [metricsRegistry],
});

/**
 * Database Metrics
 */
export const dbQueryDuration = new Histogram({
  name: 'db_query_duration_seconds',
  help: 'Duration of database queries',
  labelNames: ['operation', 'model'],
  buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1],
  registers: [metricsRegistry],
});

export const dbConnectionsActive = new Gauge({
  name: 'db_connections_active',
  help: 'Number of active database connections',
  registers: [metricsRegistry],
});

/**
 * Memory/Vector Store Metrics
 */
export const vectorSearchDuration = new Histogram({
  name: 'vector_search_duration_seconds',
  help: 'Duration of vector similarity searches',
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [metricsRegistry],
});

export const vectorEmbeddingsGenerated = new Counter({
  name: 'vector_embeddings_generated_total',
  help: 'Total number of vector embeddings generated',
  labelNames: ['source'],
  registers: [metricsRegistry],
});

/**
 * Security Metrics
 */
export const securityScansTotal = new Counter({
  name: 'security_scans_total',
  help: 'Total number of security scans',
  labelNames: ['scan_type', 'severity'],
  registers: [metricsRegistry],
});

export const policyViolationsTotal = new Counter({
  name: 'policy_violations_total',
  help: 'Total number of policy violations detected',
  labelNames: ['policy_type', 'severity'],
  registers: [metricsRegistry],
});

/**
 * Additional Agent Metrics
 */
export const agentTasksStarted = new Counter({
  name: 'agent_tasks_started_total',
  help: 'Total number of agent tasks started',
  labelNames: ['agent_type'],
  registers: [metricsRegistry],
});

export const agentTasksCompleted = new Counter({
  name: 'agent_tasks_completed_total',
  help: 'Total number of agent tasks completed successfully',
  labelNames: ['agent_type'],
  registers: [metricsRegistry],
});

export const agentTasksFailed = new Counter({
  name: 'agent_tasks_failed_total',
  help: 'Total number of agent tasks that failed',
  labelNames: ['agent_type'],
  registers: [metricsRegistry],
});

export const agentTasksCreated = new Counter({
  name: 'agent_tasks_created_total',
  help: 'Total number of agent tasks created',
  labelNames: ['agent_type'],
  registers: [metricsRegistry],
});

export const agentTasksCancelled = new Counter({
  name: 'agent_tasks_cancelled_total',
  help: 'Total number of agent tasks cancelled',
  labelNames: ['agent_type'],
  registers: [metricsRegistry],
});

export const apbBuildsStarted = new Counter({
  name: 'apb_builds_started_total',
  help: 'Total number of APB builds started',
  registers: [metricsRegistry],
});

export const apbBuildsCompleted = new Counter({
  name: 'apb_builds_completed_total',
  help: 'Total number of APB builds completed',
  labelNames: ['status'],
  registers: [metricsRegistry],
});

export const apbSelfHealingAttempts = new Counter({
  name: 'apb_self_healing_attempts_total',
  help: 'Total number of APB self-healing attempts',
  labelNames: ['result'],
  registers: [metricsRegistry],
});

/**
 * Council/Debate Metrics
 */
export const councilDebatesStarted = new Counter({
  name: 'council_debates_started_total',
  help: 'Total number of council debates started',
  labelNames: ['priority'],
  registers: [metricsRegistry],
});

export const councilDebatesCompleted = new Counter({
  name: 'council_debates_completed_total',
  help: 'Total number of council debates completed',
  labelNames: ['result'],
  registers: [metricsRegistry],
});

/**
 * Self-Healing/Debugger Metrics
 */
export const selfHealingAttempts = new Counter({
  name: 'self_healing_attempts_total',
  help: 'Total number of autonomous self-healing attempts',
  labelNames: ['error_type', 'result'],
  registers: [metricsRegistry],
});

export const selfHealingPatternsLearned = new Counter({
  name: 'self_healing_patterns_learned_total',
  help: 'Total number of error patterns learned by the system',
  labelNames: ['pattern_type'],
  registers: [metricsRegistry],
});

/**
 * Unified metrics object for convenient access
 */
export const metrics = {
  // HTTP
  httpRequestsTotal,
  httpRequestDuration,
  // Agent
  agentTasksTotal,
  agentTaskDuration,
  agentTokensUsed,
  agentTasksStarted,
  agentTasksCompleted,
  agentTasksFailed,
  agentTasksCreated,
  agentTasksCancelled,
  // APB
  apbBuildsTotal,
  apbBuildDuration,
  apbActiveBuilds,
  apbBuildsStarted,
  apbBuildsCompleted,
  apbSelfHealingAttempts,
  // Council
  councilDebatesStarted,
  councilDebatesCompleted,
  // Healing
  healingAttemptsTotal,
  healingDuration,
  selfHealingAttempts,
  selfHealingPatternsLearned,
  // Database
  dbQueryDuration,
  dbConnectionsActive,
  // Vector
  vectorSearchDuration,
  vectorEmbeddingsGenerated,
  // Security
  securityScansTotal,
  policyViolationsTotal,
};

/**
 * Export metrics for Prometheus scraping
 */
export async function getMetrics(): Promise<string> {
  return metricsRegistry.metrics();
}
