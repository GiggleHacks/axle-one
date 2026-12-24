// nyc.js v2.0 - Native New York City (Manhattan) inside MegaMan Galaxy's main Three.js engine.
// Streams BikeNYC's authentic Manhattan buildings, hand-crafted landmarks, aerial ground photography,
// street-level detail packs, trees, lakes, coastline, collision, and destruction directly into Earth's Planet.group.
import * as THREE from 'three';
import earcut from 'earcut';
import * as geo from './geo.js';
import * as snd from './audio.js';
import * as DB from './debris.js';
import * as RU from './ruin.js';
import { dirOf, latOf, lonOf, bodies, baseRadius } from './ephem.js';
import { ATM, ATM_U } from './glsl.js';
import { LAMPS, TORCH } from './torchu.js';
import { still } from './frame.js';
import * as M from './main.js';
import { S, low } from './main.js';
import {
  NYC_ORIGIN, NYC_BOUNDS, NYC_SITES, isNYCSite, PHOTO_NEAR_BOUNDS, PHOTO_WEST_BOUNDS,
  SCHEMA_CITY, SCHEMA_FAR, SCHEMA_PACK,
  latLonToXZ, xzToLatLon, inBox, inNYCFootprint,
  makeNYCBasis, nycToEarth, nycToEarthRel, earthToNyc, nycNormalToEarth,
  decodeWorldFile, decodeLandmarks, decodeCanopy,
  buildReliefSampler, buildCoastIndex, NYCCollider,
} from './nyc_decode.js';

export { NYC_ORIGIN, NYC_BOUNDS, NYC_SITES, isNYCSite, latLonToXZ, xzToLatLon, inBox, inNYCFootprint };

export function overNYC(lat = S.lat, lon = S.lon, alt = S.navAlt, nav = S.nav) {
  if (!nav || nav.key !== 'earth' || S.sea || S.mode === 'TITLE') return false;
  return alt < 35 && inBox(lat, lon, NYC_BOUNDS.outer);
}

export function overCoreNYC(lat = S.lat, lon = S.lon, alt = S.navAlt, nav = S.nav) {
  if (!nav || nav.key !== 'earth' || S.sea || S.mode === 'TITLE') return false;
  return inBox(lat, lon, NYC_BOUNDS.core);
}

export function nycHour(ms = S.ms) {
  try {
    const lt = geo.localTime?.(NYC_ORIGIN.lat, NYC_ORIGIN.lon, ms);
    if (lt?.t) {
      const m = /^(\d{1,2}):(\d{2})/.exec(lt.t);
      if (m) return +(Number(m[1]) + Number(m[2]) / 60).toFixed(2);
    }
  } catch { }
  const d = new Date(ms);
  return +(((d.getUTCHours() - 5 + 24) % 24) + d.getUTCMinutes() / 60).toFixed(2);
}

// ------------------------------------------------------------------ Shared state & constants
const V = THREE.Vector3;
const R = Math.random;
const clamp = THREE.MathUtils.clamp;
const t1 = new V(), t2 = new V(), t3 = new V();

const MAX_HOLES = 32;
const MAX_DIGS = 24;
const MAX_COLLAPSE = 16;
const PACK_SIZE = 1024;
const maxActivePacks = () => low ? 5 : 9;
const packLoadDist = () => low ? 2200 : 3400;
const packDropDist = () => low ? 3400 : 4800;

let basis = null;
let planet = null;
let root = null;          // mounted inside Earth Planet.group at basis.origin (km)
let farGroup = null;      // ground + shore + far building chunks
let lmGroup = null;       // hand-crafted landmarks from far__landmarks.bin.gz
let packGroup = null;     // streamed street-level detail packs
let treeGroup = null;     // canopy trees + Central Park lakes
let rubbleGroup = null;   // collapsed skyscraper rubble heaps

let assets = null;
let replacesSet = new Set();
let loadState = 0;        // 0=idle, 1=loading, 2=core ready
let cityData = null;
let sampleRelief = null;
let coastIndex = null;
let collider = new NYCCollider();
let farChunks = new Map();      // "px,pz" -> { mesh, blocksLoaded }
let packRecords = new Map();    // "px,pz" -> { st: 1|2, group, terrains, tileKey, seen }
let packBusy = 0;
let buildQueue = [];            // incremental work queue for smooth framing
let landMaskTex = null;
let photoNearTex = null, hueNearTex = null;
let photoWestTex = null, hueWestTex = null;
let groundMat = null, bldgMat = null, lmMat = null, areaMat = null, lakeMat = null, treeMat = null, rubbleMat = null;
let activeCollapsed = [];       // [{ id, cx, cz, rx, rz, baseY, topY, rubbleY, sink, vel, mesh, q }]
let sharedU = null;
let digKey = '';
let holeDirty = true;
let lastStreamTime = 0;
let lastActive = false;

export const state = {
  // Never true: native NYC runs inside the main Three.js engine with zero iframe or loop pause
  active: false,
  busy: false,
  get loaded() { return loadState === 2; },
  get ready() { return loadState === 2 && farChunks.size > 0; },
  get buildings() { return collider.count; },
  get packs() { return packRecords.size; },
  get holes() { return collider.holes.length; },
  get collapsed() { return activeCollapsed.length; },
  get collider() { return collider; },
  get coast() { return coastIndex; },
};

// ------------------------------------------------------------------ Helpers: gzip + fetch + textures
async function fetchGunzip(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  const buf = await res.arrayBuffer();
  const u8 = new Uint8Array(buf);
  if (u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b) {
    const out = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return new Uint8Array(out);
  }
  return u8;
}

async function decodeImageTex(blob, srgb = false) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const tex = new THREE.Texture(bmp);
  tex.flipY = false;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

let _blankTex = null;
function blankTex() {
  if (!_blankTex) {
    _blankTex = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
    _blankTex.needsUpdate = true;
  }
  return _blankTex;
}

// ------------------------------------------------------------------ Shaders (WebGL2 + logdepthbuf + ATM + destruction)
const NYC_HOLES_U = /* glsl */`
uniform vec4 uHoles[${MAX_HOLES}];
uniform int uHoleN;
uniform vec4 uCollapse[${MAX_COLLAPSE}];
uniform float uCollapseY[${MAX_COLLAPSE}];
uniform int uCollapseN;
`;

const NYC_HOLES_FN = /* glsl */`
float nycBump(vec3 d, vec4 h){
  float s = fract(h.x*.0137 + h.y*.0071 + h.z*.0113)*6.2832;
  return .92 + .08*sin(dot(d,vec3(5.1,2.3,3.7))+s) + .055*sin(dot(d,vec3(-3.3,7.9,4.1))+s*2.);
}
`;

