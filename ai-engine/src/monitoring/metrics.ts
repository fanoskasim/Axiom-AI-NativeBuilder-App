import { Registry, Counter, Gauge, Histogram } from 'prom-client';

// Create a Registry
export const register = new Registry();

// Add default labels to all metrics
register.setDefaultLabels({
  app: 'axiom-ai-engine',
});

// Agent Task Metrics
export const agentTasksStarted = new Counter({
  name: 'axiom_agent_tasks_started_total',
  help: 'Total number of agent tasks started',
  labelNames: ['agent_type'],
  registers: [register],
});

export const agentTasksCompleted = new Counter({
  name: 'axiom_agent_tasks_completed_total',
  help: 'Total number of agent tasks completed successfully',
  labelNames: ['agent_type'],
  registers: [register],
});

export const agentTasksFailed = new Counter({
  name: 'axiom_agent_tasks_failed_total',
  help: 'Total number of agent tasks that failed',
  labelNames: ['agent_type'],
  registers: [register],
});

export const agentExecutionDuration = new Histogram({
  name: 'axiom_agent_execution_duration_seconds',
  help: 'Agent task execution duration in seconds',
  labelNames: ['agent_type'],
  buckets: [1, 5, 10, 30, 60, 120, 300],
  registers: [register],
});

export const agentTokensUsed = new Counter({
  name: 'axiom_agent_tokens_used_total',
  help: 'Total tokens used by agents',
  labelNames: ['agent_type'],
  registers: [register],
});

// APB Build Metrics
export const apbBuildsStarted = new Counter({
  name: 'axiom_apb_builds_started_total',
  help: 'Total number of APB builds started',
  registers: [register],
});

export const apbBuildsCompleted = new Counter({
  name: 'axiom_apb_builds_completed_total',
  help: 'Total number of APB builds completed',
  labelNames: ['status'], // 'success' or 'failure'
  registers: [register],
});

export const apbBuildsActive = new Gauge({
  name: 'axiom_apb_builds_active',
  help: 'Number of currently active APB builds',
  registers: [register],
});

export const apbBuildDuration = new Histogram({
  name: 'axiom_apb_build_duration_seconds',
  help: 'APB build duration in seconds',
  buckets: [60, 300, 600, 1800, 3600, 7200],
  registers: [register],
});

export const apbPhaseProgress = new Gauge({
  name: 'axiom_apb_phase_progress',
  help: 'Current progress of APB phase (0-100)',
  labelNames: ['build_id', 'phase'],
  registers: [register],
});

// Queue Metrics
export const queueDepth = new Gauge({
  name: 'axiom_queue_depth',
  help: 'Number of tasks in the queue',
  labelNames: ['queue_name', 'status'], // status: 'waiting', 'active', 'completed', 'failed'
  registers: [register],
});

export const queueProcessingTime = new Histogram({
  name: 'axiom_queue_processing_time_seconds',
  help: 'Task processing time in seconds',
  labelNames: ['queue_name'],
  buckets: [1, 5, 10, 30, 60, 120, 300],
  registers: [register],
});

// Healing Metrics
export const healingAttempts = new Counter({
  name: 'axiom_healing_attempts_total',
  help: 'Total number of healing attempts',
  labelNames: ['success'], // 'true' or 'false'
  registers: [register],
});

export const healingIterations = new Histogram({
  name: 'axiom_healing_iterations',
  help: 'Number of iterations to heal an error',
  buckets: [1, 2, 3, 4, 5],
  registers: [register],
});

export const errorPatternsMatched = new Counter({
  name: 'axiom_error_patterns_matched_total',
  help: 'Total number of error patterns matched',
  registers: [register],
});

// Council Metrics
export const debatesStarted = new Counter({
  name: 'axiom_debates_started_total',
  help: 'Total number of debates started',
  labelNames: ['topic_type'],
  registers: [register],
});

export const debatesCompleted = new Counter({
  name: 'axiom_debates_completed_total',
  help: 'Total number of debates completed',
  labelNames: ['consensus_reached'], // 'true' or 'false'
  registers: [register],
});

export const debateRounds = new Histogram({
  name: 'axiom_debate_rounds',
  help: 'Number of rounds in a debate',
  buckets: [1, 2, 3, 4, 5],
  registers: [register],
});

// System Health Metrics
export const redisConnected = new Gauge({
  name: 'axiom_redis_connected',
  help: 'Redis connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const databaseConnected = new Gauge({
  name: 'axiom_database_connected',
  help: 'Database connection status (1 = connected, 0 = disconnected)',
  registers: [register],
});

export const metrics = {
  agentTasksStarted,
  agentTasksCompleted,
  agentTasksFailed,
  agentExecutionDuration,
  agentTokensUsed,
  apbBuildsStarted,
  apbBuildsCompleted,
  apbBuildsActive,
  apbBuildDuration,
  apbPhaseProgress,
  queueDepth,
  queueProcessingTime,
  healingAttempts,
  healingIterations,
  errorPatternsMatched,
  debatesStarted,
  debatesCompleted,
  debateRounds,
  redisConnected,
  databaseConnected,
};
