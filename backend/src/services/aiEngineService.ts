/**
 * AI Engine Service
 * Enhanced proxy service for comprehensive AI Engine communication
 * Provides type-safe wrappers for all AI Engine capabilities
 */

import axios, { AxiosError, AxiosRequestConfig } from 'axios';
import { logger } from '@axiom/shared-layer';

const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:3001';
const AI_ENGINE_API_KEY = process.env.AI_ENGINE_API_KEY;

interface AIEngineRequestConfig {
  timeout?: number;
  headers?: Record<string, string>;
}

export class AIEngineService {
  private baseURL: string;
  private apiKey?: string;

  constructor() {
    this.baseURL = AI_ENGINE_URL;
    this.apiKey = AI_ENGINE_API_KEY;
  }

  /**
   * Make a request to AI Engine with error handling
   */
  private async makeRequest<T>(
    method: 'get' | 'post',
    path: string,
    data?: any,
    config?: AIEngineRequestConfig
  ): Promise<T> {
    try {
      const axiosConfig: AxiosRequestConfig = {
        method,
        url: `${this.baseURL}${path}`,
        headers: {
          'Content-Type': 'application/json',
          ...(this.apiKey && { 'X-API-Key': this.apiKey }),
          ...(config?.headers || {}),
        },
        ...(data && { data }),
        timeout: config?.timeout || 30000,
      };

      const response = await axios(axiosConfig);
      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError;
        logger.error('AI Engine request failed', {
          path,
          status: axiosError.response?.status,
          message: axiosError.message,
          details: axiosError.response?.data,
        });
      } else {
        logger.error('AI Engine request failed with unknown error', { error });
      }
      throw error;
    }
  }

  // ============================================================================
  // APB Operations
  // ============================================================================

  async startAPBBuild(request: {
    projectId: string;
    goal: string;
    requirements?: any;
    preferences?: any;
  }) {
    return this.makeRequest('post', '/api/internal/apb/start', request, {
      timeout: 60000,
    });
  }

  async getAPBStatus(projectId: string) {
    return this.makeRequest('get', `/api/internal/apb/status/${projectId}`);
  }

  async cancelAPBBuild(projectId: string) {
    return this.makeRequest('post', '/api/internal/apb/cancel', { projectId });
  }

  // ============================================================================
  // Agent Operations
  // ============================================================================

  async executeAgent(request: {
    agentType: string;
    task: string;
    context?: any;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/agents/execute', request, {
      timeout: 120000,
    });
  }

  async getAgentsStatus() {
    return this.makeRequest('get', '/api/internal/agents/status');
  }

  async getAgentHistory(agentType: string, limit: number = 50, offset: number = 0) {
    return this.makeRequest(
      'get',
      `/api/internal/agents/history/${agentType}?limit=${limit}&offset=${offset}`
    );
  }

  // ============================================================================
  // Council Operations
  // ============================================================================

  async startCouncilDebate(request: {
    topic: string;
    description: string;
    context: any;
    requiredAgents: string[];
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/council/debate', request, {
      timeout: 180000,
    });
  }

  async getCouncilSession(sessionId: string) {
    return this.makeRequest('get', `/api/internal/council/session/${sessionId}`);
  }

  // ============================================================================
  // Healing & Debugging Operations
  // ============================================================================

  async analyzeError(request: {
    error: any;
    codeContext?: string;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/debugging/analyze', request, {
      timeout: 60000,
    });
  }

  async executeHealing(request: {
    issues: any[];
    strategy: string;
    projectId: string;
  }) {
    return this.makeRequest('post', '/api/internal/healing/execute', request, {
      timeout: 180000,
    });
  }

  async getHealingStatus(sessionId: string) {
    return this.makeRequest('get', `/api/internal/healing/status/${sessionId}`);
  }

  // ============================================================================
  // Memory Operations
  // ============================================================================

  async storeMemory(request: {
    type: string;
    content: any;
    metadata?: any;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/memory/store', request);
  }

  async queryMemories(request: {
    filters?: any;
    similarity?: any;
    limit?: number;
  }) {
    return this.makeRequest('post', '/api/internal/memory/query', request);
  }

  async getProjectMemories(projectId: string, limit: number = 100, offset: number = 0) {
    return this.makeRequest(
      'get',
      `/api/internal/memory/project/${projectId}?limit=${limit}&offset=${offset}`
    );
  }

  // ============================================================================
  // Decision & Explainability Operations
  // ============================================================================

  async getDecisionExplanation(decisionId: string, format: string = 'technical') {
    return this.makeRequest('get', `/api/internal/decisions/${decisionId}?format=${format}`);
  }

  async getProjectDecisions(projectId: string, limit: number = 50, offset: number = 0) {
    return this.makeRequest(
      'get',
      `/api/internal/decisions/project/${projectId}?limit=${limit}&offset=${offset}`
    );
  }

  async compareDecisions(decisionIds: string[]) {
    return this.makeRequest('post', '/api/internal/decisions/compare', { decisionIds });
  }

  // ============================================================================
  // Quality & Security Operations
  // ============================================================================

  async analyzeCodeQuality(request: {
    code: string;
    language: string;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/quality/analyze', request);
  }

  async performSecurityScan(request: {
    code: string;
    language: string;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/security/scan', request);
  }

  async checkCompliance(request: {
    standards: string[];
    code: string;
    projectId?: string;
  }) {
    return this.makeRequest('post', '/api/internal/compliance/check', request);
  }

  // ============================================================================
  // Health & Monitoring Operations
  // ============================================================================

  async healthCheck() {
    try {
      const response = await this.makeRequest('get', '/health');
      return { status: 'healthy', ...response };
    } catch (error) {
      return { status: 'unhealthy', error: 'Cannot connect to AI Engine' };
    }
  }

  async getProjectHealth(projectId: string) {
    return this.makeRequest('get', `/api/internal/health/project/${projectId}`);
  }

  async getMetrics() {
    return this.makeRequest('get', '/api/internal/metrics');
  }

  async getStats() {
    return this.makeRequest('get', '/api/internal/stats');
  }
}

// Export singleton instance
export const aiEngineService = new AIEngineService();
