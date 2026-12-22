// live.mjs v1.0 - the public site, without joining the game: the socket is blocked. node test/play/live.mjs
import { chromium } from 'playwright-core'; import os from 'os'; import path from 'path';
const URL_ = 'https://galaxy.larrywew.fun/', out = k => path.join(os.tmpdir(), 'axle-shots', k + '.jpg'); let bad = 0, n = 0; const ok = (t, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', t, JSON.stringify(x)?.slice(0, 200)); };
const br = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] });
const cx = await br.newContext({ viewport: { width: 1280, height: 720 } }); await cx.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.resolve(); }); await cx.routeWebSocket(/\/mp/, () => { });
const p = await cx.newPage(), log = []; p.on('pageerror', e => log.push(e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(URL_)) log.push(r.status() + ' ' + r.url()); });
await p.goto(URL_); await p.waitForFunction(() => window.AX && !document.querySelector('#go')?.disabled, null, { timeout: 90000 }); await p.addScriptTag({ path: 'test/play/help.js' }); const W = ms => p.waitForTimeout(ms);
ok('version 1.5.0 and one start button', await p.evaluate(() => document.body.innerText.includes('JOIN THE FIGHT') && !document.querySelector('#gf'))); await p.click('#go'); await W(1000);
ok('on foot on the Moon', await p.evaluate(async () => { tpl('moon', 20, 30, .05, .05); await zz(500); AX.action('act'); return out(); }) === 'WALK');
await p.keyboard.press('6'); await W(1500); await p.evaluate(() => { AX.I.lmb = true; }); await W(1050); await p.screenshot({ path: out('live_bfg') }); await p.evaluate(() => { AX.I.lmb = false; });
await p.keyboard.press('`'); await p.keyboard.type('version'); await p.keyboard.press('Enter'); await W(300); await p.screenshot({ path: out('live_console') }); ok('console answers', await p.evaluate(() => /AXLE ONE 1\.5\.0/.test(document.querySelector('#c-log').innerText))); await p.keyboard.press('`');
await p.keyboard.press('b'); await W(2500); ok('sentry drops', /1\/10/.test(await p.evaluate(() => document.querySelector('#horde').innerText)));
ok('no errors, no missing files', !log.length, log.slice(0, 6)); await br.close(); console.log(bad ? `${bad} of ${n} FAILED` : `all ${n} good`); process.exit(bad ? 1 : 0);
