import { logger } from '@axiom/shared-layer/observability/logger';
import { AgentType, AgentStatus, AgentResult } from '@axiom/shared-layer';
import { BaseAgent } from '../agents/baseAgent';
import { agentRegistry } from '../registry/AgentRegistry';
import { v4 as uuidv4 } from 'uuid';

/**
 * Vote Types for Council Decisions
 */
export enum VoteType {
  APPROVE = 'approve',
  REJECT = 'reject',
  ABSTAIN = 'abstain',
  REQUEST_REVISION = 'request_revision',
}

/**
 * Agent Vote
 */
export interface AgentVote {
  agentType: AgentType;
  vote: VoteType;
  reasoning: string;
  confidence: number;
  timestamp: Date;
}

/**
 * Debate Message
 */
export interface DebateMessage {
  id: string;
  agentType: AgentType;
  message: string;
  timestamp: Date;
  replyTo?: string;
  votingRound?: number;
}

/**
 * Council Decision
 */
export interface CouncilDecision {
  sessionId: string;
  topic: string;
  approved: boolean;
  votes: AgentVote[];
  debateMessages: DebateMessage[];
  finalReasoning: string;
  confidence: number;
  consensusReached: boolean;
  votingRounds: number;
  duration: number;
  timestamp: Date;
}

/**
 * Council Session Configuration
 */
export interface CouncilSessionConfig {
  topic: string;
  description: string;
  context: Record<string, any>;
  requiredAgents: AgentType[];
  optionalAgents?: AgentType[];
  maxDebateRounds?: number;
  maxDebateDuration?: number; // milliseconds
  consensusThreshold?: number; // 0-1, percentage of approvals needed
  allowAbstain?: boolean;
  requireUnanimous?: boolean;
}

/**
 * CouncilOrchestrator
 * 
 * Manages multi-agent collaboration through structured debates and voting.
 * This is the "Council of Experts" that makes collective decisions.
 * 
 * Features:
 * - Multi-agent debate facilitation
 * - Structured voting rounds
 * - Consensus building
 * - Conflict resolution through discussion
 * - Decision justification and reasoning
 * - Minority opinion recording
 * 
 * Process:
 * 1. Initialize session with topic and context
 * 2. Invite required agents to council
 * 3. Each agent provides initial opinion
 * 4. Facilitate debate rounds
 * 5. Conduct voting rounds
 * 6. Check for consensus
 * 7. Repeat if needed or finalize decision
 */
export class CouncilOrchestrator {
  private activeSessions: Map<string, CouncilSession> = new Map();
  private maxConcurrentSessions: number = 5;

  constructor() {
    logger.info('CouncilOrchestrator initialized', {
      maxConcurrentSessions: this.maxConcurrentSessions,
    });
  }

  /**
   * Start a new council session
   */
  async startSession(config: CouncilSessionConfig): Promise<string> {
    // Check concurrent session limit
    if (this.activeSessions.size >= this.maxConcurrentSessions) {
      throw new Error(
        `Maximum concurrent sessions (${this.maxConcurrentSessions}) reached`
      );
    }

    const sessionId = uuidv4();
    const session = new CouncilSession(sessionId, config);

    this.activeSessions.set(sessionId, session);

    logger.info('Council session started', {
      sessionId,
      topic: config.topic,
      requiredAgents: config.requiredAgents,
    });

    return sessionId;
  }

  /**
   * Run a complete council session and get decision
   */
  async runSession(config: CouncilSessionConfig): Promise<CouncilDecision> {
    const sessionId = await this.startSession(config);
    const session = this.activeSessions.get(sessionId);

    if (!session) {
      throw new Error(`Session ${sessionId} not found`);
    }

    try {
      // Run the session
      const decision = await session.execute();

      logger.info('Council session completed', {
        sessionId,
        approved: decision.approved,
        consensusReached: decision.consensusReached,
        votingRounds: decision.votingRounds,
        duration: decision.duration,
      });

      return decision;
    } finally {
      // Clean up session
      this.activeSessions.delete(sessionId);
    }
  }

  /**
   * Get active session
   */
  getSession(sessionId: string): CouncilSession | undefined {
    return this.activeSessions.get(sessionId);
  }

  /**
   * Get all active sessions
   */
  getActiveSessions(): CouncilSession[] {
    return Array.from(this.activeSessions.values());
  }

