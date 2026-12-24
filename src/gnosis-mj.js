// gnosis-mj.js - the approved "heh" Mount John planet: its geometry and shaders, copied from its own viewer.
// The depth and colour lines the game needs are added around them in gnosis-head.js.
import * as THREE from 'three';

function hash3(ix, iy, iz) {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(iz, 2147483647);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295.0;
}

function smooth(t) { return t * t * (3 - 2 * t); }

function lerp(a, b, t) { return a + (b - a) * t; }

function clamp(x, a, b) { return Math.min(Math.max(x, a), b); }

function vnoise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = smooth(x - ix), fy = smooth(y - iy), fz = smooth(z - iz);
  const c000 = hash3(ix, iy, iz), c100 = hash3(ix + 1, iy, iz);
  const c010 = hash3(ix, iy + 1, iz), c110 = hash3(ix + 1, iy + 1, iz);
  const c001 = hash3(ix, iy, iz + 1), c101 = hash3(ix + 1, iy, iz + 1);
  const c011 = hash3(ix, iy + 1, iz + 1), c111 = hash3(ix + 1, iy + 1, iz + 1);
  return lerp(
    lerp(lerp(c000, c100, fx), lerp(c010, c110, fx), fy),
    lerp(lerp(c001, c101, fx), lerp(c011, c111, fx), fy),
    fz,
  );
}

function ridgedFbm3(x, y, z, octaves = 4) {
  let sum = 0, amp = 0.55, freq = 1.0, norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = vnoise3(x * freq, y * freq, z * freq);
    const r = 1.0 - Math.abs(n * 2.0 - 1.0);
    sum += r * r * amp;
    norm += amp;
    freq *= 2.08;
    amp *= 0.48;
  }
  return sum / norm;
}

function sampleHeightBilinear(hData, w, h, u, v) {
  const x = (((u % 1) + 1) % 1) * w - 0.5;
  const y = clamp(v * h - 0.5, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const ix0 = ((x0 % w) + w) % w, ix1 = (ix0 + 1) % w;
  const iy0 = clamp(y0, 0, h - 1), iy1 = Math.min(iy0 + 1, h - 1);
  const read = (ix, iy) => (hData[(iy * w + ix) * 4] * 256 + hData[(iy * w + ix) * 4 + 1]) / 65535.0;
  return lerp(lerp(read(ix0, iy0), read(ix1, iy0), fx), lerp(read(ix0, iy1), read(ix1, iy1), fx), fy);
}

function sampleRGBBilinear(data, w, h, u, v) {
  const x = (((u % 1) + 1) % 1) * w - 0.5;
  const y = clamp(v * h - 0.5, 0, h - 1);
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const fx = x - x0, fy = y - y0;
  const ix0 = ((x0 % w) + w) % w, ix1 = (ix0 + 1) % w;
  const iy0 = clamp(y0, 0, h - 1), iy1 = Math.min(iy0 + 1, h - 1);
  const out = [0, 0, 0];
  for (let ch = 0; ch < 3; ch++) {
    out[ch] = lerp(
      lerp(data[(iy0 * w + ix0) * 4 + ch], data[(iy0 * w + ix1) * 4 + ch], fx),
      lerp(data[(iy1 * w + ix0) * 4 + ch], data[(iy1 * w + ix1) * 4 + ch], fx),
      fy,
    ) / 255.0;
  }
  return out;
}

function computeSeamlessNormals(posArr, cols, rows, indices) {
  const nrm = new Float32Array(posArr.length);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i] * 3, b = indices[i + 1] * 3, c = indices[i + 2] * 3;
    const ax = posArr[a], ay = posArr[a + 1], az = posArr[a + 2];
    const ux = posArr[b] - ax, uy = posArr[b + 1] - ay, uz = posArr[b + 2] - az;
    const vx = posArr[c] - ax, vy = posArr[c + 1] - ay, vz = posArr[c + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    nrm[a] += nx; nrm[a + 1] += ny; nrm[a + 2] += nz;
    nrm[b] += nx; nrm[b + 1] += ny; nrm[b + 2] += nz;
    nrm[c] += nx; nrm[c + 1] += ny; nrm[c + 2] += nz;
  }
  const segU = cols - 1;
  for (let iv = 0; iv < rows; iv++) {
    const i0 = (iv * cols) * 3, i1 = (iv * cols + segU) * 3;
    const sx = nrm[i0] + nrm[i1], sy = nrm[i0 + 1] + nrm[i1 + 1], sz = nrm[i0 + 2] + nrm[i1 + 2];
    nrm[i0] = nrm[i1] = sx; nrm[i0 + 1] = nrm[i1 + 1] = sy; nrm[i0 + 2] = nrm[i1 + 2] = sz;
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const l = Math.hypot(nrm[i], nrm[i + 1], nrm[i + 2]) || 1;
    nrm[i] /= l; nrm[i + 1] /= l; nrm[i + 2] /= l;
  }
  return nrm;
}

