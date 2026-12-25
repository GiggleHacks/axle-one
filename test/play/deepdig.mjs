// deepdig.mjs v1.0 - the dig as a player sees it: the light underground, ore and overdrive, the relic box, the jetpack out and the dive back down
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, K = p.keyboard, W = ms => p.waitForTimeout(ms), errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').slice(0, 300))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 600) + ' ' + (m.location()?.url || '')); });
await p.click('#go'); await W(800); ok('on foot', await land(p, [process.argv[2] || 'moon', 20, 30]) === 'WALK');
await p.evaluate(() => {
  window.st = () => { const { S, BW, DG, FL } = AX, W = [...DG.D.worlds.values()][0]; return { under: +S.under.toFixed(1), depth: +BW.B.depth.toFixed(1), drill: !!BW.B.drill, rope: !!BW.B.rope, zone: BW.B.zone, speed: +(BW.B.drill?.speed || 0).toFixed(1), chain: FL.FL.chain, od: +(FL.FL.od || 0).toFixed(2), holes: W?.F?.list.length || 0, jobs: W?.jobs.length || 0, mode: S.mode, torch: S.torchOn }; };
  window.run = async (s, until) => { for (let i = 0; i < s * 20; i++) { AX.step(.05); if (i % 8 === 0) await zz(0); if (until?.()) return true; } return !until; };
  window.drill = on => { AX.I.locked = true; AX.I.lmb = on; };
});
const E = (f, a) => p.evaluate(f, a), st = () => E(() => st()), shot = async n => { await W(450); await p.snap(n); };
await K.press('.'); await W(1200); await shot('d00_top');
await E(() => { AX.S.man.pitch = -1.2; drill(true); }); await E(() => run(4)); console.log(await st()); await shot('d01_topsoil');
await E(() => run(40, () => AX.BW.B.depth > 45)); await E(() => { AX.S.man.pitch = -.35; }); await E(() => run(2.5)); console.log(await st()); await shot('d02_45m');
await E(() => { AX.S.man.pitch = -1; }); await E(() => run(90, () => AX.BW.B.depth > 260)); await E(() => { AX.S.man.pitch = -.3; }); await E(() => run(2)); console.log(await st()); await shot('d03_260m');
await E(() => { drill(false); }); await E(() => run(2)); await E(() => { AX.S.man.pitch = .1; AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), Math.PI); }); await shot('d04_look_back'); await E(() => { AX.S.torch = false; }); await W(300); await shot('d05_no_torch'); await E(() => { AX.S.torch = true; AX.S.view = 0; }); await W(300); await shot('d06_third'); await E(() => { AX.S.view = 1; });
await K.press('m'); await W(1200); await shot('d07_map'); await K.press('m'); await W(300);
const a = await st(); await E(() => { AX.S.man.pitch = 1.3; }); await E(() => run(.3)); await K.down('e'); await E(() => run(1.1)); await K.up('e'); await E(() => run(1.2)); console.log(await st()); await shot('d08_jet'); await E(() => run(10, () => !AX.BW.B.rope && !AX.S.man.air)); await E(() => run(1)); const b = await st(); ok('the jetpack brings you out', !b.rope && b.depth === 0 && a.depth > 200, { a, b }); await shot('d09_out');
await K.press('9'); await W(40); await E(() => run(1)); ok('and dives back', (await st()).rope, await st()); await shot('d10_dive'); await E(() => run(12, () => !AX.BW.B.rope)); const c = await st(); ok('to the deepest place', c.depth > a.depth * .8, c);
ok('no errors', !errs.length, [...new Set(errs)].slice(0, 6)); await g.end();
