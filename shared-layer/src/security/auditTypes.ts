/**
 * Audit Types - Type definitions for audit logging and compliance
 * 
 * This module contains types for audit trails, compliance tracking,
 * and security event logging.
 */

import { z } from 'zod';

/**
 * Audit event type
 */
export enum AuditEventType {
  // Authentication events
  LOGIN = 'login',
  LOGOUT = 'logout',
  LOGIN_FAILED = 'login_failed',
  PASSWORD_CHANGE = 'password_change',
  PASSWORD_RESET = 'password_reset',
  MFA_ENABLED = 'mfa_enabled',
  MFA_DISABLED = 'mfa_disabled',
  
  // Authorization events
  ACCESS_GRANTED = 'access_granted',
  ACCESS_DENIED = 'access_denied',
  PERMISSION_CHANGED = 'permission_changed',
  ROLE_ASSIGNED = 'role_assigned',
  ROLE_REMOVED = 'role_removed',
  
  // Resource events
  RESOURCE_CREATED = 'resource_created',
  RESOURCE_UPDATED = 'resource_updated',
  RESOURCE_DELETED = 'resource_deleted',
  RESOURCE_ACCESSED = 'resource_accessed',
  
  // Project events
  PROJECT_CREATED = 'project_created',
  PROJECT_UPDATED = 'project_updated',
  PROJECT_DELETED = 'project_deleted',
  PROJECT_SHARED = 'project_shared',
  
  // Build events
  BUILD_STARTED = 'build_started',
  BUILD_COMPLETED = 'build_completed',
  BUILD_FAILED = 'build_failed',
  
  // Security events
  SECURITY_SCAN = 'security_scan',
  VULNERABILITY_DETECTED = 'vulnerability_detected',
  SECURITY_POLICY_VIOLATION = 'security_policy_violation',
  
  // API events
  API_KEY_CREATED = 'api_key_created',
  API_KEY_REVOKED = 'api_key_revoked',
  API_RATE_LIMIT_EXCEEDED = 'api_rate_limit_exceeded',
  
  // Data events
  DATA_EXPORTED = 'data_exported',
  DATA_IMPORTED = 'data_imported',
  DATA_DELETED = 'data_deleted',
  
  // System events
  SYSTEM_CONFIGURATION_CHANGED = 'system_configuration_changed',
  MAINTENANCE_MODE_ENABLED = 'maintenance_mode_enabled',
  MAINTENANCE_MODE_DISABLED = 'maintenance_mode_disabled',
}

export const AuditEventTypeSchema = z.nativeEnum(AuditEventType);

/**
 * Audit event severity
 */
export enum AuditSeverity {
  INFO = 'info',
  WARNING = 'warning',
  ERROR = 'error',
  CRITICAL = 'critical',
}

export const AuditSeveritySchema = z.nativeEnum(AuditSeverity);

/**
 * Audit event
 */
export const AuditEventSchema = z.object({
  /** Event ID */
  id: z.string().uuid(),
  
  /** Event type */
  eventType: AuditEventTypeSchema,
  
  /** Event severity */
  severity: AuditSeveritySchema,
  
  /** Timestamp */
  timestamp: z.date(),
  
  /** User ID (who performed the action) */
  userId: z.string().uuid().optional(),
  
  /** User email */
  userEmail: z.string().email().optional(),
  
  /** IP address */
  ipAddress: z.string().optional(),
  
  /** User agent */
  userAgent: z.string().optional(),
  
  /** Resource type */
  resourceType: z.string().optional(),
  
  /** Resource ID */
  resourceId: z.string().optional(),
  
  /** Action performed */
  action: z.string(),
  
  /** Action result (success/failure) */
  result: z.enum(['success', 'failure', 'partial']),
  
  /** Description */
  description: z.string().optional(),
  
  /** Additional metadata */
  metadata: z.record(z.any()).optional(),
  
  /** Request ID (for correlation) */
  requestId: z.string().uuid().optional(),
  
  /** Session ID */
  sessionId: z.string().optional(),
  
  /** Geographic location */
  location: z.object({
    country: z.string().optional(),
    region: z.string().optional(),
    city: z.string().optional(),
  }).optional(),
});

export type AuditEvent = z.infer<typeof AuditEventSchema>;

/**
 * Audit log query
 */
