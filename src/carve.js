// carve.js v1.0 - holes in solid rock. A blast takes one bumpy ball out of the world, Red Faction's Geo-Mod idea: rock is whatever lies below the terrain and in none of the balls.
// No graphics and no page needed, so it can be tested. Positions and sizes are km, in the axes of the turning planet.
import { sn } from './noise.js';
const MM = 1e-6, Q4 = 4 / Math.PI;
export const ROUND = 5e5;                                  // seeds from here up make a rounder ball. For crash craters: so shallow a cut shows every bump many times over
export const TUBE = 4e5, tube = s => s >= TUBE && s < ROUND;          // and from here to ROUND a link of a burrow (burrow.js): rounder too, and with fewer corners, since there are hundreds
// ---------------------------------------------------------------- one ball: a cube blown up to a sphere, every corner pushed in or out by noise
const grids = [], grid = N => { let G = grids[N]; if (!G) { G = grids[N] = new Float64Array(N + 1); for (let i = 0; i <= N; i++) G[i] = Math.tan((i / N * 2 - 1) / Q4); } return G; };
export class Carve {
  constructor(x, y, z, r, seed = 1, n = 0) {
    this.x = x; this.y = y; this.z = z; this.r = r; this.seed = seed; this.R = r * (seed >= ROUND ? 1.074 : 1.246); this.p = this.m = null; this.N = n || (tube(seed) ? r > .1 ? 30 : 10 : seed >= ROUND && r > .3 ? 44 : 0) || Math.max(12, Math.min(26, Math.round(9 + Math.log2(Math.max(1, r * 1000)) * 2.4)));          // R: no bump reaches further. The wall itself is only worked out when somebody comes near: a way down to the middle of a world is two thousand holes
  }
  get P() { if (!this.p) this.shape(); return this.p; }
  get M() { if (!this.m) this.shape(); this.hot = 1; return this.m; }
  get G() { return grid(this.N); }
  rest() { this.p = this.m = null; this.r0 = 0; }
  shape() {
    const N = this.N, G = this.G, r = this.r;
    const W = N + 1, P = this.p = new Float64Array(6 * W * W * 3), d = [0, 0, 0];
    for (let f = 0; f < 6; f++) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { this.dir(f, i, j, d); const k = this.bump(d[0], d[1], d[2]) * r, q = (f * W * W + j * W + i) * 3; P[q] = d[0] * k; P[q + 1] = d[1] * k; P[q + 2] = d[2] * k; }
    // every flat triangle as a plane m with m.p = 1 on it, so "inside" is one dot product
    const M = this.m = new Float64Array(6 * N * N * 2 * 3); let o = 0; for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = (f * W * W + j * W + i) * 3, b = a + 3, c = a + W * 3, e = c + 3; o = this.plane(a, b, c, o); o = this.plane(e, c, b, o); }
  }
  dir(f, i, j, d) { const a = f >> 1, s = f & 1 ? -1 : 1, u = this.G[i], v = this.G[j], l = 1 / Math.sqrt(1 + u * u + v * v); d[a] = s * l; d[(a + 1) % 3] = u * l; d[(a + 2) % 3] = v * l; }
  bump(x, y, z) { const s = this.seed % 1000 * 3.7 + 11, k = this.seed >= TUBE ? .3 : 1; return 1 + k * (.13 * sn(x * 1.3 + s, y * 1.3 - s, z * 1.3) + .08 * sn(x * 3.1 - s, y * 3.1, z * 3.1 + s) + .035 * sn(x * 7.3, y * 7.3 + s, z * 7.3 - s)); }
  plane(a, b, c, o) { const P = this.p, M = this.m, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, k = nx * P[a] + ny * P[a + 1] + nz * P[a + 2]; M[o] = nx / k; M[o + 1] = ny / k; M[o + 2] = nz / k; return o + 3; }
  // which triangle a direction goes through: an index into M
  tri(x, y, z) {
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z); let f, k, u, v; if (X >= Y && X >= Z) { f = x < 0 ? 1 : 0; k = X; u = y; v = z; } else if (Y >= Z) { f = y < 0 ? 3 : 2; k = Y; u = z; v = x; } else { f = z < 0 ? 5 : 4; k = Z; u = x; v = y; } if (k < 1e-300) return 0; u /= k; v /= k;
    const N = this.N, G = this.G; let i = (Math.atan(u) * Q4 + 1) * N / 2 | 0, j = (Math.atan(v) * Q4 + 1) * N / 2 | 0; if (i >= N) i = N - 1; if (j >= N) j = N - 1; const a = (u - G[i]) / (G[i + 1] - G[i]), b = (v - G[j]) / (G[j + 1] - G[j]); return ((f * N + j) * N + i) * 6 + (a + b > 1 ? 3 : 0);
  }
  // how deep in the hole a point is, km. Below zero: in the rock around it. x, y, z from the centre
  sd(x, y, z) { const l = Math.sqrt(x * x + y * y + z * z); if (l < 1e-12) return this.r * .7; const M = this.M, o = this.tri(x, y, z), k = M[o] * x + M[o + 1] * y + M[o + 2] * z; return l * (1 / k - 1); }
  // the same as one byte, 128 on the wall and span steps to the metre. Only close to the wall does it matter where exactly the wall is: most of a big hole is plainly in or plainly out
  byte(x, y, z, span) {
    if (!this.r0) { const M = this.M; let m = 0; for (let o = 0; o < M.length; o += 3) { const q = M[o] * M[o] + M[o + 1] * M[o + 1] + M[o + 2] * M[o + 2]; if (q > m) m = q; } this.r0 = 1 / Math.sqrt(m); }          // no wall is nearer to the middle than this
    const q = x * x + y * y + z * z, w = 128 / span / 1000, i = this.r0 - w, o = this.R + w; if (i > 0 && q < i * i) return 255; if (q > o * o) return 1; return Math.max(1, Math.min(255, Math.round(128 + this.sd(x, y, z) * 1000 * span)));
  }
  has(px, py, pz) { const x = px - this.x, y = py - this.y, z = pz - this.z, q = x * x + y * y + z * z, r = this.r; if (q > this.R * this.R) return false; if (q < r * r * .5) return true; const M = this.M, o = this.tri(x, y, z); return M[o] * x + M[o + 1] * y + M[o + 2] * z < 1; }
  // from a point inside, the way to the wall along a unit vector. Leaves the triangle it hits in this.hit
  exit(px, py, pz, ex, ey, ez) {
    const x = px - this.x, y = py - this.y, z = pz - this.z, M = this.M, b = x * ex + y * ey + z * ez, c = x * x + y * y + z * z - this.r * this.r; let lo = 0, hi = this.R * 2.02, t = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - c))), o = 0;
    for (let i = 0; i < 40; i++) { const qx = x + ex * t, qy = y + ey * t, qz = z + ez * t; o = this.tri(qx, qy, qz); const k = M[o] * qx + M[o + 1] * qy + M[o + 2] * qz, s = M[o] * ex + M[o + 1] * ey + M[o + 2] * ez; if (k < 1) lo = t; else hi = t; if (hi - lo < 1e-10) break; let n = s > 1e-12 ? t + (1 - k) / s : -1; if (Math.abs(n - t) < 1e-10) { t = n; break; } if (!(n > lo && n < hi)) n = (lo + hi) / 2; t = n; } this.hit = o; return Math.max(0, t);
  }
  normal(o, out) { const M = this.M, l = -1 / Math.hypot(M[o], M[o + 1], M[o + 2]); out.x = M[o] * l; out.y = M[o + 1] * l; out.z = M[o + 2] * l; return out; }          // points into the hole
  // the wall as loose triangles seen from inside, in metres from the centre: x y z and a smooth normal for each corner
  soup() {
    const { N, P } = this, W = N + 1, S = new Float64Array(6 * W * W * 6), d = [0, 0, 0], out = []; for (let f = 0; f < 6; f++) for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const q = f * W * W + j * W + i; this.dir(f, i, j, d); const [x, y, z] = d, k = this.bump(x, y, z), e = .06; let ax = Math.abs(x) < .6 ? 1 : 0, ay = 1 - ax, tx = y * 0 - z * ay, ty = z * ax - x * 0, tz = x * ay - y * ax; const l = 1 / Math.hypot(tx, ty, tz); tx *= l; ty *= l; tz *= l; const sx = y * tz - z * ty, sy = z * tx - x * tz, sz = x * ty - y * tx;
      const g = (a, b, c) => { const X = x + a * e, Y = y + b * e, Z = z + c * e, m = 1 / Math.hypot(X, Y, Z); return (this.bump(X * m, Y * m, Z * m) - k) / e / k; }, gt = g(tx, ty, tz), gs = g(sx, sy, sz); let nx = -x + tx * gt + sx * gs, ny = -y + ty * gt + sy * gs, nz = -z + tz * gt + sz * gs; const m = 1 / Math.hypot(nx, ny, nz); S.set([P[q * 3] * 1000, P[q * 3 + 1] * 1000, P[q * 3 + 2] * 1000, nx * m, ny * m, nz * m], q * 6);
    }
    const put = q => { for (let k = 0; k < 6; k++) out.push(S[q * 6 + k]); }; for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = f * W * W + j * W + i, b = a + 1, c = a + W, e = c + 1, L = f & 1 ? [a, b, c, e, c, b] : [a, c, b, e, b, c]; for (const q of L) put(q); } return out;
  }
}
// ---------------------------------------------------------------- triangles. V: loose corners, S numbers each, x y z first. f(x, y, z) above zero is cut away
export function cut(V, S, f, rim) {
  const out = [], n = V.length, T = S * 3; let same = true;
  for (let t = 0; t < n; t += T) {
    const a = f(V[t], V[t + 1], V[t + 2]), b = f(V[t + S], V[t + S + 1], V[t + S + 2]), c = f(V[t + 2 * S], V[t + 2 * S + 1], V[t + 2 * S + 2]), k = (a > 0) + (b > 0) + (c > 0); if (k === 0) { for (let i = 0; i < T; i++) out.push(V[t + i]); continue; } same = false; if (k === 3) continue;
    const alone = k === 1 ? (a > 0 ? 0 : b > 0 ? 1 : 2) : (a <= 0 ? 0 : b <= 0 ? 1 : 2), F = [a, b, c], A = t + alone * S, B = t + (alone + 1) % 3 * S, C = t + (alone + 2) % 3 * S, fa = F[alone], p = edge(V, S, A, B, fa, F[(alone + 1) % 3], f), q = edge(V, S, A, C, fa, F[(alone + 2) % 3], f);
    if (k === 2) { for (let i = 0; i < S; i++) out.push(V[A + i]); out.push(...p, ...q); rim?.push(p, q); } else { out.push(...p); for (let i = 0; i < S; i++) out.push(V[B + i]); for (let i = 0; i < S; i++) out.push(V[C + i]); out.push(...p); for (let i = 0; i < S; i++) out.push(V[C + i]); out.push(...q); rim?.push(q, p); }
  } return same ? V : out;
}
function edge(V, S, A, B, fa, fb, f) {                        // where f crosses zero between two corners, kept on the side that stays
  let lo = 0, hi = 1, a = fa, b = fb, t = .5; const x = V[A], y = V[A + 1], z = V[A + 2], dx = V[B] - x, dy = V[B + 1] - y, dz = V[B + 2] - z; for (let i = 0; i < 5; i++) { t = lo + (hi - lo) * Math.max(.05, Math.min(.95, a / (a - b))); const c = f(x + dx * t, y + dy * t, z + dz * t); if ((c > 0) === (fa > 0)) { lo = t; a = c; } else { hi = t; b = c; } if (Math.abs(c) < 1e-4) break; }
  const o = new Array(S); for (let i = 0; i < S; i++) o[i] = V[A + i] + (V[B + i] - V[A + i]) * t; return o;
}
// split triangles that touch a ball (metres) until no side is longer than e, so a small hole in a big flat face is not missed
export function fine(V, S, x, y, z, r, e) {
  const out = [], T = S * 3, e2 = e * e, st = []; let same = true; for (let t = 0; t < V.length; t += T) {
    if (!touch(V, S, t, x, y, z, r)) { for (let i = 0; i < T; i++) out.push(V[t + i]); continue; } st.length = 0; st.push(V.slice(t, t + T)); while (st.length) {
      const q = st.pop(); let b = 0, bl = 0; for (let k = 0; k < 3; k++) { const i = k * S, j = (k + 1) % 3 * S, l = (q[i] - q[j]) ** 2 + (q[i + 1] - q[j + 1]) ** 2 + (q[i + 2] - q[j + 2]) ** 2; if (l > bl) { bl = l; b = k; } } if (bl <= e2 || !touch(q, S, 0, x, y, z, r)) { for (let i = 0; i < T; i++) out.push(q[i]); continue; } same = false;
      const A = b * S, B = (b + 1) % 3 * S, C = (b + 2) % 3 * S, m = new Array(S); for (let i = 0; i < S; i++) m[i] = (q[A + i] + q[B + i]) / 2; const a = Array.prototype.slice.call(q, A, A + S), bb = Array.prototype.slice.call(q, B, B + S), c = Array.prototype.slice.call(q, C, C + S); st.push([...a, ...m, ...c], [...m, ...bb, ...c]); }
  } return same ? V : out;
}
function touch(V, S, t, x, y, z, r) {                         // could this triangle reach the ball? A quick box test, then its distance from the plane
  const a = t, b = t + S, c = t + 2 * S; if (Math.max(V[a], V[b], V[c]) < x - r || Math.min(V[a], V[b], V[c]) > x + r || Math.max(V[a + 1], V[b + 1], V[c + 1]) < y - r || Math.min(V[a + 1], V[b + 1], V[c + 1]) > y + r || Math.max(V[a + 2], V[b + 2], V[c + 2]) < z - r || Math.min(V[a + 2], V[b + 2], V[c + 2]) > z + r) return false;
  const ux = V[b] - V[a], uy = V[b + 1] - V[a + 1], uz = V[b + 2] - V[a + 2], vx = V[c] - V[a], vy = V[c + 1] - V[a + 1], vz = V[c + 2] - V[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, d = nx * (x - V[a]) + ny * (y - V[a + 1]) + nz * (z - V[a + 2]); return d * d <= r * r * (nx * nx + ny * ny + nz * nz);
}
// ---------------------------------------------------------------- all the holes of one world
export class Field {
  constructor(terrain) { this.T = terrain; this.list = []; this.map = new Map(); this.lv = new Map(); this.c = null; this.hit = 0; }
  key(l, x, y, z) { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629) ^ Math.imul(l + 40, 1274126177); return Math.imul(h ^ h >>> 15, 1274126177); }
  cells(c, fn) { const l = Math.ceil(Math.log2(c.R * 1000)) + 1, s = 2 ** l / 1000, seen = new Set(); for (const x of [c.x - c.R, c.x + c.R]) for (const y of [c.y - c.R, c.y + c.R]) for (const z of [c.z - c.R, c.z + c.R]) { const k = this.key(l, Math.floor(x / s), Math.floor(y / s), Math.floor(z / s)); if (!seen.has(k)) { seen.add(k); fn(k); } } return l; }
  add(c) { this.list.push(c); const l = this.cells(c, k => { const a = this.map.get(k); a ? a.push(c) : this.map.set(k, [c]); }); const n = this.lv.get(l); n ? n.n++ : this.lv.set(l, { n: 1, s: 2 ** l / 1000 }); return c; }
  drop(c) { const i = this.list.indexOf(c); if (i < 0) return; this.list.splice(i, 1); const l = this.cells(c, k => { const a = this.map.get(k); if (!a) return; const j = a.indexOf(c); if (j >= 0) a.splice(j, 1); if (!a.length) this.map.delete(k); }); const n = this.lv.get(l); if (n && !--n.n) this.lv.delete(l); }
  touching(c, pad = 0) { return this.list.filter(o => o !== c && (o.layer ? o.meets(c, pad) : c.layer ? c.meets(o, pad) : (o.x - c.x) ** 2 + (o.y - c.y) ** 2 + (o.z - c.z) ** 2 < (o.R + c.R + pad) ** 2)); }
  // the hole a point is in, or null. min: only count holes at least this big
  at(x, y, z, min = 0) { for (const [l, v] of this.lv) { const a = this.map.get(this.key(l, Math.floor(x / v.s), Math.floor(y / v.s), Math.floor(z / v.s))); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (c.r >= min && c.has(x, y, z)) return c; } } return null; }
  room(x, y, z) { let b = -1; for (const [l, v] of this.lv) { const a = this.map.get(this.key(l, Math.floor(x / v.s), Math.floor(y / v.s), Math.floor(z / v.s))); if (a) for (let i = 0; i < a.length; i++) { const c = a[i], X = x - c.x, Y = y - c.y, Z = z - c.z; if (X * X + Y * Y + Z * Z < c.R * c.R) { const d = c.sd(X, Y, Z); if (d > b) b = d; } } } return b; }          // km to the wall, at least
  run(x, y, z, ex, ey, ez, min) {                             // from inside a hole along a unit vector, through every hole that connects, to solid rock
    let t = 0; for (let n = this.list.length + 9; n > 0; n--) { let far = -1, w = null, o = 0; const X = x + ex * t, Y = y + ey * t, Z = z + ez * t; for (const [l, v] of this.lv) { const a = this.map.get(this.key(l, Math.floor(X / v.s), Math.floor(Y / v.s), Math.floor(Z / v.s))); if (a) for (let i = 0; i < a.length; i++) { const c = a[i]; if (c.r < min || !c.has(X, Y, Z)) continue; const d = c.exit(X, Y, Z, ex, ey, ez); if (d > far) { far = d; w = c; o = c.hit; } } } if (!w) break; t += far; this.c = w; this.hit = o; if (w.over) { w.over = false; break; } t += MM; }
    return Math.max(0, t - MM);          // over: a cavern so wide that it stopped looking
  }
  down(x, y, z, min = 0) { const l = Math.sqrt(x * x + y * y + z * z) || 1e-9; return Math.max(0, l - this.run(x, y, z, -x / l, -y / l, -z / l, min)); }          // radius of the floor under a point in a hole. 0: open down to the core
  // radius of what you would stand on at p. T: the terrain there
  ground(x, y, z, T, min = 0) {
    this.c = null; const l = Math.sqrt(x * x + y * y + z * z) || 1e-9, at = r => this.at(x / l * r, y / l * r, z / l * r, min); if (l >= T - MM) { const r = T - MM; return at(r) ? this.down(x / l * r, y / l * r, z / l * r, min) : T; }
    if (this.at(x, y, z, min)) return this.down(x, y, z, min); for (const h of [.00005, .00015, .0003, .0005, .0008, .0012, .0017, .0024]) { const r = l + h; if (r >= T) return T; if (at(r)) return this.down(x / l * r, y / l * r, z / l * r, min); } this.c = null; return T;       // a little way into the rock: up onto the floor. Deep in it: the surface
  }
  roof(x, y, z, T) { const l = Math.sqrt(x * x + y * y + z * z) || 1e-9; if (l >= T || !this.at(x, y, z)) return Infinity; const r = l + this.run(x, y, z, x / l, y / l, z / l, 0); return r >= T - MM ? Infinity : r; }
  rock(x, y, z) { const p = { x, y, z }; return x * x + y * y + z * z < this.T(p) ** 2 && !this.at(x, y, z); }
  // how far you can see from an open point along a unit vector, km, at most max. Steps through open air above the ground and through holes
  cast(x, y, z, ex, ey, ez, max, step = .00025) {
    let t = 0; const p = { x, y, z }; for (let i = 0; i < 400 && t < max; i++) { p.x = x + ex * t; p.y = y + ey * t; p.z = z + ez * t; const h = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z) - this.T(p); if (h > 0) { t += Math.max(step, h * .5); continue; } const d = this.run(p.x, p.y, p.z, ex, ey, ez, 0); if (d <= 0) return t; const X = p.x + ex * d, Y = p.y + ey * d, Z = p.z + ez * d; t += d; const g = Math.sqrt(X * X + Y * Y + Z * Z) - this.T({ x: X, y: Y, z: Z }); if (g < 0) return Math.min(max, t); t += step; } return Math.min(max, t);
  }
}
// ---------------------------------------------------------------- how big a hole gets. depth: km under the terrain
export const SIZE = { 2: .0034, 12: .012, 8: .0022, 9: .0055, 17: .0012, 24: .022, 26: .0058, 30: .0075 }, DEEP = .07, BIG = 120;          // rocket, BFG ball, the ship's lasers, a ship that crashes, the gauntlet's saw, the biggest found weapons, grenade launcher, earthbreaker
export const sizeAt = (k, depth) => Math.max(SIZE[k] || 0, Math.min(BIG, Math.max(0, depth) * DEEP * (SIZE[k] || 0) / SIZE[2]));
