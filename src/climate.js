// climate.js v1.0 - when the weather of a world turns, and what keeps it off you. Only arithmetic: no pictures, no sound, so it can be tested. The clock is the real one (UTC), so everybody on a world stands in the same storm without a word from the server.
// slot: minutes. In each slot there is a storm with this chance, somewhere in the middle of it. omen, rise, hold, fall: seconds. The sky says so long before it starts
export const WORLDS = {
  mars: { kind: 'dust', slot: 34, chance: .42, omen: 75, rise: 50, hold: [110, 200], fall: 70 },
  titan: { kind: 'fog', slot: 40, chance: .45, omen: 60, rise: 80, hold: [150, 260], fall: 100 }, europa: { kind: 'fog', slot: 38, chance: .4, omen: 60, rise: 70, hold: [140, 240], fall: 90 }, enceladus: { kind: 'fog', slot: 36, chance: .42, omen: 60, rise: 70, hold: [140, 240], fall: 90 }, triton: { kind: 'fog', slot: 44, chance: .35, omen: 60, rise: 80, hold: [120, 220], fall: 90 }, pluto: { kind: 'fog', slot: 60, chance: .3, omen: 70, rise: 90, hold: [120, 200], fall: 110 },
  io: { kind: 'ash', slot: 30, chance: .45, omen: 70, rise: 60, hold: [120, 220], fall: 80 }, venus: { kind: 'ash', slot: 36, chance: .42, omen: 70, rise: 60, hold: [120, 220], fall: 90 },
};
const BARE = { kind: 'meteors', slot: 42, chance: .36, omen: 40, rise: 15, hold: [45, 90], fall: 25 };          // worlds without air: small stones, a minute of them
const AIR = new Set(['earth', 'venus', 'mars', 'titan', 't1e']);
// b: { key, type, d, R } as in data.js. Null: this world has no weather of ours. Earth never does
export function rules(b) { if (!b || b.key === 'earth' || b.key === 't1e' || b.type === 'star' || b.type === 'bh' || b.d?.gas) return null; return WORLDS[b.key] || (b.R > 200 && !AIR.has(b.key) ? BARE : null); }
export const hash = (s, n) => { let h = 2166136261 ^ n; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// the storm of one slot, or null: { kind, start, omen, rise, hold, fall, dir (radians), seed }. start: ms, when the first sign shows
export function storm(key, W, slot) {
  if (!W || hash(key + '?', slot) > W.chance) return null; const hold = W.hold[0] + (W.hold[1] - W.hold[0]) * hash(key + 'h', slot), all = W.omen + W.rise + hold + W.fall, free = W.slot * 60 - all; return { kind: W.kind, start: (slot * W.slot * 60 + free * (.1 + .8 * hash(key + 's', slot))) * 1000, omen: W.omen, rise: W.rise, hold, fall: W.fall, dir: hash(key + 'd', slot) * Math.PI * 2, seed: hash(key + 'x', slot) };
}
const soft = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// how it stands with one storm at a moment: omen 0 to 1 (the signs), k 0 to 1 (the storm itself)
export function stage(st, ms) {
  const t = (ms - st.start) / 1000, a = st.omen, b = a + st.rise, c = b + st.hold, d = c + st.fall; if (t < 0 || t > d) return null;
  return { kind: st.kind, dir: st.dir, seed: st.seed, t, phase: t < a ? 'omen' : t < b ? 'rise' : t < c ? 'hold' : 'fall', omen: t < b ? soft(t / a) : soft((d - t) / st.fall), k: t < a ? 0 : t < b ? soft((t - a) / st.rise) : t < c ? 1 : soft((d - t) / st.fall) };
}
export function now(b, ms) { const W = rules(b); if (!W) return null; const s = storm(b.key, W, Math.floor(ms / 60000 / W.slot)); return s && stage(s, ms); }

// ---------------------------------------------------------------- shelter. A piece: { x, y, z of its foot in metres, w, h, d, and the unit vectors r (wide), u (up), f (deep) }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// how far along from o in direction v the box is hit, or Infinity
export function boxRay(q, o, v) {
  const e = [o[0] - q.p[0], o[1] - q.p[1], o[2] - q.p[2]]; let lo = 0, hi = Infinity;
  for (const [ax, m, n] of [[q.r, -q.w / 2, q.w / 2], [q.u, 0, q.h], [q.f, -q.d / 2, q.d / 2]]) { const a = dot(e, ax), s = dot(v, ax); if (Math.abs(s) < 1e-9) { if (a < m || a > n) return Infinity; continue; } const t0 = (m - a) / s, t1 = (n - a) / s; lo = Math.max(lo, Math.min(t0, t1)); hi = Math.min(hi, Math.max(t0, t1)); }
  return lo <= hi ? lo : Infinity;
}
// eye: where the head is. wind: where the wind comes FROM (unit). up: unit. domes: [{ p, r }]. rock: metres of rock overhead
// roof: nothing falls on you. lee 0 to 1: how much of the wind is kept off. safe 0 to 1: all together
export function shelter(eye, up, wind, pieces, domes = [], rock = 0) {
  for (const d of domes) if (Math.hypot(eye[0] - d.p[0], eye[1] - d.p[1], eye[2] - d.p[2]) < d.r) return { roof: true, lee: 1, safe: 1, dome: true };
  if (rock > 1.5) return { roof: true, lee: 1, safe: 1, cave: true };
  let roof = false, stop = 0; const side = [up[1] * wind[2] - up[2] * wind[1], up[2] * wind[0] - up[0] * wind[2], up[0] * wind[1] - up[1] * wind[0]];
  for (const q of pieces) if (boxRay(q, eye, up) < 14) { roof = true; break; }
  // five feelers into the wind: straight, to both sides, and lower down
  for (const [s, y] of [[0, 0], [.35, 0], [-.35, 0], [0, -.12], [.7, 0]]) { const v = [0, 1, 2].map(i => wind[i] + side[i] * s + up[i] * y), l = Math.hypot(...v); for (let i = 0; i < 3; i++) v[i] /= l; for (const q of pieces) if (boxRay(q, eye, v) < 9) { stop++; break; } }
  const lee = stop / 5; return { roof, lee, safe: Math.min(1, lee * .7 + (roof ? .35 : 0)) };
}
// a wall on each side of you: how much of the round is closed, 0 to 1. For the feeling of being at home
export function enclosed(eye, up, a, b, pieces, n = 8) { let k = 0; for (let i = 0; i < n; i++) { const w = i / n * Math.PI * 2, v = [0, 1, 2].map(j => a[j] * Math.cos(w) + b[j] * Math.sin(w)); for (const q of pieces) if (boxRay(q, eye, v) < 7) { k++; break; } } return k / n; }
// ---------------------------------------------------------------- the nights. dark, deep: how far the sun is under the skyline. bad: one of the rare bad nights. lure: a light in the open, one with walls or a sentry around it ('shut'), or 'none'
// seconds until the next one may come: [least, most]
export function nights(dark, deep, bad, lure) { if (!dark) return [60, 90]; const k = (bad ? .45 : deep ? .7 : 1) * (lure === 'open' ? .7 : lure === 'shut' ? 2.2 : 1); return [70 * k, 190 * k]; }
