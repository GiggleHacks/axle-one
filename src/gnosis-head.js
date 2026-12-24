// gnosis-head.js v1.0 - the head Planet Gnosis is made from, read at run time and never written anywhere: its shape for the ground, its face for the colours.
// A better model later: change HEAD (two files, which way it looks and stands), or make loadHead return { pos, uv, idx, image } from whatever the new file is.
import * as THREE from 'three';
import { ALIENS } from './horde.js';
import { bake, height, noise } from './gnosis-shape.js';
export const HEAD = { bin: 'horde/head.bin', tex: 'horde/head.jpg', front: [0, 0, -1], up: [0, 1, 0] };
const CW = 1024, CH = 512, D = Math.PI / 180;
export async function loadHead() {          // null when the head is left out of this build (ALIENS false) or will not load: the planet makes do without
  if (!ALIENS) return null;
  const [buf, image] = await Promise.all([fetch(HEAD.bin).then(r => { if (!r.ok) throw new Error('no head'); return r.arrayBuffer(); }), new THREE.ImageLoader().loadAsync(HEAD.tex)]);
  const [nv, nt] = new Uint32Array(buf, 0, 2);
  return { pos: new Float32Array(buf, 8, nv * 3), uv: new Float32Array(buf, 8 + nv * 12, nv * 2), idx: new Uint32Array(buf, 8 + nv * 20, nt * 3), image };
}
let G = null, dry = null, asked = false; const worlds = new Set();          // the head is only fetched once somebody comes near enough to need it
const canvas = document.createElement('canvas'); canvas.width = CW; canvas.height = CH; const cx = canvas.getContext('2d', { willReadFrequently: true });
const map = new THREE.CanvasTexture(canvas); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4; map.userData = { ready: true };
let px = null;          // the map as bytes, to ask what grows where
function paint() {          // the face laid over the globe, or painted rock when there is no face
  const out = cx.createImageData(CW, CH), o = out.data; let src = null, iw = 0, ih = 0;
  if (G?.image) { const c = document.createElement('canvas'); iw = c.width = G.image.width; ih = c.height = G.image.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(G.image, 0, 0); src = x.getImageData(0, 0, iw, ih).data; }
  for (let j = 0; j < CH; j++) { const lat = (90 - (j + .5) / CH * 180) * D, c = Math.cos(lat), y = Math.sin(lat); for (let i = 0; i < CW; i++) {
    const k = j * CW + i, q = k * 4, lon = (-180 + (i + .5) / CW * 360) * D, x = c * Math.cos(lon), z = -c * Math.sin(lon), n = noise(x * 14, y * 14, z * 14) * .6 + noise(x * 60, y * 60, z * 60) * .4;
    if (src) { const u = G.uv[k * 2], v = G.uv[k * 2 + 1], X = Math.min(iw - 1, (u - Math.floor(u)) * iw | 0), Y = Math.min(ih - 1, (1 - (v - Math.floor(v))) * ih | 0), s = (Y * iw + X) * 4, m = 1 + n * .14; o[q] = src[s] * m; o[q + 1] = src[s + 1] * m; o[q + 2] = src[s + 2] * m; }
    else { const m = n * .5 + .5; o[q] = 70 + 70 * m; o[q + 1] = 45 + 55 * m; o[q + 2] = 85 + 70 * m; }
    o[q + 3] = 255;
  } }
  cx.putImageData(out, 0, 0); px = o; map.needsUpdate = true;
}
export function colorAt(d) {          // d: a unit direction in the planet's own axes. [r, g, b] 0-255
  if (!px) return [128, 100, 100]; const i = Math.min(CW - 1, ((Math.atan2(-d.z, d.x) / D + 180) / 360 * CW) | 0), j = Math.min(CH - 1, ((90 - Math.asin(Math.max(-1, Math.min(1, d.y))) / D) / 180 * CH) | 0), q = (j * CW + i) * 4; return [px[q], px[q + 1], px[q + 2]];
}
function dress(P) {          // give a Planet its shape and colours: the ball seen from space here, the ground underfoot through height()
  P.u.uMap.value = map; P.u.uTint.value.set(1.25, 1.2, 1.2); P.u.uAmb.value = .11;          // no air, and the back of a head still wants seeing
  const g = (dry ||= P.base.geometry).clone(), a = g.attributes.position, R = P.b.R, d = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) { d.fromBufferAttribute(a, i).normalize(); const k = 1 + height(G, d.x, d.y, d.z, R, .7) / R; a.setXYZ(i, d.x * k, d.y * k, d.z * k); }
  g.computeVertexNormals(); if (P.base.geometry !== dry) P.base.geometry.dispose(); P.base.geometry = g; P.drop();
}
export const shape = {          // what planet.js asks a world with a shape of its own
  height: (x, y, z, R, cell) => height(G, x, y, z, R, cell),
  attach(P) { worlds.add(P); if (!px) paint(); dress(P); if (!asked) { asked = true; load(); } },
};
export async function load() {
  try { const m = await loadHead(); if (m) { G = bake(m.pos, m.uv, m.idx, { front: HEAD.front, up: HEAD.up, w: CW, h: CH }); G.image = m.image; } }
  catch (e) { console.warn('Gnosis goes without its face:', e.message); }
  paint(); worlds.forEach(dress);
}
