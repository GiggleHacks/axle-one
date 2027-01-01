// citylaw.js v1.0 - the cities deep inside the worlds, as plain numbers: where every keep, terrace and bridge stands, what you can stand on and what stops you. No graphics, so it can be tested
// Metres. y is up, zero is the plaza in the middle. The cavern is a ball of radius RAD round (0, MID, 0); at LAVA lies the gold
import { TUBE } from './carve.js';
export const RAD = 190, MID = 35, LAVA = -105, TIER = .77;
// the cavern itself is a hole like any other, and its seed says which layer it is. A piece that came down is a tiny hole, and its seed says which piece: so everybody sees the same city, and the same ruins, and it is all kept
const C0 = TUBE + 99000, P0 = TUBE + 97000;
export const citySeed = idx => C0 + idx * 8 + 1, cityOf = (seed, r) => r > .18 && r < .2 && seed >= C0 && seed < C0 + 80 && seed % 8 === (C0 + 1) % 8 ? (seed - C0 - 1) / 8 : -1;
export const pieceSeed = id => P0 + id * 8 + 1, pieceOf = (seed, r) => Math.abs(r * 1000 - TIER) < 1e-6 && seed >= P0 && seed < C0 && seed % 8 === (P0 + 1) % 8 ? (seed - P0 - 1) / 8 : -1;
export function rng(a) { a >>>= 0; return () => { a = a + 1831565813 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const TAU = Math.PI * 2;
export function plan(seed, big = false) {
  const R = rng(seed), P = { towers: [], bridges: [], solids: [], pieces: [], spots: [], big }, piece = o => { o.id = P.pieces.length; P.pieces.push(o); return o; }, solid = s => { P.solids.push(s); return s; };
  // one keep: terraces one on top of the other, each a bit narrower. at: how high the terrace you walk onto is, k: which one that is
  const tower = (x, z, r, n, at, k, hi, o = {}) => {
    const t = { x, z, r, tiers: [], i: P.towers.length, seed: R() * 1e9 | 0, dome: R() < .45, ...o }, hs = Array.from({ length: n }, (_, i) => hi * (i ? 1 - i / n * .3 : 1.15) * (.85 + R() * .3)); let y = at; for (let i = 0; i <= k; i++) y -= hs[i]; t.y0 = y;
    const shrink = (o.slim ?? .74) + R() * .08; for (let i = 0; i < n; i++) { const q = piece({ tower: t, k: i, x, z, r: r * (1 - i / n * shrink), y0: y, y1: y + hs[i], hp: 90 + r * 3 }); y += hs[i]; t.tiers.push(q); q.s = [solid({ x, z, r: q.r, y0: q.y0, y1: q.y1 - 1, q }), solid({ x, z, r: q.r + 1.2, y0: q.y1 - 1.3, y1: q.y1, q })]; }
    t.y1 = y; t.foot = solid({ x, z, r: r * .86, y0: LAVA - 90, y1: t.y0, rock: 1 }); P.towers.push(t); return t;
  };
  P.plaza = { r: big ? 52 : 31 }; solid({ x: 0, z: 0, r: P.plaza.r, y0: -5, y1: 0, rock: 1 }); solid({ x: 0, z: 0, r: P.plaza.r * .74, y0: LAVA - 90, y1: -5, rock: 1 }); const pr = P.plaza.r;
  const keep = tower(0, -(pr + 78), 46, 7, 0, 1, 15, { keep: 1, slim: .78, dome: false }), near = [keep];
  for (const [a, d, r, n] of [[.95, 76, 21, 6], [-.95, 80, 23, 6], [1.85, 72, 18, 5], [-1.9, 75, 19, 5], [2.75, 84, 24, 6], [-2.7, 82, 17, 7]]) { const b = a + (R() - .5) * .16, l = pr + d * .94 + r * .3; near.push(tower(Math.sin(b) * l, -Math.cos(b) * l, r * (.9 + R() * .2), n, Math.round((R() - .5) * 26), 1 + (R() * 2 | 0), 9 + R() * 4)); }
  for (let i = 0; i < 11; i++) { const a = (i + .5 + (R() - .5) * .5) / 11 * TAU, l = 150 + R() * 14, y = -30 + R() * 85; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < .32) continue; tower(Math.sin(a) * l, -Math.cos(a) * l, 11 + R() * 9, 4 + (R() * 3 | 0), y, 1, 8 + R() * 5, { wall: 1 }); }
  // a bridge runs from the edge of one terrace to the edge of the next
  const land = (t, k) => ({ x: t.x, z: t.z, r: t.tiers[k].r + 1.2, y: t.tiers[k].y1 }), bridge = (A, B, w) => { const dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, a = A.r - .5, b = l - B.r + .5, L = b - a; if (L < 4 || Math.abs(B.y - A.y) / L > .55) return null; const q = piece({ bridge: 1, hp: 70, x0: A.x + ux * a, z0: A.z + uz * a, y0: A.y, x1: A.x + ux * b, z1: A.z + uz * b, y1: B.y, ux, uz, L, w }); q.x = (q.x0 + q.x1) / 2; q.z = (q.z0 + q.z1) / 2; P.bridges.push(q); return q; };
  const nearest = (t, y) => t.tiers.reduce((b, q, i) => i < t.tiers.length - 1 && Math.abs(q.y1 - y) < Math.abs(t.tiers[b].y1 - y) ? i : b, 0), mid = { x: 0, z: 0, r: pr, y: 0 };
  for (const t of near) bridge(mid, land(t, nearest(t, 0)), t.keep ? 7 : 4.2);
  const ring = [0, 1, 3, 5, 6, 4, 2, 0]; for (let i = 0; i < 7; i++) { const a = near[ring[i]], b = near[ring[i + 1]], y = 14 + R() * 10, ka = nearest(a, y), kb = nearest(b, a.tiers[ka].y1); bridge(land(a, ka), land(b, kb), 3.4); }
  for (const t of P.towers.filter(t => t.wall)) { let b = null, d = 1e9; for (const n of near) { const q = Math.hypot(n.x - t.x, n.z - t.z); if (q < d) { d = q; b = n; } } const k = nearest(t, 10); bridge(land(b, nearest(b, t.tiers[k].y1)), land(t, k), 2.8); }
  for (let i = 0; i < 9; i++) { const a = (i + R() * .5) / 9 * TAU, l = pr * (.45 + R() * .4); P.spots.push([Math.sin(a) * l, 0, -Math.cos(a) * l]); } for (const t of near) for (const q of t.tiers.slice(0, 3)) { const n = t.tiers[q.k + 1], a = R() * TAU, l = (q.r + n.r) / 2 + .6; P.spots.push([t.x + Math.sin(a) * l, q.y1, t.z + Math.cos(a) * l]); }
  for (const q of P.pieces) q.off = false; return P;
}
const on = (b, x, z) => { const dx = x - b.x0, dz = z - b.z0, t = (dx * b.ux + dz * b.uz) / b.L; return t < -.01 || t > 1.01 || Math.abs(dx * b.uz - dz * b.ux) > b.w / 2 ? -1 : Math.min(1, Math.max(0, t)); };
export const deck = (b, t) => b.y0 + (b.y1 - b.y0) * t, under = (b, t) => 1 + Math.min(5, b.L * .09) * (2 * t - 1) ** 2;          // how thick a bridge is: an arch, so thin in the middle
// the highest thing to stand on below y (+ step), and whether it is the gold
export function floorAt(P, x, y, z, step = .7) {
  let top = LAVA, q = null; for (const s of P.solids) { if (s.q?.off || s.y1 > y + step || s.y1 <= top) continue; const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < s.r * s.r) { top = s.y1; q = s; } }
  for (const b of P.bridges) { if (b.off) continue; const t = on(b, x, z); if (t < 0) continue; const h = deck(b, t); if (h <= y + step && h > top) { top = h; q = b; } } return { top, q };
}
// what is solid at this point: a piece, the rock (true) or nothing
export function solidAt(P, x, y, z) {
  if (y < LAVA) return true; for (const s of P.solids) { if (s.q?.off || y > s.y1 || y < s.y0) continue; const dx = x - s.x, dz = z - s.z; if (dx * dx + dz * dz < s.r * s.r) return s.q || true; }
  for (const b of P.bridges) { if (b.off) continue; const t = on(b, x, z); if (t >= 0) { const h = deck(b, t); if (y <= h && y > h - under(b, t)) return b; } } return null;
}
// keep somebody of half width w out of the walls. o: { x, y, z } is moved. True if it was
export function pushOut(P, o, w = .38, tall = 1.75) {
  let hit = null; for (const s of P.solids) { if (s.q?.off || o.y > s.y1 - .7 || o.y + tall < s.y0) continue; const dx = o.x - s.x, dz = o.z - s.z, r = s.r + w, d2 = dx * dx + dz * dz; if (d2 >= r * r) continue; const d = Math.sqrt(d2) || 1e-6; if (o.y + tall - .5 < s.y0) { hit ||= { x: 0, z: 0 }; hit.ceil = true; o.y = Math.min(o.y, s.y0 - tall); continue; } o.x = s.x + dx / d * r; o.z = s.z + dz / d * r; hit = { x: dx / d, z: dz / d }; } return hit;
}
// a piece gives: it, and everything that stood on it or hung between it
export function fall(P, q) {
  const gone = [], take = p => { if (!p || p.off) return; p.off = true; gone.push(p); if (p.bridge) return; take(p.tower.tiers[p.k + 1]); for (const b of P.bridges) if (!b.off) for (const [x, z, y] of [[b.x0, b.z0, b.y0], [b.x1, b.z1, b.y1]]) if (Math.hypot(x - p.x, z - p.z) < p.r + 2 && y > p.y0 + .5 && y < p.y1 + .6) { take(b); break; } }; take(q); return gone;
}
// how far a point is from a piece
export const away = (q, x, y, z) => { if (q.bridge) { const t = Math.min(1, Math.max(0, ((x - q.x0) * q.ux + (z - q.z0) * q.uz) / q.L)); return Math.hypot(x - q.x0 - q.ux * t * q.L, y - deck(q, t), z - q.z0 - q.uz * t * q.L); } return Math.hypot(Math.max(0, Math.hypot(x - q.x, z - q.z) - q.r), Math.max(0, q.y0 - y, y - q.y1)); };
