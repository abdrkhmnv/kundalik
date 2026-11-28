// Lokal dev-server: frontend + endpointlar (sdk taqlidi bilan). FAQAT ishlab chiqish/test uchun.
// Ishga tushirish: npm run dev  →  http://localhost:5173/?user=1001
// Har xil foydalanuvchi: ?user=<telegram_id>&name=Ism  (yangi oynada boshqa user bilan oching)
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as schema from '../tgcloud/schema.js';
import { __resetDatabase, EndpointError, apiCalls } from 'sdk';

const ROOT = fileURLToPath(new URL('../frontend/', import.meta.url));
const PORT = Number(process.env.PORT || 5173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

__resetDatabase(schema);

async function handleApi(name, req, res) {
  let body = '';
  for await (const chunk of req) body += chunk;
  const user = JSON.parse(req.headers['x-dev-user'] || 'null');
  const send = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return send(404, { error: { type: 'NOT_FOUND', message: 'Not found' } });
  if (!user) return send(401, { error: { type: 'UNAUTHORIZED', message: 'Unauthorized' } });
  try {
    const mod = await import(`../tgcloud/endpoints/${name}.js`);
    const input = body ? JSON.parse(body) : undefined;
    const result = await mod.default(input, { initData: { user, auth_date: Math.floor(Date.now() / 1000) } });
    send(200, { result: result ?? null });
  } catch (err) {
    if (err instanceof EndpointError) return send(400, { error: { type: 'ENDPOINT_ERROR', message: err.message, parameters: err.parameters } });
    console.error(err);
    send(500, { error: { type: 'INTERNAL', message: 'Internal error' } });
  }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (req.method === 'POST' && url.pathname.startsWith('/api/')) return handleApi(url.pathname.slice(5), req, res);
  if (url.pathname === '/__dev/bot-log') { res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(apiCalls)); }
  if (url.pathname === '/__dev/telegram-shim.js') {
    res.writeHead(200, { 'content-type': TYPES['.js'] });
    return res.end(await readFile(new URL('./telegram-shim.js', import.meta.url)));
  }
  let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (path.endsWith('/')) path += 'index.html';
  try {
    let data = await readFile(join(ROOT, path));
    if (path.endsWith('index.html')) {
      data = Buffer.from(String(data).replace(/<script src="https:\/\/telegram\.org[^"]*"><\/script>/, '<script src="/__dev/telegram-shim.js"></script>'));
    }
    res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404); res.end('Not found');
  }
});
server.listen(PORT, () => console.log(`Kundalik dev: http://localhost:${PORT}/?user=1001`));
