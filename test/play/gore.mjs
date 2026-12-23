// blood: a spray and drops when something is hit, splats where they land, bursts and guts when it comes apart, all gone again after
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&creatures' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
await p.click('#go'); await W(800); ok('on foot', await land(p, ['moon', 20, 30]) === 'WALK'); await E(() => { AX.I.locked = true; AX.S.man.pitch = -.14; AX.S.god = 1; }); await W(1200);
const n = () => E(() => [AX.M.gun.BL.g.instanceCount, AX.GO.D.pools.length]);
await E(() => { AX.CR.clear(); AX.GO.clear(); window.one = AX.CR.spawn('moolump', 6, 0); }); await W(500);
await E(() => AX.CR.damage(one, 2, 1)); await W(90); let a = await n(); await p.snap('blood_hit'); ok('a hit sprays', a[0] > 4, a); await W(900); a = await n(); ok('drops leave stains', a[1] > 0, a);
await E(() => AX.CR.damage(one, 99, 1)); await W(120); await p.snap('blood_burst0'); a = await n(); ok('coming apart is much bloodier', a[0] > 30, a); await W(350); await p.snap('blood_burst1'); await W(1500); a = await n(); await p.snap('blood_after'); ok('splats on the ground', a[1] >= 4, a);
await W(9000); a = await n(); ok('the flying blood is gone again', a[0] === 0, a); await g.end();
