// build.js v3.0 - build mode: walls, roofs, platforms you can climb, lights that keep the creeping things off, the sentry gun, a beacon that calls you home and a dome that keeps the sky off. What you build stays on that world, on this computer; what stands around a beacon the others see too (outpost.js).
import * as THREE from 'three'; import * as DG from './dig.js';
import * as M from './main.js'; import { S, toW, mpx, touch } from './main.js'; import * as snd from './audio.js'; import * as SG from './sentry.js'; import * as GO from './gore.js'; import { I } from './input.js'; import { label } from './cmd.js'; import * as EA from './soundfx.js';
const FLOOD = 260, V = THREE.Vector3, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), idq = new THREE.Quaternion(), KEY = 'axle.build', MAX = 80, STEP = .56;
// w wide, h high, d deep (metres). solid: you cannot walk through it
export const MENU = 2;          // only the first two can be built by hand. The rest still stand in outposts, and where somebody built them before
export const ITEMS = [
  { k: 'sentry', name: 'Sentry gun' },
  { k: 'wall', name: 'Wall', w: 3, h: 2.4, d: .4, solid: 1, hp: 18 },
  { k: 'platform', name: 'Platform', w: 2.6, h: .5, d: 2.6, solid: 1, hp: 24 },
  { k: 'lamp', name: 'Floodlight', w: .5, h: 3.2, d: .5, solid: 1, hp: 6, light: { c: 0xdfeaff, i: 110, r: 240, keep: 15 }, clear: 9 },
  { k: 'fire', name: 'Campfire', w: 1.2, h: .4, d: 1.2, hp: 4, light: { c: 0xff8a30, i: 11, r: 22, keep: 9 }, clear: 7 },          // clear: metres of fog it burns away
  { k: 'roof', name: 'Roof', w: 3.2, h: .22, d: 3.2, solid: 1, hp: 20, lift: 2.4 },          // lift: it lies on the walls, not on the ground
  { k: 'beacon', name: 'Beacon', w: .6, h: 4.2, d: .6, solid: 1, hp: 20 },
  { k: 'dome', name: 'Shield dome', w: 1, h: .8, d: 1, solid: 1, hp: 26, dome: 7 },          // dome: metres it reaches
];
export const glows = [];                                      // other things that shine: { p, up, h metres, c, i, r }. Crystals, a fallen star, a slab
export const B = { on: false, item: 0, turn: 0, pieces: [] };
let grp, hud, ghost, panel, store = {}, body = null, aim = null, hit = null, prevL = 0, prevR = 0, pool = [];
const mats = {}, std = (n, c, o = {}) => mats[n] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .75, metalness: .25, emissive: c, emissiveIntensity: .07, ...o });
const box = (g, m, p, s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.position.set(...p); g.add(o); return o; };
let discTex; function pool_(r, col, a) { if (!discTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); discTex = new THREE.CanvasTexture(c); } const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: discTex, color: col, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.position.y = .08; return m; }
// the metal: dark plates with seams, bolts and vents, and circuits that glow in whatever colour the piece is feeling
let plate = null; function plates() {
  if (plate) return plate; const mk = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 256; return [c, c.getContext('2d')]; }, [c, x] = mk(), [e, y] = mk(), g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#59636f'); g.addColorStop(.5, '#39424d'); g.addColorStop(1, '#262d36'); x.fillStyle = g; x.fillRect(0, 0, 512, 256); y.fillStyle = '#000'; y.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '0,0,0'},${Math.random() * .06})`; x.fillRect(Math.random() * 512, Math.random() * 256, 2 + Math.random() * 40, 1); }
  const seam = (...p) => { for (const [o, s] of [[0, 'rgba(0,0,0,.75)'], [2, 'rgba(190,215,235,.28)']]) { x.strokeStyle = s; x.lineWidth = 2.4; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a + o * .5, b + o)); x.stroke(); } }; seam([0, 60], [150, 60], [186, 96], [326, 96], [362, 60], [512, 60]); seam([0, 206], [120, 206], [150, 176], [362, 176], [392, 206], [512, 206]); seam([186, 96], [186, 176]); seam([326, 96], [326, 176]); seam([70, 60], [70, 206]); seam([442, 60], [442, 206]);
  for (const a of [20, 126, 256, 386, 492]) for (const b of [22, 234]) { x.fillStyle = '#12161b'; x.beginPath(); x.arc(a, b, 6, 0, 7); x.fill(); x.fillStyle = '#8b98a6'; x.beginPath(); x.arc(a - 1, b - 1, 3.4, 0, 7); x.fill(); } for (let i = 0; i < 6; i++) { x.fillStyle = '#0d1014'; x.fillRect(88 + i * 14, 84, 7, 98); x.fillRect(346 + i * 14, 84, 7, 98); }
  x.save(); x.beginPath(); x.rect(196, 214, 120, 14); x.clip(); for (let i = 0; i < 12; i++) { x.fillStyle = i % 2 ? '#e0a12c' : '#14161a'; x.beginPath(); x.moveTo(186 + i * 14, 230); x.lineTo(200 + i * 14, 230); x.lineTo(212 + i * 14, 212); x.lineTo(198 + i * 14, 212); x.fill(); } x.restore(); x.fillStyle = 'rgba(215,232,245,.75)'; x.font = '700 15px monospace'; x.fillText('AX-1', 200, 120); x.font = '10px monospace'; x.fillText('BARRIER', 200, 134);
  y.strokeStyle = '#fff'; y.fillStyle = '#fff'; y.lineWidth = 3; const wire = (...p) => { y.beginPath(); p.forEach(([a, b], i) => y[i ? 'lineTo' : 'moveTo'](a, b)); y.stroke(); }; wire([0, 40], [160, 40], [196, 76], [316, 76], [352, 40], [512, 40]); wire([0, 226], [150, 226], [170, 196], [342, 196], [362, 226], [512, 226]); for (let i = 0; i < 3; i++) wire([200 + i * 22, 160], [200 + i * 22, 146], [212 + i * 22, 146]); y.beginPath(); y.arc(292, 130, 17, 0, 7); y.stroke(); y.beginPath(); y.arc(292, 130, 7, 0, 7); y.fill();
  const t = q => { const o = new THREE.CanvasTexture(q); o.colorSpace = THREE.SRGBColorSpace; o.anisotropy = 8; return o; }; return plate = { map: t(c), glow: t(e) };
}
const FIELD = { vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec2 v; uniform vec3 uC, uHit; uniform float uT, uP; float hx(vec2 p){ p = abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
void main(){
#include <logdepthbuf_fragment>
  vec2 p = v*6., s = vec2(1.,1.7320508), a = mod(p,s)-s*.5, b = mod(p-s*.5,s)-s*.5, g = dot(a,a)<dot(b,b) ? a : b, id = p-g; float e = smoothstep(.40,.5,hx(g)), n = fract(sin(dot(id,vec2(12.98,78.2)))*43758.5);
  float scan = smoothstep(.16,0.,abs(fract(v.y*.5-uT*.23)-.5)), edge = smoothstep(.12,0.,.6-abs(v.y))+smoothstep(.12,0.,1.3-abs(v.x)), r = length(v-uHit.xy), hit = exp(-uHit.z*3.2)*(exp(-pow((r-uHit.z*2.2)*6.,2.))*2.2+exp(-r*r*26.)*2.5);
  float on = step(n*.999, uP*1.08)*(uP > .55 ? 1. : .35+.65*step(.35,fract(sin(floor(uT*17.)+n*9.)*431.7))); float k = (.035+e*(.26+.24*sin(uT*1.7+n*6.28))+scan*(.09+e*.5)+edge*.5+hit*(.35+e))*on; gl_FragColor = vec4(uC*k*2.1,1.);
}` };
// a dome of light: you see its edge, and it lights up where something hits it
const domeMat = u => new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 n, e, l; varying float w; void main(){ l = normalize(position); vec4 m = modelViewMatrix*vec4(position,1.); w = length(m.xyz); n = normalize(normalMatrix*normal); e = normalize(-m.xyz); gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 n, e, l; varying float w; uniform vec4 uHit; uniform float uT, uP; float hx(vec2 p){ p = abs(p); return max(dot(p,vec2(.5,.8660254)),p.x); }
void main(){
#include <logdepthbuf_fragment>
  vec2 q = vec2(atan(l.x,l.z)*(.35+.65*sqrt(max(0.,1.-l.y*l.y))),asin(clamp(l.y,-1.,1.)))*9., s = vec2(1.,1.7320508), a = mod(q,s)-s*.5, b = mod(q-s*.5,s)-s*.5, g = dot(a,a)<dot(b,b)?a:b;
  float rim = pow(1.-abs(dot(n,e)),3.), cell = smoothstep(.43,.5,hx(g)), wave = smoothstep(.05,0.,abs(fract(l.y*.7-uT*.05)-.5)), d = acos(clamp(dot(l,normalize(uHit.xyz)),-1.,1.)), hit = exp(-uHit.w*2.4)*(exp(-pow((d-uHit.w*1.1)*9.,2.))+exp(-d*d*60.)*2.);
  float foot = smoothstep(.10,0.,abs(l.y)); float k = (rim*.13+cell*(.006+rim*.05)+wave*cell*.022+foot*.05+hit*(.2+cell*1.2))*uP*smoothstep(.3,4.5,w); gl_FragColor = vec4(vec3(.32,.95,1.25)*k,1.); }` });
