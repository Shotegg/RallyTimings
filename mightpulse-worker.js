// Paste this entire file into a Cloudflare Worker. No API key is stored here.
const allowedOrigins = new Set([
  'https://shotegg.github.io',
  'http://127.0.0.1:8765',
  'http://localhost:8765',
  'http://127.0.0.1:5500',
  'http://localhost:5500'
]);

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin');
    const url = new URL(request.url);
    if (!origin && request.method === 'GET' && url.pathname === '/diagnostic') {
      try {
        const response = await fetch('https://api.mightpulse.com/v1/kingdoms/1/ranks?board=mystic_trial&limit=1', {
          headers: { Authorization: 'Bearer invalid-diagnostic-key' }, redirect: 'manual'
        });
        return Response.json({ status: response.status });
      } catch (error) {
        return Response.json({ error: String(error.message || error).slice(0, 300) }, { status: 502 });
      }
    }
    if (!origin && request.method === 'GET' && url.pathname === '/') {
      return new Response('RallyTimings MightPulse Worker is ready.', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (!allowedOrigins.has(origin)) return new Response('Origin not allowed', { status: 403 });
    const cors = {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Authorization',
      'Vary': 'Origin',
      'Cache-Control': 'no-store'
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: cors });
    if (!/^\/mightpulse\/v1\/(kingdoms\/\d+\/ranks|players)$/.test(url.pathname)) {
      return new Response('Not found', { status: 404, headers: cors });
    }
    const authorization = request.headers.get('Authorization') || '';
    if (!authorization.startsWith('Bearer ')) {
      return Response.json({ error: 'A MightPulse API key is required.' }, { status: 401, headers: cors });
    }
    try {
      const upstream = await fetch(`https://api.mightpulse.com${url.pathname.slice('/mightpulse'.length)}${url.search}`, {
        headers: { Authorization: authorization },
        redirect: 'manual'
      });
      if (upstream.status >= 300 && upstream.status < 400) {
        return Response.json({ error: 'MightPulse returned an unexpected redirect.' }, { status: 502, headers: cors });
      }
      return new Response(upstream.body, { status: upstream.status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
    } catch {
      return Response.json({ error: 'The Worker could not reach MightPulse.' }, { status: 502, headers: cors });
    }
  }
};
