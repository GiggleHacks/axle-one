// bench.js v1.0 - guns on a bench: a picture of each from the side, or the way they lie before your eyes. Only for tools/armory_bench.mjs
import * as THREE from 'three'; import { studio, place, MODELS, build, hands } from './index.js';
export function bench(ids, look) {
  const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); ren.setSize(960, 600); ren.setPixelRatio(1); ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.05; const out = [];
  for (const m of MODELS) {
    if (ids.length && !ids.includes(m.id)) continue; const sc = new THREE.Scene(); sc.background = new THREE.Color(0x777b80); studio(sc, ren); const g = build(m.id); let tris = 0; g.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); const s = { t: 1, dt: .016, spin: .3, kick: 0, cyc: 0, charge: 0, full: 1, loaded: true, shots: 0 }; m.move?.(g, s); let cam;
    if (look === 'eye') { cam = new THREE.PerspectiveCamera(52, 1.6, .02, 20); const h = new THREE.Group(); h.add(g); hands(h, m); place(h, m); sc.add(h); }
    else { sc.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), d = Math.max(z.z, z.y * 1.5, z.x * 1.5) * (look === 'front' ? .72 : .8); cam = new THREE.PerspectiveCamera(35, 1.6, .01, 20); cam.position.copy(c).add(look === 'front' ? new THREE.Vector3(.62, .42, -1).normalize().multiplyScalar(d * 1.6) : look === 'back' ? new THREE.Vector3(-.75, .5, .8).normalize().multiplyScalar(d * 1.6) : new THREE.Vector3(1, .3, -.32).normalize().multiplyScalar(d * 1.5)); cam.lookAt(c); }
    ren.render(sc, cam); out.push([m.id, ren.domElement.toDataURL('image/png'), tris | 0]);
  } return out;
}
