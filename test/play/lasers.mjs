// the ship's lasers fly ahead of you at any speed, and the row shows the six guns you carry and the found one
import { rig, ok } from './rig.mjs';
const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms); await p.click('#go'); await W(1200);
for (const [alt, boost] of [[3, 0], [12, 1], [26, 1]]) {
  await p.evaluate(a => { const s = sub('mars'); tpl('mars', s[0], s[1], a + 4, .02); }, alt); await W(500); await p.keyboard.down('w'); if (boost) await p.keyboard.down('Shift'); await W(700);
  const r = await p.evaluate(async () => { const S = AX.S, G = AX.M.gun, o = []; AX.I.lmb = true; const t0 = performance.now(); let v = 0, hot = 0; while (performance.now() - t0 < 1100) { await new Promise(requestAnimationFrame); v = Math.max(v, S.speed); hot += !!S.hot; const f = S.vel.clone().normalize(); for (const t of G.tr) if (t.t && t.laser && t.m.visible) o.push(t.p.clone().addScaledVector(t.d, t.x / 1000).sub(S.pos).dot(f) * 1000); } AX.I.lmb = false; return { v: +v.toFixed(2), hot, n: o.length, behind: o.filter(x => x < -4).length, min: Math.round(Math.min(...o)), max: Math.round(Math.max(...o)) }; });
  await p.keyboard.up('w'); if (boost) await p.keyboard.up('Shift'); ok(`lasers stay ahead at ${r.v} km/s`, r.n > 20 && r.behind === 0, r); await W(400);
}
const names = await p.evaluate(() => [...document.querySelectorAll('#ammo u')].length); ok('ten guns and a place for a found one', names === 11, names);
await g.end();
