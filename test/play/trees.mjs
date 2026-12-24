// trees.mjs v1.0 - a ship that rams a wild tree fells it, and the game does not stop
import { rig, ok } from './rig.mjs'; const g = await rig(1), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
await p.click('#go'); await W(800);
for (const [la, lo] of [[48.3, 8.2], [47.9, 8.1], [61.5, 25.5], [-3.5, -62.5]]) { await E(([a, b]) => tpl('earth', a, b, .05), [la, lo]); await W(5000);
  const r = await E(() => { const n = AX.M.near, T = n.solid.filter(o => o.tree && !o.street); if (!T.length) return null; const t = T[0], h0 = n.hits.length; let e = ''; try { AX.M.gun.rock(t, 99, t.p.clone().normalize(), true); } catch (x) { e = x.message; } return { trees: T.length, felled: !AX.M.near.solid.includes(t), hits: [h0, AX.M.near.hits.length], e }; });
  console.log(la, lo, JSON.stringify(r)); if (r) { ok('ramming a wild tree fells it without an error', !r.e && r.felled, r); break; } }
await g.end();
