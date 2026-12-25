// Netlify Serverless Function for YouTube search in Car Cinema / Gramophone.
// Supports optional YOUTUBE_API_KEY env var (Option A: YouTube Data API v3),
// with automatic no-key fallbacks (YouTube HTML ytInitialData + public Piped/Invidious APIs).

const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://api.piped.yt',
];

const INVIDIOUS_INSTANCES = [
  'https://inv.nadeko.net',
  'https://invidious.nerdvpn.de',
  'https://iv.datura.network',
];

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/gi, "'");
}

function formatDurationSeconds(sec) {
  const n = Number(sec);
  if (!Number.isFinite(n) || n <= 0) return '';
  const total = Math.floor(n);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function safeThumbnail(raw, videoId) {
  const fallback = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  if (typeof raw !== 'string' || !raw) return fallback;
  if (raw.startsWith('//')) return `https:${raw}`;
  if (raw.startsWith('https://')) return raw;
  return fallback;
}

function extractYtInitialData(html) {
  const markers = ['var ytInitialData = ', 'window["ytInitialData"] = ', 'ytInitialData = '];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const start = idx + marker.length;
    const end = html.indexOf(';</script>', start);
    const semiEnd = end !== -1 ? end : html.indexOf(';\n', start);
    if (semiEnd === -1) continue;
    try {
      return JSON.parse(html.slice(start, semiEnd));
    } catch {
      // Try next marker
    }
  }
  return null;
}

function walkForVideoRenderers(node, out) {
  if (!node || typeof node !== 'object' || out.length >= 25) return;
  if (Array.isArray(node)) {
    for (const item of node) {
      walkForVideoRenderers(item, out);
      if (out.length >= 25) break;
    }
    return;
  }
  if (node.videoRenderer && typeof node.videoRenderer === 'object') {
    out.push(node.videoRenderer);
  }
  for (const key of Object.keys(node)) {
    walkForVideoRenderers(node[key], out);
    if (out.length >= 25) break;
  }
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'Mozilla/5.0 (compatible; VelumiratioCastle/1.0)',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function searchWithYouTubeDataApi(q, apiKey) {
  const url =
    `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=16` +
    `&q=${encodeURIComponent(q)}&key=${encodeURIComponent(apiKey)}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const apiMsg = data?.error?.message || `HTTP ${res.status}`;
      throw new Error(`YouTube API (${apiMsg})`);
    }
    const items = Array.isArray(data?.items) ? data.items : [];
    const results = [];
    const seen = new Set();
    for (const item of items) {
      const videoId = String(item?.id?.videoId || '');
      if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
      seen.add(videoId);
      const snippet = item?.snippet || {};
      results.push({
        videoId,
        title: decodeHtmlEntities(snippet.title || 'YouTube Video'),
        channel: decodeHtmlEntities(snippet.channelTitle || 'YouTube'),
        duration: '',
        thumbnail: safeThumbnail(
          snippet?.thumbnails?.medium?.url || snippet?.thumbnails?.high?.url || snippet?.thumbnails?.default?.url,
          videoId
        ),
      });
    }
    return results;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWithYouTubeHtml(q) {
  const ytUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%3D%3D`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(ytUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        Cookie:
          'CONSENT=YES+cb.20210328-17-p0.en+FX+999; SOCS=CAISHAgBEhJnd3NfMjAyNDAxMTAtMF9SQzIaAmVuIAEaBgiA_LCsBg',
      },
    });
    if (!response.ok) {
      throw new Error(`YouTube HTTP ${response.status}`);
    }
    const html = await response.text();
    const data = extractYtInitialData(html);
    if (!data) {
      throw new Error('YouTube returned consent/blocked page');
    }

    const renderers = [];
    walkForVideoRenderers(data, renderers);
    const results = [];
    const seen = new Set();

    for (const vr of renderers) {
      const videoId = String(vr.videoId || '');
      if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
      if (vr.upcomingEventData) continue;
      seen.add(videoId);

      const title =
        vr.title?.runs?.map((r) => r.text || '').join('') ||
        vr.title?.simpleText ||
        'YouTube Video';
      const ownerObj = vr.ownerText || vr.shortBylineText || vr.longBylineText;
      const channel = ownerObj?.runs?.[0]?.text || 'YouTube';
      const duration = vr.lengthText?.simpleText || '';
      const rawThumb =
        vr.thumbnail?.thumbnails?.[vr.thumbnail.thumbnails.length - 1]?.url ||
        vr.thumbnail?.thumbnails?.[0]?.url;

      results.push({
        videoId,
        title: decodeHtmlEntities(title),
        channel: decodeHtmlEntities(channel),
        duration,
        thumbnail: safeThumbnail(rawThumb, videoId),
      });
      if (results.length >= 16) break;
    }

    return results;
  } finally {
    clearTimeout(timer);
  }
}

