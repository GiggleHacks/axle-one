// boom.js v1.0 - explosions (twelve kinds, picked at random), and the smoke, fire and sparks of the BFG and of the ship meeting the ground. The pictures: tools/make_booms.py.
// boom(p, size) is all it takes: p km in the frame's own axes, size how wide the fireball is in metres.
import * as THREE from 'three';
import * as M from './main.js'; import { S, low } from './main.js'; import { K, DIM } from './ship.js'; import * as snd from './audio.js'; import { FXH } from './gunfx.js';
const V = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qi = new THREE.Quaternion(), rnd = a => (R() - .5) * 2 * a, pick = L => L[Math.floor(R() * L.length)];
const COLS = 24, ROWS = 21, PUFF = 18, FLAME = 19, GLOW = 20, H = DIM.H * K;          // H: metres from the middle of the ship to a wheel
// the twelve, in the order of the picture
export const KINDS = ['fireball', 'mushroom', 'ground', 'starburst', 'double', 'flash', 'oily', 'plasma', 'green', 'cluster', 'ring', 'pillar'];
const STANDS = new Set([1, 2, 11]);                       // these rise from the ground, and only happen on it
const POOL = { fire: [0, 1, 2, 3, 4, 5, 6, 9, 10, 11], fuel: [0, 4, 6, 10, 11], small: [0, 3, 4, 5, 9], plasma: [7], green: [8] };
let mesh = null, attr, N = 0, last = -1, lastSnd = 0, ready = false, prev = '', hitT = -9, skidN = [0, 0, 0, 0]; const L = [], order = [], seenK = new Set();
export function init(scene) {
  Object.assign(FXH, { boom, green: bfg, update });
  if (mesh) return; N = low ? 800 : 1900;
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  attr = {}; for (const k of ['iP', 'iS', 'iU', 'iC']) { attr[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); attr[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, attr[k]); } g.instanceCount = 0;
  const map = new THREE.TextureLoader().load('tex/booms.webp?v=1'); map.colorSpace = THREE.SRGBColorSpace; map.flipY = false; map.anisotropy = 1;
  const m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, l: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iP, iS, iU, iC; varying vec2 u0, u1; varying vec4 c; varying vec2 k; void main(){ c = iC; k = iS.zw; vec2 q = position.xy*iS.xy, r = vec2(cos(iP.w),sin(iP.w)), t = vec2(position.x*.5+.5,.5-position.y*.5); t = (t*.992+.004)/vec2(${COLS}.,${ROWS}.); u0 = iU.xy+t; u1 = iU.zw+t;
vec4 m = modelViewMatrix*vec4(iP.xyz,1.); m.xy += vec2(q.x*r.x-q.y*r.y,q.x*r.y+q.y*r.x); gl_Position = projectionMatrix*m; float pull = min(gl_Position.w*.5, 1.3*max(abs(iS.x),abs(iS.y)));
#include <logdepthbuf_vertex>
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
vFragDepth = 1.+gl_Position.w-pull;
#elif defined(USE_REVERSED_DEPTH_BUFFER)
gl_Position.z = min(gl_Position.w,gl_Position.z*gl_Position.w/(gl_Position.w-pull));
#endif
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map; uniform float l; varying vec2 u0, u1; varying vec4 c; varying vec2 k; void main(){
#include <logdepthbuf_fragment>
vec4 a = texture2D(map,u0), b = texture2D(map,u1); float al = mix(a.a,b.a,c.a); vec3 col = mix(a.rgb*a.a,b.rgb*b.a,c.a)/max(al,.001); float A = al*k.x; if(A<.004) discard; col *= c.rgb;
if(k.y>2.5) gl_FragColor = vec4(col*2.3*A, A*.45);                                   // flame
else if(k.y>1.5) gl_FragColor = vec4(col*A, 0.);                                     // pure light
else if(k.y>.5){ float hi = max(col.r,max(col.g,col.b)), lo = min(col.r,min(col.g,col.b)); float hot = max(smoothstep(.12,.55,hi)*smoothstep(.06,.3,hi-lo), smoothstep(.62,.92,lo)); gl_FragColor = vec4(col*mix(max(l,.3)*1.1, 2.4, hot)*A, A*(1.-hot*.12)); }          // fire and smoke in one: the fire shines by itself
else gl_FragColor = vec4(col*l*A, A); }` });                                         // smoke and dust, lit by the world
  mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 12; mesh.visible = false; scene.add(mesh);
}
export const spare = () => new THREE.Mesh(mesh.geometry, mesh.material);          // for warm.js
// o: kind sheet | puff | flame | spark | glow, p km, v m/s, s0 to s1 half size in metres, a how thick, life and wait in seconds, grav times the world's, drag, rise m/s², floor radius km to bounce on
function add(o) { if (!mesh) return; if (L.length >= N) L.shift(); o.age = 0; o.F = S.F.b; o.wait ||= 0; o.rot ??= 0; o.spin ||= 0; o.s1 ??= o.s0; o.a ??= 1; o.col ||= WHITE; o.drag ||= 0; o.rise ||= 0; o.grav ||= 0; o.n = R() * 24 | 0; L.push(o); return o; }
const WHITE = [1, 1, 1], lerp3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const soil = () => { const al = M.near?.al || [.4, .38, .35]; return al.map(x => clamp(x * 1.5 + .06, .08, 1.1)); };
const tangent = (up, a, o = new V()) => { o.set(0, 1, 0).cross(up); if (o.lengthSq() < 1e-6) o.set(1, 0, 0).cross(up); o.normalize(); t4.crossVectors(up, o); return o.multiplyScalar(Math.cos(a)).addScaledVector(t4, Math.sin(a)); };
const around = (up, lift = 0) => { const v = new V(rnd(1), rnd(1), rnd(1)).normalize(); if (lift && v.dot(up) < 0) v.addScaledVector(up, -2 * v.dot(up)); return v; };
const solid = () => S.F.rot && S.F.b && (S.F.b.type === 'planet' || S.F.b.type === 'moon');
const height = p => solid() ? (p.length() - M.groundAt(p)) * 1000 : 1e9;          // metres above the ground

// ------------------------------------------------------------------ an explosion
function choose(kind, size, onGround) {
  const L2 = (kind === 'fire' && size < 4.5 ? POOL.small : POOL[kind] || POOL.fire).filter(i => i !== last && (onGround || !STANDS.has(i))); return last = L2.length ? pick(L2) : POOL[kind]?.[0] ?? 0;
}
export function boom(p, size = 6, o = {}) {
  if (!mesh) return; const up = (o.up ? t1.copy(o.up) : t1.copy(p)).normalize().clone(), h = height(p), near = h < size * .6 && h > -size, kind = o.kind || 'fire', v = o.v ?? choose(kind, size, near), hs = size * .76, c = p.clone(), wait = o.wait || 0, energy = v === 7 || v === 8, lo = low ? .45 : 1;
  if (near) c.addScaledVector(up, (STANDS.has(v) ? hs * .55 - h : Math.max(0, hs * .34 - h)) / 1000); seenK.add(KINDS[v]);
  add({ kind: 'sheet', v, p: c, s0: hs * .82, s1: hs * 1.08, life: clamp(.95 + .5 * Math.log2(1 + size / 4), 1, 3.6), wait, stands: STANDS.has(v) ? up : null, rot: STANDS.has(v) ? 0 : rnd(.35), flip: R() < .5 ? -1 : 1, drag: .8, v0: up.clone().multiplyScalar(near ? 0 : size * .05) });
  const tint = v === 7 ? [.35, .65, 1.6] : v === 8 ? [.4, 1.5, .25] : [1.7, .85, .3];
  if (!o.noGlow) add({ kind: 'glow', p: c.clone(), s0: hs * 1.3, s1: hs * 2.6, life: .28, wait, a: .9, col: tint });
  const floor = near ? (p.length() * 1000 - h) / 1000 : 0, sp = 5 + size * 1.1;
  for (let i = 0, n = Math.round(clamp(size * 1.8, 6, 46) * lo); i < n; i++) add({ kind: 'spark', p: p.clone().addScaledVector(up, .0002), v: around(up, near).multiplyScalar(sp * (.35 + R() * 1.1)), s0: .025 + R() * .045 * Math.min(2.4, Math.sqrt(size / 3)), life: .35 + R() * R() * 1.4, wait, grav: energy ? .15 : .8, drag: .9, floor, col: energy ? tint.map(x => x * 2) : [3.4, 1.3 + R() * 1.1, .25] });
  const dark = energy ? [.3, .34, .36] : [.2, .185, .17];          // what hangs in the air after it
  for (let i = 0, n = Math.round(clamp(2 + size / 3, 3, 12) * lo); i < n; i++) add({ kind: 'puff', p: c.clone().addScaledVector(t2.set(rnd(1), rnd(1), rnd(1)), size * .22 / 1000), v: around(up, 1).multiplyScalar(size * .14 * R()), s0: size * (.13 + R() * .1), s1: size * (.3 + R() * .22), a: .3 + R() * .2, life: 2.2 + R() * 2.4 + size * .06, wait: wait + .25 + R() * .5, drag: .7, rise: .5 + R() * .8, col: dark.map(x => x * (.8 + R() * .8)), spin: rnd(.25) });
  if (near && solid() && !o.noDust) { const dust = soil(); for (let i = 0, n = Math.round(clamp(5 + size / 2.5, 6, 18) * lo); i < n; i++) { const d = tangent(up, i / n * 6.283 + R() * .4); add({ kind: 'puff', p: p.clone().addScaledVector(d, size * .12 / 1000).addScaledVector(up, (size * .05 - h) / 1000), v: d.multiplyScalar(size * (.5 + R() * .7)), s0: size * .08, s1: size * (.2 + R() * .14), a: .42, life: 1.8 + R() * 2.2, wait, drag: 2.4, rise: .35, col: dust, spin: rnd(.4) }); } }
  if (!o.quiet && S.time - lastSnd > .09) { lastSnd = S.time; const big = size >= 10; snd.at(big ? ['explo_big1', 'explo_big2'] : ['explo_small1', 'explo_small2'], p, { v: big ? .8 : .6, ref: big ? 70 : 40, gap: .09 }); }
}
// the BFG ball lands: green fire, and a great deal of smoke that rolls out over the ground, boils up and hangs there
export function bfg(p, up0) {
  if (!mesh) return; const up = (up0 || p).clone().normalize(), h = height(p), ground = h < 9, lo = low ? .45 : 1, base = p.clone().addScaledVector(up, ground ? -(h - .3) / 1000 : 0), dust = soil(), pale = lerp3(dust, [.6, .9, .55], .55), grey = lerp3(dust, [.36, .37, .35], .6);
  boom(p, 17, { up, v: 8, noDust: 1, quiet: 1 }); boom(p, 9, { up, kind: 'fire', wait: .14, quiet: 1, noGlow: 1, noDust: 1 });
  if (ground) for (let i = 0, n = Math.round(46 * lo); i < n; i++) { const d = tangent(up, i / n * 6.283 + rnd(.2)); add({ kind: 'puff', p: base.clone().addScaledVector(d, (1 + R() * 2.5) / 1000).addScaledVector(up, R() * .9 / 1000), v: d.multiplyScalar(6 + R() * 24), s0: 1.1 + R(), s1: 3.6 + R() * 3, a: .55 + R() * .25, life: 7 + R() * 6, wait: R() * .25, drag: 2.1, rise: .12 + R() * .2, col: pale, col1: grey, spin: rnd(.22) }); }
  for (let i = 0, n = Math.round((ground ? 40 : 24) * lo); i < n; i++) add({ kind: 'puff', p: base.clone().addScaledVector(tangent(up, R() * 6.283), R() * 2.6 / 1000).addScaledVector(up, R() * 1.5 / 1000), v: around(up, 1).multiplyScalar(1 + R() * 2.5).addScaledVector(up, 2 + R() * 9), s0: 1 + R() * 1.2, s1: 3 + R() * 3.4, a: .6 + R() * .25, life: 7 + R() * 7, wait: .1 + R() * 2.2, drag: .85, rise: .35 + R() * .45, col: lerp3(pale, [.14, .15, .13], .6), col1: grey, spin: rnd(.25) });
  if (ground) for (let i = 0, n = Math.round(16 * lo); i < n; i++) add({ kind: 'puff', p: base.clone().addScaledVector(tangent(up, R() * 6.283), (2 + R() * 9) / 1000).addScaledVector(up, (.4 + R() * 1.6) / 1000), v: around(up, 1).multiplyScalar(R() * 1.6), s0: 2.4 + R() * 1.6, s1: 6 + R() * 3, a: .32 + R() * .16, life: 14 + R() * 8, wait: .6 + R() * 2.4, drag: .5, rise: .08, col: grey, spin: rnd(.12) });
  const floor = ground ? base.length() - .0002 : 0; for (let i = 0, n = Math.round(60 * lo); i < n; i++) add({ kind: 'spark', p: p.clone(), v: around(up, ground).multiplyScalar(8 + R() * 26), s0: .05 + R() * .08, life: .6 + R() * 1.6, grav: .7, drag: .8, floor, col: [1.1, 3.6, .5] });
  if (ground) for (let i = 0, n = Math.round(12 * lo); i < n; i++) flame(base.clone().addScaledVector(tangent(up, R() * 6.283), (1 + R() * 7) / 1000), up, .35 + R() * .8, 1.6 + R() * 3, R() * .5, [.55, 1.9, .4]);
}
// one tongue of fire standing at p
function flame(p, up, hs, life, wait = 0, col = WHITE, v = null) { return add({ kind: 'flame', p: p.clone().addScaledVector(up, hs * .7 / 1000), v: v || new V(), s0: hs, s1: hs * .55, life, wait, stands: up, col, drag: 1.4 }); }

// ------------------------------------------------------------------ the ship and the ground
const wheel = (s, up, side) => S.pos.clone().addScaledVector(side, s * H / 1000).addScaledVector(up, -(K - .12) / 1000);
function axle() { const up = S.pos.clone().normalize(), f = M.fwdOf(S.vis, t2).clone(); f.addScaledVector(up, -f.dot(up)).normalize(); return { up, side: new V().crossVectors(f, up).normalize(), f }; }
const speed = () => (S.mode === 'LANDED' ? t3.copy(S.vt) : t3.copy(S.vel).multiplyScalar(1000));          // m/s
const sparks = (at, n, vel, up, side, k, floor) => { for (let i = 0; i < n; i++) add({ kind: 'spark', p: at.clone(), v: vel.clone().multiplyScalar(.45 + R() * .55).addScaledVector(side, rnd(3 + k * 7)).addScaledVector(up, .6 + R() * R() * (3 + k * 8)).add(t2.set(rnd(2), rnd(2), rnd(2))), s0: .018 + R() * .028, life: .25 + R() * R() * 1.3, grav: .9, drag: .7, floor, col: [3.6, 1.5 + R() * 1.4, .3 + R() * .4] }); };
const tyre = (at, up, vel, k, wait = 0) => add({ kind: 'puff', p: at.clone().addScaledVector(t2.set(rnd(1), R(), rnd(1)), .0004), v: vel.clone().multiplyScalar(.12 + R() * .22).addScaledVector(up, .5 + R() * 1.8).add(t4.set(rnd(1.6), rnd(1.6), rnd(1.6))), s0: .35 + R() * .3, s1: 1.4 + R() * 1.6 + k * 1.3, a: .34 + R() * .22, life: 1.8 + R() * 2.2 + k, wait, drag: 1.3, rise: .55, col: lerp3([1, .98, .95], soil(), R() * .55), col1: soil(), spin: rnd(.7) });
// the ship hits or rolls onto the ground. vn: how hard, vt: how fast along it, m/s
export function touch(vn, vt, least = 0) {
  if (!mesh || S.bust || !solid()) return; const k = Math.max(least, clamp(vn / 22 + vt / 90, 0, 2)); if (k < .2 || S.time - hitT < .22 || height(S.pos) > 6) return; hitT = S.time;
  const lo = low ? .45 : 1, { up, side } = axle(), vel = speed().clone(); vel.addScaledVector(up, -vel.dot(up)); if (vel.length() > 80) vel.setLength(80);
  for (const s of [-1, 1]) {
    const at = wheel(s, up, side), floor = at.length() - .0001;
    sparks(at, Math.round((14 + k * 34) * lo), vel, up, side, k, floor);
    for (let i = 0, n = Math.round((6 + k * 9) * lo); i < n; i++) tyre(at, up, t1.copy(vel).addScaledVector(side, rnd(4 + k * 5)), k, R() * .2);
    for (let i = 0, n = Math.round(clamp(k * 3.4, 1, 6) * lo); i < n; i++) flame(at.clone().addScaledVector(side, rnd(.0005)).addScaledVector(t2.copy(vel).normalize(), rnd(.0012)), up, .28 + R() * .35 + k * .25, .5 + R() * .7 + k * .5, R() * .12, WHITE, vel.clone().multiplyScalar(.18 * R()));
    add({ kind: 'glow', p: at.clone().addScaledVector(up, .0003), s0: .8 + k, s1: 1.8 + k * 2, life: .22, a: .7, col: [1.8, .9, .3] });
  }
  if (k > .8) { const dust = soil(), mid = S.pos.clone().addScaledVector(up, -(K - .5) / 1000); for (let i = 0, n = Math.round(14 * k * lo); i < n; i++) { const d = tangent(up, R() * 6.283); add({ kind: 'puff', p: mid.clone().addScaledVector(d, .002), v: d.multiplyScalar(4 + R() * 9 * k).addScaledVector(vel, .15), s0: .8, s1: 2.6 + R() * 2.4, a: .4, life: 2.5 + R() * 2.5, drag: 1.8, rise: .3, col: dust, spin: rnd(.3) }); } }
  if (k > 1.35) boom(S.pos.clone().addScaledVector(up, -(K - .2) / 1000), 5 + k * 2, { up, v: 2, quiet: 1 });
}
// every frame: sparks, smoke and a trail of fire from tyres that slide or spin, and a glowing line where they were
function drive(dt) {
  if (S.mode === 'LANDED' && prev === 'FLY') touch(3, speed().length(), .5); prev = S.mode;
  if (S.mode !== 'LANDED' || S.bust || !solid() || S.h > .4) return; const k = Math.max(0, S.skid), v = speed().length(); if (k < .1 && v < 45) return;
  const lo = low ? .45 : 1, { up, side, f } = axle(), vel = speed().clone(), slide = vel.lengthSq() > 4 ? vel : f.clone().multiplyScalar(-14 * Math.sign(S.wr || 1)), hard = Math.min(1.4, k + Math.max(0, v - 45) / 120);
  const due = (i, rate) => { skidN[i] += dt * rate * lo; const n = skidN[i] | 0; skidN[i] -= n; return Math.min(n, 12); };
  const nS = due(0, 60 * hard), nT = due(1, k > .1 ? 24 * k : 0), nF = due(2, k > .3 ? 18 * (k - .2) : v > 80 ? 5 : 0), nG = due(3, k > .15 ? 28 : 0);
  if (!(nS || nT || nF || nG)) return;
  for (const s of [-1, 1]) {
    const at = wheel(s, up, side), floor = at.length() - .0001, back = t1.copy(vel).multiplyScalar(.012 * R()).clone();          // somewhere along what the wheel covered this frame
    at.addScaledVector(back, -.001);
    sparks(at, nS, slide, up, side, hard * .6, floor);
    for (let i = 0; i < nT; i++) tyre(at, up, slide, k);
    for (let i = 0; i < nF; i++) flame(at.clone().addScaledVector(side, rnd(.0003)).addScaledVector(vel, -dt * R() / 1000), up, .2 + R() * .4 * (.5 + k), .35 + R() * .9, 0, WHITE, vel.clone().multiplyScalar(.06));
    for (let i = 0; i < nG; i++) add({ kind: 'glow', p: at.clone().addScaledVector(vel, -dt * R() / 1000).addScaledVector(up, .00008), s0: .34, s1: .2, life: .6 + R() * 1.1, a: .5 * Math.min(1, k * 1.6), col: [2.6, .75, .1] });
  }
}

// ------------------------------------------------------------------ each frame (from the gun's sprites, which know the camera and the light)
export function update(dt, cx) {
  if (!mesh) return; if (!ready && S.mode !== 'TITLE') { ready = true; snd.preload(['explo_small1', 'explo_small2', 'explo_big1', 'explo_big2']); }
  drive(dt); mesh.material.uniforms.l.value = cx.light; qi.copy(M.cam.quaternion).invert();
  const G = S.F.rot ? Math.min(25, cx.g) : 0; order.length = 0; let w = 0;
  for (let i = 0; i < L.length; i++) {
    const o = L[i]; if (o.F !== S.F.b) continue; if (o.wait > 0) { o.wait -= dt; L[w++] = o; continue; } o.age += dt; if (o.age >= o.life) continue; L[w++] = o;
    if (o.v0) o.p.addScaledVector(o.v0, dt / 1000);
    if (o.v && o.kind !== 'sheet') { const up = t1.copy(o.p).normalize(); o.p.addScaledVector(o.v, dt / 1000); if (o.drag) o.v.multiplyScalar(Math.exp(-dt * o.drag)); o.v.addScaledVector(up, (o.rise - o.grav * G) * dt); if (o.floor && o.p.length() < o.floor) { o.p.setLength(o.floor); const vn = o.v.dot(up); if (vn < 0) o.v.addScaledVector(up, -vn * 1.45).multiplyScalar(.62); } }
    cx.toCam(o.p, o.at ||= new V()); o.d = o.at.lengthSq(); order.push(o);
  }
  L.length = w; order.sort((a, b) => b.d - a.d);
  const P = attr.iP.array, Z = attr.iS.array, U = attr.iU.array, C = attr.iC.array; let n = 0;
  for (const o of order) {
    const t = o.age / o.life, d = Math.sqrt(o.d); let cu = 0, cv = 0, cu2, cv2, blend = 0, hw, hh, a = o.a, mode = 0, rot = o.rot, col = o.col;
    hw = hh = o.s0 + (o.s1 - o.s0) * (o.kind === 'sheet' ? Math.min(1, t * 3) : 1 - (1 - t) * (1 - t));
    if (o.kind === 'sheet') { const f = 35 * t ** .85, f0 = f | 0, f1 = Math.min(35, f0 + 1), bx = (o.v % 4) * 6, by = (o.v / 4 | 0) * 6; cu = bx + f0 % 6; cv = by + (f0 / 6 | 0); cu2 = bx + f1 % 6; cv2 = by + (f1 / 6 | 0); blend = f - f0; mode = 1; hw *= o.flip; a *= Math.min(1, (1 - t) * 5); }
    else if (o.kind === 'puff') { cu = o.n; cv = PUFF; if (o.col1) col = lerp3(o.col, o.col1, Math.min(1, t * 2.2)); a *= Math.min(1, o.age * 8) * (t < .45 ? 1 : (1 - t) / .55); rot = o.n + o.spin * o.age; }
    else if (o.kind === 'flame') { const f = o.age * 22 + o.n; cu = (f | 0) % 24; cv = FLAME; cu2 = (cu + 1) % 24; cv2 = FLAME; blend = f - (f | 0); mode = 3; a *= Math.min(1, o.age * 14) * Math.min(1, (1 - t) * 2.4); }
    else if (o.kind === 'glow') { cu = 0; cv = GLOW; mode = 2; a *= (1 - t) * (1 - t); }
    else { cu = 2; cv = GLOW; mode = 2; a *= 1 - t * t * t; const v = M.toW(o.v, t2).applyQuaternion(qi), sp = Math.hypot(v.x, v.y); rot = Math.atan2(v.y, v.x); hh = o.s0 * 1.25; hw = hh + Math.min(o.s0 * 14, sp * .014); const far = d * .0016; if (hh < far) { a *= Math.max(.25, hh / far); hw *= far / hh; hh = far; } }          // a far spark still shows as a point
    if (o.stands) { const u = M.toW(o.stands, t2).applyQuaternion(qi); if (u.x * u.x + u.y * u.y > .04) rot = Math.atan2(u.y, u.x) - Math.PI / 2; }
    if (o.kind !== 'spark' && d < Math.abs(hh) * 1.2) a *= clamp(d / (Math.abs(hh) * 1.2) - .1, .1, 1);          // right in your face: thin, so you can still see
    if (a <= .004 || n >= N) continue; const i = n++ * 4;
    P[i] = o.at.x; P[i + 1] = o.at.y; P[i + 2] = o.at.z; P[i + 3] = rot; Z[i] = hw; Z[i + 1] = hh; Z[i + 2] = a; Z[i + 3] = mode;
    U[i] = cu / COLS; U[i + 1] = cv / ROWS; U[i + 2] = (cu2 ?? cu) / COLS; U[i + 3] = (cv2 ?? cv) / ROWS; C[i] = col[0]; C[i + 1] = col[1]; C[i + 2] = col[2]; C[i + 3] = blend;
  }
  mesh.geometry.instanceCount = n; mesh.visible = n > 0; if (n) for (const k in attr) { attr[k].clearUpdateRanges(); attr[k].addUpdateRange(0, n * 4); attr[k].needsUpdate = true; }
}
export const seen = () => { const c = {}; for (const o of L) c[o.kind] = (c[o.kind] || 0) + 1; return { n: L.length, ...c, kinds: [...seenK] }; };          // for the play tests
