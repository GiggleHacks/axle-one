// trail.js v1.0 - a ship going very fast near a world looks like a falling star: a white-gold head and a long, thin, straight tail of sparks, seen from very far off.
// Nothing extra is sent over the network: how fast the others go is read from where they were and where they are now.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import { mp } from './mp.js'; import * as C from './crater.js';
const V = THREE.Vector3, N = 48, a = new V(), b = new V(), c = new V(), d = new V(), e = new V(), side = new V(), ex = (dt, k) => 1 - Math.exp(-dt * k);
const T = new Map(); let group = null, quad = null;
const LOG_V = `#include <common>
#include <logdepthbuf_pars_vertex>
`, LOG_F = `#include <common>
#include <logdepthbuf_pars_fragment>
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n1(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
`;
const add = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide };
const tail = () => new THREE.ShaderMaterial({ ...add, uniforms: { uT: { value: 0 }, uI: { value: 0 }, uN: { value: 60 } }, vertexShader: LOG_V + `varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: LOG_F + `varying vec2 u; uniform float uT, uI, uN; void main(){
#include <logdepthbuf_fragment>
float t = u.x, s = u.y, flow = t*uN - uT*14.;
float core = exp(-s*s*26.), halo = exp(-s*s*4.5)*.16;
float clump = .55 + .9*n1(vec2(flow*.6, s*1.5)), spark = smoothstep(.78,.96,n1(vec2(flow*2.6, s*7.+floor(flow*.3)*3.1)))*exp(-s*s*2.2);
vec3 col = mix(vec3(5.,4.,2.2), vec3(2.2,1.25,.3), smoothstep(0.,.16,t)); col = mix(col, vec3(1.1,.5,.09), smoothstep(.2,1.,t));
float fade = pow(max(0.,1.-t),1.15), k = ((core*clump + halo) + spark*.9*smoothstep(.02,.2,t))*fade*uI;
gl_FragColor = vec4(col*k, 1.); }` });
const head = () => new THREE.ShaderMaterial({ ...add, uniforms: { uI: { value: 0 }, uS: { value: 1 } }, vertexShader: LOG_V + `uniform float uS; varying vec2 u; void main(){ u = position.xy; vec4 m = modelViewMatrix*vec4(0.,0.,0.,1.); m.xy += position.xy*uS; gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
#ifdef USE_LOGARITHMIC_DEPTH_BUFFER
vFragDepth = 1. + gl_Position.w - min(gl_Position.w*.5, uS*.4);
#elif defined(USE_REVERSED_DEPTH_BUFFER)
gl_Position.z = min(gl_Position.w, gl_Position.z*gl_Position.w/(gl_Position.w - min(gl_Position.w*.5, uS*.4)));
#endif
}`, fragmentShader: LOG_F + `varying vec2 u; uniform float uI; void main(){
#include <logdepthbuf_fragment>
float r = length(u); if(r>1.) discard; float core = exp(-r*r*90.), glow = exp(-r*r*14.), wide = exp(-r*3.6)*(1.-r);
vec3 col = vec3(14.,12.5,9.)*core + vec3(3.2,2.2,.8)*glow + vec3(.9,.55,.16)*wide; gl_FragColor = vec4(col*uI, 1.); }` });

export function init(scene) { group = new THREE.Group(); scene.add(group); quad = new THREE.PlaneGeometry(2, 2); return group; }
export const spare = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), tail()), new THREE.Mesh(new THREE.PlaneGeometry(2, 2), head())); return g; };
function make() {
  const g = new THREE.BufferGeometry(), uv = new Float32Array((N + 1) * 4), idx = []; for (let i = 0; i <= N; i++) uv.set([i / N, -1, i / N, 1], i * 4); for (let i = 0; i < N; i++) { const q = i * 2; idx.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const t = { line: new THREE.Mesh(g, tail()), glow: new THREE.Mesh(quad, head()), k: 0, dir: new V(), pos: new V(), used: 0, speed: 0 }; for (const m of [t.line, t.glow]) { m.frustumCulled = false; m.renderOrder = 12; group.add(m); } return t;
}
// p: head, metres from the camera. v: velocity km/s in space axes, or null when it stopped. centre: of the world, metres from the camera. own: the ship you sit in
function set(id, dt, p, v, k, centre, R, own) {
  let t = T.get(id); if (!t) { if (k <= 0) return; T.set(id, t = make()); }
  t.used = S.time; t.k += (k - t.k) * ex(dt, k > t.k ? 4 : 2.2); if (v && k > 0) { const sp = v.length(); a.copy(v).divideScalar(sp || 1); if (t.dir.lengthSq() < .5 || t.dir.dot(a) < .3) t.dir.copy(a); else t.dir.lerp(a, ex(dt, 10)).normalize(); t.speed += (sp - t.speed) * ex(dt, 6); }
  const on = t.k > .01; t.line.visible = t.glow.visible = on; if (!on) return; const dist = p.length();
  let L = own ? Math.min(420, t.speed * 420) : Math.min(R * .75, Math.max(t.speed * 2600, dist * .55, 140));
  // the tail stops where it would run into the world
  a.copy(t.dir).negate(); b.copy(p).sub(centre); const half = b.dot(a), inside = half * half - (b.lengthSq() - R * R); if (inside > 0) { const s = -half - Math.sqrt(inside); if (s > 0) L = Math.min(L, s); }
  const P = t.line.geometry.attributes.position.array, lead = own ? 7 : 0; for (let i = 0; i <= N; i++) {
    const f = i / N; c.copy(p).addScaledVector(a, lead + L * f); side.crossVectors(a, c).normalize(); const w = (own ? .7 + f * 3 : Math.max(3, c.length() * .0065) * (1 - f * .45));
    P.set([c.x - side.x * w, c.y - side.y * w, c.z - side.z * w, c.x + side.x * w, c.y + side.y * w, c.z + side.z * w], i * 6);
  }
  t.line.geometry.attributes.position.needsUpdate = true; const u = t.line.material.uniforms; u.uT.value = S.time; u.uI.value = t.k * (own ? .2 : 1); u.uN.value = own ? 30 : 90;
  t.glow.position.copy(p); const h = t.glow.material.uniforms; h.uS.value = own ? 9 : Math.max(16, dist * .065); h.uI.value = t.k * (own ? .05 : 1) * (.93 + .07 * Math.sin(S.time * 31 + id));
}
const drop = (id, t) => { group.remove(t.line, t.glow); t.line.geometry.dispose(); t.line.material.dispose(); t.glow.material.dispose(); T.delete(id); };
const world = b => b && (b.type === 'planet' || b.type === 'moon');
export function update(dt) {
  if (!group) return; const W = M.world, now = performance.now();
  // my own, only seen from outside
  const n = S.nav; if (S.mode === 'FLY' && !S.dead && !S.noShip && world(n) && S.F.b === n) {
    const k = S.view === 1 && !S.stand ? 0 : C.trailK(S.speed, S.navAlt, n.R); e.copy(S.vel); M.toW(e, d); M.toW(a.copy(S.pos).sub(M.camF), b).multiplyScalar(1000); const p = b.clone(), v = d.clone(); W.rel(n, S.F, M.camW, c).multiplyScalar(1000); set(0, dt, p, v, k, c.clone(), n.R * 1000, true);
  }
  for (const o of mp.others.values()) {
    const B = o.T.B, s = B[B.length - 1], q = B[B.length - 2], body = o.body; if (!s || !q || s.jump ||          // the last two reports, net.js
      !world(body) || body.root !== S.F.b.root) continue; let k = 0, v = null;
    const gap = (s[0] - q[0]) / 1000; if (gap > 0 && s[1] === q[1] && s[2] === q[2] && o.mode === 0 && !(o.dead > now) && !o.away) {
      v = new V(s[4] - q[4], s[5] - q[5], s[6] - q[6]).divideScalar(gap); const speed = v.length(); if (s[2]) v.applyQuaternion(body.q); const alt = Math.hypot(s[4], s[5], s[6]) - body.R; k = C.trailK(speed, s[2] ? alt : o.pos.length() - body.R, body.R);
    }
    if (!T.has(o.id) && k <= 0) continue; const p = o.rel.clone().multiplyScalar(1000); W.rel(body, S.F, M.camW, c).multiplyScalar(1000); set(o.id, dt, p, v, k, c.clone(), body.R * 1000, false);
  }
  for (const [id, t] of T) if (t.used !== S.time) drop(id, t);
}
export const seen = () => [...T].map(([id, t]) => ({ id, k: +t.k.toFixed(2), speed: +t.speed.toFixed(2), on: t.line.visible }));          // for the play tests
