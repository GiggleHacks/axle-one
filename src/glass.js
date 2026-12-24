// glass.js v1.0 - window glass and shop signs of the buildings you can walk into (ruin.js). Close by you see through it; further off it turns into the dark window of the far picture.
import * as THREE from 'three'; import { blocks } from './sites.js';
let M = null; const U = { l: { value: 1 }, n: { value: 0 } }; export function mat() {
  return M ||= new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 a; varying vec3 v, m; varying vec2 b; void main(){ vec4 q = modelViewMatrix*vec4(position,1.); v = q.xyz; m = normalize(normalMatrix*normal); b = a; gl_Position = projectionMatrix*q;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 v, m; varying vec2 b; uniform float l, n; void main(){
#include <logdepthbuf_fragment>
float d = length(v); vec3 e = v/d, k = normalize(m); float inn = step(0., dot(e,k)), c = abs(dot(e,k)), f = .04+.96*pow(1.-c,5.); vec3 r = reflect(e, inn > .5 ? -k : k); vec3 sky = mix(vec3(.20,.19,.17), vec3(.45,.60,.80), smoothstep(-.1,.5,r.y))*(l*.95+.02);
float far = smoothstep(22.,58.,d)*(1.-inn); vec3 o = sky*(.55+f); o = mix(o, vec3(.030,.040,.052)*l + sky*f*.8, far*.8); o = mix(o, vec3(1.,.72,.40)*.42*step(.42,b.y), n*(.30+.70*far)*(1.-inn)); float a = mix(.13+f*.75, .93, far*(1.-n*.35)); if(inn > .5) a = .07+f*.3; if(b.x > .5){ o = vec3(.75,.88,.92)*(l*.8+.06); a = .5; } gl_FragColor = vec4(o, a); }` });
}
// loose corners: x y z, normal x y (z is 0), 1 for a splinter
export function geo(r, A) {
  const n = A.length / 6, p = new Float32Array(n * 3), m = new Float32Array(n * 3), a = new Float32Array(n * 2), { e, n: no, u } = r; for (let i = 0; i < n; i++) { const q = i * 6, x = A[q], y = A[q + 1], z = A[q + 2], X = A[q + 3], Y = A[q + 4], w = Math.floor(i / 6) * 12.9898 + r.b.seed * 77; p[i * 3] = (e.x * x + no.x * y + u.x * z) / 1000; p[i * 3 + 1] = (e.y * x + no.y * y + u.y * z) / 1000; p[i * 3 + 2] = (e.z * x + no.z * y + u.z * z) / 1000; m[i * 3] = e.x * X + no.x * Y; m[i * 3 + 1] = e.y * X + no.y * Y; m[i * 3 + 2] = e.z * X + no.z * Y; a[i * 2] = A[q + 5]; const h = Math.sin(w) * 43758.5453; a[i * 2 + 1] = h - Math.floor(h); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m, 3)); g.setAttribute('a', new THREE.BufferAttribute(a, 2)); g.computeBoundingSphere(); return g;
}
export function update(w) { U.l.value = Math.max(.03, w.lit ?? 1); U.n.value = 1 - Math.min(1, (w.lit ?? 1) * 2.2); }
// ---------------------------------------------------------------- the name over the door. All of them are real places, from the street map
let names = null, asked = 0; export const list = () => { if (!asked) { asked = 1; fetch('bake/index.json').then(r => r.json()).then(j => names = j.names).catch(() => { asked = 0; }); } return names; }, nameOf = r => r.name >= 1e5 ? town?.[r.name - 1e5] || '' : r.name ? list()?.[r.name] || '' : PLAIN[r.b.kind]?.[Math.floor(r.b.seed * 1e4) % PLAIN[r.b.kind].length] || '';
let town = null; blocks().then(b => town = b?.names);
// nobody wrote down what these are: something that could be there
const PLAIN = { 3: ['Liquor', 'Barber Shop', 'Hardware', 'Records', 'Pawn & Loan', 'Western Wear', 'Laundromat', 'Guitars', 'Auto Parts', 'Books', 'Furniture', 'Thrift Store', 'Tattoo', 'Boots & Hats', 'Antiques', 'Nails', 'Bikes', 'Vape & Smoke', '', '', '', '', ''], 9: ['Tacos', 'Basque Kitchen', 'Diner', 'Burgers', 'Pizza', 'Donuts', 'Saloon', 'BBQ', 'Coffee', 'Pho', 'Ice Cream', 'Carniceria'], 10: ['Gas', 'Fuel Stop', 'Truck Stop'], 11: ['Motel', 'Inn', 'Motor Lodge'], 12: ['Clinic', 'Dentist', 'Urgent Care'], 8: ['Market', 'Warehouse Deals', 'Supermarket'], 5: ['Oilfield Supply', 'Machine Shop', 'Welding', 'Storage', '', '', ''], 14: ['Bank'] };
const INK = [['#7a1712', '#fff3dc'], ['#12325e', '#ffffff'], ['#f3ead6', '#5a1a14'], ['#174a34', '#fff6df'], ['#1c1c1f', '#ffd36b'], ['#f7f7f2', '#1d3f77']];
export function sign(r) {
  const t = nameOf(r), b = r.b, f = b.front; if (!t || !(f >= 0)) return; const o = b.rings[0], i = f * 2, j = (i + 2) % o.length, dx = o[j] - o[i], dy = o[j + 1] - o[i + 1], l = Math.hypot(dx, dy), ex = dx / l, ey = dy / l, nx = -ey, ny = ex, c = document.createElement('canvas'), x = c.getContext('2d'); c.height = 96; const font = '900 62px "Arial Narrow",Impact,"Helvetica Neue",Arial,sans-serif'; x.font = font; c.width = Math.min(1600, Math.ceil(x.measureText(t.toUpperCase()).width) + 56); const [bg, ink] = INK[Math.floor(b.seed * 60) % INK.length]; x.fillStyle = bg; x.fillRect(0, 0, c.width, 96); x.strokeStyle = ink; x.lineWidth = 4; x.strokeRect(7, 7, c.width - 14, 82); x.font = font; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.toUpperCase(), c.width / 2, 51, c.width - 40);
  let h = b.kind === 0 ? .4 : .82, w = h * c.width / 96; if (w > l * .92) { h *= l * .92 / w; w = l * .92; } const s = b.sides.find(q => Math.abs((q.x - o[i]) * ny - 0) >= 0 && q.f && q.f.door >= 0), mid = s ? (s.f.door + .5) * s.f.cw : l / 2, m = Math.max(w / 2 + .1, Math.min(l - w / 2 - .1, mid)), z = Math.min(b.H - h * .6, b.L[1] > 3.3 ? 3.12 : 2.62), T = new THREE.CanvasTexture(c); T.colorSpace = THREE.SRGBColorSpace; T.anisotropy = 4;
  const at = (u, v) => { const X = o[i] + ex * (m + u * w / 2) + nx * .07, Y = o[i + 1] + ey * (m + u * w / 2) + ny * .07, Z = z + v * h / 2; return [r.e.x * X + r.n.x * Y + r.u.x * Z, r.e.y * X + r.n.y * Y + r.u.y * Z, r.e.z * X + r.n.z * Y + r.u.z * Z].map(q => q / 1000); }, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...at(-1, -1), ...at(1, -1), ...at(1, 1), ...at(-1, 1)], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([1, 0, 0, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere(); r.sign = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: T, side: THREE.DoubleSide, color: 0xb0b0b0 })); r.sign.renderOrder = 2; r.g.add(r.sign);
}
