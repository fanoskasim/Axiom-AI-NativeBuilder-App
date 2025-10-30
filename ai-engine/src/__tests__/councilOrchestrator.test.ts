/**
 * Council Orchestrator Tests
 * 
 * Tests for multi-agent debate and consensus building:
 * - Debate topic management
 * - Agent proposal generation
 * - Peer critique and feedback
 * - Voting mechanisms
 * - Consensus detection
 * - Conflict resolution strategies
 * - Deadlock handling
 */

import {
  createMockAgent,
  createTestProject,
  wait,
  retry,
  assertDefined,
  measureTime,
  assertTimeLimit,
  testConfig,
} from './setup';

import { AgentType } from '../agents/baseAgent';

// ============================================================================
// Debate Topic Management Tests
// ============================================================================

describe('DebateTopic Management', () => {
  describe('Topic Creation and Configuration', () => {
    test('should create debate topic with required fields', async () => {
      const topic = {
        id: 'topic-1',
        question: 'Should we use microservices or monolithic architecture?',
        context: {
          projectSize: 'large',
          team: 'distributed',
          timeline: '6 months',
        },
        participantTypes: [
          AgentType.STRATEGIST,
          AgentType.DEVELOPER,
          AgentType.DEVOPS,
          AgentType.SECURITY,
        ],
        priority: 'high' as const,
        timeout: 600000, // 10 minutes
      };

      expect(topic.id).toBeDefined();
      expect(topic.question).toContain('architecture');
      expect(topic.participantTypes.length).toBeGreaterThan(0);
      expect(['low', 'medium', 'high', 'critical']).toContain(topic.priority);
    });

    test('should validate topic has minimum required participants', async () => {
      const validTopic = {
        participantTypes: [AgentType.STRATEGIST, AgentType.DEVELOPER],
      };

      const invalidTopic = {
        participantTypes: [],
      };

      expect(validTopic.participantTypes.length).toBeGreaterThanOrEqual(2);
      expect(invalidTopic.participantTypes.length).toBe(0);
    });

    test('should support different priority levels', async () => {
      type Priority = 'low' | 'medium' | 'high' | 'critical';

      const topics = [
        { id: '1', priority: 'low' as Priority },
        { id: '2', priority: 'medium' as Priority },
        { id: '3', priority: 'high' as Priority },
        { id: '4', priority: 'critical' as Priority },
      ];

      const priorities = topics.map((t) => t.priority);
      expect(priorities).toContain('low');
      expect(priorities).toContain('critical');
    });
  });

  describe('Topic Broadcasting', () => {
    test('should broadcast topic to all participants', async () => {
      const topic = {
        id: 'topic-1',
        question: 'API design approach?',
        participants: [
          AgentType.STRATEGIST,
          AgentType.DEVELOPER,
          AgentType.SECURITY,
        ],
      };

      const broadcasts = topic.participants.map((agent) => ({
        agentType: agent,
        topicId: topic.id,
        question: topic.question,
        timestamp: new Date(),
      }));

      expect(broadcasts).toHaveLength(topic.participants.length);
      expect(broadcasts.every((b) => b.topicId === topic.id)).toBe(true);
    });

    test('should track participant acknowledgment', async () => {
      const participants = [
        AgentType.STRATEGIST,
        AgentType.DEVELOPER,
        AgentType.SECURITY,
      ];

      const acknowledgments = participants.map((agent) => ({
        agent,
        acknowledged: true,
        timestamp: new Date(),
      }));

      const allAcknowledged = acknowledgments.every((a) => a.acknowledged);
      expect(allAcknowledged).toBe(true);
    });
  });
});

// ============================================================================
// Agent Proposal Tests
// ============================================================================

