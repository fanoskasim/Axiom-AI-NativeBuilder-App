/**
 * Agent Service
 * Manages agent execution, council debates, and agent lifecycle
 * Built on shared-layer foundation
 */

import { PrismaClient } from '@prisma/client';
import { 
  logger, 
  AgentType, 
  AgentStatus,
  AgentExecutionRequestSchema,
  CouncilDebateRequestSchema 
} from '@axiom/shared-layer';
import axios from 'axios';

const prisma = new PrismaClient();
const AI_ENGINE_URL = process.env.AI_ENGINE_URL || 'http://localhost:3001';

export class AgentService {
  /**
   * Execute agent task
   */
  async executeAgent(request: {
    agentType: AgentType;
    prompt: string;
    context?: any;
    projectId?: string;
  }) {
    logger.info('Executing agent', { agentType: request.agentType });
    
    // Validate request using shared-layer schema
    const validated = AgentExecutionRequestSchema.parse(request);
    
    try {
      // Call AI Engine
      const response = await axios.post(`${AI_ENGINE_URL}/api/internal/agent/execute`, validated);
      
      // Store execution result in database
      await prisma.agentExecution.create({
        data: {
          agentType: request.agentType,
          projectId: request.projectId,
          status: AgentStatus.COMPLETED,
          input: { agentType: request.agentType, prompt: request.prompt, context: request.context },
          output: response.data,
          completedAt: new Date(),
        },
      });
      
      return response.data;
    } catch (error) {
      logger.error('Agent execution failed', { error, agentType: request.agentType });
      throw error;
    }
  }
  
  /**
   * Get agent status
   */
  async getAgentStatus(agentId: string) {
    const execution = await prisma.agentExecution.findUnique({
      where: { id: agentId },
    });
    
    if (!execution) {
      throw new Error('Agent execution not found');
    }
    
    return {
      id: execution.id,
      agentType: execution.agentType,
      status: execution.status,
      result: execution.output,
      executedAt: execution.completedAt,
    };
  }
  
  /**
   * Start council debate
   */
  async startCouncilDebate(request: {
    topic: string;
    participants: AgentType[];
    maxRounds?: number;
    consensusThreshold?: number;
    projectId?: string;
  }) {
    logger.info('Starting council debate', { topic: request.topic });
    
    // Validate using shared-layer schema
    const validated = CouncilDebateRequestSchema.parse(request);
    
    try {
      const response = await axios.post(`${AI_ENGINE_URL}/api/internal/council/debate`, validated);
      return response.data;
    } catch (error) {
      logger.error('Council debate failed', { error });
      throw error;
    }
  }
  
  /**
   * Get agent execution history
   */
  async getExecutionHistory(projectId: string, options: { page: number; pageSize: number }) {
    const executions = await prisma.agentExecution.findMany({
      where: { projectId },
      orderBy: { completedAt: 'desc' },
      skip: (options.page - 1) * options.pageSize,
      take: options.pageSize,
    });
    
    const total = await prisma.agentExecution.count({ where: { projectId } });
    
    return {
      items: executions,
      total,
      page: options.page,
      pageSize: options.pageSize,
      totalPages: Math.ceil(total / options.pageSize),
    };
  }
}
