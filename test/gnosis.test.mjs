// gnosis.test.mjs - Planet Gnosis: the head turned into a world, the maze inside it, and the waves
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bake, radiusAt, height, dirAt } from '../src/gnosis-shape.js';
import { maze, core, flow, floor, push, solid, base, water, deck, segments, cellOf, centre, CELL, THICK, HALF, ANTE, TOWER, LEVEL, DOOR } from '../src/cave-maze.js';
import { size, order, wave, director, step, wiped, ALARM, REST, STRATA, SEAL_AT, stratumAt, tierPool } from '../src/gnosis-waves.js';

// an octahedron whose nose (-z, the way the head model looks) sticks out twice as far
const pos = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -2], uv = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];
const idx = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 0, 4, 3, 4, 1, 3, 1, 5, 3, 5, 0, 3];

test('the mesh becomes a radius for every direction, its front at lat 0 lon 0', () => {
  const G = bake(pos, uv, idx, { w: 128, h: 64 });
  assert.ok(G.r.every(r => r > 0), 'no direction left empty');
  const at = (lat, lon) => radiusAt(G, ...dirAt(lat, lon));
  assert.ok(at(0, 0) > 1.75 && at(0, 0) <= 2, `front ${at(0, 0)}`);          // a pointed nose, sampled beside its tip
  assert.ok(Math.abs(at(0, 180) - 1) < .08, `back ${at(0, 180)}`);
  assert.ok(Math.abs(at(89, 0) - 1) < .08, `top ${at(89, 0)}`);
  const k = 32 * 128 + 64; assert.ok(G.uv[k * 2] > .9, 'the picture at the front is the nose tip');
});
test('height: follows the mesh, works without one, and is finite everywhere', () => {
  const G = bake(pos, uv, idx, { w: 128, h: 64 });
  assert.ok(height(G, 1, 0, 0, 30, 100) > height(G, -1, 0, 0, 30, 100) + 10);
  for (let lat = -90; lat <= 90; lat += 30) for (let lon = -180; lon < 180; lon += 45) for (const g of [G, null]) assert.ok(Number.isFinite(height(g, ...dirAt(lat, lon), 30)));
});
test('the maze: every cell, vault and mouth has a way to the middle', () => {
  for (let seed = 1; seed < 20; seed++) {
    const m = maze(seed), to = 7 * m.n + 7, next = flow(m, to);
    assert.ok([...next].every(x => x >= 0), `seed ${seed} has a sealed cell`);
    for (const [x, z] of [...m.mouths, ...m.vaults]) { let k = z * m.n + x, n = 0; while (k !== to && n++ < 400) k = next[k]; assert.equal(k, to); }
  }
  assert.ok(maze(7).vaults.length > 5, 'dead ends to hide things in');
});
const C = core(7);
test('the core is 240 m of terraces you can walk down: no cliffs', () => {
  assert.equal(HALF * 2, 240); assert.equal(base(0, 0), 0); assert.ok(base(115, 0) >= LEVEL * 2 - .1);
  for (let x = -119; x < 119; x += 1.7) for (let z = -119; z < 119; z += 7.3) assert.ok(Math.abs(base(x + .5, z) - base(x, z)) < .5, `steep at ${x} ${z}`);
});
test('water, bridges, caps and the tower: floor() picks what is under your feet', () => {
  assert.ok(water(C, 24, 0), 'the lake'); assert.equal(water(C, 0, 12), null);
  const w = water(C, 24, 0); assert.ok(floor(C, 24, 0, 0) > w.bed + .5, 'deep water holds you up');
  const b = C.bridges[0], mx = (b.a[0] + b.b[0]) / 2, mz = (b.a[2] + b.b[2]) / 2;
  assert.ok(Math.abs(floor(C, mx, mz, deck(b, .5) + .2) - deck(b, .5)) < .01, 'on the bridge'); assert.ok(floor(C, mx, mz, -2) < 0, 'and under it');
  const p = C.pads.find(p => !p.bounce); assert.equal(floor(C, p.x, p.z, p.y + 1), p.y); assert.ok(floor(C, p.x, p.z, base(p.x, p.z)) < p.y - 3);
  assert.ok(C.pads.some(p => p.bounce)); assert.equal(floor(C, 0, 0, TOWER.h + 1), TOWER.h);
  for (const h of C.bridges.slice(4)) { assert.equal(h.a[1], LEVEL); assert.ok(Math.abs(base(h.a[0], h.a[2]) - h.a[1]) < 1.5, 'the high bridges start on the ground'); }
});
test('walls, tower and the seal are solid; blowing the seal opens the way', () => {
  const [x0, z0, x1, z1] = segments(C.m).find(s => Math.abs(s[0]) < 90 && Math.abs(s[1]) < 90 && Math.abs(s[0]) > 50), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, y = base(mx, mz) + 1;
  assert.ok(solid(C, mx, y, mz)); assert.ok(!solid(C, mx, y + 12, mz), 'you can fly over');
  const [px, pz] = push(C, mx + .05, mz + .05, y, .4); assert.ok(Math.hypot(px - mx, pz - mz) >= THICK + .3);
  const [ox, oz] = push(C, -999, -999, 1, .4); assert.ok(Math.abs(ox) < HALF && Math.abs(oz) < HALF);
  assert.ok(solid(C, 0, 3, 0), 'the tower');
  assert.ok(solid(C, HALF, 16, 0)); assert.ok(push(C, HALF + .2, 0, 14, .4)[0] >= HALF + THICK + .39); assert.ok(push(C, HALF - .2, 0, 14, .4)[0] <= HALF - THICK - .39);
  C.open = true; assert.ok(!solid(C, HALF, 16, 0)); assert.equal(push(C, HALF + .2, 0, 14, .4)[0], HALF + .2); assert.ok(solid(C, HALF, 16, DOOR + 1)); C.open = false;
  assert.ok(push(C, HALF + 500, 99, 14, .4)[0] <= ANTE.x1);
  const c = centre(C.m, 6, 2); assert.equal(cellOf(C.m, ...c), 2 * 15 + 6);
});
test('waves grow and use every monster once before any twice', () => {
  const defs = Array.from({ length: 500 }, (_, i) => ({ hp: 10 + i })), ord = order(defs);
  assert.equal(new Set(ord).size, 500);
  const seen = new Set(); let k = 0, n = 0; while (n + size(k) <= 500) { for (const i of wave(ord, k)) seen.add(i); n += size(k); k++; }
  assert.equal(seen.size, n); assert.ok(size(3) > size(2) + 4);
  while (seen.size < 500) wave(ord, k++).forEach(i => seen.add(i));
  assert.ok(defs[wave(ord, 0)[0]].hp < 60, 'the first wave is small fry');
});
test('the director: peace, a visitor, the alarm when it is shot, waves and rests', () => {
  const d = director(), tick = (o = {}, dt = 1) => step(d, dt, { landed: true, hurt: false, left: 0, R: () => .5, ...o });
  assert.equal(tick(), null); assert.equal(d.phase, 'peace'); assert.equal(d.t, 150);
  assert.equal(tick({}, 149), null); assert.equal(tick({}, 2), 'scout');
  assert.equal(tick({}, 999), null, 'nothing more until it is shot'); assert.equal(tick({ hurt: true }), 'far');
  assert.equal(tick({}, ALARM + 1), 'wave'); assert.equal(tick({ left: 3 }), null); assert.equal(tick({ left: 0 }), 'clear'); assert.equal(d.wave, 1);
  assert.equal(tick({}, REST + 1), 'wave'); wiped(d); assert.equal(d.phase, 'rest'); assert.equal(d.wave, 1);
});
test('the way down: harder and richer with depth, the seal below it all', () => {
  assert.equal(stratumAt(0), 0); assert.equal(stratumAt(5), 1); assert.equal(stratumAt(12), 2); assert.equal(stratumAt(21), 3);
  for (let i = 1; i < STRATA.length; i++) assert.ok(STRATA[i].hard > STRATA[i - 1].hard && STRATA[i].at > STRATA[i - 1].at && STRATA[i].at < SEAL_AT);
  const L = [{ idx: 0, cr: 0 }, { idx: 1, cr: 2 }, { idx: 2, cr: 3 }, { idx: 3, cr: 1, op: 1 }];
  assert.deepEqual(tierPool(L, 1), [0]); assert.deepEqual(tierPool(L, 2), [1]); assert.deepEqual(tierPool(L, 3), [2, 3]);
});
