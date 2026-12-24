// gnosis-fx.js v1.0 - how things on and in Planet Gnosis look: layered rock, things that shine of their own (caps, jellies, crystals, plants, fish), halos, and the shapes they are made of
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { noise } from './gnosis-shape.js';
import { rng } from './cave-maze.js';
const V = THREE.Vector3, C = THREE.Color, TAU = Math.PI * 2;
export const T = { value: 0 };
const R = rng(5150), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
export const p = new V(), s = new V(), col = new C();
export const NOISE = `float h3(vec3 p){ p = fract(p*.3183099+vec3(.1,.17,.13)); p *= 17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x), mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y), mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x), mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y), f.z); }`;

// ---------------------------------------------------------------- rock: strata warped by noise, grain, cracks, a bumped surface, glowing moss on the flats and a little haze with distance.
// Geometry and instance matrices must be in the space the pattern lives in (no transforms on the mesh itself). up: which way the layers lie
export function rockMat(o = {}) {
  const U = { uUp: { value: o.up || new V(0, 1, 0) }, uHaze: { value: o.haze || new C(.035, .024, .085) }, uFog: { value: o.fog ?? 0 }, uMoss: { value: o.moss ?? 1 }, uBounce: { value: o.bounce || new C(0, 0, 0) }, uT: T };
  const m = new THREE.MeshStandardMaterial({ roughness: o.rough ?? .84, metalness: 0, side: o.side ?? THREE.FrontSide });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vC; varying float vUpN; uniform vec3 uUp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 cp = vec4(transformed,1.); vec3 cn = objectNormal;
  #ifdef USE_INSTANCING
  cp = instanceMatrix*cp; cn = mat3(instanceMatrix)*cn;
  #endif
  vC = cp.xyz; vUpN = dot(normalize(cn), uUp); }`);
    sh.fragmentShader = `varying vec3 vC; varying float vUpN; uniform vec3 uUp, uHaze, uBounce; uniform float uFog, uMoss, uT; float rH, rMoss;\n${NOISE}\n` + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
  { float warp = vn(vC*.11)*3.4 + vn(vC*.37)*1.1; float y = dot(vC,uUp) + warp; float b3 = vn(vec3(y*2.2, vn(vC*.05)*3., 1.3)), b2 = sin(y*6.3+1.7), b1 = sin(y*2.1);
    float lay = (b3-.5)*1.7 + b1*.24 + b2*.14; float grain = vn(vC*3.3)*.62 + vn(vC*10.)*.38; float cr = (1.-smoothstep(.0,.035,abs(vn(vC*.85+warp*.25)-.5)))*smoothstep(.45,.75,vn(vC*.4+19.));
    vec3 c = mix(vec3(.075,.036,.028), vec3(.34,.17,.085), smoothstep(-.55,.35,lay));
    c = mix(c, vec3(.56,.37,.2), smoothstep(.45,.75,lay+b2*.12));
    c = mix(c, vec3(.22,.06,.05), smoothstep(.55,.72,vn(vec3(y*.75, vC.x*.02, 7.))));
    c = mix(c, vec3(.13,.09,.14), smoothstep(.58,.78,vn(vC*.07+11.)));
    c *= (.55+.9*grain)*(1.-.3*cr)*(.72+.56*vn(vC*.19+31.));
    #ifdef USE_COLOR
    c = mix(c, vec3(dot(c, vec3(.3,.6,.1)))*1.15, smoothstep(.02,.1,vColor.b-vColor.r)*.93);          // a bluish tint asks for Moon rock: the same layers in grey
    #endif
    rH = lay*.16 + grain*.05 - cr*.07 + vn(vC*1.15)*.14;
    rMoss = uMoss*smoothstep(.55,.72,vn(vC*.23+3.))*smoothstep(.35,.85,vUpN);
    diffuseColor.rgb *= mix(c, vec3(.03,.13,.11)*(.6+grain), min(rMoss,1.)*.85); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  { vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); float dhx = dFdx(rH), dhy = dFdy(rH); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float dt = dot(dpx, r1);
    normal = normalize(abs(dt)*normal - sign(dt)*(dhx*r1+dhy*r2)*1.25); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { float speck = step(.8, vn(vC*5.5))*step(.55, vn(vC*1.4)); vec3 mc = mix(vec3(.02,.55,.45), vec3(.4,.08,.75), smoothstep(.42,.58,vn(vC*.045+2.)));
    totalEmissiveRadiance += rMoss*mc*(.12+speck*(1.3+.5*sin(uT*1.6+vC.x*3.+vC.z*2.))) + diffuseColor.rgb*uBounce; }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, (1.-exp(-length(vViewPosition)*uFog))*.85);`);
  };
  m.customProgramCacheKey = () => 'gnrock'; return m;
}

