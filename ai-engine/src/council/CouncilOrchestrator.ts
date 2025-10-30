import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';
import { metrics } from '@axiom/shared-layer/observability/metrics';
import { v4 as uuidv4 } from 'uuid';
import { BaseAgent } from '../agents/baseAgent';
import { AgentCommunicationService } from '../services/AgentCommunicationService';
import { agentRegistry } from '../registry/AgentRegistry';

export interface DebateTopic {
  id: string;
  question: string;
  context: Record<string, any>;
  participantTypes: AgentType[];
  priority: 'low' | 'medium' | 'high' | 'critical';
  timeout?: number; // milliseconds
}

export interface AgentProposal {
  agentType: AgentType;
  proposalId: string;
  content: string;
  reasoning: string;
  confidence: number;
  pros: string[];
  cons: string[];
  alternatives?: string[];
  votes: number;
  supporters: AgentType[];
}

export interface AgentCritique {
  criticId: string;
  proposalId: string;
  agentType: AgentType;
  concerns: string[];
  suggestions: string[];
  severity: 'minor' | 'moderate' | 'major' | 'blocking';
}

export interface DebateRound {
  roundNumber: number;
  proposals: AgentProposal[];
  critiques: AgentCritique[];
  votes: Map<AgentType, string>; // agentType -> proposalId
  timestamp: Date;
}

export interface ConsensusResult {
  reached: boolean;
  winningProposal?: AgentProposal;
  votingResults: {
    proposalId: string;
    votes: number;
    percentage: number;
  }[];
  dissenting?: {
    agentType: AgentType;
    reason: string;
  }[];
  debateRounds: number;
  totalDuration: number;
  finalDecision: string;
  rationale: string;
}

export interface ConflictResolution {
  conflictId: string;
  type: 'file_modification' | 'architectural_decision' | 'dependency' | 'priority';
  description: string;
  involvedAgents: AgentType[];
  resolution: string;
  decidedBy: 'consensus' | 'coordinator_override' | 'voting';
  timestamp: Date;
}

/**
 * Council Orchestrator - Multi-Agent Debate System
 * 
 * Manages collaborative decision-making through structured debates:
 * - Round-robin agent proposals
 * - Peer critique and feedback
 * - Weighted voting mechanism
 * - Consensus detection
 * - Conflict resolution strategies
 * - Deadlock handling with fallbacks
 * 
 * Debate Flow:
 * 1. Topic introduction to all agents
 * 2. Round 1: Initial proposals from each agent
 * 3. Round 2: Critiques of other agents' proposals
 * 4. Round 3: Revised proposals based on feedback
 * 5. Voting round with weighted votes
 * 6. Consensus check or continue debate (max 3 rounds)
 * 7. If deadlock, Coordinator makes final decision
 */
export class CouncilOrchestrator {
  private communicationService: AgentCommunicationService;
  private activeDebates: Map<string, DebateRound[]>;
  private debateHistory: Map<string, ConsensusResult>;
  private conflictResolutions: Map<string, ConflictResolution>;
  private maxDebateRounds = 3;
  private consensusThreshold = 0.66; // 66% agreement required
  private geminiApiKey: string;

  constructor(
    communicationService: AgentCommunicationService,
    geminiApiKey: string
  ) {
    this.communicationService = communicationService;
    this.geminiApiKey = geminiApiKey;
    this.activeDebates = new Map();
    this.debateHistory = new Map();
    this.conflictResolutions = new Map();

    logger.info('CouncilOrchestrator initialized');
  }

