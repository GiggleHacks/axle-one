// gnosis-waves.js v1.0 - what comes for you on Planet Gnosis and when: peace, one visitor, then waves that grow and bring new kinds until you have met them all. Pure
import { rng } from './cave-maze.js';
export const SIZES = [3, 5, 8, 14, 20, 27, 34, 42, 50, 58];          // the fourth wave is where it gets serious
export const size = k => SIZES[k] ?? Math.min(80, SIZES[9] + (k - 9) * 4);
export function order(defs, seed = 11) { const R = rng(seed); return defs.map((d, i) => [i, (d.hp || 1) * (.6 + R())]).sort((a, b) => a[1] - b[1]).map(x => x[0]); }          // the small ones first, the bosses last
export function wave(ord, k) { let s = 0; for (let j = 0; j < k; j++) s += size(j); return Array.from({ length: size(k) }, (_, i) => ord[(s + i) % ord.length]); }          // nobody twice until everybody once
export const grace = (R = Math.random) => 120 + R() * 60, ALARM = 14, REST = 30;
export const director = () => ({ phase: 'idle', t: 0, wave: 0 });
// one tick. landed: you are on foot here. hurt: the visitor has been shot. left: how many of this wave are still to kill. Returns what happens now: null, 'scout', 'far', 'wave' or 'clear'
export function step(d, dt, { landed, hurt, left, R }) {
  if (d.phase === 'idle') { if (landed) { d.phase = 'peace'; d.t = grace(R); } return null; }
  if (d.phase === 'scout') { if (!hurt) return null; d.phase = 'alarm'; d.t = ALARM; return 'far'; }
  if (d.phase === 'fight') { if (left > 0) return null; d.phase = 'rest'; d.t = REST; d.wave++; return 'clear'; }
  if ((d.t -= dt) > 0) return null;          // peace, alarm and rest are all waiting
  if (d.phase === 'peace') { d.phase = 'scout'; return 'scout'; }
  d.phase = 'fight'; return 'wave';
}
export function wiped(d) { if (d.phase === 'fight' || d.phase === 'alarm') { d.phase = 'rest'; d.t = 45; } else if (d.phase === 'scout') { d.phase = 'peace'; d.t = 45; } }          // they got you: the same wave again, after a breather

// ---------------------------------------------------------------- the way down. at: metres under the surface. hard: how much smaller your holes come out there
export const STRATA = [
  { name: 'The topsoil', at: 0, hard: 1 },
  { name: 'Skull-stone', at: 4, hard: 1.4, say: 'Layer on layer of old bone. Your shots bite less here.', rock: [[.46, .4, .31], [.2, .16, .12], [.9, .85, .7]], hab: 'underground', beasts: 2, tier: 1 },
  { name: 'The ember veins', at: 10, hard: 1.9, say: 'Warm seams glow in the walls. Something richer is down here.', rock: [[.3, .12, .07], [.1, .045, .035], [1, .55, .1]], hab: 'deep', beasts: 3, tier: 2 },
  { name: 'The burrows', at: 16, hard: 2.5, say: 'Twisting tunnels that nobody dug with a gun.', rock: [[.15, .09, .18], [.06, .04, .09], [.7, .2, 1]], hab: 'ultra_rare', beasts: 2, tier: 3 },
];
export const SEAL_AT = 22;          // metres down: below this the ground gives way into the sealed room, and no shot digs further
export const stratumAt = d => { let k = 0; for (let i = 1; i < STRATA.length; i++) if (d >= STRATA[i].at) k = i; return k; };
// weapons by how rare they are (cr 0..3, op): tier 1 common finds, 2 good ones, 3 the best there is. Returns indexes into the list
export function tierPool(list, tier) {
  const want = tier >= 3 ? w => w.cr >= 3 || w.op : tier === 2 ? w => w.cr === 2 && !w.op : w => (w.cr || 0) <= 1 && !w.op, out = []; list.forEach((w, i) => want(w) && out.push(w.idx ?? i)); return out.length ? out : list.map((w, i) => w.idx ?? i);
}