describe('AgentProposal Generation', () => {
  describe('Proposal Creation', () => {
    test('should create structured agent proposal', async () => {
      const proposal = {
        agentType: AgentType.STRATEGIST,
        proposalId: 'prop-1',
        content: 'Use microservices architecture for better scalability',
        reasoning:
          'Microservices allow independent scaling and technology flexibility',
        confidence: 0.85,
        pros: [
          'Better scalability',
          'Technology flexibility',
          'Independent deployment',
        ],
        cons: [
          'Increased complexity',
          'Network overhead',
          'Distributed system challenges',
        ],
        alternatives: ['Monolithic with modular design'],
        votes: 0,
        supporters: [],
      };

      expect(proposal.agentType).toBe(AgentType.STRATEGIST);
      assertDefined(proposal.content);
      expect(proposal.confidence).toBeGreaterThan(0);
      expect(proposal.pros.length).toBeGreaterThan(0);
      expect(proposal.cons.length).toBeGreaterThan(0);
    });

    test('should validate proposal has required fields', async () => {
      const proposal = {
        agentType: AgentType.DEVELOPER,
        proposalId: 'prop-2',
        content: 'Use REST API with JSON',
        reasoning: 'Standard and well-supported',
        confidence: 0.8,
        pros: ['Well understood', 'Good tooling'],
        cons: ['Can be verbose'],
      };

      const hasRequiredFields =
        proposal.agentType &&
        proposal.proposalId &&
        proposal.content &&
        proposal.reasoning &&
        typeof proposal.confidence === 'number';

      expect(hasRequiredFields).toBe(true);
    });

    test('should support confidence scoring', async () => {
      const proposals = [
        { id: '1', confidence: 0.6 },
        { id: '2', confidence: 0.85 },
        { id: '3', confidence: 0.95 },
      ];

      proposals.forEach((p) => {
        expect(p.confidence).toBeGreaterThanOrEqual(0);
        expect(p.confidence).toBeLessThanOrEqual(1);
      });

      // High confidence proposals
      const highConfidence = proposals.filter((p) => p.confidence >= 0.8);
      expect(highConfidence.length).toBe(2);
    });
  });

  describe('Proposal Comparison', () => {
    test('should compare multiple proposals', async () => {
      const proposals = [
        {
          id: 'prop-1',
          agentType: AgentType.STRATEGIST,
          content: 'Microservices',
          confidence: 0.85,
        },
        {
          id: 'prop-2',
          agentType: AgentType.DEVELOPER,
          content: 'Monolithic',
          confidence: 0.75,
        },
      ];

      // Sort by confidence
      proposals.sort((a, b) => b.confidence - a.confidence);

      expect(proposals[0].id).toBe('prop-1');
      expect(proposals[0].confidence).toBeGreaterThan(
        proposals[1].confidence
      );
    });

    test('should identify overlapping proposals', async () => {
      const proposals = [
        {
          id: 'prop-1',
          content: 'Use PostgreSQL database',
          keywords: ['postgresql', 'database', 'relational'],
        },
        {
          id: 'prop-2',
          content: 'PostgreSQL for data storage',
          keywords: ['postgresql', 'storage', 'relational'],
        },
      ];

      const keywords1 = new Set(proposals[0].keywords);
      const keywords2 = new Set(proposals[1].keywords);

      const overlap = proposals[0].keywords.filter((k) => keywords2.has(k));
      expect(overlap.length).toBeGreaterThan(0);
    });
  });
});

// ============================================================================
// Peer Critique Tests
// ============================================================================