  /**
   * Conduct a debate session on a topic
   */
  async conductDebate(topic: DebateTopic): Promise<ConsensusResult> {
    const startTime = Date.now();

    logger.info('Starting council debate', {
      topicId: topic.id,
      question: topic.question.substring(0, 100),
      participants: topic.participantTypes,
      priority: topic.priority,
    });

    metrics.councilDebatesStarted.inc({ priority: topic.priority });

    try {
      this.activeDebates.set(topic.id, []);

      // Broadcast debate topic to all participants
      await this.broadcastDebateTopic(topic);

      let roundNumber = 1;
      let consensusReached = false;
      let consensusResult: ConsensusResult | null = null;

      while (roundNumber <= this.maxDebateRounds && !consensusReached) {
        logger.info('Starting debate round', {
          topicId: topic.id,
          roundNumber,
          maxRounds: this.maxDebateRounds,
        });

        const round = await this.executeDebateRound(
          topic,
          roundNumber,
          roundNumber > 1 ? this.activeDebates.get(topic.id)! : []
        );

        this.activeDebates.get(topic.id)!.push(round);

        // Check for consensus
        consensusResult = this.checkConsensus(topic.id, round);

        if (consensusResult.reached) {
          consensusReached = true;
          logger.info('Consensus reached', {
            topicId: topic.id,
            roundNumber,
            winningProposal: consensusResult.winningProposal?.proposalId,
          });
        } else {
          logger.info('No consensus yet, continuing debate', {
            topicId: topic.id,
            roundNumber,
          });
        }

        roundNumber++;
      }

      // If no consensus after max rounds, use fallback
      if (!consensusReached) {
        logger.warn('Debate deadlock detected, using coordinator fallback', {
          topicId: topic.id,
        });

        consensusResult = await this.handleDeadlock(topic);
      }

      const duration = Date.now() - startTime;
      consensusResult!.totalDuration = duration;

      // Store in history
      this.debateHistory.set(topic.id, consensusResult!);

      metrics.councilDebatesCompleted.inc({
        result: consensusReached ? 'consensus' : 'deadlock',
      });

      logger.info('Debate completed', {
        topicId: topic.id,
        consensusReached,
        rounds: roundNumber - 1,
        durationMs: duration,
      });

      return consensusResult!;
    } catch (error: any) {
      logger.error('Debate failed', {
        topicId: topic.id,
        error: error.message,
      });

      metrics.councilDebatesCompleted.inc({ result: 'error' });
      throw error;
    }
  }

  /**
   * Execute a single debate round
   */
  private async executeDebateRound(
    topic: DebateTopic,
    roundNumber: number,
    previousRounds: DebateRound[]
  ): Promise<DebateRound> {
    const round: DebateRound = {
      roundNumber,
      proposals: [],
      critiques: [],
      votes: new Map(),
      timestamp: new Date(),
    };

    // Round 1: Initial proposals
    if (roundNumber === 1) {
      round.proposals = await this.collectInitialProposals(topic);
    }
    // Round 2: Critiques
    else if (roundNumber === 2) {
      const previousProposals = previousRounds[0].proposals;
      round.critiques = await this.collectCritiques(topic, previousProposals);
      round.proposals = previousProposals; // Keep proposals from round 1
    }
    // Round 3+: Revised proposals based on critiques
    else {
      const previousProposals = previousRounds[0].proposals;
      const critiques = previousRounds[1].critiques;
      round.proposals = await this.collectRevisedProposals(
        topic,
        previousProposals,
        critiques
      );
    }

    // Voting phase (all rounds)
    round.votes = await this.conductVoting(topic, round.proposals);

    // Tally votes for each proposal
    for (const proposal of round.proposals) {
      proposal.votes = 0;
      proposal.supporters = [];

      for (const [agentType, votedProposalId] of round.votes) {
        if (votedProposalId === proposal.proposalId) {
          proposal.votes++;
          proposal.supporters.push(agentType);
        }
      }
    }

    logger.debug('Debate round completed', {
      topicId: topic.id,
      roundNumber,
      proposalCount: round.proposals.length,
      critiqueCount: round.critiques.length,
      votesCount: round.votes.size,
    });

    return round;
  }

  /**
   * Collect initial proposals from all participants
   */
  private async collectInitialProposals(
    topic: DebateTopic
  ): Promise<AgentProposal[]> {
    const proposals: AgentProposal[] = [];

    for (const agentType of topic.participantTypes) {
      try {
        const agent = await this.getAgent(agentType);

        const prompt = `You are participating in a council debate on the following topic:

**Question:** ${topic.question}

**Context:**
${JSON.stringify(topic.context, null, 2)}

Provide your proposal in JSON format:
{
  "content": "Your proposed solution or approach",
  "reasoning": "Why you think this is the best approach",
  "confidence": 0.85,
  "pros": ["Advantage 1", "Advantage 2"],
  "cons": ["Limitation 1", "Limitation 2"],
  "alternatives": ["Alternative approach 1"]
}

Be thorough, consider trade-offs, and explain your reasoning clearly.`;

        const result = await agent.execute(prompt, topic.context);

        if (result.status === 'completed' && result.output) {
          const proposalData = result.output;

          proposals.push({
            agentType,
            proposalId: uuidv4(),
            content: proposalData.content || '',
            reasoning: proposalData.reasoning || '',
            confidence: proposalData.confidence || 0.5,
            pros: proposalData.pros || [],
            cons: proposalData.cons || [],
            alternatives: proposalData.alternatives,
            votes: 0,
            supporters: [],
          });

          logger.debug('Proposal collected', {
            agentType,
            confidence: proposalData.confidence,
          });
        }
      } catch (error: any) {
        logger.error('Failed to collect proposal', {
          agentType,
          error: error.message,
        });
      }
    }

    return proposals;
  }

