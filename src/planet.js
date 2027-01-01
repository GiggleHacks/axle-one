// planet.js v1.0 - one renderer for every world: global sphere from afar, streaming quadtree terrain up close.
import { nearest, spot } from './flags.js'; import { TORCH } from './torchu.js';
import * as THREE from 'three';
import * as G from './glsl.js';
import { baseRadius, latOf, lonOf, dirOf, bodies } from './ephem.js';
import { relief, hills } from './noise.js';
import { still } from './frame.js'; import { aerial, empty } from './aerial.js'; import { City } from './city.js'; import { level } from './sites.js'; import * as NYC from './nyc.js';

const D = Math.PI / 180, V = THREE.Vector3;
export const Q = { steps: 14, sky: 18, maxTiles: 420, sse: 2.1, perFrame: 3, texMax: 8192, dir: 'tex/', imgPar: 8 };   // quality knobs, main.js lowers them on weak devices
const tl = new THREE.ImageBitmapLoader(); tl.setOptions({ imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const texCache = {}; export let aniso = 4; export const setAniso = a => aniso = a;
export function tex(name, srgb = true, ext = 'jpg') {
  const k = name + ext; if (texCache[k]) return texCache[k];
  const t = new THREE.Texture(); t.flipY = false; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = aniso; t.image = blank(); t.needsUpdate = true; t.userData = { ready: false };
  t.load = () => { t.load = () => { }; tl.load(`${ext === 'jpg' ? Q.dir : 'tex/'}${name}.${ext}`, b => { t.dispose(); t.image = b; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; t.userData.ready = true; }, undefined, () => console.warn('texture missing', name)); };
  return texCache[k] = t;
}
let _bl; const blank = () => { if (!_bl) { _bl = document.createElement('canvas'); _bl.width = _bl.height = 2; const c = _bl.getContext('2d'); c.fillStyle = '#6b6b70'; c.fillRect(0, 0, 2, 2); } return _bl; };
export let detTex = null;
export function makeDetail() {                           // tileable noise: rg = gradient, b = value
  const n = 256, h = new Float32Array(n * n), rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(99);
  for (let f = 4, a = 1; f <= 128; f *= 2, a *= .62) { const g = new Float32Array(f * f).map(rnd); const s = t => t * t * (3 - 2 * t);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const X = x / n * f, Y = y / n * f, i = X | 0, j = Y | 0, u = s(X - i), v = s(Y - j), q = (a, b) => g[(b % f) * f + a % f]; h[y * n + x] += a * ((q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v); } }
  let lo = 1e9, hi = -1e9; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); } const d = new Uint8Array(n * n * 4), at = (x, y) => (h[((y + n) % n) * n + (x + n) % n] - lo) / (hi - lo);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d[i] = 127.5 + (at(x - 1, y) - at(x + 1, y)) * 900; d[i + 1] = 127.5 + (at(x, y - 1) - at(x, y + 1)) * 900; d[i + 2] = at(x, y) * 255; d[i + 3] = 255; }
  for (let i = 0; i < d.length; i++) d[i] = Math.max(0, Math.min(255, d[i]));
  detTex = new THREE.DataTexture(d, n, n); detTex.wrapS = detTex.wrapT = THREE.RepeatWrapping; detTex.generateMipmaps = true; detTex.minFilter = THREE.LinearMipmapLinearFilter; detTex.magFilter = THREE.LinearFilter; detTex.anisotropy = aniso; detTex.needsUpdate = true; return detTex;
}

