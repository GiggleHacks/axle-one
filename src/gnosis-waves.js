// gnosis-waves.js v3.0 - 20 alien waves (16, 32, 64, ... 4,194,304): no critters or passive ones, all kinds mixed together, escalates to unwinnable. Pure
import { rng } from './gnosis-shape.js';
export const MAX_WAVES = 20;
export const SIZES = Array.from({ length: MAX_WAVES }, (_, k) => Math.min(2 ** 22, 16 * 2 ** k));          // 16, 32, 64, 128 ... 4,194,304, as many as the server takes
export const size = k => SIZES[Math.min(MAX_WAVES - 1, Math.max(0, k))];
// Certain monsters should never invade in waves: animals (kind 'a'), passive creatures, and tiny indifferent critters (hp < 60).
export const isWaveMonster = d => !d || (d.kind === undefined && d.beh === undefined) ? true : d.kind !== 'a' && d.beh !== 'passive' && !(d.beh === 'indifferent' && (d.hp || 0) < 60);
export function order(defs, seed = 11) {
  const R = rng(seed), pool = defs.map((d, i) => [i, d]).filter(([, d]) => isWaveMonster(d));
  const use = pool.length >= 8 ? pool : defs.map((d, i) => [i, d]);
  return use.map(([i, d]) => [i, (d.hp || 1) * (.65 + R() * .7) + (d.role === 'boss' ? 400 : 0)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);          // weakest first, bosses saved for late waves
}
// Who may come in wave k (0..MAX_WAVES-1): the weaker half of them all from the first wave on, more every wave, everybody from the sixth.
export const open = (ord, k) => ord.slice(0, Math.ceil(ord.length * Math.min(1, .5 + .1 * Math.max(0, k))));
// the ones that were not there the wave before
export const waveRoster = (ord, k) => k <= 0 ? open(ord, 0) : open(ord, k).slice(open(ord, k - 1).length);
// Deals monsters like cards, so a wave is never a crowd of one kind: nobody comes twice before everybody has come once. The new ones of a wave come first.
export function dealer(ord) {
  let at = -1, deck = [];
  return (k, R = Math.random) => {
    if (!ord.length) return 0;
    if (k !== at || !deck.length) { const mix = L => { for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L; }, fresh = k !== at && k > 0 ? waveRoster(ord, k) : []; deck = [...mix(open(ord, k).filter(i => !fresh.includes(i))), ...mix([...fresh])]; at = k; }
    return deck.pop();
  };
}
// Escalate HP, speed, and damage hard so later waves are genuinely unwinnable on foot and you have to flee.
export const waveHpMul = k => k < 3 ? .45 + k * .15 : Math.min(40, .85 * 1.28 ** (k - 2));
export const waveSpdMul = k => Math.min(2.8, 1 + k * .09);
export const waveDmgMul = k => Math.min(8, 1 + Math.max(0, k - 4) * .45);
// the first 512 of a wave at most; the live ones ask size(k) and a dealer
export function wave(ord, k, R = Math.random) { const deal = dealer(ord); return Array.from({ length: Math.min(512, size(k)) }, () => deal(k, R)); }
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
