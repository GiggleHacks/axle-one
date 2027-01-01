// ripper.js v2.0 - the Black Hole Ripper: hold to charge, and a giant rocket (riprocket.js) goes to the world you point at, and that world blows up. For everybody, for six hours. The rules are in ripped.js, the thing itself in armory/ripper.js
// What you see is drawn from the middle of the world that was hit, so that everybody in the same solar system sees the same: the rocket on its way, its trail right across the sky, the bang, the pieces
import * as THREE from 'three'; import * as M from './main.js'; import { S, toW, low } from './main.js'; import * as snd from './audio.js'; import * as AR from './arsenal.js'; import * as DG from './dig.js'; import { bodies } from './ephem.js'; import { mp, tx } from './mp.js'; import { squash } from './world.js'; import { build } from './armory/index.js'; import { blackhole } from './armory/ripper.js'; import { DE } from './death.js'; import * as X from './ripped.js'; import * as BL from './ripblast.js'; import * as RR from './riprocket.js'; import * as Q1 from './quake.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, R = Math.random, TIC = 1 / 35, t1 = new V(), t2 = new V(), t3 = new V(), Y = new V(0, 1, 0), qa = new THREE.Quaternion();
export const RIP = { gone: new Map(), sky: [], shots: [], charge: 0, target: null, why: 'none', cool: 0, watch: null, flash: 0 }; let lamp, dark, hud, world, grp, ui, geo, nid = 1, told = '', seenT = 0, wash = 0, washC = 'fff';
const worlds = () => Object.values(bodies).filter(b => b && (b.type === 'planet' || b.type === 'moon' || b.type === 'star'));
// ---------------------------------------------------------------- in your hands
const home = (b, l) => b === S.F.b && S.F.rot && (S.mode === 'WALK' || !!S.stand || l < b.R * 1.05);          // on it, not floating far above it
function aimAt(d) {                                          // d: where you look, in the axes of the frame
  const dir = toW(d, new V()).normalize(), L = []; for (const b of worlds()) { if (b.gone || b.root !== S.F.b.root) continue; const r = world.rel(b, S.F, M.camW, t1), l = r.length(); L.push({ key: b.key, R: b.R, d: l, ang: Math.acos(clamp(r.dot(dir) / l, -1, 1)), home: home(b, l), want: S.target?.b === b }); } return X.lock(L, S.under > 5);
}
export function tic(gun, w, s, down) {
  const vm = gun.vm; if (RIP.cool > 0) RIP.cool -= TIC; if (s.ammo <= 0) { if (RIP.cool <= 0) { lower(gun); AR.discardEmpty(gun.sp); } return; }
  if ((seenT -= TIC) < 0) { seenT = .12; snd.preload(['rip_charge', 'rip_fire', 'rip_boom', 'rip_suck', 'rip_wave']); const [, d] = gun.aim(), k = aimAt(d); RIP.target = k; RIP.why = k ? '' : 'none'; if (k) RIP.was = [k, S.time]; }
  const ok = RIP.cool <= 0;          // nothing but your finger stops it: where you point is only asked when it goes off
  if (down && ok) { if (!spun) { spun = true; RIP.charge = 0; spool = snd.buffer('rip_charge') ? snd.play('rip_charge', 1.1) : null; } RIP.charge = Math.min(1, RIP.charge + TIC / X.CHARGE); const c = RIP.charge; S.shake = Math.max(S.shake, .1 + 3.2 * c ** 3); if (c > .55 && R() < TIC * 5 * c) flash([.62, .35, 1], .1 + .22 * c * R(), .16); } else { if (spun) { spun = false; quiet(); if (RIP.charge > .15) snd.play('rel_empty', .7); } RIP.charge = Math.max(0, RIP.charge - TIC * .6); }
  vm.want.charge = RIP.charge; vm.want.spin = .2 + .8 * RIP.charge; snd.loop('rip_hum', .28 + .5 * RIP.charge, .8 + .7 * RIP.charge, .15, 'sfx'); if (RIP.charge < 1) return;
  RIP.charge = 0; spool = null; spun = false; RIP.cool = 4; gun.use(s, 1); vm.kick(9, 0xc080ff, 160); gun.tilt(26); S.shake = Math.max(S.shake, 11); flash([.86, .7, 1], .95, 1.1); snd.play('rip_fire', 1.25); const [p, d] = gun.aim(), k = aimAt(d) || (RIP.was && S.time - RIP.was[1] < 1 && !bodies[RIP.was[0]].gone && bodies[RIP.was[0]].root === S.F.b.root ? RIP.was[0] : null); /* the gun shakes: what you had in your sights a moment ago counts */ if (M.mpx.nuke) M.mpx.nuke(p, d); else if (k) fire(bodies[k], p, d); else shootSky(p, d);
  const m = S.man; if (S.mode === 'WALK' && !S.stand && S.under < 2) { const u = t1.copy(m.pos).normalize(); m.v.addScaledVector(t2.copy(d).addScaledVector(u, -d.dot(u)), -900); m.vz = Math.max(m.vz, Q1.apex(Q1.gravity(footG()), 3)); m.air = true; } else if (S.mode === 'EVA') m.vel.addScaledVector(d, -.045);          // it kicks. Of course it kicks
}
let spool = null, spun = false; const quiet = () => { try { spool?.stop(); } catch { } spool = null; };          // the spin-up stops dead when you let go
export function lower() { RIP.charge = 0; spun = false; quiet(); snd.loop('rip_hum', 0); }
export function flash(rgb, k = .8, sec = .5) { RIP.flash = Math.max(RIP.flash, k); wash = sec; washC = rgb.map(x => Math.round(Math.min(1, x) * 255)).join(); }
export function got(w) { if (w.kind !== 'ripper') return; snd.play('rip_get', 1); flash([.75, .5, 1], .8, 1.2); S.shake = Math.max(S.shake, 2.5); hud.toast('BLACK HOLE RIPPER', `Two shots. Hold the trigger until it goes off, then steer the rocket yourself: SHIFT makes it faster, and faster means a bigger bang. It rides on the roof when you get into your ship.`, 'good'); }
const footG = () => Q1.footG(S.F.b.g, S.F.b.R);
function fire(b, p, d) {
  const from = world.rel(b, S.F, M.camW, new V()).negate().addScaledVector(toW(t1.copy(p).sub(M.camF), t2), 1), own = home(b, from.length()), u = from.clone().normalize(), lean = toW(d, new V()); lean.addScaledVector(u, -lean.dot(u)); const T = +X.flight(from.length()).toFixed(2), m = { t: 'rip', b: b.key, p: from.toArray().map(x => +x.toPrecision(9)), T, h: own ? 1 : 0, d: own ? lean.toArray().map(x => +x.toFixed(4)) : undefined };
  send(m);
}
// You see your own rocket the moment it leaves, whatever the line does. The server then says yes (it sends the same shot to everybody), or no and why, and you have your shot back
function send(m) { const q = launch({ ...m, id: 0, mine: true }); if (q && mp.on && tx(m)) q.asked = true; }
// a steered one (nuke.js) that hit so fast that the whole world goes. from: where it went in, km from the middle, axes of space
export function guided(b, from) { if (!b || b.gone) return; send({ t: 'rip', b: b.key, p: from.toArray().map(x => +x.toPrecision(9)), T: .6, h: 0, g: 1 }); }
const WHY = { gone: 'Somebody was faster: that world is gone already.', wait: 'Too many shots in a short time. Give it a minute.', down: 'You were dead or under arrest.' };
function refused(m) {
  const q = RIP.shots.find(q => q.mine && q.asked && !q.yes); if (!q) return; q.b.crush = 0; RIP.shots.splice(RIP.shots.indexOf(q), 1); scrap(q); snd.loop('rip_fly', 0); const s = AR.AR.inv.find(i => AR.AR.by[i.idx]?.kind === 'ripper'); if (s) s.ammo++; else AR.addWeaponToInv(13, 1, false); snd.play('rel_empty', .8); hud.toast('The rocket did not go off', `${WHY[m.why] || 'The server said no.'} You have your shot back.`, 'bad');
}
// at nothing: straight on, and it goes off out there. f: where, km from the middle of the world you are at
function shootSky(p, d) {
  const b = S.F.b, from = world.rel(b, S.F, M.camW, new V()).negate().add(toW(t1.copy(p).sub(M.camF), t2)), to = toW(d, new V()).normalize().multiplyScalar(X.SKY).add(from), pr = v => v.toArray().map(x => +x.toPrecision(12)), m = { t: 'rip', b: b.key, p: pr(from), f: pr(to), T: 7 }; send(m);
}
const carry = b => { if (b.at) b.loc.copy(b.at.loc).add(b.off); };          // a place in the open sky goes along with the world it was shot from
// ---------------------------------------------------------------- on its way. m: { b: which world, p: from where (km from its middle, axes of space), T: seconds, h: from its own ground, id, name }
const N = low ? 40 : 72;
function launch(m) {
  let b = bodies[m.b]; if (!b) return; if (!m.mine && mp.me && m.id === mp.me.id) { const q = RIP.shots.find(q => q.mine && q.asked && !q.yes && (m.f ? q.b.sky : q.b.key === m.b)); if (q) { q.yes = true; return; } } if (m.f) { const off = new V(...m.f); b = { key: 'sky' + nid, name: 'The sky', sky: 1, R: X.BURST, root: b.root, at: b, off, loc: new V(), d: {} }; carry(b); m.p = new V(...m.p).sub(off).toArray(); } snd.preload(['rip_boom', 'rip_wave', 'rip_fly', 'rip_suck']); const from = new V(...m.p), body = RR.rocket(), core = sprite([1, .7, .35], 1), tail = ribbon([1, .42, .14]), hot = ribbon([1, .88, .66]); grp.add(core, body, tail.m, hot.m); core.renderOrder = 12;
  const shot = { n: nid++, b, from, T: m.T, h: !!m.h, lean: m.d && new V(...m.d), t: 0, body, core, tail, hot, who: m.name || 'Somebody', mine: m.mine || m.id === mp.me?.id, side: m.mine ? new V(-.4, 1, 0).applyQuaternion(M.cam.quaternion).projectOnPlane(t1.copy(from).normalize()).normalize() : new V(R() - .5, R() - .5, R() - .5).cross(from).normalize() /* your own climbs away over the gun, never behind it */, warn: 0 }; RIP.shots.push(shot); const here = b.root === S.F.b.root;
  if (here) snd.play('rip_fire', m.id === mp.me?.id || m.mine ? 0 : .5, .8); if (S.F.b === b && S.F.rot) { snd.play('rip_warn', 1); hud.toast('GIANT ROCKET INCOMING', `${b.name} has ${Math.round(m.T + X.SUCK)} seconds. ${m.id === mp.me?.id || m.mine ? 'That was you.' : (m.name || 'Somebody') + ' did that.'}`, 'bad'); }
  else hud.toast(`${m.id === mp.me?.id || m.mine ? 'You' : m.name || 'Somebody'} fired a giant rocket at ${b.name}`, here ? `It hits in ${Math.round(m.T)} seconds.` : 'You will hear it from here.'); return shot;
}
const b0 = q => q.b.sky;          // at nothing it flies dead straight
// where it is at u, km from the middle of the world it is going to
function at(q, u, o) { const l = q.from.length(), [k, up] = X.path(clamp(u, 0, 1), q.h, l); const e = q.h || q.b.sky ? 0 : Math.min(.98, q.b.R / l); o.copy(q.from).multiplyScalar(k + (1 - k) * e);          /* a world in the sky is hit on its near side */ if (q.h) { const w = q.b.R * up; o.setLength(Math.max(1e-6, l * k + w)); if (q.lean) o.addScaledVector(q.lean, w * .9); return o; }          /* your own world: up in an arc, out to where you pointed, and back down */ return b0(q) ? o : o.addScaledVector(q.side, (1 - k) * k * l * .2); }
function sprite(c, a) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new V(...c) }, uA: { value: a }, uS: { value: 1 }, uR: { value: 0 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uS; varying vec2 u; void main(){ u = position.xy; vec4 m = modelViewMatrix*vec4(0.,0.,0.,1.); m.xy += position.xy*uS; gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; uniform float uA, uR; varying vec2 u; void main(){
#include <logdepthbuf_fragment>
float r = length(u); if(r > 1.) discard; float g = pow(max(0.,1.-r), 3.2)*1.5 + exp(-r*r*90.)*3.; g += uR*(exp(-abs(u.y)*70.)*pow(max(0.,1.-abs(u.x)),3.) + .6*exp(-abs(u.x)*110.)*pow(max(0.,1.-abs(u.y)),5.)); gl_FragColor = vec4(uC*g*uA, 1.); }` }), o = new THREE.Mesh(geo.quad, m); o.frustumCulled = false; return o; }
function ribbon(c) {          // a band of light along places, always turned to you
  const g = new THREE.BufferGeometry(), P = new Float32Array(N * 6), A = new Float32Array(N * 4), I = []; for (let i = 0; i < N; i++) { A[i * 4] = i / (N - 1); A[i * 4 + 1] = -1; A[i * 4 + 2] = i / (N - 1); A[i * 4 + 3] = 1; if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new V(...c) }, uA: { value: 1 }, uT: { value: 0 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec2 a; varying vec2 u; void main(){ u = a; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; uniform float uA, uT; varying vec2 u; void main(){
#include <logdepthbuf_fragment>
float e = max(0.,1.-u.y*u.y), w = .8 + .2*sin(u.x*90. - uT*22. + u.y*3.); gl_FragColor = vec4(uC*(pow(e,2.5)*1.5 + pow(e,14.)*2.)*w*uA*smoothstep(0.,.05,u.x)*(.25+.75*u.x), 1.); }` })); m.frustumCulled = false; m.renderOrder = 11; return { m, P, g };
}
// a place r (km from the camera) as it is drawn: far things are pulled closer and made smaller, see squash() in world.js. Returns how much
const pull = (r, near = 0) => { const d = Math.max(1e-3, r.length() - near) * 1000, s = squash(d) / d; r.multiplyScalar(1000 * s); return s; };
// From another world the whole flight is a dot. Whoever is far off sees it drawn out instead: a streak that comes down their sky onto the world it hits. c: where that world is. Returns what moves a place along the way (u) to where it is drawn, or null when you are close enough to see it as it is
const LONG = .62; function streak(q, c) {
  const a = at(q, 0, new V()).add(c), D = c.length(), len = q.from.length() || 1, k = (1 - sm(a.angleTo(c), LONG * .4, LONG * .8)) * sm(a.length() / len, 1.5, 5); if (k <= 0) return null;
  const n = c.clone().divideScalar(D), e = a.sub(c).divideScalar(len).multiplyScalar(.6); if (S.F.rot) e.add(toW(S.mode === 'WALK' ? S.man.pos : S.pos, new V()).normalize()); else e.addScaledVector(Y, .6); e.addScaledVector(n, -e.dot(n)); if (e.lengthSq() < 1e-4) e.set(1, 0, 0).addScaledVector(n, -n.x); e.normalize();
  const f = new V().crossVectors(n, e), go = new V(); return (p, u) => { const w = LONG * (1 - u); go.copy(n).addScaledVector(e, Math.tan(w)).addScaledVector(f, Math.sin(Math.PI * u) * .07).normalize().multiplyScalar(D); return p.lerp(go, k); };
}
const dirOf = (q, u, c, far, o) => { const e = .004, a = at(q, Math.max(0, u - e), new V()).add(c); at(q, Math.min(1, u), o).add(c); if (u < e) { at(q, e, o).add(c); at(q, 0, a).add(c); } if (far) { far(a, Math.max(0, u - e)); far(o, Math.min(1, u)); } o.sub(a); return o.lengthSq() > 1e-16 ? o.normalize() : o.copy(c).normalize(); };
function draw(q, dt) {
  const c = world.rel(q.b, S.F, M.camW, new V()), u = q.t / q.T, vis = q.b.root === S.F.b.root, on = vis && q.t < q.T, hit = vis && !on && !q.b.gone && !(q.b.sky && q.done); q.body.visible = on; q.core.visible = on || hit; q.tail.m.visible = q.hot.m.visible = vis; if (!vis) return;
  const far = streak(q, c), p = at(q, u, new V()).add(c); q.far = !!far; if (far) far(p, Math.min(1, u)); const d = p.length(), C = q.core.material.uniforms; q.p = p.clone();
  if (on) {          // it climbs away from you at a slant, so that you see all of it and not only the fire
    const dir = dirOf(q, u, c, far, new V()), up = q.b.sky || !far ? t2.copy(S.mode === 'EVA' || !S.F.rot ? t3.set(0, 1, 0).applyQuaternion(M.cam.quaternion) : toW(t1.copy(S.mode === 'WALK' ? S.man.pos : S.pos).normalize(), t3)) : t2.set(0, 0, 0); if (!q.h) dir.addScaledVector(up, .5 * (1 - sm(u, .55, .97))).normalize(); const L = q.L = X.long(d, u, q.b.R, !!far), back = p.clone().addScaledVector(dir, -L * .5), s = pull(p), z = L * 1000 * s; RR.pose(q.body, p, dir, z, q.t); const sb = pull(back); q.core.position.copy(back); C.uS.value = L * 1000 * sb * (.24 + .02 * Math.sin(S.time * 31)); C.uR.value = .5; C.uA.value = .4;
  } else if (hit) { const k = sm(q.t, q.T, q.T + X.SUCK), o = q.b.sky ? c.clone() : c.clone().addScaledVector(t2.copy(q.from).normalize(), q.b.R * 1.04), s = pull(o); q.core.position.copy(o); C.uS.value = q.b.R * 1000 * s * (.6 + 3.2 * k * k); C.uR.value = 1; C.uA.value = 1.2 + 2 * k; }          // the place where it went in burns through
  const fade = 1 - sm(q.t, q.T + X.SUCK, q.T + X.SUCK + 5), end = Math.min(1, u), a = new V(), b = new V(), side = new V(); for (const [T, w, k] of [[q.tail, .013, .7], [q.hot, .0035, 1.2]]) {
    for (let i = 0; i < N; i++) { const f = i / (N - 1); at(q, end * f, a).add(c); at(q, Math.min(1, end * f + .004), b).add(c); if (far) { far(a, end * f); far(b, Math.min(1, end * f + .004)); } b.sub(a); if (b.lengthSq() < 1e-14) b.set(0, 1, 0); const l = a.length(); side.crossVectors(b.normalize(), t3.copy(a).divideScalar(l || 1)); if (side.lengthSq() < 1e-8) side.set(1, 0, 0); side.normalize(); const wide = Math.max(.0016, l * w) * (.35 + .65 * f) * 1000, s = pull(a); side.multiplyScalar(wide * s); T.P.set([a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z], i * 6); }
    T.g.attributes.position.needsUpdate = true; T.m.material.uniforms.uA.value = k * fade; T.m.material.uniforms.uT.value = S.time % 1000; }
  snd.loop('rip_fly', on ? clamp(1.1 - Math.log10(1 + d) * .22, 0, 1) : 0, .8 + .5 * u, .15, 'sfx');
}
const scrap = q => { RR.free(q.body); for (const o of [q.core, q.tail.m, q.hot.m]) { o.removeFromParent(); o.material.dispose(); } q.tail.g.dispose(); q.hot.g.dispose(); };
// ---------------------------------------------------------------- the bang, and what is left. age: seconds since, by: who
// the colour of a star of T kelvin
const starC = T => T < 3600 ? [1.5, .42, .12] : T < 5200 ? [1.5, .72, .26] : T < 6500 ? [1.5, 1.05, .5] : T < 8500 ? [1.4, 1.3, 1.1] : [.85, 1.05, 1.6];
const EARTHY = { jupiter: [.78, .60, .44], saturn: [.86, .74, .50], uranus: [.52, .80, .86], neptune: [.22, .38, .88], earth: [.16, .2, .16], moon: [.3, .3, .3], mars: [.42, .17, .08], venus: [.5, .33, .15], mercury: [.3, .27, .25], io: [.6, .52, .18], europa: [.6, .58, .52], titan: [.5, .33, .12] };
function chunks(b) {
  const n = low ? 420 : 2200, g = new THREE.InstancedBufferGeometry(), base = geo.rock; g.setAttribute('position', base.attributes.position); const a = new Float32Array(n * 4), c = new Float32Array(n * 4), G = 2.399963; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), big = i % 29 === 0 ? .3 : i % 7 === 0 ? .13 : .02 + .06 * R(); a.set([Math.cos(i * G) * r, y, Math.sin(i * G) * r, big * (.7 + .6 * R())], i * 4); c.set([R(), R(), R(), big > .1 ? .25 + .75 * R() : .5 + 1.9 * R() ** 2], i * 4); }
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const al = EARTHY[b.key] || b.d?.look || b.d?.color || [.3, .28, .26], m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uR: { value: 1 }, uSun: { value: new V(0, 1, 0) }, uAl: { value: new V(...al.slice(0, 3)) }, uK: { value: 1 }, uB: { value: 0 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 iA, iB; uniform float uT, uR, uB; varying vec3 vP, vW; varying float vH, vS;
mat3 rot(vec3 a, float t){ a = normalize(a); float s = sin(t), c = cos(t), o = 1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
void main(){ float far = 1.-exp(-uT*(.045+.05*iB.w)), depth = .35+.6*iB.x; vec3 dir = normalize(iA.xyz + (iB.xyz-.5)*.45), c = dir*uR*(depth + iB.w*(3.4*far + .0012*min(uT,600.)));
  c = rot(vec3(.2,1.,.1), (.00025+.0009*iB.y)*uT)*c; if(uB > .5){ float q = 1.9 + 4.2*iB.x*iB.x, an = iB.y*6.2832 - min(uT,70.)*.5/pow(q,1.5) - uT*.012/q; vec3 o = vec3(cos(an)*q, (iB.z-.5)*.22, sin(an)*q)*uR; c = mix(iA.xyz*.9*uR, o, smoothstep(2.+20.*iB.z, 22.+26.*iB.z, uT)); } float grow = smoothstep(0.,.5,uT); vec3 p = rot(iB.xyz-.5, uT*(.05+.35*iB.z)/(1.+iA.w*9.) + iB.x*6.)*(position*(1.+.35*sin(position.yzx*(3.+4.*iB.x)+iB.y*9.)));
  vP = position*2. + iB.xyz*7.; vH = dot(normalize(p), dir); vS = iB.x; vec4 w = modelMatrix*vec4(c + p*iA.w*uR*mix(1.6,1.,grow), 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSun, uAl; uniform float uT, uK; varying vec3 vP, vW; varying float vH, vS;
float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); } float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
void main(){
#include <logdepthbuf_fragment>
vec3 N = normalize(cross(dFdx(vW), dFdy(vW))); float a = n(vP*2.), b = n(vP*6.5), c = n(vP*17.); vec3 col = mix(vec3(.11,.09,.08), uAl, smoothstep(-.1,.55,vH + (a-.5)*.5))*(.55+.5*b+.4*c); vec3 o = col*(max(dot(N,uSun),0.)*2.6+.03);
float hot = .1 + exp(-uT*.02)*1.; float cr = pow(max(0.,1.-abs(a+b*.45-.72)*3.2),7.), inn = smoothstep(.25,-.7,vH); o += (vec3(2.6,.62,.09)*cr*(1.+inn*2.5) + vec3(1.7,.32,.04)*inn*(.35+a))*hot + vec3(1.,.7,.4)*exp(-uT*1.1)*2.; gl_FragColor = vec4(o*uK, 1.); }` })); m.frustumCulled = false; return m;
}
function shock() { const m = new THREE.Mesh(geo.ring, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 1 }, uC: { value: new V(1, .6, .3) } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; uniform float uA; varying vec2 u; void main(){
#include <logdepthbuf_fragment>
float r = length(u), a = atan(u.y,u.x), g = exp(-pow((r-.93)*26.,2.))*2.4 + pow(smoothstep(.1,.93,r),5.)*step(r,.93)*.5; g *= .75 + .25*sin(a*23.+sin(a*7.)*3.); gl_FragColor = vec4(uC*g*uA, 1.); }` })); m.frustumCulled = false; m.renderOrder = 9; return m; }
function dustball() { const o = new THREE.Mesh(geo.quad, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uS: { value: 1 }, uH: { value: 1 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
uniform float uS; varying vec2 u; void main(){ u = position.xy; vec4 m = modelViewMatrix*vec4(0.,0.,0.,1.); m.xy += position.xy*uS; gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uT, uA, uH; varying vec2 u; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } float f(vec2 p){ return n(p)*.5+n(p*2.1+3.)*.27+n(p*4.3+7.)*.15+n(p*9.1)*.08; }
void main(){
#include <logdepthbuf_fragment>
float r = length(u); if(r > 1.) discard; float a = atan(u.y,u.x), w = f(u*2.6 + f(u*3.+uT*.01)*1.4), ray = f(vec2(a*3.2, r*1.4 - uT*.03)); float g = pow(max(0.,1.-r),1.5)*(.2+1.5*w*w)*(.6+.9*ray); vec3 c = mix(vec3(.42,.16,.8), vec3(1.,.42,.1), smoothstep(.75,.1,r)); c = mix(c, vec3(1.,.85,.6), smoothstep(.35,.0,r)*uH); gl_FragColor = vec4(c*g*uA, 1.); }` })); o.frustumCulled = false; o.renderOrder = 7; return o; }
// a planet that goes is far away. So that you see it from anywhere, it is drawn bigger than it is while it lasts: at least this wide in your sky (as a share of the way there). It shrinks to its true size in the minutes after
const WIDE = .05, grown = (b, d, T) => 1 + (Math.max(1, d * WIDE / b.R) - 1) * (1 - Math.exp(-T * .7)) * (1 - sm(T, 90, 200));
// the blows after the big one, the same for everybody: [second, direction, how far out, how big]
function blows(key) { let h = 7; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const r = () => (h = Math.imul(h ^ h >>> 15, 2246822519) + 1 >>> 0) / 4294967296, L = []; for (let t = 2.4; t < X.LAST - 2; t += .7 + 3 * r()) L.push([t, new V(r() - .5, r() - .5, r() - .5).normalize(), .5 + .6 * r(), .5 + 1.3 * r() ** 2]); return L; }
const parts = g => [g.chunks, g.dust, g.flash, ...g.rings, ...g.pops, g.hole];
export function boom(key, { age = 0, left = X.HOURS * 36e5, by = '', own = 0 } = {}) {
  const b = bodies[key]; if (!b || RIP.gone.has(key)) { const g = RIP.gone.get(key); if (g) { g.until = Date.now() + left; g.own = own; } return; } burst(b, { age, left, by, own }); }
function detonateCore(e) {
  if (!e || e.gone) return false;
  let t = toW((S.mode === "WALK" ? S.man.pos : S.pos).clone(), new V());
  return t.lengthSq() < 1e-6 && t.set(0, 1, 0), RIP.last = { b: e, mine: true, from: t }, boom(e.key, { by: mp.me?.name || "You", own: 1 }), true;
}
// b: a world, or a place in the open sky
function burst(b, { age = 0, left = 0, by = '', own = 0 } = {}) {
  const key = b.key, star = b.type === 'star'; b.crush = 0; if (!b.sky) b.gone = 1; const al = b.sky ? [.5, .42, .7] : star ? starC(b.T || 5800) : EARTHY[b.key] || b.d?.look || b.d?.color || [.3, .28, .26], g = { own, sky: !!b.sky, b, t: age, until: Date.now() + left, by, chunks: chunks(b), dust: dustball(), flash: sprite([1, .9, .8], 1), rings: [shock(), shock()], hole: blackhole(1), pops: Array.from({ length: 5 }, () => sprite([1, .62, .3], 0)), blows: blows(key), blast: BL.make(al.slice(0, 3)), hits: [] }; g.rings[1].material.uniforms.uC.value.set(.65, .4, 1); g.tilt = [new V(R() - .5, 1.4, R() - .5).normalize(), new V(1, R() - .5, R() - .5).normalize()]; grp.add(...parts(g), g.blast.grp); if (b.sky) RIP.sky.push(g); else { RIP.gone.set(key, g); DG.wipe(b); }
  if (!mp.on && !b.sky) keepLocal(); if (age > 20) { if (S.F.b === b && S.F.rot) thrown(b); return; }
  const same = b.root === S.F.b.root, d = same ? Math.max(0, world.rel(b, S.F, M.camW, t1).length() - b.R) : 1e12, near = clamp(1.15 - Math.log10(1 + d / b.R) * .33, .25, 1), wait = same ? clamp(Math.log10(1 + d / b.R) * 1.1, 2.2, 5) : 6.5;          // a planet going is heard on every world, however far
  g.near = same ? Math.max(.5, near) : 0; if (b.sky && !same) return; snd.play('rip_boom', same ? Math.max(.95, near * 1.3) : .7); const all = same ? [[wait, 1], [X.CORE + wait, .6], [X.LAST + wait * .6, .35]] : [[wait, 0]]; g.hits = all.map(([t, k]) => ({ t, k: k * Math.max(.6, near) }));
  if (same) flash([1, .95, .88], clamp(.55 + near * .45, 0, 1), 1.6 + 1.6 * near); S.shake = Math.max(S.shake, 4 + 7 * near * near);
  if (b.sky) return; hud.toast(`${b.name.toUpperCase()} IS GONE`, `${by ? by + ' ripped it apart. ' : ''}It grows back in ${X.left(left)}.`, 'bad'); const alive = S.mode !== 'TITLE' && !(S.dead > 0), on = S.F.b === b && S.F.rot, close = on && (S.mode === 'WALK' ? S.man.pos : S.pos).length() < b.R * X.REACH, mine = RIP.last?.b === b && RIP.last.mine;
  if (!on || !alive) return; if (mine || !close) return thrown(b);          // whoever fired it rides the front of the blast out into space, and sees all of it
  RIP.watch = { b, t: 0, dir: view0(b) }; if (!mp.on) M.mpx.ripped?.(by); else setTimeout(() => { if (RIP.watch?.b === b && !(S.dead > 0)) thrown(b); }, 2500);
}
// ---------------------------------------------------------------- the blast gets to you. k: how hard, 1 the first one
const push = { t: 0, dir: new V(), v: 0, ax: new V(), w: 0 };
function blown(g, k) {
  snd.play('rip_wave', .5 + .8 * k); S.shake = Math.max(S.shake, 2 + 10 * k); flash([1, .8, .6], .15 + .4 * k, .5 + k); if (!k || S.mode === 'TITLE' || S.dead > 0 || g.b.root !== S.F.b.root) return; const d = world.rel(g.b, S.F, M.camW, new V()).negate(), l = d.length(), dir = M.toF(d.divideScalar(l || 1), new V());
  if (S.mode === 'WALK') { const m = S.man; if (S.under > 2 || S.stand) return; const u = t1.copy(m.pos).normalize(), h = t2.copy(dir).addScaledVector(u, -dir.dot(u)); if (h.lengthSq() < .01) h.copy(m.h).negate(); m.v.addScaledVector(h.normalize(), 1300 * k); m.vz = Math.max(m.vz, Q1.apex(Q1.gravity(footG()), 16 * k)); m.air = true; if (k > .55) S.turn = Math.PI * 2; return; }
  push.ax.set(R() - .5, R() - .5, R() * 2 - 1).normalize(); push.w = 3.4 * k; push.dir.copy(dir); push.v = 0; if (S.mode === 'EVA') { S.man.vel.addScaledVector(dir, .06 * k); return; }
  if (S.mode === 'LANDED') { const u = t1.copy(S.pos).normalize(), h = t2.copy(dir).addScaledVector(u, -dir.dot(u)); if (h.lengthSq() > .01) S.vt.addScaledVector(h.normalize(), 30 * k); S.vy = Math.max(S.vy || 0, 14 * k); S.h = Math.max(S.h || 0, .05); push.w = 0; return; }
  if (l < g.b.R * 16) { push.ax.set(0, 0, 1); push.v = g.b.R * .9 * k; S.ap = null; S.cruise = false; } else S.kick.addScaledVector(dir, .3 * k);
}
function pushed(dt) { if (push.v > 1) { S.pos.addScaledVector(push.dir, push.v * dt); push.v *= Math.exp(-dt * .38); if (S.mode !== 'FLY' || S.F.rot) push.v = 0; } if (push.w > .02) { const q = S.mode === 'EVA' ? S.man.q : S.mode === 'FLY' ? S.q : null; if (q) q.multiply(qa.setFromAxisAngle(push.ax, push.w * dt)).normalize(); push.w *= Math.exp(-dt * .75); } }
function view0(b) { const q = RIP.last; const d = q && q.b === b ? q.from.clone() : toW(S.pos, new V()); return d.normalize().applyAxisAngle(Y, .7); }
// still there when the ground is not: out into space beside the pieces
function thrown(b) { RIP.watch = null; const u = (S.mode === 'WALK' ? S.man.pos : S.pos).clone().normalize(); M.mpx.jump?.(b, false, toW(u, new V()).multiplyScalar(b.R * 3.4), new V()); S.view = 3; push.dir.copy(S.pos).normalize(); push.v = b.R * 3.4; push.ax.set(0, 0, 1); push.w = 3.4;          // head over heels, but with your eyes on it
   S.shake = Math.max(S.shake, 12); }
const toss = g => { for (const o of parts(g)) { o.removeFromParent(); o.material.dispose(); } g.chunks.geometry.dispose(); BL.free(g.blast); g.hits = []; };
export function back(key, quiet) { const g = RIP.gone.get(key), b = bodies[key]; if (b) b.gone = 0; if (!g) return; RIP.gone.delete(key); toss(g); if (!mp.on) keepLocal(); if (quiet) return; snd.play('rip_back', .9); if (b.root === S.F.b.root) flash([.7, .9, 1], .35, 1.2); hud.toast(`${b.name} is back`, 'Good as new. Nobody has dug in it yet.', 'good'); }
function pieces(g, dt) {
  g.t += dt; const b = g.b, c = world.rel(b, S.F, M.camW, new V()), d = c.length(), vis = b.root === S.F.b.root && b.R / d > 2e-5 || g.t < 30 && b.root === S.F.b.root; while (g.hits.length && g.t >= g.hits[0].t) blown(g, g.hits.shift().k); for (const o of [...parts(g), g.blast.grp]) o.visible = vis; if (!vis) return; const T = g.t, wide = grown(b, d, T), p = c.clone(), s = pull(p, Math.min(d * .98, b.R * wide * 4)), r = b.R * 1000 * s * wide;
  if (g.sky) g.chunks.visible = false; if (T < X.SHOW && g.near) S.shake = Math.max(S.shake, g.near * (1.1 * Math.exp(-T * .05) + .9 * Math.exp(-Math.abs(T - X.CORE - 1) * .5)) * (.6 + .4 * Math.sin(T * 1.7)));
  g.chunks.visible = !g.sky && b.R * wide / d > 4e-4; g.chunks.position.copy(p); const u = g.chunks.material.uniforms; u.uT.value = T; u.uR.value = r; const star = b.root; u.uSun.value.copy(world.rel(star, S.F, M.camW, t1)).sub(c).normalize();
  g.blast.grp.position.copy(p); BL.step(g.blast, T, r, u.uSun.value, M.cam.projectionMatrix.elements[5] * innerHeight * .5 * Math.min(2, devicePixelRatio || 1), t2.copy(c).normalize().negate());
  const live = g.blows.filter(e => T >= e[0] && T < e[0] + 2.2).slice(-g.pops.length); g.pops.forEach((o, i) => { const e = live[i]; o.visible = !!e; if (!e) return; const a = T - e[0]; if (a < dt * 1.5 && g.near) S.shake = Math.max(S.shake, 2.4 * e[3] * g.near); o.position.copy(p).addScaledVector(e[1], r * X.swell(e[0]) * e[2]); const u = o.material.uniforms; u.uS.value = r * e[3] * (1.2 + 2.2 * (1 - Math.exp(-a * 3))); u.uA.value = 2.2 * Math.exp(-a * 2.4) * sm(a, 0, .06); u.uR.value = .7; });
  lamp.position.copy(t1.copy(c).normalize().multiplyScalar(14)); lamp.intensity = Math.max(lamp.intensity, g.near * 9 * (Math.exp(-T * .4) + .5 * Math.exp(-T * .05)) * (T < X.SHOW ? 1 : 0));
  g.dust.position.copy(p); const f = g.dust.material.uniforms; f.uT.value = T; f.uH.value = Math.exp(-T * .05); f.uS.value = Math.max(r * (1.4 + 9 * (1 - Math.exp(-T * .07))), 1000 * s * d * .02 * Math.exp(-T * .03)); g.dust.visible = true; f.uA.value = .75 * Math.exp(-T * .09) + .2;
  g.flash.position.copy(p); const q = g.flash.material.uniforms; q.uS.value = Math.max(r * (6 + 4 * Math.min(1, T * 2) + (T > X.CORE ? 6 : 0)), 1000 * s * d * .5 * Math.exp(-T * .3)); const late = Math.max(0, T - X.CORE), end = Math.max(0, T - X.LAST); q.uA.value = 2.6 * Math.exp(-T * .8) + .16 * Math.exp(-T * .1) + (T > X.CORE ? 1.1 * Math.exp(-late * 1.1) : 0) + (T > X.LAST ? 2.2 * Math.exp(-end * .7) : 0); q.uR.value = 1; g.flash.visible = T < 72;
  g.rings.forEach((o, i) => { const k = 1 - Math.exp(-T * (.12 - i * .03)); o.visible = T < 40; if (!o.visible) return; o.position.copy(p); o.quaternion.setFromUnitVectors(t2.set(0, 0, 1), g.tilt[i]); o.scale.setScalar(Math.max(r, 1000 * s * d * .011) * (1 + (i ? 9 : 15) * k)); o.material.uniforms.uA.value = 1.6 * Math.exp(-T * .11) * sm(T, 0, .25); });
  const k = (1 + .8 * sm(T, 40, X.LAST - .6)) * (1 - sm(T, X.LAST - .6, X.LAST)); g.hole.visible = T < X.LAST;          /* it feeds on what falls back, swells, and goes in the last flash */ g.hole.position.copy(p); g.hole.scale.setScalar(Math.max(1e-3, r * (.55 + .06 * Math.sin(T * 3)) * k)); g.hole.material.uniforms.t.value = T; g.hole.material.uniforms.k.value = 1;
}
// ---------------------------------------------------------------- dead, and watching it from outside. death.js asks
DE.scene = {
  on: () => !!RIP.watch, step(dt) { const w = RIP.watch; w.t += dt; if (S.F.b !== w.b || S.F.rot) { S.F = { b: w.b, rot: false }; M.near.clear(); S.cut = true; } S.pos.copy(w.dir).multiplyScalar(w.b.R * (3.8 + 6.5 * (1 - Math.exp(-w.t * .3)))).applyAxisAngle(Y, w.t * .05); return `${w.b.name} is gone`; },
  view(q, at) { const w = RIP.watch; if (S.F.b !== w.b) return false; M.lookQ(t1.copy(S.pos).negate().normalize().clone(), Y.clone(), q); at.set(0, 0, 0); return true; }, end() { RIP.watch = null; }
};
// ---------------------------------------------------------------- on the roof of the ship. root: the ship's own model
export const riding = () => (S.mode === 'FLY' || S.mode === 'LANDED') && !S.stand && AR.AR.inv.some(i => AR.AR.by[i.idx]?.kind === 'ripper' && i.ammo > 0);
const REST = { t: 0, dt: 0, spin: .3, kick: 0, cyc: 0, charge: .12, full: 1, loaded: true, shots: 0, shots0: 3 };
export function roof(root, on) { let m = root.userData.rip; if (!on) { if (m) m.visible = false; return; } if (!m) { m = root.userData.rip = build('ripper'); m.scale.setScalar(3.3); m.position.set(0, .72, .6); for (const z of [.02, .3]) { const b = new THREE.Mesh(new THREE.TorusGeometry(.158, .012, 8, 40), new THREE.MeshStandardMaterial({ color: 0xffb020, roughness: .6 })); b.position.set(0, -.05, z); b.scale.set(.95, 1.2, 1.5); m.add(b); }          // two ratchet straps from the garage
   m.traverse(o => { if (o.isMesh) o.castShadow = true; }); root.add(m); } m.visible = true; REST.t = S.time; REST.dt = Math.min(.05, S.dt || .016); m.userData.model.move?.(m, REST); }
// ---------------------------------------------------------------- the server, or the browser's own memory when you play alone
export function remote(m) {
  if (m.t === 'rip') launch(m); else if (m.t === 'ripno') refused(m); else if (m.t === 'gone') { const q = RIP.shots.find(q => q.b.key === m.b); if (q) { RIP.last = q; if (q.t < q.T + X.SUCK) q.t = q.T + X.SUCK; } boom(m.b, { age: (m.age || 0) / 1000, left: m.left, by: m.by }); } else if (m.t === 'back') back(m.b);
  else if (m.t === 'gones') { const is = new Set(m.L.map(g => g.b)); for (const k of [...RIP.gone.keys()]) if (!is.has(k)) back(k, true); for (const g of m.L) boom(g.b, { age: Math.max(21, g.age / 1000), left: g.left, by: g.by }); }
}
const KEY = 'axle.gone'; function keepLocal() { try { localStorage.setItem(KEY, JSON.stringify([...RIP.gone].map(([k, g]) => [k, g.until]))); } catch { } }
export function update(dt) {
  if (!grp) return; for (const q of [...RIP.shots]) { q.t += dt; carry(q.b); const k = sm(q.t, q.T, q.T + X.SUCK); if (q.t > q.T && !q.b.gone) { q.b.crush = home(q.b, world.rel(q.b, S.F, M.camW, t1).length()) ? 0 : -k * (.07 + .025 * Math.sin(q.t * 60));          /* it swells and shakes, and then it goes */ if (!q.hit) { q.hit = 1; if (q.b.root === S.F.b.root) snd.play('rip_suck', 1.1); if (q.b.root === S.F.b.root) S.shake = Math.max(S.shake, S.F.b === q.b ? 6 : .6); } if (S.F.b === q.b && S.F.rot) S.shake = Math.max(S.shake, 2 + 5 * k); }
    if (q.t >= q.T + X.SUCK && !q.done) { q.done = 1; RIP.last = q; if (q.b.sky) burst(q.b); else if (!mp.on) boom(q.b.key, { by: 'You' }); } if (q.done && q.mine && !q.b.sky && !q.b.gone && !q.late && q.t > q.T + X.SUCK + 2.5) { q.late = 1; boom(q.b.key, { by: 'You', own: 1 }); }          // not a word from the server: it goes off all the same
    if (q.t > q.T + X.SUCK + 5) { RIP.shots.splice(RIP.shots.indexOf(q), 1); q.b.crush = 0; scrap(q); snd.loop('rip_fly', 0); continue; } draw(q, dt); }
  lamp.intensity = 0; pushed(dt); for (const g of [...RIP.sky]) { carry(g.b); if (g.t > 230) { RIP.sky.splice(RIP.sky.indexOf(g), 1); toss(g); } else pieces(g, dt); } for (const [k, g] of [...RIP.gone]) { if ((!mp.on || g.own) && Date.now() > g.until) { back(k); continue; } pieces(g, dt); }
  const T = S.target?.b; if (T?.gone && told !== T.key) { told = T.key; hud.toast(`${T.name} is not there`, `${RIP.gone.get(T.key)?.by || 'Somebody'} ripped it apart. It grows back in ${X.left(RIP.gone.get(T.key).until - Date.now())}.`, 'bad'); } else if (!T?.gone) told = '';
  if (M.ship?.root) roof(M.ship.root, riding()); if (RIP.flash > 0) RIP.flash = Math.max(0, RIP.flash - dt / wash * .8); ui.f.style.opacity = RIP.flash.toFixed(3); if (RIP.flash > 0) ui.f.style.background = `rgb(${washC})`;
  const vg = (RIP.charge ** 1.4 * .95).toFixed(2); if (ui.vg !== vg) dark.style.opacity = ui.vg = vg;          /* it drinks the light around you */
  const w = M.gun?.curSpecial, fly = RIP.charge > 0 ? null : RIP.shots.find(q => q.mine && !q.done && !q.b.sky), on = S.ui !== false && !S.dead && S.mode !== 'TITLE' && (!!fly || w?.kind === 'ripper' && (S.mode === 'WALK' || S.stand || S.mode === 'EVA' && S.view === 1)); ui.l.classList.toggle('off', !on); if (on) { const b = fly ? fly.b : RIP.target && bodies[RIP.target], t = fly ? fly.t < fly.T ? `ROCKET HITS IN ${Math.ceil(fly.T - fly.t)}` : 'IMPACT' : RIP.charge > 0 ? `${Math.round(RIP.charge * 100)}% · ${RIP.charge < .3 ? 'SPINNING UP, KEEP HOLDING' : RIP.charge < .6 ? 'KEEP HOLDING' : RIP.charge < .85 ? 'DO NOT LET GO' : 'OH NO'}` : RIP.cool > 0 ? 'COOLING DOWN' : !b ? 'HOLD, IT GOES WHERE YOU POINT' : 'HOLD TO BLOW IT UP', h = b ? b.name.toUpperCase() + (home(b, world.rel(b, S.F, M.camW, t1).length()) ? ' (YOU ARE ON IT)' : '') : 'OPEN SKY', k = h + t; if (ui.k !== k) { ui.k = k; ui.b.textContent = h; ui.s.textContent = t; }  ui.i.style.width = RIP.charge * 100 + '%'; }
}
export function init(h, w) {
  hud = h; world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); lamp = new THREE.PointLight(0xffa060, 0, 0, 0); grp.add(lamp); geo = { quad: new THREE.PlaneGeometry(2, 2), ring: new THREE.RingGeometry(.02, 1, 96, 1), rock: new THREE.IcosahedronGeometry(1, 2) }; AR.AR.onGet = got;
  const css = document.createElement('style'); css.textContent = `#ripf{position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0}#ripv{position:fixed;inset:0;pointer-events:none;z-index:2;opacity:0;background:radial-gradient(ellipse at center,transparent 22%,rgba(16,2,34,.72) 68%,rgba(4,0,12,.97) 100%)}#ripl{position:fixed;left:50%;top:58%;transform:translateX(-50%);z-index:3;pointer-events:none;text-align:center;font:700 12px/1.5 "JetBrains Mono",monospace;color:#e9d8ff;text-shadow:0 1px 5px #000,0 0 14px #000}#ripl b{display:block;font-size:20px;color:#fff}#ripl u{display:block;width:220px;height:6px;margin:6px auto 0;border-radius:3px;background:rgba(20,8,36,.75);overflow:hidden}#ripl i{display:block;height:100%;width:0;background:#c58bff}#ripl.no b{color:#8f86a0}`; document.head.append(css);
  const f = Object.assign(document.createElement('div'), { id: 'ripf' }), l = Object.assign(document.createElement('div'), { id: 'ripl', className: 'off' }); l.innerHTML = '<b></b><span></span><u><i></i></u>'; dark = Object.assign(document.createElement('div'), { id: 'ripv' }); document.body.append(dark, f, l); ui = { f, l, b: l.querySelector('b'), s: l.querySelector('span'), i: l.querySelector('i') };
  if (!mp.on) try { for (const [k, u] of JSON.parse(localStorage.getItem(KEY) || '[]')) if (X.canRip(k) && u > Date.now()) boom(k, { age: 999, left: u - Date.now(), by: 'You' }); } catch { }
}
// one of each for warm.js: the card learns them on the title screen
export const spare = () => { const g = new THREE.Group(); g.add(blackhole(1), sprite([1, 1, 1], 0), ribbon([1, 1, 1]).m, chunks(bodies.moon), shock(), dustball(), BL.make([.3, .28, .26]).grp, RR.rocket()); return g; };
export { detonateCore };
