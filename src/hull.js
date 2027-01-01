// hull.js v1.0 - walls, floors and ceilings of a Quake map, by Quake's own rules (world.c, pmove.c). Pure maths in map units, x east, y north, z up.
import * as BR from './brush.js';
export const SOLID = -2, STEP = 18, FEET = 24;                 // FEET: the player's origin above his feet. His box is 32 wide and 56 tall
const EPS = .03125;
// H: { planes: Float32Array x4, nodes: Int32Array x3 (plane, front, back), heads: [root of every solid part], boxes: [[min, max] of every part] }
export function contents(H, n, x, y, z) { const P = H.planes, N = H.nodes; while (n >= 0) { const b = n * 3, p = N[b] * 4; n = P[p] * x + P[p + 1] * y + P[p + 2] * z - P[p + 3] < 0 ? N[b + 2] : N[b + 1]; } return n; }
const near = (B, x0, y0, z0, x1, y1, z1, g) => x1 >= B[0] - g && x0 <= B[3] + g && y1 >= B[1] - g && y0 <= B[4] + g && z1 >= B[2] - g && z0 <= B[5] + g;
export function solid(H, p) { return full(H, p) && !(H.open && H.open(p)) || !!H.heap && H.heap.inn(p); }
export function full(H, p) { if (H.br) return BR.inside(H, p); for (let i = 0; i < H.heads.length; i++) if ((!i || near(H.boxes[i], p[0], p[1], p[2], p[0], p[1], p[2], 40)) && contents(H, H.heads[i], p[0], p[1], p[2]) === SOLID) return true; return false; }
function walk(H, head, n, f1, f2, a, b, tr) {
  if (n < 0) { if (n !== SOLID) tr.all = false; else tr.start = true; return true; }
  const N = H.nodes, P = H.planes, q = n * 3, p = N[q] * 4, nx = P[p], ny = P[p + 1], nz = P[p + 2], d = P[p + 3], t1 = nx * a[0] + ny * a[1] + nz * a[2] - d, t2 = nx * b[0] + ny * b[1] + nz * b[2] - d;
  if (t1 >= 0 && t2 >= 0) return walk(H, head, N[q + 1], f1, f2, a, b, tr); if (t1 < 0 && t2 < 0) return walk(H, head, N[q + 2], f1, f2, a, b, tr);
  const back = t1 < 0; let f = Math.min(1, Math.max(0, (t1 + (back ? EPS : -EPS)) / (t1 - t2))); const at = f => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; let m = at(f), mf = f1 + (f2 - f1) * f; const c1 = N[q + (back ? 2 : 1)], c2 = N[q + (back ? 1 : 2)];
  if (!walk(H, head, c1, f1, mf, a, m, tr)) return false; if (contents(H, c2, m[0], m[1], m[2]) !== SOLID) return walk(H, head, c2, mf, f2, m, b, tr); if (tr.all) return false;
  tr.n = back ? [-nx, -ny, -nz] : [nx, ny, nz]; while (contents(H, head, m[0], m[1], m[2]) === SOLID) { f -= .1; if (f < 0) break; m = at(f); mf = f1 + (f2 - f1) * f; } tr.f = mf; tr.p = m; return false;
}
// moves a point from a to b. Gives { f: how far it got (0..1), p: where, n: what it hit, start: began in something solid, all: never left it }
export function trace(H, a, b) { const o = cast(H, a, b); return H.heap ? H.heap.line(a, b, o) : o; }          // H.heap: rubble that came later (fall.js)
function cast(H, a, b) {
  let o = ray(H, a, b); if (!H.open || o.f === 1 && !o.start) return o;
  // parts of the map are gone (H.open: a hole somebody blew, or a block that made way): go on through what is no longer there
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); if (L < 1e-6) return full(H, a) && H.open(a) ? { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false } : o; const at = f => [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f], e = 1 / L; let t = 0, c = a;
  for (let k = 0; k < 40; k++) {
    let q; if (o.start || o.all) q = t; else { if (o.f === 1) return { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false }; q = t + (1 - t) * o.f + e * .6; if (q >= 1) return { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false }; if (!H.open(at(q))) { const f = t + (1 - t) * o.f; return { f, p: o.p, n: o.n, start: false, all: false }; } }
    if (!full(H, at(q))) q = Math.min(1, q + e); else if (!H.open(at(q))) return { f: t, p: at(t), n: [0, 0, 0], start: true, all: !k };
    // inside, but open: step on until the air or until something that still stands
    let s = q, bad = false; const st = 6 * e; while (s < 1) { const n = Math.min(1, s + st), p = at(n); if (!full(H, p)) { s = n; break; } if (!H.open(p)) { let lo = s, hi = n; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; H.open(at(m)) ? lo = m : hi = m; } s = lo; bad = true; break; } s = n; }
    if (bad) { s = Math.max(0, s - e * .05); return { f: s, p: at(s), n: H.side ? H.side(at(s), d) : [-d[0] * e, -d[1] * e, -d[2] * e], start: false, all: false }; } if (s >= 1) return { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false }; t = s; c = at(t); o = ray(H, c, b);
  } return { f: t, p: c, n: [0, 0, 1], start: false, all: false };
}
function ray(H, a, b) {
  if (H.br) return BR.ray(H, a, b); const o = { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false }, x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]), z0 = Math.min(a[2], b[2]), x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]), z1 = Math.max(a[2], b[2]);
  for (let i = 0; i < H.heads.length; i++) { if (i && !near(H.boxes[i], x0, y0, z0, x1, y1, z1, 40)) continue; const tr = { f: 1, p: null, n: null, start: false, all: true }; walk(H, H.heads[i], H.heads[i], 0, 1, a, b, tr); if (tr.all) { o.all = o.start = true; o.f = 0; o.p = a.slice(); return o; } if (tr.start) o.start = true; if (tr.f < o.f) { o.f = tr.f; o.p = tr.p; o.n = tr.n; } }
  return o;
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const clip = (v, n) => { const d = dot(v, n); return v.map((x, i) => { const r = x - n[i] * d; return Math.abs(r) < .1 ? 0 : r; }); };
function fly(H, s, dt) {                                       // SV_FlyMove: slide along up to four things in one step
  let left = dt, orig = s.v.slice(), hit = false; const first = s.v.slice(); let planes = [];
  for (let k = 0; k < 4; k++) {
    if (!s.v[0] && !s.v[1] && !s.v[2]) break; const tr = trace(H, s.o, [0, 1, 2].map(i => s.o[i] + s.v[i] * left)); if (tr.all) { s.v = [0, 0, 0]; return true; } if (tr.f > 0) { s.o = tr.p; orig = s.v.slice(); planes = []; } if (tr.f === 1) break; hit = true; left -= left * tr.f; planes.push(tr.n);
    let i = 0; for (; i < planes.length; i++) { s.v = clip(orig, planes[i]); if (planes.every((p, j) => j === i || dot(s.v, p) >= 0)) break; }
    if (i === planes.length) { if (planes.length !== 2) { s.v = [0, 0, 0]; break; } const [a, b] = planes, d = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...d) || 1, k = dot(d, s.v) / l / l; s.v = d.map(x => x * k); }
    if (dot(s.v, first) <= 0) { s.v = [0, 0, 0]; break; }
  } return hit;
}
// one step of a player. s: { o, v, ground }, o is his origin (FEET above the floor). Stairs are climbed, and followed on the way down
export function slide(H, s, dt) {
  const was = s.ground; let hit = false;
  if (was) {
    s.v[2] = 0; const o0 = s.o.slice(), v0 = s.v.slice(), tr = trace(H, s.o, [s.o[0] + s.v[0] * dt, s.o[1] + s.v[1] * dt, s.o[2]]);
    if (tr.f === 1 && !tr.start) s.o = tr.p; else {
      hit = fly(H, s, dt); const low = { o: s.o.slice(), v: s.v.slice() }, rise = trace(H, o0, [o0[0], o0[1], o0[2] + STEP]); s.o = rise.all ? o0.slice() : rise.p; s.v = v0.slice(); fly(H, s, dt); const dn = trace(H, s.o, [s.o[0], s.o[1], s.o[2] - (s.o[2] - o0[2])]); const far = p => (p[0] - o0[0]) ** 2 + (p[1] - o0[1]) ** 2;
      if (dn.all || dn.f < 1 && dn.n[2] < .7 || far(low.o) >= far(s.o)) { s.o = low.o; s.v = low.v; } else { s.o = dn.p; hit = false; }
    }
  } else hit = fly(H, s, dt);
  if (s.v[2] > 222) { s.ground = false; return hit; } const dn = trace(H, s.o, [s.o[0], s.o[1], s.o[2] - (was ? STEP : 1)]); s.ground = dn.f < 1 && dn.n[2] >= .7 && !dn.all; if (s.ground) { s.o = dn.p; s.v[2] = 0; } return hit;   // 222: Quake's 180, in units of 12 to the foot
}
// the floor below a point. up: how much higher to look at most, so that being a little under a floor still finds it. null: nothing below, NaN: deep inside something solid
export function floorAt(H, x, y, z, up, bottom) {
  for (const k of [2, up / 2, up]) { if (solid(H, [x, y, z + k])) continue; const t = trace(H, [x, y, z + k], [x, y, bottom]); return t.f < 1 ? t.p[2] - EPS : null; }
  return NaN;
}
// file -> { head, a: name -> typed array }
export function unpack(buf) { const n = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), T = { f4: Float32Array, u4: Uint32Array, i4: Int32Array, u2: Uint16Array, i1: Int8Array, u1: Uint8Array }, a = {}; for (const k in head.arrays) { const [t, off, len] = head.arrays[k]; a[k] = new T[t](buf, 4 + n + off, len); } return { head, a }; }
export const hull = (d, k) => ({ planes: d.a[`h${k}p`], nodes: d.a[`h${k}n`], heads: d.head['heads' + k], boxes: d.head.boxes });
