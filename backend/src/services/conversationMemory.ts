/**
 * Conversation Memory Service
 * Manages conversation history for AI chat sessions
 */

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: Date;
}

interface Conversation {
  id: string;
  userId: string;
  projectId?: string;
  messages: Message[];
  createdAt: Date;
  updatedAt: Date;
}

class ConversationMemory {
  private conversations: Map<string, Conversation> = new Map();
  private readonly maxMessages = 50; // Keep last 50 messages per conversation
  private readonly maxAge = 24 * 60 * 60 * 1000; // 24 hours

  /**
   * Get or create a conversation
   */
  getConversation(conversationId: string, userId: string, projectId?: string): Conversation {
    if (!this.conversations.has(conversationId)) {
      this.conversations.set(conversationId, {
        id: conversationId,
        userId,
        projectId,
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

    const conversation = this.conversations.get(conversationId)!;
    
    // Clean old conversations periodically
    this.cleanOldConversations();
    
    return conversation;
  }

  /**
   * Add a message to the conversation
   */
  addMessage(
    conversationId: string,
    role: 'user' | 'assistant' | 'system',
    content: string
  ): void {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) return;

    conversation.messages.push({
      role,
      content,
      timestamp: new Date(),
    });

    // Keep only the last N messages
    if (conversation.messages.length > this.maxMessages) {
      conversation.messages = conversation.messages.slice(-this.maxMessages);
    }

    conversation.updatedAt = new Date();
  }

  /**
   * Get conversation history formatted for AI context
   */
  getHistory(conversationId: string, maxMessages: number = 10): Message[] {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) return [];

    // Return the last N messages
    return conversation.messages.slice(-maxMessages);
  }

  /**
   * Get formatted history for Gemini API
   */
  getFormattedHistory(conversationId: string, maxMessages: number = 10): string {
    const history = this.getHistory(conversationId, maxMessages);
    if (history.length === 0) return '';

    return history
      .map((msg) => {
        const role = msg.role === 'assistant' ? 'Axiom' : msg.role === 'user' ? 'User' : 'System';
        return `${role}: ${msg.content}`;
      })
      .join('\n\n');
  }

  /**
   * Clear a conversation
   */
  clearConversation(conversationId: string): void {
    this.conversations.delete(conversationId);
  }

  /**
   * Clean old conversations (older than maxAge)
   */
  private cleanOldConversations(): void {
    const now = Date.now();
    for (const [id, conversation] of this.conversations.entries()) {
      if (now - conversation.updatedAt.getTime() > this.maxAge) {
        this.conversations.delete(id);
      }
    }
  }

  /**
   * Get conversation statistics
   */
  getStats(conversationId: string): {
    messageCount: number;
    age: number;
    lastUpdated: Date;
  } | null {
    const conversation = this.conversations.get(conversationId);
    if (!conversation) return null;

    return {
      messageCount: conversation.messages.length,
      age: Date.now() - conversation.createdAt.getTime(),
      lastUpdated: conversation.updatedAt,
    };
  }
}

// Export singleton instance
export const conversationMemory = new ConversationMemory();
