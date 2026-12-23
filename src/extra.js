// extra.js v1.0 - buildings OpenStreetMap does not have: which ones to add and how tall to draw them
import { classifyRings } from '@mapbox/vector-tile';
const E = 4096, CELL = 128;
export const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; return Math.abs(a / 2); };
const mid = r => { const n = r.length - 1; let x = 0, y = 0; for (let i = 0; i < n; i++) { x += r[i].x; y += r[i].y; } return [x / n, y / n]; };
const has = (r, x, y) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < (r[j].x - r[i].x) * (y - r[i].y) / (r[j].y - r[i].y) + r[i].x) q = !q; return q; };
// nobody measured these: a hut is about 3 m, a house 4 to 5, a hall 8 to 10. seed 0..1 keeps neighbours from being all the same
export const guess = (m2, seed) => (2.6 + 2.2 * Math.min(2.6, Math.max(0, Math.log10(m2 / 25)))) * (1 + .22 * seed);
// Overture's building layer, mu: metres per tile unit
export function extras(layer, mu) {
  const o = []; for (let i = 0; i < (layer?.length || 0); i++) {
    const f = layer.feature(i), p = f.properties; if (f.type !== 3 || p['@geometry_source'] === 'OpenStreetMap' || p.is_underground) continue;
    for (const rs of classifyRings(f.loadGeometry())) {
      const m2 = area(rs[0]) * mu * mu; if (m2 < 4) continue; const [x, y] = mid(rs[0]); if (x < 0 || y < 0 || x >= E || y >= E) continue;
      const h = +p.height, n = +p.num_floors, seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1; o.push({ rs, B: 0, H: h > 1 && h < 900 ? h : n > 0 && n < 200 ? n * 3.2 : guess(m2, seed) });
    }
  } return o;
}
// base always stays. An added one goes when either centre lies inside the other, and the smallest go first above the cap
export function merge(base, add, cap) {
  const g = new Map(), cells = (r, fn) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of r) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x); d = Math.max(d, p.y); } for (let y = Math.floor(b / CELL); y <= Math.floor(d / CELL); y++) for (let x = Math.floor(a / CELL); x <= Math.floor(c / CELL); x++) if (fn(x * 4096 + y)) return true; return false; };
  for (const b of base) { const q = [b.rs[0], ...mid(b.rs[0])]; cells(q[0], k => { const l = g.get(k); if (l) l.push(q); else g.set(k, [q]); }); }
  let a = add.filter(e => { const r = e.rs[0], [x, y] = mid(r); return !cells(r, k => g.get(k)?.some(q => has(q[0], x, y) || has(r, q[1], q[2]))); });
  const room = Math.max(0, cap - base.length); if (a.length > room) a = a.map(e => [area(e.rs[0]), e]).sort((p, q) => q[0] - p[0]).slice(0, room).map(p => p[1]); return base.concat(a);
}
