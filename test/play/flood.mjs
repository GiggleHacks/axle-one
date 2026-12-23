// flood.mjs v1.0 - a floodlight down a burrow lights up the whole cave, and the odd ones out: somebody who hides or only moves unwatched is still found, and one you ask for on the surface can be seen
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, K = p.keyboard, W = ms => p.waitForTimeout(ms), errs = []; p.on('pageerror', e => errs.push(e.message));
await p.click('#go'); await W(800); ok('on foot on the Moon', await land(p, ['moon', 20, 30]) === 'WALK');
await p.evaluate(() => {
  window.run = async (seconds, until) => { for (let i = 0; i < seconds * 20; i++) { AX.step(.05); if (i % 8 === 0) await zz(0); if (until?.()) return true; } return !until; };
  window.drill = on => { AX.I.locked = true; AX.I.lmb = on; }; localStorage.removeItem('axle.found'); document.querySelector('#toasts').style.display = 'none';
});
const E = (f, a) => p.evaluate(f, a), shot = async name => { await W(500); await p.snap(name); }, found = () => E(() => Object.keys(JSON.parse(localStorage.getItem('axle.found') || '{"n":{}}').n).length);
await E(() => { AX.S.man.pitch = -.2; }); await E(() => run(1));
await p.say('folk 1'); await E(() => run(1.2)); await shot('l_summon');
for (const [n, who] of [[62, 'a hider'], [88, 'one that moves unwatched']]) { const before = await found(); await p.say('folk ' + n); await E(() => run(.5)); ok(who + ' still gets into the book', await found() === before + 1, { before, after: await found() }); }
await K.press('.'); await W(1200); await E(() => { AX.S.man.pitch = -1.45; drill(true); }); await E(() => run(60, () => AX.BW.B.depth > 110)); await E(() => drill(false)); await E(() => run(3));
// open a cave around the bottom, then look across it with and without a floodlight
await E(() => { const m = AX.S.man; for (let i = 0; i < 9; i++) { const up = m.pos.clone().normalize(), a = i * .7, side = m.h.clone().applyAxisAngle(up, a); AX.DG.bore(m.pos.clone().addScaledVector(side, .012 + (i % 3) * .006).addScaledVector(up, .004), .009); } });
await E(() => run(4)); await E(() => { AX.S.man.pitch = .02; }); await E(() => run(1)); await shot('l_dark');
await E(() => AX.action('KeyB')); await E(() => AX.action('Digit3')); await E(() => { AX.S.man.pitch = -.28; }); await E(() => run(.6)); await E(() => AX.BD.place()); await E(() => run(.6)); await E(() => AX.action('KeyB'));
await E(() => { AX.S.man.pitch = .02; }); await E(() => run(1.5)); await shot('l_lit');
ok('the floodlight is down there and lit', await E(() => AX.DG.D.floods.length === 1 && AX.DG.D.lit > .3), await E(() => ({ floods: AX.DG.D.floods.length, lit: AX.DG.D.lit, depth: AX.BW.B.depth })));
ok('no errors', !errs.length, errs.slice(0, 4)); await g.end();
