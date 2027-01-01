// impact.js v1.3 - a ship that hits a world at speed: fireball, shock ring, rocks and soil thrown high and a dust cloud you can see from far off.
// The rules and the crater's shape live in crater.js, the hole itself in dig.js. Here is what you see and hear, and what goes to the others.
import * as THREE from 'three';
import * as M from './main.js'; import { S, low } from './main.js'; import * as A from './arena.js'; import * as C from './crater.js'; import * as DG from './dig.js'; import * as DB from './debris.js'; import * as TR from './trail.js'; import * as BM from './boom.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import { latOf, lonOf } from './ephem.js'; import { albedo } from './near.js'; import { tx, mp, body as bodyOf } from './mp.js'; import * as Q1 from './quake.js'; import * as RP from './ripper.js'; import * as PE from './peds.js'; import { wall } from './ripblast.js';
const V = THREE.Vector3, Q = THREE.Quaternion, R = Math.random, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, t1 = new V(), t2 = new V(), t4 = new V(), m4 = new THREE.Matrix4(), qa = new Q();
const CAP = low ? 1200 : 4200;
let hud, world, group, puffs, attr, light, rockGeo, rockMat;
const blasts = [], parts = [];

export function init(h, w) {
  DG.D.smash = rammed; hud = h; world = w; group = new THREE.Group(); w.scene.add(group); group.add(TR.init(w.scene)); BM.init(w.scene);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); attr = {}; for (const k of ['iP', 'iC', 'iK']) { attr[k] = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); attr[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, attr[k]); } g.instanceCount = 0;
  puffs = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iP, iC, iK; varying vec2 u; varying vec4 c; varying vec2 k; void main(){ u = position.xy; c = iC; k = iK.xy; vec4 m = modelViewMatrix*vec4(iP.xyz,1.); m.xy += position.xy*iP.w; gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
vFragDepth = 1. + gl_Position.w - min(gl_Position.w*.5, iP.w*1.4);
#elif defined(USE_REVERSED_DEPTH_BUFFER)
gl_Position.z = min(gl_Position.w, gl_Position.z*gl_Position.w/(gl_Position.w - min(gl_Position.w*.5, iP.w*1.4)));
#endif
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 u; varying vec4 c; varying vec2 k;
float h(vec2 p){ uvec2 q = uvec2(ivec2(p) + 32768)*uvec2(1597334673u, 3812015801u); return float((q.x ^ q.y)*1597334673u)*(1./4294967295.); }          // whole numbers: with sin() two neighbours did not agree on their corner, and big clouds showed squares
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

// one of each thing a crash and a trail draw, for warm.js: the card learns them on the title screen, not in the middle of the first crash
export function spare() {
  const g = new THREE.Group(), rocks = new THREE.InstancedMesh(rockGeo, rockMat, 1); rocks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); g.add(new THREE.Mesh(puffs.geometry, puffs.material), rocks, shockRing(), wall([1, .8, .6]), TR.spare(), BM.spare()); return g;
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
// the ship hit the ground, or slid onto it: sparks, fire and tyre smoke at both wheels
export const touch = (vn, vt) => BM.touch(vn, vt);
// the ship ran into a building at p going vn m/s, wall leaning towards n: part of the building goes
export function smash(p, n, vn) { const q = p.clone().addScaledVector(n, -.0045); DG.blast(q, n.clone().negate(), vn > 30 ? 9 : 2); }
// the ship met the ground at vn m/s, or a building (wall). True when that was a crash, and there is nothing left to land
export function crash(up, vn, wall) {
  if ((!wall && !C.isCrash(vn)) || S.dead || !S.nav || S.nav.type === 'star') return false;
  const b = S.F.b, P = world.planets.get(b), p = S.pos.clone(), high = P ? (p.length() - P.terrain(p)) * 1000 : 0, roof = high > Math.max(8, C.sizeOf(vn) * 2.4), back = S.vel.clone().addScaledVector(up, -S.vel.dot(up)); if (back.lengthSq() < 1e-8) M.fwdOf(S.q, back).addScaledVector(up, -back.dot(up)); back.normalize().negate();
  tx({ t: 'boom', b: b.key, p: p.toArray().map(x => +x.toFixed(6)), v: Math.round(vn), d: roof ? 0 : 1 }); strike(b, p, vn, !roof); DG.crater(p, C.sizeOf(vn), !roof); if (!C.isMega(vn)) for (let i = 0; i < (low ? 2 : 5); i++) DB.burst(p, S.vel.clone().multiplyScalar(250).clampLength(0, 70), { n: 60, size: [.5, 1.1, 1.9, .8, 2.6][i], speed: 26 + i * 11, mix: [[0, 1, 3, 2], [7, 7, 6, 0], [7, 6, 6], [0, 3, 1, 3], [6, 7]][i], glow: i ? 0 : 1, tint: i === 1 || i === 2 || i === 4 ? soil(b, p).map(x => x * 1.6 + .04) : null });          // the server believes a crater only after its crash. On a roof: the building takes it, no hole down in the street
  if (S.god) { S.vel.set(0, 0, 0); M.touchdown(up, 5); return true; }
  const ground = p.clone().setLength(P ? Math.min(P.terrain(p), p.length()) : p.length());
  A.die('', [wall ? 'You flew into a building' : C.isMega(vn) ? 'YOU ARE THE NUKE' : 'You hit the ground', `At ${F.num(Math.round(vn * 3.6))} km/h. ${roof ? 'That damage' : C.isMega(vn) ? `That ${(C.sizeOf(vn) / 500).toFixed(1)} km wide hole` : 'That hole'} is yours, and it stays for everyone to see. A new ship is on its way.`], true);
  const WATCH = S.dead = C.watchOf(vn); S.crash = { mega: C.isMega(vn), T: WATCH, town: (M.city()?.town(p) || 0) > 6, F: b, p: ground, up: up.clone(), side: back, R: C.sizeOf(vn), t: S.time }; return true;
}
// the camera for those seconds, drawing back from the blast. Sets q and at (km, frame axes)
export function view(q, at) {
  const X = S.crash; if (!X) return false; if (!(S.dead > 0) || X.F !== S.F.b) { S.crash = null; return false; }
  let m = X.R / 1000; const t = S.time - X.t, e = 1 - Math.exp(-t * .55), side = t2.copy(X.side).applyAxisAngle(X.up, .5 * t / X.T * 3.2).clone(); m = Math.max(.045, m); at.copy(X.p).addScaledVector(side, m * (X.mega ? 2.3 + e * 1.9 + t * .06 : X.town ? 1.7 + e * 2.6 + t * .12 : 3 + e * 5.2 + t * .22)).addScaledVector(X.up, m * (X.mega ? .8 + e * 1.1 + t * .05 : X.town ? 2.4 + e * 3.6 + t * .14 : 1.5 + e * 3.1 + t * .16));          /* between houses you have to look from higher up to see the hole */ { const P = world.planets.get(X.F); if (P) at.setLength(Math.max(at.length(), M.groundAt(at) + .012)); } M.lookQ(t1.copy(X.p).addScaledVector(X.up, m * (X.mega ? .5 + .75 * sm(t, .5, 4) - .85 * sm(t, 8, 13) : .5 + Math.min(t, 4) * .16)).sub(at).normalize(), X.up, q); at.sub(S.pos); return true;   // the camera is placed from the ship
}
// somebody else's crash. The hole comes from dig.js by itself
export function remote(m) {
  const b = bodyOf(m.b); if (!b || !Array.isArray(m.p)) return; const p = new V(...m.p), o = mp.others.get(m.id), v = +m.v || 300;
  strike(b, p, v, m.d !== 0);
  if (o) { o.dead = performance.now() + (C.watchOf(v) - .5) * 1000; hud.kill(o.name, o.c, 'crashed into', b.name, '#fff', `${F.num(Math.round(v * 3.6))} km/h`); }
  if (S.F.b === b && S.F.rot && p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) < 40) A.blowUp(p, o?.wq ? o.wq.clone().premultiply(b.qInv) : new Q(), new V());
}
// a steered nuke (nuke.js): any size, metres
export function nuke(b, p, size, ground) { if (b.root !== S.F.b.root) return; const mega = size > 150; if (mega) junk(b, p, size); kill(b, p, size * 2.3); blast(b, p, size, ground, false, mega); noise(b, p, size, mega); }
function strike(b, p, vn, ground) {
  if (b.root !== S.F.b.root) return; const size = C.sizeOf(vn), mega = C.isMega(vn); if (mega) junk(b, p, size); kill(b, p, C.killOf(vn)); blast(b, p, size, ground, false, mega); noise(b, p, size, mega);
}
// everything alive or built near a crash, as far as it is this computer's to say: people in the street go flying, monsters, beasts and patrols are gone, and so is what somebody built there. The other players and the drones: the server
function kill(b, p, r) {
  if (b !== S.F.b || !S.F.rot || S.sea) return; const k = r / 1000, up = p.clone().normalize();
  for (const o of [...PE.PE.list]) { const d = o.p.distanceTo(p); if (d > k || o.gone) continue; const f = 1 - d / k; PE.launch(o, t1.copy(o.p).sub(p).normalize().multiplyScalar(18 + 55 * f * R()).addScaledVector(up, 22 + 60 * f * R()).clone(), 99, false, 1); }
  for (const o of [...M.mpx.drones()]) if (!o.person && !o.skull && !o.nest && !o.z && !o.dead && (o.mid || o.p)?.distanceTo(p) < k) try { M.mpx.dhit(o, 12, 1e4); } catch (e) { console.warn('crash', e); }
  M.mpx.blast?.(p, r, 1e5);
}
// what is left of the ship, and of the ground, as big as houses: wheels, struts, plate and rock, seen from kilometres off
function junk(b, p, s) {
  if (b !== S.F.b || !S.F.rot) return; const v = s * .5, c = soil(b, p).map(x => x * 1.6 + .04), z = s / 600; DB.burst(p, null, { n: 34, size: 52 * z, speed: v * .75, mix: [2], glow: 0, long: 2.6 }); DB.burst(p, null, { n: 110, size: 24 * z, speed: v * 1.1, mix: [0, 1], glow: 0, long: 2.4 }); DB.burst(p, null, { n: 120, size: 17 * z, speed: v, mix: [3], glow: 1, long: 3 }); DB.burst(p, null, { n: 160, size: 32 * z, speed: v, mix: [6, 7], glow: 0, tint: c, long: 2.6 });
}
const CONCRETE = [.3, .28, .25];
// a building a ship went through (r: the hole in metres): a burst of fire at the spot, slabs thrown, lumps and grey dust all the way down to the street.
// The camera is right behind the ship, so nothing here may fill the picture: no flash, no glow, no ring. A row of houses gets one bang, not one each
let boomT = 0;
function rammed(b, p, r) {
  if (b.root !== S.F.b.root || S.time < boomT && S.time > boomT - 1) return; boomT = S.time + .3; blast(b, p, r, false, true); noise(b, p, r * 2.5);
  DB.burst(p, null, { n: low ? 16 : 40, size: 1.1, speed: 24, mix: [7, 7, 6], glow: 0, tint: [.5, .46, .4] });
}
function noise(b, p, size, mega) {
  world.rel(b, S.F, M.camW, t1).add(t2.copy(p).applyQuaternion(b.q)); const d = t1.length() * 1000; if (d > 3e5) return;
  if (mega) { const v = clamp(1.3 / (1 + d / 25000), .1, 1); if (d < 40000) RP.flash([1, .94, .82], .9 / (1 + d / 9000), .8); setTimeout(() => { snd.play('crash_nuke', v, .97 + R() * .05); snd.play('boom_deep1', v * .8, .5); S.shake = Math.max(S.shake, 6 / (1 + d / (size * 9))); }, Math.min(2.6, d / 1700) * 1000); return; }
  const late = Math.min(2.4, d / 340) * 1000, v = clamp(1.25 / (1 + d / 1200), .12, 1), far = sm(d, 350, 2200);
  setTimeout(() => { if (far < 1) snd.play('crash_boom', v * (1 - far * .5), .96 + R() * .08); if (far > 0) snd.play('crash_far', v * far * 1.2, .92 + R() * .1); snd.play('boom_deep1', v * .7 * (1 - far * .6), .6); S.shake = Math.max(S.shake, Math.min(3.4, 3.4 / (1 + d / (size * 7)))); }, late);
}

