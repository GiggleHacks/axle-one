// gnosis-head.js v2.0 - Planet Gnosis as the approved Mount John planet. From out in space it is drawn by that planet's own shaders, with its
// sky, clouds, ring and snow; underfoot the game's ground takes its shape and colours from the same maps. The maps are read at run time and are never in the repo.
import * as THREE from 'three';
import { ALIENS } from './horde.js';
import { grid, height, spotOf, dirAt, LOOK } from './gnosis-shape.js';
import * as MJ from './gnosis-mj.js';
export const HEAD = { dir: 'gnosis/' };
// The light. From out in space the head keeps the sun of its approved picture. Coming down, that light swings round until it stands well above
// whatever ground you are over, so it is broad day wherever you land: there is no dark side to end up on.
const SUN = new THREE.Vector3(Math.sin(-24 * Math.PI / 180) * Math.cos(25 * Math.PI / 180), Math.sin(25 * Math.PI / 180), Math.cos(-24 * Math.PI / 180) * Math.cos(25 * Math.PI / 180));          // in the head's own axes
const HIGH = [42 * Math.PI / 180, 66 * Math.PI / 180], su = new THREE.Vector3(), st = new THREE.Vector3(), now = new THREE.Vector3(0, 1, 0);
export const low = alt => 1 - THREE.MathUtils.smoothstep(alt, 7, 45);          // 1 on the ground, 0 out in space. alt: km
export function light(eye, alt, q, out = new THREE.Vector3()) {          // eye: where you are, km in the planet's own axes. q: the planet's turn. Gives the way to the sun in space axes
  out.set(-SUN.x, SUN.y, -SUN.z); const k = low(alt); if (look) look.mat.uniforms.uLift.value = k * .95;
  if (k > 0) {
    su.copy(eye).normalize(); const h = su.dot(out), el = Math.max(HIGH[0], Math.min(HIGH[1], Math.asin(Math.max(-1, Math.min(1, h))))); st.copy(out).addScaledVector(su, -h);
    if (st.lengthSq() < 1e-4) st.set(su.y, -su.x, 0); st.normalize().multiplyScalar(Math.cos(el)).addScaledVector(su, Math.sin(el)); out.lerp(st, k); if (out.lengthSq() < 1e-3) out.copy(st); out.normalize();
  }
  return now.copy(out.applyQuaternion(q));
}
const CW = 1024, CH = 512;
let worldsReady = 0, G = null, M = null, ground = null, look = null, dry = null, asked = false; const worlds = new Set();          // nothing is fetched until somebody comes near enough to need it

const data = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height); };
export async function load() {
  if (!ALIENS) return;          // left out of this build: the planet makes do without
  try {
    const at = n => HEAD.dir + n, img = n => new THREE.ImageLoader().loadAsync(at(n));
    const [meta, h, a, z, f] = await Promise.all([fetch(at('meta.json')).then(r => { if (!r.ok) throw new Error('no maps'); return r.json(); }), img('height16.png'), img('albedo.jpg'), img('zones.png'), img('features.png')]);
    M = { meta, h: data(h), a: data(a), z: data(z), f: data(f), img: { a, z, f } };
    G = grid(M); ground = paint(); look = build(); worldsReady = 1; worlds.forEach(dress);
  } catch (e) { console.warn('Gnosis goes without its face:', e.message); }
}

// ---- the colours underfoot: the same picture, laid out by latitude and longitude ----
function paint() {
  const c = document.createElement('canvas'); c.width = CW; c.height = CH; const x = c.getContext('2d'), out = x.createImageData(CW, CH), o = out.data, A = M.a;
  for (let j = 0; j < CH; j++) for (let i = 0; i < CW; i++) {
    const d = dirAt(90 - (j + .5) / CH * 180, -180 + (i + .5) / CW * 360), [, , , u, v] = spotOf(d[0], d[1], d[2]), q = (Math.min(A.height - 1, v * A.height | 0) * A.width + Math.min(A.width - 1, u * A.width | 0)) * 4, p = (j * CW + i) * 4;
    const l = A.data[q] * .3 + A.data[q + 1] * .6 + A.data[q + 2] * .1, t = 122 + l * .42;          // as bright as the Moon everywhere: the hair and beard were nearly black to stand on
    for (let k = 0; k < 3; k++) o[p + k] = Math.max(0, Math.min(255, t + (A.data[q + k] - l) * .8));
    o[p + 3] = 255;
  }
  x.putImageData(out, 0, 0);
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4; t.userData = { ready: true };
  return t;
}
export const darkAt = d => { if (!M) return 0; const [, , , u, v] = spotOf(d.x, d.y, d.z), Z = M.z; return 1 - Z.data[(Math.min(Z.height - 1, v * Z.height | 0) * Z.width + Math.min(Z.width - 1, u * Z.width | 0)) * 4] / 255; };          // how much of the ground this way is hair or beard rather than skin

