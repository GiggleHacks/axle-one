// dying: the old ship blows up where you fell, and you are back in a new one, out in space beside another world. In flight and on foot
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, errs = [], W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); p.on('pageerror', e => errs.push(e.message)); await p.click('#go'); await W(800);
const st = () => E(() => ({ body: AX.S.F.b.key, mode: AX.S.mode, dead: AX.S.dead > 0, radii: +(AX.S.pos.length() / AX.S.F.b.R).toFixed(2) }));
for (const [name, foot] of [['shot down in the ship', false], ['killed on foot', true]]) {
  await E(() => { AX.I.locked = true; tpl('moon', 10, 20, .05, -.1); }); await W(1800); if (foot) { await p.keyboard.press('f'); await W(5000); await p.keyboard.press('f'); await W(2500); }
  const was = await st(); await E(() => AX.A.suicide()); await W(600); const mid = await st(); ok(`${name}: the ship goes up`, mid.dead, [was, mid]); await p.snap(`die_${foot ? 'foot' : 'ship'}`);
  await W(10000); const now = await st(); ok(`${name}: back in space, far from there`, !now.dead && now.mode === 'FLY' && now.body !== 'moon' && now.radii > 2.5, now); await p.snap(`back_${foot ? 'foot' : 'ship'}`);
}
ok('no errors', !errs.length, errs.slice(0, 3)); await g.end();