function initMaterials(P) {
  const holesArr = Array.from({ length: MAX_HOLES }, () => new THREE.Vector4());
  const digsArr = Array.from({ length: MAX_DIGS }, () => new THREE.Vector4());
  const colArr = Array.from({ length: MAX_COLLAPSE }, () => new THREE.Vector4());
  const colYArr = new Float32Array(MAX_COLLAPSE);

  sharedU = {
    ...P.u,
    ...TORCH,
    uHoles: { value: holesArr },
    uHoleN: { value: 0 },
    uDig: { value: digsArr },
    uDigN: { value: 0 },
    uCollapse: { value: colArr },
    uCollapseY: { value: colYArr },
    uCollapseN: { value: 0 },
    uPhotoNear: { value: blankTex() },
    uHueNear: { value: blankTex() },
    uPhotoWest: { value: blankTex() },
    uHueWest: { value: blankTex() },
    uPhotoReady: { value: 0 },
    uLandMask: { value: blankTex() },
    uMaskReady: { value: 0 },
  };

  const def = { ...P.def };

  // 1. Ground aerial photo + coastline mask + crater discard shader
  groundMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aNyc;
uniform float uInv;
varying vec3 vRel, vN, vNyc;
void main(){
  vNyc = aNyc;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTime, uExp, uPhotoReady, uMaskReady;
uniform vec4 uLamp, uTorchP[4], uDig[${MAX_DIGS}];
uniform vec3 uTorchD[4];
uniform vec2 uNite;
uniform int uDigN;
uniform sampler2D uPhotoNear, uHueNear, uPhotoWest, uHueWest, uLandMask;
varying vec3 vRel, vN, vNyc;
${LAMPS}${ATM_U}${ATM}
vec3 decodePhoto(sampler2D lumT, sampler2D hueT, vec2 uv){
  float d = texture2D(lumT, uv).r;
  float Y = d * d * 0.80;
  vec3 f = texture2D(hueT, uv).rgb;
  float r = f.r * 2.5;
  float b = f.b * 2.5;
  float g = max(0.0, (1.0 - r * 0.2126 - b * 0.0722) / 0.7152);
  return max(vec3(r, g, b) * Y, vec3(0.015));
}
void main(){
  #include <logdepthbuf_fragment>
  // Underground dig craters open straight through Manhattan streets into Earth rock
  for(int i = 0; i < ${MAX_DIGS}; i++){
    if(i >= uDigN) break;
    if(distance(vNyc, uDig[i].xyz) < uDig[i].w) discard;
  }
  // Cut out Hudson River, East River, Harlem River & Upper Bay using BikeNYC coastline mask
  if(uMaskReady > 0.5){
    vec2 muv = vec2((vNyc.x - (-10900.0)) / 19000.0, (vNyc.z - (-17557.97)) / 20480.0);
    if(muv.x >= 0.0 && muv.x <= 1.0 && muv.y >= 0.0 && muv.y <= 1.0){
      float m = texture2D(uLandMask, muv).r;
      if(m < 0.45) discard;
    }
  }
  vec3 alb = vec3(0.24, 0.25, 0.24);
  if(uPhotoReady > 0.5){
    if(vNyc.x >= -2400.0 && vNyc.x <= 8100.0 && vNyc.z >= -17557.97 && vNyc.z <= 2922.03){
      vec2 uv = vec2((vNyc.x - (-2400.0)) / 10500.0, (vNyc.z - (-17557.97)) / 20480.0);
      alb = decodePhoto(uPhotoNear, uHueNear, uv);
    } else if(vNyc.x >= -10900.0 && vNyc.x < -2400.0 && vNyc.z >= -17557.97 && vNyc.z <= 2922.03){
      vec2 uv = vec2((vNyc.x - (-10900.0)) / 8500.0, (vNyc.z - (-17557.97)) / 20480.0);
      alb = decodePhoto(uPhotoWest, uHueWest, uv);
    }
  }
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw), N = normalize(vN);
  float s = dot(up, uSun), day = smoothstep(-0.1, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  float ndl = max(dot(N, uSun), 0.0);
  vec3 lit = sT * ndl * 1.35 + vec3(0.45, 0.62, 0.88) * day * 0.28 + vec3(0.03, 0.04, 0.065) * (1.0 - day);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 o = alb * lit;
  // Warm NYC night street glow
  o += alb * (vec3(0.32, 0.22, 0.11) + streetL(vRel / uInv, N, up) * 0.55) * dk;
  // Player ship/foot lamp & flashlight
  vec3 X = vec3(0.0);
  if(uLamp.w > 0.0){
    vec3 lv = uLamp.xyz - vRel / uInv; float ld = length(lv);
    X += vec3(1.0, 0.95, 0.86) * uLamp.w * max(dot(N, lv / max(ld, 0.01)) * 0.8 + 0.2, 0.0) * pow(max(0.0, 1.0 - ld / 70.0), 2.0) / (1.0 + ld * ld * 0.006);
  }
  for(int i = 0; i < 4; i++){
    if(uTorchP[i].w <= 0.0) continue;
    vec3 lv = uTorchP[i].xyz - vRel / uInv;
    float hi = step(6.0, uTorchP[i].w), ld = length(lv) / (1.0 + hi * 2.0);
    if(ld > 120.0) continue;
    vec3 l = normalize(lv);
    X += vec3(1.0, 0.94, 0.82) * (uTorchP[i].w - hi * 6.0) * smoothstep(0.885 - hi * 0.09, 0.975, dot(-l, uTorchD[i])) * max(dot(N, l) * 0.65 + 0.35, 0.0) * (1.0 - smoothstep(55.0, 120.0, ld)) / (1.0 + ld * ld * 0.0017);
  }
  o += alb * X * 0.45;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(o * T + Sc, 1.0);
}`,
  });

  // 2. Building & Landmark architectural facade shader (procedural windows, glass reflections, night lights, blast holes & collapse!)
  const makeBldgMat = (isLandmark) => new THREE.ShaderMaterial({
    defines: isLandmark ? { ...def, LANDMARK: 1 } : def,
    uniforms: sharedU,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aNyc;
attribute vec4 aPaint; // rgb (0..1) + seed (0..1)
attribute vec4 aBays;  // bayW (m), floorH (m), winW (0..1), winH (0..1)
attribute float aRoof; // 1 = roof/top, 0 = wall
uniform float uInv;
${NYC_HOLES_U}
varying vec3 vRel, vN, vNyc;
varying vec4 vPaint, vBays;
varying float vRoof;
void main(){
  vec3 nyc = aNyc;
  vec3 pos = position;
  // Sink collapsed skyscrapers downward along radial up
  for(int i = 0; i < ${MAX_COLLAPSE}; i++){
    if(i >= uCollapseN) break;
    vec4 c = uCollapse[i];
    if(abs(nyc.x - c.x) < c.z && abs(nyc.z - c.y) < c.z && nyc.y > uCollapseY[i] + 0.5){
      float drop = min(c.w, max(0.0, nyc.y - uCollapseY[i]));
      nyc.y -= drop;
      pos -= normalize(vec3(${basis.up[0].toFixed(7)}, ${basis.up[1].toFixed(7)}, ${basis.up[2].toFixed(7)})) * (drop * 0.001);
    }
  }
  vNyc = nyc;
  vPaint = aPaint;
  vBays = aBays;
  vRoof = aRoof;
  vec4 mv = modelViewMatrix * vec4(pos, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTime, uExp;
uniform vec4 uLamp, uTorchP[4];
uniform vec3 uTorchD[4];
uniform vec2 uNite;
${NYC_HOLES_U}
varying vec3 vRel, vN, vNyc;
varying vec4 vPaint, vBays;
varying float vRoof;
${LAMPS}${ATM_U}${ATM}${NYC_HOLES_FN}
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  #include <logdepthbuf_fragment>
  float scar = 0.0;
  for(int i = 0; i < ${MAX_HOLES}; i++){
    if(i >= uHoleN) break;
    vec3 q = vNyc - uHoles[i].xyz;
    float l = length(q);
    float rad = uHoles[i].w * nycBump(q / max(l, 0.01), uHoles[i]);
    if(l < rad) discard;
    scar = max(scar, 1.0 - smoothstep(rad, rad + 1.8 + uHoles[i].w * 0.25, l));
  }
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  float s = dot(up, uSun), day = smoothstep(-0.1, 0.14, s);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));

  // Convert BikeNYC sRGB paint to linear albedo
  vec3 wallCol = pow(max(vPaint.rgb, vec3(0.02)), vec3(2.1)) * 0.85;
  float seed = vPaint.a;
  float isWall = step(0.5, 1.0 - vRoof) * step(0.15, vBays.x) * step(0.5, vBays.y);

  vec3 alb = wallCol;
  float winMask = 0.0;
  float litWin = 0.0;
  float glassSpec = 0.0;

  if(isWall > 0.5){
    float bayW = max(1.4, vBays.x);
    float flH = max(2.6, vBays.y);
    float wRatio = clamp(vBays.z, 0.12, 0.94);
    float hRatio = clamp(vBays.w, 0.12, 0.90);
    // Horizontal coordinate along facade using Manhattan XZ projection
    float horiz = abs(vN.x) > abs(vN.z) ? vNyc.z : vNyc.x;
    float u = horiz / bayW;
    float v = vNyc.y / flH;
    vec2 cell = floor(vec2(u, v));
    vec2 f = fract(vec2(u, v)) - 0.5;
    float fade = 1.0 - smoothstep(1400.0, 4800.0, dist / max(uInv, 1e-6));
    // Ground floor storefront band vs upper floors
    float inWin = step(abs(f.x), wRatio * 0.48) * step(abs(f.y - 0.03), hRatio * 0.45) * fade;
    winMask = inWin;
    float rnd = h21(cell + vec2(seed * 73.1, seed * 19.7));
    float roomShade = 0.35 + 0.65 * h21(cell * 1.7 + seed * 31.3);
    // Sky-tinted reflective glass in daytime
    vec3 skyRefl = mix(vec3(0.10, 0.16, 0.24), vec3(0.28, 0.44, 0.62), clamp(dot(reflect(rd, N), up) * 0.5 + 0.5, 0.0, 1.0));
    vec3 glassCol = mix(skyRefl * (0.45 + 0.55 * day), wallCol * 0.28, 0.30);
    alb = mix(wallCol * (0.92 + 0.14 * h21(floor(vec2(u * 0.5, v * 0.5)))), glassCol, inWin);
    // Warm / cool lit interior office & apartment windows at dusk/night
    float onChance = mix(0.18, 0.52, step(0.65, wRatio)); // office towers glow brighter
    litWin = inWin * step(1.0 - onChance, rnd) * roomShade * smoothstep(0.15, -0.10, s);
    glassSpec = inWin * pow(max(dot(reflect(rd, N), uSun), 0.0), 36.0) * day;
  } else {
    // Roof variation & subtle parapet darkening
    float roofVar = 0.88 + 0.20 * h21(floor(vNyc.xz * 0.08) + seed * 17.0);
    alb = wallCol * roofVar;
  }

  // Charred blast rim around bullet/rocket/ram holes
  if(scar > 0.01){
    alb *= mix(1.0, 0.10, scar * scar);
    litWin *= (1.0 - scar);
  }

  // Height-based ambient occlusion (canyon shadows at street level!)
  float ao = mix(0.62, 1.0, smoothstep(0.0, 48.0, vNyc.y));
  float ndl = max(dot(N, uSun), 0.0);
  float hemi = 0.55 + 0.45 * dot(N, up);
  vec3 direct = sT * ndl * 1.38;
  vec3 skyAmb = vec3(0.42, 0.58, 0.85) * day * 0.34 * hemi * ao;
  vec3 nightAmb = vec3(0.055, 0.075, 0.12) * (1.0 - day) * hemi * ao;
  vec3 o = alb * (direct + skyAmb + nightAmb);
  // Crisp glass sun glint
  o += sT * vec3(1.0, 0.96, 0.88) * glassSpec * 0.65;
  // Lit interior windows at dusk & night
  vec3 winTint = mix(vec3(1.15, 0.86, 0.48), vec3(0.78, 0.90, 1.15), step(0.68, h21(floor(vec2(vNyc.x + vNyc.z, vNyc.y) * 0.25))));
  o += winTint * litWin * 0.95;
  // Night street bounce on lower floors
  o += alb * vec3(0.28, 0.18, 0.09) * dk * (1.0 - smoothstep(0.0, 55.0, vNyc.y));
  // Player ship/foot lamp & flashlight
  vec3 X = vec3(0.0);
  if(uLamp.w > 0.0){
    vec3 lv = uLamp.xyz - vRel / uInv; float ld = length(lv);
    X += vec3(1.0, 0.95, 0.86) * uLamp.w * max(dot(N, lv / max(ld, 0.01)) * 0.8 + 0.2, 0.0) * pow(max(0.0, 1.0 - ld / 75.0), 2.0) / (1.0 + ld * ld * 0.005);
  }
  for(int i = 0; i < 4; i++){
    if(uTorchP[i].w <= 0.0) continue;
    vec3 lv = uTorchP[i].xyz - vRel / uInv;
    float hi = step(6.0, uTorchP[i].w), ld = length(lv) / (1.0 + hi * 2.0);
    if(ld > 130.0) continue;
    vec3 l = normalize(lv);
    X += vec3(1.0, 0.94, 0.82) * (uTorchP[i].w - hi * 6.0) * smoothstep(0.885 - hi * 0.09, 0.975, dot(-l, uTorchD[i])) * max(dot(N, l) * 0.65 + 0.35, 0.0) * (1.0 - smoothstep(55.0, 130.0, ld)) / (1.0 + ld * ld * 0.0017);
  }
  o += alb * X * 0.45;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(o * T + Sc, 1.0);
}`,
  });

  bldgMat = makeBldgMat(false);
  lmMat = makeBldgMat(true);

  // 3. Street-level pack area shader (asphalt roads, concrete sidewalks, Central Park lawns, plazas, piers + dig craters!)
  areaMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aNyc;
