// gnosis-waves.js v2.0 - 20 doubling alien waves (4, 8, 16, ... 2,097,152): filters out critters/passive monsters, introduces brand-new species every wave, escalates to unwinnable. Pure
import { rng } from './gnosis-shape.js';
export const MAX_WAVES = 20;
export const SIZES = Array.from({ length: MAX_WAVES }, (_, k) => 4 * 2 ** k);          // 4, 8, 16, 32 ... 2,097,152
export const size = k => SIZES[Math.min(MAX_WAVES - 1, Math.max(0, k))];
// Certain monsters should never invade in waves: animals (kind 'a'), passive creatures, and tiny indifferent critters (hp < 60).
export const isWaveMonster = d => !d || (d.kind === undefined && d.beh === undefined) ? true : d.kind !== 'a' && d.beh !== 'passive' && !(d.beh === 'indifferent' && (d.hp || 0) < 60);
export function order(defs, seed = 11) {
  const R = rng(seed), pool = defs.map((d, i) => [i, d]).filter(([, d]) => isWaveMonster(d));
  const use = pool.length >= 8 ? pool : defs.map((d, i) => [i, d]);
  return use.map(([i, d]) => [i, (d.hp || 1) * (.65 + R() * .7) + (d.role === 'boss' ? 400 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);          // weakest first, bosses saved for late waves
}
// Every wave k (0..MAX_WAVES-1) unlocks its own fresh slice of unseen monsters from ord.
export function waveRoster(ord, k) {
  if (!ord.length) return [];
  const total = ord.length, w = Math.min(MAX_WAVES - 1, Math.max(0, k));
  const start = Math.floor(w * total / MAX_WAVES), end = Math.max(start + 1, Math.floor((w + 1) * total / MAX_WAVES));
  const fresh = ord.slice(start, Math.min(total, end));
  if (fresh.length) return fresh;
  return [ord[w % total]];
}
// Pick one monster index for wave k: mostly brand-new monsters unlocked in wave k, with a smaller mix of recent waves so each doubling wave clearly brings new aliens.
export function pickForWave(ord, k, R = Math.random) {
  if (!ord.length) return 0;
  const fresh = waveRoster(ord, k);
  if (k <= 0 || R() < .72) return fresh[Math.floor(R() * fresh.length) % fresh.length];
  const prevW = Math.max(0, k - 1 - Math.floor(R() * Math.min(k, 2)));
  const prev = waveRoster(ord, prevW);
  return prev[Math.floor(R() * prev.length) % prev.length];
}
// Escalate HP, speed, and damage hard so later waves are genuinely unwinnable on foot and you have to flee.
export const waveHpMul = k => k < 3 ? .45 + k * .15 : Math.min(40, .85 * 1.28 ** (k - 2));
export const waveSpdMul = k => Math.min(2.8, 1 + k * .09);
export const waveDmgMul = k => Math.min(8, 1 + Math.max(0, k - 4) * .45);
// Safe array helper (capped at 512 elements so callers never OOM on 2,097,152-monster waves); live directors use size(k) + pickForWave().
export function wave(ord, k, R = Math.random) {
  const n = Math.min(512, size(k)), fresh = waveRoster(ord, k);
  return Array.from({ length: n }, (_, i) => i < fresh.length ? fresh[i] : pickForWave(ord, k, R));
}
export const grace = (R = Math.random) => 30 + R() * 30, ALARM = 8, REST = 16;
export const director = () => ({ phase: 'idle', t: 0, wave: 0 });
// one tick. landed: you are on foot here. hurt: the visitor has been shot. left: how many of this wave are still to kill. Returns: null, 'scout', 'far', 'wave', 'clear', or 'victory'
export function step(d, dt, { landed, hurt, left, R }) {
  if (d.phase === 'idle') { if (landed) { d.phase = 'peace'; d.t = grace(R); } return null; }
  if (d.phase === 'scout') { if (!hurt && (d.wait = (d.wait || 0) + dt) < 25) return null; d.wait = 0; d.phase = 'alarm'; d.t = ALARM; return 'far'; }
  if (d.phase === 'fight') { if (left > 0) return null; d.wave++; if (d.wave >= MAX_WAVES) { d.phase = 'done'; return 'victory'; } d.phase = 'rest'; d.t = REST; return 'clear'; }
  if (d.phase === 'done') return null;
  if ((d.t -= dt) > 0) return null;          // peace, alarm and rest are all waiting
  if (d.phase === 'peace') { d.phase = 'scout'; return 'scout'; }
  d.phase = 'fight'; return 'wave';
}
export function wiped(d) { if (d.phase === 'fight' || d.phase === 'alarm') { d.phase = 'rest'; d.t = 20; } else if (d.phase === 'scout') { d.phase = 'peace'; d.t = 20; } }

export const CROWD = 150, HERD = { tame: 28, wild: 6 };          // massive concurrent wave crowd on screen at once
// weapons by how rare they are (cr 0..3, op): tier 1 common finds, 2 good ones, 3 the best there is. Returns indexes into the list
export function tierPool(list, tier) {
  const want = list[0]?.tier !== undefined ? w => tier >= 3 ? w.tier === 3 : tier === 2 ? w.tier === 2 : w.tier <= 1 : tier >= 3 ? w => w.cr >= 3 || w.op : tier === 2 ? w => w.cr === 2 && !w.op : w => (w.cr || 0) <= 1 && !w.op, out = []; list.forEach((w, i) => want(w) && out.push(w.idx ?? i)); if (!out.length) list.forEach((w, i) => (w.tier ?? 2) <= 2 && out.push(w.idx ?? i)); return out;          // never the Ripper (tier 4)
}
