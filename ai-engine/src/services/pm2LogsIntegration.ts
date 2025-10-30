/**
 * PM2 Logs Integration Service
 * 
 * Monitors PM2 logs for errors and health issues.
 * Auto-detects error patterns and triggers debugging.
 */

import {
  LogEntry,
  ErrorPattern,
  DetectedError,
  LogAnalysisResult,
} from '../types/logAnalysisTypes';

export class PM2LogsIntegration {
  private errorPatterns: ErrorPattern[] = [
    {
      pattern: /ECONNREFUSED/i,
      severity: 'critical',
      category: 'network',
      description: 'Connection refused - service may be down',
    },
    {
      pattern: /ENOTFOUND/i,
      severity: 'high',
      category: 'network',
      description: 'DNS resolution failed',
    },
    {
      pattern: /Error:\s*Cannot find module/i,
      severity: 'critical',
      category: 'dependency',
      description: 'Missing module dependency',
    },
    {
      pattern: /TypeError/i,
      severity: 'high',
      category: 'code',
      description: 'Type error in code',
    },
    {
      pattern: /SyntaxError/i,
      severity: 'critical',
      category: 'code',
      description: 'Syntax error in code',
    },
  ];

  async analyzeLogs(appName: string): Promise<LogAnalysisResult> {
    // In production, call: exec('pm2 logs appName --nostream --lines 1000')
    const logs = await this.fetchLogs(appName);
    return this.analyze(logs);
  }

  private async fetchLogs(appName: string): Promise<LogEntry[]> {
    // Mock implementation
    return [
      {
        timestamp: new Date(),
        level: 'info',
        message: 'Server started on port 3000',
        source: appName,
      },
    ];
  }

  private analyze(logs: LogEntry[]): LogAnalysisResult {
    const errors = this.detectErrors(logs);
    const warnings = logs.filter(l => l.level === 'warn');

    return {
      totalEntries: logs.length,
      errors,
      warnings,
      healthStatus: errors.filter(e => e.pattern.severity === 'critical').length > 0
        ? 'critical'
        : errors.length > 5
        ? 'degraded'
        : 'healthy',
      recommendations: this.generateRecommendations(errors),
    };
  }

  private detectErrors(logs: LogEntry[]): DetectedError[] {
    const detected: Map<string, DetectedError> = new Map();

    logs.filter(l => l.level === 'error').forEach(log => {
      for (const pattern of this.errorPatterns) {
        if (pattern.pattern.test(log.message)) {
          const key = pattern.category;
          const existing = detected.get(key);

          if (existing) {
            existing.occurrences++;
            existing.lastSeen = log.timestamp;
          } else {
            detected.set(key, {
              error: log,
              pattern,
              occurrences: 1,
              firstSeen: log.timestamp,
              lastSeen: log.timestamp,
            });
          }
        }
      }
    });

    return Array.from(detected.values());
  }

  private generateRecommendations(errors: DetectedError[]): string[] {
    return errors.map(e => `Fix ${e.pattern.category} issue: ${e.pattern.description}`);
  }
}
