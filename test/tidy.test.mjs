// tidy.test.mjs - where a panel goes when its own place is taken
import test from 'node:test'; import assert from 'node:assert'; import { place } from '../src/tidy.js';
const R = (l, t, w, h) => ({ l, t, r: l + w, b: t + h }), over = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
test('a free place is kept to the pixel', () => assert.deepEqual(place(R(16, 128, 200, 90), [R(300, 0, 50, 50)], 800, 600), R(16, 128, 200, 90)));
test('a taken place: the nearest free one', () => { const q = place(R(16, 116, 92, 150), [R(16, 128, 240, 210)], 503, 453); assert.ok(q && !over(q, R(16, 128, 240, 210))); });
test('hanging over the edge: back inside', () => { const q = place(R(780, 10, 60, 20), [], 800, 600); assert.ok(q.r <= 800); });
test('no room at all: null', () => assert.equal(place(R(0, 0, 90, 90), [R(0, 0, 100, 100)], 100, 100), null));
test('it stays where it stood while that is about as good', () => { const b = [R(100, 100, 100, 100)], r = R(120, 120, 40, 40), q = place(r, b, 400, 400), w = place(r, b, 400, 400, [0, -70]); assert.equal(w.t, 50); assert.ok(!over(q, b[0])); });
test('300 random windows: never on another one', () => { let s = 7; const rnd = n => (s = (s * 16807) % 2147483647) % n; for (let k = 0; k < 300; k++) { const W = 360 + rnd(1600), H = 360 + rnd(900), B = []; for (let i = 0; i < 14; i++) { const q = place(R(rnd(W), rnd(H), 40 + rnd(300), 20 + rnd(150)), B, W, H); if (!q) continue; assert.ok(!B.some(b => over(q, b))); assert.ok(q.l >= 0 && q.t >= 0 && q.r <= W && q.b <= H); B.push(q); } } });
