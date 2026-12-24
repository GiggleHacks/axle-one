// cave.js v2.0 - what the hollow middle of Planet Gnosis looks like: layered rock terraces, giant glowing mushrooms, crystal arches, stone bridges, a lake round a tower, falls,
// hanging jellyfish plants, little fish in the air and the water, and the living seal at the door. Everything is in the core's own metres (x, z across, y up); gnosis.js puts the group in the world.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { core, segments, wallTop, centre, cellOf, push, rng, base, water as wetAt, deck, ceiling, CELL, THICK, HALF, ANTE, TOWER, LAKE, DOOR, N, E, So, W } from './cave-maze.js';
import { noise } from './gnosis-shape.js';
const V = THREE.Vector3, C3 = THREE.Color, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp;
export const C = core(7); const M = C.m;
export const roomAt = k => { const r = M.rooms.find(r => r.k === k); return centre(M, r.x, r.z); };
export const group = new THREE.Group(); group.visible = false;
export const orbs = [], singers = [];          // the magic things: { x, y, z, used }
export const SEAL = { x: HALF, y: 0, z: 0, hp: 8, mesh: null, burst: 0 };
const T = { value: 0 }, R = rng(99), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V(), s = new V(), col = new C3();
let built = false, fish, fishS = [], swim, swimS = [], critters, critS = [], motes, lanterns, lanternS = [], sealT = { value: 8 }, veil, lights = [];
const pick = L => L[Math.floor(R() * L.length)], rnd = a => (R() * 2 - 1) * a, wet = (x, z) => !!wetAt(C, x, z), height = (x, z) => base(x, z);
// a spot against a wall, out of everybody's way. dry: not in the water
function edge(dry = true) { for (;;) { const x = rnd(HALF - 2), z = rnd(HALF - 2), [a, b] = push(C, x, z, height(x, z), 2); if (Math.hypot(a - x, b - z) > .05 && !(dry && wet(a, b)) && Math.hypot(x, z) > TOWER.r + 2) return [a + (x - a) * .35, b + (z - b) * .35]; } }
function paint(g, fn) { const a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { fn(col, a.getX(i), a.getY(i), a.getZ(i)); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
const strata = (c, x, y, z) => { const b = Math.sin(y * 2.6 + noise(x * .25, y * .2, z * .25) * 3.5), n = noise(x * 1.3, y * 1.3, z * 1.3) * .12; c.setRGB(.2 + b * .07 + n * .5, .11 + b * .045 + n * .35, .065 + b * .022 + n * .2); };
const rock = () => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .93, emissive: 0x160a10, emissiveIntensity: 1 });
const glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
function sway(mat, amp) { mat.onBeforeCompile = sh => { sh.uniforms.uT = T; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float ph = instanceMatrix[3].x*.7 + instanceMatrix[3].z*1.3; float k = ${amp.toFixed(4)}*position.y*position.y; transformed.x += sin(uT*1.1+ph+position.y*2.2)*k; transformed.z += cos(uT*.8+ph+position.y*1.7)*k;`); }; mat.customProgramCacheKey = () => 'sway' + amp; return mat; }
function many(geo, mat, n, each) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; for (let i = 0; i < n; i++) { e.set(0, 0, 0); s.set(1, 1, 1); p.set(0, 0, 0); col.setRGB(1, 1, 1); each(i); m.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); m.setColorAt(i, col); } m.frustumCulled = false; group.add(m); return m; }
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); return o; };
const SHROOM = [[.35, .55, 2.4], [1.3, .3, 2.2], [2.2, .25, 1.5], [.25, 1.2, 2], [1.9, .5, 2.2]], NEON = [[2.6, .35, 1.6], [1.3, .45, 2.6], [.2, 2, 2.1], [2.5, 1.6, .25], [.25, 2.2, .8]], JELLY = [[2.3, .25, 1.4], [1.7, .35, 2.1], [2.4, .5, .9]];          // pink violet teal gold emerald
const flat = `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 l; void main(){ l = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fx = (body, o = {}) => new THREE.ShaderMaterial({ uniforms: { uT: o.uT || T, uC: { value: new C3(o.c || 0x88ccff) }, uHp: sealT }, vertexShader: flat, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 l; uniform float uT, uHp; uniform vec3 uC;
void main(){
#include <logdepthbuf_fragment>
${body} }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.blend ?? THREE.AdditiveBlending });

function walls() {
  const L = segments(M), shapes = [0, 1, 2].map(v => {
    const g = new THREE.BoxGeometry(CELL + THICK * 1.6, 12, THICK * 2, 24, 20, 1), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), n = noise(x * .45 + v * 9, y * 1.15, z) * .5 + noise(x * 1.6, y * 3.1 + v, z * 2) * .16; a.setXYZ(i, x + noise(y * .9, x, v) * .2, y + (y > 5.9 ? noise(x * .5, v, z) * .9 : 0), z + Math.sign(z) * (n + Math.max(0, -y) / 12 * .5 - .1)); }
    g.computeVertexNormals(); return paint(g, (c, x, y, z) => strata(c, x + v * 11, y, z));
  });
  shapes.forEach((g, v) => { const mine = L.filter((_, i) => i % 3 === v); many(g, rock(), mine.length, i => { const [x0, z0, x1, z1] = mine[i], top = wallTop(x0, z0, x1, z1), bot = Math.min(height(x0, z0), height(x1, z1)) - 2.5; p.set((x0 + x1) / 2, (top + bot) / 2, (z0 + z1) / 2); s.y = (top - bot) / 12; e.y = x0 === x1 ? Math.PI / 2 : 0; if (R() < .5) e.y += Math.PI; }); });
}
function ground() {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 240, 240).rotateX(-Math.PI / 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), w = wetAt(C, clamp(x, -HALF, HALF), z); a.setY(i, w ? w.bed - .05 : height(x, z) + noise(x * .5, 0, z * .5) * .07 + noise(x * 2.1, 3, z * 2.1) * .03); }
  g.computeVertexNormals(); paint(g, (c, x, y, z) => { const n = noise(x * .3, 0, z * .3) * .5 + noise(x * 2.5, 1, z * 2.5) * .25, moss = clamp(noise(x * .11, 5, z * .11) * 3 - .7, 0, 1); c.setRGB(.25 + n * .12, .155 + n * .08, .095 + n * .05); c.lerp(TEAL, moss * .7); if (y < height(x, z) - .25) c.multiplyScalar(.5); });
  mesh(g, rock());
  const roof = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 160, 160).rotateX(Math.PI / 2), b = roof.attributes.position;
  for (let i = 0; i < b.count; i++) { const x = b.getX(i), z = b.getZ(i); b.setY(i, ceiling(x, z) + 1 - Math.abs(noise(x * .1, 7, z * .1)) * 5 - Math.abs(noise(x * .45, 2, z * .45)) * 1.4); }
  roof.computeVertexNormals(); mesh(paint(roof, (c, x, y, z) => { strata(c, x, y * 1.1, z); c.multiplyScalar(.6); }), rock());
  // the outer wall of the whole chamber
  for (const [x, z, ry] of [[0, -HALF, 0], [0, HALF, Math.PI], [-HALF, 0, Math.PI / 2], [HALF, -(HALF + ANTE.w) / 2, -Math.PI / 2], [HALF, (HALF + ANTE.w) / 2, -Math.PI / 2]]) {
    const len = x === HALF ? HALF - ANTE.w : HALF * 2, w = new THREE.PlaneGeometry(len, 80, Math.ceil(len), 80).translate(0, 30, 0), u = w.attributes.position; for (let i = 0; i < u.count; i++) u.setZ(i, noise(u.getX(i) * .15 + ry * 9, u.getY(i) * .5, 3) * 1.6 + noise(u.getX(i) * .9, u.getY(i) * 1.8, ry) * .35); w.computeVertexNormals(); const o = mesh(paint(w, strata), rock()); o.position.set(x, 0, z); o.rotation.y = ry;
  }
  const spike = paint(new THREE.ConeGeometry(1, 1, 7, 4).rotateX(Math.PI).translate(0, -.5, 0), (c, x, y, z) => { strata(c, x, y * 9, z); c.multiplyScalar(.75); });
  many(spike, rock(), 520, () => { const x = rnd(HALF), z = rnd(HALF), l = .6 + R() * R() * 7; p.set(x, ceiling(x, z) - 1, z); s.set(.2 + l * .12, l, .2 + l * .12); });
  const stone = new THREE.DodecahedronGeometry(1, 1), sp = stone.attributes.position; for (let i = 0; i < sp.count; i++) { p.fromBufferAttribute(sp, i); const k = 1 + noise(p.x * 2, p.y * 2, p.z * 2) * .35; sp.setXYZ(i, p.x * k, p.y * k, p.z * k); } stone.computeVertexNormals(); paint(stone, strata);
  many(stone, rock(), 520, () => { const [x, z] = edge(false), r = .15 + R() * R() * 1.4, w = wetAt(C, x, z); p.set(x, (w ? w.bed : height(x, z)) + r * .2, z); s.set(r, r * .7, r); e.set(R() * TAU, R() * TAU, 0); });
}
const TEAL = new C3(.03, .19, .17);
// a stone bridge: a slab that follows its arch, thick at the feet
function bridges() {
  for (const b of C.bridges) {
    const n = 40, pos = [], idx = [], dx = b.b[0] - b.a[0], dz = b.b[2] - b.a[2], l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l;
    for (let i = 0; i <= n; i++) { const t = i / n, x = b.a[0] + dx * t, z = b.a[2] + dz * t, y = deck(b, t), thick = .7 + Math.abs(t - .5) ** 3 * 14 + Math.abs(noise(x, y, z)) * .7, w = b.w / 2 + noise(x * .7, z * .7, 1) * .4 + .15; for (const [o, h] of [[-w, 0], [w, 0], [w * .7, -thick], [-w * .7, -thick]]) pos.push(x + sx * o, y + h, z + sz * o); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, c = i * 4 + (k + 1) % 4; idx.push(a, c, a + 4, c, c + 4, a + 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); paint(f, (c, x, y, z) => { strata(c, x, y * 1.6, z); c.multiplyScalar(1.25); }); const m = rock(); m.side = THREE.DoubleSide; mesh(f, m);
  }
  // the tower in the middle, and the ring of gold round the vault on top of it
  const t = new THREE.CylinderGeometry(TOWER.r, TOWER.r * 1.18, TOWER.h + 4, 40, 24), a = t.attributes.position;
  for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); if (Math.hypot(p.x, p.z) > 1) { const k = 1 + noise(p.x * .4, p.y * 1.3, p.z * .4) * .06; a.setXYZ(i, p.x * k, p.y, p.z * k); } }
  t.computeVertexNormals(); mesh(paint(t, strata), rock()).position.y = (TOWER.h - 4) / 2;
  mesh(new THREE.TorusGeometry(TOWER.r - .9, .09, 6, 64).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new C3(3, 2.1, .5) })).position.y = TOWER.h + .1;
}
function flora() {
  const stem = paint(new THREE.CylinderGeometry(.07, .14, 1, 9, 6).translate(0, .5, 0), (c, x, y) => c.setRGB(.25 + y * y * .5, .2 + y * .25, .45 + y * .8));
  const cap = mergeGeometries([paint(new THREE.SphereGeometry(1, 24, 8, 0, TAU, 0, Math.PI / 2).scale(1, .55, 1), (c, x, y, z) => { const spot = noise(x * 7, y * 7, z * 7) > .38 ? 1.9 : 1; c.setScalar((.22 + (1 - y * 1.8) * .55) * spot); }), paint(new THREE.RingGeometry(.12, .99, 24, 1).rotateX(Math.PI / 2), (c, x, y, z) => c.setScalar(.35 + Math.abs(Math.sin(Math.atan2(z, x) * 22)) * .65))]);
  const L = []; for (let i = 0; i < 420; i++) { let x, z; if (i < 70) { const c = roomAt('grove'); x = c[0] + rnd(20); z = c[1] + rnd(20); } else [x, z] = edge(); const h = i < 26 ? 9 + R() * 15 : i < 90 ? 2.5 + R() * 4 : .25 + R() * R() * 2; L.push({ x, z, h, c: pick(SHROOM), tx: rnd(.15), tz: rnd(.15) }); }
  many(stem, glow(), L.length, i => { const o = L[i], k = .35 + o.h * .28; p.set(o.x, height(o.x, o.z) - .1, o.z); e.set(o.tx, 0, o.tz); s.set(k, o.h, k); col.setRGB(...o.c).multiplyScalar(.5); });
  many(cap, glow({ side: THREE.DoubleSide }), L.length, i => { const o = L[i]; p.set(0, o.h, 0).applyEuler(e.set(o.tx, 0, o.tz)); p.x += o.x; p.z += o.z; p.y += height(o.x, o.z) - .1; const r = .22 + o.h * .3; s.set(r, r, r); col.setRGB(...o.c).multiplyScalar(.85); });
  // the caps you can stand on: flat on top, exactly as high as the floor says. The bouncy ones are fat and bright
  const top = paint(new THREE.CylinderGeometry(1, .72, .7, 32, 2).translate(0, -.36, 0), (c, x, y, z) => { const r = Math.hypot(x, z), spot = noise(x * 5, 2, z * 5) > .34 ? 1.8 : 1; c.setScalar(y > -.05 ? (.35 + r * r * .5) * spot : .3 + Math.abs(Math.sin(Math.atan2(z, x) * 26)) * .4); });
  many(top, glow(), C.pads.length, i => { const o = C.pads[i]; p.set(o.x, o.y, o.z); s.set(o.r, o.bounce ? 1.3 : 1, o.r); col.setRGB(...(o.bounce ? pick([[2.6, .5, 1.5], [.7, 2.3, .6]]) : pick(SHROOM))).multiplyScalar(.8); });
  many(stem, glow(), C.pads.length, i => { const o = C.pads[i], g = height(o.x, o.z); p.set(o.x, g - .2, o.z); const k = o.bounce ? 5 : 8; s.set(k, o.y - g - .2, k); col.setRGB(.55, .35, .8); });
  // jellyfish umbrellas trailing threads: off the wall tops and the dome
  const bell = paint(new THREE.SphereGeometry(.55, 20, 7, 0, TAU, 0, Math.PI / 2).scale(1, .8, 1).translate(0, -1, 0), (c, x, y, z) => c.setScalar(.35 + Math.abs(Math.sin(Math.atan2(z, x) * 8)) * .45 + (y < -.95 ? .5 : 0)));
  const parts = [bell, paint(new THREE.CylinderGeometry(.015, .015, 1, 4, 3).translate(0, -.5, 0), c => c.setScalar(.3))];
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, l = .8 + (i % 3) * .45; parts.push(paint(new THREE.CylinderGeometry(.012, .004, l, 4, 8).translate(Math.cos(a) * .47, -1 - l / 2, Math.sin(a) * .47), (c, x, y) => c.setScalar(.95 + (y + 1) * .3))); }
  const walls_ = segments(M);
  many(mergeGeometries(parts), sway(glow({ side: THREE.DoubleSide, transparent: true, opacity: .88 }), .03), 240, i => { let x, z, y, k = .7 + R() * R() * 2.4; if (i < 190) { const [x0, z0, x1, z1] = pick(walls_), t = R(); x = x0 + (x1 - x0) * t + rnd(1.6); z = z0 + (z1 - z0) * t + rnd(1.6); y = wallTop(x0, z0, x1, z1) + .3; } else { x = rnd(45); z = rnd(45); k *= 1.8; y = ceiling(x, z) - 4 - R() * 8; } p.set(x, y, z); s.set(k, k, k); col.setRGB(...pick(JELLY)); });
  // white tentacle plants and teal feathers underfoot, vines down the walls
  const tuft = (n, len, bend, fn) => mergeGeometries(Array.from({ length: n }, (_, i) => { const g = new THREE.CylinderGeometry(.006, .035, len, 4, 7).translate(0, len / 2, 0), a = g.attributes.position, t = i / n * TAU, out = .15 + (i % 3) * .14; for (let k = 0; k < a.count; k++) { const u = a.getY(k) / len; a.setXYZ(k, a.getX(k) + Math.cos(t) * u * u * out * bend, a.getY(k) * (1 - u * u * .25), a.getZ(k) + Math.sin(t) * u * u * out * bend); } return paint(g, fn); }));
  const plant = (lo, hi) => () => { const [x, z] = edge(); const k = lo + R() * (hi - lo); p.set(x, height(x, z), z); s.set(k, k, k); e.y = R() * TAU; };
  many(tuft(12, 1.2, 2.2, (c, x, y) => c.setRGB(.3 + y * y, .35 + y * y, .55 + y * y)), sway(glow(), .1), 260, plant(.5, 1.6));
  many(tuft(18, .8, 1.3, (c, x, y) => c.setRGB(.02, .25 + y * 1.4, .25 + y * 1.1)), sway(glow(), .12), 340, plant(.5, 1.8));
  many(tuft(7, 3, .5, (c, x, y) => c.setRGB(.05, .3 + y * .18, .3)), sway(glow(), .02), 260, () => { const [x0, z0, x1, z1] = pick(walls_), t = R(), side = R() < .5 ? -1.3 : 1.3; p.set(x0 + (x1 - x0) * t + (x0 === x1 ? side : 0), wallTop(x0, z0, x1, z1), z0 + (z1 - z0) * t + (z0 === z1 ? side : 0)); e.x = Math.PI; e.y = R() * TAU; const k = .7 + R() * 1.4; s.set(1.4, k, 1.4); });
  // old roots humping out of the floor, for the little animals to dart between
  const root = paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.4, -.2, 0], [-.7, .55, .25], [0, .3, -.2], [.7, .75, .1], [1.4, -.2, 0]].map(v => new V(...v))), 40, .11, 6), strata);
  many(root, rock(), 300, () => { const [x, z] = edge(), k = .6 + R() * 1.8; p.set(x, height(x, z), z); s.set(k, k * (.6 + R()), k); e.y = R() * TAU; });
}
const gemGeo = () => mergeGeometries([paint(new THREE.CylinderGeometry(.34, .5, 1.4, 6, 1).translate(0, .7, 0), (c, x, y) => c.setScalar(.22 + y * .45)).toNonIndexed(), paint(new THREE.ConeGeometry(.34, .55, 6).translate(0, 1.67, 0), c => c.setScalar(1)).toNonIndexed()]);
function crystals() {
  const L = [], clump = (cx, cz, n, big, y) => { const tint = pick(NEON); for (let i = 0; i < n; i++) { const x = cx + rnd(1), z = cz + rnd(1), w = wetAt(C, x, z); L.push({ x, z, y: y ?? (w ? w.bed : height(x, z)) - .1, k: .2 + R() * R() * big, rx: rnd(.55), rz: rnd(.55), c: tint }); } };
  const around = (room, n, big) => { const c = roomAt(room); for (let i = 0; i < n; i++) { const a = R() * TAU, d = 14 + R() * 8; clump(c[0] + Math.cos(a) * d, c[1] + Math.sin(a) * d, 9, big); } };
  around('crystal', 22, 3.6); for (let i = 0; i < 80; i++) clump(...edge(), 5, 1.1); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; clump(Math.cos(a) * (LAKE[1] + 1.5), Math.sin(a) * (LAKE[1] + 1.5), 5, 1.4); }
  for (let i = 0; i < 9; i++) clump(Math.cos(i * .7) * (TOWER.r - 1.2), Math.sin(i * .7) * (TOWER.r - 1.2), 4, .5, TOWER.h);
  const mirror = L.filter(o => { const w = wetAt(C, o.x * 1.04, o.z * 1.04), r = Math.hypot(o.x, o.z); return w && r > 25; });
  const all = [...L, ...mirror.map(o => ({ ...o, mirror: true }))];
  many(gemGeo(), glow({ side: THREE.DoubleSide }), all.length, i => { const o = all[i]; p.set(o.x, o.mirror ? -.4 : o.y, o.z); e.set(o.rx, 0, o.rz); s.set(o.k, o.mirror ? -o.k : o.k, o.k); col.setRGB(...o.c).multiplyScalar(o.mirror ? .4 : .8); });
  // arches of crystal over the ways through, and great ones round the lake
  const A = []; for (let z = 0; z < M.n; z++) for (let x = 0; x < M.n; x++) { const w = M.wall[z * M.n + x], [cx, cz] = centre(M, x, z); if (Math.hypot(cx, cz) < 48) continue; if (!(w & E) && x < M.n - 1 && R() < .17) A.push({ x: cx + CELL / 2, z: cz, ry: Math.PI / 2, r: 6.4, c: pick(NEON) }); if (!(w & So) && z < M.n - 1 && R() < .17) A.push({ x: cx, z: cz + CELL / 2, ry: 0, r: 6.4, c: pick(NEON) }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; A.push({ x: Math.cos(a) * 24, z: Math.sin(a) * 24, ry: -a, r: 13, c: NEON[i] }); }
  many(paint(new THREE.TorusGeometry(1, .045, 5, 40, Math.PI), (c, x, y, z) => c.setScalar(.45 + noise(x * 9, y * 9, z) * .4)), glow(), A.length, i => { const o = A[i]; p.set(o.x, height(o.x, o.z) - .3, o.z); e.y = o.ry; s.set(o.r, o.r * 1.15, o.r); col.setRGB(...o.c); });
  many(gemGeo(), glow({ side: THREE.DoubleSide }), A.length * 10, i => { const o = A[Math.floor(i / 10)], a = (i % 10 + .5) / 10 * Math.PI, c = Math.cos(a) * o.r, k = .25 + R() * .7; p.set(o.x + Math.cos(o.ry) * c, height(o.x, o.z) - .3 + Math.sin(a) * o.r * 1.15, o.z - Math.sin(o.ry) * c); e.set(rnd(3), rnd(3), rnd(3)); s.setScalar(k); col.setRGB(...o.c); });
  // the singing ones: taller than you, and they answer
  for (const k of ['crystal', 'grove', 'spring', 'armory']) for (let n = 0; n < 2; n++) { const c = roomAt(k), x = c[0] + (n ? 9 : -9), z = c[1] + rnd(8), [a, b] = push(C, x, z, height(x, z), 1.5), tint = NEON[singers.length % 5], m = new THREE.Mesh(gemGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, color: new C3(...tint) })); m.position.set(a, height(a, b) - .1, b); m.scale.set(1.1, 2.2 + R(), 1.1); group.add(m); singers.push({ x: a, y: height(a, b) + 1.5, z: b, m, tint, used: -99, note: .7 + singers.length * .11 }); }
}
function water() {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 200, 200).rotateX(-Math.PI / 2), a = g.attributes.position, idx = g.index.array, keep = [];
  for (let i = 0; i < a.count; i++) a.setY(i, height(a.getX(i), a.getZ(i)) - .35);
  for (let i = 0; i < idx.length; i += 3) if ([0, 1, 2].some(k => wet(a.getX(idx[i + k]), a.getZ(idx[i + k])))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(keep); mesh(g, fx(`  float a = sin(l.x*2.3+uT*.9+sin(l.z*1.7-uT*.6)*1.6), b = sin(l.z*2.7-uT*.7+sin(l.x*1.3+uT*.5)*1.8); float line = pow(1.-abs(a+b)*.5, 9.);
  gl_FragColor = vec4(vec3(.01,.08,.13)+vec3(.35,.85,.95)*line*.55, .45+line*.35);`, { blend: THREE.NormalBlending })).renderOrder = 2;
  const fall = fx(`  float x = l.x*5.; float s = sin(x*3.1+sin(x*1.7))*.5+.5; float run = fract(l.y*.45+uT*1.3+sin(x*2.3)*.7); float k = (.22+s*.4)*(.35+smoothstep(.0,.55,run)*smoothstep(1.,.6,run))*smoothstep(3.6,2.,abs(l.x));
  gl_FragColor = vec4(vec3(.3,.7,1.)*k, 1.);`);
  for (const [x, z, ry] of FALLS) { const h = ceiling(x, z) - height(x, z), o = mesh(new THREE.PlaneGeometry(7.2, h).translate(0, h / 2, 0), fall); o.position.set(x, height(x, z) - .4, z); o.rotation.y = ry; }
  const shaft = fx(`  float k = smoothstep(-.5,.5,l.y/30.); float ray = .7+.3*sin(atan(l.x,l.z)*9.+uT*.4); gl_FragColor = vec4(uC*(.03+k*k*.16)*ray, 1.);`, { c: 0xbcd4ff });
  for (const [x, z, r] of [[0, 0, 4], [...roomAt('crystal'), 2.6], [...roomAt('grove'), 2], [...roomAt('spring'), 2.2], [HALF + 26, 0, 1.6]]) { const h = ceiling(x, z) - height(x, z), o = mesh(new THREE.CylinderGeometry(r * .7, r * 1.6, 30, 24, 1, true), shaft); o.position.set(x, height(x, z) + h - 15, z); if (x > HALF) { o.scale.y = h / 30; o.position.y = height(x, z) + h / 2; } mesh(new THREE.CircleGeometry(r * .7, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new C3(2.2, 2.6, 3.4) })).position.set(x, height(x, z) + h - 1.2, z); }
}
const IN = THICK + 1.9;          // metres the curtain of a fall hangs off the outer wall: room behind it for something worth taking
export const FALLS = [[-HALF + IN, 0, Math.PI / 2], [0, -HALF + IN, 0], [0, HALF - IN, Math.PI]];
function mouths() {          // the ways in from outside: a dark throat in a ring of red light. The east one is the seal
  M.mouths.forEach(([cx, cz], i) => { if (i === 1) return; const [x, z] = centre(M, cx, cz), out = cx === 0 ? [-1, 0] : cz === 0 ? [0, -1] : [0, 1], g = new THREE.Group(), side = i === 3 ? [0, 1] : [1, 0];
    g.position.set(x + out[0] * (CELL / 2 - .4) + side[0] * 5.6, height(x, z), z + out[1] * (CELL / 2 - .4) + side[1] * 5.6); g.rotation.y = Math.atan2(-out[0], -out[1]);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), new THREE.MeshBasicMaterial({ color: 0x020103 })), ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, .18, 8, 40), new THREE.MeshBasicMaterial({ color: new C3(2.6, .35, .3) })); dark.position.set(0, 2, .2); ring.position.set(0, 2, .25); g.add(dark, ring); group.add(g); });
}
// the sealed room and the seal: a living skin over the door, roots and moss hanging in front of it
function antechamber() {
  const y = height(HALF, 0), L = ANTE.x1 - HALF, slab = (w, h, d, x, py, z) => { const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w), Math.ceil(h), Math.ceil(d)), a = g.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); const n = noise(p.x * .6 + x, p.y * 1.2 + py, p.z * .6 + z) * .3; a.setXYZ(i, p.x + n, p.y + n * .5, p.z + n); } g.computeVertexNormals(); paint(g, strata); mesh(g, rock()).position.set(x, py, z); };
  slab(L, 1, ANTE.w * 2, HALF + L / 2, y - .55, 0); for (const k of [-1, 1]) { slab(L, 16, 1.4, HALF + L / 2, y + 7, k * (ANTE.w + .7)); slab(1.6, 16, ANTE.w - DOOR, HALF, y + 7, k * (ANTE.w + DOOR) / 2); }
  slab(1.4, 16, ANTE.w * 2, ANTE.x1 + .7, y + 7, 0); slab(1.6, 8, DOOR * 2, HALF, y + 13, 0); slab(L, 1, ANTE.w * 2, HALF + L / 2, y + 14.4, 0);
  SEAL.y = y + 4; SEAL.mesh = mesh(new THREE.CircleGeometry(DOOR + .9, 64).rotateY(Math.PI / 2), fx(`  vec2 q = vec2(l.z, l.y); float r = length(q), a = atan(q.y,q.x); float beat = pow(sin(uT*1.9)*.5+.5, 4.);
  float vein = pow(1.-abs(sin(a*7.+sin(r*1.7-uT*.8)*2.2+sin(a*3.+uT*.3))), 7.) + pow(1.-abs(sin(r*3.1-uT*1.4+sin(a*5.)*1.3)), 9.)*.6; float crack = step(.985-.012*(8.-uHp), fract(sin(dot(floor(q*5.),vec2(12.9,78.2)))*43758.5));
  vec3 c = mix(vec3(.12,.02,.14), vec3(.3,.05,.3), beat) + vec3(1.6,.35,1.3)*vein*(.45+beat) + vec3(.2,1.2,.9)*smoothstep(3.4,5.4,r)*.5 + vec3(3.,2.,1.)*crack*step(uHp,7.5); gl_FragColor = vec4(c, .97);`, { blend: THREE.NormalBlending }));
  SEAL.mesh.position.set(HALF, SEAL.y, 0); SEAL.mesh.renderOrder = 3;
  const strand = paint(new THREE.CylinderGeometry(.09, .02, 1, 5, 8).translate(0, -.5, 0), (c, x, y) => c.setRGB(.09, .075 + y * -.05, .05)), moss = paint(new THREE.IcosahedronGeometry(.13, 0), c => c.setRGB(.25, 2, 1.1));
  veil = new THREE.Group(); group.add(veil); const at = (g, m, n, each) => { const o = many(g, m, n, each); veil.add(o); };
  at(strand, sway(rock(), .012), 90, () => { p.set(HALF + .5 + R() * 1.1, y + 6 + R() * 4, rnd(DOOR + 1)); const l = 2 + R() * 5; s.set(1 + R(), l, 1 + R()); });
  at(moss, glow(), 260, () => { const a = R() * TAU, r = DOOR * (.75 + R() * .5); p.set(HALF + .35 + R() * .5, clamp(SEAL.y + Math.sin(a) * r, y, y + 12), Math.cos(a) * r); s.setScalar(.4 + R() * 1.6); });
  const lamp = new THREE.PointLight(0xff5ad0, 60, 34, 1.7); lamp.position.set(HALF + 5, y + 5, 0); group.add(lamp); const back = new THREE.PointLight(0xbfd2ff, 40, 30, 1.7); back.position.set(HALF + 24, y + 8, 0); group.add(back);
}
export function burst() { if (!SEAL.burst) { SEAL.burst = 1e-3; C.open = true; } }
function fauna() {
  const body = paint(new THREE.SphereGeometry(1, 10, 6).scale(.07, .09, .17), (c, x, y) => c.setScalar(.7 + y * 4)), tail = paint(new THREE.ConeGeometry(.08, .12, 4).rotateX(Math.PI / 2).scale(.2, 1, 1).translate(0, 0, -.21), c => c.setScalar(.6)), finny = mergeGeometries([body.toNonIndexed(), tail.toNonIndexed()]);
  const tint = () => col.setRGB(...pick([[2.2, .9, .2], [.3, 1.8, 2.2], [2.2, .4, 1.3], [1.6, 1.9, .4]]));
  fish = many(finny, glow(), 160, tint); for (let i = 0; i < 160; i++) fishS.push({ school: i % 12, a: R() * TAU, r: .5 + R() * 2.6, h: rnd(.8), w: .5 + R() });
  swim = many(finny, glow(), 60, () => tint().multiplyScalar(.7)); for (let i = 0; i < 60; i++) swimS.push({ a: R() * TAU, r: LAKE[0] + 2 + R() * (LAKE[1] - LAKE[0] - 4), y: -1.1 - R() * 1.6, w: (.08 + R() * .12) * (i % 3 ? 1 : -1) });
  const blob = mergeGeometries([paint(new THREE.SphereGeometry(.28, 12, 8).scale(1, .8, 1.15), c => c.setRGB(.25, .8, .6)), paint(new THREE.SphereGeometry(.07, 8, 6).translate(.11, .12, .26), c => c.setRGB(2.5, 2.4, .7)), paint(new THREE.SphereGeometry(.07, 8, 6).translate(-.11, .12, .26), c => c.setRGB(2.5, 2.4, .7))]);
  critters = many(blob, glow(), 60, () => col.setRGB(...pick([[1, 1, 1], [1.8, .7, 1.4], [.9, 1.2, 1.9]])));
  for (let i = 0; i < 60; i++) { const [x, z] = edge(); critS.push({ x, z, a: R() * TAU, t: R() * 3, hop: 0 }); }
  const lamp = mergeGeometries([paint(new THREE.OctahedronGeometry(.22).scale(1, 1.4, 1), (c, x, y) => c.setScalar(1 + y)), paint(new THREE.TorusGeometry(.2, .02, 4, 8).rotateX(Math.PI / 2).translate(0, .3, 0), c => c.setScalar(.3)).toNonIndexed()]);
  lanterns = many(lamp, glow(), 90, () => col.setRGB(...pick([[2.6, 1.4, .4], [2.4, .9, .5], [1.2, 1.6, 2.6]])));
  for (let i = 0; i < 90; i++) { const x = rnd(HALF - 6), z = rnd(HALF - 6); lanternS.push({ x, z, y: height(x, z) + 4.5 + R() * R() * 14, f: R() * TAU }); }
  const n = 2600, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const x = rnd(HALF), z = rnd(HALF); a.set([x, height(x, z) + .3 + R() * 18, z], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); motes = new THREE.Points(g, new THREE.PointsMaterial({ color: new C3(1.2, 1.3, 2.4), size: .08, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; group.add(motes);
}
function magic() {          // orbs that chime when you touch or shoot them
  const spots = [...['grove', 'crystal', 'armory', 'spring'].map(k => [...roomAt(k), 1.5]), [0, 46, 2], [46, 0, 2], [-46, 0, 2], [0, -46, 2], [18, 18, 3.5], [-18, -18, 3.5]];
  spots.forEach(([x, z, h], i) => {
    const c = NEON[i % 5], g = new THREE.Group(), coreM = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 0), new THREE.MeshBasicMaterial({ color: new C3(...c) })), ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .025, 6, 36), coreM.material), y = height(x, z) + h; g.add(coreM, ring); g.position.set(x, y, z); group.add(g); orbs.push({ x, y, z, g, core: coreM, ring, used: -99, note: .75 + (i % 5) * .14 });
  });
}
export function build(scene) {
  if (built) return; built = true; scene.add(group); walls(); ground(); bridges(); flora(); crystals(); water(); mouths(); antechamber(); fauna(); magic();
  group.add(new THREE.HemisphereLight(0x8d74ff, 0x3a1c0c, 1));          // a handful of real lights, the rest only glows
  for (const [x, z, c, i, h] of [[0, 0, 0xcfe0ff, 500, 26], [...roomAt('spring'), 0x35b8ff, 160, 9], [...roomAt('grove'), 0xd04cff, 180, 10], [...roomAt('crystal'), 0x50ffc8, 160, 9], [...roomAt('armory'), 0xff9a48, 130, 8], [-90, 0, 0x6a8cff, 140, 10], [0, 90, 0xff6ab0, 140, 10]]) { const l = new THREE.PointLight(c, i, 70, 1.6); l.position.set(x, height(x, z) + h, z); group.add(l); lights.push(l); }
}
// me: where you are, in core metres. Fish keep their distance, animals dart off. Returns an animal that just took fright, if one did
export function update(dt, t, me) {
  T.value = t % 1000; sealT.value = SEAL.hp;
  for (let i = 0; i < fishS.length; i++) {
    const f = fishS[i], k = f.school, cx = Math.sin(t * .022 * (1 + k * .13) + k * 2.1) * HALF * .75, cz = Math.cos(t * .018 * (1 + k * .09) + k * 4.3) * HALF * .75, a = f.a + t * f.w; let x = cx + Math.cos(a) * f.r, z = cz + Math.sin(a) * f.r, y = base(cx, cz) + 3 + (k % 5) * 2.2 + f.h + Math.sin(t * 1.7 + f.a) * .25;
    if (k < 3) { x = me[0] + Math.sin(t * .2 + k * 2) * 7 + Math.cos(a) * f.r; z = me[2] + Math.cos(t * .17 + k * 2) * 7 + Math.sin(a) * f.r; y = me[1] + 2.4 + k * .8 + f.h; }          // three schools are curious about you
    const dx = x - me[0], dz = z - me[2], d = Math.hypot(dx, dz, y - me[1] - 1.5); if (d < 3) { const o = (3 - d) / Math.max(.2, d); x += dx * o; z += dz * o; y += o * .5; }
    const vx = x - (f.x ?? x), vz = z - (f.z ?? z); f.x = x; f.z = z; e.set(0, Math.atan2(vx, vz), Math.sin(t * 9 + f.a) * .12); p.set(x, y, z); s.setScalar(1); fish.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
  }
  for (let i = 0; i < swimS.length; i++) { const f = swimS[i], a = f.a + t * f.w, r = f.r + Math.sin(t * .7 + f.a) * .8; p.set(Math.cos(a) * r, f.y + Math.sin(t + f.a) * .2, Math.sin(a) * r); e.set(0, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w), Math.sin(t * 7 + f.a) * .15); s.setScalar(1.4); swim.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); }
  fish.instanceMatrix.needsUpdate = swim.instanceMatrix.needsUpdate = true; let startled = null;
  for (let i = 0; i < critS.length; i++) {
    const c = critS[i], d = Math.hypot(c.x - me[0], c.z - me[2]); c.t -= dt; if (c.t <= 0 && c.hop <= 0) { c.t = .3 + R() * 2.5; c.hop = .5; c.a = d < 6 ? Math.atan2(c.x - me[0], c.z - me[2]) : R() * TAU; if (d < 8 && (!startled || d < startled.d)) startled = { d, i }; }
    if (c.hop > 0) { c.hop -= dt; const [x, z] = push(C, c.x + Math.sin(c.a) * dt * 3.5, c.z + Math.cos(c.a) * dt * 3.5, base(c.x, c.z), .5); c.x = x; c.z = z; }
    p.set(c.x, base(c.x, c.z) + .2 + Math.max(0, Math.sin(clamp(c.hop, 0, .5) * TAU)) * .5, c.z); e.set(0, c.a, 0); s.setScalar(1); critters.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
  }
  critters.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < lanternS.length; i++) { const l = lanternS[i]; p.set(l.x + Math.sin(t * .13 + l.f) * 1.5, l.y + Math.sin(t * .6 + l.f) * .5, l.z + Math.cos(t * .11 + l.f) * 1.5); e.set(0, t * .3 + l.f, 0); s.setScalar(1); lanterns.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); } lanterns.instanceMatrix.needsUpdate = true;
  motes.position.set(Math.sin(t * .11) * .8, Math.sin(t * .23) * .5, Math.cos(t * .13) * .8);
  for (const o of orbs) { const hot = t - o.used < 3; o.core.rotation.y = t * (hot ? 9 : 1.1); o.ring.rotation.set(t * .9, t * .6, 0); o.g.position.y = o.y + Math.sin(t * 2 + o.x) * .15; o.core.scale.setScalar(hot ? 1.6 - (t - o.used) * .2 : 1); }
  for (const o of singers) { const k = Math.max(0, 1 - (t - o.used) / 2.5); o.m.material.color.setRGB(...o.tint).multiplyScalar(.75 + k * 1.6 + Math.sin(t * 2 + o.x) * .08); }
  if (SEAL.burst) { SEAL.burst += dt; const k = SEAL.burst / .7; SEAL.mesh.visible = k < 1; SEAL.mesh.scale.set(1, 1 + k * .6, 1 + k * .6); SEAL.mesh.material.opacity = 1 - k; veil.position.y = -SEAL.burst * SEAL.burst * 9; veil.visible = SEAL.burst < 1.2; }
  return startled;
}
export function reset() { SEAL.burst = 0; SEAL.hp = 8; C.open = false; if (SEAL.mesh) { SEAL.mesh.visible = veil.visible = true; SEAL.mesh.scale.set(1, 1, 1); veil.position.y = 0; } }
export const cell = (x, z) => cellOf(M, x, z);