attribute vec3 aCol;
uniform float uInv;
varying vec3 vRel, vN, vNyc, vCol;
void main(){
  vNyc = aNyc;
  vCol = aCol;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTime;
uniform vec4 uLamp, uTorchP[4], uDig[${MAX_DIGS}];
uniform vec3 uTorchD[4];
uniform vec2 uNite;
uniform int uDigN;
varying vec3 vRel, vN, vNyc, vCol;
${LAMPS}${ATM_U}${ATM}
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main(){
  #include <logdepthbuf_fragment>
  for(int i = 0; i < ${MAX_DIGS}; i++){
    if(i >= uDigN) break;
    if(distance(vNyc, uDig[i].xyz) < uDig[i].w) discard;
  }
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw), N = normalize(vN);
  float s = dot(up, uSun), day = smoothstep(-0.1, 0.14, s);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  // Subtle micro-grain for asphalt / concrete / grass realism up close
  float grain = 0.90 + 0.20 * h21(floor(vNyc.xz * 2.5));
  vec3 alb = vCol * mix(1.0, grain, 1.0 - smoothstep(25.0, 180.0, dist / max(uInv, 1e-6)));
  vec3 lit = sT * max(dot(N, uSun), 0.0) * 1.32 + vec3(0.45, 0.62, 0.88) * day * 0.30 + vec3(0.035, 0.045, 0.07) * (1.0 - day);
  vec3 o = alb * lit + alb * (vec3(0.28, 0.20, 0.10) + streetL(vRel / uInv, N, up) * 0.6) * dk;
  vec3 X = vec3(0.0);
  if(uLamp.w > 0.0){
    vec3 lv = uLamp.xyz - vRel / uInv; float ld = length(lv);
    X += vec3(1.0, 0.95, 0.86) * uLamp.w * max(dot(N, lv / max(ld, 0.01)) * 0.8 + 0.2, 0.0) * pow(max(0.0, 1.0 - ld / 70.0), 2.0) / (1.0 + ld * ld * 0.006);
  }
  for(int i = 0; i < 4; i++){
    if(uTorchP[i].w <= 0.0) continue;
    vec3 lv = uTorchP[i].xyz - vRel / uInv;
    float hi = step(6.0, uTorchP[i].w), ld = length(lv) / (1.0 + hi * 2.0);
    if(ld > 120.0) continue;
    vec3 l = normalize(lv);
    X += vec3(1.0, 0.94, 0.82) * (uTorchP[i].w - hi * 6.0) * smoothstep(0.885 - hi * 0.09, 0.975, dot(-l, uTorchD[i])) * max(dot(N, l) * 0.65 + 0.35, 0.0) * (1.0 - smoothstep(55.0, 120.0, ld)) / (1.0 + ld * ld * 0.0017);
  }
  o += alb * X * 0.45;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(o * T + Sc, 1.0);
}`,
  });

  // 4. Central Park lakes & ponds water shader
  lakeMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aNyc;
uniform float uInv;
varying vec3 vRel, vN, vNyc;
void main(){
  vNyc = aNyc;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime, uInv;
uniform vec2 uNite;
varying vec3 vRel, vN, vNyc;
${ATM_U}${ATM}
void main(){
  #include <logdepthbuf_fragment>
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  vec3 N = normalize(vN + vec3(sin(vNyc.x * 0.45 + uTime * 1.6), 0.0, cos(vNyc.z * 0.52 - uTime * 1.3)) * 0.025);
  float s = dot(up, uSun), day = smoothstep(-0.1, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  float sp = pow(max(dot(reflect(rd, N), uSun), 0.0), 64.0) * day;
  vec3 col = mix(vec3(0.02, 0.08, 0.12), vec3(0.06, 0.20, 0.28), day) + sT * sp * 0.9;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  gl_FragColor = vec4(col * T + Sc, 1.0);
}`,
  });

  // 5. Instanced Park & Street Trees material (vertex-colored, reversed-depth friendly standard material)
  treeMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // 6. Destroyed skyscraper rubble heap material
  rubbleMat = new THREE.MeshLambertMaterial({ color: 0x6b665f, flatShading: true });
}

// ------------------------------------------------------------------ Land mask rasterizer (exact BikeNYC coast + shore lands)
function buildLandMask(extraLandPolys) {
  const W = 1024, H = 1024;
  const xMin = -10900, xSpan = 19000;
  const zMin = -17557.97, zSpan = 20480;
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(W, H)
    : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';

  const drawPoly = (xy, n) => {
    if (n < 3) return;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const px = ((xy[i * 2] - xMin) / xSpan) * W;
      const py = ((xy[i * 2 + 1] - zMin) / zSpan) * H;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (coastIndex) {
    for (const r of coastIndex.rings) drawPoly(r.xy, r.n);
  }
  if (extraLandPolys) {
    for (const xy of extraLandPolys) drawPoly(xy, xy.length >> 1);
  }

  const data = ctx.getImageData(0, 0, W, H).data;
  const red = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) red[i] = data[i * 4];
  const tex = new THREE.DataTexture(red, W, H, THREE.RedFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.flipY = false;
  tex.needsUpdate = true;
  if (landMaskTex) landMaskTex.dispose();
  landMaskTex = tex;
  if (sharedU) {
    sharedU.uLandMask.value = tex;
    sharedU.uMaskReady.value = 1;
  }
}

// ------------------------------------------------------------------ Ground relief mesh builder
function buildGroundMesh() {
  // Regular grid covering both photo-west and photo-near bounds; fragment shader masks water cleanly
  const x0 = -10900, x1 = 8100, z0 = -17557.97, z1 = 2922.03;
  const nx = low ? 110 : 170;
  const nz = low ? 120 : 185;
  const nv = (nx + 1) * (nz + 1);
  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const nyc = new Float32Array(nv * 3);
  const pOut = [0, 0, 0], nOut = [0, 0, 0];
  const dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;

  const hGrid = new Float32Array(nv);
  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + i * dx;
      const h = sampleRelief ? sampleRelief(x, z) : 0;
      // Sit 0.45m below street-level pack areas so crisp pack roads/sidewalks/parks always render cleanly above far relief,
      // while staying >= 0.08m above sea level so Earth base sphere never z-fights.
      hGrid[j * (nx + 1) + i] = Math.max(0.08, h - 0.45);
    }
  }

  const w = nx + 1;
  for (let j = 0; j <= nz; j++) {
    const z = z0 + j * dz;
    for (let i = 0; i <= nx; i++) {
      const idx = j * w + i;
      const x = x0 + i * dx;
      const y = hGrid[idx];
      nycToEarthRel(x, y, z, basis, pOut);
      pos[idx * 3] = pOut[0];
      pos[idx * 3 + 1] = pOut[1];
      pos[idx * 3 + 2] = pOut[2];
      nyc[idx * 3] = x;
      nyc[idx * 3 + 1] = y;
      nyc[idx * 3 + 2] = z;

      const hl = hGrid[j * w + Math.max(0, i - 1)];
      const hr = hGrid[j * w + Math.min(nx, i + 1)];
      const hd = hGrid[Math.max(0, j - 1) * w + i];
      const hu = hGrid[Math.min(nz, j + 1) * w + i];
      const gx = (hl - hr) / (2 * dx);
      const gz = (hd - hu) / (2 * dz);
      nycNormalToEarth(gx, 1, gz, basis, nOut);
      nor[idx * 3] = nOut[0];
      nor[idx * 3 + 1] = nOut[1];
      nor[idx * 3 + 2] = nOut[2];
    }
  }

  const indices = new Uint32Array(nx * nz * 6);
  let p = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * w + i, b = a + 1, c = a + w, d = c + 1;
      indices[p++] = a; indices[p++] = c; indices[p++] = b;
      indices[p++] = b; indices[p++] = c; indices[p++] = d;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aNyc', new THREE.BufferAttribute(nyc, 3));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, groundMat);
  mesh.renderOrder = 1.2;
  still(mesh);
  farGroup.add(mesh);
}

// ------------------------------------------------------------------ Architectural bay style table (matching BikeNYC)
// [bayW, winW, winH] by building style enum
const STYLE_BAYS = {
  1: [1.9, 0.68, 0.74],  // CastIron
  2: [2.5, 0.66, 0.64],  // Loft
  3: [1.9, 0.46, 0.56],  // Tenement
  4: [2.1, 0.46, 0.56],  // Rowhouse
  5: [2.1, 0.46, 0.60],  // Brownstone
  6: [2.3, 0.48, 0.52],  // PrewarFlats
  7: [3.1, 0.62, 0.46],  // PostwarFlats
  8: [2.1, 0.50, 0.60],  // PrewarOffice
  9: [1.7, 0.80, 0.56],  // MidcenturyOffice
  10: [1.5, 0.92, 0.88], // GlassTower
  11: [3.4, 0.40, 0.56], // Civic
  12: [4.6, 0.22, 0.50], // Church
  13: [4.0, 0.50, 0.40], // Warehouse
  14: [2.4, 0.76, 0.72], // Modern
  15: [2.4, 0.56, 0.58], // Infill
  16: [3.0, 0.44, 0.42], // Projects
  17: [2.6, 0.42, 0.56], // Mansion
};

function hashSeed(id) {
  return ((Math.imul((id ^ (id >>> 15)) | 0, 739982445) >>> 0) / 4294967296);
}

function tuneWallRGB(r, g, b) {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const s = 0.90 * Math.min(205, Math.max(52, lum)) / Math.max(1, lum);
  return [
    clamp(s * (lum + (r - lum) * 0.65) / 255, 0.06, 0.95),
    clamp(s * (lum + (g - lum) * 0.65) / 255, 0.06, 0.95),
    clamp(s * (lum + (b - lum) * 0.65) / 255, 0.06, 0.95),
  ];
}

function tuneRoofRGB(r, g, b) {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const s = Math.max(40, Math.min(220, lum)) / Math.max(1, lum);
  return [
    clamp(s * (lum + (r - lum) * 0.45) / 255, 0.06, 0.92),
    clamp(s * (lum + (g - lum) * 0.45) / 255, 0.06, 0.92),
    clamp(s * (lum + (b - lum) * 0.45) / 255, 0.06, 0.92),
  ];
}

