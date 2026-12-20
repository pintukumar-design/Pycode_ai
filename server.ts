import 'dotenv/config';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { APP_BRAND, DEFAULT_TOOLS, MODEL_OPTIONS } from './src/lib/toolsCatalog';
import type { GeminiModelId } from './src/lib/types';
import { ADMIN_BOOTSTRAP_EMAIL, FIREBASE_PROJECT_ID, requireAdmin, requireAuth } from './src/server/auth';
import {
  ALLOWED_MODELS,
  generateImageViaOpenRouter,
  generateImageViaPollinations,
  getGeminiClient,
  getImageGenModel,
  getImageGenProvider,
  isGeminiConfigured,
  isGeminiImageConfigured,
  isImageGenConfigured,
  isOpenRouterImageConfigured,
  mapGeminiError,
} from './src/server/gemini';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const RATE_LIMIT_WINDOW_MS = Math.max(10_000, Number(process.env.RATE_LIMIT_WINDOW_MS || 60_000));
const RATE_LIMIT_MAX = Math.max(5, Number(process.env.RATE_LIMIT_MAX_REQUESTS || 30));
const MAX_PDF_UPLOAD_MB = Math.min(20, Math.max(1, Number(process.env.MAX_PDF_UPLOAD_MB || 8)));
const MAX_PDF_BYTES = MAX_PDF_UPLOAD_MB * 1024 * 1024;

// Strict schemas
const chatStreamSchema = z.object({
  toolId: z.string().min(1).max(64).regex(/^[a-zA-Z0-9_-]+$/),
  model: z.string().min(1).max(64).optional(),
  prompt: z.string().trim().min(1).max(16_000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().min(1).max(16_000),
      })
    )
    .max(20)
    .optional(),
});

const imageGenSchema = z.object({
  prompt: z.string().trim().min(3).max(2_000),
  aspectRatio: z.enum(['1:1', '4:3', '3:4', '16:9', '9:16']).default('1:1'),
});

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_PDF_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (file.mimetype !== 'application/pdf' || ext !== '.pdf') {
      cb(new Error('Only valid PDF documents (.pdf) are supported.'));
      return;
    }
    cb(null, true);
  },
});

function buildSystemInstruction(toolId: string): string {
  const tool = DEFAULT_TOOLS.find((t) => t.id === toolId) || DEFAULT_TOOLS[0];
  return tool.systemInstruction;
}

function resolveModel(requested?: string, fallbackToolId?: string): GeminiModelId {
  if (requested && ALLOWED_MODELS.has(requested)) {
    return requested as GeminiModelId;
  }
  const tool = DEFAULT_TOOLS.find((t) => t.id === fallbackToolId);
  return tool?.defaultModel || 'gemini-helium';
}

