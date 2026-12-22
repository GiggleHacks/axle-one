// sats.js v1.0 - 15,000+ real satellites moving on their real orbits (CelesTrak elements, SGP4)
import * as THREE from 'three';
import { twoline2satrec } from '../node_modules/satellite.js/dist/io.js'; import { propagate } from '../node_modules/satellite.js/dist/propagation/propagate.js';
import { bodies, addBody, temeToJ2000 } from './ephem.js';
import { SATS } from './data.js';
const V = THREE.Vector3, q = new THREE.Quaternion(), v = new V(), m = new THREE.Matrix4(), x = new V(), y = new V(), z = new V();
export class Sats {
  constructor() {
    this.names = []; this.ids = []; this.kind = []; this.lines = new Map(); this.live = []; this.t = 0; this.busy = false; this.n = 0; this.rot = new THREE.Quaternion(); this.rt = 0;
    this.u = { uDt: { value: 0 }, uPx: { value: 1 }, uFade: { value: 1 }, uCam: { value: new V() }, uS: { value: 1 }, uSun: { value: new V(1, 0, 0) } };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec3 vel; attribute float kind; uniform float uDt,uPx,uFade,uS; uniform vec3 uCam,uSun; varying vec3 vC; void main(){ vec3 p = position + vel*uDt; vec3 d = (p-uCam); float l = length(d); vec4 mv = viewMatrix*vec4(d*1000.*uS,1.); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(5200./l,1.7,5.5)*uPx; vC = (kind<.5?vec3(.55,.95,1.):kind<1.5?vec3(.42,.62,1.):kind<2.5?vec3(1.,.72,.25):vec3(.45,1.,.6))*uFade*(l>60000.?.35:.8); float b = dot(p,uSun); if(b<0. && length(p-uSun*b)<6371.) vC *= .28; if(length(position)>1e8||l<.4) gl_Position = vec4(2.,2.,2.,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vC; void main(){
#include <logdepthbuf_fragment>
vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); if(r>1.) discard; gl_FragColor = vec4(vC*(1.-r),1.); }` });
    this.pts = new THREE.Points(new THREE.BufferGeometry(), this.mat); this.pts.frustumCulled = false; this.pts.visible = false; this.pts.renderOrder = 7;
  }
  async load() {
    const t = await fetch('data/sats.tle').then(r => r.text()); const L = t.split('\n'); for (let i = 0; i + 2 < L.length; i += 3) this.lines.set(L[i + 1].slice(2, 7).trim(), i); this.L = L;
    for (const id in SATS) this.spawn(id, SATS[id]);
    this.w = new Worker('satworker.js'); this.w.onmessage = e => { const d = e.data; if (d.names) { this.names = d.names; this.ids = d.ids; this.kind = d.kind; this.n = d.names.length; this.ready = true; return; } this.arr = d.o; this.t = d.t; this.busy = false; const g = this.pts.geometry; if (!this.ib) { this.ib = new THREE.InterleavedBuffer(d.o, 6); g.setAttribute('position', new THREE.InterleavedBufferAttribute(this.ib, 3, 0)); g.setAttribute('vel', new THREE.InterleavedBufferAttribute(this.ib, 3, 3)); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(this.kind), 1)); g.setDrawRange(0, this.n); } else { this.ib.array = d.o; this.ib.needsUpdate = true; } }; this.w.postMessage({ tle: t });
  }
  spawn(id, d) {                                          // turn a catalogue entry into a body you can fly to
    const key = 'sat' + id; if (bodies[key]) return bodies[key]; const i = this.lines.get(String(id)); if (i === undefined) return null; const rec = twoline2satrec(this.L[i + 1], this.L[i + 2]); const nm = this.L[i].trim();
    const b = addBody(key, d || genericInfo(nm, id, rec), { type: 'sat', parent: bodies.earth, root: bodies.sun, rec, id: +id }); b.R = .004; b.vel = new V(); this.live.push(b); this.upd(b, this.now || Date.now()); return b;
  }
  upd(b, ms) {
    let p; try { p = propagate(b.rec, new Date(ms)); } catch { } if (!p || !p.position) return; const a = p.position, u = p.velocity; v.set(a.x, a.z, -a.y).applyQuaternion(this.rot); b.loc.copy(b.parent.loc).add(v); b.vel.set(u.x, u.z, -u.y).applyQuaternion(this.rot); b.alt = v.length() - 6371; b.speed = b.vel.length();
    y.copy(v).normalize(); z.copy(b.vel).addScaledVector(y, -b.vel.dot(y)).normalize(); x.crossVectors(y, z); m.makeBasis(x, y, z); b.q.setFromRotationMatrix(m); b.qInv.copy(b.q).conjugate();
  }
  update(ms, rate) {
    this.now = ms; if (Math.abs(ms - this.rt) > 6e7) { this.rt = ms; this.rot.copy(temeToJ2000(ms)); } for (const b of this.live) this.upd(b, ms); if (this.ready && !this.busy && Math.abs(ms - this.t) > Math.min(1500, 900 * Math.max(1, rate))) { this.busy = true; this.w.postMessage({ t: ms + (rate > 1 ? rate * 60 : 0) }); }
  }
  draw(relEarth, camKm, s, px, fade, sun) { this.pts.visible = !!this.ib && fade > .01; if (!this.pts.visible) return; q.copy(this.rot).conjugate(); this.u.uDt.value = (this.now - this.t) / 1000; this.u.uCam.value.copy(relEarth).negate().applyQuaternion(q); this.u.uSun.value.copy(sun).applyQuaternion(q); this.u.uS.value = s; this.u.uPx.value = px; this.u.uFade.value = fade; }
  // world position of swarm member i relative to Earth's centre
  at(i, o) { const a = this.arr, k = i * 6, dt = (this.now - this.t) / 1000; return o.set(a[k] + a[k + 3] * dt, a[k + 1] + a[k + 4] * dt, a[k + 2] + a[k + 5] * dt).applyQuaternion(this.rot); }
  pick(cam, dir, maxAng) { if (!this.arr) return null; let best = null, bs = maxAng; const c = v.copy(cam).applyQuaternion(q.copy(this.rot).conjugate()).clone(), d = dir.clone().applyQuaternion(q), a = this.arr, dt = (this.now - this.t) / 1000; const rc = c.length(); for (let i = 0; i < this.n; i++) { const k = i * 6, X = a[k] + a[k + 3] * dt - c.x, Y = a[k + 1] + a[k + 4] * dt - c.y, Z = a[k + 2] + a[k + 5] * dt - c.z, l = Math.hypot(X, Y, Z); if (l > 9e4) continue; const dt2 = (X * d.x + Y * d.y + Z * d.z) / l; const an = Math.acos(Math.min(1, dt2)) * (1 + Math.min(1.2, l / 30000)); if (an < bs) { const bd = c.x * X / l + c.y * Y / l + c.z * Z / l, h = Math.sqrt(Math.max(0, rc * rc - bd * bd)); if (bd < 0 && -bd < l && h < 6371) continue; bs = an; best = i; } } return best === null ? null : { i: best, ang: bs }; }
}
function genericInfo(n, id, rec) {
  const rev = rec.no * 1440 / (2 * Math.PI), per = 1440 / rev; const s = n.startsWith('STARLINK') ? ['Internet satellite, SpaceX', 'starlink', 'One of thousands of Starlink satellites that beam internet to the ground.'] : /^(GPS|NAVSTAR)/.test(n) ? ['Navigation satellite, USA', 'gps', 'Your phone listens to satellites like this one to find its position.'] : /^(GALILEO|GSAT0)/.test(n) ? ['Navigation satellite, Europe', 'gps', 'Part of Europe\'s Galileo navigation system.'] : /^(BEIDOU)/.test(n) ? ['Navigation satellite, China', 'gps', 'Part of China\'s BeiDou navigation system.'] : /^COSMOS/.test(n) ? ['Russian satellite', 'sat', 'The Cosmos name has been used for Soviet and Russian satellites since 1962.'] : /^ONEWEB/.test(n) ? ['Internet satellite, OneWeb', 'starlink', 'Part of the OneWeb internet network, about 1,200 km up.'] : /^(KUIPER|LEO-)/.test(n) ? ['Internet satellite, Amazon', 'starlink', 'Part of Amazon\'s satellite internet network.'] : /^(GOES|METEOSAT|HIMAWARI|NOAA|METEOR|FENGYUN|METOP)/.test(n) ? ['Weather satellite', 'sat', 'Weather forecasts depend on satellites like this one.'] : rev > .9 && rev < 1.1 ? ['Geosynchronous satellite', 'comsat', 'At this height one orbit takes one day, so it seems to hang still in the sky.'] : /^(ISS|CSS|SOYUZ|PROGRESS|SHENZHOU|TIANZHOU|CREW|CARGO|CYGNUS|DRAGON)/.test(n) ? ['Space station visitor or module', 'sat', 'Part of the traffic around the space stations.'] : ['Active satellite', 'sat', 'One of the working satellites circling Earth right now.'];
  return { name: n, kind: s[0], model: s[1], facts: [s[2], `It circles Earth once every ${per < 200 ? Math.round(per) + ' minutes' : (per / 60).toFixed(1) + ' hours'}.`], generic: 1 };
}
