// impact.js v1.0 - a ship that hits a world at speed: fireball, shock ring, rocks and soil thrown high, a dust cloud you can see from far off, and the crater it leaves.
// The shape of the hole and the rules live in crater.js. Here is what you see and hear, and what goes to the others.
import * as THREE from 'three';
import * as M from './main.js'; import { S, low } from './main.js'; import * as A from './arena.js'; import * as C from './crater.js'; import * as TR from './trail.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import { bodies, latOf, lonOf } from './ephem.js'; import { albedo } from './near.js'; import { tx, mp, body as bodyOf } from './mp.js';
const V = THREE.Vector3, Q = THREE.Quaternion, R = Math.random, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), m4 = new THREE.Matrix4(), qa = new Q(), Y = new V(0, 1, 0);
const CAP = low ? 900 : 2600, HOLES = 6;
let hud, world, group, puffs, attr, light, rockGeo, rockMat;
const blasts = [], shown = new Map(), parts = [], holed = new Set();

export function init(h, w) {
  hud = h; world = w; group = new THREE.Group(); w.scene.add(group); group.add(TR.init(w.scene));
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); attr = {}; for (const k of ['iP', 'iC', 'iK']) { attr[k] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); attr[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, attr[k]); } g.instanceCount = 0;
  puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iP, iC, iK; varying vec2 u; varying vec4 c; varying vec2 k; void main(){ u = position.xy; c = iC; k = iK.xy; vec4 m = modelViewMatrix*vec4(iP.xyz,1.); m.xy += position.xy*iP.w; gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
vFragDepth = 1. + gl_Position.w - min(gl_Position.w*.5, iP.w*1.4);
#endif
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 u; varying vec4 c; varying vec2 k;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){
#include <logdepthbuf_fragment>
float r = length(u); if(r>1.) discard; vec2 p = u*2.3 + k.x*17.; float f = n(p)*.55 + n(p*2.3+5.1)*.3 + n(p*5.1+9.7)*.15;
float a = c.a*smoothstep(1.,.3,r + (f-.5)*1.1)*smoothstep(1.,.68,r); if(a<.003) discard; vec3 col = c.rgb*(.55 + .9*f + .22*u.y*(1.-k.y));
gl_FragColor = vec4(col*a, a*(1.-k.y)); }` })); puffs.frustumCulled = false; puffs.renderOrder = 11; group.add(puffs);
  light = new THREE.PointLight(0xffb060, 0, 900, 1.2); group.add(light);
  const ig = new THREE.IcosahedronGeometry(1, 0), p = ig.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .3 * Math.sin(x * 5 + y * 3 + z); p.setXYZ(i, x * k, y * k * .75, z * k); } ig.computeVertexNormals(); rockGeo = ig; rockMat = new THREE.MeshStandardMaterial({ roughness: .95, flatShading: true, envMapIntensity: .3 });
  return group;
}

// the colour of the soil here, linear
function soil(b, p) { const al = albedo(b, latOf(p), lonOf(p)) || [.22, .18, .14]; return (b.key === 'earth' ? al.map((x, i) => x * .3 + [.17, .105, .055][i] * .7) : al.map(x => x * .85 + .015)).map(x => clamp(x, .012, .5)); }
const basis = up => { const e = new V(0, 1, 0).cross(up); if (e.lengthSq() < 1e-8) e.set(1, 0, 0); e.normalize(); return { e, up, n: new V().crossVectors(e, up) }; };
// metres from the camera, for a point p (km) in the turning world's own axes
const relM = (b, p, o) => { world.rel(b, S.F, M.camW, o); return o.add(t4.copy(p).applyQuaternion(b.q)).multiplyScalar(1000); };

// ------------------------------------------------------------------ the hit
// true while you are driving into the ground on purpose: boost held, nose down
export function diving(up) {
  const on = S.nav && S.nav.type !== 'star' && C.diving({ boost: S.boost, k: S.k, nose: M.fwdOf(S.q, t1).dot(up), stand: S.stand });
  if (on) { const vn = -S.vel.dot(up); if (vn > .25 && S.navAlt / vn < 4 && S.time > (S.warnedDive || 0)) { S.warnedDive = S.time + 45; hud.toast('Pull up!', 'Let go of the boost or lift the nose, or you will hit the ground.', 'bad'); snd.play('bd_bepbep', .35, 1); } }
  return on;
}
// the ship met the ground at vn m/s. True when that was a crash, and there is nothing left to land
export function crash(up, vn) {
  if (!C.isCrash(vn) || S.dead || !S.nav || S.nav.type === 'star') return false;
  const b = S.F.b, P = world.planets.get(b), p = S.pos.clone(), roof = P && (p.length() - P.bare(p)) * 1000 > 8, town = P?.city?.count && (P.city.town(p) || 0) > 7;          // on a roof: a blast, but no hole down in the street
  const depth = roof ? 0 : town ? .35 : 1, seed = 1 + (R() * 1e6 | 0), back = S.vel.clone().addScaledVector(up, -S.vel.dot(up)); if (back.lengthSq() < 1e-8) M.fwdOf(S.q, back).addScaledVector(up, -back.dot(up)); back.normalize().negate();
  strike(b, p, vn, seed, depth, true); tx({ t: 'boom', b: b.key, p: p.toArray().map(x => +x.toFixed(6)), v: Math.round(vn), s: seed, d: depth });
  if (S.god) { S.vel.set(0, 0, 0); M.touchdown(up, 5); return true; }
  const ground = p.clone().setLength(P ? P.bare(p) : p.length());
  A.die('', ['You hit the ground', `At ${F.num(Math.round(vn * 3.6))} km/h. That hole is yours. A new ship is on its way.`]);
  S.dead = WATCH; S.crash = { F: b, p: ground, up: up.clone(), side: back, R: C.sizeOf(vn), t: S.time }; return true;
}
const WATCH = 8;                                              // seconds you watch your own crater before the new ship
// the camera for those seconds, drawing back from the blast. Sets q and at (km, frame axes)
export function view(q, at) {
  const X = S.crash; if (!X) return false; if (!(S.dead > 0) || X.F !== S.F.b) { S.crash = null; return false; }
  const t = S.time - X.t, m = X.R / 1000; at.copy(X.p).addScaledVector(X.side, m * (4.2 + t * .55)).addScaledVector(X.up, m * (2 + t * .42)); M.lookQ(t1.copy(X.p).addScaledVector(X.up, m * (1.1 + Math.min(t, 4) * .25)).sub(at).normalize(), X.up, q); at.sub(S.pos); return true;   // the camera is placed from the ship
}
// somebody else's crash, or a hole made before I came
export function remote(m) {
  const b = bodyOf(m.b); if (!b || !Array.isArray(m.p)) return; const p = new V(...m.p), o = mp.others.get(m.id), v = +m.v || 300;
  strike(b, p, v, m.s | 0, m.d ?? 1, !m.old); if (m.old) return;
  if (o) { o.dead = performance.now() + (WATCH - .5) * 1000; hud.kill(o.name, o.c, 'crashed into', b.name, '#fff', `${F.num(Math.round(v * 3.6))} km/h`); }
  if (S.F.b === b && S.F.rot && p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) < 40) A.blowUp(p, o?.wq ? o.wq.clone().premultiply(b.qInv) : new Q(), new V());
}
function strike(b, p, vn, seed, depth, fresh) {
  const size = C.sizeOf(vn); if (depth > 0) { const g = C.field.add(b.key, p, size, depth, seed || 1); for (const c of g.dropped) remove(c.id); }
  if (!fresh || b.root !== S.F.b.root) return; blast(b, p, size, depth); noise(b, p, size);
}
function noise(b, p, size) {
  world.rel(b, S.F, M.camW, t1).add(t2.copy(p).applyQuaternion(b.q)); const d = t1.length() * 1000; if (d > 3e5) return;
  const late = Math.min(2.4, d / 340) * 1000, v = clamp(1.25 / (1 + d / 1200), .12, 1), far = sm(d, 350, 2200);
  setTimeout(() => { if (far < 1) snd.play('crash_boom', v * (1 - far * .5), .96 + R() * .08); if (far > 0) snd.play('crash_far', v * far * 1.2, .92 + R() * .1); snd.play('boom_deep1', v * .7 * (1 - far * .6), .6); S.shake = Math.max(S.shake, Math.min(3.4, 3.4 / (1 + d / (size * 7)))); }, late);
}

// ------------------------------------------------------------------ the blast
function blast(b, p, size, depth) {
  const P = world.planets.get(b), up = p.clone().normalize(), at = up.clone().multiplyScalar(P ? P.bare(p) : p.length()), B = { b, at, ...basis(up), R: size, age: 0, soil: soil(b, p), g: clamp(b.g || 1, 2, 14), C: new V(), E: new V(), U: new V(), N: new V(), rocks: [], sink: -size * .22 * (depth || 0) };
  blasts.push(B); if (blasts.length > 4) end(blasts.shift());
  const k = low ? .4 : 1, s = size, dust = B.soil.map(x => Math.min(.62, x * 1.7 + .03)), dark = B.soil.map(x => x * .65);
  const put = (n, fn) => { for (let i = 0; i < n * k || i < 1; i++) { if (parts.length >= CAP) parts.shift(); parts.push({ B, age: 0, seed: R(), drag: 1, buoy: 0, grav: 0, minA: 0, push: 0, x: 0, y: B.sink * .5, z: 0, vx: 0, vy: 0, vz: 0, floor: B.sink, ...fn(i) }); } };
  const ring = (min, max) => { const a = R() * 6.2832, r = min + R() * (max - min); return [Math.cos(a) * r, Math.sin(a) * r]; };
  put(1, () => ({ kind: 'flash', life: .7, s0: s * 1.1, s1: s * 2.6, minA: .12, col: [12, 9, 5] }));
  put(1, () => ({ kind: 'glow', life: 11, s0: s * 1.3, s1: s * 2.2, minA: .048, col: [5.5, 2.1, .5] }));
  put(130, () => { const [vx, vz] = ring(0, s * 2.6); return { kind: 'fire', x: (R() - .5) * s * .5, z: (R() - .5) * s * .5, vx, vz, vy: s * (.4 + R() * R() * 3.6), drag: 2.1, buoy: s * .35, life: 1.3 + R() * 2.4, s0: s * (.18 + R() * .2), s1: s * (.5 + R() * .45), t0: R() * .12 }; });
  put(230, i => { const stem = i % 3 !== 0, [vx, vz] = ring(0, s * (stem ? .35 : .8)); return { kind: 'dust', wait: R() * 1.6, x: (R() - .5) * s * .6, z: (R() - .5) * s * .6, vx, vz, vy: stem ? s * (.5 + R() * 4.6) : s * (4 + R() * 2.2), drag: .72, buoy: s * .045, push: stem ? 0 : s * (.25 + R() * .4), life: 24 + R() * 34, s0: s * (.2 + R() * .2), s1: s * (stem ? .75 + R() * .9 : 1.3 + R() * 1.1), col: (R() < .4 ? dark : dust), a: .78 }; });
  put(210, i => { const a = i / 210 * 6.2832 * 8 + R(), sp = s * (3 + R() * 4.5); return { kind: 'dust', wait: R() * .25, y: s * .06, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: s * R() * .5, drag: 1.45, buoy: s * .03, life: 6 + R() * 13, s0: s * (.12 + R() * .1), s1: s * (.55 + R() * .6), col: dust, a: .62, floor: 0 }; });
  put(110, () => { const [vx, vz] = ring(s * .5, s * 3.2); return { kind: 'spark', vx, vz, vy: s * (1 + R() * 3.5), drag: .5, grav: B.g * 2.4, life: 1.4 + R() * 3, s0: .5 + R() * 1.2, s1: .2, minA: .0012, col: [9, 4.2, 1] }; });
  put(4, i => ({ kind: 'dust', wait: .8 + i * .5, life: 75, y: s * (1.2 + i * 1.6), vy: s * .14, drag: .05, s0: s * 2, s1: s * 5.5, minA: .016 + i * .006, col: dust, a: .6 }));          // what is seen of it from very far off
  // boulders and clods, thrown high and coming down again
  const n = low ? 45 : 150, mesh = new THREE.InstancedMesh(rockGeo, rockMat, n); mesh.frustumCulled = false; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (let i = 0; i < n; i++) {
    const a = R() * 6.2832, el = .55 + R() * .85, v = Math.sqrt(B.g * s) * (1 + R() * R() * 3); B.rocks.push({ x: Math.cos(a) * s * R() * .5, y: B.sink * .5, z: Math.sin(a) * s * R() * .5, vx: Math.cos(a) * Math.cos(el) * v, vz: Math.sin(a) * Math.cos(el) * v, vy: Math.sin(el) * v, size: s * (.008 + R() * R() * R() * .075), ax: new V(R() - .5, R() - .5, R() - .5).normalize(), w: (R() - .5) * 9, spin: R() * 6, rest: false, puff: i < 40 ? 0 : 1e9 });
    const tint = .55 + R() * .7; mesh.instanceColor.setXYZ(i, B.soil[0] * tint, B.soil[1] * tint, B.soil[2] * tint);
  }
  B.mesh = mesh; group.add(mesh);
  B.shock = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 96, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { a: { value: 1 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying float r; uniform float a; void main(){
#include <logdepthbuf_fragment>
float k = smoothstep(.72,.96,r)*smoothstep(1.,.96,r); gl_FragColor = vec4(vec3(1.6,1.35,1.05)*k*a, 1.); }` })); B.shock.frustumCulled = false; B.shock.renderOrder = 10; group.add(B.shock);
}
function end(B) { if (!B) return; group.remove(B.mesh, B.shock); B.mesh.dispose(); B.shock.geometry.dispose(); B.shock.material.dispose(); for (let i = parts.length - 1; i >= 0; i--) if (parts[i].B === B) parts.splice(i, 1); }
const FIRE = [[0, 11, 8.5, 5], [.1, 8, 3.8, .8], [.28, 3.6, 1.05, .12], [.46, .95, .2, .035], [.64, .09, .065, .05], [1, .06, .05, .045]];
function fireCol(t, o) { let i = 1; while (i < FIRE.length - 1 && FIRE[i][0] < t) i++; const a = FIRE[i - 1], b = FIRE[i], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); for (let j = 0; j < 3; j++) o[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * k; return o; }
const order = [], col = [0, 0, 0];
function particles(dt) {
  let n = 0; order.length = 0; let hot = null;
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i], B = p.B; if (p.wait > 0) { p.wait -= dt; continue; } p.age += dt; if (p.age >= p.life) { parts.splice(i, 1); continue; }
    const k = Math.exp(-dt * p.drag); p.vx *= k; p.vy *= k; p.vz *= k; p.vy += (p.buoy - p.grav) * dt; if (p.push && p.age > .7 && p.age < 5) { const r = Math.hypot(p.x, p.z) || 1; p.vx += p.x / r * p.push * dt; p.vz += p.z / r * p.push * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < p.floor) { p.y = p.floor; p.vy = 0; } if (B.b.root !== S.F.b.root) continue;
    p.p ||= new V(); p.p.copy(B.C).addScaledVector(B.E, p.x).addScaledVector(B.U, p.y).addScaledVector(B.N, p.z); p.d = p.p.lengthSq(); order.push(p);
  }
  order.sort((a, b) => b.d - a.d);
  const P = attr.iP.array, Cc = attr.iC.array, K = attr.iK.array; for (const p of order) {
    const B = p.B, t = p.age / p.life, d = Math.sqrt(p.d); let s = p.s0 + (p.s1 - p.s0) * (p.kind === 'dust' ? 1 - (1 - t) ** 2.4 : Math.sqrt(t)), a = 1, add = 1, c = p.col, l = 1;
    if (p.kind === 'fire') { const u = clamp(t + (p.t0 || 0), 0, 1); c = fireCol(u, col); add = 1 - sm(u, .3, .55); a = sm(p.age, 0, .05) * (1 - sm(t, .6, 1)) * (add < .5 ? .85 : 1); if (add < .5) l = B.light + .15; }
    else if (p.kind === 'dust') { add = 0; a = p.a * sm(p.age, 0, .4) * (1 - sm(t, .45, 1)); l = B.light + .6 * Math.exp(-p.age * 1.4) * (1 - Math.min(1, B.light)); }
    else if (p.kind === 'flash') a = (1 - t) ** 2.2; else if (p.kind === 'glow') a = sm(p.age, 0, .1) * (1 - t) ** 1.6; else a = 1 - t * t;
    if (p.minA) { const min = d * p.minA; if (min > s) { if (p.kind === 'dust') a *= sm(d, 250, 2500); s = min; } else if (p.kind === 'dust') a *= sm(d, 250, 2500); }
    P[n * 4] = p.p.x; P[n * 4 + 1] = p.p.y; P[n * 4 + 2] = p.p.z; P[n * 4 + 3] = s; Cc[n * 4] = c[0] * l; Cc[n * 4 + 1] = c[1] * l; Cc[n * 4 + 2] = c[2] * l; Cc[n * 4 + 3] = a; K[n * 4] = p.seed; K[n * 4 + 1] = add; n++;
  }
  puffs.geometry.instanceCount = n; puffs.visible = n > 0; if (n) for (const a in attr) { attr[a].clearUpdateRanges(); attr[a].addUpdateRange(0, n * 4); attr[a].needsUpdate = true; }
}
function update1(B, dt, i) {
  B.age += dt; if (B.age > 80) return false; const here = B.b.root === S.F.b.root; B.mesh.visible = B.shock.visible = false; if (!here) return true;
  relM(B.b, B.at, B.C); B.E.copy(B.e).applyQuaternion(B.b.q); B.U.copy(B.up).applyQuaternion(B.b.q); B.N.copy(B.n).applyQuaternion(B.b.q); B.light = .08 + .95 * clamp(B.U.dot(world.sunDir) + .3, 0, 1) * world.lit;
  const near = B.C.length() < B.R * 900; B.mesh.visible = near; if (near) {
    for (let j = 0; j < B.rocks.length; j++) {
      const r = B.rocks[j]; if (!r.rest) { r.vy -= B.g * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.spin += r.w * dt; const d = Math.hypot(r.x, r.z) / B.R, floor = (d < C.EDGE ? C.profile(d) * B.R * (B.sink < 0 ? 1 : 0) : 0) + r.size * .4; if (r.y < floor && r.vy < 0) { r.y = floor; r.rest = true; } if (!r.rest && (r.puff -= dt) <= 0 && B.age < 2.6 && parts.length < CAP) { r.puff = .11 + R() * .06; parts.push({ B, age: 0, seed: R(), kind: 'dust', life: 2.5 + R() * 3, x: r.x, y: r.y, z: r.z, vx: r.vx * .1, vy: r.vy * .1, vz: r.vz * .1, drag: 1.2, buoy: 0, grav: 0, minA: 0, push: 0, floor: B.sink, s0: r.size, s1: r.size * 4.5, col: B.soil, a: .55 }); } }
      t1.copy(B.C).addScaledVector(B.E, r.x).addScaledVector(B.U, r.y).addScaledVector(B.N, r.z); m4.compose(t1, qa.setFromAxisAngle(r.ax, r.spin), t2.setScalar(r.size)); B.mesh.setMatrixAt(j, m4);
    }
    B.mesh.instanceMatrix.needsUpdate = true;
  }
  if (B.age < 2.2) { const r = B.R * (.5 + 9 * (1 - Math.exp(-B.age * 1.5))); B.shock.visible = true; B.shock.position.copy(B.C).addScaledVector(B.U, 1.5 + B.R * .04); B.shock.quaternion.setFromUnitVectors(t1.set(0, 0, 1), B.U); B.shock.scale.setScalar(r); B.shock.material.uniforms.a.value = .5 * (1 - B.age / 2.2) ** 2; }
  return true;
}

