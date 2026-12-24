// gnosis-land.js v3.0 - the desert wonderland on Planet Gnosis: hoodoos, buttes and stone arches, black basalt where the head has hair, crystal outcrops, cactus, oases with palms,
// the bones of giants and the faces of older ones, dust devils; crates, bounce blooms, geysers; and what shows in the walls of your holes on the way down
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as M from './main.js'; import { S, low } from './main.js'; import * as DG from './dig.js';
import { dirOf, latOf, lonOf } from './ephem.js';
import { darkAt } from './gnosis-head.js';
import { noise, marsness } from './gnosis-shape.js';
import { rng } from './cave-maze.js';
import { stratumAt } from './gnosis-waves.js';
import { T, rockMat, bioMat, haloMat, capGeo, stemGeo, STEMTOP, jellyGeo, crystalGeo, tuftGeo, fernGeo, leafGeo, boulderGeo, spireGeo, archGeo, quad,
  hoodooGeo, basaltGeo, boneGeo, ribsGeo, skullGeo, moaiGeo, cactusGeo, palmGeo, PALMTOP, frondGeo, poolMat, devilGeo, devilMat } from './gnosis-fx.js';
const V = THREE.Vector3, C = THREE.Color, TAU = Math.PI * 2, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), qx = new THREE.Quaternion(), p = new V(), s = new V(), t1 = new V(), col = new C(), Y = new V(0, 1, 0), X = new V(1, 0, 0);
export const group = new THREE.Group(); group.visible = false;
export const items = [], used = new Set();          // what you can use, walk into or bounce on: { kind, p (km), r (m), key }
const NEAR = 30, MID = 150, anchor = new V(), deepAnchor = new V(), deco = [], cells = new Map(), UP = new V(0, 1, 0);
let kinds, veins, lamp, motes, midKey = '', nearKey = '', age = 0, deepAge = 0;
function paint(g, fn) { const a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { fn(col, a.getX(i), a.getY(i), a.getZ(i)); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
const flat = g => g.index ? g.toNonIndexed() : g;
function inst(geo, mat, n, layer = 'mid') { const m = new THREE.InstancedMesh(geo, mat, Math.ceil(n)); m.count = 0; m.frustumCulled = false; for (let i = 0; i < m.instanceMatrix.count; i++) m.setColorAt(i, col.set(0xffffff)); m.userData.layer = layer; group.add(m); return m; }
const SHROOM = [[.12, .3, 1.5], [.9, .14, 1.5], [1.7, .1, .9], [.06, .85, 1.25], [1.6, .7, .08], [1.9, .12, .5]], NEON = [[1.9, .16, 1.1], [.8, .24, 2], [.07, 1.3, 1.45], [1.8, .95, .09], [.1, 1.6, .5]], JELLY = [[1.7, .1, .85], [1.1, .16, 1.6], [1.8, .28, .55], [.35, .5, 1.8]];
const DRY = [[.5, .34, .09], [.16, .3, .12], [.55, .2, .06], [.32, .36, .2]], BLOOM = [[1.4, .15, .8], [.15, .9, 1.2], [1.4, .9, .08], [.7, .2, 1.5]];
const MARS = [[1.55, .85, .5], [1.35, .66, .4], [1.7, 1.05, .66], [1.1, .6, .46]], LUNA = [[.82, .86, 1], [.6, .63, .76], [1.05, 1.08, 1.24], [.44, .46, .57]], BASALT = [[.2, .2, .27], [.13, .13, .17], [.26, .24, .3]];
export function init(scene) {
  if (kinds) return; scene.add(group);
  const lit = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, ...o }), glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
  const stone = rockMat({ up: UP, moss: 0, rough: .9, bounce: new C(.045, .035, .04) }), basalt = rockMat({ up: UP, moss: 0, rough: .55, bounce: new C(.02, .02, .035) }), capM = bioMat(0), stemM = bioMat(1), gemM = bioMat(3, { side: THREE.DoubleSide }), plantM = bioMat(4, { sway: .09 }), palmM = bioMat(4, { sway: .025 }), HALO = haloMat(), poolM = poolMat(), devilM = devilMat();
  const cap = capGeo(), stem = stemGeo(), gem = crystalGeo(1), gem2 = crystalGeo(4, 7), stoneA = boulderGeo(1, 2), stoneB = boulderGeo(7, 3, .22), rock = lit({ vertexColors: false }), old = lit({ roughness: .95 });
  const n = low ? .5 : 1, halo = (max) => inst(quad(), HALO, max);
  // every kind: how many to a cell (on average), its meshes, size, the region it likes (noise seed and how rare), and how it is set down. tint 'stone': the rock of whichever half it stands on
  const K = (name, layer, per, meshes, o = {}) => ({ name, layer, per: per * n, meshes, size: [1, 1], tint: null, ...o });
  const vent = flat(paint(new THREE.TorusGeometry(1, .45, 8, 18).rotateX(Math.PI / 2), (c, x, y) => c.setRGB(.2 + y * .2, .1, .14))), jet = paint(new THREE.CylinderGeometry(.6, .2, 9, 12, 8, true).translate(0, 4.5, 0), (c, x, y) => c.setRGB(.3, 1.3, 1.6).multiplyScalar(Math.max(0, 1 - y / 9)));
  const box = paint(new THREE.BoxGeometry(1.5, 1, 1.05).translate(0, .5, 0), c => c.setRGB(.11, .12, .16)), band = mergeGeometries([...[.2, .82].map(y => paint(new THREE.BoxGeometry(1.56, .09, 1.11).translate(0, y, 0), c => c.setRGB(.4, 2.6, 1.8))), paint(new THREE.BoxGeometry(.3, .24, 1.13).translate(0, .52, 0), c => c.setRGB(3, 1.8, .2))]);
  const beam = paint(new THREE.CylinderGeometry(.09, .09, 16, 6, 8, true).translate(0, 9, 0), (c, x, y) => c.setRGB(.25, 1.6, 1.2).multiplyScalar(Math.max(0, 1 - y / 17)));
  const totem = mergeGeometries([flat(paint(new THREE.CylinderGeometry(.45, .7, 3, 7, 6).translate(0, 1.5, 0), (c, x, y) => c.setRGB(.2 + Math.sin(y * 9) * .06, .14, .13))), flat(paint(new THREE.BoxGeometry(1.4, .9, 1).translate(0, 3.25, 0), c => c.setRGB(.26, .18, .16)))]), eyes = mergeGeometries([...[-.3, .3].map(x => paint(new THREE.SphereGeometry(.15, 8, 6).translate(x, 3.32, .5), c => c.setRGB(3.4, 1.6, .2))), paint(new THREE.BoxGeometry(.7, .08, .06).translate(0, 3.02, .5), c => c.setRGB(3, .4, .9))]);
  const halo3 = mergeGeometries([flat(paint(new THREE.TorusGeometry(.75, .07, 8, 36).translate(0, 2.3, 0), c => c.setScalar(1.7))), flat(paint(new THREE.TorusGeometry(.5, .05, 8, 28).rotateY(Math.PI / 2).translate(0, 2.3, 0), c => c.setScalar(1.3))), flat(paint(new THREE.IcosahedronGeometry(.25, 0).translate(0, 2.3, 0), c => c.setScalar(2.5)))]), plinth = paint(new THREE.CylinderGeometry(.35, .65, 1.3, 6).translate(0, .65, 0), c => c.setRGB(.22, .18, .24));
  const nearMax = (per, extra = 1.5) => per * n * 25 * extra + 8, midMax = nearMax;
  const moaiEyes = mergeGeometries([-.22, .22].map(x => paint(new THREE.SphereGeometry(.045, 8, 6).translate(x, 1.34, .34), c => c.setRGB(.4, 2.6, 2.2))));
  const needle = paint(new THREE.CylinderGeometry(.09, .16, .9, 4, 8).rotateY(Math.PI / 4).translate(0, .45, 0), (c, x, y) => c.setRGB(.34, .2, .13).multiplyScalar(.8 + noise(x * 20, y * 20, 0) * .2)), tip = paint(new THREE.ConeGeometry(.09, .14, 4).rotateY(Math.PI / 4).translate(0, .97, 0), c => c.setRGB(2.4, 1.5, .4));
  const glyphs = mergeGeometries(Array.from({ length: 9 }, (_, i) => paint(new THREE.BoxGeometry(.04 + (i % 3) * .035, .016, .3).translate(0, .12 + i * .08, 0), c => c.setRGB(.2, 1.8, 1.5))));
  const L = [
    // underfoot
    K('pebble', 'near', 26, [inst(stoneA, stone, nearMax(26), 'near')], { size: [.08, .6], tint: 'stone', sink: .3, tumble: true }),
    K('cobble', 'near', 3, [inst(stoneB, stone, nearMax(3), 'near')], { size: [.4, 1.5], tint: 'stone', sink: .35, tumble: true }),
    K('drytuft', 'near', 8, [inst(tuftGeo(11, 1.2, .03), plantM, nearMax(18), 'near')], { size: [.3, .9], tint: DRY, patch: 1 }),
    K('bloom', 'near', 1.2, [inst(tuftGeo(7, .8, .05), plantM, nearMax(3), 'near')], { size: [.25, .7], tint: BLOOM, patch: 2 }),
    K('shard', 'near', 1.5, [inst(gem2, gemM, nearMax(1.5), 'near')], { size: [.2, .9], tint: NEON }),
    K('bit', 'near', .5, [inst(boneGeo(), old, nearMax(.5), 'near')], { size: [.18, .5] }),
    // the big things, out to the skyline
    K('basalt', 'mid', 46, [inst(basaltGeo(2), basalt, midMax(60))], { size: [3, 17], tint: BASALT, hair: true, solid: .5 }),
    K('boulder', 'mid', 8, [inst(stoneB, stone, midMax(8))], { size: [.8, 7], tint: 'stone', sink: .35, solid: .85 }),
    K('hoodoo', 'mid', 3, [inst(hoodooGeo(3), stone, midMax(6))], { size: [4, 20], tint: 'stone', wide: [.2, .34], solid: .5, patch: 5 }),
    K('butte', 'mid', .5, [inst(spireGeo(5, .82, 26, 36), stone, midMax(1))], { size: [10, 36], tint: 'stone', wide: [.4, .85], solid: .95, patch: 8 }),
    K('needle', 'mid', 1.4, [inst(spireGeo(8, .05, 9, 22), stone, midMax(3))], { size: [4, 26], tint: 'stone', wide: [.07, .16], solid: .09, patch: 5 }),
    K('arch', 'mid', 1.1, [inst(archGeo(2), stone, midMax(1.5))], { size: [4, 22], tint: 'stone', arch: true, patch: 9 }),
    K('outcrop', 'mid', 2.2, [inst(gem, gemM, midMax(5)), halo(midMax(5))], { size: [1, 7.5], tint: NEON, glowK: .1, solid: .5, patch: 7 }),
    K('cactus', 'mid', 4, [inst(cactusGeo(2), lit(), midMax(9))], { size: [1.6, 6.5], solid: .1, patch: 1 }),
    K('ribs', 'mid', .45, [inst(ribsGeo(), old, midMax(.7))], { size: [3, 13], sink: .08 }),
    K('skull', 'mid', .4, [inst(skullGeo(), old, midMax(.6))], { size: [1.2, 7], sink: .15, solid: .6 }),
    K('bone', 'mid', 1.6, [inst(boneGeo(), old, midMax(2))], { size: [1.5, 6] }),
    K('statue', 'mid', .45, [inst(moaiGeo(), stone, midMax(.7)), inst(moaiEyes, glow(), midMax(.7))], { size: [2.5, 10], tint: 'stone', sink: .22, solid: .55, lean: .2 }),
    K('obelisk', 'mid', .3, [inst(needle, old, midMax(.5)), inst(tip, glow(), midMax(.5)), inst(glyphs, glow(), midMax(.5))], { size: [5, 18], solid: .14, lean: .12 }),
    K('oasis', 'mid', .24, [inst(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), poolM, midMax(.4))], { size: [5, 13], oasis: true }),
    K('palm', 'mid', .5, [inst(palmGeo(), lit(), midMax(3.5)), inst(frondGeo(12), palmM, midMax(3.5))], { size: [4, 11], solid: .06, patch: 4, palm: true }),
    K('floater', 'mid', .4, [inst(stoneB, stone, midMax(.6)), inst(gem2, gemM, midMax(.6)), halo(midMax(.6))], { size: [1.5, 6], tint: 'stone', float: [7, 34], glowK: .16 }),
    K('devil', 'mid', .3, [inst(devilGeo(), devilM, midMax(.5))], { size: [7, 32], devil: true }),
    // things to do
    K('bounce', 'mid', 2, [inst(stem, stemM, midMax(3)), inst(cap, capM, midMax(3)), halo(midMax(3))], { size: [1.4, 2.6], use: 'bounce', r: .9, tint: [[1.8, .2, .8], [.25, 1.7, .4], [1.8, .9, .1]], pad: true, glowK: .14 }),
    K('geyser', 'mid', .8, [inst(vent, lit(), midMax(1)), inst(jet, glow({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), midMax(1)), halo(midMax(1))], { size: [1.2, 1.8], use: 'geyser', r: 1.1, tint: [[1, 1, 1]], glowK: .2 }),
    K('crate', 'mid', 1.8, [inst(box, lit({ metalness: .5 }), midMax(2)), inst(band, glow(), midMax(2)), inst(beam, glow({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), midMax(2))], { size: [1, 1], use: 'crate', r: 1.1, keep: true }),
    K('singer', 'mid', .9, [inst(crystalGeo(9, 7), gemM, midMax(1.2)), halo(midMax(1.2))], { size: [2, 3.6], use: 'singer', r: .8, tint: NEON, glowK: .14 }),
    K('idol', 'mid', .7, [inst(halo3, glow(), midMax(1)), inst(plinth, lit(), midMax(1)), halo(midMax(1))], { size: [1.3, 2], use: 'idol', r: 1, tint: [[.6, 1.3, 2.4], [2.4, .9, 1.8]], glowK: .18 }),
  ];
  kinds = L;
  // in the walls of the holes: old bone, ember seams, burrow mouths with something looking out
  const bone = mergeGeometries([flat(paint(new THREE.SphereGeometry(.22, 10, 7).scale(1, .9, .8), c => c.setRGB(.62, .55, .42))), flat(paint(new THREE.SphereGeometry(.055, 6, 4).translate(-.08, .03, .16), c => c.setRGB(.02, .01, .01))), flat(paint(new THREE.SphereGeometry(.055, 6, 4).translate(.08, .03, .16), c => c.setRGB(.02, .01, .01))), flat(paint(new THREE.CylinderGeometry(.03, .03, .8, 5).rotateZ(1.2).translate(0, -.24, 0), c => c.setRGB(.55, .48, .36)))]);
  const seam = mergeGeometries([0, 1, 2, 3, 4].map(i => paint(new THREE.OctahedronGeometry(.07 + (i % 2) * .05).scale(1, 2.4, 1).rotateZ(1.2 + i * .25).translate(i * .17 - .34, Math.sin(i * 2) * .1, .03), c => c.setRGB(3, 1.1 + i * .15, .15))));
  const hole = mergeGeometries([flat(paint(new THREE.CircleGeometry(.5, 16).translate(0, 0, .03), c => c.setRGB(.004, 0, .006))), flat(paint(new THREE.TorusGeometry(.52, .09, 6, 18).translate(0, 0, .04), c => c.setRGB(.2, .07, .3))), flat(paint(new THREE.SphereGeometry(.045, 6, 4).translate(-.11, .02, .07), c => c.setRGB(3, .4, 2))), flat(paint(new THREE.SphereGeometry(.045, 6, 4).translate(.11, .02, .07), c => c.setRGB(3, .4, 2)))]);
  veins = [inst(bone, glow(), 90, 'deep'), inst(seam, glow(), 90, 'deep'), inst(hole, glow(), 40, 'deep')];
  const a = new Float32Array(1800 * 3), R = rng(8); for (let i = 0; i < 1800; i++) a.set([(R() * 2 - 1) * 90, (R() * 2 - 1) * 90, (R() * 2 - 1) * 90], i * 3);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(a, 3)); motes = new THREE.Points(mg, new THREE.PointsMaterial({ color: new C(1.6, 1.15, .6), size: .11, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); motes.frustumCulled = false; group.add(motes);
  lamp = new THREE.PointLight(0xffffff, 0, 16, 1.5); group.add(lamp);
}
const surface = (dir, b) => { const o = dir.clone().multiplyScalar(b.R); return o.setLength(M.groundAt(o)); };
// the ground close by, asked once on a coarse net and read off between the knots: thousands of blades of grass do not each need to ask
function netOf(i, j, step, wide, b) { const k = `${i}:${j}`; let g = cells.get(k); if (g) return g; if (cells.size > 120) cells.clear(); g = new Float64Array(81); const d = new V(); for (let a = 0; a < 9; a++) for (let c = 0; c < 9; c++) { dirOf((i + a / 8) * step, (j + c / 8) * wide, d); g[a * 9 + c] = surface(d, b).length(); } cells.set(k, g); return g; }
const read = (g, u, v) => { const a = Math.min(7, u * 8 | 0), c = Math.min(7, v * 8 | 0), x = u * 8 - a, y = v * 8 - c, A = g[a * 9 + c], B = g[a * 9 + c + 1], D = g[a * 9 + 9 + c], E = g[a * 9 + 10 + c]; return A + (B - A) * y + (D - A + (A - B - D + E) * y) * x; };
function lay(layer, me, b) {          // the same every time you come back
  const CELL = layer === 'near' ? NEAR : MID, step = CELL / (b.R * 1000) * 180 / Math.PI, row = Math.floor(latOf(me) / step), lon = lonOf(me), at = new Map(), d = new V(), up = new V(), pos = new V(), mine = kinds.filter(t => t.layer === layer);
  for (const t of mine) at.set(t, 0);
  if (layer === 'mid') { anchor.copy(me); UP.copy(me).normalize(); items.length = 0; }
  for (let i = row - 2; i <= row + 2; i++) {
    const wide = step / Math.max(.15, Math.cos((i + .5) * step * Math.PI / 180)), c0 = Math.floor(lon / wide);
    for (let j = c0 - 2; j <= c0 + 2; j++) {
      const R = rng((i * 73856093) ^ (j * 19349663) ^ (layer === 'near' ? 777 : 4242)), net = layer === 'near' ? netOf(i, j, step, wide, b) : null;
      for (const t of mine) {
        // each sort gathers in its own country: thick in places, hardly any in others
        let per = t.per; if (t.patch) { dirOf((i + .5) * step, (j + .5) * wide, d).multiplyScalar(b.R * 1000 / 340); const z = noise(d.x + t.patch * 17.3, d.y, d.z - t.patch * 5.1); per *= z > .12 ? 2.3 : z > -.15 ? .8 : .18; }
        const n = Math.floor(per + R());
        for (let c = 0; c < n; c++) {
          const u = R(), v = R(), h = R(), spin = R() * TAU, pick = R(), more = R(); let k = at.get(t); if (k >= t.meshes[0].instanceMatrix.count) break;
          const la = Math.max(-89.9, Math.min(89.9, (i + u) * step)), lo = (j + v) * wide; dirOf(la, lo, d);
          const black = darkAt(d); if (t.hair ? black < .45 : black > .7 && !t.use && layer === 'mid') continue;          // basalt columns where the head has hair, brows and beard, and little else there
          const id = t.use ? `${i}:${j}:${t.name}:${c}` : ''; if (t.keep && used.has(id)) continue;
          if (net) pos.copy(d).multiplyScalar(read(net, u, v)); else pos.copy(surface(d, b));
          const size = t.size[0] + h * h * (t.size[1] - t.size[0]); up.copy(pos).normalize();
          if (t.oasis) { if (!pond(pos, up, size, b, d)) continue; }          // water only lies where the ground is level enough for it
          q.setFromUnitVectors(Y, up).multiply(qy.setFromAxisAngle(Y, spin)); if (t.lean) q.multiply(qx.setFromAxisAngle(X, (more - .5) * t.lean * 2)); p.copy(pos).sub(anchor).multiplyScalar(1000);
          if (t.tint === 'stone') col.setRGB(...(marsness(d.x, d.y, d.z) > .5 ? MARS : LUNA)[pick * 4 | 0]); else if (t.tint) col.setRGB(...t.tint[Math.floor(pick * t.tint.length)]); else col.setScalar(.85 + pick * .3);
          const set = (m, idx) => { m4.compose(p, q, s); m.setMatrixAt(idx, m4); m.setColorAt(idx, col); };
          let reach = 0;
          if (t.pad) {
            const H = .7 + size * .15, wk = size * .28, rad = size * .9;
            s.set(wk, H, wk); set(t.meshes[0], k);
            p.addScaledVector(up, H - rad * .1); t1.set(STEMTOP * wk, 0, 0).applyQuaternion(q); p.add(t1); s.set(rad, rad * .55, rad); set(t.meshes[1], k);
            s.setScalar(rad * 3.6); col.multiplyScalar(t.glowK); set(t.meshes[2], k); reach = rad;
          } else if (t.float) {
            p.addScaledVector(up, t.float[0] + more * (t.float[1] - t.float[0])); s.set(size, size * .7, size); set(t.meshes[0], k);
            const glowing = NEON[pick * 5 | 0]; q.multiply(qx.setFromAxisAngle(X, Math.PI)); p.addScaledVector(up, -size * .5); s.setScalar(size * .9); col.setRGB(...glowing); set(t.meshes[1], k); p.addScaledVector(up, -size * .7); s.setScalar(size * 4); col.multiplyScalar(t.glowK); set(t.meshes[2], k);
          } else if (t.arch) { p.addScaledVector(up, -size * .06); s.set(size, size * (.8 + more * .5), size * (1 + more * .7)); set(t.meshes[0], k); reach = 0; }
          else if (t.oasis) {
            p.addScaledVector(up, .3); s.set(size, 1, size * (.7 + more * .5)); col.setScalar(1); set(t.meshes[0], k);
            greenery(pos, up, size, R);
          } else if (t.devil) { s.set(size * .55, size, size * .55); col.setRGB(...(marsness(d.x, d.y, d.z) > .5 ? [.8, .46, .26] : [.55, .55, .6])); set(t.meshes[0], k); }
          else {
            if (t.tumble) q.multiply(qx.setFromAxisAngle(X, more * 3));
            if (t.wide) { const w = size * (t.wide[0] + more * (t.wide[1] - t.wide[0])); p.addScaledVector(up, -size * .06); s.set(w, size, w); reach = w * t.solid; } else { if (t.sink) p.addScaledVector(up, -size * t.sink); s.setScalar(size); reach = (t.solid || 0) * size; if (t.hair) s.set(size * .6, size, size * .6); }
            const glowing = t.glowK;
            for (let m = 0; m < t.meshes.length - (glowing ? 1 : 0); m++) { if (t.palm && m === 1) { t1.set(PALMTOP[0], PALMTOP[1], PALMTOP[2]).multiplyScalar(size).applyQuaternion(q); p.add(t1); col.setRGB(.12, .6, .2); } else if (t.name === 'statue' && m === 1) col.setScalar(more > .55 ? 1 : 0); set(t.meshes[m], k); }
            if (glowing) { p.addScaledVector(up, t.name === 'geyser' || t.name === 'idol' ? 2 * size : size * .8); s.setScalar(size * 4.5); col.multiplyScalar(t.glowK); set(t.meshes.at(-1), k); }
            if (t.use) reach = t.r * (t.name === 'singer' ? size * .5 : size);
          }
          at.set(t, k + 1);
          if (layer === 'mid' && (t.use || t.solid)) items.push({ kind: t.use || t.name, p: pos.clone(), r: reach, key: id, solid: !!t.solid || t.name === 'crate' });
        }
      }
    }
  }
  if (layer === 'mid') plantOases(at, b);
  for (const t of mine) for (const m of t.meshes) { m.count = at.get(t); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
}
// is the ground level enough round here for a pool, and if so lift it to the highest of its rim
function pond(pos, up, size, b, d) {
  const a = t1.set(0, 1, 0).cross(up).normalize(), c = new V().crossVectors(up, a); let lo = pos.length(), hi = lo;
  for (let i = 0; i < 6; i++) { const th = i * 1.047; d.copy(pos).addScaledVector(a, Math.cos(th) * size * .001).addScaledVector(c, Math.sin(th) * size * .001).normalize(); const r = surface(d, b).length(); lo = Math.min(lo, r); hi = Math.max(hi, r); }
  if (hi - lo > .0016) return false; pos.setLength(hi); d.copy(pos).normalize(); return true;
}
// palms and green round the water
function greenery(pos, up, size, R) {
  const a = new V(0, 1, 0).cross(up).normalize(), c = new V().crossVectors(up, a);
  for (let i = 0; i < 6; i++) oasisAt.push({ th: R() * TAU, r: size * (1.02 + R() * .5), h: 4 + R() * 6, spin: R() * TAU, lean: (R() - .5) * .5, pos: pos.clone(), a: a.clone(), c: c.clone() });
}
const oasisAt = [];
function plantOases(at, b) {          // after everything else: the palms that ring the pools
  const palm = kinds.find(t => t.name === 'palm'), up = new V(), d = new V(); let k = at.get(palm);
  for (const o of oasisAt) { if (k >= palm.meshes[0].instanceMatrix.count) break; d.copy(o.pos).addScaledVector(o.a, Math.cos(o.th) * o.r * .001).addScaledVector(o.c, Math.sin(o.th) * o.r * .001).normalize(); const pos = surface(d, b); up.copy(pos).normalize();
    q.setFromUnitVectors(Y, up).multiply(qy.setFromAxisAngle(Y, o.spin)).multiply(qx.setFromAxisAngle(X, o.lean)); p.copy(pos).sub(anchor).multiplyScalar(1000); s.setScalar(o.h); col.setScalar(1); m4.compose(p, q, s); palm.meshes[0].setMatrixAt(k, m4); palm.meshes[0].setColorAt(k, col);
    t1.set(PALMTOP[0], PALMTOP[1], PALMTOP[2]).multiplyScalar(o.h).applyQuaternion(q); p.add(t1); col.setRGB(.12, .65, .2); m4.compose(p, q, s); palm.meshes[1].setMatrixAt(k, m4); palm.meshes[1].setColorAt(k, col); k++; }
  at.set(palm, k); oasisAt.length = 0;
}
// look round the hole and put things on what the eye meets
function delve(me, P) {
  if (deepAnchor.distanceTo(me) > .05) { deco.length = 0; deepAnchor.copy(me); }
  const eye = me.clone().addScaledVector(t1.copy(me).normalize(), .0012), R = Math.random;
  for (let i = 0; i < (low ? 14 : 30); i++) {
    const d = new V(R() * 2 - 1, R() * 2 - 1, R() * 2 - 1).normalize(), far = .011, k = DG.sight(eye, d, far); if (k >= far || k < .0006) continue;
    const at = eye.clone().addScaledVector(d, k - .00004), under = (P.terrain(at) - at.length()) * 1000, st = stratumAt(under); if (!st || deco.some(o => o.p.distanceToSquared(at) < 1.6e-6)) continue;
    deco.push({ p: at, n: d.negate(), st, size: .8 + R() * 1.4, roll: R() * TAU }); if (deco.length > 200) deco.shift();
  }
  const n = [0, 0, 0];
  for (const o of deco) { const m = veins[o.st - 1], i = n[o.st - 1]; if (i >= m.instanceMatrix.count) continue; q.setFromUnitVectors(t1.set(0, 0, 1), o.n).multiply(qy.setFromAxisAngle(t1, o.roll)); p.copy(o.p).sub(deepAnchor).multiplyScalar(1000); s.setScalar(o.size); m.setMatrixAt(i, m4.compose(p, q, s)); n[o.st - 1]++; }
  veins.forEach((m, i) => { m.count = n[i]; m.instanceMatrix.needsUpdate = true; });
}
const LAMP = [0xffffff, 0xd8e4ff, 0xff8a30, 0xb04cff];
// me: where you are (km, the planet's own axes). fq: the planet's turn. under: metres of rock over your head
export function update(dt, me, b, P, fq, under) {
  if (!kinds) return; T.value = S.time % 1000;
  const keyOf = C_ => { const step = C_ / (b.R * 1000) * 180 / Math.PI; return `${Math.floor(latOf(me) / step)}:${Math.floor(lonOf(me) / step * Math.cos(latOf(me) * Math.PI / 180))}`; };
  if ((age -= dt) < 0) { age = 40; midKey = nearKey = ''; cells.clear(); }          // now and then lay it all again: holes get dug
  if (under < 3) { const mk = keyOf(MID), nk = keyOf(NEAR); if (mk !== midKey) { midKey = mk; lay('mid', me, b); nearKey = ''; } if (nk !== nearKey) { nearKey = nk; lay('near', me, b); } }
  const st = stratumAt(under); if (under > 3 && (deepAge -= dt) < 0) { deepAge = .7; delve(me, P); }
  M.gun.toCam(anchor, p); for (const t of kinds) for (const m of t.meshes) { m.position.copy(p); m.quaternion.copy(fq); }
  M.gun.toCam(deepAnchor, p); for (const m of veins) { m.position.copy(p); m.quaternion.copy(fq); m.visible = under > 2; }
  M.gun.toCam(t1.copy(me).addScaledVector(p.copy(me).normalize(), .02 + Math.sin(S.time * .13) * .001), motes.position); motes.quaternion.copy(fq); motes.visible = under < 3;
  lamp.intensity = st ? 9 : 0; if (st) { lamp.color.set(LAMP[st]); M.gun.toCam(t1.copy(me).addScaledVector(p.copy(me).normalize(), .0022), lamp.position); }
}
export const forget = () => { used.clear(); items.length = 0; deco.length = 0; cells.clear(); midKey = nearKey = ''; age = 0; };
export const relay = () => { age = 0; };
