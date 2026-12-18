// Netlify Serverless Function for production deploys on Netlify
// Reads GEMINI_API_KEY exclusively from Netlify Site Settings > Environment Variables.
import { GoogleGenAI, Type } from '@google/genai';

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
    const ai = new GoogleGenAI({ apiKey });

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

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: body.message || 'Hello',
      config: {
        systemInstruction:
          'You are the Velumiratio Den Companion for Velumiratio Pen Studio (@velumiratio), Trinidadian artisan fountain pens built by WaveLord.',
      },
    });

    return {
      statusCode: 200,
      body: JSON.stringify({ reply: response.text || '' }),
    };
  } catch (err) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: err.message || 'Serverless function error' }),
    };
  }
};
