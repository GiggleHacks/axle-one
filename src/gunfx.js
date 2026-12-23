// gunfx.js v1.1 - Brutal Doom's effect pictures in the world: rockets, plasma, the BFG, smoke, explosions, shell casings, bullet hits, plus the solid guns people hold.
import * as THREE from 'three';
import { FX, FXS, SIDE as S1 } from './gundata.js'; import { SIDE2 } from './gundata2.js'; import { SIDE3 } from './gundata3.js'; import * as snd from './audio.js';
const V = THREE.Vector3, U = 1 / 32, TIC = 1 / 35, t1 = new V(), t2 = new V(), t3 = new V(), R = Math.random;   // U: one Doom unit in metres
const seq = (s, f) => [...f].map(c => s + c), rnd = a => (R() - .5) * 2 * a;
const F = { smk: seq('SMK3', 'BCDEFGHIJKKLLMM'), smo: seq('SMOK', 'ABCDEFGHIJKLMNOPQ'), exp: seq('EXPL', 'AABCDEFGHHH'), fir: seq('FIR5', 'ABCDEFGHIJKLMNOP'), spk: seq('SPKS', 'ABCDEFGHI'), shw: seq('SHWK', 'ACEGIKMOQ'), p7: seq('FX57', 'ABCDEFGHIJ'), p8: seq('FX58', 'ABCDEFGHIJ'), shell: seq('C4S2', 'ABCDEFGH'), brass: seq('C4S3', 'FGHABCDE'), bfg: seq('BFGB', 'ABCDEFG') };
const dir = (o = t3) => o.set(R() - .5, R() - .5, R() - .5).normalize();
export class Sprites {
  constructor(scene, low, tex = 'tex/gunfx.png?v=1.5.0', tab = null, size = null) {   // tab, size: another picture sheet; o.c tints it
    this.low = low; this.tab = tab || FX; this.size = size || FXS; this.N = low ? 420 : 1000; this.L = []; this.now = []; const g = this.g = new THREE.InstancedBufferGeometry(), N = this.N; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = {}; for (const k of ['iP', 'iS', 'iU', 'iC']) { const a = this.a[k] = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
    const map = new THREE.TextureLoader().load(tex); map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.minFilter = THREE.LinearFilter; map.generateMipmaps = false; map.flipY = false;
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: map }, l: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iP, iS, iU, iC; varying vec2 u; varying vec2 k; varying vec3 cc; void main(){ cc = iC.rgb; vec2 c = position.xy*iS.xy, r = vec2(cos(iP.w),sin(iP.w)); u = iU.xy+iU.zw*vec2(position.x*.5+.5,.5-position.y*.5); k = iS.zw; vec4 m = modelViewMatrix*vec4(iP.xyz,1.); m.xy += vec2(c.x*r.x-c.y*r.y,c.x*r.y+c.y*r.x); gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
vFragDepth = 1.+gl_Position.w-min(gl_Position.w*.5,2.5*max(abs(iS.x),abs(iS.y)));
#elif defined(USE_REVERSED_DEPTH_BUFFER)
gl_Position.z = min(gl_Position.w,gl_Position.z*gl_Position.w/(gl_Position.w-min(gl_Position.w*.5,2.5*max(abs(iS.x),abs(iS.y)))));
#endif
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map; uniform float l; varying vec2 u; varying vec2 k; varying vec3 cc; void main(){
#include <logdepthbuf_fragment>
vec4 t = texture2D(map,u); t.rgb *= cc; float a = t.a*k.x; if(a<.004) discard; gl_FragColor = k.y>1.5 ? vec4(t.rgb*a*1.5,0.) : k.y>.5 ? vec4(t.rgb*a*1.5,a) : vec4(t.rgb*a*l,a); }` })); this.m.frustumCulled = false; this.m.renderOrder = 11; scene.add(this.m);
  }
  // f frames, t tics a frame, p place (km, body axes), v speed (m/s, body axes), s Doom scale, a alpha, k alpha lost per tic, m 0 lit by the world / 1 glowing / 2 added light, w wait in tics, g gravity, life in tics
  add(o) { const f = o.f; if (this.L.length > this.N * .92) this.L.shift(); this.L.push({ t: 1, s: 1, a: 1, k: 0, m: 0, w: 0, g: 0, r: 0, sx: 1, age: 0, ...o, p: o.p.clone(), v: o.v ? o.v.clone() : null, end: o.life || f.length * (o.t || 1) }); }
  put(f, p, s, a, m, r = 0, sx = 1, sy = 1) { this.now.push([f, p.x, p.y, p.z, s, a, m, r, sx, sy]); }           // only for this frame, p in metres from the camera
  smoke(p, n = 1, s = .7, a = .4, t = 1, v = 1.1) { for (let i = 0; i < n; i++) this.add({ f: F.smo, t, p, v: dir().multiplyScalar(v), s, a, sx: R() < .5 ? -1 : 1 }); }
  trail(p) { this.add({ f: F.smk, t: 2, p, v: dir().multiplyScalar(1.1), s: .2, a: .7, w: 1 }); if (!this.low) this.add({ f: F.smk, t: 2, p, v: dir().multiplyScalar(1.1), s: .2, a: .7, w: 2 }); }
  fume(p, s = 1, a = .5, v = 1.6) { this.add({ f: F.smo, t: 4, p, v: dir().multiplyScalar(v), s, a, sx: R() < .5 ? -1 : 1 }); }           // the smoke a hurt ship drags behind it
  flame(p, s = .8) { this.add({ f: F.exp, t: 2, p, v: dir().multiplyScalar(1.2), s, m: 1, sx: R() < .5 ? -1 : 1 }); }
  wisp(p) { this.add({ f: F.smk, t: 1, p, v: dir().multiplyScalar(1.1), s: .3, a: .3, w: 2 }); }
  puff(p, up) { this.smoke(p, 1); this.add({ f: ['LENYA'], t: 2, p, s: .15, a: .4, m: 2 }); this.add({ f: R() < .5 ? F.p7 : F.p8, p, s: .6, m: 2 }); if (R() < .35) this.smoke(p, 1); }
  boom(p, up, z = 1) {                                      // z: how many times bigger than a rocket blast
    const e = t1.set(0, 1, 0).cross(up).normalize().clone(), n = up.clone().cross(e), lo = this.low, q = Math.sqrt(z), T = Math.round(q); for (const [a, b] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]]) this.add({ f: ['FLARB'], life: 6 * T, p: t2.copy(p).addScaledVector(e, a * 36 * z * U / 1000).addScaledVector(n, b * 36 * z * U / 1000), s: 2 * z, sy: .75, a: .4, k: .07 / T, m: 2 });
    for (let i = 0; i < (lo ? 5 : 10) * T; i++) this.add({ f: F.spk, t: T, p, v: dir().multiplyScalar(1.1 * z), s: [.6, .7, .5, .8][i & 3] * z, r: R() * 6.28, m: 2 });
    for (let i = 0; i < 4 * T; i++) { const v = dir().multiplyScalar(4.4 * z); if (v.dot(up) < 0) v.addScaledVector(up, -1.6 * v.dot(up)); this.add({ f: F.exp, t: T, p, v, s: 1.3 * z, m: 1, w: i > 3 ? R() * 5 : 0, sx: R() < .5 ? -1 : 1 }); for (let j = 0; j < (lo ? 1 : 2); j++) this.add({ f: F.smo, t: 3 * T, p: t2.copy(p).addScaledVector(v, .00006), v: dir().multiplyScalar(1.1 * z).addScaledVector(up, .8 * z), s: (3 + R() * .5) * q, a: .4, w: 2, sx: R() < .5 ? -1 : 1 }); }
    this.add({ f: F.shw, t: T, p, s: 2 * z, a: .12, k: .01 / T, m: 2 }); this.add({ f: F.shw, t: T, p, s: 3 * z, a: .12, k: .01 / T, m: 2, w: 4 });
  }
  green(p, up) {                                             // the BFG ball lands
    const e = t1.set(0, 1, 0).cross(up).normalize().clone(), n = up.clone().cross(e), lo = this.low; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) this.add({ f: ['LEYSG'], life: 30, p: t2.copy(p).addScaledVector(e, a * 50 * U / 1000).addScaledVector(n, b * 50 * U / 1000), s: 1.6, a: .32, k: .011, m: 2 });
    this.add({ f: F.bfg, t: 2, p, s: 2.2, m: 1 }); this.add({ f: F.bfg, t: 2, p, s: 2.9, a: .75, m: 2, w: 8 }); for (const w of [0, 3, 6]) this.add({ f: F.shw, p, s: 3 + w * .5, a: .2, k: .012, m: 2, w }); for (let i = 0; i < (lo ? 30 : 90); i++) { const v = dir().multiplyScalar(i % 4 ? 11 : 22); if (v.dot(up) < 0) v.addScaledVector(up, -1.6 * v.dot(up)); this.add({ f: ['SPKGA'], life: 40, p, v, s: .1, a: 1, k: .024, m: 2, g: .15 }); }
    for (let i = 0; i < (lo ? 3 : 8); i++) this.add({ f: F.smo, t: 4, p, v: dir().multiplyScalar(2.2).addScaledVector(up, 1), s: 3 + R(), a: .3, w: 6 + i });
  }
  zap(p, up) { this.add({ f: F.fir, p, s: .7, a: .9, m: 2, r: R() * 6.28 }); this.add({ f: ['LENBA'], life: 10, p, s: .4, a: .4, k: .03, m: 2 }); for (let i = 0; i < 5; i++) this.add({ f: ['SPKBA'], life: 24, p, v: dir().multiplyScalar(8).addScaledVector(up, 4), s: .035, a: 1, k: .04, m: 2, g: 1 }); for (let i = 0; i < 2; i++) this.add({ f: F.smo, t: 2, p, v: dir().multiplyScalar(1.1), s: 1.2, a: .3, w: 9 * i + 6 }); }
  flash(p, s = 1, v) { this.add({ f: ['PLMZA1'], p, s, m: 1, t: 2, v }); }
  casing(k, p, v) { this.add({ f: F[k], t: k === 'shell' ? 2 : 2, life: 240, p, v, s: k === 'shell' ? .17 : .1, g: 1, solid: 2, sx: 1 }); }
  spark(p, v, n, sp) { for (let i = 0; i < n; i++) this.add({ f: ['SPKOB'], life: 26, p, v: t3.copy(v).add(t2.set(rnd(sp), rnd(sp), rnd(sp))), s: .1, a: .9, k: .036, m: 2, g: .6, w: 1 }); }
  // toCam(p km) -> metres from the camera in world axes
  update(dt, cx) {
    const P = this.a.iP.array, Z = this.a.iS.array, UV = this.a.iU.array, C = this.a.iC.array, T = this.tab, W = this.size, k = dt / TIC; let n = 0; if (this.F !== cx.F) { this.F = cx.F; this.L.length = 0; } this.m.material.uniforms.l.value = cx.light;
    const put = (f, x, y, z, s, a, m, r, sx, sy, c) => { const u = T[f]; if (!u || n >= this.N || a <= 0) return; const i = n++ * 4, w = u[2] * u[4] * s * U / 2, h = u[3] * u[4] * s * U / 2; P[i] = x; P[i + 1] = y; P[i + 2] = z; P[i + 3] = r; Z[i] = w * sx; Z[i + 1] = h * sy; Z[i + 2] = a; Z[i + 3] = m; UV[i] = u[0] / W[0]; UV[i + 1] = u[1] / W[1]; UV[i + 2] = u[2] / W[0]; UV[i + 3] = u[3] / W[1]; C[i] = c ? c[0] : 1; C[i + 1] = c ? c[1] : 1; C[i + 2] = c ? c[2] : 1; };
    this.L = this.L.filter(o => {
      if (o.w > 0) { o.w -= k; return true; } o.age += k; if (o.age >= o.end) return false; o.a -= o.k * k; if (o.a <= 0) return false; let f = o.f[Math.floor(o.age / o.t) % o.f.length];
      if (o.v && !o.rest) { o.p.addScaledVector(o.v, dt / 1000); if (o.g) { const up = t1.copy(o.p).normalize(), v = o.v; v.addScaledVector(up, -Math.min(25, cx.g) * o.g * dt); if (o.solid && v.dot(up) < 0) { const r = cx.ground(o.p); if (o.p.length() < r + .00004) { if (o.land) { o.land(o.p); return false; } o.p.setLength(r + .00004); const vn = v.dot(up); if (o.hit || vn > -.7) o.rest = 1; else { v.addScaledVector(up, -vn * 1.35).multiplyScalar(.45); o.hit = 1; if (o.solid === 2) { const d = o.p.distanceTo(cx.ear) * 1000; snd.play(`bd_dscasin${1 + Math.floor(R() * 3)}`, .22 / (1 + d / 6)); } } } } } } else if (o.rest) f = o.f[0];
      cx.toCam(o.p, t1); put(f, t1.x, t1.y, t1.z, o.s, o.a, o.m, o.r, o.sx, o.sy || 1, o.c); return true;
    }); for (const a of this.now) put(...a); this.now.length = 0; this.g.instanceCount = n; this.m.visible = n > 0; if (n) for (const a in this.a) { this.a[a].clearUpdateRanges(); this.a[a].addUpdateRange(0, n * 4); this.a[a].needsUpdate = true; }
  }
}
// ---------------------------------------------------------------- a bolt of lightning between two places, in metres from the camera: a wide glow and a bright core, both turned to face you
const AN = 26; export class Arc {
  constructor(scene) { const p = this.p = new THREE.BufferAttribute(new Float32Array(AN * 6 * 3), 3).setUsage(THREE.DynamicDrawUsage), c = [], x = []; for (let r = 0; r < 2; r++) for (let i = 0; i < AN; i++) for (let j = 0; j < 3; j++) c.push(...(j === 1 ? r ? [3, 5, 7] : [.12, .5, 1.5] : [0, 0, 0])); for (let r = 0; r < 2; r++) for (let i = 0; i < AN - 1; i++) for (let j = 0; j < 2; j++) { const a = (r * AN + i) * 3 + j; x.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', p); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(x); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.renderOrder = 10; scene.add(this.m); this.j = new Float32Array(AN * 2); this.t = 0; }
  set(a, b, dt) {
    this.m.visible = true; if ((this.t -= dt) <= 0) { this.t = .045; let u = 0, v = 0; for (let i = 0; i < AN; i++) { u = u * .55 + rnd(1); v = v * .55 + rnd(1); this.j[i * 2] = u; this.j[i * 2 + 1] = v; } } const d = new V().copy(b).sub(a), L = d.length() || 1, P = this.p.array, X = new V(), Y = new V(), c = new V(), s = new V(); d.divideScalar(L); X.set(0, 1, 0).cross(d); if (X.lengthSq() < .01) X.set(1, 0, 0).cross(d); X.normalize(); Y.crossVectors(d, X); const A = Math.min(.16, .02 + L * .012);
    for (let i = 0; i < AN; i++) { const k = i / (AN - 1), e = A * Math.min(1, k * 5, (1 - k) * 8 + .15); c.copy(a).addScaledVector(d, k * L).addScaledVector(X, this.j[i * 2] * e).addScaledVector(Y, this.j[i * 2 + 1] * e); s.crossVectors(d, c); if (s.lengthSq() < 1e-8) s.copy(X); s.normalize(); for (let r = 0; r < 2; r++) { const w = (r ? .022 : .13) * (.35 + .65 * Math.min(1, k * 6)); for (let j = 0; j < 3; j++) { const o = ((r * AN + i) * 3 + j) * 3, z = (j - 1) * w; P[o] = c.x + s.x * z; P[o + 1] = c.y + s.y * z; P[o + 2] = c.z + s.z * z; } } } this.p.needsUpdate = true;
  }
}
// ---------------------------------------------------------------- the side view of each gun, given thickness pixel by pixel. Origin in the grip, barrel along -z
const SIDE = [S1[0], SIDE3[0], S1[2], S1[3], SIDE2[0], S1[5], SIDE2[1], SIDE2[2], SIDE2[4], SIDE3[1], SIDE3[2]];        // one per gun, in gun.js order
export const HOLD = [[17, 9, 46, 9, 64, 5, .0145], [16, 13, 44, 10, 79, 8, .0155], [26, 15, 39, 13, 61, 8, .0155], [6, 12, 27, 11, 54, 7, .0145], [16, 10, 32, 8, 53, 4, .0155], [29, 21, 46, 23, 63, 16, .0165], [20, 8, 36, 4, 53, 2, .0165], [8, 10, 20, 12, 46, 14, .017], [14, 16, 26, 10, 41, 6, .0155], [16, 18, 31, 24, 69, 8, .0155], [10, 22, 16, 28, 50, 19, .012]].map(([gx, gy, fx, fy, mx, my, s]) => ({ gx, gy, s, fore: new V(0, (gy - fy) * s, -(fx - gx) * s), muzzle: new V(0, (gy - my) * s, -(mx - gx) * s - .02) }));
// how the player moves when it goes off, in the same order: the names of his frames in Quake
export const FIRE = ['shotatt', 'shotatt', 'rockatt', 'nailatt', 'nailatt', 'rockatt', 'shotatt', 'nailatt', 'light', 'light', 'nailatt'];
export const MADE = SIDE.length;                           // a new gun needs a row in SIDE, HOLD and FIRE. test/look.test.mjs fails until it has all three
let geos = null, mat = null; const lin = c => { c /= 255; return Math.max(.012, c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); };
function build(i) {
  const [w, h, b] = SIDE[i], d = Uint8Array.from(atob(b), c => c.charCodeAt(0)), { gx, gy, s } = HOLD[i], on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 128, T = [0, .9, 1.7, 2.3, 2.6], th = (x, y) => { if (!on(x, y)) return 0; let r = 1; for (; r < 4; r++) for (let a = -r; a <= r; a++) if (!on(x + a, y - r) || !on(x + a, y + r) || !on(x - r, y + a) || !on(x + r, y + a)) return T[r]; return T[4]; };
  const p = [], n = [], c = [], q = (A, B, C, D, N, col) => { const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], k = (e[1] * f[2] - e[2] * f[1]) * N[0] + (e[2] * f[0] - e[0] * f[2]) * N[1] + (e[0] * f[1] - e[1] * f[0]) * N[2]; for (const v of k > 0 ? [A, B, C, A, C, D] : [A, C, B, A, D, C]) { p.push(...v); n.push(...N); c.push(...col); } };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) {
    const o = (y * w + x) * 4, col = [lin(d[o]), lin(d[o + 1]), lin(d[o + 2])], t = th(x, y) * s, z0 = -(x - gx) * s, z1 = z0 - s, y0 = (gy - y) * s, y1 = y0 - s; for (const k of [1, -1]) q([k * t, y0, z0], [k * t, y0, z1], [k * t, y1, z1], [k * t, y1, z0], [k, 0, 0], col);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = th(x + dx, y + dy) * s; if (u >= t) continue; for (const k of [1, -1]) { if (dx) { const z = dx > 0 ? z1 : z0; q([k * u, y0, z], [k * t, y0, z], [k * t, y1, z], [k * u, y1, z], [0, 0, -dx], col); } else { const Y = dy > 0 ? y1 : y0; q([k * u, Y, z0], [k * t, Y, z0], [k * t, Y, z1], [k * u, Y, z1], [0, -dy, 0], col); } } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}
export function gunMesh() { geos ||= SIDE.map((_, i) => build(i)); mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .48, metalness: .35, emissive: 0x333b46 }); const g = new THREE.Group(); geos.forEach((o, i) => { const m = new THREE.Mesh(o, mat); m.visible = !i; g.add(m); }); g.userData = { w: 0, hold: HOLD[0], set(w) { w = HOLD[w] ? w : 0; if (w === this.w) return; this.w = w; this.hold = HOLD[w]; g.children.forEach((m, i) => m.visible = i === w); } }; return g; }
