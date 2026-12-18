import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

interface ExplainRequestBody {
  datasetName?: string;
  cleaningApplied?: boolean;
  summary?: Record<string, unknown>;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
    timeout: 45000,
  },
});

function extractStatusCode(err: unknown): number {
  if (!err || typeof err !== 'object') return 500;
  const record = err as Record<string, unknown>;
  if (typeof record.status === 'number') return record.status;
  if (typeof record.statusCode === 'number') return record.statusCode;
  if (typeof record.code === 'number') return record.code;
  const name = typeof record.name === 'string' ? record.name : '';
  const message = typeof record.message === 'string' ? record.message : '';
  if (name === 'APIConnectionTimeoutError' || message.toLowerCase().includes('timed out')) return 504;
  if (message.includes('API_KEY_INVALID') || message.includes('400')) return 400;
  if (message.includes('PERMISSION_DENIED') || message.includes('403')) return 403;
  if (message.includes('NOT_FOUND') || message.includes('404')) return 404;
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) return 429;
  return 500;
}

async function runWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const status = extractStatusCode(err);
      const retryable = status === 429 || (status >= 500 && status !== 504);
      if (!retryable || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 700 * attempt));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, executionEngine: 'node-express' });
  });

  app.post('/api/explain', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'Gemini API key is not configured in the server environment. Configure GEMINI_API_KEY in Settings > Secrets to generate AI explanations.',
      });
      return;
    }

    const body = (req.body ?? {}) as ExplainRequestBody;
    if (!body.summary || typeof body.summary !== 'object') {
      res.status(400).json({ error: 'Missing summary statistics payload.' });
      return;
    }

    const datasetLabel =
      typeof body.datasetName === 'string' && body.datasetName.trim()
        ? body.datasetName.trim().slice(0, 120)
        : 'Uploaded dataset';
    const modeLabel = body.cleaningApplied ? 'cleaned dataset' : 'raw dataset';

    const serializedSummary = JSON.stringify(body.summary);
    if (serializedSummary.length > 24000) {
      res.status(400).json({ error: 'Summary payload exceeds allowed size.' });
      return;
    }

    const systemInstruction = [
      'You are a senior data science mentor reviewing an intern project titled "Exploratory Data Analysis on Titanic".',
      'Write clear, concise, beginner-friendly analytical explanations strictly grounded in the exact JSON numbers provided.',
      'Never invent, round inconsistently, or hallucinate any statistics, p-values, passenger names, or percentages not present in the input.',
      'Respond only in valid JSON matching the requested schema. Do not include markdown bullets, asterisks, or emojis inside string values.',
      'Keep executiveSummary to 2-3 sentences, each findingExplanation to 2-3 sentences, and methodologyNote to 2 sentences.',
    ].join(' ');

    const prompt = [
      `Dataset: ${datasetLabel} (${modeLabel}).`,
      'Using strictly the verified aggregate statistics below, produce a natural-language interpretation for the project report.',
      'Mention sample-size caveats if any subgroup has fewer than 30 passengers, and remind readers that exploratory correlations do not prove causation by themselves.',
      '',
      serializedSummary,
    ].join('\n');

    try {
      const interaction = await runWithRetry(() =>
        ai.interactions.create({
          model: 'gemini-4-hydrogen',
          input: prompt,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: {
              type: 'object',
              properties: {
                executiveSummary: {
                  type: 'string',
                  description: 'High-level 2-3 sentence summary of the dataset survival pattern.',
                },
                genderExplanation: {
                  type: 'string',
                  description: 'Plain-language explanation of the survival gap by gender.',
                },
                classExplanation: {
                  type: 'string',
                  description: 'Plain-language explanation of the survival pattern by passenger class.',
                },
                ageExplanation: {
                  type: 'string',
                  description: 'Plain-language explanation of the survival pattern by age group.',
                },
                methodologyNote: {
                  type: 'string',
                  description: 'Short note on data limitations, sample sizes, and correlation vs causation.',
                },
              },
              required: [
                'executiveSummary',
                'genderExplanation',
                'classExplanation',
                'ageExplanation',
                'methodologyNote',
              ],
            },
          },
        }),
      );

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
        return;
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      res.json({
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
        narrative: {
          executiveSummary: String(parsed.executiveSummary ?? ''),
          genderExplanation: String(parsed.genderExplanation ?? ''),
          classExplanation: String(parsed.classExplanation ?? ''),
          ageExplanation: String(parsed.ageExplanation ?? ''),
          methodologyNote: String(parsed.methodologyNote ?? ''),
        },
      });
    } catch (err) {
      const status = extractStatusCode(err);
      const rawMessage = err instanceof Error ? err.message : 'Unexpected Gemini API error.';
      let userMessage = 'Unable to generate explanation right now. Please try again.';
      if (status === 400 || status === 403) {
        userMessage =
          'The configured Gemini API key was rejected or lacks permission. Please verify it in Settings > Secrets.';
      } else if (status === 429) {
        userMessage =
          'Gemini API rate limit or quota was reached. Please wait a moment and try again, or check your quota in Settings > Secrets.';
      } else if (status === 404) {
        userMessage = 'The requested Gemini model endpoint was not found.';
      } else if (status === 504) {
        userMessage = 'The Gemini API request timed out. Please try again in a moment.';
      }
      console.error('[/api/explain] error:', rawMessage);
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: userMessage });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
