// flying into the ground at speed: a crater, a blast, a cloud, and it is still there to look at afterwards
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms); await p.click('#go'); await W(900);
const at = await p.evaluate(() => { const s = sub('moon'); return [s[0] + 8, s[1] + 38]; });
await p.evaluate(a => { tpl('moon', a[0], a[1], 9, -1.25); }, at); await W(5000); await p.snap('crash-before');
const holes = () => p.evaluate(() => AX.DG.D.worlds.get('moon')?.F?.list.filter(c => !c.core && !c.layer).map(c => ({ r: c.r * 1000, wall: !!c.V })) || []);
ok('no hole in a world nothing has hit', (await holes()).length === 0, await holes());
await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyW');
let trail = false; const seen = () => p.evaluate(() => ({ ...AX.IM.seen(), dead: AX.S.dead, alt: +AX.S.navAlt.toFixed(3), v: +AX.S.speed.toFixed(3), hp: AX.S.hp }));
let s; for (let i = 0; i < 160; i++) { await W(150); s = await seen(); if (!trail && s.alt < 4 && s.trails.some(t => t.on && t.k > .5)) { trail = true; await p.snap('crash-0-dive'); } if (s.dead > 0) break; }
await p.keyboard.up('KeyW'); await p.keyboard.up('ShiftLeft'); ok('a boosted dive ends in a crash', s.dead > 0, s); ok('the dive drew a trail', trail, s.trails);
ok('a crater was made, one hole only', (await holes()).length === 1, await holes()); ok('the blast is going', s.blasts === 1, s);
for (const [t, k] of [[250, 1], [900, 2], [2000, 3], [3200, 4]]) { await W(t); await p.snap('crash-' + k); }
s = await seen(); ok('the crater has its walls, with dust over it', (await holes())[0].wall && s.puffs > 100, [await holes(), s]);
await W(10500); ok('a new ship, somewhere else', !(await p.evaluate(() => AX.S.dead)), await seen());
// look at it from a little way south: dist and height in metres. It sits above the middle of the screen, clear of the ship
const look = (dist, height) => p.evaluate(([dist, height]) => { const { S, M, bodies } = AX, b = bodies.moon, c = AX.DG.D.worlds.get('moon').F.list.find(c => !c.core && !c.layer), P = AX.world.planets.get(b), V = S.pos.constructor, u = new V(c.x, c.y, c.z).normalize(), n = new V(0, 1, 0).addScaledVector(u, -u.y).normalize(), at = u.clone().multiplyScalar(P.terrain(u.clone().multiplyScalar(b.R))); S.F = { b, rot: true }; S.mode = 'FLY'; S.ap = S.land = null; S.vel.set(0, 0, 0); S.k = S.boost = 0; S.pos.copy(at).addScaledVector(n, -dist / 1000).addScaledVector(u, height / 1000); const d = at.clone().addScaledVector(u, -dist * .22 / 1000).sub(S.pos).normalize(); M.lookQ(d, u, S.q); S.camQ.copy(S.q); S.vis.copy(S.q); S.cut = true; document.querySelector('#toasts').style.display = 'none'; }, [dist, height]);
for (const [d, h, name] of [[1100, 600, 'near'], [2200, 1700, 'mid'], [900, 5000, 'high']]) { await look(d, h); await W(2500); await p.snap('crater-' + name); }
await W(75000); for (const [d, h, name] of [[1000, 550, 'near-settled'], [2200, 1700, 'mid-settled']]) { await look(d, h); await W(2500); await p.snap('crater-' + name); }
await look(640, 120); await W(2500); await p.snap('crater-rim');
const depth = await p.evaluate(() => { const W = AX.DG.D.worlds.get('moon'), c = W.F.list.find(c => !c.core && !c.layer), u = new AX.S.pos.constructor(c.x, c.y, c.z).normalize().multiplyScalar(AX.bodies.moon.R), T = W.P.terrain(u); u.setLength(T); return (T - W.F.down(u.x, u.y, u.z)) * 1000; });
ok('the ground there is lower now', depth > 180 && depth < 480, depth);
await g.end();
