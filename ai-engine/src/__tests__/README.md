# AI Engine Test Suite

## Overview

Comprehensive test suite for the Axiom AI Engine covering all major components across Phases A1-A4.

## Test Structure

```
__tests__/
├── README.md                           # This file
├── setup.ts                            # Test configuration and utilities
├── unit/
│   ├── agents/
│   │   ├── baseAgent.test.ts          # Base agent functionality
│   │   ├── developerAgent.test.ts     # Developer agent tests
│   │   └── strategistAgent.test.ts    # Strategist agent tests
│   ├── orchestration/
│   │   ├── councilOrchestrator.test.ts # Council debates and voting
│   │   ├── conflictResolver.test.ts    # Conflict resolution
│   │   └── priority-queue.test.ts      # Task prioritization
│   ├── memory/
│   │   ├── agentMemoryService.test.ts  # Agent memory
│   │   ├── MemoryManager.test.ts       # Unified memory
│   │   └── decisionTracker.test.ts     # Decision tracking
│   ├── apb/
│   │   ├── blueprintPhase.test.ts      # Blueprint generation
│   │   ├── implementationPhase.test.ts # Code generation
│   │   ├── qualityPhase.test.ts        # Quality assurance
│   │   └── healingPhase.test.ts        # Bug fixing
│   ├── healing/
│   │   ├── healingOrchestrator.test.ts # Healing coordination
│   │   ├── errorAnalyzer.test.ts       # Error analysis
│   │   ├── fixGenerator.test.ts        # Fix generation
│   │   └── autonomousDebugger.test.ts  # Autonomous debugging
│   ├── explainability/
│   │   ├── explainabilityEngine.test.ts # Decision explanation
│   │   └── visualizationGenerator.test.ts # Visualization
│   ├── sandbox/
│   │   ├── sandboxExecutor.test.ts     # Safe execution
│   │   ├── securityScanner.test.ts     # Security scanning
│   │   └── testRunner.test.ts          # Test execution
│   └── policy/
│       ├── policyEngine.test.ts        # Policy enforcement
│       └── complianceChecker.test.ts   # Compliance validation
├── integration/
│   ├── fullAPBCycle.test.ts           # End-to-end APB lifecycle
│   ├── selfHealing.test.ts            # Healing integration
│   ├── councilDecisions.test.ts       # Council integration
│   └── memoryPersistence.test.ts      # Memory integration
└── performance/
    ├── agentConcurrency.test.ts       # Concurrent agent execution
    ├── memoryQueries.test.ts          # Memory query performance
    └── vectorSearch.test.ts           # Vector similarity search

```

## Test Coverage Goals

- **Unit Tests**: 80%+ coverage for all modules
- **Integration Tests**: All major workflows tested
- **Performance Tests**: Response time < 2s for 95% of operations

## Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- agents.test.ts

# Run with coverage
npm test -- --coverage

# Run in watch mode
npm test -- --watch

# Run integration tests only
npm test -- integration/
```

## Test Categories

### Phase A1: Orchestrator + Memory
- Council orchestration with voting
- Conflict resolution strategies
- Priority queue with aging
- Agent memory and learning
- Context window management

### Phase A2: APB Lifecycle
- Blueprint phase (architecture design)
- Scaffolding phase (project structure)
- Implementation phase (code generation)
- Quality phase (testing & security)
- Deployment phase (infrastructure)
- Healing phase (bug fixing)

### Phase A3: Healing & Debugging
- Healing orchestration strategies
- Error analysis and categorization
- Fix generation with confidence scoring
- QA feedback loop
- Checkpoint/rollback system
- Autonomous debugging workflow
- Health monitoring

### Phase A4: Support Systems
- Decision explanation and transparency
- Visual representations (Mermaid, D3, ASCII)
- Unified memory management
- Decision history tracking
- Sandbox code execution
- Security scanning
- Policy enforcement
- Compliance validation

## Test Utilities

### Mock Agents
```typescript
import { createMockAgent } from './setup';

const mockAgent = createMockAgent(AgentType.DEVELOPER);
```

### Test Data
```typescript
import { testBlueprint, testProject } from './setup';

const blueprint = testBlueprint();
```

### Assertions
```typescript
expect(result.confidence).toBeGreaterThan(70);
expect(result.success).toBe(true);
expect(result.errors).toHaveLength(0);
```

## CI/CD Integration

Tests run automatically on:
- Every pull request
- Every commit to main
- Nightly builds
- Before deployment

## Test Maintenance

- Update tests when adding new features
- Keep test data realistic
- Document complex test scenarios
- Maintain fast test execution (<5 min total)

## Known Issues

None currently. See GitHub Issues for any open test-related issues.

## Contributing

When adding new functionality:
1. Write unit tests first (TDD)
2. Add integration tests for workflows
3. Update this README if adding new test categories
4. Ensure all tests pass before submitting PR

## Contact

For questions about tests, contact the AI Engine team.
