// jumping out close to Earth and getting back in: the ship is within reach when you are down, and it flies again afterwards. Land, sea, and under the sea
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, errs = [], W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); p.on('pageerror', e => errs.push(e.message)); await p.click('#go'); await W(800);
const st = () => E(() => { const S = AX.S, m = S.man; return { mode: S.mode, up: +((S.pos.length() - AX.M.groundAt(S.pos)) * 1000).toFixed(1), gap: +(m.pos.distanceTo(S.pos) * 1000).toFixed(0), sea: !!S.sea }; });
for (const [name, alt, la, lo] of [['low over land', .03, 15, 101], ['low over the sea', .03, 5, -140], ['high over the sea', .3, -10, -130]]) {
  await E(() => { const S = AX.S; if (S.sea) AX.OC.shut?.(); S.rec = null; }); await E(([la, lo]) => { AX.S.god = 1; AX.I.locked = true; tpl('earth', la, lo, 3, -.05); }, [la, lo]); await W(1500); await E(alt => { AX.S.loose = AX.S.imp = 0; AX.S.pos.setLength(AX.M.groundAt(AX.S.pos) + alt); }, alt); await W(600);
  await p.keyboard.press('j'); await W(500); await W(2500); await p.waitForFunction(() => !AX.S.rec && (AX.S.sea || !AX.S.man.air || AX.S.man.st === 'swim'), null, { timeout: 40000 }).catch(() => { }); await W(5000);
  let s = await st(); if (s.sea && s.gap > 13) { await p.keyboard.press('f'); await W(5000); s = await st(); }     // far off under water, the first F calls the ship
  ok(`${name}: the ship is within reach`, s.sea ? s.gap < 14 : s.up < 12, s);
  await E(() => { const S = AX.S, m = S.man; if (m.pos.distanceTo(S.pos) > .012) { const d = m.pos.clone().sub(S.pos).setLength(.008); m.pos.copy(S.pos).add(d); if (!S.sea) m.pos.setLength(AX.M.groundAt(m.pos)); } });
  await p.keyboard.press('f'); await W(6000); s = await st(); ok(`${name}: you get back in and are not dragged under`, (s.mode === 'FLY' || s.mode === 'LANDED') && !s.sea, s);
  const a = await E(() => AX.S.pos.toArray()); await p.keyboard.down('Space'); await p.keyboard.down('w'); await W(2500); await p.keyboard.up('w'); await p.keyboard.up('Space'); const far = await E(a => +(Math.hypot(...AX.S.pos.toArray().map((v, i) => v - a[i])) * 1000).toFixed(1), a); ok(`${name}: and it moves`, far > 20, far);
}
ok('no errors', !errs.length, errs.slice(0, 3)); await g.end();
