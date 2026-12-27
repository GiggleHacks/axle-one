// riprocket.js v1.0 - the giant rocket the Black Hole Ripper fires. Its length is 1 and its nose points along -z, so whoever draws it (ripper.js) only has to say how long it is: some metres as it leaves the barrel, longer than a planet is wide when it gets there
import * as THREE from 'three'; import { Kit, box, lathe, rod, plate, torus, ball, sticker } from './armory/forge.js';
const PI = Math.PI, V = THREE.Vector3; let tpl;
function model() {
  const k = new Kit('riprocket'), r = .092;
  k.add(lathe([[0, .4], [.07, .4], [r, .35], [r, .2]], 56), 'steel'); k.add(lathe([[r, .2], [r + .003, .198], [r + .003, .162], [r, .16]], 56), 'hazard'); k.add(lathe([[r, .16], [r, -.14]], 56), 'white'); k.add(lathe([[r, -.14], [r + .003, -.142], [r + .003, -.175], [r, -.177]], 56), 'dark');
  k.add(lathe([[r, -.177], [.089, -.23], [.08, -.29], [.066, -.35], [.047, -.41], [.024, -.46], [.012, -.475]], 56), 'red'); k.add(lathe([[.012, -.475], [.008, -.485], [.004, -.5], [0, -.5]], 24), 'bright'); for (const z of [.1, -.09]) k.add(torus(r + .001, .0025, 72), 'steel', [0, 0, z]);
  // four fins, and between them four boosters
  k.ring(4, 1, (x, y, a) => { k.add(plate([[.1, .085], [.34, .215], [.47, .235], [.47, .2], [.4, .075]], .014, .004), 'red', [0, 0, 0], [0, 0, a - PI / 2]); k.add(plate([[.2, .13], [.35, .205], [.43, .218], [.385, .11]], .0165, .001), 'white', [0, 0, 0], [0, 0, a - PI / 2]); }, 0);
  k.ring(4, .118, (x, y) => { k.add(rod(.03, .3, 28), 'white', [x, y, .23]); k.add(lathe([[.03, .08], [.026, .045], [.015, .01], [0, -.008]], 28), 'red', [x, y, 0]); k.add(torus(.0305, .002, 32), 'dark', [x, y, .13]); k.add(torus(.0305, .002, 32), 'dark', [x, y, .33]); k.add(lathe([[.027, .43], [.017, .38]], 28), 'dark', [x, y, 0]); k.add(rod(.025, .003, 24), 'glow:ffb050:2', [x, y, .422]); }, PI / 4);
  k.add(lathe([[.062, .49], [.05, .45], [.036, .4]], 40), 'dark'); k.add(lathe([[.034, .4], [.048, .45], [.06, .49]], 40), 'copper'); k.add(rod(.055, .003, 36), 'glow:ffd890:3', [0, 0, .478]);
  k.ring(8, r + .001, (x, y, a) => { k.add(ball(.009, 14), 'glow:a060ff:1.8', [x, y, -.158]); k.add(box(.006, .012, .05, .002), 'steel', [x, y, .28], [0, 0, a]); }, PI / 8);
  sticker(k, 'RETURN TO SENDER', .27, .05, [r + .005, 0, .005], [0, PI / 2, 0], { bg: '#d8dde2', fg: '#b01e22', edge: false }); sticker(k, 'RETURN TO SENDER', .27, .05, [-r - .005, 0, .005], [0, -PI / 2, 0], { bg: '#d8dde2', fg: '#b01e22', edge: false });
  return k.done();
}
// the fire behind it. Three cones in one another, thinner towards their edges
function flame(R, l, c, k) {
  const g = new THREE.CylinderGeometry(R * .55, R * 1.5, l, 40, 24, true); g.rotateX(-PI / 2); g.translate(0, 0, l / 2);          // the narrow end at the nozzle
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uC: { value: new V(...c) }, uL: { value: l }, uA: { value: k } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uT, uL; varying float vZ, vF, vA; void main(){ vZ = clamp(position.z/uL,0.,1.); vA = atan(position.y,position.x); vec3 p = position; p.xy *= 1. + vZ*.14*sin(uT*31.+vA*3.) + .05*sin(uT*53.-vZ*22.); p.xy *= 1.-.55*vZ*vZ; vec4 e = modelViewMatrix*vec4(p,1.); vec3 N = normalize(normalMatrix*normal); vF = abs(dot(N,normalize(e.xyz))); gl_Position = projectionMatrix*e;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uA; uniform vec3 uC; varying float vZ, vF, vA; void main(){
#include <logdepthbuf_fragment>
float w = .72 + .28*sin(vZ*34. - uT*47. + 2.*sin(vA*4.+uT*9.)); float z1 = clamp(1.-vZ,0.,1.), a = pow(z1,1.7)*smoothstep(0.,.55,vF)*w*uA; gl_FragColor = vec4(mix(uC, vec3(1.,.95,.8), pow(z1,6.)*.6)*a, 1.); }` })); m.frustumCulled = false; m.renderOrder = 10; m.position.z = .47; return m;
}
export function rocket() {
  if (!tpl) { tpl = model(); const L = new Map(); tpl.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; const m = o.material; if (!m.isMeshStandardMaterial) return; if (!L.has(m)) { const c = m.clone(); c.metalness = Math.min(.35, c.metalness); c.roughness = Math.max(.42, c.roughness); c.emissive.copy(c.color).multiplyScalar(.16); c.emissiveMap = c.map; c.emissiveIntensity = 1; L.set(m, c); } o.material = L.get(m); }); }          // it glows a little by itself: the night side of a world is no reason not to see it
  const g = new THREE.Group(), body = tpl.clone(), fl = [flame(.075, .95, [1, .34, .06], .75), flame(.055, .62, [1, .62, .2], .9), flame(.036, .34, [.75, .8, 1], 1)]; g.add(body, ...fl); g.userData = { body, fl }; return g;
}
const F = new V(0, 0, -1), q0 = new THREE.Quaternion();
// dir: where it flies, len: how long it is, t: seconds
export function pose(g, p, dir, len, t) { g.position.copy(p); g.quaternion.setFromUnitVectors(F, dir).multiply(q0.setFromAxisAngle(F, t * .7)); g.scale.setScalar(Math.max(1e-6, len)); for (const f of g.userData.fl) f.material.uniforms.uT.value = t; }
export function free(g) { g.removeFromParent(); for (const f of g.userData.fl) { f.geometry.dispose(); f.material.dispose(); } }          // the body is shared