// ---- from space: the planet's own shaders, with the depth and colour lines this renderer needs ----
// their colours are meant for the screen as they are: undo the game's tone curve, so that it comes out the same after it
const OUT = `
uniform float uTM;
vec3 mjOut(vec3 c){
  const mat3 I = mat3(0.59719,0.07600,0.02840, 0.35458,0.90834,0.13383, 0.04823,0.01566,0.83777), O = mat3(1.60475,-0.10208,-0.00327, -0.53108,1.10813,-0.07276, -0.07367,-0.00605,1.07602);
  vec3 y = clamp(inverse(O) * pow(clamp(c, 0., .93), vec3(2.2)), 0., .98), a = .983729*y - 1., b = .432951*y - .0245786, k = .238081*y + .000090537;
  return max(inverse(I) * ((-b - sqrt(max(b*b - 4.*a*k, 0.))) / (2.*a)), 0.) * .6 / uTM; }
`;
const vert = s => '#include <common>\n#include <logdepthbuf_pars_vertex>\n' + s.replace(/\}\s*$/, '\n#include <logdepthbuf_vertex>\n}\n');
const frag = s => '#include <common>\n#include <logdepthbuf_pars_fragment>\n' + OUT + s.replace('precision highp float;', '').replace('void main() {', 'void main() {\n#include <logdepthbuf_fragment>\n').replace('gl_FragColor = ', 'vec4 mjC = ')
  .replace(/\}\s*$/, 'gl_FragColor = vec4(mjOut(mjC.rgb), mjC.a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}\n');

