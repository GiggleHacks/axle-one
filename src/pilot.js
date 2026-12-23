// pilot.js v2.0 - whoever is flying: the Quake player, his gun in his hands or on his back. Also the hands on the ship's yoke
import * as THREE from 'three'; import { Ranger } from './ranger.js';
let raw = null, buf = null; const HIP = .95, Y = new THREE.Vector3(0, 1, 0), turn = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI);
export async function loadHands() { buf = await fetch('data/hands.bin').then(r => r.arrayBuffer()); const n = new DataView(buf).getUint32(0, true); raw = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); raw.base = 4 + n; }
function geo(p) { let o = raw.base + p.off; const g = new THREE.BufferGeometry(), n = p.nv; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o, n * 3), 3)); o += n * 12; g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf, o, n * 4), 4, true)); o += n * 4; g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(buf, o, n * 4), 4, true)); o += n * 12; g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, p.nt * 3), 1)); return g; }
const gc = new Map(), mats = {}, mat = p => mats[p.r + '/' + p.m] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: p.r, metalness: p.m });
export function handMesh(outfit) { const g = new THREE.Group(); for (const p of raw.parts) if (p.o === outfit) { if (!gc.has(p)) gc.set(p, geo(p)); g.add(new THREE.Mesh(gc.get(p), mat(p))); } return g; }
export class Pilot {
  constructor(look = 0) { this.root = new THREE.Group(); this.q = new Ranger(look); this.root.add(this.q.root); this.look = look; this.outfit = 'suit'; this.t = 0; this.onStep = null; this.gun = null; this.pains = this.chops = 0; }
  wear(w) { this.outfit = w; this.q.dress(this.look, w === 'space'); }
  setLook(l) { if (l === this.look) return; this.look = l; this.wear(this.outfit); }
  shot(w) { if (w !== 8) this.q.fired(); }                  // 8 is the ship's laser
  chop() { this.chops = (this.chops + 1) % 8; this.q.swing(); }          // a kick. With his gun away he swings the axe
  hurt() { this.pains = (this.pains + 1) % 8; this.q.hurt(); }
  dispose() { this.q.dispose(); this.root.removeFromParent(); }
  // state: idle | walk | run | jump | swim | float | sit | grab. speed scales the cycle. aim: his gun is out, and points that far up
  update(dt, st, o = {}) {
    const sp = o.speed ?? 1, a0 = this.t; if (st === 'walk' || st === 'run') { this.t += dt * sp; if (Math.floor(this.t / Math.PI) !== Math.floor(a0 / Math.PI)) this.onStep?.(); } else if (st === 'swim') this.t += dt * (1.6 + sp);
    const g = this.gun; if (g) this.q.w = g.userData.w; this.q.update(dt, st, o, this.t / (Math.PI * 2), HIP); if (!g) return; const n = this.q.node[2]; if (g.parent !== this.q.root) this.q.root.add(g);
    g.visible = st !== 'sit'; g.scale.setScalar(.95); g.position.copy(n.position); g.quaternion.copy(n.quaternion).multiply(turn);          // the gun is made with its handle at zero and its barrel along -z, his hands hold +z
  }
}
