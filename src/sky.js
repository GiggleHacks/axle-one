// sky.js v1.0 - 43,878 real stars at their real distances, the Milky Way, and the galaxy seen from outside
import * as THREE from 'three';
import { P, radec } from './ephem.js';
import { starColor, detTex, Q } from './planet.js';
import { LY } from './data.js'; import { FAR } from './frame.js';
const V = THREE.Vector3;
export let cat = null;                                    // {pos (ly, game axes), mag, abs, ci, names, spect, named}
const ciT = ci => 4600 * (1 / (.92 * ci + 1.7) + 1 / (.92 * ci + .62));
const D = Math.PI / 180;
export const GC = radec(17.76112, -29.00775, 1), NGP = radec(12.85730, 27.12825, 1);           // unit vectors: galactic centre, north galactic pole
export const GCD = 26670;                                 // light years
export async function loadStars() {
  const [b, j] = await Promise.all([fetch('data/stars.bin').then(r => r.arrayBuffer()), fetch('data/stars.json').then(r => r.json())]); const a = new Float32Array(b), n = a.length / 5, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), abs = new Float32Array(n), T = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = a[i * 5], y = a[i * 5 + 1], z = a[i * 5 + 2], d = Math.hypot(x, y, z); pos[i * 3] = x; pos[i * 3 + 1] = z; pos[i * 3 + 2] = -y; abs[i] = a[i * 5 + 3] - 5 * Math.log10(d / 32.6156); T[i] = ciT(Math.max(-.4, Math.min(2, a[i * 5 + 4]))); const c = starColor(T[i]); col.set(c, i * 3); }
  return cat = { n, pos, col, abs, T, names: j.n, spect: j.s, named: j.p };
}
const SV = /* glsl */`
attribute vec3 col; attribute float am; uniform vec3 uC; uniform vec4 uB; uniform float uDim, uPx, uFar; varying vec3 vC; varying float vS;
void main(){ vec3 d = position - uC; float l = length(d); vec3 n = d/l; if(uB.w > .001){ float c = dot(n,uB.xyz), k = 1./(1.+uB.w*c); n = uB.xyz*(c+uB.w)*k + (n-uB.xyz*c)*sqrt(1.-uB.w*uB.w)*k; } vec3 v = (viewMatrix*vec4(n,0.)).xyz; gl_Position = projectionMatrix*vec4(v*1000.,1.); ${FAR}
  float m = am + 5.*log2(max(l,1e-4)/32.6156)*.30103; float f = pow(10., -.4*(m-1.6)); float s = clamp(1.5+1.25*pow(f,.3), 1.5, 9.); gl_PointSize = s*uPx; float e = f*7./(s*s); vS = s; vC = mix(vec3(dot(col,vec3(.33))),col,1.25)*min(max(e,.0)+.03*step(m,8.),14.)*uDim; if(m > 9.5 || l < .02) gl_Position = vec4(2.,2.,2.,1.); }`;