// Push a list of buildings into a single BufferGeometry with aNyc, aPaint, aBays, aRoof attributes
function buildBlocksGeometry(blockList) {
  const pos = [], nor = [], nyc = [], paint = [], bays = [], roofA = [], idx = [];
  let nv = 0;
  const pOut = [0, 0, 0], nOut = [0, 0, 0];

  const putV = (x, y, z, nx, ny, nz, pr, pg, pb, seed, bw, fh, ww, wh, isRoof) => {
    nycToEarthRel(x, y, z, basis, pOut);
    nycNormalToEarth(nx, ny, nz, basis, nOut);
    pos.push(pOut[0], pOut[1], pOut[2]);
    nor.push(nOut[0], nOut[1], nOut[2]);
    nyc.push(x, y, z);
    paint.push(pr, pg, pb, seed);
    bays.push(bw, fh, ww, wh);
    roofA.push(isRoof);
    return nv++;
  };

  for (let bi = 0; bi < blockList.length; bi++) {
    const b = blockList[bi];
    const ring = b.ring;
    const n = ring.length >> 1;
    if (n < 3) continue;

    // Ensure consistent winding (signed area in XZ)
    let area = 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1];
    }
    const flip = area > 0 ? -1 : 1;

    const base = b.base;
    const top = b.top;
    const h = top - base;
    if (h < 0.4) continue;

    const seed = hashSeed(b.id || (bi * 17 + 3));
    const [wr, wg, wb] = b.wallRGB;
    const [rr, rg, rb] = b.roofRGB;
    const [sbw, sww, swh] = STYLE_BAYS[b.style] || [2.3, 0.48, 0.52];
    const isGlass = b.wall === 6 || b.style === 10; // Glass wall or GlassTower
    const bayW = (isGlass ? 1.55 : sbw) * (0.9 + ((seed * 17) % 1) * 0.25);
    const flH = b.floors > 0 ? clamp(h / b.floors, 2.7, 5.5) : 3.4 + ((seed * 31) % 1) * 0.45;
    const winW = isGlass ? 0.90 : sww;
    const winH = isGlass ? 0.86 : swh;

    // Extrude walls
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = ring[i * 2], z1 = ring[i * 2 + 1];
      const x2 = ring[j * 2], z2 = ring[j * 2 + 1];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.15) continue;
      const nx = (dz / len) * flip;
      const nz = (-dx / len) * flip;
      const v0 = putV(x1, base, z1, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0);
      const v1 = putV(x2, base, z2, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0);
      const v2 = putV(x2, top, z2, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0);
      const v3 = putV(x1, top, z1, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0);
      if (flip > 0) idx.push(v0, v1, v2, v0, v2, v3);
      else idx.push(v0, v2, v1, v0, v3, v2);
    }

    // Roof geometry (Flat or Pitched/Pyramid/Mansard)
    const crown = b.roofH || 0;
    if (crown > 0.6 && (b.roof === 3 || b.roof === 2 || b.roof === 1 || b.roof === 4)) {
      // Centroid pitched/pyramid/dome cap
      let cx = 0, cz = 0;
      for (let i = 0; i < n; i++) { cx += ring[i * 2]; cz += ring[i * 2 + 1]; }
      cx /= n; cz /= n;
      const peakY = top + crown;
      const vc = putV(cx, peakY, cz, 0, 1, 0, rr, rg, rb, seed, 0, 0, 0, 0, 1);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x1 = ring[i * 2], z1 = ring[i * 2 + 1];
        const x2 = ring[j * 2], z2 = ring[j * 2 + 1];
        const dx = x2 - x1, dz = z2 - z1;
        const len = Math.hypot(dx, dz) || 1;
        const nx = (dz / len) * flip * 0.55;
        const nz = (-dx / len) * flip * 0.55;
        const va = putV(x1, top, z1, nx, 0.83, nz, rr, rg, rb, seed, 0, 0, 0, 0, 1);
        const vb = putV(x2, top, z2, nx, 0.83, nz, rr, rg, rb, seed, 0, 0, 0, 0, 1);
        if (flip > 0) idx.push(va, vb, vc);
        else idx.push(va, vc, vb);
      }
    } else {
      const b0 = nv;
      for (let i = 0; i < n; i++) {
        putV(ring[i * 2], top, ring[i * 2 + 1], 0, 1, 0, rr, rg, rb, seed, 0, 0, 0, 0, 1);
      }
      const tris = earcut(ring);
      for (let k = 0; k < tris.length; k += 3) {
        const a = tris[k], c = tris[k + 1], d = tris[k + 2];
        const cross = (ring[c * 2] - ring[a * 2]) * (ring[d * 2 + 1] - ring[a * 2 + 1])
          - (ring[c * 2 + 1] - ring[a * 2 + 1]) * (ring[d * 2] - ring[a * 2]);
        if (cross < 0) idx.push(b0 + a, b0 + c, b0 + d);
        else idx.push(b0 + a, b0 + d, b0 + c);
      }
    }
  }

  if (!idx.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aNyc', new THREE.Float32BufferAttribute(nyc, 3));
  geo.setAttribute('aPaint', new THREE.Float32BufferAttribute(paint, 4));
  geo.setAttribute('aBays', new THREE.Float32BufferAttribute(bays, 4));
  geo.setAttribute('aRoof', new THREE.Float32BufferAttribute(roofA, 1));
  geo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  return geo;
}

// ------------------------------------------------------------------ Hand-crafted landmarks builder (far__landmarks.bin.gz)
function buildLandmarkSquare(sq) {
  const f = sq.faces;
  if (!f || !f.index || !f.index.length) return null;
  const nv = f.place.length / 4;
  const ni = (f.cuts && f.cuts[0] > 0) ? Math.min(f.cuts[0], f.index.length) : f.index.length;
  if (!nv || !ni) return null;

  const pos = new Float32Array(nv * 3);
  const nor = new Float32Array(nv * 3);
  const nyc = new Float32Array(nv * 3);
  const paint = new Float32Array(nv * 4);
  const bays = new Float32Array(nv * 4);
  const roofA = new Float32Array(nv);
  const pOut = [0, 0, 0], nOut = [0, 0, 0];

  const pl = f.place, fc = f.facing, pa = f.paint, ba = f.bays;
  const ox = sq.x, oz = sq.z;

  for (let i = 0; i < nv; i++) {
    const k = i * 4;
    const x = ox + pl[k] * 0.1;
    const y = pl[k + 1] * 0.1;
    const z = oz + pl[k + 2] * 0.1;
    nycToEarthRel(x, y, z, basis, pOut);
    pos[i * 3] = pOut[0];
    pos[i * 3 + 1] = pOut[1];
    pos[i * 3 + 2] = pOut[2];
    nyc[i * 3] = x;
    nyc[i * 3 + 1] = y;
    nyc[i * 3 + 2] = z;

    const nx = fc[k] / 127;
    const ny = fc[k + 1] / 127;
    const nz = fc[k + 2] / 127;
    nycNormalToEarth(nx, ny, nz, basis, nOut);
    nor[i * 3] = nOut[0];
    nor[i * 3 + 1] = nOut[1];
    nor[i * 3 + 2] = nOut[2];
    roofA[i] = fc[k + 3] > 60 ? 1 : (Math.abs(ny) > 0.85 ? 1 : 0);

    paint[k] = pa[k] / 255;
    paint[k + 1] = pa[k + 1] / 255;
    paint[k + 2] = pa[k + 2] / 255;
    paint[k + 3] = pa[k + 3] / 255;

    bays[k] = ba[k] / 32;
    bays[k + 1] = ba[k + 1] / 32;
    bays[k + 2] = ba[k + 2] / 255;
    bays[k + 3] = ba[k + 3] / 255;
  }

  const indexArr = ni === f.index.length ? f.index : f.index.subarray(0, ni);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aNyc', new THREE.BufferAttribute(nyc, 3));
  geo.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  geo.setAttribute('aBays', new THREE.BufferAttribute(bays, 4));
  geo.setAttribute('aRoof', new THREE.BufferAttribute(roofA, 1));
  geo.setIndex(new THREE.BufferAttribute(indexArr, 1));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, lmMat);
  mesh.renderOrder = 1.4;
  still(mesh);
  return mesh;
}

// ------------------------------------------------------------------ Central Park lakes & canopy trees
function buildLakes(lakesJson) {
  if (!Array.isArray(lakesJson)) return;
  const pos = [], nor = [], nyc = [], idx = [];
  let nv = 0;
  const pOut = [0, 0, 0], nOut = [0, 0, 0];
  nycNormalToEarth(0, 1, 0, basis, nOut);

  for (const lake of lakesJson) {
    const y = (lake.y || 0) * 0.01 + 0.35;
    const rings = lake.rings;
    if (!rings || !rings.length) continue;
    const flat = [], holes = [];
    for (let r = 0; r < rings.length; r++) {
      if (r > 0) holes.push(flat.length >> 1);
      const pts = rings[r];
      for (let i = 0; i < pts.length; i += 2) {
        flat.push(pts[i] * 0.1, pts[i + 1] * 0.1);
      }
    }
    const b0 = nv;
    for (let i = 0; i < flat.length; i += 2) {
      const x = flat[i], z = flat[i + 1];
      nycToEarthRel(x, y, z, basis, pOut);
      pos.push(pOut[0], pOut[1], pOut[2]);
      nor.push(nOut[0], nOut[1], nOut[2]);
      nyc.push(x, y, z);
      nv++;
    }
    const tris = earcut(flat, holes.length ? holes : null);
    for (let k = 0; k < tris.length; k += 3) {
      const a = tris[k], b = tris[k + 1], c = tris[k + 2];
      const cross = (flat[b * 2] - flat[a * 2]) * (flat[c * 2 + 1] - flat[a * 2 + 1])
        - (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[c * 2] - flat[a * 2]);
      if (cross < 0) idx.push(b0 + a, b0 + b, b0 + c);
      else idx.push(b0 + a, b0 + c, b0 + b);
    }
  }
  if (!idx.length) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('aNyc', new THREE.Float32BufferAttribute(nyc, 3));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, lakeMat);
  mesh.renderOrder = 1.3;
  still(mesh);
  treeGroup.add(mesh);
}

function makeTreeGeo() {
  // Compact 2-part tree (trunk + crown) scaled in km (0.001 = 1 metre)
  const parts = [
    [new THREE.CylinderGeometry(0.00022, 0.00035, 0.0032, 5).translate(0, 0.0016, 0), [0.22, 0.15, 0.09]],
    [new THREE.IcosahedronGeometry(0.0028, 1).scale(1, 0.85, 1).translate(0, 0.0048, 0), [0.16, 0.34, 0.11]],
    [new THREE.IcosahedronGeometry(0.0019, 1).translate(0.0014, 0.0040, 0.0008), [0.20, 0.40, 0.13]],
  ];
  const pos = [], nor = [], col = [];
  for (const [g0, c] of parts) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    const p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      col.push(c[0], c[1], c[2]);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geo;
}

