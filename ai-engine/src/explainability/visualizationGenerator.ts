/**
 * Visualization Generator
 * 
 * Generates visual representations of AI decisions:
 * - Decision trees
 * - Factor importance charts
 * - Agent contribution graphs
 * - Decision flow diagrams
 * - Confidence heatmaps
 * - Timeline visualizations
 * 
 * Supports multiple output formats:
 * - Mermaid diagrams
 * - D3.js JSON
 * - ASCII art
 * - SVG
 */

import { logger, AgentType } from '@axiom/shared-layer';
import {
  DecisionExplanation,
  DecisionFactor,
  AgentContribution,
  DecisionStep,
  FactorCategory,
  DecisionType,
} from './explainabilityEngine';

// ============================================================================
// Types and Interfaces
// ============================================================================

export enum VisualizationType {
  DECISION_TREE = 'decision_tree',
  FACTOR_CHART = 'factor_chart',
  AGENT_GRAPH = 'agent_graph',
  FLOW_DIAGRAM = 'flow_diagram',
  CONFIDENCE_HEATMAP = 'confidence_heatmap',
  TIMELINE = 'timeline',
  COMPARISON_CHART = 'comparison_chart',
}

export enum OutputFormat {
  MERMAID = 'mermaid',
  D3_JSON = 'd3_json',
  ASCII = 'ascii',
  SVG = 'svg',
}

export interface VisualizationConfig {
  type: VisualizationType;
  format: OutputFormat;
  width?: number;
  height?: number;
  colorScheme?: 'default' | 'light' | 'dark' | 'colorblind';
  includeMetadata?: boolean;
  maxDepth?: number;
  maxNodes?: number;
}

export interface D3Node {
  id: string;
  name: string;
  value?: number;
  children?: D3Node[];
  metadata?: Record<string, any>;
}

export interface D3Link {
  source: string;
  target: string;
  value?: number;
  label?: string;
}

export interface D3Graph {
  nodes: D3Node[];
  links: D3Link[];
}

// ============================================================================
// Visualization Generator
// ============================================================================

