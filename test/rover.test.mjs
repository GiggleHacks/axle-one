// the moon buggy's springs, src/roverlaw.js
import test from 'node:test'; import assert from 'node:assert/strict'; import * as L from '../src/roverlaw.js';
const car = y => ({ y, vy: 0, pi: 0, ro: 0, wp: 0, wr: 0 }), run = (c, g, sec, G, H = [0, 0, 0, 0], see) => { for (let t = 0; t < sec; t += 1 / 150) { const s = L.spring(c, H, 0, G, 1 / 150); see?.(c, s, t); } return c; };
for (const G of [1.62, 3.7, 9.81]) test('it comes to rest on its tyres, g ' + G, () => { const c = run(car(1), 0, 30, G); assert.ok(Math.abs(c.vy) < .02 && c.y < 0 && c.y > -.3, JSON.stringify(c)); });
test('dropped from five metres it bounces, more than once, and never gains height', () => { let ups = 0, was = 0, top = 0, hit = 0; run(car(5), 0, 20, 1.62, undefined, (c, s, t) => { if (c.vy > .6 && was <= .6) ups++; was = c.vy; if (ups) top = Math.max(top, c.y); hit = Math.max(hit, s.hit); }); assert.ok(ups >= 2, ups); assert.ok(top > .8 && top < 5, top); });
test('with one side on a rock it leans, and does not tip over', () => { const c = run(car(.2), 0, 20, 9.81, [.5, 0, .5, 0]); assert.ok(c.ro < -.05 && c.ro > -.5, c.ro); });
test('a slope under the front lifts the nose', () => { const c = run(car(.2), 0, 20, 9.81, [.4, .4, 0, 0]); assert.ok(c.pi > .05 && c.pi < .5, c.pi); });
