// brush.js v1.0 - walls and floors made of convex solids (planes), by Quake's rules (CM_ClipBoxToBrush). hull.js asks here for a place that has no tree of planes. Pure maths, map units, x east, y north, z up
const EPS = .03125, CELL = 200, W = 1 << 12;
// P: planes x4 (normal, distance). S: where each solid starts. B: its box x6. grow: [half width, above, below] of whoever moves, so that he can be treated as a point
// .02: neighbours overlap by half a millimetre, or a bullet could slip through the seam
export function make(P, S, B, grow) {
  const n = S.length - 1, p = [], s = new Uint32Array(n + 1), b = new Float32Array(n * 6), cells = new Map(), [r, hi, lo] = grow || [0, 0, 0];
  for (let i = 0; i < n; i++) {
    s[i] = p.length / 4; const q = i * 6; for (let k = S[i]; k < S[i + 1]; k++) { const x = P[k * 4], y = P[k * 4 + 1], z = P[k * 4 + 2]; p.push(x, y, z, P[k * 4 + 3] + .02 + (Math.abs(x) + Math.abs(y)) * r + (z > 0 ? z * lo : -z * hi)); }
    b[q] = B[q] - r; b[q + 1] = B[q + 1] - r; b[q + 2] = B[q + 2] - hi; b[q + 3] = B[q + 3] + r; b[q + 4] = B[q + 4] + r; b[q + 5] = B[q + 5] + lo;
    p.push(1, 0, 0, b[q + 3], -1, 0, 0, -b[q], 0, 1, 0, b[q + 4], 0, -1, 0, -b[q + 1], 0, 0, 1, b[q + 5], 0, 0, -1, -b[q + 2]);          // a slanted solid that has grown needs its box as well, or it gets long thorns
    for (let y = Math.floor(b[q + 1] / CELL); y <= Math.floor(b[q + 4] / CELL); y++) for (let x = Math.floor(b[q] / CELL); x <= Math.floor(b[q + 3] / CELL); x++) { const k = (y + 2048) * W + x + 2048; let L = cells.get(k); if (!L) cells.set(k, L = []); L.push(i); }
  }
  s[n] = p.length / 4; return { br: 1, P: new Float32Array(p), S: s, B: b, cells, seen: new Uint32Array(n), tick: 0 };
}
export function inside(H, q) {
  const [x, y, z] = q, L = H.cells.get((Math.floor(y / CELL) + 2048) * W + Math.floor(x / CELL) + 2048); if (!L) return false; const { P, S, B } = H;
  for (const i of L) { const b = i * 6; if (x < B[b] || y < B[b + 1] || z < B[b + 2] || x > B[b + 3] || y > B[b + 4] || z > B[b + 5]) continue; let k = S[i]; const e = S[i + 1]; while (k < e && P[k * 4] * x + P[k * 4 + 1] * y + P[k * 4 + 2] * z < P[k * 4 + 3]) k++; if (k === e) return true; } return false;
}
export function ray(H, a, b) {
  const o = { f: 1, p: b.slice(), n: [0, 0, 0], start: false, all: false }, { P, S, B, cells, seen } = H, t = ++H.tick, [ax, ay, az] = a, dx = b[0] - ax, dy = b[1] - ay, dz = b[2] - az, z0 = Math.min(az, b[2]), z1 = Math.max(az, b[2]); let best = -1;
  const look = L => {
    for (const i of L) {
      if (seen[i] === t) continue; seen[i] = t; const q = i * 6; if (z1 < B[q + 2] || z0 > B[q + 5]) continue; if (Math.max(ax, b[0]) < B[q] || Math.min(ax, b[0]) > B[q + 3] || Math.max(ay, b[1]) < B[q + 1] || Math.min(ay, b[1]) > B[q + 4]) continue;
      let f0 = -1, f1 = 1, c = -1, so = false, go = false, miss = false; for (let k = S[i], e = S[i + 1]; k < e; k++) {
        const j = k * 4, x = P[j], y = P[j + 1], z = P[j + 2], d1 = x * ax + y * ay + z * az - P[j + 3], d2 = d1 + x * dx + y * dy + z * dz; if (d2 > 0) go = true; if (d1 > 0) so = true; if (d1 > 0 && (d2 >= EPS || d2 >= d1)) { miss = true; break; } if (d1 <= 0 && d2 <= 0) continue;
        if (d1 > d2) { const f = (d1 - EPS) / (d1 - d2); if (f > f0) { f0 = f; c = j; } } else { const f = (d1 + EPS) / (d1 - d2); if (f < f1) f1 = f; }
      }
      if (miss) continue; if (!so) { o.start = true; if (!go) { o.all = true; return true; } continue; } if (f0 < f1 && f0 > -1 && f0 < o.f) { o.f = Math.max(0, f0); best = c; }
    } return false;
  };
  // the squares under the way, one column after the other
  const x0 = Math.min(ax, b[0]), x1 = Math.max(ax, b[0]), c0 = Math.floor(x0 / CELL), c1 = Math.floor(x1 / CELL), back = dx < 0;
  for (let n = 0; n <= c1 - c0; n++) {
    const c = back ? c1 - n : c0 + n; let u = 0, v = 1; if (Math.abs(dx) > 1e-9) { const p = (c * CELL - ax) / dx, q = ((c + 1) * CELL - ax) / dx; u = Math.max(0, Math.min(p, q)); v = Math.min(1, Math.max(p, q)); } if (u > o.f) break; const y0 = ay + dy * u, y1 = ay + dy * v;
    for (let r = Math.floor(Math.min(y0, y1) / CELL); r <= Math.floor(Math.max(y0, y1) / CELL); r++) { const L = cells.get((r + 2048) * W + c + 2048); if (L && look(L)) { o.f = 0; o.p = a.slice(); return o; } }
  }
  if (best >= 0) { o.p = [ax + dx * o.f, ay + dy * o.f, az + dz * o.f]; o.n = [P[best], P[best + 1], P[best + 2]]; } return o;
}