  /**
   * Collect critiques on proposals
   */
  private async collectCritiques(
    topic: DebateTopic,
    proposals: AgentProposal[]
  ): Promise<AgentCritique[]> {
    const critiques: AgentCritique[] = [];

    for (const agentType of topic.participantTypes) {
      try {
        const agent = await this.getAgent(agentType);

        // Get proposals from other agents
        const otherProposals = proposals.filter(
          (p) => p.agentType !== agentType
        );

        if (otherProposals.length === 0) continue;

        const prompt = `Review the following proposals from other agents and provide constructive critiques:

**Topic:** ${topic.question}

**Proposals to Review:**
${otherProposals.map((p, i) => `
${i + 1}. From ${p.agentType}:
   Content: ${p.content}
   Reasoning: ${p.reasoning}
   Pros: ${p.pros.join(', ')}
   Cons: ${p.cons.join(', ')}
   Proposal ID: ${p.proposalId}
`).join('\n')}

For each proposal, provide critique in JSON format:
[
  {
    "proposalId": "...",
    "concerns": ["Issue 1", "Issue 2"],
    "suggestions": ["Suggestion 1", "Suggestion 2"],
    "severity": "minor" | "moderate" | "major" | "blocking"
  }
]

Be constructive and focus on improving the proposals.`;

        const result = await agent.execute(prompt, topic.context);

        if (result.status === 'completed' && result.output) {
          const critiquesData = Array.isArray(result.output)
            ? result.output
            : [result.output];

          for (const critiqueData of critiquesData) {
            critiques.push({
              criticId: uuidv4(),
              proposalId: critiqueData.proposalId,
              agentType,
              concerns: critiqueData.concerns || [],
              suggestions: critiqueData.suggestions || [],
              severity: critiqueData.severity || 'moderate',
            });
          }

          logger.debug('Critiques collected', {
            agentType,
            critiqueCount: critiquesData.length,
          });
        }
      } catch (error: any) {
        logger.error('Failed to collect critiques', {
          agentType,
          error: error.message,
        });
      }
    }

    return critiques;
  }

  /**
   * Collect revised proposals based on critiques
   */
  private async collectRevisedProposals(
    topic: DebateTopic,
    originalProposals: AgentProposal[],
    critiques: AgentCritique[]
  ): Promise<AgentProposal[]> {
    const revisedProposals: AgentProposal[] = [];

    for (const originalProposal of originalProposals) {
      try {
        const agent = await this.getAgent(originalProposal.agentType);

        // Get critiques for this proposal
        const proposalCritiques = critiques.filter(
          (c) => c.proposalId === originalProposal.proposalId
        );

        const prompt = `Revise your proposal based on peer feedback:

**Original Proposal:**
${originalProposal.content}

**Reasoning:**
${originalProposal.reasoning}

**Critiques Received:**
${proposalCritiques.map((c, i) => `
${i + 1}. From ${c.agentType}:
   Concerns: ${c.concerns.join(', ')}
   Suggestions: ${c.suggestions.join(', ')}
   Severity: ${c.severity}
`).join('\n')}

Provide a revised proposal addressing the concerns:
{
  "content": "Revised solution",
  "reasoning": "Updated reasoning addressing critiques",
  "confidence": 0.90,
  "pros": [...],
  "cons": [...],
  "changesFromOriginal": "What you changed and why"
}`;

        const result = await agent.execute(prompt, topic.context);

        if (result.status === 'completed' && result.output) {
          const revisedData = result.output;

          revisedProposals.push({
            agentType: originalProposal.agentType,
            proposalId: originalProposal.proposalId, // Keep same ID
            content: revisedData.content || originalProposal.content,
            reasoning: revisedData.reasoning || originalProposal.reasoning,
            confidence: revisedData.confidence || originalProposal.confidence,
            pros: revisedData.pros || originalProposal.pros,
            cons: revisedData.cons || originalProposal.cons,
            alternatives: revisedData.alternatives,
            votes: 0,
            supporters: [],
          });

          logger.debug('Revised proposal collected', {
            agentType: originalProposal.agentType,
            changes: revisedData.changesFromOriginal,
          });
        } else {
          // If revision failed, keep original
          revisedProposals.push(originalProposal);
        }
      } catch (error: any) {
        logger.error('Failed to collect revised proposal', {
          agentType: originalProposal.agentType,
          error: error.message,
        });

        // Keep original proposal on error
        revisedProposals.push(originalProposal);
      }
    }

    return revisedProposals;
  }

