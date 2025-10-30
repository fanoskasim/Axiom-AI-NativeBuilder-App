/**
 * Agent Controller
 * Handles agent execution, management, and council debates
 */

import { Request, Response, NextFunction } from 'express';
import { AgentService } from '../services/agentService';
import { logger } from '@axiom/shared-layer';
import { AgentType, AgentStatus } from '@axiom/shared-layer';

const agentService = new AgentService();

/**
 * Execute agent task
 */
export async function executeAgent(req: Request, res: Response, next: NextFunction) {
  try {
    const { agentType, prompt, context, projectId } = req.body;
    
    logger.info('Executing agent', { agentType, projectId });
    
    const result = await agentService.executeAgent({
      agentType,
      prompt,
      context,
      projectId,
    });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get agent status
 */
export async function getAgentStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { agentId } = req.params;
    
    const status = await agentService.getAgentStatus(agentId);
    
    res.json({
      success: true,
      data: status,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * List available agents
 */
export async function listAgents(req: Request, res: Response, next: NextFunction) {
  try {
    const agents = Object.values(AgentType).map(type => ({
      type,
      status: AgentStatus.IDLE,
      capabilities: [],
    }));
    
    res.json({
      success: true,
      data: agents,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Start council debate
 */
export async function startCouncilDebate(req: Request, res: Response, next: NextFunction) {
  try {
    const { topic, participants, maxRounds, consensusThreshold, projectId } = req.body;
    
    logger.info('Starting council debate', { topic, participants: participants.length });
    
    const result = await agentService.startCouncilDebate({
      topic,
      participants,
      maxRounds: maxRounds || 3,
      consensusThreshold: consensusThreshold || 0.6,
      projectId,
    });
    
    res.json({
      success: true,
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Get agent execution history
 */
export async function getAgentHistory(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId } = req.params;
    const { page = 1, pageSize = 20 } = req.query;
    
    const history = await agentService.getExecutionHistory(projectId, {
      page: Number(page),
      pageSize: Number(pageSize),
    });
    
    res.json({
      success: true,
      data: history,
    });
  } catch (error) {
    next(error);
  }
}