  /**
   * Cancel a session
   */
  async cancelSession(sessionId: string): Promise<void> {
    const session = this.activeSessions.get(sessionId);
    if (session) {
      await session.cancel();
      this.activeSessions.delete(sessionId);
      logger.info('Council session cancelled', { sessionId });
    }
  }
}

/**
 * CouncilSession
 * 
 * Represents a single council session with debate and voting
 */
class CouncilSession {
  private sessionId: string;
  private config: CouncilSessionConfig;
  private agents: Map<AgentType, BaseAgent> = new Map();
  private votes: AgentVote[] = [];
  private debateMessages: DebateMessage[] = [];
  private votingRound: number = 0;
  private startTime: Date;
  private cancelled: boolean = false;

  constructor(sessionId: string, config: CouncilSessionConfig) {
    this.sessionId = sessionId;
    this.config = {
      ...config,
      maxDebateRounds: config.maxDebateRounds ?? 3,
      maxDebateDuration: config.maxDebateDuration ?? 300000, // 5 minutes default
      consensusThreshold: config.consensusThreshold ?? 0.75, // 75% approval
      allowAbstain: config.allowAbstain ?? true,
      requireUnanimous: config.requireUnanimous ?? false,
    };
    this.startTime = new Date();
  }

  /**
   * Execute the council session
   */
  async execute(): Promise<CouncilDecision> {
    const startTime = Date.now();

    try {
      // Step 1: Initialize agents
      await this.initializeAgents();

      // Step 2: Get initial opinions
      await this.gatherInitialOpinions();

      // Step 3: Debate and voting rounds
      let consensusReached = false;
      while (
        this.votingRound < this.config.maxDebateRounds! &&
        !consensusReached &&
        !this.cancelled
      ) {
        this.votingRound++;

        logger.info('Starting voting round', {
          sessionId: this.sessionId,
          round: this.votingRound,
        });

        // Facilitate debate
        await this.facilitateDebate();

        // Conduct vote
        await this.conductVote();

        // Check consensus
        consensusReached = this.checkConsensus();

        if (consensusReached) {
          logger.info('Consensus reached', {
            sessionId: this.sessionId,
            round: this.votingRound,
          });
          break;
        }

        // Check timeout
        const elapsed = Date.now() - startTime;
        if (elapsed > this.config.maxDebateDuration!) {
          logger.warn('Council session timeout', {
            sessionId: this.sessionId,
            elapsed,
          });
          break;
        }
      }

      // Step 4: Finalize decision
      const decision = this.finalizeDecision(Date.now() - startTime);

      return decision;
    } catch (error: any) {
      logger.error('Council session failed', {
        sessionId: this.sessionId,
        error: error.message,
        stack: error.stack,
      });

      throw error;
    }
  }

  /**
   * Initialize agents for the session
   */
  private async initializeAgents(): Promise<void> {
    const allAgents = [
      ...this.config.requiredAgents,
      ...(this.config.optionalAgents || []),
    ];

    logger.info('Initializing council agents', {
      sessionId: this.sessionId,
      agents: allAgents,
    });

    // Check agent availability
    for (const agentType of allAgents) {
      const metadata = agentRegistry.getAgent(agentType);
      if (!metadata) {
        throw new Error(`Agent ${agentType} not registered`);
      }

      const health = agentRegistry.getAgentHealth(agentType);
      if (health && health.status === 'unhealthy') {
        logger.warn('Agent unhealthy, may affect session', {
          sessionId: this.sessionId,
          agentType,
          successRate: health.successRate,
        });
      }
    }

    // Agents will be instantiated when needed
    // We don't keep them in memory to reduce resource usage
  }

  /**
   * Gather initial opinions from all agents
   */
  private async gatherInitialOpinions(): Promise<void> {
    logger.info('Gathering initial opinions', {
      sessionId: this.sessionId,
    });

    const allAgents = [
      ...this.config.requiredAgents,
      ...(this.config.optionalAgents || []),
    ];

    // Get opinions in parallel
    const opinionPromises = allAgents.map((agentType) =>
      this.getAgentOpinion(agentType, [])
    );

    const opinions = await Promise.allSettled(opinionPromises);

    // Record opinions as debate messages
    opinions.forEach((result, index) => {
      const agentType = allAgents[index];
      if (result.status === 'fulfilled' && result.value) {
        this.debateMessages.push({
          id: uuidv4(),
          agentType,
          message: result.value,
          timestamp: new Date(),
          votingRound: 0,
        });
      } else if (result.status === 'rejected') {
        logger.warn('Failed to get agent opinion', {
          sessionId: this.sessionId,
          agentType,
          error: result.reason,
        });
      }
    });
  }

