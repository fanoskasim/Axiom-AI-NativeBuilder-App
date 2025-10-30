/**
 * Realtime Service
 * Manages real-time updates and subscriptions
 * Built on shared-layer foundation
 */

import { EventEmitter } from 'events';
import { logger } from '@axiom/shared-layer';

export class RealtimeService extends EventEmitter {
  private subscriptions: Map<string, Set<string>> = new Map();
  
  /**
   * Subscribe to project updates
   */
  subscribeToProject(userId: string, projectId: string) {
    const key = `project:${projectId}`;
    
    if (!this.subscriptions.has(key)) {
      this.subscriptions.set(key, new Set());
    }
    
    this.subscriptions.get(key)!.add(userId);
    
    logger.debug('User subscribed to project', { userId, projectId });
  }
  
  /**
   * Unsubscribe from project updates
   */
  unsubscribeFromProject(userId: string, projectId: string) {
    const key = `project:${projectId}`;
    
    if (this.subscriptions.has(key)) {
      this.subscriptions.get(key)!.delete(userId);
      
      if (this.subscriptions.get(key)!.size === 0) {
        this.subscriptions.delete(key);
      }
    }
    
    logger.debug('User unsubscribed from project', { userId, projectId });
  }
  
  /**
   * Broadcast project update
   */
  broadcastProjectUpdate(projectId: string, data: any) {
    const key = `project:${projectId}`;
    
    if (this.subscriptions.has(key)) {
      const subscribers = Array.from(this.subscriptions.get(key)!);
      
      this.emit('project:update', {
        projectId,
        subscribers,
        data,
      });
      
      logger.debug('Project update broadcasted', { 
        projectId, 
        subscriberCount: subscribers.length 
      });
    }
  }
  
  /**
   * Broadcast APB build progress
   */
  broadcastBuildProgress(buildId: string, progress: any) {
    this.emit('build:progress', {
      buildId,
      progress,
    });
  }
}

export const realtimeService = new RealtimeService();
