// ==================== 后端：静态资源 + 存档 API ====================
// 用法：node server.js [port]   （默认 8080）
const http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = __dirname;
const PORT = Number(process.argv[2]) || process.env.PORT || 8080;
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css',
  '.png': 'image/png', '.ogg': 'audio/ogg', '.md': 'text/plain; charset=utf-8',
  '.json': 'application/json', '.ico': 'image/x-icon',
};
// 内存存档库（个人学习用；结构可平移到 SQLite）
const saves = new Map(); // token -> save
const tokens = new Map(); // userKey -> token

function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let buf = '';
    req.on('data', c => { buf += c; if (buf.length > 1e6) { reject(new Error('too large')); req.destroy(); } });
    req.on('end', () => { try { resolve(buf ? JSON.parse(buf) : {}); } catch (e) { reject(e); } });
    req.on('error', reject);
  });
}
function safePath(urlPath) {
  const p = decodeURIComponent(urlPath.split('?')[0]);
  const file = path.normalize(path.join(root, p === '/' ? 'index.html' : p));
  return file.startsWith(root) ? file : null;
}
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    // ---- API ----
    if (url.pathname === '/api/health') return json(res, 200, { ok: true, uptime: process.uptime() });
    if (url.pathname === '/api/save' && req.method === 'POST') {
      const body = await readBody(req);
      if (!body || typeof body !== 'object' || !body.state) return json(res, 400, { error: 'need {state}' });
      const key = (body.user || 'local').slice(0, 64);
      let token = tokens.get(key);
      if (!token) { token = crypto.randomUUID(); tokens.set(key, token); }
      saves.set(token, { state: body.state, at: Date.now() });
      return json(res, 200, { ok: true, token });
    }
    if (url.pathname === '/api/save' && req.method === 'GET') {
      const token = url.searchParams.get('token') || tokens.get('local');
      const s = token && saves.get(token);
      return s ? json(res, 200, { ok: true, state: s.state, at: s.at }) : json(res, 404, { error: 'no save' });
    }
    // ---- 静态 ----
    const file = safePath(url.pathname);
    if (!file) return json(res, 403, { error: 'forbidden' });
    fs.readFile(file, (err, buf) => {
      if (err) return json(res, 404, { error: 'not found' });
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      res.end(buf);
    });
  } catch (e) {
    json(res, 500, { error: e.message });
  }
});
server.listen(PORT, () => console.log(`[server] http://localhost:${PORT}`));
process.on('uncaughtException', e => console.error('[server]', e.message));