// ------------------------------------------------------------------ the holes
const RINGS = [0, .1, .2, .3, .4, .5, .6, .68, .76, .83, .89, .94, .98, 1.02, 1.07, 1.14, 1.23, 1.34, 1.48, 1.65, 1.85, 2.02, 2.2];
const NOISE = `float ih(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
float iN(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(ih(i),ih(i+vec3(1,0,0)),f.x),mix(ih(i+vec3(0,1,0)),ih(i+vec3(1,1,0)),f.x),f.y),mix(mix(ih(i+vec3(0,0,1)),ih(i+vec3(1,0,1)),f.x),mix(ih(i+vec3(0,1,1)),ih(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;
function material(hot) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: .97, metalness: 0, envMapIntensity: .3 }); m.userData.hot = { value: hot };
  m.onBeforeCompile = s => {
    s.uniforms.uHot = m.userData.hot; s.vertexShader = 'attribute float aX; varying vec3 vLoc; varying float vX;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position; vX = aX;');
    s.fragmentShader = 'uniform float uHot; varying vec3 vLoc; varying float vX;\n' + NOISE + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat g1 = iN(vLoc*.11), g2 = iN(vLoc*.55), g3 = iN(vLoc*2.4); diffuseColor.rgb *= .45 + .55*g1 + .4*g2 + .25*g3; diffuseColor.a *= clamp(1. - smoothstep(1.15, 2.15, vX + (g1-.5)*.8 + (g2-.5)*.3), 0., 1.);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat crack = smoothstep(.56,.8,iN(vLoc*.23)*.65+iN(vLoc*.9)*.35); totalEmissiveRadiance += vec3(3.4,.85,.1)*uHot*crack*smoothstep(.85,.15,vX);');
  }; m.customProgramCacheKey = () => 'crater'; return m;
}
function shape(b, P, c, S0) {
  const size = c.R, up = new V(c.x, c.y, c.z), { e, n } = basis(up), seg = low ? 48 : 96, W = seg + 1, nv = RINGS.length * W, pos = new Float32Array(nv * 3), colr = new Float32Array(nv * 4), aX = new Float32Array(nv), idx = [], p = new V(), sd = c.seed % 997;
  const centre = up.clone().multiplyScalar(P.bare(t3.copy(up).multiplyScalar(b.R)));
  for (let j = 0; j < RINGS.length; j++) for (let i = 0; i < W; i++) {
    const x = RINGS[j], a = i / seg * 6.283185307, q = j * W + i, wob = Math.sin(a * 3 + sd) * .5 + Math.sin(a * 7 + sd * 2.3) * .3 + Math.sin(a * 17 + sd * 1.7 + x * 6) * .2, ray = Math.max(0, Math.sin(a * 11 + sd * 3.1) * .6 + Math.sin(a * 23 + sd) * .4);
    p.copy(up).addScaledVector(e, Math.cos(a) * x * size / (b.R * 1000)).addScaledVector(n, Math.sin(a) * x * size / (b.R * 1000)).normalize();
    const lumps = x > .72 && x < 1.6 ? 1 + wob * .28 : 1, rough = x > 0 && x < .8 ? Math.sin(a * 13 + x * 29 + sd) * Math.sin(a * 5 - x * 17) * .012 * sm(x, .15, .5) : 0, g = P.bare(t3.copy(p).multiplyScalar(b.R)), h = g + ((C.profile(x) * lumps + rough) * size * c.k + (x >= C.EDGE ? -.6 : .16)) / 1000;
    p.multiplyScalar(h).sub(centre).multiplyScalar(1000); pos.set([p.x, p.y, p.z], q * 3); aX[q] = x;
    // burnt black in the middle, dark fresh earth on the walls, paler soil on the rim and in the rays thrown out from it
    const burnt = 1 - sm(x, .25, .85), rim = sm(x, .72, .98) * (1 - sm(x, 1.15, 1.5)), strata = x > .45 && x < .95 ? 1 + .35 * Math.sin(x * 47 + wob * 3) : 1, out = sm(x, 1.05, 1.5);
    for (let k = 0; k < 3; k++) colr[q * 4 + k] = (S0[k] * (.75 * strata + rim * .75 + out * (ray * .9 - .25))) * (1 - burnt) + [.011, .009, .008][k] * burnt;
    colr[q * 4 + 3] = x >= C.EDGE ? 0 : x > 1.2 ? clamp(.45 + ray * .8, 0, 1) : 1;
  }
  for (let j = 0; j < RINGS.length - 1; j++) for (let i = 0; i < seg; i++) { const a = j * W + i, b2 = a + W; idx.push(a, b2, a + 1, a + 1, b2, b2 + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(colr, 4)); g.setAttribute('aX', new THREE.BufferAttribute(aX, 1)); g.setIndex(idx); g.computeVertexNormals();
  // whichever way round the triangles came out, their faces look up (read a few rings out: the middle point has no normal of its own)
  let N = g.attributes.normal, facing = 0; for (let i = 0; i < seg; i++) { const q = 3 * W + i; facing += N.getX(q) * up.x + N.getY(q) * up.y + N.getZ(q) * up.z; }
  if (facing < 0) { for (let i = 0; i < idx.length; i += 3) { const s = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = s; } g.setIndex(idx); g.computeVertexNormals(); N = g.attributes.normal; }
  for (let i = 0; i < W; i++) N.setXYZ(i, up.x, up.y, up.z);
  for (let j = 1; j < RINGS.length; j++) { const a = j * W, z = a + seg; t3.set(N.getX(a) + N.getX(z), N.getY(a) + N.getY(z), N.getZ(a) + N.getZ(z)).normalize(); N.setXYZ(a, t3.x, t3.y, t3.z); N.setXYZ(z, t3.x, t3.y, t3.z); }   // no seam where the ring closes
  return { g, centre };
}
function rubble(b, P, c, centre, S0) {
  const n = low ? 40 : 110, mesh = new THREE.InstancedMesh(rockGeo, rockMat, n), up = new V(c.x, c.y, c.z), { e, n: no } = basis(up); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); let s = c.seed % 2147483646 + 1; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, p = new V(), q = new Q(), ax = new V();
  for (let i = 0; i < n; i++) { const x = .12 + rnd() * 1.85, a = rnd() * 6.2832, size = c.R * (.006 + rnd() ** 3 * .055); p.copy(up).addScaledVector(e, Math.cos(a) * x * c.R / (b.R * 1000)).addScaledVector(no, Math.sin(a) * x * c.R / (b.R * 1000)).normalize(); p.multiplyScalar(P.bare(t3.copy(p).multiplyScalar(b.R)) + (C.profile(x) * c.R * c.k + size * .3) / 1000).sub(centre).multiplyScalar(1000); q.setFromAxisAngle(ax.set(rnd() - .5, rnd() - .5, rnd() - .5).normalize(), rnd() * 6); mesh.setMatrixAt(i, m4.compose(p, q, ax.setScalar(size))); const t = .5 + rnd() * .7; mesh.instanceColor.setXYZ(i, S0[0] * t, S0[1] * t, S0[2] * t); }
  return mesh;
}
// what the ground does at a few spots: when the streamed terrain sharpens, the hole is built again to fit
const probe = (b, P, c) => { const u = new V(c.x, c.y, c.z), { e, n } = basis(u), r = c.R * 1.6 / (b.R * 1000); return [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, z]) => P.bare(t3.copy(u).addScaledVector(e, a * r).addScaledVector(n, z * r).normalize().multiplyScalar(b.R))); };
function remove(id) { const o = shown.get(id); if (!o) return; group.remove(o.group); o.mesh.geometry.dispose(); o.mesh.material.dispose(); o.rocks.dispose(); shown.delete(id); }
function craters(dt) {
  const holes = new Map();
  for (const [key, list] of C.field.map) {
    const b = bodies[key]; const P = b && b.root === S.F.b.root && world.planets.get(b);
    for (const c of list) {
      let o = shown.get(c.id); if (!P || !P.group.visible || !P.tiles.visible || !P.ready) { if (o) o.group.visible = false; continue; }
      const d = relM(b, t1.set(c.x, c.y, c.z).multiplyScalar(o ? o.centre.length() : b.R), t2).length(); if (d > c.R * 900) { if (o) o.group.visible = false; continue; }
      if (o && S.time > o.check) { o.check = S.time + .5; const now = probe(b, P, c); if (now.some((h, i) => Math.abs(h - o.probe[i]) > .0003)) { remove(c.id); o = null; } }
      if (!o) { const S0 = soil(b, t3.set(c.x, c.y, c.z)), { g, centre } = shape(b, P, c, S0), live = blasts.find(B => B.b === b && B.at.distanceTo(centre) < .03), grp = new THREE.Group(), mesh = new THREE.Mesh(g, material(0)), rocks = rubble(b, P, c, centre, S0); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.renderOrder = 2; grp.add(mesh, rocks); group.add(grp); o = { group: grp, mesh, rocks, centre, probe: probe(b, P, c), check: S.time + .5, born: live ? S.time - live.age : -999 }; shown.set(c.id, o); }
      o.group.visible = true; relM(b, o.centre, o.group.position); o.group.quaternion.copy(b.q); o.mesh.material.userData.hot.value = Math.exp(-(S.time - o.born) / 18);
      (holes.get(P) || holes.set(P, []).get(P)).push({ d: o.group.position.length(), o, c });
    }
  }
  // cut the streamed terrain away inside each hole, or it would cover the bowl
  for (const P of holed) if (!holes.has(P)) { for (const v of P.u.uCrater.value) v.w = 0; holed.delete(P); }
  for (const [P, L] of holes) { L.sort((a, b) => a.d - b.d); holed.add(P); const rel = world.rel(P.b, S.F, M.camW, t1); P.u.uCrater.value.forEach((v, i) => { const h = L[i]; if (!h) return v.set(0, 0, 0, 0); t2.copy(h.o.centre).applyQuaternion(P.b.q).add(rel).divideScalar(P.b.R); v.set(t2.x, t2.y, t2.z, h.c.R / 1000 / P.b.R); }); }
}

export function update(dt) {
  craters(dt); for (let i = blasts.length - 1; i >= 0; i--) if (!update1(blasts[i], dt, i)) end(blasts.splice(i, 1)[0]); particles(dt); TR.update(dt);
  const B = blasts[blasts.length - 1]; if (B && B.age < 3 && B.b.root === S.F.b.root) { light.position.copy(B.C).addScaledVector(B.U, B.R * .7); light.distance = B.R * 16; light.intensity = B.R ** 1.2 * 5 * Math.exp(-B.age * 2.2) * (.85 + .15 * R()); } else light.intensity = 0;
}
export const field = C.field; export const seen = () => ({ craters: [...C.field.map.values()].reduce((n, L) => n + L.length, 0), shown: [...shown.values()].filter(o => o.group.visible).length, blasts: blasts.length, puffs: puffs?.geometry.instanceCount || 0, trails: TR.seen() });          // for the play tests
