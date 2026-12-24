// cave.js v3.0 - what the hollow middle of Planet Gnosis looks like: layered rock terraces and ledges, giant glowing mushrooms, hanging jellies with tassels, faceted crystals on
// stone arches, a mirror lake round a tower, falls, mist, shafts of light, thickets, fish in the air and the water, and the living seal at the door.
// Everything is in the core's own metres (x, z across, y up); gnosis.js puts the group in the world.
import * as THREE from 'three';
import { core, segments, wallTop, centre, cellOf, push, rng, base, water as wetAt, deck, ceiling, CELL, THICK, HALF, ANTE, TOWER, LAKE, DOOR, E, So } from './cave-maze.js';
import { noise } from './gnosis-shape.js';
import { T, NOISE, rockMat, bioMat, haloMat, many, p, s, col, capGeo, stemGeo, STEMTOP, jellyGeo, crystalGeo, tuftGeo, fernGeo, leafGeo, vineGeo, fishGeo, boulderGeo, spireGeo, archGeo, quad } from './gnosis-fx.js';
const V = THREE.Vector3, C3 = THREE.Color, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, Y = new V(0, 1, 0);
export const C = core(7); const M = C.m;
export const roomAt = k => { const r = M.rooms.find(r => r.k === k); return centre(M, r.x, r.z); };
export const group = new THREE.Group(); group.visible = false;
export const orbs = [], singers = [];          // the magic things: { x, y, z, used }
export const SEAL = { x: HALF, y: 0, z: 0, hp: 8, mesh: null, burst: 0 };
const R = rng(99), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), eye = { value: new V() };
let built = false, fish, fishS = [], swim, swimS = [], critters, critS = [], motes, lanterns, lanternS = [], lampHalo, sealT = { value: 8 }, veil, follow, singMesh;
const pick = L => L[Math.floor(R() * L.length)], rnd = a => (R() * 2 - 1) * a, wet = (x, z) => !!wetAt(C, x, z), height = (x, z) => base(x, z), put = (g, m, n, each) => many(group, g, m, n, each);
// a spot against a wall, out of everybody's way. dry: not in the water
function edge(dry = true) { for (;;) { const x = rnd(HALF - 2), z = rnd(HALF - 2), [a, b] = push(C, x, z, height(x, z), 2); if (Math.hypot(a - x, b - z) > .05 && !(dry && wet(a, b)) && Math.hypot(x, z) > TOWER.r + 2) return [a + (x - a) * .35, b + (z - b) * .35]; } }
// anywhere dry, in drifts: thick here, bare there
function drift(seed, cut = -.05) { for (let i = 0; i < 40; i++) { const x = rnd(HALF - 2), z = rnd(HALF - 2); if (!wet(x, z) && noise(x * .07 + seed, seed, z * .07) > cut && Math.hypot(x, z) > TOWER.r + 1.5) return [x, z]; } return edge(); }
const HAZE = new C3(.03, .022, .08), FOG = .0062;
const SHROOM = [[.12, .3, 1.5], [.9, .14, 1.5], [1.7, .1, .9], [.06, .85, 1.25], [1.5, .22, 1.5], [1.9, .12, .55]], NEON = [[1.9, .16, 1.1], [.8, .24, 2], [.07, 1.3, 1.45], [1.8, .95, .09], [.1, 1.6, .5]], JELLY = [[1.7, .1, .85], [1.1, .16, 1.6], [1.8, .28, .55], [.35, .5, 1.8]];          // pink violet teal gold emerald
const tint = (c, k = 1) => col.setRGB(c[0] * k, c[1] * k, c[2] * k);
let RM, RG, RM2, HALO, POOL, halos = [], pools = [];          // glows are gathered as things are placed and drawn in one go at the end
const halo = (x, y, z, r, c, k = .3) => halos.push([x, y, z, r, c[0] * k, c[1] * k, c[2] * k]), pool = (x, z, r, c, k = .25) => { if (!wet(x, z)) pools.push([x, height(x, z) + .14, z, r, c[0] * k, c[1] * k, c[2] * k]); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; group.add(o); return o; };
// the lake shows what stands round it, upside down under the surface
function mirror(m, dim = .55) {
  const keep = [], SURF = -.35;
  for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); const a = m4.elements; if (Math.hypot(a[12], a[14]) < LAKE[1] + 20) keep.push(i); }
  if (!keep.length) return; const o = new THREE.InstancedMesh(m.geometry, m.material, keep.length); m5.makeScale(1, -1, 1).setPosition(0, 2 * SURF, 0);
  keep.forEach((i, k) => { m.getMatrixAt(i, m4); o.setMatrixAt(k, m4.premultiply(m5)); m.getColorAt(i, col); o.setColorAt(k, col.multiplyScalar(dim)); }); o.frustumCulled = false; group.add(o);
}