// Atmospheres: H = scale height km, HM = haze scale height, r/m = scattering per km (rgb), o = ozone absorption per km
const ATM = {
  earth: { top: 100, H: 8.5, HM: 1.2, r: [5.8e-3, 13.5e-3, 33.1e-3], m: [4e-3, 4e-3, 4e-3], o: [.65e-3, 1.881e-3, .085e-3], g: .78, I: 10 },
  mars: { top: 90, H: 11, HM: 9, r: [2.0e-4, 3.2e-4, 5e-4], m: [2.6e-2, 2.4e-2, 2.1e-2], g: .68, I: 19, hz: [1, .76, .5] },
  venus: { top: 110, H: 15.9, HM: 14, r: [4e-3, 5e-3, 5e-3], m: [2.6e-2, 2.1e-2, 1.2e-2], g: .72, I: 11, hz: [1, .93, .74] },
  titan: { top: 420, H: 40, HM: 48, r: [1e-3, 1e-3, 9e-4], m: [1.05e-2, 1.3e-2, 1.7e-2], g: .5, I: 10, hz: [1, .58, .17] },
  jupiter: { top: 260, H: 27, HM: 20, r: [6e-4, 1.0e-3, 1.7e-3], m: [5e-4, 5e-4, 4e-4], g: .7, I: 3 },
  saturn: { top: 420, H: 59, HM: 40, r: [6e-4, 6e-4, 5e-4], m: [6e-4, 5e-4, 3e-4], g: .7, I: 3 },
  uranus: { top: 280, H: 27, HM: 22, r: [5e-4, 1.6e-3, 2.1e-3], m: [2e-4, 5e-4, 5e-4], g: .6, I: 5 },
  neptune: { top: 220, H: 20, HM: 18, r: [3e-4, 7e-4, 1.6e-3], m: [2e-4, 5e-4, 8e-4], g: .6, I: 5 },
  pluto: { top: 180, H: 50, HM: 45, r: [3e-5, 7e-5, 1.6e-4], m: [2e-5, 4e-5, 7e-5], g: .6, I: 10 },
  t1e: { top: 100, H: 8, HM: 2, r: [5e-3, 12e-3, 26e-3], m: [5e-3, 4e-3, 4e-3], g: .75, I: 10 },
};
// tint: measured on 80 tiles each, so that the photos are as bright as the global map they replace.
// Live imagery. Earth: EOX Sentinel-2 cloudless (10 m). Mars, Moon, Mercury: NASA Trek.
const TREK = (w, l) => `https://trek.nasa.gov/tiles/${w}/EQ/${l}/1.0.0/default/default028mm/`;
const IMG = {
  earth: { merc: 1, min: 5, max: 14, url: (z, x, y) => `https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/${z}/${y}/${x}.jpg`, tint: [.98, .97, .95] },
  mars: { min: 3, max: 7, url: (z, x, y) => TREK('Mars', 'Mars_Viking_MDIM21_ClrMosaic_global_232m') + `${z}/${y}/${x}.jpg`, tint: [1.88, 1.15, .74] },
  moon: { min: 4, max: 8, url: (z, x, y) => TREK('Moon', 'LRO_WAC_Mosaic_Global_303ppd_v02') + `${z}/${y}/${x}.jpg`, tint: [3.8, 3.6, 3.6] },
  mercury: { min: 4, max: 6, url: (z, x, y) => TREK('Mercury', 'Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m') + `${z}/${y}/${x}.jpg`, tint: [1.35, 1.35, 1.35] },
};
const DEM = { mars: 'mars_h', moon: 'moon_h' }, demData = {};
async function loadDem(k) {
  const r = await fetch(`data/${DEM[k]}.bin.gz`); let b = await r.arrayBuffer(); const u = new Uint8Array(b, 0, 2);
  if (u[0] === 0x1f && u[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  demData[k] = new Int16Array(b);
}
const wrap = (i, n) => ((i % n) + n) % n;
function demAt(a, lat, lon) {                            // bicubic-ish (smoothed bilinear) sample, metres
  const W = 2048, H = 1024, x = (lon + 180) / 360 * W - .5, y = (90 - lat) / 180 * H - .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const c = (p0, p1, p2, p3, t) => p1 + .5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0))); const g = (a1, b1) => a[Math.max(0, Math.min(H - 1, b1)) * W + wrap(a1, W)];
  const r = k => c(g(i - 1, j + k), g(i, j + k), g(i + 1, j + k), g(i + 2, j + k), u); return c(r(-1), r(0), r(1), r(2), v);
}
// Earth elevation: AWS Terrain Tiles (terrarium), decoded once per tile
const dem = new Map(); let demBusy = 0, demTurn = Promise.resolve(); const demQ = []; const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(256, 256) : Object.assign(document.createElement('canvas'), { width: 256, height: 256 }), cx = cv.getContext('2d', { willReadFrequently: true });
function demTile(z, x, y) {
  const k = `${z}/${x}/${y}`; let t = dem.get(k); if (t) { t.used = performance.now(); return t; }
  t = { d: null, used: performance.now(), tries: 0 }; dem.set(k, t); demQ.push([t, k]); pumpDem(); return t;
}
const z13 = (k, o) => { const [z, x, y] = k.split('/').map(Number); return level(o, z, x, y, (la, lo) => baseRadius(bodies.earth, dirOf(la, lo))); };   // hand made places need flat land
function pumpDem() {
  while (demBusy < 8 && demQ.length) {
    const [t, k] = demQ.pop(); demBusy++;
    fetch(`https://s3.amazonaws.com/elevation-tiles-prod/terrarium/${k}.png`).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => { const p = demTurn; demTurn = p.then(() => new Promise(r => setTimeout(r, 5))); return p.then(() => b); }).then(b => {          // one at a time, so they do not all land in the same frame
      cx.drawImage(b, 0, 0); b.close(); const p = cx.getImageData(0, 0, 256, 256).data, o = new Int16Array(65536); for (let i = 0; i < 65536; i++) o[i] = Math.max(-500, p[i * 4] * 256 + p[i * 4 + 1] + p[i * 4 + 2] / 256 - 32768); t.d = z13(k, o);
    }).catch(() => { if (t.tries++ < 2) setTimeout(() => { demQ.push([t, k]); pumpDem(); }, 1500); else t.d = new Int16Array(65536); }).finally(() => { demBusy--; pumpDem(); });
  }
  if (dem.size > 260) { const old = [...dem].filter(e => e[1].d).sort((a, b) => a[1].used - b[1].used).slice(0, 60); old.forEach(e => dem.delete(e[0])); }
}
// imagery queue (LIFO: newest requests are what the player is looking at)
let imgBusy = 0; const imgQ = []; export const net = { get busy() { return imgBusy + demBusy + imgQ.length + demQ.length; } };
function reqImg(n, url, chk) { imgQ.push([n, url, chk]); pumpImg(); }
function pumpImg() {
  while (imgBusy < Q.imgPar && imgQ.length) {
    const [n, url, chk] = imgQ.pop(); if (n.dead) continue; imgBusy++;
    fetch(url).then(r => { if (!r.ok) throw r.status; return r.blob(); }).then(b => createImageBitmap(b, { imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })).then(b => {
      if (n.dead) return b.close(); if (chk && empty(b)) { b.close(); throw 0; } const t = new THREE.Texture(b); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; n.img = t;
    }).catch(() => { n.imgFail = true; }).finally(() => { imgBusy--; pumpImg(); });
  }
}

const N = 32, W = N + 3; let idx = null;
function indices() { if (idx) return idx; const a = []; for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) { const p = j * W + i; a.push(p, p + W, p + 1, p + 1, p + W, p + W + 1); } return idx = new THREE.BufferAttribute(new Uint16Array(a), 1); }
const mercLat = y => Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) / D, mercY = lat => (1 - Math.asinh(Math.tan(lat * D)) / Math.PI) / 2;
const col = c => new V(...c);