function buildCanopyTrees(canopy) {
  if (!canopy || !canopy.count) return;
  const maxTrees = low ? 6000 : 18000;
  const stride = Math.max(1, Math.ceil(canopy.count / maxTrees));
  const n = Math.ceil(canopy.count / stride);
  const mesh = new THREE.InstancedMesh(makeTreeGeo(), treeMat, n);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1.45;
  const m4 = new THREE.Matrix4(), qBase = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const Y = new V(0, 1, 0), upV = new V(basis.up[0], basis.up[1], basis.up[2]);
  qBase.setFromUnitVectors(Y, upV);
  const pOut = [0, 0, 0], posV = new V(), scV = new V(), col = new THREE.Color();
  let c = 0;
  for (let i = 0; i < canopy.count; i += stride) {
    const x = canopy.x[i], z = canopy.z[i];
    if (coastIndex && !coastIndex.isLand(x, z)) continue;
    const y = (sampleRelief ? sampleRelief(x, z) : 0) + 0.1;
    const s = clamp(canopy.scale[i] * 1.1, 0.55, 2.2);
    nycToEarthRel(x, y, z, basis, pOut);
    posV.set(pOut[0], pOut[1], pOut[2]);
    qYaw.setFromAxisAngle(upV, canopy.yaw[i]).multiply(qBase);
    scV.set(s, s, s);
    m4.compose(posV, qYaw, scV);
    mesh.setMatrixAt(c, m4);
    const tone = 0.72 + ((canopy.kind[i] * 37 + i * 13) % 100) / 180;
    col.setRGB(tone * 0.85, tone, tone * 0.75);
    mesh.setColorAt(c, col);
    c++;
  }
  mesh.count = c;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  still(mesh);
  treeGroup.add(mesh);
}

// ------------------------------------------------------------------ Street-level Pack streaming (world__p<px>_<pz>)
const AREA_COLORS = {
  0: [0.16, 0.17, 0.19],  // Roadway (asphalt)
  1: [0.46, 0.45, 0.42],  // Pavement (sidewalk)
  2: [0.34, 0.34, 0.32],  // Median
  3: [0.42, 0.41, 0.39],  // Refuge
  4: [0.50, 0.47, 0.42],  // Plaza
  5: [0.18, 0.33, 0.13],  // Park
  6: [0.22, 0.38, 0.14],  // Lawn
  7: [0.40, 0.37, 0.32],  // Path
  8: [0.04, 0.15, 0.22],  // Water
  9: [0.24, 0.24, 0.26],  // Parking
  10: [0.20, 0.36, 0.16], // Pitch
  11: [0.34, 0.31, 0.27], // Pier
  12: [0.14, 0.34, 0.20], // BikeLane (NYC green)
  13: [0.22, 0.28, 0.13], // Bed
  14: [0.30, 0.34, 0.24], // Yard
  15: [0.22, 0.20, 0.19], // Rail
  16: [0.32, 0.36, 0.26], // Playground
  17: [0.44, 0.16, 0.14], // BusLane (NYC red)
};

function samplePackTerrain(terrains, px, pz, x, z) {
  const tx = Math.floor(x / 128) - px * 8;
  const tz = Math.floor(z / 128) - pz * 8;
  if (tx < 0 || tx > 7 || tz < 0 || tz > 7) return sampleRelief ? sampleRelief(x, z) : 0;
  const tileIdx = tz * 8 + tx;
  const base = tileIdx * 289;
  const lx = (x - (px * 8 + tx) * 128) / 8; // 0..16
  const lz = (z - (pz * 8 + tz) * 128) / 8; // 0..16
  const i = clamp(lx | 0, 0, 15), j = clamp(lz | 0, 0, 15);
  const u = clamp(lx - i, 0, 1), v = clamp(lz - j, 0, 1);
  const a = base + j * 17 + i;
  const h00 = terrains[a], h10 = terrains[a + 1], h01 = terrains[a + 17], h11 = terrains[a + 18];
  return ((h00 * (1 - u) + h10 * u) * (1 - v) + (h01 * (1 - u) + h11 * u) * v) * 0.01;
}

function buildPackMeshes(px, pz, decoded) {
  const grp = new THREE.Group();
  const terrains = decoded.t.terrain.y;
  const tileKey = `pack:${px},${pz}`;

  // 1. High-res areas (roads, sidewalks, parks, plazas, piers, bike/bus lanes)
  const ar = decoded.t.areas;
  const arRings = decoded.t.areaRings;
  const arPts = decoded.t.areaPoints;
  if (ar && ar.rows > 0) {
    const pos = [], nor = [], nyc = [], col = [], idx = [];
    let nv = 0;
    const pOut = [0, 0, 0], nOut = [0, 0, 0];
    nycNormalToEarth(0, 1, 0, basis, nOut);

    for (let i = 0; i < ar.rows; i++) {
      const kind = ar.kind[i];
      const c = AREA_COLORS[kind] || AREA_COLORS[1];
      const r0 = ar.ring[i], r1 = ar.ring[i + 1];
      if (r1 <= r0) continue;
      const flat = [], holes = [];
      for (let ri = r0; ri < r1; ri++) {
        if (ri > r0) holes.push(flat.length >> 1);
        const p0 = arRings.point[ri], p1 = arRings.point[ri + 1];
        for (let pi = p0; pi < p1; pi++) {
          flat.push(arPts.xz[pi * 2] * 0.01, arPts.xz[pi * 2 + 1] * 0.01);
        }
      }
      if (flat.length < 6) continue;
      // Subtle vertical stratification so sidewalks sit 14cm above roadways, bike/bus lanes 5cm above asphalt
      const lift = kind === 0 ? 0.35 : (kind === 12 || kind === 17) ? 0.40 : kind === 1 ? 0.49 : kind === 4 ? 0.51 : 0.42;
      const b0 = nv;
      for (let k = 0; k < flat.length; k += 2) {
        const x = flat[k], z = flat[k + 1];
        const y = samplePackTerrain(terrains, px, pz, x, z) + lift;
        nycToEarthRel(x, y, z, basis, pOut);
        pos.push(pOut[0], pOut[1], pOut[2]);
        nor.push(nOut[0], nOut[1], nOut[2]);
        nyc.push(x, y, z);
        col.push(c[0], c[1], c[2]);
        nv++;
      }
      const tris = earcut(flat, holes.length ? holes : null);
      for (let k = 0; k < tris.length; k += 3) {
        const a = tris[k], b = tris[k + 1], d = tris[k + 2];
        const cross = (flat[b * 2] - flat[a * 2]) * (flat[d * 2 + 1] - flat[a * 2 + 1])
          - (flat[b * 2 + 1] - flat[a * 2 + 1]) * (flat[d * 2] - flat[a * 2]);
        if (cross < 0) idx.push(b0 + a, b0 + b, b0 + d);
        else idx.push(b0 + a, b0 + d, b0 + b);
      }
    }
    if (idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setAttribute('aNyc', new THREE.Float32BufferAttribute(nyc, 3));
      geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      geo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, areaMat);
      mesh.renderOrder = 1.25;
      still(mesh);
      grp.add(mesh);
    }
  }

  // 2. High-detail pack buildings (skipping HasParts parent shells & landmark replaces visuals)
  const bl = decoded.t.buildings;
  const rings = decoded.t.rings;
  const rPts = decoded.t.ringPoints;
  const visBlocks = [];
  if (bl && bl.rows > 0) {
    // Replace far collider records for this pack with exact pack buildings
    collider.removeTile(`far:${px},${pz}`);
    for (let i = 0; i < bl.rows; i++) {
      if (bl.flags[i] & 2) continue; // HasParts parent shell
      const r0 = bl.ring[i], r1 = bl.ring[i + 1];
      if (r1 <= r0) continue;
      const p0 = rings.point[r0], p1 = rings.point[r0 + 1];
      const n = p1 - p0;
      if (n < 3) continue;
      const ring = new Float32Array(n * 2);
      for (let k = 0; k < n; k++) {
        ring[k * 2] = rPts.xz[(p0 + k) * 2] * 0.01;
        ring[k * 2 + 1] = rPts.xz[(p0 + k) * 2 + 1] * 0.01;
      }
      const baseY = bl.baseY[i] * 0.01;
      const bottom = baseY + bl.bottom[i] * 0.01;
      const top = baseY + bl.top[i] * 0.01;
      const id = bl.id[i] || bl.parent[i];
      const rec = {
        id,
        ring,
        base: bottom < baseY + 1.5 ? baseY - 2.5 : bottom,
        top,
        roofH: bl.roofH[i] * 0.01,
        roof: bl.roof[i],
        wall: bl.wall[i],
        style: bl.style[i],
        floors: bl.floors[i],
        wallRGB: tuneWallRGB(bl.wallRGB[i * 3], bl.wallRGB[i * 3 + 1], bl.wallRGB[i * 3 + 2]),
        roofRGB: tuneRoofRGB(bl.roofRGB[i * 3], bl.roofRGB[i * 3 + 1], bl.roofRGB[i * 3 + 2]),
      };
      collider.addBlock(rec, tileKey);
      if (!replacesSet.has(id)) visBlocks.push(rec);
    }
    const geo = buildBlocksGeometry(visBlocks);
    if (geo) {
      const mesh = new THREE.Mesh(geo, bldgMat);
      mesh.renderOrder = 1.35;
      still(mesh);
      grp.add(mesh);
    }
  }

  return { group: grp, terrains, tileKey };
}