// ---------------------------------------------------------------- things that shine. KIND 0 mushroom cap, 1 stem, 2 jelly (see-through), 3 crystal, 4 plant, 5 fish. aK: which part, or how far along it
const BIO_V = `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aK; uniform float uT, uSway; varying vec3 vL, vW, vCol, vV, vN; varying float vK, vPh;
void main(){
  vec3 t = position; vL = position; vK = aK;
  mat4 im = mat4(1.);
  #ifdef USE_INSTANCING
  im = instanceMatrix;
  #endif
  float ph = im[3].x*.71 + im[3].z*1.31 + im[3].y*.53; vPh = ph;
  float reach = abs(t.y); t.x += sin(uT*1.1+ph+t.y*1.9)*uSway*reach*reach; t.z += cos(uT*.83+ph+t.y*1.5)*uSway*reach*reach;
  #if KIND == 2
  float beat = 1.+.09*sin(uT*1.8+ph); if(aK < .5){ t.xz *= beat; t.y /= beat; }
  #endif
  vec4 w = im*vec4(t,1.); vW = w.xyz;
  vec4 mv = modelViewMatrix*w; vV = -mv.xyz; vN = normalize(normalMatrix*mat3(im)*normal);
  vCol = vec3(1.);
  #ifdef USE_INSTANCING_COLOR
  vCol = instanceColor;
  #endif
  gl_Position = projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`;
const BIO_F = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uFog, uI; uniform vec3 uHaze; varying vec3 vL, vW, vCol, vV, vN; varying float vK, vPh;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec3 V = normalize(vV), N = normalize(vN); float facing = abs(dot(N,V)), rim = pow(1.-facing, 2.2), pulse = .86+.14*sin(uT*1.4+vPh); vec3 c; float a = 1.;
  #if KIND == 0
  { float r = length(vL.xz), an = atan(vL.z, vL.x);
    if(vK < .5){ float sp = smoothstep(.66,.74, vn(vL*7.+vPh)), sp2 = smoothstep(.72,.8, vn(vL*17.+vPh)); float vein = pow(abs(sin(an*11.+vn(vL*5.)*4.)), 14.);
      c = vCol*(.06 + .5*pow(r,3.) + .22*vein*r) + (vCol*1.6+vec3(.35))*(sp*.85+sp2*.5)*(.35+r) + vCol*smoothstep(.86,1.02,r)*1.9 + vCol*rim*.7; }
    else if(vK < 1.5){ float g = pow(abs(sin(an*24.+vn(vec3(an*6.,r*5.,vPh))*2.)), 3.); c = vCol*(.22+1.35*g)*(1.25-r*.7) + vec3(.25)*pow(1.-r,3.); }
    else { float tip = fract(vL.y*1.7-uT*.45+vPh); c = vCol*(.55 + 1.5*pow(tip,6.)); } }
  #elif KIND == 1
  { float h = clamp(vL.y,0.,1.); float vein = pow(abs(sin(atan(vL.z,vL.x-.25*sin(h*2.2))*5.+vn(vL*vec3(3.,9.,3.))*3.)), 9.);
    c = vCol*(.03 + .5*h*h*h + vein*(.14+.36*h)*(.6+.4*sin(uT*2.-h*9.+vPh)) + rim*.3) + vec3(.012,.008,.02); }
  #elif KIND == 2
  if(vK < .5){ float an = atan(vL.z, vL.x); float rib = pow(abs(sin(an*9.)), 10.); c = vCol*(.16 + rim*1.35 + rib*.55 + pow(clamp(-vL.y/.7,0.,1.),5.)*1.5); a = .75; }
  else if(vK < 1.5){ float t = fract(vL.y*.9+uT*.35+vPh*.3); c = vCol*(.3 + pow(t,8.)*1.8); a = .6; }
  else if(vK < 2.5){ c = vCol*1.6 + vec3(.6); a = 1.; }
  else { c = vCol*.14; a = .7; }
  #elif KIND == 3
  { vec3 F = normalize(cross(dFdx(vV), dFdy(vV))); float f1 = abs(dot(F, vec3(.57,.66,.49))), f2 = abs(dot(F, vec3(-.7,.2,.68))), f = abs(dot(F,V));
    float inner = vn(vW*3.1 + V*1.7); float tw = pow(max(0., vn(vW*9. + V*4. + uT*.3) - .72)*3.6, 3.);
    c = vCol*(.07 + .5*pow(f1,3.) + .25*f2*f2 + .55*inner*inner*vK + 1.0*pow(1.-f,3.) + .5*vK*vK*vK) + vec3(1.)*(pow(f1,24.)*.9 + tw); }
  #elif KIND == 4
  { float k = clamp(vK,0.,1.); c = vCol*(.035 + .95*k*k*k + .18*k) + (vCol+vec3(.6))*smoothstep(.9,1.,k)*.8; if(vK > 1.5) c = vCol*2. + vec3(.5); c *= .8+.2*facing; }
  #else
  { float st = smoothstep(.2,.8, sin(vL.z*46.)*.5+.5); float eye = smoothstep(.028,.018, length(vec2(vL.z-.11, vL.y-.02))); c = vCol*(.2 + .5*st + rim*1.1) ; if(vK > .5){ c = vCol*(.5+rim); a = .65; } c = mix(c, vec3(1.6), eye); }
  #endif
  c *= uI*pulse;
  float f = (1.-exp(-length(vV)*uFog))*.8; c = mix(c, uHaze, f);
  gl_FragColor = vec4(c, a*(1.-f*.3));
}`;
export function bioMat(kind, o = {}) {
  return new THREE.ShaderMaterial({ defines: { KIND: kind }, uniforms: { uT: T, uSway: { value: o.sway || 0 }, uI: { value: o.i ?? 1 }, uFog: { value: o.fog ?? 0 }, uHaze: { value: o.haze || new C(.035, .024, .085) } }, vertexShader: BIO_V, fragmentShader: BIO_F,
    side: o.side ?? (kind === 3 || kind === 1 ? THREE.FrontSide : THREE.DoubleSide), transparent: kind === 2 || kind === 5, depthWrite: kind !== 2, blending: kind === 2 ? THREE.AdditiveBlending : THREE.NormalBlending });
}
// soft round light: facing you (halo), lying on the ground (pool), or a puff of mist
export function haloMat(o = {}) {
  return new THREE.ShaderMaterial({ defines: { [o.kind || 'HALO']: 1 }, uniforms: { uT: T, uI: { value: o.i ?? 1 } }, transparent: true, depthWrite: false, blending: o.kind === 'MIST' ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide,
    polygonOffset: o.kind === 'POOL', polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uT; varying vec2 vQ; varying vec3 vCol; varying float vFade, vPh;
void main(){
  vQ = position.xy; vCol = instanceColor; float ph = instanceMatrix[3].x*.7+instanceMatrix[3].z*1.3; vPh = ph;
  #ifdef POOL
  vec4 mv = modelViewMatrix*instanceMatrix*vec4(position.x, 0., position.y, 1.); vFade = 1.;
  #else
  float r = length(instanceMatrix[0].xyz); vec3 c = instanceMatrix[3].xyz;
  #ifdef MIST
  c.x += sin(uT*.07+ph)*4.; c.z += cos(uT*.05+ph*1.7)*4.;
  #endif
  vec4 mv = modelViewMatrix*vec4(c,1.); vFade = smoothstep(r*.15, r*1.1, -mv.z); mv.xy += position.xy*r;
  #endif
  gl_Position = projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uI; varying vec2 vQ; varying vec3 vCol; varying float vFade, vPh;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float r = length(vQ)*2.; if(r >= 1.) discard;
  #ifdef MIST
  float n = vn(vec3(vQ*3.5+vPh, uT*.06))*.65 + vn(vec3(vQ*8.+vPh, uT*.1))*.35; gl_FragColor = vec4(vCol, (1.-r)*(1.-r)*n*uI*vFade);
  #else
  float a = (exp(-r*r*4.2)-.015)*(.9+.1*sin(uT*1.7+vPh)); gl_FragColor = vec4(vCol*a*uI*vFade, 1.);
  #endif
}` });
}

