// Standalone local server. The API key is forwarded only to MightPulse and is never stored.
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = __dirname;
const files = { '/': ['index.html', 'text/html; charset=utf-8'], '/index.html': ['index.html', 'text/html; charset=utf-8'], '/style.css': ['style.css', 'text/css; charset=utf-8'], '/script.js': ['script.js', 'text/javascript; charset=utf-8'] };
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (req.method !== 'GET') { res.writeHead(405).end(); return; }
  if (url.pathname.startsWith('/mightpulse/v1/')) {
    const origin = req.headers.origin;
    if (origin && origin !== `http://${req.headers.host}`) { res.writeHead(403).end(); return; }
    const apiPath = url.pathname.slice('/mightpulse'.length);
    if (!/^\/v1\/(kingdoms\/\d+\/ranks|players)$/.test(apiPath)) { res.writeHead(404).end(); return; }
    try {
      const upstream = await fetch(`https://api.mightpulse.com${apiPath}${url.search}`, { headers: { Authorization: req.headers.authorization || '' }, signal: AbortSignal.timeout(20000) });
      res.writeHead(upstream.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(await upstream.text());
    } catch (error) { console.error('MightPulse connection failed:', error.cause?.code || error.name); res.writeHead(502, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error: `Could not reach MightPulse (${error.cause?.code || error.name}).` })); }
    return;
  }
  const file = files[url.pathname];
  if (!file) { res.writeHead(404).end(); return; }
  try { const content = await fs.readFile(path.join(root, file[0])); res.writeHead(200, { 'Content-Type': file[1], 'Cache-Control': 'no-store' }).end(content); }
  catch { res.writeHead(500).end(); }
}).listen(8765, '127.0.0.1', () => console.log('RallyTimings: http://127.0.0.1:8765'));