export function buildPlanetGeometry(hImg, zImg, fImg, segU = 320, segV = 160, includeCrag, meta) {
  const { rMin, rMax, rMedian } = meta;
  const hw = hImg.width, hh = hImg.height, hd = hImg.data;
  const zw = zImg.width, zh = zImg.height, zd = zImg.data;
  const fw = fImg.width, fh = fImg.height, fd = fImg.data;

  const cols = segU + 1, rows = segV + 1, vertCount = cols * rows;
  const posBase = new Float32Array(vertCount * 3);
  const posCrag = new Float32Array(vertCount * 3);
  const posDir = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  // aMeta: x=hNorm, y=rawCrag, z=faceMask, w=eyeLipProtect (use vec4!)
  const metaAttr = new Float32Array(vertCount * 4);
  const noseAttr = new Float32Array(vertCount);

  const scale = 2.08;
  const baseSphereR = rMedian * scale;

  for (let iv = 0; iv <= segV; iv++) {
    const v = iv / segV;
    const phi = clamp(v, 0.002, 0.998) * Math.PI;
    const sinP = Math.sin(phi), cosP = Math.cos(phi);

    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const uWrap = iu === segU ? 0.0 : u;
      const theta = (uWrap - 0.5) * 2.0 * Math.PI;
      const dx = sinP * Math.sin(theta), dy = cosP, dz = sinP * Math.cos(theta);

      const hNorm = sampleHeightBilinear(hd, hw, hh, uWrap, v);
      const rWorld = (rMin + hNorm * (rMax - rMin)) * scale;

      const zone = sampleRGBBilinear(zd, zw, zh, uWrap, v);
      const feat = sampleRGBBilinear(fd, fw, fh, uWrap, v);
      const skin = zone[0];
      const eyeLip = Math.max(Math.min(1.0, (feat[0] + feat[1]) * 1.45) * 0.96, Math.min(1.0, feat[2] * 1.15) * 0.85);

      const faceDx = (uWrap - 0.516) / 0.165;
      const faceDy = (v - 0.615) / 0.235;
      const faceMask = clamp((1.18 - Math.hypot(faceDx, faceDy)) / 0.55, 0.0, 1.0);

      // Nose summit boost mask (rounded nose dome on front face!)
      const nd = Math.hypot((uWrap - 0.517) / 0.055, (v - 0.635) / 0.068);
      const noseW = Math.exp(-nd * nd * 1.35);

      let rawCrag = 0.0;
      if (includeCrag) {
        const ridgeLo = ridgedFbm3(dx * 5.6 + 1.3, dy * 6.4 - 0.7, dz * 5.6 + 2.1, 4);
        const ridgeHi = ridgedFbm3(dx * 14.0 - 2.2, dy * 15.0 + 1.8, dz * 14.0 - 0.5, 3);
        const strata = Math.sin(dy * 26.0 + rWorld * 11.0 + ridgeLo * 3.8) * 0.5 + 0.5;
        rawCrag = ((ridgeLo - 0.44) * 0.90 + (ridgeHi - 0.44) * 0.42 + (strata - 0.5) * 0.14) * lerp(1.0, 0.35, skin * 0.85);
      }

      const k = iv * cols + iu;
      posBase[k * 3] = dx * rWorld; posBase[k * 3 + 1] = dy * rWorld; posBase[k * 3 + 2] = dz * rWorld;
      const rCrag = rWorld + rawCrag * (1.0 - Math.max(eyeLip, faceMask * 0.88)) * 0.145;
      posCrag[k * 3] = dx * rCrag; posCrag[k * 3 + 1] = dy * rCrag; posCrag[k * 3 + 2] = dz * rCrag;
      posDir[k * 3] = dx * baseSphereR; posDir[k * 3 + 1] = dy * baseSphereR; posDir[k * 3 + 2] = dz * baseSphereR;

      uvs[k * 2] = u; uvs[k * 2 + 1] = 1.0 - v;
      metaAttr[k * 4] = hNorm;
      metaAttr[k * 4 + 1] = rawCrag;
      metaAttr[k * 4 + 2] = faceMask;
      metaAttr[k * 4 + 3] = eyeLip;
      noseAttr[k] = noseW;
    }
  }

  const indices = new Uint32Array(segU * segV * 6);
  let p = 0;
  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * cols + iu, b = a + 1, c = a + cols, d = c + 1;
      indices[p++] = a; indices[p++] = c; indices[p++] = b;
      indices[p++] = b; indices[p++] = c; indices[p++] = d;
    }
  }
  const nrmBase = computeSeamlessNormals(posBase, cols, rows, indices);
  const nrmCrag = computeSeamlessNormals(posCrag, cols, rows, indices);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posBase, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nrmBase, 3));
  geo.setAttribute('aCragNormal', new THREE.BufferAttribute(nrmCrag, 3));
  geo.setAttribute('aSpherePos', new THREE.BufferAttribute(posDir, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute('aMeta', new THREE.BufferAttribute(metaAttr, 4));
  geo.setAttribute('aNoseW', new THREE.BufferAttribute(noseAttr, 1));
  geo.setIndex(new THREE.BufferAttribute(indices, 1));
  return geo;
}

export const PLANET_VERT = /* glsl */ `
attribute vec3 aSpherePos;
attribute vec3 aCragNormal;
attribute vec4 aMeta; // x=hNorm, y=rawCrag, z=faceMask, w=eyeLip
attribute float aNoseW;

uniform float uRoundness;
uniform float uCrag;
uniform float uFaceProtect;
uniform float uReliefScale;
uniform float uNoseBoost;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vSmoothNormal;
varying vec3 vCragNormal;
varying float vElev;
varying float vFaceMask;
varying float vProtect;

void main() {
  vUv = uv;
  vec3 dir = normalize(position);
  vec3 sculpted = mix(aSpherePos, position, uReliefScale);
  vec3 morphed = mix(sculpted, aSpherePos, uRoundness);

  // Live face protection slider controls how much jagged crag touches the face vs outer head!
  float prot = max(aMeta.w, aMeta.z * uFaceProtect);
  float cragEff = aMeta.y * (1.0 - prot);
  float disp = cragEff * uCrag * 0.175;
  float noseDisp = aNoseW * (uNoseBoost - 1.0) * 0.28;
  vec3 finalPos = morphed + dir * (disp + noseDisp);

  vec3 nBase = normalize(mix(normal, normalize(aSpherePos), clamp(uRoundness * 0.85 + (1.0 - clamp(uReliefScale, 0.0, 1.0)) * 0.5, 0.0, 1.0)));
  vec3 nCrag = normalize(mix(nBase, aCragNormal, clamp(uCrag * 0.95 * (1.0 - prot * 0.72), 0.0, 1.25)));

  vLocalPos = finalPos;
  vWorldPos = (modelMatrix * vec4(finalPos, 1.0)).xyz;
  vSmoothNormal = normalize(mat3(modelMatrix) * nBase);
  vCragNormal = normalize(mat3(modelMatrix) * nCrag);
  vElev = aMeta.x + disp * 0.55 + noseDisp * 0.35;
  vFaceMask = aMeta.z;
  vProtect = prot;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(finalPos, 1.0);
}
`;

export const PLANET_FRAG = /* glsl */ `
precision highp float;

uniform sampler2D uAlbedo;
uniform sampler2D uZones;
uniform sampler2D uFeatures;

uniform vec3 uSunDir;
uniform vec3 uSunColor;
uniform vec3 uAtmoColor;
uniform float uSnowLine;
uniform float uCrag;
uniform float uStrata;
uniform float uContrast;
uniform float uLift;
uniform float uEyeSheen;
uniform float uLikeness;
uniform float uFaceClarity;
uniform float uPreset;     // 0..7
uniform float uAmbient;
uniform float uExposure;
uniform float uTopoOpacity;
uniform float uCityLights;
uniform float uTime;

varying vec2 vUv;
varying vec3 vWorldPos;
varying vec3 vLocalPos;
varying vec3 vSmoothNormal;
varying vec3 vCragNormal;
varying float vElev;
varying float vFaceMask;
varying float vProtect;

float gyroid(vec3 p) { return dot(sin(p), cos(p.yzx)); }

float sharpRidge(vec3 p) {
  float v = 0.0, amp = 0.55, weight = 1.0;
  mat3 m = mat3(0.80, 0.60, 0.0, -0.60, 0.80, 0.0, 0.0, 0.0, 1.0);
  for (int i = 0; i < 5; i++) {
    float g = abs(gyroid(p) * 0.62);
    float n = 1.0 - clamp(g, 0.0, 1.0);
    n = n * n * n * weight;
    weight = clamp(n * 1.9, 0.18, 1.0);
    v += n * amp;
    p = m * (p * 2.14) + vec3(2.3, 1.7, 4.1);
    amp *= 0.50;
  }
  return v;
}

float rockNoise(vec3 p) {
  return (gyroid(p)
    + gyroid(p * 2.27 + vec3(1.9, 3.1, 0.7)) * 0.50
    + gyroid(p * 4.91 + vec3(4.3, 1.2, 2.8)) * 0.25
    + gyroid(p * 9.83 + vec3(0.5, 5.4, 3.7)) * 0.125) * 0.28 + 0.5;
}

float rockField(vec3 p) { return sharpRidge(p) * 0.72 + rockNoise(p * 2.2) * 0.28; }

vec3 rockGrad(vec3 p) {
  float e = 0.016;
  float c = rockField(p);
  return vec3(rockField(p + vec3(e,0,0)) - c, rockField(p + vec3(0,e,0)) - c, rockField(p + vec3(0,0,e)) - c) / e;
}

void main() {
  vec3 photoCol = texture2D(uAlbedo, vUv).rgb;
  vec3 zone = texture2D(uZones, vUv).rgb;
  vec3 feat = texture2D(uFeatures, vUv).rgb;

  float skin = zone.r;
  float hairTop = zone.g;
  float photoDetail = zone.b;
  float sclera = feat.r;
  float iris = feat.g;
  float lips = feat.b;
  float photoLum = dot(photoCol, vec3(0.299, 0.587, 0.114));

  vec3 rp = vLocalPos * vec3(3.1, 3.6, 3.1);
  float rockR = sharpRidge(rp);
  float rockN = rockNoise(rp * 2.1);
  float rockMicro = rockNoise(rp * 5.2);
  float strataA = sin(vLocalPos.y * 23.0 + rockR * 4.4 + rockN * 2.2) * 0.5 + 0.5;
  float strataB = sin(vLocalPos.y * 54.0 + rockN * 3.8) * 0.5 + 0.5;
  float strata = mix(0.5, strataA * 0.58 + strataB * 0.42, uStrata);

  vec3 N = normalize(vCragNormal);
  vec3 g = rockGrad(rp);
  g -= N * dot(g, N);
  float faceSoft = mix(1.0, 0.14, skin) * (1.0 - vProtect * 0.82);
  float bumpAmp = mix(0.26, 0.015, vProtect) * faceSoft * (0.28 + uCrag * 0.95);
  if (uPreset > 2.5 && uPreset < 3.5) bumpAmp *= 0.15;
  N = normalize(N - g * bumpAmp);

  vec3 sN = normalize(vSmoothNormal);
  vec3 radial = normalize(vLocalPos);
  float elev = clamp(vElev, 0.0, 1.25);
  float upward = sN.y * 0.5 + 0.5;
  float steep = 1.0 - clamp(dot(N, radial), 0.0, 1.0);
  float rockRibs = smoothstep(0.22, 0.78, rockR);

  float noseDist = length((vUv - vec2(0.517, 0.362)) * vec2(3.1, 4.0));
  float noseSummit = smoothstep(0.55, 0.08, noseDist) * smoothstep(0.42, 0.76, elev) * 0.68;
  float bangsHighlight = smoothstep(0.50, 0.88, photoDetail) * (1.0 - skin) * hairTop;

  // Shared physical snow mask
  float mouthClear = smoothstep(0.06, 0.14, length((vUv - vec2(0.516, 0.255)) * vec2(1.0, 1.45)));
  float snowAlt = elev * 0.68 + upward * 0.34 + bangsHighlight * 0.24 + noseSummit * 0.44 + (rockN - 0.5) * 0.20;
  float exposedCliff = steep * 0.62 + (1.0 - rockRibs) * 0.20;
  float snowMask = smoothstep(uSnowLine - 0.08, uSnowLine + 0.12, snowAlt - exposedCliff);
  float hairFrost = smoothstep(0.56, 0.88, photoDetail) * smoothstep(uSnowLine - 0.40, uSnowLine + 0.05, elev + 0.20) * (1.0 - skin) * mouthClear;
  snowMask = clamp(max(snowMask, hairFrost * 0.72), 0.0, 1.0);
  float faceKeepClear = smoothstep(0.18, 0.72, skin) * (1.0 - noseSummit * 0.85);
  snowMask *= (1.0 - iris * 0.99) * (1.0 - sclera * 0.92) * (1.0 - lips * 0.95) * (1.0 - faceKeepClear * 0.76) * mix(0.20, 1.0, mouthClear);
  vec3 snowCol = mix(vec3(0.79, 0.87, 0.96), vec3(0.99, 0.995, 1.0), rockMicro * 0.5 + 0.5);

  vec3 terrainCol = vec3(0.5);
  vec3 emissive = vec3(0.0);
  float specBoost = 0.0;

  if (uPreset < 0.5) {
    // 0: EVEREST
    vec3 hairRock = mix(vec3(0.085, 0.105, 0.145), vec3(0.28, 0.32, 0.39), smoothstep(0.18, 0.88, rockR * 0.65 + photoDetail * 0.52));
    vec3 beardRock = mix(vec3(0.075, 0.105, 0.115), vec3(0.23, 0.27, 0.26), smoothstep(0.18, 0.84, rockR * 0.55 + photoDetail * 0.52));
    vec3 darkMassif = mix(beardRock, hairRock, hairTop) * mix(0.74, 1.24, strata);
    vec3 faceRock = mix(vec3(0.32, 0.26, 0.22), vec3(0.68, 0.57, 0.46), smoothstep(0.16, 0.60, photoLum));
    faceRock = mix(faceRock, vec3(0.84, 0.75, 0.63), smoothstep(0.52, 0.88, photoLum * 0.88 + rockN * 0.22));
    faceRock *= mix(0.86, 1.12, strata);
    faceRock = mix(faceRock, vec3(0.15, 0.13, 0.14), smoothstep(0.42, 0.14, photoLum) * skin * 0.66);
    terrainCol = mix(darkMassif, faceRock, smoothstep(0.12, 0.74, skin));
    terrainCol = mix(terrainCol, snowCol, snowMask);
    terrainCol = mix(terrainCol, vec3(0.60, 0.36, 0.30) * mix(0.90, 1.08, strata), lips * 0.62);
    terrainCol = mix(terrainCol, vec3(0.90, 0.94, 0.98), sclera * 0.72);
    terrainCol = mix(terrainCol, mix(vec3(0.06, 0.12, 0.22), vec3(0.16, 0.38, 0.60), rockN), iris * 0.68);
  } else if (uPreset < 1.5) {
    // 1: RUSHMORE
    float gMix = smoothstep(0.14, 0.88, skin * 0.52 + photoLum * 0.55);
    terrainCol = mix(vec3(0.22, 0.21, 0.20), vec3(0.80, 0.76, 0.70), gMix) * mix(0.80, 1.18, strata * 0.65 + rockR * 0.35);
    terrainCol = mix(terrainCol, vec3(0.92, 0.93, 0.95), snowMask * 0.28);
    terrainCol = mix(terrainCol, vec3(0.11, 0.11, 0.12), iris * 0.78);
    terrainCol = mix(terrainCol, vec3(0.88, 0.89, 0.90), sclera * 0.45);
  } else if (uPreset < 2.5) {
    // 2: BIOSPHERE
    vec3 bioVeg = mix(vec3(0.05, 0.16, 0.08), vec3(0.19, 0.39, 0.14), smoothstep(0.20, 0.82, rockN * 0.65 + photoDetail * 0.50));
    bioVeg = mix(bioVeg, vec3(0.46, 0.43, 0.21), smoothstep(0.48, 0.84, elev) * 0.52);
    vec3 bioFace = mix(vec3(0.32, 0.40, 0.22), vec3(0.79, 0.69, 0.53), smoothstep(0.15, 0.76, photoLum * 0.85 + rockN * 0.22));
    terrainCol = mix(bioVeg, bioFace, smoothstep(0.12, 0.72, skin));
    terrainCol = mix(terrainCol, snowCol, snowMask * 0.92);
    terrainCol = mix(terrainCol, vec3(0.06, 0.56, 0.74), iris * 0.85);
    terrainCol = mix(terrainCol, vec3(0.86, 0.96, 0.99), sclera * 0.78);
    terrainCol = mix(terrainCol, vec3(0.65, 0.39, 0.28), lips * 0.58);
  } else if (uPreset < 3.5) {
    // 3: LIKENESS
    terrainCol = photoCol * 1.12;
  } else if (uPreset < 4.5) {
    // 4: MARS
    vec3 marsDark = mix(vec3(0.22, 0.09, 0.05), vec3(0.52, 0.21, 0.11), rockR * 0.7 + photoDetail * 0.35);
    vec3 marsFace = mix(vec3(0.48, 0.22, 0.12), vec3(0.86, 0.56, 0.36), smoothstep(0.16, 0.80, photoLum * 0.88 + rockN * 0.2));
    terrainCol = mix(marsDark, marsFace, smoothstep(0.12, 0.74, skin)) * mix(0.82, 1.18, strata);
    terrainCol = mix(terrainCol, vec3(0.95, 0.88, 0.82), snowMask * 0.78 * smoothstep(0.35, 0.95, abs(vLocalPos.y) / 1.4));
    terrainCol = mix(terrainCol, vec3(0.20, 0.10, 0.06), iris * 0.72);
    terrainCol = mix(terrainCol, vec3(0.92, 0.78, 0.68), sclera * 0.52);
  } else if (uPreset < 5.5) {
    // 5: VOLCANIC
    vec3 obs = mix(vec3(0.05, 0.05, 0.065), vec3(0.18, 0.16, 0.17), rockR * 0.65 + photoDetail * 0.35);
    vec3 ashFace = mix(vec3(0.18, 0.15, 0.14), vec3(0.52, 0.42, 0.36), smoothstep(0.16, 0.80, photoLum));
    terrainCol = mix(obs, ashFace, smoothstep(0.12, 0.74, skin)) * mix(0.82, 1.18, strata);
    float lavaCrack = smoothstep(0.76, 0.95, rockR) * (1.0 - skin * 0.82) * mouthClear;
    float pulse = 0.78 + 0.22 * sin(uTime * 1.4 + vLocalPos.y * 6.0 + rockN * 4.0);
    vec3 lavaCol = mix(vec3(0.95, 0.20, 0.02), vec3(1.0, 0.78, 0.22), smoothstep(0.84, 0.97, rockR));
    emissive += lavaCol * lavaCrack * 1.45 * pulse;
    emissive += vec3(1.0, 0.42, 0.08) * iris * uEyeSheen * 0.65;
  } else if (uPreset < 6.5) {
    // 6: MOON
    float rego = rockR * 0.52 + rockN * 0.48;
    float mMix = smoothstep(0.14, 0.86, skin * 0.46 + photoLum * 0.58);
    terrainCol = mix(vec3(0.19, 0.20, 0.23), vec3(0.78, 0.80, 0.84), mMix) * mix(0.76, 1.22, rego * 0.6 + strata * 0.4);
    terrainCol = mix(terrainCol, vec3(0.10, 0.11, 0.13), iris * 0.78);
    terrainCol = mix(terrainCol, vec3(0.90, 0.91, 0.93), sclera * 0.52);
  } else {
    // 7: GLACIAL
    vec3 iceDark = mix(vec3(0.08, 0.20, 0.34), vec3(0.32, 0.62, 0.82), rockR * 0.65 + photoDetail * 0.4);
    vec3 iceFace = mix(vec3(0.42, 0.66, 0.82), vec3(0.90, 0.96, 1.0), smoothstep(0.15, 0.82, photoLum * 0.85 + rockN * 0.2));
    terrainCol = mix(iceDark, iceFace, smoothstep(0.12, 0.74, skin)) * mix(0.86, 1.14, strata);
    terrainCol = mix(terrainCol, snowCol, snowMask * 0.85);
    terrainCol = mix(terrainCol, vec3(0.05, 0.36, 0.66), iris * 0.85);
    emissive += vec3(0.14, 0.62, 0.95) * iris * uEyeSheen * 0.42;
    specBoost = 0.28;
  }

  // Separate global likeness blend + front-face-only Face Clarity boost!
  float blendW = clamp(max(uLikeness, vFaceMask * uFaceClarity), 0.0, 1.0);
  vec3 albedo = mix(terrainCol, photoCol * 1.12, blendW);

  // Subtle contrast curve
  albedo = clamp((albedo - 0.5) * uContrast + 0.5, 0.0, 1.0);
  { float al = dot(albedo, vec3(0.3, 0.6, 0.1)); albedo = mix(albedo, vec3(0.44 + 0.44 * al) + (albedo - al) * 0.75, uLift); }          // coming down: hair and beard turn into land you can see

  // -------------------------------------------------------------------------
  // Space Lighting
  // -------------------------------------------------------------------------
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);

  float NdotL = dot(N, L);
  float diff = smoothstep(-0.18, 0.94, NdotL);
  float diffHard = max(NdotL, 0.0);

  vec3 ambient = mix(vec3(0.06, 0.09, 0.14), vec3(0.22, 0.28, 0.38), upward) * (0.28 + uAmbient * 1.42);
  ambient += vec3(0.12, 0.17, 0.25) * (sclera * 0.75 + iris * 0.35);
  float ao = mix(0.62, 1.06, smoothstep(0.18, 0.80, elev)) * mix(0.76, 1.0, rockR * 0.45 + 0.55);
  if (uPreset > 2.5 && uPreset < 3.5) ao = mix(0.88, 1.03, elev);

  float specPow = mix(22.0, 120.0, max(snowMask, iris));
  float specAmp = (mix(0.04, 1.10, max(iris, sclera * 0.38)) * (0.3 + uEyeSheen * 1.1)) + snowMask * 0.22 + specBoost;
  float spec = pow(max(dot(N, H), 0.0), specPow) * specAmp * diffHard;

  float fresnel = pow(1.0 - max(dot(sN, V), 0.0), 3.6);
  vec3 rim = uAtmoColor * fresnel * (0.20 + 0.56 * smoothstep(-0.30, 0.85, NdotL));

  vec3 color = albedo * (ambient * ao + uSunColor * diff * ao * 0.98) + vec3(spec) * uSunColor + rim + emissive;

  // Warm twilight scatter right along solar terminator
  float term = exp(-pow((NdotL + 0.03) / 0.17, 2.0));
  color += albedo * uAtmoColor * 0.35 * term * 0.45;

  // Night-side outpost / city lights tucked along beard canyons & valleys!
  if (uCityLights > 0.01) {
    float night = smoothstep(0.10, -0.32, NdotL);
    float dots = smoothstep(0.84, 0.95, rockMicro) * smoothstep(0.48, 0.78, rockN);
    float valley = (1.0 - skin * 0.85) * smoothstep(0.15, 0.85, 1.0 - elev * 0.55);
    vec3 cityCol = mix(vec3(1.0, 0.68, 0.24), vec3(0.95, 0.90, 0.72), rockR);
    color += cityCol * dots * valley * night * uCityLights * 1.15;
  }

  // Anti-aliased Topographic Elevation Contours
  if (uTopoOpacity > 0.01) {
    float cv = vElev * 34.0;
    float fw = max(fwidth(cv), 0.0022);
    float minor = 1.0 - smoothstep(0.0, fw * 1.15, abs(fract(cv) - 0.5));
    float major = 1.0 - smoothstep(0.0, fw * 1.45, abs(fract(cv * 0.2) - 0.5));
    vec3 lineCol = mix(vec3(0.22, 0.88, 1.0), vec3(1.0, 0.72, 0.26), major);
    color = mix(color, lineCol, clamp(minor * 0.30 + major * 0.88, 0.0, 1.0) * uTopoOpacity);
  }

  color *= uExposure;
  color = color / (color + vec3(0.88)) * 1.15;
  color = pow(clamp(color, 0.0, 1.0), vec3(0.95));
  gl_FragColor = vec4(color, 1.0);
}
`;

export const ATMO_VERT = /* glsl */ `
varying vec3 vNormal; varying vec3 vViewDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vViewDir = normalize(cameraPosition - wp.xyz);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const ATMO_FRAG = /* glsl */ `
precision highp float;
uniform vec3 uSunDir; uniform vec3 uAtmoColor; uniform float uOpacity;
varying vec3 vNormal; varying vec3 vViewDir;
void main() {
  float rim = max(dot(-normalize(vNormal), normalize(vViewDir)), 0.0);
  float glow = pow(rim, 3.6) * 1.28;
  float sun = smoothstep(-0.55, 0.85, dot(normalize(vNormal), normalize(uSunDir)));
  gl_FragColor = vec4(uAtmoColor, glow * uOpacity * (0.28 + 0.72 * sun));
}`;

export const CLOUD_VERT = /* glsl */ `
attribute vec3 aSpherePos; uniform float uRoundness;
varying vec3 vLocalPos; varying vec3 vNormal; varying vec3 vWorldPos;
void main() {
  vec3 dir = normalize(position);
  vec3 morphed = mix(position, aSpherePos, uRoundness) + dir * 0.065;
  vLocalPos = morphed;
  vec4 wp = modelMatrix * vec4(morphed, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normalize(mix(normal, normalize(aSpherePos), uRoundness * 0.85)));
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

export const CLOUD_FRAG = /* glsl */ `
precision highp float;
uniform float uTime; uniform vec3 uSunDir; uniform float uOpacity;
varying vec3 vLocalPos; varying vec3 vNormal; varying vec3 vWorldPos;
float gyroid(vec3 p) { return dot(sin(p), cos(p.yzx)); }
float cfbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * (gyroid(p) * 0.35 + 0.5); p = p * 2.05 + vec3(1.7, 3.2, 2.1); a *= 0.48; }
  return v;
}
void main() {
  float ang = uTime * 0.04;
  mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
  vec3 p = vLocalPos * 1.45; p.xz = rot * p.xz;
  vec3 d = normalize(vLocalPos);
  float faceClear = smoothstep(0.50, 0.88, d.z) * smoothstep(-0.60, 0.05, d.y) * smoothstep(0.58, 0.08, d.y);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);
  float edgeFade = smoothstep(0.10, 0.52, abs(dot(N, V)));
  float band = 0.72 + 0.34 * sin(p.y * 2.4 + cfbm(p * 0.9) * 2.8);
  float alpha = smoothstep(0.58, 0.88, cfbm(p * 1.85 + vec3(0.0, uTime * 0.02, 0.0)) * band) * (1.0 - faceClear * 0.92) * edgeFade;
  float lit = smoothstep(-0.25, 0.85, dot(N, normalize(uSunDir)));
  gl_FragColor = vec4(mix(vec3(0.20, 0.28, 0.42), vec3(0.96, 0.98, 1.0), lit), alpha * uOpacity * 0.42);
}`;

export { hash3, clamp, lerp, ridgedFbm3, sampleHeightBilinear, sampleRGBBilinear };
