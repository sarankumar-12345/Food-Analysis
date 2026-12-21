import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import type { Request, Response } from 'express';

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '15mb' }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const FOOD_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    isFood: {
      type: 'boolean',
      description: 'True if the image clearly contains edible food or drink, false otherwise.',
    },
    foodName: {
      type: 'string',
      description: 'Concise, clear name of the primary dish or meal.',
    },
    mealCategory: {
      type: 'string',
      enum: ['Breakfast', 'Lunch', 'Dinner', 'Snack', 'Beverage', 'Other'],
    },
    confidencePercent: {
      type: 'integer',
      description: 'Estimated visual recognition confidence from 0 to 100.',
    },
    confidenceLabel: {
      type: 'string',
      enum: ['High', 'Moderate', 'Low'],
    },
    confidenceNote: {
      type: 'string',
      description: 'Brief explanation of visual cues or ambiguity affecting confidence.',
    },
    estimatedPortion: {
      type: 'string',
      description: 'Estimated serving size (e.g., "1 medium bowl (~360 g)" or user-confirmed portion).',
    },
    needsPortionClarification: {
      type: 'boolean',
      description: 'True when bowl depth, oil/dressing, plate size, or hidden ingredients make visual estimation meaningfully uncertain.',
    },
    portionPrompt: {
      type: 'string',
      description: 'Helpful question asking the user for serving size, weight, or hidden ingredients if uncertain.',
    },
    estimateRangeNote: {
      type: 'string',
      description: 'Clear reminder of expected calorie uncertainty range (e.g., "Typical visual estimate variance: ±90 kcal depending on dressing and oil.").',
    },
    nutrition: {
      type: 'object',
      properties: {
        calories: { type: 'number', description: 'Estimated calories in kcal.' },
        protein: { type: 'number', description: 'Estimated protein in grams.' },
        carbs: { type: 'number', description: 'Estimated total carbohydrates in grams.' },
        fat: { type: 'number', description: 'Estimated total fat in grams.' },
        fiber: { type: 'number', description: 'Estimated dietary fiber in grams.' },
        sugar: { type: 'number', description: 'Estimated total sugars in grams.' },
      },
      required: ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar'],
    },
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          estimatedAmount: { type: 'string' },
        },
        required: ['name', 'estimatedAmount'],
      },
    },
    healthInsights: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          detail: { type: 'string' },
          tone: { type: 'string', enum: ['positive', 'caution', 'neutral'] },
        },
        required: ['title', 'detail', 'tone'],
      },
    },
    healthierAlternatives: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          reason: { type: 'string' },
          estimatedCalorieDiff: { type: 'string' },
        },
        required: ['name', 'reason', 'estimatedCalorieDiff'],
      },
    },
    nonFoodMessage: {
      type: 'string',
      description: 'If isFood is false, briefly describe what was seen and ask for a food photo.',
    },
  },
  required: [
    'isFood',
    'foodName',
    'mealCategory',
    'confidencePercent',
    'confidenceLabel',
    'confidenceNote',
    'estimatedPortion',
    'needsPortionClarification',
    'portionPrompt',
    'estimateRangeNote',
    'nutrition',
    'ingredients',
    'healthInsights',
    'healthierAlternatives',
  ],
};

