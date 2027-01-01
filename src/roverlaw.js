// roverlaw.js v1.0 - how the moon buggy bounces, without a page: numbers in, numbers out (rovers.js, test/rover.test.mjs). Metres, seconds
export const WH = [[-1.12, -1.38], [1.12, -1.38], [-1.12, 1.38], [1.12, 1.38]];          // x right, z back: front left, front right, back left, back right
export const K = 72, D = 2.5, STOP = .4, REST = .48, INERTIA = 1.25;          // spring (1/s2), damping, how far it gives (m), how much of a hard hit comes back, m2
export const BUG = { top: 56, turbo: 98, push: 21, turboPush: 38, back: 14 }, BOT = { top: 46, turbo: 84, push: 20, turboPush: 30, back: 9 };
// c: { y, vy, pi, ro, wp, wr } height of the wheels' rest over a zero line, pitch, roll and their speeds. g: the four heights of the ground under the wheels, rise: how fast the ground comes up under it because it drives (m/s). Returns { on: wheels on the ground, hit: how hard, sq: [4] }
export function spring(c, g, rise, grav, dt) {
  let f = 0, tp = 0, tr = 0, on = 0, hit = 0; const sq = [0, 0, 0, 0], sp = Math.sin(c.pi), sr = Math.sin(c.ro); let deep = 0;
  for (let i = 0; i < 4; i++) { const [x, z] = WH[i], y = c.y - z * sp + x * sr, vy = c.vy - z * c.wp + x * c.wr, d = g[i] - y; if (d <= 0) continue; on++; sq[i] = Math.min(1, d / STOP); const a = Math.max(0, K * d - D * (vy - rise)); f += a / 4; tp += a * -z / 4 / INERTIA; tr += a * x / 4 / INERTIA; if (d > STOP) deep = Math.max(deep, d - STOP); }
  c.vy += (f - grav) * dt; c.wp += tp * dt; c.wr += tr * dt; if (deep > 0) { c.y += deep; const v = c.vy - rise; if (v < 0) { hit = -v; c.vy = rise - v * REST; } }
  const q = Math.exp(-dt * (on ? 2.2 : .7)); c.wp *= q; c.wr *= q; if (!on) { c.wp -= c.pi * 1.6 * dt; c.wr -= c.ro * 2.2 * dt; } c.pi = Math.max(-1.1, Math.min(1.1, c.pi + c.wp * dt)); c.ro = Math.max(-1, Math.min(1, c.ro + c.wr * dt)); c.y += c.vy * dt; return { on, hit, sq };
}
export const hop = (g, h) => Math.sqrt(2 * g * h);          // the push that carries you h metres up
