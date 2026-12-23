// flying into the ground at speed: a crater, a blast, a cloud, and it is still there to look at afterwards
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms); await p.click('#go'); await W(900);
const at = await p.evaluate(() => { const s = sub('moon'); return [s[0] + 8, s[1] + 38]; });
await p.evaluate(a => { tpl('moon', a[0], a[1], 9, -1.25); }, at); await W(5000); await p.snap('crash-before');
ok('no hole in a world nothing has hit', await p.evaluate(() => [...AX.world.planets.values()].every(P => P.u.uCrater.value.every(v => v.w === 0))));
await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW');
let trail = false; const seen = () => p.evaluate(() => ({ ...AX.IM.seen(), dead: AX.S.dead, alt: +AX.S.navAlt.toFixed(3), v: +AX.S.speed.toFixed(3), hp: AX.S.hp }));
let s; for (let i = 0; i < 160; i++) { await W(150); s = await seen(); if (!trail && s.alt < 4 && s.trails.some(t => t.on && t.k > .5)) { trail = true; await p.snap('crash-0-dive'); } if (s.dead > 0) break; }
await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft'); ok('a boosted dive ends in a crash', s.dead > 0, s); ok('the dive drew a trail', trail, s.trails);
ok('a crater was made', s.craters === 1, s); ok('the blast is going', s.blasts === 1, s);
for (const [t, k] of [[250, 1], [900, 2], [2000, 3], [3200, 4]]) { await W(t); await p.snap('crash-' + k); }
s = await seen(); ok('the crater is drawn, with dust over it', s.shown === 1 && s.puffs > 100, s);
await W(5000); ok('a new ship, somewhere else', !(await p.evaluate(() => AX.S.dead)), await seen());
// look at it from a little way south: dist and height in metres. It sits above the middle of the screen, clear of the ship
const look = (dist, height) => p.evaluate(([dist, height]) => { const { S, M, bodies } = AX, b = bodies.moon, c = [...AX.IM.field.map.get('moon')][0], P = AX.world.planets.get(b), V = S.pos.constructor, u = new V(c.x, c.y, c.z), n = new V(0, 1, 0).addScaledVector(u, -u.y).normalize(), at = u.clone().multiplyScalar(P.terrain(u.clone().multiplyScalar(b.R))); S.F = { b, rot: true }; S.mode = 'FLY'; S.ap = S.land = null; S.vel.set(0, 0, 0); S.k = S.boost = 0; S.pos.copy(at).addScaledVector(n, -dist / 1000).addScaledVector(u, height / 1000); const d = at.clone().addScaledVector(u, -dist * .22 / 1000).sub(S.pos).normalize(); M.lookQ(d, u, S.q); S.camQ.copy(S.q); S.vis.copy(S.q); S.cut = true; document.querySelector('#toasts').style.display = 'none'; }, [dist, height]);
for (const [d, h, name] of [[230, 120, 'near'], [900, 700, 'mid'], [300, 2500, 'high']]) { await look(d, h); await W(2500); await p.snap('crater-' + name); }
await W(75000); for (const [d, h, name] of [[210, 110, 'near-settled'], [900, 700, 'mid-settled']]) { await look(d, h); await W(2500); await p.snap('crater-' + name); }
await look(105, 22); await W(2500); await p.snap('crater-rim');
const depth = await p.evaluate(() => { const c = [...AX.IM.field.map.get('moon')][0], P = AX.world.planets.get(AX.bodies.moon), u = new AX.S.pos.constructor(c.x, c.y, c.z).multiplyScalar(AX.bodies.moon.R); return [(P.terrain(u) - P.bare(u)) * 1000, c.R]; });
ok('the ground there is lower now', depth[0] < -5, depth);
await g.end();