export const AuditLogQuerySchema = z.object({
  /** Filter by event types */
  eventTypes: z.array(AuditEventTypeSchema).optional(),
  
  /** Filter by severity */
  severities: z.array(AuditSeveritySchema).optional(),
  
  /** Filter by user ID */
  userId: z.string().uuid().optional(),
  
  /** Filter by resource type */
  resourceType: z.string().optional(),
  
  /** Filter by resource ID */
  resourceId: z.string().optional(),
  
  /** Filter by result */
  result: z.enum(['success', 'failure', 'partial']).optional(),
  
  /** Start date */
  startDate: z.date().optional(),
  
  /** End date */
  endDate: z.date().optional(),
  
  /** Search text (searches in description and metadata) */
  searchText: z.string().optional(),
  
  /** Pagination: page number */
  page: z.number().int().positive().default(1),
  
  /** Pagination: page size */
  pageSize: z.number().int().positive().max(1000).default(50),
  
  /** Sort field */
  sortBy: z.enum(['timestamp', 'severity', 'eventType']).default('timestamp'),
  
  /** Sort direction */
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type AuditLogQuery = z.infer<typeof AuditLogQuerySchema>;

/**
 * Audit log statistics
 */
export const AuditLogStatsSchema = z.object({
  /** Total events */
  totalEvents: z.number().int().min(0),
  
  /** Events by type */
  eventsByType: z.record(z.string(), z.number().int().min(0)),
  
  /** Events by severity */
  eventsBySeverity: z.record(z.string(), z.number().int().min(0)),
  
  /** Events by result */
  eventsByResult: z.record(z.string(), z.number().int().min(0)),
  
  /** Events by hour (last 24 hours) */
  eventsByHour: z.array(z.object({
    hour: z.date(),
    count: z.number().int().min(0),
  })),
  
  /** Top users by activity */
  topUsers: z.array(z.object({
    userId: z.string().uuid(),
    userEmail: z.string().email().optional(),
    eventCount: z.number().int().min(0),
  })),
  
  /** Failed login attempts */
  failedLoginAttempts: z.number().int().min(0),
  
  /** Access denied events */
  accessDeniedCount: z.number().int().min(0),
});

export type AuditLogStats = z.infer<typeof AuditLogStatsSchema>;

/**
 * Compliance report
 */
export const ComplianceReportSchema = z.object({
  /** Report ID */
  id: z.string().uuid(),
  
  /** Report type */
  reportType: z.enum([
    'gdpr',
    'hipaa',
    'sox',
    'pci_dss',
    'iso_27001',
    'custom',
  ]),
  
  /** Report period */
  period: z.object({
    start: z.date(),
    end: z.date(),
  }),
  
  /** Generated at */
  generatedAt: z.date(),
  
  /** Generated by */
  generatedBy: z.string().uuid(),
  
  /** Total audit events analyzed */
  totalEvents: z.number().int().min(0),
  
  /** Compliance status */
  status: z.enum(['compliant', 'non_compliant', 'partially_compliant']),
  
  /** Compliance score (0-100) */
  score: z.number().min(0).max(100),
  
  /** Findings */
  findings: z.array(z.object({
    severity: AuditSeveritySchema,
    category: z.string(),
    description: z.string(),
    recommendation: z.string().optional(),
    eventCount: z.number().int().min(0),
  })),
  
  /** Recommendations */
  recommendations: z.array(z.string()),
  
  /** Metadata */
  metadata: z.record(z.any()).optional(),
});

export type ComplianceReport = z.infer<typeof ComplianceReportSchema>;

/**
 * Audit retention policy
 */
export const AuditRetentionPolicySchema = z.object({
  /** Policy ID */
  id: z.string().uuid(),
  
  /** Policy name */
  name: z.string(),
  
  /** Retention period in days */
  retentionDays: z.number().int().positive(),
  
  /** Event types to which this policy applies */
  eventTypes: z.array(AuditEventTypeSchema).optional(),
  
  /** Severities to which this policy applies */
  severities: z.array(AuditSeveritySchema).optional(),
  
  /** Archive location (for archived logs) */
  archiveLocation: z.string().optional(),
  
  /** Enable archiving */
  enableArchiving: z.boolean().default(true),
  
  /** Enable compression */
  enableCompression: z.boolean().default(true),
  
  /** Policy enabled */
  enabled: z.boolean().default(true),
  
  /** Created at */
  createdAt: z.date(),
  
  /** Updated at */
  updatedAt: z.date(),
});

export type AuditRetentionPolicy = z.infer<typeof AuditRetentionPolicySchema>;

/**
 * Default audit retention policies
 */
export const DEFAULT_AUDIT_RETENTION_POLICIES: AuditRetentionPolicy[] = [
  {
    id: crypto.randomUUID(),
    name: 'Critical Events - 7 Years',
    retentionDays: 365 * 7,
    severities: [AuditSeverity.CRITICAL],
    enableArchiving: true,
    enableCompression: true,
    enabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: crypto.randomUUID(),
    name: 'Security Events - 2 Years',
    retentionDays: 365 * 2,
    eventTypes: [
      AuditEventType.SECURITY_SCAN,
      AuditEventType.VULNERABILITY_DETECTED,
      AuditEventType.SECURITY_POLICY_VIOLATION,
    ],
    enableArchiving: true,
    enableCompression: true,
    enabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: crypto.randomUUID(),
    name: 'General Events - 90 Days',
    retentionDays: 90,
    enableArchiving: false,
    enableCompression: false,
    enabled: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

/**
 * Audit configuration
 */
export const AuditConfigSchema = z.object({
  /** Enable audit logging */
  enabled: z.boolean().default(true),
  
  /** Log all events (including low-severity) */
  logAllEvents: z.boolean().default(true),
  
  /** Minimum severity to log */
  minSeverity: AuditSeveritySchema.default(AuditSeverity.INFO),
  
  /** Batch size for bulk inserts */
  batchSize: z.number().int().positive().default(100),
  
  /** Flush interval in milliseconds */
  flushIntervalMs: z.number().int().positive().default(5000),
  
  /** Enable real-time alerts */
  enableRealTimeAlerts: z.boolean().default(true),
  
  /** Alert on event types */
  alertEventTypes: z.array(AuditEventTypeSchema).default([
    AuditEventType.LOGIN_FAILED,
    AuditEventType.ACCESS_DENIED,
    AuditEventType.SECURITY_POLICY_VIOLATION,
  ]),
});

export type AuditConfig = z.infer<typeof AuditConfigSchema>;

/**
 * Default audit configuration
 */
export const DEFAULT_AUDIT_CONFIG: AuditConfig = {
  enabled: true,
  logAllEvents: true,
  minSeverity: AuditSeverity.INFO,
  batchSize: 100,
  flushIntervalMs: 5000,
  enableRealTimeAlerts: true,
  alertEventTypes: [
    AuditEventType.LOGIN_FAILED,
    AuditEventType.ACCESS_DENIED,
    AuditEventType.SECURITY_POLICY_VIOLATION,
  ],
};
