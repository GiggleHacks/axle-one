// serve.mjs v1.0 - serves dist/ on this PC only, for trying a build before it goes online. node tools/serve.mjs [port]
import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist'), port = +process.argv[2] || 8791;
const mime = { html: 'text/html', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', avif: 'image/avif', bin: 'application/octet-stream', crate: 'application/octet-stream', gz: 'application/octet-stream' };
http.createServer((q, s) => {
  let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(dir)) { s.writeHead(403); return s.end(); } if (f.endsWith(path.sep)) f += 'index.html';
  fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); s.end(d); });
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}/?uranus`));
