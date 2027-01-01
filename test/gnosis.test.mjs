// gnosis.test.mjs - Planet Gnosis: the head turned into a world, the caverns inside it, and the waves
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { grid, headRadius, spotOf, height, dirAt } from '../src/gnosis-shape.js';
import { Layer, ceilingOf, bite } from '../src/hollow.js';
import { Carve, Field } from '../src/carve.js';
import { MAX_WAVES, size, isWaveMonster, order, waveRoster, open, dealer, wave, director, step, wiped, ALARM, REST, tierPool, waveHpMul } from '../src/gnosis-waves.js';

// an octahedron whose nose (-z, the way the head model looks) sticks out twice as far
const pos = [1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 1, 0, 0, -2], uv = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];
const idx = [0, 2, 4, 4, 2, 1, 1, 2, 5, 5, 2, 0, 0, 4, 3, 4, 1, 3, 1, 5, 3, 5, 0, 3];

const flat = (w, h, px) => ({ width: w, height: h, data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => px[i % 4]) });
const maps = (hi = 128) => ({ meta: { rMin: .57, rMax: 1.03 }, h: flat(16, 8, [hi, 0, 0, 255]), z: flat(16, 8, [255, 0, 0, 255]), f: flat(16, 8, [0, 0, 0, 255]) });
test('the head: its face looks down -z, its crown is north, and higher in the height map is further out', () => {
  const [, , , u, v] = spotOf(0, 0, -1); assert.ok(Math.abs(u - .5) < 1e-6 && Math.abs(v - .5) < 1e-6);
  assert.ok(spotOf(0, 1, 0)[4] < .01);
  assert.ok(headRadius(maps(200), 0, 0, -1) > headRadius(maps(100), 0, 0, -1));
});
test('height: finite everywhere, with the maps and without', () => {
  for (const g of [grid(maps(), 64, 32), null]) for (let lat = -90; lat <= 90; lat += 15) for (let lon = -180; lon <= 180; lon += 30) { const d = dirAt(lat, lon), h = height(g, d[0], d[1], d[2], 30, .002); assert.ok(Number.isFinite(h) && Math.abs(h) < 15, lat + ' ' + lon + ' ' + h); }
});