// ---------------------------------------------------------------- shapes
const part = (g, k) => { const a = g.attributes.position, K = new Float32Array(a.count); for (let i = 0; i < a.count; i++) K[i] = typeof k === 'function' ? k(a.getX(i), a.getY(i), a.getZ(i), i) : k; g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); return g; };
const join = L => mergeGeometries(L.map(g => g.index ? g.toNonIndexed() : g));
const make = (pos, k) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1)); g.computeVertexNormals(); return g; };
// a strip along points, w(t) wide: for grass, tassels, ribbons
function strip(pos, K, pts, w, side, k = t => t) { for (let i = 0; i < pts.length - 1; i++) { const t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1), a = pts[i], b = pts[i + 1], w0 = w(t0), w1 = w(t1), P = [[a, -w0, t0], [a, w0, t0], [b, w1, t1], [a, -w0, t0], [b, w1, t1], [b, -w1, t1]]; for (const [v, d, t] of P) { pos.push(v.x + side.x * d, v.y + side.y * d, v.z + side.z * d); K.push(k(t)); } } }
export function capGeo(tassels = 0) {
  const P = [[0, .5], [.22, .49], [.45, .43], [.68, .32], [.86, .18], [.99, .02], [1.03, -.06], [.95, -.04], [.7, .06], [.4, .12], [.1, .14]].map(([x, y]) => new THREE.Vector2(x, y)), n = P.length, g = new THREE.LatheGeometry(P, 40), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), r = Math.hypot(x, z), th = Math.atan2(z, x); if (r > .5) a.setY(i, a.getY(i) + Math.sin(th * 7 + 1) * .09 * (r - .5) + Math.sin(th * 17) * .025 * (r - .5)); }
  g.computeVertexNormals(); part(g, (x, y, z, i) => i % n >= 7 ? 1 : 0); if (!tassels) return g;
  const pos = [], K = []; for (let i = 0; i < tassels; i++) { const th = i / tassels * TAU, r = .93 - (i % 3) * .16, l = .5 + R() * 1.3, side = new V(-Math.sin(th), 0, Math.cos(th)), pts = Array.from({ length: 7 }, (_, j) => new V(Math.cos(th) * (r + Math.sin(j * .9 + i) * .05), -j / 6 * l, Math.sin(th) * (r + Math.cos(j + i) * .05))); strip(pos, K, pts, t => .016 * (1 - t * .7), side, () => 2); }
  return join([g, make(pos, K)]);
}
export function stemGeo() {
  const g = new THREE.CylinderGeometry(.55, .75, 1, 12, 14, true).translate(0, .5, 0), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), th = Math.atan2(z, x), k = 1 + (1 - y) ** 5 * 1.5 + Math.sin(th * 6) * .07 * (1.3 - y) + noise(x * 4, y * 6, z * 4) * .08; a.setXYZ(i, x * k + Math.sin(y * 2.2) * .9, y, z * k); }
  g.computeVertexNormals(); return part(g, (x, y) => y);
}
export const STEMTOP = Math.sin(2.2) * .9;          // how far sideways the top of a stem of width 1 ends up
export function jellyGeo() {
  const bell = part(new THREE.LatheGeometry([[0, .02], [.2, 0], [.42, -.09], [.6, -.26], [.69, -.48], [.7, -.66], [.63, -.7]].map(([x, y]) => new THREE.Vector2(x, y)), 36), 0), pos = [], K = [], beads = [];
  for (let i = 0; i < 16; i++) { const th = i / 16 * TAU, r = .66 - (i % 4 === 3 ? .35 : 0), l = .8 + R() * 1.7, side = new V(-Math.sin(th), 0, Math.cos(th)), pts = Array.from({ length: 10 }, (_, j) => { const t = j / 9, w = Math.sin(t * 7 + i * 2) * .1 * t; return new V(Math.cos(th) * (r * (1 - t * .25) + w), -.64 - t * l, Math.sin(th) * (r * (1 - t * .25) + w)); }); strip(pos, K, pts, t => .03 * (1 - t) + .006, side, () => 1); const e0 = pts[9]; beads.push(part(new THREE.OctahedronGeometry(.035).translate(e0.x, e0.y, e0.z), 2)); }
  const frill = part(new THREE.CylinderGeometry(.04, .22, .9, 9, 6, true).translate(0, -.45, 0), 0), fa = frill.attributes.position; for (let i = 0; i < fa.count; i++) fa.setX(i, fa.getX(i) + Math.sin(fa.getY(i) * 11) * .06);
  return join([bell, frill, make(pos, K), ...beads, part(new THREE.CylinderGeometry(.015, .03, 1.6, 5, 4, true).translate(0, .8, 0), 3)]);
}
// a clutch of six-sided points, each its own lean
export function crystalGeo(seed = 1, n = 11) {
  const r = rng(seed * 77 + 3), L = [];
  for (let i = 0; i < n; i++) { const big = i === 0, h = big ? 1.7 : .35 + r() * r() * 1.2, w = big ? .2 : .045 + h * .09, a = r() * TAU, d = big ? 0 : .1 + r() * .42, lean = big ? r() * .14 : .2 + r() * .75;
    const g = join([new THREE.CylinderGeometry(w, w * .82, h, 6, 2, true).translate(0, h / 2, 0), new THREE.ConeGeometry(w, w * 2.4, 6, 1, true).translate(0, h + w * 1.2, 0)]); part(g, (x, y) => y / (h + w * 2.4));
    g.rotateY(r() * TAU).rotateZ(-lean).rotateY(-a).translate(Math.cos(a) * d, -.08, Math.sin(a) * d); L.push(g); }
  return join(L);
}
export function tuftGeo(n = 9, bend = 1, w = .045) {
  const pos = [], K = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU + R(), h = .5 + R() * .7, out = (.15 + R() * .45) * bend, side = new V(-Math.sin(a), 0, Math.cos(a)); strip(pos, K, Array.from({ length: 5 }, (_, j) => { const t = j / 4; return new V(Math.cos(a) * (.05 + out * t * t), h * t * (1 - t * t * .3 * bend), Math.sin(a) * (.05 + out * t * t)); }), t => w * (1 - t) + .003, side); }
  return make(pos, K);
}
export function fernGeo(n = 8) {
  const pos = [], K = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R() * .5, len = .8 + R() * .5, up = .8 + R() * .7, dir = new V(Math.cos(a), 0, Math.sin(a)), side = new V(-dir.z, 0, dir.x), at = t => new V(dir.x * t * len, up * Math.sin(t * 2.2) * .9, dir.z * t * len);
    strip(pos, K, Array.from({ length: 9 }, (_, j) => at(j / 8)), t => .02 * (1 - t) + .004, side);
    for (let j = 1; j < 14; j++) { const t = j / 14, c = at(t), d = at(t + .06), l = .26 * Math.sin(t * 3) + .04; for (const k of [-1, 1]) { pos.push(c.x, c.y, c.z, d.x, d.y, d.z, d.x + side.x * k * l + dir.x * .06, d.y - l * .25, d.z + side.z * k * l + dir.z * .06); K.push(t * .6, t * .6, 1); } }
  }
  return make(pos, K);
}
export function leafGeo(n = 6) {
  const L = [];
  for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(.62, 1.25, 6, 10).translate(0, .625, 0), a = g.attributes.position, lean = .5 + R() * .65, ang = i / n * TAU + R() * .6, k = .7 + R() * .5, K = new Float32Array(a.count);
    for (let j = 0; j < a.count; j++) { const x = a.getX(j), v = a.getY(j) / 1.25, wide = Math.sin(Math.PI * Math.min(1, v * .96 + .04)), bend = v * v * lean; a.setXYZ(j, x * wide * k, (v * 1.25 * Math.cos(bend) + Math.abs(x) * .3) * k, (Math.sin(bend) * v * 1.25) * k); K[j] = .15 + v * .55 + (Math.abs(x) < .03 ? .3 : 0) + (Math.abs(x) > .27 ? .35 : 0); }
    g.setAttribute('aK', new THREE.BufferAttribute(K, 1)); g.rotateY(ang); g.computeVertexNormals(); L.push(g); }
  return join(L);
}
export function vineGeo() {
  const pos = [], K = [], beads = [];
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .12 + R() * .05, z = R() * .12, l = .55 + R() * .45, pts = Array.from({ length: 12 }, (_, j) => { const t = j / 11; return new V(x + Math.sin(t * 9 + i) * .035, -t * l, z + Math.cos(t * 7 + i * 2) * .035); }); strip(pos, K, pts, () => .012, new V(i % 2, 0, 1 - i % 2), () => .2); for (let j = 3; j < 12; j += 4) beads.push(part(new THREE.OctahedronGeometry(.012).translate(pts[j].x, pts[j].y, pts[j].z), 2)); }
  return join([make(pos, K), ...beads]);
}
export function fishGeo() {
  const body = part(new THREE.LatheGeometry([[0, -.19], [.018, -.16], [.05, -.07], [.072, .03], [.06, .11], [.03, .17], [0, .19]].map(([x, y]) => new THREE.Vector2(x, y)), 14).rotateX(Math.PI / 2).scale(.62, 1, 1), 0);
  const fin = v => part(make(v, new Array(v.length / 3).fill(1)), 1);
  return join([body, fin([0, 0, -.17, 0, .11, -.31, 0, .015, -.25, 0, 0, -.17, 0, -.015, -.25, 0, -.11, -.31]), fin([0, .065, .04, 0, .15, -.07, 0, .05, -.09]), fin([.035, -.02, .07, .12, -.07, -.01, .035, -.04, 0, -.035, -.02, .07, -.12, -.07, -.01, -.035, -.04, 0])]);
}
export function hairGeo(n = 11) {
  const L = [];
  for (let i = 0; i < n; i++) { const a = R() * TAU, d = Math.sqrt(R()) * .28, h = .55 + R() * .5, curl = .05 + R() * .09, f = 7 + R() * 7, ph = R() * TAU, lean = .1 + R() * .4;
    const c = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, j) => { const t = j / 6; return new V(Math.cos(a) * (d + lean * t * t) + Math.cos(t * f + ph) * curl * t, h * t * (1 - t * t * lean * .5), Math.sin(a) * (d + lean * t * t) + Math.sin(t * f + ph) * curl * t); }));
    const g = new THREE.TubeGeometry(c, 9, .017, 3), p0 = g.attributes.position; for (let j = 0; j < p0.count; j++) { const t = Math.floor(j / 4) / 9, at = c.getPoint(Math.min(1, t)); p0.setXYZ(j, at.x + (p0.getX(j) - at.x) * (1.4 - t * 1.2), at.y + (p0.getY(j) - at.y) * (1.4 - t * 1.2), at.z + (p0.getZ(j) - at.z) * (1.4 - t * 1.2)); } L.push(g); }
  const g = join(L); g.computeVertexNormals(); return part(g, (x, y) => y);
}
// lumps of stone. ledges: stepped like the walls
export function boulderGeo(seed = 1, detail = 3, ledge = .12) {
  const g = new THREE.IcosahedronGeometry(1, detail), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); const k = 1 + noise(p.x * 1.6 + seed, p.y * 1.6, p.z * 1.6) * .42 + noise(p.x * 4.2, p.y * 4.2 + seed, p.z * 4.2) * .16 + Math.sin((p.y + noise(p.x * 2, p.y, p.z * 2) * .3) * 11) * ledge * .5; a.setXYZ(i, p.x * k, p.y * k, p.z * k); }
  g.computeVertexNormals(); return g;
}
// a standing pillar of layered stone, 1 high and 1 across at the foot
export function spireGeo(seed = 1, top = .3, seg = 14, rows = 30) {
  const g = new THREE.CylinderGeometry(top, 1, 1, seg, rows).translate(0, .5, 0), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), r = Math.hypot(x, z); if (r < 1e-4) continue; const th = Math.atan2(z, x), step = Math.floor((y + noise(seed, th * 2, 3) * .04) * 13), k = 1 + noise(step * 7.3 + seed, th * 1.5, 0) * .34 + noise(x * 3 + seed, y * 9, z * 3) * .2 + (1 - y) ** 4 * .5 + noise(x * 8, y * 22, z * 8) * .07; a.setXYZ(i, x * k + noise(seed, y * 2.5, 1) * .22 * y, y, z * k + noise(seed, y * 2.5, 9) * .22 * y); }
  g.computeVertexNormals(); return g;
}
export function archGeo(seed = 1) {
  const c = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const t = i / 8 * Math.PI; return new V(Math.cos(t) * (1 + noise(seed, i, 2) * .12), Math.sin(t) * (1.05 + noise(seed, i, 5) * .22) - .06, noise(seed, i, 8) * .14); }));
  const g = new THREE.TubeGeometry(c, 60, .13, 10), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const t = Math.floor(i / 11) / 60, o = c.getPoint(Math.min(1, t)); p.fromBufferAttribute(a, i).sub(o); const k = 1 + noise(t * 17 + seed, p.x * 14, p.y * 14) * .55 + noise(t * 55, p.z * 30, seed) * .22 + Math.abs(t - .5) ** 2 * 3.6; p.multiplyScalar(k).add(o); a.setXYZ(i, p.x, p.y, p.z); }
  g.computeVertexNormals(); return g;
}
export const quad = () => new THREE.PlaneGeometry(1, 1);
// n of one thing. each(i) sets p (where), s (size), e (turn) and col; returns nothing
export function many(group, geo, mat, n, each) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; for (let i = 0; i < n; i++) { e.set(0, 0, 0); s.set(1, 1, 1); p.set(0, 0, 0); col.setRGB(1, 1, 1); each(i, e); m.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); m.setColorAt(i, col); } m.frustumCulled = false; group.add(m); return m;
}

