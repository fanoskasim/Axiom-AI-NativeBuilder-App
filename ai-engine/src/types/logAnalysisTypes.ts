/**
 * Log Analysis Types
 * 
 * Defines structures for PM2 logs integration and analysis.
 */

export interface LogEntry {
  timestamp: Date;
  level: 'info' | 'warn' | 'error' | 'debug';
  message: string;
  source: string; // App name
  pid?: number;
  metadata?: Record<string, any>;
}

export interface ErrorPattern {
  pattern: RegExp;
  severity: 'critical' | 'high' | 'medium' | 'low';
  category: string;
  description: string;
}

export interface DetectedError {
  error: LogEntry;
  pattern: ErrorPattern;
  occurrences: number;
  firstSeen: Date;
  lastSeen: Date;
  suggestedFix?: string;
}

export interface LogAnalysisResult {
  totalEntries: number;
  errors: DetectedError[];
  warnings: LogEntry[];
  healthStatus: 'healthy' | 'degraded' | 'critical';
  recommendations: string[];
}