function hasPdfMagicBytes(buf: Buffer): boolean {
  if (buf.length < 5) return false;
  return buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers tuned to allow AI Studio preview iframe embedding
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginEmbedderPolicy: false,
      frameguard: false,
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // General API rate limiter
  const apiLimiter = rateLimit({
    windowMs: RATE_LIMIT_WINDOW_MS,
    max: RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Too many requests. Please wait a moment before trying again.',
      code: 'RATE_LIMITED',
    },
  });

  // Stricter limiter for expensive multimodal routes
  const heavyLimiter = rateLimit({
    windowMs: 60_000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      error: 'Request limit reached for document/image processing. Please wait a minute.',
      code: 'RATE_LIMITED',
    },
  });

  app.use('/api', apiLimiter);

  // ------------------------------------------------------------------
  // Public Health & Non-Sensitive Capability Discovery
  // ------------------------------------------------------------------
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: APP_BRAND.name,
      version: APP_BRAND.version,
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/capabilities', (_req, res) => {
    res.json({
      geminiConfigured: isGeminiConfigured(),
      imageGenConfigured: isImageGenConfigured(),
      imageGenProvider: getImageGenProvider(),
      imageGenModel: getImageGenModel(),
      maxPdfUploadMb: MAX_PDF_UPLOAD_MB,
      rateLimitMax: RATE_LIMIT_MAX,
      rateLimitWindowMs: RATE_LIMIT_WINDOW_MS,
      models: MODEL_OPTIONS.map((m) => ({
        id: m.id,
        label: m.label,
        description: m.description,
        tier: m.tier,
      })),
      appVersion: APP_BRAND.version,
    });
  });

  // ------------------------------------------------------------------
  // Streaming AI Chat & Assistant Tools (SSE)
  // ------------------------------------------------------------------
  app.post('/api/ai/chat/stream', requireAuth, async (req, res) => {
    const parsed = chatStreamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request payload. Please enter a message under 16,000 characters.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    const { toolId, prompt, history = [] } = parsed.data;
    const model = resolveModel(parsed.data.model, toolId);
    const systemInstruction = buildSystemInstruction(toolId);

    if (!isGeminiConfigured()) {
      res.status(503).json({
        error: 'Gemini API is not configured on the server yet. Add GEMINI_API_KEY in Settings > Secrets (or your server .env) to enable live responses.',
        code: 'GEMINI_NOT_CONFIGURED',
      });
      return;
    }

    // Configure Server-Sent Events headers
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const writeEvent = (event: string, data: unknown) => {
      if (!res.writableEnded) {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      }
    };

    let clientDisconnected = false;
    req.on('close', () => {
      clientDisconnected = true;
    });

    try {
      const ai = getGeminiClient();

      const input =
        history.length > 0
          ? [
              ...history.map((turn) =>
                turn.role === 'user'
                  ? {
                      type: 'user_input' as const,
                      content: [{ type: 'text' as const, text: turn.content }],
                    }
                  : {
                      type: 'model_output' as const,
                      content: [{ type: 'text' as const, text: turn.content }],
                    }
              ),
              {
                type: 'user_input' as const,
                content: [{ type: 'text' as const, text: prompt }],
              },
            ]
          : prompt;

      writeEvent('meta', { model, toolId });

      const stream = await ai.interactions.create({
        model,
        input,
        system_instruction: systemInstruction,
        stream: true,
        store: false,
      });

      let fullText = '';
      for await (const event of stream) {
        if (clientDisconnected) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta.type === 'text' &&
          event.delta.text
        ) {
          fullText += event.delta.text;
          writeEvent('delta', { text: event.delta.text });
        }
      }

      if (!clientDisconnected) {
        writeEvent('done', {
          model,
          toolId,
          promptChars: prompt.length,
          responseChars: fullText.length,
        });
      }
    } catch (error) {
      const safeErr = mapGeminiError(error);
      console.error('[PYCODE AI] /api/ai/chat/stream error:', safeErr.code, error instanceof Error ? error.message : '');
      writeEvent('error', {
        code: safeErr.code,
        message: safeErr.message,
      });
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // ------------------------------------------------------------------
  // PDF Upload & Summarization (Strict Size + MIME + Magic Bytes)
  // ------------------------------------------------------------------
  app.post('/api/ai/pdf/summarize', requireAuth, heavyLimiter, (req, res) => {
    pdfUpload.single('file')(req, res, async (uploadErr: unknown) => {
      if (uploadErr) {
        const message =
          uploadErr instanceof multer.MulterError && uploadErr.code === 'LIMIT_FILE_SIZE'
            ? `PDF file exceeds the ${MAX_PDF_UPLOAD_MB} MB limit.`
            : uploadErr instanceof Error
              ? uploadErr.message
              : 'Invalid file upload.';
        res.status(400).json({ error: message, code: 'INVALID_PDF' });
        return;
      }

      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'Please select a PDF file to analyze.', code: 'FILE_REQUIRED' });
        return;
      }

      if (!hasPdfMagicBytes(file.buffer)) {
        res.status(400).json({
          error: 'The uploaded file does not appear to be a valid PDF document.',
          code: 'INVALID_PDF_SIGNATURE',
        });
        return;
      }

      const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
      const prompt = rawPrompt.slice(0, 4_000) ||
        'Provide a clear executive summary of this PDF with structured headings, key takeaways, important numbers or dates, and recommended action items.';
      const model = resolveModel(typeof req.body?.model === 'string' ? req.body.model : undefined, 'pdf-summarizer');

      if (!isGeminiConfigured()) {
        res.status(503).json({
          error: 'Gemini API is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to summarize PDFs.',
          code: 'GEMINI_NOT_CONFIGURED',
        });
        return;
      }

      try {
        const ai = getGeminiClient();
        const interaction = await ai.interactions.create({
          model,
          input: [
            {
              type: 'document',
              mime_type: 'application/pdf',
              data: file.buffer.toString('base64'),
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
          system_instruction: buildSystemInstruction('pdf-summarizer'),
          store: false,
        });

        const text = interaction.output_text ?? '';
        res.json({
          summary: text || 'No summary text was returned for this document.',
          fileName: path.basename(file.originalname).replace(/[^\w.\- ]/g, '_').slice(0, 120),
          sizeBytes: file.size,
          model,
          responseChars: text.length,
        });
      } catch (error) {
        const safeErr = mapGeminiError(error);
        console.error('[PYCODE AI] /api/ai/pdf/summarize error:', safeErr.code);
        res.status(safeErr.status).json({ error: safeErr.message, code: safeErr.code });
      }
    });
  });

  // ------------------------------------------------------------------
  // AI Image Generation (Only when explicitly configured)
  // ------------------------------------------------------------------
  app.post('/api/ai/image', requireAuth, heavyLimiter, async (req, res) => {
    const parsed = imageGenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please enter an image description between 3 and 2,000 characters.',
        code: 'VALIDATION_ERROR',
      });
      return;
    }

    if (isOpenRouterImageConfigured()) {
      try {
        const result = await generateImageViaOpenRouter(parsed.data.prompt, parsed.data.aspectRatio);
        res.json(result);
        return;
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'OpenRouter image generation failed.';
        const status = msg.startsWith('OPENROUTER_AUTH_ERROR')
          ? 403
          : msg.startsWith('OPENROUTER_QUOTA_ERROR')
            ? 402
            : 502;
        const cleanMsg = msg.replace(/^OPENROUTER_[A-Z_]+:\s*/, '');
        console.error('[PYCODE AI] /api/ai/image (openrouter) error:', status);
        res.status(status).json({ error: cleanMsg, code: 'OPENROUTER_IMAGE_ERROR' });
        return;
      }
    }

    if (!isGeminiImageConfigured()) {
      try {
        const result = await generateImageViaPollinations(parsed.data.prompt, parsed.data.aspectRatio);
        res.json(result);
        return;
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Free image generation failed.';
        const status = msg.startsWith('POLLINATIONS_RATE_LIMIT') ? 429 : 502;
        const cleanMsg = msg.replace(/^POLLINATIONS_[A-Z_]+:\s*/, '');
        console.error('[PYCODE AI] /api/ai/image (pollinations) error:', status, cleanMsg);
        res.status(status).json({ error: cleanMsg, code: 'FREE_IMAGE_ERROR' });
        return;
      }
    }

    try {
      const ai = getGeminiClient();
      const imageModel = getImageGenModel();
      const interaction = await ai.interactions.create({
        model: imageModel,
        input: parsed.data.prompt,
        response_format: {
          type: 'image',
          aspect_ratio: parsed.data.aspectRatio,
        },
        store: false,
      });

      const img = interaction.output_image;
      if (!img?.data) {
        res.status(502).json({
          error: 'The image service did not return an image for this prompt. Please try rephrasing.',
          code: 'NO_IMAGE_RETURNED',
        });
        return;
      }

      const mimeType = img.mime_type || 'image/png';
      res.json({
        imageUrl: `data:${mimeType};base64,${img.data}`,
        mimeType,
        model: imageModel,
      });
    } catch (error) {
      const safeErr = mapGeminiError(error);
      console.error('[PYCODE AI] /api/ai/image error:', safeErr.code);
      res.status(safeErr.status).json({ error: safeErr.message, code: safeErr.code });
    }
  });

  // ------------------------------------------------------------------
  // Admin-Only Server Overview
  // ------------------------------------------------------------------
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    res.json({
      service: APP_BRAND.name,
      version: APP_BRAND.version,
      environment: isProduction ? 'production' : 'development',
      firebaseProjectId: FIREBASE_PROJECT_ID || 'not-configured',
      adminBootstrapEmail: ADMIN_BOOTSTRAP_EMAIL,
      geminiConfigured: isGeminiConfigured(),
      imageGenConfigured: isImageGenConfigured(),
      imageGenModel: getImageGenModel(),
      maxPdfUploadMb: MAX_PDF_UPLOAD_MB,
      rateLimit: {
        windowMs: RATE_LIMIT_WINDOW_MS,
        maxRequests: RATE_LIMIT_MAX,
      },
      nodeVersion: process.version,
      uptimeSeconds: Math.floor(process.uptime()),
    });
  });

  // Unknown API routes return clean JSON 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  // Mount Vite middleware in dev or serve dist/ in production
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      const wellKnownDir = path.join(distDir, '.well-known');
      if (fs.existsSync(wellKnownDir)) {
        app.use('/.well-known', express.static(wellKnownDir, { maxAge: '1h' }));
      }
      app.use(express.static(distDir, { maxAge: '1h' }));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  // Centralized safe error handler
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[PYCODE AI] Unhandled server error:', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'An unexpected server error occurred.', code: 'INTERNAL_ERROR' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PYCODE AI] Server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'dev'})`);
  });
}

startServer().catch((err) => {
  console.error('[PYCODE AI] Fatal startup error:', err);
  process.exit(1);
});