const SF = /* glsl */`varying vec3 vC; varying float vS; void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); if(r>1.) discard; float k = exp(-r*3.2)*(1.-r); gl_FragColor = vec4(vC*k,1.); }`;
export class Sky {
  constructor(low) {
    this.group = new THREE.Group(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(cat.pos, 3)); g.setAttribute('col', new THREE.BufferAttribute(cat.col, 3)); g.setAttribute('am', new THREE.BufferAttribute(cat.abs, 1));
    this.su = { uC: { value: new V() }, uDim: { value: 1 }, uPx: { value: 1 }, uFar: { value: 1 }, uB: { value: new THREE.Vector4(0, 0, -1, 0) } };
    this.stars = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.su, vertexShader: SV, fragmentShader: SF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); this.stars.frustumCulled = false; this.stars.renderOrder = -8; this.group.add(this.stars);
    // Milky Way panorama (NASA SVS Deep Star Maps 2020, celestial coordinates)
    const t = this.mw = new THREE.TextureLoader().load(Q.dir + 'milkyway.jpg'); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    this.mu = { map: { value: t }, uDim: { value: 1 }, uB: this.su.uB };
    this.pano = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.ShaderMaterial({ uniforms: this.mu, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: `varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*1000.,1.); ${FAR} }`, fragmentShader: `uniform sampler2D map; uniform vec4 uB; uniform float uDim; varying vec3 d; void main(){ vec3 n = normalize(d); if(uB.w > .001){ float c = dot(n,uB.xyz), k = 1./(1.-uB.w*c); n = normalize(uB.xyz*(c-uB.w)*k + (n-uB.xyz*c)*sqrt(1.-uB.w*uB.w)*k); } float ra = atan(-n.z,n.x)/6.2831853; vec3 c = textureLod(map, vec2(.5-ra, .5-asin(clamp(n.y,-1.,1.))/3.14159265), 0.).rgb; gl_FragColor = vec4(pow(c,vec3(1.25))*uDim*.62,1.); }` })); this.pano.frustumCulled = false; this.pano.renderOrder = -10; this.group.add(this.pano);
    this.makeGalaxy(low);
    this.makeFar();
  }
  makeGalaxy(low) {                                       // barred spiral, 4 arms, pitch ~12.5 deg, Sun 26,670 ly from the centre
    const X = GC.clone(), Y = NGP.clone(), Z = new V().crossVectors(X, Y).normalize(); X.crossVectors(Y, Z).normalize(); this.gBasis = new THREE.Matrix4().makeBasis(X, Y, Z); this.gCen = GC.clone().multiplyScalar(GCD);
    let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, gs = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.283 * r()); const n = low ? 60000 : 170000, p = new Float32Array(n * 3), c = new Float32Array(n * 3), z = new Float32Array(n);
    const pitch = Math.tan(12.8 * D), cc = (i, a, k) => { c[i * 3] = a[0] * k; c[i * 3 + 1] = a[1] * k; c[i * 3 + 2] = a[2] * k; };
    for (let i = 0; i < n; i++) {
      const u = r(); let x, y, h;
      if (u < .17) { const a = 7000 * Math.pow(r(), 1.7), w = 6.283 * r(), q = 2 * r() - 1, m = Math.sqrt(1 - q * q); x = a * m * Math.cos(w); y = a * m * Math.sin(w) * .8; h = a * q * .55; cc(i, [1, .72, .42], .5 + r() * .5); z[i] = 260 + 300 * r(); }
      else if (u < .25) { const a = (r() * 2 - 1) * 14500, w = 27 * D; const b = gs() * 1500; x = a * Math.cos(w) - b * Math.sin(w); y = a * Math.sin(w) + b * Math.cos(w); h = gs() * 700; cc(i, [1, .76, .48], .5 + .4 * r()); z[i] = 240 + 260 * r(); }
      else { const arm = r() < .82, R = arm ? 9500 + 43000 * Math.pow(r(), 1.5) : 4000 + 48000 * Math.pow(r(), 1.4); let th; if (arm) { const k = Math.floor(r() * 4), minor = k & 1; th = Math.log(R / 9500) / pitch + k * Math.PI / 2 + 27 * D + gs() * (minor ? .2 : .13) * (1 + 5000 / R); } else th = 6.283 * r(); x = R * Math.cos(th); y = R * Math.sin(th); h = gs() * (260 + R * .008); const hot = arm && r() < .32, pink = arm && !hot && r() < .05; cc(i, pink ? [1, .28, .42] : hot ? [.5, .68, 1] : [.95, .86, .78], (arm ? .8 : .35) * (.4 + r() * .8)); z[i] = pink ? 420 : 170 + 330 * r() * r(); }
      p[i * 3] = x; p[i * 3 + 1] = h; p[i * 3 + 2] = y;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('col', new THREE.BufferAttribute(c, 3)); g.setAttribute('sz', new THREE.BufferAttribute(z, 1));
    this.gu = { uM: { value: new THREE.Matrix4() }, uDim: { value: 0 }, uH: { value: 1000 } };
    this.gal = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.gu, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec3 col; attribute float sz; uniform mat4 uM; uniform float uDim, uH; varying vec3 vC; void main(){ vec3 q = (uM*vec4(position,1.)).xyz; vec3 v = (viewMatrix*vec4(q,0.)).xyz; float d = max(length(v),1.); gl_Position = projectionMatrix*vec4(v,1.); ${FAR} float s = sz*uH/d; gl_PointSize = clamp(s,1.6,46.); float k = min(s*s,46.*46.)/pow(clamp(s,1.6,46.),2.); vC = col*uDim*(.05+.5*min(k,1.))*smoothstep(150.,1500.,d)*clamp(9./max(s,9.),.12,1.); }`, fragmentShader: `varying vec3 vC; void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); if(r>1.) discard; gl_FragColor = vec4(vC*exp(-r*2.6)*(1.-r),1.); }` })); this.gal.frustumCulled = false; this.gal.renderOrder = -9; this.group.add(this.gal);
    // soft disc: arms + dust, painted analytically
    this.disc = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...this.gu, uDetT: { value: detTex } }, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: `uniform mat4 uM; varying vec2 p; void main(){ p = position.xy*56000.; vec3 v = (viewMatrix*vec4((uM*vec4(p.x,0.,p.y,1.)).xyz,0.)).xyz; gl_Position = projectionMatrix*vec4(v,1.); \n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z = clamp(gl_Position.z,0.,gl_Position.w);\n#else\ngl_Position.z = clamp(gl_Position.z,-gl_Position.w,gl_Position.w*.9999998);\n#endif\n }`, fragmentShader: `uniform sampler2D uDetT; uniform float uDim; varying vec2 p; void main(){ float R = length(p); vec3 n = texture2D(uDetT,p/38000.).rgb, m = texture2D(uDetT,p/9000.).rgb, q = texture2D(uDetT,p/2600.).rgb; vec2 w = p + (n.rg-.5)*4200. + (m.rg-.5)*1300.; float r = length(w), th = atan(w.y,w.x) - 27.*.0174533 - log(max(r,3000.)/9500.)/${pitch.toFixed(5)}; float a = pow(.5+.5*cos(th*4.),2.2)*(.75+.25*cos(th*2.)); float on = smoothstep(6000.,11000.,r)*smoothstep(54000.,24000.,r); float disk = exp(-r/15500.)*1.15*smoothstep(55000.,40000.,r); float bar = exp(-pow(abs(dot(w,vec2(-.454,.891)))/2300.,2.))*exp(-pow(abs(dot(w,vec2(.891,.454)))/13000.,4.)); float bul = exp(-R*R/2.6e7); float dust = pow(.5+.5*cos(th*4.+.85),7.)*on*smoothstep(.3,.75,m.b*.6+q.b*.4+.12); vec3 c = vec3(.62,.6,.66)*disk*(.28+.9*a*on)*(.55+m.b*.7+q.b*.25) + vec3(.28,.42,.8)*a*on*disk*1.1*(m.b+q.b*.5) + vec3(1.,.72,.42)*(bar*.55+bul*1.5); c += vec3(1.,.22,.36)*a*on*disk*smoothstep(.68,.8,q.b)*.9; c *= 1.-dust*.8; float al = clamp(disk*.9+bar*.5+dust*.6,0.,.92)*uDim; gl_FragColor = vec4(c*uDim*.8,al*.75); }` })); this.disc.frustumCulled = false; this.disc.renderOrder = -9.5; this.group.add(this.disc);
  }
  makeFar() {                                             // neighbouring galaxies: real directions, distances and apparent sizes
    const G = [['Andromeda Galaxy', .7123, 41.269, 2.537e6, 152000, .24, [1, .86, .72], 35], ['Triangulum Galaxy', 1.5642, 30.66, 2.73e6, 60000, .6, [.75, .85, 1], 23], ['Large Magellanic Cloud', 5.3929, -69.756, 163000, 32000, .75, [.85, .9, 1], 170], ['Small Magellanic Cloud', .8792, -72.8, 206000, 18900, .6, [.85, .92, 1], 45]];
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.12, 'rgba(255,255,255,.55)'); gr.addColorStop(.45, 'rgba(255,255,255,.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c);
    this.far = G.map(g => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(...g[6]).multiplyScalar(.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.renderOrder = -9.6; m.frustumCulled = false; m.userData = { name: g[0], gal: radec(g[1], g[2], g[3]), size: g[4], ratio: g[5], rot: g[7] * D, d: g[3] }; this.group.add(m); return m; });
  }
  bend(e, b) { this.su.uB.value.set(-e[8], -e[9], -e[10], b); }          // near light speed the whole sky slides together in front of you (aberration). e: the matrix whose -z is the way you go
  // ly: camera position in light years from the Sun; km precision not needed here
  update(ly, dim, px, H) {
    this.su.uC.value.copy(ly); this.su.uDim.value = dim; this.su.uPx.value = px; const d = ly.length(); t1.copy(ly).sub(this.gCen); const gz = Math.abs(t1.dot(NGP)), k = Math.max(THREE.MathUtils.smoothstep(gz, 900, 5000), THREE.MathUtils.smoothstep(t1.length(), 42000, 60000)); this.mu.uDim.value = dim * (1 - k); this.gu.uDim.value = k * dim; this.gu.uH.value = H;
    this.pano.visible = k < 1; this.gal.visible = this.disc.visible = k > 0; this.gu.uM.value.copy(this.gBasis).setPosition(this.gCen.x - ly.x, this.gCen.y - ly.y, this.gCen.z - ly.z); this.stars.visible = d < 60000;
    for (const m of this.far) { const u = m.userData; t1.copy(u.gal).sub(ly); const l = t1.length(); m.position.copy(t1).multiplyScalar(1e15 / l); const s = u.size * 1.5 * 1e15 / l; m.scale.set(s, s * u.ratio, 1); m.lookAt(0, 0, 0); m.rotateZ(u.rot); m.material.opacity = dim; }
  }
}
const t1 = new V();
// Black hole: light paths bent step by step through the Schwarzschild field, with a hot accretion disc
export function blackHole(mw) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: { uCam: { value: new V() }, uTime: { value: 0 }, uInv: { value: 1 }, map: { value: mw }, uDetT: { value: detTex } }, side: THREE.BackSide, depthWrite: true, transparent: true,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 v; uniform float uInv; void main(){ vec4 q = modelViewMatrix*vec4(position,1.); v = (vec4(q.xyz,0.)*viewMatrix).xyz*uInv; gl_Position = projectionMatrix*q;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCam; uniform float uTime; uniform sampler2D map, uDetT; varying vec3 v; const float B = 26.;
vec3 bg(vec3 n){ float ra = atan(-n.z,n.x)/6.2831853; vec3 c = textureLod(map, vec2(.5-ra,.5-asin(clamp(n.y,-1.,1.))/3.14159265),0.).rgb; return c*c*.9; }
void main(){
#include <logdepthbuf_fragment>
  vec3 rd = normalize(v), p = uCam; float b = dot(p,rd), c = dot(p,p)-B*B; if(c>0.){ float d = b*b-c; if(d<0.) discard; p += rd*max(0.,-b-sqrt(d)); }
  vec3 h = cross(p,rd); float h2 = dot(h,h); vec3 col = vec3(0.); float tr = 1.; bool hit = false; vec3 dv = rd;
  for(int i=0;i<150;i++){ float r2 = dot(p,p), r = sqrt(r2); if(r<1.){ hit = true; break; } if(r>B*1.02 && dot(p,dv)>0.) break; float st = clamp(r*.09,.03,1.6); vec3 a = -1.5*h2*p/(r2*r2*r); dv += a*st; vec3 q = p + dv*st;
    if(p.y*q.y < 0.){ vec3 x = mix(p,q,p.y/(p.y-q.y)); float R = length(x); if(R>2.6 && R<13.){ float an = atan(x.z,x.x), w = uTime*2.2/pow(R,1.5); float n = texture2D(uDetT,vec2((an+w)*.477,R*.11)).b*.6 + texture2D(uDetT,vec2((an+w)*1.27,R*.35)).b*.5; float e = smoothstep(2.6,3.4,R)*smoothstep(13.,6.,R); vec3 vel = normalize(vec3(-x.z,0.,x.x)); float dop = pow(1.+.55*dot(vel,-normalize(dv))/sqrt(R*.35),3.); vec3 hot = mix(vec3(1.,.36,.1),vec3(1.,.85,.66),smoothstep(9.,2.8,R)); float al = e*clamp(n*1.25-.15,0.,1.); col += tr*hot*al*dop*2.6*(4./R); tr *= 1.-al*.8; } }
    p = q; }
  if(!hit) col += tr*bg(normalize(dv)); gl_FragColor = vec4(col,1.); }` })); m.frustumCulled = false; return m;
}
