// The sentry gun: an outline shows where it will go, it goes there, one every two seconds, and only a wall and a sentry can be built
import { rig, ok, land } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), [p] = g.P, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
await p.click('#go'); await W(800); ok('on foot', await land(p, ['moon', 20, 30]) === 'WALK'); await E(() => { AX.I.locked = true; AX.S.god = 1; }); await W(2500);
const n = () => E(() => AX.SG.here().length), tap = async k => { await p.keyboard.down(k); await W(150); await p.keyboard.up(k); await W(500); };
const seen = () => E(() => AX.SG.here().map(s => { const v = s.root.position.clone(); v.y += .7; v.project(AX.M.cam); return { x: +v.x.toFixed(2), y: +v.y.toFixed(2), front: v.z < 1, m: +(s.p.distanceTo(AX.S.man.pos) * 1000).toFixed(1) }; }));
await E(() => { AX.S.man.pitch = -.25; }); await W(400);
await tap('y'); let s = await seen(); ok('Y drops one', s.length === 1, s); ok('and it is on screen', s[0]?.front && Math.abs(s[0].x) < .9 && Math.abs(s[0].y) < .9, s); await W(1200); await p.snap('s1_dropped');
await tap('y'); ok('not another at once', await n() === 1); await W(1600); await tap('y'); ok('but two seconds later', await n() === 2);
for (let i = 0; i < 3; i++) { await W(2200); await tap('y'); } ok('and it does not get slower', await n() === 5, await n());
await E(() => { AX.SG.clear(AX.S.F.b); AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), 1.6); AX.S.man.pitch = -.3; }); await W(2500);
await tap('b'); const menu = await E(() => [...document.querySelectorAll('#build .row')[0].querySelectorAll('button')].map(b => b.textContent)); ok('only a sentry and a wall', menu.join() === '1Sentry gun,2Wall', menu);
await W(800); await p.snap('s2_outline'); await E(() => { AX.I.lmb = true; }); await W(200); await E(() => { AX.I.lmb = false; }); await W(1500);
s = await seen(); ok('a click puts it down', s.length === 1, s); ok('where you can see it', s[0]?.front && Math.abs(s[0].x) < .9 && Math.abs(s[0].y) < .9, s); await p.snap('s3_placed');
await E(() => { AX.SG.clear(AX.S.F.b); AX.S.man.pitch = -1.45; }); await W(2500); await E(() => { AX.I.lmb = true; }); await W(200); await E(() => { AX.I.lmb = false; }); await W(1500);
s = await seen(); ok('looking at your feet, it still goes in front of you', s.length === 1 && s[0].m > 1.8, s);
await tap('2'); await E(() => { AX.S.man.pitch = -.2; }); await W(600); await p.snap('s4_wall'); await E(() => { AX.I.lmb = true; }); await W(200); await E(() => { AX.I.lmb = false; }); await W(600); ok('the wall still builds', await E(() => AX.BD.B.pieces.filter(q => q.it.k === 'wall').length) === 1);
await g.end();
