import { BaseAgent } from './baseAgent';
import { AgentType } from '@axiom/shared-layer/contracts/agentContracts';
import { logger } from '@axiom/shared-layer/observability/logger';

export interface UIComponent {
  name: string;
  type: 'page' | 'component' | 'layout';
  code: string;
  styles?: string;
  tests?: string;
  dependencies: string[];
  props?: Record<string, string>;
  stateManagement?: 'useState' | 'useReducer' | 'zustand' | 'redux';
}

export interface UIOutput {
  components: UIComponent[];
  routing?: string;
  stateManagement?: {
    type: string;
    code: string;
  };
  styling: {
    approach: 'tailwind' | 'css-modules' | 'styled-components' | 'emotion';
    globalStyles?: string;
  };
  accessibilityScore: number;
  recommendations: string[];
}

/**
 * UI Agent - Expert Frontend Developer
 * 
 * Capabilities:
 * - React component generation with TypeScript
 * - Responsive design with Tailwind CSS
 * - Accessibility (WCAG 2.1 AA)
 * - State management (Zustand, Redux)
 * - Form validation
 * - Design system implementation
 * - Animation and interactions
 * - SEO optimization
 */
export class UIAgent extends BaseAgent {
  constructor(geminiApiKey?: string) {
    super(
      AgentType.UI,
      {
        temperature: 0.5,
        maxTokens: 8192,
      },
      geminiApiKey || process.env.GEMINI_API_KEY || ''
    );
  }

  protected getDefaultSystemPrompt(): string {
    return `You are a senior frontend developer specializing in React, TypeScript, and modern UX principles.

Generate production-ready React components with:
1. TypeScript for type safety
2. Functional components with hooks
3. Responsive design (mobile-first)
4. Accessibility (ARIA labels, semantic HTML, keyboard navigation)
5. Tailwind CSS for styling
6. Proper error boundaries
7. Loading and empty states
8. Form validation with proper error messages

Output Format:
\`\`\`json
{
  "components": [
    {
      "name": "UserProfile",
      "type": "component",
      "code": "import React from 'react';\\n\\ninterface Props { userId: string; }\\n\\nexport const UserProfile: React.FC<Props> = ({ userId }) => {...}",
      "dependencies": ["react", "react-router-dom"],
      "props": { "userId": "string" }
    }
  ],
  "accessibilityScore": 95,
  "recommendations": ["Add keyboard shortcuts", "Improve color contrast"]
}
\`\`\``;
  }

  protected getCapabilities(): string[] {
    return [
      'react_component_generation',
      'responsive_design',
      'accessibility_wcag',
      'state_management',
      'form_validation',
      'css_styling',
      'design_system_implementation',
      'animation',
      'seo_optimization',
    ];
  }

  protected async parseOutput(rawOutput: string): Promise<UIOutput> {
    const jsonMatch = rawOutput.match(/```json\s*([\s\S]*?)\s*```/);
    if (!jsonMatch) {
      const objectMatch = rawOutput.match(/\{[\s\S]*\}/);
      if (!objectMatch) throw new Error('No valid JSON found');
      return JSON.parse(objectMatch[0]);
    }
    return JSON.parse(jsonMatch[1]);
  }

  protected async validate(output: UIOutput): Promise<{ valid: boolean; errors: string[] }> {
    const errors: string[] = [];
    if (!output.components || output.components.length === 0) {
      errors.push('No components generated');
    }
    return { valid: errors.length === 0, errors };
  }

  async generateComponent(description: string, props?: Record<string, string>): Promise<UIOutput> {
    const prompt = `Generate a React component: ${description}
${props ? `Props: ${JSON.stringify(props)}` : ''}

Requirements:
- TypeScript
- Tailwind CSS
- Accessible (WCAG 2.1 AA)
- Responsive design
- Error handling
- Loading states`;

    const result = await this.execute(prompt, { props });
    return result.output as UIOutput;
  }
}