// ---------------------------------------------------------------- the desert: hoodoos, old bones, older statues, cactus, palms, water and dust devils
export function hoodooGeo(seed = 1) {
  const P = [[1, 0], [.62, .06], [.46, .18], [.55, .26], [.34, .4], [.43, .48], [.27, .62], [.23, .74], [.52, .78], [.6, .84], [.47, .9], [.22, .95], [0, 1]], pts = [];
  for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 4; j++) { const t = j / 4; pts.push(new THREE.Vector2(P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t)); }
  pts.push(new THREE.Vector2(0, 1));
  const g = new THREE.LatheGeometry(pts, 22), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + noise(x * 2.5 + seed, y * 7, z * 2.5) * .28 + noise(x * 9, y * 19, z * 9 + seed) * .1 + Math.sin(y * 46 + noise(x * 2, y * 2, z * 2) * 3) * .045; a.setXYZ(i, x * k + noise(seed, y * 2.2, 3) * .2 * y, y, z * k + noise(seed, y * 2.2, 11) * .2 * y); }
  g.computeVertexNormals(); return g;
}
// hexagonal columns of black stone, standing shoulder to shoulder
export function basaltGeo(seed = 1) {
  const r = rng(seed * 31 + 7), L = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = (i + (j & 1) * .5) * .34, z = j * .3, d = Math.hypot(x, z); if (d > .7 || r() < .12) continue; const h = Math.max(.12, (1 - d * 1.1) * (.6 + r() * .7)); L.push(new THREE.CylinderGeometry(.185, .2, h + .2, 6, 1).rotateY((r() - .5) * .08).translate(x, h / 2 - .1, z)); }
  return mergeGeometries(L);
}
const tone = (g, fn) => { const G = g.index ? g.toNonIndexed() : g, a = G.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { fn(col, a.getX(i), a.getY(i), a.getZ(i)); c.set([col.r, col.g, col.b], i * 3); } G.setAttribute('color', new THREE.BufferAttribute(c, 3)); return G; };
const ivory = (c, x, y, z) => { const n = .9 + noise(x * 9, y * 9, z * 9) * .22 + noise(x * 31, y * 31, z * 31) * .1; c.setRGB(.6 * n, .58 * n, .5 * n); };
const tube = (pts, r, seg = 16, sides = 7, taper = 0) => { const c = new THREE.CatmullRomCurve3(pts.map(v => new V(...v))), g = new THREE.TubeGeometry(c, seg, r, sides), a = g.attributes.position; if (taper) for (let i = 0; i < a.count; i++) { const t = Math.floor(i / (sides + 1)) / seg, o = c.getPointAt(Math.min(1, t)), k = 1 - taper * t; a.setXYZ(i, o.x + (a.getX(i) - o.x) * k, o.y + (a.getY(i) - o.y) * k, o.z + (a.getZ(i) - o.z) * k); } return g; };
export function boneGeo() {
  return tone(mergeGeometries([tube([[-.5, .07, 0], [-.2, .1, .02], [.2, .1, -.02], [.5, .07, 0]], .045), ...[-1, 1].flatMap(k => [-1, 1].map(j => new THREE.SphereGeometry(.075, 9, 7).translate(k * .52, .07 + j * .01, j * .055)))]), ivory);
}
// the cage of something very big, half sunk in the sand. 1 high
export function ribsGeo() {
  const L = [];
  for (let i = 0; i < 9; i++) { const x = (i - 4) * .36, k = 1 - Math.abs(i - 3) * .1; for (const s of [-1, 1]) L.push(tube([[x, .92 * k, 0], [x + .02, 1.02 * k, s * .34 * k], [x + .06, .74 * k, s * .66 * k], [x + .1, .32 * k, s * .72 * k], [x + .16, -.08, s * .52 * k]], .055 * k, 18, 7, .7)); L.push(new THREE.SphereGeometry(.11 * k, 10, 8).scale(1.3, 1, 1.2).translate(x, .92 * k, 0), new THREE.ConeGeometry(.05 * k, .3 * k, 7).rotateZ(.5).translate(x - .04, 1.1 * k, 0)); }
  L.push(tube([[1.7, .5, 0], [2.1, .28, .2], [2.6, .08, .1], [3, -.05, -.2]], .07, 20, 7, .8));
  return tone(mergeGeometries(L), ivory);
}
export function skullGeo() {
  const eyes = [[-.3, .5, .56], [.3, .5, .56]], g = new THREE.SphereGeometry(.55, 48, 36), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i); p.y *= .85; p.z *= 1.05; const snout = Math.max(0, p.z / .55) * Math.max(0, .1 - p.y) * 1.3; p.z += snout; p.x *= 1 - snout * .5; p.y += .45;
    for (const [x, y, z] of eyes) { const d = Math.hypot(p.x - x * .75, p.y - y, p.z - z * .82); if (d < .2) p.z -= (.2 - d) * 1.5; }
    const nose = Math.hypot(p.x, (p.y - .3) * .7, p.z - .68); if (nose < .12) p.z -= (.12 - nose) * 1.3;
    a.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
  const horns = [-1, 1].map(s => tube([[s * .36, .76, .02], [s * .72, .98, -.04], [s * .98, 1.28, .08], [s * .96, 1.52, .34]], .1, 24, 8, .93));
  const teeth = Array.from({ length: 9 }, (_, i) => new THREE.ConeGeometry(.033, .17, 6).rotateX(Math.PI).translate((i - 4) * .065, .12, .72 - Math.abs(i - 4) * .025));
  const jaw = tube([[-.34, .2, .1], [-.27, .03, .55], [0, -.01, .74], [.27, .03, .55], [.34, .2, .1]], .065, 24, 8);
  return tone(mergeGeometries([g, ...horns, ...teeth, jaw]), (c, x, y, z) => { ivory(c, x, y, z); const d = Math.min(...eyes.map(([ex, ey, ez]) => Math.hypot(x - ex * .75, y - ey, z - ez * .7)), Math.hypot(x, (y - .3) * .7, z - .6) + .06); if (d < .19) c.multiplyScalar(.07 + Math.max(0, d - .12) * 6); });
}
// an old stone face, half sunk: heavy brow, long nose, pursed mouth, long ears. 2 high, looks along +z
export function moaiGeo() {
  const g = new THREE.BoxGeometry(1, 2, .8, 40, 72, 30), a = g.attributes.position, bump = (x, y, cx, cy, rx, ry) => Math.max(0, 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2);
  for (let i = 0; i < a.count; i++) {
    let x = a.getX(i), y = a.getY(i) + 1, z = a.getZ(i); const front = z > .39, side = Math.abs(x) > .49;
    const round = 1 - .16 * (Math.abs(z) / .4) ** 3; x *= (1.02 - .1 * Math.abs(y - 1.1) - (y > 1.75 ? (y - 1.75) * .5 : 0)) * round; z *= (1 - (y > 1.7 ? (y - 1.7) * .7 : 0)) * (1 - .14 * Math.abs(x * 2) ** 3);
    if (front) {
      z += .2 * bump(x, y, 0, 1.47, .52, .1);                                                   // brow
      z -= .13 * (bump(x, y, -.22, 1.34, .17, .09) + bump(x, y, .22, 1.34, .17, .09));          // eyes
      if (y > .83 && y < 1.45) z += Math.max(0, 1 - Math.abs(x) / (.09 + (1.45 - y) * .09)) * (.12 + (1.45 - y) * .28) * (y < .9 ? (y - .83) / .07 : 1);          // nose
      z += .09 * bump(x, y, 0, .68, .26, .07) - .07 * bump(x, y, 0, .66, .28, .018) + .14 * bump(x, y, 0, .36, .34, .2) - .05 * bump(x, y, 0, .53, .3, .05);          // lips, chin
    }
    if (side) x += Math.sign(x) * (.11 * bump(z, y, -.02, 1.15, .14, .42) - .06 * bump(z, y, -.02, 1.18, .06, .28));          // ears
    const n = noise(x * 5, y * 5, z * 5) * .022 + noise(x * 17, y * 17, z * 17) * .011;
    a.setXYZ(i, x + n, y + n, z + n);
  }
  g.computeVertexNormals(); return g;
}
export function cactusGeo(seed = 1) {
  const r = rng(seed * 13), rib = (g, c, seg, sides) => { const a = g.attributes.position, curve = new THREE.CatmullRomCurve3(c.map(v => new V(...v))); for (let i = 0; i < a.count; i++) { const j = i % (sides + 1), o = curve.getPointAt(Math.min(1, Math.floor(i / (sides + 1)) / seg)), k = 1 + (j % 2 ? .14 : -.06); a.setXYZ(i, o.x + (a.getX(i) - o.x) * k, o.y + (a.getY(i) - o.y) * k, o.z + (a.getZ(i) - o.z) * k); } g.computeVertexNormals(); return g; };
  const limb = (pts, w) => rib(tube(pts, w, 14, 16), pts, 14, 16), L = [limb([[0, -.1, 0], [0, .35, 0], [0, .7, 0], [0, 1, 0]], .09)], tips = [[0, 1, 0, .09]];
  for (let i = 0; i < 1 + (r() * 3 | 0); i++) { const th = r() * TAU, y = .3 + r() * .3, out = .2 + r() * .1, up = y + .2 + r() * .25, c = Math.cos(th), sn = Math.sin(th); L.push(limb([[0, y, 0], [c * out * .8, y + .02, sn * out * .8], [c * out, y + .14, sn * out], [c * out, up, sn * out]], .058)); tips.push([c * out, up, sn * out, .058]); }
  const green = (c, x, y, z) => c.setRGB(.05, .17, .08).multiplyScalar(.8 + y * .6 + noise(x * 30, y * 30, z * 30) * .3);
  const G = L.map(g => tone(g, green));
  for (const [x, y, z, w] of tips) { G.push(tone(new THREE.SphereGeometry(w, 14, 8, 0, TAU, 0, Math.PI / 2).translate(x, y, z), green)); if (r() < .7) for (let i = 0; i < 5; i++) G.push(tone(new THREE.IcosahedronGeometry(.028, 0).translate(x + Math.cos(i * 1.26) * w * .6, y + w * .8, z + Math.sin(i * 1.26) * w * .6), c => c.setRGB(1.5, .14, .55))); }
  return mergeGeometries(G);
}
export function palmGeo() {
  return tone(tube([[0, -.05, 0], [.04, .3, .01], [.12, .65, 0], [.24, 1, -.02]], .045, 36, 9, .45), (c, x, y) => c.setRGB(.23, .13, .06).multiplyScalar(.75 + .4 * (Math.floor(y * 30) % 2) + y * .2));
}
export const PALMTOP = [.24, 1, -.02];
export function frondGeo(n = 11) {
  const pos = [], K = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + R() * .3, len = .45 + R() * .2, lift = .06 + R() * .2, dir = new V(Math.cos(a), 0, Math.sin(a)), side = new V(-dir.z, 0, dir.x), at = t => new V(dir.x * t * len, lift * Math.sin(t * 2.4) - t * t * t * .24, dir.z * t * len);
    strip(pos, K, Array.from({ length: 9 }, (_, j) => at(j / 8)), t => .006 * (1 - t) + .002, side);
    for (let j = 1; j < 18; j++) { const t = j / 18, c = at(t), d = at(t + .045), l = .12 * Math.sin(t * 2.7) + .02; for (const k of [-1, 1]) { pos.push(c.x, c.y, c.z, d.x, d.y, d.z, d.x + side.x * k * l + dir.x * .05, d.y - l * .45, d.z + side.z * k * l + dir.z * .05); K.push(.45, .45, .9); } }
  }
  return make(pos, K);
}
export function poolMat() {          // still water in the sand: sky in it, rings on it, its own light from below
  return new THREE.ShaderMaterial({ uniforms: { uT: T }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vQ; varying vec3 vV, vN;
void main(){
  vQ = position.xz; vec4 mv = modelViewMatrix*instanceMatrix*vec4(position,1.); vV = -mv.xyz; vN = normalize(normalMatrix*mat3(instanceMatrix)*vec3(0.,1.,0.));
  gl_Position = projectionMatrix*mv;
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT; varying vec2 vQ; varying vec3 vV, vN;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float r = length(vQ), edge = smoothstep(1., .86, r + (vn(vec3(vQ*4.,1.))-.5)*.3); if(edge <= 0.) discard;
  float f = pow(1.-abs(dot(normalize(vN), normalize(vV))), 3.);
  float w = vn(vec3(vQ*7.+vn(vec3(vQ*3.,uT*.2))*2., uT*.35)), line = pow(1.-abs(sin(w*11.)), 14.), glint = pow(max(0., vn(vec3(vQ*19., uT*.9))-.72)*3.6, 4.);
  vec3 c = mix(vec3(.004,.11,.12), vec3(.01,.035,.09), smoothstep(.2,.8,r)) + vec3(.02,.5,.45)*smoothstep(.9,0.,r)*.25 + vec3(.5,.62,.9)*f*.5 + vec3(.2,.9,.85)*line*.16 + vec3(2.)*glint + vec3(.1,.7,.6)*smoothstep(.86,.99,r)*.5;
  gl_FragColor = vec4(c, edge*(.86+f*.14));
}` });
}
export function devilMat() {          // a dust devil: ropes of sand winding up and widening
  return new THREE.ShaderMaterial({ uniforms: { uT: T }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uT; varying vec3 vL, vCol; varying float vPh;
void main(){
  vec3 t = position; float h = t.y, ph = instanceMatrix[3].x*.37+instanceMatrix[3].z*.71; vPh = ph; vL = position; vCol = instanceColor;
  t.x += sin(uT*1.7+h*5.+ph)*.16*h + sin(uT*.21+ph)*1.4; t.z += cos(uT*1.3+h*4.+ph)*.16*h + cos(uT*.17+ph)*1.4;
  gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(t,1.);
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT; varying vec3 vL, vCol; varying float vPh;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float an = atan(vL.z, vL.x), h = vL.y, spin = an + h*9. - uT*5.;
  float n = vn(vec3(cos(spin)*2.3, sin(spin)*2.3, h*9.-uT*2.+vPh)), m = vn(vec3(cos(spin*2.)*3., sin(spin*2.)*3., h*26.-uT*5.));
  float a = smoothstep(.42,.85, n*.65+m*.35) * smoothstep(0.,.05,h)*(1.-smoothstep(.55,1.,h));
  gl_FragColor = vec4(vCol*(.7+.6*m), a*.6);
}` });
}
export const devilGeo = () => { const g = new THREE.CylinderGeometry(1, 1, 1, 28, 30, true).translate(0, .5, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), k = .05 + y * y * .24 + y * .06; a.setXYZ(i, a.getX(i) * k, y, a.getZ(i) * k); } return g; };
