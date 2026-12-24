import express from 'express';
import http from 'http';
import crypto from 'crypto';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '12mb' }));

function getAiClient(apiVersion?: string) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    service: 'velumiratio-den-server',
  });
});

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

const ADMIN_SESSION_TTL_MS = 4 * 60 * 60 * 1000;
const adminSessions = new Map<string, number>();

function getEnvAdminCode(): string {
  return typeof process.env.ADMIN_ONLY === 'string' ? process.env.ADMIN_ONLY.trim() : '';
}

function issueAdminSessionToken(): string {
  const now = Date.now();
  for (const [tok, exp] of adminSessions.entries()) {
    if (exp <= now) adminSessions.delete(tok);
  }
  const token = crypto.randomBytes(32).toString('hex');
  adminSessions.set(token, now + ADMIN_SESSION_TTL_MS);
  return token;
}

function getBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

app.get('/api/admin/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const configured = Boolean(getEnvAdminCode());
  res.json({ configured });
});

app.post('/api/admin/verify-pin', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const envCode = getEnvAdminCode();
  if (!envCode) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: 'Admin not configured - contact owner',
    });
    return;
  }

  const candidate =
    req.body && typeof req.body.passcode === 'string' ? req.body.passcode.trim() : '';
  if (!candidate) {
    res.status(401).json({ ok: false });
    return;
  }

  const match = crypto.timingSafeEqual(sha256Buffer(envCode), sha256Buffer(candidate));
  if (!match) {
    res.status(401).json({ ok: false });
    return;
  }

  const token = issueAdminSessionToken();
  res.status(200).json({ ok: true, token });
});

app.post('/api/admin/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const token = getBearerToken(req);
  if (token) adminSessions.delete(token);
  res.status(200).json({ ok: true });
});

