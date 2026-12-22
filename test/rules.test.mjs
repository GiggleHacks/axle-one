// rules.test.mjs v1.0 - waves, health and damage, worked out without a page. node --test test/
import test from 'node:test'; import assert from 'node:assert/strict'; import { KINDS, waveSize, waveOf, hpMul, headHp, headDmg, soak } from '../src/rules.js';
const seq = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647;
test('wave sizes stay as they were', () => { assert.deepEqual([1, 5, 10, 30].map(w => waveSize(w, true)), [5, 25, 60, 60]); assert.deepEqual([1, 5, 6, 30].map(w => waveSize(w, false)), [3, 7, 8, 8]); });
test('every wave from 1 to 30 follows the rules', () => { for (const home of [true, false]) for (let w = 1; w <= 30; w++) for (let s = 1; s < 20; s++) {
  const L = waveOf(w, home, seq(s)), boss = L.filter(k => k === 'boss').length, rest = L.filter(k => k !== 'boss'), special = rest.filter(k => k !== 'floater');
  assert.equal(boss, w % 5 ? 0 : 1); assert.equal(rest.length, w % 5 ? waveSize(w, home) : Math.floor(waveSize(w, home) / 2));
  assert.ok(special.length <= rest.length / 2); for (const k of rest) assert.ok(KINDS[k].from <= w, k + ' in wave ' + w);
} });
test('a new head comes alone or in twos', () => { for (const home of [true, false]) for (const [k, w] of [['sprinter', 2], ['armoured', 4], ['spitter', 6], ['splitter', 8]]) { const n = waveOf(w, home, seq(3)).filter(x => x === k).length; assert.ok(n === 1 || n === 2, `${k} ${n}`); } });
test('health grows for ever, added up', () => { assert.equal(hpMul(10, true), 1); assert.ok(Math.abs(hpMul(20, true) - 1.8) < 1e-9); assert.equal(hpMul(6, false), 1); assert.ok(Math.abs(hpMul(16, false) - 1.8) < 1e-9); });
test('boss health', () => { const b = headHp('boss', 5, true); assert.equal(headHp('boss', 10, true), b * 1.5); assert.equal(headHp('boss', 15, true), b * 2); assert.ok(Math.abs(headHp('boss', 5, false) - b * .6) < 1e-9); });
test('gun damage is what it was', () => { assert.deepEqual([[0, 5], [2, 2], [3, 1], [8, 1], [10, 1], [11, 2], [12, 2], [13, 3], [14, 1]].map(a => headDmg(...a)), [5, 12, 2.5, 4, 2.2, 10, 40, 12, 3]); });
test('a helmet soaks, a kick or a direct BFG takes it off', () => { const h = { kind: 'armoured', helm: true, max: 6 }; assert.ok(Math.abs(soak(h, 10, 2, 1).dmg - 1.5) < 1e-9); assert.deepEqual(soak(h, 3, 14, 1), { dmg: 0, pop: true }); assert.deepEqual(soak(h, 40, 12, 2), { dmg: 0, pop: true }); assert.equal(soak(h, 20, 12, 1).pop, false); assert.deepEqual(soak({ ...h, helm: false }, 3, 14, 1), { dmg: 3, pop: false }); });
test('one BFG shot takes at most half a boss', () => { const h = { kind: 'boss', helm: false, max: 600 }; assert.equal(soak(h, 40, 12, 2).dmg, 150); assert.equal(soak(h, 9999, 13, 50).dmg, 150); });
