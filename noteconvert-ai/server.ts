import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_BINARY_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_TEXT_CHARS = 120_000;

const NOTE_CATEGORIES = [
  'General',
  'Lecture Notes',
  'Study Guide',
  'Mathematics',
  'Science',
  'Humanities',
  'Meeting Notes',
  'Personal',
] as const;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    const err = new Error('GEMINI_API_KEY is not configured on the server.');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeMimeType(mime: string): string {
  const lower = mime.trim().toLowerCase();
  if (lower === 'image/jpg') return 'image/jpeg';
  return lower;
}

function extractGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const explicitStatus =
    typeof err === 'object' && err !== null && 'statusCode' in err && typeof err.statusCode === 'number'
      ? err.statusCode
      : typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
        ? err.status
        : 500;

  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 503,
      message: 'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || explicitStatus === 400 && raw.toLowerCase().includes('api key')) {
    return {
      status: 400,
      message: 'The configured Gemini API key appears invalid. Please check it in Settings > Secrets.',
    };
  }
  if (raw.includes('PERMISSION_DENIED') || explicitStatus === 403) {
    return {
      status: 403,
      message: 'Permission denied by the Gemini API. Please check your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || explicitStatus === 429) {
    return {
      status: 429,
      message: 'Rate limit or quota reached for the Gemini API. Please wait briefly or check your key quota.',
    };
  }
  return {
    status: explicitStatus >= 400 && explicitStatus < 600 ? explicitStatus : 500,
    message: raw.length > 260 ? 'The AI service encountered an unexpected error while processing your request.' : raw,
  };
}

