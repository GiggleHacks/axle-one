// the land is levelled to meet the hand made places, and left alone everywhere else
import test from 'node:test'; import assert from 'node:assert/strict'; import { PLACES, level, hides, kept } from '../src/sites.js';
const D = Math.PI / 180, R = 6371, radius = la => R * (1 - Math.sin(la * D) ** 2 / 298), tile = (la, lo, z) => { const n = 2 ** z; return [(lo + 180) / 360 * n, (1 - Math.asinh(Math.tan(la * D)) / Math.PI) / 2 * n]; };
test('flat under and around each place at every depth it is drawn in, untouched far off', () => { for (const s of PLACES) for (const z of [12, 13]) { const [x, y] = tile(s.lat, s.lon, z), d = new Int16Array(65536).fill(90), o = level(d, z, x | 0, y | 0, radius), i = (x % 1 * 256 | 0) + (y % 1 * 256 | 0) * 256; assert.ok(Math.abs(o[i] - s.up) < .4, `${s.key} ${z} ${o[i]}`); assert.ok(o.some(v => v === 90), 'the rest stays'); assert.ok(o.every(v => v > 89 && v < 127)); assert.equal(d[i], 90, 'the original is not changed'); } });
test('other tiles come back as they are', () => { const d = new Int16Array(65536).fill(5); for (const [z, x, y] of [[13, 100, 100], [5, 5, 12], [0, 0, 0], [13, 1387, 3236]]) assert.equal(level(d, z, x, y, radius), d); });
test('only buildings inside make way', () => { const s = PLACES[0]; assert.ok(hides(s, s.lat, s.lon)); assert.ok(hides(s, s.lat + .0015, s.lon - .002)); assert.ok(!hides(s, s.lat + .0017, s.lon)); assert.ok(!hides(s, s.lat, s.lon + .0023)); });
test('the landmarks stay whole; downtown, right beside them and everywhere else the ground can be blown up', () => {
  const at = (la, lo, r = 6371.1) => ({ x: r * Math.cos(la * D) * Math.cos(lo * D), y: r * Math.sin(la * D), z: -r * Math.cos(la * D) * Math.sin(lo * D) });
  for (const s of PLACES) { assert.equal(kept(at(s.lat, s.lon)), !s.hole, s.key); assert.equal(kept(at(s.lat, s.lon, 6371.05)), !s.hole, 'also below ground'); assert.ok(!kept(at(s.lat + .004, s.lon))); } assert.ok(!kept(at(35.37, 119.02))); assert.ok(!kept(at(-33, 151)));
});