function walls() {
  const L = segments(M), shapes = [0, 1, 2].map(v => {
    const g = new THREE.BoxGeometry(CELL + THICK * 1.6, 12, THICK * 2, 26, 34, 1), a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), ledge = Math.sin(y * 2.3 + noise(x * .2, y * .3, v) * 3.2), n = noise(x * .42 + v * 9, y * .8, z) * .5 + noise(x * 1.5, y * 2.6 + v, z * 2) * .24 + (ledge > .25 ? .24 : -.14) + Math.max(0, -y - 3) / 9 * .6; a.setXYZ(i, x + noise(y * .9, x, v) * .28, y + (y > 5.9 ? noise(x * .45, v, z) * 1.6 + noise(x * 1.4, v, z) * .6 : 0), z + Math.sign(z) * clamp(n, -.45, .42)); }
    g.computeVertexNormals(); return g;
  });
  shapes.forEach((g, v) => { const mine = L.filter((_, i) => i % 3 === v); put(g, RM, mine.length, (i, e) => { const [x0, z0, x1, z1] = mine[i], top = wallTop(x0, z0, x1, z1), bot = Math.min(height(x0, z0), height(x1, z1)) - 2.5; p.set((x0 + x1) / 2, (top + bot) / 2, (z0 + z1) / 2); s.y = (top - bot) / 12; e.y = x0 === x1 ? Math.PI / 2 : 0; if (R() < .5) e.y += Math.PI; }); });
  // rubble along the tops and the feet: no straight lines
  const lumps = [1, 2, 3].map(v => boulderGeo(v, 2, .2));
  lumps.forEach(g => mirror(put(g, RM, 420, (i, e) => { const [x0, z0, x1, z1] = L[R() * L.length | 0], t = R(), x = x0 + (x1 - x0) * t, z = z0 + (z1 - z0) * t, top = R() < .5, side = R() < .5 ? -1 : 1, r = top ? .5 + R() * 1.1 : .3 + R() * R() * 1; p.set(x + (x0 === x1 ? side * (top ? .4 : THICK + .25) : 0), top ? wallTop(x0, z0, x1, z1) - .3 + R() * .5 : height(x, z) + r * .1, z + (z0 === z1 ? side * (top ? .4 : THICK + .25) : 0)); s.set(r, r * (.5 + R() * .5), r); e.set(rnd(.4), R() * TAU, rnd(.4)); }), .5));
}
function ground() {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 320, 320).rotateX(-Math.PI / 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), w = wetAt(C, clamp(x, -HALF, HALF), z), r = Math.hypot(x, z); a.setY(i, r > LAKE[0] + .8 && r < LAKE[1] - .8 && w ? -30 : w ? w.bed - .05 : height(x, z) + noise(x * .5, 0, z * .5) * .09 + noise(x * 1.6, 3, z * 1.6) * .06 + Math.max(0, noise(x * .16, 7, z * .16) - .25) * .5); }
  g.computeVertexNormals(); mesh(g, RG);
  const roof = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 180, 180).rotateX(Math.PI / 2), b = roof.attributes.position;
  for (let i = 0; i < b.count; i++) { const x = b.getX(i), z = b.getZ(i); b.setY(i, ceiling(x, z) + 2 - Math.abs(noise(x * .07, 7, z * .07)) * 9 - Math.abs(noise(x * .22, 2, z * .22)) * 4 - Math.abs(noise(x * .7, 5, z * .7)) * 1.2); }
  roof.computeVertexNormals(); mesh(roof, RM2);
  // the outer wall of the whole chamber, in ledges
  for (const [x, z, ry] of [[0, -HALF, 0], [0, HALF, Math.PI], [-HALF, 0, Math.PI / 2], [HALF, -(HALF + ANTE.w) / 2, -Math.PI / 2], [HALF, (HALF + ANTE.w) / 2, -Math.PI / 2]]) {
    const len = x === HALF ? HALF - ANTE.w : HALF * 2, w = new THREE.PlaneGeometry(len, 84, Math.ceil(len * .9), 130).translate(0, 32, 0), u = w.attributes.position;
    for (let i = 0; i < u.count; i++) { const a = u.getX(i), h = u.getY(i), ledge = Math.sin(h * .95 + noise(a * .06 + ry * 9, h * .12, 3) * 5); u.setZ(i, noise(a * .1 + ry * 9, h * .22, 3) * 3.4 + noise(a * .5, h * .9, ry) * .9 + (ledge > .3 ? 1.1 : ledge * .4) - 1); }
    w.rotateY(ry).translate(x, 0, z); w.computeVertexNormals(); mesh(w, RG);
  }
  const drip = spireGeo(4, .02, 10, 16).rotateX(Math.PI);
  put(drip, RM, 620, () => { const x = rnd(HALF), z = rnd(HALF), l = 1 + R() * R() * 11; p.set(x, ceiling(x, z) - .5, z); s.set(.25 + l * .1, l, .25 + l * .1); });
  mirror(put(spireGeo(9, .04, 10, 16), RM, 260, () => { const [x, z] = edge(false), l = .5 + R() * R() * 3.5, w = wetAt(C, x, z); p.set(x, (w ? Math.max(w.bed, -3) : height(x, z)) - .2, z); s.set(.2 + l * .16, l, .2 + l * .16); }));
  const stones = [4, 5].map(v => boulderGeo(v, 2, .16));
  stones.forEach(g => mirror(put(g, RM, 500, (i, e) => { const [x, z] = R() < .5 ? edge(false) : drift(3, .1), r = .08 + R() * R() * R() * 1.3, w = wetAt(C, x, z); p.set(x, (w ? w.bed : height(x, z)) + r * .15, z); s.set(r, r * .65, r); e.set(R() * TAU, R() * TAU, 0); })));
}
// a stone bridge: a slab that follows its arch, thick at the feet
function bridges() {
  const stone = rockMat({ fog: FOG, haze: HAZE, side: THREE.DoubleSide, bounce: new C3(.07, .05, .12) });
  for (const b of C.bridges) {
    const n = 60, pos = [], idx = [], dx = b.b[0] - b.a[0], dz = b.b[2] - b.a[2], l = Math.hypot(dx, dz), sx = -dz / l, sz = dx / l, ring = [[-1, 0], [-.4, .02], [.4, .02], [1, 0], [1.08, -.45], [.6, -1], [-.6, -1], [-1.08, -.45]], N = ring.length;
    for (let i = 0; i <= n; i++) { const t = i / n, x = b.a[0] + dx * t, z = b.a[2] + dz * t, y = deck(b, t), thick = .9 + Math.abs(t - .5) ** 3 * 16, w = b.w / 2 + .2; ring.forEach(([o, h], k) => { const rough = h < 0 ? noise(x * .9 + k, y, z * .9) * .7 : noise(x * 1.3, k, z * 1.3) * .03, ww = w * o * (1 + noise(x * .7, z * .7, k) * .14); pos.push(x + sx * ww, y + h * thick + rough * (h < 0 ? 1 : 1), z + sz * ww); }); }
    for (let i = 0; i < n; i++) for (let k = 0; k < N; k++) { const a = i * N + k, c = i * N + (k + 1) % N; idx.push(a, c, a + N, c, c + N, a + N); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); mesh(g, stone);
  }
  // the tower in the middle, and the ring of gold round the vault on top of it
  const t = new THREE.CylinderGeometry(TOWER.r, TOWER.r * 1.2, TOWER.h + 32, 64, 120), a = t.attributes.position; t.translate(0, (TOWER.h - 32) / 2, 0);
  for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); if (Math.hypot(p.x, p.z) > 1) { const k = 1 + noise(p.x * .35, p.y * 1.1, p.z * .35) * .09 + noise(p.x * 1.4, p.y * 2.8, p.z * 1.4) * .035 + (Math.sin(p.y * 2.3 + noise(p.x * .2, p.y * .3, p.z * .2) * 3) > .3 ? .035 : -.025); a.setXYZ(i, p.x * k, p.y, p.z * k); } }
  t.computeVertexNormals(); mesh(t, RG); const under = t.clone().scale(1, -1, 1).translate(0, -.7, 0); mesh(under, rockMat({ fog: FOG, haze: HAZE, side: THREE.BackSide, moss: 0, bounce: new C3(.02, .02, .06) }));
  const ringM = new THREE.MeshBasicMaterial({ color: new C3(2.4, 1.6, .3) }); for (const y of [TOWER.h + .1, -.8 - TOWER.h]) mesh(new THREE.TorusGeometry(TOWER.r - .9, .09, 6, 64).rotateX(Math.PI / 2).translate(0, y, 0), ringM);
  halo(0, TOWER.h + 1.2, 0, 16, [1.8, 1.1, .3], .16);
}
function flora() {
  const stem = stemGeo(), cap = capGeo(), fringed = capGeo(56), capM = bioMat(0, { fog: FOG, haze: HAZE }), stemM = bioMat(1, { fog: FOG, haze: HAZE, side: THREE.DoubleSide });
  const L = []; for (let i = 0; i < 640; i++) {
    let x, z; if (i < 90) { const c = roomAt('grove'); x = c[0] + rnd(22); z = c[1] + rnd(22); if (wet(x, z)) [x, z] = edge(); } else if (i < 130) [x, z] = drift(8, .1); else [x, z] = i % 3 ? edge() : drift(11, .2);
    const h = i < 14 ? 11 + R() * 13 : i < 34 ? 7 + R() * 7 : i < 150 ? 2.2 + R() * 4 : .2 + R() * R() * 1.6, c = pick(SHROOM), k = .06 + h * .055, rad = .16 + h * (.24 + R() * .14), yaw = R() * TAU; L.push({ x, z, h, c, k, rad, yaw, y: height(x, z) - .1, fr: i % 3 === 0 && h > 1.5 });
  }
  const stems = put(stem, stemM, L.length, (i, e) => { const o = L[i]; p.set(o.x, o.y, o.z); e.y = o.yaw; s.set(o.k, o.h, o.k); tint(o.c, .75); }); mirror(stems);
  for (const [g, want] of [[cap, false], [fringed, true]]) { const mine = L.filter(o => o.fr === want); mirror(put(g, capM, mine.length, (i, e) => { const o = mine[i], off = STEMTOP * o.k; p.set(o.x + Math.cos(o.yaw) * off, o.y + o.h - o.rad * .12, o.z - Math.sin(o.yaw) * off); e.set(rnd(.14), o.yaw, rnd(.14)); s.set(o.rad, o.rad * (.55 + R() * .45), o.rad); tint(o.c, .8); })); }
  for (const o of L) if (o.h > 2) { halo(o.x, o.y + o.h - o.rad * .1, o.z, o.rad * 3.6, o.c, .11); pool(o.x, o.z, o.rad * 5, o.c, .12); }
  // the caps you can stand on: as high as the floor says. The bouncy ones are fat, bright and ringed
  const pads = C.pads.map(o => ({ ...o, c: o.bounce ? pick([[1.8, .2, .8], [.25, 1.7, .4], [1.8, .9, .1]]) : pick(SHROOM), sy: o.bounce ? o.r * .5 : o.r * .26, k: o.bounce ? .34 : .55 }));
  mirror(put(cap, capM, pads.length, i => { const o = pads[i]; p.set(o.x, o.y - o.sy * .46, o.z); s.set(o.r * 1.04, o.sy, o.r * 1.04); tint(o.c, o.bounce ? .95 : .7); }));
  mirror(put(stem, stemM, pads.length, i => { const o = pads[i], g = height(o.x, o.z) - .3; p.set(o.x - STEMTOP * o.k, g, o.z); s.set(o.k, o.y - g - o.sy * .3, o.k); tint(o.c, .6); }));
  for (const o of pads) { halo(o.x, o.y - .4, o.z, o.r * 3.4, o.c, .12); pool(o.x, o.z, o.r * 4.5, o.c, .13); }
  // jellies: off the wall tops and the dome, trailing tassels
  const jelly = jellyGeo(), jm = bioMat(2, { sway: .022, fog: FOG, haze: HAZE }), Ls = segments(M);
  const J = []; for (let i = 0; i < 300; i++) { let x, z, y, k = .5 + R() * R() * 2.6; if (i < 200) { const [x0, z0, x1, z1] = pick(Ls), t = R(); x = x0 + (x1 - x0) * t + rnd(2.4); z = z0 + (z1 - z0) * t + rnd(2.4); y = wallTop(x0, z0, x1, z1) + rnd(1.5) + k; } else if (i < 284) { x = rnd(HALF - 8); z = rnd(HALF - 8); y = height(x, z) + 7 + R() * 16; } else { const a = i * 2.4; x = Math.cos(a) * (14 + R() * 30); z = Math.sin(a) * (14 + R() * 30); y = 15 + R() * 16; k = 3.5 + R() * 3; } J.push({ x, z, y, k, c: pick(JELLY) }); }
  mirror(put(jelly, jm, J.length, (i, e) => { const o = J[i]; p.set(o.x, o.y, o.z); e.y = R() * TAU; s.set(o.k, o.k * (.8 + R() * .5), o.k); tint(o.c, .85); }));
  for (const o of J) if (o.k > 1.1) halo(o.x, o.y - o.k * .45, o.z, o.k * 3.4, o.c, .14);
  // thickets underfoot
  const plant = (o = {}) => bioMat(4, { fog: FOG, haze: HAZE, ...o });
  const scatter = (geo, mat, n, seed, lo, hi, cols, refl) => { const m = put(geo, mat, n, (i, e) => { const [x, z] = i % 4 ? drift(seed) : edge(), k = lo + R() * R() * (hi - lo); p.set(x, height(x, z) - .04, z); s.set(k, k * (.7 + R() * .7), k); e.y = R() * TAU; tint(cols[Math.floor((noise(x * .06, seed, z * .06) * .5 + .5) * cols.length * 1.6 + R() * .7) % cols.length]); }); if (refl) mirror(m); return m; };
  scatter(tuftGeo(11, 1, .034), plant({ sway: .12 }), 4200, 1, .3, 1.1, [[.05, .85, .6], [.1, .5, 1.3], [.6, .2, 1.3], [.1, 1, .25]], false);
  scatter(tuftGeo(22, 1.5, .022), plant({ sway: .1 }), 420, 2, .5, 1.7, [[1, 1.05, 1.4], [.8, .9, 1.5], [1.4, .9, 1.3]], true);          // the white tentacled ones
  scatter(fernGeo(8), plant({ sway: .05 }), 520, 3, .5, 1.9, [[.03, .9, .85], [.05, .65, 1.1], [.1, 1.05, .5]], true);
  scatter(leafGeo(6), plant({ sway: .03 }), 360, 4, .5, 2.3, [[.06, .28, 1.2], [.04, .65, .9], [.5, .1, 1], [.1, .7, .45]], true);
  // tiny mushrooms in crowds
  const tiny = []; for (let i = 0; i < 260; i++) { const [x, z] = drift(5, .12), c = pick(SHROOM); for (let j = 0; j < 4; j++) { const a = x + rnd(.7), b = z + rnd(.7), h = .12 + R() * .42; tiny.push({ x: a, z: b, h, c }); } }
  put(stem, stemM, tiny.length, (i, e) => { const o = tiny[i]; p.set(o.x, height(o.x, o.z) - .03, o.z); e.set(rnd(.2), R() * TAU, rnd(.2)); s.set(.022 + o.h * .05, o.h, .022 + o.h * .05); tint(o.c, .9); });
  put(cap, capM, tiny.length, i => { const o = tiny[i]; p.set(o.x, height(o.x, o.z) + o.h - .04, o.z); const r = .05 + o.h * .32; s.set(r, r, r); tint(o.c, 1.1); });
  // vines off the walls, beaded with light
  put(vineGeo(), plant({ sway: .06 }), 1300, (i, e) => { const [x0, z0, x1, z1] = pick(Ls), t = R(), side = (R() < .5 ? -1 : 1) * (THICK + .35 + R() * .3), l = 1.2 + R() * R() * 6; p.set(x0 + (x1 - x0) * t + (x0 === x1 ? side : 0), wallTop(x0, z0, x1, z1) + .3, z0 + (z1 - z0) * t + (z0 === z1 ? side : 0)); e.y = x0 === x1 ? Math.PI / 2 : 0; s.set(1.2 + R(), l, 1.2); tint(pick([[.05, .5, .3], [.05, .45, .65], [.3, .14, .6]])); });
  // old roots humping out of the floor, for the little animals to dart between
  const root = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-1.4, -.2, 0], [-.7, .55, .25], [0, .3, -.2], [.7, .75, .1], [1.4, -.2, 0]].map(v => new V(...v))), 40, .11, 7);
  put(root, RM, 300, (i, e) => { const [x, z] = edge(), k = .6 + R() * 1.8; p.set(x, height(x, z), z); s.set(k, k * (.6 + R()), k); e.y = R() * TAU; });
}
function crystals() {
  const gem = bioMat(3, { fog: FOG, haze: HAZE, side: THREE.DoubleSide }), geos = [crystalGeo(1), crystalGeo(2, 14), crystalGeo(3, 8)];
  const L = [], clump = (x, z, k, c, y, glow = true) => { const w = wetAt(C, x, z), at = y ?? (w ? Math.max(w.bed, -2.5) : height(x, z)) - .05; L.push({ x, z, y: at, k, c, rx: rnd(.2), rz: rnd(.2) }); if (glow && k > .8) { halo(x, at + k * .9, z, k * 4.2, c, .13); pool(x, z, k * 5, c, .14); } };
  const around = (room, n, big, c0) => { const c = roomAt(room); for (let i = 0; i < n; i++) { const a = R() * TAU, d = 8 + R() * 14, t = c0 || pick(NEON), x = c[0] + Math.cos(a) * d, z = c[1] + Math.sin(a) * d, k = .5 + R() * R() * big; clump(x, z, k, t); clump(x + rnd(k), z + rnd(k), k * .45, t, undefined, false); } };
  around('crystal', 34, 3.8); around('armory', 6, 1.8, NEON[3]); around('spring', 8, 1.6, NEON[2]);
  for (let i = 0; i < 130; i++) { const [x, z] = edge(), c = pick(NEON); clump(x, z, .25 + R() * R() * 1.5, c); }
  for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + rnd(.1); clump(Math.cos(a) * (LAKE[1] + 1.4 + R() * 2), Math.sin(a) * (LAKE[1] + 1.4 + R() * 2), .5 + R() * R() * 2.2, pick(NEON)); }
  for (let i = 0; i < 12; i++) clump(Math.cos(i * .55) * (TOWER.r - 1.1), Math.sin(i * .55) * (TOWER.r - 1.1), .25 + R() * .4, NEON[3], TOWER.h - .05, false);
  geos.forEach((g, v) => { const mine = L.filter((_, i) => i % 3 === v); mirror(put(g, gem, mine.length, (i, e) => { const o = mine[i]; p.set(o.x, o.y, o.z); e.set(o.rx, R() * TAU, o.rz); s.setScalar(o.k); tint(o.c, .8); })); });
  // crystals growing out of the outer wall and hanging from the roof
  const wallAt = () => { const side = R() * 4 | 0, a = rnd(HALF - 8), h = 3 + R() * R() * 34; return side === 0 ? [a, h, -HALF + 1.2, 1.15, 0] : side === 1 ? [a, h, HALF - 1.2, -1.15, 0] : side === 2 ? [-HALF + 1.2, h, a, 0, -1.15] : [HALF - 1.2, h, Math.sign(a) * (ANTE.w + 4 + Math.abs(a) * .9), 0, 1.15]; };
  const W = []; for (let i = 0; i < 90; i++) { const [x, y, z, rx, rz] = wallAt(), c = pick(NEON), k = .7 + R() * R() * 3; W.push({ x, y, z, rx, rz, c, k }); halo(x, y, z, k * 4.5, c, .14); }
  for (let i = 0; i < 60; i++) { const x = rnd(HALF - 4), z = rnd(HALF - 4), k = .8 + R() * 2.4, c = pick(NEON); W.push({ x, y: ceiling(x, z) - 2, z, rx: Math.PI + rnd(.3), rz: rnd(.3), c, k }); halo(x, ceiling(x, z) - 4, z, k * 4, c, .13); }
  put(geos[1], gem, W.length, (i, e) => { const o = W[i]; p.set(o.x, o.y, o.z); e.set(o.rx, 0, o.rz); s.setScalar(o.k); tint(o.c, .75); });
  // stone arches over the ways through, and great ones round the lake, crusted with crystal
  const A = []; for (let z = 0; z < M.n; z++) for (let x = 0; x < M.n; x++) { const w = M.wall[z * M.n + x], [cx, cz] = centre(M, x, z); if (Math.hypot(cx, cz) < 48) continue; if (!(w & E) && x < M.n - 1 && R() < .17) A.push({ x: cx + CELL / 2, z: cz, ry: Math.PI / 2, r: 6.6, c: pick(NEON) }); if (!(w & So) && z < M.n - 1 && R() < .17) A.push({ x: cx, z: cz + CELL / 2, ry: 0, r: 6.6, c: pick(NEON) }); }
  for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; A.push({ x: Math.cos(a) * 25, z: Math.sin(a) * 25, ry: -a, r: 13, c: NEON[i] }); }
  [1, 2, 3].forEach(v => { const mine = A.filter((_, i) => i % 3 === v - 1); mirror(put(archGeo(v), RM, mine.length, (i, e) => { const o = mine[i]; p.set(o.x, height(o.x, o.z) - .4, o.z); e.y = o.ry; s.setScalar(o.r); })); });
  const on = []; for (const o of A) for (let i = 0; i < 13; i++) { const a = (i + R() * .7) / 13 * Math.PI, cs = Math.cos(a) * o.r, sn = Math.sin(a) * o.r * 1.06, out = new V(Math.cos(o.ry) * Math.cos(a), Math.sin(a), -Math.sin(o.ry) * Math.cos(a)); if (R() < .35) out.negate(); on.push({ x: o.x + Math.cos(o.ry) * cs, y: height(o.x, o.z) - .4 + sn, z: o.z - Math.sin(o.ry) * cs, out: out.add(new V(rnd(.4), rnd(.4), rnd(.4))).normalize(), k: .25 + R() * R() * .9, c: R() < .7 ? o.c : pick(NEON) }); if (i % 4 === 2) halo(on.at(-1).x, on.at(-1).y, on.at(-1).z, 4.5, o.c, .16); }
  mirror(put(geos[2], gem, on.length, (i, e) => { const o = on[i]; p.set(o.x, o.y, o.z); e.setFromQuaternion(q.setFromUnitVectors(Y, o.out)); s.setScalar(o.k); tint(o.c, .85); }));
  // the singing ones: taller than you, and they answer
  singMesh = new THREE.InstancedMesh(crystalGeo(9, 7), gem, 8); singMesh.frustumCulled = false; group.add(singMesh);
  for (const k of ['crystal', 'grove', 'spring', 'armory']) for (let n = 0; n < 2; n++) { const c = roomAt(k), x = c[0] + (n ? 9 : -9), z = c[1] + rnd(8), [a, b] = push(C, x, z, height(x, z), 1.5), t = NEON[singers.length % 5], h = 1.7 + R() * .8, i = singers.length;
    singMesh.setMatrixAt(i, m4.compose(p.set(a, height(a, b) - .1, b), q.identity(), s.set(1.3, h, 1.3))); singMesh.setColorAt(i, tint(t, .8)); singers.push({ x: a, y: height(a, b) + 1.5, z: b, tint: t, used: -99, note: .7 + i * .11 }); halo(a, height(a, b) + 2.5, b, 8, t, .16); pool(a, b, 9, t, .18); }
}
const IN = THICK + 1.9;          // metres the curtain of a fall hangs off the outer wall: room behind it for something worth taking
export const FALLS = [[-HALF + IN, 0, Math.PI / 2], [0, -HALF + IN, 0], [0, HALF - IN, Math.PI]];
const flat = `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 l, w; void main(){ l = position; vec4 c = vec4(position,1.);
  #ifdef USE_INSTANCING
  c = instanceMatrix*c;
  #endif
  w = c.xyz; gl_Position = projectionMatrix*modelViewMatrix*c;
#include <logdepthbuf_vertex>
}`, fx = (body, o = {}) => new THREE.ShaderMaterial({ uniforms: { uT: T, uC: { value: new C3(o.c || 0x88ccff) }, uHp: sealT, uEye: eye }, vertexShader: flat, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 l, w; uniform float uT, uHp; uniform vec3 uC, uEye;
${NOISE}
void main(){
#include <logdepthbuf_fragment>
${body} }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: o.blend ?? THREE.AdditiveBlending });
function water() {
  const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, 240, 240).rotateX(-Math.PI / 2), a = g.attributes.position, idx = g.index.array, keep = [];
  for (let i = 0; i < a.count; i++) a.setY(i, height(a.getX(i), a.getZ(i)) - .35);
  for (let i = 0; i < idx.length; i += 3) if ([0, 1, 2].some(k => wet(a.getX(idx[i + k]), a.getZ(idx[i + k])))) keep.push(idx[i], idx[i + 1], idx[i + 2]);
  g.setIndex(keep); mesh(g, fx(`  vec2 q = w.xz;
  float e = .12;
  #define H(q) (vn(vec3((q)*1.25, uT*.45))*.6 + vn(vec3((q)*3.3+7., uT*.8))*.25 + .11*sin(length(q)*2.6-uT*1.7))
  float h0 = H(q); vec3 N = normalize(vec3(-(H(q+vec2(e,0.))-h0)/e*.11, 1., -(H(q+vec2(0.,e))-h0)/e*.11)); vec3 V = normalize(uEye - w), R = reflect(-V, N);
  float fres = pow(1.-clamp(dot(N,V),0.,1.), 3.);
  vec3 sky = mix(vec3(.015,.03,.07), vec3(.1,.04,.19), smoothstep(.3,.7,vn(R*2.2+3.))); sky += vec3(.02,.3,.36)*smoothstep(.62,.8,vn(R*4.+uT*.05)) + vec3(.4,.05,.28)*smoothstep(.66,.84,vn(R*5.3+19.));
  float glint = pow(max(0., vn(vec3(q*4.+N.xz*9., uT*.9))-.72)*3.6, 4.); float line = pow(1.-abs(sin(h0*13.)), 12.)*smoothstep(.45,.7,vn(vec3(q*.25,uT*.1)));
  vec3 c = vec3(.004,.02,.035) + sky*(.25+1.6*fres) + vec3(.2,.75,.9)*line*.14 + vec3(.9,1.1,1.6)*glint*.9;
  gl_FragColor = vec4(c, clamp(.36+fres*.55+glint+line*.2, 0., .93));`, { blend: THREE.NormalBlending })).renderOrder = 2;
  const fall = fx(`  float x = l.x*1.7; float n = vn(vec3(x*2.4, l.y*.22+uT*1.9, 1.)), n2 = vn(vec3(x*6., l.y*.55+uT*3.1, 5.)); float edge = smoothstep(3.6,1.4,abs(l.x)+ (vn(vec3(l.y*.4, x, uT*.4))-.5)*1.6);
  float k = (smoothstep(.35,.8,n)*.55 + pow(n2,3.)*.9 + .08)*edge; gl_FragColor = vec4(mix(vec3(.12,.45,.85), vec3(.8,1.05,1.3), n2*n2)*k, 1.);`);
  for (const [x, z, ry, wide] of [...FALLS.map(f => [...f, 1]), [62, -HALF + 3, 0, .5], [-HALF + 3, -58, Math.PI / 2, .7], [-44, HALF - 3, Math.PI, .6]]) {
    const h = ceiling(x, z) - height(x, z), g0 = height(x, z), nx = Math.sin(ry), nz = Math.cos(ry);
    for (const d of [0, .55]) { const o = mesh(new THREE.PlaneGeometry(7.2 * wide, h).translate(0, h / 2, 0), fall); o.position.set(x + nx * d, g0 - .4, z + nz * d); o.rotation.y = ry; }
    for (let i = -3; i <= 3; i++) halo(x + nz * i * wide + nx, g0 + .4, z - nx * i * wide + nz, 3.2, [.5, .8, 1.3], .3);
    halo(x, g0 + 7, z, 17, [.2, .5, 1.1], .2);
  }
  const beam = `  float k = clamp(l.y/34.+.5, 0., 1.); float an = atan(l.x,l.z); float ray = .55+.45*vn(vec3(an*4., uT*.12, l.y*.03)); float dust = pow(vn(w*1.4+vec3(0.,uT*.5,0.)),4.);
  gl_FragColor = vec4(uC*(.015+k*k*.13+dust*.12*k)*ray, 1.);`, shaft = fx(beam, { c: 0xbcd4ff }), warm = fx(beam, { c: 0xffd9a0 });
  [[0, 0, 4.5, shaft], [...roomAt('crystal'), 2.8, shaft], [...roomAt('grove'), 2.2, warm], [...roomAt('spring'), 2.4, shaft], [...roomAt('armory'), 1.8, warm], [HALF + 26, 0, 1.6, shaft], [-64, -16, 2.2, warm], [48, 48, 1.7, shaft], [-48, 48, 2, warm], [16, -80, 2.4, shaft], [-80, -64, 1.8, shaft], [80, 16, 1.6, warm]].forEach(([x, z, r, m]) => {
    const h = ceiling(x, z) - height(x, z), len = x > HALF ? h : 34, o = mesh(new THREE.CylinderGeometry(r * .6, r * 1.9, 34, 28, 1, true), m); o.scale.y = len / 34; o.position.set(x, height(x, z) + h - len / 2, z); if (x > HALF) o.position.y = height(x, z) + h / 2;
    mesh(new THREE.CircleGeometry(r * .6, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: m === warm ? new C3(3, 2.3, 1.4) : new C3(2, 2.6, 3.6) })).position.set(x, height(x, z) + h - 1.2, z);
    halo(x, height(x, z) + h - 2, z, r * 7, m === warm ? [1.4, 1, .5] : [.6, .9, 1.6], .4); pool(x, z, r * 6, m === warm ? [1, .7, .35] : [.45, .65, 1.1], .28);
  });
}
function mouths() {          // the ways in from outside: a dark throat in a ring of red light. The east one is the seal
  M.mouths.forEach(([cx, cz], i) => { if (i === 1) return; const [x, z] = centre(M, cx, cz), out = cx === 0 ? [-1, 0] : cz === 0 ? [0, -1] : [0, 1], g = new THREE.Group(), side = i === 3 ? [0, 1] : [1, 0];
    g.position.set(x + out[0] * (CELL / 2 - 2.2) + side[0] * 5.6, height(x, z), z + out[1] * (CELL / 2 - 2.2) + side[1] * 5.6); g.rotation.y = Math.atan2(-out[0], -out[1]);
    const dark = new THREE.Mesh(new THREE.CircleGeometry(2.3, 28), new THREE.MeshBasicMaterial({ color: 0x020103 })), ring = new THREE.Mesh(new THREE.TorusGeometry(2.35, .18, 8, 40), new THREE.MeshBasicMaterial({ color: new C3(2.6, .25, .2) })); dark.position.set(0, 2, .2); ring.position.set(0, 2, .25); g.add(dark, ring); group.add(g); halo(g.position.x - out[0], g.position.y + 2, g.position.z - out[1], 9, [1.6, .15, .1], .25); });
}
// the sealed room and the seal: a living skin over the door, roots and moss hanging in front of it
function antechamber() {
  const y = height(HALF, 0), L = ANTE.x1 - HALF, slab = (w, h, d, x, py, z) => { const g = new THREE.BoxGeometry(w, h, d, Math.ceil(w * 2), Math.ceil(h * 2), Math.ceil(d * 2)).translate(x, py, z), a = g.attributes.position; for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); const n = noise(p.x * .6, p.y * 1.2, p.z * .6) * .45 + noise(p.x * 2, p.y * 3, p.z * 2) * .12; a.setXYZ(i, p.x + n, p.y + n * .4, p.z + n); } g.computeVertexNormals(); mesh(g, RG); };
  slab(L, 1, ANTE.w * 2, HALF + L / 2, y - .55, 0); for (const k of [-1, 1]) { slab(L, 16, 1.4, HALF + L / 2, y + 7, k * (ANTE.w + .7)); slab(1.6, 16, ANTE.w - DOOR, HALF, y + 7, k * (ANTE.w + DOOR) / 2); }
  slab(1.4, 16, ANTE.w * 2, ANTE.x1 + .7, y + 7, 0); slab(1.6, 8, DOOR * 2, HALF, y + 13, 0); slab(L, 1, ANTE.w * 2, HALF + L / 2, y + 14.4, 0);
  SEAL.y = y + 4; SEAL.mesh = mesh(new THREE.CircleGeometry(DOOR + .9, 64).rotateY(Math.PI / 2), fx(`  vec2 q = vec2(l.z, l.y); float r = length(q), a = atan(q.y,q.x); float beat = pow(sin(uT*1.9)*.5+.5, 4.); a += (vn(vec3(q*.7,uT*.15))-.5)*1.3;
  float vein = pow(1.-abs(sin(a*7.+sin(r*1.7-uT*.8)*2.2+sin(a*3.+uT*.3))), 7.) + pow(1.-abs(sin(r*3.1-uT*1.4+sin(a*5.)*1.3)), 9.)*.6; float crack = step(.985-.012*(8.-uHp), fract(sin(dot(floor(q*5.),vec2(12.9,78.2)))*43758.5)); float cell = vn(vec3(q*2.3, uT*.2));
  vec3 c = mix(vec3(.08,.01,.1), vec3(.3,.04,.28), beat)*(.5+cell) + vec3(1.5,.25,1.1)*vein*(.45+beat) + vec3(.15,1.1,.85)*smoothstep(3.4,5.4,r)*.6*cell + vec3(3.,2.,1.)*crack*step(uHp,7.5); gl_FragColor = vec4(c, .97);`, { blend: THREE.NormalBlending }));
  SEAL.mesh.position.set(HALF, SEAL.y, 0); SEAL.mesh.renderOrder = 3;
  veil = new THREE.Group(); group.add(veil); const strand = vineGeo(), moss = bioMat(4, { sway: .02 });
  many(veil, strand, moss, 170, (i, e) => { p.set(HALF + .5 + R() * 1.3, y + 7 + R() * 4, rnd(DOOR + 1)); e.y = Math.PI / 2 + rnd(.6); s.set(1.5 + R() * 2, 2.5 + R() * 6, 1.5); tint(pick([[.06, .7, .5], [.3, .1, .7], [.05, .4, .8]])); });
  many(veil, tuftGeo(9, 1.4, .06), moss, 110, (i, e) => { const a = i / 110 * TAU, r = DOOR * (.92 + R() * .3); p.set(HALF + .5, clamp(SEAL.y + Math.sin(a) * r, y, y + 12), Math.cos(a) * r); e.set(0, 0, Math.PI / 2 + rnd(.6)); s.setScalar(.5 + R()); tint(pick([[.1, 1.3, .8], [1, .15, .8]])); });
  halo(HALF + 1.5, SEAL.y, 0, 20, [1.4, .2, 1.1], .2);
  const lamp = new THREE.PointLight(0xff5ad0, 90, 34, 1.7); lamp.position.set(HALF + 5, y + 5, 0); group.add(lamp); const back = new THREE.PointLight(0xbfd2ff, 70, 30, 1.7); back.position.set(HALF + 24, y + 8, 0); group.add(back);
}
export function burst() { if (!SEAL.burst) { SEAL.burst = 1e-3; C.open = true; } }
function fauna() {
  const finny = fishGeo(), fm = bioMat(5, { fog: FOG, haze: HAZE });
  const kind = () => tint(pick([[1.7, .7, .1], [.15, 1.2, 1.7], [1.6, .2, .9], [1, 1.4, .2], [.6, .3, 1.8]]), .75);
  fish = put(finny, fm, 220, kind); for (let i = 0; i < 220; i++) fishS.push({ school: i % 14, a: R() * TAU, r: .4 + R() * 2.4, h: rnd(.9), w: .5 + R(), k: .45 + R() * R() * .8 });
  swim = put(finny, fm, 70, () => kind().multiplyScalar(.7)); for (let i = 0; i < 70; i++) swimS.push({ a: R() * TAU, r: LAKE[0] + 2 + R() * (LAKE[1] - LAKE[0] - 4), y: -.8 - R() * 1.8, w: (.08 + R() * .12) * (i % 3 ? 1 : -1) });
  const paint = (g, r, gg, b) => { const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([r, gg, b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.index ? g.toNonIndexed() : g; };
  const blob = mergeGeometries([paint(new THREE.SphereGeometry(.24, 16, 10).scale(1, .85, 1.2), .1, .42, .34), paint(new THREE.SphereGeometry(.17, 14, 10).translate(0, .16, .25), .14, .5, .4), ...[-1, 1].flatMap(k => [paint(new THREE.ConeGeometry(.06, .34, 8).rotateZ(-k * .5).translate(k * .12, .42, .22), .5, .2, .7), paint(new THREE.SphereGeometry(.045, 8, 6).translate(k * .075, .2, .39), 2.4, 2.2, .5)]), paint(new THREE.SphereGeometry(.1, 10, 8).translate(0, .12, -.32), 1.2, .4, 1.1)]);
  critters = put(blob, new THREE.MeshBasicMaterial({ vertexColors: true }), 70, () => tint(pick([[1, 1, 1], [1.8, .7, 1.4], [.9, 1.2, 1.9]])));
  for (let i = 0; i < 70; i++) { const [x, z] = edge(); critS.push({ x, z, a: R() * TAU, t: R() * 3, hop: 0 }); }
  lanterns = put(new THREE.OctahedronGeometry(.17).scale(1, 1.5, 1), new THREE.MeshBasicMaterial(), 100, () => tint(pick([[2.6, 1.3, .35], [2.4, .8, .45], [.9, 1.4, 2.6]])));
  for (let i = 0; i < 100; i++) { const x = rnd(HALF - 6), z = rnd(HALF - 6); lanternS.push({ x, z, y: height(x, z) + 3.5 + R() * R() * 14, f: R() * TAU }); }
  lampHalo = put(quad(), HALO, 100, i => { lanterns.getColorAt(i, col); col.multiplyScalar(.14); });
  const points = (n, size, colr, fill) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(fill(), i * 3); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const mat = new THREE.PointsMaterial({ color: new C3(...colr), size, transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }); mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n  gl_FragColor.a *= smoothstep(.5, .12, length(gl_PointCoord-.5));'); }; const o = new THREE.Points(g, mat); o.frustumCulled = false; group.add(o); return o; };
  motes = points(3200, .07, [1.3, 1.1, 2.4], () => { const x = rnd(HALF), z = rnd(HALF); return [x, height(x, z) + .3 + R() * R() * 16, z]; });
  let gx = 0, gz = 0; for (const [n, size, c] of [[2600, .3, [.15, 1.1, 2.2]], [1200, .24, [.9, .35, 2.2]]]) points(n, size, c, () => { if (R() < .05) { gx = rnd(HALF); gz = rnd(HALF); } const x = gx + rnd(5) * R(), z = gz + rnd(5) * R(); return [x, ceiling(x, z) - 8 - R() * 1.5 + noise(x * .07, 7, z * .07) * 4, z]; });          // glow worms
}
const mergeGeometries = L => { const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'color']) { const a = new Float32Array(L.reduce((n, x) => n + x.attributes[k].array.length, 0)); let at = 0; for (const x of L) { a.set(x.attributes[k].array, at); at += x.attributes[k].array.length; } g.setAttribute(k, new THREE.BufferAttribute(a, 3)); } return g; };
function magic() {          // orbs that chime when you touch or shoot them
  const spots = [...['grove', 'crystal', 'armory', 'spring'].map(k => [...roomAt(k), 1.5]), [0, 46, 2], [46, 0, 2], [-46, 0, 2], [0, -46, 2], [18, 18, 3.5], [-18, -18, 3.5]];
  spots.forEach(([x, z, h], i) => {
    const c = NEON[i % 5], g = new THREE.Group(), coreM = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 0), new THREE.MeshBasicMaterial({ color: new C3(...c) })), ring = new THREE.Mesh(new THREE.TorusGeometry(.6, .025, 6, 36), coreM.material), y = height(x, z) + h; g.add(coreM, ring); g.position.set(x, y, z); group.add(g); orbs.push({ x, y, z, g, core: coreM, ring, used: -99, note: .75 + (i % 5) * .14 }); halo(x, y, z, 4.5, c, .24);
  });
}
function glows() {
  const g = quad(); put(g, HALO, halos.length, i => { const h = halos[i]; p.set(h[0], h[1], h[2]); s.setScalar(h[3]); col.setRGB(h[4], h[5], h[6]); });
  put(g, POOL, pools.length, i => { const h = pools[i]; p.set(h[0], h[1], h[2]); s.set(h[3], 1, h[3]); col.setRGB(h[4], h[5], h[6]); });
  // mist lying in the low places and over the water
  put(g, haloMat({ kind: 'MIST', i: .2 }), 230, i => { let x, z; if (i < 60) { const a = R() * TAU, d = LAKE[0] + R() * (LAKE[1] - LAKE[0] + 8); x = Math.cos(a) * d; z = Math.sin(a) * d; } else { x = rnd(HALF - 6); z = rnd(HALF - 6); } p.set(x, height(x, z) + .7 + R() * R() * (i < 180 ? 2 : 14), z); s.setScalar(5 + R() * 9); tint(pick([[.09, .12, .32], [.18, .08, .3], [.05, .2, .26]])); });
}
export function build(scene) {
  if (built) return; built = true; scene.add(group);
  const lit = { fog: FOG, haze: HAZE, moss: 1, bounce: new C3(.018, .013, .026) }; RM = rockMat({ ...lit, side: THREE.DoubleSide }); RG = rockMat(lit); RM2 = rockMat({ fog: FOG, haze: HAZE, moss: .35, bounce: new C3(.012, .009, .028) }); HALO = haloMat(); POOL = haloMat({ kind: 'POOL' });          // RM for things placed many times, RG for the single pieces: one material for both would be rebuilt every draw
  walls(); ground(); bridges(); flora(); crystals(); water(); mouths(); antechamber(); fauna(); magic(); glows();
  group.add(new THREE.HemisphereLight(0x3a4880, 0x24140a, .22));          // dim cavernous ambience so bioluminescence and flashlight pop
  for (const [x, z, c, i, h] of [[0, 0, 0xcfe0ff, 520, 27], [...roomAt('spring'), 0x25a8ff, 260, 8], [...roomAt('grove'), 0xd03cff, 320, 10], [...roomAt('crystal'), 0x30ffc0, 260, 8], [...roomAt('armory'), 0xff9a38, 250, 8], [-90, 0, 0x4a6cff, 280, 11], [0, 90, 0xff4a98, 280, 11], [0, -88, 0x35d8ff, 260, 10], [56, 56, 0xffa040, 220, 9], [-56, -56, 0xb050ff, 220, 9], [44, -12, 0xff50b0, 180, 7], [-44, 14, 0x40e0c0, 180, 7]]) { const l = new THREE.PointLight(c, i, 70, 1.7); l.position.set(x, height(x, z) + h, z); group.add(l); }
  follow = new THREE.PointLight(0xffc89a, 5.5, 16, 1.7); group.add(follow);          // faint warmth round you, torch lights up the deep dark
}
// me: where you are, in core metres. Fish keep their distance, animals dart off. Returns an animal that just took fright, if one did
export function update(dt, t, me) {
  T.value = t % 1000; sealT.value = SEAL.hp; eye.value.set(me[0], me[1] + 1.68, me[2]); follow.position.set(me[0], me[1] + 3.2, me[2]);
  for (let i = 0; i < fishS.length; i++) {
    const f = fishS[i], k = f.school, cx = Math.sin(t * .022 * (1 + k * .13) + k * 2.1) * HALF * .75, cz = Math.cos(t * .018 * (1 + k * .09) + k * 4.3) * HALF * .75, a = f.a + t * f.w; let x = cx + Math.cos(a) * f.r, z = cz + Math.sin(a) * f.r, y = base(cx, cz) + 3 + (k % 5) * 2.2 + f.h + Math.sin(t * 1.7 + f.a) * .25;
    if (k < 3) { x = me[0] + Math.sin(t * .2 + k * 2) * 8 + Math.cos(a) * f.r; z = me[2] + Math.cos(t * .17 + k * 2) * 8 + Math.sin(a) * f.r; y = me[1] + 2.4 + k * .8 + f.h; }          // three schools are curious about you
    const dx = x - me[0], dz = z - me[2], d = Math.hypot(dx, dz, y - me[1] - 1.5); if (d < 3.5) { const o = (3.5 - d) / Math.max(.2, d); x += dx * o; z += dz * o; y += o * .5; }
    const vx = x - (f.x ?? x), vz = z - (f.z ?? z); f.x = x; f.z = z; e.set(0, Math.atan2(vx, vz), Math.sin(t * 9 + f.a) * .12); p.set(x, y, z); s.setScalar(f.k); fish.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
  }
  for (let i = 0; i < swimS.length; i++) { const f = swimS[i], a = f.a + t * f.w, r = f.r + Math.sin(t * .7 + f.a) * .8; p.set(Math.cos(a) * r, f.y + Math.sin(t + f.a) * .2, Math.sin(a) * r); e.set(0, Math.atan2(-Math.sin(a) * f.w, Math.cos(a) * f.w), Math.sin(t * 7 + f.a) * .15); s.setScalar(1.1); swim.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); }
  fish.instanceMatrix.needsUpdate = swim.instanceMatrix.needsUpdate = true; let startled = null;
  for (let i = 0; i < critS.length; i++) {
    const c = critS[i], d = Math.hypot(c.x - me[0], c.z - me[2]); c.t -= dt; if (c.t <= 0 && c.hop <= 0) { c.t = .3 + R() * 2.5; c.hop = .5; c.a = d < 6 ? Math.atan2(c.x - me[0], c.z - me[2]) : R() * TAU; if (d < 8 && (!startled || d < startled.d)) startled = { d, i }; }
    if (c.hop > 0) { c.hop -= dt; const [x, z] = push(C, c.x + Math.sin(c.a) * dt * 3.5, c.z + Math.cos(c.a) * dt * 3.5, base(c.x, c.z), .5); c.x = x; c.z = z; }
    p.set(c.x, base(c.x, c.z) + .2 + Math.max(0, Math.sin(clamp(c.hop, 0, .5) * TAU)) * .5, c.z); e.set(0, c.a, 0); s.setScalar(1); critters.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s));
  }
  critters.instanceMatrix.needsUpdate = true;
  for (let i = 0; i < lanternS.length; i++) { const l = lanternS[i]; p.set(l.x + Math.sin(t * .13 + l.f) * 1.5, l.y + Math.sin(t * .6 + l.f) * .5, l.z + Math.cos(t * .11 + l.f) * 1.5); e.set(0, t * .3 + l.f, 0); s.setScalar(1); lanterns.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), s)); lampHalo.setMatrixAt(i, m4.compose(p, q.identity(), s.setScalar(2.4))); } lanterns.instanceMatrix.needsUpdate = lampHalo.instanceMatrix.needsUpdate = true;
  motes.position.set(Math.sin(t * .11) * .8, Math.sin(t * .23) * .5, Math.cos(t * .13) * .8);
  for (const o of orbs) { const hot = t - o.used < 3; o.core.rotation.y = t * (hot ? 9 : 1.1); o.ring.rotation.set(t * .9, t * .6, 0); o.g.position.y = o.y + Math.sin(t * 2 + o.x) * .15; o.core.scale.setScalar(hot ? 1.6 - (t - o.used) * .2 : 1); }
  singers.forEach((o, i) => { const k = Math.max(0, 1 - (t - o.used) / 2.5); singMesh.setColorAt(i, tint(o.tint, .75 + k * 1.6 + Math.sin(t * 2 + o.x) * .08)); }); singMesh.instanceColor.needsUpdate = true;
  if (SEAL.burst) { SEAL.burst += dt; const k = SEAL.burst / .7; SEAL.mesh.visible = k < 1; SEAL.mesh.scale.set(1, 1 + k * .6, 1 + k * .6); SEAL.mesh.material.opacity = 1 - k; veil.position.y = -SEAL.burst * SEAL.burst * 9; veil.visible = SEAL.burst < 1.2; }
  return startled;
}
export function reset() { SEAL.burst = 0; SEAL.hp = 8; C.open = false; if (SEAL.mesh) { SEAL.mesh.visible = veil.visible = true; SEAL.mesh.scale.set(1, 1, 1); veil.position.y = 0; } }
export const cell = (x, z) => cellOf(M, x, z);
