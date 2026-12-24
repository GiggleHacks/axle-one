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
