// crater.test.mjs v1.1 - crashing into a world: how hard is a crash, what hole it leaves, when a trail shows. node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../src/crater.js';
import { Carve, Field } from '../src/carve.js';
const R = 6371;
test('only a fast hit is a crash', () => { assert.equal(C.isCrash(60), false); assert.equal(C.isCrash(399), false); assert.equal(C.isCrash(410), true); });
test('the faster you hit, the bigger the crater, within limits', () => { assert.ok(C.sizeOf(410) >= 28 && C.sizeOf(900) > C.sizeOf(410) + 30); assert.ok(C.sizeOf(699) < 70 && C.sizeOf(700) >= 480, 'full speed is a nuke'); assert.equal(C.sizeOf(50000), 900); assert.ok(C.killOf(900) > 2 * C.sizeOf(900)); });
test('a fast ship smashes a building: faster than it drives, slower than it flies', () => { assert.equal(C.isRam(34), false); assert.equal(C.isRam(49), false); assert.equal(C.isRam(50), true); assert.equal(C.isRam(110), true); });
test('the harder the ram, the wider the hole, never past what the server believes', () => { assert.equal(C.ramSize(50), 8); assert.ok(C.ramSize(200) > C.ramSize(60)); assert.equal(C.ramSize(5000), 14); });
test('what a building does to the ship: through it, wheels off, the end', () => { assert.equal(C.ramEnds(60), 'through'); assert.equal(C.ramEnds(60, 2), 'through'); assert.equal(C.ramEnds(60, 11), 'through'); assert.equal(C.ramEnds(60, 12), 'bust'); assert.equal(C.ramEnds(250), 'through'); assert.equal(C.ramEnds(350), 'bust'); assert.equal(C.ramEnds(600), 'crash'); assert.equal(C.ramEnds(600, 1, .3), 'through', 'a glancing hit skids along'); });
// flat ground of radius 6371 km, the ball cut where crash() puts it
const hole = (w, u, first) => { const D = C.dish(w, u, first), h = R + D.lift; return { D, F: new Carve(u.x * h, u.y * h, u.z * h, D.r, D.seed) }; };
const ups = [[1, 0, 0], [0, 1, 0], [0, -1, 0], [.6, .48, -.64], [-.36, .8, .48], [0, 0, -1]].map(([x, y, z]) => ({ x, y, z }));
test('the crater is a shallow dish about as wide as asked, all the way round', () => {
  for (const u of ups) for (const first of [1, 500, 31337, 99999]) {
    const w = 120, { F } = hole(w, u, first), T = new Field(() => R); T.add(F);
    const depth = (R - T.down(u.x * R, u.y * R, u.z * R)) * 1000; assert.ok(Math.abs(depth - C.DEPTH * w) < 8, 'depth ' + depth);
    let ex = -u.z, ez = u.x; const l = Math.hypot(ex, ez); if (l < 1e-6) { ex = 1; ez = 0; } else { ex /= l; ez /= l; } const n = [u.y * ez, u.z * ex - u.x * ez, -u.y * ex];
    for (let i = 0; i < 16; i++) {
      const c = Math.cos(i * Math.PI / 8), d = Math.sin(i * Math.PI / 8), at = m => { const k = m / 1000, x = u.x * R + (ex * c + n[0] * d) * k, y = u.y * R + n[1] * d * k, z = u.z * R + (ez * c + n[2] * d) * k, q = (R - .0005) / Math.hypot(x, y, z); return F.has(x * q, y * q, z * q); };
      assert.ok(at(w * .65), 'no ground cut ' + (w * .65) + ' m out, way ' + i); assert.ok(!at(w * 1.3), 'cut reaches too far, way ' + i);
    }
  }
});
test('the biggest crater is a hole the other players take', () => { const D = C.dish(C.sizeOf(1e9), ups[0], 7); assert.ok(D.r * 1000 > 900 && D.r * 1000 <= C.ballOf(900) + 5, D.r); });          // the limit is ok() in src/dig.js
test('boost and a steep nose-down is a dive; anything gentler is not', () => {
  const d = { boost: 1, k: 1, nose: -.8, stand: false }; assert.equal(C.diving(d), true);
  for (const o of [{ boost: 0 }, { k: 0 }, { nose: -.3 }, { nose: .9 }, { stand: true }]) assert.equal(C.diving({ ...d, ...o }), false, JSON.stringify(o));
});
test('a trail shows on fast ships near a world only', () => {
  assert.equal(C.trailK(.05, 1, R), 0); assert.equal(C.trailK(.9, 1, R), 1); assert.ok(C.trailK(5, 2000, R) > .9); assert.equal(C.trailK(5, R * 3, R), 0); assert.equal(C.trailK(1e6, 100, R), 0, 'a jump across the map is no speed');
});
test('a soft touch lands, a hard one bounces, a harder one costs the wheels, and speed kills', () => {
  assert.equal(C.verdict(4, 20), 'land'); assert.equal(C.verdict(12, 60), 'bounce'); assert.equal(C.verdict(45, 60), 'bounce'); assert.equal(C.verdict(200, 60), 'bust'); assert.equal(C.verdict(200, 400), 'bounce', 'fast and shallow skids'); assert.equal(C.verdict(3, 200), 'land', 'a fast plane landing'); assert.equal(C.verdict(30, 800), 'bounce'); assert.equal(C.verdict(450, 0), 'crash');
  assert.equal(C.wallVerdict(20, 30), 'knock'); assert.equal(C.wallVerdict(90, 120), 'knock'); assert.equal(C.wallVerdict(350, 360), 'bust'); assert.equal(C.wallVerdict(600, 700), 'crash'); assert.equal(C.wallVerdict(310, 900), 'knock', 'glancing');
});