export class VisualizationGenerator {
  /**
   * Generate visualization for a decision explanation
   */
  generateVisualization(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string | D3Graph {
    try {
      logger.info('Generating visualization', {
        type: config.type,
        format: config.format,
        decisionId: explanation.id,
      });

      switch (config.type) {
        case VisualizationType.DECISION_TREE:
          return this.generateDecisionTree(explanation, config);
        
        case VisualizationType.FACTOR_CHART:
          return this.generateFactorChart(explanation, config);
        
        case VisualizationType.AGENT_GRAPH:
          return this.generateAgentGraph(explanation, config);
        
        case VisualizationType.FLOW_DIAGRAM:
          return this.generateFlowDiagram(explanation, config);
        
        case VisualizationType.CONFIDENCE_HEATMAP:
          return this.generateConfidenceHeatmap(explanation, config);
        
        case VisualizationType.TIMELINE:
          return this.generateTimeline(explanation, config);
        
        default:
          throw new Error(`Unsupported visualization type: ${config.type}`);
      }
    } catch (error) {
      logger.error('Failed to generate visualization', { error, config });
      throw error;
    }
  }

  /**
   * Generate comparison visualization for multiple decisions
   */
  generateComparisonVisualization(
    explanations: DecisionExplanation[],
    config: VisualizationConfig
  ): string | D3Graph {
    if (explanations.length < 2) {
      throw new Error('At least 2 explanations required for comparison');
    }

    if (config.format === OutputFormat.MERMAID) {
      return this.generateMermaidComparison(explanations);
    } else if (config.format === OutputFormat.D3_JSON) {
      return this.generateD3Comparison(explanations);
    } else {
      return this.generateAsciiComparison(explanations);
    }
  }

  // ============================================================================
  // Decision Tree Generation
  // ============================================================================

  private generateDecisionTree(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string | D3Graph {
    if (config.format === OutputFormat.MERMAID) {
      return this.generateMermaidDecisionTree(explanation);
    } else if (config.format === OutputFormat.D3_JSON) {
      return this.generateD3DecisionTree(explanation);
    } else {
      return this.generateAsciiDecisionTree(explanation);
    }
  }

  private generateMermaidDecisionTree(explanation: DecisionExplanation): string {
    const lines: string[] = ['graph TD'];
    
    // Root node
    lines.push(`    ROOT[${this.escapeLabel(explanation.summary)}]`);
    
    // Add decision path steps
    explanation.decisionPath.forEach((step, index) => {
      const nodeId = `STEP${index}`;
      const nextId = index < explanation.decisionPath.length - 1 ? `STEP${index + 1}` : 'DECISION';
      
      lines.push(`    ${nodeId}[${this.escapeLabel(step.action)}]`);
      
      if (index === 0) {
        lines.push(`    ROOT --> ${nodeId}`);
      }
      
      if (nextId) {
        const label = step.confidence ? `${step.confidence}%` : '';
        lines.push(`    ${nodeId} -->|${label}| ${nextId}`);
      }
    });
    
    // Final decision
    lines.push(`    DECISION[${this.escapeLabel(`Decision: ${explanation.summary}`)}]`);
    
    // Add alternatives as rejected paths
    explanation.alternativesConsidered.forEach((alt, index) => {
      const altId = `ALT${index}`;
      lines.push(`    ${altId}[${this.escapeLabel(alt.option)}]`);
      lines.push(`    ROOT -.->|Rejected| ${altId}`);
    });
    
    // Style nodes
    lines.push('    style ROOT fill:#4CAF50,stroke:#333,stroke-width:2px,color:#fff');
    lines.push('    style DECISION fill:#2196F3,stroke:#333,stroke-width:2px,color:#fff');
    
    return lines.join('\n');
  }

  private generateD3DecisionTree(explanation: DecisionExplanation): D3Graph {
    const nodes: D3Node[] = [];
    const links: D3Link[] = [];
    
    // Root node
    nodes.push({
      id: 'root',
      name: explanation.summary,
      value: explanation.confidence,
      metadata: { type: 'root' },
    });
    
    // Decision path nodes
    explanation.decisionPath.forEach((step, index) => {
      const nodeId = `step_${index}`;
      nodes.push({
        id: nodeId,
        name: step.action,
        value: step.confidence || 0,
        metadata: { type: 'step', outcome: step.outcome },
      });
      
      if (index === 0) {
        links.push({ source: 'root', target: nodeId });
      } else {
        links.push({ source: `step_${index - 1}`, target: nodeId });
      }
    });
    
    // Alternative nodes
    explanation.alternativesConsidered.forEach((alt, index) => {
      const altId = `alt_${index}`;
      nodes.push({
        id: altId,
        name: alt.option,
        value: alt.score,
        metadata: { type: 'alternative', rejected: true },
      });
      links.push({
        source: 'root',
        target: altId,
        label: 'Rejected',
      });
    });
    
    return { nodes, links };
  }

  private generateAsciiDecisionTree(explanation: DecisionExplanation): string {
    const lines: string[] = [];
    lines.push('Decision Tree:');
    lines.push('');
    lines.push(`┌─ ${explanation.summary} (${explanation.confidence}%)`);
    
    explanation.decisionPath.forEach((step, index) => {
      const prefix = index < explanation.decisionPath.length - 1 ? '├─' : '└─';
      lines.push(`${prefix} Step ${step.step}: ${step.action}`);
      lines.push(`   └─ ${step.outcome}`);
    });
    
    if (explanation.alternativesConsidered.length > 0) {
      lines.push('');
      lines.push('Rejected Alternatives:');
      explanation.alternativesConsidered.forEach(alt => {
        lines.push(`├─ ✗ ${alt.option} (${alt.score}%)`);
        lines.push(`   └─ ${alt.rejectionReason}`);
      });
    }
    
    return lines.join('\n');
  }

  // ============================================================================
  // Factor Chart Generation
  // ============================================================================

  private generateFactorChart(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string | D3Graph {
    if (config.format === OutputFormat.MERMAID) {
      return this.generateMermaidFactorChart(explanation);
    } else if (config.format === OutputFormat.D3_JSON) {
      return this.generateD3FactorChart(explanation);
    } else {
      return this.generateAsciiFactorChart(explanation);
    }
  }

  private generateMermaidFactorChart(explanation: DecisionExplanation): string {
    const lines: string[] = ['graph LR'];
    lines.push(`    DECISION[Decision: ${explanation.confidence}%]`);
    
    explanation.factors.slice(0, 10).forEach((factor, index) => {
      const nodeId = `F${index}`;
      const color = factor.impact === 'positive' ? '#4CAF50' : factor.impact === 'negative' ? '#f44336' : '#9E9E9E';
      const impactSymbol = factor.impact === 'positive' ? '✅' : factor.impact === 'negative' ? '⚠️' : 'ℹ️';
      
      lines.push(`    ${nodeId}["${impactSymbol} ${factor.name}<br/>${factor.importance}%"]`);
      lines.push(`    ${nodeId} --> DECISION`);
      lines.push(`    style ${nodeId} fill:${color},stroke:#333,color:#fff`);
    });
    
    lines.push('    style DECISION fill:#2196F3,stroke:#333,stroke-width:3px,color:#fff');
    
    return lines.join('\n');
  }

  private generateD3FactorChart(explanation: DecisionExplanation): D3Graph {
    const nodes: D3Node[] = [
      {
        id: 'decision',
        name: 'Decision',
        value: explanation.confidence,
      },
    ];
    
    const links: D3Link[] = [];
    
    explanation.factors.forEach((factor, index) => {
      nodes.push({
        id: `factor_${index}`,
        name: factor.name,
        value: factor.importance,
        metadata: {
          category: factor.category,
          impact: factor.impact,
          description: factor.description,
        },
      });
      
      links.push({
        source: `factor_${index}`,
        target: 'decision',
        value: factor.importance,
        label: `${factor.importance}%`,
      });
    });
    
    return { nodes, links };
  }

  private generateAsciiFactorChart(explanation: DecisionExplanation): string {
    const lines: string[] = [];
    lines.push('Factor Importance Chart:');
    lines.push('');
    
    const maxWidth = 50;
    explanation.factors.slice(0, 15).forEach(factor => {
      const barWidth = Math.round((factor.importance / 100) * maxWidth);
      const bar = '█'.repeat(barWidth) + '░'.repeat(maxWidth - barWidth);
      const impactSymbol = factor.impact === 'positive' ? '✅' : factor.impact === 'negative' ? '⚠️' : 'ℹ️';
      
      lines.push(`${impactSymbol} ${factor.name.padEnd(25)} ${bar} ${factor.importance}%`);
    });
    
    return lines.join('\n');
  }

  // ============================================================================
  // Agent Graph Generation
  // ============================================================================

  private generateAgentGraph(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string | D3Graph {
    if (config.format === OutputFormat.MERMAID) {
      return this.generateMermaidAgentGraph(explanation);
    } else if (config.format === OutputFormat.D3_JSON) {
      return this.generateD3AgentGraph(explanation);
    } else {
      return this.generateAsciiAgentGraph(explanation);
    }
  }

  private generateMermaidAgentGraph(explanation: DecisionExplanation): string {
    const lines: string[] = ['graph TD'];
    lines.push(`    DECISION[Decision<br/>${explanation.confidence}%]`);
    
    explanation.agentContributions.forEach((contrib, index) => {
      const nodeId = `AGENT${index}`;
      const voteSymbol = contrib.vote === 'approve' ? '✓' : contrib.vote === 'reject' ? '✗' : '?';
      
      lines.push(`    ${nodeId}[${contrib.agent}<br/>${contrib.role}<br/>${voteSymbol} ${contrib.confidence}%]`);
      lines.push(`    ${nodeId} --> DECISION`);
      
      const color = contrib.vote === 'approve' ? '#4CAF50' : contrib.vote === 'reject' ? '#f44336' : '#FF9800';
      lines.push(`    style ${nodeId} fill:${color},stroke:#333,color:#fff`);
    });
    
    lines.push('    style DECISION fill:#2196F3,stroke:#333,stroke-width:3px,color:#fff');
    
    return lines.join('\n');
  }

  private generateD3AgentGraph(explanation: DecisionExplanation): D3Graph {
    const nodes: D3Node[] = [
      {
        id: 'decision',
        name: 'Decision',
        value: explanation.confidence,
      },
    ];
    
    const links: D3Link[] = [];
    
    explanation.agentContributions.forEach((contrib, index) => {
      nodes.push({
        id: `agent_${index}`,
        name: contrib.agent,
        value: contrib.confidence,
        metadata: {
          role: contrib.role,
          vote: contrib.vote,
          keyInsights: contrib.keyInsights,
        },
      });
      
      links.push({
        source: `agent_${index}`,
        target: 'decision',
        value: contrib.confidence,
        label: contrib.vote || 'participated',
      });
    });
    
    return { nodes, links };
  }

  private generateAsciiAgentGraph(explanation: DecisionExplanation): string {
    const lines: string[] = [];
    lines.push('Agent Contributions:');
    lines.push('');
    
    explanation.agentContributions.forEach(contrib => {
      const voteSymbol = contrib.vote === 'approve' ? '✓' : contrib.vote === 'reject' ? '✗' : '?';
      lines.push(`${voteSymbol} ${contrib.agent} (${contrib.role})`);
      lines.push(`  Confidence: ${contrib.confidence}%`);
      lines.push(`  ${contrib.reasoning}`);
      lines.push('');
    });
    
    return lines.join('\n');
  }

  // ============================================================================
  // Flow Diagram Generation
  // ============================================================================

  private generateFlowDiagram(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string | D3Graph {
    if (config.format === OutputFormat.MERMAID) {
      return this.generateMermaidFlowDiagram(explanation);
    } else {
      return this.generateAsciiFlowDiagram(explanation);
    }
  }

  private generateMermaidFlowDiagram(explanation: DecisionExplanation): string {
    const lines: string[] = ['flowchart TD'];
    lines.push(`    START([Start: ${explanation.decisionType}])`);
    
    explanation.decisionPath.forEach((step, index) => {
      const nodeId = `STEP${index}`;
      const nextId = index < explanation.decisionPath.length - 1 ? `STEP${index + 1}` : 'END';
      
      lines.push(`    ${nodeId}[${step.action}]`);
      
      if (index === 0) {
        lines.push(`    START --> ${nodeId}`);
      } else {
        lines.push(`    STEP${index - 1} --> ${nodeId}`);
      }
      
      if (step.agent) {
        lines.push(`    ${nodeId} -.->|Agent: ${step.agent}| ${nodeId}_INFO`);
        lines.push(`    ${nodeId}_INFO["${step.reasoning}"]`);
      }
    });
    
    lines.push(`    STEP${explanation.decisionPath.length - 1} --> END([Decision Made])`);
    lines.push('    style START fill:#4CAF50,stroke:#333,stroke-width:2px,color:#fff');
    lines.push('    style END fill:#2196F3,stroke:#333,stroke-width:2px,color:#fff');
    
    return lines.join('\n');
  }

  private generateAsciiFlowDiagram(explanation: DecisionExplanation): string {
    const lines: string[] = [];
    lines.push('Decision Flow:');
    lines.push('');
    
    lines.push('START');
    lines.push('  ↓');
    
    explanation.decisionPath.forEach((step, index) => {
      lines.push(`[${step.action}]`);
      if (step.agent) {
        lines.push(`  (Agent: ${step.agent})`);
      }
      lines.push(`  → ${step.outcome}`);
      if (index < explanation.decisionPath.length - 1) {
        lines.push('  ↓');
      }
    });
    
    lines.push('  ↓');
    lines.push('END');
    
    return lines.join('\n');
  }

  // ============================================================================
  // Confidence Heatmap Generation
  // ============================================================================

  private generateConfidenceHeatmap(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string {
    const lines: string[] = [];
    lines.push('Confidence Heatmap:');
    lines.push('');
    
    // Group factors by category
    const categoryMap = new Map<FactorCategory, DecisionFactor[]>();
    explanation.factors.forEach(factor => {
      if (!categoryMap.has(factor.category)) {
        categoryMap.set(factor.category, []);
      }
      categoryMap.get(factor.category)!.push(factor);
    });
    
    // Generate heatmap
    categoryMap.forEach((factors, category) => {
      const avgImportance = factors.reduce((sum, f) => sum + f.importance, 0) / factors.length;
      const heatLevel = this.getHeatLevel(avgImportance);
      
      lines.push(`${category.padEnd(20)} ${heatLevel} ${avgImportance.toFixed(1)}%`);
    });
    
    lines.push('');
    lines.push('Legend: 🟩 High | 🟨 Medium | 🟥 Low');
    
    return lines.join('\n');
  }

  private getHeatLevel(importance: number): string {
    if (importance >= 70) return '🟩🟩🟩🟩🟩';
    if (importance >= 50) return '🟨🟨🟨🟨░';
    if (importance >= 30) return '🟥🟥🟥░░';
    return '🟥🟥░░░';
  }

  // ============================================================================
  // Timeline Generation
  // ============================================================================

  private generateTimeline(
    explanation: DecisionExplanation,
    config: VisualizationConfig
  ): string {
    const lines: string[] = [];
    lines.push('Decision Timeline:');
    lines.push('');
    
    const sortedSteps = [...explanation.decisionPath].sort(
      (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
    );
    
    sortedSteps.forEach((step, index) => {
      const time = step.timestamp.toISOString().split('T')[1].substring(0, 8);
      const marker = index === 0 ? '●' : '○';
      
      lines.push(`${time} ${marker}─ ${step.action}`);
      if (step.agent) {
        lines.push(`         └─ Agent: ${step.agent}`);
      }
      lines.push(`         └─ ${step.outcome}`);
      lines.push('');
    });
    
    return lines.join('\n');
  }

  // ============================================================================
  // Comparison Visualizations
  // ============================================================================

  private generateMermaidComparison(explanations: DecisionExplanation[]): string {
    const lines: string[] = ['graph TD'];
    
    explanations.forEach((exp, index) => {
      const nodeId = `DEC${index}`;
      lines.push(`    ${nodeId}[${exp.summary}<br/>${exp.confidence}%]`);
      
      exp.factors.slice(0, 3).forEach((factor, fIndex) => {
        const factorId = `${nodeId}_F${fIndex}`;
        lines.push(`    ${factorId}[${factor.name}: ${factor.importance}%]`);
        lines.push(`    ${factorId} --> ${nodeId}`);
      });
    });
    
    return lines.join('\n');
  }

  private generateD3Comparison(explanations: DecisionExplanation[]): D3Graph {
    const nodes: D3Node[] = [];
    const links: D3Link[] = [];
    
    explanations.forEach((exp, index) => {
      const decisionId = `decision_${index}`;
      nodes.push({
        id: decisionId,
        name: exp.summary,
        value: exp.confidence,
        metadata: { type: exp.decisionType },
      });
      
      exp.factors.slice(0, 5).forEach((factor, fIndex) => {
        const factorId = `${decisionId}_factor_${fIndex}`;
        nodes.push({
          id: factorId,
          name: factor.name,
          value: factor.importance,
        });
        links.push({
          source: factorId,
          target: decisionId,
          value: factor.importance,
        });
      });
    });
    
    return { nodes, links };
  }

  private generateAsciiComparison(explanations: DecisionExplanation[]): string {
    const lines: string[] = [];
    lines.push('Decision Comparison:');
    lines.push('');
    
    explanations.forEach((exp, index) => {
      lines.push(`Decision ${index + 1}: ${exp.summary}`);
      lines.push(`  Confidence: ${exp.confidence}%`);
      lines.push(`  Top Factors:`);
      exp.factors.slice(0, 3).forEach(factor => {
        lines.push(`    - ${factor.name} (${factor.importance}%)`);
      });
      lines.push('');
    });
    
    return lines.join('\n');
  }

  // ============================================================================
  // Helper Methods
  // ============================================================================

  private escapeLabel(text: string): string {
    return text
      .replace(/"/g, "'")
      .replace(/\[/g, '(')
      .replace(/]/g, ')')
      .replace(/\n/g, '<br/>')
      .substring(0, 100); // Limit length
  }
}

// Export singleton instance
export const visualizationGenerator = new VisualizationGenerator();
