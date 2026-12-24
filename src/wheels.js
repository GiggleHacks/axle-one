// wheels.js v1.1 - rubber marks and tire smoke. The bounce and grip themselves live in main.js.
import * as THREE from 'three';
const V = THREE.Vector3, m4 = new THREE.Matrix4(), a = new V(), b = new V(), c = new V(), up = new V();
export class Marks {                                        // a long ring of short dark strips laid on the ground
  constructor(scene, low) { this.n = low ? 320 : 1500; const g = new THREE.PlaneGeometry(1, 1); this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0x020202, transparent: true, opacity: .78, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, side: THREE.DoubleSide }), this.n); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.count = 0; this.mesh.visible = false; scene.add(this.mesh); this.list = []; this.last = new Map(); this.A = new V(); this.b = null; }
  // id: which wheel, p: contact point (km, body axes), ground: fn(dir) -> radius km, w: strip width m
  add(id, body, p, ground, w = .5) {
    if (this.b !== body) { this.b = body; this.list.length = 0; this.last.clear(); } const l = this.last.get(id); if (!l) { this.last.set(id, p.clone()); return; } const d = l.distanceTo(p) * 1000; if (d < .45) return; this.last.set(id, p.clone()); if (d > 14) return;
    const q = l.clone().add(p).multiplyScalar(.5); up.copy(q).normalize(); q.setLength(ground(q) + .00003); if (this.list.length >= this.n) this.list.shift(); this.list.push({ p: q, d: p.clone().sub(l).normalize(), l: d * 1.01, w }); this.dirty = true;
  }
  spot(p, body, ground) { if (this.b !== body) { this.b = body; this.list.length = 0; this.last.clear(); } up.copy(p).normalize(); const q = up.clone().multiplyScalar(ground(p) + .00003), d = a.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).addScaledVector(up, -a.dot(up)).normalize().clone(); if (this.list.length >= this.n) this.list.shift(); this.list.push({ p: q, d, l: .24, w: .24 }); this.dirty = true; }
  lift(id) { this.last.delete(id); }
  cut(at, r) { const n = this.list.length; this.list = this.list.filter(s => s.p.distanceTo(at) > r * 1.12); if (this.list.length !== n) this.dirty = this.list.length > 0; }          // the ground they were on is gone
  update(rel, body) {                                       // rel: body centre relative to the camera (km, space axes)
    const M = this.mesh; M.visible = this.list.length > 0 && body === this.b; if (!M.visible) return;
    if (this.dirty) { this.dirty = false; this.A.copy(this.list[this.list.length - 1].p); this.list.forEach((s, i) => { up.copy(s.p).normalize(); a.crossVectors(s.d, up).normalize(); b.crossVectors(up, a); m4.makeBasis(a.clone().multiplyScalar(s.w), b.multiplyScalar(s.l), up); m4.setPosition(c.copy(s.p).sub(this.A).multiplyScalar(1000)); M.setMatrixAt(i, m4); }); M.count = this.list.length; M.instanceMatrix.needsUpdate = true; }
    M.quaternion.copy(body.q); M.position.copy(this.A).applyQuaternion(body.q).add(rel).multiplyScalar(1000);
  }
}
