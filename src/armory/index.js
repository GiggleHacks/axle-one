// index.js v1.0 - the armory: every gun in the game by name or number, built once and copied, the light it is seen in, and how it is held
// numbers: 0-7 the eight you carry (src/gun.js), 8-12 the digging relics, 13 the Black Hole Ripper (public/arsenal/weapons.json: "vis")
import * as THREE from 'three'; import { GUNS } from './guns.js'; import { RELICS } from './relics.js'; import { RIPPER } from './ripper.js'; import { hand } from './forge.js';
export const MODELS = [...GUNS, ...RELICS, RIPPER], BY = Object.fromEntries(MODELS.map((m, i) => [m.id, i]));
const made = new Map(), V = THREE.Vector3;
export const model = k => MODELS[typeof k === 'number' ? k : BY[k]] || MODELS[0];
// a new one for each holder: the moving parts move by themselves, the shapes and metals are shared
export function build(k) { const m = model(k); if (!made.has(m.id)) made.set(m.id, m.make()); const g = made.get(m.id).clone(); g.traverse(o => { o.frustumCulled = false; }); g.userData = { model: m }; return g; }
let hands0 = null; export function hands(h, m) {          // both hands on it, for your own eyes only
  hands0 ||= [hand(1).done(), hand(-1).done()]; const r = hands0[0].clone(); r.position.set(0, -.032, .022 + ({ rocket: .03, bfg: .06, breaker: .06, bertha: .1, thumper: .04, mole: .03, ripper: .12 }[m.id] || 0)); r.rotation.set(-.32, 0, 0); h.add(r); if (!m.fore) return [r]; const l = hands0[1].clone(), [x, y, z, a, b, c] = m.fore; l.position.set(x, y, z); l.rotation.set(a, b, c, 'ZYX'); h.add(l); return [r, l];
}
export function place(h, m, e = [0, 0, 0]) { h.position.set(m.eye[0] + e[0], m.eye[1] + e[1], m.eye[2] + e[2]); h.rotation.set(...m.turn); }
// soft boxes round the metal, or it would have nothing to mirror. ren: whose graphics card
const envs = new WeakMap(); export function room(ren) {
  let t = envs.get(ren); if (t) return t; const sc = new THREE.Scene(), add = (c, k, p, s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); o.position.set(...p); sc.add(o); }; const w = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 p; void main(){ float h = p.y; vec3 c = mix(vec3(.10,.085,.075), vec3(.20,.23,.28), smoothstep(-.4,.5,h)); c = mix(c, vec3(.42,.36,.30), exp(-pow((h+.05)*7.,2.))); gl_FragColor = vec4(c,1.); }' })); sc.add(w);
  add(0xffffff, 9, [0, 9, -1], [9, .2, 3]); add(0xfff0dc, 7, [9, 4, 3], [.2, 3, 9]); add(0xbfdcff, 5, [-9, 3, -2], [.2, 5, 5]); add(0xffd9b0, 3.4, [3, 2, 10], [5, 2, .2]); add(0xffffff, 3, [2, 1, -11], [1, 6, .2]); add(0x000000, 1, [-3, 1, -10], [3, 7, .2]); const pm = new THREE.PMREMGenerator(ren); t = pm.fromScene(sc, .015).texture; pm.dispose(); envs.set(ren, t); return t;
}
export function studio(sc, ren) { sc.environment = room(ren); sc.environmentIntensity = .9; const a = new THREE.DirectionalLight(0xfff2e2, 2.2), b = new THREE.DirectionalLight(0x9cc8ff, 1.1); a.position.set(2, 4, 2.5); b.position.set(-3, 1, -2); sc.add(a, b); return { a, b }; }
