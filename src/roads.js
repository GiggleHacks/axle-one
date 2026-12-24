// roads.js v1.1 - the streets of one map tile: a picture that says for every spot of ground how it lies to the nearest street, and what stands along the kerbs (cars, trees, lamps).
// No graphics and no page needed: cityworker.js runs it off the main thread, and it can be tested. Tile units run 0 to 4096, x east, y south.
export const E = 4096, WALK = 3.2;                           // WALK: metres of pavement beside a street
const HALF = { motorway: 7.2, trunk: 6.6, primary: 6.2, secondary: 5.6, tertiary: 4.6, minor: 3.8, service: 2.4, busway: 3.4, raceway: 6 };          // metres from the middle to the kerb
export const PROP = { hydrant: 0, mail: 1, bench: 2, bin: 3, dumpster: 4, bollard: 5, board: 6, pump: 7, tank: 8, signal: 9 };
const hash = (a, b, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483629); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// the lines of the map worth paving: [{ p: [x, y, x, y ...], hw, way: 1 for one way, deck: on a bridge }]
export function lines(layer) {
  const L = []; for (let i = 0; i < (layer?.length || 0); i++) { const f = layer.feature(i), p = f.properties; let hw = HALF[p.class]; if (f.type !== 2 || !hw || p.brunnel === 'tunnel') continue; if (p.ramp) hw = Math.min(hw, 3); const way = p.oneway ? 1 : 0; if (way && hw > 4 && p.class !== 'motorway' && p.class !== 'trunk') hw *= .9; for (const r of f.loadGeometry()) { const q = []; for (const a of r) if (!q.length || a.x !== q[q.length - 2] || a.y !== q[q.length - 1]) q.push(a.x, a.y); if (q.length >= 4) L.push({ p: p.oneway === -1 ? turn(q) : q, hw, way, deck: p.brunnel === 'bridge' ? 1 : 0 }); } }
  return L;
}
const turn = q => { const o = []; for (let i = q.length - 2; i >= 0; i -= 2) o.push(q[i], q[i + 1]); return o; };
// where streets meet: a spot three or more ends lead to. Gives [x, y, half width of the widest street there]
export function crossings(L) {
  const m = new Map(); for (const l of L) { if (l.hw < 3) continue; const n = l.p.length / 2; for (let i = 0; i < n; i++) { const x = l.p[i * 2], y = l.p[i * 2 + 1], k = x * 16384 + y; let a = m.get(k); if (!a) m.set(k, a = [x, y, 0, 0]); a[2] = Math.max(a[2], l.hw); a[3] += i && i < n - 1 ? 2 : 1; } } return [...m.values()].filter(a => a[3] > 2);
}
// The picture, size x size, four numbers a spot: r metres to the kerb, above zero on the street (-6 to 12), g metres to the middle line, minus on one side (-9 to 9), b how far along, back and forth every 12 m, a metres to the nearest crossing (0 to 25.5)
export const S0 = -6, S1 = 18, C1 = 18, ALONG = 12;
export function paint(L, mu, size, X = crossings(L)) {
  const o = new Uint8Array(size * size * 4), best = new Float32Array(size * size).fill(-6), px = E / size, m = px * mu, near = new Uint8Array(size * size).fill(255);
  for (const [x, y, hw] of X) { const cx = x / px - .5, cy = y / px - .5, R = (hw + 25) / m, x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(size - 1, Math.floor(cx + R)), y0 = Math.max(0, Math.ceil(cy - R)), y1 = Math.min(size - 1, Math.floor(cy + R)); for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const d = Math.max(0, Math.hypot(i - cx, j - cy) * m - hw) * 10, q = j * size + i; if (d < near[q]) near[q] = d; } }
  for (const l of L) { let s = 0; const R = (l.hw + 6) / m; for (let k = 0; k + 3 < l.p.length; k += 2) {
    const ax = l.p[k] / px - .5, ay = l.p[k + 1] / px - .5, bx = l.p[k + 2] / px - .5, by = l.p[k + 3] / px - .5, dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy); if (len < 1e-6) continue; const ux = dx / len, uy = dy / len, n = Math.max(1, Math.ceil(len / 48));
    for (let c = 0; c < n; c++) { const sx = ax + dx * c / n, sy = ay + dy * c / n, ex = ax + dx * (c + 1) / n, ey = ay + dy * (c + 1) / n, x0 = Math.max(0, Math.ceil(Math.min(sx, ex) - R)), x1 = Math.min(size - 1, Math.floor(Math.max(sx, ex) + R)), y0 = Math.max(0, Math.ceil(Math.min(sy, ey) - R)), y1 = Math.min(size - 1, Math.floor(Math.max(sy, ey) + R)); if (x0 > x1) continue;
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const X = i - ax, Y = j - ay, t = X * ux + Y * uy, u = t < 0 ? 0 : t > len ? len : t, side = Y * ux - X * uy, d = u === t ? Math.abs(side) : Math.hypot(X - ux * u, Y - uy * u), sd = l.hw - d * m, q = j * size + i; if (sd <= best[q]) continue; best[q] = sd; const w = (s + u * m) / ALONG, f = w - Math.floor(w); o[q * 4 + 1] = Math.max(0, Math.min(255, (Math.sign(side) * d * m / C1 + .5) * 255 + .5)); o[q * 4 + 2] = Math.abs(f * 2 - 1) * 255; } }
    s += len * m; } }
  for (let q = 0; q < best.length; q++) { if (best[q] > -6) o[q * 4] = Math.max(0, Math.min(255, (best[q] - S0) / S1 * 255 + .5)); o[q * 4 + 3] = near[q]; } return o;
}
// What stands beside the streets, and the lanes traffic follows. mu: metres per tile unit, free(x, y): no building there.
// do two parked cars stand in each other? x, y in metres, a: direction, s: seed, which says how long and wide it is (kindOf in streets.js)
const LW = s => s < .62 ? [2.25, .9] : s < .86 ? [2.4, .98] : [2.65, 1.03];
// do two boxes on the ground touch? x, y metres, a: which way it points, l, w: half its length and width
export function boxes(x, y, a, l, w, X, Y, A, m, v, pad = .15) { const d = [X - x, Y - y], R = Math.hypot(l, w) + Math.hypot(m, v) + pad; if (d[0] * d[0] + d[1] * d[1] > R * R) return false; const f = [Math.cos(a), Math.sin(a)], g = [Math.cos(A), Math.sin(A)], c = Math.abs(f[0] * g[0] + f[1] * g[1]), k = Math.abs(f[0] * g[1] - f[1] * g[0]); return Math.abs(d[0] * f[0] + d[1] * f[1]) < l + m * c + v * k + pad && Math.abs(d[1] * f[0] - d[0] * f[1]) < w + m * k + v * c + pad && Math.abs(d[0] * g[0] + d[1] * g[1]) < m + l * c + w * k + pad && Math.abs(d[1] * g[0] - d[0] * g[1]) < v + l * k + w * c + pad; }
export const touching = (x, y, a, s, X, Y, A, S2, pad) => boxes(x, y, a, ...LW(s), X, Y, A, ...LW(S2), pad);
// half the length and width of the largest car on a lane: no buses in narrow streets
export const slimLane = l => !l.way && l.off < 1.3, sizeOf = l => slimLane(l) ? [2.65, 1] : [5.6, 1.22];
function apart(cars, lanes, mu) {
  const g = new Map(), keep = new Uint8Array(cars.length / 4).fill(1), n = keep.length, around = (x, y, fn) => { const cx = Math.floor(x / 8), cy = Math.floor(y / 8); for (let q = -1; q < 2; q++) for (let j = -1; j < 2; j++) for (const i of g.get((cx + q) * 1e5 + cy + j) || []) if (keep[i] && fn(i)) return true; return false; }, X = i => cars[i * 4] * mu, Y = i => cars[i * 4 + 1] * mu;
  for (let i = 0; i < n; i++) { const x = X(i), y = Y(i); if (around(x, y, o => touching(x, y, cars[i * 4 + 2], cars[i * 4 + 3], X(o), Y(o), cars[o * 4 + 2], cars[o * 4 + 3]))) { keep[i] = 0; continue; } const k = Math.floor(x / 8) * 1e5 + Math.floor(y / 8); (g.get(k) || g.set(k, []).get(k)).push(i); }
  const h = [0, 0, 0, 1]; for (const l of lanes) { const [L, W] = sizeOf(l); for (let s = 0, e = l.len * (l.way ? 1 : 2); s < e; s += 1.6) { onLane(l, s, mu, h); const x = h[0] * mu, y = h[1] * mu; around(x, y, o => { if (boxes(x, y, h[2], L, W, X(o), Y(o), cars[o * 4 + 2], ...LW(cars[o * 4 + 3]), 0)) keep[o] = 0; return false; }); } }          // nobody parks where others drive
  const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(cars[i * 4], cars[i * 4 + 1], cars[i * 4 + 2], cars[i * 4 + 3]); cars.length = 0; for (const v of out) cars.push(v);
}
// cars, trees, lamps: 4 numbers each: x, y, direction on the map (0 east, a quarter turn is south), seed 0 to 1. props: the same, but the last number is the kind (PROP) plus the seed. ramps: the same as cars, the way you drive up
// roads: every street as { p, at, len, hw, way, deck }, for people on the pavement and for the police. lanes: { p, at: metres so far at each corner, len, off: metres right of the line, way, n: cars on it, v: m/s }
export function furnish(L, mu, free = () => true, X = crossings(L), max = 9000) {
  const cars = [], trees = [], lamps = [], props = [], ramps = [], roads = [], lanes = [], big = new Map(X.map(a => [a[0] * 16384 + a[1], a])), cell = new Map(), CS = 64, key = (x, y) => Math.floor(x / CS) * 1000 + Math.floor(y / CS); for (const a of X) { const k = key(a[0], a[1]); (cell.get(k) || cell.set(k, []).get(k)).push(a); }
  const clear = (x, y, pad) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) for (const a of cell.get(key(x + i * CS, y + j * CS)) || []) if (Math.hypot(a[0] - x, a[1] - y) * mu < a[2] + pad) return false; return true; }, put = (A, x, y, a, s) => { if (x < 0 || y < 0 || x >= E || y >= E || A.length >= max * 4 || !free(x, y)) return; A.push(x, y, a, s); };
  L.forEach((l, li) => {
    const at = [0]; for (let k = 2; k < l.p.length; k += 2) at.push(at[at.length - 1] + Math.hypot(l.p[k] - l.p[k - 2], l.p[k + 1] - l.p[k - 1]) * mu); const len = at[at.length - 1], hw = l.hw, h0 = hash(l.p[0], l.p[1], l.p.length); if (hw >= 3) roads.push({ p: l.p, at, len, hw, way: l.way, deck: l.deck });
    if (hw >= 3 && len > 45) { const wide = hw >= 5.4, v = hw > 6.5 ? 25 : wide ? 13 : 8.5, gap = wide ? 90 : 190, T = { p: l.p, at, len, off: l.way ? 0 : hw < 4.2 ? 1 : hw * .32, way: l.way, v, n: Math.min(24, Math.max(h0 < .25 ? 1 : 0, Math.floor(len / gap * (l.way ? 1 : 2) * (.55 + h0 * .6)))), seed: h0 }; if (T.n) lanes.push(T); if (l.way && wide) lanes.push({ ...T, off: hw * .45, seed: (h0 * 7.7) % 1 }, { ...T, off: -hw * .45, seed: (h0 * 3.3) % 1 }); }
    if (l.deck || hw > 6.5) return; const step = (every, first, fn) => { let k = 0; for (let s = first; s < len - 3; s += every) { while (at[k + 1] < s) k++; const f = (s - at[k]) / (at[k + 1] - at[k] || 1), x = l.p[k * 2] + (l.p[k * 2 + 2] - l.p[k * 2]) * f, y = l.p[k * 2 + 1] + (l.p[k * 2 + 3] - l.p[k * 2 + 1]) * f, a = Math.atan2(l.p[k * 2 + 3] - l.p[k * 2 + 1], l.p[k * 2 + 2] - l.p[k * 2]); fn(x, y, a, s); } }, off = (x, y, a, d) => [x - Math.sin(a) * d / mu, y + Math.cos(a) * d / mu];          // d: metres to the right of the way you go
    if (hw >= 3 || hw === 2.4) step(6.6, 6, (x, y, a, s) => { for (const sd of [1, -1]) { const h = hash(x * 3, y * 3, sd); if (h > (hw < 3 ? .05 : hw > 5.4 ? .09 : .18) || !clear(x, y, 9)) continue;   /* few enough that a street is a street, not a car park */ const q = off(x, y, a, sd * (hw - (hw < 3 ? .25 : hw < 5.4 ? .75 : 1.15))); put(cars, q[0], q[1], a + (l.way || sd > 0 ? 0 : Math.PI) + (hash(x, y, 9) - .5) * .06, hash(x, y, sd + 5)); } });
    if (hw >= 3) { step(11, 4 + h0 * 5, (x, y, a) => { for (const sd of [1, -1]) if (hash(x * 5, y * 5, sd) < .42 && clear(x, y, 6)) { const q = off(x, y, a, sd * (hw + 1.5)); put(trees, q[0], q[1], a, hash(x, y, sd + 21)); } }); let n = 0; step(29, 9, (x, y, a) => { const sd = n++ & 1 ? 1 : -1; if (!clear(x, y, 1.5)) return; const q = off(x, y, a, sd * (hw + .55)); put(lamps, q[0], q[1], a + (sd > 0 ? Math.PI / 2 : -Math.PI / 2) + Math.PI, hash(x, y, 33)); }); }
    if (hw >= 3) furniture(l, hw, step, off);
  });
  // what can be knocked over: along the kerb (in), on the pavement (out), one spot in so many metres. Direction: facing the street
  function furniture(l, hw, step, off) {
    const wide = hw >= 5.4, face = (a, sd) => a + (sd > 0 ? -Math.PI / 2 : Math.PI / 2), P = (k, x, y, a, sd, d, pad = 2) => { if (!clear(x, y, pad)) return; const q = off(x, y, a, sd * (hw + d)); put(props, q[0], q[1], face(a, sd), k + Math.min(.999, hash(q[0] * 7, q[1] * 7, k))); };
    step(17, 7, (x, y, a) => { for (const sd of [1, -1]) { const h = hash(x * 11, y * 11, sd + 40); if (h < .11) P(PROP.hydrant, x, y, a, sd, .55); else if (h < .2) P(PROP.mail, x, y, a, sd, .8); else if (h < .36) P(PROP.bin, x, y, a, sd, .75); else if (h < .47) P(PROP.bench, x, y, a, sd, 2.7); else if (h < .52) P(PROP.dumpster, x, y, a, sd, 2.7); else if (wide && h < .56) P(PROP.board, x, y, a, sd, 2.9, 14); else if (h > .985) { P(PROP.pump, x, y, a, sd, .9, 16); P(PROP.pump, ...off(x, y, a + Math.PI / 2, -2.6), a, sd, .9, 16); P(PROP.tank, ...off(x, y, a + Math.PI / 2, -6), a, sd, 2.6, 16); } } });
    for (let k = 0; k < l.p.length; k += 2) {                // crossings: lights and bollards at the corners
      const X0 = big.get(l.p[k] * 16384 + l.p[k + 1]); if (!X0 || X0[2] < 4.5) continue;
      for (const d of [-1, 1]) { const j = k + d * 2; if (j < 0 || j >= l.p.length) continue; const dx = l.p[k] - l.p[j], dy = l.p[k + 1] - l.p[j + 1], sl = Math.hypot(dx, dy) * mu, back = X0[2] + 2.4; if (sl < back + 3) continue; const a = Math.atan2(dy, dx), x = l.p[k] - Math.cos(a) * back / mu, y = l.p[k + 1] - Math.sin(a) * back / mu; if (!(l.way && d > 0)) { const q = off(x, y, a, hw + .5); put(props, q[0], q[1], a, PROP.signal + Math.min(.999, Math.abs(Math.sin(a)) * .5 + .1)); } if (hash(x, y, 77) < .4) for (const b of [1.3, 2.8, 4.3]) { const q = off(x, y, a, -(hw + .4)), c = [q[0] - Math.cos(a) * b / mu, q[1] - Math.sin(a) * b / mu]; put(props, c[0], c[1], a, PROP.bollard + .5); } }
    }
    if (wide && !l.deck) step(118, 46, (x, y, a) => {        // a stunt ramp in the parking strip. The cars parked there and in front of it go away
      const h = hash(x * 3, y * 3, 91), sd = l.way || h < .16 ? 1 : -1; if (h > .32 || !clear(x, y, 24)) return; const q = off(x, y, a, sd * (hw - 1.45)), b = a + (sd > 0 ? 0 : Math.PI), at2 = m => [q[0] + Math.cos(b) * m / mu, q[1] + Math.sin(b) * m / mu]; if (![-12, -6, 0, 6, 12, 20].every(m => free(...at2(m)))) return;
      put(ramps, q[0], q[1], b, h * 3); for (let i = cars.length - 4; i >= 0; i -= 4) { const dx = (cars[i] - q[0]) * mu, dy = (cars[i + 1] - q[1]) * mu, al = dx * Math.cos(b) + dy * Math.sin(b), si = Math.abs(dy * Math.cos(b) - dx * Math.sin(b)); if (al > -44 && al < 36 && si < 2.2) cars.splice(i, 4); }
    });
  }
  apart(cars, lanes, mu); return { cars: new Float32Array(cars), trees: new Float32Array(trees), lamps: new Float32Array(lamps), props: new Float32Array(props), ramps: new Float32Array(ramps), roads, lanes };
}
// where a car on a lane is after s metres. Two-way streets are one long loop: up on the right, round, and back on the other side. o gets [x, y, direction, 0 to 1 how much of it is there: at the ends of a one-way street it comes and goes]
export function onLane(T, s, mu, o) {
  const L = T.len, W = T.way ? L : L * 2; s = ((s % W) + W) % W; let back = s > L; const q = back ? W - s : s; let a = 0, b = T.at.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T.at[m] <= q) a = m; else b = m; } const f = (q - T.at[a]) / (T.at[a + 1] - T.at[a] || 1), P = T.p, dx = P[a * 2 + 2] - P[a * 2], dy = P[a * 2 + 3] - P[a * 2 + 1]; let d = Math.atan2(dy, dx), off = T.off; const x = P[a * 2] + dx * f, y = P[a * 2 + 1] + dy * f;
  let sc = 1; if (T.way) sc = Math.min(1, Math.min(q, L - q) / 5); else { const e = Math.min(q, L - q), k = Math.min(1, e / 5); off *= Math.sin(k * Math.PI / 2); const t = (1 - Math.sin(k * Math.PI / 2)) * Math.PI / 2; d += back ? Math.PI + (q < L / 2 ? -t : t) * -1 : (q < L / 2 ? -t : t) * -1; }          // round the end of the street in a half circle
  const g = back ? Math.atan2(-dy, -dx) : Math.atan2(dy, dx); o[0] = x - Math.sin(g) * off / mu; o[1] = y + Math.cos(g) * off / mu; o[2] = d; o[3] = sc; return o;
}
// a spot on the pavement: s metres along street T, side 1 right or -1 left of the way it was drawn, d metres out from the kerb. o gets [x, y, direction along the street]
export function onWalk(T, s, side, d, mu, o) {
  s = Math.max(0, Math.min(T.len, s)); let a = 0, b = T.at.length - 1; while (b - a > 1) { const m = a + b >> 1; if (T.at[m] <= s) a = m; else b = m; } const f = (s - T.at[a]) / (T.at[a + 1] - T.at[a] || 1), P = T.p, dx = P[a * 2 + 2] - P[a * 2], dy = P[a * 2 + 3] - P[a * 2 + 1], g = Math.atan2(dy, dx), k = side * (T.hw + d) / mu; o[0] = P[a * 2] + dx * f - Math.sin(g) * k; o[1] = P[a * 2 + 1] + dy * f + Math.cos(g) * k; o[2] = g; return o;
}