function disposeGroup(g) {
  if (!g) return;
  g.traverse(o => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
  g.removeFromParent();
}

// ------------------------------------------------------------------ Core NYC Loading Pipeline (triggered < 35 km from NYC)
async function startLoading() {
  if (loadState !== 0 || !planet) return;
  loadState = 1;
  try {
    const res = await fetch('nyc/assets.json');
    if (!res.ok) throw new Error('Failed to load nyc/assets.json');
    assets = await res.json();
    replacesSet = new Set(assets.replaces || []);

    basis = makeNYCBasis(planet.b.R, planet.b.axes[2]);
    initMaterials(planet);

    root = new THREE.Group();
    root.name = 'nyc-native';
    root.position.set(basis.origin[0], basis.origin[1], basis.origin[2]);
    root.matrixAutoUpdate = true;
    farGroup = new THREE.Group();
    lmGroup = new THREE.Group();
    packGroup = new THREE.Group();
    treeGroup = new THREE.Group();
    rubbleGroup = new THREE.Group();
    root.add(farGroup, lmGroup, packGroup, treeGroup, rubbleGroup);
    planet.group.add(root);

    // 1. Load world__city first (relief + coastline + decks)
    const cityBytes = await fetchGunzip(`nyc/files/${assets.city}`);
    cityData = decodeWorldFile(cityBytes, SCHEMA_CITY);
    sampleRelief = buildReliefSampler(cityData.t);
    coastIndex = buildCoastIndex(cityData.t);
    buildLandMask(null);
    buildGroundMesh();
    loadState = 2;

    // 2. Load aerial ground photography + hue crate in parallel
    loadAerialPhotos().catch(e => console.warn('NYC aerial photos:', e));

    // 3. Load hand-crafted landmarks (Empire State, One WTC, Flatiron, Chrysler, Bridges!)
    fetchGunzip(`nyc/files/${assets.landmarks}`)
      .then(bytes => {
        const squares = decodeLandmarks(bytes);
        for (const sq of squares) {
          buildQueue.push(() => {
            const m = buildLandmarkSquare(sq);
            if (m && lmGroup) lmGroup.add(m);
          });
        }
      })
      .catch(e => console.warn('NYC landmarks:', e));

    // 4. Load Manhattan far buildings (56,589 buildings grouped by 1024m pack chunk for seamless LOD swap!)
    loadFarBuildings().catch(e => console.warn('NYC far:', e));

    // 5. Load surrounding boroughs (Brooklyn, Queens, NJ skyline + shore land polygons)
    loadShoreBuildings().catch(e => console.warn('NYC shore:', e));

    // 6. Load Central Park lakes & canopy trees
    if (assets.lakes) {
      fetch(`nyc/files/${assets.lakes}`).then(r => r.json()).then(j => buildQueue.push(() => buildLakes(j))).catch(() => { });
    }
    const treeFile = assets.farTrees || assets.canopy;
    if (treeFile) {
      fetchGunzip(`nyc/files/${treeFile}`)
        .then(b => decodeCanopy(b))
        .then(c => buildQueue.push(() => buildCanopyTrees(c)))
        .catch(() => { });
    }
  } catch (err) {
    console.error('NYC native loader error:', err);
    loadState = 0;
  }
}

async function loadAerialPhotos() {
  if (!assets.photoNear || !assets.farCrate) return;
  const [pNearRes, pWestRes, crateRes] = await Promise.all([
    fetch(`nyc/files/${assets.photoNear}`),
    fetch(`nyc/files/${assets.photoWest}`),
    fetch(`nyc/files/${assets.farCrate}`),
  ]);
  const [pNearBlob, pWestBlob, crateBuf] = await Promise.all([
    pNearRes.blob(), pWestRes.blob(), crateRes.arrayBuffer(),
  ]);
  const [hnOff, hnLen] = assets.hueNear;
  const [hwOff, hwLen] = assets.hueWest;
  const hNearBlob = new Blob([crateBuf.slice(hnOff, hnOff + hnLen)], { type: 'image/avif' });
  const hWestBlob = new Blob([crateBuf.slice(hwOff, hwOff + hwLen)], { type: 'image/avif' });
  const [tPN, tHN, tPW, tHW] = await Promise.all([
    decodeImageTex(pNearBlob), decodeImageTex(hNearBlob),
    decodeImageTex(pWestBlob), decodeImageTex(hWestBlob),
  ]);
  photoNearTex = tPN; hueNearTex = tHN;
  photoWestTex = tPW; hueWestTex = tHW;
  if (sharedU) {
    sharedU.uPhotoNear.value = tPN;
    sharedU.uHueNear.value = tHN;
    sharedU.uPhotoWest.value = tPW;
    sharedU.uHueWest.value = tHW;
    sharedU.uPhotoReady.value = 1;
  }
}

async function loadFarBuildings() {
  const byChunk = new Map();
  for (const file of assets.far || []) {
    const bytes = await fetchGunzip(`nyc/files/${file}`);
    const dec = decodeWorldFile(bytes, SCHEMA_FAR);
    const bl = dec.t.blocks;
    const pts = dec.t.blockPoints.xz;
    for (let i = 0; i < bl.rows; i++) {
      const p0 = bl.point[i], p1 = bl.point[i + 1];
      const n = p1 - p0;
      if (n < 3) continue;
      const ring = new Float32Array(n * 2);
      let cx = 0, cz = 0;
      for (let k = 0; k < n; k++) {
        const px = pts[(p0 + k) * 2] * 0.01;
        const pz = pts[(p0 + k) * 2 + 1] * 0.01;
        ring[k * 2] = px; ring[k * 2 + 1] = pz;
        cx += px; cz += pz;
      }
      cx /= n; cz /= n;
      const px = Math.floor(cx / PACK_SIZE), pz = Math.floor(cz / PACK_SIZE);
      const ck = `${px},${pz}`;
      const id = bl.id[i];
      const streetY = sampleRelief ? sampleRelief(cx, cz) : 0;
      const rawBase = bl.base[i] * 0.01;
      const rec = {
        id,
        ring,
        base: rawBase < streetY + 2.5 ? Math.min(rawBase, streetY) - 2.5 : rawBase,
        top: bl.top[i] * 0.01,
        roofH: bl.roofH[i] * 0.01,
        roof: bl.roof[i],
        wall: bl.wall[i],
        style: bl.style[i],
        floors: bl.floors[i],
        wallRGB: tuneWallRGB(bl.wallRGB[i * 3], bl.wallRGB[i * 3 + 1], bl.wallRGB[i * 3 + 2]),
        roofRGB: tuneRoofRGB(bl.roofRGB[i * 3], bl.roofRGB[i * 3 + 1], bl.roofRGB[i * 3 + 2]),
      };
      let arr = byChunk.get(ck);
      if (!arr) { arr = []; byChunk.set(ck, arr); }
      arr.push(rec);
    }
  }

  // Sort chunks closest to Midtown/Flatiron first so iconic Manhattan skyline appears first!
  const entries = [...byChunk.entries()].sort((a, b) => {
    const [ax, az] = a[0].split(',').map(Number);
    const [bx, bz] = b[0].split(',').map(Number);
    return Math.hypot(ax - 1, az + 3) - Math.hypot(bx - 1, bz + 3);
  });

  for (const [ck, list] of entries) {
    buildQueue.push(() => {
      if (!farGroup) return;
      const packLoaded = packRecords.get(ck)?.st === 2;
      const visList = [];
      for (const rec of list) {
        if (!packLoaded) collider.addBlock(rec, `far:${ck}`);
        if (!replacesSet.has(rec.id)) visList.push(rec);
      }
      const geo = buildBlocksGeometry(visList);
      if (geo) {
        const mesh = new THREE.Mesh(geo, bldgMat);
        mesh.renderOrder = 1.35;
        mesh.visible = !packLoaded;
        still(mesh);
        farGroup.add(mesh);
        farChunks.set(ck, { mesh, blocks: list });
      }
    });
  }
}

async function loadShoreBuildings() {
  const extraLandPolys = [];
  for (const file of assets.shore || []) {
    const bytes = await fetchGunzip(`nyc/files/${file}`);
    const dec = decodeWorldFile(bytes, SCHEMA_FAR);
    const lands = dec.t.lands, lr = dec.t.landRings, lp = dec.t.landPoints;
    if (lands && lands.rows > 0) {
      for (let i = 0; i < lands.rows; i++) {
        const r0 = lands.ring[i], r1 = lands.ring[i + 1];
        if (r1 <= r0) continue;
        const p0 = lr.point[r0], p1 = lr.point[r0 + 1];
        const n = p1 - p0;
        if (n < 3) continue;
        const xy = new Float32Array(n * 2);
        for (let k = 0; k < n; k++) {
          xy[k * 2] = lp.xz[(p0 + k) * 2] * 0.01;
          xy[k * 2 + 1] = lp.xz[(p0 + k) * 2 + 1] * 0.01;
        }
        extraLandPolys.push(xy);
        coastIndex?.addLandRing(xy);
      }
    }
    const bl = dec.t.blocks, pts = dec.t.blockPoints.xz;
    const list = [];
    for (let i = 0; i < bl.rows; i++) {
      const p0 = bl.point[i], p1 = bl.point[i + 1];
      const n = p1 - p0;
      if (n < 3) continue;
      const ring = new Float32Array(n * 2);
      for (let k = 0; k < n; k++) {
        ring[k * 2] = pts[(p0 + k) * 2] * 0.01;
        ring[k * 2 + 1] = pts[(p0 + k) * 2 + 1] * 0.01;
      }
      const base = bl.base[i] * 0.01;
      list.push({
        id: bl.id[i],
        ring,
        base: Math.min(base, 0) - 2,
        top: bl.top[i] * 0.01,
        roofH: bl.roofH[i] * 0.01,
        roof: bl.roof[i],
        wall: bl.wall[i],
        style: bl.style[i],
        floors: bl.floors[i],
        wallRGB: tuneWallRGB(bl.wallRGB[i * 3], bl.wallRGB[i * 3 + 1], bl.wallRGB[i * 3 + 2]),
        roofRGB: tuneRoofRGB(bl.roofRGB[i * 3], bl.roofRGB[i * 3 + 1], bl.roofRGB[i * 3 + 2]),
      });
    }
    buildQueue.push(() => {
      if (!farGroup) return;
      for (const rec of list) collider.addBlock(rec, `shore:${file}`);
      const geo = buildBlocksGeometry(list);
      if (geo) {
        const mesh = new THREE.Mesh(geo, bldgMat);
        mesh.renderOrder = 1.34;
        still(mesh);
        farGroup.add(mesh);
      }
    });
  }
  if (extraLandPolys.length) {
    buildQueue.push(() => buildLandMask(extraLandPolys));
  }
}

function streamPacks(camNyc, altKm, now) {
  if (!assets?.packs || loadState < 2 || altKm > 5.0) {
    if (altKm > 8 && packRecords.size > 0) {
      for (const [ck, rec] of [...packRecords]) dropPack(ck, rec);
    }
    return;
  }
  const cx = camNyc[0], cz = camNyc[2];
  const want = [];
  for (const [ck, file] of Object.entries(assets.packs)) {
    const [px, pz] = ck.split(',').map(Number);
    const mx = (px + 0.5) * PACK_SIZE, mz = (pz + 0.5) * PACK_SIZE;
    const d = Math.hypot(cx - mx, cz - mz);
    if (d < packLoadDist()) want.push([d, ck, px, pz, file]);
  }
  want.sort((a, b) => a[0] - b[0]);
  want.length = Math.min(want.length, maxActivePacks());

  for (const [, ck, px, pz, file] of want) {
    let rec = packRecords.get(ck);
    if (!rec) {
      if (packBusy >= 2) continue;
      rec = { st: 1, seen: now, px, pz, group: null, terrains: null };
      packRecords.set(ck, rec);
      packBusy++;
      fetchGunzip(`nyc/files/${file}`)
        .then(bytes => {
          if (packRecords.get(ck) !== rec) return;
          const dec = decodeWorldFile(bytes, SCHEMA_PACK);
          buildQueue.push(() => {
            if (packRecords.get(ck) !== rec || !packGroup) return;
            const built = buildPackMeshes(px, pz, dec);
            rec.group = built.group;
            rec.terrains = built.terrains;
            rec.tileKey = built.tileKey;
            rec.st = 2;
            packGroup.add(rec.group);
            // Hide corresponding far chunk so buildings never double up
            const fc = farChunks.get(ck);
            if (fc) fc.mesh.visible = false;
          });
        })
        .catch(() => {
          if (packRecords.get(ck) === rec) packRecords.delete(ck);
        })
        .finally(() => { packBusy--; });
    } else {
      rec.seen = now;
    }
  }

  // Dispose distant packs and restore their far chunks
  for (const [ck, rec] of [...packRecords]) {
    const mx = (rec.px + 0.5) * PACK_SIZE, mz = (rec.pz + 0.5) * PACK_SIZE;
    if (Math.hypot(cx - mx, cz - mz) > packDropDist() && now - rec.seen > 4000) {
      dropPack(ck, rec);
    }
  }
}

function dropPack(ck, rec) {
  packRecords.delete(ck);
  if (rec.group) disposeGroup(rec.group);
  if (rec.tileKey) collider.removeTile(rec.tileKey);
  const fc = farChunks.get(ck);
  if (fc) {
    fc.mesh.visible = true;
    for (const b of fc.blocks) collider.addBlock(b, `far:${ck}`);
  }
}

// ------------------------------------------------------------------ Per-frame streaming & shader uniform sync
function syncShaderUniforms(camFixed) {
  if (!sharedU || !basis) return;
  const camNyc = earthToNyc(camFixed.x, camFixed.y, camFixed.z, basis, [0, 0, 0]);

  // 1. Blast holes on skyscrapers/landmarks (closest MAX_HOLES to camera)
  if (holeDirty || collider.holes.length > MAX_HOLES) {
    holeDirty = false;
    const sorted = collider.holes.length <= MAX_HOLES
      ? collider.holes
      : [...collider.holes].sort((a, b) =>
        ((a.x - camNyc[0]) ** 2 + (a.z - camNyc[2]) ** 2) - ((b.x - camNyc[0]) ** 2 + (b.z - camNyc[2]) ** 2)
      );
    const n = Math.min(MAX_HOLES, sorted.length);
    for (let i = 0; i < n; i++) {
      sharedU.uHoles.value[i].set(sorted[i].x, sorted[i].y, sorted[i].z, sorted[i].r);
    }
    sharedU.uHoleN.value = n;
  }

  // 2. Collapsed buildings sinking uniforms
  const cn = Math.min(MAX_COLLAPSE, activeCollapsed.length);
  for (let i = 0; i < cn; i++) {
    const c = activeCollapsed[i];
    sharedU.uCollapse.value[i].set(c.cx, c.cz, Math.max(c.rx, c.rz) + 3, c.sink);
    sharedU.uCollapseY.value[i] = c.rubbleY;
  }
  sharedU.uCollapseN.value = cn;

  // 3. Underground dig craters (from Earth's DG Field) so ground/streets open into underground tunnels!
  const F = planet?.dig;
  const key = F?.list.length ? `${F.list.length}:${F.list[F.list.length - 1].x.toFixed(4)}` : '';
  if (key !== digKey) {
    digKey = key;
    const digs = [];
    if (F?.list.length) {
      for (const c of F.list) {
        const cn2 = earthToNyc(c.x, c.y, c.z, basis, [0, 0, 0]);
        if (Math.abs(cn2[0]) < 14000 && Math.abs(cn2[2]) < 20000 && cn2[1] < 120 && cn2[1] > -120) {
          const d2 = (cn2[0] - camNyc[0]) ** 2 + (cn2[2] - camNyc[2]) ** 2;
          digs.push([d2, cn2[0], cn2[1], cn2[2], c.r * 1000 * 1.05]);
        }
      }
      digs.sort((a, b) => a[0] - b[0]);
    }
    const dn = Math.min(MAX_DIGS, digs.length);
    for (let i = 0; i < dn; i++) {
      sharedU.uDig.value[i].set(digs[i][1], digs[i][2], digs[i][3], digs[i][4]);
    }
    sharedU.uDigN.value = dn;
  }
}

// Called from Planet.update for Earth
export function stream(P, camFixed, altKm, now) {
  planet = P;
  const lat = latOf(camFixed), lon = lonOf(camFixed);
  const nearNYC = altKm < 38 && inBox(lat, lon, NYC_BOUNDS.outer);

  if (nearNYC) {
    lastActive = true;
    if (loadState === 0) startLoading();
    if (root) root.visible = true;
    // Process incremental mesh build queue (cap 6ms/frame so no stutter)
    if (buildQueue.length) {
      const t0 = performance.now();
      while (buildQueue.length && performance.now() - t0 < 6) {
        const fn = buildQueue.shift();
        try { fn(); } catch (e) { console.warn('NYC build task:', e); }
      }
    }
    if (loadState === 2 && basis) {
      if (now - lastStreamTime > 250) {
        lastStreamTime = now;
        const camNyc = earthToNyc(camFixed.x, camFixed.y, camFixed.z, basis, [0, 0, 0]);
        streamPacks(camNyc, altKm, now);
      }
      syncShaderUniforms(camFixed);
    }
  } else if (lastActive) {
    if (root && altKm > 60) {
      root.visible = false;
      lastActive = false;
    } else if (root && loadState === 2 && basis) {
      syncShaderUniforms(camFixed);
    }
  }
}

// ------------------------------------------------------------------ Collapse animation & rubble heaps
function makeRubbleMesh(rec) {
  const { cx, cz, rx, rz, baseY, rubbleY } = rec;
  const h = Math.max(2.5, rubbleY - baseY);
  const nx = 6, nz = 6;
  const pos = [], nor = [], idx = [];
  const pOut = [0, 0, 0], nOut = [0, 0, 0];
  nycNormalToEarth(0, 1, 0, basis, nOut);
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx * 2 - 1, v = j / nz * 2 - 1;
      const dome = Math.max(0, 1 - (u * u + v * v) * 0.72);
      const jitter = (Math.sin(i * 12.9 + j * 78.2 + rec.id) * 0.5 + 0.5) * 1.6;
      const x = cx + u * (rx + 1.5);
      const z = cz + v * (rz + 1.5);
      const y = baseY + dome * (h + jitter) + 0.2;
      nycToEarthRel(x, y, z, basis, pOut);
      pos.push(pOut[0], pOut[1], pOut[2]);
      nor.push(nOut[0], nOut[1], nOut[2]);
    }
  }
  const w = nx + 1;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * w + i;
      idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, rubbleMat);
  mesh.renderOrder = 1.38;
  still(mesh);
  return mesh;
}

