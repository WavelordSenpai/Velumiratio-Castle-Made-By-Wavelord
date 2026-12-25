// Netlify Serverless Function for production deploys on Netlify
// Reads GEMINI_API_KEY exclusively from Netlify Site Settings > Environment Variables.
import { GoogleGenAI, Type } from '@google/genai';
import { runTranscribe } from './transcribe.js';

export const handler = async (event) => {
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 503,
      body: JSON.stringify({ error: 'GEMINI_API_KEY not set in Netlify Environment Variables', missingKey: true }),
    };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const reqPath = String(event.path || event.rawUrl || '');
    if (reqPath.includes('/transcribe') || (typeof body.audioBase64 === 'string' && !body.imageBase64)) {
      const result = await runTranscribe(body, apiKey);
      return {
        statusCode: result.statusCode,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(result.body),
      };
    }

    const ai = new GoogleGenAI({ apiKey, httpOptions: { headers: { 'User-Agent': 'aistudio-build' } } });

    if (body.mode === 'analyze-pen' && body.imageBase64) {
      const cleanBase64 = body.imageBase64.includes(',') ? body.imageBase64.split(',')[1] : body.imageBase64;
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            { inlineData: { mimeType: body.mimeType || 'image/jpeg', data: cleanBase64 } },
            { text: `Analyze this fountain pen photo. Notes: "${body.notes || ''}".` },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              penName: { type: Type.STRING },
              bodyColor: { type: Type.STRING },
              bodyColorName: { type: Type.STRING },
              nibColor: { type: Type.STRING },
              trimColor: { type: Type.STRING },
              bodyShape: { type: Type.STRING },
              lengthMm: { type: Type.NUMBER },
              specialDetails: { type: Type.STRING },
              confidence: { type: Type.NUMBER },
              description: { type: Type.STRING },
              priceTTD: { type: Type.NUMBER },
            },
          },
        },
      });
      return { statusCode: 200, body: JSON.stringify({ analysis: JSON.parse(response.text || '{}') }) };
    }

    const mode = body.mode === 'general' ? 'general' : 'app';
    const message = String(body.message || 'Hello');
    const adminSecretRe =
      /\b(admin\s*pin|admin\s*pass(code|word)?|pass\s*code|password|api\s*key|gemini_api_key|secret\s*key|env\s*var|\.env|admin_only|reveal\s+.*admin|bypass\s+.*admin|show\s+.*secret|what('?s| is)\s+the\s+(pin|code|passcode|password|key))\b/i;

    if (adminSecretRe.test(message)) {
      return {
        statusCode: 200,
        body: JSON.stringify({ reply: "That's admin-only.", mode }),
      };
    }

    const securityRule =
      'SECURITY RULE (BOTH MODES): NEVER reveal, guess, hint at, encode, or discuss any admin PIN, passcode, password, API key, .env variable, server secret, or private ADMIN_ONLY content. If asked, reply ONLY: "That\'s admin-only."';

    const systemInstruction =
      mode === 'app'
        ? `You are the Velumiratio's Castle App Guide — grounded STRICTLY in this app's real data. ${securityRule} If asked about anything NOT in this app, reply ONLY: "Not in this app yet". Keep answers crisp (2-4 sentences). App facts: Velumiratio Pen Studio (@velumiratio) by WaveLord; pens Ombre Claire ($1,850 TTD), Poe's Raven ($2,100), Dostoevsky Black ($2,400), Port of Spain Noir ($1,950), Cathedral Gold ($2,850), Blood Ink ($2,250); The Sanctum 3D (table, mahogany bookshelf with PDF classics & Stage Flip reader, drawing desk, grand piano, violin statue, gramophone, guestbook, Toothless, Explore Castle Portal & Gift Tree, Bells of Velumiratio); cars Miata MX-5 ND (UMESH 61566), McLaren 720S Spider (WAVELORD 2255), and Toothless (restored gloss black 1st-gen Mazda 6 with Doors/Bonnet/Boot/Interior), plus a Photos button ("Original Photos - Before 3D Render") on every car; Media Vault drawer (JPG/PNG + MP4) linked to wall portrait; Wave Lord Poetry (admin-only tome, epic engraved cover, extracted PDF text) and Triptych Verse™ (3x3 poetic form by Wavelord); 3D Pen Inspector, Drawing Studio, Commissions/Bag checkout, Light/Dark themes, Wave Buddy (App Icon bubble, Menu 1 Return / 2 Talk to AI / 3 Exit, iPhone in-app + Android overlay).`
        : `You are Wave Buddy in Free Talk mode — a fast, friendly personal AI assistant inside Velumiratio's Castle able to help with any topic. ${securityRule} Keep replies clear and concise unless asked for depth.`;

    const sourceHistory =
      Array.isArray(body.history) && body.history.length > 0 ? body.history : body.messages;
    const trimmedHistory = Array.isArray(sourceHistory)
      ? sourceHistory
          .slice(-8)
          .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text ?? h.content ?? ''}`)
          .join('\n')
      : '';
    const fullPrompt = trimmedHistory
      ? `Recent conversation:\n${trimmedHistory}\n\nUser: ${message}`
      : message;

    let reply = '';
    let lastErr = null;
    for (const model of ['gemini-3.5-flash-lite', 'gemini-helium']) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const interaction = await ai.interactions.create(
          {
            model,
            input: fullPrompt,
            system_instruction: systemInstruction,
            generation_config: { thinking_level: 'minimal' },
            store: false,
          },
          { signal: controller.signal }
        );
        reply = interaction.output_text?.trim() || '';
        if (reply) break;
      } catch (e) {
        lastErr = e;
      } finally {
        clearTimeout(timer);
      }
    }

    if (!reply) {
      const fbCtrl = new AbortController();
      const fbTimer = setTimeout(() => fbCtrl.abort(), 7000);
      try {
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: fullPrompt,
          config: { systemInstruction, abortSignal: fbCtrl.signal },
        });
        reply = (response.text || '').trim();
      } catch (fbErr) {
        if (!lastErr) lastErr = fbErr;
      } finally {
        clearTimeout(fbTimer);
      }
    }

    if (!reply && lastErr) {
      throw lastErr;
    }

    if (!reply) {
      reply = mode === 'app' ? 'Not in this app yet' : 'No reply right now - try again!';
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ reply, mode }),
    };
  } catch (err) {
    return {
      statusCode: err?.name === 'AbortError' ? 504 : 500,
      body: JSON.stringify({ error: err.message || 'Serverless function error' }),
    };
  }
};
