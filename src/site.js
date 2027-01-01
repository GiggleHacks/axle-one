// site.js v1.1 - a hand made place on the real globe: drawing it, standing in it, bumping into it. City asks it first wherever one stands.
import * as THREE from 'three';
import { ATM, ATM_U } from './glsl.js'; import { LAMPS } from './torchu.js'; import { Q } from './planet.js'; import { R, cam, world } from './main.js'; import { baseRadius, dirOf } from './ephem.js'; import { PLACES, MU, hides, blocks } from './sites.js'; import { hull, solid, trace, slide, floorAt, FEET } from './hull.js'; import * as GA from './gash.js'; import * as RU from './ruin.js'; import * as SR from './streets.js'; import { isle } from './jungle.js';
const V = THREE.Vector3, D = Math.PI / 180, KU = MU / 1000, SP = 1 / MU / 32, t1 = new V(), t2 = new V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), UP = 39;      // KU: km in a map unit. SP: the player counts 32 units to the metre, the map 39.4. UP: one metre
const DIGS = 24;          // the holes in the ground a place can show at once: the nearest ones
const RING = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const VERT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 aT; attribute vec4 aN;
#ifdef PROP
attribute vec4 aC; varying vec3 vC;
#else
attribute vec2 aL; varying vec2 vL;
#endif
uniform float uInv; varying vec3 vRel, vN, vM;
#ifdef FALLS
uniform float uSink[FALLS]; attribute float aF;
#endif
varying vec2 vUv; varying float vSky; flat varying vec3 vT;
void main(){
  vM = position; vUv = uv; vSky = max(aN.w, 0.); float g = mod(aT.y, 1024.); vT = vec3(aT.x, g, (aT.y - g)/64512.);
  #ifdef PROP
  vC = aC.rgb;
  #else
  vL = aL;
  #endif
  vec3 at = position;
  #ifdef FALLS
  if(aF > .5 && at.z > FALLZ){ float k = uSink[int(aF + .5) - 1]; if(k > 0.) at.z = max(at.z - k, FALLZ - 40.); }          // a building that came down sinks into its own rubble
  #endif
  vec4 mv = modelViewMatrix*vec4(at,1.); gl_Position = projectionMatrix*mv; vRel = (vec4(mv.xyz,0.)*viewMatrix).xyz*uInv; vN = mat3(modelMatrix)*aN.xyz;
  #include <logdepthbuf_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
precision highp sampler2DArray;
uniform vec4 uDig[${DIGS}]; uniform int uDigN; uniform sampler2DArray uTex; 
#ifdef TWO
uniform sampler2DArray uTex2;
#endif
uniform sampler2D uLight; uniform float uInv, uTime; uniform vec4 uLamp, uTorchP[4]; uniform vec3 uTorchD[4]; uniform vec2 uNite;
varying vec3 vRel, vN, vM; varying vec2 vUv; varying float vSky; flat varying vec3 vT;
#ifdef PROP
varying vec3 vC;
#else
varying vec2 vL;
#endif
${LAMPS}${GA.GLSL}${ATM_U}${ATM}
vec4 pic(float l){          // the pictures of one size lie in one pile, or in two (TWO: how many are in the first)
  #ifdef TWO
  vec2 a = dFdx(vUv), b = dFdy(vUv); return l < TWO-.5 ? textureGrad(uTex, vec3(vUv,l), a, b) : textureGrad(uTex2, vec3(vUv,l-TWO), a, b);
  #else
  return texture(uTex, vec3(vUv, l));
  #endif
}
void main(){
  #include <logdepthbuf_fragment>
  float scar = 0.;
  for(int i = 0; i < uDigN; i++){ if(distance(vM, uDig[i].xyz) < uDig[i].w) discard; }
  #ifdef HOLES
  for(int i = 0; i < uHoleN; i++){ vec3 q = vM - uHoles[i].xyz; float l = length(q), k = l - bump(q/max(l,1e-3), uHoles[i])*uHoles[i].w; if(vM.z > uHoleZ[i]+.6){ if(k < 0.) discard; scar = max(scar, 1.-smoothstep(0.,5.+uHoles[i].w*.16,k)); } }
  #endif
  vec4 t = pic(vT.x); 
  #ifdef CUT
  if(t.a < .5) discard;
  #endif
  float dist = length(vRel); vec3 rd = vRel/dist, pw = uCam + vRel, up = normalize(pw), N = normalize(vN); if(dot(N,rd) > 0.) N = -N;
  #ifdef PROP
  vec3 lm = max(vC*1.275, vec3(.3))*(.80 + .12*dot(N,up) + .16*max(0.,dot(N,normalize(up + vec3(.3,.1,.2)))));
  #else
  vec3 lm = texture(uLight, vL).rgb;
  #endif
  // in Quake this map is 1.125 * (2.9 * texture * light) ^ (1 / 1.6875). The same here, before the camera's own curve. Outdoors its light now rises and sets with the real sun, rooms keep it
  float s = dot(up,uSun), sky = smoothstep(.0,.55,vSky), day = smoothstep(-.1,.12,s); vec3 sT = exp(-sunTau(pw*max(1.,1.00005/length(pw))));
  vec3 out1 = (sT*smoothstep(-.03,.5,s)*.95 + vec3(.55,.75,1.)*day*.16)*1.05, L = mix(vec3(.92,.88,.82), out1, sky);
  vec3 alb = pow(max(t.rgb,vec3(1e-5)), vec3(.593)); vec3 o = alb*pow(lm*2.9, vec3(1.304))*1.15*L;
  if(scar > 0.) o *= mix(1., .16, scar*scar); alb *= 1.-.7*scar;
  o += alb*vec3(.40,.40,.46)*(.6+.4*max(dot(N,up),0.))*smoothstep(-.2,.0,s)*(1.-smoothstep(.12,.42,s))*uNite.y*mix(.3,1.,sky);          // the sky still lights the streets while the sun is low
  float dk = (1.-smoothstep(-.12,.06,s))*uNite.y; o += alb*(vec3(.15,.19,.27)*.34+vec3(.10,.066,.034))*(.5+.4*max(dot(N,up),0.))*dk*sky; o += alb*streetL(vRel/uInv, N, up)*.42*dk*mix(.25,1.,sky);                                  // moonlight
  vec3 X = vec3(0.); if(uLamp.w > 0.){ vec3 lv = uLamp.xyz - vRel/uInv; float ld = length(lv); X += vec3(1.,.95,.86)*uLamp.w*max(dot(N,lv/ld)*.8+.2,0.)*pow(max(0.,1.-ld/70.),2.)/(1.+ld*ld*.006); }
  for(int i = 0; i < 4; i++){ if(uTorchP[i].w <= 0.) continue; vec3 lv = uTorchP[i].xyz - vRel/uInv; float hi = step(6., uTorchP[i].w), ld = length(lv)/(1.+hi*2.); if(ld > 110.) continue; vec3 l = normalize(lv); X += vec3(1.,.94,.82)*(uTorchP[i].w-hi*6.)*smoothstep(.885-hi*.09,.975,dot(-l,uTorchD[i]))*max(dot(N,l)*.65+.35,0.)*(1.-smoothstep(55.,110.,ld))/(1.+ld*ld*.0017); }
  o += alb*X*.3; if(vT.y > .5){ vec3 g = pic(vT.y-1.).rgb; o += g*mix(1.1,2.2,dk); }
  vec3 T, S = scatter(uCam, rd, dist, .5, T); { float n = uNite.y*(1.-smoothstep(-.12,.06,s)); T = mix(T, vec3(dot(T,vec3(.3333))), n*.85); S += vec3(.010,.016,.030)*(1.-T)*n; }
  gl_FragColor = vec4(o*T + S, vT.z);
}`;
const TO = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });          // the game draws into a picture like this one, and shaders are made for where they draw
class Site {
  constructor(p, P) {
    this.p = p; this.P = P; this.st = 0; this.dug = { uDig: { value: Array.from({ length: DIGS }, () => new THREE.Vector4()) }, uDigN: { value: 0 } }; const u = this.up = dirOf(p.lat, p.lon, new V()), a = p.lon * D; this.e = new V(-Math.sin(a), 0, -Math.cos(a)); this.n = new V().crossVectors(u, this.e); this.r = baseRadius(P.b, u) + p.up / 1000; this.c = u.clone().multiplyScalar(this.r); this.hw = p.half[0] / 1000; this.hh = p.half[1] / 1000;
    this.g = new THREE.Group(); this.g.matrixAutoUpdate = false; this.g.matrix.makeBasis(this.e, this.n, u).scale(t1.set(KU, KU, KU)); const o = this.c.clone().addScaledVector(this.e, -p.at[0] * KU).addScaledVector(this.n, -p.at[1] * KU).addScaledVector(u, -p.z * KU); this.g.matrix.setPosition(o); this.o = o; this.g.visible = false;
  }
  loc(p, o = [0, 0, 0]) { const x = p.x - this.o.x, y = p.y - this.o.y, z = p.z - this.o.z, e = this.e, n = this.n, u = this.up; o[0] = (x * e.x + y * e.y + z * e.z) / KU; o[1] = (x * n.x + y * n.y + z * n.z) / KU; o[2] = (x * u.x + y * u.y + z * u.z) / KU; return o; }
  pos(q, o) { return o.copy(this.o).addScaledVector(this.e, q[0] * KU).addScaledVector(this.n, q[1] * KU).addScaledVector(this.up, q[2] * KU); }
  // over this place? Takes a position or only a direction
  // the holes blown in the ground, in the map's own measure, for the shader. Only those that reach the level of the land
  groundCuts(cam) { const F = this.P.dig, key = F?.list.length ? F.list.length + ':' + F.list[F.list.length - 1].x : ''; if (key === this.dugKey && cam.distanceToSquared(this.dugEye ||= new V()) < 4e-4) return; this.dugKey = key; (this.dugEye ||= new V()).copy(cam); const L = []; for (const c of key ? F.list : []) { if (!this.has(t2.set(c.x, c.y, c.z), c.r)) continue; const q = this.loc(c), r = c.r / KU; if (q[2] - r < 60 && q[2] + r > -40) L.push([(c.x - cam.x) ** 2 + (c.y - cam.y) ** 2 + (c.z - cam.z) ** 2, q[0], q[1], q[2], r]); } L.sort((a, b) => a[0] - b[0]); const n = Math.min(DIGS, L.length); for (let i = 0; i < n; i++) this.dug.uDig.value[i].set(L[i][1], L[i][2], L[i][3], L[i][4]); this.dug.uDigN.value = n; }
  // room for a car (w 1) or a lamp (w 2) on the street at p
  street(p, w) { if (!this.H) return false; const q = this.loc(p), b = this.bl, r = w === 1 ? 78 : 8, z0 = floorAt(this.H, q[0], q[1], 60, 60, this.bot); if (z0 === null || !(z0 < (w === 1 ? 3 : 12))) return false; for (const x of [-r, 0, r]) for (const y of [-r, 0, r]) { if (b.open(q[0] + x, q[1] + y)) return false; for (const z of w === 1 ? [14, 50] : [14, 60, 140, 280]) if (solid(this.H, [q[0] + x, q[1] + y, z])) return false; } return true; }
  has(p, m = 0) { const k = p.dot(this.up); if (k <= 0) return false; const f = this.r / k; return Math.abs(p.dot(this.e) * f) < this.hw + m && Math.abs(p.dot(this.n) * f) < this.hh + m; }
  real(q) { return Math.abs(q[0] - this.p.at[0]) * KU < this.hw && Math.abs(q[1] - this.p.at[1]) * KU < this.hh && q[2] < this.top; }      // beyond its sky the map counts as solid. Nothing there may stop anybody
  plane(p) { return p.length() * this.r / p.dot(this.up); }     // the level of the land, km from the centre
  floor(p, l, from = l) { const q = this.loc(p), z = Math.min(this.top, q[2] + Math.max(0, from - l) / KU), f = floorAt(this.H, q[0], q[1], z, UP, this.bot - 60); return f === null ? this.plane(p) : f !== f ? l : l + (f - q[2]) * KU; }          // inside a wall: his own level, never the roof. wall() gets him out
  inside(p) { const q = this.loc(p); return q[2] < this.top && solid(this.H, q) && !this.P.dugAt?.(p); }
  // the way out of a wall for something round, as City.wall
  wall(p, pad, lo, hi) {
    const q = this.loc(p), r = pad / MU, z0 = q[2] - lo / KU + 1, z1 = q[2] + hi / KU; let out = null; if (z0 > this.top || this.P.dugAt?.(p)) return null;
    if (!this.real([q[0], q[1], z0])) return this.outer(p, q, r, [z0, (z0 + z1) / 2, z1]);
    for (let k = 0; k < 3; k++) {
      let bd = .02, best = null; for (const z of [z0, (z0 + z1) / 2, z1]) { const a = [q[0], q[1], z]; if (solid(this.H, a)) { best = this.free(a, r); bd = 0; break; } for (const [cx, cy] of RING) { const t = trace(this.H, a, [q[0] + cx * r, q[1] + cy * r, z]); if (t.f >= 1 || !this.real(t.p)) continue; const l = Math.hypot(t.n[0], t.n[1]); if (l < .3) continue; const nx = t.n[0] / l, ny = t.n[1] / l, d = Math.abs((t.p[0] - q[0]) * nx + (t.p[1] - q[1]) * ny); if (r - d > bd) { bd = r - d; best = [nx * bd, ny * bd]; } } }
      if (!best) break; const l = Math.hypot(...best) || 1; q[0] += best[0]; q[1] += best[1]; out = (out || new V()).set(0, 0, 0).addScaledVector(this.e, best[0] / l).addScaledVector(this.n, best[1] / l);
    }
    if (out) { const l = p.length(); this.pos(q, p).setLength(l); } return out;
  }
  free(a, r) { for (let d = 16; d < 900; d += 16) for (const [x, y] of RING) if (!solid(this.H, [a[0] + x * d, a[1] + y * d, a[2]])) return [x * d, y * d]; return [0, 0]; }
  // still outside, with the side of a building ahead: some of them stand right at the edge
  outer(p, q, r, Z) { const x = q[0] - this.p.at[0], y = q[1] - this.p.at[1], X = Math.abs(x) - this.hw / KU, Y = Math.abs(y) - this.hh / KU, n = X > Y ? [Math.sign(x), 0] : [0, Math.sign(y)]; let push = 0; for (const [i, j] of RING) for (const d of [r * .4, r * .7, r]) { const deep = r + (i * n[0] + j * n[1]) * d; if (deep <= push || deep > r) continue; for (const z of Z) { const a = [q[0] + i * d, q[1] + j * d, z]; if (this.real(a) && solid(this.H, a)) { push = deep; break; } } } if (push < .02) return null; const l = p.length(); this.pos([q[0] + n[0] * push, q[1] + n[1] * push, q[2]], p).setLength(l); return new V().addScaledVector(this.e, n[0]).addScaledVector(this.n, n[1]); }
  room(o) { if (!solid(this.M, o)) return o; for (const h of [.04, -.04, 2, -2, 10, 18]) { const p = [o[0], o[1], o[2] + h]; if (!solid(this.M, p)) return p; } for (let d = 8; d < 200; d += 8) for (const h of [2, 18, 40]) for (const [x, y] of RING) { const p = [o[0] + x * d, o[1] + y * d, o[2] + h]; if (!solid(this.M, p)) return p; } return null; }
  // moves a player for one step: quake.js hands over, the map decides. m as in quake.js. False: he is not in here
  move(m, dt, ev) {
    if (this.bl && RU.near(m.pos)) return false;          // next to a building of ours the common rules hold: they know its walls and stairs, and mine. The same beside a car
    if (this.bl && SR.by(m.pos)) return false;
    if (this.P.dugAt?.(m.pos)) return false;                // in or over a hole blown in the ground: the common rules know its shape
    const v = m.v, vx = v.dot(this.e) * SP, vy = v.dot(this.n) * SP; t1.copy(m.pos).addScaledVector(this.e, vx * dt * KU).addScaledVector(this.n, vy * dt * KU); const was = this.has(m.pos), will = this.has(t1); if (!will && !was) return false; let q = this.loc(m.pos); if (q[2] > this.top - 80) return false; q[2] += FEET;
    if (!was) { const a = this.loc(t1); a[2] += FEET + 1; if (solid(this.M, a) && solid(this.M, [a[0], a[1], a[2] + 18])) { v.set(0, 0, 0); ev.hit = 1; return true; } return false; }              // walking in from outside, against the side of a building
    q = this.room(q); if (!q) return false; if (!will) { const b = this.loc(t1); b[2] = q[2]; const t = trace(this.M, q, b); if (t.f === 1 || !this.real(t.p)) return false; }        // out over the edge, onto the open land
    const s = { o: q, v: [vx, vy, m.vz * SP], ground: !m.air }, fall = m.vz; if (slide(this.M, s, dt)) ev.hit = 1; s.o[2] -= FEET; this.pos(s.o, m.pos); v.set(0, 0, 0).addScaledVector(this.e, s.v[0] / SP).addScaledVector(this.n, s.v[1] / SP); if (s.ground) { if (m.air) ev.land = Math.min(ev.land, fall); m.air = false; m.vz = 0; } else { m.air = true; m.vz = s.v[2] / SP; } return true;
  }
  // how much of the way from a to b is free, for bullets (-1: all of it) and for the camera, which keeps its distance
  hit(a, b, k) {
    const p = this.loc(a), q = this.loc(b), at = f => [0, 1, 2].map(i => p[i] + (q[i] - p[i]) * f), lo = [this.p.at[0] - this.hw / KU, this.p.at[1] - this.hh / KU, this.bot - 60], hi = [this.p.at[0] + this.hw / KU, this.p.at[1] + this.hh / KU, this.top]; let t0 = 0, t1 = k;
    for (let i = 0; i < 3; i++) { const d = q[i] - p[i]; if (Math.abs(d) < 1e-9) { if (p[i] < lo[i] || p[i] > hi[i]) return -1; continue; } const u = (lo[i] - p[i]) / d, w = (hi[i] - p[i]) / d; t0 = Math.max(t0, Math.min(u, w)); t1 = Math.min(t1, Math.max(u, w)); } if (t0 >= t1) return -1;      // only the stretch inside the map counts
    const s = at(t0 + (t1 - t0) * 1e-6), dug = f => this.P.dugAt?.(t2.copy(a).lerp(b, f)); if (solid(this.H, s)) return dug(t0) ? -1 : t0; const t = trace(this.H, s, at(t1 - (t1 - t0) * 1e-6)), f = t0 + t.f * (t1 - t0); return t.f < 1 && !dug(f) ? f : -1;          // where the ground is gone, nothing of the place stands in the way there
  }
  sight(a, b) { const f = this.hit(a, b, 1); return f < 0 ? 1 : Math.max(0, f - .0002 / Math.max(1e-9, a.distanceTo(b))); }
  // as far as a player gets from a towards b (both km), put on the floor there
  reach(a, b) { const p = this.loc(a), q = this.loc(b); p[2] = Math.max(p[2], q[2]) + FEET + 8; q[2] = p[2]; const f = this.room(p); if (!f) return b; const t = trace(this.M, f, q), d = trace(this.M, t.p, [t.p[0], t.p[1], t.p[2] - 2000]); d.p[2] -= FEET; return this.pos(d.p, b); }
  // the closest open spot in the street where the ship fits
  park(p, h) { const q = this.loc(p); for (let d = 480; d < 4200; d += 120) for (const [x, y] of RING) { const a = [q[0] + x * d, q[1] + y * d]; const w = this.pos([a[0], a[1], 0], t2); if (!this.has(w)) continue; const f = floorAt(this.H, a[0], a[1], this.p.z + 20, 4, this.bot); if (f === null || Math.abs(f - this.p.z) > 14) continue; const z = f + 30; if (solid(this.H, [a[0], a[1], z]) || trace(this.H, [a[0], a[1], z], [a[0], a[1], this.top]).f < 1) continue; if (RING.every(([i, j]) => [z, z + 90].every(k => trace(this.H, [a[0], a[1], k], [a[0] + i * 190, a[1] + j * 190, k]).f === 1))) return this.pos([a[0], a[1], f + h / KU], new V()); } return null; }
  // ------------------------------------------------ loading and drawing
  async load(low) { this.st = 1; if (this.p.key === 'downtown') { this.bl = await blocks(); if (this.st !== 1) return; } const w = this.w = new Worker('townworker.js'), late = setTimeout(() => { if (this.w !== w || this.st !== 1) return; w.terminate(); this.fail('too slow'); }, 120000); w.onmessage = e => { clearTimeout(late); w.terminate(); if (this.st !== 1 || this.w !== w) return; if (e.data.err) return this.fail(e.data.err); this.build(e.data); }; w.onerror = e => { clearTimeout(late); w.terminate(); if (this.st !== 1 || this.w !== w) return; this.fail(e.message); }; w.postMessage({ key: this.p.key, low, skip: this.bl ? CARS : null }); }
  fail(m) { this.st = 3; this.again = performance.now() + 60000; console.warn('place not loaded', this.p.key, m); this.changed?.(); }
  build(d) {
    const h = d.head, a = d.a, bl = this.bl; this.cars = h.cars || []; this.H = hull(d, 0); this.M = hull(d, 1); this.top = h.box[5] + 60; this.bot = h.box[2]; GA.hook(this); this.head = h; const P = this.P;
    const light = new THREE.Texture(d.light); light.flipY = false; light.generateMipmaps = false; light.minFilter = light.magFilter = THREE.LinearFilter; light.needsUpdate = true; this.free0 = [light];
    // a pile of 16 MB or more brings some AMD drivers down (a division by zero in there, and the picture is gone): on a weak card it is cut in two
    const pile = (t, from, n) => { const k = t.w * t.h * 4, x = new THREE.DataArrayTexture(t.d.subarray(from * k, (from + n) * k), t.w, t.h, n); x.colorSpace = THREE.SRGBColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = 4; x.needsUpdate = true; x.onUpdate = () => { x.image.data = null; x.onUpdate = null; }; this.free0.push(x); return x; }, T = d.tex.map(t => { if (!t.n) return null; const m = d.low ? Math.floor((2 ** 24 - 1) / (t.w * t.h * 4)) : t.n; return t.n <= m ? [pile(t, 0, t.n)] : [pile(t, 0, m), pile(t, m, t.n - m)]; });
    const mat = (tex, kind, prop, holes) => { const m = new THREE.ShaderMaterial({ defines: { STEPS: Math.min(8, P.def.STEPS), ATMO: 1, ...(Q.steps < 10 ? { LITE: 1 } : {}), ...(T[tex][1] ? { TWO: T[tex][0].image.depth + '.' } : {}), ...(kind === 1 ? { CUT: 1 } : {}), ...(prop ? { PROP: 1 } : {}), ...(holes ? { HOLES: GA.MAX } : {}), ...(this.falls.length ? { FALLS: this.falls.length, FALLZ: (bl.zg + 3).toFixed(1) } : {}) }, uniforms: { ...P.u, ...this.dug, ...(this.falls.length ? { uSink: this.uSink } : {}), ...(holes ? { uHoles: { value: GA.zero() }, uHoleZ: { value: new Float32Array(GA.MAX) }, uHoleN: { value: 0 } } : {}), uTex: { value: T[tex][0] }, uTex2: { value: T[tex][1] || null }, uLight: { value: light } }, vertexShader: VERT, fragmentShader: FRAG, side: kind || prop ? THREE.DoubleSide : THREE.FrontSide, transparent: kind === 2, depthWrite: kind !== 2 }); this.free0.push(m); return m; }, mats = {};
    const mesh = (g, m, b, o) => { if (b) { g.boundingSphere = new THREE.Sphere(new V((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2), Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]) / 2); } else g.computeBoundingSphere(); const x = new THREE.Mesh(g, m); x.matrixAutoUpdate = false; x.renderOrder = o; this.free0.push(g); return x; }, gone = b => { b.onUpload(function () { this.array = null; }); return b; }, B = (x, n, norm) => gone(new THREE.BufferAttribute(x, n, norm));
    for (const c of h.chunks) { const g = new THREE.BufferGeometry(), [v, n] = c.v, [i, k] = c.i, s = (x, w) => x.slice(v * w, (v + n) * w); g.setAttribute('position', B(s(a.pos, 3), 3)); g.setAttribute('uv', B(s(a.uv, 2), 2)); g.setAttribute('aL', B(s(a.lm, 2), 2, true)); g.setAttribute('aT', B(s(a.tex, 2), 2)); g.setAttribute('aN', B(s(a.nor, 4), 4, true)); g.setIndex(B(bl ? rid(a, a.idx.slice(i, i + k), v, bl) : a.idx.slice(i, i + k), 1)); { const F = belongs(a, c, this.falls); if (F) g.setAttribute('aF', B(F, 1)); } const x = mesh(g, mats[c.kind * 100 + c.tex] ??= mat(c.tex, c.kind), c.box, c.kind === 2 ? 3 : 1); x.userData = { box: c.box, kind: c.kind, tex: c.tex }; this.g.add(x); }
    if (bl) { this.holed = (tex, kind) => mats['h' + (kind * 100 + tex)] ??= mat(tex, kind, 0, 1); for (const c of h.chunks) this.holed(c.tex, c.kind); this.g.add(mesh(patch(bl), this.con = mat(bl.con[0], 0, 1), null, 1)); { const f = this.falls; this.falls = []; this.heapMat = mat(bl.con[0], 0, 1); this.falls = f; } /* the rubble itself does not sink */ this.warmUp = [0, 1, 2].map(k => { const c = h.chunks.find(c => c.kind === k); if (!c) return null; const g = new THREE.BufferGeometry(), z = (n, w) => new THREE.BufferAttribute(new Float32Array(3 * w), w); for (const [n, w] of [['position', 3], ['uv', 2], ['aL', 2], ['aT', 2], ['aN', 4]]) g.setAttribute(n, z(n, w)); const x = mesh(g, this.holed(c.tex, k), null, 1); this.g.add(x); return x; }).filter(Boolean); { const g = new THREE.BufferGeometry(); for (const [n, w] of [['position', 3], ['uv', 2], ['aC', 4], ['aT', 2], ['aN', 4]]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(3 * w), w)); const x = mesh(g, this.heapMat, null, 1); this.g.add(x); this.warmUp.push(x); } }
    this.props = new THREE.Group(); this.g.add(this.props); for (const p of d.props) { const g = new THREE.BufferGeometry(); if (this.falls.length) { const n = p.a.pos.length / 3, F = new Uint8Array(n); for (let i = 0; i < n; i++) F[i] = this.falls.findIndex(f => f.has(p.a.pos[i * 3], p.a.pos[i * 3 + 1], 14)) + 1; g.setAttribute('aF', B(F, 1)); } g.setAttribute('position', B(p.a.pos, 3)); g.setAttribute('uv', B(p.a.uv, 2)); g.setAttribute('aC', B(p.a.col, 4, true)); g.setAttribute('aT', B(p.a.aT, 2)); g.setAttribute('aN', B(p.a.nor, 4, true)); const ix = new THREE.BufferAttribute(p.a.idx, 1); g.setIndex(ix); if (bl) for (const [x, y, z, i, n] of p.r) if (z > bl.zg - 8 && bl.open(x, y)) ix.array.fill(0, i, i + n); const o = mesh(g, mat(p.tex, p.cut, 1), null, 1); o.userData.r = p.r; this.props.add(o); }
    this.todo = [light, ...T.flat().filter(Boolean)];
  }
  // one picture a frame goes to the graphics card, then the shaders are made on the side, then the place appears: no jolt at the first look
  step() { const t = this.todo; if (!t) return; if (t.length) return R.initTexture(t.shift()); this.todo = null; const w = this.w, show = () => { if (this.w !== w || this.st !== 1) return; this.g.traverse(o => { o.matrixWorldNeedsUpdate = true; }); for (const x of this.warmUp || []) x.removeFromParent(); this.P.group.add(this.g); this.st = 2; GA.ready(this); this.changed?.(); }; const old = R.getRenderTarget(); R.setRenderTarget(TO); const p = R.compileAsync(this.g, cam, world.scene); R.setRenderTarget(old); p.then(show, show); }
  drop() { this.w?.terminate(); this.g.removeFromParent(); this.g.clear(); this.free0?.forEach(x => x.dispose()); this.free0 = this.todo = this.w = null; this.H = this.M = null; GA.lost(this); this.g.visible = false; this.st = 0; }
}
// which of the landmarks every corner belongs to (1.., 0 none), so that it goes down with it: whole faces at a time, by where their middle is, as signs and ledges stick out
function belongs(a, c, L) {
  const b = c.box, M = 45, on = L.filter(f => b[3] > f.x0 - M && b[0] < f.x1 + M && b[4] > f.y0 - M && b[1] < f.y1 + M); if (!on.length) return null; const [v, n] = c.v, [i0, k] = c.i, p = a.pos, up = Int32Array.from({ length: n }, (_, i) => i), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; for (let t = i0; t < i0 + k; t += 3) { const r = root(a.idx[t]); up[root(a.idx[t + 1])] = r; up[root(a.idx[t + 2])] = r; }
  const x = new Float64Array(n), y = new Float64Array(n), m = new Uint32Array(n), F = new Uint8Array(n); for (let i = 0; i < n; i++) { const r = root(i), q = (v + i) * 3; x[r] += p[q]; y[r] += p[q + 1]; m[r]++; } for (let i = 0; i < n; i++) { const r = root(i), X = x[r] / m[r], Y = y[r] / m[r], f = on.find(f => f.has(X, Y)) || on.find(f => f.has(X, Y, M)); F[i] = f ? f.i + 1 : 0; } return F;
}
const CARS = [35, 36, 37, 38, 39, 40];          // these models are cars: streets.js puts real ones there
// the triangles of the blocks that made way are taken out
function rid(a, ix, v, bl) { let n = 0; const p = a.pos; for (let k = 0; k < ix.length; k += 3) { let x = 0, y = 0, z = -1e9; for (let j = 0; j < 3; j++) { const q = (ix[k + j] + v) * 3; x += p[q] / 3; y += p[q + 1] / 3; z = Math.max(z, p[q + 2]); } if (z > bl.zg + 3 && bl.open(x, y)) continue; ix[n++] = ix[k]; ix[n++] = ix[k + 1]; ix[n++] = ix[k + 2]; } return ix.slice(0, n); }
// and the ground is closed where they stood
function patch(bl) {
  const pos = [], uv = [], aT = [], aN = [], aC = [], ix = []; for (let j = 0; j < bl.Q; j++) for (let i = 0; i < bl.W; i++) { if (!bl.m[j * bl.W + i]) continue; let e = i; while (e < bl.W && bl.m[j * bl.W + e]) e++; const x0 = bl.x0 + i * bl.S, x1 = bl.x0 + e * bl.S, y0 = bl.y0 + j * bl.S, y1 = y0 + bl.S, n = pos.length / 3; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]) { pos.push(x, y, 5); uv.push(x / 128, y / 128); aT.push(bl.con[1], 63 * 1024); aN.push(0, 0, 127, 127); aC.push(120, 116, 108, 255); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); i = e; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aT', new THREE.Uint16BufferAttribute(aT, 2)); g.setAttribute('aN', new THREE.Int8BufferAttribute(aN, 4, true)); g.setAttribute('aC', new THREE.Uint8BufferAttribute(aC, 4, true)); g.setIndex(ix); return g;
}
let ISLE = null;
export class Sites {
  constructor(P, changed) { this.P = P; this.L = PLACES.map(p => Object.assign(new (p.isle ? ISLE ||= isle(Site) : Site)(p, P), { changed: () => changed(p) })); this.on = 0; }
  // the place that is ready and lies under a position or a direction
  at(p) { if (this.on) for (const s of this.L) if (s.st === 2 && s.has(p)) return s; return null; }
  // the same, but also from just outside: m km
  near(p, m) { if (this.on) for (const s of this.L) if (s.st === 2 && s.has(p, m)) return s; return null; }
  // the first wall between two points, wherever they are: how much of the way is free (-1: all of it), and whether both ends lie in one place, so that nothing else can be in the way
  hit(a, b, k) { let f = -1, all = false; if (this.on) for (const s of this.L) { if (s.st !== 2) continue; const h = s.hit(a, b, k); if (h >= 0 && (f < 0 || h < f)) f = h; if (s.has(a) && s.has(b)) all = true; } return { f, all }; }
  // the online buildings that make way in one tile, once the place itself stands there
  cuts(lat, lon) { return this.L.filter(s => s.p.cut && s.st === 2 && Math.abs(s.p.lat - lat) < .05 && Math.abs(s.p.lon - lon) < .05).map(s => s.p); }
  update(cam, now, low = Q.steps < 10) {
    this.last = now; this.watch ??= setInterval(() => { if (!document.hidden && performance.now() - this.last > 15000) { clearInterval(this.watch); this.watch = null; for (const s of this.L) if (s.st) s.drop(); } }, 5000);      // gone to another world: give the memory back
    this.on = 0; let hole = null; for (const s of this.L) { s.step(); const d = t1.copy(cam).sub(s.c).length(); if (d < 30 && (!s.st || s.st === 3 && now > s.again)) s.load(low); else if (d > 80 && s.st === 2) s.drop(); if (s.st !== 2) continue; this.on++; s.groundCuts(cam); s.g.visible = d < 14; s.tick?.(cam, d, low); if (s.props) s.props.visible = d < .7; if (s.p.hole && s.g.visible) hole = s; }
    const u = this.P.u; if (hole) { m1.makeBasis(hole.e, hole.n, hole.up).transpose(); m2.makeRotationFromQuaternion(this.P.b.qInv); m1.multiply(m2); t1.copy(cam).sub(hole.c).multiplyScalar(1000); m1.setPosition(t1.dot(hole.e), t1.dot(hole.n), t1.dot(hole.up)); u.uSite.value.copy(m1); u.uSiteS.value.set(hole.hw * 1000, hole.hh * 1000); } else u.uSiteS.value.set(0, 0);
  }
}
export { hides };