  /**
   * Facilitate debate round
   */
  private async facilitateDebate(): Promise<void> {
    logger.info('Facilitating debate round', {
      sessionId: this.sessionId,
      round: this.votingRound,
    });

    const allAgents = [
      ...this.config.requiredAgents,
      ...(this.config.optionalAgents || []),
    ];

    // Get previous messages from this round
    const previousMessages = this.debateMessages.filter(
      (msg) => msg.votingRound === this.votingRound - 1
    );

    // Each agent responds to previous round
    const debatePromises = allAgents.map((agentType) =>
      this.getAgentDebateResponse(agentType, previousMessages)
    );

    const responses = await Promise.allSettled(debatePromises);

    // Record debate responses
    responses.forEach((result, index) => {
      const agentType = allAgents[index];
      if (result.status === 'fulfilled' && result.value) {
        this.debateMessages.push({
          id: uuidv4(),
          agentType,
          message: result.value,
          timestamp: new Date(),
          votingRound: this.votingRound,
        });
      }
    });
  }

  /**
   * Conduct voting round
   */
  private async conductVote(): Promise<void> {
    logger.info('Conducting vote', {
      sessionId: this.sessionId,
      round: this.votingRound,
    });

    // Clear previous votes
    this.votes = [];

    const allAgents = [
      ...this.config.requiredAgents,
      ...(this.config.optionalAgents || []),
    ];

    // Get votes in parallel
    const votePromises = allAgents.map((agentType) =>
      this.getAgentVote(agentType)
    );

    const voteResults = await Promise.allSettled(votePromises);

    // Record votes
    voteResults.forEach((result, index) => {
      const agentType = allAgents[index];
      if (result.status === 'fulfilled' && result.value) {
        this.votes.push(result.value);
      } else if (result.status === 'rejected') {
        logger.warn('Failed to get agent vote', {
          sessionId: this.sessionId,
          agentType,
          error: result.reason,
        });

        // Default to abstain if vote fails
        if (this.config.allowAbstain) {
          this.votes.push({
            agentType,
            vote: VoteType.ABSTAIN,
            reasoning: 'Vote failed, defaulted to abstain',
            confidence: 0,
            timestamp: new Date(),
          });
        }
      }
    });

    logger.info('Voting complete', {
      sessionId: this.sessionId,
      round: this.votingRound,
      votes: this.votes.map((v) => ({ agent: v.agentType, vote: v.vote })),
    });
  }

  /**
   * Check if consensus is reached
   */
  private checkConsensus(): boolean {
    const totalVotes = this.votes.length;
    if (totalVotes === 0) {
      return false;
    }

    const approvals = this.votes.filter((v) => v.vote === VoteType.APPROVE).length;
    const rejections = this.votes.filter((v) => v.vote === VoteType.REJECT).length;

    // Check unanimous requirement
    if (this.config.requireUnanimous) {
      return approvals === totalVotes;
    }

    // Check threshold
    const approvalRate = approvals / totalVotes;
    const rejectionRate = rejections / totalVotes;

    // Consensus if approval rate meets threshold
    // OR if rejection rate meets threshold (inverted consensus)
    return (
      approvalRate >= this.config.consensusThreshold! ||
      rejectionRate >= this.config.consensusThreshold!
    );
  }

  /**
   * Finalize the decision
   */
  private finalizeDecision(duration: number): CouncilDecision {
    const approvals = this.votes.filter((v) => v.vote === VoteType.APPROVE).length;
    const rejections = this.votes.filter((v) => v.vote === VoteType.REJECT).length;
    const totalVotes = this.votes.length;

    const approved = approvals > rejections;
    const consensusReached = this.checkConsensus();

    // Calculate average confidence
    const avgConfidence =
      this.votes.reduce((sum, v) => sum + v.confidence, 0) / totalVotes || 0;

    // Generate final reasoning
    const finalReasoning = this.generateFinalReasoning(approved, consensusReached);

    return {
      sessionId: this.sessionId,
      topic: this.config.topic,
      approved,
      votes: this.votes,
      debateMessages: this.debateMessages,
      finalReasoning,
      confidence: avgConfidence,
      consensusReached,
      votingRounds: this.votingRound,
      duration,
      timestamp: new Date(),
    };
  }

