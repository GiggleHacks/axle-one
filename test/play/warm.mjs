// everything the graphics card has to learn is learned on the title screen. A shader learned during play stops the game for 30 to 80 ms
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
let n = -1, last = Date.now(); const t0 = last; while (Date.now() - last < 3000 && Date.now() - t0 < 30000) { const m = await E(() => AX.R.info.programs.length); if (m !== n) { n = m; last = Date.now(); } await W(100); }
await E(() => { window.known = new Set(AX.R.info.programs.map(q => q.cacheKey)); window.fresh = () => AX.R.info.programs.filter(q => !known.has(q.cacheKey)).map(q => { known.add(q.cacheKey); const gl = AX.R.getContext(), s = (gl.getShaderSource(q.fragmentShader) || '').split('void main')[0]; return (q.name || 'own') + ': ' + [...new Set((s.match(/uniform \w+ \w+/g) || []).map(x => x.split(' ').pop()))].slice(-6).join(' '); }); });
const none = async what => { const L = await E(() => fresh()); ok('nothing new to learn: ' + what, !L.length, L); };
await p.click('#go'); await W(1500); await none('the start');
await E(async () => { AX.S.god = 1; const s = sub('moon'); tpl('moon', s[0] + 5, s[1] + 25, .05, -.05); await zz(700); AX.action('act'); await out(); }); await none('landing and stepping out');
await E(() => { AX.S.man.pitch = -1.3; gn(2); }); await W(1200); await E(() => { AX.I.lmb = true; }); await W(2500); await E(() => { AX.I.lmb = false; }); await none('blowing holes in the Moon');
for (const [k, a] of [['earth', [40.7527, -73.985, .45, -.35]], ['mars', [10, 25, .05, -.05]], ['titan'], ['saturn'], ['jupiter'], ['uranus'], ['neptune'], ['pluto'], ['mercury'], ['venus'], ['io'], ['sun']]) { await E(([k, a]) => a ? tpl(k, ...a) : tp(k, 1.5), [k, a]); await W(a ? 3500 : 1500); await none(k); }
await g.end();
