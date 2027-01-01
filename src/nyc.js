// nyc.js v3.0 - Photorealistic Native New York City (Manhattan) inside MegaMan Galaxy's main Three.js engine.
// Ports BikeNYC's real PBR material sheets, 57 photographed 3D-parallax interior rooms, sky-reflecting glass,
// Times Square glowing billboards, crosswalks & lane markings, photographic leafy trees, rooftop water towers,
// animated reflective Hudson & East River water, and Battlefield 6-grade skyscraper explosions & dust storms.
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
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V();

const MAX_HOLES = 32;
const MAX_DIGS = 24;
const MAX_COLLAPSE = 16;
const PACK_SIZE = 1024;
const maxActivePacks = () => low ? 3 : 9;
const packLoadDist = () => low ? 1300 : 3400;
const packDropDist = () => low ? 1700 : 4800;

let basis = null;
let planet = null;
let root = null;          // mounted inside Earth Planet.group at basis.origin (km)
let farGroup = null;      // ground + river water + shore + far building chunks
let lmGroup = null;       // hand-crafted landmarks from far__landmarks.bin.gz
let packGroup = null;     // streamed street-level detail packs (areas, markings, buildings, props)
let treeGroup = null;     // photographic leafy trees + Central Park lakes
let rubbleGroup = null;   // collapsed skyscraper rubble heaps + shockwave rings

let assets = null;
let replacesSet = new Set();
let loadState = 0;        // 0=idle, 1=loading, 2=core ready
let cityData = null;
let sampleRelief = null;
let coastIndex = null;
let collider = new NYCCollider();
let farChunks = new Map();      // "px,pz" -> { mesh, blocks }
let packRecords = new Map();    // "px,pz" -> { st: 1|2, group, terrains, tileKey, seen }
let packBusy = 0;
let buildQueue = [];
let landMaskTex = null;
let groundMat = null, riverMat = null, bldgMat = null, lmMat = null, areaMat = null, lineMat = null, lakeMat = null;
let treeLeafMat = null, treeTrunkMat = null, propMetalMat = null, propGlowMat = null, rubbleMat = null;
let activeCollapsed = [];       // [{ id, cx, cz, rx, rz, baseY, topY, rubbleY, sink, vel, mesh, q, smokeT }]
let blastQueue = [];            // staggered BF6 secondary explosions & dust surges
let blastLight = null;          // dynamic orange explosion flash light
let blastLightLife = 0;
let sharedU = null;
let digKey = '';
let holeDirty = true;
let lastStreamTime = 0;
let lastActive = false;
let _treeLeafGeo = null, _treeTrunkGeo = null;

// Expanded land-mask & river bounds (extends past Governors Island & Upper Bay for seamless ocean transition)
const MASK_X0 = -13500, MASK_X1 = 11500, MASK_XS = MASK_X1 - MASK_X0;
const MASK_Z0 = -17557.97, MASK_Z1 = 8500.0, MASK_ZS = MASK_Z1 - MASK_Z0;