export const ripple = (q, p) => { const u = q.m?.sky; if (!u) return; const L = local(q, p); u.uHit.value.set(L.x, L.y, -L.z, 0).normalize(); u.uHit.value.w = 0; };
// the domes that are on, and the beacons of every world: yours from the store, and what others built (outpost.js)
export const domes = () => B.pieces.filter(q => q.it.dome && q.hp > 0);
export const others = { list: () => [], changed: () => { } };
export function beacons() { const L = []; for (const k in store) { let n = 0; for (const e of store[k]) if (e[0] === 'beacon') L.push({ body: k, p: new V(e[1], e[2], e[3]), n: ++n, mine: 1, h: new V(e[4], e[5], e[6]) }); } return [...L, ...others.list()]; }
export const saved = () => store;
export function home(p, r = 4) { let best = null, d = r; for (const q of B.pieces) if (q.it.k === 'beacon' && !q.far) { const l = q.p.distanceTo(p); if (l < d) { d = l; best = q; } } return best; }          // your nearest beacon on this world, within r km
function make(it) {
  const g = new THREE.Group(), { w, h, d, k } = it;
  if (k === 'wall' || k === 'platform') {
    const P = plates(), C = g.col = new THREE.Color(.25, 1.35, 1.9), arm = new THREE.MeshStandardMaterial({ map: P.map, emissiveMap: P.glow, emissive: C, emissiveIntensity: 1, roughness: .42, metalness: .55 }), lit = g.lit = new THREE.MeshBasicMaterial({ color: C }), dark = std('gun', 0x20262e, { roughness: .4, metalness: .7 }), rim = std('rim', 0x8a97a5, { roughness: .3, metalness: .8 }); g.arm = arm; const f = (m, p, s, r) => { const o = box(g, m, p, s); if (r) o.rotation.set(...r); return o; };
    if (k === 'wall') {
      f(dark, [0, .09, 0], [w, .18, d]); f(rim, [0, .19, 0], [w - .3, .03, d - .12]); for (let i = 0; i < 3; i++) f(arm, [(i - 1) * .87, .63, 0], [.85, .84, .2]); f(rim, [0, 1.07, 0], [w - .36, .05, .26]); f(lit, [0, 1.105, 0], [w - .5, .02, .06]); f(dark, [0, h - .06, 0], [w - .2, .12, .22]); f(lit, [0, h - .13, 0], [w - .5, .02, .06]);
      for (const s of [-1, 1]) { f(dark, [s * (w / 2 - .11), h / 2, 0], [.22, h, .3]); f(rim, [s * (w / 2 - .11), h - .02, 0], [.26, .08, .34]); for (const z of [-1, 1]) { f(lit, [s * (w / 2 - .11), 1.25, z * .152], [.035, 1.9, .012]); f(dark, [s * (w / 2 - .11), .3, z * .2], [.16, .62, .12], [z * -.28, 0, 0]); } }
      const u = g.fu = { uC: { value: C }, uHit: { value: new V(0, 0, 9) }, uT: { value: 0 }, uP: { value: 1 } }, fm = new THREE.Mesh(new THREE.PlaneGeometry(w - .42, 1.18), new THREE.ShaderMaterial({ uniforms: u, ...FIELD, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); fm.position.y = 1.7; fm.userData.whole = 1; g.add(fm);
    } else {
      f(dark, [0, h - .1, 0], [w, .2, d]); for (const x of [-1, 1]) for (const z of [-1, 1]) f(arm, [x * w / 4, h - .035, z * d / 4], [w / 2 - .05, .08, d / 2 - .05]); for (const s of [-1, 1]) { f(lit, [s * (w / 2 + .004), h - .1, 0], [.012, .035, d - .3]); f(lit, [0, h - .1, s * (d / 2 + .004)], [w - .3, .035, .012]); } for (const x of [-1, 1]) for (const z of [-1, 1]) { f(rim, [x * (w / 2 - .2), .16, z * (d / 2 - .2)], [.12, .34, .12]); f(dark, [x * (w / 2 - .2), .03, z * (d / 2 - .2)], [.36, .06, .36]); } const q = pool_(1.7, 0x2fb8ff, .3); q.userData.whole = 1; g.add(q);
    }
  }
  else if (k === 'roof') {
    const P = plates(), C = g.col = new THREE.Color(.25, 1.35, 1.9), arm = g.arm = new THREE.MeshStandardMaterial({ map: P.map, emissiveMap: P.glow, emissive: C, emissiveIntensity: 1, roughness: .42, metalness: .55 }), lit = g.lit = new THREE.MeshBasicMaterial({ color: C }), dark = std('gun', 0x20262e, { roughness: .4, metalness: .7 }), rim = std('rim', 0x8a97a5, { roughness: .3, metalness: .8 });
    box(g, dark, [0, .08, 0], [w, .14, d]); for (const x of [-1, 0, 1]) box(g, arm, [x * w / 3, .17, 0], [w / 3 - .05, .07, d - .08]); for (const s of [-1, 1]) { box(g, rim, [s * (w / 2 - .04), .13, 0], [.1, .2, d]); box(g, rim, [0, .13, s * (d / 2 - .04)], [w, .2, .1]); box(g, lit, [s * w / 4, .004, 0], [.05, .012, d - .7]); }
  }
  else if (k === 'beacon') {
    const m = std('post', 0x333a44), r = std('rim', 0x8a97a5, { roughness: .3, metalness: .8 }); box(g, m, [0, .1, 0], [.62, .2, .62]); for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, l = box(g, r, [Math.cos(a) * .3, .85, Math.sin(a) * .3], [.05, 1.7, .05]); l.rotation.set(Math.sin(a) * -.3, 0, Math.cos(a) * .3); } box(g, m, [0, 2, 0], [.13, 3.8, .13]); box(g, std('gun', 0x20262e, { roughness: .4, metalness: .7 }), [0, 1.25, -.16], [.34, .46, .2]); box(g, r, [0, 3.2, 0], [1.1, .035, .035]); box(g, r, [0, 2.9, 0], [.75, .035, .035]); const dish = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 6, 0, 6.283, 0, 1), new THREE.MeshStandardMaterial({ color: 0xaab4be, roughness: .4, metalness: .5, side: THREE.DoubleSide })); dish.position.set(0, 2.45, .2); dish.rotation.x = -1.2; g.add(dish);
    g.lens = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.2, .3) })); g.lens.position.y = h - .05; g.add(g.lens); if (!discTex) pool_(1, 0, 0); g.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: discTex, color: new THREE.Color(2.6, .75, .2), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); g.halo.position.y = h - .05; g.add(g.halo); g.spill = pool_(7, 0xff6a24, .2); g.spill.userData.whole = 1; g.add(g.spill);
  }
  else if (k === 'dome') {
    const m = std('gun', 0x20262e, { roughness: .4, metalness: .7 }), r = std('rim', 0x8a97a5, { roughness: .3, metalness: .8 }); const base = new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, .3, 8), m); base.position.y = .15; g.add(base); for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + .785, o = box(g, r, [Math.cos(a) * .42, .32, Math.sin(a) * .42], [.09, .6, .09]); o.rotation.y = -a; } g.core = new THREE.Mesh(new THREE.SphereGeometry(.19, 18, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 2.4, 2.8) })); g.core.position.y = .56; g.add(g.core); const q = pool_(3.2, 0x40d8ff, .16); q.userData.whole = 1; g.add(q);
    const u = g.sky = { uHit: { value: new THREE.Vector4(0, 1, 0, 9) }, uT: { value: 0 }, uP: { value: 0 } }, o = new THREE.Mesh(new THREE.SphereGeometry(it.dome, 48, 20, 0, 6.2832, 0, 1.72), domeMat(u)); o.userData.whole = 1; o.renderOrder = 8.5; g.add(o);
  }
  else if (k === 'lamp') { box(g, std('post', 0x333a44), [0, h / 2, 0], [.14, h, .14]); box(g, std('post', 0x333a44), [0, .08, 0], [.7, .16, .7]); box(g, std('post', 0x333a44), [0, h, -.05], [.7, .34, .24]); const l = box(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.9, 3.4) }), [0, h, -.18], [.56, .22, .04]); l.userData.lens = 1; l.material.color.setRGB(7, 8, 9.5); g.add(pool_(16, 0xb8d0f8, .3)); }
  else if (k === 'fire') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; box(g, std('stone', 0x4a4440), [Math.cos(a) * .55, .1, Math.sin(a) * .55], [.3, .2, .3]).rotation.y = -a; } for (let i = 0; i < 3; i++) { const l = box(g, std('log', 0x4a2d18), [0, .2, 0], [.14, .14, .95]); l.rotation.y = i * 1.05; } g.flames = []; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.17 - i * .012, .6, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7 - i * .05, .5 + i * .1, .07), transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.set((i % 3 - 1) * .14, .5, (i % 2 - .5) * .2); g.add(f); g.flames.push(f); } g.add(pool_(7, 0xff7020, .24)); }
  return g;
}
export const keep = () => { if (body) store[body] = B.pieces.filter(p => !p.far).map(p => [p.it.k, ...p.p.toArray().map(v => +v.toFixed(7)), ...p.h.toArray().map(v => +v.toFixed(4))]); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { } if (body) others.changed(body); };
// far: somebody else built it
export function add(k, p, h, far) { const it = ITEMS.find(i => i.k === k); if (!it || !it.w) return; const up = p.clone().normalize(), f = h.clone().addScaledVector(up, -h.dot(up)).normalize(), m = make(it); grp.add(m); const q = { it, hp: it.hp, p: p.clone(), h: f, r: new V().crossVectors(f, up).normalize(), up, m, far, on: S.time }; B.pieces.push(q); return q; }
function load(key) { for (const p of B.pieces) p.m.removeFromParent(); B.pieces.length = 0; body = key; for (const [k, a, b, c, d, e, f] of store[key] || []) add(k, new V(a, b, c), new V(d, e, f)); for (const q of B.pieces) q.on = -99; }
export const drop = q => { const i = B.pieces.indexOf(q); if (i >= 0) { q.m.removeFromParent(); B.pieces.splice(i, 1); } };