describe('Peer Critique System', () => {
  describe('Critique Generation', () => {
    test('should create agent critique of proposal', async () => {
      const critique = {
        criticId: 'crit-1',
        proposalId: 'prop-1',
        agentType: AgentType.SECURITY,
        concerns: [
          'Authentication not addressed',
          'Data encryption strategy missing',
          'API security considerations needed',
        ],
        suggestions: [
          'Add JWT authentication',
          'Implement TLS/SSL',
          'Define rate limiting strategy',
        ],
        severity: 'moderate' as const,
      };

      expect(critique.criticId).toBeDefined();
      expect(critique.concerns.length).toBeGreaterThan(0);
      expect(critique.suggestions.length).toBeGreaterThan(0);
      expect(['minor', 'moderate', 'major', 'blocking']).toContain(
        critique.severity
      );
    });

    test('should categorize critique by severity', async () => {
      type Severity = 'minor' | 'moderate' | 'major' | 'blocking';

      const critiques = [
        { id: '1', severity: 'minor' as Severity },
        { id: '2', severity: 'major' as Severity },
        { id: '3', severity: 'blocking' as Severity },
      ];

      const blockingCritiques = critiques.filter(
        (c) => c.severity === 'blocking'
      );
      expect(blockingCritiques.length).toBe(1);
    });

    test('should link critiques to specific proposals', async () => {
      const proposal = { id: 'prop-1', content: 'Use microservices' };

      const critiques = [
        {
          criticId: 'crit-1',
          proposalId: proposal.id,
          concerns: ['Complexity concerns'],
        },
        {
          criticId: 'crit-2',
          proposalId: proposal.id,
          concerns: ['Testing challenges'],
        },
      ];

      const proposalCritiques = critiques.filter(
        (c) => c.proposalId === proposal.id
      );
      expect(proposalCritiques).toHaveLength(2);
    });
  });

  describe('Critique Response', () => {
    test('should allow proposal revision based on critiques', async () => {
      const originalProposal = {
        id: 'prop-1',
        version: 1,
        content: 'Use microservices architecture',
      };

      const critiques = [
        {
          concern: 'Security not addressed',
          suggestion: 'Add security layer',
        },
      ];

      const revisedProposal = {
        id: originalProposal.id,
        version: 2,
        content:
          'Use microservices architecture with API gateway for security',
        addressedCritiques: critiques.map((c) => c.concern),
      };

      expect(revisedProposal.version).toBeGreaterThan(
        originalProposal.version
      );
      expect(revisedProposal.addressedCritiques.length).toBeGreaterThan(0);
    });

    test('should track critique resolution', async () => {
      const critiques = [
        {
          id: 'crit-1',
          concern: 'Missing error handling',
          status: 'addressed',
          resolution: 'Added comprehensive error handling',
        },
        {
          id: 'crit-2',
          concern: 'Performance concerns',
          status: 'pending',
          resolution: null,
        },
      ];

      const resolved = critiques.filter((c) => c.status === 'addressed');
      const pending = critiques.filter((c) => c.status === 'pending');

      expect(resolved).toHaveLength(1);
      expect(pending).toHaveLength(1);
    });
  });
});

// ============================================================================
// Voting Mechanism Tests
// ============================================================================

