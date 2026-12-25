// gloom.js - what the things underground are made of. Lit from your own helmet and fading into the dark; in the open air the sun does it.
// Shared shapes and a small helper to put parts together. Used by deep.js and folk.js.
import * as THREE from 'three';
const V = THREE.Vector3;
export const LIGHT = { uReach: { value: 30 }, uBoost: { value: 1 }, uDay: { value: 0 }, uSunV: { value: new V(0, 1, 0) } };
const VS = `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vN, vP; void main(){ vN = normalMatrix*normal; vec4 mv = modelViewMatrix*vec4(position,1.); vP = mv.xyz; gl_Position = projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`, FS = `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC, uSunV; uniform float uG, uA, uReach, uBoost, uDay; varying vec3 vN, vP; void main(){
#include <logdepthbuf_fragment>
  float d = length(vP); vec3 N = normalize(vN); float face = max(0., -dot(N, vP/max(d,1e-4))), x = d/uReach;
  float beam = .34 + .66*smoothstep(.76,.985,-vP.z/max(d,1e-4)); vec3 c = uC*((.05+.42*pow(face,1.5))*beam*uBoost/(1.+x*x) + uG + uDay*(.22+1.5*max(dot(N,uSunV),0.)));
  gl_FragColor = vec4(c, uA);
}`;
const made = new Map();
// colour, how much it shines by itself, how solid
export function gloom(color, glow = 0, alpha = 1) {
  const k = color + '|' + glow + '|' + alpha; let m = made.get(k);
  if (!m) { m = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uG: { value: glow }, uA: { value: alpha }, ...LIGHT }, vertexShader: VS, fragmentShader: FS, transparent: alpha < 1, depthWrite: alpha >= 1 }); made.set(k, m); }
  return m;
}
export const GEO = {
  ball: new THREE.IcosahedronGeometry(1, 2), rock: new THREE.IcosahedronGeometry(1, 0), box: new THREE.BoxGeometry(1, 1, 1), cone: new THREE.ConeGeometry(1, 1, 10), spike: new THREE.ConeGeometry(1, 1, 5), cyl: new THREE.CylinderGeometry(1, 1, 1, 12), dome: new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), ring: new THREE.TorusGeometry(1, .18, 8, 22), gem: new THREE.OctahedronGeometry(1, 0), tube: new THREE.CylinderGeometry(.6, 1, 1, 8),
};
// add a part to g. shape: a key of GEO, at: [x, y, z] metres, s: size (number or [x, y, z]), rot: [x, y, z]
export function part(g, shape, mat, at, s, rot) {
  const m = new THREE.Mesh(GEO[shape], mat); m.position.set(at[0], at[1], at[2]); if (Array.isArray(s)) m.scale.set(s[0], s[1], s[2]); else m.scale.setScalar(s); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.frustumCulled = false; g.add(m); return m;
}
// a picture painted here: a sign, a label, a screen
export function painted(w, h, draw, flat = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: flat ? THREE.DoubleSide : THREE.FrontSide }); m.userData.ctx = x; return m;
}
const mx = new THREE.Matrix4(), r = new V(), u = new V(), b = new V();
// stand o at the origin of its own frame with up pointing along up and its nose (-z) along fwd
export function face(o, up, fwd) {
  u.copy(up).normalize(); b.copy(fwd).addScaledVector(u, -fwd.dot(u)); if (b.lengthSq() < 1e-8) b.set(u.y, u.z, u.x).addScaledVector(u, -b.dot(u)); b.normalize().negate(); r.crossVectors(u, b); o.quaternion.setFromRotationMatrix(mx.makeBasis(r, u, b)); return o;
}
export const free = o => { o.traverse(x => { if (x.material?.map) { x.material.map.dispose(); x.material.dispose(); x.geometry.dispose(); } }); o.removeFromParent(); };