  /**
   * Generate final reasoning summary
   */
  private generateFinalReasoning(approved: boolean, consensusReached: boolean): string {
    const approvals = this.votes.filter((v) => v.vote === VoteType.APPROVE);
    const rejections = this.votes.filter((v) => v.vote === VoteType.REJECT);
    const abstains = this.votes.filter((v) => v.vote === VoteType.ABSTAIN);

    const parts: string[] = [];

    // Decision summary
    if (consensusReached) {
      parts.push(
        `The council reached consensus to ${approved ? 'APPROVE' : 'REJECT'} the proposal.`
      );
    } else {
      parts.push(
        `The council could not reach consensus after ${this.votingRound} rounds. ` +
          `Final vote: ${approved ? 'APPROVED' : 'REJECTED'} by majority.`
      );
    }

    // Vote breakdown
    parts.push(
      `\nVote breakdown: ${approvals.length} approve, ${rejections.length} reject, ${abstains.length} abstain.`
    );

    // Approval reasoning
    if (approvals.length > 0) {
      parts.push('\nApproval reasoning:');
      approvals.slice(0, 2).forEach((vote) => {
        parts.push(`- ${vote.agentType}: ${vote.reasoning}`);
      });
    }

    // Rejection reasoning
    if (rejections.length > 0) {
      parts.push('\nRejection reasoning:');
      rejections.slice(0, 2).forEach((vote) => {
        parts.push(`- ${vote.agentType}: ${vote.reasoning}`);
      });
    }

    return parts.join('\n');
  }