const tmpS = new THREE.Vector3();
// how much of the sun the air takes away at the ground under the camera: the same sum as sunTau in glsl.js, for the light shaders (LITE)
function sunTau(u) {
  const A = u.uAtm.value, c = u.uCam.value, l = c.length() || 1, r = Math.max(1.00005, Math.min(l, 1.0005)), h = r - 1, m = c.dot(u.uSun.value) / l, O = u.uOzCol.value; if (!u.uSunI.value) return;
  const chap = (x, c) => { const k = Math.sqrt(Math.PI / 2 * x); if (c >= 0) return k / ((k - 1) * c + 1); const s = Math.sqrt(Math.max(0, 1 - c * c)); return Math.min(2 * k * Math.sqrt(s) * Math.exp(Math.min(60, x - x * s)) - k / ((k - 1) * -c + 1), 1e6); };
  const a = Math.exp(-h / A.y) * A.y * chap(r / A.y, m), b = Math.exp(-h / A.z) * A.z * chap(r / A.z, m), o = O.y * Math.min(1, Math.max(0, (O.x + O.y - h) / (2 * O.y))) * Math.min(chap(r / A.y, m), 40);
  u.uSTau.value.copy(u.uBR.value).multiplyScalar(a).addScaledVector(u.uBM.value, 1.1 * b).addScaledVector(u.uBO.value, o);
}
export class Planet {
  constructor(b) {
    this.b = b; const d = b.d, k = b.key; this.group = new THREE.Group(); this.group.matrixAutoUpdate = true; this.kind = b.type === 'star' ? 'sun' : d.gas ? 'gas' : 'rock';
    const a = ATM[k], R = b.R; this.atm = a; const inv = v => col(v).multiplyScalar(R);
    this.u = {
      uSun: { value: new V(1, 0, 0) }, uSTau: { value: new V() }, uCam: { value: new V() }, uInv: { value: 1 }, uMap: { value: d.tex ? tex(this.kind === 'sun' ? 'sun' : d.tex) : white() }, uNight: { value: k === 'earth' ? tex('earth_night') : white() }, uTile: { value: white() }, uTileT: { value: new THREE.Vector4(0, 0, 1, 1) }, uTileOn: { value: 0 }, uTileB: { value: white() }, uTileBT: { value: new THREE.Vector4(0, 0, 1, 1) }, uMatch: { value: 0 }, uMatchL: { value: 0 }, uTileTint: { value: col(IMG[k]?.tint || [1, 1, 1]) },
      uDetT: { value: detTex }, uDetA: { value: 0 }, uBump: { value: k === 'earth' ? .35 : 1 }, uTime: { value: 0 }, uAmb: { value: .012 }, uShine: { value: new THREE.Vector4(0, 1, 0, 0) }, uSea: { value: k === 'earth' ? 1 : 0 }, uGas: { value: 0 }, uFade: { value: 1 }, uTint: { value: col((d.color || d.look || [1, 1, 1]).map(x => d.color ? x ** 2.2 * .3 : x)) }, uNorth: { value: new V(0, 1, 0) },
      uRing: { value: new THREE.Vector4(1, 2, 0, 0) }, uRingT: { value: null }, uThin: { value: 0 }, uCol: { value: col(rich(b.T)) }, uSunSoft: { value: 0 }, uSite: { value: new THREE.Matrix4() }, uSiteS: { value: new THREE.Vector2() }, uLamp: { value: new THREE.Vector4() }, ...TORCH, uNite: { value: new THREE.Vector2(1, 0) }, uExp: { value: k === 'earth' ? .92 : 1 },
      uBR: { value: a ? inv(a.r) : new V() }, uBM: { value: a ? inv(a.m) : new V() }, uBO: { value: a?.o ? inv(a.o) : new V() }, uAtm: { value: new THREE.Vector4(a ? 1 + a.top / R : 1, a ? a.H / R : 1, a ? a.HM / R : 1, a ? a.g : 0) }, uSunI: { value: a ? a.I : 0 }, uOz: { value: 0 }, uHz: { value: col(a?.hz || [1, 1, 1]) }, uOzCol: { value: new V(25 / R, 15 / R, 0) },
    };
    if (d.ring) { this.u.uRing.value.set(d.ring[0] / R, d.ring[1] / R, 0, 0); this.u.uRingT.value = tex('saturn_ring', true, 'png'); }
    if (d.ringThin) { this.u.uRing.value.set(1.5, 2.1, d.ringThin[0] / R, 0); this.u.uThin.value = 1; }
    const def = { STEPS: Q.steps, COCT: Q.steps < 10 ? 3 : 5 }; if (a) def.ATMO = 1; if (d.gas) def.GAS = 1; if (d.ring) def.RING = 1; if (!a && !d.gas && k !== 'earth' && this.kind !== 'sun') def.BARE = 1; if (k === 'earth') def.NIGHT = 1; this.def = def;
    this.mat = (base, u) => new THREE.ShaderMaterial({ defines: base ? { ...def, BASE: 1 } : def, uniforms: u, vertexShader: G.SURF_V, fragmentShader: this.kind === 'sun' ? G.SUN_F : G.SURF_F });
    this.base = new THREE.Mesh(baseGeo(), this.mat(true, this.u)); this.base.scale.set(R * b.axes[0], R * b.axes[2], R * b.axes[1]); this.base.frustumCulled = false; this.group.add(this.base);
    if (a) { this.sky = new THREE.Mesh(baseGeo(), new THREE.ShaderMaterial({ defines: { STEPS: Q.sky, ATMO: 1 }, uniforms: this.u, vertexShader: G.SKY_V, fragmentShader: G.SKY_F, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.sky.scale.setScalar(R + a.top); this.sky.scale.y *= b.axes[2]; this.sky.renderOrder = 6; this.sky.frustumCulled = false; this.group.add(this.sky); }
    if (k === 'earth') { this.cu = { ...this.u, uMap: { value: tex('earth_clouds', false) }, uFade: { value: 1 }, uDetA: { value: 0 } }; this.clouds = new THREE.Mesh(baseGeo(), new THREE.ShaderMaterial({ defines: { ...def, BASE: 1, COCT: Q.steps < 10 ? 3 : 5 }, uniforms: this.cu, vertexShader: G.SURF_V, fragmentShader: G.CLOUD_F, transparent: true, depthWrite: false, side: THREE.DoubleSide })); this.clouds.scale.setScalar(R + 9); this.clouds.renderOrder = 4; this.clouds.frustumCulled = false; this.group.add(this.clouds); }
    if (d.ring || d.ringThin) { const g = new THREE.RingGeometry(this.u.uRing.value.x, this.u.uRing.value.y, 180, 1); g.rotateX(-Math.PI / 2); this.ring = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { BASE: 1 }, uniforms: this.u, vertexShader: G.SURF_V, fragmentShader: G.RING_F, transparent: true, side: THREE.DoubleSide, depthWrite: false })); this.ring.scale.setScalar(R); this.ring.renderOrder = 6.5; this.ring.frustumCulled = false; this.group.add(this.ring); }
    this.tiles = new THREE.Group(); this.group.add(this.tiles); this.roots = null; this.img = IMG[k]; this.count = 0; this.queue = []; this.active = false;
    const w = Math.PI * R; this.maxZ = Math.max(4, Math.min(18, Math.floor(Math.log2(w / .16)))); if (this.kind !== 'rock') this.maxZ = Math.min(18, this.maxZ); if (k !== 'earth' && this.kind !== 'sun' && Q.steps >= 10) this.maxZ++;          // sharper ground, so craters and holes have clean edges
    d.shape?.attach(this);
  }
  // terrain height above the reference surface in km
  height(dir, lat, lon, cell, node) {
    const k = this.b.key; if (this.kind === 'sun') return 0; if (this.b.d.shape) return this.b.d.shape.height(dir.x, dir.y, dir.z, this.b.R, cell);          // a world with a shape of its own (gnosis-head.js)
    if (k === 'earth') return 0; const r = this.b.R, up = hills(dir.x * r, dir.y * r, dir.z * r, r, cell); if (this.kind === 'gas') return up; let h = 0;     // the gas giants get solid ground: this is a game
    if (demData[k]) h = demAt(demData[k], lat, lon) / 1000; if (this.b.d.sea) { h = relief(k, dir.x * r, dir.y * r, dir.z * r, cell) * 2; return Math.max(0, h + up); }
    h += up + relief(k, dir.x * r, dir.y * r, dir.z * r, cell); return k === 'moon' ? this.level(dir, h) : h;
  }
  level(dir, h) {                                            // people landed where it was flat: no hills of ours there
    const s = nearest(dir, 1100); if (!s) return h; const [f, d] = s, r = this.b.R, c = spot(f), w = 1 - THREE.MathUtils.smoothstep(d, 140, 1100); let b = this.lev?.[f.n]; if (b === undefined) { b = (demData.moon ? demAt(demData.moon, f.la, f.lo) / 1000 : 0) + hills(c[0] * r, c[1] * r, c[2] * r, r, .3) + relief('moon', c[0] * r, c[1] * r, c[2] * r, .3); if (demData.moon) (this.lev ||= {})[f.n] = b; } return h + (b + (h - b) * .035 - h) * w;
  }
  // the radius of the ground at full detail, the same however much of it has been drawn yet: a hollow core is laid out from this (cores/index.js). null until the heights are in
  exact(dir) {
    const b = this.b, k = b.key, u = new V().copy(dir).normalize(), lat = latOf(u), lon = lonOf(u), base = baseRadius(b, u);
    if (k === 'earth') { const s = 2 ** 13, fx = (lon + 180) / 360 * s, fy = mercY(Math.max(-85.05, Math.min(85.05, lat))) * s, t = demTile(13, Math.floor(fx), Math.floor(fy)); if (!t.d) return null; const X = Math.max(0, Math.min(254.99, (fx % 1) * 256 - .5)), Y = Math.max(0, Math.min(254.99, (fy % 1) * 256 - .5)), i = X | 0, j = Y | 0, a = X - i, c = Y - j, Z = t.d; return base + Math.max(0, ((Z[j * 256 + i] * (1 - a) + Z[j * 256 + i + 1] * a) * (1 - c) + (Z[j * 256 + 256 + i] * (1 - a) + Z[j * 256 + 257 + i] * a) * c) / 1000); }
    if (DEM[k] && !demData[k]) { this.wait ||= loadDem(k).catch(() => { }).finally(() => this.wait = null); return null; }
    return base + (this.kind !== 'sun' ? this.height(u, lat, lon, (this.img?.merc ? 2 : 1) * Math.PI * b.R / 2 ** this.maxZ / N, null) : 0);
  }
  // one piece of ground. Returns false while it is not finished: elevation still loading, or out of time (end: when to stop for this frame)
  build(n, end = 1e15) { n.job ??= this.making(n); let r; do r = n.job.next(); while (!r.done && performance.now() < end); if (r.done) n.job = null; return !!r.done && r.value; }
  *making(n) {
    const b = this.b, R = b.R, merc = this.img?.merc, earth = b.key === 'earth', cap = n.cap; let dt = null, dz = 0, ox = 0, oy = 0, ds = 1;
    if (earth && !cap) { dz = Math.max(0, Math.min(13, n.z - 3)); const s = 2 ** (n.z - dz); dt = demTile(dz, Math.floor(n.x / s), Math.floor(n.y / s)); if (!dt.d) return false; ds = 256 / s; ox = (n.x % s) * ds; oy = (n.y % s) * ds; }
    const g = new THREE.BufferGeometry(), nv = W * W, pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), aG = new Float32Array(nv * 2), aD = new Float32Array(nv * 2), aH = new Float32Array(nv);
    const s = 2 ** n.z, dir = new V(), P = new Float64Array(nv * 3), H = n.h = new Float64Array((N + 1) * (N + 1)); const cell = n.w / N, skirt = Math.max(n.w * .02, .002);
    const dem = (fx, fy) => { const X = Math.max(0, Math.min(254.99, ox + fx * ds - .5)), Y = Math.max(0, Math.min(254.99, oy + fy * ds - .5)), a = X | 0, e = Y | 0, u = X - a, v = Y - e, Z = dt.d; return Math.max(0, ((Z[e * 256 + a] * (1 - u) + Z[e * 256 + a + 1] * u) * (1 - v) + (Z[e * 256 + 256 + a] * (1 - u) + Z[e * 256 + 257 + a] * u) * v) / 1000); };
    const c = dirOf(n.lat, n.lon, new V()); n.hc = cap ? (cap < 0 ? 2.8 : 0) : dt ? dem(.5, .5) : this.height(c, n.lat, n.lon, cell, n); c.multiplyScalar(baseRadius(b, c) + n.hc); n.c = c; let lo = 1e9, hi = -1e9;
    const DM = 8.192, ax = Math.floor(n.lon * D * R / DM) * DM, ay = Math.floor(n.lat * D * R / DM) * DM;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const q = j * W + i, fx = (i - 1) / N, fy = (j - 1) / N; let lat, lon; if (!i && j % 5 === 4) yield;
      if (cap) { lat = cap > 0 ? 90 - fy * 5.2 : -90 + (1 - fy) * 5.2; lon = -180 + (n.x + fx) * 45; lat = Math.max(-89.999, Math.min(89.999, lat)); }
      else if (merc) { lon = (n.x + fx) / s * 360 - 180; lat = mercLat((n.y + fy) / s); } else { lon = (n.x + fx) / s * 180 - 180; lat = Math.max(-89.9999, Math.min(89.9999, 90 - (n.y + fy) / s * 180)); }
      dirOf(lat, lon, dir); let h;
      if (cap) h = cap < 0 ? 2.8 : 0; else if (dt) h = dem(fx, fy);
      else h = this.height(dir, lat, lon, cell, n);
      // Keep Earth's coarse & fine terrain tiles flush at sea level under native NYC so Hudson/East River & Manhattan relief never clip
      if (earth && !cap && lat > 40.25 && lat < 41.30 && lon > -74.55 && lon < -73.45) {
        const pad = n.z < 10 ? 0.35 : 0.025;
        const dy = lat < 40.665 ? (40.665 - lat) / pad : lat > 40.895 ? (lat - 40.895) / pad : 0;
        const dx = lon < -74.060 ? (-74.060 - lon) / (pad * 1.2) : lon > -73.880 ? (lon - -73.880) / (pad * 1.2) : 0;
        const t = Math.min(1, Math.hypot(dx, dy));
        if (t < 1) h *= t * t * (3 - 2 * t);
      }
      aH[q] = h; const r = baseRadius(b, dir) + h; P[q * 3] = dir.x * r - c.x; P[q * 3 + 1] = dir.y * r - c.y; P[q * 3 + 2] = dir.z * r - c.z;
      if (i > 0 && j > 0 && i < W - 1 && j < W - 1) { H[(j - 1) * (N + 1) + i - 1] = r; lo = Math.min(lo, h); hi = Math.max(hi, h); }
      const ci = Math.max(1, Math.min(W - 2, i)), cj = Math.max(1, Math.min(W - 2, j)); uv[q * 2] = (ci - 1) / N; uv[q * 2 + 1] = (cj - 1) / N; aG[q * 2] = (lon + 180) / 360; aG[q * 2 + 1] = (90 - lat) / 180; aD[q * 2] = (lon * D * R - ax) * 1000; aD[q * 2 + 1] = (lat * D * R - ay) * 1000;
    }
    const up = new V(), e1 = new V(), e2 = new V(), nn = new V(); let rad = 0;
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const q = j * W + i, ci = Math.max(1, Math.min(W - 2, i)), cj = Math.max(1, Math.min(W - 2, j)), m = cj * W + ci; const a = m * 3; if (!i && j % 12 === 11) yield;
      e1.set(P[a + 3] - P[a - 3], P[a + 4] - P[a - 2], P[a + 5] - P[a - 1]); e2.set(P[a - W * 3] - P[a + W * 3], P[a - W * 3 + 1] - P[a + W * 3 + 1], P[a - W * 3 + 2] - P[a + W * 3 + 2]); nn.crossVectors(e1, e2).normalize();
      up.set(P[a] + c.x, P[a + 1] + c.y, P[a + 2] + c.z).normalize(); if (!(nn.dot(up) > .05)) nn.copy(up); if (cap) nn.copy(up); nor[q * 3] = nn.x; nor[q * 3 + 1] = nn.y; nor[q * 3 + 2] = nn.z;
      const k = m !== q ? skirt : 0; pos[q * 3] = P[a] - up.x * k; pos[q * 3 + 1] = P[a + 1] - up.y * k; pos[q * 3 + 2] = P[a + 2] - up.z * k; rad = Math.max(rad, Math.hypot(P[a], P[a + 1], P[a + 2]));
      if (m !== q) { aG[q * 2] = aG[m * 2]; aG[q * 2 + 1] = aG[m * 2 + 1]; aD[q * 2] = aD[m * 2]; aD[q * 2 + 1] = aD[m * 2 + 1]; }
    }
    n.rad = rad; n.hi = hi; g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aG', new THREE.BufferAttribute(aG, 2)); g.setAttribute('aDet', new THREE.BufferAttribute(aD, 2)); g.setAttribute('aH', new THREE.BufferAttribute(aH, 1)); g.setIndex(indices()); g.boundingSphere = new THREE.Sphere(new V(), rad);
    const u = { ...this.u, uTile: { value: white() }, uTileT: { value: new THREE.Vector4(0, 0, 1, 1) }, uTileOn: { value: 0 }, uTileB: { value: white() }, uTileBT: { value: new THREE.Vector4(0, 0, 1, 1) }, uMatch: { value: 0 }, uMatchL: { value: 0 }, uHole: { value: white() }, uHoleOn: { value: 0 }, ...(earth ? { uRoad: { value: white() }, uRoadT: { value: new THREE.Vector4(0, 0, 1, 1) }, uRoadOn: { value: 0 } } : {}) };
    n.mesh = new THREE.Mesh(g, this.mat(false, u)); n.mesh.position.copy(c); still(n.mesh); n.mesh.visible = false; n.mesh.renderOrder = 1; this.tiles.add(n.mesh); this.count++;
    if (this.img && !cap && n.z >= this.img.min && n.z <= this.img.max) reqImg(n, this.img.url(n.z, n.x, n.y));
    if (earth && !cap && n.z > this.img.max) { n.src = n.z > this.img.max + 1 && n.p?.src !== undefined ? n.p.src : aerial(n.lat, n.lon); if (n.src && n.z <= n.src.max) reqImg(n, n.src.u(n.z, n.x, n.y), 1); }
    return true;
  }
  node(z, x, y, p, cap = 0) {
    const s = 2 ** z, R = this.b.R; const n = { z, x, y, p, cap, kids: null, mesh: null, img: null, seen: 0 };
    if (cap) { n.lat = cap * 87.4; n.lon = -180 + (x + .5) * 45; n.w = 580; n.rad = 900; } else if (this.img?.merc) { n.lon = (x + .5) / s * 360 - 180; const a = mercLat(y / s), b = mercLat((y + 1) / s); n.lat = (a + b) / 2; n.w = 2 * Math.PI * R / s * Math.max(.09, Math.cos(n.lat * D)); n.rad = 2 * Math.PI * R / s * .75; } else { n.lon = (x + .5) / s * 180 - 180; n.lat = 90 - (y + .5) / s * 180; n.w = Math.PI * R / s; n.rad = n.w * .75; }
    n.c = dirOf(n.lat, n.lon, new V()); n.hc = p?.hc || 0; n.c.multiplyScalar(baseRadius(this.b, n.c) + n.hc); n.hi = 0; return n;
  }
  makeRoots() { this.roots = []; if (this.img?.merc) { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) this.roots.push(this.node(2, x, y, null)); for (let x = 0; x < 8; x++) this.roots.push(this.node(0, x, 0, null, 1), this.node(0, x, 0, null, -1)); } else for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) this.roots.push(this.node(2, x, y, null)); }
  // cam: camera position in body-fixed km, fr: frustum test fn
  updateTiles(cam, see, now) {
    if (!this.roots) this.makeRoots(); this.queue.length = 0; const R = this.b.R, cl = cam.length(), alt = Math.max(.002, cl - baseRadius(this.b, tmpA.copy(cam).normalize())); const hor = Math.sqrt(Math.max(0, cl * cl - R * R)) + Math.sqrt(2 * R * 10) * (this.kind === 'sun' ? .2 : 1);
    const draw = [], maxZ = this.maxZ; let ok = true;
    const walk = n => {
      n.seen = now; const dx = cam.x - n.c.x, dy = cam.y - n.c.y, dz = cam.z - n.c.z, dc = Math.sqrt(dx * dx + dy * dy + dz * dz), d = Math.max(dc - n.rad, alt * .8);
      if (!n.mesh) { this.queue.push([d / n.w * 1e-6 - 1, n]); return false; }          // the big squares first: nothing is drawn until they are there, and after a fast landing the small near ones would push them back for ever
      const vis = d < hor && see(n.c, n.rad); if (!vis) { return true; }
      if (n.z < maxZ && !n.cap && d < n.w * Q.sse) {
        if (!n.kids) n.kids = [0, 1, 2, 3].map(i => this.node(n.z + 1, n.x * 2 + (i & 1), n.y * 2 + (i >> 1), n));
        let ready = true; for (const k of n.kids) if (!k.mesh) { ready = false; k.seen = now; this.queue.push([d / n.w, k]); }
        if (ready) { for (const k of n.kids) walk(k); return true; }
      }
      draw.push(n); return true;
    };
    for (const r of this.roots) if (!walk(r)) ok = false;
    this.queue.sort((a, b) => a[0] - b[0]); const t0 = performance.now(), end = t0 + (ok ? Math.max(2, Math.min(4, (now - (this.lt || 0)) * .22)) : 7); this.lt = now; let built = 0; for (const [, n] of this.queue) { if (built >= Q.perFrame || performance.now() > end) break; if (this.build(n, end)) built++; }
    if (ok) { for (const m of this.tiles.children) m.visible = false; for (const n of draw) { n.mesh.visible = true; this.skin(n); } this.drawn = draw; } this.ready = ok;
    if (this.count > Q.maxTiles && now - (this.gc || 0) > 800) { this.gc = now; const prune = n => { if (!n.kids) return; for (const k of n.kids) prune(k); if (n.kids.every(k => !k.kids && now - k.seen > 4000)) { n.kids.forEach(k => this.kill(k)); n.kids = null; } }; this.roots.forEach(prune); }
    return ok;
  }
  skin(n) {                                             // use own imagery, or the closest ancestor's
    if (this.city && !n.cap) { const u = n.mesh.material.uniforms, k = n.z - 14, r = k >= 0 && this.city.on ? this.city.road(n.x >> k, n.y >> k) : null; if (!r) u.uRoadOn.value = 0; else if (u.uRoad.value !== r.road || !u.uRoadOn.value) { const s = 1 / 2 ** k; u.uRoad.value = r.road; u.uRoadT.value.set((n.x % 2 ** k) * s, (n.y % 2 ** k) * s, s, s); u.uRoadOn.value = 1 + r.yel; } }          // the streets
    if (!this.img || n.cap) return; const u = n.mesh.material.uniforms; let a = n, sx = 0, sy = 0, k = 1; while (a && !a.img) { sx = (sx + (a.x & 1)) / 2; sy = (sy + (a.y & 1)) / 2; k /= 2; a = a.p; }
    if (!a) { u.uTileOn.value = 0; return; } if (u.uTile.value !== a.img) { u.uTile.value = a.img; u.uTileT.value.set(sx, sy, k, k);
      let c = a, bx = sx, by = sy, m = k; if (a.z > this.img.max) { while (c && (!c.img || c.z > this.img.max)) { bx = (bx + (c.x & 1)) / 2; by = (by + (c.y & 1)) / 2; m /= 2; c = c.p; } } else c = null; u.uMatch.value = c ? 1 : 0; if (c) { u.uTileB.value = c.img; u.uTileBT.value.set(bx, by, m, m); u.uMatchL.value = Math.max(0, 6 - (a.z - c.z)); } } a.t0 ??= performance.now(); u.uTileOn.value = Math.max(u.uTileOn.value, Math.min(1, (performance.now() - a.t0) / 500));      // a photo fades in once. A new, smaller tile starts with the photo its parent was already showing
  }
  kill(n) { n.dead = true; if (n.mesh) { this.tiles.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh.material.dispose(); n.mesh = null; this.count--; } if (n.hole) { n.hole.dispose(); n.hole = null; } if (n.img) { n.img.dispose(); n.img.image?.close?.(); n.img = null; } }
  drop() { if (!this.roots) return; const f = n => { if (n.kids) n.kids.forEach(f); this.kill(n); }; this.roots.forEach(f); this.roots = null; this.drawn = null; this.ready = false; }
  // radius (km) of the visible ground under a body-fixed direction
  // (a full position, not just a direction, also lands on roofs and on the floor of a hole. min: holes smaller than this do not count, km)
  dugAt(p) { const F = this.dig; if (!F?.list.length) return false; const l = p.length(), T = this.terrain(p) - 1e-6; return l < T + .0015 && !!F.at(p.x / l * T, p.y / l * T, p.z / l * T) || l < T - .0003 && !!(F.at(p.x, p.y, p.z) || F.at(p.x * (1 + 6e-4 / l), p.y * (1 + 6e-4 / l), p.z * (1 + 6e-4 / l))); }   /* feet on the floor of a hole are not in it: look half a metre up too */          // is the ground blown away here? Then a hand made place gives way
  ground(dir, from, min = 0) { const l = dir.length(), s = l > this.b.R * .5 && this.city?.sites.at(dir); if (s && !this.dugAt(dir)) { if (this.dig) this.dig.c = null; const f = s.floor(dir, l, from); return this.city.count ? Math.max(f, this.city.roof(dir, l, from, min)) : f; } let g = this.terrain(dir); if (Math.abs(l - 1) < 1e-9) return g; if (this.dig?.list.length) g = this.dig.ground(dir.x, dir.y, dir.z, g, min); if (this.city?.count || (this.b.key === 'earth' && NYC.isLoaded())) { const h = this.city ? this.city.roof(dir, l, from, min) : NYC.roof(dir, l, from); if (h > g) { if (this.dig) this.dig.c = null; return h; } } return g; }
  // where a place lies in the grid of tiles at one zoom level
  tileAt(dir, z) { const lat = latOf(dir), fx = (lonOf(dir) + 180) / 360, s = 2 ** z; return this.img?.merc ? [fx * s, mercY(Math.max(-85.05, Math.min(85.05, lat))) * s] : [fx * s * 2, (90 - lat) / 180 * s]; }
  cityMat() { return new THREE.ShaderMaterial({ defines: { ...this.def, CITY: 1 }, uniforms: { ...this.u, uTile: { value: white() }, uTileT: { value: new THREE.Vector4(0, 0, 1, 1) }, uTileOn: { value: 0 }, uTileB: { value: white() }, uTileBT: { value: new THREE.Vector4(0, 0, 1, 1) }, uMatch: { value: 0 }, uMatchL: { value: 4 }, uBrick: { value: .12 }, uCG: { value: new THREE.Vector4() }, uCD: { value: new THREE.Vector4() } }, vertexShader: G.SURF_V, fragmentShader: G.SURF_F }); }
  terrain(dir) {
    if (this.b.key === 'earth') { const ns = NYC.surface(dir); if (ns) return ns; }
    const lat = latOf(dir), lon = lonOf(dir), base = baseRadius(this.b, tmpA.copy(dir).normalize());
    if (this.roots && this.ready) {
      let n = null; const merc = this.img?.merc, fx = (lon + 180) / 360, fy = merc ? mercY(Math.max(-85.05, Math.min(85.05, lat))) : (90 - lat) / 180; const at = (z) => merc ? [fx * 2 ** z, fy * 2 ** z] : [fx * 2 ** (z + 1), fy * 2 ** z];
      if (merc && Math.abs(lat) > 85.05) return base + (lat < 0 ? 2.8 : 0);
      let [X, Y] = at(2); n = this.roots.find(r => !r.cap && r.x === Math.floor(X) && r.y === Math.floor(Y)); while (n && n.kids && n.kids.every(k => k.mesh) && !n.mesh?.visible) { [X, Y] = at(n.z + 1); const k = n.kids.find(k => k.x === Math.floor(X) && k.y === Math.floor(Y)); if (!k) break; n = k; }
      if (n && n.h) { [X, Y] = at(n.z); let u = (X - n.x) * N, v = (Y - n.y) * N; u = Math.max(0, Math.min(N - 1e-4, u)); v = Math.max(0, Math.min(N - 1e-4, v)); const i = u | 0, j = v | 0, a = u - i, b = v - j, w = N + 1, h = n.h, A = h[j * w + i], B = h[j * w + i + 1], C = h[(j + 1) * w + i], E = h[(j + 1) * w + i + 1]; const q = a + b <= 1 ? A + (B - A) * a + (C - A) * b : E + (C - E) * (1 - a) + (B - E) * (1 - b); return q - this.sag(n, a, b); }
    }
    return base + (this.kind !== 'sun' && this.b.key !== 'earth' ? this.height(tmpA, lat, lon, .1) : 0);
  }
  sag(n, a, b) { const c = n.w / N; return c * c * (a * (1 - a) + b * (1 - b)) / 2 / this.b.R; }        // flat triangles sit slightly below the true sphere
  update(rel, s, sunDir, camFixed, alt, see, now, time, opt) {
    const b = this.b, R = b.R, u = this.u, g = this.group; g.position.copy(rel).multiplyScalar(1000 * s); g.scale.setScalar(1000 * s); g.quaternion.copy(b.q);
    u.uCam.value.copy(rel).multiplyScalar(-1 / R); u.uInv.value = 1 / (R * 1000 * s); u.uSun.value.copy(sunDir); if (Q.steps < 10) sunTau(u); u.uTime.value = time; u.uNorth.value.set(0, 1, 0).applyQuaternion(b.q); u.uOz.value = opt.oz && b.key === 'earth' ? 1 : (b.key === 'earth' ? .012 : 0);
    u.uDetA.value = this.kind === 'sun' ? THREE.MathUtils.smoothstep(-alt, -6000, -30) : THREE.MathUtils.smoothstep(-alt, -60, -4) * (b.key === 'earth' ? .55 : .9);
    if (this.kind === 'sun') { const k = THREE.MathUtils.smoothstep(-alt, -3000, -20); u.uDetA.value = k; }
    if (this.def.BARE && b.parent && b.type === 'moon') { const e = tmpS.copy(b.parent.loc).sub(b.loc), d = e.length(); e.divideScalar(d); u.uShine.value.set(e.x, e.y, e.z, Math.min(.07, .026 * Math.sqrt((b.parent.R / d) ** 2 / 2.75e-4)) * (1 - e.dot(sunDir)) / 2); }          // light from the planet it goes round
    if (b.key === 'earth') { const n = THREE.MathUtils.smoothstep(alt, 25, 420); u.uNite.value.set(n, 1 - n); }
    if (!this.exp && u.uMap.value.userData?.ready && b.key !== 'earth') { this.exp = 1; const m = u.uMap.value.lum ??= meanLum(u.uMap.value.image); u.uExp.value = Math.max(.34, Math.min(1.5, Math.pow(.17 / m, .72))) * (b.key === 'mercury' ? .6 : 1); }
    u.uMap.value.load?.(); u.uNight.value.load?.(); u.uRingT.value?.load?.(); if (this.cu) { this.cu.uMap.value.load(); this.cu.uFade.value = THREE.MathUtils.clamp((alt + 4) / 16, .25, 1); this.cu.uDetA.value = THREE.MathUtils.smoothstep(-alt, -9000, -900); this.clouds.rotation.y = time * 2e-6; }
    const want = !b.d.bh && alt < (b.d.shape?.near ?? Math.max(R * 1.2, 60)) && !opt.noTiles; let ok = false;
    if (want) { if (!this.active) { this.active = true; if (DEM[b.key] && !demData[b.key]) { this.wait = loadDem(b.key).catch(() => { }).finally(() => this.wait = null); } } this.left = now; if (!this.wait) ok = this.updateTiles(camFixed, see, now); }
    else if (this.active && now - this.left > 8000) { this.active = false; this.drop(); }
    if (b.key === 'earth' && !opt.noTiles && Q.city !== 0) { this.city ??= new City(this, demTile); this.city.update(camFixed, alt, now); NYC.stream(this, camFixed, alt, now); }
    this.tiles.visible = want && ok; this.base.visible = !this.tiles.visible;
  }
}
const meanLum = im => { const c = document.createElement('canvas'); c.width = 64; c.height = 32; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 32); const d = x.getImageData(0, 0, 64, 32).data; let s = 0, w = 0; for (let j = 0; j < 32; j++) { const k = Math.sin((j + .5) / 32 * Math.PI); for (let i = 0; i < 64; i++) { const q = (j * 64 + i) * 4; s += k * (.21 * (d[q] / 255) ** 2.2 + .72 * (d[q + 1] / 255) ** 2.2 + .07 * (d[q + 2] / 255) ** 2.2); w += k; } } return Math.max(.01, s / w); };
const tmpA = new V();
let _w; const white = () => { if (!_w) { _w = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); _w.needsUpdate = true; } return _w; };
let _bg; const baseGeo = () => _bg || (_bg = new THREE.SphereGeometry(1, 160, 96));
export function starColor(T) {                           // blackbody tint, linear rgb, normalised
  const t = Math.max(1500, Math.min(30000, T)) / 100; let r, g, b; if (t <= 66) { r = 255; g = 99.47 * Math.log(t) - 161.12; b = t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04; } else { r = 329.7 * (t - 60) ** -.1332; g = 288.12 * (t - 60) ** -.0755; b = 255; }
  return [r, g, b].map(v => (Math.max(0, Math.min(255, v)) / 255) ** 2.2);
}
export const rich = T => starColor(T || 5800).map((x, i) => T < 7000 ? x ** 1.35 * [1, .93, .82][i] : x);
export { white, latOf, lonOf, dirOf, demData };
