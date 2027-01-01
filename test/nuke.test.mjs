// the steered nuke, src/nukelaw.js
import test from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../src/nukelaw.js';
const fly = (sec, push, v = X.START) => { for (let t = 0; t < sec; t += 1 / 60) v = X.faster(v, push, 1 / 60, 1e9); return v; };
test('without Shift it stays slow enough to steer round a house', () => { assert.ok(fly(20, false) < 50); });
test('Shift makes it faster and faster, and letting go slows it down again', () => { const a = fly(2, true), b = fly(4, true), c = fly(6, true); assert.ok(b - a > a && c - b > 2 * (b - a), [a, b, c].join()); assert.ok(fly(3, false, c) < c / 2); });
test('the faster, the bigger', () => { let was = 0; for (const v of [50, 100, 400, 1500, 6000]) { const r = X.sizeOf(v); assert.ok(r > was); was = r; } assert.equal(X.sizeOf(20), 28); assert.ok(X.sizeOf(X.KILLER) > 800); });
test('a world goes within ten seconds of Shift', () => { const t = [...Array(20).keys()].find(s => fly(s, true) >= X.KILLER); assert.ok(t >= 5 && t <= 10, t); });
test('near it you die, further off it hurts less and less', () => { assert.ok(X.pain(50, 28) > 100); assert.ok(X.pain(70, 28) > X.pain(90, 28) && X.pain(90, 28) > 0); assert.equal(X.pain(200, 28), 0); });
