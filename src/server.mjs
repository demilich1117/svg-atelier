import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { AssetStore } from './core/storage.mjs';
import { validateSvg } from './core/svg.mjs';
import { discoverModels, generateWithProvider, listProviders } from './providers/index.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const MIME = new Map([
  ['.html', 'text/html; charset=utf-8'], ['.css', 'text/css; charset=utf-8'],
  ['.js', 'text/javascript; charset=utf-8'], ['.mjs', 'text/javascript; charset=utf-8'], ['.svg', 'image/svg+xml; charset=utf-8'],
  ['.json', 'application/json; charset=utf-8'],
]);

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-src 'self' http://localhost:* http://127.0.0.1:*; object-src 'none'; base-uri 'none'",
  });
  res.end(body);
}

function json(res, status, value) {
  send(res, status, JSON.stringify(value), 'application/json; charset=utf-8');
}

async function readJson(req, maxBytes = 15_000_000) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error('请求内容过大');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function staticPath(urlPath) {
  const name = urlPath === '/' ? 'index.html' : decodeURIComponent(urlPath).replace(/^\/+/, '');
  const resolved = path.resolve(PUBLIC, name);
  return resolved.startsWith(`${PUBLIC}${path.sep}`) || resolved === path.join(PUBLIC, 'index.html') ? resolved : null;
}

export async function createStudioServer(options = {}) {
  const host = options.host ?? '127.0.0.1';
  const port = Number(options.port ?? 4317);
  const dataDir = path.resolve(options.dataDir ?? path.join(os.homedir(), 'SVG Atelier Library'));
  const store = new AssetStore(path.join(dataDir, 'assets'));
  await store.init();

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, `http://${host}`);
      if (url.pathname === '/api/status' && req.method === 'GET') return json(res, 200, { ok: true, dataDir, version: '0.3.0' });
      if (url.pathname === '/api/providers' && req.method === 'GET') return json(res, 200, listProviders());
      if (url.pathname === '/api/assets' && req.method === 'GET') return json(res, 200, url.searchParams.get('view') === 'trash' ? await store.listTrash() : await store.list());
      if (url.pathname === '/api/assets' && req.method === 'POST') return json(res, 201, await store.save(await readJson(req)));
      if (url.pathname === '/api/validate' && req.method === 'POST') return json(res, 200, validateSvg((await readJson(req)).svg));
      if (url.pathname === '/api/models' && req.method === 'POST') return json(res, 200, { models: await discoverModels(await readJson(req)) });
      if (url.pathname === '/api/generate' && req.method === 'POST') {
        const generated = await generateWithProvider(await readJson(req));
        return json(res, 200, generated);
      }
      const restoreMatch = url.pathname.match(/^\/api\/assets\/([a-f0-9-]+)\/restore$/i);
      if (restoreMatch && req.method === 'POST') return json(res, 200, await store.restore(restoreMatch[1]));
      const trashMatch = url.pathname.match(/^\/api\/trash\/([a-f0-9-]+)$/i);
      if (trashMatch && req.method === 'DELETE') return json(res, 200, await store.deleteForever(trashMatch[1]));
      const assetMatch = url.pathname.match(/^\/api\/assets\/([a-f0-9-]+)$/i);
      if (assetMatch && req.method === 'GET') return json(res, 200, await store.get(assetMatch[1]));
      if (assetMatch && req.method === 'DELETE') return json(res, 200, await store.trash(assetMatch[1]));
      if (req.method === 'GET' && !url.pathname.startsWith('/api/')) {
        const target = staticPath(url.pathname);
        if (!target) return send(res, 404, 'Not found', 'text/plain; charset=utf-8');
        try {
          return send(res, 200, await fs.readFile(target), MIME.get(path.extname(target)) ?? 'application/octet-stream');
        } catch { return send(res, 404, 'Not found', 'text/plain; charset=utf-8'); }
      }
      return json(res, 404, { error: 'Not found' });
    } catch (error) {
      return json(res, 400, { error: error?.message ?? String(error) });
    }
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, resolve);
  });
  const actualPort = server.address().port;
  return { server, url: `http://${host}:${actualPort}`, dataDir, close: () => new Promise((resolve) => server.close(resolve)) };
}
