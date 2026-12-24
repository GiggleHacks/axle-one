// gnosis-waves.js v1.0 - what comes for you on Planet Gnosis and when: peace, one visitor (shoot it or not, it brings the others), then waves that grow and bring new kinds until you have met them all. Pure
import { rng } from './gnosis-shape.js';
export const SIZES = [8, 14, 22, 32, 42, 54, 66, 78, 90, 104];          // there are a lot of them
export const size = k => SIZES[k] ?? Math.min(150, SIZES[9] + (k - 9) * 6);
export function order(defs, seed = 11) { const R = rng(seed); return defs.map((d, i) => [i, (d.hp || 1) * (.6 + R())]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }          // the small ones first, the bosses last
export function wave(ord, k) { let s = 0; for (let j = 0; j < k; j++) s += size(j); return Array.from({ length: size(k) }, (_, i) => ord[(s + i) % ord.length]); }          // nobody twice until everybody once
export const grace = (R = Math.random) => 30 + R() * 30, ALARM = 8, REST = 16;
export const director = () => ({ phase: 'idle', t: 0, wave: 0 });
// one tick. landed: you are on foot here. hurt: the visitor has been shot. left: how many of this wave are still to kill. Returns what happens now: null, 'scout', 'far', 'wave' or 'clear'
export function step(d, dt, { landed, hurt, left, R }) {
  if (d.phase === 'idle') { if (landed) { d.phase = 'peace'; d.t = grace(R); } return null; }
  if (d.phase === 'scout') { if (!hurt && (d.wait = (d.wait || 0) + dt) < 25) return null; d.wait = 0; d.phase = 'alarm'; d.t = ALARM; return 'far'; }
  if (d.phase === 'fight') { if (left > 0) return null; d.phase = 'rest'; d.t = REST; d.wave++; return 'clear'; }
  if ((d.t -= dt) > 0) return null;          // peace, alarm and rest are all waiting
  if (d.phase === 'peace') { d.phase = 'scout'; return 'scout'; }
  d.phase = 'fight'; return 'wave';
}
export function wiped(d) { if (d.phase === 'fight' || d.phase === 'alarm') { d.phase = 'rest'; d.t = 20; } else if (d.phase === 'scout') { d.phase = 'peace'; d.t = 20; } }          // they got you: the same wave again, after a breather

export const CROWD = 48, HERD = { tame: 32, wild: 7 };          // how many of a wave are on their feet at once, and how many wander about besides
// weapons by how rare they are (cr 0..3, op): tier 1 common finds, 2 good ones, 3 the best there is. Returns indexes into the list
export function tierPool(list, tier) {
  const want = list[0]?.tier !== undefined ? w => tier >= 3 ? w.tier === 3 : tier === 2 ? w.tier === 2 : w.tier <= 1 : tier >= 3 ? w => w.cr >= 3 || w.op : tier === 2 ? w => w.cr === 2 && !w.op : w => (w.cr || 0) <= 1 && !w.op, out = []; list.forEach((w, i) => want(w) && out.push(w.idx ?? i)); return out.length ? out : list.map((w, i) => w.idx ?? i);
}
