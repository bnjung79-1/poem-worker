/**
 * 오늘의 시 · Cloudflare Worker (Google Gemini 버전)
 * Gemini API 키를 숨기고 GitHub Pages에서만 호출 가능하도록 제한
 *
 * 환경변수: GEMINI_API_KEY (Secret으로 등록)
 */

const ALLOWED_ORIGINS = [
  'https://bnjung79-1.github.io',
  'http://localhost:8080',
  'http://127.0.0.1:5500',
];

const GEMINI_MODEL = 'gemini-2.5-flash';

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = buildCors(origin);

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: cors });
    }
    if (request.method !== 'POST') {
      return new Response('Method not allowed', { status: 405, headers: cors });
    }
    if (!ALLOWED_ORIGINS.some(o => origin === o)) {
      return new Response('Forbidden', { status: 403, headers: cors });
    }
    if (!env.GEMINI_API_KEY) {
      return json({ error: 'GEMINI_API_KEY not set' }, 500, cors);
    }

    try {
      const body = await request.json();
      const prompt = body.prompt;
      if (!prompt || typeof prompt !== 'string' || prompt.length > 6000) {
        return json({ error: 'invalid prompt' }, 400, cors);
      }

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${env.GEMINI_API_KEY}`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.95,
            maxOutputTokens: 2048,
            responseMimeType: 'application/json',
          },
        }),
      });

      const data = await resp.json();
      if (!resp.ok) {
        return json({ error: data.error?.message || 'Gemini error' }, resp.status, cors);
      }
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text || '';
      return json({ text }, 200, cors);
    } catch (e) {
      return json({ error: String(e && e.message || e) }, 500, cors);
    }
  },
};

function buildCors(origin) {
  const allow = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  });
}
