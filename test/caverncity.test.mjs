import test from 'node:test'; import assert from 'node:assert/strict'; import * as L from '../src/citylaw.js'; import { Carve, tube } from '../src/carve.js';
test('the same seed gives the same city, another seed another one', () => { const f = s => JSON.stringify(L.plan(s).pieces.map(p => [p.x, p.z, p.y1])); assert.equal(f(5), f(5)); assert.notEqual(f(5), f(6)); });
test('every city has a way from the plaza to the great keep, and you can walk every bridge', () => {
  for (let s = 1; s < 60; s++) { const P = L.plan(s * 7919, s % 5 === 0), pr = P.plaza.r; assert.ok(P.bridges.length > 9, `seed ${s}: ${P.bridges.length} bridges`); const b = P.bridges[0]; assert.ok(Math.hypot(b.x0, b.z0) < pr && Math.hypot(b.x1 - P.towers[0].x, b.z1 - P.towers[0].z) < 46, 'the first one goes to the keep'); assert.ok(P.pieces.length < 240);
    for (const q of P.bridges) for (let t = 0; t <= 1; t += .05) { const x = q.x0 + q.ux * q.L * t, z = q.z0 + q.uz * q.L * t, y = L.deck(q, t), f = L.floorAt(P, x, y + .01, z); assert.ok(f.top >= y - .02, `seed ${s}: a hole in the deck`); } }
});
test('floors, walls and ceilings', () => {
  const P = L.plan(42), k = P.towers[0].tiers[1]; assert.equal(L.floorAt(P, 0, 3, 0).top, 0); assert.equal(L.floorAt(P, 80, -60, 5).top <= -60, true); const o = { x: k.x + k.r - .5, y: k.y0 + 3, z: k.z }; assert.ok(L.pushOut(P, o)); assert.ok(o.x >= k.x + k.r + .37); assert.ok(L.solidAt(P, k.x, k.y0 + 3, k.z)); assert.equal(L.solidAt(P, 0, 30, 0), null); assert.equal(L.solidAt(P, 0, L.LAVA - 1, 0), true);
});
test('a terrace that gives takes all above it and its bridges along', () => {
  const P = L.plan(42), t = P.towers[0], n = P.bridges.length, g = L.fall(P, t.tiers[1]); assert.ok(t.tiers.slice(1).every(q => q.off)); assert.equal(t.tiers[0].off, false); assert.ok(g.some(q => q.bridge)); assert.ok(P.bridges.filter(b => !b.off).length < n); assert.equal(L.floorAt(P, t.x, 200, t.z).top, t.tiers[0].y1); assert.equal(L.fall(P, t.tiers[1]).length, 0);
});
test('seeds say which layer and which piece', () => { for (let i = 0; i < 10; i++) { const s = L.citySeed(i); assert.equal(L.cityOf(s, .19), i); assert.ok(tube(s) && s % 8); } assert.equal(L.cityOf(L.citySeed(3), .004), -1); for (const i of [0, 7, 239]) { assert.equal(L.pieceOf(L.pieceSeed(i), .00077), i); assert.equal(L.cityOf(L.pieceSeed(i), .19), -1); } assert.equal(L.pieceOf(L.pieceSeed(4), .002), -1); });
test('the city fits in its cavern', () => { const c = new Carve(0, 0, 0, .19, L.citySeed(2)); assert.ok(c.N >= 28, 'a smooth wall'); for (let s = 1; s < 40; s++) for (const t of L.plan(s * 31).towers) if (!t.wall) assert.ok(Math.hypot(t.x, t.z, t.y1 + 25 - L.MID) < 172, `seed ${s}`); });
