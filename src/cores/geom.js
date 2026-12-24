// geom.js v1.0 - the shape of a core: where it lies on its world, the way down to it, the air it is made of and the solid things in it. No graphics and no page, so it can be tested.
// Local coordinates are metres from the point on the ground above the chamber: x east, y up, z south. The world's own axes are km.
import { sealDepth, hash } from './rules.js';
const D = Math.PI / 180, dot = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;
export function frame(lat, lon, r0) {
  const cl = Math.cos(lat * D), sl = Math.sin(lat * D), co = Math.cos(lon * D), so = Math.sin(lon * D), u = [cl * co, sl, -cl * so], e = [-so, 0, -co], s = [sl * co, -cl, -sl * so];
  return { u, e, s, r0, o: { x: u[0] * r0, y: u[1] * r0, z: u[2] * r0 } };
}
export function toLocal(F, p, out = {}) { const x = p.x - F.o.x, y = p.y - F.o.y, z = p.z - F.o.z; out.x = dot(F.e, x, y, z) * 1000; out.y = dot(F.u, x, y, z) * 1000; out.z = dot(F.s, x, y, z) * 1000; return out; }
export const dirBody = (F, x, y, z, out = {}) => { out.x = F.e[0] * x + F.u[0] * y + F.s[0] * z; out.y = F.e[1] * x + F.u[1] * y + F.s[1] * z; out.z = F.e[2] * x + F.u[2] * y + F.s[2] * z; return out; };
export const dirLocal = (F, v, out = {}) => { const { x, y, z } = v; out.x = dot(F.e, x, y, z); out.y = dot(F.u, x, y, z); out.z = dot(F.s, x, y, z); return out; };
export function toWorld(F, x, y, z, out = {}) { dirBody(F, x / 1000, y / 1000, z / 1000, out); out.x += F.o.x; out.y += F.o.y; out.z += F.o.z; return out; }
// radius from the planet's middle, along the direction of p, of the level plane at height top (local metres): what a floor is to the walking code
export const radiusAt = (F, p, top) => (F.r0 + top / 1000) / (dot(F.u, p.x, p.y, p.z) / Math.hypot(p.x, p.y, p.z));
// ---------------------------------------------------------------- the way down: a slope from the mouth, round and round, to a level neck at the chamber's side
export const NECK = 6;
export function descent(def, groundY) {
  const R = def.chamber.R, rad = def.descent?.radius ?? 5, rh = def.descent?.turn ?? 34, slope = Math.tan((def.descent?.slope ?? 23) * D);
  let low = groundY(0, 0); for (const k of [.45, .9]) for (let i = 0; i < 8; i++) low = Math.min(low, groundY(Math.cos(i * .785) * R * k, Math.sin(i * .785) * R * k));
  const yc = Math.min(-sealDepth(def), low - R - 30), ax = R + 40 + rh, P = [[R - 3, yc, 0, NECK], [R + 6, yc, 0, NECK], [R + 20, yc, 0, NECK], [R + 40, yc, 0, NECK]];
  let th = Math.PI, y = yc; const dth = .38, rise = rh * dth * slope;
  for (let i = 0; i < 600; i++) { th += dth; y += rise; const x = ax + Math.cos(th) * rh, z = Math.sin(th) * rh; P.push([x, y, z, rad]); if (y > groundY(x, z) + 2) break; }
  const path = P.reverse().map(([x, y, z, r]) => ({ x, y, z, r })); for (let i = path.length - 1; i > 0; i--) path[i].r = path[i - 1].r;          // r: how wide the run that ends here is
  return { path, yc, R, seal: { x: R + 6, y: yc, z: 0 }, mouth: path[0] };
}
// the point where the way has come down to a depth, with the way it is heading there
export function atDepth(path, groundY, depth) {
  let s = 0; for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), da = groundY(a.x, a.z) - a.y, db = groundY(b.x, b.z) - b.y;
    if (db >= depth || i === path.length - 1) { const k = db > da ? Math.max(0, Math.min(1, (depth - da) / (db - da))) : 1; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k, tx: (b.x - a.x) / l, ty: (b.y - a.y) / l, tz: (b.z - a.z) / l, i, r: b.r, s: s + l * k }; }
    s += l;
  }
}
// the nearest place on the way: which run, how far along it and how far off
export function nearPath(path, x, y, z) {
  let best = { d: 1e9, i: 1, k: 0 }; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], k = along(a, b, x, y, z), d = Math.hypot(x - a.x - (b.x - a.x) * k, y - a.y - (b.y - a.y) * k, z - a.z - (b.z - a.z) * k); if (d < best.d) best = { d, i, k, r: b.r }; }
  return best;
}
const along = (a, b, x, y, z) => { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z; return Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1))); };
// ---------------------------------------------------------------- air. { a, b, r } a tube with round ends, { c, r } a ball. How far inside a point is, metres (below zero: outside)
export function inside(sh, x, y, z) {
  if (!sh.b) return sh.r - Math.hypot(x - sh.a.x, y - sh.a.y, z - sh.a.z);
  const k = along(sh.a, sh.b, x, y, z), a = sh.a, b = sh.b; return sh.r - Math.hypot(x - a.x - (b.x - a.x) * k, y - a.y - (b.y - a.y) * k, z - a.z - (b.z - a.z) * k);
}
export const tubes = path => path.slice(1).map((b, i) => ({ a: path[i], b, r: b.r }));
// the same as a hole the digging code understands (see carve.js): x y z r R in km, has, sd, exit, normal, byte
export class Air {
  constructor(F, sh, surf = false) {
    this.core = true; this.surf = surf; const a = toWorld(F, sh.a.x, sh.a.y, sh.a.z, {}), b = sh.b ? toWorld(F, sh.b.x, sh.b.y, sh.b.z, {}) : a;
    this.a = a; this.d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; this.l2 = this.d.x ** 2 + this.d.y ** 2 + this.d.z ** 2; this.x = (a.x + b.x) / 2; this.y = (a.y + b.y) / 2; this.z = (a.z + b.z) / 2; this.r = sh.r / 1000; this.R = this.r + Math.sqrt(this.l2) / 2; this.hit = 0; this.at = { x: 0, y: 0, z: 0 };
  }
  off(px, py, pz) { const a = this.a, d = this.d, x = px - a.x, y = py - a.y, z = pz - a.z, k = this.l2 ? Math.max(0, Math.min(1, (x * d.x + y * d.y + z * d.z) / this.l2)) : 0; return Math.hypot(x - d.x * k, y - d.y * k, z - d.z * k); }
  has(px, py, pz) { return this.off(px, py, pz) < this.r; }
  sd(x, y, z) { return this.r - this.off(this.x + x, this.y + y, this.z + z); }
  exit(px, py, pz, ex, ey, ez) {                               // convex: one way out
    let t; if (!this.l2) { const x = px - this.x, y = py - this.y, z = pz - this.z, b = x * ex + y * ey + z * ez; t = -b + Math.sqrt(Math.max(0, b * b - (x * x + y * y + z * z - this.r * this.r))); }
    else { let lo = 0, hi = this.R * 2.02; for (let i = 0; i < 34 && hi - lo > 1e-8; i++) { const m = (lo + hi) / 2; this.off(px + ex * m, py + ey * m, pz + ez * m) < this.r ? lo = m : hi = m; } t = lo; }
    t = Math.max(0, t); this.at.x = px + ex * t; this.at.y = py + ey * t; this.at.z = pz + ez * t; return t;
  }
  normal(_, out) { const a = this.a, d = this.d, p = this.at, k = this.l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * d.x + (p.y - a.y) * d.y + (p.z - a.z) * d.z) / this.l2)) : 0, x = a.x + d.x * k - p.x, y = a.y + d.y * k - p.y, z = a.z + d.z * k - p.z, l = Math.hypot(x, y, z) || 1; out.x = x / l; out.y = y / l; out.z = z / l; return out; }
  byte(x, y, z, span) { return Math.max(1, Math.min(255, Math.round(128 + this.sd(x, y, z) * 1000 * span))); }
  soup() { return []; }          // never meshed by dig.js: the core draws its own walls
}
// ---------------------------------------------------------------- solid things. box { x, y, z, hx, hy, hz }, cyl { x, y, z, r, h }, ring { x, y, z, r0, r1, h }, ball { x, y, z, r }. h: half the height. off: true takes it away
export const topOf = (s, x, z) => {
  if (s.t === 'box') return Math.abs(x - s.x) <= s.hx && Math.abs(z - s.z) <= s.hz ? s.y + s.hy : -Infinity;
  const d = Math.hypot(x - s.x, z - s.z); if (s.t === 'ball') return d < s.r ? s.y + Math.sqrt(s.r * s.r - d * d) : -Infinity;
  return d <= (s.t === 'ring' ? s.r1 : s.r) && d >= (s.r0 || 0) ? s.y + s.h : -Infinity;
};
// the highest thing under (x, z) you stand on or can step up to from height y
export function floorUnder(solids, x, z, y, step = .6) { let top = -Infinity, on = null; for (const s of solids) { if (s.off) continue; const t = topOf(s, x, z); if (t <= y + step && t > top) top = t, on = s; } return { top, on }; }
export function contains(s, x, y, z) {
  if (s.t === 'box') return Math.abs(x - s.x) < s.hx && Math.abs(y - s.y) < s.hy && Math.abs(z - s.z) < s.hz;
  if (s.t === 'ball') return Math.hypot(x - s.x, y - s.y, z - s.z) < s.r;
  if (Math.abs(y - s.y) >= s.h) return false; const d = Math.hypot(x - s.x, z - s.z); return d < (s.t === 'ring' ? s.r1 : s.r) && d > (s.r0 || 0);
}
// a man (feet at p, this wide and tall) against them: moves p out. Returns the way he was pushed, or null. ceil: he hit his head
export function pushOut(solids, p, wide = .35, tall = 1.8, step = .6) {
  const from = { x: p.x, y: p.y, z: p.z }; let ceil = false, hit = null;
  for (const s of solids) {
    if (s.off) continue; const was = p.x + p.y * 7 + p.z * 49;
    if (s.t === 'ball') {
      if (p.y >= s.y + s.r - step) continue; const cy = Math.max(p.y + wide, Math.min(p.y + tall - wide, s.y)), x = p.x - s.x, y = cy - s.y, z = p.z - s.z, d = Math.hypot(x, y, z), k = s.r + wide - d; if (k <= 0 || d < 1e-6) continue; p.x += x / d * k; p.y += y / d * k; p.z += z / d * k;
    } else {
      const half = s.t === 'box' ? s.hy : s.h; if (p.y + tall <= s.y - half || p.y >= s.y + half - step) continue; const head = p.y + tall - (s.y - half), under = p.y < s.y - half && head < .8;
      if (s.t === 'box') { const ox = s.hx + wide - Math.abs(p.x - s.x), oz = s.hz + wide - Math.abs(p.z - s.z); if (ox <= 0 || oz <= 0) continue; if (under) p.y -= head, ceil = true; else if (ox < oz) p.x = s.x + (p.x < s.x ? -1 : 1) * (s.hx + wide); else p.z = s.z + (p.z < s.z ? -1 : 1) * (s.hz + wide); }
      else { const x = p.x - s.x, z = p.z - s.z, d = Math.hypot(x, z) || 1e-6, r1 = (s.t === 'ring' ? s.r1 : s.r) + wide, r0 = s.t === 'ring' ? s.r0 - wide : -1; if (d >= r1 || d <= r0) continue; if (under) p.y -= head, ceil = true; else { const to = r0 > 0 && d - r0 < r1 - d ? r0 : r1; p.x = s.x + x / d * to; p.z = s.z + z / d * to; } }
    }
    if (p.x + p.y * 7 + p.z * 49 !== was) hit ||= s;
  }
  if (!hit) return null; const x = p.x - from.x, y = p.y - from.y, z = p.z - from.z, l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l, ceil, on: hit };
}
// where a shot from a to b first meets one: k 0..1
export function segHit(solids, a, b) {
  let k = 2, on = null; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, take = (t, s) => { if (t >= 0 && t <= 1 && t < k) k = t, on = s; };
  for (const s of solids) {
    if (s.off) continue; if (contains(s, a.x, a.y, a.z)) { take(0, s); continue; }
    if (s.t === 'box') { let t0 = 0, t1 = 1; for (const [o, d, c, h] of [[a.x, dx, s.x, s.hx], [a.y, dy, s.y, s.hy], [a.z, dz, s.z, s.hz]]) { if (Math.abs(d) < 1e-12) { if (Math.abs(o - c) >= h) { t0 = 2; break; } continue; } const u = (c - h - o) / d, v = (c + h - o) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 <= t1) take(t0, s); continue; }
    if (s.t === 'ball') { const x = a.x - s.x, y = a.y - s.y, z = a.z - s.z, A = dx * dx + dy * dy + dz * dz, B = x * dx + y * dy + z * dz, C = x * x + y * y + z * z - s.r * s.r, q = B * B - A * C; if (q >= 0) take((-B - Math.sqrt(q)) / A, s); continue; }
    const r1 = s.t === 'ring' ? s.r1 : s.r, x = a.x - s.x, z = a.z - s.z, A = dx * dx + dz * dz, B = x * dx + z * dz;
    if (Math.abs(dy) > 1e-12) for (const top of [s.y + s.h, s.y - s.h]) { const t = (top - a.y) / dy, d = Math.hypot(x + dx * t, z + dz * t); if (d <= r1 && d >= (s.r0 || 0)) take(t, s); }
    if (A > 1e-12) for (const r of [r1, s.r0 || 0]) { if (!r) continue; const q = B * B - A * (x * x + z * z - r * r); if (q < 0) continue; for (const t of [(-B - Math.sqrt(q)) / A, (-B + Math.sqrt(q)) / A]) if (Math.abs(a.y + dy * t - s.y) <= s.h) take(t, s); }
  }
  return on ? { k, on } : null;
}
// a deterministic bump for walls: 0..1 from a place
export const bump = (x, y, z, seed = 'w') => { const h = hash(seed) % 97, n = Math.sin(x * .41 + h) * Math.cos(z * .37 - h) + Math.sin(y * .53 + x * .23) * .6 + Math.sin((x + y + z) * 1.7) * .25; return Math.max(0, Math.min(1, .5 + n * .3)); };
