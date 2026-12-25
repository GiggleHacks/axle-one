// drillhook.mjs v1.0 - the way out of a deep hole in the real game: the warning when you aim back up it, hold E, and the drill hook winches you out. R stays reload
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, K = p.keyboard, W = ms => p.waitForTimeout(ms), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.click('#go'); await W(800); ok('on foot on the Moon', await land(p, ['moon', 20, 30]) === 'WALK');
await p.evaluate(() => {
  window.st = () => { const { S, M, BW, DH } = AX; return { depth: +BW.B.depth.toFixed(1), rope: BW.B.rope?.kind || '', t: +(BW.B.rope?.t || 0).toFixed(2), mode: S.mode, air: S.man.air, gun: S.gun, w: M.gun.want, ...DH.seen() }; };
  window.run = async (seconds, until) => { for (let i = 0; i < seconds * 20; i++) { AX.step(.05); if (i % 8 === 0) await zz(0); if (until?.()) return true; } return !until; };
  window.drill = on => { AX.I.locked = true; AX.I.lmb = on; };
});
const E = (f, a) => p.evaluate(f, a), st = () => E(() => st()), run = s => E(s => run(s), s), look = x => E(x => { AX.S.man.pitch = x; }, x), shot = async name => { await W(350); await p.snap(name); };
await K.press('.'); await W(1200); await look(-1.3); await E(() => drill(true)); await E(() => run(40, () => AX.BW.B.depth > 120)); await E(() => drill(false)); await run(2);
await K.press('1'); await W(900); await run(1); let a = await st(); ok('deep in a hole, machine gun in hand', a.depth > 60 && a.w === 0, a);
await look(-.5); await run(.3); a = await st(); ok('looking down: no warning, only how to get out', !a.aimed && !a.warn && /AIM BACK/.test(a.box), a); await shot('h01_idle');
await K.press('e'); await run(.4); ok('E away from the way out is the flashlight, not the hook', !(await st()).rope, await st());
await look(1.3); await run(.3); a = await st(); ok('aiming up warns you', a.aimed && a.warn && /PULLS YOU ALL THE WAY OUT/.test(a.box), a); await shot('h02_warn');
await E(() => { AX.M.gun.n[0] = 3; }); await K.press('r'); await run(1.5); a = await st(); ok('R reloads and does not take you out', !a.rope && a.depth > 60 && await E(() => AX.M.gun.n[0] > 3), a);
await K.press('e'); await run(.5); ok('a tap of E does not fire it', !(await st()).rope, await st());
await K.down('e'); await run(.45); a = await st(); ok('the bar fills while E is held', a.charge > .2 && a.charge < .8 && !a.rope, a); await shot('h03_charge');
await run(.5); await K.up('e'); a = await st(); ok('held: the drill is off the gun', a.rope === 'out' && a.w === 5 && /HOLD ON/.test(a.box), a);
await run(.05); await shot('h04_fly'); await E(() => run(3, () => AX.BW.B.rope?.t > AX.BW.B.rope?.cast + .15)); await shot('h05_hooked');
await E(() => run(20, () => !AX.BW.B.rope || AX.BW.B.rope.s > AX.BW.B.rope.len * .25)); await shot('h06_pull');
await E(() => run(20, () => !AX.BW.B.rope || AX.BW.B.rope.s > AX.BW.B.rope.len * .93)); await shot('h07_rim');
await E(() => run(20, () => !AX.BW.B.rope)); await run(.1); await shot('h08_release'); await E(() => run(8, () => !AX.S.man.air)); await run(1.5);
a = await st(); ok('out on the ground, your gun back', !a.rope && a.depth === 0 && a.mode === 'WALK' && !a.air && a.w === 0 && !a.box, a); await shot('h09_out');
// a shallow slanted hole, and the way back is along the tunnel, not straight up
await K.press('.'); await W(900); await look(-.7); await E(() => drill(true)); await E(() => run(30, () => AX.BW.B.depth > 25)); await E(() => drill(false)); await run(2);
await E(() => { const m = AX.S.man; m.h.negate(); m.pitch = .6; }); await run(.4); a = await st(); ok('turning round to face back up a slanted tunnel warns too', a.depth > 4 && a.aimed, a); await shot('h10_slant');
await K.down('e'); await run(1.1); await K.up('e'); await E(() => run(20, () => !AX.BW.B.rope)); await E(() => run(8, () => !AX.S.man.air)); await run(1); a = await st(); ok('and takes you out', !a.rope && a.depth === 0, a);
ok('no errors', !errs.length, errs.slice(0, 4)); await g.end();
