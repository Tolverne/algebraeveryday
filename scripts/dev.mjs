import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const routes = new Map([['/', 'student'], ['/teacher', 'teacher'], ['/recognition-lab', 'recognition-lab']]);
createServer(async (req, res) => {
  const app = routes.get(new URL(req.url ?? '/', 'http://localhost').pathname);
  if (!app) { res.writeHead(404); res.end('Not found'); return; }
  try {
    const html = await readFile(new URL('../apps/' + app + '/index.html', import.meta.url));
    res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"});
    res.end(html);
  } catch { res.writeHead(500); res.end('Unable to load scaffold'); }
}).listen(4173, '127.0.0.1', () => console.log('Algebra Everyday M0: http://localhost:4173'));
