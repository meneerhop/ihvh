// Lokale server: levert de pagina's en geeft berichten door tussen tv, telefoons en regie.
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os');
const { WebSocketServer } = require('./vendor/ws');
const PORT = +process.env.PORT || 8080, ROOT = __dirname;
const T = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
function ip() { const a = []; for (const [n, l] of Object.entries(os.networkInterfaces())) for (const i of l) if (i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254')) a.push({ n, a: i.address, s: (/^192\.168\./.test(i.address) ? 3 : /^10\./.test(i.address) ? 2 : 1) - (/virtual|vethernet|vmware|vbox|docker|wsl|tailscale|zerotier/i.test(n) ? 10 : 0) }); a.sort((x, y) => y.s - x.s); return a[0] ? a[0].a : 'localhost'; }
const srv = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(q.url.split('?')[0]); } catch (e) { r.writeHead(400); return r.end(); }
  if (p === '/lokaal.json') { r.writeHead(200, { 'content-type': T['.json'], 'cache-control': 'no-store' }); return r.end(JSON.stringify({ lokaal: true, ip: ip(), port: PORT })); }
  if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, path.normalize(p));
  if (!f.startsWith(ROOT + path.sep) || /[\\/](bron|node_modules)[\\/]/.test(f)) { r.writeHead(404); return r.end(); }
  const zoek = /^\/(familie|2-prive)\//.test(p) && !fs.existsSync(f) ? path.join(ROOT, '..', '2-prive', path.basename(p)) : f; serve(zoek, q, r);
});
function serve(f, q, r) {
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { r.writeHead(404); return r.end('niet gevonden'); }
    const h = { 'content-type': T[path.extname(f).toLowerCase()] || 'application/octet-stream', 'cache-control': 'no-cache', 'accept-ranges': 'bytes' }, m = /bytes=(\d*)-(\d*)/.exec(q.headers.range || '');
    if (m && (m[1] || m[2])) { const a = m[1] ? +m[1] : Math.max(0, s.size - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], s.size - 1) : s.size - 1; if (a > b) { r.writeHead(416, { 'content-range': `bytes */${s.size}` }); return r.end(); } r.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${s.size}`, 'content-length': b - a + 1 }); if (q.method === 'HEAD') return r.end(); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
    r.writeHead(200, { ...h, 'content-length': s.size }); if (q.method === 'HEAD') return r.end(); fs.createReadStream(f).pipe(r);
  });
}
const wss = new WebSocketServer({ server: srv, path: '/ws', maxPayload: 512 * 1024 });
wss.on('connection', (ws, q) => { ws.k = new URL(q.url, 'http://x').searchParams.get('k'); ws.alive = true; ws.on('pong', () => (ws.alive = true)); ws.on('error', () => {}); ws.on('message', d => { const s = d.toString(); if (s === '{"t":"_"}') return; for (const c of wss.clients) if (c !== ws && c.k === ws.k && c.readyState === 1) c.send(s); }); });
setInterval(() => { for (const c of wss.clients) { if (!c.alive) { c.terminate(); continue; } c.alive = false; c.ping(); } }, 10000);
srv.on('error', e => { console.log(e.code === 'EADDRINUSE' ? `Poort ${PORT} is al in gebruik. Draait de show al in een ander venster?` : e.message); process.exit(1); });
srv.listen(PORT, () => { const a = ip(); console.log(`\n  DE SHOW DRAAIT\n\n  Tv-scherm : http://localhost:${PORT}/tv.html\n  Telefoons : http://${a}:${PORT}/speel.html   (of scan de QR-code op tv)\n  Regie     : http://${a}:${PORT}/regie.html\n\n  Laat dit venster open tijdens het spelen. Stoppen: Ctrl + C\n`); if (process.argv.includes('--open')) { const c = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', `http://localhost:${PORT}/tv.html`]] : process.platform === 'darwin' ? ['open', [`http://localhost:${PORT}/tv.html`]] : ['xdg-open', [`http://localhost:${PORT}/tv.html`]]; try { require('child_process').spawn(c[0], c[1], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); } catch (e) {} } });
