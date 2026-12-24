// weather.js v1.0 - what the sky of a quiet world does, rarely. Dust on Mars, cold fog on the icy moons, ash and embers on Io and Venus, a minute of small stones on worlds without air. climate.js says when; the sky, the light and the sound say so long before it comes.
// A wall in the wind, a roof, a cave, a dome or the ship keeps it off you. A fire or a floodlight burns a clear room into the fog. Never on Earth.
import * as THREE from 'three';
import * as M from './main.js'; import { S, mpx, low } from './main.js'; import * as CL from './climate.js'; import * as BD from './build.js'; import * as DG from './dig.js'; import * as EA from './soundfx.js'; import * as snd from './audio.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), idq = new THREE.Quaternion(), ease = (a, b, dt, k) => a + (b - a) * (1 - Math.exp(-dt * k));
// k: how hard it blows, 0 to 1. omen: the signs. safe, roof, lee, cozy: what keeps it off you. wind: which way it goes, in the axes of the world. force: a storm for the console and the tests
export const WX = { k: 0, omen: 0, kind: null, phase: null, safe: 0, roof: false, lee: 0, cozy: 0, warm: 0, dome: false, cave: false, wind: new V(1, 0, 0), gust: 1, force: null, hits: 0, stones: [], w: null };
const BOX = low ? 30 : 38, NP = low ? 420 : 1500, SHELLS = low ? [9, 34, 150, 900] : [5, 12, 27, 62, 160, 900], NB = 6;
// how thick each shell of fog is at its worst, near to far. col: by day. glow: a light of its own, for the night. n: how much of the particles, fall, blow: m/s, len: how far a grain is drawn out
const LOOK = {
  dust: { a: low ? [.2, .6, .9, .97] : [.08, .2, .42, .68, .9, .97], col: [.37, .185, .085], glow: .03, n: 1, fall: -.4, blow: 17, len: .055, size: .016, pc: [.86, .55, .33], pa: .5, dim: .72, push: 1 },
  fog: { a: low ? [.2, .5, .8, .92] : [.09, .19, .36, .56, .76, .9], col: [.62, .72, .82], glow: .06, n: .55, fall: -.5, blow: 3.4, len: .012, size: .013, pc: [.85, .94, 1], pa: .55, dim: .35, push: .3 },
  ash: { a: low ? [.06, .2, .45, .75] : [.02, .06, .13, .26, .45, .75], col: [.23, .19, .16], glow: .03, n: .8, fall: -1.1, blow: 2.6, len: .004, size: .022, pc: [.34, .31, .29], pa: .8, dim: .5, push: .2 },
  meteors: null,
};
let grp, shells = [], parts, rocks, streaks, U, UP, off = new V(), was = new V(), wasB = null, look = null, slowT = 0, frameB = null, omenAt = 0, stoneT = 0, near1 = 0, tumble = [], fly = [];
const LOGV = '#include <logdepthbuf_pars_vertex>', LOGV2 = '#include <logdepthbuf_vertex>', LOGF = '#include <logdepthbuf_pars_fragment>', LOGF2 = '#include <logdepthbuf_fragment>';
function noise() {                                          // soft clouds that meet at every edge
  const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n), g = new Float32Array(n * n); let amp = 1, all = 0;
  for (const f of [4, 8, 16, 32]) { const L = Array.from({ length: f * f }, R), at = (i, j) => L[((j % f + f) % f) * f + (i % f + f) % f]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i / n * f, b = j / n * f, i0 = Math.floor(a), j0 = Math.floor(b), s = q => q * q * (3 - 2 * q), u = s(a - i0), v = s(b - j0); g[j * n + i] += amp * lerp(lerp(at(i0, j0), at(i0 + 1, j0), u), lerp(at(i0, j0 + 1), at(i0 + 1, j0 + 1), u), v); } all += amp; amp *= .55; }
  for (let i = 0; i < n * n; i++) { const v = clamp((g[i] / all - .2) * 1.65, 0, 1) * 255; im.data.set([v, v, v, 255], i * 4); } x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function make() {
  const g = new THREE.Group(), box = new THREE.SphereGeometry(1, low ? 20 : 32, low ? 14 : 22);
  U = { tN: { value: noise() }, uB: { value: new THREE.Matrix3() }, uOff: { value: new V() }, uC: { value: new THREE.Color() }, uT: { value: 0 }, uK: { value: 0 }, uBub: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, 0)) }, uBc: { value: Array.from({ length: NB }, () => new V()) } };
  // shells of thin fog around the eye. What is nearer than a shell is in front of it, so the far things go first, and a lit room stays clear
  SHELLS.forEach((r, i) => { const m = new THREE.Mesh(box, new THREE.ShaderMaterial({ uniforms: { ...U, uR: { value: r }, uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.BackSide, vertexShader: `#include <common>
${LOGV}
varying vec3 p; uniform float uR; void main(){ p = position*uR; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
${LOGV2}
}`, fragmentShader: `#include <common>
${LOGF}
varying vec3 p; uniform sampler2D tN; uniform mat3 uB; uniform vec3 uOff, uC; uniform float uT, uK, uA, uR; uniform vec4 uBub[${NB}]; uniform vec3 uBc[${NB}];
void main(){
${LOGF2}
  vec3 l = uB*p, q = l+uOff; float s = 1./(26.+uR*1.7), n = texture2D(tN, q.xy*s+vec2(q.z*s*.7+uT*.013,q.z*s*.4)).r*.62+texture2D(tN, q.zx*s*2.3+vec2(uT*.031,q.y*s)).r*.38;
  float h = l.z/uR, a = uA*mix(.45,1.,smoothstep(.18,.78,n+.18*uK))*mix(1.,.5,smoothstep(.12,.95,h)); vec3 c = uC*(.72+.5*n); float open = 1.;
  for(int i=0;i<${NB};i++){ vec4 b = uBub[i]; if(b.w<=0.) continue; float d = distance(p,b.xyz); open *= smoothstep(b.w*.55,b.w,d); c += uBc[i]*exp(-d*d/(b.w*b.w*1.6)); }
  a *= open; if(a<.003) discard; gl_FragColor = vec4(c,a); }` })); m.frustumCulled = false; m.renderOrder = 8 - i * .1; m.visible = false; shells.push(m); g.add(m); });
  // grains, flakes, embers: a box of them that goes along with you and has no edge
  const q = new THREE.InstancedBufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(NP * 4); for (let i = 0; i < a.length; i++) a[i] = R(); q.setAttribute('s', new THREE.InstancedBufferAttribute(a, 4)); q.instanceCount = 0;
  UP = { uB: U.uB, uOff: { value: new V() }, uW: { value: new V() }, uC: { value: new V() }, uP: { value: new THREE.Vector4() }, uE: { value: 0 }, uBub: U.uBub, uIn: { value: 0 } };
  parts = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: UP, transparent: true, depthWrite: false, vertexShader: `#include <common>
${LOGV}
attribute vec4 s; uniform mat3 uB; uniform vec3 uOff, uW; uniform vec4 uP, uBub[${NB}]; uniform float uE, uIn; varying vec2 u; varying float a, e;
void main(){ float L = ${BOX.toFixed(1)}; vec3 l = mod(s.xyz*L+uOff+vec3(sin(s.w*40.+uOff.z*.6),cos(s.w*31.+uOff.x*.5),0.)*.35, L)-L*.5; vec3 w = l*uB; vec4 m = modelViewMatrix*vec4(w,1.); vec3 v = (viewMatrix*vec4(uW*uB,0.)).xyz; vec2 al = normalize(v.xy+vec2(1e-4)); vec2 si = vec2(-al.y,al.x); float z = uP.x*(.6+s.w*.9), k = length(v.xy)*uP.y; m.xy += al*position.x*(z+k)+si*position.y*z; gl_Position = projectionMatrix*m; u = position.xy;
  e = step(1.-uE,s.w); a = uP.z*smoothstep(L*.5,L*.32,length(l))*smoothstep(.5,1.6,-m.z)*smoothstep(uIn*.8,uIn+.6,length(l)); for(int i=0;i<${NB};i++){ if(uBub[i].w>0.) a *= smoothstep(uBub[i].w*.7,uBub[i].w,distance(w,uBub[i].xyz)); }
${LOGV2}
}`, fragmentShader: `#include <common>
${LOGF}
varying vec2 u; varying float a, e; uniform vec3 uC; void main(){
${LOGF2}
float r = dot(u,u); if(r>1.||a<.01) discard; gl_FragColor = vec4(mix(uC,vec3(3.4,.95,.18),e),a*(1.-r)); }` })); parts.frustumCulled = false; parts.renderOrder = 9; parts.visible = false; g.add(parts);
  // stones the wind rolls along, and stones that fall
  rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9a7a62, roughness: 1 }), low ? 6 : 14); streaks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.5, .05, 1, 5).translate(0, .5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 2.0), transparent: true, opacity: .85, blending: THREE.AdditiveBlending, depthWrite: false }), low ? 10 : 24); for (const m of [rocks, streaks]) { m.frustumCulled = false; m.count = 0; m.visible = false; g.add(m); } streaks.renderOrder = 9; return g;
}
export function init(w) { grp = make(); w.scene.add(grp); }
// warm.js: every shader of ours, once
export function spare() { const g = new THREE.Group(), one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(9), 3)); g.add(new THREE.Mesh(one, shells[0].material), new THREE.Mesh(parts.geometry, parts.material), new THREE.InstancedMesh(rocks.geometry, rocks.material, 1), new THREE.InstancedMesh(streaks.geometry, streaks.material, 1)); return g; }
// a storm on demand: phase 'omen' or 'hold'
export function force(kind, phase = 'hold') { if (!kind || kind === 'off') return WX.force = { off: 1 }; if (!(kind in LOOK)) return null; return WX.force = { kind, phase, dir: 1.1, seed: .5, t0: S.time }; }
const forced = f => f.off ? null : { kind: f.kind, dir: f.dir, seed: f.seed, phase: f.phase, omen: Math.min(1, (S.time - f.t0) / 2), k: f.phase === 'omen' ? 0 : Math.min(1, (S.time - f.t0) / 3) };
export const walls = (e, r = .03) => { const L = [], v = x => [x.x, x.y, x.z]; for (const q of BD.B.pieces) { if (!q.it.solid || q.p.distanceTo(e) > r) continue; const p = t1.copy(q.p).sub(e).multiplyScalar(1000); L.push({ p: v(p), w: q.it.w, h: q.it.h, d: q.it.d, r: v(q.r), u: v(q.up), f: v(q.h) }); } return L; };
export function cover(e, wind) {                            // how well a place is kept from the sky and the wind. e: a head, km
  const u = t3.copy(e).normalize(), L = walls(e), D = BD.domes().map(q => { const p = t1.copy(q.p).sub(e).multiplyScalar(1000); return { p: [p.x, p.y, p.z], r: q.it.dome }; }); const up = [u.x, u.y, u.z], from = [-wind.x, -wind.y, -wind.z]; const s = CL.shelter([0, 0, 0], up, from, L, D, DG.under(e)); const a = t1.set(0, 1, 0).cross(u).normalize(), b = t2.copy(u).cross(a); s.shut = s.cave || s.dome ? 1 : CL.enclosed([0, 0, 0], up, [a.x, a.y, a.z], [b.x, b.y, b.z], L); return s;
}
const ground = p => p.setLength(M.groundAt(p));
function hurt(n) {                                          // a stone no bigger than a pea, but fast
  if (S.god || S.dead || S.time - (hurt.t || -9) < 2.6) return; hurt.t = S.time; S.hp -= n; S.hpT = S.time; S.shake = Math.max(S.shake, .8); EA.at('stone_suit', S.man.pos, .9); document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 180); if (S.hp <= 0) { S.hp = 100; M.respawn(); }
}
function throwStone(e, u, far) {
  const w = R() * 6.283, aimed = !far && WX.safe < .5 && S.mode === 'WALK' && S.time - near1 > 3.2, d = far ? 90 + R() * 260 : aimed ? R() * 1.6 : 3 + Math.sqrt(R()) * 42; if (aimed) near1 = S.time; const a = t1.set(0, 1, 0).cross(u).normalize(), b = t2.copy(u).cross(a), p = ground(e.clone().addScaledVector(a, Math.cos(w) * d / 1000).addScaledVector(b, Math.sin(w) * d / 1000)), from = u.clone().addScaledVector(WX.wind, -.55 - R() * .2).normalize(); fly.push({ p, from, t: -.32, far });
}
function land(s) {                                          // what it meets first: a dome, a roof, the ship, you, or the dust
  const e = S.man.pos, top = s.p.clone().addScaledVector(s.from, .06); let at = s.p, k = 1, what = null; const h = BD.ray(top, s.p); if (h && h.k < k) { k = h.k; what = h.q; }
  for (const q of BD.domes()) { const c = q.p, r = q.it.dome / 1000, o = top.clone().sub(c), v = s.p.clone().sub(top), A = v.lengthSq(), B = o.dot(v), C = o.lengthSq() - r * r, D = B * B - A * C; if (D < 0 || C < 0) continue; const x = (-B - Math.sqrt(D)) / A; if (x > 0 && x < k) { k = x; what = 'dome'; BD.ripple(q, top.clone().addScaledVector(v, x)); } }
  if (!S.noShip && (S.mode === 'WALK' || S.mode === 'LANDED')) { const v = s.p.clone().sub(top), o = S.pos.clone().sub(top), x = clamp(o.dot(v) / v.lengthSq(), 0, 1), d = top.clone().addScaledVector(v, x).distanceTo(S.pos) * 1000; if (d < 2.4 && x < k) { k = x; what = 'ship'; } }
  at = top.clone().addScaledVector(t1.copy(s.p).sub(top), k); const u = t2.copy(at).normalize().clone(), dist = at.distanceTo(M.focus) * 1000; WX.hits++; WX.last = what ? what.it?.k || what : 'ground';
  if (what) { M.gun.S.spark(at, u.clone().multiplyScalar(3).addScaledVector(WX.wind, 1.5), what === 'dome' ? 5 : 8, 6); EA.at(what === 'dome' ? 'dome_hit' : 'stone_metal', at, .55, 14, .85 + R() * .4); return; }
  if (S.mode === 'WALK' && !S.car && dist < 1.1 && WX.safe < .5) hurt(6); const al = M.near.al || [.45, .43, .4], c = al.map(x => Math.min(1, x * 1.5 + .05)); for (let i = 0; i < 5; i++) M.emit(at, t1.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.0022).addScaledVector(u, .0012 + R() * .0022), .14 + R() * .3, .8 + R() * .8, c, .7); if (dist < 26) EA.at('stone_dust', at, .3, 9, .8 + R() * .5);
}
const mA = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), Y = new V(0, 1, 0), sc = new V();
export function update(dt) {
  if (!grp) return; const b = S.F.rot && S.nav === S.F.b ? S.F.b : null, out = S.mode === 'WALK' || S.mode === 'EVA', inside = S.mode === 'FLY' || S.mode === 'LANDED', here = !!b && !S.sea && S.navAlt < 30 && S.mode !== 'TITLE' && CL.rules(b); let st = null;
  if (here) st = WX.force && b.key !== 'earth' ? forced(WX.force) : CL.now(b, S.ms); else if (WX.force && b !== frameB) WX.force = null; if (b !== frameB) { frameB = b; WX.k = WX.omen = 0; fly.length = tumble.length = 0; }
  const thin = here ? 1 - THREE.MathUtils.smoothstep(S.navAlt, b.key === 'mars' ? 6 : 2.5, b.key === 'mars' ? 26 : 9) : 0; WX.kind = st?.kind || (WX.k > .002 || WX.omen > .002 ? WX.kind : null); WX.phase = st?.phase || null; WX.k = ease(WX.k, (st?.k || 0) * thin, dt, 1.6); WX.omen = ease(WX.omen, (st?.omen || 0) * thin, dt, 1.2);
  const e = t1.copy(out ? S.man.pos : S.pos).clone(), u = e.clone().normalize(), a = new V(0, 1, 0).cross(u).normalize(), n = u.clone().cross(a); if (st) WX.wind.copy(a).multiplyScalar(Math.cos(st.dir)).addScaledVector(n, Math.sin(st.dir)); const f = S.F.rot ? S.F.b.q : idq;
  if ((slowT -= dt) < 0 && b && S.mode !== 'TITLE') { slowT = .2; const head = e.clone().addScaledVector(u, .0014), s = inside ? { roof: true, lee: 1, safe: 1 } : cover(head, WX.wind); WX.lee = s.lee; WX.roof = s.roof; WX.dome = !!s.dome; WX.cave = !!s.cave; WX.want = s.safe; const fire = out && BD.B.pieces.some(q => q.it.k === 'fire' && q.p.distanceTo(S.man.pos) < .0055); WX.warm = fire ? 1 : 0; WX.shut = s.shut || 0; WX.home = fire && (WX.shut > .45 || s.roof && WX.shut > .2) ? 1 : 0; }
  WX.safe = ease(WX.safe, WX.want || 0, dt, 3); WX.cozy = ease(WX.cozy, b && out ? WX.home || 0 : 0, dt, 1.2); if (WX.cozy > .5 && S.hp < 100 && !S.dead) S.hp = Math.min(100, S.hp + dt * 3.5);
  WX.gust = clamp(.8 + .3 * Math.sin(S.time * .37 + 1) * Math.sin(S.time * .13) + .28 * Math.sin(S.time * .9), .35, 1.4); const L = LOOK[WX.kind], K = WX.k, O = WX.omen;
  // ---- what you see
  const show = !!L && (K > .004 || O > .01); M.gun.toCam(e, t1); was.sub(t2.copy(M.camF)); if (wasB === b && was.lengthSq() < 1) off.set(off.x - was.dot(a) * 1000, off.y - was.dot(n) * 1000, off.z - was.dot(u) * 1000); was.copy(M.camF); wasB = b;
  for (const v of ['x', 'y', 'z']) if (Math.abs(off[v]) > 5e4) off[v] %= 26e3;
  const day = clamp(M.world.day ?? 1, 0, 1), sun = clamp(t2.copy(u).applyQuaternion(f).dot(M.world.sunDir) * 2.2 + .25, .0, 1), lit = Math.max(.02, Math.max(day, .55) * sun);
  if (show) {
    const ew = a.clone().applyQuaternion(f), nw = n.clone().applyQuaternion(f), uw = u.clone().applyQuaternion(f); U.uB.value.set(ew.x, ew.y, ew.z, nw.x, nw.y, nw.z, uw.x, uw.y, uw.z); const wx = WX.wind.dot(a), wn = WX.wind.dot(n), drift = S.time * L.blow; U.uOff.value.set(off.x - wx * drift * .35, off.y - wn * drift * .35, off.z); U.uT.value = S.time; U.uK.value = K; U.uC.value.setRGB(...L.col.map((c, i) => c * lit * .9 + L.glow * (i === 2 ? 1.2 : 1)));
    // rooms the fog stays out of: domes, lamps and fires
    const B = U.uBub.value, C = U.uBc.value, lamps = BD.B.pieces.filter(q => (q.it.dome || q.it.clear) && q.p.distanceTo(M.camF) < .16).sort((x, y) => x.p.distanceToSquared(M.camF) - y.p.distanceToSquared(M.camF)); for (let i = 0; i < NB; i++) { const q = lamps[i]; if (!q) { B[i].w = 0; C[i].set(0, 0, 0); continue; } M.gun.toCam(t2.copy(q.p).addScaledVector(q.up, (q.it.dome ? 0 : q.it.k === 'fire' ? .8 : 2) / 1000), t1); B[i].set(t1.x, t1.y, t1.z, q.it.dome || q.it.clear * (q.it.k === 'fire' ? 1 + .04 * Math.sin(S.time * 7 + i) : 1)); if (q.it.light && !q.it.dome) { const c = new THREE.Color(q.it.light.c); C[i].set(c.r, c.g, c.b).multiplyScalar(q.it.k === 'fire' ? .5 : .32); } else C[i].set(.02, .05, .06); }
    const cut = WX.cave ? .12 : inside && S.view === 1 ? 1 : 1 - .35 * WX.safe * (WX.roof ? 1 : 0); shells.forEach((m, i) => { const far = i >= SHELLS.length - 2 ? O * (i === SHELLS.length - 1 ? .5 : .16) * (1 - K) : 0, al = clamp(L.a[i] * K * (.86 + .14 * WX.gust) + far, 0, .97) * (i < 3 ? cut : 1); m.material.uniforms.uA.value = al; m.visible = al > .004; if (m.visible) m.position.set(0, 0, 0); });
    const g = Math.max(K, O * .12); parts.visible = g > .02 && !(inside && S.view === 1 && S.mode === 'FLY' && S.speed > .2); parts.geometry.instanceCount = Math.round(NP * L.n * g); const bl = L.blow * WX.gust; (parts.userData.o ||= new V()).add(t1.set(wx * bl * dt, wn * bl * dt, L.fall * dt)); const o = parts.userData.o; UP.uOff.value.set((off.x + o.x) % (BOX * 64), (off.y + o.y) % (BOX * 64), (off.z + o.z) % (BOX * 64)); UP.uW.value.set(wx * bl, wn * bl, L.fall); UP.uP.value.set(L.size, L.len, L.pa * Math.min(1, g * 1.6), 0); UP.uE.value = WX.kind === 'ash' ? .1 : 0; UP.uC.value.set(...L.pc.map(c => c * (lit * .9 + .05))); UP.uIn.value = WX.cave ? 40 : WX.roof && WX.safe > .5 ? 3.4 : 0; M.world.sun.intensity *= 1 - L.dim * Math.max(K, O * .3);
  } else { for (const m of shells) m.visible = false; parts.visible = false; }
  // ---- what the wind does
  const free = (1 - WX.lee) * K; if (L && free > .05) {
    if (S.mode === 'WALK' && !S.car && !S.dead && !S.hop) S.man.v.addScaledVector(WX.wind, L.push * free * WX.gust * (S.man.air ? 5 : 15) * 32 * dt); else if (S.mode === 'FLY' && S.navAlt < 6 && !S.ap) S.vel.addScaledVector(WX.wind, L.push * K * WX.gust * .02 * dt);
    for (const c of mpx.blown?.() || []) (c.kv ||= new V()).addScaledVector(WX.wind, L.push * K * dt * 5);
  }
  tumbling(dt, L, K, e, u); stonesFall(dt, st, e, u);
  // ---- what you hear. Behind a wall it is further away, and duller
  const mute = clamp(WX.safe * (WX.cave ? 1 : .9), 0, 1), cut = lerp(16000, 420, mute), loud = K * (1 - .72 * mute) * (.75 + .35 * WX.gust);
  if (L && out || L && inside) { const v = inside ? .32 : .85; EA.hum('wx', WX.kind === 'dust' ? 'storm_dust' : WX.kind === 'fog' ? 'storm_ice' : 'storm_ash', null, loud * v, .92 + .14 * WX.gust, 40, 'amb', cut); EA.hum('wxs', 'shelter', null, out ? K * mute * .5 : 0, 1, 40, 'amb'); }
  if (WX.cozy > .02) EA.hum('cozy', 'cozy', null, .3 * WX.cozy, 1, 40, 'amb'); if (out && O > .15 && K < .3 && S.time > omenAt && WX.kind) { omenAt = S.time + 16 + R() * 14; EA.at('omen', null, .28 + O * .3, 40, .85 + R() * .25); }
}
function tumbling(dt, L, K, e, u) {                         // small stones roll over the plain until something stops them
  const on = L && WX.kind === 'dust' && K > .35 && S.navAlt < .1 && !WX.cave; if (!on && !tumble.length) { rocks.visible = false; return; }
  while (on && tumble.length < rocks.instanceMatrix.count * K && R() < dt * 5) { const side = t1.copy(u).cross(WX.wind), p = e.clone().addScaledVector(WX.wind, -.032 - R() * .01).addScaledVector(side, (R() - .5) * .05); tumble.push({ p: ground(p), s: .04 + R() * .1, v: 5 + R() * 6, a: R() * 6, h: 0, vh: 0, t: 0 }); }
  let i = 0; for (const o of [...tumble]) { o.t += dt; o.v = Math.max(0, o.v + (K * 9 - o.v) * dt * .5); o.p.addScaledVector(WX.wind, o.v * dt / 1000); if (BD.creatureWall(o.p, .1)) o.v *= .2; o.vh -= 3.7 * dt; o.h += o.vh * dt; if (o.h <= 0) { o.h = 0; o.vh = R() < .5 ? .5 + R() * 1.4 : 0; } o.a += o.v * dt / o.s * .5; ground(o.p); if (o.p.distanceTo(e) > .05 || o.t > 16 || (!on && R() < dt)) { tumble.splice(tumble.indexOf(o), 1); continue; } M.gun.toCam(t2.copy(o.p).addScaledVector(u, (o.h + o.s * .7) / 1000), t1); const f = S.F.b.q, ax = t2.copy(u).cross(WX.wind).applyQuaternion(f).normalize(); rocks.setMatrixAt(i++, mA.compose(t1, qA.setFromAxisAngle(ax, o.a), sc.set(o.s, o.s * .8, o.s * 1.1))); }
  rocks.count = i; rocks.visible = i > 0; rocks.instanceMatrix.needsUpdate = true;
}
function stonesFall(dt, st, e, u) {
  if (st?.kind === 'meteors' && S.navAlt < .6 && S.mode !== 'EVA') { const rate = st.k * (low ? 1.6 : 3.2) + (st.phase === 'omen' ? .5 * st.omen : .25 * st.k); stoneT += rate * dt; while (stoneT > 0) { stoneT -= .5 + R(); if (fly.length < streaks.instanceMatrix.count) throwStone(e, u, R() < (st.phase === 'omen' ? 1 : .22)); } }
  let i = 0; for (const s of [...fly]) { s.t += dt; if (s.t > 0) { fly.splice(fly.indexOf(s), 1); if (!s.far) land(s); continue; } const h = -s.t * (s.far ? 700 : 170); M.gun.toCam(t2.copy(s.p).addScaledVector(s.from, h / 1000), t1); const w = s.far ? .12 : .035; streaks.setMatrixAt(i++, mA.compose(t1, qA.setFromUnitVectors(Y, t3.copy(s.from).applyQuaternion(S.F.b.q)), sc.set(w, s.far ? 26 : 7, w))); }
  streaks.count = i; streaks.visible = i > 0; streaks.instanceMatrix.needsUpdate = true;
}
export const seen = () => ({ k: +WX.k.toFixed(2), omen: +WX.omen.toFixed(2), kind: WX.kind, phase: WX.phase, safe: +WX.safe.toFixed(2), lee: WX.lee, roof: WX.roof, cozy: +WX.cozy.toFixed(2), dome: WX.dome, cave: WX.cave, hits: WX.hits, last: WX.last });
