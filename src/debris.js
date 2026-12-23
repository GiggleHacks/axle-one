// debris.js v1.0 - what flies off a ship when it blows up: torn plate, struts, lumps of tyre and embers. They tumble, fall, bounce and smoke.
import * as THREE from 'three';
import * as M from './main.js'; import { S, low } from './main.js'; import * as DG from './dig.js'; import * as snd from './audio.js';
const V = THREE.Vector3, Q = THREE.Quaternion, R = Math.random, rnd = a => (R() - .5) * 2 * a, t1 = new V(), t2 = new V(), t3 = new V(), m4 = new THREE.Matrix4(), qa = new Q(), qb = new Q(), one = new Q(), col = new THREE.Color();
const EACH = low ? 40 : 130; let kinds = null, light = null, clink = 0;
export function init(grp) {
  const bend = (g, k) => { const p = g.attributes.position, at = new Map(); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); if (!at.has(key)) at.set(key, [rnd(k), rnd(k), rnd(k)]); const d = at.get(key); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]); } g.computeVertexNormals(); return g; };
  const metal = new THREE.MeshStandardMaterial({ roughness: .42, metalness: .75, flatShading: true }), rubber = new THREE.MeshStandardMaterial({ color: 0x19191b, roughness: .9, flatShading: true }), wood = new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), stone = new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true, envMapIntensity: .4 }), ember = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 1.7, .35), toneMapped: false });
  kinds = [[bend(new THREE.BoxGeometry(1.5, .13, 1, 3, 1, 2), .2), metal, [0xc9ced6, 0x8b9199, 0x3a3e44, 0xf26822, 0xe8eef2]], [bend(new THREE.CylinderGeometry(.1, .14, 2.1, 6, 3), .12), metal, [0xc9ced6, 0x6d737b]], [bend(new THREE.TorusGeometry(.8, .34, 7, 9, Math.PI * .7), .1), rubber, []], [new THREE.TetrahedronGeometry(.34), ember, []]]
    .concat([[bend(new THREE.CylinderGeometry(.13, .17, 1.9, 5, 3), .14), wood, [0x6b4526, 0x8a5c34, 0x4a2f1a]], [bend(new THREE.IcosahedronGeometry(.55, 0), .2), wood, [0x2f6b24, 0x3f8230, 0x24521c, 0x5a9a3a]], [bend(new THREE.IcosahedronGeometry(.6, 0), .24), stone, [0x777777, 0x555555]], [bend(new THREE.BoxGeometry(1.5, .3, 1.1, 2, 1, 2), .16), stone, [0x9a948a, 0x7c766c]]]).map(([g, m, hues]) => { const mesh = new THREE.InstancedMesh(g, m, EACH); mesh.frustumCulled = false; mesh.castShadow = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const L = []; for (let i = 0; i < EACH; i++) { mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); if (hues.length) mesh.setColorAt(i, col.set(hues[i % hues.length])); L.push({ t: 0, p: new V(), v: new V(), ax: new V(), q: new Q(), w: 0, s: 1, puff: 0, F: null }); } grp.add(mesh); return { mesh, L, i: 0, live: 0 }; });
  light = new THREE.PointLight(0xffa04a, 0, 90, 1.5); grp.add(light);
}
// p: where (km), vel: how the ship was moving (m/s), n: how many bits, size in metres, speed in m/s
export function burst(p, vel, { n = 40, size = .4, speed = 18, mix = [0, 0, 0, 1, 2, 3, 3], glow = 1, tint = null } = {}) {          // kinds 6 and 7: lumps of rock and slabs of concrete, tint is their colour
  if (!kinds) return; const up = t3.copy(p).normalize(), ground = S.F.rot && (p.length() - M.groundAt(p)) * 1000 < 60; if (low) n = Math.ceil(n / 2);
  for (let k = 0; k < n; k++) { const K = kinds[mix[k % mix.length]], g = K.L[K.i = (K.i + 1) % EACH], hot = K === kinds[3];
    g.F = S.F.b; g.t = hot ? .5 + R() * 1.4 : 3.5 + R() * 4; g.v.set(rnd(1), rnd(1), rnd(1)).normalize(); if (ground && g.v.dot(up) < 0) g.v.addScaledVector(up, -1.7 * g.v.dot(up)); g.v.multiplyScalar(speed * (hot ? .8 + R() * 1.4 : .25 + R())); if (ground) g.v.addScaledVector(up, speed * (.15 + R() * .4)); if (vel) g.v.addScaledVector(vel, .6);
    g.p.copy(p).addScaledVector(t1.set(rnd(1), rnd(1), rnd(1)), size * 2 / 1000); g.ax.set(rnd(1), rnd(1), rnd(1)).normalize(); g.q.setFromAxisAngle(g.ax, R() * 6.28); g.w = rnd(14); g.s = size * (.45 + R() * R() * 1.5) * (hot ? .55 : 1); g.puff = k < (low ? 8 : 22) ? R() * .05 : 1e9; K.live = 1; if (tint) { const f = .7 + R() * .6; K.mesh.setColorAt(K.i, col.setRGB(tint[0] * f, tint[1] * f, tint[2] * f)); K.mesh.instanceColor.needsUpdate = true; } }
  if (!glow && light.intensity > 0) return; light.userData.p = p.clone(); light.userData.F = S.F.b; light.intensity = 30 * size * speed * glow;
}
// a tree going off: splinters from the trunk, leaves from the crown, a few sparks
export function timber(base, size) { const up = base.clone().normalize(), at = h => base.clone().addScaledVector(up, h * size / 1000); burst(at(1.2), null, { n: 16, size: size * .55, speed: 11, mix: [4, 4, 4, 3], glow: .5 }); burst(at(3.2), null, { n: 56, size: size * .5, speed: 9, mix: [5, 5, 5, 4], glow: 0 }); }
export function update(dt, fq) {
  if (!kinds) return; clink -= dt; const G = S.F.rot ? S.F.b.g || 1 : 0;
  for (const K of kinds) { if (!K.live) continue; let live = 0;
    for (let i = 0; i < EACH; i++) { const g = K.L[i]; if (g.t <= 0) continue; g.t -= dt; if (g.t <= 0 || g.F !== S.F.b) { g.t = 0; K.mesh.setMatrixAt(i, m4.makeScale(0, 0, 0)); live = 1; continue; } live = 1;
      const up = t3.copy(g.p).normalize(); if (G) g.v.addScaledVector(up, -G * dt); g.v.multiplyScalar(Math.exp(-dt * .25)); g.p.addScaledVector(g.v, dt / 1000); if (g.w) g.q.premultiply(qa.setFromAxisAngle(g.ax, g.w * dt));
      if (G && DG.near(g.p, .0005) && DG.rock(g.p)) { g.p.addScaledVector(g.v, -dt / 1000); g.v.multiplyScalar(-.3); g.w *= .5; if (g.v.lengthSq() < 2) g.w = 0; } else if (G) { const floor = M.groundAt(g.p) + g.s / 5000; if (g.p.length() < floor) { g.p.setLength(floor); const d = g.v.dot(up); if (d < -4 && clink <= 0 && K !== kinds[3] && K !== kinds[6] && K !== kinds[7]) { clink = .07; snd.play('clang', .2 / (1 + g.p.distanceTo(S.man.pos) * 1000 / 15), 1.2 + R()); } if (d < 0) g.v.addScaledVector(up, -d * 1.4); g.v.multiplyScalar(.62); g.w *= .55; if (g.v.lengthSq() < 1.5) g.v.set(0, 0, 0), g.w = 0; } }
      if (g.t > 1 && (g.puff -= dt) <= 0 && g.v.lengthSq() > 9) { g.puff = .05 + R() * .05; M.emit(g.p, t1.set(0, 0, 0), .5 + R() * .5, g.s * (1.4 + R()), [.1, .09, .09]); }
      const s = g.s * Math.min(1, g.t * 1.5); M.gun.toCam(g.p, t2); m4.compose(t2, qb.copy(fq).multiply(g.q), t1.setScalar(s)); K.mesh.setMatrixAt(i, m4); }
    K.mesh.instanceMatrix.needsUpdate = true; K.live = live;
  }
  if (light.intensity > 0) { light.intensity = light.userData.F === S.F.b ? light.intensity * Math.exp(-dt * 7) : 0; if (light.intensity < 1) light.intensity = 0; if (light.userData.p) M.gun.toCam(light.userData.p, light.position); }
}
