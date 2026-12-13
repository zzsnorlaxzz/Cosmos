// Test server for the exact published files. Does not expose project source or local data.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1:4318');
    if (url.pathname === '/Cosmos') { res.writeHead(302, { Location: '/Cosmos/' }).end(); return; }
    const name = decodeURIComponent(url.pathname.replace(/^\/Cosmos\//, '')) || 'index.html';
    const target = path.resolve(root, name);
    const asset = name.startsWith('site/assets/') && target.startsWith(path.resolve(root, 'site/assets') + path.sep);
    if (!url.pathname.startsWith('/Cosmos/') || !target.startsWith(root + path.sep) || (!['index.html', 'favicon.svg'].includes(name) && !asset)) { res.writeHead(404).end(); return; }
    const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
    res.setHeader('Content-Type', mime[path.extname(name)] ?? 'application/octet-stream'); res.end(await readFile(target));
  } catch { res.writeHead(404).end(); }
}).listen(4318, '127.0.0.1', () => console.log('Pages test: http://127.0.0.1:4318/Cosmos/'));