// ------------------------------------------------------------------ the blast
function blast(b, p, size, ground, ram, mega) {
  const P = world.planets.get(b), up = p.clone().normalize(), at = up.clone().multiplyScalar(P ? Math.min(P.terrain(p), p.length()) : p.length()), high = ram ? (p.length() - at.length()) * 1000 : 0, B = { b, at, ...basis(up), R: size, age: 0, soil: ram ? CONCRETE : soil(b, p), g: clamp(b.g || 1, 2, 14), C: new V(), E: new V(), U: new V(), N: new V(), rocks: [], sink: ground ? -size * .26 : 0, mega, deep: C.depthOf(size) };
  blasts.push(B); if (blasts.length > (ram ? 8 : 4)) end(blasts.shift());
  if (b === S.F.b && S.F.rot) { if (ram) BM.boom(p, size * 1.3, { up, quiet: 1, noGlow: 1 }); else { BM.boom(at, size * 2.3, { up, quiet: 1 }); for (let i = 0; i < 3; i++) BM.boom(at.clone().addScaledVector(B.e, (R() - .5) * size * 1.8 / 1000).addScaledVector(B.n, (R() - .5) * size * 1.8 / 1000), size * (.8 + R() * .7), { up, wait: .12 + i * .17 + R() * .1, quiet: 1 }); } }
  const k = (low ? .4 : 1) * (ram ? .4 : 1), s = size, dust = B.soil.map(x => Math.min(.62, x * 1.7 + .03)), dark = B.soil.map(x => x * .65);
  const put = (n, fn) => { for (let i = 0; i < n * k || i < 1; i++) { if (parts.length >= CAP) parts.shift(); parts.push({ B, age: 0, seed: R(), drag: 1, buoy: 0, grav: 0, minA: 0, push: 0, x: 0, y: B.sink * .5, z: 0, vx: 0, vy: 0, vz: 0, floor: B.sink, ...fn(i) }); parts[parts.length - 1].y += high; } };
  const ring = (min, max) => { const a = R() * 6.2832, r = min + R() * (max - min); return [Math.cos(a) * r, Math.sin(a) * r]; };
  if (!ram) put(1, () => ({ kind: 'flash', life: mega ? .45 : .7, s0: s * 1.1, s1: s * 2.6, minA: .12, col: [12, 9, 5] }));
  if (!ram) put(1, () => ({ kind: 'glow', life: mega ? 6 : 11, s0: s * 1.3, s1: s * 2.2, minA: .048, col: mega ? [1.7, .65, .16] : [5.5, 2.1, .5] }));
  put(ram ? 40 : 130, () => { const [vx, vz] = ring(0, s * 2.6); return { kind: 'fire', x: (R() - .5) * s * .5, z: (R() - .5) * s * .5, vx, vz, vy: s * (.4 + R() * R() * 3.6), drag: 2.1, buoy: s * .35, life: (1.3 + R() * 2.4) * (ram ? .45 : 1), s0: s * (.18 + R() * .2) * (ram ? .45 : 1), s1: s * (.5 + R() * .45) * (ram ? .45 : 1), t0: R() * .12 + (ram ? .2 : 0) }; });
  put(230, i => { const stem = i % 3 !== 0, [vx, vz] = ring(0, s * (stem ? .35 : .8)); return { kind: 'dust', wait: R() * 1.6, x: (R() - .5) * s * .6, z: (R() - .5) * s * .6, vx, vz, vy: stem ? s * (.5 + R() * 4.6) : s * (4 + R() * 2.2), drag: .72, buoy: s * .045, push: stem ? 0 : s * (.25 + R() * .4), life: 24 + R() * 34, s0: s * (.2 + R() * .2), s1: s * (stem ? .75 + R() * .9 : 1.3 + R() * 1.1), col: (R() < .4 ? dark : dust), a: ram ? .5 : .78 }; });
  put(210, i => { const a = i / 210 * 6.2832 * 8 + R(), sp = s * (3 + R() * 4.5); return { kind: 'dust', wait: R() * .25, y: s * .06, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: s * R() * .5, drag: 1.45, buoy: s * .03, life: 6 + R() * 13, s0: s * (.12 + R() * .1), s1: s * (.55 + R() * .6), col: dust, a: .62, floor: 0 }; });
  put(110, () => { const [vx, vz] = ring(s * .5, s * 3.2); return { kind: 'spark', vx, vz, vy: s * (1 + R() * 3.5), drag: .5, grav: B.g * 2.4, life: 1.4 + R() * 3, s0: .5 + R() * 1.2, s1: .2, minA: .0012, col: [9, 4.2, 1] }; });
  if (!ram) put(4, i => ({ kind: 'dust', wait: .8 + i * .5, life: 75, y: s * (1.2 + i * 1.6), vy: s * .14, drag: .05, s0: s * 2, s1: s * 5.5, minA: .016 + i * .006, col: dust, a: .6 }));          // what is seen of it from very far off
  if (mega) {                                                // the mushroom: a ball of fire that climbs on a stem and rolls out at the top
    const H = s * 3.3; put(260, () => { const [x, z] = ring(0, s * .5), h = H * (.84 + .3 * R()); return { kind: 'fire', x, z, vx: x * .1, vz: z * .1, vy: h * .42, drag: .42, push: s * (.25 + .5 * R()), life: 7 + R() * 7, s0: s * (.25 + R() * .2), s1: s * (.7 + R() * .5), t0: .17 }; });
    put(320, i => { const [x, z] = ring(s * .1, s * .6), h = H * (.8 + .36 * R()); return { kind: 'dust', wait: .3 + R() * 1.2, x, z, vx: x * .1, vz: z * .1, vy: h * .42, drag: .42, push: s * (.35 + .6 * R()), life: 38 + R() * 32, s0: s * .3, s1: s * (.9 + R() * .8), col: i & 1 ? dust : dark, a: .8 }; });
    put(200, () => { const [x, z] = ring(0, s * .3); return { kind: 'dust', wait: R() * 2.4, x, z, vx: 0, vz: 0, vy: H * R() * .4, drag: .42, life: 34 + R() * 26, s0: s * .22, s1: s * (.45 + R() * .3), col: R() < .5 ? dust : dark, a: .8 }; });
    B.dome = wall([1.5, 1.15, .8]); group.add(B.dome);
  }
  // boulders and clods, thrown high and coming down again
  const n = (low ? 45 : 150) * (ram ? .5 : mega ? 5 : 1) | 0, mesh = new THREE.InstancedMesh(rockGeo, rockMat, n); mesh.frustumCulled = false; mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); for (let i = 0; i < n; i++) {
    const a = R() * 6.2832, el = .55 + R() * .85, v = Math.sqrt((mega ? Math.max(B.g, 6) : B.g) * s) * (1 + R() * R() * 3) * (mega ? 1.7 : 1); B.rocks.push({ x: Math.cos(a) * s * R() * .5, y: B.sink * .5 + high, z: Math.sin(a) * s * R() * .5, vx: Math.cos(a) * Math.cos(el) * v, vz: Math.sin(a) * Math.cos(el) * v, vy: Math.sin(el) * v, size: s * ((ram ? .02 : mega ? .012 : .008) + R() * R() * R() * (mega ? .12 : .075)), ax: new V(R() - .5, R() - .5, R() - .5).normalize(), w: (R() - .5) * 9, spin: R() * 6, rest: false, puff: i < 40 ? 0 : 1e9, hot: mega && i < 40 });
    const tint = .55 + R() * .7; mesh.instanceColor.setXYZ(i, B.soil[0] * tint, B.soil[1] * tint, B.soil[2] * tint);
  }
  B.mesh = mesh; group.add(mesh);
  B.shock = shockRing(); group.add(B.shock); B.ram = ram;
}
function shockRing() {
  const m = new THREE.Mesh(new THREE.RingGeometry(.72, 1, 96, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { a: { value: 1 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying float r; uniform float a; void main(){
#include <logdepthbuf_fragment>
float k = smoothstep(.72,.96,r)*smoothstep(1.,.96,r); gl_FragColor = vec4(vec3(1.6,1.35,1.05)*k*a, 1.); }` })); m.frustumCulled = false; m.renderOrder = 10; return m;
}
function end(B) { if (!B) return; group.remove(B.mesh, B.shock); if (B.dome) { group.remove(B.dome); B.dome.material.dispose(); } B.mesh.dispose(); B.shock.geometry.dispose(); B.shock.material.dispose(); for (let i = parts.length - 1; i >= 0; i--) if (parts[i].B === B) parts.splice(i, 1); }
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
  B.age += dt; if (B.age > 80) return false; const here = B.b.root === S.F.b.root; B.mesh.visible = B.shock.visible = false; if (B.dome) B.dome.visible = false; if (!here) return true;
  relM(B.b, B.at, B.C); B.E.copy(B.e).applyQuaternion(B.b.q); B.U.copy(B.up).applyQuaternion(B.b.q); B.N.copy(B.n).applyQuaternion(B.b.q); B.light = .08 + .95 * clamp(B.U.dot(world.sunDir) + .3, 0, 1) * world.lit;
  const near = B.C.length() < B.R * 900; B.mesh.visible = near; if (near) {
    for (let j = 0; j < B.rocks.length; j++) {
      const r = B.rocks[j]; if (!r.rest) { r.vy -= B.g * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.z += r.vz * dt; r.spin += r.w * dt; const d = Math.hypot(r.x, r.z) / B.R, floor = (B.sink < 0 && d < 1 ? -B.deep * (1 - d * d) * B.R : 0) + r.size * .4; if (r.y < floor && r.vy < 0) { r.y = floor; r.rest = true; } if (!r.rest && (r.puff -= dt) <= 0 && B.age < (B.mega ? 9 : 2.6) && parts.length < CAP) { r.puff = .11 + R() * .06; parts.push(r.hot ? { B, age: 0, seed: R(), kind: 'fire', t0: .12, life: 1.2 + R() * 1.6, x: r.x, y: r.y, z: r.z, vx: r.vx * .2, vy: r.vy * .2, vz: r.vz * .2, drag: 1.2, buoy: 0, grav: 0, minA: 0, push: 0, floor: B.sink, s0: r.size * .9 + 5, s1: r.size * 2 + 14 } : { B, age: 0, seed: R(), kind: 'dust', life: 2.5 + R() * 3, x: r.x, y: r.y, z: r.z, vx: r.vx * .1, vy: r.vy * .1, vz: r.vz * .1, drag: 1.2, buoy: 0, grav: 0, minA: 0, push: 0, floor: B.sink, s0: r.size, s1: r.size * 4.5, col: B.soil, a: .55 }); } }
      t1.copy(B.C).addScaledVector(B.E, r.x).addScaledVector(B.U, r.y).addScaledVector(B.N, r.z); m4.compose(t1, qa.setFromAxisAngle(r.ax, r.spin), t2.setScalar(r.size)); B.mesh.setMatrixAt(j, m4);
    }
    B.mesh.instanceMatrix.needsUpdate = true;
  }
  if (B.mega) mega1(B, dt); else if (B.age < 2.2 && !B.ram) { const r = B.R * (.5 + 9 * (1 - Math.exp(-B.age * 1.5))); B.shock.visible = true; B.shock.position.copy(B.C).addScaledVector(B.U, 1.5 + B.R * .04); B.shock.quaternion.setFromUnitVectors(t1.set(0, 0, 1), B.U); B.shock.scale.setScalar(r); B.shock.material.uniforms.a.value = .5 * (1 - B.age / 2.2) ** 2; }
  return true;
}

// the wave of the big one: a dome and a ring on the ground, kilometres wide. Whoever lives through it is thrown when it comes past, and the ground goes on shaking
function mega1(B) {
  const a = B.age, r = B.R * (.5 + 13 * (1 - Math.exp(-a * .42))), d = B.C.length(); if (a < 7) { const k = (1 - a / 7) ** 2; B.shock.visible = B.dome.visible = true; B.shock.position.copy(B.C).addScaledVector(B.U, 2 + B.R * .04); B.shock.quaternion.setFromUnitVectors(t1.set(0, 0, 1), B.U); B.shock.scale.setScalar(r); B.shock.material.uniforms.a.value = .8 * k; B.dome.position.copy(B.C); B.dome.quaternion.identity(); B.dome.scale.setScalar(r); B.dome.material.uniforms.uA.value = 1.6 * k; B.dome.material.uniforms.uT.value = a; }
  if (a < 14 && d < B.R * 40) S.shake = Math.max(S.shake, 1.7 * Math.exp(-a / 5) / (1 + d / (B.R * 12)));
  if (B.past || r < d) return; B.past = 1; if (B.b !== S.F.b || !S.F.rot || S.dead || S.sea || S.under > 5 || d > B.R * 12) return; const k = 1 - d / (B.R * 13), m = S.man, walk = S.mode === 'WALK', at = walk ? m.pos : S.pos, up = at.clone().normalize(), out = at.clone().sub(B.at); out.addScaledVector(up, -out.dot(up)).normalize();
  S.shake = Math.max(S.shake, 4 * k); snd.play('rip_wave', .8 * k + .1); if (walk && !S.car && !S.stand) Q1.push(m, out.multiplyScalar(1100 * k).addScaledVector(up, 260 + 420 * k), B.b.g || 1); else if (S.mode === 'FLY') S.kick?.addScaledVector(out, .25 * k);
}
export function update(dt) {
  for (let i = blasts.length - 1; i >= 0; i--) if (!update1(blasts[i], dt, i)) end(blasts.splice(i, 1)[0]); particles(dt); TR.update(dt);
  const B = blasts.findLast(x => !x.ram); if (B && B.age < (B.mega ? 9 : 3) && B.b.root === S.F.b.root) { light.position.copy(B.C).addScaledVector(B.U, B.R * .7); light.distance = B.R * 16; light.intensity = B.R ** 1.2 * 5 * Math.exp(-B.age * (B.mega ? .7 : 2.2)) * (.85 + .15 * R()); } else light.intensity = 0;
}
export const seen = () => ({ blasts: blasts.length, puffs: puffs?.geometry.instanceCount || 0, trails: TR.seen() });          // for the play tests
