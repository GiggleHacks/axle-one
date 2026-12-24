import test from 'node:test'; import assert from 'node:assert';
import * as X from '../src/cores/radial.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} is not ${b}`);
test('a cap puts its top outwards, from every side', () => {
  for (const d of [[0, -1, 0], [0, 1, 0], [1, 0, 0], [0, 0, -1], [.6, -.6, .5]]) {
    const n = Math.hypot(...d), at = d.map(v => v / n * 60), s = X.cap({ t: 'cyl', r: 20, h: 1 }, ...at), p = d.map(v => v / n * 70), f = X.floorUnder([s], ...p); near(f.top, 61, 1e-6);
    const q = { x: d[0] / n * 60.3, y: d[1] / n * 60.3, z: d[2] / n * 60.3 }; const hit = X.pushOut([s], q); assert.ok(!hit || Math.hypot(q.x, q.y, q.z) >= 60.3 - 1e-6);
    const o = X.from(s.A, 3, 2, -4), l = X.into(s.A, o.x, o.y, o.z); near(l.x, 3); near(l.y, 2); near(l.z, -4);
  }
});
test('a band goes all the way round and the heart holds you', () => {
  const b = X.band(30, 40, 1, 0), h = X.core(15); for (let a = 0; a < 6.2; a += .7) near(X.floorUnder([b, h], Math.cos(a) * 50, 0, Math.sin(a) * 50).top, 36);
  near(X.floorUnder([b, h], 0, 50, 0).top, 15); assert.ok(X.segHit([h], { x: 0, y: 40, z: 0 }, { x: 0, y: -40, z: 0 }).k < .35);
});
