// hive.test.mjs - the nests and the bad nights: most worlds never have any, a wave is what it should be, the chest grows, and nothing in the browser's storage can break it
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import * as H from '../src/hive.js'; import { BODIES, EXO } from '../src/data.js'; import { spots } from '../src/poi.js'; import { pace } from '../src/spawns.js';
const list = JSON.parse(fs.readFileSync('public/arsenal/monsters.json', 'utf8')), guns = JSON.parse(fs.readFileSync('public/arsenal/weapons.json', 'utf8')), hive = ['io', 'venus', 'uranus', 'proximab'], uneasy = ['mars', 'titan', 'mercury'], MIN = 60000, YEAR = 365 * 24 * 60;
test('every named world exists, and all the others are silent for a whole year', () => {
  const all = [...Object.keys(BODIES), ...Object.keys(EXO)]; for (const k of Object.keys(H.WORLDS)) assert.ok(all.includes(k), k); let silent = 0;
  for (const k of all) { if (H.WORLDS[k]) continue; if (H.role(k) === 'silent') silent++; assert.equal(H.size(k, 5), 0); assert.deepEqual(H.wave(list, k, 5), []); for (let m = 0; m < YEAR; m += 7) assert.equal(H.night(k, m * MIN), null); }
  assert.ok(silent > 25, String(silent)); for (const k of ['moon', 'pluto', 'europa']) assert.equal(H.role(k), 'silent'); assert.equal(H.role('earth'), 'earth'); assert.equal(H.role('gnosis'), 'own');
});
test('bad nights are rare, and come as often as they should', () => {
  for (const [L, lo, hi] of [[hive, 45, 55], [uneasy, 100, 130]]) for (const k of L) {
    const ids = new Set(), n = new Set(); for (let m = 0; m < YEAR / 3; m++) { const x = H.night(k, m * MIN); if (x) { ids.add(x.id); n.add(x.waves); } } const every = YEAR / 3 / ids.size; assert.ok(every > lo && every < hi, `${k}: one in ${every} minutes`); assert.deepEqual([...n].sort(), [3, 4, 5]);
  }
});
test('waves grow, then get tougher, and never go over the limit', () => {
  assert.deepEqual([1, 2, 3, 5, 10, 30].map(n => H.size('io', n)), [8, 12, 16, 26, 60, 60]); assert.deepEqual([1, 5, 11, 30].map(n => H.size('mars', n)), [5, 13, 24, 24]);
  for (const k of [...hive, ...uneasy]) for (let n = 1; n <= 30; n++) { const L = H.wave(list, k, n); assert.equal(L.length, H.size(k, n)); assert.ok(L.every(i => list[i])); assert.equal(L.filter(i => list[i].role === 'boss').length, n % 5 ? 0 : 1, `${k} ${n}`); assert.ok(H.size(k, n + 1) >= H.size(k, n) && H.health(k, n + 1) >= H.health(k, n)); if (H.size(k, n + 1) === H.size(k, n)) assert.ok(H.health(k, n + 1) > H.health(k, n), `${k} ${n} is no harder`); }
});
test('every world has six kinds of its own, the weak ones first, and one new one in each wave', () => {
  const seen = new Set(); for (const k of [...hive, ...uneasy]) {
    const K = H.kinds(list, k); assert.equal(new Set(K).size, 6, k); assert.deepEqual(K, H.kinds(list, k)); for (let i = 1; i < 6; i++) assert.ok(list[K[i]].hp >= list[K[i - 1]].hp); assert.ok(K.every(i => H.WORLDS[k].fits(list[i]) && list[i].role !== 'boss')); seen.add(K.join());
    for (let n = 1; n <= 6; n++) { const met = new Set(H.wave(list, k, n).filter(i => list[i].role !== 'boss')); assert.ok(met.has(K[n - 1]), `${k} ${n}`); for (let j = n; j < 6; j++) assert.ok(!met.has(K[j])); }
  } assert.equal(seen.size, 7);
});
test('the chest gets one more gun a wave, and better ones', () => {
  assert.deepEqual([1, 3, 4, 7, 8, 10, 25].map(n => H.chest(n)), [{ guns: 1, tier: 1 }, { guns: 3, tier: 1 }, { guns: 4, tier: 2 }, { guns: 7, tier: 2 }, { guns: 8, tier: 3 }, { guns: 10, tier: 3 }, { guns: 10, tier: 3 }]);
  const by = new Map(guns.map((w, i) => [w.idx ?? i, w])); for (const t of [1, 2, 3]) { const P = H.pool(guns, t); assert.ok(P.length >= 2 && P.every(i => by.has(i) && by.get(i).tier < 4), 'something to win, and never the Ripper'); if (t === 3) assert.ok(P.every(i => by.get(i).cr >= 3 || by.get(i).op)); }
});
test('a nest goes on as long as you dare, a night stops by itself', () => {
  for (const [what, last] of [['nest', 0], ['night', 4]]) {
    const r = H.begin(what, last), ev = []; let t = 0, first = 0; for (; t < 2000 && ev.at(-1) !== 'over' && r.n < 12; t++) { const e = H.step(r, 1, r.phase === 'fight' && t % 9 ? 3 : 0); if (e) ev.push(e); if (e === 'wave' && !first) first = t + 1; }
    assert.equal(ev[0], 'cries'); assert.equal(ev[1], 'wave'); assert.ok(Math.abs(first - H.SIGNS[what]) <= 1, 'nothing comes before the signs are over: ' + first); assert.equal(ev.includes('over'), what === 'night'); if (last) { assert.equal(r.done, 4); assert.equal(H.step(r, 1, 0), null); }
  }
  const r = H.begin('nest'); assert.equal(H.omen(r), 0); H.step(r, 24, 0); assert.equal(H.omen(r), 1); assert.ok(H.spread(1) < .5 && H.spread(20) === Math.PI);
});
test('nests stand where they stand, close together on a hive and far apart elsewhere', () => {
  const near = (k, R) => { let s = 0, n = 0; for (let i = 0; i < 200; i++) { const y = Math.sin(i * 1.7) * .9, a = i * 2.4, c = Math.sqrt(1 - y * y), L = spots(k, R, { x: c * Math.cos(a), y, z: c * Math.sin(a) }, H.WORLDS[k].nests, 60, 'n'); if (L.length) { s += L[0].km; n++; } } return s / n; };
  const io = near('io', 1821.6), mars = near('mars', 3389.5); assert.ok(io < 2.5, String(io)); assert.ok(mars > 12 && mars < 40, String(mars));
});
test('lone creatures are rarer still on a silent world', () => { for (const r of [0, 1]) { const a = pace('moon', false, r), b = pace('mars', false, r); assert.ok(a.next >= 900 && a.first > b.first * 2 && a.next > b.next * 2 && a.cap === 1 && b.cap === 2); } });
test('records: only a better run counts, and broken storage means none', () => {
  const s = H.fresh(); assert.ok(H.record(s, 'io', 4)); assert.ok(!H.record(s, 'io', 4)); assert.ok(!H.record(s, 'io', 0)); assert.ok(H.found(s, 'a', 'io', [1, 2, 3])); assert.ok(!H.found(s, 'a', 'io', [1, 2, 3])); assert.deepEqual(H.read(JSON.parse(JSON.stringify(s))), s);
  for (const o of [null, 5, 'x', [], {}, { v: 2 }, { v: 1, best: 7, nests: 'no' }, { v: 1, best: { io: 'x', moon: 9 }, nests: [null, { id: 1 }, { id: 'a', b: 'moon', p: [1, 2, 3] }, { id: 'b', b: 'io', p: [1, NaN, 3] }] }]) assert.deepEqual(H.read(o), H.fresh());
});