export const state = {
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

async function decodeImageTex(blob, srgb = false, repeat = false) {
  const bmp = await createImageBitmap(blob, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const tex = new THREE.Texture(bmp);
  tex.flipY = false;
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

async function fetchTex(url, srgb = false, repeat = false) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return decodeImageTex(await res.blob(), srgb, repeat);
}

let _blankTex = null;
function blankTex() {
  if (!_blankTex) {
    _blankTex = new THREE.DataTexture(new Uint8Array([140, 140, 140, 255]), 1, 1);
    _blankTex.needsUpdate = true;
  }
  return _blankTex;
}

// ------------------------------------------------------------------ Shaders (WebGL2 + logdepthbuf + PBR + 3D Parallax Rooms + BF6 Blast Cavities)
const NYC_HOLES_U = /* glsl */`
uniform vec4 uHoles[${MAX_HOLES}];
uniform float uHoleHeat[${MAX_HOLES}];
uniform int uHoleN;
uniform vec4 uCollapse[${MAX_COLLAPSE}];
uniform float uCollapseY[${MAX_COLLAPSE}];
uniform int uCollapseN;
`;

const NYC_HOLES_FN = /* glsl */`
float nycBump(vec3 d, vec4 h){
  float s = fract(h.x*.0137 + h.y*.0071 + h.z*.0113)*6.2832;
  return .90 + .10*sin(dot(d,vec3(5.1,2.3,3.7))+s) + .065*sin(dot(d,vec3(-3.3,7.9,4.1))+s*2.) + .04*sin(dot(d,vec3(9.7,-5.3,11.1))+s*3.);
}
// Sample one 512x512 tile (16px padded rim) from BikeNYC's 4x2 solid PBR sheet (2176x1088)
vec3 sampleSolid(sampler2D sheet, float tileIdx, vec2 uv){
  float col = mod(tileIdx, 4.0);
  float row = floor(tileIdx / 4.0);
  vec2 tileUv = vec2(
    (col * 544.0 + 16.0 + fract(uv.x) * 512.0) / 2176.0,
    (row * 544.0 + 16.0 + fract(uv.y) * 512.0) / 1088.0
  );
  vec3 c = texture2D(sheet, tileUv).rgb;
  return pow(max(c, vec3(0.01)), vec3(2.2));
}
// Sample one 256x384 tile (8px padded rim) from BikeNYC's 8x4 rooms sheet (2176x1600)
vec3 sampleRoom(sampler2D sheet, float idx, vec2 uv){
  float col = mod(idx, 8.0);
  float row = floor(idx / 8.0);
  vec2 tileUv = vec2(
    (col * 272.0 + 8.0 + clamp(uv.x, 0.02, 0.98) * 256.0) / 2176.0,
    (row * 400.0 + 8.0 + clamp(uv.y, 0.02, 0.98) * 384.0) / 1600.0
  );
  vec3 c = texture2D(sheet, tileUv).rgb;
  return pow(max(c, vec3(0.005)), vec3(2.15));
}
`;

function initMaterials(P) {
  if (groundMat) return;
  const holesArr = Array.from({ length: MAX_HOLES }, () => new THREE.Vector4());
  const holeHeatArr = new Float32Array(MAX_HOLES);
  const digsArr = Array.from({ length: MAX_DIGS }, () => new THREE.Vector4());
  const colArr = Array.from({ length: MAX_COLLAPSE }, () => new THREE.Vector4());
  const colYArr = new Float32Array(MAX_COLLAPSE);

  sharedU = {
    ...P.u,
    ...TORCH,
    uHoles: { value: holesArr },
    uHoleHeat: { value: holeHeatArr },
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
    // BikeNYC real PBR texture sheets + 57 interior rooms + Times Square billboards
    uSolid0: { value: blankTex() },
    uSolid1: { value: blankTex() },
    uSolid4: { value: blankTex() },
    uSolid5: { value: blankTex() },
    uRooms0: { value: blankTex() },
    uTsWords: { value: blankTex() },
    uTsPics: { value: blankTex() },
    uTreeSprays: { value: blankTex() },
    uSheetsReady: { value: 0 },
    uTsReady: { value: 0 },
    uTreesReady: { value: 0 },
    uNycEast: { value: new V(basis.eUnit[0], basis.eUnit[1], basis.eUnit[2]) },
    uNycUp: { value: new V(basis.up[0], basis.up[1], basis.up[2]) },
    uNycSouth: { value: new V(basis.sUnit[0], basis.sUnit[1], basis.sUnit[2]) },
  };

  const def = { ...P.def, ...(low ? { LITE: 1 } : {}) };

  // 1. Aerial Ground Relief Shader (coastline-masked, rich daylight calibration, dig craters)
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
  float Y = d * d * 0.92;
  vec3 f = texture2D(hueT, uv).rgb;
  float r = f.r * 2.5;
  float b = f.b * 2.5;
  float g = max(0.0, (1.0 - r * 0.2126 - b * 0.0722) / 0.7152);
  vec3 col = max(vec3(r, g, b) * Y, vec3(0.015));
  // Richer urban saturation (avoid washed-out grey)
  float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
  return mix(vec3(lum), col, 1.18);
}
void main(){
  #include <logdepthbuf_fragment>
  for(int i = 0; i < ${MAX_DIGS}; i++){
    if(i >= uDigN) break;
    if(distance(vNyc, uDig[i].xyz) < uDig[i].w) discard;
  }
  if(uMaskReady > 0.5){
    vec2 muv = vec2((vNyc.x - (${MASK_X0.toFixed(2)})) / ${MASK_XS.toFixed(2)}, (vNyc.z - (${MASK_Z0.toFixed(2)})) / ${MASK_ZS.toFixed(2)});
    if(muv.x >= 0.0 && muv.x <= 1.0 && muv.y >= 0.0 && muv.y <= 1.0){
      if(texture2D(uLandMask, muv).r < 0.48) discard;
    }
  }
  vec3 alb = vec3(0.22, 0.23, 0.22);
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
  vec3 lit = sT * ndl * 1.45 + vec3(0.42, 0.62, 0.92) * day * 0.34 + vec3(0.03, 0.04, 0.065) * (1.0 - day);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 o = alb * lit + alb * (dk > 0.001 ? (vec3(0.32, 0.22, 0.11) + streetL(vRel / uInv, N, up) * 0.55) * dk : vec3(0.0));
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(o * T + Sc, 1.0);
}`,
  });

  // 2. Animated Reflective Hudson River / East River / Upper Bay Water Shader (smooth outer ocean blend!)
  riverMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    transparent: true,
    depthWrite: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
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
uniform float uInv, uTime, uMaskReady;
uniform vec2 uNite;
uniform sampler2D uLandMask;
varying vec3 vRel, vN, vNyc;
${ATM_U}${ATM}
float waveH(vec2 p, float t){
  float w = 0.0;
  w += sin(p.x * 0.19 + p.y * 0.11 + t * 1.45) * 0.42;
  w += sin(p.x * -0.14 + p.y * 0.27 - t * 1.15) * 0.34;
  w += sin(p.x * 0.43 - p.y * 0.36 + t * 2.10) * 0.18;
  w += sin(p.x * 0.87 + p.y * 0.79 - t * 2.80) * 0.08;
  return w;
}
void main(){
  #include <logdepthbuf_fragment>
  float mask = 0.0;
  if(uMaskReady > 0.5){
    vec2 muv = vec2((vNyc.x - (${MASK_X0.toFixed(2)})) / ${MASK_XS.toFixed(2)}, (vNyc.z - (${MASK_Z0.toFixed(2)})) / ${MASK_ZS.toFixed(2)});
    if(muv.x < 0.0 || muv.x > 1.0 || muv.y < 0.0 || muv.y > 1.0) discard;
    mask = texture2D(uLandMask, muv).r;
    if(mask > 0.52) discard;
  }
  // Smooth alpha fade at the far outer bay/ocean boundary so there is NEVER a straight rectangular seam!
  float edgeX = min(vNyc.x - (${MASK_X0.toFixed(2)}), (${MASK_X1.toFixed(2)}) - vNyc.x);
  float edgeZ = min(vNyc.z - (${MASK_Z0.toFixed(2)}), (${MASK_Z1.toFixed(2)}) - vNyc.z);
  float edgeAlpha = smoothstep(0.0, 2600.0, min(edgeX, edgeZ));
  if(edgeAlpha < 0.01) discard;

  float dist = length(vRel), dm = dist / max(uInv, 1e-6);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.15, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  // Multi-scale animated water ripples fading gracefully at altitude
  float detail = 1.0 - smoothstep(1200.0, 9500.0, dm);
  vec2 wp = vNyc.xz * 0.35;
  float h0 = waveH(wp, uTime);
  float hx = waveH(wp + vec2(0.25, 0.0), uTime) - h0;
  float hz = waveH(wp + vec2(0.0, 0.25), uTime) - h0;
  vec3 N = normalize(vN + vec3(hx, 0.0, hz) * (0.14 * detail + 0.02));
  float ndv = clamp(dot(-rd, N), 0.0, 1.0);
  float fres = 0.06 + 0.88 * pow(1.0 - ndv, 4.0);
  vec3 R = reflect(rd, N);
  // Crisp sunlit Atlantic/Hudson sky reflection & deep marine river body
  vec3 skyZen = mix(vec3(0.02, 0.04, 0.09), vec3(0.16, 0.42, 0.78), day);
  vec3 skyHor = mix(vec3(0.04, 0.07, 0.14), vec3(0.56, 0.74, 0.92), day);
  vec3 refl = mix(skyHor, skyZen, pow(clamp(dot(R, up), 0.0, 1.0), 0.65));
  vec3 deepWater = mix(vec3(0.008, 0.022, 0.042), vec3(0.022, 0.082, 0.135), day);
  vec3 col = mix(deepWater, refl, fres);
  // Sparkling sun glitter path on the Hudson & East Rivers
  float sp1 = pow(max(dot(R, uSun), 0.0), 180.0) * day;
  float sp2 = pow(max(dot(R, uSun), 0.0), 22.0) * day * 0.18;
  col += sT * vec3(1.0, 0.96, 0.86) * (sp1 * 2.8 + sp2);
  // Subtle coastal foam right along Manhattan bulkheads & piers
  float foam = smoothstep(0.34, 0.50, mask) * (0.55 + 0.45 * sin(vNyc.x * 0.3 + vNyc.z * 0.3 + uTime * 2.0));
  col = mix(col, vec3(0.70, 0.78, 0.84) * (0.2 + 0.8 * day), foam * 0.26);
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(col * T + Sc, edgeAlpha);
}`,
  });

  // 3. Photorealistic Building & Landmark Shader:
  //    - BikeNYC real brick/stone/brownstone/granite/concrete PBR sheets (solid0, solid1, solid4)
  //    - BikeNYC 57 real interior room photos (rooms0) with 3D PARALLAX INTERIOR MAPPING!
  //    - Physically-based Fresnel sky + skyline reflection on glass curtain walls & windows!
  //    - Times Square glowing LED billboards (tsWords + tsCuts)!
  //    - Glowing molten -> charred Battlefield 6 blast cavities (uHoles + uHoleHeat) & sinking collapse!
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
attribute vec2 aKind;  // x: isRoof (0/1), y: material tile code (0..15)
uniform float uInv;
${NYC_HOLES_U}
varying vec3 vRel, vN, vNyc, vNycN;
varying vec4 vPaint, vBays;
varying vec2 vKind;
void main(){
  vec3 nyc = aNyc;
  vec3 pos = position;
  for(int i = 0; i < ${MAX_COLLAPSE}; i++){
    if(i >= uCollapseN) break;
    vec4 c = uCollapse[i];
    if(abs(nyc.x - c.x) < c.z && abs(nyc.z - c.y) < c.z && nyc.y > uCollapseY[i] + 0.5){
      float drop = min(c.w, max(0.0, nyc.y - uCollapseY[i]));
      // Subtle violent tilt/buckling as the skyscraper collapses
      float tilt = min(1.0, drop / 55.0) * 0.08 * sin(c.x * 0.17 + c.y * 0.23);
      nyc.y -= drop;
      pos -= normalize(vec3(${basis.up[0].toFixed(7)}, ${basis.up[1].toFixed(7)}, ${basis.up[2].toFixed(7)})) * (drop * 0.001);
      pos += normalize(vec3(${basis.eUnit[0].toFixed(7)}, ${basis.eUnit[1].toFixed(7)}, ${basis.eUnit[2].toFixed(7)})) * (tilt * (nyc.y - uCollapseY[i]) * 0.001);
    }
  }
  vNyc = nyc;
  vPaint = aPaint;
  vBays = aBays;
  vKind = aKind;
  // Approximate local NYC normal for facade tangent projection
  vNycN = vec3(
    dot(normal, vec3(${basis.eUnit[0].toFixed(6)}, ${basis.eUnit[1].toFixed(6)}, ${basis.eUnit[2].toFixed(6)})),
    dot(normal, vec3(${basis.up[0].toFixed(6)}, ${basis.up[1].toFixed(6)}, ${basis.up[2].toFixed(6)})),
    dot(normal, vec3(${basis.sUnit[0].toFixed(6)}, ${basis.sUnit[1].toFixed(6)}, ${basis.sUnit[2].toFixed(6)}))
  );
  vec4 mv = modelViewMatrix * vec4(pos, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTime, uExp, uSheetsReady, uTsReady;
uniform vec4 uLamp, uTorchP[4];
uniform vec3 uTorchD[4], uNycEast, uNycUp, uNycSouth;
uniform vec2 uNite;
uniform sampler2D uSolid0, uSolid1, uSolid4, uRooms0, uTsWords, uTsPics;
${NYC_HOLES_U}
varying vec3 vRel, vN, vNyc, vNycN;
varying vec4 vPaint, vBays;
varying vec2 vKind;
${LAMPS}${ATM_U}${ATM}${NYC_HOLES_FN}
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

void main(){
  #include <logdepthbuf_fragment>
  float scar = 0.0, ember = 0.0;
  for(int i = 0; i < ${MAX_HOLES}; i++){
    if(i >= uHoleN) break;
    vec3 q = vNyc - uHoles[i].xyz;
    float l = length(q);
    float rad = uHoles[i].w * nycBump(q / max(l, 0.01), uHoles[i]);
    if(l < rad) discard;
    float edge = 1.0 - smoothstep(rad, rad + 2.4 + uHoles[i].w * 0.28, l);
    scar = max(scar, edge);
    ember = max(ember, (1.0 - smoothstep(rad, rad + 1.25, l)) * uHoleHeat[i]);
  }

  float dist = length(vRel), dm = dist / max(uInv, 1e-6);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.14, s);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));

  // Base architectural wall/roof color (linear)
  vec3 basePaint = pow(max(vPaint.rgb, vec3(0.025)), vec3(2.15));
  float seed = vPaint.a;
  float isRoof = vKind.x;
  float matCode = vKind.y;
  float isWall = step(0.5, 1.0 - isRoof) * step(0.15, vBays.x) * step(0.5, vBays.y);

  // Horizontal facade axis (along wall plane)
  vec3 nLocal = normalize(vNycN);
  float useZ = step(abs(nLocal.z), abs(nLocal.x));
  float horiz = mix(vNyc.x, vNyc.z, useZ);
  vec2 wallUv = vec2(horiz, vNyc.y) * 0.24;

  // Sample real BikeNYC PBR surface material (brick, old brick, limestone, ashlar, granite, brownstone, concrete, roof gravel/tar)
  vec3 matTex = vec3(0.55);
  float texDetail = 1.0 - smoothstep(450.0, 2600.0, dm);
  if(uSheetsReady > 0.5 && texDetail > 0.02){
    if(isRoof > 0.5){
      vec2 rUv = vNyc.xz * 0.14;
      float rTile = mod(floor(seed * 3.0), 3.0); // 0: gravel, 1: slate, 2: shingle
      matTex = sampleSolid(uSolid4, rTile, rUv);
    } else if(matCode < 7.5){
      matTex = sampleSolid(uSolid0, floor(matCode + 0.5), wallUv);
    } else {
      matTex = sampleSolid(uSolid1, floor(matCode - 8.0 + 0.5), wallUv);
    }
    // BikeNYC solid-*.c sheets are neutral 0.50-linear contrast maps designed to multiply base architectural paint!
    float mLum = max(0.05, dot(matTex, vec3(0.2126, 0.7152, 0.0722)));
    vec3 texturedWall = basePaint * mix(vec3(1.0), clamp(matTex * 2.0, vec3(0.35), vec3(1.65)), 0.86 * texDetail);
    // Subtle micro-normal perturbation from texture luminance for crisp sunlit brick & stone joints!
    #ifndef LITE
    float bumpX = dFdx(mLum) * 16.0 * texDetail;
    float bumpY = dFdy(mLum) * 16.0 * texDetail;
    N = normalize(N + vec3(bumpX, bumpY, 0.0) * 0.07);
    #endif
    basePaint = texturedWall;
  }

  vec3 alb = basePaint;
  vec3 emissive = vec3(0.0);
  float glassRefl = 0.0;
  float glassSpec = 0.0;
  float recessedAO = 1.0;

  if(isWall > 0.5){
    float bayW = max(1.45, vBays.x);
    float flH = max(2.65, vBays.y);
    float wRatio = clamp(vBays.z, 0.14, 0.94);
    float hRatio = clamp(vBays.w, 0.14, 0.90);
    float isGlassTower = smoothstep(0.72, 0.86, wRatio);

    float u = horiz / bayW;
    float v = vNyc.y / flH;
    vec2 cell = floor(vec2(u, v));
    vec2 f = fract(vec2(u, v)); // 0..1 inside bay
    vec2 fc = f - 0.5;

    float winFade = 1.0 - smoothstep(1800.0, 5600.0, dm);
    float wx = wRatio * 0.47;
    float wy = hRatio * 0.44;
    float inWin = step(abs(fc.x), wx) * step(abs(fc.y - 0.02), wy) * winFade;
    // Subtle stone sill + lintel & architectural cornice bands on masonry buildings
    float isSill = (1.0 - isGlassTower) * step(abs(fc.x), wx + 0.04) * step(abs(fc.y - (-wy - 0.02)), 0.045) * winFade;
    float isCornice = (1.0 - isGlassTower) * step(0.91, f.y) * step(0.7, mod(cell.y, 4.0) / 3.0) * winFade;
    alb *= (1.0 + isSill * 0.24 - isCornice * 0.20);

    if(inWin > 0.5){
      // Normalized window UV (0..1)
      vec2 wuv = clamp(vec2((fc.x + wx) / (2.0 * wx), 1.0 - (fc.y - 0.02 + wy) / (2.0 * wy)), 0.0, 1.0);
      // Recessed window reveal shading around frame edges
      float frame = smoothstep(0.0, 0.08, wuv.x) * smoothstep(0.0, 0.08, 1.0 - wuv.x) * smoothstep(0.0, 0.08, wuv.y) * smoothstep(0.0, 0.08, 1.0 - wuv.y);
      recessedAO = mix(0.45, 1.0, frame);

      // 3D Interior Parallax Mapping using BikeNYC's 32 real photographed rooms!
      vec3 viewW = normalize(vRel);
      vec3 tang = normalize(cross(up, N));
      vec3 bitang = normalize(cross(N, tang));
      float vT = dot(viewW, tang);
      float vB = dot(viewW, bitang);
      float vNdot = max(0.28, abs(dot(viewW, N)));
      vec2 parallaxUv = wuv + vec2(vT, -vB) / vNdot * 0.24;

      float rnd = h21(cell + vec2(seed * 73.1, seed * 19.7));
      // Pick office rooms (7..10) for towers, storefront/cafe/shop rooms (15..31) on ground floor, homes/lofts (0..14) on midrise!
      float isGround = step(vNyc.y, 19.0);
      float roomIdx = isGround > 0.5
        ? floor(15.0 + mod(rnd * 17.0, 17.0))
        : (isGlassTower > 0.5 ? floor(7.0 + mod(rnd * 6.0, 6.0)) : floor(mod(rnd * 15.0, 15.0)));

      vec3 roomCol = vec3(0.09, 0.11, 0.13);
      #ifdef LITE
      const float roomD = 160.0;          // further off a room is a few pixels
      roomCol *= 0.6 + 2.2 * h21(vec2(rnd * 91.0, 3.0));
      #else
      const float roomD = 1400.0;
      #endif
      if(uSheetsReady > 0.5 && dm < roomD){
        roomCol = sampleRoom(uRooms0, roomIdx, parallaxUv);
      }

      // Lit rooms at dusk/night + subtly visible warm interior lights in shadowed daytime windows
      float onChance = mix(0.28, 0.62, isGlassTower);
      float isLit = step(1.0 - onChance, rnd);
      float litStrength = mix(0.18, 1.35, smoothstep(0.18, -0.08, s)) * isLit;
      vec3 interior = roomCol * (0.28 + 0.25 * day + litStrength);

      // Physically-based Fresnel sky + neighbouring skyline reflection!
      vec3 R = reflect(rd, N);
      float ndv = clamp(dot(-rd, N), 0.0, 1.0);
      float fres = mix(0.14, 0.92, pow(1.0 - ndv, 3.2));
      float rUp = dot(R, up);
      vec3 skyZen = mix(vec3(0.03, 0.05, 0.11), vec3(0.18, 0.45, 0.85), day);
      vec3 skyHor = mix(vec3(0.07, 0.09, 0.16), vec3(0.68, 0.80, 0.94), day);
      // Reflected city skyline band near horizon
      float cityBand = smoothstep(0.18, -0.06, rUp);
      #ifdef LITE
      float bldgSil = 0.78;
      #else
      float bldgSil = 0.55 + 0.45 * h21(floor(vec2(atan(R.z, R.x) * 18.0, seed * 11.0)));
      #endif
      vec3 cityRefl = mix(vec3(0.05, 0.06, 0.09), vec3(0.24, 0.30, 0.38), day) * bldgSil;
      vec3 envRefl = mix(mix(skyHor, skyZen, pow(clamp(rUp, 0.0, 1.0), 0.6)), cityRefl, cityBand * 0.72);
      // Subtle curtain-wall glass tint (cool blue-teal on modern glass towers, neutral on historic windows)
      vec3 glassTint = mix(vec3(0.82, 0.88, 0.95), vec3(0.62, 0.82, 0.96), isGlassTower);
      vec3 paneCol = mix(interior, envRefl * glassTint, clamp(fres + isGlassTower * 0.22, 0.15, 0.94));

      // Crisp mullion grid on wide glass curtain walls
      float mullion = isGlassTower * (step(0.95, f.x) + step(0.93, f.y));
      alb = mix(paneCol * recessedAO, basePaint * 0.42, clamp(mullion, 0.0, 1.0));
      emissive += roomCol * litStrength * (1.0 - fres * 0.55) * 0.85;
      glassSpec = pow(max(dot(R, uSun), 0.0), 64.0) * day * (0.45 + 0.75 * isGlassTower);
      glassRefl = 1.0;
    }

    // Glowing Times Square LED billboards (crisp dark bezel frames + un-stretched 1024x1024 words rows & pics!)
    if(uTsReady > 0.5 && vNyc.x > 1060.0 && vNyc.x < 1460.0 && vNyc.z > -4260.0 && vNyc.z < -3500.0 && vNyc.y > 16.0 && vNyc.y < 92.0){
      vec2 bCell = floor(vec2(horiz / 16.0, vNyc.y / 14.0));
      float bGrid = h21(bCell + seed * 9.0);
      if(bGrid > 0.48){
        vec2 buv = fract(vec2(horiz / 16.0, vNyc.y / 14.0));
        buv.y = 1.0 - buv.y;
        float bezel = step(0.04, buv.x) * step(buv.x, 0.96) * step(0.05, buv.y) * step(buv.y, 0.95);
        float screen = step(0.08, buv.x) * step(buv.x, 0.92) * step(0.09, buv.y) * step(buv.y, 0.91);
        if(bezel > 0.5){
          if(screen < 0.5){
            alb = vec3(0.04, 0.045, 0.055);
            emissive = vec3(0.0);
          } else {
            vec2 suv = clamp((buv - 0.08) / 0.84, 0.0, 1.0);
            float hue = h21(bCell + 7.7);
            vec3 neonBg = hue < 0.25 ? vec3(0.95, 0.10, 0.26) : hue < 0.5 ? vec3(0.06, 0.36, 0.96) : hue < 0.75 ? vec3(0.98, 0.56, 0.05) : vec3(0.62, 0.12, 0.92);
            vec3 signCol;
            if(bGrid > 0.74){
              // Times Square words sheet is a crisp 12-row white-on-black typography mask -> render as glowing Broadway LED marquee!
              float row = floor(h21(bCell + 3.1) * 12.0);
              float wMask = texture2D(uTsWords, vec2(1.0 - suv.x, (row + suv.y) / 12.0)).r;
              vec3 bgGrad = neonBg * mix(0.55, 1.15, suv.y);
              signCol = mix(bgGrad, vec3(1.55, 1.48, 1.32), smoothstep(0.28, 0.68, wMask));
            } else {
              // Sample vibrant glowing photo billboard from places__times-square__pics (1024x1024)
              vec3 pic = pow(texture2D(uTsPics, suv).rgb, vec3(1.85));
              signCol = mix(pic, pic * (neonBg * 1.35 + 0.35), 0.45);
            }
            alb = signCol * 0.30;
            emissive = signCol * mix(1.10, 2.05, dk);
          }
        }
      }
    }
  } else {
    // Rooftop detail & subtle parapet darkening
    float roofVar = 0.90 + 0.16 * h21(floor(vNyc.xz * 0.08) + seed * 17.0);
    alb = basePaint * roofVar;
  }

  // Battlefield 6 charred blast cavities + glowing molten rebar/concrete rim!
  if(scar > 0.01){
    alb *= mix(1.0, 0.08, scar * scar);
    emissive *= (1.0 - scar);
    emissive += vec3(3.8, 1.1, 0.18) * ember * ember;
  }

  // Sunlit New York daylight + warm sky hemisphere + street-canyon ambient occlusion
  float canyonAO = mix(0.56, 1.0, smoothstep(8.0, 62.0, vNyc.y));
  float ndl = max(dot(N, uSun), 0.0);
  // Subtle directional facade contrast so street-facing & sunlit faces pop cleanly
  float hemi = 0.52 + 0.48 * dot(N, up);
  vec3 warmSun = sT * vec3(1.06, 1.01, 0.94) * ndl * 1.48;
  vec3 coolSky = vec3(0.38, 0.58, 0.90) * day * 0.44 * hemi * canyonAO;
  vec3 bounce = vec3(0.32, 0.28, 0.24) * day * 0.16 * (1.0 - max(0.0, dot(N, up))) * canyonAO;
  vec3 nightAmb = vec3(0.06, 0.085, 0.14) * (1.0 - day) * hemi * canyonAO;

  vec3 o = alb * (warmSun + coolSky + bounce + nightAmb) + emissive;
  // Crisp sunlit glass glints
  o += sT * vec3(1.0, 0.97, 0.90) * glassSpec * 0.85;
  // Night street bounce glow on lower floors
  o += alb * vec3(0.34, 0.22, 0.10) * dk * (1.0 - smoothstep(0.0, 58.0, vNyc.y));

  // Player lamp & flashlight
  vec3 X = vec3(0.0);
  if(uLamp.w > 0.0){
    vec3 lv = uLamp.xyz - vRel / uInv; float ld = length(lv);
    X += vec3(1.0, 0.95, 0.86) * uLamp.w * max(dot(N, lv / max(ld, 0.01)) * 0.8 + 0.2, 0.0) * pow(max(0.0, 1.0 - ld / 80.0), 2.0) / (1.0 + ld * ld * 0.005);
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

  // 4. Photorealistic Street-level Pack Area Shader (real BikeNYC asphalt, concrete sidewalks, lush park grass, timber piers!)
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
attribute float aTex; // 0: asphalt, 1: pavement, 2: grass, 3: pavers/plaza, 4: timber pier, 5: gravel/path, 6: painted bike/bus
uniform float uInv;
varying vec3 vRel, vN, vNyc, vCol;
varying float vTex;
void main(){
  vNyc = aNyc;
  vCol = aCol;
  vTex = aTex;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vN = mat3(modelMatrix) * normal;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTime, uSheetsReady;
uniform vec4 uLamp, uTorchP[4], uDig[${MAX_DIGS}];
uniform vec3 uTorchD[4];
uniform vec2 uNite;
uniform int uDigN;
uniform sampler2D uSolid4, uSolid5;
varying vec3 vRel, vN, vNyc, vCol;
varying float vTex;
${LAMPS}${ATM_U}${ATM}${NYC_HOLES_FN}
void main(){
  #include <logdepthbuf_fragment>
  for(int i = 0; i < ${MAX_DIGS}; i++){
    if(i >= uDigN) break;
    if(distance(vNyc, uDig[i].xyz) < uDig[i].w) discard;
  }
  float dist = length(vRel), dm = dist / max(uInv, 1e-6);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw), N = normalize(vN);
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.14, s);
  float dk = (1.0 - smoothstep(-0.12, 0.08, s)) * uNite.y;
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));

  vec3 alb = vCol;
  float detail = 1.0 - smoothstep(180.0, 1200.0, dm);
  if(uSheetsReady > 0.5 && detail > 0.02){
    vec2 uv = vNyc.xz * 0.24;
    vec3 st = vec3(0.5);
    if(vTex < 0.5) st = sampleSolid(uSolid4, 4.0, uv);            // asphalt grain
    else if(vTex < 1.5) st = sampleSolid(uSolid4, 7.0, uv * 0.8); // concrete sidewalk slabs
    else if(vTex < 2.5) st = sampleSolid(uSolid5, 4.0, uv * 0.6); // park grass blades
    else if(vTex < 3.5) st = sampleSolid(uSolid5, 1.0, uv);       // pavers / plaza stone
    else if(vTex < 4.5) st = sampleSolid(uSolid5, 7.0, uv);       // pier deck timber planks
    else if(vTex < 5.5) st = sampleSolid(uSolid4, 0.0, uv);       // gravel / park paths
    else st = sampleSolid(uSolid4, 4.0, uv);                      // painted NYC bike/bus lane over asphalt
    // BikeNYC solid-*.c textures are 0.50-linear neutral contrast sheets -> multiply vCol by (st * 2.0)!
    vec3 detailMod = clamp(st * 2.0, vec3(0.38), vec3(1.62));
    alb = vCol * mix(vec3(1.0), detailMod, 0.92 * detail);
  }

  vec3 lit = sT * vec3(1.04, 1.00, 0.94) * max(dot(N, uSun), 0.0) * 1.38 + vec3(0.42, 0.62, 0.90) * day * 0.36 + vec3(0.035, 0.045, 0.07) * (1.0 - day);
  vec3 o = alb * lit + alb * (dk > 0.001 ? (vec3(0.28, 0.20, 0.10) + streetL(vRel / uInv, N, up) * 0.6) * dk : vec3(0.0));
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

  // 5. Crisp NYC Street Markings Shader (crosswalks, double-yellow centerlines, dashed lane dividers, stop bars)
  lineMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 aNyc;