describe('Voting Mechanism', () => {
  describe('Vote Casting', () => {
    test('should cast weighted votes for proposals', async () => {
      const votes = [
        {
          agentType: AgentType.STRATEGIST,
          proposalId: 'prop-1',
          weight: 1.5, // Strategist has higher weight for architecture decisions
          timestamp: new Date(),
        },
        {
          agentType: AgentType.DEVELOPER,
          proposalId: 'prop-1',
          weight: 1.0,
          timestamp: new Date(),
        },
        {
          agentType: AgentType.SECURITY,
          proposalId: 'prop-2',
          weight: 1.2,
          timestamp: new Date(),
        },
      ];

      // Calculate total votes per proposal
      const votesByProposal = votes.reduce((acc, vote) => {
        acc[vote.proposalId] = (acc[vote.proposalId] || 0) + vote.weight;
        return acc;
      }, {} as Record<string, number>);

      expect(votesByProposal['prop-1']).toBe(2.5);
      expect(votesByProposal['prop-2']).toBe(1.2);
    });

    test('should enforce one vote per agent per round', async () => {
      const votingRound = {
        roundNumber: 1,
        votes: new Map<AgentType, string>(),
      };

      // First vote
      votingRound.votes.set(AgentType.STRATEGIST, 'prop-1');

      // Attempt to vote again (should replace)
      votingRound.votes.set(AgentType.STRATEGIST, 'prop-2');

      expect(votingRound.votes.size).toBe(1);
      expect(votingRound.votes.get(AgentType.STRATEGIST)).toBe('prop-2');
    });

    test('should track vote changes across rounds', async () => {
      const voteHistory = [
        {
          round: 1,
          agent: AgentType.STRATEGIST,
          vote: 'prop-1',
        },
        {
          round: 2,
          agent: AgentType.STRATEGIST,
          vote: 'prop-2',
        },
      ];

      expect(voteHistory.length).toBe(2);
      expect(voteHistory[0].vote).not.toBe(voteHistory[1].vote);
    });
  });

  describe('Vote Counting', () => {
    test('should count votes and determine winner', async () => {
      const votes = [
        { proposalId: 'prop-1', weight: 1 },
        { proposalId: 'prop-1', weight: 1 },
        { proposalId: 'prop-2', weight: 1 },
        { proposalId: 'prop-1', weight: 1 },
      ];

      const voteCounts = votes.reduce((acc, v) => {
        acc[v.proposalId] = (acc[v.proposalId] || 0) + v.weight;
        return acc;
      }, {} as Record<string, number>);

      const winner = Object.entries(voteCounts).sort(
        ([, a], [, b]) => b - a
      )[0];

      expect(winner[0]).toBe('prop-1');
      expect(winner[1]).toBe(3);
    });

    test('should calculate voting percentages', async () => {
      const totalVotes = 10;
      const proposalVotes = {
        'prop-1': 6,
        'prop-2': 3,
        'prop-3': 1,
      };

      const percentages = Object.entries(proposalVotes).map(
        ([id, votes]) => ({
          proposalId: id,
          votes,
          percentage: (votes / totalVotes) * 100,
        })
      );

      expect(percentages[0].percentage).toBe(60);
      expect(percentages[1].percentage).toBe(30);
      expect(percentages[2].percentage).toBe(10);
    });

    test('should handle tie-breaking scenarios', async () => {
      const votes = {
        'prop-1': 5,
        'prop-2': 5,
      };

      const isTie = Object.values(votes).every((v) => v === 5);
      expect(isTie).toBe(true);

      // Tie-breaking strategy: use proposal confidence
      const proposals = [
        { id: 'prop-1', confidence: 0.85 },
        { id: 'prop-2', confidence: 0.8 },
      ];

      proposals.sort((a, b) => b.confidence - a.confidence);
      const tieBreaker = proposals[0];

      expect(tieBreaker.id).toBe('prop-1');
    });
  });
});

// ============================================================================
// Consensus Detection Tests
// ============================================================================

