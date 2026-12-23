// extra.test.mjs v1.0 - which buildings are added to the OpenStreetMap ones, and how tall they are
import test from 'node:test'; import assert from 'node:assert/strict'; import { area, guess, extras, merge } from '../src/extra.js'; import { newest } from '../src/overture.js';
const sq = (x, y, s) => [[x, y], [x + s, y], [x + s, y + s], [x, y + s], [x, y]].map(([x, y]) => ({ x, y }));
const layer = L => ({ length: L.length, feature: i => ({ type: 3, properties: L[i].p || {}, loadGeometry: () => [L[i].r] }) });
const src = (s, o) => ({ '@geometry_source': s, ...o }), base = (...r) => r.map(o => ({ rs: [o], H: 5, B: 0 }));
test('area of an outline, whichever way it runs', () => { assert.equal(area(sq(0, 0, 10)), 100); assert.equal(area(sq(0, 0, 10).reverse()), 100); });
test('takes only what OpenStreetMap does not have, and nothing underground', () => {
  const r = extras(layer([{ r: sq(0, 0, 9), p: src('OpenStreetMap') }, { r: sq(20, 0, 9), p: src('Google Open Buildings') }, { r: sq(40, 0, 9), p: src('Microsoft ML Buildings', { is_underground: true }) }]), 1);
  assert.equal(r.length, 1); assert.equal(r[0].rs[0][0].x, 20);
});
test('real height first, then floors, then a guess', () => {
  const H = p => extras(layer([{ r: sq(0, 0, 10), p: src('x', p) }]), 1)[0].H; assert.equal(H({ height: 42, num_floors: 2 }), 42); assert.equal(H({ num_floors: 5 }), 16); const g = H({}); assert.ok(g >= 2.6 && g < 6, 'guess ' + g); assert.equal(H({}), g, 'same on every visit'); assert.ok(H({ height: 5000 }) < 20, 'nonsense height ignored');
});
test('bigger outlines are guessed taller, but never as towers', () => { for (const s of [0, .5, .999]) { assert.ok(guess(40, s) < guess(300, s)); assert.ok(guess(300, s) < guess(2000, s)); assert.ok(guess(1e6, s) <= 14 && guess(1, s) >= 2.6); } });
test('no layer, or an empty one, adds nothing', () => { assert.deepEqual(extras(null, 1), []); assert.deepEqual(extras(layer([]), 1), []); });
test('outlines without a surface are skipped', () => assert.deepEqual(extras(layer([{ r: [{ x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 1 }], p: src('x') }]), 1), []));
test('added buildings never double an existing one', () => {
  const b = base(sq(100, 100, 20), sq(1000, 1000, 400)), a = base(sq(103, 103, 20), sq(1050, 1050, 10), sq(90, 90, 60), sq(200, 100, 20)), r = merge(b, a, 99);
  assert.equal(r.length, 3); assert.equal(r[2], a[3]); assert.equal(r[0], b[0]);
});
test('the cap keeps every existing building and the largest added ones', () => {
  const b = base(sq(0, 0, 5), sq(20, 0, 5)), a = base(sq(100, 0, 3), sq(200, 0, 30), sq(300, 0, 10)); assert.deepEqual(merge(b, a, 3), [...b, a[1]]); assert.deepEqual(merge(b, a, 1), b); assert.deepEqual(merge(b, a, 9).length, 5);
});
test('a crowded tile is merged quickly', () => { const g = (o, n) => base(...Array.from({ length: n }, (_, i) => sq(o + i % 150 * 27, o + (i / 150 | 0) * 27, 12))), t = performance.now(); assert.equal(merge(g(0, 20000), g(13, 20000), 1e6).length, 40000); assert.ok(performance.now() - t < 1500); });
test('newest release first, whatever order the catalogue has', () => {
  const c = r => ({ rel: 'child', href: `https://x/${r}/catalog.json` }); assert.deepEqual(newest({ latest: '2026-12-16.0', links: [{ rel: 'root', href: 'https://x/catalog.json' }, c('2026-11-18.0'), c('2026-12-16.0')] }), ['2026-12-16.0', '2026-11-18.0']); assert.deepEqual(newest({}), []);
});