// a lumpy world to hang the caverns in
const RK = 30, ground = (x, y, z) => { const l = Math.hypot(x, y, z); return RK + 2 * Math.sin(x / l * 5) + 1.2 * Math.sin(y / l * 9 + 1) + .3 * Math.sin(z / l * 40); }, top = ceilingOf(ground);
const DEF = [.965, .9, .8, .68, .54, .39, .23].map((f, i) => ({ f, tall: 80 + 8 * i, rough: 1, posts: 1 })).concat({ mid: 1.2, tall: 230, rough: .8, posts: .5 }), L = DEF.map((o, i) => new Layer(i, o, RK, top));
const dirs = Array.from({ length: 300 }, (_, i) => { const y = 1 - 2 * (i + .5) / 300, a = i * 2.39996, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; });
test('the caverns: all the way round, one under another, never through the ground and never into each other', () => {
  for (const d of dirs) { let above = ground(...d); for (const l of L) { l.at(...d); assert.ok(l.ro < above - .02, `cavern ${l.i} comes out`); assert.ok(l.ri <= l.ro && l.ri > .3); above = l.ri; } }
  for (const l of L) { const open = dirs.filter(d => { l.at(...d); return l.ro - l.ri > .008; }).length; assert.ok(open > 220, `cavern ${l.i} is mostly rock`); }
});
test('digging meets a cavern: rock, then a roof you can shoot from below, then a floor to stand on', () => {
  const F = new Field(ground); for (const l of L) F.add(l); const d = dirs.find(d => { L[0].at(...d); return L[0].ro - L[0].ri > .04; }), at = r => d.map(v => v * r); L[0].at(...d); const { ri, ro } = L[0], T = ground(...d);
  assert.ok(F.at(...at((ri + ro) / 2))); assert.ok(!F.at(...at(ro + .005))); assert.ok(Math.abs(F.ground(...at((ri + ro) / 2), T) - ri) < .003, 'a floor');
  const c = new Carve(...at(ro + .008), .012, 7); F.add(c); assert.ok(F.at(...at(ro + .005)), 'a hole in the roof from underneath'); assert.ok(F.touching(c).includes(L[0]));
  assert.ok(Math.abs(F.ground(...at(ro + .008), T) - ri) < .003, 'and through that hole you fall to the floor'); F.drop(c); assert.ok(!F.at(...at(ro + .005)));
});
test('the way down takes a quarter of an hour or so of steady fire, with any gun', () => {
  for (const [k, gap] of [[2, .8], [12, 1.5], [26, .8]]) { let r = 32, t = 0; while (r > .3 && t < 9999) { const deep = (32 - r) * 1000; let clear = 1e9; for (const l of L) { l.at(dirs[7][0] * r, dirs[7][1] * r, dirs[7][2] * r); clear = Math.min(clear, r > l.ro ? r - l.ro : r < l.ri ? l.ri - r : 0); } r -= bite(k, deep, clear * 1000, 1, gap) * 1.25 / 1000; t += gap; } assert.ok(t > 13 * 60 && t < 24 * 60, `gun ${k}: ${(t / 60).toFixed(1)} minutes`); }
});
test('waves are big and mixed: many kinds from the first one on, everybody by the sixth, no animals', () => {
  assert.equal(MAX_WAVES, 20);
  assert.deepEqual([0, 1, 2, 3, 4, 19].map(size), [16, 32, 64, 128, 256, 4194304]);
  assert.equal(isWaveMonster({ kind: 'a', beh: 'charger', hp: 45 }), false);
  assert.equal(isWaveMonster({ kind: 'i', beh: 'passive', hp: 412 }), false);
  assert.equal(isWaveMonster({ kind: 'i', beh: 'indifferent', hp: 45 }), false);
  assert.equal(isWaveMonster({ kind: 'm', beh: 'aggressive', hp: 510 }), true);
  const defs = Array.from({ length: 121 }, (_, i) => ({ hp: 45 + i * 7, kind: 'm', beh: 'aggressive' })), ord = order(defs);
  assert.equal(new Set(ord).size, 121);
  assert.equal(open(ord, 0).length, 61); assert.equal(open(ord, 5).length, 121, 'everybody is in by wave six'); assert.ok(waveRoster(ord, 1).length > 5 && waveRoster(ord, 1).every(i => !open(ord, 0).includes(i)));
  for (let k = 0; k < MAX_WAVES; k++) { const L = wave(ord, k), n = Math.min(L.length, open(ord, k).length); assert.equal(new Set(L.slice(0, n)).size, n, 'nobody twice before everybody once, wave ' + k); assert.ok(L.every(i => open(ord, k).includes(i))); }
  const deal = dealer(ord), first = Array.from({ length: waveRoster(ord, 1).length }, () => (deal.n ??= deal(0), deal(1))); assert.deepEqual([...first].sort(), [...waveRoster(ord, 1)].sort(), 'the new ones come first');
  assert.ok(wave(ord, 0).every(i => defs[i].hp < 700), 'the strongest wait');
  assert.ok(waveHpMul(19) > waveHpMul(1) * 10, 'late waves escalate to unwinnable');
});
test('the director: peace, a visitor, the alarm when it is shot, waves and rests', () => {
  const d = director(), tick = (o = {}, dt = 1) => step(d, dt, { landed: true, hurt: false, left: 0, R: () => .5, ...o });
  assert.equal(tick(), null); assert.equal(d.phase, 'peace'); assert.equal(d.t, 45);
  assert.equal(tick({}, 44), null); assert.equal(tick({}, 2), 'scout');
  assert.equal(tick({}, 10), null, 'it looks at you for a bit'); assert.equal(tick({ hurt: true }), 'far');
  assert.equal(tick({}, ALARM + 1), 'wave'); assert.equal(tick({ left: 3 }), null); assert.equal(tick({ left: 0 }), 'clear'); assert.equal(d.wave, 1);
  assert.equal(tick({}, REST + 1), 'wave'); wiped(d); assert.equal(d.phase, 'rest'); assert.equal(d.wave, 1);
});
test('weapons by how good they are', () => {
  const L = [{ idx: 0, cr: 0 }, { idx: 1, cr: 2 }, { idx: 2, cr: 3 }, { idx: 3, cr: 1, op: 1 }];
  assert.deepEqual(tierPool(L, 1), [0]); assert.deepEqual(tierPool(L, 2), [1]); assert.deepEqual(tierPool(L, 3), [2, 3]);
});
