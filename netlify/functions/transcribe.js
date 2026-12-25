// Netlify Serverless Function for audio transcription via Gemini API
// Reads GEMINI_API_KEY exclusively from Netlify Site Settings > Environment Variables.
import { GoogleGenAI } from '@google/genai';

const MAX_AUDIO_BASE64_CHARS = 5_200_000; // Stay safely under Netlify's 6 MB payload ceiling

function normalizeAudioMime(rawMime) {
  const clean = String(rawMime || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (!clean) return 'audio/webm';
  if (clean === 'audio/x-m4a' || clean === 'audio/m4a') return 'audio/mp4';
  if (clean === 'video/webm') return 'audio/webm';
  return clean;
}

export async function runTranscribe(body, apiKey) {
  const { audioBase64, mimeType = 'audio/webm', language = 'en-US', triniMode = false } = body || {};

  if (!audioBase64 || typeof audioBase64 !== 'string') {
    return { statusCode: 400, body: { error: 'Audio data is required.' } };
  }

  const cleanBase64 = audioBase64.includes(',') ? audioBase64.split(',')[1] : audioBase64;
  if (!cleanBase64 || cleanBase64.length < 32) {
    return { statusCode: 400, body: { error: 'Audio clip is too short or empty.' } };
  }
  if (cleanBase64.length > MAX_AUDIO_BASE64_CHARS) {
    return { statusCode: 413, body: { error: 'Recording is too long for upload. Keep clips under ~45 seconds.' } };
  }

  const cleanMime = normalizeAudioMime(mimeType);
  const promptText = `Transcribe the spoken words accurately into clean text. Language hint: ${String(language || 'en-US').slice(0, 24)}.${
    triniMode ? ' Note speaker may use Trinidadian English cadence or local terms like Velumiratio, Ombre Claire, TTD.' : ''
  } Return only the verbatim transcript without timestamps or markdown. If no speech is audible, return an empty string.`;

  const headers = { 'User-Agent': 'aistudio-build' };
  const audioAi = new GoogleGenAI({ apiKey, apiVersion: 'v1beta', httpOptions: { headers } });
  const aiDefault = new GoogleGenAI({ apiKey, httpOptions: { headers } });

  let transcript = '';
  let lastErr = null;

  // Primary: gemini-3.5-transcribe on v1beta Interactions API
  const pCtrl = new AbortController();
  const pTimer = setTimeout(() => pCtrl.abort(), 9500);
  try {
    const interaction = await audioAi.interactions.create(
      {
        model: 'gemini-3.5-transcribe',
        input: [
          { type: 'audio', data: cleanBase64, mime_type: cleanMime },
          { type: 'text', text: promptText },
        ],
        store: false,
      },
      { signal: pCtrl.signal }
    );
    transcript = String(interaction?.output_text || '').trim();
    return { statusCode: 200, body: { transcript, model: 'gemini-3.5-transcribe' } };
  } catch (err) {
    lastErr = err;
  } finally {
    clearTimeout(pTimer);
  }

  // Fallback: gemini-4-hydrogen generateContent (supports inline audio across codecs)
  const fbCtrl = new AbortController();
  const fbTimer = setTimeout(() => fbCtrl.abort(), 9500);
  try {
    const response = await aiDefault.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: {
        parts: [
          { inlineData: { mimeType: cleanMime, data: cleanBase64 } },
          { text: promptText },
        ],
      },
      config: { abortSignal: fbCtrl.signal },
    });
    transcript = String(response?.text || '').trim();
    return { statusCode: 200, body: { transcript, model: 'gemini-4-hydrogen' } };
  } catch (fbErr) {
    const errToReport = fbErr || lastErr;
    const isTimeout = errToReport?.name === 'AbortError' || lastErr?.name === 'AbortError';
    return {
      statusCode: isTimeout ? 504 : 500,
      body: { error: errToReport?.message || 'Audio transcription failed.' },
    };
  } finally {
    clearTimeout(fbTimer);
  }
}

export const handler = async (event) => {
  const responseHeaders = { 'Content-Type': 'application/json' };
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: responseHeaders, body: '' };
  }
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers: responseHeaders, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      statusCode: 503,
      headers: responseHeaders,
      body: JSON.stringify({
        error: 'GEMINI_API_KEY not set in Netlify Environment Variables',
        missingKey: true,
      }),
    };
  }

  let parsed = {};
  try {
    parsed = JSON.parse(event.body || '{}');
  } catch {
    return {
      statusCode: 400,
      headers: responseHeaders,
      body: JSON.stringify({ error: 'Invalid JSON body.' }),
    };
  }

  const result = await runTranscribe(parsed, apiKey);
  return {
    statusCode: result.statusCode,
    headers: responseHeaders,
    body: JSON.stringify(result.body),
  };
};
