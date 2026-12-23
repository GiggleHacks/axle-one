// the streets of a city: the picture in the ground, and what stands along the kerbs
import test from 'node:test'; import assert from 'node:assert/strict'; import { paint, crossings, furnish, onLane, S0, S1, C1 } from '../src/roads.js';
const mu = .5, H = { p: [0, 2048, 2048, 2048, 4096, 2048], hw: 4.6, way: 0, deck: 0 }, U = { p: [2048, 0, 2048, 2048, 2048, 4096], hw: 5.6, way: 0, deck: 0 }, size = 1024, at = (o, x, y) => { const q = (Math.round(y / 4 - .5) * size + Math.round(x / 4 - .5)) * 4; return [o[q] / 255 * S1 + S0, (o[q + 1] / 255 - .5) * C1, o[q + 2] / 255, o[q + 3] / 10]; };
test('two streets that cross share one crossing', () => { const X = crossings([H, U]); assert.equal(X.length, 1); assert.deepEqual(X[0].slice(0, 3), [2048, 2048, 5.6]); });
test('the picture knows the street from the pavement and the fields', () => {
  const o = paint([H, U], mu, size), mid = at(o, 1000, 2050), kerb = at(o, 1000, 2048 + 8), out = at(o, 1000, 2300); assert.ok(mid[0] > 2.5 && Math.abs(mid[1]) < 1.6, mid.join()); assert.ok(kerb[0] < mid[0] && kerb[0] > -1.5, kerb.join()); assert.ok(out[0] <= S0 + .01);
  assert.ok(at(o, 1000, 2042)[1] * at(o, 1000, 2054)[1] < 0, 'the two sides of the middle line differ'); assert.ok(at(o, 2048, 2048)[3] < .2 && at(o, 1000, 2050)[3] > 25);
});
test('parked cars stand at the kerb, off the crossing, and always the same ones', () => {
  const a = furnish([H, U], mu), b = furnish([H, U], mu); assert.deepEqual(a.cars, b.cars); assert.ok(a.cars.length / 4 > 100); for (let i = 0; i < a.cars.length; i += 4) { const [x, y] = [a.cars[i], a.cars[i + 1]], d = Math.min(Math.abs(y - 2048) * mu - H.hw, Math.abs(x - 2048) * mu - U.hw); assert.ok(d < -.5 && d > -2, 'at the kerb ' + d); assert.ok(Math.hypot(x - 2048, y - 2048) * mu > 9); }
  assert.ok(a.trees.length && a.lamps.length); assert.equal(furnish([H], mu, () => false).cars.length, 0);
});
test('traffic keeps to its side and drives without jumps', () => {
  for (const way of [0, 1]) { const T = furnish([{ ...H, way }], mu).lanes[0], o = [], p = []; onLane(T, 1, mu, p); for (let s = 1.5; s < T.len * (way ? 1 : 2) * 2; s += .5) { onLane(T, s, mu, o); const d = Math.hypot(o[0] - p[0], o[1] - p[1]) * mu; if (!way || (o[3] > .5 && p[3] > .5)) assert.ok(d < 1.6, `jumped ${d} m at ${s}`); p.splice(0, 4, ...o); } }
  const T = furnish([H], mu).lanes[0], a = onLane(T, 500, mu, []), b = onLane(T, T.len * 2 - 500, mu, []); assert.ok(a[1] > 2048 && b[1] < 2048, 'right hand side on the way out and on the way back'); assert.ok(Math.abs(a[2]) < .01 && Math.abs(Math.abs(b[2]) - Math.PI) < .01);
});