export function update(dt = 0.016) {
  if (!activeCollapsed.length || !basis) return;
  for (const c of activeCollapsed) {
    const maxSink = Math.max(4, c.topY - c.rubbleY + 3);
    if (c.sink < maxSink) {
      c.vel = (c.vel || 0) + 18 * dt;
      c.sink = Math.min(maxSink, c.sink + c.vel * dt);
      c.q = (c.q || 0) + dt * (low ? 12 : 34);
      while (c.q >= 1) {
        c.q--;
        const px = c.cx + (R() - 0.5) * c.rx * 2;
        const pz = c.cz + (R() - 0.5) * c.rz * 2;
        const py = c.rubbleY + R() * Math.max(6, c.topY - c.rubbleY - c.sink);
        const e = nycToEarth(px, py, pz, basis, [0, 0, 0]);
        t1.set(e[0], e[1], e[2]);
        t2.set((R() - 0.5) * 0.008, (R() - 0.5) * 0.008, (R() - 0.5) * 0.008);
        RU.cloud(t1, t2.clone(), 4 + R() * 8, 3.5 + R() * 4, 0.78);
      }
    }
  }
}

// ------------------------------------------------------------------ Native Gameplay Queries (Ground, Water, Collision, Destruction)
function inLoadedBounds(p) {
  if (loadState < 2 || !basis || !root?.visible) return false;
  const lat = latOf(p), lon = lonOf(p);
  return inBox(lat, lon, NYC_BOUNDS.outer);
}

// Surface street/relief elevation in km from Earth center (without building roofs), or 0 if water / outside NYC
export function surface(p) {
  if (!inLoadedBounds(p)) return 0;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  const x = loc[0], z = loc[2];
  if (x < -10900 || x > 8100 || z < -17558 || z > 2923) return 0;
  if (coastIndex && coastIndex.isWater(x, z)) return 0;
  let surfY = sampleRelief ? sampleRelief(x, z) : 0;
  const px = Math.floor(x / PACK_SIZE), pz = Math.floor(z / PACK_SIZE);
  const pack = packRecords.get(`${px},${pz}`);
  if (pack?.st === 2 && pack.terrains) {
    surfY = samplePackTerrain(pack.terrains, px, pz, x, z) + 0.36;
  } else {
    surfY = Math.max(0.25, surfY + 0.20);
  }
  const u = t1.copy(p).normalize();
  return baseRadius(planet.b, u) + surfY * 0.001;
}

