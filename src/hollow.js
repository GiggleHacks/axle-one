// hollow.js v1.0 - caverns that go all the way round inside a world: shells of air between a floor and a roof, one below the other, and a hollow heart. No graphics and no page needed, so it can be tested.
// A Layer is a hole in the rock like any other (Carve in carve.js): it lies in the same Field, so you dig into it, out of it, and shoot its roof down. Positions are km, in the axes of the turning planet.
// Floor and roof are heights on a fixed net of triangles, and the net is also what is drawn: what you see is exactly what you bump into.
import { noise } from './gnosis-shape.js';
const Q4 = 4 / Math.PI, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const K = 16, W1 = K + 3, SIDE = .1, FAR = 1.4;          // squares along one patch, its corners with a rim round them, how long a patch is (km), how far one look goes through a cavern (km)
// how deep the caves can start in each direction: the lowest ground anywhere near, smoothed, so that no roof ever comes out of a valley. h(x, y, z): the ground's radius
export function ceilingOf(h, w = 240, n = 120) {
  const a = new Float64Array(w * n), D = Math.PI / 180; let b = new Float64Array(w * n); for (let j = 0; j < n; j++) for (let i = 0; i < w; i++) { const la = (90 - (j + .5) / n * 180) * D, lo = (-180 + (i + .5) / w * 360) * D; a[j * w + i] = h(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo)); }
  const pass = (from, to, fn, start, r) => { for (let j = 0; j < n; j++) { const wide = Math.min(w >> 1, Math.ceil(r / Math.max(.08, Math.cos((90 - (j + .5) / n * 180) * D)))); for (let i = 0; i < w; i++) { let v = start, c = 0; for (let y = -r; y <= r; y++) { const J = clamp(j + y, 0, n - 1); for (let x = -wide; x <= wide; x++) { const q = from[J * w + ((i + x) % w + w) % w]; v = fn(v, q); c++; } } to[j * w + i] = fn === Math.min ? v : v / c; } } };
  pass(a, b, Math.min, 1e9, 3); let c = a; for (let k = 0; k < 3; k++) { pass(b, c, (v, q) => v + q, 0, 1); [b, c] = [c, b]; }
  return (x, y, z) => { const fx = (Math.atan2(-z, x) / D + 180) / 360 * w - .5, fy = clamp((90 - Math.asin(clamp(y, -1, 1)) / D) / 180 * n - .5, 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, i0 = (i % w + w) % w, i1 = (i0 + 1) % w; return (b[j * w + i0] * (1 - u) + b[j * w + i1] * u) * (1 - v) + (b[(j + 1) * w + i0] * (1 - u) + b[(j + 1) * w + i1] * u) * v; };
}
// f: how far out, as a part of the way to the ground. tall: metres from floor to roof. rough: how hilly. posts: how many pillars. mid: set for the heart, a radius in km that is the same all round
export class Layer {
  constructor(i, o, R, top) {
    this.i = i; this.o = o; this.x = this.y = this.z = 0; this.r = 1; this.core = 1; this.layer = 1; this.surf = false; this.WR = R; this.top = top; this.mean = o.mid || R * o.f; this.cache = new Map(); this.hit = 0; this.over = false; this.b = [0, 0];
    let lo = 1e9, hi = 0; if (o.mid) lo = hi = o.mid; else for (let j = 0; j < 90; j++) for (let k = 0; k < 180; k++) { const la = ((j + .5) / 90 - .5) * Math.PI, a = k / 180 * Math.PI * 2, r = this.mid(Math.cos(la) * Math.cos(a), Math.sin(la), Math.cos(la) * Math.sin(a)); if (r < lo) lo = r; if (r > hi) hi = r; }
    const swing = o.tall * .0011 + .07 * (o.rough ?? 1); this.lo = lo * .985 - swing; this.R = hi * 1.015 + swing; this.N = Math.max(8, Math.round(this.mean * Math.PI / 2 / SIDE));
  }
  mid(x, y, z) { const { f, mid } = this.o; return mid || this.WR * f * (1 + f * (this.top(x, y, z) / this.WR - 1)); }          // the nearer to the middle, the rounder
  // floor and roof this way, km. x y z: a unit direction
  shape(x, y, z, out) {
    const o = this.o, s = this.mean * 1000, n = (L, k) => noise(x * s / L + k * 7.13 + this.i * 31.7, y * s / L - k * 3.9, z * s / L + k * 11.3), r = this.mid(x, y, z), g = o.rough ?? 1;
    const wide = n(240, 1), hill = n(70, 2); let lo = (wide * 15 + hill * 5 + n(19, 3) * 1.1) * g, hi = o.tall * (1 + .32 * n(300, 4)) + n(75, 5) * 9 * g + n(18, 6) * 1.6;
    const post = sm(n(105, 7) + .22 * n(33, 8), 1.02 - (o.posts ?? 1) * .5, 1.16 - (o.posts ?? 1) * .5), fang = n(23, 9); lo += post * o.tall * .62; hi -= post * o.tall * .62; if (fang > .45) hi -= (fang - .45) * 34; if (fang < -.55) lo += (-.55 - fang) * 22;          // pillars where both meet, and teeth above and below
    if (hi < lo) hi = lo = (hi + lo) / 2; out[0] = r + lo / 1000; out[1] = r + hi / 1000; return out;
  }
  dir(f, a, b, d) { const u = Math.tan((a / this.N * 2 - 1) / Q4), v = Math.tan((b / this.N * 2 - 1) / Q4), l = 1 / Math.sqrt(1 + u * u + v * v), k = f >> 1; d[k] = (f & 1 ? -1 : 1) * l; d[(k + 1) % 3] = u * l; d[(k + 2) % 3] = v * l; return d; }          // a, b: patches along a side of the cube
  patch(key) {          // floor and roof at the corners of one patch, worked out when somebody first asks
    let p = this.cache.get(key); if (p) return p; if (this.cache.size > 2600) { let n = 700; for (const k of this.cache.keys()) { this.cache.delete(k); if (!--n) break; } }
    const N = this.N, j = key % N, i = Math.floor(key / N) % N, f = Math.floor(key / N / N), d = [0, 0, 0]; p = new Float64Array(W1 * W1 * 2); for (let a = 0; a < W1; a++) for (let b = 0; b < W1; b++) { this.dir(f, i + (a - 1) / K, j + (b - 1) / K, d); this.shape(d[0], d[1], d[2], this.b); const q = (a * W1 + b) * 2; p[q] = this.b[0]; p[q + 1] = this.b[1]; } this.cache.set(key, p); return p;
  }
  keyAt(x, y, z) { this.find(x, y, z); return this.k; }
  find(x, y, z) {          // which patch, and where on it
    const X = Math.abs(x), Y = Math.abs(y), Z = Math.abs(z), N = this.N; let f, k, u, v; if (X >= Y && X >= Z) { f = x < 0 ? 1 : 0; k = X; u = y; v = z; } else if (Y >= Z) { f = y < 0 ? 3 : 2; k = Y; u = z; v = x; } else { f = z < 0 ? 5 : 4; k = Z; u = x; v = y; } if (k < 1e-300) { k = 1; }
    const a = clamp((Math.atan(u / k) * Q4 + 1) * N / 2, 0, N - 1e-9), b = clamp((Math.atan(v / k) * Q4 + 1) * N / 2, 0, N - 1e-9), i = a | 0, j = b | 0; this.k = (f * N + i) * N + j; this.a = (a - i) * K; this.c = (b - j) * K;
  }
  // floor (this.ri) and roof (this.ro) under and over a point, off the same triangles that are drawn
  at(x, y, z) {
    this.find(x, y, z); const p = this.patch(this.k), i = Math.min(K - 1, this.a | 0), j = Math.min(K - 1, this.c | 0), u = this.a - i, v = this.c - j, A = ((i + 1) * W1 + j + 1) * 2, B = A + W1 * 2, C = A + 2, E = B + 2, up = u + v > 1; this.t = (i * K + j) * 2 + up;
    for (let k = 0; k < 2; k++) { const r = up ? p[E + k] + (p[C + k] - p[E + k]) * (1 - u) + (p[B + k] - p[E + k]) * (1 - v) : p[A + k] + (p[B + k] - p[A + k]) * u + (p[C + k] - p[A + k]) * v; k ? this.ro = r : this.ri = r; }
  }
  has(x, y, z) { const l = Math.sqrt(x * x + y * y + z * z); if (l < this.lo || l > this.R) return false; this.at(x, y, z); return l > this.ri && l < this.ro; }
  sd(x, y, z) { const l = Math.sqrt(x * x + y * y + z * z); if (l < this.lo || l > this.R) return Math.max(-9, -Math.max(this.lo - l, l - this.R)) - .001; this.at(x, y, z); return Math.min(l - this.ri, this.ro - l) * .8; }
  byte() { return 1; }          // never as high as the ground
  near(p, pad = 0) { const l = Math.sqrt(p.x * p.x + p.y * p.y + p.z * p.z); if (l < this.lo - pad || l > this.R + pad) return false; this.at(p.x, p.y, p.z); return l > this.ri - pad - .01 && l < this.ro + pad + .01; }
  meets(c, pad = 0) { const r = c.R + pad + .07; return this.near(c, r); }
  exit(px, py, pz, ex, ey, ez) {          // from inside, along a unit vector, to the wall. over: still in the open when it stopped looking
    this.over = false; const l = Math.sqrt(px * px + py * py + pz * pz) || 1e-9, c = (px * ex + py * ey + pz * ez) / l;
    if (c < -.9999999 || c > .9999999) { this.at(px, py, pz); const d = c < 0; this.hit = this.k * 4096 + this.t * 2 + !d; return Math.max(0, d ? l - this.ri : this.ro - l); }
    let t = 0, was = 0; for (let n = 0; n < 420; n++) {
      const x = px + ex * t, y = py + ey * t, z = pz + ez * t, r = Math.sqrt(x * x + y * y + z * z); this.at(x, y, z); const d = Math.min(r - this.ri, this.ro - r);
      if (d <= 0) { let lo = was, hi = t; for (let i = 0; i < 16; i++) { const m = (lo + hi) / 2; this.has(px + ex * m, py + ey * m, pz + ez * m) ? lo = m : hi = m; } const X = px + ex * hi, Y = py + ey * hi, Z = pz + ez * hi; this.at(X, Y, Z); const q = Math.sqrt(X * X + Y * Y + Z * Z); this.hit = this.k * 4096 + this.t * 2 + (q > (this.ri + this.ro) / 2); return lo; }
      if (t > FAR) break; was = t; t += Math.max(.0006, Math.min(.05, d * .55));
    }
    this.over = true; this.hit = 0; return t;
  }
  corner(key, a, b, k, o) { const N = this.N, d = o || [0, 0, 0], p = this.patch(key), r = p[((a + 1) * W1 + b + 1) * 2 + k]; this.dir(Math.floor(key / N / N), Math.floor(key / N) % N + a / K, key % N + b / K, d); d[0] *= r; d[1] *= r; d[2] *= r; return d; }
  normal(h, out) {          // into the air, from the triangle that was hit
    const key = Math.floor(h / 4096), roof = h % 2, t = Math.floor(h % 4096 / 2), up = t % 2, i = (t >> 1) / K | 0, j = (t >> 1) % K, P = up ? [[i + 1, j + 1], [i, j + 1], [i + 1, j]] : [[i, j], [i + 1, j], [i, j + 1]], [A, B, C] = P.map(q => this.corner(key, q[0], q[1], roof));
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = C[0] - A[0], vy = C[1] - A[1], vz = C[2] - A[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = (Math.hypot(x, y, z) || 1) * ((x * A[0] + y * A[1] + z * A[2] > 0) === !roof ? 1 : -1); out.x = x / l; out.y = y / l; out.z = z / l; return out;
  }
  // one patch as loose triangles, S numbers a corner: metres from its middle, a smooth normal, no daylight, how deep it lies
  build(key, S = 9) {
    const p = this.patch(key), N = this.N, f = Math.floor(key / N / N), I = Math.floor(key / N) % N, J = key % N, P = new Float64Array(W1 * W1 * 6), d = [0, 0, 0], c = this.dir(f, I + .5, J + .5, [0, 0, 0]), out = [];
    { const q = ((K / 2 + 1) * W1 + K / 2 + 1) * 2, r = (p[q] + p[q + 1]) / 2; c[0] *= r; c[1] *= r; c[2] *= r; } const deep = this.top(c[0] / Math.hypot(...c), c[1] / Math.hypot(...c), c[2] / Math.hypot(...c)); let R = 0;
    for (let a = 0; a < W1; a++) for (let b = 0; b < W1; b++) { const q = (a * W1 + b) * 2; this.dir(f, I + (a - 1) / K, J + (b - 1) / K, d); for (let k = 0; k < 2; k++) for (let e = 0; e < 3; e++) P[q * 3 + k * 3 + e] = d[e] * p[q + k]; }
    const at = (a, b, k) => ((a + 1) * W1 + b + 1) * 6 + k * 3, V = new Map(), corner = (a, b, k) => {
      const id = at(a, b, k); let v = V.get(id); if (v) return v; const A = at(a - 1, b, k), B = at(a + 1, b, k), C = at(a, b - 1, k), D = at(a, b + 1, k), ux = P[B] - P[A], uy = P[B + 1] - P[A + 1], uz = P[B + 2] - P[A + 2], vx = P[D] - P[C], vy = P[D + 1] - P[C + 1], vz = P[D + 2] - P[C + 2];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const l = Math.hypot(x, y, z) * ((x * P[id] + y * P[id + 1] + z * P[id + 2] > 0) === !k ? 1 : -1), m = [P[id] - c[0], P[id + 1] - c[1], P[id + 2] - c[2]], h = Math.hypot(...m); if (h > R) R = h;
      v = [m[0] * 1000, m[1] * 1000, m[2] * 1000, x / l, y / l, z / l, 0, 0, (deep - Math.hypot(P[id], P[id + 1], P[id + 2])) * 1000]; V.set(id, v); return v;
    }, open = (a, b) => { const q = ((a + 1) * W1 + b + 1) * 2; return p[q + 1] - p[q] > 1e-7; };
    for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) for (const T of [[[a, b], [a + 1, b], [a, b + 1]], [[a + 1, b + 1], [a, b + 1], [a + 1, b]]]) {
      if (!T.some(q => open(q[0], q[1]))) continue;
      for (let k = 0; k < 2; k++) { const [A, B, C] = T.map(q => corner(q[0], q[1], k)), x = (B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), y = (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), z = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), out1 = x * c[0] + y * c[1] + z * c[2] > 0; for (const v of out1 === !k ? [A, B, C] : [A, C, B]) for (let e = 0; e < S; e++) out.push(v[e]); }
    }
    return { x: c[0], y: c[1], z: c[2], R: R + .001, r: .06, V: out, key, L: this };
  }
}
// ---------------------------------------------------------------- how fast you get down there
// A shot takes out as much rock as the time since the last one allows, so any gun needs about the same: a good quarter of an hour of steady firing from the ground to the middle
export const RATE = 41;          // metres a second, at the very best
const WEIGHT = { 2: 1, 26: 1, 12: 2, 24: 2, 9: 1.2, 8: .5, 17: .4 };          // rocket, grenade, BFG, the big found ones, a crash, the ship's lasers, the saw
// k: which gun. deep: metres of rock overhead. clear: metres to the nearest cavern. tall: how high the ground is this way, against the mean. since: seconds since the last hole. Gives metres
export function bite(k, deep, clear, tall, since) {
  const w = WEIGHT[k] || 1, small = Math.min(9, 3.4 * w), big = 20.5 * w * clamp(tall, .7, 1.3), r = small + (big - small) * sm(deep, 6, 260); return Math.max(.9, Math.min(r, 8 + Math.max(0, clear) * .35, deep > 60 ? RATE / 1.25 * Math.min(2.5, since) : r));
}
