import { readFile } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const base = '/crystalshine/';
const root = fileURLToPath(new URL(process.argv.includes('--dist') ? '../dist/' : '../', import.meta.url));
const port = Number(process.env.PORT || 49372);
const publicFiles = new Set(['index.html', 'styles.css', 'app.js', 'glass.js']);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2'
};

http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/') {
      response.writeHead(302, { Location: base }).end();
      return;
    }

    const file = decodeURIComponent(url.pathname.slice(base.length)) || 'index.html';
    const target = path.resolve(root, file);
    const relative = path.relative(root, target);
    if (!url.pathname.startsWith(base) || !relative || relative.startsWith('..') || path.isAbsolute(relative) ||
        (!publicFiles.has(file) && !file.startsWith('assets/'))) {
      response.writeHead(404).end('Not found');
      return;
    }
    const bytes = await readFile(target);
    response.writeHead(200, {
      'Content-Type': types[path.extname(target)] || 'application/octet-stream',
      'X-Robots-Tag': 'noindex, nofollow'
    }).end(bytes);
  } catch {
    response.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`CrystalShine: http://127.0.0.1:${port}${base}`));
