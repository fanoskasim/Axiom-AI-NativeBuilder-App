import { logger } from '@axiom/shared-layer';
import { generateText, generateEmbedding } from '../config/gemini';

export class GeminiService {
  async generateResponse(prompt: string, options?: any): Promise<string> {
    return await generateText(prompt, options);
  }

  async generateEmbedding(text: string): Promise<number[]> {
    return await generateEmbedding(text);
  }

  async batchGenerateEmbeddings(texts: string[]): Promise<number[][]> {
    return await Promise.all(texts.map(text => generateEmbedding(text)));
  }
}