  /**
   * Get agent's initial opinion
   */
  private async getAgentOpinion(
    agentType: AgentType,
    previousMessages: DebateMessage[]
  ): Promise<string> {
    const prompt = this.buildOpinionPrompt(previousMessages);

    try {
      const agent = await this.getAgentInstance(agentType);
      const result = await agent.execute(prompt, this.config.context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        return typeof result.output === 'string'
          ? result.output
          : JSON.stringify(result.output);
      }

      return `Opinion could not be generated (status: ${result.status})`;
    } catch (error: any) {
      logger.error('Failed to get agent opinion', {
        sessionId: this.sessionId,
        agentType,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get agent's debate response
   */
  private async getAgentDebateResponse(
    agentType: AgentType,
    previousMessages: DebateMessage[]
  ): Promise<string> {
    const prompt = this.buildDebatePrompt(previousMessages);

    try {
      const agent = await this.getAgentInstance(agentType);
      const result = await agent.execute(prompt, this.config.context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        return typeof result.output === 'string'
          ? result.output
          : JSON.stringify(result.output);
      }

      return `Debate response could not be generated (status: ${result.status})`;
    } catch (error: any) {
      logger.error('Failed to get agent debate response', {
        sessionId: this.sessionId,
        agentType,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get agent's vote
   */
  private async getAgentVote(agentType: AgentType): Promise<AgentVote> {
    const prompt = this.buildVotePrompt();

    try {
      const agent = await this.getAgentInstance(agentType);
      const result = await agent.execute(prompt, this.config.context);

      if (result.status === AgentStatus.COMPLETED && result.output) {
        const vote = this.parseVoteFromOutput(result.output);
        return {
          agentType,
          vote: vote.type,
          reasoning: vote.reasoning,
          confidence: result.confidence || 0.8,
          timestamp: new Date(),
        };
      }

      throw new Error(`Vote generation failed (status: ${result.status})`);
    } catch (error: any) {
      logger.error('Failed to get agent vote', {
        sessionId: this.sessionId,
        agentType,
        error: error.message,
      });
      throw error;
    }
  }

  /**
   * Get agent instance (dynamic instantiation)
   */
  private async getAgentInstance(agentType: AgentType): Promise<BaseAgent> {
    // Import agent classes dynamically
    let AgentClass;

    switch (agentType) {
      case AgentType.STRATEGIST:
        const { StrategistAgent } = await import('../agents/strategistAgent');
        AgentClass = StrategistAgent;
        break;
      case AgentType.DEVELOPER:
        const { DeveloperAgent } = await import('../agents/developerAgent');
        AgentClass = DeveloperAgent;
        break;
      case AgentType.QA:
        const { QAAgent } = await import('../agents/qaAgent');
        AgentClass = QAAgent;
        break;
      case AgentType.SECURITY:
        const { SecurityAgent } = await import('../agents/securityAgent');
        AgentClass = SecurityAgent;
        break;
      case AgentType.DEVOPS:
        const { DevOpsAgent } = await import('../agents/devopsAgent');
        AgentClass = DevOpsAgent;
        break;
      case AgentType.UI:
        const { UIAgent } = await import('../agents/uiAgent');
        AgentClass = UIAgent;
        break;
      case AgentType.DEBUGGING:
        const { DebuggingAgent } = await import('../agents/debuggingAgent');
        AgentClass = DebuggingAgent;
        break;
      case AgentType.COORDINATOR:
        const { CoordinatorAgent } = await import('../agents/coordinatorAgent');
        AgentClass = CoordinatorAgent;
        break;
      default:
        throw new Error(`Unknown agent type: ${agentType}`);
    }

    return new AgentClass();
  }

  /**
   * Build opinion prompt
   */
  private buildOpinionPrompt(previousMessages: DebateMessage[]): string {
    return `
You are participating in a council debate on the following topic:

TOPIC: ${this.config.topic}
DESCRIPTION: ${this.config.description}

Please provide your initial expert opinion on this topic. Be specific, consider
potential risks and benefits, and explain your reasoning.

Context: ${JSON.stringify(this.config.context, null, 2)}

${previousMessages.length > 0 ? `\nPrevious messages:\n${previousMessages.map((msg) => `- ${msg.agentType}: ${msg.message}`).join('\n')}` : ''}
`.trim();
  }

  /**
   * Build debate prompt
   */
  private buildDebatePrompt(previousMessages: DebateMessage[]): string {
    return `
You are in round ${this.votingRound} of a council debate on:

TOPIC: ${this.config.topic}

Previous round messages:
${previousMessages.map((msg) => `- ${msg.agentType}: ${msg.message}`).join('\n')}

Based on the previous discussion, provide your response. Address any concerns
raised, provide counter-arguments if you disagree, or build upon points you
agree with. Be constructive and collaborative.
`.trim();
  }

  /**
   * Build vote prompt
   */
  private buildVotePrompt(): string {
    const recentDebate = this.debateMessages.slice(-10);

    return `
You are voting on the following proposal:

TOPIC: ${this.config.topic}
DESCRIPTION: ${this.config.description}

Recent debate:
${recentDebate.map((msg) => `- ${msg.agentType}: ${msg.message}`).join('\n')}

Cast your vote by responding in this format:
VOTE: [APPROVE/REJECT/ABSTAIN/REQUEST_REVISION]
REASONING: [Your detailed reasoning for this vote]

Consider:
- Technical feasibility
- Risk assessment
- Best practices
- Project requirements
- Security implications
- Team expertise
`.trim();
  }

  /**
   * Parse vote from agent output
   */
  private parseVoteFromOutput(output: any): {
    type: VoteType;
    reasoning: string;
  } {
    let text = typeof output === 'string' ? output : JSON.stringify(output);

    // Try to extract VOTE: and REASONING:
    const voteMatch = text.match(/VOTE:\s*(APPROVE|REJECT|ABSTAIN|REQUEST_REVISION)/i);
    const reasoningMatch = text.match(/REASONING:\s*(.+?)(?:\n\n|$)/is);

    let voteType = VoteType.ABSTAIN; // default
    if (voteMatch) {
      const voteStr = voteMatch[1].toUpperCase();
      if (voteStr === 'APPROVE') voteType = VoteType.APPROVE;
      else if (voteStr === 'REJECT') voteType = VoteType.REJECT;
      else if (voteStr === 'REQUEST_REVISION') voteType = VoteType.REQUEST_REVISION;
      else voteType = VoteType.ABSTAIN;
    }

    const reasoning = reasoningMatch
      ? reasoningMatch[1].trim()
      : 'No reasoning provided';

    return { type: voteType, reasoning };
  }

  /**
   * Cancel the session
   */
  async cancel(): Promise<void> {
    this.cancelled = true;
    logger.info('Council session cancelled', { sessionId: this.sessionId });
  }
}

// Singleton instance
export const councilOrchestrator = new CouncilOrchestrator();
