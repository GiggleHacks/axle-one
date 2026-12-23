// the flashlight looks after itself: on when it gets dark around you, even after you have switched it by hand
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); await p.click('#go'); await W(800);
ok('on foot', await land(p, ['moon', 0, 0]) === 'WALK'); await E(() => { AX.I.locked = true; AX.S.god = 1; });
// put John where the sun stands at a chosen height: h is the sine of its height above the horizon
const at = h => E(h => { const S = AX.S, m = S.man, V = m.pos.constructor, s = AX.world.sunDir.clone(); if (S.F.rot) s.applyQuaternion(S.F.b.q.clone().invert()); s.normalize(); const e = new V(0, 1, 0).addScaledVector(s, -s.y).normalize(), u = s.multiplyScalar(h).addScaledVector(e, Math.sqrt(1 - h * h)).normalize(), R = m.pos.length(); m.pos.copy(u).multiplyScalar(R); m.pos.setLength(AX.M.groundAt(m.pos)); S.pos.copy(m.pos); m.h.copy(e).addScaledVector(u, -u.dot(e)).normalize(); }, h);
const on = async () => { await W(700); return E(() => !!AX.S.torchOn); };
await at(.6); ok('off in daylight', !await on()); await at(.08); ok('on by itself when the sun gets low', await on()); await p.snap('torch_dusk');
await p.keyboard.press('e'); ok('you can switch it off', !await on()); await at(.6); await on(); await at(-.4); ok('next time it gets dark it comes on again', await on()); await p.snap('torch_night');
await p.keyboard.press('e'); await W(300); await E(() => { AX.S.mode = 'LANDED'; }); await W(800); const m = await E(() => AX.S.mode); await E(() => { AX.S.mode = 'WALK'; }); ok('and after sitting in the ship and getting out again', await on(), m); await g.end();
