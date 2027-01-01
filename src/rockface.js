// rockface.js v1.0 - what you see while the drill is in the rock: the face right in front of you, torn open by the bit, with sparks, lumps and dust coming at you.
// The tunnel itself gets kilometres wide far down, so its walls are out of sight; this one is always an arm's length away. Everything here is in metres from your eye: x right, y up, -z ahead, and goes straight to the picture without asking where the camera is, so it can never lag behind
import * as THREE from 'three';
import { VN } from './glsl.js';
const V = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, ex = (dt, k) => 1 - Math.exp(-dt * k), rnd = a => (R() - .5) * 2 * a;
const BIT = new V(.2, -.34, -1.72);          // where the tip of the drill you hold meets the rock
// how the rock goes by, m/s: a slow drill at the top of the ground and a mad one near the core both have to look like work
export const flow = v => 1.3 + 1.05 * Math.log(1 + Math.max(0, v));
// hard spots. They come every couple of seconds: the drill catches, screams, and breaks through with a jump, so that on the whole you lose no time
export const KNOT = { slow: .2, rush: 1.9, lead: .34 };
export const knot = (r = R) => ({ wait: 1.5 + r() * 1.9, jam: .3 + r() * .28, ore: r() < .3 });
let g, face, U, sparks, lumps, dust, low = false, a = 0, go = 0, heat = 0, flash = 0, due = 0, dueL = 0, dueD = 0; const SP = [], LU = [], DU = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new V(), down = new V(0, -1, 0);
function funnel() {
  const P = [[0, -2.17], [.05, -2.14], [.16, -2.06], [.36, -1.9], [.62, -1.8], [.95, -1.7], [1.3, -1.52], [1.7, -1.2], [2.1, -.72], [2.4, -.1], [2.6, .8]], M = 40, pos = [], ix = []; for (const [r, z] of P) for (let j = 0; j <= M; j++) { const t = j / M * Math.PI * 2; pos.push(BIT.x + Math.cos(t) * r, BIT.y * Math.max(0, 1 - r / 2.4) + Math.sin(t) * r, z); }
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < M; j++) { const k = i * (M + 1) + j; ix.push(k, k + 1, k + M + 1, k + 1, k + M + 2, k + M + 1); } const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setIndex(ix); G.computeVertexNormals(); return G;
}
const quads = (n, frag, blending) => {          // flat strips between two points, always turned to you
  const G = new THREE.InstancedBufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); G.setIndex([0, 1, 2, 0, 2, 3]); for (const k of ['iA', 'iB']) { const b = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); b.setUsage(THREE.DynamicDrawUsage); G.setAttribute(k, b); } G.instanceCount = 0;
  const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iA, iB; uniform vec3 uJ; varying vec2 vU; varying float vK;
