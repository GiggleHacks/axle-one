// undercity.js v1.0 - what the cities deep inside the worlds look like: terraced keeps on pillars of rock, rows of arched windows, crowds with candles, chains from the roof, bridges, and molten gold at the bottom of it all. citylaw.js says where everything stands
// Metres, zero on the plaza. Every terrace is a mesh of its own, so it can come down
import * as THREE from 'three'; import { NOISE } from './gnosis-fx.js'; import * as L from './citylaw.js'; import { low } from './main.js';
const V = THREE.Vector3, C = THREE.Color, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, { LAVA, MID, RAD, rng } = L;
// haze, light in the windows (two kinds), the melt, stone. The painting is the first; the others are the same night in another country
const LOOKS = [
  { haze: [.058, .0085, .052], a: [.95, .06, .8], b: [1, .3, .025], melt: [1, .3, .025], stone: [.27, .165, .2] },
  { haze: [.012, .017, .068], a: [.14, .22, 1], b: [1, .34, .045], melt: [1, .4, .06], stone: [.16, .18, .25] },
  { haze: [.056, .01, .04], a: [1, .06, .36], b: [1, .32, .03], melt: [1, .25, .04], stone: [.23, .16, .2] },
  { haze: [.007, .03, .042], a: [.05, .62, .6], b: [1, .36, .045], melt: [1, .44, .07], stone: [.14, .19, .2] },
  { haze: [.05, .014, .008], a: [1, .09, .02], b: [1, .36, .05], melt: [1, .2, .015], stone: [.22, .15, .13] },
  { haze: [.014, .026, .058], a: [.35, .65, 1], b: [.8, .75, 1], melt: [.1, .55, 1], stone: [.24, .27, .33] },
];
const OWN = { moon: 0, mars: 4, earth: 0, europa: 5, enceladus: 5, triton: 5, pluto: 5, venus: 4, io: 4, mercury: 4, titan: 3, ganymede: 1, callisto: 2 };
export const lookOf = (key, idx) => { const n = OWN[key] ?? [...key].reduce((s, c) => s + c.charCodeAt(0), 0) % 4, l = LOOKS[idx >= 6 && idx < 9 ? (idx === 7 ? 4 : 2) : idx % 3 === 2 ? (n + 1) % 4 : n]; return l; };
const U = { uT: { value: 0 }, uEye: { value: new V() }, uHaze: { value: new V() }, uMelt: { value: new V() }, uA: { value: new V() }, uB: { value: new V() }, uStone: { value: new V() }, uPx: { value: 900 }, uBoom: { value: new THREE.Vector4() } };
const FOG = `vec3 misted(vec3 c, vec3 p, float dm){ float low = exp(-(p.y+105.)/34.), f = 1.-exp(-pow(dm*.0052,1.25)*(1.+.9*low)); vec3 h = uHaze*(1.1-.45*smoothstep(-20.,150.,p.y)) + uMelt*.3*low; return mix(c, h, f); }`;
const VERT = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aU; varying vec3 vP, vN; varying vec4 vU;
void main(){ vU = aU; vP = position; vN = normal; vec4 mv = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`;
// aU: metres along, metres up, how high this wall is, kind (0 a wall with windows, 1 rock, 2 a floor, 3 cut stone, 4 the same with small lights in it)
const FRAG = `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vP, vN; varying vec4 vU; uniform vec3 uEye, uHaze, uMelt, uA, uB, uStone; uniform float uT; uniform vec4 uBoom;
${NOISE}
${FOG}
float h2(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
#include <logdepthbuf_fragment>
  vec3 N = normalize(vN), rd = vP-uEye; float dm = length(rd); rd /= dm; float K = vU.w; vec3 glow = vec3(0.);
  float near = 1.-smoothstep(25.,70.,dm), g1 = vn(vP*.23), g2 = vn(vP*1.1), g3 = near > 0. ? vn(vP*5.3) : .5; vec3 col = uStone*(.38+.55*g1+.42*g2)*(.72+.56*g3);
  if(K < .5 || K > 2.5){ vec2 b = vec2(vU.x/1.5, vU.y/.62); b.x += .5*mod(floor(b.y),2.); vec2 q = abs(fract(b)-.5); float m = max(smoothstep(.47,.495,q.x), smoothstep(.43,.49,q.y)); col *= 1.-.5*m*near; col *= .82+.36*mix(.5,h2(floor(b)),near); col *= .8+.35*vn(vec3(vU.x*.5, vU.y*.06, 3.)); }          // courses of blocks, and streaks where water ran
  if(K > .5 && K < 1.5){ float w = vP.y*.24+vn(vP*.07)*5.; col *= .55+.75*vn(vec3(w*2.1, g1*2., 1.)); col *= .62; }
  if(K > 1.5 && K < 2.5){ vec2 q = abs(fract(vP.xz/2.4)-.5); col *= 1.-.45*smoothstep(.465,.49,max(q.x,q.y))*near; col *= .9; }
  float win = 0.;
  if(K < .5){          // arched windows, a row to every floor. The lowest row is tall: gates and halls
    float rows = max(1., floor(vU.z/4.6)), rh = vU.z/rows, r = floor(vU.y/rh), cw = r < .5 ? 3.4 : 2.3; vec2 id = vec2(floor(vU.x/cw), r), q = vec2(fract(vU.x/cw)-.5, (vU.y-r*rh)/rh); float px = fwidth(vU.x)/cw, py = fwidth(vU.y)/rh, s = h2(id+floor(vP.xz*0.)), ar = cw/rh;
    float hw = r < .5 ? .33 : .27, top = r < .5 ? .6 : .56, bot = r < .5 ? .05 : .2; vec2 c = vec2(q.x, max(0.,q.y-top)/ar); float d = q.y > top ? length(c)-hw : abs(q.x)-hw, e = max(px,.01);
    float in1 = (1.-smoothstep(-e,e,d))*smoothstep(bot-py,bot+py,q.y); float lit = step(.2,s), fl = .78+.22*sin(uT*(1.5+s*5.)+s*40.); vec3 wc = mix(uA,uB,step(.52,fract(s*7.3+r*.17)))*(.55+1.1*fract(s*13.7)); 
    float bars = mix(1., smoothstep(.02,.05,abs(q.x))*smoothstep(.02,.05,abs(q.y-top+.02)), near*(r<.5?0.:1.)); float deep = .55+.6*smoothstep(top+.3,bot,q.y); vec3 inside = wc*lit*fl*deep*bars*1.15 + uStone*.01;
    float frame = smoothstep(e+.1,.03,abs(d-.05))*step(bot-.08,q.y); col = mix(col, col*1.75+.01, frame*near); float flat1 = smoothstep(.35,1.3,px); float cov = 2.*hw*(top-bot+.3); in1 = mix(in1, cov, flat1);
    col *= 1.-in1; glow += inside*in1; glow += wc*lit*fl*col*4.2*exp(-max(0.,d)*5.)*(1.-in1)*smoothstep(-.1,.3,q.y); win = in1; }
  if(K > 3.5){ float cw = 1.5; vec2 id = vec2(floor(vU.x/cw),9.); float s = h2(id), x = fract(vU.x/cw)-.5; glow += uB*(.5+s)*2.2*smoothstep(.16,.05,length(vec2(x,(vU.y-vU.z*.5)/cw)))*(.8+.2*sin(uT*7.*s+s*50.)); }
  // gold from below, haze from above, candles along the edge of every floor
  float hgt = vP.y+105., down = .5-.5*N.y; vec3 to = normalize(vec3(-vP.x*.55, -hgt-8., -vP.z*.55)); vec3 Li = uMelt*(3.1*max(0.,dot(N,to)*.75+.25)*exp(-hgt/46.) + .5*down*exp(-hgt/120.)); Li += uHaze*3.4*(.45+.55*N.y)*(.6+.4*smoothstep(-90.,90.,vP.y)); Li += uHaze*1.4*pow(1.-abs(dot(N,rd)),2.);
  if(K > 1.5 && K < 2.5){ float e = vU.y; Li += uB*(1.5*exp(-e*.55)*(.7+.5*vn(vec3(vP.xz*.7,uT*.9))) + .3*exp(-vU.z*.4)); }
  Li += vec3(.9,.86,1.)*.16/(1.+dm*dm*.03);
  if(uBoom.w > 0.){ vec3 k = uBoom.xyz-vP; float l = length(k); Li += vec3(1.,.55,.2)*uBoom.w*(max(0.,dot(N,k/l))*.8+.2)/(1.+l*l*.006); }
  vec3 o = col*Li*1.7 + glow; o += vec3(1.,.8,.6)*pow(max(0.,dot(reflect(rd,N),to)),18.)*.12*exp(-hgt/60.);
  gl_FragColor = vec4(misted(o, vP, dm), 1.);
}`;
// ---------------------------------------------------------------- loose triangles
class Bag {
  constructor() { this.p = []; this.n = []; this.u = []; }
  v(x, y, z, nx, ny, nz, a, b, h, k) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(a, b, h, k); }
  quad(a, b, c, d, n, uv, h, k) { const P = [a, b, c, d], t = i => this.v(...P[i], ...(n.length === 4 ? n[i] : n), ...uv[i], h, k); t(0); t(1); t(2); t(0); t(2); t(3); }
  // a band of a turned shape round (x, z), from radius r0 at y0 to r1 at y1
  band(x, z, r0, y0, r1, y1, seg, k, o = {}) { const dy = y1 - y0, dr = r1 - r0, l = Math.hypot(dy, dr) || 1, ny = -dr / l, nr = dy / l, s = o.in ? -1 : 1, m = (r0 + r1) / 2, per = o.per || Math.max(1, Math.round(TAU * m / 2.3) * 2.3), W = o.wob; for (let i = 0; i < seg; i++) { const a = i / seg * TAU, b = (i + 1) / seg * TAU, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), wa0 = W ? W(a, y0) : 1, wb0 = W ? W(b, y0) : 1, wa1 = W ? W(a, y1) : 1, wb1 = W ? W(b, y1) : 1, A = [x + ca * r0 * wa0, y0, z + sa * r0 * wa0], B = [x + cb * r0 * wb0, y0, z + sb * r0 * wb0], D = [x + cb * r1 * wb1, y1, z + sb * r1 * wb1], E = [x + ca * r1 * wa1, y1, z + sa * r1 * wa1], na = [ca * nr * s, ny * s, sa * nr * s], nb = [cb * nr * s, ny * s, sb * nr * s], ua = i / seg * per, ub = (i + 1) / seg * per, flat = k === 2, e0 = o.e0 ?? 0, e1 = o.e1 ?? 0, q = flat ? [[ua, e0], [ub, e0], [ub, e1], [ua, e1]] : [[ua, 0], [ub, 0], [ub, l], [ua, l]];
      if (s > 0) this.quad(A, E, D, B, [na, na, nb, nb], [q[0], q[3], q[2], q[1]], flat ? o.in2 ?? 9 : l, k); else this.quad(A, B, D, E, [na, nb, nb, na], q, l, k); } }
  box(x, y, z, hx, hy, hz, a, k) { const c = Math.cos(a), s = Math.sin(a), P = (i, j, l) => [x + c * i * hx - s * l * hz, y + j * hy, z + s * i * hx + c * l * hz], f = (A, B, D, E, n, w, h) => this.quad(A, B, D, E, n, [[0, 0], [0, h], [w, h], [w, 0]], h, k); f(P(-1, -1, 1), P(-1, 1, 1), P(1, 1, 1), P(1, -1, 1), [-s, 0, c], hx * 2, hy * 2); f(P(1, -1, -1), P(1, 1, -1), P(-1, 1, -1), P(-1, -1, -1), [s, 0, -c], hx * 2, hy * 2); f(P(1, -1, 1), P(1, 1, 1), P(1, 1, -1), P(1, -1, -1), [c, 0, s], hz * 2, hy * 2); f(P(-1, -1, -1), P(-1, 1, -1), P(-1, 1, 1), P(-1, -1, 1), [-c, 0, -s], hz * 2, hy * 2); f(P(-1, 1, 1), P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), [0, 1, 0], hx * 2, hz * 2); f(P(-1, -1, -1), P(-1, -1, 1), P(1, -1, 1), P(1, -1, -1), [0, -1, 0], hx * 2, hz * 2); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 4)); g.computeBoundingSphere(); return g; }
}
let stone, points, melt, mist, folk, cord; function mats() {
  if (stone) return; stone = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide });
  const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  points = new THREE.ShaderMaterial({ uniforms: U, ...add, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 aC; attribute float aS; uniform float uT, uPx; varying vec3 vC; varying float vA;
void main(){ vec3 p = position; float ph = aC.w; if(aS > 90.){ p.y = -104.+mod(p.y+uT*(3.+ph*1.1), 210.); p.x += sin(uT*.7+ph*9.)*3.; p.z += cos(uT*.6+ph*7.)*3.; }
  vec4 mv = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; float d = -mv.z, s = aS > 90. ? .2 : aS; float px = s*uPx/max(.5,d); float mn = 1.5; gl_PointSize = clamp(px, mn, 60.); vA = min(1., px/mn*px/mn+.12)*(.72+.28*sin(uT*(5.+ph*3.)+ph*60.))*exp(-d*.0032); if(aS > 90.) vA *= (1.-smoothstep(40.,105.,p.y)); vC = aC.rgb;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vC; varying float vA; void main(){
#include <logdepthbuf_fragment>
  vec2 q = gl_PointCoord-.5; float r = length(q)*2.; if(r > 1.) discard; float core = smoothstep(.45,.05,r); gl_FragColor = vec4((vC*(pow(1.-r,2.)*.9)+(vC*.6+.5)*core*1.7)*vA, 1.); }` });
  melt = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vP, vN; varying vec4 vU; uniform vec3 uEye, uHaze, uMelt; uniform float uT;
