import { logger } from '@axiom/shared-layer';
import { generateText } from '../config/gemini';

export class FixGenerator {
  async generateFix(errorAnalysis: any): Promise<string> {
    logger.info('Generating fix for error');

    const prompt = `Generate a fix for this error: ${JSON.stringify(errorAnalysis)}`;
    const fix = await generateText(prompt, { temperature: 0.3 });

    return fix;
  }
}
