import { GoogleGenAI } from '@google/genai';
import type { GeminiModelId } from '../lib/types';

export const ALLOWED_MODELS: ReadonlySet<string> = new Set<GeminiModelId>([
  'gemini-helium',
  'gemini-4-neon',
  'gemini-4-carbon',
]);

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

export function isOpenRouterImageConfigured(): boolean {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function isGeminiImageConfigured(): boolean {
  return isGeminiConfigured() && process.env.IMAGE_GEN_ENABLED === 'true';
}

export type ImageGenProvider = 'openrouter' | 'gemini' | 'pollinations';

export function getImageGenProvider(): ImageGenProvider {
  if (isOpenRouterImageConfigured()) return 'openrouter';
  if (isGeminiImageConfigured()) return 'gemini';
  return 'pollinations';
}

export function isImageGenConfigured(): boolean {
  return true;
}

export function getOpenRouterImageModel(): string {
  const raw = process.env.OPENROUTER_IMAGE_MODEL?.trim();
  if (raw && /^[a-zA-Z0-9._:/-]+$/.test(raw)) return raw;
  return 'google/gemini-2.5-flash-image-preview';
}

export function getImageGenModel(): string {
  const provider = getImageGenProvider();
  if (provider === 'openrouter') return getOpenRouterImageModel();
  if (provider === 'gemini') {
    const configured = process.env.IMAGE_GEN_MODEL?.trim();
    if (configured === 'gemini-nano-banana-3' || configured === 'gemini-3-pro-image' || configured === 'gemini-3.1-flash-lite-image') {
      return configured;
    }
    return 'gemini-3.1-flash-lite-image';
  }
  return 'pollinations-flux (free)';
}

function isSafeImageUrl(url: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(url) || url.startsWith('https://');
}

function detectImageMime(buf: Buffer): string | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

const POLLINATIONS_SIZES: Record<'1:1' | '4:3' | '3:4' | '16:9' | '9:16', { width: number; height: number }> = {
  '1:1': { width: 1024, height: 1024 },
  '4:3': { width: 1024, height: 768 },
  '3:4': { width: 768, height: 1024 },
  '16:9': { width: 1280, height: 720 },
  '9:16': { width: 720, height: 1280 },
};

export async function generateImageViaPollinations(
  prompt: string,
  aspectRatio: '1:1' | '4:3' | '3:4' | '16:9' | '9:16'
): Promise<{ imageUrl: string; mimeType: string; model: string }> {
  const { width, height } = POLLINATIONS_SIZES[aspectRatio];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const encodedPrompt = encodeURIComponent(prompt.trim().slice(0, 1200));
  const url = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width}&height=${height}&seed=${seed}&nologo=true`;

  const runFetchOnce = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30_000);
    try {
      return await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'image/jpeg,image/png,image/webp' },
      });
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let upstream = await runFetchOnce();
    if (upstream.status === 429 || upstream.status === 503) {
      await new Promise((r) => setTimeout(r, 2500));
      upstream = await runFetchOnce();
    }

    if (!upstream.ok) {
      if (upstream.status === 429 || upstream.status === 503) {
        throw new Error('POLLINATIONS_RATE_LIMIT: Image generator is temporarily busy. Please wait a few seconds and try again.');
      }
      if (upstream.status === 402) {
        throw new Error('POLLINATIONS_RATE_LIMIT: Free image limit reached for this moment. Please retry shortly.');
      }
      throw new Error(`POLLINATIONS_ERROR: Image generator returned an unexpected error (${upstream.status}).`);
    }

    const parsedFinal = new URL(upstream.url || url);
    if (parsedFinal.protocol !== 'https:') {
      throw new Error('POLLINATIONS_ERROR: Unexpected redirect protocol from image service.');
    }

    const contentLength = Number(upstream.headers.get('content-length') || 0);
    if (contentLength > 10 * 1024 * 1024) {
      throw new Error('POLLINATIONS_ERROR: Returned image exceeded size limit.');
    }

    const buf = Buffer.from(await upstream.arrayBuffer());
    if (buf.length < 100 || buf.length > 10 * 1024 * 1024) {
      throw new Error('POLLINATIONS_ERROR: Returned image payload was invalid.');
    }

    const detectedMime = detectImageMime(buf);
    if (!detectedMime) {
      throw new Error('POLLINATIONS_ERROR: Image service did not return a valid image file.');
    }

    return {
      imageUrl: `data:${detectedMime};base64,${buf.toString('base64')}`,
      mimeType: detectedMime,
      model: 'pollinations-flux (free)',
    };
  } catch (err) {
    if ((err as { name?: string })?.name === 'AbortError') {
      throw new Error('POLLINATIONS_TIMEOUT: Image generation timed out. Please try a shorter prompt or retry.');
    }
    throw err;
  }
}

export async function generateImageViaOpenRouter(
  prompt: string,
  aspectRatio: '1:1' | '4:3' | '3:4' | '16:9' | '9:16'
): Promise<{ imageUrl: string; mimeType: string; model: string }> {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError('OPENROUTER_API_KEY is not configured on the server.');
  }
  const model = getOpenRouterImageModel();
  const promptWithAspect = `${prompt.trim()} (Aspect ratio: ${aspectRatio})`;

  const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'X-Title': 'PYCODE AI',
    },
    body: JSON.stringify({
      model,
      modalities: ['image', 'text'],
      messages: [{ role: 'user', content: promptWithAspect }],
      image_config: { aspect_ratio: aspectRatio },
    }),
  });

  const payload = (await upstream.json().catch(() => ({}))) as {
    error?: { message?: string };
    choices?: Array<{
      message?: {
        images?: Array<{ image_url?: { url?: string } }>;
        content?: string | Array<{ type?: string; image_url?: { url?: string } }>;
      };
    }>;
  };

  if (!upstream.ok) {
    const errMsg = payload.error?.message || `OpenRouter request failed (${upstream.status}).`;
    if (upstream.status === 401 || upstream.status === 403) {
      throw new Error('OPENROUTER_AUTH_ERROR: OpenRouter rejected the configured API key. Please check OPENROUTER_API_KEY in Settings > Secrets.');
    }
    if (upstream.status === 402 || upstream.status === 429) {
      throw new Error('OPENROUTER_QUOTA_ERROR: Your OpenRouter account has insufficient credits or hit a rate limit for this image model.');
    }
    throw new Error(`OPENROUTER_UPSTREAM_ERROR: ${errMsg}`);
  }

  const message = payload.choices?.[0]?.message;
  let candidateUrl = message?.images?.[0]?.image_url?.url || '';
  if (!candidateUrl && Array.isArray(message?.content)) {
    const imgBlock = message.content.find((part) => part.type === 'image_url' && part.image_url?.url);
    candidateUrl = imgBlock?.image_url?.url || '';
  }

  if (!candidateUrl || !isSafeImageUrl(candidateUrl)) {
    throw new Error('OPENROUTER_NO_IMAGE: The selected OpenRouter model did not return an image. Check OPENROUTER_IMAGE_MODEL.');
  }

  const mimeMatch = /^data:(image\/[a-zA-Z0-9+.-]+);base64,/.exec(candidateUrl);
  return {
    imageUrl: candidateUrl,
    mimeType: mimeMatch?.[1] || 'image/png',
    model,
  };
}

let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new GeminiConfigError(
      'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets (or your server .env file) and restart.'
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: { 'User-Agent': 'aistudio-build' },
      },
    });
    cachedKey = apiKey;
  }
  return cachedClient;
}

export class GeminiConfigError extends Error {
  public readonly statusCode = 503;
  public readonly code = 'GEMINI_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
    this.name = 'GeminiConfigError';
  }
}

export interface SafeErrorResponse {
  status: number;
  code: string;
  message: string;
}

export function mapGeminiError(error: unknown): SafeErrorResponse {
  if (error instanceof GeminiConfigError) {
    return { status: 503, code: error.code, message: error.message };
  }
  const raw = error instanceof Error ? error.message : String(error);
  const upper = raw.toUpperCase();

  if (upper.includes('API_KEY_INVALID') || upper.includes('PERMISSION_DENIED') || upper.includes('403')) {
    return {
      status: 403,
      code: 'GEMINI_AUTH_ERROR',
      message: 'The configured server API key was rejected or lacks access to this model. Please verify it in Settings > Secrets.',
    };
  }
  if (upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429') || upper.includes('QUOTA')) {
    return {
      status: 429,
      code: 'GEMINI_QUOTA_EXCEEDED',
      message: 'Rate limit or API quota reached for this model. Try the Fast Assistant model or wait a moment before retrying.',
    };
  }
  if (upper.includes('NOT_FOUND') || upper.includes('404')) {
    return {
      status: 404,
      code: 'MODEL_UNAVAILABLE',
      message: 'The selected AI model is currently unavailable for your API configuration. Switch to Fast Assistant and try again.',
    };
  }
  if (upper.includes('INVALID_ARGUMENT') || upper.includes('400')) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'The request could not be processed. Please shorten your prompt or check the attached file format.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'The AI service encountered a temporary error. Please try again in a few seconds.',
  };
}
