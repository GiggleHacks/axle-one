// radial.js v1.0 - a core at the very middle of a world: everything pulls towards it, so floors are pieces of spheres. No graphics and no page needed, so it can be tested.
// A cap is a solid bent round the middle. In its own terms x and z are metres along the sphere and y is metres outwards from where it hangs (r0 from the middle): there the flat rules of geom.js hold.
import * as G from './geom.js';
const TAU = Math.PI * 2;
const norm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// the axes of the cap that hangs at (x, y, z), turned by ang round its own up
export function axes(x, y, z, ang = 0) {
  const u = norm([x, y, z]); let e = norm(cross(u, Math.abs(u[2]) < .9 ? [0, 0, 1] : [1, 0, 0])); if (e[0] < 0) e = e.map(v => -v); const s = cross(e, u), c = Math.cos(ang), n = Math.sin(ang);
  return { e: e.map((v, i) => v * c - s[i] * n), u, s: s.map((v, i) => v * c + e[i] * n), r0: Math.hypot(x, y, z) };
}
// a place in the chamber -> the cap's terms
export function into(A, x, y, z, o = {}) {
  const X = x * A.e[0] + y * A.e[1] + z * A.e[2], Y = x * A.u[0] + y * A.u[1] + z * A.u[2], Z = x * A.s[0] + y * A.s[1] + z * A.s[2], h = Math.hypot(X, Z), k = h > 1e-9 ? A.r0 * Math.atan2(h, Y) / h : 0;
  o.x = X * k; o.z = Z * k; o.y = Math.hypot(X, Y, Z) - A.r0; return o;
}
// and back
export function from(A, x, y, z, o = {}) {
  const h = Math.hypot(x, z), th = A.r0 > 0 ? h / A.r0 : 0, r = A.r0 + y, sn = h > 1e-9 ? Math.sin(th) / h : 0, X = x * sn * r, Y = Math.cos(th) * r, Z = z * sn * r;
  o.x = A.e[0] * X + A.u[0] * Y + A.s[0] * Z; o.y = A.e[1] * X + A.u[1] * Y + A.s[1] * Z; o.z = A.e[2] * X + A.u[2] * Y + A.s[2] * Z; return o;
}
// the same for a band: a walkway the whole way round, rm from the middle, in the flat plane the ring was drawn in. x: round it, z: across it, y: outwards
export function intoBand(A, x, y, z, o = {}) { const r = Math.hypot(x, y, z); o.x = Math.atan2(z, x) * A.rm; o.z = (Math.asin(Math.max(-1, Math.min(1, y / (r || 1)))) - A.lat) * A.rm; o.y = r - A.rm; return o; }
export function fromBand(A, x, y, z, o = {}) { const lon = x / A.rm, lat = A.lat + z / A.rm, r = A.rm + y; o.x = r * Math.cos(lat) * Math.cos(lon); o.y = r * Math.sin(lat); o.z = r * Math.cos(lat) * Math.sin(lon); return o; }
export const to = (s, x, y, z, o) => s.A.band ? intoBand(s.A, x, y, z, o) : into(s.A, x, y, z, o);
export const back = (s, x, y, z, o) => s.A.band ? fromBand(s.A, x, y, z, o) : from(s.A, x, y, z, o);
// ---------------------------------------------------------------- the solid things. A cap or band is { s: the flat solid about its own middle, A }. core: a ball at the very middle
export const cap = (flat, x, y, z, ang = 0, more = {}) => ({ A: axes(x, y, z, ang), s: { ...flat, x: 0, y: 0, z: 0 }, ...more });
export function band(r0, r1, h, y, more = {}) { const w = (r1 - r0) / 2, rm = Math.hypot((r0 + r1) / 2, y); return { A: { band: true, rm, lat: Math.asin(y / (rm || 1)), r0: rm }, s: { t: 'box', x: 0, y: 0, z: 0, hx: TAU * rm, hy: h, hz: w }, ...more }; }
export const core = (r, more = {}) => ({ core: true, r, ...more });
const q = {};
export function contains(s, x, y, z) { if (s.core) return Math.hypot(x, y, z) < s.r; to(s, x, y, z, q); return G.contains(s.s, q.x, q.y, q.z); }
// the floor under a point, as its distance from the middle along that direction. step: how far up you can step
export function floorUnder(solids, x, y, z, step = .6) {
  const r = Math.hypot(x, y, z); let top = -Infinity, on = null; for (const s of solids) {
    if (s.off) continue; let t = -Infinity; if (s.core) t = s.r; else { to(s, x, y, z, q); const k = G.topOf(s.s, q.x, q.z); if (k !== -Infinity) t = s.A.r0 + k; }
    if (t <= r + step && t > top) top = t, on = s;
  } return { top, on };
}
// a man with his feet at p against them: moves p out. Returns the way he was pushed, or null. ceil: he hit his head
export function pushOut(solids, p, wide = .35, tall = 1.8, step = .6) {
  const was = { x: p.x, y: p.y, z: p.z }; let ceil = false, on = null; const l = {};
  for (const s of solids) {
    if (s.off) continue;
    if (s.core) { const d = Math.hypot(p.x, p.y, p.z); if (d < s.r - step) { const k = (s.r + .01) / (d || 1); if (d < 1e-6) p.y = s.r; else p.x *= k, p.y *= k, p.z *= k; on ||= s; } continue; }          // inside the heart: out to its skin
    to(s, p.x, p.y, p.z, l); const hit = G.pushOut([s.s], l, wide, tall, step); if (!hit) continue; back(s, l.x, l.y, l.z, p); ceil ||= hit.ceil; on ||= s;
  }
  if (!on) return null; const x = p.x - was.x, y = p.y - was.y, z = p.z - was.z, n = Math.hypot(x, y, z) || 1; return { x: x / n, y: y / n, z: z / n, ceil, on };
}
// where a shot from a to b first meets one: k 0..1. Curved things, so it is felt for in short steps and then closed in on
export function segHit(solids, a, b) {
  const d = [b.x - a.x, b.y - a.y, b.z - a.z], len = Math.hypot(...d), n = Math.max(1, Math.min(200, Math.ceil(len / .5))); let best = 2, on = null;
  for (const s of solids) {
    if (s.off) continue; for (let i = 0; i <= n && i / n < best; i++) {
      const k = i / n; if (!contains(s, a.x + d[0] * k, a.y + d[1] * k, a.z + d[2] * k)) continue;
      let lo = Math.max(0, (i - 1) / n), hi = k; for (let j = 0; j < 8; j++) { const m = (lo + hi) / 2; contains(s, a.x + d[0] * m, a.y + d[1] * m, a.z + d[2] * m) ? hi = m : lo = m; } if (hi < best) best = hi, on = s; break;
    }
  }
  return on ? { k: best, on } : null;
}
// ---------------------------------------------------------------- how fast you get down there: a quarter of an hour and more of steady firing on the big worlds, less on the small ones
export const minutes = km => Math.max(6, Math.min(18, 6 + 4.6 * Math.log10(Math.max(1, km / 6))));
const WEIGHT = { 2: 1, 26: 1, 12: 2, 24: 2, 9: 1.2, 8: .5, 17: .4 };
// km: the world's radius. k: which gun. deep: metres under the ground. clear: metres to the chamber. since: seconds since the last hole. Gives metres
export function bite(km, k, deep, clear, since) {
  const rate = km * 1000 / (minutes(km) * 60 * .86), w = WEIGHT[k] || 1, small = Math.min(9, 3.4 * w), big = Math.min(60000, rate * .55 * w), r = Math.max(small, Math.min(big, deep * .25 * w));
  return Math.max(.9, Math.min(r, 8 + Math.max(0, clear) * .35, deep > 200 ? rate * Math.min(2.5, since) * Math.min(1.4, w) : r));
}