function formatGeminiError(error: unknown): { status: number; message: string } {
  const errObj = error as { status?: number; message?: string; code?: string };
  const rawMessage = errObj?.message || 'Unexpected AI service error.';
  const status = typeof errObj?.status === 'number' ? errObj.status : 500;

  if (
    status === 403 ||
    rawMessage.includes('PERMISSION_DENIED') ||
    rawMessage.includes('API_KEY_INVALID') ||
    rawMessage.includes('API key')
  ) {
    return {
      status: 403,
      message: 'Please check that your Gemini API key is configured in Settings > Secrets.',
    };
  }
  if (status === 429 || rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('quota')) {
    return {
      status: 429,
      message: 'AI quota reached for now. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: rawMessage,
  };
}

app.post('/api/analyze-food', async (req: Request, res: Response) => {
  const { imageBase64, mimeType, portionSize, mealContext } = req.body as {
    imageBase64?: string;
    mimeType?: string;
    portionSize?: string;
    mealContext?: string;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  if (!imageBase64 || typeof imageBase64 !== 'string') {
    res.status(400).json({ error: 'Please upload a valid food image before analyzing.' });
    return;
  }

  const normalizedMime = typeof mimeType === 'string' && ALLOWED_IMAGE_TYPES.has(mimeType.toLowerCase())
    ? mimeType.toLowerCase() === 'image/jpg'
      ? 'image/jpeg'
      : mimeType.toLowerCase()
    : 'image/jpeg';

  // Strip optional data URL prefix safely
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
  if (!cleanBase64 || cleanBase64.length > 12_000_000) {
    res.status(400).json({ error: 'Image file is empty or exceeds the maximum allowed size.' });
    return;
  }

  const userDetails: string[] = [
    'Analyze this image and return a structured nutritional estimate.',
  ];
  if (portionSize && portionSize.trim()) {
    userDetails.push(`User-specified portion size / quantity: "${portionSize.trim()}". Calibrate all nutrition values strictly to this portion.`);
  } else {
    userDetails.push('No portion size was provided by the user. Infer a typical visual serving size, and set needsPortionClarification to true whenever bowl depth, hidden cooking oils, dressings, or exact weight cannot be reliably determined from the photo.');
  }
  if (mealContext && mealContext.trim()) {
    userDetails.push(`Additional user context (preparation, dressing, ingredients): "${mealContext.trim()}".`);
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a careful nutrition analysis assistant. Identify foods accurately from photographs using conservative, realistic nutritional estimates grounded in typical food composition data. Clearly express uncertainty when visual depth, oils, sauces, or portion weight are ambiguous. Never claim image-based values are verified lab or medical measurements. Provide 3 to 5 concise healthInsights (balanced mix of positive strengths and practical cautions where relevant), 3 practical healthierAlternatives with realistic calorie differences, and list all likely visible ingredients with estimated amounts. If the image does not show food or drink, set isFood to false, set all nutrition values to 0, and write a helpful nonFoodMessage.',
      input: [
        {
          type: 'image',
          mime_type: normalizedMime,
          data: cleanBase64,
        },
        {
          type: 'text',
          text: userDetails.join(' '),
        },
      ],
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: FOOD_ANALYSIS_SCHEMA,
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'The model did not return a structured food analysis. Please try another photo.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({ analysis: parsed });
  } catch (error) {
    const formatted = formatGeminiError(error);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/chat', async (req: Request, res: Response) => {
  const { messages, mealContext } = req.body as {
    messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
    mealContext?: {
      foodName: string;
      estimatedPortion: string;
      calories: number;
      protein: number;
      carbs: number;
      fat: number;
      fiber: number;
      sugar: number;
      ingredients: string[];
    } | null;
  };

  if (!process.env.GEMINI_API_KEY) {
    res.status(503).json({
      error: 'Gemini API key is not configured. Please check Settings > Secrets.',
    });
    return;
  }

  if (!Array.isArray(messages) || messages.length === 0) {
    res.status(400).json({ error: 'Please enter a nutrition question.' });
    return;
  }

  const recentMessages = messages
    .slice(-12)
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0);

  if (recentMessages.length === 0) {
    res.status(400).json({ error: 'Please enter a nutrition question.' });
    return;
  }

  const contextBlock = mealContext
    ? `\n\nCurrently selected meal analysis context (AI estimate, not lab-verified):\n- Food: ${mealContext.foodName}\n- Estimated Portion: ${mealContext.estimatedPortion}\n- Estimated Nutrition: ${mealContext.calories} kcal, ${mealContext.protein}g protein, ${mealContext.carbs}g carbs, ${mealContext.fat}g fat, ${mealContext.fiber}g fiber, ${mealContext.sugar}g sugar\n- Likely Ingredients: ${mealContext.ingredients.join(', ')}`
    : '';

  const conversationTranscript = recentMessages
    .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.text.trim()}`)
    .join('\n\n');

  const prompt = `${conversationTranscript}\n\nProvide a clear, practical, evidence-informed answer to the user's latest message.`;

  try {
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const stream = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        `You are NutriLens Assistant, a calm, practical, evidence-based nutrition guide. Answer questions about food composition, balanced meals, cooking swaps, fiber, protein, hydration, and healthy eating habits. Keep responses well-structured, concise (usually 2–4 short paragraphs or a brief bullet list), and easy to scan. Clearly note that image-based or general nutrition figures are estimates rather than medical advice, and recommend consulting a registered dietitian or physician for clinical conditions, allergies, or personalized prescriptions.${contextBlock}`,
      input: prompt,
      stream: true,
      store: false,
    });

    for await (const event of stream) {
      if (event.event_type === 'step.delta' && event.delta.type === 'text' && event.delta.text) {
        res.write(`data: ${JSON.stringify({ delta: event.delta.text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (error) {
    const formatted = formatGeminiError(error);
    if (!res.headersSent) {
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }
    res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
    res.end();
  }
});

async function startServer() {
  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NutriLens server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
