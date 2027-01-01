import test from 'node:test'; import assert from 'node:assert/strict'; import { rank, drops, boss, WARE } from '../src/furylaw.js';
test('a streak gets a name at its milestones only', () => { assert.equal(rank(2), ''); assert.ok(rank(5)); assert.equal(rank(6), ''); assert.ok(rank(150)); assert.equal(rank(151), ''); });
test('every twelfth kill in a row drops something, otherwise about one in fourteen', () => { assert.ok(drops(12, .99)); assert.ok(!drops(0, .99)); assert.ok(!drops(7, .5)); let n = 0; for (let i = 0; i < 10000; i++) n += drops(1, i / 10000); assert.equal(n, 700); });
test('a boss every third wave', () => assert.deepEqual([...Array(9).keys()].filter(boss), [2, 5, 8])); test('four kinds', () => assert.equal(new Set(WARE.map(w => w.k)).size, 4));