function parseJsonObject<T>(text: string | undefined): T {
  const trimmed = (text ?? '').trim();
  if (!trimmed) {
    throw new Error('The AI service returned an empty response.');
  }
  const cleaned = trimmed.replace(/^```json\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(cleaned) as T;
}

function validateTextInput(raw: unknown): string {
  if (typeof raw !== 'string') {
    const err = new Error('Text content is required.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  const trimmed = raw.trim();
  if (!trimmed) {
    const err = new Error('Please add or extract some note text first.');
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  if (trimmed.length > MAX_TEXT_CHARS) {
    const err = new Error(`Note text exceeds the ${MAX_TEXT_CHARS.toLocaleString()} character limit.`);
    (err as Error & { statusCode?: number }).statusCode = 400;
    throw err;
  }
  return trimmed;
}

function validateOriginIfPresent(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (!origin) {
    next();
    return;
  }
  try {
    const originHost = new URL(origin).host;
    const expectedHost = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.headers.host;
    if (expectedHost && originHost === expectedHost) {
      next();
      return;
    }
    res.status(403).json({ error: 'Cross-origin API requests are not permitted.' });
  } catch {
    res.status(400).json({ error: 'Invalid Origin header.' });
  }
}

async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (err) {
      attempt += 1;
      const msg = err instanceof Error ? err.message : String(err);
      const transient =
        msg.includes('503') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!transient || attempt > maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '24mb' }));

  // Lightweight health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Protect mutating AI API routes against unexpected cross-origin callers
  app.use('/api', (req, res, next) => {
    if (req.method === 'POST') {
      validateOriginIfPresent(req, res, next);
      return;
    }
    next();
  });

  // 1. OCR: Convert handwritten image or PDF into structured clean HTML + plain text
  app.post('/api/ocr', async (req: Request, res: Response) => {
    try {
      const { fileBase64, mimeType, fileName } = req.body ?? {};
      if (typeof fileBase64 !== 'string' || typeof mimeType !== 'string') {
        res.status(400).json({ error: 'Uploaded file data and MIME type are required.' });
        return;
      }

      const cleanMime = normalizeMimeType(mimeType);
      if (!ALLOWED_UPLOAD_MIME_TYPES.has(cleanMime)) {
        res.status(400).json({ error: 'Unsupported file format. Please upload a JPG, JPEG, PNG, or PDF file.' });
        return;
      }

      const strippedBase64 = fileBase64.includes(',') ? fileBase64.split(',')[1] : fileBase64;
      const buffer = Buffer.from(strippedBase64, 'base64');
      if (!buffer.length) {
        res.status(400).json({ error: 'The uploaded file appears empty.' });
        return;
      }
      if (buffer.length > MAX_BINARY_BYTES) {
        res.status(413).json({ error: 'File exceeds the 15 MB limit. Please upload a smaller image or PDF.' });
        return;
      }

      const ai = getGeminiClient();
      const safeName = typeof fileName === 'string' ? fileName.slice(0, 120) : 'handwritten-note';
      const contentBlock =
        cleanMime === 'application/pdf'
          ? { type: 'document' as const, mime_type: 'application/pdf', data: strippedBase64 }
          : { type: 'image' as const, mime_type: cleanMime, data: strippedBase64 };

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: [
            'You are an accurate handwriting OCR engine.',
            'Transcribe every legible word from the uploaded handwritten note image or PDF into faithful, clean English text.',
            'Preserve headings, subheadings, paragraphs, bullet lists, numbered lists, underlined emphasis, and mathematical expressions cleanly.',
            'Do NOT invent content that is not on the page. If a word is truly illegible, mark it as [unclear].',
            'If the uploaded image/PDF contains no readable text or handwriting, return an empty string for contentHtml and a clear message in notes.',
            'Return strict JSON with keys: contentHtml (using only semantic tags: h1, h2, h3, p, ul, ol, li, strong, em, u, br), suggestedTitle (short descriptive title, max 8 words), and suggestedCategory (one of the allowed categories).',
          ].join(' '),
          input: [
            contentBlock,
            {
              type: 'text',
              text: `Transcribe the handwritten notes in "${safeName}". Choose suggestedCategory strictly from: ${NOTE_CATEGORIES.join(', ')}.`,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                contentHtml: {
                  type: 'string',
                  description: 'Clean semantic HTML preserving headings, paragraphs, bullets, numbering, and emphasis.',
                },
                suggestedTitle: {
                  type: 'string',
                  description: 'A concise 3-8 word title summarizing the transcribed note.',
                },
                suggestedCategory: {
                  type: 'string',
                  description: 'One of: General, Lecture Notes, Study Guide, Mathematics, Science, Humanities, Meeting Notes, Personal.',
                },
              },
              required: ['contentHtml', 'suggestedTitle', 'suggestedCategory'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{
        contentHtml?: string;
        suggestedTitle?: string;
        suggestedCategory?: string;
      }>(interaction.output_text);

      const contentHtml = (parsed.contentHtml ?? '').trim();
      if (!contentHtml) {
        res.status(422).json({
          error: 'No readable handwritten text was detected in this file. Try a clearer, well-lit image or PDF.',
        });
        return;
      }

      const category = NOTE_CATEGORIES.includes(parsed.suggestedCategory as (typeof NOTE_CATEGORIES)[number])
        ? parsed.suggestedCategory
        : 'General';

      res.json({
        contentHtml,
        suggestedTitle: (parsed.suggestedTitle ?? '').trim().slice(0, 120) || 'Converted Note',
        suggestedCategory: category,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Proofread: Spelling & grammar correction while preserving formatting
  app.post('/api/ai/proofread', async (req: Request, res: Response) => {
    try {
      const text = validateTextInput(req.body?.contentHtml ?? req.body?.text);
      const ai = getGeminiClient();

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: [
            'You are a careful academic copy editor.',
            'Fix spelling, grammar, OCR typos, and punctuation mistakes in the provided HTML note while preserving its meaning, structure, and HTML formatting tags (h1, h2, h3, p, ul, ol, li, strong, em, u, br).',
            'Do NOT add markdown code fences or extra commentary. Return JSON only.',
          ].join(' '),
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                correctedHtml: { type: 'string' },
                changesSummary: { type: 'string' },
              },
              required: ['correctedHtml', 'changesSummary'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{ correctedHtml?: string; changesSummary?: string }>(interaction.output_text);
      res.json({
        correctedHtml: (parsed.correctedHtml ?? '').trim() || text,
        changesSummary: (parsed.changesSummary ?? '').trim() || 'Checked spelling and grammar.',
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Summarize: Concise paragraph summary
  app.post('/api/ai/summarize', async (req: Request, res: Response) => {
    try {
      const text = validateTextInput(req.body?.text);
      const ai = getGeminiClient();

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction:
            'Summarize the student notes accurately in 3 to 5 clear, direct sentences. Do not invent facts outside the notes.',
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                summary: { type: 'string' },
              },
              required: ['summary'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{ summary?: string }>(interaction.output_text);
      res.json({ summary: (parsed.summary ?? '').trim() });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 4. Key Points: Extract important bullet takeaways
  app.post('/api/ai/keypoints', async (req: Request, res: Response) => {
    try {
      const text = validateTextInput(req.body?.text);
      const ai = getGeminiClient();

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction:
            'Extract the 4 to 10 most important study points from the notes as crisp, standalone sentences. Rely strictly on the source text.',
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                keyPoints: {
                  type: 'array',
                  items: { type: 'string' },
                },
              },
              required: ['keyPoints'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{ keyPoints?: string[] }>(interaction.output_text);
      res.json({
        keyPoints: Array.isArray(parsed.keyPoints)
          ? parsed.keyPoints.filter((p) => typeof p === 'string' && p.trim().length > 0).slice(0, 40)
          : [],
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 5. Q&A Generator: Study questions and answers grounded in the notes
  app.post('/api/ai/qa', async (req: Request, res: Response) => {
    try {
      const text = validateTextInput(req.body?.text);
      const ai = getGeminiClient();

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction:
            'Generate 4 to 6 helpful study questions and concise, accurate answers based strictly on the provided notes.',
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                qaItems: {
                  type: 'array',
                  items: {
                    type: 'object',
                    properties: {
                      question: { type: 'string' },
                      answer: { type: 'string' },
                    },
                    required: ['question', 'answer'],
                  },
                },
              },
              required: ['qaItems'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{ qaItems?: Array<{ question?: string; answer?: string }> }>(
        interaction.output_text,
      );
      const qaItems = Array.isArray(parsed.qaItems)
        ? parsed.qaItems
            .filter((item) => item && typeof item.question === 'string' && typeof item.answer === 'string')
            .map((item) => ({
              question: item.question!.trim().slice(0, 500),
              answer: item.answer!.trim().slice(0, 2000),
            }))
            .filter((item) => item.question.length > 0 && item.answer.length > 0)
            .slice(0, 30)
        : [];
      res.json({ qaItems });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 6. Auto Title & Category suggestion
  app.post('/api/ai/suggest-meta', async (req: Request, res: Response) => {
    try {
      const text = validateTextInput(req.body?.text);
      const ai = getGeminiClient();

      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-helium',
          store: false,
          system_instruction: `Suggest a clear, concise title (3 to 8 words) and pick the single best category strictly from: ${NOTE_CATEGORIES.join(', ')}.`,
          input: text,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                category: { type: 'string' },
              },
              required: ['title', 'category'],
            },
          },
        }),
      );

      const parsed = parseJsonObject<{ title?: string; category?: string }>(interaction.output_text);
      const category = NOTE_CATEGORIES.includes(parsed.category as (typeof NOTE_CATEGORIES)[number])
        ? parsed.category
        : 'General';
      res.json({
        title: (parsed.title ?? '').trim().slice(0, 120) || 'Untitled Note',
        category,
      });
    } catch (err) {
      const { status, message } = extractGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NoteConvert AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
