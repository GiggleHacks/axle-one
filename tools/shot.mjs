// shot.mjs v1.0 - drives the real game (or a test page) in headless Chrome on the GPU. node tools/shot.mjs url script.mjs
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path'; import os from 'os';
const mime = { html: 'text/html', js: 'text/javascript', json: 'application/json', jpg: 'image/jpeg', png: 'image/png', css: 'text/css', mp3: 'audio/mpeg', woff2: 'font/woff2', avif: 'image/avif', bin: 'application/octet-stream', crate: 'application/octet-stream', gz: 'application/octet-stream' };
const WIN = 'C:/Program Files/Google/Chrome/Application/chrome.exe', PW = path.join(os.homedir(), '.cache/ms-playwright');          // CHROME=path picks another one
export const chrome = () => process.env.CHROME || [WIN, '/usr/bin/google-chrome', ...(fs.existsSync(PW) ? fs.readdirSync(PW).filter(d => /^chromium-/.test(d)).map(d => path.join(PW, d, 'chrome-linux64/chrome')) : [])].find(f => fs.existsSync(f));
// a test on the live site (LIVE=https://...) must not join the real players: ?mp=off only works on this computer, and holes dug there stay for 30 days. LIVE_MP=1 lets it in all the same
export const alone = cx => process.env.LIVE && !process.env.LIVE_MP ? cx.routeWebSocket(/\/mp$/, () => { }) : null;
export async function open({ dir = 'dist', page = 'index.html', w = 1600, h = 900, mobile = false, query = '' } = {}) {
  const srv = http.createServer((q, s) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith(path.sep)) f += 'index.html'; fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': mime[f.split('.').pop()] || 'application/octet-stream' }); s.end(d); }); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const br = await chromium.launch({ executablePath: chrome(), headless: true, args: [process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=vulkan', ...(process.platform === 'win32' ? [] : [...(process.env.VK ? ['--enable-features=Vulkan'] : []), '--ignore-gpu-blocklist']), '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
  const cx = await br.newContext(mobile ? { viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36' } : { viewport: { width: w, height: h } });
  await cx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); });   // never grab the user's real mouse during tests
  await alone(cx);
  const pg = await cx.newPage(); const log = []; pg.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') log.push(m.text().slice(0, 600)); }); pg.on('pageerror', e => log.push('PAGEERROR ' + e.stack?.slice(0, 700)));
  await pg.goto(process.env.LIVE ? process.env.LIVE + query : `http://127.0.0.1:${srv.address().port}/${page}${query}`); return { pg, log, close: async () => { await br.close(); srv.close(); } };
}
