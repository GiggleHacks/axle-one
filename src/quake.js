// quake.js v1.0 - Quake 1 player movement on a round world. The rules and numbers are id Software's (sv_user.c, pmove.c, client.qc, combat.qc), nothing here is tuned by feel.
import { Vector3 as V } from 'three';
// speeds are Quake units a second: 32 units are one metre. Positions are km
export const DEF = { sv_gravity: 800, sv_friction: 4, sv_stopspeed: 100, sv_maxspeed: 320, sv_accelerate: 10, sv_airaccelerate: 10, sv_maxairspeed: 30, sv_maxvelocity: 2000, sv_jumpspeed: 270, cl_forwardspeed: 400, cl_backspeed: 400, cl_sidespeed: 350 };
export const CV = { ...DEF }, KM = 1 / 32000, STEP = 18, ORG = 24, MID = 28;                              // ORG and MID: the player's origin and the middle of his box above his feet
const up = new V(), old = new V(), t = new V(), nh = new V(), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const gravity = g => CV.sv_gravity * Math.min(25, Math.max(.0005, g)) / 9.81, apex = (g, m) => Math.sqrt(2 * gravity(g) * m * 32);      // apex: the push that carries you m metres high
export function accelerate(v, dir, wish, cap, acc, dt) { const add = Math.min(wish, cap) - v.dot(dir); if (add <= 0) return; v.addScaledVector(dir, Math.min(acc * dt * wish, add)); }   // the cap limits what you still gain, not how fast you may already be going: this is what makes strafe jumping work
export function friction(v, dt) { const s = v.length(); if (s < 1) return v.set(0, 0, 0); return v.multiplyScalar(Math.max(0, s - dt * Math.max(s, CV.sv_stopspeed) * CV.sv_friction) / s); }
// m: { pos, v (along the ground), vz (up), air, jh (jump still held) }   c: { wish (unit vector), speed, jump, hop (holding jump jumps again on every landing), jet, down, g }   e: { ground(pos), normal(pos), block(m, up) -> outward direction or null }
export function move(m, c, e, dt) { const n = clamp(Math.ceil(dt * 72 - 1e-6), 1, 24), ev = { jump: 0, land: 0, hit: 0 }; for (let i = 0; i < n; i++) step(m, c, e, dt / n, ev); return ev; }
function step(m, c, e, dt, ev) {
  const v = m.v, G = gravity(c.g); up.copy(m.pos).normalize(); v.addScaledVector(up, -v.dot(up)); const wish = c.speed;
  if (!c.jump) m.jh = false; else if (!m.air && (c.hop || !m.jh)) { m.vz = Math.min(CV.sv_jumpspeed, apex(c.g, 60)); m.air = m.jh = true; ev.jump = 1; }          // jump comes before friction, so a hop timed on the landing keeps all its speed
  if (!m.air) { friction(v, dt); accelerate(v, c.wish, wish, 1e9, CV.sv_accelerate, dt); m.vz = 0; }
  else { if (c.jet) { accelerate(v, c.wish, wish, 1e9, 2, dt); m.vz = Math.min(Math.max(448, m.vz), m.vz + Math.max(320, CV.sv_gravity * 15 / 9.81 - G) * (m.vz < 0 ? 2.2 : 1) * dt);          /* on heavy worlds it still lifts you, or a hole on Jupiter would be a grave */ } else accelerate(v, c.wish, wish, CV.sv_maxairspeed, CV.sv_airaccelerate, dt); m.vz -= G * dt * (c.jet ? 0 : 1); if (c.down) m.vz -= 288 * dt; }
  const s = v.length(); if (s > CV.sv_maxvelocity) v.multiplyScalar(CV.sv_maxvelocity / s); m.vz = clamp(m.vz, -CV.sv_maxvelocity, CV.sv_maxvelocity); if (e.hull?.(m, up, dt, ev)) return;                        // inside a hand made map its own walls and floors decide
  old.copy(m.pos); const r = old.length(), go = v.length() * dt; m.pos.addScaledVector(v, dt * KM).setLength(r + (m.air ? m.vz * dt * KM : 0)); const n0 = e.block(m, up); if (n0) { nh.copy(n0).addScaledVector(up, -n0.dot(up)); if (nh.lengthSq() > 1e-9) clip(v, nh.normalize()); ev.hit = 1; }
  let gr = e.ground(m.pos), h = (m.pos.length() - gr) / KM; const wall = n => { m.pos.copy(old); nh.copy(n).addScaledVector(up, -n.dot(up)); if (nh.lengthSq() > 1e-9) clip(v, nh.normalize()); else v.set(0, 0, 0); };
  if (!m.air) {
    if (-h > Math.max(.05, go * 1.02)) { const n = e.normal(m.pos); if (-h > STEP || n.dot(up) < .7) { wall(n); gr = e.ground(m.pos); } } else if (h > Math.max(2, go * 1.02)) { m.air = true; m.vz = 0; return; } m.pos.setLength(gr); return;
  }
  if (h > 0) return; const n = e.normal(m.pos), fall = m.vz; if (-h > Math.max(STEP, (go + Math.abs(m.vz) * dt) * 3)) { wall(n); gr = e.ground(m.pos); if (m.pos.length() > gr) return; }
  t.copy(v).addScaledVector(up, m.vz); const d = t.dot(n); if (d < 0) t.addScaledVector(n, -d); m.pos.setLength(gr); m.vz = t.dot(up); v.copy(t).addScaledVector(up, -m.vz);           // slide along whatever was hit
  if (n.dot(up) >= .7 && m.vz <= 180) { m.air = false; m.vz = 0; ev.land = Math.min(ev.land, fall); }                  // faster than 180 upward and you skip off the slope instead of landing on it
}
const clip = (v, n) => { const d = v.dot(n); if (d < 0) v.addScaledVector(n, -d); };
// T_RadiusDamage and T_Damage. from: where it blew up, at: the player's feet, both km. Gives points of damage (halved for the one who fired) and the push in units a second
export function blast(from, at, dmg, self) { const u = up.copy(at).normalize(), d = Math.max(0, t.copy(at).addScaledVector(u, MID * KM).distanceTo(from) / KM), p = Math.max(0, (dmg - d * .5) * (self ? .5 : 1)); return { p, push: shove(from, at, p, new V()) }; }
export function shove(from, at, p, o) { const u = up.copy(at).normalize(); o.copy(at).addScaledVector(u, ORG * KM).sub(from); return o.lengthSq() < 1e-14 ? o.copy(u).multiplyScalar(p * 8) : o.normalize().multiplyScalar(p * 8); }
export function push(m, d, g) { const u = up.copy(m.pos).normalize(), z = d.dot(u); m.v.add(d).addScaledVector(u, -z); m.vz = clamp(m.vz + z, -CV.sv_maxvelocity, Math.max(m.vz, Math.min(CV.sv_maxvelocity, apex(g, 500)))); if (m.vz > 0) m.air = true; }