attribute vec3 aCol;
attribute vec2 aMark; // x: distance along line (m), y: kind (1=double yellow, 2=dashed white, 5=zebra crosswalk)
uniform float uInv;
varying vec3 vRel, vNyc, vCol;
varying vec2 vMark;
void main(){
  vNyc = aNyc;
  vCol = aCol;
  vMark = aMark;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv;
uniform vec4 uDig[${MAX_DIGS}];
uniform int uDigN;
varying vec3 vRel, vNyc, vCol;
varying vec2 vMark;
${ATM_U}${ATM}
void main(){
  #include <logdepthbuf_fragment>
  for(int i = 0; i < ${MAX_DIGS}; i++){
    if(i >= uDigN) break;
    if(distance(vNyc, uDig[i].xyz) < uDig[i].w) discard;
  }
  // Dashed lane lines & zebra crosswalk bars
  if(vMark.y > 1.5 && vMark.y < 2.5){
    if(fract(vMark.x / 6.0) > 0.42) discard; // crisp NYC lane dashes
  } else if(vMark.y > 4.5 && vMark.y < 5.5){
    if(fract(vMark.x / 1.25) > 0.56) discard; // bold NYC zebra crosswalk stripes!
  }
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  vec3 col = vCol * (sT * max(dot(up, uSun), 0.0) * 1.25 + vec3(0.45, 0.62, 0.88) * day * 0.35 + 0.08);
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  gl_FragColor = vec4(col * T + Sc, 1.0);
}`,
  });

  // 6. Central Park lakes & ponds water shader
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
  vec3 N = normalize(vN + vec3(sin(vNyc.x * 0.45 + uTime * 1.6), 0.0, cos(vNyc.z * 0.52 - uTime * 1.3)) * 0.03);
  float s = dot(up, uSun), day = smoothstep(-0.1, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  float sp = pow(max(dot(reflect(rd, N), uSun), 0.0), 72.0) * day;
  vec3 col = mix(vec3(0.02, 0.08, 0.12), vec3(0.06, 0.22, 0.30), day) + sT * sp * 1.1;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  gl_FragColor = vec4(col * T + Sc, 1.0);
}`,
  });

  // 7. Sunlit Photographic BikeNYC Leafy Trees Shader (green__sprays alpha-cutout + ATM + logdepthbuf!)
  treeLeafMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uInv;
varying vec2 vUv;
varying vec3 vRel, vN, vTint;
void main(){
  vUv = uv;
  #ifdef USE_INSTANCING_COLOR
    vTint = instanceColor;
  #else
    vTint = vec3(0.85, 0.95, 0.72);
  #endif
  vec4 wp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  vec4 mv = modelViewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vec3 wn = normal;
  #ifdef USE_INSTANCING
    wn = mat3(instanceMatrix) * wn;
  #endif
  vN = mat3(modelMatrix) * wn;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv, uTreesReady;
uniform vec2 uNite;
uniform sampler2D uTreeSprays;
varying vec2 vUv;
varying vec3 vRel, vN, vTint;
${ATM_U}${ATM}
void main(){
  #include <logdepthbuf_fragment>
  vec4 tx = uTreesReady > 0.5 ? texture2D(uTreeSprays, vUv) : vec4(0.18, 0.42, 0.12, 1.0);
  if(uTreesReady > 0.5 && tx.a < 0.24) discard;
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw);
  vec3 N = normalize(vN);
  if(!gl_FrontFacing) N = -N;
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  // Lush sunlit NYC oak/maple/plane leaf albedo with warm backlit leaf translucency!
  vec3 leaf = pow(max(tx.rgb, vec3(0.02)), vec3(1.9)) * vTint * vec3(0.95, 1.35, 0.78);
  float ndl = max(dot(N, uSun), 0.0) * 0.75 + 0.25;
  float backLit = pow(max(dot(-rd, uSun), 0.0), 3.0) * 0.35 * day;
  vec3 lit = sT * (ndl * 1.45 + backLit * vec3(0.75, 1.15, 0.35)) + vec3(0.35, 0.56, 0.82) * day * 0.42 + vec3(0.03, 0.04, 0.06) * (1.0 - day);
  vec3 col = leaf * lit;
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  float nf = uNite.y * (1.0 - smoothstep(-0.12, 0.08, s));
  T = mix(T, vec3(dot(T, vec3(0.3333))), nf * 0.82);
  Sc += vec3(0.012, 0.018, 0.032) * (1.0 - T) * nf;
  gl_FragColor = vec4(col * T + Sc, 1.0);
}`,
  });
  treeTrunkMat = new THREE.ShaderMaterial({
    defines: def,
    uniforms: sharedU,
    vertexShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uInv;
varying vec3 vRel, vN;
void main(){
  vec4 wp = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  vec4 mv = modelViewMatrix * wp;
  gl_Position = projectionMatrix * mv;
  vRel = (vec4(mv.xyz, 0.) * viewMatrix).xyz * uInv;
  vec3 wn = normal;
  #ifdef USE_INSTANCING
    wn = mat3(instanceMatrix) * wn;
  #endif
  vN = mat3(modelMatrix) * wn;
  #include <logdepthbuf_vertex>
}`,
    fragmentShader: /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uInv;
