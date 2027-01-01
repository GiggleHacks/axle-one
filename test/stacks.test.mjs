import test from 'node:test'; import assert from 'node:assert/strict'; import * as L from '../src/stacklaw.js';
const all = []; for (let i = 0; i < 60; i++) for (let j = 0; j < 60; j++) { const q = L.at(i, j, 3); if (q) all.push(q); }
test('towers stand here and there, the same every time', () => { assert.ok(all.length > 1000 && all.length < 2200); assert.deepEqual(L.at(4, 9, 3), L.at(4, 9, 3)); assert.ok(new Set(all.map(q => q.kind)).size === 3); });
test('as built, nothing is loose', () => { for (const q of all) assert.equal(L.loose(q.B, new Set()).length, 0); });
test('take the foot away and the tower comes down', () => { const q = all.find(q => q.kind === 'tower'); assert.equal(L.loose(q.B, new Set([0])).length, q.B.length - 1); assert.equal(L.loose(q.B, new Set([q.B.length - 1])).length, 0); });
test('an arch without one stone is no arch', () => { const q = all.find(q => q.kind === 'arch'), s = q.B.findIndex(b => b.span), n = q.B.filter(b => b.span).length; assert.equal(L.loose(q.B, new Set([s])).length, n - 1); });
