import { Request, Response, NextFunction } from 'express';
import { logger } from '@axiom/shared-layer';

export async function handleStripeWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const event = req.body;
    logger.info('Stripe webhook received', { type: event.type });
    res.json({ received: true });
  } catch (error) {
    next(error);
  }
}

export async function handleGitHubWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const event = req.headers['x-github-event'];
    logger.info('GitHub webhook received', { event });
    res.json({ received: true });
  } catch (error) {
    next(error);
  }
}