${NOISE}
void main(){
#include <logdepthbuf_fragment>
  vec3 p = vec3(vP.xz*.045, uT*.05); vec2 w = vec2(vn(p*2.+3.), vn(p*2.+9.)); float a = vn(vec3(p.xy*2.2+w*1.7, uT*.07)), b = vn(vec3(p.xy*7.+w*3., uT*.13)), crust = smoothstep(.42,.62,a*.7+b*.35), vein = pow(1.-abs(b*2.-1.),5.); float dm = length(vP-uEye);
  vec3 c = mix(uMelt*2.6+uMelt.brg*0.+vec3(.25,.16,.0), uMelt*.22, crust) + uMelt*vein*1.1; c = mix(c, uMelt*.55+uHaze, 1.-exp(-dm*.004)); gl_FragColor = vec4(c,1.); }` });
  // sheets of lit mist, one over the other
  mist = new THREE.ShaderMaterial({ uniforms: U, ...add, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vP, vN; varying vec4 vU; uniform vec3 uEye, uHaze, uMelt; uniform float uT;
${NOISE}
void main(){
#include <logdepthbuf_fragment>
  float r = length(vP.xz), low = exp(-(vP.y+105.)/40.); vec3 d = vP-uEye; float dm = length(d), side = smoothstep(0.,.25,abs(d.y)/dm), n = vn(vec3(vP.xz*.021+vP.y*3.1, uT*.035+vP.y))*.6+vn(vec3(vP.xz*.06-uT*.02, vP.y))*.4; float a = smoothstep(.3,.8,n)*(1.-smoothstep(90.,175.,r))*side*smoothstep(4.,40.,dm); gl_FragColor = vec4((uMelt*.75*low+uHaze*.8)*a*.42, 1.); }` });
  // the crowd: a hood, a robe and a light in their hands
  folk = new THREE.ShaderMaterial({ uniforms: U, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uT; varying vec3 vP, vN; varying float vH, vS; void main(){ vec3 t = position; float s = fract(instanceMatrix[3].x*3.17+instanceMatrix[3].z*7.3); vS = s; t.x += sin(uT*1.3+s*40.)*.05*t.y; t.z += cos(uT*1.1+s*30.)*.04*t.y; vH = position.y; vec4 w = instanceMatrix*vec4(t,1.); vP = w.xyz; vN = mat3(instanceMatrix)*normal; vec4 mv = modelViewMatrix*w; gl_Position = projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vP, vN; varying float vH, vS; uniform vec3 uEye, uHaze, uMelt, uB, uA, uStone;
${FOG}
void main(){
#include <logdepthbuf_fragment>
  vec3 N = normalize(vN); float dm = length(vP-uEye); vec3 c = mix(uStone*.5, mix(uA,uB,vS)*.16, step(.5,fract(vS*9.))); vec3 L = uHaze*3.4*(.5+.5*N.y)+uMelt*.5*(.5-.5*N.y)*exp(-(vP.y+105.)/90.)+uB*1.9*exp(-abs(vH-1.05)*2.6); gl_FragColor = vec4(misted(c*L*1.7, vP, dm),1.); }` });
  cord = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vP, vN; varying vec4 vU; uniform vec3 uEye, uHaze, uMelt;
${FOG}
void main(){
#include <logdepthbuf_fragment>
  float l = step(.35, fract(vU.y*.9)); gl_FragColor = vec4(misted(vec3(.012)+uHaze*.25*l+uMelt*.1*exp(-(vP.y+105.)/70.), vP, length(vP-uEye)),1.); }` });
}
const PRIEST = (() => { let g; return () => { if (g) return g; const b = new Bag(); b.band(0, 0, .34, 0, .16, 1.25, 7, 1); b.band(0, 0, .16, 1.25, .17, 1.45, 7, 1); b.band(0, 0, .17, 1.45, 0, 1.78, 7, 1); b.box(0, 1.05, -.24, .05, .07, .07, 0, 1); return g = b.geo(); }; })();
// ---------------------------------------------------------------- building one
export const UC = { P: null, grp: null, look: null, pieces: [], falling: [], folk: null, lights: null, alive: [], tint: null };
export function close() { if (!UC.grp) return; UC.grp.removeFromParent(); UC.grp.traverse(o => { if (o.geometry && o.geometry !== PRIEST()) o.geometry.dispose(); o.isInstancedMesh && o.dispose(); }); UC.P = UC.grp = UC.folk = UC.lights = null; UC.pieces = []; UC.falling = []; }
export function open(root, seed, idx, key, big, statue) {
  close(); mats(); const P = UC.P = L.plan(seed, big), g = UC.grp = new THREE.Group(), R = rng(seed ^ 0x5bd1e995), look = UC.look = lookOf(key, idx); for (const [u, k] of [['uHaze', 'haze'], ['uMelt', 'melt'], ['uA', 'a'], ['uB', 'b'], ['uStone', 'stone']]) U[u].value.set(...look[k]);
  const PT = [], light = (x, y, z, c, s, id = -1) => PT.push([x, y, z, c, s, id]), crowd = [], warm = () => { const k = .6 + R() * .7; return [look.b[0] * k, look.b[1] * k * (.8 + R() * .5), look.b[2] * k * 1.1]; }, mesh = (b, m = stone) => { const o = new THREE.Mesh(b.geo(), m); g.add(o); return o; };
  const wob = (s, k = .12) => (a, y) => 1 + k * (Math.sin(a * 3 + s + y * .09) * .5 + Math.sin(a * 7 - s * 2 + y * .21) * .3 + Math.sin(a * 13 + y * .37 + s) * .25);
  const people = (x, z, r0, r1, y, n, id, face = 1) => { for (let i = 0; i < n; i++) { const a = R() * TAU, k = R(), r = r1 - (r1 - r0) * k * k * .8; crowd.push([x + Math.cos(a) * r, y, z + Math.sin(a) * r, a, id, face]); if (R() < .85) light(x + Math.cos(a) * (r + .3), y + 1.1, z + Math.sin(a) * (r + .3), warm(), .34, id); } };
  // rock below everything that does not belong to a piece
  { const b = new Bag(), pillar = (x, z, top, r, s, neck) => { const n = 9, W = wob(s, .17); let was = null; for (let i = 0; i <= n; i++) { const k = i / n, y = LAVA - 6 + (top - LAVA + 6) * k, q = [r * (1.35 - .55 * Math.sin(k * 2.6) * neck + .1 * Math.sin(k * 11 + s)), y]; if (was) b.band(x, z, was[0], was[1], q[0], q[1], 26, 1, { wob: W }); was = q; } return was[0]; };
    for (const t of P.towers) { const r = pillar(t.x, t.z, t.y0 - 3, t.r * .8, t.seed % 100, .75); b.band(t.x, t.z, r, t.y0 - 3, t.tiers[0].r + .6, t.y0, 30, 1); }
    const pr = P.plaza.r, r = pillar(0, 0, -7, pr * .62, 4, .8); b.band(0, 0, r, -7, pr + .6, -3.2, 64, 3); b.band(0, 0, pr + .6, -3.2, pr + .6, 0, 72, 4); b.band(0, 0, pr + .6, 0, pr + .6, .55, 72, 3); b.band(0, 0, pr + .1, .55, pr + .1, 0, 72, 3, { in: 1 }); b.band(0, 0, pr + .6, .55, pr + .1, .55, 72, 3); b.band(0, 0, pr + .1, 0, pr * .5, 0, 72, 2, { e0: 0, e1: pr * .5, in2: 9 }); b.band(0, 0, pr * .5, 0, 0, 0, 40, 2, { e0: pr * .5, e1: pr, in2: 3 });
    for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, x = Math.cos(a) * (pr - 1.6), z = Math.sin(a) * (pr - 1.6); if (z < 0 && Math.abs(x) < 5) continue; b.band(x, z, .5, 0, .34, 4.2, 8, 3); b.band(x, z, .34, 4.2, .75, 4.7, 8, 3); light(x, 5.1, z, warm(), 1.5); light(x, 5.1, z, warm(), .7); }
    // black teeth of rock out of the gold, and icicles of stone from the roof
    for (let i = 0; i < (low ? 24 : 46); i++) { const a = R() * TAU, d = 30 + R() * 115, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 14 + R() * 62, r = 2.4 + h * .07 * (1 + R()); if (P.towers.some(t => Math.hypot(t.x - x, t.z - z) < t.r + 5) || d < pr + 4) continue; b.band(x, z, r * 1.5, LAVA - 3, r, LAVA + h * .25, 9, 1, { wob: wob(i, .3) }); b.band(x, z, r, LAVA + h * .25, r * .45, LAVA + h * .7, 9, 1, { wob: wob(i, .3) }); b.band(x, z, r * .45, LAVA + h * .7, .05, LAVA + h, 9, 1); }
    const roof = (x, z) => MID + Math.sqrt(Math.max(0, (RAD * .985) ** 2 - x * x - z * z)); UC.roof = roof; for (let i = 0; i < (low ? 60 : 130); i++) { const a = R() * TAU, d = Math.sqrt(R()) * 158, x = Math.cos(a) * d, z = Math.sin(a) * d, y = roof(x, z) + 8, h = (12 + R() ** 2 * 64), r = 1.4 + h * .085 * (.7 + R()); b.band(x, z, .05, y - h - 8, r * .4, y - h * .55 - 8, 8, 1); b.band(x, z, r * .4, y - h * .55 - 8, r, y - 8, 8, 1, { wob: wob(i, .25) }); b.band(x, z, r, y - 8, r * 1.9, y + 6, 8, 1); }
    mesh(b); }
  { const b = new Bag(), roof = UC.roof; for (let i = 0; i < (low ? 34 : 78); i++) { const a = R() * TAU, d = 14 + Math.sqrt(R()) * 135, x = Math.cos(a) * d, z = Math.sin(a) * d, y1 = roof(x, z); let h = 25 + R() * 95; const f = L.floorAt(P, x, y1 - 5, z); h = Math.min(h, y1 - f.top - 12); if (h < 8) continue; b.band(x, z, .07, y1 - h, .07, y1, 4, 0); const n = R() < .6 ? 1 : 3; for (let j = 0; j < n; j++) { const y = y1 - h + j * 7; light(x, y, z, R() < .75 ? warm() : look.a.map(v => v * 1.1), 1.3 + R(), -1); light(x, y, z, warm(), .6); } b.band(x, z, .5, y1 - h - .7, .5, y1 - h + .5, 6, 0); }
    // and wires strung from keep to keep
    for (let i = 0; i < 26; i++) { const A = P.towers[R() * 7 | 0], B = P.towers[R() * P.towers.length | 0]; if (A === B) continue; const a = new V(A.x, A.y1 - R() * 20, A.z), c = new V(B.x, B.y1 - R() * 15, B.z), s = 8 + R() * 14; let was = a; const n = 16; for (let j = 1; j <= n; j++) { const k = j / n, p = a.clone().lerp(c, k); p.y -= s * 4 * k * (1 - k); const q = [[was.x, was.y, was.z], [was.x, was.y + .1, was.z], [p.x, p.y + .1, p.z], [p.x, p.y, p.z]]; b.quad(...q, [0, 1, 0], [[0, 0], [0, 1], [3, 1], [3, 0]], 1, 0); if (j < n && j % 2) light(p.x, p.y - .3, p.z, warm(), .6); was = p; } }
    mesh(b, cord).material.side = THREE.DoubleSide; }
  // the pieces
  for (const q of P.pieces) { const b = new Bag();
    if (q.bridge) { const n = Math.max(8, Math.round(q.L / 3)), px = -q.uz, pz = q.ux, w = q.w / 2, at = (t, s, y) => [q.x0 + q.ux * q.L * t + px * s, y, q.z0 + q.uz * q.L * t + pz * s]; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, y0 = L.deck(q, t0), y1 = L.deck(q, t1), d0 = y0 - L.under(q, t0), d1 = y1 - L.under(q, t1), u0 = t0 * q.L, u1 = t1 * q.L; b.quad(at(t0, -w, y0), at(t0, w, y0), at(t1, w, y1), at(t1, -w, y1), [0, 1, 0], [[u0, .6], [u0, .6], [u1, .6], [u1, .6]], 9, 2); b.quad(at(t0, -w, d0), at(t1, -w, d1), at(t1, w, d1), at(t0, w, d0), [0, -1, 0], [[u0, 0], [u1, 0], [u1, q.w], [u0, q.w]], q.w, 3); for (const s of [-1, 1]) { const N = [px * s, 0, pz * s]; b.quad(at(t0, w * s, d0), at(t0, w * s, y0 + .9), at(t1, w * s, y1 + .9), at(t1, w * s, d1), N, [[u0, 0], [u0, 2], [u1, 2], [u1, 0]], 2.6, i % 2 ? 3 : 4); b.quad(at(t0, (w - .3) * s, y0), at(t0, (w - .3) * s, y0 + .9), at(t1, (w - .3) * s, y1 + .9), at(t1, (w - .3) * s, y1), [-N[0], 0, -N[2]], [[u0, 0], [u0, 1], [u1, 1], [u1, 0]], 1, 3); if (i % 2 === 0) { const c = at(t0, w * s, y0 + 1.5); light(c[0], c[1], c[2], warm(), .8, q.id); } } }
      for (let i = 0; i < q.L * .45; i++) { const t = .03 + R() * .94, s = (R() < .5 ? -1 : 1) * (w - .75 - R() * .5), c = at(t, s, L.deck(q, t)); crowd.push([c[0], c[1], c[2], Math.atan2(pz * s, px * s), q.id, 1]); light(c[0], c[1] + 1.1, c[2], warm(), .34, q.id); } }
    else { const t = q.tower, nx = t.tiers[q.k + 1], seg = clamp(Math.round(q.r * 2.2), 18, low ? 44 : 84), { x, z, r, y0, y1 } = q, top = y1 - 1.3, W = r + 1.2; b.band(x, z, r + .35, y0, r, y0 + 1.1, seg, 3); b.band(x, z, r, y0 + 1.1, r, top - 1, seg, 0); b.band(x, z, r, top - 1, r + .5, top - .5, seg, 3); b.band(x, z, r + .5, top - .5, W, top, seg, 4); b.band(x, z, W, top, W, y1, seg, 4); b.band(x, z, W, y1, W, y1 + .8, seg, 3); b.band(x, z, W - .3, y1 + .8, W - .3, y1, seg, 3, { in: 1 }); b.band(x, z, W, y1 + .8, W - .3, y1 + .8, seg, 3);
      const ri = nx ? nx.r : 0; b.band(x, z, W - .3, y1, ri, y1, seg, 2, { e0: 0, e1: W - ri, in2: 1.5 }); const np = Math.max(5, Math.round(TAU * r / 9.2)); for (let i = 0; i < np; i++) { const a = (i + .5) / np * TAU, h = top - y0; b.box(x + Math.cos(a) * (r + .25), y0 + h / 2, z + Math.sin(a) * (r + .25), .55, h / 2, .7, a + Math.PI / 2, 3); b.band(x + Math.cos(a) * W, z + Math.sin(a) * W, .42, y1 + .2, .03, y1 + 2.6 + (i % 2) * 1.2, 6, 3); }
      const ne = Math.round(TAU * W / (t.wall ? 2.6 : 1.5)); for (let i = 0; i < ne; i++) { const a = (i + R() * .6) / ne * TAU; light(x + Math.cos(a) * (W - .15), y1 + 1, z + Math.sin(a) * (W - .15), warm(), .42, q.id); } people(x, z, ri + .8, W - 1, y1, Math.round((W * W - ri * ri) * (t.wall ? .12 : .2) * (low ? .5 : 1)), q.id);
      if (nx && !t.wall && W - ri > 6) { const nt = 4 + (R() * 4 | 0); for (let i = 0; i < nt; i++) { const a = (i + R() * .5) / nt * TAU, d = (W + ri) / 2 + .6, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d, rr = 1.5 + R() * 1, h = 6 + R() * 7; b.band(X, Z, rr, y1, rr, y1 + h, 12, 0); b.band(X, Z, rr, y1 + h, rr + .5, y1 + h + .6, 12, 4); b.band(X, Z, rr + .5, y1 + h + .6, .05, y1 + h + 5 + R() * 4, 12, 3); P.solids.push({ x: X, z: Z, r: rr, y0: y1, y1: y1 + h, q }); } }
      if (!nx) { if (t.dome || t.keep) { const n = 7, D = r * .92, H = D * (t.keep ? 1.5 : 1.05); b.band(x, z, D, y1, D, y1 + 2.4, seg, 4); for (let i = 0; i < n; i++) { const a = i / n * Math.PI / 2, c = (i + 1) / n * Math.PI / 2; b.band(x, z, D * Math.cos(a), y1 + 2.4 + H * Math.sin(a), D * Math.cos(c), y1 + 2.4 + H * Math.sin(c), seg, i < 2 ? 4 : 3); } const Y = y1 + 2.4 + H; b.band(x, z, .9, Y - .6, .05, Y + 9 + r, 8, 3); light(x, Y + 9 + r, z, look.b, 3, q.id); } else { b.band(x, z, r * .7, y1, r * .62, y1 + 5, seg, 0); b.band(x, z, r * .85, y1 + 5, .05, y1 + 11 + r * 2.1, seg, 3); b.band(x, z, r * .62, y1 + 5, r * .85, y1 + 5, seg, 4); light(x, y1 + 11.4 + r * 2.1, z, look.a, 2.2, q.id); } } }
    q.mesh = mesh(b); q.mesh.userData.q = q; UC.pieces.push(q); }
  { const b = new Bag(); b.band(0, 0, 150, LAVA, 60, LAVA, 40, 2); b.band(0, 0, 60, LAVA, 0, LAVA, 24, 2); mesh(b, melt); } { const b = new Bag(); [-92, -78, -60, -40, -16, 14, 50].forEach((y, i) => b.band(0, 0, 176, y, 0, y, 40, 2, { per: i * 13 })); const o = mesh(b, mist); o.renderOrder = 6; }
  for (let i = 0; i < (low ? 300 : 900); i++) { const a = R() * TAU, d = Math.sqrt(R()) * 135; light(Math.cos(a) * d, R() * 210, Math.sin(a) * d, look.melt, 99); }
  { const n = PT.length, p = new Float32Array(n * 3), c = new Float32Array(n * 4), s = new Float32Array(n); PT.forEach((q, i) => { p.set(q.slice(0, 3), i * 3); c.set([...q[3], R()], i * 4); s[i] = q[4]; }); const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('aC', new THREE.BufferAttribute(c, 4)); o.setAttribute('aS', new THREE.BufferAttribute(s, 1)); const m = UC.lights = new THREE.Points(o, points); m.frustumCulled = false; m.renderOrder = 7; m.userData.id = PT.map(q => q[5]); g.add(m); }
  { const m = UC.folk = new THREE.InstancedMesh(PRIEST(), folk, crowd.length), o = new THREE.Object3D(); crowd.forEach((c, i) => { o.position.set(c[0], c[1], c[2]); o.rotation.y = -c[3] - Math.PI / 2; const k = .88 + R() * .25; o.scale.set(k, k, k); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.frustumCulled = false; m.userData.at = crowd; g.add(m); }
  if (statue) { statue.position.set(0, 2.2, -15); statue.scale.setScalar(.85); g.add(statue); const b = new Bag(); b.band(0, -15, 5.2, 0, 4.8, 1.1, 32, 4); b.band(0, -15, 4.8, 1.1, 0, 1.1, 32, 2, { e0: 0, e1: 5 }); mesh(b); P.solids.push({ x: 0, z: -15, r: 5, y0: 0, y1: 1.1 }); P.solids.push({ x: 0, z: -15, r: 2.2, y0: 1.1, y1: 5 }); UC.statue = statue; } else UC.statue = null;
  root.add(g); return P;
}
const mm = new THREE.Matrix4(), v = new V();
// the crowd within r metres of a blast is gone, and their candles with them. Returns how many
export function scatter(x, y, z, r) {
  if (!UC.folk) return []; const A = UC.folk.userData.at, out = []; let ch = 0; for (let i = 0; i < A.length; i++) { const c = A[i]; if (!c || (c[0] - x) ** 2 + (c[1] + 1 - y) ** 2 + (c[2] - z) ** 2 > r * r) continue; out.push([c[0], c[1] + 1, c[2]]); A[i] = null; UC.folk.setMatrixAt(i, mm.makeScale(0, 0, 0)); ch = 1; } if (ch) UC.folk.instanceMatrix.needsUpdate = true;
  const G = UC.lights.geometry, p = G.attributes.position.array, s = G.attributes.aS; ch = 0; for (let i = 0; i < s.count; i++) if (s.array[i] && s.array[i] < 90 && (p[i * 3] - x) ** 2 + (p[i * 3 + 1] - y) ** 2 + (p[i * 3 + 2] - z) ** 2 < r * r) { s.array[i] = 0; ch = 1; } if (ch) s.needsUpdate = true; return out;
}
// these pieces are down. fx: you see them go; else they are simply not there
export function drop(list, fx) {
  const ids = new Set(list.map(q => q.id)), s = UC.lights.geometry.attributes.aS, id = UC.lights.userData.id; for (let i = 0; i < s.count; i++) if (ids.has(id[i])) s.array[i] = 0; s.needsUpdate = true; const A = UC.folk.userData.at; A.forEach((c, i) => { if (c && ids.has(c[4])) { A[i] = null; UC.folk.setMatrixAt(i, mm.makeScale(0, 0, 0)); } }); UC.folk.instanceMatrix.needsUpdate = true;
  const a = Math.random() * TAU; for (const q of list) { if (!fx) { q.mesh.visible = false; continue; } const m = q.mesh, c = q.bridge ? new V(q.x, (q.y0 + q.y1) / 2, q.z) : new V(q.x, list[0].bridge ? q.y0 : list[0].y0, q.z); UC.falling.push({ m, c, t: q.bridge ? -Math.random() * .25 : 0, v: 0, d: 0, ax: q.bridge ? new V(q.ux, 0, q.uz) : new V(Math.cos(a), 0, Math.sin(a)), w: q.bridge ? .5 : .16, r: 0 }); }
}
export function flash(x, y, z, k) { U.uBoom.value.set(x, y, z, k); }
// eye: where the camera is, in metres of the city. Returns the pieces that hit the gold just now
export function update(dt, t, eye, px) {
  if (!UC.grp) return []; U.uT.value = t % 3600; U.uEye.value.copy(eye); U.uPx.value = px; U.uBoom.value.w *= Math.exp(-dt * 5); if (UC.statue) { UC.statue.rotation.y = t * .35; UC.statue.position.y = 4.4 + Math.sin(t * .8) * .25; }
  const hit = []; for (const f of UC.falling) { if ((f.t += dt) < 0) continue; f.v += 13 * dt; f.d += f.v * dt; f.r += f.w * dt * (1 + f.t); f.m.matrixAutoUpdate = false; mm.makeRotationAxis(f.ax, f.r); f.m.matrix.makeTranslation(f.c.x, f.c.y - f.d, f.c.z).multiply(mm).multiply(new THREE.Matrix4().makeTranslation(-f.c.x, -f.c.y, -f.c.z)); f.m.matrixWorldNeedsUpdate = true; if (f.c.y - f.d < LAVA - 14) { f.m.visible = false; f.done = true; hit.push(f.c.clone()); } } UC.falling = UC.falling.filter(f => !f.done); return hit;
}
export const warmUp = () => { mats(); return [stone, points, melt, mist, folk, cord]; };
