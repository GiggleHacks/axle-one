// Quake's talk sound: when I type, when a message comes or goes, and softly when somebody else types. Server URL in argv[2]
import { rig, ok } from './rig.mjs'; const g = await rig(2, { mp: process.argv[2], query: '&noaliens' }), [a, b] = g.P, W = ms => a.waitForTimeout(ms);
for (const p of g.P) { await p.evaluate(() => { const st = AudioBufferSourceNode.prototype.start; window.played = []; AudioBufferSourceNode.prototype.start = function (...x) { if (this.buffer) played.push(this.buffer.duration); return st.apply(this, x); }; }); await p.click('#go'); }
await W(2500); ok('both online', await a.evaluate(() => AX.mp.on) && await b.evaluate(() => AX.mp.on));
const n = p => p.evaluate(() => played.filter(d => d > .15 && d < .27).length), clear = () => Promise.all(g.P.map(p => p.evaluate(() => played.length = 0)));
await clear(); await a.keyboard.press('t'); await W(200); await a.keyboard.type('hello', { delay: 120 }); await W(400);
ok('every letter I type clicks', await n(a) >= 5, await n(a)); ok('the other player hears that I am typing, once', await n(b) === 1, await n(b));
await clear(); await a.keyboard.press('Enter'); await W(700); ok('sending plays it for me', await n(a) === 1, await n(a)); ok('and for the other player', await n(b) === 1, await n(b)); ok('the words arrive', await b.evaluate(() => /hello/.test(document.querySelector('#lines').textContent))); await g.end();
