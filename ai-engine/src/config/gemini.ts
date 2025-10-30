import { GoogleGenerativeAI, GenerativeModel } from '@google/generative-ai';
import { config } from './env';
import { logger } from '@axiom/shared-layer';

let genAI: GoogleGenerativeAI | null = null;

/**
 * Initialize Google Gemini AI client
 * @returns Initialized GoogleGenerativeAI instance
 * @throws Error if API key is missing
 */
export function initializeGemini(): GoogleGenerativeAI {
  if (!genAI) {
    if (!config.geminiApiKey) {
      logger.error('Gemini API key not configured');
      throw new Error('GEMINI_API_KEY is required');
    }

    try {
      genAI = new GoogleGenerativeAI(config.geminiApiKey);
      logger.info('Gemini AI initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Gemini AI', { error });
      throw error;
    }
  }

  return genAI;
}

/**
 * Get initialized Gemini AI client
 * @returns GoogleGenerativeAI instance
 * @throws Error if not initialized
 */
export function getGemini(): GoogleGenerativeAI {
  if (!genAI) {
    throw new Error('Gemini not initialized. Call initializeGemini() first.');
  }
  return genAI;
}

/**
 * Get Gemini embedding model for vector generation
 * @returns GenerativeModel for embeddings
 */
export function getEmbeddingModel(): GenerativeModel {
  const gemini = getGemini();
  return gemini.getGenerativeModel({ model: config.embeddingModel });
}

/**
 * Get Gemini text generation model
 * @returns GenerativeModel for text generation
 */
export function getTextModel(): GenerativeModel {
  const gemini = getGemini();
  return gemini.getGenerativeModel({ model: config.textModel });
}

/**
 * Generate text embedding vector
 * @param text - Input text to embed
 * @returns 768-dimensional embedding vector
 */
export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const model = getEmbeddingModel();
    const result = await model.embedContent(text);
    const embedding = result.embedding.values;

    if (embedding.length !== config.embeddingDimensions) {
      logger.warn('Unexpected embedding dimensions', {
        expected: config.embeddingDimensions,
        actual: embedding.length,
      });
    }

    return embedding;
  } catch (error) {
    logger.error('Failed to generate embedding', { error, textLength: text.length });
    throw error;
  }
}

/**
 * Generate text using Gemini
 * @param promptOrOptions - Input prompt string or object with prompt and context
 * @param options - Generation options (only used if first param is string)
 * @returns Generated text
 */
export async function generateText(
  promptOrOptions: string | { prompt: string; context?: any; projectId?: string },
  options?: {
    temperature?: number;
    maxOutputTokens?: number;
    topP?: number;
    topK?: number;
  }
): Promise<string> {
  try {
    // Handle both string and object inputs
    let finalPrompt: string;
    let finalOptions = options;

    if (typeof promptOrOptions === 'string') {
      finalPrompt = promptOrOptions;
    } else {
      // Object format with prompt and context
      finalPrompt = promptOrOptions.prompt;
      if (promptOrOptions.context) {
        // Append context to prompt
        finalPrompt += `\n\nContext: ${JSON.stringify(promptOrOptions.context, null, 2)}`;
      }
    }

    const model = getTextModel();
    const result = await model.generateContent({
      contents: [{ role: 'user', parts: [{ text: finalPrompt }] }],
      generationConfig: {
        temperature: finalOptions?.temperature ?? 0.7,
        maxOutputTokens: finalOptions?.maxOutputTokens ?? 2048,
        topP: finalOptions?.topP ?? 0.95,
        topK: finalOptions?.topK ?? 40,
      },
    });

    const response = result.response;
    const text = response.text();

    logger.debug('Generated text', {
      promptLength: finalPrompt.length,
      responseLength: text.length,
    });

    return text;
  } catch (error) {
    logger.error('Failed to generate text', { error });
    throw error;
  }
}