// ---------------------------------------------------------------- being solid. p is a position in km; answers are in the piece's own metres
const local = (q, p) => { t1.copy(p).sub(q.p).multiplyScalar(1000); return { x: t1.dot(q.r), y: t1.dot(q.up), z: t1.dot(q.h) }; };
function push(p, pad, low = 0, high = 1.7) {                  // shoves p out of whatever it is standing in, returns which way
  let out = null; for (const q of B.pieces) { if (!q.it.solid || q.it.k === 'roof') continue; if (q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p), hw = q.it.w / 2 + pad, hd = q.it.d / 2 + pad; if (Math.abs(L.x) >= hw || Math.abs(L.z) >= hd || L.y + low > q.it.h - STEP || L.y + high < 0) continue;
    const ox = hw - Math.abs(L.x), oz = hd - Math.abs(L.z), n = ox < oz ? t2.copy(q.r).multiplyScalar(Math.sign(L.x) || 1) : t2.copy(q.h).multiplyScalar(Math.sign(L.z) || 1); p.addScaledVector(n, Math.min(ox, oz) / 1000); out = n.clone(); }
  return out;
}
function floor(p, g) {                                       // the height to stand on: the ground, or a deck you are on top of or can step up to
  let best = g; for (const q of B.pieces) { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p); if (Math.abs(L.x) > q.it.w / 2 || Math.abs(L.z) > q.it.d / 2 || L.y < q.it.h - STEP) continue; const top = q.p.length() + q.it.h / 1000; if (top > best) best = top; } return best;
}
const inside = p => B.pieces.some(q => { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) return false; const L = local(q, p); return Math.abs(L.x) < q.it.w / 2 && Math.abs(L.z) < q.it.d / 2 && L.y > 0 && L.y < q.it.h; });
export const lightNear = p => B.pieces.find(q => q.it.light && q.p.distanceTo(p) * 1000 < q.it.light.keep)?.p || null;
// what they make of a place: is there a light, and does something stand around it
export const lair = p => { let light = false, n = 0; for (const q of B.pieces) { const d = q.p.distanceTo(p) * 1000; if (d > 40) continue; if (q.it.light) light = true; if (q.it.k === 'wall' && d < 14) n++; if (q.it.dome) n += 9; } return { light, shut: n > 2 || SG.here().some(s => s.p.distanceTo(p) < .03) }; };
export const creatureWall = (p, r) => { for (const q of domes()) { const d = t3.copy(p).sub(q.p), l = d.length() * 1000, R = q.it.dome + r; if (l < R && l > R - 2.5) { p.addScaledVector(d.normalize(), (R - l) / 1000); if (S.time - (q.hitT ?? -9) > .5) { q.hitT = S.time; ripple(q, p); EA.at('dome_hit', p, .4, 14, .7); } return d.clone(); } } return push(p, r * .7, 0, 1); };          // what crawls does not come through a dome
// a roof you jump against
function ceiling(m) { if (m.vz <= 0) return; for (const q of B.pieces) { if (q.it.k !== 'roof' || q.p.distanceToSquared(m.pos) > 25e-6) continue; const L = local(q, m.pos); if (Math.abs(L.x) < q.it.w / 2 && Math.abs(L.z) < q.it.d / 2 && L.y > -1.85 && L.y < -.4) { m.vz = 0; m.pos.addScaledVector(q.up, (-1.85 - L.y) / 1000); } } }

