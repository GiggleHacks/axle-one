// gnosis-land.js v1.0 - what stands on Planet Gnosis: a forest of hair where the head has hair, glowing growths, idols, crates, bounce caps and geysers; and what shows in the walls of your holes on the way down
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as M from './main.js'; import { S, low } from './main.js'; import * as DG from './dig.js';
import { dirOf, latOf, lonOf } from './ephem.js';
import { colorAt } from './gnosis-head.js';
import { rng } from './cave-maze.js';
import { stratumAt } from './gnosis-waves.js';
const V = THREE.Vector3, C = THREE.Color, TAU = Math.PI * 2, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), p = new V(), s = new V(), t1 = new V(), col = new C(), Y = new V(0, 1, 0);
export const group = new THREE.Group(); group.visible = false;
export const items = [], used = new Set();          // what you can use, walk into or bounce on: { kind, p (km), r (m), key }
const CELL = 150, anchor = new V(), deepAnchor = new V(), deco = [];
let types, veins, lamp, key = '', age = 0, deepAge = 0;
function paint(g, fn) { const a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { fn(col, a.getX(i), a.getY(i), a.getZ(i)); c.set([col.r, col.g, col.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
const flat = g => g.index ? g.toNonIndexed() : g;
function inst(geo, mat, n) { const m = new THREE.InstancedMesh(geo, mat, n); m.count = 0; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, col.set(0xffffff)); group.add(m); return m; }
export function init(scene) {
  if (types) return; scene.add(group);
  const lit = (o = {}) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, ...o }), glow = (o = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, ...o });
  const hair = new THREE.CylinderGeometry(.03, .11, 1, 5, 8).translate(0, .5, 0), a = hair.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i); a.setX(i, a.getX(i) + y * y * .42); a.setZ(i, a.getZ(i) + Math.sin(y * 5) * .05); }
  const stem = flat(paint(new THREE.CylinderGeometry(.09, .16, 1, 8).translate(0, .5, 0), (c, x, y) => c.setRGB(.25 + y * .4, .2 + y * .3, .5 + y))), cap = flat(paint(new THREE.SphereGeometry(.6, 16, 6, 0, TAU, 0, Math.PI / 2).scale(1, .55, 1).translate(0, 1, 0), (c, x, y, z) => c.setScalar(.45 + Math.abs(Math.sin(Math.atan2(z, x) * 9)) * .4)));
  const gem = mergeGeometries([[0, 1, 0, 0], [.35, .6, .5, .2], [-.3, .7, -.4, .1], [.05, .5, .1, -.55]].map(([x, h, rz, rx]) => paint(new THREE.CylinderGeometry(0, .22, h * 2, 6).translate(0, h, 0).rotateZ(rz).rotateX(rx).translate(x, 0, rx), (c, u, v) => c.setScalar(.3 + v * .45))));
  const stone = paint(new THREE.DodecahedronGeometry(1, 0), (c, x, y, z) => c.setRGB(.2 + y * .05, .16 + y * .04, .14 + y * .04));
  const totem = mergeGeometries([flat(paint(new THREE.CylinderGeometry(.45, .7, 3, 7).translate(0, 1.5, 0), (c, x, y) => c.setRGB(.2 + Math.sin(y * 7) * .03, .15, .13))), flat(paint(new THREE.BoxGeometry(1.3, .8, .9).translate(0, 3.2, 0), c => c.setRGB(.24, .18, .15)))]), eyes = mergeGeometries([-.3, .3].map(x => paint(new THREE.SphereGeometry(.14, 8, 6).translate(x, 3.25, .46), c => c.setRGB(3, 1.6, .3))));
  const pad = mergeGeometries([flat(paint(new THREE.CylinderGeometry(1.3, .9, .35, 24).translate(0, .72, 0), (c, x, y, z) => c.setScalar(y > .88 ? .7 + Math.hypot(x, z) * .3 : .35))), flat(paint(new THREE.CylinderGeometry(.35, .55, .7, 10).translate(0, .3, 0), c => c.setRGB(.4, .3, .5)))]);
  const vent = flat(paint(new THREE.TorusGeometry(1, .4, 6, 14).rotateX(Math.PI / 2), (c, x, y, z) => c.setRGB(.16, .1, .12))), jet = paint(new THREE.CylinderGeometry(.5, .25, 7, 10, 6, true).translate(0, 3.5, 0), (c, x, y) => c.setRGB(.3, 1.1, 1.3).multiplyScalar(Math.max(0, 1 - y / 7)));
  const box = paint(new THREE.BoxGeometry(1.1, .8, .8).translate(0, .4, 0), c => c.setRGB(.13, .14, .17)), band = mergeGeometries([.16, .66].map(y => paint(new THREE.BoxGeometry(1.14, .07, .84).translate(0, y, 0), c => c.setRGB(.4, 2.6, 1.8))));
  const big = paint(new THREE.OctahedronGeometry(.7).scale(1, 2.6, 1).translate(0, 1.8, 0), (c, x, y) => c.setScalar(.35 + y * .18));
  const halo = paint(new THREE.TorusGeometry(.7, .06, 6, 32).translate(0, 2.2, 0), c => c.setScalar(1.6)), core = paint(new THREE.IcosahedronGeometry(.24, 0).translate(0, 2.2, 0), c => c.setScalar(2.4)), plinth = paint(new THREE.CylinderGeometry(.35, .6, 1.2, 6).translate(0, .6, 0), c => c.setRGB(.2, .17, .2));
  const n = low ? .5 : 1, T = (per, meshes, o = {}) => ({ per: per * n, meshes, ...o }), M2 = (g, m, k) => inst(g, m, Math.ceil(k));
  types = {
    hair: T(70, [M2(hair, new THREE.MeshStandardMaterial({ roughness: .6, metalness: .1 }), 1800)], { size: [3, 13], where: c => c[0] + c[1] + c[2] < 190 }),
    shroom: T(9, [M2(stem, glow(), 240), M2(cap, glow({ side: THREE.DoubleSide }), 240)], { size: [.5, 3.5], tint: [[.35, .55, 2.4], [1.3, .3, 2.2], [2.2, .25, 1.5], [.25, 1.2, 2]] }),
    gem: T(5, [M2(gem, glow(), 140)], { size: [.6, 3], tint: [[2.6, .35, 1.6], [1.3, .45, 2.6], [.2, 2, 2.1], [2.5, 1.6, .25], [.25, 2.2, .8]] }),
    stone: T(10, [M2(stone, lit({ flatShading: true }), 280)], { size: [.3, 2.2], solid: .9 }),
    totem: T(.9, [M2(totem, lit(), 40), M2(eyes, glow(), 40)], { size: [.8, 2.4], solid: .65 }),
    bounce: T(1.1, [M2(pad, glow(), 44)], { size: [1, 1.3], use: 'bounce', r: 1.3, tint: [[2.4, .4, 1.4], [.6, 2.2, .5]] }),
    geyser: T(.45, [M2(vent, lit(), 20), M2(jet, glow({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), 20)], { size: [1, 1.3], use: 'geyser', r: 1.1 }),
    crate: T(.55, [M2(box, lit({ metalness: .5 }), 24), M2(band, glow(), 24)], { size: [1, 1], use: 'crate', r: 1 }),
    singer: T(.3, [M2(big, glow(), 14)], { size: [.9, 1.6], use: 'singer', r: 1.2, tint: [[2.6, .35, 1.6], [.2, 2, 2.1], [2.5, 1.6, .25]] }),
    idol: T(.25, [M2(mergeGeometries([flat(halo), flat(core)]), glow(), 12), M2(plinth, lit(), 12)], { size: [1, 1.4], use: 'idol', r: 1.2, tint: [[1.6, 1.9, 2.6], [2.6, 1.4, 2.4]] }),
  };
  // in the walls of the holes: old bone, ember seams, burrow mouths with something looking out
  const bone = mergeGeometries([flat(paint(new THREE.SphereGeometry(.22, 10, 7).scale(1, .9, .8), c => c.setRGB(.62, .55, .42))), flat(paint(new THREE.SphereGeometry(.055, 6, 4).translate(-.08, .03, .16), c => c.setRGB(.02, .01, .01))), flat(paint(new THREE.SphereGeometry(.055, 6, 4).translate(.08, .03, .16), c => c.setRGB(.02, .01, .01))), flat(paint(new THREE.CylinderGeometry(.03, .03, .8, 5).rotateZ(1.2).translate(0, -.24, 0), c => c.setRGB(.55, .48, .36)))]);
  const seam = mergeGeometries([0, 1, 2, 3, 4].map(i => paint(new THREE.OctahedronGeometry(.07 + (i % 2) * .05).scale(1, 2.4, 1).rotateZ(1.2 + i * .25).translate(i * .17 - .34, Math.sin(i * 2) * .1, .03), c => c.setRGB(3, 1.1 + i * .15, .15))));
  const hole = mergeGeometries([flat(paint(new THREE.CircleGeometry(.5, 16).translate(0, 0, .03), c => c.setRGB(.004, 0, .006))), flat(paint(new THREE.TorusGeometry(.52, .09, 6, 18).translate(0, 0, .04), c => c.setRGB(.2, .07, .3))), flat(paint(new THREE.SphereGeometry(.045, 6, 4).translate(-.11, .02, .07), c => c.setRGB(3, .4, 2))), flat(paint(new THREE.SphereGeometry(.045, 6, 4).translate(.11, .02, .07), c => c.setRGB(3, .4, 2)))]);
  veins = [inst(bone, glow(), 90), inst(seam, glow(), 90), inst(hole, glow(), 40)];
  lamp = new THREE.PointLight(0xffffff, 0, 16, 1.5); group.add(lamp);
}
const surface = (dir, b) => { const o = dir.clone().multiplyScalar(b.R); return o.setLength(M.groundAt(o)); };
function lay(me, b) {          // everything within a few hundred metres, the same every time you come back
  const step = CELL / (b.R * 1000) * 180 / Math.PI, row = Math.floor(latOf(me) / step), lon = lonOf(me), at = {}; for (const k in types) at[k] = 0;
  anchor.copy(me); items.length = 0; const d = new V(), up = new V();
  for (let i = row - 2; i <= row + 2; i++) {
    const wide = step / Math.max(.15, Math.cos((i + .5) * step * Math.PI / 180)), c0 = Math.floor(lon / wide);
    for (let j = c0 - 2; j <= c0 + 2; j++) {
      const R = rng((i * 73856093) ^ (j * 19349663) ^ 4242);
      for (const k in types) {
        const t = types[k], n = Math.floor(t.per + R());
        for (let c = 0; c < n; c++) {
          const la = (i + R()) * step, lo = (j + R()) * wide, h = R(), spin = R() * TAU, pick = R(); if (at[k] >= t.meshes[0].instanceMatrix.count) continue;
          dirOf(Math.max(-89.9, Math.min(89.9, la)), lo, d); const rgb = colorAt(d); if (t.where && !t.where(rgb)) continue;
          const id = `${i}:${j}:${k}:${c}`; if (k === 'crate' && used.has(id)) continue;
          const pos = surface(d, b), size = t.size[0] + h * h * (t.size[1] - t.size[0]); up.copy(pos).normalize();
          if (k === 'hair') col.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, THREE.SRGBColorSpace).multiplyScalar(1.6); else if (t.tint) col.setRGB(...t.tint[Math.floor(pick * t.tint.length)]); else col.setScalar(1);
          q.setFromUnitVectors(Y, up).multiply(qy.setFromAxisAngle(Y, spin)); p.copy(pos).sub(me).multiplyScalar(1000); s.setScalar(size); if (k === 'hair') s.set(.6 + size * .1, size, .6 + size * .1); if (k === 'stone') p.addScaledVector(up, -size * .3);
          m4.compose(p, q, s); for (const m of t.meshes) { m.setMatrixAt(at[k], m4); m.setColorAt(at[k], col); } at[k]++;
          if (t.solid || t.use) items.push({ kind: t.use || k, p: pos, r: t.use ? t.r * size : t.solid * size, key: id, solid: !!t.solid || k === 'crate' });
        }
      }
    }
  }
  for (const k in types) for (const m of types[k].meshes) { m.count = at[k]; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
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
  if (!types) return; const step = CELL / (b.R * 1000) * 180 / Math.PI, k = `${Math.floor(latOf(me) / step)}:${Math.floor(lonOf(me) / step * Math.cos(latOf(me) * Math.PI / 180))}`;
  if ((age -= dt) < 0 || k !== key) { if (under < 3) { key = k; age = 6; lay(me, b); } else age = 1; }
  const st = stratumAt(under); if (under > 3 && (deepAge -= dt) < 0) { deepAge = .7; delve(me, P); }
  M.gun.toCam(anchor, p); for (const t in types) for (const m of types[t].meshes) { m.position.copy(p); m.quaternion.copy(fq); }
  M.gun.toCam(deepAnchor, p); for (const m of veins) { m.position.copy(p); m.quaternion.copy(fq); m.visible = under > 2; }
  lamp.intensity = st ? 9 : 0; if (st) { lamp.color.set(LAMP[st]); M.gun.toCam(t1.copy(me).addScaledVector(p.copy(me).normalize(), .0022), lamp.position); }
}
export const forget = () => { used.clear(); items.length = 0; deco.length = 0; key = ''; age = 0; };
export const relay = () => { age = 0; };
