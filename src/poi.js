// poi.js v1.0 - where the few things worth finding stand on a world, and how a base is written down. Only arithmetic: the same answer on every computer, so everybody finds the same wreck in the same place, and the server can check a base with it.
import { hash } from './climate.js';
const D = Math.PI / 180;
// things to find: about one in an area of 22 x 22 km, and only in some of those. vents: ice geysers and lava plumes, closer together, and only where the world has them
export const FIND = { grid: 22, chance: .42, pad: .18 }, VENT = { grid: 5, chance: .55, pad: .2 };
export const VENTS = { europa: 'ice', enceladus: 'ice', triton: 'ice', io: 'lava' };
const KIND = { io: ['probe', 'monolith', 'beacon', 'crystal'], venus: ['probe', 'probe', 'monolith', 'beacon'], titan: ['probe', 'monolith', 'beacon', 'crystal'], any: ['probe', 'satellite', 'monolith', 'beacon', 'crystal', 'fin'], cold: ['crystal', 'crystal', 'monolith', 'beacon', 'probe', 'fin'] }, COLD = new Set(['europa', 'enceladus', 'triton', 'pluto', 'charon', 'ganymede', 'callisto']);
export const kinds = k => KIND[k] || (COLD.has(k) ? KIND.cold : KIND.any);
// rows of squares from pole to pole. d: a direction { x, y, z }, length 1. reach: km. Gives [{ id, kind, x, y, z, seed, km }], the nearest first
export function spots(key, R, d, W, reach, salt = 'f') {
  const step = W.grid / R, rows = Math.max(3, Math.round(Math.PI / step)), h = Math.PI / rows, la = Math.asin(Math.max(-1, Math.min(1, d.y))) + Math.PI / 2, lo = (Math.atan2(-d.z, d.x) + 2 * Math.PI) % (2 * Math.PI), r0 = Math.floor(la / h), n = Math.ceil(reach / W.grid) + 1, out = [];
  for (let r = Math.max(1, r0 - n); r <= Math.min(rows - 2, r0 + n); r++) {
    const mid = (r + .5) * h, cols = Math.max(3, Math.floor(2 * Math.PI * Math.sin(mid) / h)), w = 2 * Math.PI / cols, c0 = Math.floor(lo / w), seen = new Set();
    for (let i = c0 - n; i <= c0 + n; i++) {
      const c = ((i % cols) + cols) % cols; if (seen.has(c)) continue; seen.add(c); const id = `${key}:${salt}${r}.${c}`; if (hash(id, 1) > W.chance) continue;
      const a = (r + W.pad + hash(id, 2) * (1 - 2 * W.pad)) * h - Math.PI / 2, b = (c + W.pad + hash(id, 3) * (1 - 2 * W.pad)) * w, x = Math.cos(a) * Math.cos(b), y = Math.sin(a), z = -Math.cos(a) * Math.sin(b), km = Math.acos(Math.max(-1, Math.min(1, x * d.x + y * d.y + z * d.z))) * R; if (km > reach) continue;
      const L = kinds(key); out.push({ id, kind: salt === 'v' ? VENTS[key] : L[Math.floor(hash(id, 4) * L.length)], x, y, z, seed: hash(id, 5), km });
    }
  }
  return out.sort((a, b) => a.km - b.km);
}
// when a vent blows. Everybody's clock is the same, so everybody sees it. k: how strong, 0 to 1. soon: 1 just before
export function blow(seed, ms) { const T = 38 + seed * 34, on = 11 + (seed * 7 % 1) * 6, t = ((ms / 1000 + seed * 999) % T + T) % T; return t < on ? { k: Math.min(1, t / 1.2, (on - t) / 3), soon: 0, t } : { k: 0, soon: Math.max(0, 1 - (T - t) / 7), t }; }
// how fast a vent throws you, m/s: high, but never so high that you wait for minutes to come down
export const toss = g => Math.sqrt(2 * g * (30 + 130 * Math.sqrt(Math.min(2, g))));
// how much of a signal you hear. km: how far, face: how well you point at it (-1 to 1), up: in the ship you hear further
export function signal(km, face, up) { const far = up ? 14 : 3.2; if (!(km < far)) return { v: 0, every: 9 }; const near = 1 - km / far, tune = .45 + .55 * Math.max(0, face) ** 2; return { v: (.12 + .5 * near) * tune, every: 9 - 6.4 * near }; }

// ---------------------------------------------------------------- a base others can see: [x, y, z km, hx, hy, hz], and what stands around it
export const PIECES = ['wall', 'platform', 'lamp', 'fire', 'roof', 'beacon', 'dome'], BASE = { pieces: 40, reach: .09, mine: 3, world: 40 };
const num = v => typeof v === 'number' && Number.isFinite(v);
// one line for the wire: the beacon in full, the rest in centimetres from it
export function pack(p, h, near) { const c = v => Math.round(v * 1e5); return { p: [p.x, p.y, p.z].map(v => +v.toFixed(6)), h: [h.x, h.y, h.z].map(v => +v.toFixed(3)), L: near.slice(0, BASE.pieces).map(q => [PIECES.indexOf(q.k), c(q.p.x - p.x), c(q.p.y - p.y), c(q.p.z - p.z), Math.round(q.h.x * 100), Math.round(q.h.y * 100), Math.round(q.h.z * 100)]).filter(e => e[0] >= 0) }; }
export function unpack(m) { return m.L.map(e => ({ k: PIECES[e[0]], p: [m.p[0] + e[1] / 1e5, m.p[1] + e[2] / 1e5, m.p[2] + e[3] / 1e5], h: [e[4] / 100, e[5] / 100, e[6] / 100] })); }
export function isBase(m) { const lim = BASE.reach * 1e5; return Array.isArray(m?.p) && m.p.length === 3 && m.p.every(num) && Array.isArray(m.h) && m.h.length === 3 && m.h.every(v => num(v) && Math.abs(v) <= 1.01) && Array.isArray(m.L) && m.L.length <= BASE.pieces && m.L.every(e => Array.isArray(e) && e.length === 7 && e.every(Number.isInteger) && e[0] >= 0 && e[0] < PIECES.length && Math.abs(e[1]) <= lim && Math.abs(e[2]) <= lim && Math.abs(e[3]) <= lim && Math.abs(e[4]) <= 101 && Math.abs(e[5]) <= 101 && Math.abs(e[6]) <= 101); }
