// art.js v1.0 - what a core looks like: its own light (the sun never gets down here), the walls of the way down and of the chamber, instanced furniture, platforms, barriers, the thing in the middle. Metres throughout.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'; import { TORCH } from '../torchu.js';
import { inside, bump } from './geom.js';
import { rng } from './rules.js';
const V = THREE.Vector3, C = THREE.Color, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
// ---------------------------------------------------------------- light. One set of numbers for a whole core, filled in every picture by index.js
export const lights = t => ({ uHeart: { value: new V() }, uUp: { value: new V(0, 1, 0) }, uHeartC: { value: new C(t.light) }, uHeartI: { value: t.lightI ?? 1.4 }, uReach: { value: t.reach ?? 80 }, uAmb: { value: new C(t.amb) }, uFog: { value: new C(t.fog) }, uDens: { value: t.dens ?? .004 }, uPulse: { value: 1 }, uTime: { value: 0 }, uFill: { value: .45 }, uLit: { value: 0 }, uSplit: { value: 0 }, uSplitN: { value: new V(0, 0, 1) }, uSplitP: { value: new V() }, uHot: { value: new C('#ff7a20') }, uCold: { value: new C('#304a8a') }, ...TORCH });
const VERT = `#include <common>
#include <logdepthbuf_pars_vertex>
#ifdef VCOL
attribute vec3 aCol;
#endif
varying vec3 vW, vN, vC, vL;
void main(){ mat4 im = mat4(1.);
#ifdef USE_INSTANCING
  im = instanceMatrix;
#endif
  vec4 lp = im*vec4(position,1.); vL = lp.xyz; vec4 mv = modelViewMatrix*lp; gl_Position = projectionMatrix*mv; vW = (vec4(mv.xyz,0.)*viewMatrix).xyz; vN = mat3(modelMatrix)*(mat3(im)*normal); vC = vec3(1.);
#ifdef VCOL
  vC = aCol;
#endif
#ifdef USE_INSTANCING_COLOR
  vC *= instanceColor;
#endif
#include <logdepthbuf_vertex>
}`;
const NOISE = `float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x), f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x), f.y), f.z); }`;
const FRAG = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC, uVeinC, uHeart, uUp, uHeartC, uAmb, uFog, uSplitN, uSplitP, uHot, uCold, uTorchD[4]; uniform vec4 uTorchP[4];
uniform float uHeartI, uReach, uDens, uPulse, uTime, uFill, uGlow, uGrain, uVein, uLit, uSplit, uAlpha, uNV; varying vec3 vW, vN, vC, vL;
${NOISE}
void main(){
#include <logdepthbuf_fragment>
  float dm = length(vW); vec3 rd = vW/dm, N = normalize(vN); if(dot(N,rd) > 0.) N = -N;
  float n1 = vn(vL*.45), n2 = vn(vL*2.3), n3 = vn(vL*7.5);
  float g = uGrain > 0. ? (n1*.55 + n2*.32*(1.-smoothstep(28.,90.,dm)) + n3*.13*(1.-smoothstep(12.,40.,dm))) - .46 : 0.;
  if(uGrain > .05){
    vec3 gx = dFdx(vW), gy = dFdy(vW);
    float dnx = dFdx(g), dny = dFdy(g);
    vec3 r1 = cross(gy, N), r2 = cross(N, gx);
    float det = dot(gx, r1);
    if(abs(det) > 1e-6){
      vec3 surfG = (r1*dnx + r2*dny) / det;
      N = normalize(N - surfG * (uGrain * 1.15 * (1. - smoothstep(18., 85., dm))));
    }
  }
  float ao = 1. - clamp(-g * 1.2, 0., .35);
  vec3 col = uC*vC*(1. + g*uGrain)*ao;
  vec3 L = uAmb*(.68 + .32*dot(N,uUp)); vec3 h = uHeart - vW; float hd = length(h); vec3 hDir = h/max(hd, 1e-4);
  L += uHeartC*uHeartI*(max(dot(N,hDir),0.)*.82+.18)/(1.+hd*hd/(uReach*uReach));
  L += vec3(1.,.93,.82)*uFill*(max(dot(N,-rd),0.)*.7+.3)/(1.+dm*dm*.004);
  float spec = pow(max(dot(N, normalize(hDir - rd)), 0.), 26.) * uHeartI * .32 / (1. + hd*hd/(uReach*uReach));
  for(int i = 0; i < 4; i++){ if(uTorchP[i].w <= 0.) continue; vec3 k = uTorchP[i].xyz - vW; float ld = length(k); k /= ld; float r = uTorchP[i].w - step(6., uTorchP[i].w)*6.; float cone = smoothstep(.74,.95,dot(-k,uTorchD[i]))+.16; L += vec3(1.,.94,.82)*r*1.8*cone*max(dot(N,k)*.75+.25,0.)/(1.+ld*ld*.00045); spec += pow(max(dot(N, normalize(k - rd)), 0.), 32.) * r * cone * .25 / (1. + ld*ld*.0008); }
  if(uNV > .01){ L += uNV*(vec3(.085,.095,.09) + vec3(.32,.34,.32)*(max(dot(N,-rd),0.)*.6+.4)/(1.+dm*dm*.00018)); }
  vec3 more = vec3(0.); if(uSplit > 0.){ float s = smoothstep(-3.,3.,dot(vW-uSplitP,uSplitN)); vec3 tint = mix(uCold,uHot,s); L = L*.45 + L*tint*1.4; more = tint*col*mix(.06,.45,s); }
  vec3 lit = col*L*uPulse + (uHeartC * .65 + vec3(.35)) * spec * (.35 + .65*smoothstep(.05, .35, g + .25)) * uPulse + more; float top = max(lit.r, max(lit.g, lit.b)); if(top > .18) lit *= (.18 + (top-.18)/(1.+(top-.18)/.28))/top;
  vec3 o = lit + col*uGlow*(.75+.25*sin(uTime*1.7+vL.x*.3+vL.y*.21))*uPulse;
  if(uVein > 0.){ float w = vn(vL*.11)*.7 + vn(vL*.37)*.3; o += uVeinC*uVein*(1.-smoothstep(.005,.035,abs(w-.5)))*(.45+.55*sin(uTime*.8+vL.y*.15))*(1.+uLit*3.); }
  gl_FragColor = vec4(mix(o, uFog, 1.-exp(-dm*uDens)), uAlpha);
}`;
export function mat(U, color, { glow = 0, grain = .5, vein = 0, veinC = '#ffffff', vcol = false, alpha = 1, side = THREE.FrontSide } = {}) {
  const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new C(color) }, uGlow: { value: glow }, uGrain: { value: grain }, uVein: { value: vein }, uVeinC: { value: new C(veinC) }, uAlpha: { value: alpha } }, vertexShader: VERT, fragmentShader: FRAG, side, transparent: alpha < 1, depthWrite: alpha >= 1, defines: vcol ? { VCOL: 1 } : {} });
  Object.assign(m.uniforms, U); return m;          // the shared ones are the same objects, so one write reaches every material
}
const MIRROR = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC, uHeartC, uFog; uniform float uTime, uPulse; varying vec3 vW, vN, vC, vL;
${NOISE}
void main(){
#include <logdepthbuf_fragment>
  vec3 rd = normalize(vW), N = normalize(vN), r = reflect(rd, N); vec3 q = vec3(r.x, -r.y, r.z);
  float shards = smoothstep(.62,.84,vn(q*7.))*smoothstep(.35,.7,vn(q*2.3+4.)), floorr = smoothstep(.55,.95,q.y), rim = pow(1.-abs(dot(N,rd)),3.);
  vec3 o = uC*(.02 + .5*shards + .12*floorr) + uHeartC*(rim*.55 + pow(max(r.y,0.),40.)*1.6 + pow(max(dot(r,vec3(.6,-.3,.74)),0.),90.)*2.) ;
  gl_FragColor = vec4(o*uPulse,1.);
}`;
const at = (g, x, y, z) => g.translate(x, y, z);
const paint = (g, fn) => { const p = g.attributes.position, c = new Float32Array(p.count * 3), col = new C(); for (let i = 0; i < p.count; i++) { fn(col, p.getX(i), p.getY(i), p.getZ(i)); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('aCol', new THREE.BufferAttribute(c, 3)); return g; };
// loose triangles, less those whose middle is in one of the other bits of air: that is where two hollows open into each other
function carveOut(g, shapes, margin = .25) {
  const s = g.index ? g.toNonIndexed() : g, p = s.attributes.position.array, n = s.attributes.normal?.array, c = s.attributes.aCol?.array, P = [], N = [], K = [];
  for (let t = 0; t < p.length; t += 9) { const x = (p[t] + p[t + 3] + p[t + 6]) / 3, y = (p[t + 1] + p[t + 4] + p[t + 7]) / 3, z = (p[t + 2] + p[t + 5] + p[t + 8]) / 3; if (shapes.some(h => inside(h, x, y, z) > margin)) continue; for (let i = 0; i < 9; i++) { P.push(p[t + i]); if (n) N.push(n[t + i]); if (c) K.push(c[t + i]); } }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (n) o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else o.computeVertexNormals(); if (c) o.setAttribute('aCol', new THREE.Float32BufferAttribute(K, 3)); return o;
}
// ---------------------------------------------------------------- the way down: one tube along the path, the rock of each layer it goes through
export function tunnel(path, groundY, strata, holes, seed) {
  const S = [], K = 18; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z), n = Math.max(1, Math.ceil(l / 2.4)); for (let j = i === 1 ? 0 : 1; j <= n; j++) S.push({ x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n, z: a.z + (b.z - a.z) * j / n, r: b.r }); }
  const P = [], col = [], idx = [], c = new C(), t = new V(), side = new V(), up = new V(), Y = new V(0, 1, 0);
  S.forEach((s, i) => {
    const a = S[Math.max(0, i - 1)], b = S[Math.min(S.length - 1, i + 1)]; t.set(b.x - a.x, b.y - a.y, b.z - a.z).normalize(); side.crossVectors(t, Y).normalize(); up.crossVectors(side, t);
    const depth = groundY(s.x, s.z) - s.y; let L = strata.findIndex(q => depth < q.to); if (L < 0) L = strata.length - 1;
    for (let k = 0; k <= K; k++) {
      const an = k / K * TAU, ca = Math.cos(an), sa = Math.sin(an), x = side.x * ca + up.x * sa, y = side.y * ca + up.y * sa, z = side.z * ca + up.z * sa, n = bump(s.x + x * 4, s.y + y * 4, s.z + z * 4, seed), r = s.r + (sa > -.5 ? n * 1.1 : n * .1);
      const px = s.x + x * r, pz = s.z + z * r, py = Math.min(s.y + y * r, groundY(px, pz) + .25); P.push(px, py, pz);
      c.set(strata[L].color).multiplyScalar(.72 + .5 * bump(px * 2.3, py * 5.1, pz * 2.3, seed) + (Math.sin(py * .9) > .8 ? .18 : 0)); col.push(c.r, c.g, c.b);
    }
  });
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + K + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return carveOut(g, holes);
}
export function alcove(ball, color, holes, seed) {
  const g = new THREE.IcosahedronGeometry(ball.r, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = bump(x * 3 + ball.a.x, y * 3, z * 3 + ball.a.z, seed), k = 1 + (y > -ball.r * .5 ? n * .16 : 0); p.setXYZ(i, x * k + ball.a.x, y * k + ball.a.y, z * k + ball.a.z); }
  g.computeVertexNormals(); const c = new C(color); paint(g, (o, x, y, z) => o.copy(c).multiplyScalar(.7 + .6 * bump(x * 2, y * 4, z * 2, seed))); return carveOut(g, holes);
}
export function shell(R, yc, theme, holes, seed) {
  const g = new THREE.IcosahedronGeometry(R, 40), p = g.attributes.position, a = new C(theme.rock), b = new C(theme.rock2);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = bump(x * .25, y * .25, z * .25, seed), k = 1 + (y > -R * .6 ? n * 3.2 : n * .4) / R; p.setXYZ(i, x * k, y * k, z * k); }
  g.computeVertexNormals(); paint(g, (c, x, y, z) => c.copy(b).lerp(a, clamp(bump(x * .09, y * .16, z * .09, seed) * 1.3 - .1 + Math.sin(y * .16) * .12, 0, 1)));
  return carveOut(g, holes.map(h => ({ a: { x: h.a.x, y: h.a.y - yc, z: h.a.z }, b: h.b && { x: h.b.x, y: h.b.y - yc, z: h.b.z }, r: h.r })), -.4);          // the shell is kept about the middle of the chamber, so it can be turned over
}
// ---------------------------------------------------------------- furniture, instanced: one draw call a kind
const one = L => mergeGeometries(L), cyl = (a, b, h, n, y) => at(new THREE.CylinderGeometry(a, b, h, n), 0, y, 0);
const KIT = {          // each stands on y = 0, one unit tall
  prism: () => one([cyl(.15, .2, .76, 6, .38), at(new THREE.ConeGeometry(.15, .24, 6), 0, .88, 0)]), spike: () => at(new THREE.ConeGeometry(.17, 1, 5), 0, .5, 0), rock: () => at(new THREE.DodecahedronGeometry(.5, 0), 0, .34, 0),
  column: () => one([cyl(.08, .12, 1, 7, .5), cyl(.15, .1, .07, 7, .98), cyl(.14, .17, .07, 7, .03)]), arch: () => new THREE.TorusGeometry(.5, .055, 6, 22, Math.PI), torus: () => new THREE.TorusGeometry(.5, .009, 8, 90).rotateX(Math.PI / 2),
  plate: () => at(new THREE.BoxGeometry(1, .07, .72), 0, .03, 0), mushroom: () => one([cyl(.04, .07, .8, 7, .4), at(new THREE.SphereGeometry(.34, 12, 6, 0, TAU, 0, Math.PI / 2), 0, .72, 0)]), bulb: () => at(new THREE.SphereGeometry(.5, 10, 7), 0, .35, 0),
  pipe: () => one([new THREE.CylinderGeometry(.06, .06, 1, 8).rotateZ(Math.PI / 2).translate(0, .09, 0), at(new THREE.BoxGeometry(.05, .2, .2), -.45, .09, 0), at(new THREE.BoxGeometry(.05, .2, .2), .45, .09, 0)]),
};
// where the pieces of a prop go. Gives back the mesh and, for solid ones, what to walk into (places from the chamber's middle)
export function kit(U, spec, R, floorY, seed, avoid = [], floorR = 1e9) {
  const r = rng(seed), m = new THREE.InstancedMesh(KIT[spec.kit](), mat(U, spec.color, { glow: spec.glow || 0, grain: spec.glow > .8 ? 0 : .45 }), spec.n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), p = new V(), s = new V(), up = new V(), Y = new V(0, 1, 0), col = new C(), solids = [], disc = Math.sqrt(R * R - floorY * floorY);
  for (let i = 0, n = 0; i < spec.n; i++) {
    let size = spec.size[0] + (spec.size[1] - spec.size[0]) * r() ** 2, hide = false; up.copy(Y);
    if (spec.where === 'shell' || spec.where === 'ceil') { do p.set(r() * 2 - 1, spec.where === 'ceil' ? .5 + r() * .5 : r() * 2 - 1, r() * 2 - 1); while (p.lengthSq() > 1 || p.lengthSq() < .04); p.normalize(); hide = p.x > .975; up.copy(p).negate(); p.multiplyScalar(R + .6); }
    else if (spec.where === 'floor') { for (let k = 0; k < 12; k++) { const a = r() * TAU, d = Math.min(floorR - 2, Math.sqrt(r()) * disc * .84 + 4); p.set(Math.cos(a) * d, floorY + .1, Math.sin(a) * d); hide = avoid.some(o => Math.hypot(o.x - p.x, o.z - p.z) < 7 + size * .2); if (!hide) break; } }
    else if (spec.where === 'volume') { do p.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (p.lengthSq() > 1 || p.lengthSq() < .1); p.multiplyScalar(R * .82); }
    else { p.set(0, (spec.y || 0) * R, 0); up.set(r() - .5, r() - .5, r() - .5).normalize(); size = spec.size[0] + (spec.size[1] - spec.size[0]) * (n++ / spec.n); }
    q.setFromUnitVectors(Y, up); q.multiply(qy.setFromAxisAngle(Y, r() * TAU)); s.setScalar(hide ? 0 : size); if (spec.flat) s.y *= .09;
    m.setMatrixAt(i, M.compose(p, q, s)); m.setColorAt(i, col.setScalar(.7 + r() * .55));
    if (spec.solid && !hide && spec.where === 'floor') { const k = { column: .12, spike: .12, rock: .45, prism: .17, mushroom: .1 }[spec.kit]; if (k) solids.push({ t: 'cyl', x: p.x, y: p.y + size * .45, z: p.z, r: size * k, h: size * .45 }); }
  }
  m.frustumCulled = false; return { mesh: m, solids };
}
// ---------------------------------------------------------------- platforms. Each gives its mesh and its solid (places from the chamber's middle)
const teeth = (r, h, n, w) => Array.from({ length: n }, (_, i) => new THREE.BoxGeometry(w * 1.6, h * .8, w).translate(r + w * .4, 0, 0).rotateY(i / n * TAU));
const lathe = (r0, r1, h) => new THREE.LatheGeometry([[r0, -h / 2], [r1, -h / 2], [r1, h / 2], [r0, h / 2], [r0, -h / 2]].map(([x, y]) => new THREE.Vector2(x, y)), 72);
export function platform(U, p, R, theme) {
  const color = p.color || theme.rock, glassy = p.style === 'glass', m = o => mat(U, color, { glow: glassy ? .16 : p.style === 'salt' ? .08 : 0, grain: glassy ? .2 : .55, vein: glassy || p.tag === 'crystal' ? .5 : p.style === 'iron' ? .7 : 0, veinC: theme.vein, side: THREE.DoubleSide, ...o });
  if (p.shape === 'slab') { const [w, h, d] = p.size, g = one([new THREE.BoxGeometry(w, h, d), ...[-1, 1].map(k => new THREE.BoxGeometry(w, .18, .22).translate(0, h / 2 + .05, k * (d / 2 - .11)))]); return { geo: g.toNonIndexed(), mat: m(), solid: { t: 'box', hx: w / 2, hy: h / 2, hz: d / 2 } }; }
  const h = p.h, r = (p.r || p.r1) * R;
  if (p.shape === 'ring') { const r0 = p.r0 * R, L = [lathe(r0, r, h).toNonIndexed(), ...teeth(r, h, Math.round(r * .9), 1).map(g => g.toNonIndexed())]; for (let i = 0; i < 12; i++) L.push(new THREE.BoxGeometry(r - r0, .14, .7).translate((r + r0) / 2, h / 2 + .03, 0).rotateY(i / 12 * TAU).toNonIndexed()); const g = one(L); g.computeVertexNormals(); return { geo: g, mat: m(), solid: { t: 'ring', r0, r1: r, h: h / 2 } }; }
  const L = [new THREE.CylinderGeometry(r, r * (p.shape === 'island' ? .5 : .97), h, 56).toNonIndexed()];
  if (p.shape === 'island') L.push(new THREE.ConeGeometry(r * .5, r, 9).rotateX(Math.PI).translate(0, -h / 2 - r / 2, 0).toNonIndexed());
  if (p.shape === 'gear') { L.push(...teeth(r, h, Math.max(12, Math.round(r * .55)), Math.min(3.2, r * .12)).map(g => g.toNonIndexed()), new THREE.CylinderGeometry(r * .16, r * .2, h + 1.4, 12).toNonIndexed()); for (let i = 0; i < 6; i++) L.push(new THREE.BoxGeometry(r * .78, .22, r * .07).translate(r * .52, h / 2 + .04, 0).rotateY(i / 6 * TAU).toNonIndexed()); }
  else for (let i = 0; i < 16; i++) L.push(new THREE.BoxGeometry(.6, .16, .6).translate(r * .9, h / 2 + .04, 0).rotateY(i / 16 * TAU).toNonIndexed());
  return { geo: one(L), mat: m(), solid: { t: 'cyl', r, h: h / 2 } };
}
// ---------------------------------------------------------------- the thing in the middle
export function heart(U, h, theme) {
  const G = new THREE.Group(), spin = new THREE.Group(); G.add(spin); const ball = (m, r = h.r, d = 6) => { const o = new THREE.Mesh(new THREE.IcosahedronGeometry(r, d), m); spin.add(o); return o; };
  if (h.style === 'mirror') { const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new C(h.color) } }, vertexShader: VERT, fragmentShader: MIRROR }); Object.assign(m.uniforms, U); ball(m, h.r, 12); }
  else if (h.style === 'molten' || h.style === 'star') { ball(mat(U, h.color, { glow: 1.5, grain: 1.1, vein: 1.2, veinC: '#fff2c0' })); ball(mat(U, h.color, { glow: 1, alpha: .18, grain: 0 }), h.r * 1.25, 3); }
  else if (h.style === 'crystal') ball(mat(U, h.color, { glow: .7, grain: .3 }), h.r, 1);
  else ball(mat(U, '#2a1612', { grain: .9, vein: 2.2, veinC: h.color, glow: .02 }), h.r, 8);
  const rings = []; for (let i = 0; i < (h.bands || 0); i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(h.r * (1.18 + i * .17), h.r * .045, 8, 96), mat(U, theme.rock2 === '#24201f' ? '#a07830' : '#6a4a3a', { grain: .8, vein: .8, veinC: h.color })); o.rotation.set(i * 1.1 + .4, i * .7, 0); G.add(o); rings.push(o); }
  return { group: G, spin, rings, solid: { t: 'ball', r: h.r * (h.bands ? 1.05 : 1) } };
}
// ---------------------------------------------------------------- barriers
export function plug(U, r, color, seed) {
  const R = rng(seed), L = [], n = 46; for (let i = 0; i < n; i++) { const a = i * 2.39996, d = Math.sqrt(i / n) * r, s = r * (.22 + R() * .16); L.push(new THREE.DodecahedronGeometry(s, 0).rotateX(R() * 6).rotateY(R() * 6).translate((R() - .5) * r * .35, Math.sin(a) * d, Math.cos(a) * d)); }
  const g = one(L), m = mat(U, color, { grain: .9, vein: .35, veinC: '#ffb060' }); return new THREE.Mesh(g, m);          // built across the x axis
}
export function door(U, r, spec, theme) {
  const G = new THREE.Group(), add = (g, m) => { const o = new THREE.Mesh(g, m); G.add(o); return o; };
  add(new THREE.CylinderGeometry(r + .9, r + .9, 1.8, 48).rotateZ(Math.PI / 2), mat(U, spec.color, { grain: .35, vein: .25, veinC: theme.vein }));
  for (const k of [.3, .55, .82]) add(new THREE.TorusGeometry(r * k, .16, 6, 64).rotateY(Math.PI / 2).translate(.95, 0, 0), mat(U, spec.color, { glow: .12 }));
  for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(.3, r * .72, .34).translate(.96, r * .55, 0).rotateX(i / 8 * TAU), mat(U, spec.color, { grain: .2 }));
  if (spec.engraving && typeof document !== 'undefined') { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#bfe4ff'; x.font = '600 40px "JetBrains Mono", monospace'; x.textAlign = 'center'; x.fillText(spec.engraving, 256, 60); x.font = '600 22px "JetBrains Mono", monospace'; x.fillText('ORBIT EPOCH 1969.55 · DO NOT OPEN', 256, 100); add(new THREE.PlaneGeometry(r * 1.5, r * .375).rotateY(Math.PI / 2).translate(1.12, -r * .12, 0), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false })); }
  return G;
}
export function frameRing(U, r, color) { return new THREE.Mesh(new THREE.TorusGeometry(r + .9, 1.1, 10, 48).rotateY(Math.PI / 2), mat(U, color, { grain: .7 })); }
export function node(U, kind, color) {
  const G = new THREE.Group(), add = (g, m) => G.add(new THREE.Mesh(g, m)), steel = mat(U, '#6a5a50', { grain: .8 }), hot = mat(U, color, { glow: 1.3, grain: .3 });
  if (kind === 'pylons') { add(cyl(.62, .85, 9, 10, 0), mat(U, color, { grain: 1, vein: .7, veinC: '#ff9a40' })); for (const y of [-3.2, 0, 3.2]) add(cyl(.95, .95, .45, 10, y), steel); add(new THREE.SphereGeometry(.8, 10, 8).translate(.35, 0, 0), hot); }
  else if (kind === 'sides') { add(cyl(.75, .75, 7, 12, 0), steel); for (const y of [-2.4, 2.4]) add(cyl(1, 1, .5, 12, y), steel); add(new THREE.BoxGeometry(.5, 1.6, 1.2).translate(.62, 0, 0), hot); }
  else { add(new THREE.CylinderGeometry(.62, .72, .8, 10).rotateZ(Math.PI / 2), steel); add(new THREE.SphereGeometry(.42, 10, 8).translate(.45, 0, 0), hot); }
  return G;
}
export function plinth(U, kind, theme) {
  const G = new THREE.Group(), add = (g, m) => G.add(new THREE.Mesh(g, m));
  if (kind === 'anvil') add(one([cyl(.5, .9, .8, 6, -1), at(new THREE.BoxGeometry(2.4, .5, 1.1), 0, -.35, 0)]), mat(U, '#4a4444', { grain: .8, vein: .5, veinC: theme.vein }));
  else if (kind === 'salt') { add(cyl(1.1, 1.5, .7, 7, -.75), mat(U, '#e8d8c8', { grain: .6, glow: .06 })); for (let i = 0; i < 3; i++) { const a = 2 + i * .9; add(cyl(.35, .55, 4 + i, 6, 1 + i * .4).translate(Math.cos(a) * 2, 0, Math.sin(a) * 2), mat(U, '#dcc8b8', { grain: .8 })); } add(new THREE.BoxGeometry(1.8, .35, 1.1).translate(0, -.28, 0), mat(U, '#7a5030', { vein: .9, veinC: '#ffb347' })); }
  else { add(cyl(1.1, .7, .18, 24, -.45), mat(U, '#bfe0ff', { alpha: .45, glow: .5, grain: 0 })); add(new THREE.TorusGeometry(1.15, .06, 6, 40).rotateX(Math.PI / 2).translate(0, -.42, 0), mat(U, '#e8f6ff', { glow: .9, grain: 0 })); }
  return G;
}
// ---------------------------------------------------------------- things in the air
export function motes(U, n, R, color, { speed = .2, dir = [0, -1, 0], size = 1, seed = 'm' } = {}) {
  const r = rng(seed), P = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) P[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new C(color) }, uR: { value: R }, uS: { value: speed }, uDir: { value: new V(...dir) }, uSize: { value: size }, uT: { value: 0 }, uFog: U.uFog, uDens: U.uDens }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uR, uS, uSize, uT; uniform vec3 uDir; varying float vA;