// ---------------------------------------------------------------- being shot. n: how hard, dir: which way the shot flew
function hurt(q, n, at, dir) {
  if (!q || q.hp <= 0) return false; q.hp -= n; q.hitT = S.time; const k = q.hp / q.it.hp, v = 1 / (1 + q.p.distanceTo(M.camF) * 50); if (q.m.fu && at) { const L = local(q, at); q.m.fu.uHit.value.set(-L.x, L.y - 1.7, 0); }
  if (at) M.gun.S.spark(at, t2.copy(dir || q.up).multiplyScalar(-3).addScaledVector(q.up, 2), n > 3 ? 14 : 5, 5); if (S.time - (hurt.t || 0) > .07) { hurt.t = S.time; snd.play('clang', .4 * v, 1.2 + Math.random() * .5); if (q.m.fu && k > .2) snd.play('impact', .25 * v, 1.9); } if (q.hp > 0) return true;
  const i = B.pieces.indexOf(q); if (i < 0) return true; B.pieces.splice(i, 1); if (hit === q) hit = null; const mid = q.p.clone().addScaledVector(q.up, q.it.h / 2000);
  if (q.m.arm) { const s = new THREE.Group(); q.m.add(s); for (let i = 0; i < 16; i++) box(s, i % 3 ? q.m.arm : q.m.lit, [(Math.random() - .5) * q.it.w * .9, Math.random() * q.it.h, (Math.random() - .5) * q.it.d], [.12 + Math.random() * .4, .1 + Math.random() * .3, .03 + Math.random() * .07]).rotation.set(Math.random() * 6, Math.random() * 6, 0); }          // plates and splinters
  GO.apart(q.m, mid, 1.1, dir, null, 40, 0); M.gun.S.boom(mid, q.up, 1.15); for (let i = 0; i < 3; i++) M.gun.S.spark(mid, t2.copy(q.up).multiplyScalar(5), 16, 9); M.gun.S.smoke(q.p, 7, 1.8, .5); snd.play('bd_explode1', .55 * v, 1.15); snd.play('crumble', .7 * v, .9); snd.play('cut', .5 * v, .7); S.shake = Math.max(S.shake, 1.4 * v); q.m.removeFromParent(); keep(); return true;
}
export function ray(p, q) {                                    // the first piece a shot from p to q runs into, however thin: { q, k } with k from 0 to 1
  let best = null, bk = 1.0001; for (const w of B.pieces) { if (w.p.distanceTo(p) > p.distanceTo(q) + .005) continue; const a = local(w, p), b = local(w, q), d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }; let lo = 0, hi = 1; for (const [c, m, n] of [['x', -w.it.w / 2, w.it.w / 2], ['y', 0, w.it.h], ['z', -w.it.d / 2, w.it.d / 2]]) { if (Math.abs(d[c]) < 1e-9) { if (a[c] < m || a[c] > n) lo = 2; continue; } const s = (m - a[c]) / d[c], e = (n - a[c]) / d[c]; lo = Math.max(lo, Math.min(s, e)); hi = Math.min(hi, Math.max(s, e)); } if (lo <= hi && lo < bk) { bk = lo; best = w; } } return best && { q: best, k: bk };
}
export const struck = (q, p, dir, n) => hurt(q, n, p, dir);
export function blast(p, r, n) { for (const q of [...B.pieces]) { const mid = t3.copy(q.p).addScaledVector(q.up, q.it.h / 2000).clone(), d = Math.max(0, mid.distanceTo(p) * 1000 - 1.2); if (d < r) hurt(q, n * (1 - d / r), null, mid.sub(p).normalize()); } }

