import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadConfig, projectRoot } from './config';
import { readVault, exportVault } from './reader';
const { vaultPath, port, mapping } = await loadConfig();
const production = process.argv.includes('--production');
let graph = (await readVault(vaultPath, mapping)).graph;
let refreshing: Promise<void> | null = null;
const vite = production ? null : await (await import('vite')).createServer({ root: projectRoot, server: { middlewareMode: true }, appType: 'spa' });
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const expectedHosts = [`127.0.0.1:${port}`, `localhost:${port}`];
  if (!expectedHosts.includes(req.headers.host ?? '')) { res.writeHead(403).end('Invalid host'); return; }
  if (req.headers.origin && !expectedHosts.some(host => req.headers.origin === `http://${host}`)) { res.writeHead(403).end('Invalid origin'); return; }
  if (req.headers['sec-fetch-site'] === 'cross-site') { res.writeHead(403).end('Cross-site access denied'); return; }
  const url = new URL(req.url ?? '/', `http://127.0.0.1:${port}`);
  if (url.pathname.startsWith('/api/')) {
    res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json; charset=utf-8');
    try {
      if (req.method === 'GET' && url.pathname === '/api/graph') { res.end(JSON.stringify(graph)); return; }
      if (req.method === 'GET' && url.pathname === '/api/export') { res.end(JSON.stringify(await exportVault(vaultPath, mapping))); return; }
      if (req.method === 'POST' && url.pathname === '/api/refresh') {
        if (!refreshing) refreshing = readVault(vaultPath, mapping).then(result => { graph = result.graph; }).finally(() => { refreshing = null; });
        await refreshing; res.end(JSON.stringify(graph)); return;
      }
      res.writeHead(404).end(JSON.stringify({ error: 'API not found' }));
    } catch (error) { console.error(error); res.writeHead(500).end(JSON.stringify({ error: 'Vault를 읽지 못했습니다. 서버 로그와 로컬 경로 설정을 확인하세요.' })); }
    return;
  }
  if (vite) { if (url.pathname === '/' || url.pathname === '/index.html') req.url = '/app.html'; vite.middlewares(req, res); return; }
  try {
    const name = decodeURIComponent(url.pathname);
    const file = path.resolve(projectRoot, 'dist', `.${name}`), dist = path.resolve(projectRoot, 'dist');
    if (file !== dist && !file.startsWith(dist + path.sep)) { res.writeHead(403).end(); return; }
    const ext = path.extname(file);
    if (ext && !['.js', '.css', '.html', '.svg', '.woff', '.woff2', '.ttf', '.png', '.ico'].includes(ext)) { res.writeHead(404).end(); return; }
    const mime: Record<string, string> = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.png': 'image/png' };
    const target = ext ? file : path.join(dist, 'index.html');
    res.setHeader('Content-Type', mime[path.extname(target)] ?? 'application/octet-stream');
    res.end(await readFile(target));
  } catch { res.writeHead(404).end('Not found'); }
});
server.listen(port, '127.0.0.1', () => console.log(`Cosmos of Learning: http://127.0.0.1:${port} · ${graph.nodes.length} nodes, ${graph.edges.length} edges`));
const shutdown = async () => { await vite?.close(); server.close(); };
process.on('SIGINT', () => void shutdown()); process.on('SIGTERM', () => void shutdown());
