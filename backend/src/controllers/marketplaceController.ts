/**
 * Marketplace Controller
 * Handles templates, extensions, and marketplace operations
 */

import { Request, Response, NextFunction } from 'express';
import { MarketplaceService } from '../services/marketplace/marketplaceService';
import { logger } from '@axiom/shared-layer';

const marketplaceService = new MarketplaceService();

export async function searchMarketplace(req: Request, res: Response, next: NextFunction) {
  try {
    const { query, type, categories, technologies, tags, featuredOnly, minRating, sortBy, sortOrder, page, pageSize } = req.query;
    
    const results = await marketplaceService.search({
      query: query as string,
      type: type as any,
      categories: categories ? (categories as string).split(',') as any : undefined,
      technologies: technologies ? (technologies as string).split(',') as any : undefined,
      tags: tags ? (tags as string).split(',') : undefined,
      featuredOnly: featuredOnly === 'true',
      minRating: minRating ? Number(minRating) : undefined,
      sortBy: (sortBy as any) || 'popularity',
      sortOrder: (sortOrder as any) || 'desc',
      page: page ? Number(page) : 1,
      pageSize: pageSize ? Number(pageSize) : 20,
    });
    
    res.json({
      success: true,
      data: results,
    });
  } catch (error) {
    next(error);
  }
}

export async function getTemplateById(req: Request, res: Response, next: NextFunction) {
  try {
    const { id } = req.params;
    
    const template = await marketplaceService.getTemplateById(id);
    
    res.json({
      success: true,
      data: template,
    });
  } catch (error) {
    next(error);
  }
}

export async function installTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const { templateId, projectId } = req.body;
    
    logger.info('Installing template', { userId, templateId, projectId });
    
    const installation = await marketplaceService.installTemplate({
      userId,
      templateId,
      projectId,
    });
    
    res.json({
      success: true,
      data: installation,
    });
  } catch (error) {
    next(error);
  }
}

export async function publishTemplate(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    const templateData = req.body;
    
    logger.info('Publishing template', { userId, name: templateData.name });
    
    const template = await marketplaceService.publishTemplate({
      ...templateData,
      authorId: userId,
    });
    
    res.json({
      success: true,
      data: template,
    });
  } catch (error) {
    next(error);
  }
}

export async function listUserInstallations(req: Request, res: Response, next: NextFunction) {
  try {
    const userId = req.user!.id;
    
    const installations = await marketplaceService.getUserInstallations(userId);
    
    res.json({
      success: true,
      data: installations,
    });
  } catch (error) {
    next(error);
  }
}