// ---------------------------------------------------------------- building
function look() {                                             // where the thing would go: the first ground or deck your eye meets
  const d = t3.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); const eye = M.camF.clone(), p = new V(); let found = false;
  if (S.under > 1.5) {                                      // down a burrow: as far as the wall your eye meets, then down to the floor below that
    let s = 1.2; for (; s < 40; s += .25) if (DG.rock(p.copy(eye).addScaledVector(d, s / 1000))) break; p.copy(eye).addScaledVector(d, Math.max(1.2, s - .8) / 1000); p.setLength(Math.max(M.groundAt(p), floorTop(p))); return { p, h: S.man.h.clone().applyAxisAngle(p.clone().normalize(), B.turn * Math.PI / 4) };
  }
  for (let s = 1.2; s < 15; s += .25) { p.copy(eye).addScaledVector(d, s / 1000); if (p.length() <= (mpx.floor || floor)(p, M.groundAt(p))) { found = true; break; } }
  const up = p.clone().normalize(); if (!found) p.copy(S.man.pos).addScaledVector(S.man.h, .006); p.setLength(Math.max(mpx.floor?.(p, M.groundAt(p)) ?? M.groundAt(p), floorTop(p)));
  let h = S.man.h.clone().applyAxisAngle(up, B.turn * Math.PI / 4); const it = ITEMS[B.item];
  if (it.lift) {                                             // a roof lies on the nearest wall, edge to edge with the roof beside it
    let q = null, d = 4.2; for (const w of B.pieces) if (w.it.k === 'roof' || w.it.k === 'wall') { const l = w.p.distanceTo(p) * 1000 - (w.it.k === 'roof' ? .8 : 0); if (l < d) { d = l; q = w; } }
    if (q?.it.k === 'roof') { const L = local(q, p), a = Math.abs(L.x) > Math.abs(L.z); h = q.h.clone(); p.copy(q.p).addScaledVector(a ? q.r : q.h, Math.sign(a ? L.x : L.z) * it.w / 1000); p.setLength(q.p.length()); }
    else if (q) { const L = local(q, p); h = q.h.clone(); p.copy(q.p).addScaledVector(q.h, (Math.sign(L.z) || 1) * (it.d / 2 - .2) / 1000); p.setLength(q.p.length() + q.it.h / 1000); }
    else p.setLength(M.groundAt(p) + it.lift / 1000);
  }
  return { p, h };
}
const floorTop = p => { let best = 0; for (const q of B.pieces) { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p); if (Math.abs(L.x) <= q.it.w / 2 && Math.abs(L.z) <= q.it.d / 2) best = Math.max(best, q.p.length() + q.it.h / 1000); } return best; };
function aimed() { const d = t3.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); let best = null, bk = .93; for (const q of B.pieces) { const to = q.p.clone().addScaledVector(q.up, q.it.h / 2000).sub(M.camF), l = to.length() * 1000, k = to.normalize().dot(d); if (l < 18 && k > bk) { bk = k; best = q; } } return best; }
export function place() {
  if (!B.on || S.mode !== 'WALK' || S.hop) return; const it = ITEMS[B.item];
  if (it.k === 'sentry') return SG.build(aim); if (B.pieces.length >= MAX) return hud.toast(`${MAX} pieces is the limit here`, 'Remove some first.'); if (!aim) return; if (it.solid && !it.lift && Math.hypot(...Object.values(local({ p: aim.p, r: aim.h.clone().cross(aim.p).normalize(), up: aim.p.clone().normalize(), h: aim.h }, S.man.pos)).filter((_, i) => i !== 1)) < .5) return hud.toast('You are standing there');
  add(it.k, aim.p, aim.h); keep(); snd.play('t_set', .6, 1.2); if (it.k === 'beacon') EA.at('beacon', aim.p, .8, 20); if (it.k === 'dome') EA.at('dome_up', aim.p, .8, 20); M.gun.S.smoke(aim.p, 4, 1.2, .35);
}
export const sentry = () => { if (S.mode === 'WALK' && !S.hop) SG.build(look()); };          // the quick key: no build mode, same place. It shares Y with the ship's next target
export function removePiece() { if (!B.on || !hit) return; const i = B.pieces.indexOf(hit); if (i < 0) return; if (hit.far) return; hit.m.removeFromParent(); M.gun.S.smoke(hit.p, 5, 1.4, .4); B.pieces.splice(i, 1); hit = null; keep(); snd.play('crumble', .5, 1.3); }
export function select(i) { if (i >= 0 && i < MENU) { B.item = i; draw(); snd.play('click', .7); } }
export const cycle = d => select((B.item + d + MENU) % MENU);
export function rotate() { B.turn = (B.turn + 1) % 8; snd.play('click', .5); }
export function toggle(on = !B.on) {
  if (on && S.sea) return hud.toast('Not under water', 'Swim up and build on land.');
  if (on && (S.mode !== 'WALK' || S.hop || S.dead)) return hud.toast('Build on a world', `Land, step outside, then press ${label('build')}.`);
  B.on = on; S.building = on; prevL = prevR = 1; if (ghost) ghost.visible = false; draw(); snd.play(on ? 'map' : 'close', .6);
}
function draw() {
  panel.style.display = B.on ? 'block' : 'none'; if (!B.on) return;
  panel.innerHTML = `<div class="row">${ITEMS.slice(0, MENU).map((it, i) => `<button data-b="${i}" class="${i === B.item ? 'on' : ''}"><u>${i + 1}</u>${it.name}</button>`).join('')}</div><div class="row act"><button data-b="place" class="go">PLACE</button><button data-b="turn">TURN</button><button data-b="remove">REMOVE</button><button data-b="done">DONE</button></div>${touch ? '' : `<p>click to place &middot; right click removes what you look at &middot; R turns &middot; ${label('build')} done</p>`}`;
}
export function spare() { const g = new THREE.Group(); for (const it of ITEMS) if (it.w) g.add(make(it)); return g; }
export function init(h, w) {
  hud = h; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 30, 1.5); w.scene.add(l); pool.push(l); }
  const css = document.createElement('style'); css.textContent = `#build{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:5;display:none;text-align:center;font:700 11px "JetBrains Mono",monospace;color:#bcd7e8;white-space:nowrap}
#build .row{display:flex;gap:5px;justify-content:center;margin-top:5px}#build button{pointer-events:auto;font:700 11px "JetBrains Mono",monospace;color:#cfe6f4;background:rgba(4,10,18,.78);border:1px solid #1f4a6b;border-radius:5px;padding:7px 10px;cursor:pointer}#build button.on{border-color:#f26822;color:#ffb184;background:rgba(60,26,8,.85)}#build button u{text-decoration:none;opacity:.55;margin-right:6px}#build .act button.go{background:#56f09a;color:#04111c;border:0}#build p{margin:6px 0 0;text-shadow:0 1px 3px #000}
body.building #prompt,body.building #horde{display:none!important}body.touch #build{bottom:auto;top:164px}@media(max-width:700px){#build{white-space:normal;width:96vw}#build .row{flex-wrap:wrap}}`;
  document.head.append(css); panel = Object.assign(document.createElement('div'), { id: 'build' }); document.body.append(panel);
  panel.addEventListener('pointerdown', e => { const b = e.target.closest('[data-b]')?.dataset.b; e.stopPropagation(); e.preventDefault(); if (b === 'place') place(); else if (b === 'turn') rotate(); else if (b === 'remove') removePiece(); else if (b === 'done') toggle(false); else if (b !== undefined) select(+b); });
  // being solid, to the pilot, the ship and every bullet
  const walls = mpx.walls, ins = mpx.inside; mpx.walls = (m, ...a) => push(m.pos, .34) || walls?.(m, ...a); mpx.inside = p => inside(p) || ins?.(p); mpx.floor = floor; mpx.home = p => home(p); mpx.built = m => { ceiling(m); push(m.pos, .34); const l = m.pos.length(), f = floor(m.pos, 0); if (f > l && f - l < .0006 && m.vz <= 0) { m.pos.setLength(f); m.air = false; m.vz = 0; } }; mpx.struck = struck; mpx.wallRay = ray; mpx.blast = blast; mpx.shipWall = p => push(p, 2.6, -.2, 2);
}
// a beacon: a slow double flash, seen from far off, and a soft note when you are near
function blink(q) { const t = (S.time + (q.p.x * 977 % 3 + 3) % 3) % 3.2, k = Math.max(Math.exp(-t * 5), t > .36 ? Math.exp(-(t - .36) * 4) * .7 : 0), d = q.p.distanceTo(M.camF) * 1000; q.m.lens.material.color.setRGB(.5 + 7 * k, .1 + 1.9 * k, .05 + .4 * k); q.m.halo.scale.setScalar((1.6 + d * .022) * (.35 + k)); q.m.halo.material.opacity = Math.min(1, k * 1.15); q.m.spill.material.opacity = .26 * k; if (t < .1 && q.t > 1 && d < 90) EA.at('beacon', q.p, .3, 16); q.t = t; }
function shield(q, dt) { const u = q.m.sky, k = Math.min(1, (S.time - q.on) / 1.6); u.uT.value = S.time; u.uP.value = k * (.92 + .08 * Math.sin(S.time * 1.9)); u.uHit.value.w += dt; q.m.core.material.color.setRGB(.4, 1.9 + .5 * Math.sin(S.time * 2.3), 2.5); EA.hum('dome' + B.pieces.indexOf(q), 'dome_hum', q.p, .16, 1, 6); }
export function update(dt) {
  if (!grp) return; const key = S.F.rot ? S.F.b?.key : null;
  if (key !== body) load(key);
  if (B.on && (S.sea || S.mode !== 'WALK' || S.dead)) toggle(false);
  document.body.classList.toggle('building', B.on);
  const f = S.F.rot ? S.F.b.q : idq;
  for (const q of B.pieces) { const near = q.p.distanceTo(M.camF) < 1.5; q.m.visible = near; if (!near) continue; M.gun.toCam(q.p, q.m.position); M.lookQ(q.h, q.up, q.m.quaternion); q.m.quaternion.premultiply(f); if (q.m.col) { const k = Math.max(0, q.hp / q.it.hp), bad = k < .3 ? (Math.sin(S.time * 22) > -.2 ? 1 : .15) : k < .6 ? .75 + .25 * Math.sin(S.time * 9) : 1, fl = Math.max(0, 1 - (S.time - (q.hitT ?? -9)) * 5); q.m.col.setRGB(k > .6 ? .25 : 2.1, k > .6 ? 1.35 : k > .3 ? .95 : .22, k > .6 ? 1.9 : .12).multiplyScalar(bad * (1 + fl * 1.6)); q.m.arm.emissive.copy(q.m.col); q.m.lit.color.copy(q.m.col); if (q.m.fu) { q.m.fu.uT.value = S.time; q.m.fu.uP.value = Math.max(0, (k - .18) / .82); q.m.fu.uHit.value.z += dt; } if (k < .45 && Math.random() < dt * 7) M.gun.S.spark(t2.copy(q.p).addScaledVector(q.r, (Math.random() - .5) * q.it.w / 1000).addScaledVector(q.up, Math.random() * q.it.h / 1000).clone(), t1.copy(q.up).multiplyScalar(2), 4, 3); } if (q.m.lens) blink(q); if (q.m.sky) shield(q, dt); if (q.m.flames) q.m.flames.forEach((o, i) => { const k = 1 + Math.sin(S.time * (9 + i * 2.3) + i) * .22 + Math.sin(S.time * 23 + i * 5) * .1; o.scale.set(1, k, 1); o.position.y = .2 + .3 * k; o.rotation.y = S.time * (i % 2 ? 2 : -2); }); }
  // the four nearest lamps and fires give real light
  const lamps = [...B.pieces.filter(q => q.it.light && q.m.visible), ...glows].sort((a, b) => a.p.distanceToSquared(M.camF) - b.p.distanceToSquared(M.camF));
  DG.D.floods = lamps.filter(q => q.it?.k === 'lamp').slice(0, 4).map(q => ({ p: q.p.clone().addScaledVector(q.up, q.it.h / 1000), range: FLOOD, b: S.F.b }));          // and light the rock down a burrow (dig.js): the terrain and the walls know no three.js lamps
  pool.forEach((l, i) => { const q = lamps[i]; if (!q) { l.intensity = 0; return; } if (!q.it) { l.color.set(q.c); l.distance = q.r; l.intensity = q.i; return void M.gun.toCam(t2.copy(q.p).addScaledVector(q.up, q.h / 1000), l.position); } const L = q.it.light; l.color.set(L.c); l.distance = L.r; l.intensity = L.i * (S.dim ?? 1) * (q.it.k === 'fire' ? .85 + Math.sin(S.time * 13 + i) * .1 + Math.random() * .1 : 1); M.gun.toCam(t2.copy(q.p).addScaledVector(q.up, (q.it.k === 'fire' ? .9 : q.it.h) / 1000), l.position); });
  if (!B.on) { if (ghost) ghost.visible = false; return; }
  if (I.lmb && !prevL) place(); if (I.free && !prevR) removePiece(); prevL = I.lmb; prevR = I.free; if (!B.on) return;
  aim = look(); hit = aimed(); const it = ITEMS[B.item];
  if (ghost?.userData.k !== it.k) { ghost?.removeFromParent(); ghost = it.w ? make(it) : SG.model(); if (ghost) { const g = new THREE.MeshBasicMaterial({ color: 0x56f09a, transparent: true, opacity: .34, depthWrite: false }); ghost.traverse(o => { if (o.isMesh) o.material = g; }); ghost.userData.k = it.k; ghost.userData.mat = g; g.opacity = it.k === 'sentry' ? .72 : .34; grp.add(ghost); } }
  if (ghost) { const at = it.k === 'sentry' ? SG.spot(aim) || aim : aim; ghost.userData.mat.color.set(it.k !== 'sentry' ? 0x56f09a : SG.ready() ? 0x08c455 : 0xe0281c); ghost.visible = true; M.gun.toCam(at.p, ghost.position); M.lookQ(at.h, t2.copy(at.p).normalize(), ghost.quaternion); ghost.quaternion.premultiply(f); }
}