void main(){ vec3 p = mod(position*2.*uR + uDir*uT*uS + vec3(sin(uT*.31+position.y*40.), sin(uT*.27+position.z*40.), sin(uT*.23+position.x*40.))*1.5 + uR, 2.*uR) - uR; vA = 1.-smoothstep(uR*.82, uR*.98, length(p)); vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(uSize*110./-mv.z, 1., 7.); vA *= smoothstep(1., 6., -mv.z);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; varying float vA;
void main(){
#include <logdepthbuf_fragment>
  float d = length(gl_PointCoord-.5); if(d > .5 || vA <= 0.) discard; gl_FragColor = vec4(uC, vA*(1.-d*2.)*.7); }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; return o;
}
const rodG = () => new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).translate(0, .5, 0);
export const glowMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color: new C(color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
// a straight streak of light from a to b
export function beam(color, w = .12) { const o = new THREE.Mesh(rodG(), glowMat(color)); o.frustumCulled = false; o.userData.w = w; return o; }
const up = new V(0, 1, 0), d = new V(); export function aim(o, a, b) { d.set(b.x - a.x, b.y - a.y, b.z - a.z); const l = d.length() || 1e-6; o.position.set(a.x, a.y, a.z); o.quaternion.setFromUnitVectors(up, d.divideScalar(l)); o.scale.set(o.userData.w, l, o.userData.w); }
export function free(o) { o.traverse(c => { c.geometry?.dispose(); if (c.material) { c.material.map?.dispose(); c.material.dispose(); } }); o.removeFromParent(); }
