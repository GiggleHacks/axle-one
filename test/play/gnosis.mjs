// gnosis.mjs - Planet Gnosis in the real game: bright underfoot, few props, many creatures. node test/play/gnosis.mjs
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliensX' }), p = g.pg, W = ms => p.waitForTimeout(ms); await p.click('#go'); await W(1500);
await p.evaluate(() => { window.gnAt = (la, lo, up = .05, pitch = -.1) => { const b = AX.bodies.gnosis, P = AX.world.planets.get(b), D = Math.PI / 180, u = new AX.S.pos.constructor(Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), -Math.cos(la * D) * Math.sin(lo * D)); const r = P ? P.exact(u) : b.R * 1.3; tpl('gnosis', la, lo, r - b.R + up, pitch); }; });
await p.evaluate(() => gnAt(10, 90, 40, -1)); await W(6000); await p.snap('gn_40km'); await p.evaluate(() => gnAt(10, 90, 12, -.8)); await W(4000); await p.snap('gn_12km');
for (const [n, la, lo] of [['a', 10, 90], ['b', 10, -90], ['c', -30, 0], ['d', 60, 180]]) {
  await p.evaluate(([a, b]) => gnAt(a, b), [la, lo]); await W(4000); await p.evaluate(() => AX.action('act')); console.log(await p.evaluate(() => out())); await W(2500); await p.snap('gn_' + n);
  console.log(n, JSON.stringify(await p.evaluate(() => ({ mode: AX.S.mode, alt: AX.S.navAlt, lit: AX.world.lit, sun: AX.world.sun.intensity }))));
}
await g.end();
