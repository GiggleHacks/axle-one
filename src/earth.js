// earth.js v1.0 - what the street life of Earth shares: when it runs at all, who hears a shot or a blast, bangs that hurt everything near, pools of things drawn in one go, and sounds with a place.
// Nothing here ever runs on another world, in space or under the sea.
import * as THREE from 'three'; import * as M from './main.js'; import { S, low, mpx } from './main.js'; import { call } from './calls.js'; import * as snd from './audio.js'; import * as NO from './soundfx.js';
const V = THREE.Vector3, Q = THREE.Quaternion, R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), qa = new Q(), m4 = new THREE.Matrix4(), sc = new V(), clamp = THREE.MathUtils.clamp;
export const onEarth = () => !!S.F.rot && S.F.b?.key === 'earth' && !S.sea && S.mode !== 'TITLE';
export const alive = () => onEarth() && S.navAlt < 1.2 && !(S.under > 6);          // street life: only over the ground of Earth
export const me = () => S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos;
export const upOf = (p, o = new V()) => o.copy(p).normalize(), metres = (a, b) => a.distanceTo(b) * 1000, rnd = a => (R() - .5) * 2 * a, pick = L => L[Math.floor(R() * L.length)], ease = (dt, k) => 1 - Math.exp(-dt * k);
export const flat = (v, up) => v.addScaledVector(up, -v.dot(up)), level = (v, up) => { flat(v, up); return v.lengthSq() > 1e-12 ? v.normalize() : v; };
// ---------------------------------------------------------------- what people notice. kind: shot, blast, fall (a building), crash, siren, aim, scream, dead. p km, r metres it carries, by: true when I did it
const ears = []; export const listen = fn => ears.push(fn); let quiet = new Map();
export function note(kind, p, r, by, x) { if (!onEarth()) return; const k = kind + (by ? 1 : 0); if (kind === 'shot') { const t = quiet.get(k) || 0; if (S.time - t < .12) return; quiet.set(k, S.time); } const q = p.clone(); for (const f of ears) f(kind, q, r, !!by, x); }
export const vol = (p, k = 45) => 1 / (1 + metres(p, M.focus) / k);
export function hear(name, p, v = 1, k = 40, pitch = 1) {       // a made sound with a direction and a distance
  if (onEarth() && NO.instead(name, p, v, k, pitch)) return; const d = metres(p, M.focus), g = v / (1 + (d / k) ** 1.5); if (g < .012) return; t1.copy(p).sub(M.camF); if (S.F.rot) t1.applyQuaternion(S.F.b.q); t2.set(1, 0, 0).applyQuaternion(M.cam.quaternion); call(name, g, d < 1.5 ? 0 : t1.normalize().dot(t2) * .8, d, pitch);
}
export const sound = (name, p, v = 1, rate = 1, k = 45) => { const g = v * vol(p, k); if (g > .015) snd.play(name, g, rate); };
export const at = NO.at, hum = NO.hum;                          // recorded, see soundfx.js
// ---------------------------------------------------------------- a bang at p (km), r metres: every module that owns something which can be hurt adds a hand here
const hands = []; export const onBang = fn => hands.push(fn); let depth = 0, now = -1, many = 0; const wait = [];
export function bang(p, r, by, { visual = 1, hard = 1, from = null, delay = 0 } = {}) {
  if (!onEarth()) return; if (delay > 0) { wait.push({ t: delay, p: p.clone(), r, by, o: { visual, hard, from } }); return; } if (now !== S.time) { now = S.time; many = 0; } if (depth > 2 || many > 5) { wait.push({ t: .1 + R() * .25, p: p.clone(), r, by, o: { visual, hard, from } }); return; }
  many++; depth++; p = p.clone(); const up = upOf(p), v = vol(p); try {
    if (visual) { M.gun.S.boom(p.clone().addScaledVector(up, .0006), up, clamp(r * .55, 1.6, 5.5)); if (!NO.at('car_boom', p, 1.05, 60, 1.12 - clamp(r, 2, 12) * .025, true)) snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .75 * v + .02, .82 + R() * .22); snd.play('boom_deep2', .5 * v, 1.05); if (metres(p, M.focus) > 70) NO.at('car_boom_far', p, .9, 320, 1, true); S.shake = Math.max(S.shake, 2.6 * vol(p, 14)); }
    for (const f of hands) f(p, r, by, hard, from); hurtMe(p, r, hard); note('blast', p, 120 + r * 6, by);
  } finally { depth--; }
}
function hurtMe(p, r, hard) {                                // me, on foot or in my ship. A car I drive takes care of itself (cars.js)
  if (S.dead || S.car || S.god) return; const at = me(), d = metres(at, p), reach = r * 2.1; if (d > reach || S.mode === 'EVA') return; const k = (1 - d / reach) * hard; if (S.mode === 'WALK') { const up = upOf(at, t1), v = t2.copy(at).sub(p); v.normalize().multiplyScalar(k * 420); S.man.v.add(flat(v, up)); S.man.vz = Math.max(S.man.vz, k * 380); S.man.air = true; mpx.self(2, Math.min(70, k * 62)); } else if (S.kick) S.kick.addScaledVector(t2.copy(at).sub(p).normalize(), k * .02);
}
export function update(dt) { NO.tick(dt, alive()); for (let i = wait.length - 1; i >= 0; i--) { const w = wait[i]; if ((w.t -= dt) > 0) continue; wait.splice(i, 1); bang(w.p, w.r, w.by, w.o); } if (!onEarth()) wait.length = 0; }
// ---------------------------------------------------------------- many of one thing, drawn with one call. Positions in km, attitudes in the frame of the body
export const POOLS = [];
export class Pool {
  constructor(parent, geo, mat, n, shadow = false) { const m = this.m = new THREE.InstancedMesh(geo, mat, n); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = shadow && !low; m.visible = false; this.n = n; this.i = 0; parent.add(m); POOLS.push(this); }
  begin() { this.i = 0; }
  put(p, q, s = 1, col = null, sy = s, sz = s) { if (this.i >= this.n) return -1; M.gun.toCam(p, t3); qa.copy(S.F.b.q).multiply(q); m4.compose(t3, qa, sc.set(s, sy, sz)); this.m.setMatrixAt(this.i, m4); if (col) this.m.instanceColor.setXYZ(this.i, col[0], col[1], col[2]); return this.i++; }
  mat(m, col) { if (this.i >= this.n) return; this.m.setMatrixAt(this.i, m); if (col) this.m.instanceColor.setXYZ(this.i, col[0], col[1], col[2]); this.i++; }          // already in the scene's own metres
  end() { const m = this.m; m.count = this.i; m.visible = this.i > 0; if (this.i) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } }
}
export function spare() { const g = new THREE.Group(), seen = new Set(); for (const { m } of POOLS) { const k = m.material.uuid + m.castShadow; if (seen.has(k)) continue; seen.add(k); const c = new THREE.InstancedMesh(m.geometry, m.material, 1); c.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); c.castShadow = m.castShadow; c.receiveShadow = m.receiveShadow; g.add(c); } return g; }
export { shape, box, cyl, ball } from './shapes.js';
