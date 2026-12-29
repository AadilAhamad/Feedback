import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_CATEGORIES = [
  'academics',
  'infrastructure',
  'faculty',
  'canteen',
  'transport',
  'other',
] as const;

const ALLOWED_SENTIMENTS = ['positive', 'negative', 'neutral'] as const;
const ALLOWED_PRIORITIES = ['normal', 'high', 'emergency'] as const;

interface AnalysisPayload {
  sentiment: (typeof ALLOWED_SENTIMENTS)[number];
  category: (typeof ALLOWED_CATEGORIES)[number];
  priority: (typeof ALLOWED_PRIORITIES)[number];
  priorityReason: string;
  detectedLanguage: string;
  englishSummary: string;
}

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ANALYSIS_SYSTEM_INSTRUCTION = [
  'You are an objective feedback triage engine for an anonymous campus/organization feedback board.',
  'The user may write in English, Hindi, Telugu, Tamil, Kannada, Spanish, French, or any other language (including Romanized Hindi/Telugu/etc.).',
  'Analyze the feedback accurately and return strictly valid JSON matching the requested schema:',
  '- sentiment: "positive", "negative", or "neutral".',
  '- category: one of "academics", "infrastructure", "faculty", "canteen", "transport", "other".',
  '  * academics: exams, syllabus, classes, grades, assignments, labs, curriculum, library books.',
  '  * infrastructure: Wi-Fi, buildings, classrooms, toilets, AC/fans, water supply, electricity, hostels, cleanliness.',
  '  * faculty: professors, teachers, lecturers, teaching quality, behavior, mentoring, staff support.',
  '  * canteen: food quality, hygiene, cafeteria prices, mess, drinking water, menu.',
  '  * transport: college bus, shuttle, parking, traffic, route timings, driver safety.',
  '  * other: anything outside those five categories.',
  '- priority: "emergency", "high", or "normal".',
  '  * emergency: immediate safety hazard, physical danger, fire, exposed electrical wire, medical emergency, violence, ragging, harassment, self-harm, assault, threat, or severe food poisoning.',
  '  * high: serious recurring disruption affecting many people, broken critical facility (no water, power outage, unsafe bus driving, severe hygiene issue), or major exam/fairness grievance.',
  '  * normal: routine suggestions, praise, minor bugs, general questions, or standard complaints.',
  '- priorityReason: short plain-English explanation (max 180 chars). Return "" for normal priority.',
  '- detectedLanguage: human-readable language name (e.g. "English", "Hindi", "Telugu", "Tamil", etc.).',
  '- englishSummary: If the message is already in English, return "". If it is in another language (or mixed), provide a faithful, concise English translation/summary (max 450 chars) preserving the meaning.',
].join('\n');

const app = express();
app.use(express.json({ limit: '64kb' }));

app.post('/api/analyze-feedback', async (req: Request, res: Response) => {
  const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  const selectedLanguage =
    typeof req.body?.language === 'string' ? req.body.language.trim().slice(0, 40) : 'Auto-detect';

  if (rawMessage.length === 0) {
    res.status(400).json({ error: 'Feedback message cannot be empty.' });
    return;
  }

  if (rawMessage.length > 1000) {
    res.status(400).json({ error: 'Feedback message must be 1,000 characters or fewer.' });
    return;
  }

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'AI analysis service is unavailable because the API key is not configured.',
    });
    return;
  }

  try {
    const prompt = [
      `Language hint: ${selectedLanguage}`,
      `Feedback message:\n"""\n${rawMessage}\n"""`,
    ].join('\n\n');

    const timeoutMs = 20000;
    const interactionPromise = ai.interactions.create({
      model: 'gemini-3.5-flash-lite',
      input: prompt,
      system_instruction: ANALYSIS_SYSTEM_INSTRUCTION,
      generation_config: { thinking_level: 'minimal' },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            sentiment: {
              type: 'string',
              enum: ['positive', 'negative', 'neutral'],
            },
            category: {
              type: 'string',
              enum: ['academics', 'infrastructure', 'faculty', 'canteen', 'transport', 'other'],
            },
            priority: {
              type: 'string',
              enum: ['normal', 'high', 'emergency'],
            },
            priorityReason: {
              type: 'string',
              description: 'Brief English reason for high or emergency priority, or empty string.',
            },
            detectedLanguage: {
              type: 'string',
              description: 'Detected language name such as English, Hindi, or Telugu.',
            },
            englishSummary: {
              type: 'string',
              description:
                'Faithful English translation/summary if non-English, or empty string if English.',
            },
          },
          required: [
            'sentiment',
            'category',
            'priority',
            'priorityReason',
            'detectedLanguage',
            'englishSummary',
          ],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('AI_TIMEOUT')), timeoutMs);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]);

    const jsonText = interaction.output_text?.trim();
    if (!jsonText) {
      res.status(502).json({ error: 'AI analysis returned an empty response.' });
      return;
    }

    const parsed = JSON.parse(jsonText) as Partial<AnalysisPayload>;

    const sentiment = ALLOWED_SENTIMENTS.includes(
      parsed.sentiment as (typeof ALLOWED_SENTIMENTS)[number]
    )
      ? (parsed.sentiment as AnalysisPayload['sentiment'])
      : 'neutral';

    const category = ALLOWED_CATEGORIES.includes(
      parsed.category as (typeof ALLOWED_CATEGORIES)[number]
    )
      ? (parsed.category as AnalysisPayload['category'])
      : 'other';

    const priority = ALLOWED_PRIORITIES.includes(
      parsed.priority as (typeof ALLOWED_PRIORITIES)[number]
    )
      ? (parsed.priority as AnalysisPayload['priority'])
      : 'normal';

    const result: AnalysisPayload = {
      sentiment,
      category,
      priority,
      priorityReason:
        typeof parsed.priorityReason === 'string' ? parsed.priorityReason.trim().slice(0, 200) : '',
      detectedLanguage:
        typeof parsed.detectedLanguage === 'string' && parsed.detectedLanguage.trim().length > 0
          ? parsed.detectedLanguage.trim().slice(0, 40)
          : selectedLanguage === 'Auto-detect'
            ? 'English'
            : selectedLanguage,
      englishSummary:
        typeof parsed.englishSummary === 'string' ? parsed.englishSummary.trim().slice(0, 500) : '',
    };

    res.json(result);
  } catch (error) {
    console.error('Gemini analysis failed:', error);
    const message = error instanceof Error ? error.message : 'Unknown analysis error';
    const isQuota = message.includes('429') || message.includes('RESOURCE_EXHAUSTED');
    const isTimeout = message === 'AI_TIMEOUT';
    res.status(isTimeout ? 504 : isQuota ? 429 : 502).json({
      error: isTimeout
        ? 'AI analysis took too long. Please try submitting again.'
        : isQuota
          ? 'AI analysis quota exceeded. Please try again shortly.'
          : 'Unable to analyze feedback with AI right now. Please try again.',
    });
  }
});

async function startServer(): Promise<void> {
  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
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
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

void startServer();
