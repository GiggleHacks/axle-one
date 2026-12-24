// traffic.js v1.0 - how somebody at the wheel reacts: braking for what is in the way, swinging round it, blowing the horn, fleeing from gunfire. And the way through the streets for a police car.
// No graphics and no page needed, so it can be tested. Flat metres: x east, y north. A driver looks along (dx, dy), right of him is (dy, -dx).
export const LEFT = 2.5, RIGHT = 1.25, BRAKE = 7;             // how far a car swings out of its lane either way, m, and how hard it brakes, m/s2
// me: { x, y, dx, dy, w, l, v }: v is the speed he would like. obs: [{ x, y, vx, vy, r }]. Gives { u: speed now, lat: how far to swing right of the lane, block: something keeps him from driving on, gap }
export function look(me, obs, o = {}) {
  o.u = me.v; o.lat = 0; o.block = false; o.gap = 1e9; const far = me.v * me.v / (2 * BRAKE) + 9 + me.l;
  for (const b of obs) {
    const X = b.x - me.x, Y = b.y - me.y, al = X * me.dx + Y * me.dy; if (al < 0 || al > far + b.r) continue; const la = X * me.dy - Y * me.dx, half = me.w / 2 + b.r + .3, side = Math.abs(la + 0); if (side > half) continue;
    const gap = al - me.l / 2 - b.r, along = Math.max(0, (b.vx || 0) * me.dx + (b.vy || 0) * me.dy), need = half - side + .25; let stop = gap < 1.4 ? 0 : along + Math.sqrt(2 * BRAKE * (gap - 1.4)) * .8;
    if (along < 2 && !b.car) { const l = la >= 0 ? -need : need, lim = l < 0 ? LEFT : RIGHT, alt = la >= 0 ? half + side + .25 : -(half + side + .25), lat = Math.abs(l) <= lim ? l : Math.abs(alt) <= (alt < 0 ? LEFT : RIGHT) ? alt : 0; if (lat && gap > 1) { if (Math.abs(lat) > Math.abs(o.lat)) o.lat = lat; stop = Math.max(stop, Math.min(me.v, 4.5)); } }
    if (gap < o.gap) o.gap = gap; if (stop < o.u) { o.u = stop; o.block = stop < 1; }
  } return o;
}
// something happened d metres away that can be noticed r metres away. Gives how scared it makes a driver, 0 to 1
export const FEAR = { shot: .8, blast: 1, fall: 1, crash: .35, siren: .25, aim: .9, scream: .3 };
export const scare = (kind, d, r) => d >= r ? 0 : (FEAR[kind] ?? 0) * (1 - (d / r) ** 2 * .6);
// the state of one driver: { off: metres ahead of the clock, u, lat, fear, honk }. Everybody computes the same clock, only what is near is moved away from it
export const driver = () => ({ off: 0, u: -1, lat: 0, fear: 0, stuck: 0, honk: 0, freeze: 0 });
export function frighten(d, f, luck) { if (f < .2) return d; d.fear = Math.max(d.fear, 5 + f * 9); if (luck < .22 && f > .6) d.freeze = Math.max(d.freeze, 1.5 + luck * 12); return d; }          // some step on it, some stamp on the brake
export const wants = (d, v) => d.freeze > 0 ? 0 : d.fear > 0 ? Math.max(v * 1.9, 15) : v * (1 - Math.max(-.3, Math.min(.35, d.off / 40)));          // calm again he makes up for lost time, or lets it catch up with him
export function step(d, v, to, dt) {                         // to: what look() said. Gives true when it is time for the horn
  if (d.u < 0) d.u = v; const a = to.u < d.u ? BRAKE * (d.fear > 0 ? 1.6 : 1.2) : d.fear > 0 ? 7 : 3; d.u += Math.max(-a * dt, Math.min(a * dt, to.u - d.u)); d.off += (d.u - v) * dt; d.lat += (to.lat - d.lat) * (1 - Math.exp(-dt * (to.lat ? 3.2 : 1.4)));
  d.fear = Math.max(0, d.fear - dt); d.freeze = Math.max(0, d.freeze - dt); d.stuck = to.block ? d.stuck + dt : Math.max(0, d.stuck - dt * 2); d.honk -= dt; if (d.stuck > .7 && d.honk <= 0) { d.honk = 2.2 + (Math.abs(d.off) * 7.3 % 1) * 5; return true; } return false;
}
export const calm = d => !d.fear && !d.freeze && !d.stuck && Math.abs(d.off) < .4 && Math.abs(d.lat) < .05;
// ---------------------------------------------------------------- the way through the streets. lines: [[x, y, x, y ...]] in metres; ends that nearly touch are one corner
export function web(lines, snap = 4) {
  const id = new Map(), X = [], Y = [], N = [], node = (x, y) => { const i = Math.round(x / snap), j = Math.round(y / snap); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const n = id.get((i + a) * 65536 + j + b); if (n !== undefined && Math.hypot(X[n] - x, Y[n] - y) < snap) return n; } const n = X.length; id.set(i * 65536 + j, n); X.push(x); Y.push(y); N.push([]); return n; };
  for (const p of lines) { let a = -1; for (let k = 0; k < p.length; k += 2) { const b = node(p[k], p[k + 1]); if (a >= 0 && a !== b) { const d = Math.hypot(X[a] - X[b], Y[a] - Y[b]); N[a].push([b, d]); N[b].push([a, d]); } a = b; } } return { X, Y, N };
}
export function nearest(W, x, y) { let b = -1, d = 1e18; for (let i = 0; i < W.X.length; i++) { const q = (W.X[i] - x) ** 2 + (W.Y[i] - y) ** 2; if (q < d) { d = q; b = i; } } return b; }
export function route(W, a, b) {                             // the shortest way from corner a to corner b: [corner, corner ...], or null
  if (a < 0 || b < 0) return null; const n = W.X.length, G = new Float64Array(n).fill(1e18), from = new Int32Array(n).fill(-1), H = [], h = i => Math.hypot(W.X[i] - W.X[b], W.Y[i] - W.Y[b]), push = (f, i) => { let k = H.length; H.push([f, i]); while (k) { const p = k - 1 >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } }, pop = () => { const t = H[0], e = H.pop(); if (H.length) { H[0] = e; let k = 0; for (; ;) { let c = 2 * k + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] < H[c][0]) c++; if (H[k][0] <= H[c][0]) break; [H[c], H[k]] = [H[k], H[c]]; k = c; } } return t; };
  G[a] = 0; push(h(a), a); while (H.length) { const [f, i] = pop(); if (i === b) { const o = []; for (let k = b; k >= 0; k = from[k]) o.push(k); return o.reverse(); } if (f > G[i] + h(i) + 1e-6) continue; for (const [j, d] of W.N[i]) { const g = G[i] + d; if (g < G[j]) { G[j] = g; from[j] = i; push(g + h(j), j); } } } return null;
}
// ---------------------------------------------------------------- a car that is blown up. How hard it goes up and on (m/s) and how it tumbles (rad/s): from its name, so that it is the same for everybody. m: how heavy, 1 a sedan
export function launch(id, m = 1) { let h = 2166136261; for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const r = () => { h = Math.imul(h ^ h >>> 15, 2246822519) + 374761393 | 0; return ((h ^ h >>> 13) >>> 0) / 4294967296; }, k = Math.min(1.15, 1 / Math.sqrt(m)), side = () => r() < .5 ? -1 : 1;
  return { up: (13 + r() * 6) * (.45 + .55 * k), push: (5 + r() * 6) * k, a: r() * 6.2832, flip: (4.5 + r() * 4) * k, roll: (2 + r() * 3) * k * side(), yaw: (1 + r() * 3) * k * side() }; }
