// wreck.js v1.0 - what is left of a ship that blew up: two wheels that bounce away, a bent tube and scraps of steel.
// Works in metres around the place of the blast, so the game and the mock-ups can both use it.
import * as THREE from 'three'; import { K, DIM } from './ship.js';
const V = THREE.Vector3, QU = THREE.Quaternion, R = Math.random, t = new V(), t2 = new V(), q = new QU(), rnd = a => (R() - .5) * 2 * a;
let char = null, scrap = null;
export class Wreck {
  // tpl: ship template, rot: its attitude, vel: m/s, up: unit up, g: gravity m/s2, floor(p): metres above the ground (or null in space), low: phone
  constructor(tpl, rot, vel, up, g, floor, low) {
    this.root = new THREE.Group(); this.up = up.clone(); this.g = g; this.floor = floor; this.age = 0; this.P = []; char ||= new THREE.MeshStandardMaterial({ color: 0x1c1a19, roughness: .85, metalness: .6 }); scrap ||= new THREE.BoxGeometry(1, 1, 1);
    const add = (o, at, r, kick, spin) => { const p = { o, p: at.clone().applyQuaternion(rot), v: vel.clone().multiplyScalar(.55).add(at.clone().applyQuaternion(rot).normalize().multiplyScalar(kick)).addScaledVector(up, kick * (.5 + R() * .5)), w: new V(rnd(spin), rnd(spin), rnd(spin)), r, rest: 0 }; o.quaternion.copy(rot); this.root.add(o); this.P.push(p); return p; };
    const body = tpl.clone(true), wh = []; body.traverse(o => { if (o.name === 'wheel') wh.push(o); }); for (const w of wh) { const s = Math.sign(w.position.x) || 1; w.removeFromParent(); w.position.set(0, 0, 0); const h = new THREE.Group(); h.add(w); w.scale.setScalar(K); const p = add(h, new V(s * DIM.H * K, 0, 0), K, 15 + R() * 9, 2.5); p.wheel = w; p.w.addScaledVector(t.set(1, 0, 0).applyQuaternion(rot), -9 - R() * 8); }
    body.traverse(o => { if (o.isMesh) { if (o.material.isShaderMaterial || o.material.transparent) o.visible = false; else o.material = char; } }); add(body, new V(0, 0, .01), DIM.r * K * 1.4, 5, 1.6);
    for (let i = 0; i < (low ? 5 : 14); i++) { const m = new THREE.Mesh(scrap, char); m.scale.set(.15 + R() * .7, .04 + R() * .08, .15 + R() * 1.1); add(m, new V(rnd(4), rnd(1) + .5, rnd(4)), .12, 12 + R() * 20, 9); } this.root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }
  update(dt) {
    this.age += dt; for (const p of this.P) {
      if (!p.rest) { p.v.addScaledVector(this.up, -this.g * dt); p.p.addScaledVector(p.v, dt); const h = this.floor ? this.floor(p.p) - p.r : 1; if (h < 0) { p.p.addScaledVector(this.up, -h); const vn = p.v.dot(this.up); if (vn < 0) { t2.copy(p.v).addScaledVector(this.up, -vn); const e = p.wheel ? .58 : .3; p.v.copy(t2).multiplyScalar(p.wheel ? .93 : .6); if (vn < -1.2) { p.v.addScaledVector(this.up, -vn * e); p.bump = -vn; } p.w.multiplyScalar(p.wheel ? .9 : .5); if (p.v.length() < .4 && vn > -1.2) p.rest = 1; } } }
      const a = p.w.length(); if (a > .01 && !p.rest) p.o.quaternion.premultiply(q.setFromAxisAngle(t.copy(p.w).divideScalar(a), a * dt)); p.o.position.copy(p.p);
    }
  }
}