varying vec3 vRel, vN;
${ATM_U}${ATM}
void main(){
  #include <logdepthbuf_fragment>
  float dist = length(vRel);
  vec3 rd = vRel / max(dist, 1e-6), pw = uCam + vRel, up = normalize(pw), N = normalize(vN);
  float s = dot(up, uSun), day = smoothstep(-0.10, 0.14, s);
  vec3 sT = exp(-sunTau(pw * max(1.0, 1.00005 / length(pw))));
  vec3 col = vec3(0.11, 0.08, 0.055) * (sT * max(dot(N, uSun), 0.0) * 1.3 + vec3(0.38, 0.54, 0.78) * day * 0.35 + 0.05);
  vec3 T, Sc = scatter(uCam, rd, dist, 0.5, T);
  gl_FragColor = vec4(col * T + Sc, 1.0);
}`,
  });

  // 8. NYC streetlamps, traffic lights, hydrants & rubble heaps
  propMetalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.45 });
  propGlowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
  rubbleMat = new THREE.MeshLambertMaterial({ color: 0x5c5750, flatShading: true });
}

// ------------------------------------------------------------------ Land mask rasterizer (exact BikeNYC coast + shore lands)
function buildLandMask(extraLandPolys) {
  const W = 1024, H = 1024;
  const xMin = MASK_X0, xSpan = MASK_XS;
  const zMin = MASK_Z0, zSpan = MASK_ZS;
  const canvas = typeof OffscreenCanvas !== 'undefined'
    ? new OffscreenCanvas(W, H)
    : Object.assign(document.createElement('canvas'), { width: W, height: H });
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';

  const drawPoly = (rings) => {
    ctx.beginPath();
    let any = false;
    for (const xy of rings) {
      const n = xy.length >> 1;
      if (n < 3) continue;
      any = true;
      for (let i = 0; i < n; i++) {
        const px = ((xy[i * 2] - xMin) / xSpan) * W;
        const py = ((xy[i * 2 + 1] - zMin) / zSpan) * H;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    }
    if (any) ctx.fill('evenodd');
  };

  if (coastIndex) for (const r of coastIndex.rings) drawPoly([r.xy]);
  if (extraLandPolys) for (const rings of extraLandPolys) drawPoly(rings);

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

// ------------------------------------------------------------------ Ground relief + Reflective Hudson/East River mesh builder
function buildGroundAndRiverMeshes() {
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
      hGrid[j * (nx + 1) + i] = Math.max(0.36, h - 0.15);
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
      nycNormalToEarth((hl - hr) / (2 * dx), 1, (hd - hu) / (2 * dz), basis, nOut);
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
  mesh.renderOrder = .95;
  still(mesh);
  farGroup.add(mesh);

  // Reflective animated Hudson River / East River / Upper Bay water sheet (extends past Battery Park & Governors Island with smooth ocean fade!)
  const rnx = 80, rnz = 96, rnv = (rnx + 1) * (rnz + 1);
  const rPos = new Float32Array(rnv * 3), rNor = new Float32Array(rnv * 3), rNyc = new Float32Array(rnv * 3);
  const rdx = MASK_XS / rnx, rdz = MASK_ZS / rnz;
  nycNormalToEarth(0, 1, 0, basis, nOut);
  for (let j = 0; j <= rnz; j++) {
    const z = MASK_Z0 + j * rdz;
    for (let i = 0; i <= rnx; i++) {
      const idx = j * (rnx + 1) + i;
      const x = MASK_X0 + i * rdx;
      nycToEarthRel(x, 0.22, z, basis, pOut);
      rPos[idx * 3] = pOut[0]; rPos[idx * 3 + 1] = pOut[1]; rPos[idx * 3 + 2] = pOut[2];
      rNor[idx * 3] = nOut[0]; rNor[idx * 3 + 1] = nOut[1]; rNor[idx * 3 + 2] = nOut[2];
      rNyc[idx * 3] = x; rNyc[idx * 3 + 1] = 0.22; rNyc[idx * 3 + 2] = z;
    }
  }
  const rIdx = new Uint32Array(rnx * rnz * 6);
  let rp = 0, rw = rnx + 1;
  for (let j = 0; j < rnz; j++) {
    for (let i = 0; i < rnx; i++) {
      const a = j * rw + i, b = a + 1, c = a + rw, d = c + 1;
      rIdx[rp++] = a; rIdx[rp++] = c; rIdx[rp++] = b;
      rIdx[rp++] = b; rIdx[rp++] = c; rIdx[rp++] = d;
    }
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  rGeo.setAttribute('normal', new THREE.BufferAttribute(rNor, 3));
  rGeo.setAttribute('aNyc', new THREE.BufferAttribute(rNyc, 3));
  rGeo.setIndex(new THREE.BufferAttribute(rIdx, 1));
  rGeo.computeBoundingSphere();
  const riverMesh = new THREE.Mesh(rGeo, riverMat);
  riverMesh.renderOrder = 1.18;
  still(riverMesh);
  farGroup.add(riverMesh);
}

// ------------------------------------------------------------------ Architectural style & PBR material mapping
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

// Map BikeNYC wall/style enums to solid0 (0..7) / solid1 (8..15) PBR texture tiles
// solid0: [0:flat, 1:brick, 2:brickOld, 3:brickFace, 4:brickFlemish, 5:brickGlazed, 6:stoneSmooth, 7:ashlar]
// solid1: [8:rusticated, 9:granite, 10:marble, 11:brownstone, 12:schist, 13:terracotta, 14:stucco, 15:concrete]
function pickMatTile(style, wall, seed) {
  if (style === 5) return 11; // Brownstone
  if (style === 3 || style === 4 || style === 16) return seed < 0.5 ? 1 : 2; // Brick / Old Brick
  if (style === 6 || style === 2) return seed < 0.5 ? 3 : 7; // BrickFace / Ashlar
  if (style === 8 || style === 11 || style === 12 || style === 17) return seed < 0.5 ? 7 : 9; // Ashlar / Granite
  if (style === 1) return 13; // Cast-iron / Terracotta
  if (style === 7 || style === 13 || style === 15) return 15; // Concrete
  if (style === 9 || style === 10 || style === 14 || wall === 6) return 9; // Granite/glass mullions
  return 6; // Smooth limestone
}

function hashSeed(id) {
  return ((Math.imul((id ^ (id >>> 15)) | 0, 739982445) >>> 0) / 4294967296);
}

function tuneWallRGB(r, g, b) {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const s = 0.94 * Math.min(218, Math.max(58, lum)) / Math.max(1, lum);
  return [
    clamp(s * (lum + (r - lum) * 0.72) / 255, 0.08, 0.96),
    clamp(s * (lum + (g - lum) * 0.72) / 255, 0.08, 0.96),
    clamp(s * (lum + (b - lum) * 0.72) / 255, 0.08, 0.96),
  ];
}

function tuneRoofRGB(r, g, b) {
  const lum = 0.3 * r + 0.59 * g + 0.11 * b;
  const s = Math.max(46, Math.min(220, lum)) / Math.max(1, lum);
  return [
    clamp(s * (lum + (r - lum) * 0.48) / 255, 0.08, 0.92),
    clamp(s * (lum + (g - lum) * 0.48) / 255, 0.08, 0.92),
    clamp(s * (lum + (b - lum) * 0.48) / 255, 0.08, 0.92),
  ];
}

// Push buildings + rooftop mechanical penthouses & iconic Manhattan wooden water towers into one BufferGeometry
function buildBlocksGeometry(blockList, detailed = false, cutAt = -1) {
  const pos = [], nor = [], nyc = [], paint = [], bays = [], kindA = [], idx = [];
  let nv = 0;
  const pOut = [0, 0, 0], nOut = [0, 0, 0];

  const putV = (x, y, z, nx, ny, nz, pr, pg, pb, seed, bw, fh, ww, wh, isRoof, matTile) => {
    nycToEarthRel(x, y, z, basis, pOut);
    nycNormalToEarth(nx, ny, nz, basis, nOut);
    pos.push(pOut[0], pOut[1], pOut[2]);
    nor.push(nOut[0], nOut[1], nOut[2]);
    nyc.push(x, y, z);
    paint.push(pr, pg, pb, seed);
    bays.push(bw, fh, ww, wh);
    kindA.push(isRoof, matTile);
    return nv++;
  };

  let cut = 0;
  const addBox = (cx, cz, hw, hd, y0, y1, rgb, seed, matTile) => {
    const pts = [[cx - hw, cz - hd], [cx + hw, cz - hd], [cx + hw, cz + hd], [cx - hw, cz + hd]];
    const [r, g, b] = rgb;
    for (let i = 0; i < 4; i++) {
      const a = pts[i], c = pts[(i + 1) % 4];
      const dx = c[0] - a[0], dz = c[1] - a[1], l = Math.hypot(dx, dz) || 1;
      const nx = dz / l, nz = -dx / l;
      const v0 = putV(a[0], y0, a[1], nx, 0, nz, r, g, b, seed, 0, 0, 0, 0, 1, matTile);
      const v1 = putV(c[0], y0, c[1], nx, 0, nz, r, g, b, seed, 0, 0, 0, 0, 1, matTile);
      const v2 = putV(c[0], y1, c[1], nx, 0, nz, r, g, b, seed, 0, 0, 0, 0, 1, matTile);
      const v3 = putV(a[0], y1, a[1], nx, 0, nz, r, g, b, seed, 0, 0, 0, 0, 1, matTile);
      idx.push(v0, v2, v1, v0, v3, v2);
    }
    const t0 = putV(pts[0][0], y1, pts[0][1], 0, 1, 0, r * 0.9, g * 0.9, b * 0.9, seed, 0, 0, 0, 0, 1, matTile);
    const t1 = putV(pts[1][0], y1, pts[1][1], 0, 1, 0, r * 0.9, g * 0.9, b * 0.9, seed, 0, 0, 0, 0, 1, matTile);
    const t2 = putV(pts[2][0], y1, pts[2][1], 0, 1, 0, r * 0.9, g * 0.9, b * 0.9, seed, 0, 0, 0, 0, 1, matTile);
    const t3 = putV(pts[3][0], y1, pts[3][1], 0, 1, 0, r * 0.9, g * 0.9, b * 0.9, seed, 0, 0, 0, 0, 1, matTile);
    idx.push(t0, t2, t1, t0, t3, t2);
  };

  for (let bi = 0; bi < blockList.length; bi++) {
    const b = blockList[bi];
    if (bi === cutAt) cut = idx.length;
    const ring = b.ring;
    const n = ring.length >> 1;
    if (n < 3) continue;

    let area = 0, cx = 0, cz = 0, minR = 1e9;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      area += ring[i * 2] * ring[j * 2 + 1] - ring[j * 2] * ring[i * 2 + 1];
      cx += ring[i * 2]; cz += ring[i * 2 + 1];
    }
    cx /= n; cz /= n;
    for (let i = 0; i < n; i++) minR = Math.min(minR, Math.hypot(ring[i * 2] - cx, ring[i * 2 + 1] - cz));
    const flip = area > 0 ? -1 : 1;

    const base = b.base, top = b.top, h = top - base;
    if (h < 0.4) continue;

    const seed = hashSeed(b.id || (bi * 17 + 3));
    const [wr, wg, wb] = b.wallRGB;
    const [rr, rg, rb] = b.roofRGB;
    const [sbw, sww, swh] = STYLE_BAYS[b.style] || [2.3, 0.48, 0.52];
    const isGlass = b.wall === 6 || b.style === 10;
    const bayW = (isGlass ? 1.55 : sbw) * (0.9 + ((seed * 17) % 1) * 0.25);
    const flH = b.floors > 0 ? clamp(h / b.floors, 2.7, 5.5) : 3.4 + ((seed * 31) % 1) * 0.45;
    const winW = isGlass ? 0.90 : sww;
    const winH = isGlass ? 0.86 : swh;
    const matTile = pickMatTile(b.style, b.wall, seed);

    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const x1 = ring[i * 2], z1 = ring[i * 2 + 1];
      const x2 = ring[j * 2], z2 = ring[j * 2 + 1];
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.15) continue;
      const nx = (dz / len) * flip, nz = (-dx / len) * flip;
      const v0 = putV(x1, base, z1, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0, matTile);
      const v1 = putV(x2, base, z2, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0, matTile);
      const v2 = putV(x2, top, z2, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0, matTile);
      const v3 = putV(x1, top, z1, nx, 0, nz, wr, wg, wb, seed, bayW, flH, winW, winH, 0, matTile);
      if (flip > 0) idx.push(v0, v1, v2, v0, v2, v3);
      else idx.push(v0, v2, v1, v0, v3, v2);
    }

    const crown = b.roofH || 0;
    if (crown > 0.6 && (b.roof === 3 || b.roof === 2 || b.roof === 1 || b.roof === 4)) {
      const peakY = top + crown;
      const vc = putV(cx, peakY, cz, 0, 1, 0, rr, rg, rb, seed, 0, 0, 0, 0, 1, matTile);
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const x1 = ring[i * 2], z1 = ring[i * 2 + 1];
        const x2 = ring[j * 2], z2 = ring[j * 2 + 1];
        const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz) || 1;
        const nx = (dz / len) * flip * 0.55, nz = (-dx / len) * flip * 0.55;
        const va = putV(x1, top, z1, nx, 0.83, nz, rr, rg, rb, seed, 0, 0, 0, 0, 1, matTile);
        const vb = putV(x2, top, z2, nx, 0.83, nz, rr, rg, rb, seed, 0, 0, 0, 0, 1, matTile);
        if (flip > 0) idx.push(va, vb, vc);
        else idx.push(va, vc, vb);
      }
    } else {
      const b0 = nv;
      for (let i = 0; i < n; i++) {
        putV(ring[i * 2], top, ring[i * 2 + 1], 0, 1, 0, rr, rg, rb, seed, 0, 0, 0, 0, 1, matTile);
      }
      const tris = earcut(ring);
      for (let k = 0; k < tris.length; k += 3) {
        const a = tris[k], c = tris[k + 1], d = tris[k + 2];
        const cross = (ring[c * 2] - ring[a * 2]) * (ring[d * 2 + 1] - ring[a * 2 + 1])
          - (ring[c * 2 + 1] - ring[a * 2 + 1]) * (ring[d * 2] - ring[a * 2]);
        if (cross < 0) idx.push(b0 + a, b0 + c, b0 + d);
        else idx.push(b0 + a, b0 + d, b0 + c);
      }

      // Authentic Manhattan rooftop mechanical penthouse + classic wooden NYC water tower!
      if (detailed && h > 18 && minR > 4.2) {
        const pw = Math.min(minR * 0.42, h > 60 ? 9.5 : 4.2);
        const ph = h > 60 ? 4.2 + ((seed * 13) % 1) * 3.8 : 2.6 + ((seed * 13) % 1) * 1.4;
        addBox(cx, cz, pw, pw * (0.65 + ((seed * 19) % 1) * 0.35), top, top + ph, isGlass ? [0.42, 0.44, 0.47] : [wr * 0.9, wg * 0.9, wb * 0.9], seed, 15);
        // Classic cedar NYC water tower on pre-war/midrise rooftops!
        if (!isGlass && h < 110 && ((seed * 23) % 1) < 0.42) {
          const wx = cx + (ring[0] - cx) * 0.42, wz = cz + (ring[1] - cz) * 0.42;
          const wood = [0.38, 0.30, 0.23];
          addBox(wx, wz, 0.95, 0.95, top, top + 2.4, [0.22, 0.22, 0.24], seed, 15); // steel stand
          const rW = 1.65, yBot = top + 2.4, yTop = yBot + 3.6, yCap = yTop + 1.3;
          const vc = putV(wx, yCap, wz, 0, 1, 0, 0.30, 0.25, 0.20, seed, 0, 0, 0, 0, 1, 15);
          for (let s = 0; s < 6; s++) {
            const a0 = s * Math.PI / 3, a1 = (s + 1) * Math.PI / 3;
            const xA = wx + Math.cos(a0) * rW, zA = wz + Math.sin(a0) * rW;
            const xB = wx + Math.cos(a1) * rW, zB = wz + Math.sin(a1) * rW;
            const nx = Math.cos(a0 + 0.5), nz = Math.sin(a0 + 0.5);
            const v0 = putV(xA, yBot, zA, nx, 0, nz, wood[0], wood[1], wood[2], seed, 0, 0, 0, 0, 1, 15);
            const v1 = putV(xB, yBot, zB, nx, 0, nz, wood[0], wood[1], wood[2], seed, 0, 0, 0, 0, 1, 15);
            const v2 = putV(xB, yTop, zB, nx, 0, nz, wood[0], wood[1], wood[2], seed, 0, 0, 0, 0, 1, 15);
            const v3 = putV(xA, yTop, zA, nx, 0, nz, wood[0], wood[1], wood[2], seed, 0, 0, 0, 0, 1, 15);
            idx.push(v0, v1, v2, v0, v2, v3, v3, v2, vc);
          }
        }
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
  geo.setAttribute('aKind', new THREE.Float32BufferAttribute(kindA, 2));
  geo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  geo.computeBoundingSphere();
  geo.userData = { mid: midOf(nyc), ...(cutAt >= 0 ? { all: idx.length, cut: [0, cutAt < blockList.length ? cut : idx.length] } : {}) };
  return geo;
}

// ------------------------------------------------------------------ Weak graphics cards: less of everything that is far away
// The same corners, but all those in one cell of so many metres fall together, and the triangles that are left with nothing go. Kept behind the full list in the index, drawRange picks one
function thinned(index, nyc, nor, cell) {
  const seat = new Map(), to = new Uint32Array(nyc.length / 3), out = [];
  for (let i = 0; i < to.length; i++) {
    const k = i * 3, ax = Math.abs(nor[k]), ay = Math.abs(nor[k + 1]), az = Math.abs(nor[k + 2]), side = ay > ax && ay > az ? 0 : ax > az ? 1 : 2;
    const key = ((Math.floor(nyc[k] / cell) + 4096) * 8192 + Math.floor(nyc[k + 2] / cell) + 4096) * 1024 + (Math.floor(nyc[k + 1] / cell) & 255) * 4 + side, at = seat.get(key);
    if (at === undefined) { seat.set(key, i); to[i] = i; } else to[i] = at;
  }
  for (let i = 0; i < index.length; i += 3) { const a = to[index[i]], b = to[index[i + 1]], c = to[index[i + 2]]; if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  return out;
}
const LOD = { lm: 400, far: 2600, tall: 40 };          // metres: landmarks are coarse from here on, of a far chunk only the houses over 40 m stay from here on
function thinOut(camNyc) {
  const go = (m, from) => { const u = m.userData; if (!u.cut) return; const d = Math.hypot(camNyc[0] - u.mid[0], camNyc[1] - u.mid[1], camNyc[2] - u.mid[2]) - u.mid[3]; const far = d > from * (u.far ? 1 : 1.1); if (far !== !!u.far) { u.far = far; m.geometry.setDrawRange(...(far ? u.cut : [0, u.all])); } };
  for (const m of lmGroup?.children || []) go(m, LOD.lm); for (const c of farChunks.values()) go(c.mesh, LOD.far);
}
// Near things first, the ground last and all of it before the Earth's own ground (1), so that the card can leave out what is hidden. Every mesh here sits at the same spot, so the usual sorting by distance knows nothing
function nearFirst(camNyc) {
  const q = (m, from, mid) => { m.renderOrder = from + Math.min(.099, Math.max(0, Math.hypot(camNyc[0] - mid[0], camNyc[2] - mid[2]) - (mid[3] || 0)) / 2e5); };
  for (const rec of packRecords.values()) if (rec.group) for (const m of rec.group.children) q(m, m.userData.ro ??= m.renderOrder - .95, [(rec.px + .5) * PACK_SIZE, 0, (rec.pz + .5) * PACK_SIZE]);
  for (const m of lmGroup?.children || []) if (m.userData.mid) q(m, .6, m.userData.mid); for (const c of farChunks.values()) if (c.mesh.userData.mid) q(c.mesh, .7, c.mesh.userData.mid);
}
function midOf(nyc) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < nyc.length; i++) { const k = i % 3; if (nyc[i] < a[k]) a[k] = nyc[i]; if (nyc[i] > b[k]) b[k] = nyc[i]; } return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.hypot(b[0] - a[0], b[2] - a[2]) / 2]; }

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
  const kindA = new Float32Array(nv * 2);
  const pOut = [0, 0, 0], nOut = [0, 0, 0];

  const pl = f.place, fc = f.facing, pa = f.paint, ba = f.bays;
  const ox = sq.x, oz = sq.z;

  for (let i = 0; i < nv; i++) {
    const k = i * 4;
    const x = ox + pl[k] * 0.1;
    const y = pl[k + 1] * 0.1;
    const z = oz + pl[k + 2] * 0.1;
    nycToEarthRel(x, y, z, basis, pOut);
    pos[i * 3] = pOut[0]; pos[i * 3 + 1] = pOut[1]; pos[i * 3 + 2] = pOut[2];
    nyc[i * 3] = x; nyc[i * 3 + 1] = y; nyc[i * 3 + 2] = z;

    const nx = fc[k] / 127, ny = fc[k + 1] / 127, nz = fc[k + 2] / 127;
    nycNormalToEarth(nx, ny, nz, basis, nOut);
    nor[i * 3] = nOut[0]; nor[i * 3 + 1] = nOut[1]; nor[i * 3 + 2] = nOut[2];
    const isRoof = fc[k + 3] > 60 ? 1 : (Math.abs(ny) > 0.85 ? 1 : 0);

    paint[k] = pa[k] / 255;
    paint[k + 1] = pa[k + 1] / 255;
    paint[k + 2] = pa[k + 2] / 255;
    paint[k + 3] = pa[k + 3] / 255;

    bays[k] = ba[k] / 32;
    bays[k + 1] = ba[k + 1] / 32;
    bays[k + 2] = ba[k + 2] / 255;
    bays[k + 3] = ba[k + 3] / 255;

    // Pick stone/granite/ashlar PBR sheet tile based on brightness & window width
    const isGl = bays[k + 2] > 0.72;
    kindA[i * 2] = isRoof;
    kindA[i * 2 + 1] = isGl ? 9 : (pa[k] > pa[k + 2] + 18 ? 7 : 6);
  }

  const indexArr = ni === f.index.length ? f.index : f.index.subarray(0, ni);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('aNyc', new THREE.BufferAttribute(nyc, 3));
  geo.setAttribute('aPaint', new THREE.BufferAttribute(paint, 4));
  geo.setAttribute('aBays', new THREE.BufferAttribute(bays, 4));
  geo.setAttribute('aKind', new THREE.BufferAttribute(kindA, 2));
  let less = null;
  if (low && ni > 9000) { const T = thinned(indexArr, nyc, nor, 5); if (T.length < ni * 0.8) { less = new Uint32Array(ni + T.length); less.set(indexArr); less.set(T, ni); } }
  geo.setIndex(new THREE.BufferAttribute(less || indexArr, 1));
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, lmMat);
  mesh.userData = { mid: midOf(nyc), ...(less ? { all: ni, cut: [ni, less.length - ni] } : {}) }; if (less) geo.setDrawRange(0, ni);
  mesh.renderOrder = .6;
  still(mesh);
  return mesh;
}

// ------------------------------------------------------------------ Central Park lakes & Photographic Leafy NYC Trees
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
      for (let i = 0; i < pts.length; i += 2) flat.push(pts[i] * 0.1, pts[i + 1] * 0.1);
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

// Photographic leafy NYC tree geometry (star of crossed leaf-spray cards + tapered bark trunk, in km)
function getTreeGeos() {
  if (!_treeTrunkGeo) {
    _treeTrunkGeo = new THREE.CylinderGeometry(0.00018, 0.00032, 0.0038, 6).translate(0, 0.0019, 0);
  }
  if (!_treeLeafGeo) {
    // 5 intersecting tilted photographic leaf-spray cards forming a lush organic NYC tree crown!
    const pos = [], nor = [], uv = [], idx = [];
    let nv = 0;
    const addCard = (cx, cy, cz, w, h, rotY, tiltX, u0, u1, v0, v1) => {
      const m = new THREE.Matrix4()
        .makeTranslation(cx, cy, cz)
        .multiply(new THREE.Matrix4().makeRotationY(rotY))
        .multiply(new THREE.Matrix4().makeRotationX(tiltX));
      const corners = [[-w, -h, 0], [w, -h, 0], [w, h, 0], [-w, h, 0]];
      const uvs = [[u0, v1], [u1, v1], [u1, v0], [u0, v0]];
      const n = new V(0, 0.55, 0.83).normalize().applyMatrix4(new THREE.Matrix4().extractRotation(m));
      const b0 = nv;
      for (let i = 0; i < 4; i++) {
        const p = new V(...corners[i]).applyMatrix4(m);
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        uv.push(uvs[i][0], uvs[i][1]);
        nv++;
      }
      idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    };
    // green__sprays (2048x4096, 4x8 grid): row 6 (v=0.75..0.875, cols 1..3) holds the densest lush green leaf clusters!
    addCard(0, 0.0064, 0, 0.0044, 0.0042, 0.0, 0.14, 0.25, 0.50, 0.75, 0.875);
    addCard(0, 0.0064, 0, 0.0044, 0.0042, 1.05, -0.14, 0.50, 0.75, 0.75, 0.875);
    addCard(0, 0.0064, 0, 0.0044, 0.0042, 2.10, 0.16, 0.75, 1.00, 0.75, 0.875);
    addCard(0.0005, 0.0076, 0.0004, 0.0041, 0.0038, 0.52, 0.58, 0.25, 0.50, 0.75, 0.875);
    addCard(-0.0005, 0.0052, -0.0004, 0.0042, 0.0036, 1.57, -0.52, 0.50, 0.75, 0.75, 0.875);
    addCard(0.0003, 0.0084, -0.0002, 0.0034, 0.0032, 2.62, 0.85, 0.75, 1.00, 0.75, 0.875);

    _treeLeafGeo = new THREE.BufferGeometry();
    _treeLeafGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    _treeLeafGeo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    _treeLeafGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    _treeLeafGeo.setIndex(idx);
    _treeLeafGeo.computeBoundingSphere();
  }
  return [_treeLeafGeo, _treeTrunkGeo];
}

function buildCanopyTrees(canopy) {
  if (!canopy || !canopy.count) return;
  const maxTrees = low ? 2500 : 18000;
  const stride = Math.max(1, Math.ceil(canopy.count / maxTrees));
  const n = Math.ceil(canopy.count / stride);
  const [leafGeo, trunkGeo] = getTreeGeos();
  const leaves = new THREE.InstancedMesh(leafGeo, treeLeafMat, n);
  const trunks = new THREE.InstancedMesh(trunkGeo, treeTrunkMat, n);
  leaves.frustumCulled = trunks.frustumCulled = false;
  leaves.renderOrder = .86;
  trunks.renderOrder = .84;

  const m4 = new THREE.Matrix4(), qBase = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const Y = new V(0, 1, 0), upV = new V(basis.up[0], basis.up[1], basis.up[2]);
  qBase.setFromUnitVectors(Y, upV);
  const pOut = [0, 0, 0], posV = new V(), scV = new V(), col = new THREE.Color();
  let c = 0;
  for (let i = 0; i < canopy.count; i += stride) {
    const x = canopy.x[i], z = canopy.z[i];
    if (coastIndex && !coastIndex.isLand(x, z)) continue;
    const y = (sampleRelief ? sampleRelief(x, z) : 0) + 0.15;
    const s = clamp(canopy.scale[i] * 1.15, 0.65, 2.25);
    nycToEarthRel(x, y, z, basis, pOut);
    posV.set(pOut[0], pOut[1], pOut[2]);
    qYaw.setFromAxisAngle(upV, canopy.yaw[i]).multiply(qBase);
    scV.set(s, s, s);
    m4.compose(posV, qYaw, scV);
    leaves.setMatrixAt(c, m4);
    trunks.setMatrixAt(c, m4);
    // Natural NYC summer oak/maple/plane green tint variations
    const k = ((canopy.kind[i] * 37 + i * 13) % 100) / 100;
    col.setRGB(0.68 + k * 0.24, 0.80 + k * 0.22, 0.56 + k * 0.18);
    leaves.setColorAt(c, col);
    c++;
  }
  leaves.count = trunks.count = c;
  leaves.instanceMatrix.needsUpdate = trunks.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  still(leaves); still(trunks);
  treeGroup.add(trunks, leaves);
}

// ------------------------------------------------------------------ Street-level Pack streaming (world__p<px>_<pz>)
// [linearRGB, texKind] calibrated for BikeNYC's 0.50-linear neutral PBR detail sheets (vCol * (tex * 2.0)):
// texKind: 0=asphalt, 1=pavement, 2=grass, 3=pavers, 4=timber pier, 5=gravel, 6=painted lane
const AREA_STYLE = {
  0: [[0.090, 0.096, 0.108], 0],  // Roadway (rich dark NYC charcoal asphalt — crosswalks & yellow lines POP!)
  1: [[0.340, 0.330, 0.305], 1],  // Pavement (warm sunlit NYC concrete sidewalk)
  2: [[0.270, 0.265, 0.250], 1],  // Median
  3: [[0.310, 0.302, 0.285], 1],  // Refuge
  4: [[0.400, 0.375, 0.335], 3],  // Plaza (granite pavers)
  5: [[0.095, 0.245, 0.062], 2],  // Park (lush deep Madison Sq / Central Park green!)
  6: [[0.115, 0.285, 0.072], 2],  // Lawn (sunlit park meadow grass)
  7: [[0.330, 0.305, 0.265], 5],  // Path (park gravel/asphalt walkway)
  8: [[0.025, 0.095, 0.145], 0],  // Water
  9: [[0.130, 0.132, 0.142], 0],  // Parking
  10: [[0.105, 0.265, 0.075], 2], // Pitch
  11: [[0.270, 0.230, 0.185], 4], // Pier (deck timber)
  12: [[0.065, 0.290, 0.125], 6], // BikeLane (authentic NYC DOT green)
  13: [[0.115, 0.205, 0.065], 2], // Bed (planter / tree pit)
  14: [[0.155, 0.235, 0.110], 2], // Yard
  15: [[0.140, 0.130, 0.125], 5], // Rail
  16: [[0.220, 0.260, 0.185], 3], // Playground
  17: [[0.410, 0.090, 0.080], 6], // BusLane (authentic NYC MTA Bus Lane red)
};

function samplePackTerrain(terrains, px, pz, x, z) {
  const tx = Math.floor(x / 128) - px * 8;
  const tz = Math.floor(z / 128) - pz * 8;
  if (tx < 0 || tx > 7 || tz < 0 || tz > 7) return sampleRelief ? sampleRelief(x, z) : 0;
  const tileIdx = tz * 8 + tx;
  const base = tileIdx * 289;
  const lx = (x - (px * 8 + tx) * 128) / 8;
  const lz = (z - (pz * 8 + tz) * 128) / 8;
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
  const pOut = [0, 0, 0], nOut = [0, 0, 0];
  nycNormalToEarth(0, 1, 0, basis, nOut);

  // 1. High-res textured areas (asphalt streets, concrete sidewalks, Central Park lawns, plazas, piers)
  const ar = decoded.t.areas, arRings = decoded.t.areaRings, arPts = decoded.t.areaPoints;
  if (ar && ar.rows > 0) {
    const pos = [], nor = [], nyc = [], col = [], texA = [], idx = [];
    let nv = 0;
    for (let i = 0; i < ar.rows; i++) {
      const kind = ar.kind[i];
      const [c, texKind] = AREA_STYLE[kind] || AREA_STYLE[1];
      const r0 = ar.ring[i], r1 = ar.ring[i + 1];
      if (r1 <= r0) continue;
      const flat = [], holes = [];
      for (let ri = r0; ri < r1; ri++) {
        if (ri > r0) holes.push(flat.length >> 1);
        const p0 = arRings.point[ri], p1 = arRings.point[ri + 1];
        for (let pi = p0; pi < p1; pi++) flat.push(arPts.xz[pi * 2] * 0.01, arPts.xz[pi * 2 + 1] * 0.01);
      }
      if (flat.length < 6) continue;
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
        texA.push(texKind);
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
      geo.setAttribute('aTex', new THREE.Float32BufferAttribute(texA, 1));
      geo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, areaMat);
      mesh.renderOrder = 1.5;
      still(mesh);
      grp.add(mesh);
    }
  }

  // 2. Crisp NYC road markings from pack.lines (double-yellow centerlines, lane dashes, stop bars, zebra crosswalks!)
  const ln = decoded.t.lines, lnPts = decoded.t.linePoints;
  if (ln && ln.rows > 0) {
    const pos = [], nyc = [], col = [], mark = [], idx = [];
    let nv = 0;
    const emitStrip = (x1, z1, x2, z2, y1, y2, halfW, rgb, dist0, dist1, kind) => {
      const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz);
      if (l < 0.08) return;
      const sx = (-dz / l) * halfW, sz = (dx / l) * halfW;
      const pts = [
        [x1 - sx, y1, z1 - sz, dist0],
        [x1 + sx, y1, z1 + sz, dist0],
        [x2 + sx, y2, z2 + sz, dist1],
        [x2 - sx, y2, z2 - sz, dist1],
      ];
      const b0 = nv;
      for (const [qx, qy, qz, qd] of pts) {
        nycToEarthRel(qx, qy, qz, basis, pOut);
        pos.push(pOut[0], pOut[1], pOut[2]);
        nyc.push(qx, qy, qz);
        col.push(rgb[0], rgb[1], rgb[2]);
        mark.push(qd, kind);
        nv++;
      }
      idx.push(b0, b0 + 1, b0 + 2, b0, b0 + 2, b0 + 3);
    };

    for (let i = 0; i < ln.rows; i++) {
      const kind = ln.kind[i];
      if (kind !== 1 && kind !== 2 && kind !== 4 && kind !== 5) continue;
      const p0 = ln.point[i], p1 = ln.point[i + 1];
      if (p1 - p0 < 2) continue;
      const wM = Math.max(0.12, (ln.width[i] || 15) * 0.01);
      const isYellow = kind === 1;
      const rgb = isYellow ? [0.92, 0.68, 0.08] : [0.88, 0.87, 0.83];
      const hw = kind === 5 ? Math.max(1.35, wM * 0.5) : kind === 4 ? 0.24 : 0.085;
      let acc = 0;
      for (let pi = p0; pi < p1 - 1; pi++) {
        const x1 = lnPts.xz[pi * 2] * 0.01, z1 = lnPts.xz[pi * 2 + 1] * 0.01;
        const x2 = lnPts.xz[(pi + 1) * 2] * 0.01, z2 = lnPts.xz[(pi + 1) * 2 + 1] * 0.01;
        const seg = Math.hypot(x2 - x1, z2 - z1);
        const y1 = samplePackTerrain(terrains, px, pz, x1, z1) + 0.43;
        const y2 = samplePackTerrain(terrains, px, pz, x2, z2) + 0.43;
        if (isYellow) {
          // Double yellow line!
          const nx = -(z2 - z1) / (seg || 1) * 0.14, nz = (x2 - x1) / (seg || 1) * 0.14;
          emitStrip(x1 + nx, z1 + nz, x2 + nx, z2 + nz, y1, y2, 0.065, rgb, acc, acc + seg, kind);
          emitStrip(x1 - nx, z1 - nz, x2 - nx, z2 - nz, y1, y2, 0.065, rgb, acc, acc + seg, kind);
        } else {
          emitStrip(x1, z1, x2, z2, y1, y2, hw, rgb, acc, acc + seg, kind);
        }
        acc += seg;
      }
    }
    if (idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('aNyc', new THREE.Float32BufferAttribute(nyc, 3));
      geo.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      geo.setAttribute('aMark', new THREE.Float32BufferAttribute(mark, 2));
      geo.setIndex(idx.length > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, lineMat);
      mesh.renderOrder = 1.505;
      still(mesh);
      grp.add(mesh);
    }
  }

  // 3. Detailed pack buildings (with rooftop mechanical penthouses + iconic Manhattan water towers!)
  const bl = decoded.t.buildings, rings = decoded.t.rings, rPts = decoded.t.ringPoints;
  const visBlocks = [];
  if (bl && bl.rows > 0) {
    collider.removeTile(`far:${px},${pz}`);
    for (let i = 0; i < bl.rows; i++) {
      if (bl.flags[i] & 2) continue;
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
    const geo = buildBlocksGeometry(visBlocks, true);
    if (geo) {
      const mesh = new THREE.Mesh(geo, bldgMat);
      mesh.renderOrder = 1.35;
      still(mesh);
      grp.add(mesh);
    }
  }

  // 4. NYC Street Props from pack.points (streetlamps, traffic signals, classic NYC fire hydrants!)
  const pt = decoded.t.points;
  if (pt && pt.rows > 0) {
    const mPos = [], mNor = [], mCol = [], mIdx = [];
    const gPos = [], gCol = [], gIdx = [];
    let mNv = 0, gNv = 0;
    const addPropBox = (x, y, z, hw, hh, hd, rgb, glow = false) => {
      const targetPos = glow ? gPos : mPos, targetCol = glow ? gCol : mCol, targetIdx = glow ? gIdx : mIdx;
      const b0 = glow ? gNv : mNv;
      const pts = [
        [x - hw, y, z - hd], [x + hw, y, z - hd], [x + hw, y, z + hd], [x - hw, y, z + hd],
        [x - hw, y + hh, z - hd], [x + hw, y + hh, z - hd], [x + hw, y + hh, z + hd], [x - hw, y + hh, z + hd],
      ];
      for (const [qx, qy, qz] of pts) {
        nycToEarthRel(qx, qy, qz, basis, pOut);
        targetPos.push(pOut[0], pOut[1], pOut[2]);
        if (!glow) mNor.push(nOut[0], nOut[1], nOut[2]);
        targetCol.push(rgb[0], rgb[1], rgb[2]);
      }
      if (glow) gNv += 8; else mNv += 8;
      const faces = [
        [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7],
      ];
      for (const [a, b, c, d] of faces) targetIdx.push(b0 + a, b0 + b, b0 + c, b0 + a, b0 + c, b0 + d);
    };

    const stride = low ? 2 : 1;
    const streetTrees = [];
    for (let i = 0; i < pt.rows; i += stride) {
      const k = pt.kind[i];
      if (k === 0) {
        const x = pt.xz[i * 2] * 0.01, z = pt.xz[i * 2 + 1] * 0.01;
        const y = samplePackTerrain(terrains, px, pz, x, z) + 0.45;
        streetTrees.push([x, y, z, (pt.yaw[i] || 0) * (Math.PI * 2 / 65536), i]);
        continue;
      }
      if (k !== 1 && k !== 2 && k !== 7) continue;
      const x = pt.xz[i * 2] * 0.01, z = pt.xz[i * 2 + 1] * 0.01;
      const y = samplePackTerrain(terrains, px, pz, x, z) + 0.48;
      const yaw = (pt.yaw[i] || 0) * (Math.PI * 2 / 65536);
      if (k === 1) {
        // Classic NYC cobra-head streetlight pole
        addPropBox(x, y, z, 0.11, 7.2, 0.11, [0.16, 0.18, 0.20]);
        addPropBox(x + Math.cos(yaw) * 0.9, y + 7.1, z + Math.sin(yaw) * 0.9, 0.42, 0.16, 0.20, [0.22, 0.24, 0.26]);
        addPropBox(x + Math.cos(yaw) * 1.15, y + 6.95, z + Math.sin(yaw) * 1.15, 0.22, 0.12, 0.16, [1.0, 0.90, 0.65], true);
      } else if (k === 2) {
        // NYC yellow traffic light mast + green/red signal box
        addPropBox(x, y, z, 0.13, 5.6, 0.13, [0.14, 0.16, 0.18]);
        const hx = x + Math.cos(yaw) * 1.3, hz = z + Math.sin(yaw) * 1.3;
        addPropBox(hx, y + 4.9, hz, 0.22, 0.85, 0.22, [0.85, 0.62, 0.08]); // NYC yellow traffic signal housing!
        addPropBox(hx, y + 5.05, hz, 0.12, 0.22, 0.25, (i & 1) ? [0.15, 1.0, 0.35] : [1.0, 0.18, 0.12], true);
      } else if (k === 7) {
        // Classic NYC black & silver fire hydrant
        addPropBox(x, y, z, 0.18, 0.78, 0.18, [0.12, 0.13, 0.14]);
        addPropBox(x, y + 0.78, z, 0.21, 0.14, 0.21, [0.76, 0.78, 0.80]);
      }
    }
    if (mIdx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(mNor, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(mCol, 3));
      geo.setIndex(mIdx.length > 65535 ? new THREE.Uint32BufferAttribute(mIdx, 1) : new THREE.Uint16BufferAttribute(mIdx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, propMetalMat);
      mesh.renderOrder = 1.42;
      still(mesh);
      grp.add(mesh);
    }
    if (gIdx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(gPos, 3));
      geo.setAttribute('color', new THREE.Float32BufferAttribute(gCol, 3));
      geo.setIndex(gIdx.length > 65535 ? new THREE.Uint32BufferAttribute(gIdx, 1) : new THREE.Uint16BufferAttribute(gIdx, 1));
      geo.computeBoundingSphere();
      const mesh = new THREE.Mesh(geo, propGlowMat);
      mesh.renderOrder = 1.43;
      still(mesh);
      grp.add(mesh);
    }
    // Real Manhattan sidewalk trees from pack.points (kind === 0) using photographic BikeNYC foliage!
    if (streetTrees.length) {
      const [leafGeo, trunkGeo] = getTreeGeos();
      const maxSt = low ? 320 : 950;
      const stStep = Math.max(1, Math.ceil(streetTrees.length / maxSt));
      const cnt = Math.ceil(streetTrees.length / stStep);
      const stLeaves = new THREE.InstancedMesh(leafGeo, treeLeafMat, cnt);
      const stTrunks = new THREE.InstancedMesh(trunkGeo, treeTrunkMat, cnt);
      stLeaves.frustumCulled = stTrunks.frustumCulled = false;
      stLeaves.renderOrder = 1.47;
      stTrunks.renderOrder = 1.45;
      const m4 = new THREE.Matrix4(), qBase = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
      const Y = new V(0, 1, 0), upV = new V(basis.up[0], basis.up[1], basis.up[2]);
      qBase.setFromUnitVectors(Y, upV);
      const posV = new V(), scV = new V(), col = new THREE.Color();
      let c = 0;
      for (let ti = 0; ti < streetTrees.length; ti += stStep) {
        const [tx, ty, tz, tyaw, idx0] = streetTrees[ti];
        const k = ((idx0 * 37 + px * 17 + pz * 31) & 255) / 255;
        const s = 0.72 + k * 0.58;
        nycToEarthRel(tx, ty, tz, basis, pOut);
        posV.set(pOut[0], pOut[1], pOut[2]);
        qYaw.setFromAxisAngle(upV, tyaw).multiply(qBase);
        scV.set(s, s, s);
        m4.compose(posV, qYaw, scV);
        stLeaves.setMatrixAt(c, m4);
        stTrunks.setMatrixAt(c, m4);
        col.setRGB(0.68 + k * 0.22, 0.84 + k * 0.22, 0.54 + k * 0.16);
        stLeaves.setColorAt(c, col);
        c++;
      }
      stLeaves.count = stTrunks.count = c;
      stLeaves.instanceMatrix.needsUpdate = stTrunks.instanceMatrix.needsUpdate = true;
      if (stLeaves.instanceColor) stLeaves.instanceColor.needsUpdate = true;
      still(stLeaves); still(stTrunks);
      grp.add(stTrunks, stLeaves);
    }
  }

  return { group: grp, terrains, tileKey };
}

function disposeGroup(g) {
  if (!g) return;
  g.traverse(o => { if (o.isMesh && o.geometry) o.geometry.dispose(); });
  g.removeFromParent();
}

// ------------------------------------------------------------------ Core NYC Loading Pipeline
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

    // Dynamic BF6 explosion flash light
    if (!blastLight) {
      blastLight = new THREE.PointLight(0xff8828, 0, 260, 1.3);
      M.world?.scene?.add(blastLight);
    }

    // 1. Load world__city first (relief + coastline)
    const cityBytes = await fetchGunzip(`nyc/files/${assets.city}`);
    cityData = decodeWorldFile(cityBytes, SCHEMA_CITY);
    sampleRelief = buildReliefSampler(cityData.t);
    coastIndex = buildCoastIndex(cityData.t);
    buildLandMask(null);
    buildGroundAndRiverMeshes();
    loadState = 2;

    // 2. Load BikeNYC's real PBR material sheets, 32 interior rooms, photographic foliage & Times Square billboards!
    loadPBRSheets().catch(e => console.warn('NYC PBR sheets:', e));

    // 3. Load aerial ground photography + hue crate
    loadAerialPhotos().catch(e => console.warn('NYC aerial photos:', e));

    // 4. Load hand-crafted landmarks (Empire State, One WTC, Flatiron, Chrysler, Bridges)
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

    // 5. Load Manhattan far buildings & surrounding boroughs
    loadFarBuildings().catch(e => console.warn('NYC far:', e));
    loadShoreBuildings().catch(e => console.warn('NYC shore:', e));

    // 6. Load Central Park lakes & photographic canopy trees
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

async function loadPBRSheets() {
  if (!assets.solid0 || !sharedU) return;
  const [s0, s1, s4, s5, r0] = await Promise.all([
    fetchTex(`nyc/files/${assets.solid0}`, false),
    fetchTex(`nyc/files/${assets.solid1}`, false),
    fetchTex(`nyc/files/${assets.solid4}`, false),
    fetchTex(`nyc/files/${assets.solid5}`, false),
    fetchTex(`nyc/files/${assets.rooms0}`, false),
  ]);
  sharedU.uSolid0.value = s0;
  sharedU.uSolid1.value = s1;
  sharedU.uSolid4.value = s4;
  sharedU.uSolid5.value = s5;
  sharedU.uRooms0.value = r0;
  sharedU.uSheetsReady.value = 1;

  // Photographic tree leaf spray texture!
  if (assets.treeSprays && sharedU) {
    fetchTex(`nyc/files/${assets.treeSprays}`, false).then(t => {
      sharedU.uTreeSprays.value = t;
      sharedU.uTreesReady.value = 1;
    }).catch(() => { });
  }
  // Times Square glowing billboards (12-row 1024x1024 typography strip + 1024x1024 billboard art)!
  if (assets.tsWords && assets.tsPics) {
    Promise.all([
      fetchTex(`nyc/files/${assets.tsWords}`, false),
      fetchTex(`nyc/files/${assets.tsPics}`, false),
    ]).then(([tw, tp]) => {
      sharedU.uTsWords.value = tw;
      sharedU.uTsPics.value = tp;
      sharedU.uTsReady.value = 1;
    }).catch(() => { });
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
    const bl = dec.t.blocks, pts = dec.t.blockPoints.xz;
    for (let i = 0; i < bl.rows; i++) {
      const p0 = bl.point[i], p1 = bl.point[i + 1];
      const n = p1 - p0;
      if (n < 3) continue;
      const ring = new Float32Array(n * 2);
      let cx = 0, cz = 0;
      for (let k = 0; k < n; k++) {
        const px = pts[(p0 + k) * 2] * 0.01, pz = pts[(p0 + k) * 2 + 1] * 0.01;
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
        id, ring,
        base: rawBase < streetY + 2.5 ? Math.min(rawBase, streetY) - 2.5 : rawBase,
        top: bl.top[i] * 0.01,
        roofH: bl.roofH[i] * 0.01,
        roof: bl.roof[i], wall: bl.wall[i], style: bl.style[i], floors: bl.floors[i],
        wallRGB: tuneWallRGB(bl.wallRGB[i * 3], bl.wallRGB[i * 3 + 1], bl.wallRGB[i * 3 + 2]),
        roofRGB: tuneRoofRGB(bl.roofRGB[i * 3], bl.roofRGB[i * 3 + 1], bl.roofRGB[i * 3 + 2]),
      };
      let arr = byChunk.get(ck);
      if (!arr) { arr = []; byChunk.set(ck, arr); }
      arr.push(rec);
    }
  }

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
      let at = -1; if (low) { visList.sort((a, b) => b.top - b.base - a.top + a.base); at = visList.findIndex(b => b.top - b.base < LOD.tall); if (at < 0) at = visList.length; }
      const geo = buildBlocksGeometry(visList, false, at);
      if (geo) {
        const mesh = new THREE.Mesh(geo, bldgMat);
        mesh.userData = geo.userData;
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
        const rings = [];
        for (let ri = r0; ri < r1; ri++) {
          const p0 = lr.point[ri], p1 = lr.point[ri + 1];
          const n = p1 - p0;
          if (n < 3) continue;
          const xy = new Float32Array(n * 2);
          for (let k = 0; k < n; k++) {
            xy[k * 2] = lp.xz[(p0 + k) * 2] * 0.01;
            xy[k * 2 + 1] = lp.xz[(p0 + k) * 2 + 1] * 0.01;
          }
          rings.push(xy);
        }
        if (rings.length) {
          extraLandPolys.push(rings);
          if (rings.length === 1) coastIndex?.addLandRing(rings[0]);
        }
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
        id: bl.id[i], ring,
        base: Math.min(base, 0) - 2,
        top: bl.top[i] * 0.01,
        roofH: bl.roofH[i] * 0.01,
        roof: bl.roof[i], wall: bl.wall[i], style: bl.style[i], floors: bl.floors[i],
        wallRGB: tuneWallRGB(bl.wallRGB[i * 3], bl.wallRGB[i * 3 + 1], bl.wallRGB[i * 3 + 2]),
        roofRGB: tuneRoofRGB(bl.roofRGB[i * 3], bl.roofRGB[i * 3 + 1], bl.roofRGB[i * 3 + 2]),
      });
    }
    buildQueue.push(() => {
      if (!farGroup) return;
      for (const rec of list) collider.addBlock(rec, `shore:${file}`);
      const show = low ? list.filter(b => b.top - b.base > 14) : list;          // across the water: a house of three floors is a dot
      const geo = buildBlocksGeometry(show, false);
      if (geo) {
        const mesh = new THREE.Mesh(geo, bldgMat);
        mesh.renderOrder = .82;
        still(mesh);
        farGroup.add(mesh);
      }
    });
  }
  if (extraLandPolys.length) buildQueue.push(() => buildLandMask(extraLandPolys));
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
            const fc = farChunks.get(ck);
            if (fc) fc.mesh.visible = false;
          });
        })
        .catch(() => { if (packRecords.get(ck) === rec) packRecords.delete(ck); })
        .finally(() => { packBusy--; });
    } else {
      rec.seen = now;
    }
  }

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

// ------------------------------------------------------------------ Per-frame uniform sync & streaming
function syncShaderUniforms(camFixed) {
  if (!sharedU || !basis) return;
  const camNyc = earthToNyc(camFixed.x, camFixed.y, camFixed.z, basis, [0, 0, 0]);
  const nowSec = S.time || 0;
  if (low) thinOut(camNyc); nearFirst(camNyc);

  if (holeDirty || collider.holes.length > 0) {
    holeDirty = false;
    const sorted = collider.holes.length <= MAX_HOLES
      ? collider.holes
      : [...collider.holes].sort((a, b) =>
        ((a.x - camNyc[0]) ** 2 + (a.z - camNyc[2]) ** 2) - ((b.x - camNyc[0]) ** 2 + (b.z - camNyc[2]) ** 2)
      );
    const n = Math.min(MAX_HOLES, sorted.length);
    for (let i = 0; i < n; i++) {
      const h = sorted[i];
      sharedU.uHoles.value[i].set(h.x, h.y, h.z, h.r);
      // Fresh blast cavities glow molten orange for 4.5s before cooling to charred rubble
      const age = h.t0 !== undefined ? Math.max(0, nowSec - h.t0) : 99;
      sharedU.uHoleHeat.value[i] = Math.max(0, 1 - age / 4.5);
    }
    sharedU.uHoleN.value = n;
  }

  const cn = Math.min(MAX_COLLAPSE, activeCollapsed.length);
  for (let i = 0; i < cn; i++) {
    const c = activeCollapsed[i];
    sharedU.uCollapse.value[i].set(c.cx, c.cz, Math.max(c.rx, c.rz) + 3.5, c.sink);
    sharedU.uCollapseY.value[i] = c.rubbleY;
  }
  sharedU.uCollapseN.value = cn;

  const F = planet?.dig;
  const key = F?.list.length ? `${F.list.length}:${F.list[F.list.length - 1].x.toFixed(4)}` : '';
  if (key !== digKey) {
    digKey = key;
    const digs = [];
    if (F?.list.length) {
      for (const c of F.list) {
        const cn2 = earthToNyc(c.x, c.y, c.z, basis, [0, 0, 0]);
        if (Math.abs(cn2[0]) < 14000 && Math.abs(cn2[2]) < 20000 && cn2[1] - c.r * 1000 < 120 && cn2[1] > -120 - c.r * 1000) {
          const d2 = (cn2[0] - camNyc[0]) ** 2 + (cn2[2] - camNyc[2]) ** 2;
          digs.push([d2, cn2[0], cn2[1], cn2[2], c.r * 1000 * 1.05]);
        }
      }
      digs.sort((a, b) => a[0] - b[0]);
    }
    const dn = Math.min(MAX_DIGS, digs.length);
    for (let i = 0; i < dn; i++) sharedU.uDig.value[i].set(digs[i][1], digs[i][2], digs[i][3], digs[i][4]);
    sharedU.uDigN.value = dn;
  }
}

export function stream(P, camFixed, altKm, now) {
  planet = P;
  const lat = latOf(camFixed), lon = lonOf(camFixed);
  const nearNYC = altKm < 38 && inBox(lat, lon, NYC_BOUNDS.outer);

  if (nearNYC) {
    lastActive = true;
    if (loadState === 0) startLoading();
    if (root) root.visible = true;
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

// ------------------------------------------------------------------ Battlefield 6 Skyscraper Explosion, Collapse & Pyroclastic Dust Engine
function makeRubbleMesh(rec) {
  const { cx, cz, rx, rz, baseY, rubbleY } = rec;
  const h = Math.max(3.5, rubbleY - baseY);
  const nx = 7, nz = 7;
  const pos = [], nor = [], idx = [];
  const pOut = [0, 0, 0], nOut = [0, 0, 0];
  nycNormalToEarth(0, 1, 0, basis, nOut);
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const u = i / nx * 2 - 1, v = j / nz * 2 - 1;
      const dome = Math.max(0, 1 - (u * u + v * v) * 0.68);
      const jag = (Math.sin(i * 12.9 + j * 78.2 + rec.id) * 0.5 + 0.5) * 2.4;
      const x = cx + u * (rx + 2.5);
      const z = cz + v * (rz + 2.5);
      const y = baseY + dome * (h + jag) + 0.25;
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
  mesh.renderOrder = .58;
  still(mesh);
  return mesh;
}

// Massive Battlefield 6 volumetric fireball + shrapnel + towering pyroclastic concrete dust storm!
// (Pure volumetric fire/smoke/dust clouds + steel/concrete/glass debris — zero low-poly shell meshes!)
function triggerBF6Explosion(atKm, rM, intense = false) {
  const up = atKm.clone().normalize();
  const me = S.mode === 'WALK' ? S.man.pos : S.pos;
  const far = atKm.distanceTo(me) * 1000;
  const att = 1 / (1 + far / 180);

  // 1. Dynamic orange explosion flash light
  if (blastLight) {
    M.toW(t4.copy(atKm).sub(M.camF), blastLight.position).multiplyScalar(1000);
    blastLight.intensity = intense ? 115 : 65;
    blastLightLife = intense ? 0.90 : 0.50;
  }

  // 2. Dense incandescent BF6 fireball core (white-hot -> blazing orange -> deep crimson fire plumes)
  const fireN = low ? (intense ? 34 : 18) : (intense ? 82 : 38);
  for (let i = 0; i < fireN; i++) {
    const dir = t2.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
    const tier = i / fireN;
    const isCore = tier < 0.25;
    const isSpark = tier > 0.78;
    const sp = isSpark ? (0.028 + R() * (rM * 0.0042)) : (isCore ? 0.008 : 0.016) + R() * (rM * 0.0020);
    const col = isCore ? [4.2, 2.8, 1.1] : isSpark ? [4.5, 1.9, 0.35] : [2.8, 0.78, 0.12];
    const sz = isSpark ? (0.45 + R() * 0.75) : (isCore ? 4.2 : 6.2) + R() * (rM * 0.65);
    const life = isSpark ? (0.8 + R() * 1.1) : (isCore ? 0.55 : 1.15) + R() * 0.75;
    M.emit(
      t3.copy(atKm).addScaledVector(dir, R() * rM * (isCore ? 0.00035 : 0.00075)),
      dir.clone().multiplyScalar(sp).addScaledVector(up, isSpark ? 0.010 + R() * 0.022 : 0.004 + R() * 0.012),
      sz, life, col, isSpark ? 1.35 : 1.1
    );
  }

  // 3. Battlefield 6 Pyroclastic Concrete Dust Storm — massive billowing sunlit grey-tan dust & dark blast smoke!
  const dustN = low ? (intense ? 36 : 18) : (intense ? 92 : 42);
  for (let i = 0; i < dustN; i++) {
    const rad = Math.sqrt(R()) * rM * 0.0014;
    const dir = t2.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize();
    // Giant slow-rolling concrete dust billows surging outward down the Manhattan street canyon!
    RU.cloud(
      t3.copy(atKm).addScaledVector(dir, rad),
      dir.clone().multiplyScalar(0.005 + R() * 0.017).addScaledVector(up, 0.002 + R() * 0.009),
      (intense ? 7.5 : 4.2) + R() * (intense ? 15.0 : 8.5),
      (intense ? 6.0 : 3.5) + R() * (intense ? 8.0 : 4.5),
      0.92
    );
    // Layered dark charred blast smoke & warm sunlit pulverized limestone dust inside the plume!
    if (i % 2 === 0) {
      const dark = i % 4 === 0;
      const shade = dark ? (0.14 + R() * 0.10) : (0.56 + R() * 0.16);
      const warm = dark ? 0.01 : 0.045;
      M.emit(
        t3.copy(atKm).addScaledVector(dir, rad * 0.85),
        dir.clone().multiplyScalar(0.006 + R() * 0.013).addScaledVector(up, 0.005 + R() * 0.014),
        (intense ? 6.5 : 3.6) + R() * 9.0,
        4.2 + R() * 5.2,
        [shade + warm, shade, shade - warm],
        dark ? 0.90 : 0.82
      );
    }
  }

  // 4. Concrete slabs, steel beams & glittering skyscraper glass curtain shrapnel!
  DB.burst(atKm, null, {
    n: low ? (intense ? 26 : 14) : (intense ? 64 : 32),
    size: 0.35 + rM * 0.09,
    speed: 11 + rM * 2.5,
    mix: [7, 7, 7, 1, 8, 8],
    glow: intense ? 0.38 : 0,
  });
  DB.burst(atKm, null, {
    n: low ? 12 : (intense ? 38 : 18),
    size: 0.28 + R() * 0.38,
    speed: 15 + rM * 2.2,
    mix: [8], // glittering glass shards!
    glow: 0,
  });

  // 5. Visceral BF6 audio + strong camera shake
  snd.at(['wall1', 'wall2'], atKm, { v: 1.0, ref: 90, vary: 0.22 });
  snd.at(['glass1', 'glass2', 'glass3'], atKm, { v: 0.85, ref: 75, vary: 0.3, gap: 0.04 });
  snd.play('boom_deep2', Math.min(1.0, (intense ? 1.0 : 0.75) * att + 0.08), intense ? 0.54 : 0.70);
  snd.play(R() < 0.5 ? 'bd_explode1' : 'bd_explode2', Math.min(0.95, 0.88 * att + 0.06), 0.76 + R() * 0.22);
  snd.play('crumble', Math.min(0.95, 0.88 * att + 0.06), 0.56 + R() * 0.2);
  S.shake = Math.max(S.shake, (intense ? 4.4 : 2.2) * att);
}

export function update(dt = 0.016) {
  if (!basis) return;

  // Dynamic explosion flash decay
  if (blastLight && blastLightLife > 0) {
    blastLightLife = Math.max(0, blastLightLife - dt);
    blastLight.intensity = blastLightLife * 135;
  }

  // Process staggered BF6 secondary floor-by-floor internal skyscraper detonations!
  if (blastQueue.length) {
    const next = [];
    for (const ev of blastQueue) {
      ev.delay -= dt;
      if (ev.delay <= 0) triggerBF6Explosion(ev.at, ev.rM, ev.intense);
      else next.push(ev);
    }
    blastQueue = next;
  }

  // Animate collapsing skyscrapers sinking floor-by-floor with towering pyroclastic dust billows!
  if (!activeCollapsed.length) return;
  for (const c of activeCollapsed) {
    const maxSink = Math.max(5, c.topY - c.rubbleY + 4);
    if (c.sink < maxSink) {
      c.vel = (c.vel || 2.5) + 22 * dt;
      c.sink = Math.min(maxSink, c.sink + c.vel * dt);
      c.q = (c.q || 0) + dt * (low ? 22 : 58);
      while (c.q >= 1) {
        c.q--;
        const ang = R() * Math.PI * 2;
        const px = c.cx + Math.cos(ang) * (c.rx * (0.7 + R() * 0.45));
        const pz = c.cz + Math.sin(ang) * (c.rz * (0.7 + R() * 0.45));
        const curTop = Math.max(c.rubbleY + 2, c.topY - c.sink);
        const py = c.rubbleY + R() * Math.max(4, curTop - c.rubbleY);
        const e = nycToEarth(px, py, pz, basis, [0, 0, 0]);
        t1.set(e[0], e[1], e[2]);
        const outDir = nycNormalToEarth(Math.cos(ang), 0.35 + R() * 0.3, Math.sin(ang), basis, [0, 0, 0]);
        t2.set(outDir[0], outDir[1], outDir[2]).multiplyScalar(0.008 + R() * 0.016);
        // Thick rolling BF6 pyroclastic dust plumes bursting from every collapsing storey!
        RU.cloud(t1, t2.clone(), 6.5 + R() * 13.0, 5.0 + R() * 6.5, 0.88);
        if (R() < 0.22) {
          DB.burst(t1, null, { n: low ? 3 : 7, size: 0.45 + R() * 1.1, speed: 9 + R() * 11, mix: [7, 7, 1, 8], glow: 0 });
        }
      }
      // Subtle ongoing rubble tremor
      const center = nycToEarth(c.cx, c.rubbleY + 5, c.cz, basis, [0, 0, 0]);
      const far = t1.set(center[0], center[1], center[2]).distanceTo(S.mode === 'WALK' ? S.man.pos : S.pos) * 1000;
      if (far < 280) S.shake = Math.max(S.shake, 1.35 / (1 + far / 65));
    } else if ((c.smokeT = (c.smokeT ?? 12) - dt) > 0 && R() < dt * (low ? 3 : 8)) {
      // Lingering post-collapse dust & smoke venting from the Manhattan ruin heap!
      const px = c.cx + (R() - 0.5) * c.rx * 1.6;
      const pz = c.cz + (R() - 0.5) * c.rz * 1.6;
      const e = nycToEarth(px, c.rubbleY + 2, pz, basis, [0, 0, 0]);
      t1.set(e[0], e[1], e[2]);
      t2.set(basis.up[0], basis.up[1], basis.up[2]).multiplyScalar(0.004 + R() * 0.005);
      RU.cloud(t1, t2.clone(), 5.5 + R() * 9.0, 4.5 + R() * 4.5, 0.65);
    }
  }
}

// ------------------------------------------------------------------ Native Gameplay Queries (Ground, Water, Collision, Destruction)
function inLoadedBounds(p) {
  if (loadState < 2 || !basis || !root?.visible) return false;
  const lat = latOf(p), lon = lonOf(p);
  return inBox(lat, lon, NYC_BOUNDS.outer);
}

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
    surfY = samplePackTerrain(pack.terrains, px, pz, x, z) + 0.42;
  } else {
    surfY = Math.max(0.25, surfY + 0.20);
  }
  const u = t1.copy(p).normalize();
  return baseRadius(planet.b, u) + surfY * 0.001;
}

export function ground(p, fromLen, min = 0) {
  const surf = surface(p);
  if (!surf) return 0;
  if (p.lengthSq() < 100) return surf;
  const loc = earthToNyc(p.x, p.y, p.z, basis, [0, 0, 0]);
  const u = t1.copy(p).normalize();
  const rSea = baseRadius(planet.b, u);
  const fromY = fromLen ? (fromLen - rSea) * 1000 : loc[1];
  const roofY = collider.roof(loc[0], loc[1], loc[2], fromY);
  const roofR = roofY > -1e6 ? rSea + roofY * 0.001 : 0;
  return Math.max(surf, roofR);
}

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

// Destruction hooks called from src/dig.js & src/main.js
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
  const rM = Math.max(1.2, e[3]);
  const isGlass = !!(e[5] & 8);
  const isRam = !!(e[5] & 4);

  if (isGlass) {
    if (fx) {
      DB.burst(c, null, { n: low ? 8 : 22, size: 0.24, speed: 5.5, mix: [8], glow: 0 });
      snd.at('glass_shot', c, { v: 0.78, ref: 36 });
      snd.at(['glass1', 'glass2', 'glass3'], c, { v: 0.62, ref: 44, vary: 0.3, gap: 0.06 });
    }
    return true;
  }

  const res = collider.blast(loc[0], loc[1], loc[2], rM, isRam);
  if (!res) return false;
  res.hole.t0 = S.time || 0; // timestamp for glowing molten blast rim!
  holeDirty = true;

  const heavy = isRam || rM >= 6;
  if (fx) {
    triggerBF6Explosion(c, Math.min(rM, 40), heavy);
    // Queue staggered secondary BF6 internal explosions ripping upward & outward through skyscraper floors!
    if (heavy) {
      const up = c.clone().normalize();
      for (const [delay, dUp, dSide, scale] of [[0.14, 0.014, 0.009, 0.85], [0.34, 0.028, -0.011, 0.95], [0.62, -0.010, 0.012, 0.80]]) {
        const off = c.clone().addScaledVector(up, dUp).add(new V((R() - 0.5) * dSide, (R() - 0.5) * dSide, (R() - 0.5) * dSide));
        blastQueue.push({ delay, at: off, rM: Math.min(rM, 40) * scale, intense: delay < 0.4 });
      }
    }
  }

  if (res.collapsed.length) {
    const every = res.collapsed; let shown = 0; // a crash from space takes a whole district: only the nearest are drawn as rubble, and fewer still make a noise
    if (every.length > MAX_COLLAPSE) res.collapsed = every.sort((a, b) => Math.hypot(a.cx - loc[0], a.cz - loc[2]) - Math.hypot(b.cx - loc[0], b.cz - loc[2])).slice(-MAX_COLLAPSE);
    for (const col of res.collapsed) {
      col.mesh = makeRubbleMesh(col);
      col.smokeT = 14;
      rubbleGroup?.add(col.mesh);
      activeCollapsed.push(col);
      if (activeCollapsed.length > MAX_COLLAPSE) {
        const old = activeCollapsed.shift();
        old.mesh?.removeFromParent();
        old.mesh?.geometry.dispose();
      }
      if (fx && shown++ < 10) {
        const center = nycToEarth(col.cx, col.rubbleY + 12, col.cz, basis, [0, 0, 0]);
        t2.set(center[0], center[1], center[2]);
        const me = S.mode === 'WALK' ? S.man.pos : S.pos;
        const far = t2.distanceTo(me) * 1000;
        const v = 1 / (1 + far / 300);
        snd.at('fall_groan', t2, { v: 1.0, ref: 240 });
        snd.at('fall_big', t2, { v: 1.0, ref: 320, rate: 0.84 });
        snd.play('boom_deep2', Math.min(1, 0.95 * v + 0.1), 0.52);
        S.shake = Math.max(S.shake, 4.5 / (1 + far / 90));
        // Massive base pyroclastic dust wall surging outward along the avenue!
        blastQueue.push({ delay: 0.22, at: t2.clone(), rM: Math.max(12, Math.min(22, Math.max(col.rx, col.rz))), intense: true });
      }
    }
  }
  return true;
}

// Direct ship-to-skyscraper crash impact FX (even on glancing or moderate-speed hits >= 12 m/s!)
export function crashBump(atKm, speedMs) {
  if (!basis || loadState < 2) return;
  if (speedMs >= 12) {
    triggerBF6Explosion(atKm.clone(), clamp(speedMs * 0.22, 4, 14), speedMs >= 26);
  }
}

// ------------------------------------------------------------------ Direct native jump-in
function resolveNYCSpot(opts = {}) {
  if (Number.isFinite(opts.lat) && Number.isFinite(opts.lon)) {
    return { lat: opts.lat, lon: opts.lon, name: opts.name || 'New York City' };
  }
  const q = String(opts.spot || opts.name || '').toLowerCase();
  if (q && q !== 'new york city' && q !== 'new york' && q !== 'manhattan') {
    const found = NYC_SITES.find(s => s[1].toLowerCase().includes(q));
    if (found) return { lat: found[2], lon: found[3], name: found[1] };
  }
  return { lat: 40.7368, lon: -73.9912, name: opts.name || 'New York City' };
}

export function spare(P, one) {
  if (!basis) basis = makeNYCBasis(P.b.R, P.b.axes[2]);
  initMaterials(P);
  const g = new THREE.Group();
  const vc = one.clone();
  vc.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
  for (const m of [groundMat, riverMat, bldgMat, lmMat, areaMat, lineMat, lakeMat, treeLeafMat, treeTrunkMat, propMetalMat, propGlowMat, rubbleMat]) if (m) g.add(new THREE.Mesh(m.vertexColors ? vc : one, m));
  return g;
}

export function init() { }

export function enter(opts = {}) {
  const e = bodies.earth;
  if (!e) return false;
  const spot = resolveNYCSpot(opts);

  S.F = { b: e, rot: true };
  S.ap = null; S.land = null; S.cruise = false; S.sea = false;
  S.vel.set(0, 0, 0); S.vt.set(0, 0, 0);
  S.k = 0; S.boost = 0; S.warp = 0; S.loose = 0; S.imp = 0;

  const up = dirOf(spot.lat, spot.lon, new V()).normalize();
  const rSea = baseRadius(e, up);
  const altKm = Number.isFinite(opts.alt) ? opts.alt : (opts.walk ? 0.025 : 0.28);

  const east = new V(up.z, 0, -up.x).normalize();
  const north = new V().crossVectors(up, east).normalize();
  const avenue = north.clone().multiplyScalar(0.875).addScaledVector(east, 0.485).normalize();

  S.under = 0;
  if (opts.walk) {
    const surfR = surface(up) || (rSea + 0.015);
    S.pos.copy(up).multiplyScalar(surfR + 0.004).addScaledVector(east, 0.012);
    S.man.pos.copy(up).multiplyScalar(surfR + 0.0005);
    if (loadState === 2) wall(S.man.pos, 2.0, 0, 0.004, false);
    const snapR = surface(S.man.pos) || surfR;
    S.man.pos.setLength(snapR);
    S.man.h.copy(avenue); S.man.face.copy(avenue); S.man.dir.copy(avenue);
    S.man.pitch = 0.08; S.man.v.set(0, 0, 0); S.man.vz = 0; S.man.air = false;
    S.mode = 'WALK'; S.gun = true;
    M.lookQ(avenue, up, S.man.body); M.lookQ(avenue, up, S.q);
    S.vis.copy(S.q); S.camQ.copy(S.q);
  } else {
    S.pos.copy(up).multiplyScalar(rSea + altKm);
    const fwd = avenue.clone().multiplyScalar(0.96).addScaledVector(up, -0.22).normalize();
    M.lookQ(fwd, up, S.q); S.vis.copy(S.q); S.camQ.copy(S.q);
    S.mode = 'FLY'; S.view = 3; S.zoom = 16;
  }

  S.lookY = 0; S.lookP = 0; S.cut = true;
  M.measure();

  const P = M.world?.planets.get(e);
  if (P) stream(P, S.mode === 'WALK' ? S.man.pos : S.pos, altKm, performance.now());

  M.hud?.toast(spot.name, opts.walk ? 'On foot in native Manhattan' : 'Flying over native Manhattan');
  return true;
}

export function exit() { return false; }
export function canPrompt() { return false; }
