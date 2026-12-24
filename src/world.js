// world.js v1.0 - draws the universe around the camera. The camera never moves: it always sits at (0,0,0) and everything else is placed around it.
import * as THREE from 'three';
import * as G from './glsl.js';
import { bodies, list, diff, baseRadius, dirOf } from './ephem.js';
import { Planet, Q, tex, starColor, rich, detTex } from './planet.js';
import { Sky, cat, blackHole } from './sky.js';
import { model } from './models.js';
import * as geo from './geo.js';
import { LY } from './data.js'; import { FAR, Lamps, deep, place } from './frame.js';
const V = THREE.Vector3, a1 = new V(), a2 = new V(), a3 = new V(), a4 = new V(), q1 = new THREE.Quaternion();
export const squash = d => d < 1e9 ? d : 1e9 * (1 + Math.log(d / 1e9));          // metres -> render metres: true scale up to a million km, compressed after that
const DOT = { mercury: [.8, .75, .7, 2.6], venus: [1, .96, .82, 4.2], earth: [.55, .75, 1, 3.6], mars: [1, .5, .3, 3.2], jupiter: [1, .88, .72, 4], saturn: [1, .88, .62, 3.4], uranus: [.6, .9, .95, 2.4], neptune: [.45, .6, 1, 2.2], pluto: [.9, .8, .7, 1.8], moon: [.95, .93, .88, 3.4] };
export class World {
  constructor(renderer, low) {
    this.r = renderer; this.low = low; const s = this.scene = new THREE.Scene(); this.planets = new Map(); this.vis = []; this.models = new Map(); this.glows = new Map();
    this.lamps = new Lamps(s); this.nx = 0; s.matrixWorldAutoUpdate = false; this.sky = new Sky(low); s.add(this.sky.group); this.dim = 1;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); s.add(this.sun, this.sun.target); this.lamp = new THREE.PointLight(0xfff2dc, 0, 60, 1.4); s.add(this.lamp); this.shine = new THREE.DirectionalLight(0xffffff, 0); s.add(this.shine, this.shine.target); this.amb = new THREE.HemisphereLight(0xffffff, 0x888888, .05); s.add(this.amb);
    const N = 90, g = new THREE.BufferGeometry(); this.dp = new Float32Array(N * 3); this.dc = new Float32Array(N * 4); g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3)); g.setAttribute('c', new THREE.BufferAttribute(this.dc, 4));
    this.dots = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { px: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute vec4 c; uniform float px; varying vec3 v; void main(){ gl_Position = projectionMatrix*vec4((viewMatrix*vec4(position,0.)).xyz*1000.,1.); ${FAR} gl_PointSize = (c.w*1.6+1.)*px; v = c.rgb; }`, fragmentShader: 'varying vec3 v; void main(){ float r = length(gl_PointCoord*2.-1.); if(r>1.) discard; gl_FragColor = vec4(v*(exp(-r*r*7.)*2.2+exp(-r*2.5)*.25)*(1.-r),1.); }' })); this.dots.frustumCulled = false; this.dots.renderOrder = -7; s.add(this.dots);
    // reflections: the real scene, seen from the ship, one cube face per frame
    this.crt = deep(renderer, new THREE.WebGLCubeRenderTarget(low ? 64 : 160, { type: THREE.HalfFloatType, generateMipmaps: false }), 1); this.cc = new THREE.CubeCamera(.5, 1e16, this.crt); this.cc.layers.enable(0); this.pm = new THREE.PMREMGenerator(renderer); this.face = 0; this.envT = null; this.hide = [];
  }
  lines() {                                               // country borders
    const { v, id } = geo.borderGeometry(), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setAttribute('id', new THREE.BufferAttribute(id, 1));
    this.bu = { uA: { value: 0 }, uSel: { value: -1 }, uCam: { value: new V() } }; this.borders = new THREE.LineSegments(g, new THREE.ShaderMaterial({ uniforms: this.bu, transparent: true, depthWrite: false, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float id; uniform float uSel; uniform vec3 uCam; varying float s, f; void main(){ s = abs(id-uSel)<.5?1.:0.; vec3 d = normalize(uCam-position); f = smoothstep(.02,.3,dot(d,position)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uA; varying float s, f; void main(){
#include <logdepthbuf_fragment>
gl_FragColor = vec4(mix(vec3(.75,.88,1.),vec3(1.5,.62,.2),s), uA*f*mix(.38,1.,s)); }` })); this.borders.frustumCulled = false; this.borders.renderOrder = 5; this.scene.add(this.borders);
  }
  planet(b) { let p = this.planets.get(b); if (!p) { if (b.exo && !b.d.tex) b.d.tex = /t1[fgh]/.test(b.key) ? 'europa' : 'mercury'; p = new Planet(b); this.planets.set(b, p); this.scene.add(p.group); } return p; }
  glow(b) { let g = this.glows.get(b); if (!g) { g = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uCol: { value: new V(...starColor(b.T || 5800)) }, uK: { value: .2 }, uTime: { value: 0 }, uPix: { value: 0 }, uSize: { value: 1 } }, vertexShader: G.GLOW_V, fragmentShader: G.GLOW_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); g.frustumCulled = false; g.renderOrder = 8; this.glows.set(b, g); this.scene.add(g); } return g; }
  rel(b, F, camW, o) { return diff(b, F.b, o).sub(camW); }
  // F: {b, rot}, camW: camera in km relative to F.b (space axes)
  draw(F, camW, cam, o) {
    const { now, time, H, oz, nav, target } = o, root = F.b.root, vis = this.vis; vis.length = 0; const ppr = H / 2 / Math.tan(cam.fov * Math.PI / 360); let nd = 0; for (const p of this.planets.values()) p.group.visible = false; for (const g of this.glows.values()) g.visible = false;
    const fwd = a4.set(0, 0, -1).applyQuaternion(cam.quaternion).clone(), half = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.hypot(1, cam.aspect)) + .06; this.navAlt = 1e30;
    for (const b of list) {
      const T = b.type; if (T === 'sat' || T === 'craft') continue; const same = b.root === root; if (!same && T !== 'star' && T !== 'bh') continue; const rel = this.rel(b, F, camW, a1), dc = rel.length(); if (T === 'moon' && dc > 6e7 && b !== target) continue; const R = b.R, d = Math.max(1e-4, dc - R), px = R / dc * ppr; const far = !same && dc > .024 * LY;
      const s = squash(d * 1000) / (d * 1000); vis.push({ b, rel: rel.clone(), d: dc, px, R }); if (b.gone) continue;          // ripped apart (ripper.js draws the pieces)
      if (T === 'star' && !far) {
        const g = this.glow(b), u = g.material.uniforms, size = Math.max(R * 6, dc * .11); g.visible = true; g.position.copy(rel).multiplyScalar(1000 * s); u.uSize.value = size * 1000 * s; u.uK.value = R / size; u.uTime.value = time; u.uPix.value = THREE.MathUtils.smoothstep(-px, -6, -1.2); u.uCol.value.set(...rich(b.T || 5800)).multiplyScalar(THREE.MathUtils.lerp(1, .22, THREE.MathUtils.smoothstep(px, 20, 260)));
      }
      if (T === 'bh') { if (dc < .024 * LY) { if (!this.hole) { this.hole = blackHole(this.sky.mw); this.scene.add(this.hole); } const h = this.hole; h.visible = true; h.position.copy(rel).multiplyScalar(1000 * s); h.scale.setScalar(R * 26 * 1000 * s); h.material.uniforms.uCam.value.copy(rel).multiplyScalar(-1 / R); h.material.uniforms.uTime.value = time; h.material.uniforms.uInv.value = 1 / (R * 1000 * s); h.quaternion.identity(); } else if (this.hole) this.hole.visible = false; }
      if (T !== 'bh' && !far && px > .7) {
        const p = this.planet(b); p.group.visible = true; a2.copy(rel).negate().applyQuaternion(b.qInv); a3.copy(a2).normalize(); const alt = b === nav && dc < R * 1.4 ? dc - p.ground(a2) : dc - baseRadius(b, a3); if (b === nav) this.navAlt = alt;
        const f = fwd.clone().applyQuaternion(b.qInv), see = (c, r) => { const x = c.x - a2.x, y = c.y - a2.y, z = c.z - a2.z, l = Math.sqrt(x * x + y * y + z * z); if (l < r * 1.2) return true; return Math.acos(Math.max(-1, Math.min(1, (x * f.x + y * f.y + z * f.z) / l))) < half + Math.asin(Math.min(1, r / l)); };
        const sd = T === 'star' ? a3.set(0, 1, 0) : b.d.shape?.light ? b.d.shape.light(a2, alt, b.q, a3) : a3.copy(b.loc).negate().normalize(); p.update(rel, s, sd.clone(), a2, alt, see, now, time, { oz }); if (b.crush) p.group.scale.multiplyScalar(1 - b.crush);
      } else if ((T !== 'star' && T !== 'bh') || (far && b.noCat)) { if (nd < 90) { const c = DOT[b.key] || (b.noCat ? [.8, .85, 1, 2.2] : [.75, .75, .75, 1.7]); const l = 1 / dc, k = this.dim; this.dp.set([rel.x * l, rel.y * l, rel.z * l], nd * 3); this.dc.set([c[0] * k, c[1] * k, c[2] * k, c[3]], nd * 4); nd++; } }
    }
    this.dots.geometry.setDrawRange(0, nd); this.dots.geometry.attributes.position.needsUpdate = this.dots.geometry.attributes.c.needsUpdate = true; this.dots.material.uniforms.px.value = o.pr;
    // nearby spacecraft
    for (const b of list) if (b.type === 'sat' || b.type === 'craft') {
      let m = this.models.get(b); if (b.root !== root) { if (m) m.visible = false; continue; } const rel = this.rel(b, F, camW, a1), d = rel.length(), max = b.type === 'craft' ? (b.parent.key === 'sun' ? 2e7 : 2.5e6) : 1.2e5; vis.push({ b, rel: rel.clone(), d, px: .01 / d * ppr, R: .01, sat: 1, dim: d > max });
      if (d < 90) { if (!m) { m = model(b.d.model); m.traverse(x => { if (x.isMesh) { x.castShadow = false; } }); this.scene.add(m); this.models.set(b, m); b.R = m.userData.r / 1000; } m.visible = true; m.position.copy(rel).multiplyScalar(1000); m.quaternion.copy(b.q); if (b.type === 'craft') { q1.setFromUnitVectors(a2.set(0, 0, 1), a3.copy(b.loc).negate().normalize()); m.quaternion.copy(q1); } } else if (m) m.visible = false;
    }
    if (this.borders) { const e = bodies.earth, on = e.root === root && o.borders && !e.gone; this.borders.visible = false; if (on) { const rel = this.rel(e, F, camW, a1), dc = rel.length(), alt = dc - e.R; const A = o.bAlpha * THREE.MathUtils.smoothstep(alt, 12, 60) * THREE.MathUtils.smoothstep(-alt, -90000, -30000); if (A > .01) { const s = squash(alt * 1000) / (alt * 1000), lift = e.R + THREE.MathUtils.clamp(alt * .012, .3, 40); this.borders.visible = true; this.borders.position.copy(rel).multiplyScalar(1000 * s); this.borders.scale.setScalar(lift * 1000 * s); this.borders.quaternion.copy(e.q); this.bu.uA.value = A; this.bu.uCam.value.copy(rel).negate().applyQuaternion(e.qInv).divideScalar(lift); } } }
    // light on the ship
    const star = root, rs = this.rel(star, F, camW, a1), ds = rs.length(); this.sunDir = rs.clone().normalize(); let vis1 = 1; this.day = 0; this.dim = 1;
    const own = nav?.d.shape?.light ? nav.d.shape.low(this.navAlt) : 0;          // a world that brings its own daylight (gnosis-head.js): it also falls on you, your ship and whatever lives there
    if (own > 0) nav.d.shape.light(a2.copy(this.rel(nav, F, camW, a4)).negate().applyQuaternion(nav.qInv), this.navAlt, nav.q, this.sunDir);
    for (const v of vis) if (v.b !== star && !v.sat && v.b.type !== 'star' && v.b.type !== 'bh' && !v.b.gone && v.px > 3) { const b = v.rel.dot(this.sunDir); if (b > 0) { const h = Math.sqrt(Math.max(0, v.d * v.d - b * b)), w = Math.max(star.R / ds * b, v.R * .012); vis1 *= THREE.MathUtils.smoothstep(h, v.R - w, v.R + w); } }
    vis1 += (1 - vis1) * own; this.lit = vis1; this.shineK = 0; if (nav && nav.type !== 'star' && nav.type !== 'bh') {
      const rn = this.rel(nav, F, camW, a2), dn = rn.length(), up = a3.copy(rn).normalize().negate(), se = up.dot(this.sunDir), f = (nav.R / dn) ** 2, c = nav.d.gas || ['earth', 'venus', 'titan'].includes(nav.key) ? .5 : .28; const col = DOT[nav.key] || [.8, .78, .75]; this.shine.color.setRGB(col[0], col[1], col[2]); this.shine.position.copy(up).negate(); this.shine.intensity = this.shineK = f * c * 2.6 * THREE.MathUtils.clamp(se * .85 + .2, 0, 1);
      const at = { earth: 9, venus: 16, titan: 40, mars: 11, t1e: 8 }[nav.key]; if (at) { const dens = Math.exp(-Math.max(0, this.navAlt) / at) * (nav.key === 'mars' ? .75 : 1); this.day = dens * THREE.MathUtils.smoothstep(se, -.16, .12); this.dim = 1 - Math.min(.985, this.day * 1.25); }
      if (this.day > 0) { const lowSun = THREE.MathUtils.smoothstep(se, -.02, .3); this.sun.color.setRGB(1, THREE.MathUtils.lerp(1, .55 + .43 * lowSun, dens1(this.navAlt)), THREE.MathUtils.lerp(1, .25 + .68 * lowSun, dens1(this.navAlt))); } else this.sun.color.setRGB(1, .985, .96);
    } else { this.shine.intensity = 0; if (nav && nav.type === 'star') { const k = (nav.R / this.rel(nav, F, camW, a2).length()) ** 2; this.shine.color.setRGB(1, .72, .42); this.shine.position.copy(a2).normalize(); this.shine.intensity = this.shineK = 5 * k; } this.sun.color.setRGB(...starColor(star.T || 5800).map(x => .35 + .65 * x)); }
    if (star.type === 'bh') this.sun.color.setRGB(1, .7, .45); if (ds > 3e11) vis1 *= Math.max(.05, 3e11 / ds); this.sun.intensity = 3.1 * vis1; this.sun.position.copy(this.sunDir).multiplyScalar(60); this.amb.intensity = .06 + own * .95 + this.day * .9 + (nav?.key === 'earth' ? .34 * (1 - this.day) * (1 - THREE.MathUtils.smoothstep(this.navAlt, 5, 120)) : 0); this.amb.color.setRGB(.7, .85, 1); this.amb.groundColor.setRGB(.45, .42, .38); this.amb.position.copy(nav ? a2.normalize().negate() : a3.set(0, 1, 0));
    for (const u of [this.dots]) u.visible = this.dim > .05;
    a1.copy(camW).add(diff(F.b, bodies.sun, a2)).divideScalar(LY); this.ly = (this.ly || new V()).copy(a1); this.sky.update(this.ly, this.dim, o.pr, H * o.pr);
  }
  ready() { this.lamps.update(); place(this.scene); }        // everything is where it belongs: before the picture is taken
  env(gap, now) {                                          // refresh the reflections a little at a time, one side every gap ms however fast the screen is
    if (this.envT && now < this.nx) return; this.nx = Math.max(now, this.nx + gap); place(this.scene); const r = this.r, sm = r.shadowMap, old = r.getRenderTarget(); if (this.cc.coordinateSystem !== r.coordinateSystem) { this.cc.coordinateSystem = r.coordinateSystem; this.cc.updateCoordinateSystem(); this.cc.updateMatrixWorld(true); }
    const off = this.hide.filter(o => o.visible); off.forEach(o => o.visible = false); const sw = []; for (const p of this.planets.values()) if (p.group.visible && p.tiles.visible) { p.tiles.visible = false; p.base.visible = true; p.base.updateWorldMatrix(true, false); sw.push(p); } const bv = this.borders?.visible; if (this.borders) this.borders.visible = false;
    const n = this.envT ? 1 : 6; for (let i = 0; i < n; i++) { r.setRenderTarget(this.crt, this.face); r.clear(); sm.autoUpdate = false; r.render(this.scene, this.cc.children[this.face]); this.face = (this.face + 1) % 6; } sm.autoUpdate = true;
    off.forEach(o => o.visible = true); sw.forEach(p => { p.tiles.visible = true; p.base.visible = false; }); if (this.borders) this.borders.visible = bv;
    if (this.face === 0) { const t = this.pm.fromCubemap(this.crt.texture, this.envT); this.envT = t; this.scene.environment = t.texture; this.scene.environmentIntensity = .95 * (this.envK ?? 1); } r.setRenderTarget(old);
  }
}
const dens1 = a => Math.exp(-Math.max(0, a) / 14);
export function alignStars(stars) {                      // keep one copy of each named star: move the catalogue entry onto ours
  const h = new Map(); for (const b of stars) if (b.gal && b.key !== 'sun') { const u = b.gal.clone().divideScalar(LY), l = u.length(), n = u.clone().normalize(); let best = -1, bs = .999985; for (let i = 0; i < cat.n; i++) { const x = cat.pos[i * 3], y = cat.pos[i * 3 + 1], z = cat.pos[i * 3 + 2], d = Math.hypot(x, y, z), c = (x * n.x + y * n.y + z * n.z) / d; if (c > bs && Math.abs(Math.log(d / l)) < .7) { bs = c; best = i; } } if (best < 0) { b.noCat = 1; continue; } const od = Math.hypot(cat.pos[best * 3], cat.pos[best * 3 + 1], cat.pos[best * 3 + 2]); cat.abs[best] += 5 * Math.log10(od / l); cat.pos[best * 3] = u.x; cat.pos[best * 3 + 1] = u.y; cat.pos[best * 3 + 2] = u.z; h.set(best, b); b.cat = best; } return h;
}