  /**
   * Conduct weighted voting
   */
  private async conductVoting(
    topic: DebateTopic,
    proposals: AgentProposal[]
  ): Promise<Map<AgentType, string>> {
    const votes = new Map<AgentType, string>();

    for (const agentType of topic.participantTypes) {
      try {
        const agent = await this.getAgent(agentType);

        const prompt = `Vote for the best proposal:

**Topic:** ${topic.question}

**Proposals:**
${proposals.map((p, i) => `
${i + 1}. ${p.agentType} (ID: ${p.proposalId})
   Content: ${p.content}
   Confidence: ${p.confidence}
   Pros: ${p.pros.join(', ')}
   Cons: ${p.cons.join(', ')}
`).join('\n')}

Respond with JSON:
{
  "votedProposalId": "...",
  "reason": "Why you voted for this proposal"
}`;

        const result = await agent.execute(prompt, topic.context);

        if (result.status === 'completed' && result.output?.votedProposalId) {
          votes.set(agentType, result.output.votedProposalId);

          logger.debug('Vote collected', {
            agentType,
            votedFor: result.output.votedProposalId,
          });
        }
      } catch (error: any) {
        logger.error('Failed to collect vote', {
          agentType,
          error: error.message,
        });
      }
    }

    return votes;
  }

  /**
   * Check if consensus has been reached
   */
  private checkConsensus(
    topicId: string,
    round: DebateRound
  ): ConsensusResult {
    const totalVotes = round.votes.size;

    if (totalVotes === 0) {
      return {
        reached: false,
        votingResults: [],
        debateRounds: round.roundNumber,
        totalDuration: 0,
        finalDecision: '',
        rationale: 'No votes collected',
      };
    }

    // Calculate voting results
    const votingResults = round.proposals.map((proposal) => ({
      proposalId: proposal.proposalId,
      votes: proposal.votes,
      percentage: (proposal.votes / totalVotes) * 100,
    }));

    // Sort by votes
    votingResults.sort((a, b) => b.votes - a.votes);

    const winningResult = votingResults[0];
    const consensusReached =
      winningResult.percentage >= this.consensusThreshold * 100;

    const winningProposal = round.proposals.find(
      (p) => p.proposalId === winningResult.proposalId
    );

    // Identify dissenting agents
    const dissenting = round.votes.size > 0
      ? Array.from(round.votes.entries())
          .filter(([_, votedId]) => votedId !== winningResult.proposalId)
          .map(([agentType, votedId]) => {
            const votedProposal = round.proposals.find(
              (p) => p.proposalId === votedId
            );
            return {
              agentType,
              reason: `Preferred ${votedProposal?.agentType}'s proposal`,
            };
          })
      : [];

    return {
      reached: consensusReached,
      winningProposal: consensusReached ? winningProposal : undefined,
      votingResults,
      dissenting,
      debateRounds: round.roundNumber,
      totalDuration: 0, // Will be set by caller
      finalDecision: consensusReached ? winningProposal!.content : '',
      rationale: consensusReached
        ? `${winningResult.percentage.toFixed(1)}% consensus: ${winningProposal!.reasoning}`
        : 'Consensus threshold not met',
    };
  }

  /**
   * Handle debate deadlock with Coordinator fallback
   */
  private async handleDeadlock(topic: DebateTopic): Promise<ConsensusResult> {
    logger.warn('Handling debate deadlock', { topicId: topic.id });

    const rounds = this.activeDebates.get(topic.id) || [];
    const lastRound = rounds[rounds.length - 1];

    // Import Coordinator Agent
    const { CoordinatorAgent } = await import('../agents/coordinatorAgent');
    const coordinator = new CoordinatorAgent(this.geminiApiKey);

    const prompt = `A debate has reached deadlock. As coordinator, make the final decision:

**Topic:** ${topic.question}

**Context:** ${JSON.stringify(topic.context, null, 2)}

**Proposals from agents:**
${lastRound.proposals.map((p, i) => `
${i + 1}. ${p.agentType} (${p.votes} votes, ${p.confidence} confidence)
   ${p.content}
   Reasoning: ${p.reasoning}
`).join('\n')}

**Voting Results:**
${lastRound.proposals.map((p) => `${p.agentType}: ${p.votes} votes`).join('\n')}

Make a final decision and explain your rationale. You can:
1. Choose one of the existing proposals
2. Create a hybrid solution
3. Propose a new approach

Respond with JSON:
{
  "finalDecision": "Your decision",
  "rationale": "Why you made this decision",
  "basedOnProposalId": "..." (if applicable)
}`;

    const result = await coordinator.execute(prompt, topic.context);

    const decision = result.output;

    return {
      reached: true,
      votingResults: lastRound.proposals.map((p) => ({
        proposalId: p.proposalId,
        votes: p.votes,
        percentage: (p.votes / lastRound.votes.size) * 100,
      })),
      debateRounds: rounds.length,
      totalDuration: 0,
      finalDecision: decision.finalDecision,
      rationale: `Coordinator override: ${decision.rationale}`,
    };
  }

