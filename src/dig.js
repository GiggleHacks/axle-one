// dig.js v1.1 - the holes you blow in a world: what you see of them (walls, the opening in the terrain, daylight coming in), what you bump into, and telling everybody else. The maths is in carve.js, buildings are in ruin.js.
import * as THREE from 'three'; import { Carve, Field, cut, fine, sizeAt, ROUND, TUBE, tube } from './carve.js'; import { TORCH, GLOW, NG } from './torchu.js'; import { HOLES } from './law.js'; import { detTex } from './planet.js'; import { cityOf } from './citylaw.js'; import * as M from './main.js'; import { S, low, mpx, toW, touch } from './main.js'; import { mp, tx } from './mp.js'; import { bodies } from './ephem.js'; import * as snd from './audio.js'; import * as DB from './debris.js'; import { label } from './cmd.js'; import * as AP from './apollo.js'; import * as SR from './streets.js'; import * as RU from './ruin.js'; import * as NYC from './nyc.js'; import { dish, ramSize, ballOf } from './crater.js'; import { kept } from './sites.js'; import * as GA from './gash.js'; import { Repair, cellOf, small, WALLS, SMALL } from './repair.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), R = Math.random, now = () => performance.now(), ST = 9, MAX = b => D.max?.(b) || HOLES(b.key), SPAN = 24; let TEX = 256;     // ST: numbers per corner: place, normal, sun, sky, depth. SPAN: mask steps per metre
export const D = { own: new WeakSet(), floods: [], lit: 0, dark: { fill: 1, fog: 0, col: [0, 0, 0], reach: 1, ring: 0, ringC: [.2, .8, 1] }, worlds: new Map(), asked: new Map(), flash: 0, sun: 1, sky: 1, W: null }, own = D.own; let grp, mat, world, hud;
// ---------------------------------------------------------------- one world and its holes
function open(b) { let W = D.worlds.get(b.key); if (!W) D.worlds.set(b.key, W = { b, P: null, F: null, ev: [], jobs: [], sv: 1 }); if (!W.P) { const P = world.planets.get(b); if (P) { W.P = P; W.F = P.dig = new Field(p => P.terrain(t4.set(p.x, p.y, p.z))); const old = W.ev; W.ev = []; W.n = null; W.ng = 0; for (const e of old) put(W, e); } } return W; }
const cur = () => { const b = S.F.b; if (!S.F.rot || !b) return null; const W = D.worlds.get(b.key); return W?.F ? W : null; };
// an event: [x, y, z (km), size (m), seed, what: 1 ground, 2 buildings, 3 both]
function put(W, e, wait) {                                // wait: the walls around it are opened later, by make()
  W.ev.push(e); if (!W.F) return null; let c = null; if (e[5] & 1) { c = W.F.add(new Carve(e[0], e[1], e[2], e[3] / 1000, e[4])); c.ev = e; c.tube = tube(e[4]); if (wait) c.wait = 1; else for (const o of W.F.touching(c)) open1(W, o, c); if (!wait) skins(W, c); W.sv++; }
  if (!(e[5] & 1)) { const s = small(e), same = o => !(o[5] & 1) && small(o) === s; W.n ??= [0, 0]; if (++W.n[+s] > (s ? SMALL : WALLS)) { const i = W.ev.findIndex(same); if (i >= 0) W.ev.splice(i, 1); W.n[+s]--; } } else if ((W.ng = (W.ng || 0) + 1) > MAX(W.b)) { W.ng--; const x = W.ev.splice(W.ev.findIndex(o => o[5] & 1), 1)[0], k = W.F.list.find(o => o.ev === x); if (k) { const L = W.F.touching(k); shut(k); W.F.drop(k); for (const o of L) if (!o.layer) shut(o); stale(W, k); W.sv++; } } return c;
}
function open1(W, o, c) { if (!o.V) return; if (slice(o, c)) o.dirty = 1; light(W, o); }          // hole c cuts into the wall of hole o
// walls that belong to no hole: the floors and roofs of caverns (hollow.js), a patch at a time. A new hole cuts into them as into any other wall
const hitsSkin = (s, c) => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 + (s.z - c.z) ** 2 < (s.R + c.R) ** 2;
function skins(W, c) { if (W.skins) for (const s of W.skins) if (s.V && hitsSkin(s, c) && slice(s, c)) s.dirty = 1; }
function stale(W, c) { if (W.skins) for (const s of W.skins) if (hitsSkin(s, c)) s.stale = 1; }
export function addSkin(W, s) { for (const c of W.F.list) if (!c.layer && !c.wait && hitsSkin(s, c)) slice(s, c); (W.skins ||= []).push(s); upload(s); }
export function dropSkin(W, s) { const i = W.skins?.indexOf(s) ?? -1; if (i >= 0) W.skins.splice(i, 1); shut(s); }
export const field = b => { const W = open(b); return W.F ? W : null; };          // for the cores (cores/index.js): their air is holes like any other
function shut(c) { if (c.mesh) { c.mesh.geometry.dispose(); c.mesh.removeFromParent(); } c.mesh = c.V = null; c.job = c.dirty = c.wait = 0; }
export const lip = (c, o) => Math.max(edge(c), edge(o)) * .2 + .02, edge = h => h.layer || !h.seed ? 0 : h.r * 1571 / h.N;                    // the walls of two holes overlap, metres. In proportion to their triangles: these are flat and the wall they meet is not, so a fixed hand's breadth left slits in every hole bigger than a rocket's
function slice(c, o) {                                       // take hole o out of the wall of hole c
  const dx = (c.x - o.x), dy = (c.y - o.y), dz = (c.z - o.z), k = lip(c, o); let A = c.V; if (o.r < c.r * .7) A = fine(A, ST, -dx * 1000, -dy * 1000, -dz * 1000, o.R * 1000, Math.max(.3, o.r * 200)); const B = cut(A, ST, (x, y, z) => { x = x / 1000 + dx; y = y / 1000 + dy; z = z / 1000 + dz; return x * x + y * y + z * z > o.R * o.R ? -1 : o.sd(x, y, z) * 1000 - k; }); if (B === A) return false; c.V = B; return true;
}
const T5 = (P, c) => { const u = t1.set(c.x, c.y, c.z), l = u.length(); u.normalize(); const e = t2.set(-u.z, 0, u.x); if (e.lengthSq() < 1e-6) e.set(1, 0, 0); e.normalize(); const n = t3.crossVectors(u, e), o = []; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) o.push(P.terrain(t4.set(u.x * l + (e.x * a + n.x * b) * c.r * .9, u.y * l + (e.y * a + n.y * b) * c.r * .9, u.z * l + (e.z * a + n.z * b) * c.r * .9))); return o; };
function* make(W, c) {                                       // the whole wall of one hole from scratch
  const P = W.P, s = c.soup(), n = s.length / 6, A = new Array(n * ST); c.T = T5(P, c); const T = Math.max(...c.T), l = Math.hypot(c.x, c.y, c.z); c.surf = l + c.R > Math.min(...c.T) - .02; const T0 = c.T[0]; c.deep = T0 - l; const v = Math.exp(-Math.max(0, c.deep) * 1000 / 7) * .5;
  for (let i = 0; i < n; i++) { const x = s[i * 6], y = s[i * 6 + 1], z = s[i * 6 + 2]; for (let k = 0; k < 6; k++) A[i * ST + k] = s[i * 6 + k]; A[i * ST + 6] = 0; A[i * ST + 7] = v; A[i * ST + 8] = (T0 - Math.hypot(c.x + x / 1000, c.y + y / 1000, c.z + z / 1000)) * 1000; } c.V = A; yield;
  for (const o of W.F.touching(c)) { if (!c.V) return; if (o.wait === 1) continue; slice(c, o); yield; }          // a neighbour with no wall yet cuts into this one itself, below, once it has one: until then this wall stays shut, or you would look out through the gap          // no wall: the player flew off and it was thrown away meanwhile
  if (l + c.R > Math.min(...c.T) - .3 * c.r) {                 // what sticks out of the ground goes, a few triangles at a time: a crater has thousands, and each corner asks how high the ground is
    const air = (x, y, z) => { const p = t4.set(c.x + x / 1000, c.y + y / 1000, c.z + z / 1000), h = p.length(); return (h - P.terrain(p)) * 1000 + .004; }, some = ST * 3 * 250; let was, B;
    do { was = c.V; if (!was) return; B = []; for (let i = 0; i < was.length; i += some) { const part = cut(was.slice(i, i + some), ST, air); for (let k = 0; k < part.length; k++) B.push(part[k]); yield; } } while (c.V !== was); c.V = B;          // again if a new hole cut into this wall in the meantime
  }
  c.dirty = 1; upload(c); skins(W, c);
  if (c.wait) { c.wait = 2; for (const o of W.F.touching(c)) { if (!c.V) return; if (o.V) { open1(W, o, c); yield; } } }          // the wall is up, now the ones around it open. 2: from here on neighbours cut themselves
}
function upload(c) {
  c.dirty = 0; const V0 = c.V, n = V0.length / ST; if (c.mesh) { c.mesh.geometry.dispose(); } else { c.mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); c.mesh.frustumCulled = true; c.mesh.renderOrder = 1; grp.add(c.mesh); } const g = c.mesh.geometry = new THREE.BufferGeometry(); if (!n) { c.mesh.visible = false; return; }
  const p = new Float32Array(n * 3), m = new Float32Array(n * 3), a = new Float32Array(n * 3), L = new Float32Array(n * 3), w = v => { v *= 1000; return v - Math.floor(v / 4096) * 4096; }, ox = w(c.x), oy = w(c.y), oz = w(c.z);
  for (let i = 0; i < n; i++) { const q = i * ST, j = i * 3; for (let k = 0; k < 3; k++) { p[j + k] = V0[q + k]; m[j + k] = V0[q + 3 + k]; L[j + k] = V0[q + 6 + k]; } a[j] = V0[q] + ox; a[j + 1] = V0[q + 1] + oy; a[j + 2] = V0[q + 2] + oz; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 3)); g.setAttribute('aL', new THREE.BufferAttribute(L, 3)); g.boundingSphere = new THREE.Sphere(new V(), c.R * 1000); c.mesh.visible = true;
}
// ---------------------------------------------------------------- daylight. Can this point see out along e? Straight through every hole that connects
function sees(W, x, y, z, ex, ey, ez) { const d = W.F.run(x, y, z, ex, ey, ez, 0) + 2e-6, p = t4.set(x + ex * d, y + ey * d, z + ez * d), l = p.length(); return l >= W.P.terrain(p) - 1e-5 ? 1 : 0; }
const sunB = W => t1.copy(world.sunDir).applyQuaternion(W.b.qInv).clone();
function skyAt(W, x, y, z, u, e, n) { let s = 0; for (let i = 0; i < 7; i++) { const a = i * 1.0472, h = i === 6 ? 1 : i & 1 ? .5 : .85, k = Math.sqrt(1 - h * h); s += sees(W, x, y, z, u.x * h + (e.x * Math.cos(a) + n.x * Math.sin(a)) * k, u.y * h + (e.y * Math.cos(a) + n.y * Math.sin(a)) * k, u.z * h + (e.z * Math.cos(a) + n.z * Math.sin(a)) * k); } return s / 7; }
function basis(p) { const u = p.clone().normalize(), e = new V(0, 1, 0).cross(u); if (e.lengthSq() < 1e-6) e.set(1, 0, 0); e.normalize(); return [u, e, new V().crossVectors(u, e)]; }
function* lit(W, c) {
  const A = c.V, n = A.length / ST, sun = sunB(W), at = new Map(), [u, e, w] = basis(t1.set(c.x, c.y, c.z)), day = sun.dot(u) > -.05; c.sun = sun; const back = Math.max(.12, c.r * 30);
  for (let i = 0; i < n; i++) { const q = i * ST, k = Math.round(A[q] * 64 / c.r / 1000) + ',' + Math.round(A[q + 1] * 64 / c.r / 1000) + ',' + Math.round(A[q + 2] * 64 / c.r / 1000); let r = at.get(k); if (!r) { const x = c.x + (A[q] + A[q + 3] * back) / 1000, y = c.y + (A[q + 1] + A[q + 4] * back) / 1000, z = c.z + (A[q + 2] + A[q + 5] * back) / 1000; const inn = W.F.at(x, y, z), out = !inn && x * x + y * y + z * z > W.P.terrain(t4.set(x, y, z)) ** 2; r = out ? [1, 1] : inn ? [day ? sees(W, x, y, z, sun.x, sun.y, sun.z) : 0, skyAt(W, x, y, z, u, e, w)] : [0, A[q + 7]]; at.set(k, r); if (at.size % 24 === 0) { yield; if (c.V !== A) return; } } A[q + 6] = r[0]; A[q + 7] = r[1]; }
  const L = c.mesh?.geometry.attributes.aL; if (!L || L.count !== n) return; for (let i = 0; i < n; i++) { L.array[i * 3] = A[i * ST + 6]; L.array[i * 3 + 1] = A[i * ST + 7]; } L.needsUpdate = true;
}
function light(W, c) { if (!c.lj && !(c.deep > (c.tube ? .03 : .2))) { c.lj = 1; W.jobs.push({ c, k: 'light' }); } }          // further down no daylight gets, and working that out is the dear part
function work(W, ms) {                                       // the queue: new walls first, daylight after that, a few milliseconds a picture
  const t0 = now(), e = M.camF; let j = null; const next = () => { let b = null, bd = Infinity; for (const x of W.jobs) if (x.k === 'make') { const c = x.c, d = (c.x - e.x) ** 2 + (c.y - e.y) ** 2 + (c.z - e.z) ** 2; if (d < bd) { bd = d; b = x; } } return b || W.jobs[0]; };          // the nearest wall first: in a burst of fire the queue grows faster than it is worked off, and the hole you stand in must not wait for the ones ahead
  while (W.jobs.length && now() - t0 < ms) { if (!j || !W.jobs.includes(j)) j = next(); const c = j.c; if (!W.F.list.includes(c) || (j.k === 'light' && !c.V)) { done(W, j); continue; } j.g ||= j.k === 'make' ? make(W, c) : lit(W, c); if (j.k === 'light') c.lj = 0; let r; do r = j.g.next(); while (!r.done && now() - t0 < ms); if (r.done) { done(W, j); if (j.k === 'make') light(W, c); } }
}
const done = (W, j) => { const i = W.jobs.indexOf(j); if (i >= 0) W.jobs.splice(i, 1); if (j.k === 'make') { j.c.job = 0; if (j.c.wait) { j.c.wait = 0; W.sv++; } } else j.c.lj = 0; }, build = (W, c) => { if (!c.job) { c.job = 1; W.jobs.push({ c, k: 'make' }); } };
// ---------------------------------------------------------------- the opening in the terrain: a small picture per tile that says how far inside a hole each spot of ground is
function masks(W) { const t0 = now(); let late = 0;                                          // a fresh hole opens in the ground once its wall is there
  const P = W.P; if (!P.drawn) return; const L = W.F.list.filter(c => c.surf !== false && !c.wait); for (const n of P.drawn) {
    if (!n.mesh || n.hv === W.sv) continue; if (now() - t0 > 4 && !(n.hv === undefined && W.mv === W.sv)) { late = 1; continue; } n.hv = W.sv;          // a new hole may open over a few pictures, but ground that comes in over an old one has its hole at once
    const u = n.mesh.material.uniforms; if (!u.uHole) continue; const merc = P.img?.merc, near = []; if (!n.cap) for (const c of L) { const d = Math.hypot(c.x - n.c.x, c.y - n.c.y, c.z - n.c.z); if (d < n.rad + c.R + .006 && c.R / n.w * TEX > .5) near.push(c); }
    if (!near.length) { u.uHoleOn.value = 0; continue; } const a = n.hd ||= new Uint8Array(TEX * TEX); a.fill(0); const G = n.mesh.geometry.attributes.position.array, w = 35, cos = merc ? 1 : Math.max(.02, Math.cos(n.lat * Math.PI / 180)); let any = 0;
    for (const c of near) { const ex = n.c.x - c.x, ey = n.c.y - c.y, ez = n.c.z - c.z, [X, Y] = P.tileAt(t1.set(c.x, c.y, c.z), n.z), cu = X - n.x, cv = Y - n.y, du = (c.R * 1.05 + .005) / n.w / cos, dv = (c.R * 1.05 + .005) / n.w, f = (v, k) => clamp(Math.floor(v * (TEX - 1)) + k, 0, TEX - 1); if (cu + du < 0 || cu - du > 1 || cv + dv < 0 || cv - dv > 1) continue;
      for (let j = f(cv - dv, 0); j <= f(cv + dv, 1); j++) for (let i = f(cu - du, 0); i <= f(cu + du, 1); i++) { let x = i / (TEX - 1) * 32, y = j / (TEX - 1) * 32; const I = Math.min(31, x | 0), J = Math.min(31, y | 0); x -= I; y -= J; const p = ((J + 1) * w + I + 1) * 3, b = p + 3, d = p + w * 3, e = d + 3, o = x + y <= 1 ? p : e, kx = x + y <= 1 ? b : d, ky = x + y <= 1 ? d : b; if (o === e) { x = 1 - x; y = 1 - y; } const q = j * TEX + i, v = c.byte(G[o] + (G[kx] - G[o]) * x + (G[ky] - G[o]) * y + ex, G[o + 1] + (G[kx + 1] - G[o + 1]) * x + (G[ky + 1] - G[o + 1]) * y + ey, G[o + 2] + (G[kx + 2] - G[o + 2]) * x + (G[ky + 2] - G[o + 2]) * y + ez, SPAN); if (v > a[q]) { a[q] = v; any = 1; } } }
    u.uHoleOn.value = any ? TEX : 0; if (!any) continue; if (!n.hole) { n.hole = new THREE.DataTexture(a, TEX, TEX, THREE.RedFormat); n.hole.minFilter = n.hole.magFilter = THREE.LinearFilter; u.uHole.value = n.hole; } n.hole.needsUpdate = true;
  }
  if (!late) W.mv = W.sv;
}
// ---------------------------------------------------------------- how the rock looks
const ROCK = { earth: [[.20, .13, .08], [.15, .14, .135], [1, .62, .15]], mars: [[.34, .13, .06], [.16, .075, .05], [.2, .75, 1]], moon: [[.17, .17, .17], [.075, .075, .08], [.35, .8, 1]], mercury: [[.17, .15, .135], [.08, .07, .065], [1, .55, .15]], venus: [[.34, .2, .09], [.14, .075, .04], [1, .35, .1]], io: [[.45, .38, .12], [.2, .1, .04], [1, .4, .08]], titan: [[.26, .15, .05], [.1, .07, .05], [.4, 1, .5]] }, ICE = [[.42, .55, .66], [.2, .33, .46], [.3, .9, 1]], ORE = [[1, .62, .15], [.2, .85, 1], [.75, .3, 1], [.3, 1, .45], [1, .25, .3]];
const rockOf = (b, al) => ROCK[b.key] || (al && (al[0] + al[1] + al[2]) / 3 > .45 ? ICE : [(al || [.3, .28, .26]).map(x => .5 * x + .09), (al || [.2, .2, .2]).map(x => .16 * x + .05), ORE[[...b.key].reduce((s, c) => s + c.charCodeAt(0), 0) % 5]]);
function shader() {
  return new THREE.ShaderMaterial({ uniforms: { uDetT: { value: detTex }, uQ: { value: new THREE.Matrix3() }, uSun: { value: new V(0, 1, 0) }, uUp: { value: new V(0, 1, 0) }, uSunC: { value: new V() }, uSkyC: { value: new V() }, uTop: { value: new V() }, uA: { value: new V() }, uB: { value: new V() }, uOre: { value: new V() }, uR: { value: 1e6 }, uHeat: { value: 0 }, uExp: { value: 1 }, uFill: { value: 0.5 }, uCave: { value: new V() }, uFog: { value: new THREE.Vector4(0, 0, 0, 0) }, uFoot: { value: new THREE.Vector4() }, uFlash: { value: new THREE.Vector4() }, uTime: { value: 0 }, uFogD: { value: 0 }, uFogC: { value: new V() }, uScale: { value: 1 }, uRing: { value: 0 }, uRingC: { value: new V() }, uFloodP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uHaze: { value: 0 }, ...TORCH, ...GLOW }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aP, aL; varying vec3 vP, vB, vR, vL;
void main(){ vP = aP; vB = normal; vL = aL; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv; vR = (vec4(mv.xyz,0.)*viewMatrix).xyz;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D uDetT; uniform mat3 uQ; uniform vec3 uSun, uUp, uSunC, uSkyC, uTop, uA, uB, uOre; uniform float uR, uHeat, uExp, uFill, uTime, uNV, uFogD, uScale, uRing; uniform vec3 uFogC, uRingC; uniform vec4 uFoot, uFlash, uFog, uTorchP[4], uFloodP[4]; uniform vec3 uCave; uniform vec3 uTorchD[4]; uniform vec4 uGlowP[${NG}]; uniform vec3 uGlowC[${NG}]; uniform float uHaze; varying vec3 vP, vB, vR, vL;
vec3 W; vec4 tri(vec3 p){ vec3 x = texture2D(uDetT,p.yz).rgb-.5, y = texture2D(uDetT,p.zx).rgb-.5, z = texture2D(uDetT,p.xy).rgb-.5; return vec4(vec3(0.,x.r,x.g)*W.x+vec3(y.g,0.,y.r)*W.y+vec3(z.r,z.g,0.)*W.z, x.b*W.x+y.b*W.y+z.b*W.z); }
float band(float h, float s, float r){ float x = h/s; return mix(textureLod(uDetT,vec2(x,r),4.).b, .5, smoothstep(.12,.4,fwidth(x)*4.)); }
void main(){
#include <logdepthbuf_fragment>
  float dm = length(vR); vec3 rd = vR/dm, B = normalize(vB); W = pow(abs(B), vec3(4.)); W /= W.x+W.y+W.z; vec4 a = vec4(0.), b = vec4(0.);
  vec4 f = dm < 14. ? tri(vP/.53)*(1.-smoothstep(5.,14.,dm)) : vec4(0.); if(dm < 40.) a = tri(vP/1.9)*(1.-smoothstep(12.,40.,dm)); if(dm < 260.) b = tri(vP/7.7+vec3(.37,.71,.13))*(1.-smoothstep(90.,260.,dm)); float px = length(fwidth(vP)), kc = 1.-smoothstep(4.,16.,px), kd = 1.-smoothstep(35.,140.,px); vec4 c = tri(vP/43.)*kc, d = tri(vP/390.+vec3(.53,.19,.83))*kd; vec4 e = dm > 900. ? tri(vP/5200.)*smoothstep(900.,3000.,dm)*(1.-smoothstep(450.,1900.,px)) : vec4(0.);          // px: metres of rock to a pixel. Grain finer than that only flickers (the walls of a tunnel near a core are a hundred km off)
  B = normalize(B + (f.xyz*.5+a.xyz*.6+b.xyz*.9+c.xyz*.7+d.xyz*.6*smoothstep(60.,400.,dm)+e.xyz)*1.1); vec3 N = uQ*B; float dep = vL.z, h = dep + c.w*3. + d.w*26.;
  float s = band(h,29.,.13)*.4 + band(h,170.,.57)*.35 + band(h,2300.,.31)*.25, v = f.w*.6+a.w*.8+b.w*.9+c.w*.6+d.w*.4; vec3 col = mix(uA, uB, smoothstep(.36,.62,s+b.w*.12)); col = mix(uTop, col, smoothstep(.15,1.9,dep+b.w*2.5)); col *= clamp(.86+1.25*v,.34,2.2);
  float q = abs(c.w+b.w*.16+a.w*.05), rich = smoothstep(.06,.15,d.w)*smoothstep(5.,14.,dep), vein = kc*smoothstep(.016,.003,q)*rich*(.55+1.6*clamp(a.w+f.w+.25,0.,1.)); col = mix(col, uOre*.5, min(vein,1.)*.75);
  float heat = uHeat*smoothstep(.12,.75,dep/uR), crack = mix(.08, pow(max(0.,1.-abs(c.w*.7+b.w*.35)*3.2), 9.)*smoothstep(-.12,.1,d.w), kc*kd);
  vec3 L = uSunC*vL.x*max(dot(N,uSun),0.) + uSkyC*vL.y*(.6+.4*dot(N,uUp)) + vec3(.010,.011,.013) + uCave*(.62+.38*dot(N,uUp)+.35*b.w); vec3 l = vec3(0.);
  { vec3 k = -vR; float ld = dm; L += vec3(1.,.95,.87)*uFill*(max(dot(N,-rd),0.)*.75+.25)/(1.+ld*ld*.012/(uScale*uScale)); }
  for(int i = 0; i < 4; i++){ if(uTorchP[i].w <= 0.) continue; vec3 k = uTorchP[i].xyz - vR; float ld = length(k); k /= ld; float r = uTorchP[i].w - step(6., uTorchP[i].w)*6.; float bm = dot(-k,uTorchD[i]); L += vec3(1.,.94,.82)*r*(.5*smoothstep(.78,.985,bm)+.42*pow(smoothstep(.86,1.,bm),2.)+.07)*max(dot(N,k)*.7+.3,0.)*(.18+.82*smoothstep(.2,7.,ld))/(1.+ld*ld*.0012/(uScale*uScale)); }
  for(int i = 0; i < ${NG}; i++){ float R = uGlowP[i].w; if(R <= 0.) break; vec3 k = uGlowP[i].xyz - vR; float ld = length(k), x = ld/R; if(x > 3.2) continue; L += uGlowC[i]*(max(dot(N,k/max(ld,.01)),0.)*.8+.2)*1.15*(1.-smoothstep(1.6,3.2,x))/(1.+x*x*4.2)*smoothstep(-.12,.5,x); }          // pools of light
  { float m = max(L.r,max(L.g,L.b)); L /= 1. + .5*m*(1.-clamp(vL.y*1.5+vL.x,0.,1.)); }          // out of the daylight the brightest parts give way first: the grain of the rock stays, whatever shines on it
  if(uNV > .01){ L += uNV*.45*(vec3(.085,.095,.09) + vec3(.32,.34,.32)*(max(dot(N,-rd),0.)*.6+.4)/(1.+dm*dm*.00018)); }
  if(uFlash.w > 0.){ vec3 k = uFlash.xyz - vR; float ld = length(k); L += vec3(1.,.52,.2)*uFlash.w*max(dot(N,k/max(ld,.01))*.7+.3,0.)/(1.+ld*ld*.02); }
  if(uFoot.w > 0.){ vec3 k = vR-uFoot.xyz; float up = dot(k,uUp), r = length(k-uUp*up); L *= 1.-.62*(1.-smoothstep(.12,.55,r))*smoothstep(-1.2,-.0,up)*step(up,.4); }
  vec3 o = col*L*uExp + uOre*vein*(.06+.11*sin(uTime*1.3+vP.x*.4+vP.z*.3)*.5) + heat*(vec3(2.4,.62,.08)*crack*1.35 + vec3(.035,.006,.001));
  // Micro-wetness & mineral specular sheen from headlamp/sun/cavern bounce + crevice AO darkening for realistic geological rock!
  float ao = clamp(.58 + .42 * (v + .35), .42, 1.15);
  o *= ao;
  float wet = clamp(.28 + .42 * smoothstep(.15, .65, f.w + a.w + .3), .12, .72);
  float gl = pow(max(dot(N,normalize(uSun-rd)),0.),28.)*vL.x;
  float headSpec = pow(max(dot(N,-rd),0.), 26.) * wet * (.12 + .32 * uFill) / (1. + dm*dm*.004/(uScale*uScale));
  o += uSunC*gl*.065 + vec3(.75,.86,.98)*headSpec*uExp;
  o = mix(o, uFog.rgb, 1.-exp(-dm*uFog.w));
  if(uRing > 0.){ float g = log(max(dep,1.))*55. + b.w*1.4; o += uRingC*uRing*pow(max(0.,sin(g)),24.)*(.75+.25*sin(uTime*5.-g*2.))*(1.-smoothstep(.25,.9,fwidth(g))); }          // bands of light round a burrow, closer together the higher up: you see how fast you go
  float fd = dm*uFogD; o = mix(uFogC, o, exp(-fd*fd));
  if(uHaze > 0.) for(int i = 0; i < ${NG}; i++){ float R = uGlowP[i].w; if(R <= 0.) break; vec3 P = uGlowP[i].xyz; float q = dot(P,rd), g = 1./sqrt(max(dot(P,P)-q*q, R*R*.004)); o += uGlowC[i]*uHaze*R*g*(atan((dm-q)*g)+atan(q*g))*.026*exp(-length(P)*.18/R)*mix(.2,1.,smoothstep(.35,1.5,length(P)/R)); }          // and the haze round each: how much of its light the dust on the way to the eye throws back
  if(uFloodP[0].w > 0. || uFloodP[1].w > 0. || uFloodP[2].w > 0. || uFloodP[3].w > 0.) for(int i = 0; i < 4; i++){ float far = uFloodP[i].w; if(far <= 0.) continue; vec3 k = uFloodP[i].xyz - vR; float ld = length(k), x = ld/far; if(x >= 1.7) continue; o += (col+.03)*vec3(.85,.92,1.)*(max(dot(N,k/max(ld,.01)),0.)*.85+.3)*(1.7/(1.+x*x*2.6))*(1.-smoothstep(1.,1.7,x))*uExp; }          // floodlights: after the fog, which they cut through
  gl_FragColor = vec4(o,1.);
}` });
}
// ---------------------------------------------------------------- being in there. p: km
export const near = (p, pad = .003) => { const W = cur(); if (!W) return false; const L = W.F.list; for (let i = L.length - 1; i >= 0; i--) { const c = L[i]; if (c.layer) { if (c.near(p, pad)) return true; continue; } const r = c.R + pad, x = p.x - c.x, y = p.y - c.y, z = p.z - c.z; if (x * x + y * y + z * z < r * r) return true; } return false; };
export const rock = p => { const W = cur(); return W && !S.sea ? W.F.rock(p.x, p.y, p.z) : p.length() < M.groundAt(p); }, holeAt = d => { const W = cur(); if (!W || !W.F.list.length) return false; const T = W.P.terrain(d) - 1e-6, l = d.length(); return !!W.F.at(d.x / l * T, d.y / l * T, d.z / l * T); };
export const hit = p => rock(p) || !!mpx.inside?.(p);
export function under(p) { const P = world?.planets.get(S.F.b); return S.F.rot && P && (!P.city?.sites.at(p) || P.dugAt(p)) ? (P.terrain(p) - p.length()) * 1000 : 0; }      // metres of rock overhead, below zero in the open
// your eye keeps a hand's breadth from the rock. The camera draws nothing nearer than 5 cm, a good 9 in the corners of the picture: closer than that and you look straight through the wall of a narrow burrow. p: the eye (km), up: which way that is. Moves p, true if it did
const FAN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], ...[1, -1].flatMap(a => [1, -1].flatMap(b => [1, -1].map(c => [a * .577, b * .577, c * .577])))].map(a => new V(...a)), HAND = .13;
export function eye(p, up) {
  if (!near(p, .0002)) return false; const q = new V(), sum = new V(); let moved = false; for (let n = 0; n < 5; n++) { if (rock(p)) { p.addScaledVector(up, -.0001); moved = true; continue; } sum.set(0, 0, 0); let top = 0;
    for (const d of FAN) { const bad = k => rock(q.copy(p).addScaledVector(d, k / 1000)); if (!bad(HAND)) continue; let lo = 0, hi = HAND; for (let i = 0; i < 4; i++) { const k = (lo + hi) / 2; bad(k) ? hi = k : lo = k; } sum.addScaledVector(d, lo - HAND); top = Math.max(top, HAND - lo); }
    if (top < .012 || sum.lengthSq() < 1e-8) break; p.addScaledVector(sum.normalize(), top / 1000); moved = true; } return moved;
}
const RING = Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]), PAD = .33;
export function body(m, up) {                                // the pilot against rock and broken walls: out of the sides, and no head through the roof
  const inRock = near(m.pos), inTown = RU.near(m.pos); if (!inRock && !inTown) return; const bad = p => inRock && rock(p) || inTown && RU.solid(p), e = t1.set(-up.z, 0, up.x); if (e.lengthSq() < 1e-6) e.set(1, 0, 0); e.normalize(); const E = e.clone(), N = new V().crossVectors(up, E), q = new V(), d = new V();
  for (let n = 0; n < 3; n++) { let top = 0; const sum = t2.set(0, 0, 0); for (const [a, b] of RING) { d.copy(E).multiplyScalar(a).addScaledVector(N, b); let pen = 0; for (const h of [.62, 1.1, 1.6]) { const at = k => q.copy(m.pos).addScaledVector(up, h / 1000).addScaledVector(d, k / 1000); if (!bad(at(PAD))) continue; let lo = 0, hi = PAD; for (let i = 0; i < 4; i++) { const k = (lo + hi) / 2; bad(at(k)) ? hi = k : lo = k; } pen = Math.max(pen, PAD - lo); } if (pen) { sum.addScaledVector(d, -pen); top = Math.max(top, pen); } } if (!top || sum.lengthSq() < 1e-8) break; m.pos.addScaledVector(sum.normalize(), Math.min(top, .3) / 1000 + 1e-6); }
  if (S.jet && inRock && bad(q.copy(m.pos).addScaledVector(up, .0021))) {          // on the jetpack under an overhang: a hole is seldom dug quite upright, so slip sideways to where the shaft goes on up
    const over = o => { const r = q.copy(m.pos).addScaledVector(up, .0012).addScaledVector(d, o / 1000); return bad(r) ? 0 : room(r, up) * 1000; }, here = over(0); let best = null, k = 0;
    for (const o of [.4, .8, 1.4, 2.2, 3.2]) { for (const [a, b] of RING) { d.copy(E).multiplyScalar(a).addScaledVector(N, b); const h = over(o) - here; if (h > .8 && h > k) { k = h; best = d.clone(); } } if (best) break; }
    if (best) m.pos.addScaledVector(best, 6 * (S.dt || .016) / 1000);
  }
  if (bad(q.copy(m.pos).addScaledVector(up, .00178))) { if (m.vz > 0) m.vz = 0; for (const k of [.06, .15, .3]) if (!bad(q.copy(m.pos).addScaledVector(up, .00178 - k / 1000))) { const g = M.groundAt(m.pos); m.pos.setLength(Math.max(g, m.pos.length() - k / 1000)); break; } }
}
export function floorNormal(o) { const F = cur()?.F; if (!F?.c) return null; F.c.normal(F.hit, o); return o; }
// the ship in a hole it fits in: keep it off the walls
export function hull(p, knock) { const W = cur(); if (!W?.F.list.length) { D.free = null; return 0; } const F = W.F, l = p.length(); if (l >= W.P.terrain(p) + .004 || !F.at(p.x, p.y, p.z, .0115)) { if (D.free && l < W.P.terrain(p) - .006 && D.free.distanceTo(p) < 1 + l * .02) { const n = t1.copy(D.free).sub(p); p.copy(D.free); if (n.lengthSq() > 0) knock(n.normalize().clone(), .6); return W.F.ground(p.x, p.y, p.z, W.P.terrain(p), .0115); } D.free = null; return 0; } if (F.room(p.x, p.y, p.z) > .0032) (D.free ||= new V()).copy(p); return 0; }
export function look(from, to) { const W = cur(); if (!W) return 1; const d = t1.copy(to).sub(from), l = d.length(); if (l < 1e-9) return 1; d.divideScalar(l); return Math.min(1, Math.max(0, W.F.cast(from.x, from.y, from.z, d.x, d.y, d.z, l, .0002) - .0003) / l); }          // how much of the way from one point to another is free
export function sight(p, d, max) { const W = cur(); return W && W.F.list.length ? W.F.cast(p.x, p.y, p.z, d.x, d.y, d.z, max) : max; }
export function room(p, d) { const W = cur(); return W && W.F.list.length ? W.F.run(p.x, p.y, p.z, d.x, d.y, d.z, 0) : 0; }          // the same, but only as far as the hole goes
// deep down, a step that would end inside the rock is not taken: in there the ground would be the grass far overhead, and you would be standing on it
export function rush(m, from, dt) {
  if (S.under < 60) return speed(m, from, dt); const was = from.clone(); speed(m, from, dt); const F = cur()?.F; if (!F) return; const u = t1.copy(m.pos).normalize(), open = k => { const x = was.x + (m.pos.x - was.x) * k, y = was.y + (m.pos.y - was.y) * k, z = was.z + (m.pos.z - was.z) * k; return F.at(x + u.x * .0009, y + u.y * .0009, z + u.z * .0009) || F.at(x, y, z); };
  if (open(1)) return; let lo = 0, hi = 1; for (let i = 0; i < 12; i++) { const k = (lo + hi) / 2; open(k) ? lo = k : hi = k; } m.pos.lerpVectors(was, m.pos.clone(), lo * .98); m.v.multiplyScalar(.5); m.vz *= .5;
}
function speed(m, from, dt) {                          // in a cavern the size of a country you fall and fly in proportion, or it would take days
  if (!m.air || S.under < 60 || D.calm?.(m.pos)) return; const d = t3.copy(m.pos).sub(from), l = d.length(), s = l / dt; if (s < .0004 || l === 0) return; d.divideScalar(l); const p = t2.copy(m.pos).addScaledVector(t1.copy(m.pos).normalize(), .0009).clone(), far = room(p, d) - .002; if (far < .15) return; const want = Math.min(s * (1 + (far - .15) / .15), far * .6); if (want > s) m.pos.addScaledVector(d, (want - s) * dt);
}
// ---------------------------------------------------------------- blowing things up
const deepAt = p => { const P = world.planets.get(S.F.b); return P ? P.terrain(p) - p.length() : 0; }, dry = (p) => S.sea || !(S.F.b.key === "earth" && M.near.sea && P0(p) - S.F.b.R < 12e-4 && deepAt(p) < 2e-3), P0 = p => world.planets.get(S.F.b).terrain(p);
export const bigAt = (k, p) => sizeAt(k, deepAt(p));        // km
// my own shot went off at p, flying along d. k: which gun, see SIZE in carve.js. Says how big the hole is in km, 0 if there is none
export function blast(p, d, k, scale = 1) {
  if (!S.F.rot || S.F.b !== S.nav || !M.solid(S.F.b) || !world.planets.get(S.F.b)) return 0;
  D.shot?.(p, k);
  let deep = deepAt(p), s = D.size?.(S.F.b, p, k, deep) ?? (D.core?.(S.F.b, p, k, deep) ?? sizeAt(k, deep) / (D.hard?.(S.F.b, deep * 1e3) || 1)) * scale, r = s * (D.soft?.(S.F.b, p, s) ?? 1), c = p.clone().addScaledVector(d, r * 0.25), g = deep > -r * 0.8 && dry(p) && !keep(S.F.b, c) ? 1 : 0, town = RU.reach(c, r) || GA.reach(c, r) || NYC.reach(c, r) ? 2 : 0;
  if (!r || !g && !town) return 0;
  let e = [+c.x.toFixed(6), +c.y.toFixed(6), +c.z.toFixed(6), +(r * 1e3).toFixed(2), 1 + Math.floor(R() * 99999), g | town];
  return D.own.add(e), hitWorld(S.F.b, e, true), mp.on && tx({ t: "dig", d: e }), g && D.onBlast?.(c, r, deep * 1e3), g ? r : 0;
}
// my own shot from a hand gun: glass breaks at once, a wall gives after a few hits in the same place. hard: how much one hit counts
export function chip(p, d, hard) {
  if (!S.F.rot || S.F.b?.key !== 'earth' || S.F.b !== S.nav) return; const c = t3.copy(p).addScaledVector(d, .00008).clone(), what = RU.chip(c, d, hard) || GA.chip(c, d, hard) || NYC.chip(c, d, hard); if (!what) return; const e = [+c.x.toFixed(6), +c.y.toFixed(6), +c.z.toFixed(6), what === 1 ? .35 : +(.5 + R() * .25).toFixed(2), 1 + Math.floor(R() * 99999), what === 1 ? 8 : 2]; D.own.add(e); hitWorld(S.F.b, e, true); if (mp.on) tx({ t: 'dig', d: e });
}
// Bakersfield mends itself: every hit in these blocks is forgotten, and what it broke stands again
const mend = new Repair(); let mt = 0; export const mending = p => mend.left([p.x, p.y, p.z], Date.now());
// a world that was ripped apart comes back whole: every hole in it is forgotten (the air of its core stays)
export function wipe(b) { const W = D.worlds.get(b.key); D.asked.delete(b.key); if (!W) return; W.ev = []; W.n = null; W.ng = 0; if (!W.F) return; for (const c of [...W.F.list]) if (!c.core) { shut(c); W.F.drop(c); } W.jobs.length = 0; W.sv++; }
export function fix(b, cells, fx = true) {
  const W = D.worlds.get(b.key); if (!W) return; const is = new Set(cells), out = new Set(), left = []; for (const e of W.ev) if (is.has(cellOf(e))) out.add(e); else left.push(e); for (const k of cells) mend.c.delete(k); W.ev = left; W.n = [left.filter(e => !(e[5] & 1) && !small(e)).length, left.filter(small).length]; W.ng = left.length - W.n[0] - W.n[1];
  if (W.F) for (const k of W.F.list.filter(o => out.has(o.ev))) { const L = W.F.touching(k); shut(k); W.F.drop(k); for (const o of L) if (!o.layer) shut(o); stale(W, k); W.sv++; } M.near.dig(); RU.mend(W, out, is, fx); GA.mend(out, fx); SR.mend(is); D.fixed?.(is);
}
// the drill (burrow.js): one link of a tunnel, c its middle and r its size, km. False: this ground is not to be dug
export function bore(c, r, seed = 0) {
  if (!S.F.rot || S.F.b !== S.nav || !M.solid(S.F.b) || !world.planets.get(S.F.b) || !dry(c) || keep(S.F.b, c)) return false;
  if (deepAt(c) < -r * 0.8) return true;
  let n = [+c.x.toFixed(6), +c.y.toFixed(6), +c.z.toFixed(6), +(r * 1e3).toFixed(2), seed || TUBE + Math.floor(R() * 96000), 1];
  return hitWorld(S.F.b, n, false), mp.on && tx({ t: "dig", d: n }), true;
}
// a ship went into a building at v m/s (p: where): it comes down. True when there was one to take
export function ram(p, v) {
  if (!S.F.rot || S.F.b !== S.nav || !world.planets.get(S.F.b)) return false; const r = ramSize(v); if (!RU.reach(p, r / 1000) && !NYC.reach(p, r / 1000)) return false;
  const e = [+p.x.toFixed(6), +p.y.toFixed(6), +p.z.toFixed(6), +r.toFixed(2), 1 + Math.floor(R() * 99999), 6]; D.own.add(e); hitWorld(S.F.b, e, true); if (mp.on) tx({ t: 'dig', d: e }); return true;          // 6: buildings, rammed
}
// a ship that hit the ground at speed (impact.js): a wide, shallow crater, and whatever stood there comes down. p: where it hit, w: crater radius in metres. onGround: false when it hit a roof
export function crater(p, base, onGround = true) {
  for (; base > 60 && S.F.b && byKept(S.F.b, p, base); ) base *= 0.75;
  if (!S.F.rot || S.F.b !== S.nav || !M.solid(S.F.b) || !world.planets.get(S.F.b) || keep(S.F.b, p, base)) return;
  let w = p.clone().normalize(), send = w.clone().multiplyScalar(Math.min(P0(p), p.length())), s = dish(base, w, 1 + Math.floor(R() * 99999)), a = (r2, c, r) => {
    let u = [+r2.x.toFixed(6), +r2.y.toFixed(6), +r2.z.toFixed(6), +(c * 1e3).toFixed(2), s.seed, r];
    own.add(u), hitWorld(S.F.b, u, true), mp.on && tx({ t: "dig", d: u, b: S.nuke ? S.F.b.key : void 0 });
  };
  onGround && dry(p) && a(w.clone().multiplyScalar(send.length() + s.lift), s.r, 1), (RU.reach(send, base / 1e3) || GA.reach(send, base / 1e3) || NYC.reach(send, base / 1e3)) && a(send, base / 1e3, 2);
}
function hitWorld(b, e, fx) {
  const W = open(b), here = b === S.F.b && S.F.rot, at = t3.set(e[0], e[1], e[2]).clone(), r = e[3] / 1000, far = at.distanceTo(S.mode === 'WALK' ? S.man.pos : S.pos) * 1000, soon = here && far < 900 + e[3] * 6, c = put(W, e, soon); if (b.key === 'earth') mend.hurt(e, Date.now()); if (e[5] & 10 && W.P) { RU.blast(W, e, fx); GA.hit(W, e, fx); NYC.blast(W, e, fx); } if (e[5] & 8) return; D.onhit?.(e, fx); if (e[5] & 4 && fx && here) D.smash?.(b, at, e[3]); if (here && fx && e[3] >= 5) SR.blast(at, e[4] >= ROUND && e[5] & 1 ? e[3] / 1.6 : e[3], 1, D.own.has(e));  if (soon && c && W.F.list.includes(c)) { c.job = 1; W.jobs.unshift({ c, k: 'make' }); if (e[3] < 20) work(W, low ? 2.5 : 4); } if (!c || !here) return;          // the first few milliseconds now, the rest in the next pictures
  { const T = W.P.terrain(t4.copy(at)); if (at.length() - T > r / 2) at.setLength(T); }          // a crash crater is cut by a ball that is mostly in the air: the dirt flies from the ground
  M.near.dig(at, r, holeAt); M.marks.cut(at, r); if (!fx) return; const al = colour(W, deepAt(at) * 1000), up = at.clone().normalize(), n = Math.round(clamp(10 + e[3] * 2.4, 12, low ? 20 : 46)), v = 1 / (1 + far / 45);
  DB.burst(t1.copy(at).addScaledVector(up, r * .15).clone(), null, { n, size: clamp(.1 + e[3] * .05, .15, 40), speed: 8 + Math.min(60, e[3] * 1.3), mix: [6], glow: 0, tint: al }); for (let i = 0; i < (low ? 8 : 20); i++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), r * 1.2), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.006 + r * .4).addScaledVector(up, .002 + R() * .006), 1.2 + R() * 2, 1.5 + Math.min(12, e[3] * .5) * R(), al.map(x => Math.min(1, x * 1.7 + .04)), .8);
  snd.play('crumble', Math.min(.9, .7 * v + .02), .62 + R() * .25); if (e[3] > 12) snd.play('boom_deep2', .8 * v + .05, .7); D.flash = 26 + Math.min(4000, e[3] * e[3] * .6); D.fp = at; D.fF = b; S.shake = Math.max(S.shake, Math.min(3.5, .7 + e[3] * .05) * v);
}
const colour = (W, d) => { const [A, B] = rockOf(W.b, M.near.al), al = M.near.al || A; return d < 2 ? al : R() < .5 ? A : B; };
export function got(m) {                                     // news from the server
  if (m.t === 'dig') { const b = bodies[m.b]; if (b && ok(b, m.d)) hitWorld(b, m.d, true); } else if (m.t === 'fix') { const b = bodies[m.b]; if (b && Array.isArray(m.c)) fix(b, m.c); } else if (m.t === 'digs') { const b = bodies[m.b]; if (!b) return; const W = open(b), has = W.ids?.n === W.ev.length ? W.ids.has : new Set(W.ev.map(e => e.slice(0, 5).join())); for (const e of m.L) if (ok(b, e) && !has.has(e.slice(0, 5).join())) { has.add(e.slice(0, 5).join()); put(W, e); mend.hurt(e, Date.now()); if (e[5] & 10 && W.P) { RU.blast(W, e, false); GA.hit(W, e, false); NYC.blast(W, e, false); } } W.ids = { n: W.ev.length, has }; }          // ids: a full world comes in a hundred pieces, one after the other
}
const byKept = (b, p, w) => { if (keep(b, p, w)) return true; const [, e, n] = basis(p); for (let i = 0; i < 16; i++) { const a = i * .3927, k = (i & 1 ? .55 : 1.05) * w / 1000; if (keep(b, p.clone().addScaledVector(e, Math.cos(a) * k).addScaledVector(n, Math.sin(a) * k))) return true; } return false; };
const keep = (b, p, pad = 0) => !!D.keep?.(b, p) || (b.key === 'earth' ? kept(p) : b.key === 'moon' && !!AP.kept(p, pad));          // places that stay whole: the hand made ones, and where people landed on the Moon
const ok = (b, e) => Array.isArray(e) && e.length === 6 && e.every(Number.isFinite) && !(e[5] & 1 && keep(b, { x: e[0], y: e[1], z: e[2] }, e[4] >= ROUND ? e[3] * .62 : 0)) && e[3] > .3 && e[3] <= Math.max(cityOf(e[4], e[3] / 1000) >= 0 ? 200 : 0, e[4] >= ROUND ? ballOf(900) + 5 : 65, 1000 * sizeAt(24, b.R + 12 - Math.hypot(e[0], e[1], e[2])) * 2.5);          // a stranger cannot take half a planet away with one message
export const fresh = () => D.asked.clear();                  // joined again: ask again
// ---------------------------------------------------------------- every picture, after the planets are drawn
export function init(h, w) { hud = h; world = w; TEX = 128; grp = new THREE.Group(); grp.visible = false; mat = shader(); D.mat = mat.uniforms; { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', g.attributes.position.clone()); const m = new THREE.Mesh(g, mat); m.visible = false; grp.add(m); } w.scene.add(grp);          // never seen: it is there so warm.js learns the rock shader before the first hole
  w.hide.push(grp); RU.init(h, w); }
let seen = 0, turn = 0, wasUnder = 0, blind = false;          // blind: the camera is in a hole whose wall is not there yet
export function update(dt) {
  if (!grp) return; if ((mt -= dt) < 0) { mt = 2; if (!mp.on) { const k = mend.due(Date.now()); if (k.length) fix(bodies.earth, k); } } const b = S.F.b, rot = S.F.rot && M.isPl(b), out = S.mode === 'WALK' || S.mode === 'EVA', me = out ? S.man.pos : S.pos; if (rot && mp.on && S.navAlt < 60 && !D.asked.has(b.key)) { D.asked.set(b.key, 1); tx({ t: 'digs', b: b.key }); } const W = rot ? D.worlds.get(b.key) ? open(b) : null : null;
  if (D.W !== W) { if (D.W?.F) for (const c of D.W.F.list) shut(c); if (D.W) { D.W.jobs.length = 0; D.W.sv++; } D.W = W; } RU.update(dt, W); GA.update(dt); const eye = M.camF, u = under(me) + (out ? -1.6 : 0); S.under = rot && u > 0 && !S.sea ? u : 0; grp.visible = !!W?.F?.list.length; blind = false; let sun = 1, sky = 1;
  if (grp.visible) {
    const F = W.F, P = W.P; if (P.ready) for (let i = 0; i < F.list.length; i++) { const c = F.list[i], d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - c.R; if (c.core) continue; if (d > 1.2 && c.m && S.time > (c.cool || 0)) { if (!c.hot) c.rest(); c.hot = 0; c.cool = S.time + 4; } if (d < (c.tube ? .09 + c.r * 20 : .3 + c.r * 45)) { if (!c.V && !c.job) build(W, c); } else if (d > (c.tube ? .14 + c.r * 28 : .5 + c.r * 60) && c.mesh) shut(c); }
    if (P.ready && F.list.length) for (let k = 0; k < Math.min(10, F.list.length); k++) { const c = F.list[turn = (turn + 1) % F.list.length]; if (!c.V || c.job || !c.surf) continue; const T = T5(P, c); if (T.some((x, i) => Math.abs(x - c.T[i]) > 2e-5)) { build(W, c); for (const o of F.touching(c)) o.dirty = 1; } else if (c.sun && !c.lj && c.sun.dot(sunB(W)) < .9985) light(W, c); }          // sharper ground came in, or the sun has moved
    const home = F.at(eye.x, eye.y, eye.z); blind = !!home && !home.layer && !home.core && !home.V; work(W, blind ? 14 : W.jobs.length > 6 ? (low ? 4 : 7) : low ? 2.5 : 4); { let n = F.list.some(c => c.wait) ? 3 : 1e9; for (let i = F.list.length - 1; i >= 0 && n > 0; i--) { const c = F.list[i]; if (c.dirty && c.V && !c.job) { upload(c); n--; } } }          /* in the middle of a volley a few a picture */ if (W.skins) for (const s of W.skins) { if (s.dirty) upload(s); s.mesh?.position.set((s.x - eye.x) * 1000, (s.y - eye.y) * 1000, (s.z - eye.z) * 1000); } masks(W); grp.quaternion.copy(b.q); for (const c of F.list) if (c.mesh) c.mesh.position.set((c.x - eye.x) * 1000, (c.y - eye.y) * 1000, (c.z - eye.z) * 1000);
    const m = mat.uniforms, al = M.near.al || [.4, .38, .35], [A, B, O] = D.tint?.(b) || rockOf(b, al), up = toW(t1.copy(eye).normalize(), new V()), lit = world.lit, day = world.day; m.uQ.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(b.q)); m.uSun.value.copy(world.sunDir); m.uUp.value.copy(up); const sc = world.sun.color, k = 3 * lit * sm(up.dot(world.sunDir), -.05, .1); m.uSunC.value.set(sc.r * k, sc.g * k, sc.b * k); const at = P.atm ? .12 + day * .75 : .05 + .25 * sm(up.dot(world.sunDir), -.05, .4) * lit; m.uSkyC.value.set(at * (P.atm && b.key !== 'earth' ? 1.05 : .8), at * .92, at * (b.key === 'earth' ? 1.15 : .85));
    const te = P.u.uTint.value; m.uTop.value.set(al[0] * te.x, al[1] * te.y, al[2] * te.z); if (b.key === 'earth') m.uTop.value.set(.13, .09, .055); m.uA.value.set(...A); m.uB.value.set(...B); m.uOre.value.set(...O); m.uR.value = b.R * 1000; m.uHeat.value = Math.min(.62, sm(b.R, 900, 2600)); m.uExp.value = P.u.uExp.value; m.uTime.value = S.time % 1000; m.uDetT.value ||= detTex;
    const depthFade = Math.exp(-Math.max(0, S.under - 2) / 14);
    const K = D.dark; m.uHaze.value = sm(S.under, 1, 8); m.uFill.value = (S.under > 1 ? (S.torchOn ? .2 : .11 + .05 * depthFade) : .12) * K.fill; m.uFogD.value = K.fog; m.uFogC.value.set(...K.col); m.uScale.value = K.reach; m.uRing.value = K.ring; m.uRingC.value.set(...K.ringC);
    D.flash *= Math.exp(-dt * 7); if (D.flash > .05 && D.fF === b) { const f = toW(t2.copy(D.fp).sub(eye), t3).multiplyScalar(1000); m.uFlash.value.set(f.x, f.y, f.z, D.flash); } else m.uFlash.value.w = 0; if (out && S.view !== 1) { const f = toW(t2.copy(S.man.pos).sub(eye), t3).multiplyScalar(1000); m.uFoot.value.set(f.x, f.y, f.z, 1); } else m.uFoot.value.w = 0;
    if (S.under > 200) sun = sky = 0; else if (S.under > 0 && S.under < 90 && F.at(me.x, me.y, me.z)) { const [a, e, n] = basis(me), p = t2.copy(me).addScaledVector(a, .0012).clone(), s = sunB(W); sun = F.at(p.x, p.y, p.z) ? sees(W, p.x, p.y, p.z, s.x, s.y, s.z) : 0; sky = F.at(p.x, p.y, p.z) ? skyAt(W, p.x, p.y, p.z, a, e, n) : 0.25 * depthFade; sky *= Math.max(depthFade, sky > .5 ? .8 : depthFade); if (!seen && S.under > 3 && S.mode === 'WALK') { seen = 1; hud.hint('dig', 'Down the hole', touch ? 'Hold JUMP to fly out with the jetpack. Keep shooting the ground and it goes on, all the way through.' : `Press ${label('+jump')} in the air and hold it: jetpack. Keep shooting the ground and it goes on, all the way through.`); } } else if (S.under > 3) { sun = 0; sky = 0.08 * depthFade; }
  } else if (S.under > 3 && S.mode === 'WALK' && !S.noclip) sun = 1;
  D.sun += (sun - D.sun) * Math.min(1, dt * 7); D.sky += (sky - D.sky) * Math.min(1, dt * 5);
  if (D.sun < .995 || D.sky < .995) { world.sun.intensity *= D.sun; world.shine.intensity *= D.sky; world.amb.intensity *= (.025 + .975 * D.sky); world.lit *= (.02 + .98 * Math.max(D.sun, D.sky * .8)); world.day *= D.sky; }
  world.envK = .02 + .98 * D.sky; world.scene.environmentIntensity = .95 * world.envK;
  // Occlude sky stars when deep inside a closed burrow so they never poke through tunnel walls
  const sealSky = !S.sea && (blind || S.under > 2 && D.sky < .08);
  if (sealSky) { world.sky.group.visible = false; world.dots.visible = false; D._hidSky = 1; }
  else if (D._hidSky && !S.sea) { world.sky.group.visible = true; world.dots.visible = world.dim > .05; D._hidSky = 0; }
  { const U = mat.uniforms.uFloodP.value, wide = Math.max(1, D.dark.reach * .6); let lit = 0; for (let i = 0; i < 4; i++) { const f = D.floods[i]; if (!f || f.b !== b || !rot) { U[i].w = 0; continue; } const at = toW(t2.copy(f.p).sub(eye), t3).multiplyScalar(1000); U[i].set(at.x, at.y, at.z, f.range * wide); lit = Math.max(lit, clamp(1.6 - f.p.distanceTo(me) * 1000 / (f.range * wide), 0, 1)); } D.lit = lit; }          // how much floodlight you stand in
  const P = rot && world.planets.get(b); if (P) { const far = S.under > 1500 || blind; if (P.sky) P.sky.visible = !far; if (P.clouds) P.clouds.visible = !far; if (far) P.tiles.visible = false; } if (out && rot) through(b);
}
function through(b) {                                        // out on the other side
  if (S.under > b.R * 500) S.core = b.key; else if (S.core === b.key && S.under <= 0 && wasUnder > 0) { S.core = null; snd.play('found', .9); hud.toast(`You went right through ${b.key === "moon" ? "the Moon" : b.name}`, `${Math.round(b.R * 2).toLocaleString('en-US')} km of rock, and out on the other side.`, 'good'); } wasUnder = S.under;
}
