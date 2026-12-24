// hive.js v1.0 - the rules of the nests and the bad nights: which worlds stay empty, which are worth a fight, how a wave is made up, what the chest holds, when a night goes bad. Only arithmetic: no pictures, no sound, so it can be tested. nest.js puts it into the world.
// Most worlds are silent for good. That is what makes the few others count.
import { hash, storm, stage } from './climate.js'; import { tierPool } from './gnosis-waves.js';
// nests: one square of so many km (grid), in some of them (chance). night: in every slot of so many minutes one bad night with this chance. first, more, bend: how many come in wave n, up to most. fits: who lives there
const small = d => d.h < 1.7, HIVE = { role: 'hive', nests: { grid: 3, chance: .6, pad: .2 }, night: { slot: 30, chance: .6 }, first: 5, more: 3, bend: .25, most: 60 }, UNEASY = { role: 'uneasy', nests: { grid: 26, chance: .35, pad: .2 }, night: { slot: 40, chance: .35 }, first: 3, more: 2, bend: 0, most: 24, fits: d => d.hab === 'surface' && d.hp < 350 };
export const WORLDS = {
  io: { ...HIVE, fits: d => d.beh === 'charger' && !d.fly && !d.rng }, venus: { ...HIVE, fits: d => d.role === 'brute' }, uranus: { ...HIVE, fits: d => !!d.fly }, proximab: { ...HIVE, fits: small },
  mars: UNEASY, titan: UNEASY, mercury: UNEASY,
};
export const role = key => WORLDS[key]?.role || (key === 'earth' ? 'earth' : key === 'gnosis' ? 'own' : 'silent');          // gnosis has waves of its own, and the Earth its cities

// ---------------------------------------------------------------- a wave
export const KINDS = 6, BOSS = 5, SIGNS = { nest: 25, night: 150 }, LULL = 20, HUSH = 300, SLEEP = 600, AGAIN = 1800, FOOT = 240, FAR = 300, ABOARD = 20;          // seconds, but FAR: metres from the nest
export const size = (key, n) => { const W = WORLDS[key]; return W ? Math.min(W.most, Math.floor(W.first + W.more * n + W.bend * n * n)) : 0; };
const full = key => { let n = 1; while (size(key, n) < WORLDS[key].most) n++; return n; };          // the wave from which on there are not more of them, only tougher ones
export const health = (key, n) => .6 * (1 + .08 * Math.max(0, n - full(key))), speed = n => 1.05 + .02 * Math.min(10, n);
// the six kinds of a world, the weak ones first: the list in order of health, cut into six, one out of each. Always the same ones, and none that take a minute to reach you. Gives indexes into the list
export function kinds(list, key) {
  const W = WORLDS[key]; if (!W) return []; const L = list.map((d, i) => [i, d]).filter(([, d]) => d.role !== 'boss' && d.spd >= 2 && W.fits(d)).sort((a, b) => a[1].hp - b[1].hp || a[0] - b[0]);
  return Array.from({ length: Math.min(KINDS, L.length) }, (_, k) => { const n = Math.min(KINDS, L.length), a = Math.floor(k * L.length / n), b = Math.floor((k + 1) * L.length / n); return L[a + Math.floor(hash(key + ':kind', k) * (b - a))][0]; });
}
// everybody in wave n, in the order they come. Each wave brings one new kind until you have met all six, and that one is a third of it. Every fifth has a boss, who comes last
export function wave(list, key, n) {
  const K = kinds(list, key), all = size(key, n); if (!K.length) return []; const have = Math.min(K.length, n), out = [];
  for (let i = 0; i < all; i++) out.push(K[i % 3 === 0 || have === 1 ? have - 1 : Math.floor(hash(key + ':' + n, i) * (have - 1))]);
  if (n % BOSS === 0) { const B = list.map((d, i) => [i, d]).filter(([, d]) => d.role === 'boss'); if (B.length) out[out.length - 1] = B[Math.floor(hash(key + ':boss', n) * B.length)][0]; } return out;
}
// what the chest holds after so many waves: one more gun for each, better ones from the fourth, the best from the eighth
export const chest = done => ({ guns: Math.min(10, done), tier: done >= 8 ? 3 : done >= 4 ? 2 : 1 });
export const pool = (guns, tier) => tierPool(guns, tier);

// ---------------------------------------------------------------- how it goes. what: 'nest', which lasts as long as you dare, or 'night', which is over after `last` waves
export const begin = (what, last = 0) => ({ what, last, phase: 'signs', t: SIGNS[what], n: 0, done: 0, cried: false });
export const omen = r => r?.phase === 'signs' ? Math.min(1, (SIGNS[r.what] - r.t) / Math.min(20, SIGNS[r.what] * .5)) : 0;          // how far the signs are, 0 to 1
// one tick. left: how many of this wave are still to kill. Says what happens now: null, 'cries', 'wave', 'clear' or 'over'
export function step(r, dt, left) {
  if (r.phase === 'fight') { if (left > 0) return null; r.done = r.n; if (r.last && r.n >= r.last) { r.phase = 'over'; return 'over'; } r.phase = 'lull'; r.t = LULL; return 'clear'; }
  if (r.phase === 'over') return null; r.t -= dt; if (r.phase === 'signs' && !r.cried && r.t < SIGNS[r.what] * .4) { r.cried = true; return 'cries'; }
  if (r.t > 0) return null; r.phase = 'fight'; r.n++; return 'wave';
}
// how wide the side is that they come from, radians to each side: the first wave from where you heard them, then from more and more round you
export const spread = n => Math.min(Math.PI, .45 + (n - 1) * .55);
// is this a night on which they come? The clock decides, the same for everybody on that world. ms: UTC. { id, waves } while the signs of one may start
export function night(key, ms) {
  const W = WORLDS[key]?.night; if (!W) return null; const S = { kind: 'night', slot: W.slot, chance: W.chance, omen: SIGNS.night, rise: 5, hold: [60, 60], fall: 5 }, st = storm('night:' + key, S, Math.floor(ms / 60000 / W.slot)), at = st && stage(st, ms);
  return at?.phase === 'omen' ? { id: `${key}:${st.start}`, waves: 3 + Math.floor(st.seed * 3) } : null;
}

// ---------------------------------------------------------------- what is kept in the browser: the best run of each world, and the nests you have found
export const fresh = () => ({ v: 1, best: {}, nests: [] });
const int = v => Number.isFinite(v) ? Math.max(0, Math.min(1e6, Math.floor(v))) : 0;
export function read(o) {
  const s = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) return s; for (const k in WORLDS) { const n = int(o.best?.[k]); if (n) s.best[k] = n; }
  for (const x of Array.isArray(o.nests) ? o.nests : []) if (x && typeof x.id === 'string' && WORLDS[x.b]?.nests && Array.isArray(x.p) && x.p.length === 3 && x.p.every(Number.isFinite) && !s.nests.some(y => y.id === x.id)) s.nests.push({ id: x.id, b: x.b, p: x.p }); s.nests = s.nests.slice(-40); return s;
}
export function record(s, key, done) { if (!(done > (s.best[key] || 0))) return false; s.best[key] = done; return true; }
export function found(s, id, b, p) { if (s.nests.some(x => x.id === id)) return false; s.nests.push({ id, b, p }); if (s.nests.length > 40) s.nests.shift(); return true; }
