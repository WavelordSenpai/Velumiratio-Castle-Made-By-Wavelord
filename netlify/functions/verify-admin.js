// Netlify Serverless Function: verifies admin passcode against ADMIN_ONLY env var.
// NEVER hardcode passcode digits in code. Store ADMIN_ONLY in Netlify Site Settings > Environment Variables.
import crypto from 'crypto';

function sha256(value) {
  return crypto.createHash('sha256').update(String(value), 'utf8').digest();
}

export const handler = async (event) => {
  const origin = event.headers?.origin || '';
  const allowedOrigin = process.env.APP_URL || '';
  const corsHeaders = {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...(origin && allowedOrigin && origin === allowedOrigin
      ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' }
      : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: corsHeaders, body: '' };
  }

  const configuredPasscode =
    typeof process.env.ADMIN_ONLY === 'string' ? process.env.ADMIN_ONLY.trim() : '';

  if (event.httpMethod === 'GET') {
    return {
      statusCode: 200,
      headers: corsHeaders,
      body: JSON.stringify({ configured: Boolean(configuredPasscode) }),
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: corsHeaders,
      body: JSON.stringify({ ok: false, error: 'Method Not Allowed' }),
    };
  }

  if (!configuredPasscode) {
    return {
      statusCode: 503,
      headers: corsHeaders,
      body: JSON.stringify({ ok: false, configured: false, error: 'Admin not configured - contact owner' }),
    };
  }

  try {
    const body = JSON.parse(event.body || '{}');
    const candidate = typeof body.passcode === 'string' ? body.passcode.trim() : '';
    if (!candidate) {
      return {
        statusCode: 401,
        headers: corsHeaders,
        body: JSON.stringify({ ok: false }),
      };
    }

    const expectedHash = sha256(configuredPasscode);
    const candidateHash = sha256(candidate);
    const match = crypto.timingSafeEqual(expectedHash, candidateHash);

    return {
      statusCode: match ? 200 : 401,
      headers: corsHeaders,
      body: JSON.stringify({ ok: match }),
    };
  } catch {
    return {
      statusCode: 400,
      headers: corsHeaders,
      body: JSON.stringify({ ok: false }),
    };
  }
};
