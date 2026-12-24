// gnosis-shape.js v1.0 - the shape of Planet Gnosis: a head mesh turned into a height map of a whole world, and the mountains on it. Pure: no THREE, no page, so node can test it
const D = Math.PI / 180, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], clamp = (x, a, b) => x < a ? a : x > b ? b : x, sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dirAt = (lat, lon) => [Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D)];          // the game's axes, as ephem.dirOf

// A mesh around the origin, seen from the middle: how far out is it in every direction, and which spot of its picture is there.
// front, up: which way the model looks and stands. The front comes out at lat 0 lon 0, the top at the north pole.
export function bake(pos, uv, idx, { front = [0, 0, -1], up = [0, 1, 0], w = 1024, h = 512 } = {}) {
  const side = cross(front, up), n = pos.length / 3, v = new Float64Array(n * 3), la = new Float64Array(n), lo = new Float64Array(n);
  for (let i = 0; i < n; i++) { const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], x = dot(p, front), y = dot(p, up), z = dot(p, side), l = Math.hypot(x, y, z) || 1; v.set([x, y, z], i * 3); la[i] = Math.asin(y / l) / D; lo[i] = Math.atan2(-z, x) / D; }
  const r = new Float32Array(w * h), t = new Float32Array(w * h * 2), cl = new Float64Array(w), sl = new Float64Array(w);
  for (let i = 0; i < w; i++) { const a = (-180 + (i + .5) / w * 360) * D; cl[i] = Math.cos(a); sl[i] = Math.sin(a); }
  for (let f = 0; f < idx.length; f += 3) {
    const a = idx[f], b = idx[f + 1], c = idx[f + 2], ax = v[a * 3], ay = v[a * 3 + 1], az = v[a * 3 + 2], e1x = v[b * 3] - ax, e1y = v[b * 3 + 1] - ay, e1z = v[b * 3 + 2] - az, e2x = v[c * 3] - ax, e2y = v[c * 3 + 1] - ay, e2z = v[c * 3 + 2] - az;
    let l0 = lo[a], l1 = lo[b], l2 = lo[c]; if (l1 - l0 > 180) l1 -= 360; else if (l1 - l0 < -180) l1 += 360; if (l2 - l0 > 180) l2 -= 360; else if (l2 - l0 < -180) l2 += 360;
    let lonA = Math.min(l0, l1, l2), lonB = Math.max(l0, l1, l2), latA = Math.min(la[a], la[b], la[c]), latB = Math.max(la[a], la[b], la[c]);
    if (latB > 78 || latA < -78 || lonB - lonA > 180) { lonA = -180; lonB = 180; if (latB > 78) latB = 90; if (latA < -78) latA = -90; }          // round a pole every longitude is near
    const j0 = clamp(Math.floor((90 - latB) / 180 * h) - 1, 0, h - 1), j1 = clamp(Math.ceil((90 - latA) / 180 * h) + 1, 0, h - 1), i0 = Math.floor((lonA + 180) / 360 * w) - 1, i1 = Math.min(i0 + w - 1, Math.ceil((lonB + 180) / 360 * w) + 1);
    for (let j = j0; j <= j1; j++) {
      const lat = (90 - (j + .5) / h * 180) * D, cp = Math.cos(lat), dy = Math.sin(lat);
      for (let ii = i0; ii <= i1; ii++) {
        const i = ((ii % w) + w) % w, dx = cp * cl[i], dz = -cp * sl[i];          // the ray from the middle against the triangle
        const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-12 && det < 1e-12) continue;
        const u = -(ax * px + ay * py + az * pz) / det; if (u < -1e-4 || u > 1.0001) continue;
        const qx = -ay * e1z + az * e1y, qy = -az * e1x + ax * e1z, qz = -ax * e1y + ay * e1x, q = (dx * qx + dy * qy + dz * qz) / det; if (q < -1e-4 || u + q > 1.0002) continue;
        const d = (e2x * qx + e2y * qy + e2z * qz) / det, k = j * w + i; if (d <= r[k]) continue; r[k] = d;          // the outermost skin wins
        for (let s = 0; s < 2; s++) t[k * 2 + s] = uv[a * 2 + s] * (1 - u - q) + uv[b * 2 + s] * u + uv[c * 2 + s] * q;
      }
    }
  }
  for (let pass = 0; pass < 64; pass++) {          // a hole in the mesh takes after its neighbours
    const fill = []; for (let k = 0; k < r.length; k++) if (!r[k]) { const i = k % w, j = (k - i) / w; for (const m of [j * w + (i + 1) % w, j * w + (i + w - 1) % w, k - w, k + w]) if (r[m] > 0) { fill.push(k, m); break; } }
    if (!fill.length) break; for (let q = 0; q < fill.length; q += 2) { const k = fill[q], m = fill[q + 1]; r[k] = r[m]; t[k * 2] = t[m * 2]; t[k * 2 + 1] = t[m * 2 + 1]; }
  }
  let s = 0, W = 0; for (let j = 0; j < h; j++) { const k = Math.cos((90 - (j + .5) / h * 180) * D); for (let i = 0; i < w; i++) { s += r[j * w + i] * k; W += k; } }
  return { w, h, r, uv: t, mean: s / W || 1 };
}
export function radiusAt(G, x, y, z) {          // x y z: a unit direction. Smooth between the baked points
  const lat = Math.asin(clamp(y, -1, 1)) / D, lon = Math.atan2(-z, x) / D, fx = (lon + 180) / 360 * G.w - .5, fy = clamp((90 - lat) / 180 * G.h - .5, 0, G.h - 1.001), i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, a = (i + G.w) % G.w, b = (i + 1) % G.w, r = G.r, p = j * G.w, q = p + G.w;
  return (r[p + a] * (1 - u) + r[p + b] * u) * (1 - v) + (r[q + a] * (1 - u) + r[q + b] * u) * v;
}
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x, y, z) {          // value noise, -1 to 1
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - X), v = f(y - Y), w = f(z - Z), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w) * 2 - 1;
}
const stub = (x, y, z) => 1 / Math.hypot(x / 1, y / 1.22, z / .9) + .1 * Math.exp(-((Math.asin(clamp(y, -1, 1)) / D) ** 2 + (Math.atan2(-z, x) / D) ** 2) / 120);          // no mesh: an egg with a nose
const OCT = [[6, .85], [2.5, .4], [1, .16], [.35, .05], [.11, .014]];          // wavelength km, height km
// height in km above a sphere of radius R in the direction x y z. cell: the size of the ground squares, finer ripples are left out
export function height(G, x, y, z, R, cell = 0) {
  const base = ((G ? radiusAt(G, x, y, z) / G.mean : stub(x, y, z)) - 1) * R, face = sm(x, .45, .85) * (1 - sm(Math.abs(y), .45, .8)), calm = 1 - .78 * face;          // gentler over the face, so it still reads from orbit
  let h = 0; for (const [L, a] of OCT) { if (cell && L < cell * 2.2) continue; const f = R / L, n = 1 - Math.abs(noise(x * f + L * 7.3, y * f, z * f - L * 3.1)); h += a * (n * n - .45); }
  return base + h * calm;
}