const RING_V = 'varying vec2 vUv; varying vec3 vWp; void main() { vUv = uv; vWp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const RING_F = `uniform float uOpacity; uniform vec3 uColor, uSunDir; varying vec2 vUv; varying vec3 vWp;
void main() {
  float x = vUv.x, bands = sin(x * 78.0) * 0.25 + sin(x * 23.0 + 1.2) * 0.35 + 0.55, gap = smoothstep(0.03, 0.06, abs(x - 0.58)), edge = smoothstep(0.0, 0.12, x) * smoothstep(1.0, 0.85, x);
  vec3 toSun = normalize(uSunDir); float proj = dot(vWp, toSun), perp = length(vWp - toSun * proj), shadow = (proj < 0.0) ? smoothstep(1.42, 1.78, perp) : 1.0;
  vec3 color = uColor * mix(0.28, 1.05, shadow) * (0.72 + 0.28 * bands);
  gl_FragColor = vec4(color, clamp(bands * gap * edge * uOpacity * 0.82, 0.0, 1.0));
}`;
const NEB_V = 'varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const NEB_F = `uniform float uOpacity; varying vec3 vDir;
void main() { float neb = sin(vDir.x * 4.5 + vDir.y * 3.1) * cos(vDir.z * 3.9) * 0.5 + 0.5; vec3 color = mix(vec3(0.08, 0.02, 0.14), vec3(0.02, 0.09, 0.16), neb) * 0.65;
  gl_FragColor = vec4(color, uOpacity); }`;

const flakes = (n, place, size, opacity) => {          // white points, a few pixels each
  const p = new Float32Array(n * 3); let seed = 4201; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < n; i++) place(p, i * 3, rnd);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const q = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xe6f2ff, size, sizeAttenuation: false, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); q.frustumCulled = false; return q;
};

function build() {
  const tex = img => { const t = new THREE.Texture(img); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const sun = SUN.clone();
  const world = sun.clone(), air = new THREE.Color('#7eb7f5'), tm = { value: 1 }, time = { value: 0 };
  const num = o => Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));
  const mat = new THREE.ShaderMaterial({ vertexShader: vert(MJ.PLANET_VERT), fragmentShader: frag(MJ.PLANET_FRAG), uniforms: {
    uAlbedo: { value: tex(M.img.a) }, uZones: { value: tex(M.img.z) }, uFeatures: { value: tex(M.img.f) }, uSunDir: { value: world }, uSunColor: { value: new THREE.Color('#fff2dc').multiplyScalar(1.16) }, uAtmoColor: { value: air }, uTM: tm, uTime: time,
    ...num({ uSnowLine: .71, uCrag: 1.04, uStrata: .91, uContrast: 1.12, uEyeSheen: 1, uRoundness: 0, uFaceProtect: .75, uReliefScale: 1, uNoseBoost: 1, uLikeness: 1, uFaceClarity: .5, uPreset: 3, uAmbient: .52, uLift: 0, uExposure: 1.05, uTopoOpacity: 0, uCityLights: 0 }) } });
  const geo = MJ.buildPlanetGeometry(M.h, M.z, M.f, 320, 160, true, M.meta), shell = MJ.buildPlanetGeometry(M.h, M.z, M.f, 88, 44, false, M.meta);
  const clear = { transparent: true, depthWrite: false };
  const atmoGeo = new THREE.SphereGeometry(2.55, 64, 48); atmoGeo.scale(.95, 1.12, 1.04);
  const atmo = new THREE.ShaderMaterial({ vertexShader: vert(MJ.ATMO_VERT), fragmentShader: frag(MJ.ATMO_FRAG), side: THREE.BackSide, blending: THREE.AdditiveBlending, ...clear, uniforms: { uSunDir: { value: world }, uAtmoColor: { value: air }, uOpacity: { value: 1.46 }, uTM: tm } });
  const cloud = new THREE.ShaderMaterial({ vertexShader: vert(MJ.CLOUD_VERT), fragmentShader: frag(MJ.CLOUD_FRAG), ...clear, uniforms: { uSunDir: { value: world }, uRoundness: { value: 0 }, uOpacity: { value: .75 }, uTime: time, uTM: tm } });
  const ringGeo = new THREE.RingGeometry(2.35, 3.65, 128); { const p = ringGeo.attributes.position, uv = ringGeo.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 2.35) / 1.3, .5); }
  ringGeo.rotateX(-Math.PI / 2); ringGeo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(0, -.34, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(.28, 0, -.28)), new THREE.Vector3(1, 1, 1)));
  const ring = new THREE.ShaderMaterial({ vertexShader: vert(RING_V), fragmentShader: frag(RING_F), side: THREE.DoubleSide, ...clear, uniforms: { uOpacity: { value: .79 }, uColor: { value: air.clone().lerp(new THREE.Color('#dbe4f0'), .65) }, uSunDir: { value: sun }, uTM: tm } });
  const neb = new THREE.ShaderMaterial({ vertexShader: vert(NEB_V), fragmentShader: frag(NEB_F), side: THREE.BackSide, blending: THREE.AdditiveBlending, ...clear, uniforms: { uOpacity: { value: 0 }, uTM: tm } });
  return { mat, geo, shell, atmoGeo, atmo, cloud, ringGeo, ring, neb, sun, world, tm, time };
}

// the pieces round the planet, and what keeps them in step: the sun turning with the head, the air thinning into the ground, snow around whoever is standing there
function surround(P, k) {
  const L = look, hold = new THREE.Group(); hold.scale.setScalar(k); hold.rotation.y = Math.PI; P.group.add(hold);          // the viewer's own axes and units
  const mesh = (g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; hold.add(o); return o; };
  mesh(new THREE.SphereGeometry(9, 32, 20), L.neb, -1);
  const air = mesh(L.atmoGeo, L.atmo, 3); air.scale.set(LOOK.headWidth, LOOK.headHeight, 1);
  mesh(L.ringGeo, L.ring, 2);
  const dust = flakes(900, (p, i, rnd) => { const r = 2 + rnd() * 2.2, th = rnd() * Math.PI * 2, ph = Math.acos(2 * rnd() - 1); p[i] = r * Math.sin(ph) * Math.cos(th); p[i + 1] = r * Math.cos(ph); p[i + 2] = r * Math.sin(ph) * Math.sin(th); }, 2.2, .65); hold.add(dust);
  const snow = flakes(320, (p, i, rnd) => { p[i] = rnd() * 40 - 20; p[i + 1] = rnd() * 40 - 20; p[i + 2] = rnd() * 40 - 20; }, 2.4, .8), fall = new THREE.Group(), box = new THREE.Group();          // snow in 40 m blocks, in metres, three stacked so that it never runs out
  for (const y of [-40, 0, 40]) { const q = snow.clone(); q.position.y = y; fall.add(q); } box.scale.setScalar(.001); box.add(fall); P.group.add(box);
  const q = new THREE.Quaternion(), c = new THREE.Vector3(), eye = new THREE.Vector3(), up = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), smooth = THREE.MathUtils.smoothstep;
  air.onBeforeRender = (renderer, scene, camera) => {
    const t = performance.now() / 1000; L.time.value = t; L.tm.value = renderer.toneMappingExposure;
    L.world.copy(now); hold.getWorldQuaternion(q); L.sun.copy(now).applyQuaternion(q.invert());
    hold.getWorldPosition(c); const unit = hold.getWorldScale(up).x, d = camera.position.distanceTo(c) / (unit || 1);          // how far out the eye is, in the viewer's units
    L.atmo.uniforms.uOpacity.value = 1.46 * (.12 + .88 * smooth(d, 1.9, 3.2)) * smooth(d, 1.45, 1.75);
    L.neb.uniforms.uOpacity.value = (1 - smooth(d, 6, 9)) * smooth(d, 1.5, 1.9);
    const showOuter = d > 1.9;
    dust.rotation.set(Math.sin(t * .08) * .08, t * .05, 0); dust.visible = showOuter;
    fall.position.y = 20 - (t * 1.4) % 40;
    eye.copy(camera.position); P.group.worldToLocal(eye); box.position.copy(eye); box.quaternion.setFromUnitVectors(Y, up.copy(eye).normalize()); box.visible = d < 1.9 && d > 0.85;
  };
}
function dress(P) {          // give a Planet its shape and its two looks: the head seen from space, the ground underfoot through height()
  P.u.uAmb.value = .42; P.exp = 1; P.u.uExp.value = 1; P.u.uTint.value.set(1, 1, 1);
  if (ground) P.u.uMap.value = ground;
  if (look) {
    const k = P.b.R / G.mean;          // one unit of the viewer's, in km
    P.base.geometry = look.geo; P.base.material = look.mat; P.base.scale.set(k * LOOK.headWidth, k * LOOK.headHeight, k); P.base.rotation.y = Math.PI;
    const clouds = new THREE.Mesh(look.shell, look.cloud); clouds.frustumCulled = false; clouds.renderOrder = 4; P.base.add(clouds);
    surround(P, k);
  } else {
    dry ||= P.base.geometry; const g = new THREE.SphereGeometry(1, 256, 192), a = g.attributes.position, R = P.b.R, d = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) { d.fromBufferAttribute(a, i).normalize(); const k = 1 + height(G, d.x, d.y, d.z, R, .7) / R; a.setXYZ(i, d.x * k, d.y * k, d.z * k); }
    g.computeVertexNormals(); if (P.base.geometry !== dry) P.base.geometry.dispose(); P.base.geometry = g;
  }
  P.drop();
}
// the head for the star map: 1 across the middle, with his face on it. null while the maps are not there
let model = null; function bust() {
  if (!asked) { asked = true; load(); } if (!G || !M) return null; if (model) return model;
  const g = new THREE.SphereGeometry(1, 96, 72), a = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), k = 1 + height(G, x, y, z, 1, .05), [, , , u, v] = spotOf(x, y, z); a.setXYZ(i, x * k, y * k, z * k); uv.setXY(i, u, v); }
  const id = g.index.array; { const w = 97, U = i => uv.getX(i); for (let i = 0; i < a.count; i++) { const c = i % w; if (c && Math.abs(U(i) - U(i - 1)) > .5) uv.setX(i, U(i) + Math.round(U(i - 1) - U(i))); } void id; }          // no seam down the back of the neck
  g.computeVertexNormals(); const map = new THREE.Texture(M.img.a); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.RepeatWrapping; map.anisotropy = 4; map.needsUpdate = true; return model = { geo: g, map };
}
export const shape = {          // what planet.js asks a world with a shape of its own
  near: 9,          // km: the ground's own squares take over from the head below this
  light, low, bust,
  get ver() { return worldsReady; },          // changes when the real maps have come in and everything has to be laid out again
  height: (x, y, z, R, cell) => height(G, x, y, z, R, cell),
  attach(P) { worlds.add(P); dress(P); if (!asked) { asked = true; load(); } },
};
