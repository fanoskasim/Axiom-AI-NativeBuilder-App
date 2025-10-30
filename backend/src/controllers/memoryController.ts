/**
 * Memory Controller
 * Handles memory storage, retrieval, and context enrichment
 */

import { Request, Response, NextFunction } from 'express';
import { MemoryService } from '../services/memoryService';
import { logger } from '@axiom/shared-layer';

const memoryService = new MemoryService();

export async function storeMemory(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId, type, content, metadata } = req.body;
    
    logger.info('Storing memory', { projectId, type });
    
    const memory = await memoryService.store({
      projectId,
      type,
      content,
      metadata,
    });
    
    res.json({
      success: true,
      data: memory,
    });
  } catch (error) {
    next(error);
  }
}

export async function retrieveMemories(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId, query, topK, types, minSimilarity } = req.body;
    
    const memories = await memoryService.retrieve({
      projectId,
      query,
      topK: topK || 5,
      types,
      minSimilarity: minSimilarity || 0.5,
    });
    
    res.json({
      success: true,
      data: memories,
    });
  } catch (error) {
    next(error);
  }
}

export async function getMemoryStats(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId } = req.params;
    
    const stats = await memoryService.getStats(projectId);
    
    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    next(error);
  }
}

export async function enrichContext(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId, query, contextTypes } = req.body;
    
    const enrichedContext = await memoryService.enrichContext({
      projectId,
      query,
      contextTypes,
    });
    
    res.json({
      success: true,
      data: enrichedContext,
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteProjectMemories(req: Request, res: Response, next: NextFunction) {
  try {
    const { projectId } = req.params;
    
    await memoryService.deleteProjectMemories(projectId);
    
    res.json({
      success: true,
      message: 'Project memories deleted',
    });
  } catch (error) {
    next(error);
  }
}