// Ground elevation in km from Earth center (street/terrain + building roof), or 0 if outside NYC / water
export function ground(p, fromLen, min = 0) {
  const surf = surface(p);
  if (!surf) return 0;
  if (p.lengthSq() < 100) return surf; // unit direction query: street/terrain only
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  const u = t1.copy(p).normalize();
  const rSea = baseRadius(planet.b, u);
  const fromY = fromLen ? (fromLen - rSea) * 1000 : loc[1];
  const roofY = collider.roof(loc[0], loc[1], loc[2], fromY);
  const roofR = roofY > -1e6 ? rSea + roofY * 0.001 : 0;
  return Math.max(surf, roofR);
}

// Exact water check for Hudson River, East River, Harlem River & Upper Bay
export function isWater(p) {
  if (loadState < 2 || !basis || !coastIndex) return false;
  const lat = latOf(p), lon = lonOf(p);
  if (!inBox(lat, lon, NYC_BOUNDS.outer)) return false;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  return coastIndex.isWater(loc[0], loc[2]);
}

export function isLoaded() {
  return loadState === 2 && !!root?.visible;
}

export function town(p) {
  if (!inLoadedBounds(p)) return 0;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  if (coastIndex && coastIndex.isWater(loc[0], loc[2])) return 0;
  return inBox(latOf(p), lonOf(p), NYC_BOUNDS.core) ? 99 : 20;
}

export function inside(p) {
  if (!inLoadedBounds(p)) return false;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  return collider.inside(loc[0], loc[1], loc[2]);
}

export function roof(p, len, from = len) {
  if (!inLoadedBounds(p)) return 0;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  const u = t1.copy(p).normalize();
  const rSea = baseRadius(planet.b, u);
  const fromY = (from - rSea) * 1000;
  const r = collider.roof(loc[0], loc[1], loc[2], fromY);
  return r > -1e6 ? rSea + r * 0.001 : 0;
}

export function struck(p, pad, loKm, hiKm) {
  if (!inLoadedBounds(p)) return false;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  return collider.struck(loc[0], loc[1], loc[2], pad, loKm * 1000, hiKm * 1000);
}

// Pushes Earth body-fixed position p (km) out of Manhattan building walls. Returns outward normal (THREE.Vector3) or null.
export function wall(p, pad, loKm, hiKm, fast = false) {
  if (!inLoadedBounds(p)) return null;
  const l0 = p.length();
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  const res = collider.wall(loc[0], loc[1], loc[2], pad, loKm * 1000, hiKm * 1000, fast);
  if (!res) return null;
  const outE = nycToEarth(res.x, loc[1], res.z, basis, [0, 0, 0]);
  p.set(outE[0], outE[1], outE[2]).setLength(l0);
  const nE = nycNormalToEarth(res.nx, 0, res.nz, basis, [0, 0, 0]);
  return new V(nE[0], nE[1], nE[2]).normalize();
}

// Destruction hooks called from src/dig.js
export function reach(c, rKm) {
  if (!inLoadedBounds(c)) return false;
  const loc = earthToNyc(c.x, c.y, c.z, basis, [0, 0, 0]);
  return collider.reach(loc[0], loc[1], loc[2], rKm * 1000);
}

export function chip(c, d, hard) {
  if (!inLoadedBounds(c)) return 0;
  const loc = earthToNyc(c.x, c.y, c.z, basis, [0, 0, 0]);
  return collider.chip(loc[0], loc[1], loc[2], hard);
}

export function blast(W, e, fx = true) {
  if (!basis || loadState < 2) return false;
  const c = t1.set(e[0], e[1], e[2]).clone();
  if (!inBox(latOf(c), lonOf(c), NYC_BOUNDS.outer)) return false;
  const loc = earthToNyc(c.x, c.y, c.z, basis, [0, 0, 0]);
  const rM = Math.max(0.8, e[3]);
  const isGlass = !!(e[5] & 8);
  const isRam = !!(e[5] & 4);

  if (isGlass) {
    if (fx) {
      DB.burst(c, null, { n: low ? 6 : 16, size: 0.22, speed: 4.5, mix: [8], glow: 0 });
      snd.at('glass_shot', c, { v: 0.72, ref: 30 });
      snd.at(['glass1', 'glass2', 'glass3'], c, { v: 0.55, ref: 38, vary: 0.3, gap: 0.07 });
    }
    return true;
  }

  const res = collider.blast(loc[0], loc[1], loc[2], rM, isRam);
  if (!res) return false;
  holeDirty = true;

  if (res.collapsed.length) {
    for (const col of res.collapsed) {
      col.mesh = makeRubbleMesh(col);
      rubbleGroup?.add(col.mesh);
      activeCollapsed.push(col);
      if (activeCollapsed.length > MAX_COLLAPSE) {
        const old = activeCollapsed.shift();
        old.mesh?.removeFromParent();
        old.mesh?.geometry.dispose();
      }
      if (fx) {
        const center = nycToEarth(col.cx, col.rubbleY + 10, col.cz, basis, [0, 0, 0]);
        t2.set(center[0], center[1], center[2]);
        const me = S.mode === 'WALK' ? S.man.pos : S.pos;
        const far = t2.distanceTo(me) * 1000;
        const v = 1 / (1 + far / 260);
        snd.at('fall_groan', t2, { v: 0.9, ref: 200 });
        snd.at('fall_big', t2, { v: 1.0, ref: 280, rate: 0.88 });
        snd.play('boom_deep2', 0.75 * v, 0.58);
        S.shake = Math.max(S.shake, 3.2 / (1 + far / 80));
        DB.burst(t2, null, { n: low ? 14 : 36, size: 0.6 + R() * 1.4, speed: 12 + R() * 14, mix: [7, 7, 1, 8], glow: 0 });
      }
    }
  }

  if (fx) {
    const up = c.clone().normalize();
    DB.burst(c, null, { n: low ? 10 : 28, size: 0.25 + rM * 0.06, speed: 6 + rM * 1.8, mix: [7, 7, 7, 1, 8], glow: 0 });
    for (let i = 0; i < (low ? 4 : 11); i++) {
      RU.cloud(
        t2.copy(c).add(t3.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(rM / 550)),
        t3.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.005).addScaledVector(up, 0.0015).clone(),
        1.8 + rM * 0.75 * R(),
        2.6 + R() * 3.2,
        0.75
      );
    }
    snd.at(['wall1', 'wall2'], c, { v: Math.min(1, 0.45 + rM * 0.14), ref: 55, vary: 0.25 });
  }
  return true;
}

// ------------------------------------------------------------------ Direct native jump-in (zero iframe!)
function resolveNYCSpot(opts = {}) {
  if (Number.isFinite(opts.lat) && Number.isFinite(opts.lon)) {
    return { lat: opts.lat, lon: opts.lon, name: opts.name || 'New York City' };
  }
  const q = String(opts.spot || opts.name || '').toLowerCase();
  if (q && q !== 'new york city' && q !== 'new york' && q !== 'manhattan') {
    const found = NYC_SITES.find(s => s[1].toLowerCase().includes(q));
    if (found) return { lat: found[2], lon: found[3], name: found[1] };
  }
  // Iconic aerial overlook just south of Flatiron looking north up Fifth Ave toward Empire State & Midtown skyline
  return { lat: 40.7368, lon: -73.9912, name: opts.name || 'New York City' };
}

export function init() {
  // Native NYC mounts automatically into Earth's Planet.group via stream()
}

export function enter(opts = {}) {
  const e = bodies.earth;
  if (!e) return false;
  const spot = resolveNYCSpot(opts);

  // Switch cleanly into Earth body-fixed frame right over Manhattan in MegaMan Galaxy's native engine!
  S.F = { b: e, rot: true };
  S.ap = null;
  S.land = null;
  S.cruise = false;
  S.sea = false;
  S.vel.set(0, 0, 0);
  S.vt.set(0, 0, 0);
  S.k = 0;
  S.boost = 0;
  S.warp = 0;
  S.loose = 0;
  S.imp = 0;

  const up = dirOf(spot.lat, spot.lon, new V()).normalize();
  const rSea = baseRadius(e, up);
  const altKm = Number.isFinite(opts.alt) ? opts.alt : (opts.walk ? 0.025 : 0.28);

  // True East = (up.z, 0, -up.x) in MegaMan Galaxy's right-handed Earth frame; North = cross(up, east).
  // Manhattan avenue grid runs +29 deg East of North!
  const east = new V(up.z, 0, -up.x).normalize();
  const north = new V().crossVectors(up, east).normalize();
  const avenue = north.clone().multiplyScalar(0.875).addScaledVector(east, 0.485).normalize();

  S.under = 0;
  if (opts.walk) {
    // Place ship parked nearby and Mega Man on foot on the Manhattan street with gun ready
    const surfR = surface(up) || (rSea + 0.015);
    S.pos.copy(up).multiplyScalar(surfR + 0.004).addScaledVector(east, 0.012);
    S.man.pos.copy(up).multiplyScalar(surfR + 0.0005);
    if (loadState === 2) wall(S.man.pos, 2.0, 0, 0.004, false);
    const snapR = surface(S.man.pos) || surfR;
    S.man.pos.setLength(snapR);
    S.man.h.copy(avenue);
    S.man.face.copy(avenue);
    S.man.dir.copy(avenue);
    S.man.pitch = 0.08;
    S.man.v.set(0, 0, 0);
    S.man.vz = 0;
    S.man.air = false;
    S.mode = 'WALK';
    S.gun = true;
    M.lookQ(avenue, up, S.man.body);
    M.lookQ(avenue, up, S.q);
    S.vis.copy(S.q);
    S.camQ.copy(S.q);
  } else {
    S.pos.copy(up).multiplyScalar(rSea + altKm);
    const fwd = avenue.clone().multiplyScalar(0.96).addScaledVector(up, -0.22).normalize();
    M.lookQ(fwd, up, S.q);
    S.vis.copy(S.q);
    S.camQ.copy(S.q);
    S.mode = 'FLY';
    S.view = 3;
    S.zoom = 16;
  }

  S.lookY = 0;
  S.lookP = 0;
  S.cut = true;
  M.measure();

  // Kick off streaming immediately if Earth planet is already instantiated
  const P = M.world?.planets.get(e);
  if (P) stream(P, S.mode === 'WALK' ? S.man.pos : S.pos, altKm, performance.now());

  M.hud?.toast(spot.name, opts.walk ? 'On foot in native Manhattan' : 'Flying over native Manhattan');
  return true;
}

export function exit() {
  return false;
}

export function canPrompt() {
  // Never hijack [F] LAND ON EARTH / DIVE INTO THE SEA!
  return false;
}
