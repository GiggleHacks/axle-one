// noise.js v1.0 - simplex noise + procedural relief for worlds without a public elevation model
const F3 = 1 / 3, G3 = 1 / 6, p = new Uint8Array(512), GX = [1, -1, 1, -1, 1, -1, 1, -1, 0, 0, 0, 0], GY = [1, 1, -1, -1, 0, 0, 0, 0, 1, -1, 1, -1], GZ = [0, 0, 0, 0, 1, 1, -1, -1, 1, 1, -1, -1];
{ let s = 1234567; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1));[a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) p[i] = a[i & 255]; }
export function sn(x, y, z) {
  const s = (x + y + z) * F3, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s), t = (i + j + k) * G3;
  const x0 = x - i + t, y0 = y - j + t, z0 = z - k + t; let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
  else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
  const I = i & 255, J = j & 255, K = k & 255; let n = 0;
  const c = (a, b, d, gi) => { let q = .6 - a * a - b * b - d * d; if (q > 0) { q *= q; const g = gi % 12; n += q * q * (GX[g] * a + GY[g] * b + GZ[g] * d); } };
  c(x0, y0, z0, p[I + p[J + p[K]]]); c(x0 - i1 + G3, y0 - j1 + G3, z0 - k1 + G3, p[I + i1 + p[J + j1 + p[K + k1]]]);
  c(x0 - i2 + 2 * G3, y0 - j2 + 2 * G3, z0 - k2 + 2 * G3, p[I + i2 + p[J + j2 + p[K + k2]]]); c(x0 - .5, y0 - .5, z0 - .5, p[I + 1 + p[J + 1 + p[K + 1]]]);
  return 32 * n;
}
const h1 = (a, b, c, s) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483629) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// craters: jittered cells in 3D. Position in km. Returns height in units of the cell size.
export function craters(x, y, z, cell, density, seed) {
  x /= cell; y /= cell; z /= cell; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); let h = 0;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
    const a = X + i, b = Y + j, c = Z + k; if (h1(a, b, c, seed) > density) continue;
    const dx = a + h1(a, b, c, seed + 1) - x, dy = b + h1(a, b, c, seed + 2) - y, dz = c + h1(a, b, c, seed + 3) - z, r = .16 + .36 * h1(a, b, c, seed + 4) ** 2;
    const q = Math.sqrt(dx * dx + dy * dy + dz * dz) / r; if (q > 1.7) continue;
    if (q < 1) h += r * (-.22 + .28 * q * q * q * q); else { const e = (1.7 - q) / .7; h += r * .06 * e * e; }
  }
  return h;
}
// style per world: amp (km) of broad relief, crater strength, ridge (ice ridges), rough (small scale)
const ST = { mercury: { a: 1.2, c: 1 }, venus: { a: .9, c: .1 }, moon: { a: .05, c: 1 }, mars: { a: .06, c: .35 }, phobos: { a: .15, c: 1.2 }, deimos: { a: .1, c: .3 }, ceres: { a: .8, c: 1 }, vesta: { a: 1.6, c: 1 }, io: { a: 1.1, c: 0 }, europa: { a: .12, c: .03, r: 1 }, ganymede: { a: .5, c: .5, r: .5 }, callisto: { a: .5, c: 1.2 }, mimas: { a: .5, c: 1.1 }, enceladus: { a: .3, c: .1, r: 1 }, tethys: { a: .8, c: 1 }, dione: { a: .6, c: .8 }, rhea: { a: .9, c: 1.1 }, titan: { a: .35, c: 0, d: 1 }, iapetus: { a: 1.6, c: 1 }, triton: { a: .3, c: .06, r: .4 }, pluto: { a: 1.0, c: .4 }, charon: { a: 1.2, c: .8 }, _: { a: .8, c: .7 } };
export function relief(key, x, y, z, minCell) {         // x,y,z in km on the reference surface; returns km
  const s = ST[key] || ST._, R = Math.sqrt(x * x + y * y + z * z); let h = 0, big = Math.min(R * .5, 900), amp = s.a;
  for (let L = big, o = 0; L > Math.max(.03, minCell) && o < 14; L *= .47, o++) {
    const n = sn(x / L + o * 7.3, y / L, z / L); h += amp * (s.r && o > 1 ? (1 - 2 * Math.abs(n)) * s.r * .8 + n * (1 - s.r * .8) : n); amp *= .47 + .03 * (o > 5);
  }
  if (s.c) for (let L = Math.min(R * .35, 120), i = 0; L > Math.max(.02, minCell * 2) && i < 6; L *= .24, i++) h += craters(x, y, z, L, .55, i * 9 + 3) * L * s.c * (L > 20 ? .16 : L > 4 ? .4 : .8);
  if (s.d) h += .05 * Math.abs(Math.sin(x / 1.1 + sn(x / 9, y / 9, z / 9) * 2));
  return h;
}
// mountains, hills and bumps you can see on foot, added to every world with no real elevation at that size. x,y,z in km; returns km
const step = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function hills(x, y, z, R, minCell) {
  const k = Math.max(.1, Math.min(1, R / 500)); let h = 0;
  if (minCell < 7) { const range = step(-.32, .3, sn(x / 31 + 5.1, y / 31, z / 31)); if (range > 0) { const r = 1 - Math.abs(sn(x / 9, y / 9 + 2.7, z / 9)), s = 1 - Math.abs(sn(x / 3.1, y / 3.1, z / 3.1 + 4.4)); h += range * (r * r * .82 + s * s * r * .27); } }
  if (minCell < 1.1) h += .1 * sn(x / 1.7, y / 1.7, z / 1.7 + 9.2);
  if (minCell < .2) h += .022 * sn(x / .34 + 3.3, y / .34, z / .34);
  if (minCell < .04) h += .0036 * sn(x / .07, y / .07 + 6.6, z / .07);
  if (minCell < .009) h += .0009 * sn(x / .019 + 1.7, y / .019, z / .019);
  // craters big enough to climb down into: a few hundred metres, some tens, and small ones you can jump
  if (minCell < .16) h += craters(x, y, z, 1.15, .5, 71) * 1.15;
  if (minCell < .05) h += craters(x, y, z, .33, .42, 83) * .33;
  if (minCell < .012) h += craters(x, y, z, .085, .3, 97) * .085;
  return h * k;
}