  /**
   * Detect and resolve conflicts proactively
   */
  async detectAndResolveConflict(
    conflictType: ConflictResolution['type'],
    description: string,
    involvedAgents: AgentType[],
    context: Record<string, any>
  ): Promise<ConflictResolution> {
    const conflictId = uuidv4();

    logger.info('Conflict detected, initiating resolution', {
      conflictId,
      type: conflictType,
      involvedAgents,
    });

    // Create debate topic for conflict
    const topic: DebateTopic = {
      id: conflictId,
      question: `How should we resolve this conflict: ${description}`,
      context: {
        conflictType,
        description,
        ...context,
      },
      participantTypes: involvedAgents,
      priority: 'high',
    };

    // Conduct debate
    const consensusResult = await this.conductDebate(topic);

    const resolution: ConflictResolution = {
      conflictId,
      type: conflictType,
      description,
      involvedAgents,
      resolution: consensusResult.finalDecision,
      decidedBy: consensusResult.reached ? 'consensus' : 'coordinator_override',
      timestamp: new Date(),
    };

    this.conflictResolutions.set(conflictId, resolution);

    logger.info('Conflict resolved', {
      conflictId,
      decidedBy: resolution.decidedBy,
    });

    return resolution;
  }

  /**
   * Get debate history
   */
  getDebateHistory(topicId: string): ConsensusResult | undefined {
    return this.debateHistory.get(topicId);
  }

  /**
   * Get all conflict resolutions
   */
  getConflictResolutions(): ConflictResolution[] {
    return Array.from(this.conflictResolutions.values());
  }

  /**
   * Get similar past debates for learning
   */
  async findSimilarDebates(
    question: string,
    limit: number = 3
  ): Promise<ConsensusResult[]> {
    // In a real implementation, this would use vector similarity search
    // For now, return recent debates
    const allDebates = Array.from(this.debateHistory.values());
    return allDebates.slice(-limit);
  }

  /**
   * Broadcast debate topic to participants
   */
  private async broadcastDebateTopic(topic: DebateTopic): Promise<void> {
    for (const agentType of topic.participantTypes) {
      await this.communicationService.notify(AgentType.COORDINATOR, agentType, {
        type: 'debate_invitation',
        topicId: topic.id,
        question: topic.question,
        context: topic.context,
      });
    }

    logger.debug('Debate topic broadcasted', {
      topicId: topic.id,
      participantCount: topic.participantTypes.length,
    });
  }

  /**
   * Get agent instance by type
   */
  private async getAgent(agentType: AgentType): Promise<BaseAgent> {
    // Dynamic import to avoid circular dependencies
    switch (agentType) {
      case AgentType.STRATEGIST:
        const { StrategistAgent } = await import('../agents/strategistAgent');
        return new StrategistAgent({}, this.geminiApiKey);
      case AgentType.DEVELOPER:
        const { DeveloperAgent } = await import('../agents/developerAgent');
        return new DeveloperAgent({}, this.geminiApiKey);
      case AgentType.QA:
        const { QAAgent } = await import('../agents/qaAgent');
        return new QAAgent(this.geminiApiKey);
      case AgentType.SECURITY:
        const { SecurityAgent } = await import('../agents/securityAgent');
        return new SecurityAgent(this.geminiApiKey);
      case AgentType.DEVOPS:
        const { DevOpsAgent } = await import('../agents/devopsAgent');
        return new DevOpsAgent(this.geminiApiKey);
      case AgentType.UI:
        const { UIAgent } = await import('../agents/uiAgent');
        return new UIAgent(this.geminiApiKey);
      case AgentType.DEBUGGING:
        const { DebuggingAgent } = await import('../agents/debuggingAgent');
        return new DebuggingAgent(this.geminiApiKey);
      case AgentType.COORDINATOR:
        const { CoordinatorAgent } = await import('../agents/coordinatorAgent');
        return new CoordinatorAgent(this.geminiApiKey);
      default:
        throw new Error(`Unknown agent type: ${agentType}`);
    }
  }
}
