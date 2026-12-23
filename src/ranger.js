// ranger.js v1.0 - the original Quake player, id Software's own model, skin and frames, ten frames a second and smoothed in between. pilot.js decides what he does, this draws it.
import * as THREE from 'three';
export const PILOTS = [['john', 'John'], ['ranger', 'Quake Ranger', ''], ['red', 'Red Ranger', '_red'], ['blue', 'Blue Ranger', '_blue'], ['green', 'Green Ranger', '_green'], ['yellow', 'Yellow Ranger', '_yellow']];      // the number of the place in this list is what other players are sent, so only ever add at the end
let D = null; const t0 = new THREE.Vector3(); const HIP = .74, mats = {};
export const ready = () => !!D;
export async function loadRanger() {
  const buf = await fetch('data/ranger.bin').then(r => { if (!r.ok) throw Error('ranger ' + r.status); return r.arrayBuffer(); }), n = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let o = 4 + n;
  const uv = new Float32Array(buf, o, h.nv * 2); o += h.nv * 8; const p = new Int16Array(buf, o, h.nf * h.nv * 3); o += h.nf * h.nv * 6; const nor = new Int8Array(buf, o, h.nf * h.nv * 3); o += h.nf * h.nv * 3; o += o % 2; const idx = new Uint16Array(buf, o, h.ni[0] + h.ni[1] + h.ni[2]);
  const P = Float32Array.from(p, v => v * h.scale), N = Float32Array.from(nor, v => v / 127), L = h.nv * 3;
  D = { ...h, uv, P, N, idx, L };
}
function mat(k) { if (mats[k]) return mats[k]; const t = new THREE.TextureLoader().load(`tex/ranger${PILOTS[k][2]}.png?v=1.10.0`); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.magFilter = THREE.NearestFilter; return mats[k] = new THREE.MeshStandardMaterial({ map: t, roughness: .85, metalness: 0 }); }
export class Ranger {
  constructor(glass) {
    const g = this.g = new THREE.BufferGeometry(), L = D.L; this.p = new THREE.BufferAttribute(D.P.slice(D.seq.stand[0] * L, (D.seq.stand[0] + 1) * L), 3).setUsage(THREE.DynamicDrawUsage); this.n = new THREE.BufferAttribute(D.N.slice(D.seq.stand[0] * L, (D.seq.stand[0] + 1) * L), 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.p); g.setAttribute('normal', this.n); g.setAttribute('uv', new THREE.BufferAttribute(D.uv, 2)); g.setIndex(new THREE.BufferAttribute(D.idx, 1)); this.mesh = new THREE.Mesh(g, mat(1)); this.mesh.frustumCulled = false; this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.root = new THREE.Group(); this.glass = new THREE.Mesh(glass.geometry, glass.material); this.glass.scale.set(1.12, 1.2, 1.14); this.glass.renderOrder = 9; this.root.add(this.mesh, this.glass); this.t = 0; this.shot = 9; this.kick = 0;
  }
  skin(k) { this.mesh.material = mat(k); }
  fired() { if (this.shot > .15) this.shot = 0; }
  // run: how far along his stride he is, in steps of a whole left and right
  update(dt, st, o, run, hip) {
    const armed = o.aim !== undefined, sit = st === 'sit', free = st === 'float' || st === 'grab'; if ((o.kick || 0) > this.kick + .05) this.fired(); this.kick = o.kick || 0; this.t += dt; this.shot += dt;
    const [s, f] = sit ? ['sit', 0] : armed && this.shot < .6 ? ['shotatt', this.shot * 10] : st === 'walk' || st === 'run' || st === 'swim' ? [armed ? 'rockrun' : 'axrun', run * 6] : st === 'jump' ? [armed ? 'rockrun' : 'axrun', 1.5 + Math.sin(this.t * 2) * .4] : [armed ? 'stand' : 'axstnd', this.t * (free ? 4 : 10)], [i0, n] = D.seq[s], q = (f % n + n) % n, i = Math.floor(q), k = q - i, a = i0 + i % n, o0 = a * D.L, c = (i0 + (s === 'shotatt' ? Math.min(n - 1, i + 1) : (i + 1) % n)) * D.L;
    const DP = D.P, DN = D.N, P = this.p.array, N = this.n.array, e = this.was === sit ? 1 - Math.exp(-dt * 24) : 1; this.was = sit;       // a short ease between one movement and the next
    for (let i = 0; i < D.L; i++) { P[i] += (DP[o0 + i] + (DP[c + i] - DP[o0 + i]) * k - P[i]) * e; N[i] += (DN[o0 + i] + (DN[c + i] - DN[o0 + i]) * k - N[i]) * e; } this.p.needsUpdate = this.n.needsUpdate = true;
    this.g.setDrawRange(0, sit || free ? D.ni[0] : D.idx.length); this.root.position.y = sit ? hip - HIP : 0; if (this.glass.visible) { const h = D.head[a], j = D.head[c / D.L], g = this.glass.position; t0.set(h[0] + (j[0] - h[0]) * k, h[1] + (j[1] - h[1]) * k, h[2] + (j[2] - h[2]) * k); g.lerp(t0, e); }
  }
  dispose() { this.g.dispose(); this.root.removeFromParent(); }
}
