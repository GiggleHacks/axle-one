// burrow.mjs v1.1 - burrowing with the saw in the real game: down through the layers, the map, the rope back up, and clean through the Moon.
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, K = p.keyboard, W = ms => p.waitForTimeout(ms), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.click('#go'); await W(800); ok('on foot on the Moon', await land(p, ['moon', 20, 30]) === 'WALK');
await p.evaluate(() => {
  window.st = () => { const { S, M, BW, DG } = AX, m = S.man, W = [...DG.D.worlds.values()][0]; return { under: +S.under.toFixed(1), depth: +BW.B.depth.toFixed(1), drill: !!BW.B.drill, rope: !!BW.B.rope, trail: BW.B.trail.length, zone: BW.B.zone, speed: Math.round(BW.B.drill?.speed || 0), holes: W?.F?.list.length || 0, jobs: W?.jobs.length || 0, mode: S.mode, hp: S.hp }; };
  window.run = async (seconds, until) => { for (let i = 0; i < seconds * 20; i++) { AX.step(.05); if (i % 8 === 0) await zz(0); if (until?.()) return true; } return !until; };
  window.drill = on => { AX.I.locked = true; AX.I.lmb = on; };
});
const E = (f, a) => p.evaluate(f, a), st = () => E(() => st()), shot = async name => { await W(500); await p.snap(name); };
await K.press('.'); await W(1200);
await E(() => { AX.S.man.pitch = -1.3; drill(true); }); await E(() => run(2.5)); let a = await st(); ok('the saw drills in', a.drill && a.depth > 2, a); await shot('b01_topsoil');
await E(() => run(30, () => AX.BW.B.depth > 40)); a = await st(); ok('down into bedrock, the map is up', a.depth > 40 && a.trail > 3 && await E(() => !document.querySelector('#bmap').classList.contains('off')), a); await shot('b02_bedrock');
await E(() => { AX.S.man.pitch = -.35; }); await E(() => run(3)); await E(() => { AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), 1.4); }); await E(() => run(3)); await shot('b03_bend');
await E(() => { AX.S.man.pitch = -1.0; }); await E(() => run(60, () => AX.BW.B.depth > 180)); await E(() => { AX.S.man.pitch = -.25; }); await E(() => run(1.5)); a = await st(); ok('crystal caves', a.zone === 2, a); await shot('b04_crystals');
await E(() => { AX.S.man.pitch = -1.0; }); await E(() => run(60, () => AX.BW.B.depth > 700)); await E(() => { AX.S.man.pitch = -.2; }); await E(() => run(2)); a = await st(); ok('worm country', a.zone === 3, a); await shot('b05_worms');
await E(() => { drill(false); }); await E(() => run(2)); a = await st(); ok('letting go stops the drill', !a.drill && a.depth > 300, a); await E(() => { AX.S.man.pitch = .05; }); await E(() => run(6)); await shot('b06_standing');
await E(() => { AX.S.torchOn = true; }); await shot('b07_torch'); await E(() => { AX.S.torchOn = false; });
const before = await st(); await E(() => { AX.S.man.pitch = 1.3; }); await E(() => run(.3)); ok('aiming up warns you', await E(() => AX.DH.seen().warn), await E(() => AX.DH.seen())); await shot('b08_warn');
await K.press('r'); await E(() => run(.5)); ok('R does not take you out', !(await st()).rope, await st()); await K.press('e'); await E(() => run(.5)); ok('nor does a tap of E', !(await st()).rope, await st());
await K.down('e'); await E(() => run(1.1)); await K.up('e'); a = await st(); ok('holding E fires the drill hook', a.rope, a); await shot('b08_fly'); await E(() => run(.6)); await shot('b08_rope');
await E(() => run(9, () => !AX.BW.B.rope && !AX.S.man.air)); await E(() => run(1)); a = await st(); ok('back on the surface', !a.rope && a.under <= .5 && a.depth === 0, { before, a }); await shot('b09_out');
// ---- through the whole Moon
await E(() => { AX.S.man.pitch = -1.34; drill(true); });
await E(() => { window.u0 = AX.S.man.pos.clone().normalize(); });
let core = 0; for (const [name, goal] of [['b10_deepdark', 6000], ['b11_mantle', 90000], ['b12_core', 1600000]]) { await E(goal => run(150, () => AX.BW.B.depth > goal), goal); a = await st(); ok(`down to ${goal} m`, a.depth > goal && a.drill, a); await shot(name); }
core = await E(async () => { await run(150, () => AX.S.man.pos.dot(u0) < 0); return AX.S.man.pos.dot(u0) < 0; }); ok('past the middle', core, await st()); await shot('b13_past_core');
await E(() => run(240, () => !AX.BW.B.drill)); await E(() => run(5)); a = await st(); ok('out on the far side of the Moon', !a.drill && a.depth === 0 && a.mode === 'WALK', a); ok('the map says so', await E(() => document.querySelector('#bmap').textContent.includes('Out the other side')), await E(() => document.querySelector('#bmap').textContent)); await shot('b14_far_side');
await E(() => drill(false));
ok('no errors', !errs.length, errs.slice(0, 4)); await g.end();
