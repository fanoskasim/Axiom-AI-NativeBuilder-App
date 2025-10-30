import { createClient, RedisClientType } from 'redis';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';

export interface AgentMessage {
  id: string;
  from: AgentType;
  to: AgentType | 'broadcast';
  type: 'request' | 'response' | 'notification' | 'broadcast';
  payload: any;
  correlationId?: string; // For request-response pattern
  timestamp: Date;
  ttl?: number; // Time-to-live in seconds
}

export interface MessageHandler {
  (message: AgentMessage): Promise<void> | void;
}

/**
 * AgentCommunicationService manages inter-agent message passing
 * Features:
 * - Request/response pattern for agent queries
 * - Broadcast pattern for notifications
 * - Message persistence for audit
 * - Timeout and failure handling
 * - Redis pub/sub for real-time communication
 */
export class AgentCommunicationService {
  private publisherClient: RedisClientType;
  private subscriberClient: RedisClientType;
  private handlers: Map<AgentType, MessageHandler[]>;
  private pendingRequests: Map<
    string,
    {
      resolve: (response: any) => void;
      reject: (error: Error) => void;
      timeout: NodeJS.Timeout;
    }
  >;
  private messageHistory: AgentMessage[];
  private maxHistorySize: number = 1000;
  private isInitialized: boolean = false;

  constructor(private redisUrl: string) {
    this.publisherClient = createClient({ url: redisUrl });
    this.subscriberClient = createClient({ url: redisUrl });
    this.handlers = new Map();
    this.pendingRequests = new Map();
    this.messageHistory = [];
  }

  /**
   * Initialize the communication service
   */
  async initialize(): Promise<void> {
    if (this.isInitialized) {
      return;
    }

    await this.publisherClient.connect();
    await this.subscriberClient.connect();

    logger.info('AgentCommunicationService initialized');
    this.isInitialized = true;
  }

