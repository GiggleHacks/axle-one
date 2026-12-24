// spawns.js v1 - how often things turn up. No graphics and no page needed, so it can be tested
import { role } from './hive.js';
// aliens out on their own: seconds until the first one after you arrive, until each next one, and how many at once. bako: in Bakersfield they are thick on the ground. r: 0..1
// most worlds are silent: one creature at most, now and then
export function pace(key, bako, r = 0) {
  if (bako) return { first: 5 + r * 6, next: 8 + r * 9, cap: 7 };
  if (key === 'earth') return { first: 18 + r * 25, next: 48 + r * 65, cap: 2 };
  if (role(key) === 'silent') return { first: 600 + r * 420, next: 900 + r * 600, cap: 1 };
  return { first: 110 + r * 160, next: 200 + r * 260, cap: 2 };
}
// ---------------------------------------------------------------- special weapons. Every place is worked out from names and numbers, so that everybody finds the same
export const LIE = { km: .4, chance: 13, indoors: 9, apart: 75 };          // out in the open: one square of so many km in so many in a hundred. In so many town buildings in a hundred. Down holes, never nearer each other than this, metres
export const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0; return h >>> 0; };
// the chance that a hole dug at this depth (metres of rock over its middle) has one lying in it: the deeper, the more
export const buried = m => m < 8 ? 0 : Math.min(.3, .02 + m / 700);
// and the chance that it is one of the good ones
export const prize = m => Math.max(0, Math.min(.9, m / 250));
// how good it is (the tiers of weapons.json: 0 plain, 1 good, 2 rare, 3 legendary). r: 0..1 by chance, good: as above. least: nothing worse, for places that took work to get to
export const grade = (r, good, least = 0) => Math.max(least, r < good * .16 ? 3 : r < .03 + good * .55 ? 2 : r < .4 + good * .5 ? 1 : 0);
export const holds = (key, m) => hash('ug:' + key) % 1000 < buried(m) * 1000;
// where to look in a building for a place to lay it down: points in its box [x0, y0, x1, y1] (metres), and which storey to try first
export function spots(key, box, n = 12) { let h = hash('at:' + key); const r = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 374761393 | 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; }, up = r() < .65 ? 0 : 1 + Math.floor(r() * 3); return { up, at: Array.from({ length: n }, () => [box[0] + (box[2] - box[0]) * (.1 + r() * .8), box[1] + (box[3] - box[1]) * (.1 + r() * .8)]) }; }
