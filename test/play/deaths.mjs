// how animals die: hit reactions, falling over, flying, swelling, bursting into their own parts, and everything cleaned up after
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&creatures' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
await p.click('#go'); await W(800); ok('on foot', await land(p, ['moon', 20, 30]) === 'WALK'); await E(() => { AX.I.locked = true; AX.S.man.pitch = -.12; AX.S.god = 1; }); await W(800);
for (const [k, way] of [['moolump', 'topple'], ['snort', 'swell'], ['fluff', 'fly'], ['moolump', 'burst']]) {
  await E(([k, w]) => { AX.CR.clear(); const c = AX.CR.spawn(k, 6.5, 0); c.K.way = w === 'burst' ? '' : w; window.one = c; }, [k, way]); await W(400); const hurt = await E(() => { AX.CR.damage(one, 10, 1); return one.kv?.length() > .5; }); if (way === 'topple') ok('a hit shoves it', hurt); await E(w => { const c = one; if (w === 'burst') AX.CR.damage(c, 2, 2); else AX.CR.damage(c, 10, c.hp + .01); delete c.K.way; }, way);
  for (const [i, t] of [180, 420, 500].entries()) { await W(t); await p.snap(`d_${k}_${way}_${i}`); } ok(`${k}: ${way}`, await E(w => AX.GO.D.ways[w] > 0, way), await E(() => ({ ways: AX.GO.D.ways, parts: AX.GO.D.parts.length })));
}
ok('burst into parts', await E(() => AX.GO.D.parts.length) > 8, await E(() => AX.GO.D.parts.length)); await W(9500); ok('parts are gone again', await E(() => AX.GO.D.parts.length + AX.GO.D.dying.length) === 0, await E(() => AX.GO.D.parts.length));
await g.end();