  /**
   * Register a message handler for an agent
   */
  registerHandler(agentType: AgentType, handler: MessageHandler): void {
    if (!this.handlers.has(agentType)) {
      this.handlers.set(agentType, []);

      // Subscribe to agent's channel
      const channel = this.getChannelName(agentType);
      this.subscriberClient.subscribe(channel, async (messageJson) => {
        try {
          const message: AgentMessage = JSON.parse(messageJson);
          await this.handleMessage(message);
        } catch (error) {
          logger.error('Failed to handle message', {
            channel,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      });

      logger.info('Registered message handler', { agentType, channel });
    }

    const handlers = this.handlers.get(agentType)!;
    handlers.push(handler);
  }

  /**
   * Subscribe to broadcast messages
   */
  subscribeToBroadcast(handler: MessageHandler): void {
    const broadcastChannel = 'axiom:agents:broadcast';

    this.subscriberClient.subscribe(broadcastChannel, async (messageJson) => {
      try {
        const message: AgentMessage = JSON.parse(messageJson);
        await handler(message);
      } catch (error) {
        logger.error('Failed to handle broadcast message', {
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    });

    logger.info('Subscribed to broadcast channel');
  }

  /**
   * Send a request to another agent and wait for response
   */
  async request<T = any>(
    from: AgentType,
    to: AgentType,
    payload: any,
    timeoutMs: number = 30000
  ): Promise<T> {
    const message: AgentMessage = {
      id: uuidv4(),
      from,
      to,
      type: 'request',
      payload,
      correlationId: uuidv4(),
      timestamp: new Date(),
    };

    return new Promise<T>((resolve, reject) => {
      // Set up timeout
      const timeout = setTimeout(() => {
        this.pendingRequests.delete(message.correlationId!);
        reject(new Error(`Request timeout: ${from} -> ${to}`));
      }, timeoutMs);

      // Store pending request
      this.pendingRequests.set(message.correlationId!, {
        resolve,
        reject,
        timeout,
      });

      // Send message
      this.sendMessage(message).catch((error) => {
        clearTimeout(timeout);
        this.pendingRequests.delete(message.correlationId!);
        reject(error);
      });
    });
  }

  /**
   * Send a response to a request
   */
  async respond(originalMessage: AgentMessage, payload: any): Promise<void> {
    if (!originalMessage.correlationId) {
      throw new Error('Cannot respond to message without correlationId');
    }

    const response: AgentMessage = {
      id: uuidv4(),
      from: originalMessage.to as AgentType,
      to: originalMessage.from,
      type: 'response',
      payload,
      correlationId: originalMessage.correlationId,
      timestamp: new Date(),
    };

    await this.sendMessage(response);
  }

  /**
   * Send a one-way notification to another agent
   */
  async notify(from: AgentType, to: AgentType, payload: any): Promise<void> {
    const message: AgentMessage = {
      id: uuidv4(),
      from,
      to,
      type: 'notification',
      payload,
      timestamp: new Date(),
    };

    await this.sendMessage(message);
  }

  /**
   * Broadcast a message to all agents
   */
  async broadcast(from: AgentType, payload: any): Promise<void> {
    const message: AgentMessage = {
      id: uuidv4(),
      from,
      to: 'broadcast',
      type: 'broadcast',
      payload,
      timestamp: new Date(),
    };

    const broadcastChannel = 'axiom:agents:broadcast';
    await this.publisherClient.publish(broadcastChannel, JSON.stringify(message));

    this.addToHistory(message);

    logger.debug('Broadcast message sent', {
      from,
      messageId: message.id,
      payloadType: typeof payload,
    });
  }

  /**
   * Get message history for an agent
   */
  getMessageHistory(agentType: AgentType, limit: number = 100): AgentMessage[] {
    return this.messageHistory
      .filter((msg) => msg.from === agentType || msg.to === agentType)
      .slice(-limit);
  }

  /**
   * Get all message history
   */
  getAllMessageHistory(limit: number = 100): AgentMessage[] {
    return this.messageHistory.slice(-limit);
  }

  /**
   * Clear message history
   */
  clearHistory(): void {
    this.messageHistory = [];
    logger.info('Message history cleared');
  }

  /**
   * Get statistics
   */
  getStatistics(): {
    totalMessages: number;
    pendingRequests: number;
    registeredHandlers: number;
    messagesByType: Record<string, number>;
    messagesByAgent: Record<string, number>;
  } {
    const messagesByType: Record<string, number> = {};
    const messagesByAgent: Record<string, number> = {};

    for (const message of this.messageHistory) {
      // Count by type
      messagesByType[message.type] = (messagesByType[message.type] || 0) + 1;

      // Count by agent
      messagesByAgent[message.from] = (messagesByAgent[message.from] || 0) + 1;
    }

    return {
      totalMessages: this.messageHistory.length,
      pendingRequests: this.pendingRequests.size,
      registeredHandlers: this.handlers.size,
      messagesByType,
      messagesByAgent,
    };
  }

  /**
   * Graceful shutdown
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down AgentCommunicationService...');

    // Clear all pending requests
    for (const [correlationId, pending] of this.pendingRequests) {
      clearTimeout(pending.timeout);
      pending.reject(new Error('Communication service shutting down'));
    }
    this.pendingRequests.clear();

    // Disconnect Redis clients
    await this.publisherClient.quit();
    await this.subscriberClient.quit();

    this.isInitialized = false;
    logger.info('AgentCommunicationService shutdown complete');
  }

  // Private methods

  private async sendMessage(message: AgentMessage): Promise<void> {
    const channel = this.getChannelName(message.to as AgentType);

    await this.publisherClient.publish(channel, JSON.stringify(message));

    this.addToHistory(message);

    logger.debug('Message sent', {
      messageId: message.id,
      from: message.from,
      to: message.to,
      type: message.type,
      channel,
    });
  }

  private async handleMessage(message: AgentMessage): Promise<void> {
    logger.debug('Message received', {
      messageId: message.id,
      from: message.from,
      to: message.to,
      type: message.type,
    });

    // Handle response messages
    if (message.type === 'response' && message.correlationId) {
      const pending = this.pendingRequests.get(message.correlationId);
      if (pending) {
        clearTimeout(pending.timeout);
        this.pendingRequests.delete(message.correlationId);
        pending.resolve(message.payload);
        return;
      }
    }

    // Handle other message types with registered handlers
    const handlers = this.handlers.get(message.to as AgentType) || [];
    for (const handler of handlers) {
      try {
        await handler(message);
      } catch (error) {
        logger.error('Message handler failed', {
          messageId: message.id,
          to: message.to,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      }
    }
  }

  private getChannelName(agentType: AgentType | 'broadcast'): string {
    if (agentType === 'broadcast') {
      return 'axiom:agents:broadcast';
    }
    return `axiom:agent:${agentType}`;
  }

  private addToHistory(message: AgentMessage): void {
    this.messageHistory.push(message);

    // Trim history if it exceeds max size
    if (this.messageHistory.length > this.maxHistorySize) {
      this.messageHistory = this.messageHistory.slice(-this.maxHistorySize);
    }
  }
}