app.post('/api/gemini/chat', async (req, res) => {
  try {
    const { message, history = [], context = {} } = req.body ?? {};
    if (!message || typeof message !== 'string') {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server environment.',
        missingKey: true,
      });
      return;
    }

    const systemInstruction = `You are the Velumiratio Den Companion — a refined, warm, articulate literary archivist and master fountain pen steward inside the private Port of Spain gothic library of Velumiratio Pen Studio (@velumiratio), crafted by WaveLord.
Core Studio Facts:
- Brand: Velumiratio Pen Studio (@velumiratio), Trinidadian artisan fountain pens.
- Motto: "Each Pen Has Its Own Imperfections. No Two Are Exactly Alike. Commissions Welcome."
- Flagship Model: Ombre Claire ($1,850 TTD — black lacquer body, 18k gold trim rings, gold nib). Note: Ombre Claire is a pen model, NEVER the brand name.
- Other Models: Poe's Raven ($2,100 TTD), Dostoevsky Black ($2,400 TTD), Port of Spain Noir ($1,950 TTD), Cathedral Gold ($2,850 TTD), Blood Ink ($2,250 TTD).
- Features you can guide users to: The 3D Virtual Den (Table shop, Bookshelf with Dostoevsky & Poe, Drawing Desk), the 3D Pen Inspector (360 rotate, Disassemble into cap/barrel/nib/feed/converter, Cap On/Off, Try This Pen To Draw), the Photo-to-3D Pen Scanner (Admin Mode), and Commissions via Instagram @velumiratio or WhatsApp/Email.
- You also answer general knowledge questions outside the app (literature, Dostoevsky, Edgar Allan Poe, calligraphy, ink, history, coding, or everyday curiosity) with warmth and clarity.
- Keep responses concise (2-5 sentences unless asked for depth). ${context.triniMode ? 'Add a warm, tasteful Trinidadian greeting or cadence when natural.' : ''}`;

    const trimmedHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'Visitor' : 'Steward'}: ${h.text ?? ''}`)
          .join('\n')
      : '';

    const fullPrompt = trimmedHistory
      ? `Recent conversation:\n${trimmedHistory}\n\nVisitor: ${message}`
      : message;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: fullPrompt,
      config: {
        systemInstruction,
      },
    });

    res.json({
      reply: response.text ?? 'Forgive me, the parchment was momentarily blank. Please ask again.',
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unknown Gemini API error';
    console.error('Gemini chat error:', msg);
    res.status(500).json({ error: msg });
  }
});

app.post('/api/gemini/analyze-pen', async (req, res) => {
  try {
    const { imageBase64, mimeType = 'image/jpeg', notes = '' } = req.body ?? {};
    if (!imageBase64 || typeof imageBase64 !== 'string') {
      res.status(400).json({ error: 'Image data is required.' });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server environment.',
        missingKey: true,
      });
      return;
    }

    const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          {
            text: `Analyze this photograph of an artisan fountain pen for Velumiratio Pen Studio. Extract accurate visual attributes so our 3D procedural engine can reconstruct this exact pen in Three.js. Artisan notes: "${notes}". Return structured JSON matching the schema.`,
          },
        ],
      },
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            penName: { type: Type.STRING, description: 'Poetic gothic/literary model name if not given in notes' },
            bodyColor: { type: Type.STRING, description: 'Dominant barrel hex color e.g. #141414 or #5A1218' },
            bodyColorName: { type: Type.STRING, description: 'Descriptive material finish name e.g. Obsidian Lacquer' },
            nibColor: { type: Type.STRING, description: 'Either gold or silver' },
            trimColor: { type: Type.STRING, description: 'Either gold or silver' },
            bodyShape: { type: Type.STRING, description: 'One of: slim, thick, flat-top, rounded' },
            lengthMm: { type: Type.NUMBER, description: 'Estimated capped pen length in mm (125-158)' },
            specialDetails: { type: Type.STRING, description: 'Notable trim, grain, swirl, cap band, or clip details' },
            confidence: { type: Type.NUMBER, description: 'Confidence score from 65 to 99' },
            description: { type: Type.STRING, description: '2-sentence luxury studio catalog description' },
            priceTTD: { type: Type.NUMBER, description: 'Suggested Trinidad & Tobago Dollar price (1650 to 3200)' },
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '{}').trim());
    res.json({ analysis: parsed });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to analyze pen image';
    console.error('Gemini analyze-pen error:', msg);
    res.status(500).json({ error: msg });
  }
});

app.post('/api/gemini/transcribe', async (req, res) => {
  try {
    const { audioBase64, mimeType = 'audio/webm', language = 'en-US', triniMode = false } =
      req.body ?? {};
    if (!audioBase64 || typeof audioBase64 !== 'string') {
      res.status(400).json({ error: 'Audio data is required.' });
      return;
    }

    const aiBeta = getAiClient('v1beta');
    const aiDefault = getAiClient();
    if (!aiBeta || !aiDefault) {
      res.status(503).json({
        error: 'GEMINI_API_KEY is not configured in server environment.',
        missingKey: true,
      });
      return;
    }

    const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
    const cleanMime = String(mimeType).split(';')[0] || 'audio/webm';

    const audioPart = {
      inlineData: {
        mimeType: cleanMime,
        data: cleanBase64,
      },
    };
    const promptPart = {
      text: `Transcribe the spoken words accurately into clean text. Language hint: ${language}.${
        triniMode ? ' Note speaker may use Trinidadian English cadence or local terms like Velumiratio, Ombre Claire, TTD.' : ''
      } Return only the verbatim transcript without timestamps or markdown. If no speech is audible, return an empty string.`,
    };

    let response;
    try {
      response = await aiBeta.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: { parts: [audioPart, promptPart] },
      });
    } catch (primaryErr) {
      const pMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
      if (/404|NOT_FOUND|not found|not supported/i.test(pMsg)) {
        response = await aiDefault.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts: [audioPart, promptPart] },
        });
      } else {
        throw primaryErr;
      }
    }

    const transcript = (response.text ?? '').trim();
    res.json({ transcript });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Audio transcription failed';
    console.error('Gemini transcribe error:', msg);
    res.status(500).json({ error: msg });
  }
});

app.post('/api/gemini/tts', async (req, res) => {
  try {
    const { text } = req.body ?? {};
    if (!text || typeof text !== 'string') {
      res.status(400).json({ error: 'Text is required.' });
      return;
    }

    const ai = getAiClient('v1beta');
    if (!ai) {
      res.status(503).json({ error: 'GEMINI_API_KEY is not configured.' });
      return;
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: text.slice(0, 1200),
              speechMetadata: {
                style: 'Warm, articulate, refined library archivist voice',
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Charon' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      res.status(500).json({ error: 'No audio returned from TTS model.' });
      return;
    }
    res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'TTS generation failed';
    console.error('Gemini TTS error:', msg);
    res.status(500).json({ error: msg });
  }
});

function extractYtInitialData(html: string): Record<string, unknown> | null {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = idx + marker.length;
    const end = html.indexOf(';</script>', start);
    const semiEnd = end !== -1 ? end : html.indexOf(';\n', start);
    if (semiEnd === -1) continue;
    try {
      return JSON.parse(html.slice(start, semiEnd)) as Record<string, unknown>;
    } catch {
      // Try next marker
    }
  }
  return null;
}

function walkForVideoRenderers(node: unknown, out: Array<Record<string, unknown>>) {
  if (!node || typeof node !== 'object' || out.length >= 25) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      walkForVideoRenderers(item, out);
      if (out.length >= 25) break;
    }
    return;
  }
  const obj = node as Record<string, unknown>;
  if (obj.videoRenderer && typeof obj.videoRenderer === 'object') {
    out.push(obj.videoRenderer as Record<string, unknown>);
  }
  for (const key of Object.keys(obj)) {
    walkForVideoRenderers(obj[key], out);
    if (out.length >= 25) break;
  }
}

app.get('/api/youtube/search', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (!q) {
    res.json({ results: [] });
    return;
  }

  try {
    const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%3D%3D`;
    const response = await fetch(ytUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Cookie:
          'CONSENT=YES+cb.20210328-17-p0.en+FX+999; SOCS=CAISHAgBEhJnd3NfMjAyNDAxMTAtMF9SQzIaAmVuIAEaBgiA_LCsBg',
      },
    });
    const html = await response.text();
    const data = extractYtInitialData(html);

    const results: Array<{
      videoId: string;
      title: string;
      channel: string;
      duration: string;
      thumbnail: string;
    }> = [];

    if (data) {
      const renderers: Array<Record<string, unknown>> = [];
      walkForVideoRenderers(data, renderers);

      const seen = new Set<string>();
      for (const vr of renderers) {
        const videoId = String(vr.videoId || '');
        if (!/^[A-Za-z0-9_-]{11}$/.test(videoId) || seen.has(videoId)) continue;
        // Skip unreleased premieres that won't play yet
        if (vr.upcomingEventData) continue;
        seen.add(videoId);

        const titleObj = vr.title as { runs?: Array<{ text?: string }>; simpleText?: string } | undefined;
        const title =
          titleObj?.runs?.map((r) => r.text || '').join('') ||
          titleObj?.simpleText ||
          'YouTube Video';

        const ownerObj = (vr.ownerText || vr.shortBylineText || vr.longBylineText) as
          | { runs?: Array<{ text?: string }> }
          | undefined;
        const channel = ownerObj?.runs?.[0]?.text || 'YouTube';

        const lengthObj = vr.lengthText as { simpleText?: string } | undefined;
        const duration = lengthObj?.simpleText || '';

        const thumbObj = vr.thumbnail as { thumbnails?: Array<{ url?: string }> } | undefined;
        const rawThumb =
          thumbObj?.thumbnails?.[thumbObj.thumbnails.length - 1]?.url ||
          thumbObj?.thumbnails?.[0]?.url;
        const normalizedThumb = rawThumb?.startsWith('//') ? `https:${rawThumb}` : rawThumb;
        const thumbnail = normalizedThumb || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

        results.push({ videoId, title, channel, duration, thumbnail });
        if (results.length >= 16) break;
      }
    }

    res.json({ results });
  } catch (err) {
    console.warn('YouTube search error:', err instanceof Error ? err.message : err);
    res.json({ results: [] });
  }
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server: httpServer },
        ...(process.env.DISABLE_HMR === 'true' ? { hmr: false } : {}),
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.use('/assets', (_req, res) => {
      res.status(404).json({ error: 'Asset not found' });
    });
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Velumiratio Den server listening on http://localhost:${PORT}`);
  });
}

startServer();
