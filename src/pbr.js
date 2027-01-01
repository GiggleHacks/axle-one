// pbr.js - restored from the live 1.14.37 build
import * as THREE from 'three';
let NODE = typeof document < "u";
let uTime = { value: 0 };
let cache = /* @__PURE__ */ new Map();
let once = (e, t) => {
  let n = cache.get(e);
  return n || (n = t(), cache.set(e, n)), n;
};
function hashTile(e, t, n, o) {
  let i = (e % n + n) % n, s = (t % n + n) % n, a = Math.imul(i, 374761393) ^ Math.imul(s, 668265263) ^ Math.imul(o, 1442695041);
  return a = Math.imul(a ^ a >>> 13, 1274126177), ((a ^ a >>> 16) >>> 0) / 4294967296;
}
function valueNoise(e, t, n, o) {
  let i = Math.floor(e), s = Math.floor(t), a = e - i, r = t - s, l = a * a * (3 - 2 * a), c = r * r * (3 - 2 * r), u = hashTile(i, s, n, o), h = hashTile(i + 1, s, n, o), d = hashTile(i, s + 1, n, o), p = hashTile(i + 1, s + 1, n, o);
  return u + (h - u) * l + (d + (p - d) * l - (u + (h - u) * l)) * c;
}
function fbmTile(e, t, n, o, i) {
  let s = 0, a = 0.5, r = 0, l = n;
  for (let c = 0; c < o; c++) s += valueNoise(e * l, t * l, l, i + c * 31) * a, r += a, a *= 0.5, l *= 2;
  return s / r;
}
function canvasOf(e, t) {
  let n = document.createElement("canvas");
  return n.width = n.height = e, t(n.getContext("2d"), e), n;
}
function normalFrom(e, t, n = 3.2, o = 0.72, i = 0.28) {
  let s = canvasOf(e, (l, c) => {
    let u = l.createImageData(c, c), h = u.data, d = (p, m) => t[(m % c + c) % c * c + (p % c + c) % c];
    for (let p = 0; p < c; p++) for (let m = 0; m < c; m++) {
      let g = (d(m + 1, p) - d(m - 1, p)) * n, y = (d(m, p + 1) - d(m, p - 1)) * n, v = Math.hypot(g, y, 1), w = (p * c + m) * 4;
      h[w] = (-g / v * 0.5 + 0.5) * 255, h[w + 1] = (-y / v * 0.5 + 0.5) * 255, h[w + 2] = (1 / v * 0.5 + 0.5) * 255, h[w + 3] = 255;
    }
    l.putImageData(u, 0, 0);
  }), a = canvasOf(e, (l, c) => {
    let u = l.createImageData(c, c), h = u.data;
    for (let d = 0; d < c * c; d++) {
      let p = Math.max(12, Math.min(248, Math.round((o + (0.5 - t[d]) * i) * 255)));
      h[d * 4] = h[d * 4 + 1] = h[d * 4 + 2] = p, h[d * 4 + 3] = 255;
    }
    l.putImageData(u, 0, 0);
  }), r = (l, c = false) => {
    let u = new THREE.CanvasTexture(l);
    return u.wrapS = u.wrapT = THREE.RepeatWrapping, u.anisotropy = 4, c && (u.colorSpace = THREE.SRGBColorSpace), u;
  };
  return { normalMap: r(s, false), roughnessMap: r(a, false) };
}
function pbrSet(e, t, n) {
  return once("set:" + e, () => {
    if (!NODE) return {};
    let o = 256, i = new Float32Array(o * o), { c0: s, c1: a, c2: r, crackCol: l, strata: c = 0, masonry: u = 0, metalPanel: h = 0, strength: d = 3.4, roughBase: p = 0.78, roughVar: m = 0.34, rep: g = 2 } = n, y = canvasOf(o, (A) => {
      let S = A.createImageData(o, o), x = S.data;
      for (let b = 0; b < o; b++) {
        let T = b / o;
        for (let E = 0; E < o; E++) {
          let R = E / o, k = fbmTile(R, T, 4, 5, t), Y = 1 - Math.abs(fbmTile(R, T, 6, 3, t + 101) * 2 - 1), _ = Math.pow(Math.max(0, Y), 7), L = fbmTile(R, T, 24, 2, t + 211);
          if (k = k * 0.65 + L * 0.2 - _ * 0.35, c > 0) {
            let I = Math.sin((T * 14 + fbmTile(R, T, 4, 3, t + 7) * 2.4) * Math.PI) * 0.5 + 0.5;
            k = k * (1 - c * 0.35) + I * c * 0.35;
          }
          if (u > 0) {
            let I = Math.floor(T * 8), F = (I & 1) * 0.5, G = T * 8 % 1, j = (R * 4 + F) % 1;
            k = (G < 0.055 || G > 0.945 || j < 0.035 || j > 0.965 ? 1 : 0) ? k * 0.22 : k * 0.85 + 0.16;
          }
          if (h > 0) {
            let I = T * 4 % 1, F = R * 4 % 1, G = I < 0.028 || I > 0.972 || F < 0.028 || F > 0.972 ? 1 : 0, j = Math.hypot(F - 0.08, I - 0.08) < 0.028 || Math.hypot(F - 0.92, I - 0.08) < 0.028 || Math.hypot(F - 0.08, I - 0.92) < 0.028 || Math.hypot(F - 0.92, I - 0.92) < 0.028 ? 1 : 0, q = fbmTile(R * 0.25, T * 3, 16, 2, t + 55) * 0.12;
            k = G ? 0.12 : j ? 0.95 : 0.54 + q + (L - 0.5) * 0.08;
          }
          i[b * o + E] = Math.max(0, Math.min(1, k));
          let P = Math.max(0, Math.min(1, k)), U = (b * o + E) * 4, W = s[0] + (a[0] - s[0]) * P + (r[0] - a[0]) * Math.max(0, P - 0.55) * 1.4, z = s[1] + (a[1] - s[1]) * P + (r[1] - a[1]) * Math.max(0, P - 0.55) * 1.4, H = s[2] + (a[2] - s[2]) * P + (r[2] - a[2]) * Math.max(0, P - 0.55) * 1.4;
          if (l && _ > 0.42) {
            let I = Math.min(1, (_ - 0.42) * 2.4);
            W = W * (1 - I) + l[0] * I, z = z * (1 - I) + l[1] * I, H = H * (1 - I) + l[2] * I;
          }
          x[U] = Math.max(0, Math.min(255, W * 255)), x[U + 1] = Math.max(0, Math.min(255, z * 255)), x[U + 2] = Math.max(0, Math.min(255, H * 255)), x[U + 3] = 255;
        }
      }
      A.putImageData(S, 0, 0);
    }), v = new THREE.CanvasTexture(y);
    v.wrapS = v.wrapT = THREE.RepeatWrapping, v.colorSpace = THREE.SRGBColorSpace, v.anisotropy = 4;
    let { normalMap: w, roughnessMap: M } = normalFrom(o, i, d, p, m);
    for (let A of [v, w, M]) A.repeat.set(g, g);
    return { map: v, normalMap: w, roughnessMap: M };
  });
}
function basaltMat(e = {}) {
  let t = pbrSet("basalt", 41, { c0: [0.04, 0.035, 0.038], c1: [0.11, 0.1, 0.105], c2: [0.18, 0.16, 0.155], crackCol: e.hot ? [0.75, 0.18, 0.03] : [0.02, 0.02, 0.025], strata: 0.35, strength: 4.4, roughBase: 0.78, roughVar: 0.36, rep: 3 });
  return new THREE.MeshStandardMaterial({ color: e.color ?? 16777215, ...t, normalScale: new THREE.Vector2(1.4, 1.4), roughness: e.roughness ?? 0.84, metalness: e.metalness ?? 0.14, emissive: new THREE.Color(e.emissive ?? (e.hot ? "#420a02" : "#060303")), emissiveIntensity: e.emissiveIntensity ?? (e.hot ? 0.55 : 0.15), side: e.side ?? THREE.FrontSide });
}
function stoneMat(e = {}) {
  let t = pbrSet("stone", 89, { c0: [0.14, 0.15, 0.16], c1: [0.34, 0.35, 0.34], c2: [0.48, 0.47, 0.43], crackCol: [0.08, 0.12, 0.09], masonry: 1, strength: 4.2, roughBase: 0.82, roughVar: 0.3, rep: 3 });
  return new THREE.MeshStandardMaterial({ color: e.color ?? 14541542, ...t, normalScale: new THREE.Vector2(1.35, 1.35), roughness: e.roughness ?? 0.86, metalness: e.metalness ?? 0.06, emissive: new THREE.Color(e.emissive ?? "#070c10"), emissiveIntensity: e.emissiveIntensity ?? 0.18 });
}
function steelMat(e = {}) {
  let t = pbrSet("steel", 137, { c0: [0.1, 0.11, 0.13], c1: [0.24, 0.27, 0.31], c2: [0.42, 0.46, 0.5], metalPanel: 1, strength: 3.6, roughBase: 0.42, roughVar: 0.28, rep: e.rep ?? 2 });
  return new THREE.MeshStandardMaterial({ color: e.color ?? 13687008, ...t, normalScale: new THREE.Vector2(1.15, 1.15), roughness: e.roughness ?? 0.42, metalness: e.metalness ?? 0.82, emissive: new THREE.Color(e.emissive ?? "#04080e"), emissiveIntensity: e.emissiveIntensity ?? 0.12 });
}
function caveMat(e = {}) {
  let t = pbrSet("cave", 211, { c0: [0.11, 0.095, 0.082], c1: [0.26, 0.23, 0.195], c2: [0.4, 0.36, 0.3], strata: 0.75, strength: 4.5, roughBase: 0.76, roughVar: 0.38, rep: 3 });
  return new THREE.MeshStandardMaterial({ color: e.color ?? 14208964, ...t, normalScale: new THREE.Vector2(1.45, 1.45), roughness: e.roughness ?? 0.82, metalness: e.metalness ?? 0.08, emissive: new THREE.Color(e.emissive ?? "#080706"), emissiveIntensity: e.emissiveIntensity ?? 0.14 });
}
let NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x), mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x), f.y); }
float fbm2(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*vn2(p); p = mat2(.8,-.6,.6,.8)*p*2.06 + vec2(3.1,1.7); a *= .5; } return v; }
vec3 blackbody(float k){
  // Physically calibrated volcanic black-body curve: 0 -> charred obsidian, 0.35 -> deep crimson, 0.7 -> molten orange, 1.0 -> hot gold-white
  vec3 c = mix(vec3(.022,.019,.021), vec3(.42,.028,.005), smoothstep(.08,.40,k));
  c = mix(c, vec3(1.25,.28,.018), smoothstep(.38,.70,k));
  c = mix(c, vec3(2.25,1.08,.22), smoothstep(.68,.92,k));
  c = mix(c, vec3(3.1,2.45,1.35), smoothstep(.90,1.0,k));
  return c;
}
`;
function sparkTex() {
  return once("tex:spark", () => {
    if (!NODE) return null;
    let e = 64, t = canvasOf(e, (o) => {
      let i = o.createRadialGradient(e / 2, e / 2, 0, e / 2, e / 2, e / 2);
      i.addColorStop(0, "rgba(255,255,255,1)"), i.addColorStop(0.28, "rgba(255,235,195,0.85)"), i.addColorStop(0.62, "rgba(255,155,70,0.28)"), i.addColorStop(1, "rgba(0,0,0,0)"), o.fillStyle = i, o.fillRect(0, 0, e, e);
    }), n = new THREE.CanvasTexture(t);
    return n.colorSpace = THREE.SRGBColorSpace, n;
  });
}
function lavaMat(e = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uT: uTime, uHeat: { value: e.heat ?? 0.72 }, uScale: { value: e.scale ?? 14 } }, transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying vec3 vLocal;
void main(){
  vUv = uv; vLocal = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uHeat, uScale;
varying vec2 vUv; varying vec3 vLocal;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec2 c = vUv * 2. - 1.;
  float rad = length(c);
  if(rad > 1.) discard;
  vec2 p = c * uScale * 1.35;
  vec2 flow = vec2(uT * .09, -uT * .06);
  float w1 = fbm2(p * .55 + flow);
  float w2 = fbm2(p * 1.25 - flow * 1.15 + vec2(w1 * 1.9));
  float grit = fbm2(p * 5.2 + vec2(w2 * .4));
  // Sharp cooled basalt crust plates separated by narrow incandescent lava fissures
  float fissure = 1. - abs(w2 * 2. - 1.);
  float crack = pow(clamp(fissure, 0., 1.), 5.2);
  float fineCrack = pow(clamp(1. - abs(fbm2(p * 2.6 + flow * .8) * 2. - 1.), 0., 1.), 6.0) * .55;
  float boil = fbm2(p * 3.1 + vec2(uT * .28, uT * .19));
  float pool = smoothstep(.66, .92, w1) * .48;
  float temp = clamp((crack * (0.78 + 0.35 * boil) + fineCrack + pool) * uHeat, 0., 1.);
  // Edge cooling so molten lake blends organically into surrounding cavern rock
  float edgeCool = 1. - smoothstep(.56, .98, rad);
  temp *= (.22 + .78 * edgeCool);
  vec3 col = blackbody(temp);
  // Crisp rough basalt rock texture & subtle hot-rim sheen on cooled dark plates
  float crust = 1. - smoothstep(.14, .38, temp);
  col += crust * vec3(.055, .042, .038) * (grit * .85 + pow(boil, 3.) * .45);
  float alpha = smoothstep(1.0, 0.84, rad);
  gl_FragColor = vec4(col, alpha);
}` });
}
function waterMat(e = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uT: uTime, uDeep: { value: new THREE.Color(e.deep ?? "#041824") }, uTint: { value: new THREE.Color(e.tint ?? "#18a8b8") }, uScale: { value: e.scale ?? 18 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying vec3 vView;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vView = -mv.xyz;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uScale; uniform vec3 uDeep, uTint;
varying vec2 vUv; varying vec3 vView;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec2 c = vUv * 2. - 1.;
  float rad = length(c);
  if(rad > 1.) discard;
  vec2 p = c * uScale;
  float r1 = vn2(p + vec2(uT * .55, -uT * .35));
  float r2 = vn2(p * 1.9 - vec2(uT * .42, uT * .61));
  float wave = r1 * .6 + r2 * .4;
  vec3 V = normalize(vView);
  float fres = pow(1. - clamp(abs(V.y), 0., 1.), 3.2);
  float caus = pow(clamp(1. - abs(wave * 2. - 1.), 0., 1.), 4.5);
  vec3 col = mix(uDeep, uTint * .65, fres * .7 + (1. - rad) * .25) + uTint * caus * .45;
  float alpha = smoothstep(1.0, 0.72, rad) * (.72 + .22 * fres);
  gl_FragColor = vec4(col, alpha);
}` });
}
function coreMat(e = {}) {
  return new THREE.ShaderMaterial({ uniforms: { uT: uTime, uBoost: { value: e.boost ?? 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN, vV, vP;
void main(){
  vP = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vV = normalize(-mv.xyz);
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uBoost;
varying vec3 vN, vV, vP;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float facing = abs(dot(normalize(vN), normalize(vV)));
  float n1 = fbm2(vP.xy * 3.5 + vec2(uT * .7, -uT * .4));
  float n2 = fbm2(vP.yz * 5.0 - vec2(uT * .5, uT * .8));
  float turb = n1 * .6 + n2 * .4;
  float core = pow(facing, 1.55) * (.7 + .55 * turb);
  vec3 col = blackbody(clamp(core * 1.15, .15, 1.0)) * uBoost;
  float alpha = clamp(pow(facing, 1.2) * (.55 + .45 * turb), 0., .95);
  gl_FragColor = vec4(col * alpha, alpha);
}` });
}
function flameMat() {
  return new THREE.ShaderMaterial({ uniforms: { uT: uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uT;
varying vec2 vUv; varying vec3 vN, vV;
void main(){
  vUv = uv;
  vec3 p = position;
  float sway = (1. - uv.y) * .28;
  p.x += sin(uT * 5.5 + p.y * 4.5) * sway;
  p.z += cos(uT * 4.8 + p.y * 4.2) * sway;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  vV = normalize(-mv.xyz);
  vN = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT;
varying vec2 vUv; varying vec3 vN, vV;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float h = 1. - vUv.y;
  float n = fbm2(vec2(vUv.x * 5., h * 4.5 - uT * 2.8));
  float n2 = fbm2(vec2(vUv.x * 9. + 2., h * 7.5 - uT * 4.2));
  float wisp = smoothstep(.24, .88, n * .65 + n2 * .5 - h * .38);
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), .7);
  float fade = smoothstep(0., .15, h) * smoothstep(1., .22, h);
  float intensity = wisp * edge * fade;
  if(intensity < .02) discard;
  vec3 col = blackbody(clamp(.35 + intensity * .78 - h * .28, .15, 1.0));
  gl_FragColor = vec4(col * intensity * .95, intensity);
}` });
}
export { steelMat, coreMat, waterMat, stoneMat, caveMat, lavaMat, basaltMat, flameMat, sparkTex, uTime };
