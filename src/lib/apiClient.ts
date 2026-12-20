import { auth } from './firebase';
import type { GeminiModelId, ServerCapabilities } from './types';

async function getBearerHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

export async function fetchCapabilities(): Promise<ServerCapabilities> {
  const res = await fetch('/api/capabilities');
  if (!res.ok) {
    throw new Error('Could not check server capabilities.');
  }
  return res.json() as Promise<ServerCapabilities>;
}

export interface StreamChatParams {
  toolId: string;
  model: GeminiModelId;
  prompt: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  signal?: AbortSignal;
  onDelta: (chunk: string) => void;
  onDone?: (meta: { model: string; toolId: string; promptChars: number; responseChars: number }) => void;
}

export async function streamAIChat(params: StreamChatParams): Promise<string> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/ai/chat/stream', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({
      toolId: params.toolId,
      model: params.model,
      prompt: params.prompt,
      history: params.history.slice(-16),
    }),
    signal: params.signal,
  });

  if (!res.ok) {
    let message = 'Unable to reach the AI service right now.';
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody.error) message = errBody.error;
    } catch {
      // Keep fallback message
    }
    throw new Error(message);
  }

  const reader = res.body?.getReader();
  if (!reader) {
    throw new Error('Streaming response is not supported in this browser.');
  }

  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  const processBlock = (block: string) => {
    const lines = block.split('\n');
    let eventName = 'message';
    let dataLine = '';
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLine += line.slice(5).trim();
      }
    }
    if (!dataLine) return;
    const payload = JSON.parse(dataLine) as Record<string, unknown>;
    if (eventName === 'delta' && typeof payload.text === 'string') {
      fullText += payload.text;
      params.onDelta(payload.text);
    } else if (eventName === 'error') {
      throw new Error(typeof payload.message === 'string' ? payload.message : 'Streaming failed.');
    } else if (eventName === 'done' && params.onDone) {
      params.onDone({
        model: String(payload.model || params.model),
        toolId: String(payload.toolId || params.toolId),
        promptChars: Number(payload.promptChars || params.prompt.length),
        responseChars: Number(payload.responseChars || fullText.length),
      });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sepIdx = buffer.indexOf('\n\n');
    while (sepIdx !== -1) {
      const block = buffer.slice(0, sepIdx).trim();
      buffer = buffer.slice(sepIdx + 2);
      if (block) processBlock(block);
      sepIdx = buffer.indexOf('\n\n');
    }
  }

  if (buffer.trim()) {
    processBlock(buffer.trim());
  }

  return fullText;
}

export async function summarizePdfDocument(
  file: File,
  prompt: string,
  model: GeminiModelId
): Promise<{
  summary: string;
  fileName: string;
  sizeBytes: number;
  model: string;
  responseChars: number;
}> {
  const headers = await getBearerHeader();
  const form = new FormData();
  form.append('file', file);
  form.append('prompt', prompt);
  form.append('model', model);

  const res = await fetch('/api/ai/pdf/summarize', {
    method: 'POST',
    headers,
    body: form,
  });

  const data = (await res.json()) as {
    summary?: string;
    fileName?: string;
    sizeBytes?: number;
    model?: string;
    responseChars?: number;
    error?: string;
  };
  if (!res.ok) {
    throw new Error(data.error || 'PDF analysis failed.');
  }
  return {
    summary: data.summary || '',
    fileName: data.fileName || file.name,
    sizeBytes: data.sizeBytes || file.size,
    model: data.model || model,
    responseChars: data.responseChars || 0,
  };
}

export async function generateStudioImage(
  prompt: string,
  aspectRatio: '1:1' | '4:3' | '3:4' | '16:9' | '9:16'
): Promise<{ imageUrl: string; mimeType: string; model: string }> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/ai/image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ prompt, aspectRatio }),
  });

  const data = (await res.json()) as {
    imageUrl?: string;
    mimeType?: string;
    model?: string;
    error?: string;
    setupSteps?: string[];
  };
  if (!res.ok) {
    const err = new Error(data.error || 'Image generation failed.') as Error & { setupSteps?: string[] };
    err.setupSteps = data.setupSteps;
    throw err;
  }
  return {
    imageUrl: data.imageUrl || '',
    mimeType: data.mimeType || 'image/png',
    model: data.model || '',
  };
}

export interface AdminOverviewData {
  service: string;
  version: string;
  environment: string;
  firebaseProjectId: string;
  adminBootstrapEmail: string;
  geminiConfigured: boolean;
  imageGenConfigured: boolean;
  imageGenModel: string;
  maxPdfUploadMb: number;
  rateLimit: { windowMs: number; maxRequests: number };
  nodeVersion: string;
  uptimeSeconds: number;
}

export async function fetchAdminOverview(): Promise<AdminOverviewData> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/admin/overview', { headers });
  const data = (await res.json()) as AdminOverviewData & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to load admin overview.');
  }
  return data;
}
