import { logger } from '@axiom/shared-layer';
import { generateText } from '../config/gemini';

export interface CodeGenerationRequest {
  description: string;
  language: string;
  framework?: string;
  context?: string;
}

export class CodeGenerationService {
  async generateCode(request: CodeGenerationRequest): Promise<string> {
    const prompt = `Generate ${request.language} code for the following:

Description: ${request.description}
${request.framework ? `Framework: ${request.framework}` : ''}
${request.context ? `Context: ${request.context}` : ''}

Provide clean, well-documented code with best practices.`;

    const code = await generateText(prompt, { temperature: 0.3 });
    logger.info('Code generated', { language: request.language });
    return code;
  }
}
