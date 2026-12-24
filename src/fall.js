// fall.js v1.0 - the hand made buildings of downtown come down too. Pure sums in map units: how much of the ground floor is gone, when that is too much, and the heap of rubble that is left (site.js draws the fall, gash.js counts the holes, hull.js asks for the heap)
const S = 64, LOW = 230, PART = .2, MOST = 7.5e5, RAMP = 260, HIGH = 92;          // S: a cell of the count, 1.6 m. LOW: holes below this count. PART: this much of the ground floor, or MOST square units (480 m2), brings it down
const wave = (x, y) => .5 + .22 * Math.sin(x * .021 + y * .013) + .16 * Math.sin(y * .031 - x * .011 + 2) + .12 * Math.sin(x * .043 + y * .037 + 4);
export class Fall {
  constructor(k, zg, i = 0) { [this.x0, this.y0, this.x1, this.y1] = k; this.i = i; this.zg = zg; this.down = false; this.a = 0; this.v = 0; this.H = 400; const w = this.x1 - this.x0, d = this.y1 - this.y0; this.nx = Math.ceil(w / S); this.ny = Math.ceil(d / S); this.need = Math.min(PART * w * d, MOST) / S / S; }
  has(x, y, m = 0) { return x > this.x0 - m && x < this.x1 + m && y > this.y0 - m && y < this.y1 + m; }
  // the part of what it can bear that is gone: 1 and it falls
  hurt(L) {
    const g = new Uint8Array(this.nx * this.ny); let n = 0; for (const h of L) { if (h.glass || h.z - h.r > this.zg + LOW || !this.has(h.x, h.y, h.r * 1.2)) continue; const r = h.r * (h.ram ? 2.5 : 1.15); for (let j = Math.max(0, Math.floor((h.y - r - this.y0) / S)); j <= Math.min(this.ny - 1, Math.floor((h.y + r - this.y0) / S)); j++) for (let i = Math.max(0, Math.floor((h.x - r - this.x0) / S)); i <= Math.min(this.nx - 1, Math.floor((h.x + r - this.x0) / S)); i++) if (!g[j * this.nx + i] && Math.hypot(this.x0 + (i + .5) * S - h.x, this.y0 + (j + .5) * S - h.y) < r) { g[j * this.nx + i] = 1; n++; } } return n / this.need;
  }
  // top of the rubble at a point, null beside it
  heap(x, y) { const e = Math.min(x - this.x0, this.x1 - x, y - this.y0, this.y1 - y); if (e <= 0) return null; const t = Math.min(1, e / RAMP), k = t * (2 - t); return this.zg - 4 + HIGH * k * (.6 + .62 * wave(x, y)); }
  normal(x, y) { const f = (a, b) => this.heap(a, b) ?? this.zg - 4, n = [f(x - 6, y) - f(x + 6, y), f(x, y - 6) - f(x, y + 6), 12], l = Math.hypot(...n); return n.map(v => v / l); }
}
// what the collision asks: is a point in one of the heaps, and where does a line first meet one. up: how far the middle of the player is above his feet
export function heaps(L, up) {
  const top = (x, y) => { for (const f of L) if (f.down && f.has(x, y)) return f.heap(x, y) + up; return null; }, inn = p => { const z = top(p[0], p[1]); return z !== null && p[2] < z; };
  return {
    inn, line(a, b, o) {
      const e = o.f < 1 ? o.p : b, x0 = Math.min(a[0], e[0]), x1 = Math.max(a[0], e[0]), y0 = Math.min(a[1], e[1]), y1 = Math.max(a[1], e[1]); if (!L.some(f => f.down && x1 > f.x0 && x0 < f.x1 && y1 > f.y0 && y0 < f.y1 && Math.min(a[2], e[2]) < f.zg + 200 + up)) return o; if (inn(a)) return { f: 0, p: a.slice(), n: [0, 0, 1], start: true, all: true };
      const d = [e[0] - a[0], e[1] - a[1], e[2] - a[2]], l = Math.hypot(...d), n = Math.min(600, Math.max(1, Math.ceil(l / 10))), at = f => [a[0] + d[0] * f, a[1] + d[1] * f, a[2] + d[2] * f]; let lo = 0; for (let i = 1; i <= n; i++) { if (!inn(at(i / n))) { lo = i / n; continue; } let hi = i / n; for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; inn(at(m)) ? hi = m : lo = m; } lo = Math.max(0, lo - .03125 / Math.max(l, .03125)); const p = at(lo), f = L.find(f => f.down && f.has(p[0], p[1], 1)), L2 = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1; return { f: lo * l / L2, p, n: f ? f.normal(p[0], p[1]) : [0, 0, 1], start: false, all: false }; } return o;
    },
  };
}