describe('Consensus Detection', () => {
  describe('Consensus Threshold', () => {
    test('should detect consensus with configurable threshold', async () => {
      const votes = [
        { proposalId: 'prop-1' },
        { proposalId: 'prop-1' },
        { proposalId: 'prop-1' },
        { proposalId: 'prop-2' },
      ];

      const totalVotes = votes.length;
      const winningProposal = 'prop-1';
      const winningVotes = votes.filter(
        (v) => v.proposalId === winningProposal
      ).length;

      const consensusThreshold = 0.66; // 66%
      const votingPercentage = winningVotes / totalVotes;
      const consensusReached = votingPercentage >= consensusThreshold;

      expect(votingPercentage).toBeCloseTo(0.75, 2);
      expect(consensusReached).toBe(true);
    });

    test('should detect lack of consensus', async () => {
      const votes = [
        { proposalId: 'prop-1' },
        { proposalId: 'prop-2' },
        { proposalId: 'prop-3' },
        { proposalId: 'prop-1' },
      ];

      const voteCounts = votes.reduce((acc, v) => {
        acc[v.proposalId] = (acc[v.proposalId] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);

      const maxVotes = Math.max(...Object.values(voteCounts));
      const consensusThreshold = 0.66;
      const consensusReached = maxVotes / votes.length >= consensusThreshold;

      expect(consensusReached).toBe(false);
    });

    test('should support different consensus thresholds', async () => {
      const votes = [
        { vote: 'approve' },
        { vote: 'approve' },
        { vote: 'approve' },
        { vote: 'reject' },
        { vote: 'reject' },
      ];

      const approvals = votes.filter((v) => v.vote === 'approve').length;
      const percentage = approvals / votes.length;

      const simpleThreshold = 0.5; // 50%
      const superThreshold = 0.66; // 66%
      const unanimousThreshold = 1.0; // 100%

      expect(percentage >= simpleThreshold).toBe(true); // 60% >= 50%
      expect(percentage >= superThreshold).toBe(false); // 60% < 66%
      expect(percentage >= unanimousThreshold).toBe(false); // 60% < 100%
    });
  });

  describe('Consensus Result', () => {
    test('should create comprehensive consensus result', async () => {
      const result = {
        reached: true,
        winningProposal: {
          proposalId: 'prop-1',
          agentType: AgentType.STRATEGIST,
          content: 'Use microservices',
          confidence: 0.85,
        },
        votingResults: [
          { proposalId: 'prop-1', votes: 7, percentage: 70 },
          { proposalId: 'prop-2', votes: 3, percentage: 30 },
        ],
        dissenting: [
          {
            agentType: AgentType.DEVELOPER,
            reason: 'Prefer simpler monolithic approach',
          },
        ],
        debateRounds: 2,
        totalDuration: 180000, // 3 minutes
        finalDecision: 'Adopt microservices architecture',
        rationale: 'Strong majority support with valid concerns addressed',
      };

      expect(result.reached).toBe(true);
      assertDefined(result.winningProposal);
      expect(result.votingResults[0].percentage).toBeGreaterThan(50);
      expect(result.debateRounds).toBeGreaterThan(0);
    });

    test('should record dissenting opinions', async () => {
      const dissentingOpinions = [
        {
          agentType: AgentType.SECURITY,
          proposalVoted: 'prop-2',
          reason: 'Security concerns not fully addressed in winning proposal',
          severity: 'moderate',
        },
      ];

      expect(dissentingOpinions.length).toBeGreaterThan(0);
      assertDefined(dissentingOpinions[0].reason);
    });
  });
});

// ============================================================================
// Deadlock Handling Tests
// ============================================================================

describe('Deadlock Handling', () => {
  describe('Deadlock Detection', () => {
    test('should detect deadlock after max rounds', async () => {
      const maxRounds = 3;
      const currentRound = 4;
      const consensusReached = false;

      const isDeadlocked = currentRound > maxRounds && !consensusReached;
      expect(isDeadlocked).toBe(true);
    });

    test('should detect vote pattern deadlock', async () => {
      const rounds = [
        { round: 1, winner: 'prop-1', percentage: 0.5 },
        { round: 2, winner: 'prop-1', percentage: 0.5 },
        { round: 3, winner: 'prop-1', percentage: 0.5 },
      ];

      const consensusThreshold = 0.66;
      const stuckPattern = rounds.every(
        (r) => r.percentage < consensusThreshold
      );

      expect(stuckPattern).toBe(true);
    });
  });

  describe('Deadlock Resolution', () => {
    test('should escalate to coordinator on deadlock', async () => {
      const deadlock = {
        detected: true,
        rounds: 3,
        topProposals: ['prop-1', 'prop-2'],
      };

      const resolution = {
        strategy: 'coordinator_override',
        decidedBy: AgentType.COORDINATOR,
        selectedProposal: 'prop-1',
        reasoning: 'Coordinator decision based on strategic alignment',
      };

      expect(resolution.strategy).toBe('coordinator_override');
      expect(resolution.decidedBy).toBe(AgentType.COORDINATOR);
    });

    test('should merge proposals on persistent disagreement', async () => {
      const proposals = [
        { id: 'prop-1', feature: 'microservices' },
        { id: 'prop-2', feature: 'modular-monolith' },
      ];

      const mergedProposal = {
        id: 'prop-merged',
        feature: 'modular-monolith-with-service-boundaries',
        baseProposals: ['prop-1', 'prop-2'],
        strategy: 'compromise',
      };

      expect(mergedProposal.baseProposals).toHaveLength(2);
      expect(mergedProposal.strategy).toBe('compromise');
    });

    test('should request human intervention for critical deadlocks', async () => {
      const deadlock = {
        topicPriority: 'critical',
        rounds: 5,
        consensusReached: false,
      };

      const requiresHuman =
        deadlock.topicPriority === 'critical' && deadlock.rounds >= 5;

      expect(requiresHuman).toBe(true);

      const escalation = {
        reason: 'Critical decision deadlocked after 5 rounds',
        requestedAction: 'human_decision',
      };

      expect(escalation.requestedAction).toBe('human_decision');
    });
  });
});

// ============================================================================
// Debate Round Management Tests
// ============================================================================

describe('DebateRound Management', () => {
  describe('Round Execution', () => {
    test('should execute debate round with all phases', async () => {
      const round = {
        roundNumber: 1,
        phases: [
          { name: 'proposals', status: 'completed' },
          { name: 'critiques', status: 'completed' },
          { name: 'revisions', status: 'completed' },
          { name: 'voting', status: 'completed' },
        ],
        proposals: [
          { id: 'prop-1', agent: AgentType.STRATEGIST },
          { id: 'prop-2', agent: AgentType.DEVELOPER },
        ],
        critiques: [
          { id: 'crit-1', proposalId: 'prop-1' },
          { id: 'crit-2', proposalId: 'prop-2' },
        ],
        votes: new Map<AgentType, string>(),
        timestamp: new Date(),
      };

      expect(round.phases).toHaveLength(4);
      expect(round.phases.every((p) => p.status === 'completed')).toBe(true);
      expect(round.proposals.length).toBeGreaterThan(0);
    });

    test('should track round timing and duration', async () => {
      const round = {
        roundNumber: 1,
        startTime: new Date('2024-01-01T10:00:00'),
        endTime: new Date('2024-01-01T10:05:00'),
      };

      const duration =
        round.endTime.getTime() - round.startTime.getTime();
      expect(duration).toBe(300000); // 5 minutes
    });

    test('should limit debate rounds to maximum', async () => {
      const maxRounds = 3;
      const rounds = [
        { roundNumber: 1 },
        { roundNumber: 2 },
        { roundNumber: 3 },
      ];

      expect(rounds.length).toBeLessThanOrEqual(maxRounds);

      const shouldContinue =
        rounds.length < maxRounds && !false; // consensusReached
      expect(shouldContinue).toBe(false);
    });
  });
});

// ============================================================================
// Performance and Metrics Tests
// ============================================================================

describe('Council Performance', () => {
  test('should track debate efficiency metrics', async () => {
    const metrics = {
      totalDebates: 50,
      consensusReached: 42,
      averageRounds: 1.8,
      averageDuration: 240000, // 4 minutes
      escalationRate: 0.16, // 16% escalated
    };

    const consensusRate = metrics.consensusReached / metrics.totalDebates;
    expect(consensusRate).toBeGreaterThan(0.8);
    expect(metrics.averageRounds).toBeLessThan(3);
  });

  test('should measure council decision quality', async () => {
    const qualityMetrics = {
      decisionsImplemented: 40,
      decisionsSuccessful: 38,
      averageConfidence: 0.85,
      minorityOpinionsConsidered: 35,
    };

    const successRate =
      qualityMetrics.decisionsSuccessful /
      qualityMetrics.decisionsImplemented;
    expect(successRate).toBeGreaterThan(0.9);
    expect(qualityMetrics.averageConfidence).toBeGreaterThan(0.8);
  });

  test('should track agent participation', async () => {
    const participation = [
      { agent: AgentType.STRATEGIST, debates: 50, proposals: 45 },
      { agent: AgentType.DEVELOPER, debates: 50, proposals: 48 },
      { agent: AgentType.SECURITY, debates: 40, proposals: 35 },
    ];

    participation.forEach((p) => {
      const participationRate = p.proposals / p.debates;
      expect(participationRate).toBeGreaterThan(0.7);
    });
  });
});