async function searchWithPublicMirrors(q) {
  const errors = [];

  for (const base of PIPED_INSTANCES) {
    try {
      const data = await fetchJsonWithTimeout(
        `${base}/search?q=${encodeURIComponent(q)}&filter=videos`,
        3800
      );
      const items = Array.isArray(data?.items) ? data.items : [];
      const results = [];
      const seen = new Set();
      for (const item of items) {
        if (item?.type && item.type !== 'stream') continue;
        const urlStr = String(item?.url || '');
        const idMatch = urlStr.match(/[?&]v=([A-Za-z0-9_-]{11})/) || urlStr.match(/\/([A-Za-z0-9_-]{11})$/);
        const videoId = idMatch ? idMatch[1] : '';
        if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        results.push({
          videoId,
          title: decodeHtmlEntities(item?.title || 'YouTube Video'),
          channel: decodeHtmlEntities(item?.uploaderName || 'YouTube'),
          duration: formatDurationSeconds(item?.duration),
          thumbnail: safeThumbnail(item?.thumbnail, videoId),
        });
        if (results.length >= 16) break;
      }
      if (results.length > 0) return { results, source: `piped:${new URL(base).hostname}` };
    } catch (err) {
      errors.push(`${new URL(base).hostname}: ${err?.name === 'AbortError' ? 'timeout' : err?.message || 'err'}`);
    }
  }

  for (const base of INVIDIOUS_INSTANCES) {
    try {
      const items = await fetchJsonWithTimeout(
        `${base}/api/v1/search?q=${encodeURIComponent(q)}&type=video`,
        3800
      );
      if (!Array.isArray(items)) continue;
      const results = [];
      const seen = new Set();
      for (const item of items) {
        const videoId = String(item?.videoId || '');
        if (!VIDEO_ID_RE.test(videoId) || seen.has(videoId)) continue;
        seen.add(videoId);
        const thumbArr = Array.isArray(item?.videoThumbnails) ? item.videoThumbnails : [];
        const thumb = thumbArr.find((t) => t?.quality === 'medium')?.url || thumbArr[0]?.url;
        results.push({
          videoId,
          title: decodeHtmlEntities(item?.title || 'YouTube Video'),
          channel: decodeHtmlEntities(item?.author || 'YouTube'),
          duration: formatDurationSeconds(item?.lengthSeconds),
          thumbnail: safeThumbnail(thumb, videoId),
        });
        if (results.length >= 16) break;
      }
      if (results.length > 0) return { results, source: `invidious:${new URL(base).hostname}` };
    } catch (err) {
      errors.push(`${new URL(base).hostname}: ${err?.name === 'AbortError' ? 'timeout' : err?.message || 'err'}`);
    }
  }

  throw new Error(errors.slice(0, 2).join('; ') || 'No public search mirror responded');
}

const CORS_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'public, max-age=120',
};

export const handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers: CORS_HEADERS, body: '' };
  }
  if (event.httpMethod !== 'GET') {
    return {
      statusCode: 405,
      headers: CORS_HEADERS,
      body: JSON.stringify({ results: [], error: 'Method Not Allowed' }),
    };
  }

  const q = String(event.queryStringParameters?.q || '').trim().slice(0, 120);
  if (!q) {
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ results: [], source: 'empty' }),
    };
  }

  const reasons = [];

  // 1) Preferred Option A: YouTube Data API v3 when YOUTUBE_API_KEY is set in Netlify env vars
  const apiKey = process.env.YOUTUBE_API_KEY;
  if (apiKey) {
    try {
      const results = await searchWithYouTubeDataApi(q, apiKey);
      if (results.length > 0) {
        return {
          statusCode: 200,
          headers: CORS_HEADERS,
          body: JSON.stringify({ results, source: 'youtube_api' }),
        };
      }
      reasons.push('YouTube API returned 0 results');
    } catch (err) {
      reasons.push(err?.message || 'YouTube API error');
    }
  }

  // 2) No-key server fallback: YouTube search HTML ytInitialData extraction
  try {
    const results = await searchWithYouTubeHtml(q);
    if (results.length > 0) {
      return {
        statusCode: 200,
        headers: CORS_HEADERS,
        body: JSON.stringify({ results, source: 'youtube_html' }),
      };
    }
    reasons.push('YouTube HTML returned 0 results');
  } catch (err) {
    reasons.push(err?.name === 'AbortError' ? 'YouTube HTML timeout' : err?.message || 'YouTube HTML blocked');
  }

  // 3) No-key public JSON mirrors (Piped / Invidious)
  try {
    const { results, source } = await searchWithPublicMirrors(q);
    return {
      statusCode: 200,
      headers: CORS_HEADERS,
      body: JSON.stringify({ results, source }),
    };
  } catch (err) {
    reasons.push(err?.message || 'Public search mirrors unavailable');
  }

  return {
    statusCode: 502,
    headers: CORS_HEADERS,
    body: JSON.stringify({
      results: [],
      error: reasons.join(' | ') || 'All YouTube search sources failed',
      source: 'failed',
    }),
  };
};
