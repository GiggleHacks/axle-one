// pilot.js v1.2 - loads the sculpted pilot, dresses him, and animates walking, swimming, sitting
import * as THREE from 'three'; import { PILOTS, Ranger, ready } from './ranger.js';
const V = THREE.Vector3, E = THREE.Euler, QU = THREE.Quaternion; let raw = null, buf = null;
export async function loadPilot() { buf = await fetch('data/pilot.bin').then(r => r.arrayBuffer()); const n = new DataView(buf).getUint32(0, true); raw = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); raw.base = 4 + n; }
const gc = new Map(); function geo(p, skin) { const k = p.o + p.n + skin; let g = gc.get(k); if (!g) gc.set(k, g = geo0(p, skin)); return g; }   // every pilot shares the same meshes
function geo0(p, skin) {
  let o = raw.base + p.off; const g = new THREE.BufferGeometry(), n = p.nv; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o, n * 3), 3)); o += n * 12; g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, n * 4), 4, true)); o += n * 4; g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 4;
  if (skin) { g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(buf, o + n * 4, n * 4), 4, true)); } o += n * 8; g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, p.nt * 3), 1)); return g;
}
const mats = {}; const mat = p => mats[p.r + '/' + p.m] || (mats[p.r + '/' + p.m] = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: p.r, metalness: p.m }));
const tieMat = () => { if (mats.tie) return mats.tie; const m = new THREE.MeshStandardMaterial({ roughness: .5 }); m.onBeforeCompile = h => { h.vertexShader = h.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTie;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTie = position;'); h.fragmentShader = h.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTie;').replace('#include <color_fragment>', 'float t = fract((vTie.y*.62+vTie.x)/.052); vec3 k = vec3(.012,.013,.03); k = mix(k, vec3(.105,.078,.062), smoothstep(.40,.42,t)*smoothstep(.62,.60,t)); k = mix(k, vec3(.45,.45,.48), smoothstep(.655,.665,t)*smoothstep(.70,.69,t)); diffuseColor.rgb = k;'); }; return mats.tie = m; };
export function handMesh(outfit) { const g = new THREE.Group(); for (const p of raw.parts) if (p.o === outfit) g.add(new THREE.Mesh(geo(p, false), mat(p))); return g; }
const q1 = new QU(), q2 = new QU(), q3 = new QU(), e1 = new E(), a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), a5 = new V(), a6 = new V();
export const GRIP = { x: -.115, y: 1.40, z: .43 };                 // where the right hand holds the blaster, before aiming up or down
export class Pilot {
  constructor() {
    this.root = new THREE.Group(); this.bones = raw.bones.map((n, i) => { const b = new THREE.Bone(); b.name = n; return b; }); this.B = {}; const J = raw.joints;
    raw.parents.forEach((p, i) => { const b = this.bones[i]; this.B[raw.bones[i]] = b; b.position.set(...J[i]); if (p >= 0) { b.position.sub(new V(...J[p])); this.bones[p].add(b); } else this.root.add(b); });
    this.root.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.bones); this.sets = { 0: [], 1: [], 2: [] };
    for (const p of raw.parts) if (p.o < 3) { const m = new THREE.SkinnedMesh(geo(p, true), p.n === 'tie' ? tieMat() : mat(p)); m.bind(this.skel, new THREE.Matrix4()); m.frustumCulled = false; this.root.add(m); this.sets[p.o].push(m); }
    const glass = new THREE.Mesh(new THREE.SphereGeometry(.158, 40, 28), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ff, roughness: .04, metalness: 0, transparent: true, opacity: .17, envMapIntensity: 1.6, depthWrite: false })); glass.scale.set(1, 1.12, 1.04); glass.position.set(0, .085, .0); this.B.head.add(glass); this.sets[2].push(glass); glass.renderOrder = 9; this.glass = glass; this.body = 0; this.q = null;
    this.hipY = J[0][1]; this.t = 0; this.pose = {}; this.cur = {}; for (const n of raw.bones) { this.pose[n] = [0, 0, 0]; this.cur[n] = new QU(); } this.off = new V(); this.offT = new V(); this.wear('suit'); this.step = 0; this.onStep = null;
  }
  wear(w) { this.outfit = w; const j = !this.q; for (const m of this.sets[0]) m.visible = j; for (const m of this.sets[1]) m.visible = j && w === 'suit'; for (const m of this.sets[2]) m.visible = j && w === 'space'; if (this.q) this.q.glass.visible = w === 'space'; }
  setBody(k) {                                               // 0 John, the others are Quake's Ranger, who brings his own gun
    if (k && (!PILOTS[k] || !ready())) k = 0; if (k === this.body) return; this.body = k; if (k && !this.q) { this.q = new Ranger(this.glass); this.root.add(this.q.root); } else if (!k && this.q) { this.q.dispose(); this.q = null; } this.q?.skin(k); this.wear(this.outfit);
  }
  // state: idle | walk | run | jump | swim | float | sit | grab. speed scales the cycle.
  update(dt, st, o = {}) {
    const P = this.pose, s = Math.sin, c = Math.cos; for (const n in P) P[n][0] = P[n][1] = P[n][2] = 0; this.offT.set(0, 0, 0); const sp = o.speed ?? 1; const both = (n, f) => { P[n + 'L'] = f(1); P[n + 'R'] = f(-1); }; let k = 10; const down = .52; // arms hang from the A-pose
    if (st === 'walk' || st === 'run') {
      const run = st === 'run', a0 = this.t; this.t += dt * sp; const a = this.t, A = run ? .95 : .55; if (Math.floor(a / Math.PI) !== Math.floor(a0 / Math.PI)) this.onStep?.();
      both('thigh', q => [-s(a + (q > 0 ? 0 : Math.PI)) * A - (run ? .18 : .02), 0, 0]); both('shin', q => { const w = a + (q > 0 ? 0 : Math.PI); return [Math.max(0, c(w)) * (run ? 1.55 : .95) + .08, 0, 0]; }); both('foot', q => { const w = a + (q > 0 ? 0 : Math.PI); return [-Math.max(0, s(w)) * .3 + Math.max(0, -s(w)) * .25, 0, 0]; });
      both('arm', q => [s(a + (q > 0 ? 0 : Math.PI)) * A * .9, 0, -q * (down - .06)]); both('fore', q => [-(run ? 1.35 : .32) - Math.max(0, -s(a + (q > 0 ? 0 : Math.PI))) * .3, 0, -q * .05]);
      P.spine = [run ? .16 : .04, s(a) * .06, 0]; P.chest = [run ? .08 : .01, s(a) * .12, 0]; P.head = [run ? -.18 : -.03, -s(a) * .1, 0]; P.hips = [0, -s(a) * .08, s(a) * .025]; this.offT.y = Math.abs(c(a)) * (run ? .05 : .025) - (run ? .06 : .025); k = 18;
    } else if (st === 'jump') { both('thigh', q => [q > 0 ? -.75 : -.15, 0, q * .05]); both('shin', q => [q > 0 ? 1.0 : .5, 0, 0]); both('foot', () => [.35, 0, 0]); both('arm', q => [-.35, 0, q * .35]); both('fore', () => [-.5, 0, 0]); P.head = [.08, 0, 0]; k = 7; }
    else if (st === 'swim') {                               // zero-g breaststroke with a lazy flutter kick
      this.t += dt * (1.6 + sp); const a = this.t, u = .5 - .5 * c(a), w = s(a); both('arm', q => [-2.35 + u * 1.75, q * .25 * u, q * (.1 + .75 * s(u * Math.PI))]); both('fore', q => [-.25 - .85 * s(u * Math.PI), 0, 0]);
      both('thigh', q => [.1 + s(a * 2 + (q > 0 ? 0 : Math.PI)) * .3, 0, q * .06]); both('shin', q => [.3 + Math.max(0, s(a * 2 + 1 + (q > 0 ? 0 : Math.PI))) * .45, 0, 0]); both('foot', () => [.6, 0, 0]); P.spine = [-.06 + w * .05, 0, 0]; P.chest = [-.08 + w * .05, 0, 0]; P.head = [-.5, 0, 0]; k = 8;
    } else if (st === 'float') { this.t += dt; const a = this.t; both('arm', q => [-.45 + s(a * .7 + q) * .12, 0, q * (.28 + s(a * .5 + q) * .1)]); both('fore', q => [-.65 + s(a * .6 + q * 2) * .12, 0, 0]); both('thigh', q => [-.38 + s(a * .45 + q) * .1, 0, q * .09]); both('shin', q => [.65 + s(a * .5 + q * 1.4) * .12, 0, 0]); both('foot', () => [.4, 0, 0]); P.head = [s(a * .3) * .08, s(a * .21) * .3, 0]; k = 3; }
    else if (st === 'sit') { const y = o.yaw || 0, p = o.pitch || 0; both('thigh', q => [-1.70, 0, q * .17]); both('shin', () => [.46, 0, 0]); both('foot', () => [.12, 0, 0]); both('arm', q => [-.72 + y * q * .12, 0, -q * (down - .02)]); both('fore', q => [-.88 - y * q * .1, -q * .12, 0]); P.spine = [-.02, 0, 0]; P.chest = [.06, 0, 0]; P.head = [.06 + p * .18, -y * .4, -y * .08]; P.hips = [-.14, 0, 0]; k = 12; }
    else if (st === 'grab') { both('arm', q => [-1.55, 0, -q * .3]); both('fore', () => [-.35, 0, 0]); both('thigh', q => [.25 + s(this.t * .8 + q) * .1, 0, q * .08]); both('shin', () => [.5, 0, 0]); both('foot', () => [.4, 0, 0]); P.head = [-.15, 0, 0]; this.t += dt; k = 6; }
    else { this.t += 0; this.it = (this.it || 0) + dt; const a = this.it; both('arm', q => [s(a * 1.1) * .02, 0, -q * down]); both('fore', () => [-.16, 0, 0]); P.chest = [s(a * 1.6) * .015, 0, 0]; P.head = [0, s(a * .37) * .25 * Math.max(0, s(a * .13)), 0]; }
    if (this.outfit === 'space') both('arm', q => { const v = P['arm' + (q > 0 ? 'L' : 'R')]; return [v[0], v[1], v[2] + q * .16]; });
    if (o.look) { P.head[1] += o.look[0]; P.head[0] += o.look[1]; }
    const aim = o.aim !== undefined; if (aim) { P.chest[1] -= .22; P.head[1] += .16; P.head[0] -= o.aim * .55; P.chest[0] -= o.aim * .22; }
    const f = 1 - Math.exp(-dt * k); for (const n in P) { this.cur[n].slerp(q1.setFromEuler(e1.set(P[n][0], P[n][1], P[n][2], 'YXZ')), f); this.B[n].quaternion.copy(this.cur[n]); } this.off.lerp(this.offT, f); this.B.hips.position.set(this.off.x, this.hipY + this.off.y, this.off.z);
    this.ik = (this.ik || 0) + ((aim || st === 'sit' ? 1 : 0) - (this.ik || 0)) * (1 - Math.exp(-dt * 12)); if (st === 'sit') { const y = (o.yaw || 0) * .8, z = .345; for (const q of [1, -1]) this.reach(q, a6.set(q * .135 * c(y), 1.262 - q * .135 * s(y), z), a5.set(q * .9, -1, -.1)); }
    else if (aim) { const h = this.gunAt(o.aim, o.kick || 0); const f = this.gun?.userData.hold?.fore, k = f ? -f.z : 0; this.reach(-1, a6.copy(h).add(a4.set(.0, -.035, -.055)), a5.set(-.8, -1, 0)); this.reach(1, a6.copy(h).add(a4.set(.035, (f ? f.y : 0) - .045 + Math.sin(o.aim) * k, Math.cos(o.aim) * k - .03)), a5.set(.9, -1, 0)); }
    if (this.q) this.q.update(dt, st, o, this.t / (Math.PI * 2), this.hipY);
    if (this.gun) { const l = this.q ? 31 : 0; if (this.gunL !== l) { this.gunL = l; this.gun.traverse(m => m.layers.set(l)); }          /* still there, so shots leave from the right place, but no camera sees it */ this.gun.visible = aim; if (aim) { this.gun.position.copy(this.gunAt(o.aim, o.kick || 0)); this.gun.rotation.set(o.aim + (o.kick || 0) * .07, Math.PI, 0, 'YXZ'); } }
  }
  gunAt(p, kick) { const l = GRIP.z - kick * .05; return a1.set(GRIP.x, GRIP.y + Math.sin(p) * l + this.off.y, Math.cos(p) * l + .02); }
  // bend one arm so the wrist lands on a point (root space). side: 1 left, -1 right. pole: which way the elbow points
  reach(side, to, pole) {
    const n = side > 0 ? 'L' : 'R', B = this.B, U = B['arm' + n], Fo = B['fore' + n], Ha = B['hand' + n], pos = a2.copy(B.hips.position), q = q2.copy(this.cur.hips); for (const b of ['spine', 'chest']) { pos.add(a3.copy(B[b].position).applyQuaternion(q)); q.multiply(this.cur[b]); } pos.add(a3.copy(U.position).applyQuaternion(q)); q.invert();
    const A = Fo.position.length(), C = Ha.position.length(), d = a3.copy(to).sub(pos).applyQuaternion(q), L = Math.max(.08, Math.min((A + C) * .995, d.length())); d.normalize(); const p = pole.applyQuaternion(q); p.addScaledVector(d, -p.dot(d)).normalize(); const cs = Math.max(-1, Math.min(1, (A * A + L * L - C * C) / (2 * A * L))), sn = Math.sqrt(1 - cs * cs);
    const el = p.multiplyScalar(A * sn).addScaledVector(d, A * cs), w = d.multiplyScalar(L).sub(el); q1.setFromUnitVectors(a4.copy(Fo.position).normalize(), el.normalize()); w.applyQuaternion(q3.copy(q1).invert()).normalize(); q3.setFromUnitVectors(a4.copy(Ha.position).normalize(), w); U.quaternion.slerp(q1, this.ik); Fo.quaternion.slerp(q3, this.ik);
  }
}
