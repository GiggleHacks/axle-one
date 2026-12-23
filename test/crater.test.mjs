// crater.test.mjs v1.0 - crashing into a world: how hard is a crash, what hole it leaves, when a trail shows. node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../src/crater.js';
const R = 6371, at = (m, l = R) => { const a = m / 1000 / l; return { x: Math.cos(a) * l, y: Math.sin(a) * l, z: 0 }; };      // a point m metres along the ground from +x

test('only a fast hit is a crash', () => { assert.equal(C.isCrash(60), false); assert.equal(C.isCrash(249), false); assert.equal(C.isCrash(260), true); });
test('the faster you hit, the bigger the crater, within limits', () => { assert.ok(C.sizeOf(300) >= 28 && C.sizeOf(900) > C.sizeOf(400) + 30); assert.equal(C.sizeOf(50000), 120); });
test('a bowl with a raised rim that fades into the ground', () => {
  assert.ok(C.profile(0) < -.25); assert.ok(C.profile(1) > .05); assert.equal(C.profile(C.EDGE), 0); assert.equal(C.profile(9), 0);
  for (let x = 0; x < 1.99; x += .01) assert.ok(Math.abs(C.profile(x + .01) - C.profile(x)) / .01 < Math.tan(40 * Math.PI / 180), 'too steep to walk out at ' + x);
});
test('the ground is lower in the middle, higher on the rim, unchanged far off and on other worlds', () => {
  const F = new C.Field(); F.add('moon', { x: 2, y: 0, z: 0 }, 60, 1, 7);
  assert.ok(Math.abs(F.dent('moon', at(0)) * 1000 - C.profile(0) * 60) < .01); assert.ok(F.dent('moon', at(60)) > .003); assert.equal(F.dent('moon', at(200)), 0); assert.equal(F.dent('earth', at(0)), 0);
});
test('a shallow crater keeps its width', () => { const F = new C.Field(); F.add('earth', { x: 1, y: 0, z: 0 }, 60, .35, 1); assert.ok(Math.abs(F.dent('earth', at(0)) * 1000 - C.profile(0) * 60 * .35) < .01); assert.ok(F.dent('earth', at(60)) > 0); });
test('old craters go when there are too many', () => { const F = new C.Field(); let gone = 0; for (let i = 0; i < C.MAX + 3; i++) gone += F.add('mars', { x: 1, y: i, z: 0 }, 40, 1, i).dropped.length; assert.equal(F.of('mars').length, C.MAX); assert.equal(gone, 3); });
test('the same hole told twice is one hole', () => { const F = new C.Field(), p = { x: 1, y: 2, z: 3 }; const a = F.add('moon', p, 50, 1, 9), b = F.add('moon', p, 50, 1, 9); assert.equal(F.of('moon').length, 1); assert.equal(b.c.id, a.c.id); assert.equal(b.dropped.length, 0); F.add('moon', p, 50, 1, 10); assert.equal(F.of('moon').length, 2, 'a second crash on the same spot digs deeper'); });
test('boost and a steep nose-down is a dive; anything gentler is not', () => {
  const d = { boost: 1, k: 1, nose: -.8, stand: false }; assert.equal(C.diving(d), true);
  for (const o of [{ boost: 0 }, { k: 0 }, { nose: -.3 }, { nose: .9 }, { stand: true }]) assert.equal(C.diving({ ...d, ...o }), false, JSON.stringify(o));
});
test('a trail shows on fast ships near a world only', () => {
  assert.equal(C.trailK(.05, 1, R), 0); assert.equal(C.trailK(.9, 1, R), 1); assert.ok(C.trailK(5, 2000, R) > .9); assert.equal(C.trailK(5, R * 3, R), 0); assert.equal(C.trailK(1e6, 100, R), 0, 'a jump across the map is no speed');
});