void main(){ vec3 d = iB.xyz-iA.xyz, s = cross(d, iA.xyz); float l = length(s); s = l > 1e-6 ? s/l : vec3(1.,0.,0.); vU = vec2(position.x, position.y); vK = iB.w; vec3 p = iA.xyz + d*position.x + s*position.y*iA.w; gl_Position = projectionMatrix*vec4(p+uJ,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uTint; varying vec2 vU; varying float vK;
void main(){
#include <logdepthbuf_fragment>
${frag} }` })); m.frustumCulled = false; g.add(m); return m;
};
export function init(scene, weak) {
  low = weak; g = new THREE.Group(); g.visible = false; U = { uT: { value: 0 }, uGo: { value: 0 }, uA: { value: 0 }, uHeat: { value: 0 }, uFlash: { value: 0 }, uOre: { value: 0 }, uTint: { value: new V(.4, .32, .24) }, uOreC: { value: new V(1, .75, .2) }, uBit: { value: BIT }, uSpin: { value: 0 }, uJ: { value: new V() } };
  face = new THREE.Mesh(funnel(), new THREE.ShaderMaterial({ defines: low ? { WEAK: 1 } : {}, uniforms: U, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uGo; uniform vec3 uJ; varying vec3 vP, vN; ${VN}
void main(){ vec3 p = position; float f = vn3(vec3(p.xy*1.7, p.z*1.7-uGo*1.7)+9.)-.5; p += normal*f*.34; vP = p; vN = normal; gl_Position = projectionMatrix*vec4(p+uJ,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uGo, uA, uHeat, uFlash, uOre, uSpin; uniform vec3 uTint, uOreC, uBit; varying vec3 vP, vN; ${VN}
vec3 h33(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
// broken rock: lumps, each with a side of its own. Gives how near the gap between two of them is
float lumps(vec3 x, out vec3 id){ vec3 b = floor(x-.5), f = x-b; float d1 = 9., d2 = 9.; id = vec3(0.); for(int k=0;k<8;k++){ vec3 o = vec3(float(k&1),float((k>>1)&1),float(k>>2)), h = h33(b+o), r = o+.18+.64*h-f; float d = dot(r,r); if(d < d1){ d2 = d1; d1 = d; id = h33(b+o+7.); } else if(d < d2) d2 = d; } return sqrt(d2)-sqrt(d1); }
void main(){
#include <logdepthbuf_fragment>
  vec3 q = vec3(vP.xy, vP.z-uGo), id, id2; float n = vn3(q*2.3); if(uA < 1. && n*.7+.3*vn3(q*9.) > uA*1.05) discard;
  vec3 w = vec3(vn3(q*3.1+4.), vn3(q*3.1+17.), n)-.5; float n2 = vn3(q*13.), big = vn3(q*.8+31.); float e = lumps(q*vec3(1.7,2.5,1.3)+w*1.25, id), e2 = 1.; id2 = id;          // pushed about, so that no two lumps are alike and it never looks laid by hand
  #ifndef WEAK
  e2 = lumps(q*vec3(5.2,7.1,4.)+w*2.4, id2);
  #endif
  vec2 c = vP.xy-uBit.xy; float d = length(c), near = exp(-d*1.9), a = atan(c.y,c.x);
  vec3 N = normalize(vN*sign(-dot(vN,vP)) + (id-.5)*1.5 + (id2-.5)*1.05 + (vec3(n2, vn3(q*13.+5.), vn3(q*13.+11.))-.5)*.8), E = normalize(-vP);
  float crack = smoothstep(.02+.17*big*big,.0,e)*smoothstep(.2,.55,n+.25*big), fine = smoothstep(.07,.0,e2)*smoothstep(.35,.7,n2)*.8, cut = smoothstep(.55,1.,sin(a*2.+d*17.-uSpin))*smoothstep(1.15,.25,d);          // cut: the grooves the bit has just made
  vec3 col = uTint*.82*(.3+.5*id.x*id.x+.3*big)*(.6+.6*id2.y)*(.65+.6*n2)*(1.-.85*crack)*(1.-.6*fine)*(1.-.4*cut);
  float L2 = dot(vP,vP), lamp = pow(max(dot(N,E),0.),1.5)*1.7/(1.+L2*.34); vec3 B = uBit+vec3(0.,0.,.35)-vP; float bl = length(B), sl = max(dot(N,B/bl),0.)/(.16+bl*bl*1.3);
  vec3 o = col*(lamp + .05) + col*vec3(1.,.55,.2)*sl*(.75*uHeat+2.2*uFlash);
  float fl = .72+.28*sin(uT*47.+d*9.)*sin(uT*31.); o += vec3(1.,.36,.06)*(crack*1.5+cut*1.1+.25*fine)*near*near*uHeat*fl*2.1; o += vec3(1.,.62,.24)*exp(-d*d*60.)*uHeat*fl*1.5;
  float gem = step(.6,id.z)*step(.36,id2.x+.3*n2)*uOre*smoothstep(1.5,.4,d+.5*n); vec3 H = normalize(E+B/bl); o = mix(o, uOreC*uOreC*(.05+lamp*(.2+.5*id2.z)+1.6*pow(max(dot(N,H),0.),26.)+.14*min(sl,2.)), gem*(1.-crack)*(1.-.7*fine));
  o *= mix(1., .25, smoothstep(1.9,2.9,d)); gl_FragColor = vec4(o,1.);
}` })); face.frustumCulled = false; face.renderOrder = .3; g.add(face);
  sparks = quads(low ? 170 : 520, `float t = vU.x, w = 1.-abs(vU.y); vec3 c = mix(vec3(1.,.28,.04), vec3(1.,.86,.5), vK); gl_FragColor = vec4(c*w*(1.-t)*(1.-t)*vK*5., 1.);`, THREE.AdditiveBlending); sparks.renderOrder = 12;
  dust = quads(low ? 14 : 40, `float r = length(vec2(vU.x*2.-1., vU.y)); float a = smoothstep(1.,.1,r)*vK; if(a < .004) discard; gl_FragColor = vec4(uTint*.42, a);`, THREE.NormalBlending); dust.renderOrder = 11;
  const G = new THREE.IcosahedronGeometry(1, 0); { const p = G.attributes.position, s = new Map(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => x.toFixed(3)).join(); let f = s.get(k); if (!f) s.set(k, f = .6 + R() * .6); p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .8, p.getZ(i) * f); } } G.computeVertexNormals();
  lumps = new THREE.InstancedMesh(G, new THREE.ShaderMaterial({ uniforms: U, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform vec3 uJ; varying vec3 vN, vP; varying float vO; void main(){ vec4 p = instanceMatrix*vec4(position,1.); vP = p.xyz; vN = mat3(instanceMatrix)*normal; vO = fract(float(gl_InstanceID)*.37); gl_Position = projectionMatrix*(p+vec4(uJ,0.));
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uTint, uBit, uOreC; uniform float uHeat, uFlash, uOre; varying vec3 vN, vP; varying float vO;
void main(){
#include <logdepthbuf_fragment>
  vec3 N = normalize(vN), E = normalize(-vP), B = uBit-vP; float l = length(B); vec3 c = mix(uTint*(.7+vO*.6), uOreC, step(.62,vO)*uOre*.8); gl_FragColor = vec4(c*(max(dot(N,E),0.)*1.7/(1.+dot(vP,vP)*.3)+.06) + c*vec3(1.,.5,.18)*max(dot(N,B/l),0.)/(.2+l*l)*(1.2*uHeat+2.*uFlash), 1.); }` }), low ? 26 : 70); lumps.instanceMatrix.setUsage(THREE.DynamicDrawUsage); lumps.frustumCulled = false; lumps.count = 0; lumps.renderOrder = .29; g.add(lumps);
  scene.add(g); return g;
}
const spark = (k = 1, wide = 1) => { if (SP.length >= sparks.geometry.attributes.iA.count) SP.shift(); const t = R() * 6.283, s = (3 + R() * 9) * k, o = (.25 + R() * .95) * wide; SP.push({ p: new V(BIT.x + rnd(.07), BIT.y + rnd(.07), BIT.z + .12), v: new V(Math.cos(t) * s * o, Math.sin(t) * s * o + 1.5, s * (.35 + R() * .8)), t: 0, life: .22 + R() * .5, w: .004 + R() * .007 }); };
const lump = (k = 1, big = 1) => { if (LU.length >= lumps.instanceMatrix.count) LU.shift(); const t = R() * 6.283, d = .18 + R() * .8, c = Math.cos(t), s = Math.sin(t); LU.push({ p: new V(BIT.x + c * d, BIT.y * .8 + s * d, -1.62 + d * .2), v: new V(c * (1.2 + R() * 2.6) * k, s * (1.2 + R() * 2.2) * k + .8, (2.2 + R() * 4.5) * k), a: new V(rnd(1), rnd(1), rnd(1)).normalize(), w: rnd(13), r: R() * 6, s: (.02 + R() * R() * .1) * big, t: 0 }); };
const puff = (k = 1) => { if (DU.length >= dust.geometry.attributes.iA.count) DU.shift(); const t = R() * 6.283, d = .1 + R() * .8; DU.push({ p: new V(BIT.x + Math.cos(t) * d, BIT.y + Math.sin(t) * d, -1.5), v: new V(Math.cos(t) * .9, Math.sin(t) * .7 + .2, 1 + R() * 1.6).multiplyScalar(k), t: 0, life: .7 + R() * .8, s: .22 + R() * .34, a: .3 * Math.min(1.5, k) }); };
// it gives way: k 1 a hard spot, 2 a whole layer
export function burst(k = 1) { if (!g || a <= 0 && k < 2) return; const n = low ? .4 : 1; flash = Math.max(flash, .7 + k * .4); for (let i = 0; i < 46 * k * n; i++) spark(1 + k * .25, 1.2); for (let i = 0; i < 16 * k * n; i++) lump(1.1 + k * .2, 1.5); for (let i = 0; i < 7 * k * n; i++) puff(1.3); }
// o: on (the bit is in the rock), speed m/s, rev 0..1, jam 0..1, hot 0..1, tint and ore colour, up: which way is up, in the eye's own axes
export function update(dt, o) {
  if (!g) return; a = clamp(a + dt * (o.on ? 7 : -3.6), 0, 1); const live = a > 0 || SP.length || LU.length || DU.length; g.visible = !!live && o.show; if (!live) return; dt = Math.min(dt, .05);
  const jam = o.jam || 0, run = o.on ? o.rev * (1 - .85 * jam) : 0, v = flow(o.speed) * run; go = (go + v * dt) % 900; U.uT.value = (U.uT.value + dt) % 600; U.uGo.value = go; U.uA.value = a; U.uSpin.value = (U.uSpin.value + dt * (9 + 26 * run)) % 6.2832;
  heat += ((o.on ? .35 + .3 * o.rev + .75 * jam + .35 * (o.hot || 0) : 0) - heat) * ex(dt, 6); flash *= 1 - ex(dt, 9); if (o.on && R() < dt * (6 + 22 * jam)) flash = Math.max(flash, .25 + R() * (.35 + .5 * jam)); U.uHeat.value = heat; U.uFlash.value = flash; U.uOre.value += ((o.ore ? 1 : 0) - U.uOre.value) * ex(dt, 5); U.uTint.value.fromArray(o.tint); if (o.oreC) U.uOreC.value.fromArray(o.oreC);
  U.uJ.value.set(rnd(.014) * jam, rnd(.014) * jam, rnd(.02) * jam);
  if (o.on) { const k = (low ? .4 : 1) * (.3 + .7 * o.rev); for (due += dt * (210 + 420 * jam + 60 * (o.hot || 0)) * k; due > 1; due--) spark(.85 + .5 * jam + R() * .4, .9 + jam * .5); for (dueL += dt * (5 + v * 3.2) * k * (1 - .6 * jam); dueL > 1; dueL--) lump(.75 + v * .07); for (dueD += dt * 9 * k; dueD > 1; dueD--) puff(.8); }
  down.copy(o.up).multiplyScalar(-9.81 * dt); const A = sparks.geometry.attributes, B = dust.geometry.attributes; let n = 0;
  for (let i = SP.length; i--;) { const s = SP[i]; if ((s.t += dt) > s.life || s.p.z > .3) { SP.splice(i, 1); continue; } s.v.add(down); s.p.addScaledVector(s.v, dt); const k = 1 - s.t / s.life, l = .018 + .022 * k; A.iA.setXYZW(n, s.p.x, s.p.y, s.p.z, s.w); A.iB.setXYZW(n, s.p.x - s.v.x * l, s.p.y - s.v.y * l, s.p.z - s.v.z * l, k); n++; }
  sparks.geometry.instanceCount = n; A.iA.needsUpdate = A.iB.needsUpdate = true; n = 0;
  for (let i = DU.length; i--;) { const s = DU[i]; if ((s.t += dt) > s.life || s.p.z > -.35) { DU.splice(i, 1); continue; } s.p.addScaledVector(s.v, dt); const k = s.t / s.life, w = s.s * (1 + k * 2.2); B.iA.setXYZW(n, s.p.x - w, s.p.y, s.p.z, w); B.iB.setXYZW(n, s.p.x + w, s.p.y, s.p.z, s.a * Math.sin(Math.min(1, k * 1.15 + .05) * Math.PI)); n++; }
  dust.geometry.instanceCount = n; B.iA.needsUpdate = B.iB.needsUpdate = true; n = 0;
  for (let i = LU.length; i--;) { const s = LU[i]; if ((s.t += dt) > 1.6 || s.p.z > .25) { LU.splice(i, 1); continue; } s.v.add(down); s.p.addScaledVector(s.v, dt); s.r += s.w * dt; lumps.setMatrixAt(n++, m4.compose(s.p, q.setFromAxisAngle(s.a, s.r), sc.setScalar(s.s))); }
  lumps.count = n; lumps.instanceMatrix.needsUpdate = true;
}
