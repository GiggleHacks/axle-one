// how drivers react, and how the police find the way
import test from 'node:test'; import assert from 'node:assert/strict'; import * as T from '../src/traffic.js'; import { furnish, onWalk, PROP } from '../src/roads.js';
const me = { x: 0, y: 0, dx: 1, dy: 0, w: 1.8, l: 4.5, v: 13 };
test('an open road: he drives on as he likes', () => { const o = T.look(me, [{ x: -10, y: 0, r: 1 }, { x: 20, y: 9, r: 1 }, { x: 900, y: 0, r: 1 }]); assert.equal(o.u, 13); assert.equal(o.lat, 0); assert.equal(o.block, false); });
test('somebody right in front of the bumper: he stops', () => { const o = T.look(me, [{ x: 3, y: 0, r: .5 }]); assert.equal(o.u, 0); assert.ok(o.block); });
test('further ahead he slows down and swings round, to the free side', () => { const a = T.look(me, [{ x: 14, y: -.8, r: .5 }]), b = T.look(me, [{ x: 14, y: .8, r: .5 }]); assert.ok(a.u < 13 && a.u > 2); assert.ok(a.lat < 0, 'it stands to the right, he goes left'); assert.ok(b.lat > 0 && b.lat <= T.RIGHT); });
test('behind another car he only slows to its speed', () => { const o = T.look(me, [{ x: 8, y: 0, r: 1, vx: 6, vy: 0, car: 1 }]); assert.ok(o.u >= 6 && o.u < 13); assert.equal(o.lat, 0); });
test('a shot is heard near by, not far off, and a blast frightens more', () => { assert.equal(T.scare('shot', 130, 120), 0); assert.ok(T.scare('shot', 10, 120) > T.scare('shot', 100, 120)); assert.ok(T.scare('blast', 50, 120) > T.scare('shot', 50, 120)); });
test('frightened he races off, calm again he falls back into the clock', () => {
  const d = T.frighten(T.driver(), 1, .9); for (let i = 0; i < 60; i++) T.step(d, 10, { u: T.wants(d, 10), lat: 0, block: false }, .05); assert.ok(d.off > 10 && d.u > 15); for (let i = 0; i < 6000 && !T.calm(d); i++) T.step(d, 10, { u: T.wants(d, 10), lat: 0, block: false }, .05); assert.ok(T.calm(d), JSON.stringify(d));
  const f = T.frighten(T.driver(), 1, .1); assert.equal(T.wants(f, 10), 0, 'this one stamps on the brake');
});
test('kept waiting he blows the horn, but not without end', () => { const d = T.driver(); let n = 0; for (let i = 0; i < 400; i++) if (T.step(d, 10, { u: 0, lat: 0, block: true }, .05)) n++; assert.ok(n >= 2 && n < 10, n); });
test('the way through the streets goes round the block', () => {
  const W = T.web([[0, 0, 100, 0], [100, 1, 100, 100], [0, 0, 0, 100, 0, 300], [0, 300, 100, 300]]), r = T.route(W, T.nearest(W, 0, 299), T.nearest(W, 99, 99)), xy = r.map(i => [W.X[i], W.Y[i]]); assert.deepEqual(xy, [[0, 300], [0, 100], [0, 0], [100, 0], [100, 100]]); const L = T.web([[0, 0, 10, 0], [500, 0, 510, 0]]); assert.equal(T.route(L, 0, 2), null);
});
const mu = .5, H = { p: [0, 2048, 2048, 2048, 4096, 2048], hw: 5.6, way: 0, deck: 0 }, U = { p: [2048, 0, 2048, 2048, 2048, 4096], hw: 5.6, way: 0, deck: 0 }, F = furnish([H, U], mu);
test('street furniture stands on the pavement, off the crossing, always the same', () => {
  assert.deepEqual(F.props, furnish([H, U], mu).props); const seen = new Set(); for (let i = 0; i < F.props.length; i += 4) { const x = F.props[i], y = F.props[i + 1], k = Math.floor(F.props[i + 3]), d = Math.min(Math.abs(y - 2048), Math.abs(x - 2048)) * mu - 5.6; seen.add(k); assert.ok(d > .3 && d < 3.3, `kind ${k} is ${d} m from the kerb`); } for (const k of ['hydrant', 'bin', 'bench', 'signal', 'mail']) assert.ok(seen.has(PROP[k]), k);
  let n = 0; for (let i = 3; i < F.props.length; i += 4) if (Math.floor(F.props[i]) === PROP.signal) n++; assert.equal(n, 4, 'one light for every way into the crossing');
});
test('ramps stand in the parking strip with room in front, never where a building is', () => {
  assert.ok(F.ramps.length >= 4); for (let i = 0; i < F.ramps.length; i += 4) { const x = F.ramps[i], y = F.ramps[i + 1], a = F.ramps[i + 2]; assert.ok(Math.min(Math.abs(y - 2048), Math.abs(x - 2048)) * mu < 5.6); for (let j = 0; j < F.cars.length; j += 4) { const dx = (F.cars[j] - x) * mu, dy = (F.cars[j + 1] - y) * mu, al = dx * Math.cos(a) + dy * Math.sin(a), si = Math.abs(dy * Math.cos(a) - dx * Math.sin(a)); assert.ok(!(al > -26 && al < 34 && si < 2.2), 'a car parked in the run up'); } }
  assert.equal(furnish([H, U], mu, () => false).ramps.length, 0);
});
test('the pavement runs beside the street on both sides', () => { const R = F.roads[0], a = onWalk(R, 100, 1, 2, mu, []), b = onWalk(R, 100, -1, 2, mu, []); assert.ok(Math.abs((a[1] - 2048) * mu - 7.6) < .01 && Math.abs((b[1] - 2048) * mu + 7.6) < .01); });
