import Groq from 'groq-sdk';
import { env } from '../config/env';
import { AppError } from '../utils/errors';

export interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface GroqCompletionOptions {
  messages: GroqMessage[];
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
}

export interface GroqCompletionResult {
  content: string;
  model: string;
  usage: TokenUsage | null;
}

function isPlaceholderKey(key: string): boolean {
  const normalized = key.trim().toLowerCase();
  return (
    !normalized ||
    normalized === 'your_groq_api_key' ||
    normalized === 'replace_with_groq_api_key' ||
    normalized.startsWith('your_')
  );
}

let cachedClient: { apiKey: string; client: Groq } | null = null;

function getGroqClient(): Groq {
  const apiKey = (process.env.GROQ_API_KEY ?? env.groqApiKey ?? '').trim();
  if (isPlaceholderKey(apiKey)) {
    throw new AppError(
      503,
      'AI assistant is not configured. Please set a valid GROQ_API_KEY on the server.',
      'AI_NOT_CONFIGURED'
    );
  }

  if (!cachedClient || cachedClient.apiKey !== apiKey) {
    cachedClient = {
      apiKey,
      client: new Groq({
        apiKey,
        maxRetries: 1,
        timeout: env.groqTimeoutMs,
      }),
    };
  }

  return cachedClient.client;
}

export async function createGroqChatCompletion(
  options: GroqCompletionOptions
): Promise<GroqCompletionResult> {
  const client = getGroqClient();
  const model = (process.env.GROQ_MODEL ?? env.groqModel ?? 'openai/gpt-oss-120b').trim();

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), env.groqTimeoutMs);

  try {
    const response = await client.chat.completions.create(
      {
        model,
        messages: options.messages,
        temperature: options.temperature ?? 0.4,
        max_tokens: options.maxTokens ?? 2048,
        ...(options.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      },
      { signal: controller.signal }
    );

    const rawContent = response.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new AppError(
        502,
        'The AI model returned an empty response. Please try again.',
        'AI_EMPTY_RESPONSE'
      );
    }

    const usage: TokenUsage | null = response.usage
      ? {
          promptTokens: response.usage.prompt_tokens ?? 0,
          completionTokens: response.usage.completion_tokens ?? 0,
          totalTokens: response.usage.total_tokens ?? 0,
        }
      : null;

    return {
      content: rawContent,
      model: response.model || model,
      usage,
    };
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }

    const errorObj = err as {
      name?: string;
      status?: number;
      code?: string;
      message?: string;
    };

    if (errorObj?.name === 'AbortError' || errorObj?.name === 'APIConnectionTimeoutError') {
      throw new AppError(
        504,
        'AI request timed out while waiting for Groq. Please try again.',
        'AI_TIMEOUT'
      );
    }

    if (errorObj?.status === 401 || errorObj?.status === 403) {
      throw new AppError(
        502,
        'Groq API authentication failed. Please verify the server GROQ_API_KEY.',
        'AI_AUTH_ERROR'
      );
    }

    if (errorObj?.status === 429) {
      throw new AppError(
        429,
        'Groq API rate limit reached. Please wait a moment and try again.',
        'AI_RATE_LIMIT'
      );
    }

    if (errorObj?.status === 400 || errorObj?.status === 404) {
      let cleanMsg = errorObj.message || 'Check GROQ_MODEL configuration.';
      try {
        const jsonStart = cleanMsg.indexOf('{');
        if (jsonStart >= 0) {
          const parsed = JSON.parse(cleanMsg.slice(jsonStart)) as { error?: { message?: string } };
          if (parsed?.error?.message) {
            cleanMsg = parsed.error.message;
          }
        }
      } catch {
        // Keep original message if not JSON
      }
      throw new AppError(
        502,
        `Groq model error: ${cleanMsg}`,
        'AI_PROVIDER_ERROR'
      );
    }

    throw new AppError(
      502,
      'Failed to communicate with the Groq AI service. Please try again.',
      'AI_PROVIDER_ERROR'
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
