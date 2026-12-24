// gnosis-shape.js v2.0 - the shape of Planet Gnosis: the approved Mount John height map, read in the game's own directions. Pure: no page, so node can test it
import { clamp, lerp, ridgedFbm3, sampleHeightBilinear, sampleRGBBilinear } from './gnosis-mj.js';
const D = Math.PI / 180, TAU = Math.PI * 2, sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const dirAt = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)];          // the game's axes, as ephem.dirOf
export const LOOK = { crag: 1.04, faceProtect: .75, headWidth: 1.03, headHeight: 1.01 };          // the approved "heh" settings that change the shape

// the viewer's head looks along +z with its crown up. In the game it is turned half round, so the face looks down -z (longitude 90 east).
export function spotOf(x, y, z) {          // a game direction -> the direction in the head's own axes, and where that is on its maps
  let vx = -x / LOOK.headWidth, vy = y / LOOK.headHeight, vz = -z; const l = Math.hypot(vx, vy, vz) || 1; vx /= l; vy /= l; vz /= l;
  return [vx, vy, vz, (Math.atan2(vx, vz) / TAU + .5) % 1, Math.acos(clamp(vy, -1, 1)) / Math.PI];
}
// how far out the surface is this way, in the viewer's units: the same sum its geometry and vertex shader make
export function headRadius(m, x, y, z) {
  const [vx, vy, vz, u, v] = spotOf(x, y, z), { rMin, rMax } = m.meta;
  const r = (rMin + sampleHeightBilinear(m.h.data, m.h.width, m.h.height, u, v) * (rMax - rMin)) * 2.08;
  const zone = sampleRGBBilinear(m.z.data, m.z.width, m.z.height, u, v), feat = sampleRGBBilinear(m.f.data, m.f.width, m.f.height, u, v), skin = zone[0];
  const eyeLip = Math.max(Math.min(1, (feat[0] + feat[1]) * 1.45) * .96, Math.min(1, feat[2] * 1.15) * .85);
  const face = clamp((1.18 - Math.hypot((u - .516) / .165, (v - .615) / .235)) / .55, 0, 1);
  const lo = ridgedFbm3(vx * 5.6 + 1.3, vy * 6.4 - .7, vz * 5.6 + 2.1, 4), hi = ridgedFbm3(vx * 14 - 2.2, vy * 15 + 1.8, vz * 14 - .5, 3), strata = Math.sin(vy * 26 + r * 11 + lo * 3.8) * .5 + .5;
  const crag = ((lo - .44) * .9 + (hi - .44) * .42 + (strata - .5) * .14) * lerp(1, .35, skin * .85);
  return (r + crag * (1 - Math.max(eyeLip, face * LOOK.faceProtect)) * LOOK.crag * .175) * Math.hypot(vx * LOOK.headWidth, vy * LOOK.headHeight, vz);
}
// the whole world baked once: a radius for every lat and lon. Row 0 is north, column 0 is longitude -180
export function grid(m, w = 768, h = 384) {
  const r = new Float32Array(w * h); let s = 0, W = 0;
  for (let j = 0; j < h; j++) { const lat = 90 - (j + .5) / h * 180, k = Math.cos(lat * D); for (let i = 0; i < w; i++) { const d = dirAt(lat, -180 + (i + .5) / w * 360), q = headRadius(m, d[0], d[1], d[2]); r[j * w + i] = q; s += q * k; W += k; } }
  return { w, h, r, mean: s / W || 1 };
}
export function radiusAt(G, x, y, z) {          // x y z: a unit direction. Smooth between the baked points
  const lat = Math.asin(clamp(y, -1, 1)) / D, lon = Math.atan2(-z, x) / D, fx = (lon + 180) / 360 * G.w - .5, fy = clamp((90 - lat) / 180 * G.h - .5, 0, G.h - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
  const a = ((i % G.w) + G.w) % G.w, b = (a + 1) % G.w, p = j * G.w, q = p + G.w, r = G.r;
  return (r[p + a] * (1 - u) + r[p + b] * u) * (1 - v) + (r[q + a] * (1 - u) + r[q + b] * u) * v;
}
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export function noise(x, y, z) {          // value noise, -1 to 1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
// which half of the world the rocks and plants take after: 0 grey (west), 1 rust (east)
export const marsness = (x, y, z) => sm(-z + noise(x * 4 + 3, y * 4, z * 4) * .13 + noise(x * 15, y * 15 + 7, z * 15) * .05, -.05, .05);
const stub = (x, y, z) => 1 / Math.hypot(x, y / 1.22, z / .9) + .1 * Math.exp(-((Math.asin(clamp(y, -1, 1)) / D) ** 2 + (Math.atan2(-z, x) / D + 90) ** 2) / 120);          // the maps left out: an egg with a nose
const RIPPLE = [[.17, .006], [.05, .0016]];          // wavelength km, height km: only felt underfoot
// height in km above a sphere of radius R in the direction x y z. cell: the size of the ground squares, finer ripples are left out
export function height(G, x, y, z, R, cell = 0) {
  let h = ((G ? radiusAt(G, x, y, z) / G.mean : stub(x, y, z)) - 1) * R;
  for (const [L, a] of RIPPLE) { if (cell && L < cell * 2.2) continue; const f = R / L; h += a * noise(x * f + L * 7.3, y * f, z * f - L * 3.1); }
  return h;
}
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }          // the same dice every time
