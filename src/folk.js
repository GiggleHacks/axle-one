// folk.js - a hundred creatures and one secret village, all very rare. Down a burrow the drill now and then breaks into somebody's den, or, rarer still, into a village.
// A few wait on the surface in out of the way spots, and very now and then one floats past a spacewalk. Where they are comes from the place itself, so it is the same every time.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import * as DG from './dig.js'; import { gloom, part, painted, face, free } from './gloom.js'; import { tone, hiss, sfx } from './voice.js'; import { TABLE } from './folktable.js'; import { build, label } from './bodies.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ex = (dt, k) => 1 - Math.exp(-dt * k), R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qc = new THREE.Quaternion();
export const ALL = TABLE.length;
const KEY = 'axle.found'; export const seen = { n: {}, village: {} }; try { Object.assign(seen, JSON.parse(localStorage.getItem(KEY)) || {}); } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(seen)); } catch { } };
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const MOOD = { c: '#8dffb0', k: '#d8a8ff', s: '#ff6a5a' };
let grp, world, here = null, L = [], town = null, clock = 0, look = 0, evaT = 0;
export function init(w) { world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); }
export const spare = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), gloom(0xffffff, 0, .5)), label('a', 'b', 'c', '#fff')); return g; };          // for warm.js
export const count = () => Object.keys(seen.n).length;
export const journal = () => ({ count: count(), of: ALL, found: Object.entries(seen.n).map(([i, e]) => ({ ...TABLE[i], ...e })).sort((a, b) => b.t - a.t), villages: Object.values(seen.village).filter(v => v.seen) });
// ---------------------------------------------------------------- voices: every one has its own
const WAVE = { s: 'sine', t: 'triangle', q: 'square', w: 'sawtooth' };
export function say(C, v = 1, rate = 1) {
  if (v < .03) return; const [w, base, notes, len, ...more] = C.voice.split(' '), o = {}; for (const x of more) { if (x.startsWith('gap')) o.gap = +x.slice(3); else if (x[0] === 'g') o.g = +x.slice(1); else if (x[0] === 'z') o.z = +x.slice(1); else if (x[0] === 'v') o.v = x.slice(1).split('/').map(Number); }
  const N = notes.split(',').map(Number), l = +len, step = l + (o.gap || .012), amp = (w === 'q' || w === 'w' ? .11 : .2) * v;
  N.forEach((n, i) => {
    const f = +base * rate * 2 ** (n / 12), wait = i * step;
    if (w === 'z') hiss(f, { f2: f * (o.g || 1), len: l, v: .3 * v, wait, q: 4 }); else tone(f, { f2: f * (o.g || 1), type: WAVE[w], len: l * 1.3, v: amp, wait, vib: o.v, lp: C.mood === 'c' ? 5000 : 2200 });
    if (o.z) hiss(Math.min(6000, f * 3), { len: l, v: o.z * .2 * v, wait, q: .9 });
    if (C.mood === 'k' && w !== 'z') tone(f * 1.017, { f2: f * 1.017 * (o.g || 1), len: l * 1.6, v: amp * .5, wait: wait + .02 });
  });
  if (C.mood === 's') { tone(Math.max(30, +base * .5 * rate), { f2: Math.max(26, +base * .36 * rate), type: 'sawtooth', len: N.length * step + .35, v: .13 * v, a: .06, vib: [9, 6], lp: 340 }); }
}
// ---------------------------------------------------------------- one of them
// at: km where it stands (or hovers). K: scale. floor(p): how far from the middle of the world the ground under p is. where: for the journal
function spawn(C, at, o) {
  const B = build(C), root = new THREE.Group(), tag = null; root.add(B.g); grp.add(root);
  const c = { C, B, root, at: at.clone(), home: at.clone(), K: o.K || 1, floor: o.floor, roam: o.roam ?? 4, den: o.den, where: o.where, kind: o.kind, t: R() * 20, say: 1 + R() * 2, yaw: new V(), lift: 0, sink: o.sink || 0, s: 0, hop: 0, tag, lunge: 0, cool: 0, move: 0 };
  L.push(c); return c;
}
const drop = c => { free(c.root); if (c.tag) { c.tag.removeFromParent(); c.tag.userData.dispose(); } };
function clear() { L.forEach(drop); L = []; if (town) { for (const f of town.folk) f.g.removeFromParent(); if (town.tag) { town.tag.removeFromParent(); town.tag.userData.dispose(); } free(town.g); town = null; } }
// seen for the first time, or again: the name goes up, and into the book
function meet(c, where) {
  const e = seen.n[c.C.id], fresh = !e; if (fresh) { seen.n[c.C.id] = { at: where, t: Date.now() }; save(); }
  c.tag = label(c.C.name.toUpperCase(), c.C.line, `${fresh ? 'NEW DISCOVERY' : 'AN OLD FRIEND'}  ·  ${count()} OF ${ALL}`, MOOD[c.C.mood]); grp.add(c.tag); c.shown = 0;
  if (fresh) [0, 4, 7, 12].forEach((n, i) => tone(523 * 2 ** (n / 12), { type: 'triangle', len: .6, v: .12, wait: i * .09 })); say(c.C, 1);
}
// ---------------------------------------------------------------- how they carry on
function act(c, dt, W) {
  const C = c.C, K = c.K, up = t1.copy(c.at).normalize().clone(), head = W.head, to = head.clone().sub(c.at), dist = to.length() * 1000, d = dist / K, flat = to.clone().addScaledVector(up, -to.dot(up)), inView = t2.copy(c.at).addScaledVector(up, c.B.mid * K / 1000).sub(W.eye).normalize().dot(W.fwd) > .62; c.t += dt; c.cool -= dt;
  let y = 0, roll = 0, pitch = 0, turn = 3, face_ = null, frozen = false, sink = c.sink, step = 0, squash = 1;
  const t = c.t, A = C.act; if (flat.lengthSq() > 1e-12) face_ = flat.clone().normalize();
  if (A === 'hopper') y = d < 14 ? Math.abs(Math.sin(t * 4.6)) * .34 * (Math.sin(t * .7) > -.3) : 0;
  else if (A === 'shy') { sink = d < 4.5 && Math.sin(t * .9) < .55 ? .62 : c.sink; }
  else if (A === 'orbit') { const a = t * 1.3; t3.set(0, 1, 0).cross(up).normalize(); c.at.copy(c.home).addScaledVector(t3, Math.cos(a) * K * .8 / 1000).addScaledVector(t4.crossVectors(up, t3), Math.sin(a) * K * .8 / 1000); y = .2 + Math.sin(t * 3) * .12; }
  else if (A === 'dancer') { y = Math.abs(Math.sin(t * 6)) * .13; roll = Math.sin(t * 3) * .24; if (face_) face_.applyAxisAngle(up, Math.sin(t * 1.5) * .8); }
  else if (A === 'sleeper') { if (d > 3.5 && !c.hop) { roll = .42; squash = .82 + Math.sin(t * 1.6) * .05; turn = 0; if ((c.zz = (c.zz || 0) - dt) < 0 && d < 30) { c.zz = .7; M.emit(t3.copy(c.at).addScaledVector(up, (c.B.h + .2) * K / 1000), t4.copy(up).multiplyScalar(K * .0005), 1.3, .12 * K, [.7, .85, 1], .8); } } else if (!c.awake) { c.awake = 1; say(C, .9, 1.2); c.hop = 1; } }
  else if (A === 'singer') { y = Math.sin(t * 2) * .04; roll = Math.sin(t * 1.2) * .12; if (c.say < 0 && d < 25) for (let i = 0; i < 4; i++) M.emit(t3.copy(c.at).addScaledVector(up, c.B.h * K / 1000), t4.set(R() - .5, R() - .5, R() - .5).multiplyScalar(K * .001).addScaledVector(up, K * .0009), 1.4, .1 * K, [1, .9, .4], .9); }
  else if (A === 'waver') { if (d < 10) { roll = Math.sin(t * 7) * .09; c.wave = 1; } else c.wave = 0; }
  else if (A === 'floater') { y = Math.sin(t * 1.5) * .16; if (d > 8 && face_) face_.applyAxisAngle(up, t * .5); }
  else if (A === 'nibbler') pitch = d > 2.5 ? Math.max(0, Math.sin(t * 7)) * .32 : 0;
  else if (A === 'bow') pitch = d < 6 && t % 4 < 1 ? Math.sin((t % 4) * Math.PI) * .6 : 0;
  else if (A === 'curious') step = d > 2.2 && d < 16 ? .9 : 0;
  else if (A === 'follower') { step = d > 2.8 && d < 30 ? 1.7 : 0; y = step ? Math.abs(Math.sin(t * 8)) * .08 : 0; }
  else if (A === 'shiver') { roll = Math.sin(t * 47) * .04; }
  else if (A === 'spinner') { if (face_) face_.applyAxisAngle(up, t * (d < 6 ? 6 : .8)); turn = 20; }
  else if (A === 'stare') turn = 30;
  else if (A === 'popper') { const p = t % 7; sink = p > 5.6 && p < 6.4 ? 1.15 : c.sink; if (p >= 6.4 && !c.popped) { c.popped = 1; t3.set(R() - .5, R() - .5, R() - .5); t3.addScaledVector(up, -t3.dot(up)).normalize(); c.at.copy(c.home).addScaledVector(t3, K * (.4 + R()) * Math.min(1.6, c.roam) / 1000); say(C, loud(dist, K) * .6, 1.3); } if (p < 6) c.popped = 0; }
  else if (A === 'mimic') { face_ = t3.copy(S.man.h).addScaledVector(up, -S.man.h.dot(up)).normalize().clone(); pitch = -S.man.pitch * .5; y = S.man.air ? .25 : 0; turn = 8; }
  else if (A === 'angel') { frozen = inView; if (!frozen) step = d > 1.7 && d < 25 ? 3.2 : 0; turn = frozen ? 0 : 30; }
  else if (A === 'hider') sink = inView && d < 7 ? 1.02 : c.sink;
  else if (A === 'lunger') { if (d < 5.5 && c.cool < 0 && c.s < .5) { c.cool = 6; c.lunge = .9; say(C, loud(dist, K) * 1.4, 1.15); S.shake = Math.max(S.shake, 1.1); } if (c.lunge > 0) { c.lunge -= dt; const f = c.lunge > .6 ? 9 : -4.5; if (d > 1.3 || f < 0) step = f; pitch = c.lunge > .6 ? -.3 : 0; squash = c.lunge > .6 ? 1.18 : 1; } else y = Math.sin(t * 2.2) * .03; }
  // getting about, without leaving home
  if (step && face_) { c.at.addScaledVector(t3.copy(flat).normalize(), step * K * dt / 1000); const off = t4.copy(c.at).sub(c.home), far = c.roam * K / 1000; if (off.length() > far) c.at.copy(c.home).addScaledVector(off.setLength(far), 1); }
  if (c.floor && A !== 'orbit') c.at.setLength(c.floor(c.at));
  if (c.hop > 0) { c.hop = Math.max(0, c.hop - dt * 2.2); y += Math.sin(c.hop * Math.PI) * .6; }
  c.s += (sink - c.s) * ex(dt, 6); if (frozen) return { dist, d, up, inView };
  if (face_ && turn) c.yaw.lerp(face_, ex(dt, turn)).normalize(); if (c.yaw.lengthSq() < .5) c.yaw.set(up.y, up.z, up.x).addScaledVector(up, -c.yaw.dot(up)).normalize();
  // looking up at you, when you are above
  const lean = clamp(t3.copy(to).normalize().dot(up), 0, .9); const u2 = t4.copy(up).addScaledVector(c.yaw, -lean * .55).normalize();
  face(c.root, u2, c.yaw); c.B.g.position.set(0, y - c.s * c.B.h, 0); c.B.g.rotation.set(pitch, 0, roll); c.B.g.scale.set(1 / Math.sqrt(squash), squash * (1 + Math.sin(t * 2.4) * .018), 1 / Math.sqrt(squash));
  for (const [o, how, s] of c.B.A) {
    if (how === 'wing') o.rotation.z = s * Math.sin(t * (C.body === 'fish' ? 5 : 11)) * .45; else if (how === 'tent') { o.rotation.x = Math.sin(t * 2.2 + s) * .28; o.rotation.z = Math.cos(t * 1.7 + s * 2) * .22; } else if (how === 'curl') o.rotation.y = Math.sin(t * 1.8 + s) * .14;
    else if (how === 'arm') o.rotation.z = c.wave && s > 0 ? 2.3 + Math.sin(t * 9) * .4 : Math.sin(t * 2 + s) * .08 * s; else if (how === 'claw') o.rotation.z = s * Math.abs(Math.sin(t * 3 + s)) * .3; else if (how === 'tail') o.rotation.y = Math.sin(t * (A === 'follower' ? 9 : 3)) * .45;
    else if (how === 'seg') o.position.x = Math.sin(t * 4 - s) * .05; else if (how === 'spin') o.rotation.y = t * (s > 1 ? -2.4 : 1.8); else if (how === 'jaw') o.rotation.x = c.talk > 0 ? Math.abs(Math.sin(t * 16)) * .5 : 0; else if (how === 'ear') o.rotation.z = -s * (Math.max(0, Math.sin(t * 1.3 + s)) ** 8) * .35; else if (how === 'held') o.rotation.z = Math.sin(t * 1.9) * .09;
  }
  c.talk = (c.talk || 0) - dt; return { dist, d, up, inView };
}
const loud = (dist, K) => clamp(1.25 - dist / (26 * Math.max(1, K)), 0, 1);
const tagAt = (tag, p, up, eye, dist) => { const s = clamp(dist * .36, 1, 900); tag.scale.set(s, s * .275, 1); tag.position.copy(t3.copy(p).sub(eye).multiplyScalar(1000)).addScaledVector(up, s * .17); };
// ---------------------------------------------------------------- a village of small people
const NAMES = ['GLIMHOLLOW', 'UNDERMERE', 'PEBBLEWICK', 'DEEP NODDING', 'MOLE END', 'LOW CRUMBLING', 'WORMSLEY', 'NETHER PUDDLE', 'QUIET MARROW', 'BURROWBY'];
function village(at, Rm, name) {
  const g = new THREE.Group(), u = Rm / 20, up = at.clone().normalize(), folk = [], bits = []; grp.add(g); face(g, up, t1.set(up.y, up.z, up.x));
  const low = (x, z) => -Math.sqrt(Math.max(1, (Rm * .9) ** 2 - x * x - z * z));          // the floor is the bottom of the cave: rounded
  const stand = (o, x, z, lift = 0) => { const y = low(x, z); o.position.set(x, y + lift, z); const n = t2.set(-x, -y, -z).normalize().lerp(t3.set(0, 1, 0), .55).normalize(); o.quaternion.setFromUnitVectors(t3.set(0, 1, 0), n); return o; };
  const WALL = [0xd8c09a, 0xc8a0b8, 0xa8c0a0, 0xb8b0d8, 0xe0b080], ROOF = [0xc0503a, 0x4a7ab8, 0x6a9a48, 0x9050a0, 0xd89030];
  for (let i = 0; i < 9; i++) { const a = i * .698 + .2, q = Rm * (i % 2 ? .56 : .4), h = new THREE.Group(), s = u * (1 + (i % 3) * .18); part(h, 'cyl', gloom(WALL[i % 5], .16), [0, 1.1 * s, 0], [1.3 * s, 2.2 * s, 1.3 * s]); part(h, i % 3 ? 'dome' : 'cone', gloom(ROOF[(i * 3) % 5], .2), [0, (i % 3 ? 2.2 : 3) * s, 0], i % 3 ? [1.7 * s, 1.5 * s, 1.7 * s] : [1.8 * s, 1.7 * s, 1.8 * s]); part(h, 'box', gloom(0x4a2a18), [0, .6 * s, 1.27 * s], [.7 * s, 1.2 * s, .12 * s]); for (const x of [-.75, .75]) part(h, 'box', gloom(0xffd86a, 1.5), [x * s, 1.45 * s, 1.1 * s], [.4 * s, .4 * s, .12 * s]); part(h, 'cyl', gloom(0x5a4a40), [.6 * s, 3 * s, 0], [.18 * s, .9 * s, .18 * s]); stand(h, Math.cos(a) * q, Math.sin(a) * q); h.rotateY(Math.atan2(-Math.cos(a), -Math.sin(a))); g.add(h); }
  const fire = new THREE.Group(); for (let i = 0; i < 4; i++) part(fire, 'cyl', gloom(0x5a3418, .2), [0, .2 * u, 0], [.14 * u, 1.6 * u, .14 * u], [Math.PI / 2, i * .8, 0]); for (let i = 0; i < 3; i++) bits.push(part(fire, 'cone', gloom([0xff7a1a, 0xffc030, 0xff4010][i], 1.8), [(i - 1) * .24 * u, .9 * u, (i % 2) * .2 * u], [.34 * u, 1.3 * u, .34 * u])); part(fire, 'ball', gloom(0xffa030, .8, .16), [0, u, 0], 3 * u); stand(fire, 0, 0); g.add(fire);
  for (let i = 0; i < 7; i++) { const a = i * .898 + .6, p = new THREE.Group(); part(p, 'cyl', gloom(0x3a3430, .2), [0, 1.2 * u, 0], [.1 * u, 2.4 * u, .1 * u]); part(p, 'ball', gloom([0x7df3ff, 0xfff1a0, 0xffa0e0][i % 3], 2), [0, 2.6 * u, 0], .32 * u); part(p, 'ball', gloom([0x38c8ff, 0xffd860, 0xff60c0][i % 3], .7, .18), [0, 2.6 * u, 0], .9 * u); stand(p, Math.cos(a) * Rm * .24, Math.sin(a) * Rm * .24); g.add(p); }
  for (let i = 0; i < 26; i++) { const a = i * 2.4, q = Rm * (.2 + (i * .137) % .5), m = new THREE.Group(), s = u * (.3 + (i % 5) * .14); part(m, 'cyl', gloom(0xd8d2c0, .2), [0, s * .6, 0], [s * .2, s * 1.2, s * .2]); part(m, 'dome', gloom([0x38e8ff, 0xff4fc4, 0x7aff70][i % 3], .9), [0, s * 1.1, 0], [s * .8, s * .6, s * .8]); stand(m, Math.cos(a) * q, Math.sin(a) * q); g.add(m); }
  const sign = new THREE.Group(); part(sign, 'cyl', gloom(0x6b4a2a), [0, .9 * u, 0], [.12 * u, 1.8 * u, .12 * u]); const board = new THREE.Mesh(new THREE.PlaneGeometry(4.4 * u, 1.7 * u), painted(384, 148, x => { x.fillStyle = '#a9763f'; x.fillRect(0, 0, 384, 148); x.strokeStyle = '#5b3a1c'; x.lineWidth = 10; x.strokeRect(5, 5, 374, 138); x.fillStyle = '#2a1606'; x.textAlign = 'center'; x.font = '900 42px monospace'; x.fillText(name, 192, 66, 350); x.font = '700 24px monospace'; x.fillText('pop. 14 · no big boots', 192, 112, 350); })); board.position.set(0, 2.4 * u, .1 * u); board.frustumCulled = false; sign.add(board); stand(sign, 0, -Rm * .26); g.add(sign);
  const SKIN = [0xbfe8c8, 0xf0c8a0, 0xc8c0ff, 0xf8b8c8], COAT = [0xd04848, 0x3a78c0, 0x48a058, 0xd8a028, 0x8850b0];
  for (let i = 0; i < 14; i++) { const p = new THREE.Group(), s = u * (.85 + (i % 4) * .1), skin = gloom(SKIN[i % 4], .25), coat = gloom(COAT[i % 5], .22), inner = new THREE.Group(); p.add(inner); part(inner, 'cone', coat, [0, .55 * s, 0], [.42 * s, 1.1 * s, .42 * s]); part(inner, 'ball', skin, [0, 1.25 * s, 0], .34 * s); for (const q of [-1, 1]) { part(inner, 'ball', gloom(0x141018), [q * .12 * s, 1.3 * s, .3 * s], .06 * s); part(inner, 'ball', coat, [q * .34 * s, .8 * s, 0], [.1 * s, .26 * s, .1 * s]); part(inner, 'ball', skin, [q * .36 * s, 1.3 * s, 0], [.1 * s, .16 * s, .06 * s]); } part(inner, 'cone', gloom(COAT[(i + 2) % 5], .3), [0, 1.75 * s, 0], [.3 * s, .6 * s, .3 * s]); if (i % 4 === 0) part(inner, 'ball', gloom(0xfff1a0, 2), [.5 * s, .8 * s, .2 * s], .14 * s); g.add(p); folk.push({ g: p, inner, a: i * .449, q: Rm * (.14 + (i * .191) % .34), v: (i % 2 ? 1 : -1) * (.05 + (i % 3) * .025), s, hop: 0, t: i }); }
  town = { g, folk, bits, stand, at: at.clone(), R: Rm, u, name, tag: null, say: 1, t: 0, K: u };
}
function townStep(dt, W) {
  const T = town; T.t += dt; const eye = W.eye, up = t1.copy(T.at).normalize().clone(), dist = T.at.distanceTo(W.head) * 1000;
  T.g.position.copy(t2.copy(T.at).sub(eye)).multiplyScalar(1000);
  T.bits.forEach((b, i) => { const s = (.7 + .5 * Math.abs(Math.sin(T.t * (9 + i * 3) + i))) * T.u; b.scale.set(.34 * T.u, 1.3 * s, .34 * T.u); });
  const me = t3.copy(W.head).sub(T.at).multiplyScalar(1000).applyQuaternion(qc.copy(T.g.quaternion).invert()).clone();
  for (const f of T.folk) {
    f.t += dt; const x0 = Math.cos(f.a) * f.q, z0 = Math.sin(f.a) * f.q, near = Math.hypot(me.x - x0, me.z - z0) < 9 * T.u && Math.abs(me.y - (-T.R * .8)) < 14 * T.u; if (!near) f.a += f.v * dt * (Math.sin(f.t * .4) > -.4);
    const x = Math.cos(f.a) * f.q, z = Math.sin(f.a) * f.q; if (f.hop > 0) f.hop = Math.max(0, f.hop - dt * 2); T.stand(f.g, x, z, Math.sin(f.hop * Math.PI) * 1.6 * f.s); f.g.rotateY(near ? Math.atan2(me.x - x, me.z - z) : Math.atan2(-Math.sin(f.a) * f.v, Math.cos(f.a) * f.v));
    f.inner.position.y = near ? Math.abs(Math.sin(f.t * 7)) * .18 * f.s : Math.abs(Math.sin(f.t * 5)) * .07 * f.s; f.inner.rotation.z = near ? Math.sin(f.t * 8) * .16 : Math.sin(f.t * 5) * .06;
  }
  if ((T.say -= dt) < 0) { T.say = .6 + R() * 2.2; const v = clamp(1.3 - dist / (T.R * 2.2), 0, 1); if (v > .05) { const base = 480 + R() * 520; for (let i = 0, n = 2 + (R() * 5 | 0); i < n; i++) tone(base * 2 ** ((R() * 9 | 0) / 12), { f2: base * (1 + R() * .6), type: 'triangle', len: .08, v: .1 * v, wait: i * .085 }); } if (R() < .3) sfx.dink(); }
  if (!T.tag && dist < T.R * 1.6) { const key = S.F.b.key, v = seen.village[key] ||= {}, fresh = !v.seen; v.seen = 1; v.name = T.name; v.world = S.F.b.name; v.depth ||= Math.round(Math.max(0, DG.under(T.at))); save(); T.tag = label(T.name, 'The Lumen folk. They were not expecting you.', fresh ? 'SECRET VILLAGE FOUND' : 'WELCOME BACK', '#7df3ff'); grp.add(T.tag); if (fresh) sfx.fanfare(); }
  if (T.tag) { tagAt(T.tag, T.at, up, eye, clamp(dist, 3, T.R * 1.5)); T.tag.visible = dist < T.R * 2.5; }
}
// ---------------------------------------------------------------- where they are
const pickFor = (h, deep) => { const want = deep < 3 ? (h < .7 ? 'c' : h < .92 ? 'k' : 's') : deep < 7 ? (h < .35 ? 'c' : h < .75 ? 'k' : 's') : (h < .2 ? 'c' : h < .5 ? 'k' : 's'); return want; };
function choose(key, deep) { const mood = pickFor(hash(key + 'm'), deep); let P = TABLE.filter(c => c.mood === mood && !seen.n[c.id]); if (!P.length) P = TABLE.filter(c => c.mood === mood); return P[hash(key + 'c') * P.length | 0]; }
const placeName = m => { const b = S.F.b, n = b.key === 'moon' ? 'the Moon' : b.name; return m > 3 ? `${n}, ${m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km'} down` : n; };
const bowl = (mid, Rm) => { const up = mid.clone().normalize(), l = mid.length(); return p => { const d = t3.copy(p).addScaledVector(up, -p.dot(up)).sub(t4.copy(mid).addScaledVector(up, -mid.dot(up))).length() * 1000; return l - Math.sqrt(Math.max(.04, (Rm * .86) ** 2 - d * d)) / 1000; }; };
// break open a chamber ahead of the drill. tunnel: its radius in metres
function chamber(tip, f, under, want, tunnel) {
  const Rm = Math.min(under * .2, Math.max(want, tunnel * 1.25)); if (Rm < 2.5) return null; const mid = tip.clone().addScaledVector(f, (Rm * .72) / 1000); if (!DG.bore(mid, Rm / 1000)) return null;
  sfx.pop(); sfx.stinger(2); return { mid, Rm };
}
function den(C, tip, f, under, tunnel) {
  const K = clamp(tunnel / 1.7 * .6, 1, 14), ch = chamber(tip, f, under, 3.6 * K, tunnel); if (!ch) return false; const up = ch.mid.clone().normalize(), floor = bowl(ch.mid, ch.Rm);
  const side = t1.copy(f).addScaledVector(up, -f.dot(up)); if (side.lengthSq() < .04) side.set(up.y, up.z, up.x).addScaledVector(up, -side.dot(up)); side.normalize(); const at = ch.mid.clone().addScaledVector(side, ch.Rm * .2 / 1000); at.setLength(floor(at));
  const c = spawn(C, at, { K, floor, roam: ch.Rm * .45 / K, where: placeName(under), kind: 'den', den: ch }); c.yaw.copy(side).negate();
  // somebody lives here: a little light, and a few things of their own
  for (let i = 0; i < 5; i++) { const q = i * 1.26, o = new THREE.Group(), p = at.clone().addScaledVector(t2.set(up.y, up.z, up.x).addScaledVector(up, -t2.dot(up)).normalize().applyAxisAngle(up, q), ch.Rm * (.3 + i % 2 * .12) / 1000); p.setLength(floor(p)); part(o, 'cyl', gloom(0xd8d2c0, .2), [0, .16, 0], [.035, .32, .035]); part(o, 'dome', gloom(C.c[1], 1.1), [0, .3, 0], [.17, .13, .17]); face(o, up, side); o.scale.setScalar(K); grp.add(o); c.decor ||= []; c.decor.push({ o, p }); }
  return true;
}
function raise(tip, f, under, tunnel) {
  const ch = chamber(tip, f, under, 24, tunnel); if (!ch) return false; const b = S.F.b.key, v = seen.village[b] ||= {}; v.name ||= NAMES[hash(b + 'name') * NAMES.length | 0]; v.p = ch.mid.toArray(); v.R = ch.Rm; save(); village(ch.mid, ch.Rm, v.name); return true;
}
// the drill is here, this deep. True when it just broke into somewhere
let last = null, wait = 0;
export function dig(tip, r, f, under) {
  const b = S.F.b, was = last; last = { under, key: b.key }; if (!was || was.key !== b.key || under < 24 || S.time < wait) return false;
  const u = tip.clone().normalize(), sector = Math.round(Math.asin(u.y) * 11) + ',' + Math.round(Math.atan2(u.z, u.x) * 11), deep = Math.floor(Math.log2(under / 24)), crossed = d => (was.under - d) * (under - d) <= 0 && was.under !== under, tunnel = r * 1000;
  // the village: one to a world at most, under one patch of ground in four
  const v = seen.village[b.key], vd = 130 + hash(b.key + 'vd') * 700;
  if (!town && !v?.p && crossed(vd) && hash(b.key + sector + 'village') < .25) { if (raise(tip, f, under, tunnel)) { wait = S.time + 40; return true; } return false; }
  // a den: in a layer of its own (each twice as thick as the one over it), and most layers have none. The very first one anybody finds is easier
  const key = `${b.key}|${sector}|${deep}`, at = 24 * 2 ** deep * (1.15 + .7 * hash(key + 'd'));
  if (deep >= 0 && crossed(at) && hash(key) < (count() ? .12 : .55) && !L.some(c => c.kind === 'den')) { if (den(choose(key, deep), tip, f, under, tunnel)) { wait = S.time + 45; return true; } }
  return false;
}
// a shot, or the saw, went by: they cannot be hurt, but they notice
export function poke(eye, d) {
  for (const c of L) { const p = t1.copy(c.at).addScaledVector(t2.copy(c.at).normalize(), c.B.mid * c.K / 1000).sub(eye), along = p.dot(d); if (along < 0 || along > .2) continue; if (p.addScaledVector(d, -along).length() * 1000 < .8 * c.K && c.hop <= 0) { c.hop = 1; c.talk = .5; c.awake = 1; say(c.C, 1, 1.35); } }
  if (town) for (const f of town.folk) { const p = f.g.getWorldPosition(t1).applyQuaternion(qc.copy(grp.quaternion).invert()).multiplyScalar(.001).add(M.camF).sub(eye), along = p.dot(d); if (along > 0 && along < .2 && p.addScaledVector(d, -along).length() * 1000 < 1.4 * f.s && f.hop <= 0) { f.hop = 1; sfx.squeak(); } }
}
// on the surface: the world is ruled into squares 600 m across, and one in twelve has somebody somewhere in it
function surface(me) {
  const b = S.F.b, P = world.planets.get(b); if (!P || !M.solid(b) || b.type === 'star' || b.d?.gas || S.sea || L.some(c => c.kind === 'surface')) return;
  const u = me.clone().normalize(), Rm = b.R * 1000, lat = Math.asin(clamp(u.y, -1, 1)), lon = Math.atan2(u.z, u.x), i0 = Math.floor(lat * Rm / 600);
  for (let i = i0 - 1; i <= i0 + 1; i++) { const la = (i + .5) * 600 / Rm, w = Math.max(.05, Math.cos(la)) * Rm, j0 = Math.floor(lon * w / 600);
    for (let j = j0 - 1; j <= j0 + 1; j++) { const key = `${b.key}|${i},${j}`; if (hash(key) > 1 / 12) continue; const a = (i + .15 + .7 * hash(key + 'x')) * 600 / Rm, o = (j + .15 + .7 * hash(key + 'z')) * 600 / w, p = new V(Math.cos(a) * Math.cos(o), Math.sin(a), Math.cos(a) * Math.sin(o)); p.multiplyScalar(M.groundAt(p.clone().multiplyScalar(b.R)));
      if (p.distanceTo(me) > .07 || P.city?.sites.at(p) || M.near.sea && p.length() - b.R < .001) continue; const C = choose(key + 's', 1); spawn(C, p, { floor: q => M.groundAt(q), roam: 3, sink: .22, where: placeName(0), kind: 'surface' }); return; }
  }
}
// ---------------------------------------------------------------- every picture
const W = { head: new V(), eye: null, fwd: new V() };
export function update(dt) {
  if (!grp) return; clock += dt; const b = S.F.b, foot = S.mode === 'WALK' && !S.dead, eva = S.mode === 'EVA', key = foot && S.F.rot ? b.key : eva ? 'eva' : null;
  if (key !== here) { clear(); here = key; evaT = 0; last = null; } if (!key) return;
  const man = S.man; grp.quaternion.copy(S.F.rot ? b.q : qc.identity()); W.eye = M.camF; W.head.copy(man.pos); if (foot) W.head.addScaledVector(t1.copy(man.pos).normalize(), .0016); W.fwd.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) W.fwd.applyQuaternion(b.qInv);
  if (foot && (look -= dt) < 0) { look = .5; if (S.under < 4) surface(man.pos); const v = seen.village[b.key]; if (!town && v?.p) { const p = new V().fromArray(v.p); if (p.distanceTo(man.pos) * 1000 < v.R * 3.5 && !DG.rock(p)) village(p, v.R, v.name); } }
  if (eva && evaT >= 0 && (evaT += dt) > 9) { evaT = -1; if (R() < .05) { const p = man.pos.clone().addScaledVector(W.fwd, .012), C = TABLE.filter(c => ['floater', 'orbit', 'waver', 'follower', 'stare', 'spinner'].includes(c.act)); spawn(C[R() * C.length | 0], p, { roam: 12, where: 'open space', kind: 'eva' }); } }
  for (let i = L.length - 1; i >= 0; i--) {
    const c = L[i], gone = c.at.distanceTo(man.pos) * 1000 > (c.kind === 'surface' ? 120 : 60 + 50 * c.K);
    if (gone) { c.decor?.forEach(x => free(x.o)); drop(c); L.splice(i, 1); continue; }
    const I = act(c, dt, W), sunk = c.s > .8; c.root.position.copy(t2.copy(c.at).sub(W.eye)).multiplyScalar(1000); c.root.scale.setScalar(c.K);
    c.decor?.forEach(x => x.o.position.copy(t2.copy(x.p).sub(W.eye)).multiplyScalar(1000));
    if ((c.say -= dt) < 0) { c.say = 3.5 + R() * 6; if (I.d < 30 && !(c.C.act === 'angel' && I.inView)) { say(c.C, loud(I.dist, c.K) * (c.tag ? .8 : .5)); c.talk = .8; } }
    if (!c.tag && I.inView && !sunk && I.d < 9 && I.dist < 140 && (S.under < 2 || DG.sight(W.eye, t3.copy(c.at).addScaledVector(I.up, c.B.mid * c.K / 1000).sub(W.eye).normalize(), I.dist / 1000) > I.dist / 1000 * .8)) meet(c, c.where);
    if (c.tag) { c.shown += dt; tagAt(c.tag, t4.copy(c.at).addScaledVector(I.up, (c.B.h + .25) * c.K / 1000), I.up, W.eye, clamp(I.dist, 2.5, 30 * c.K)); c.tag.visible = I.d < 12 && !sunk; }
  }
  if (town) { if (town.at.distanceTo(man.pos) * 1000 > town.R * 5) clear(); else townStep(dt, W); }
}
// console: show me one (to see that they are there). what: a number 1 to 100, a name, or "village"
export function summon(what) {
  if (!(S.mode === 'WALK' || S.mode === 'EVA')) return 'Get out of the ship first.'; update(0);
  const f = new V(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) f.applyQuaternion(S.F.b.qInv); const up = S.man.pos.clone().normalize(), flat = f.clone().addScaledVector(up, -f.dot(up)).normalize();
  if (what === 'village') { const under = DG.under(S.man.pos); if (under < 40) return 'Burrow at least 40 m down first: villages are underground.'; if (town) return 'One is enough.'; return raise(S.man.pos.clone().addScaledVector(f, .002), f, Math.max(under, 130), 2) ? 'Something opens up ahead.' : 'Not in this ground.'; }
  const C = TABLE.find((c, i) => String(i + 1) === what || c.name.toLowerCase() === what) || TABLE[R() * ALL | 0];
  for (let i = L.length - 1; i >= 0; i--) { L[i].decor?.forEach(x => free(x.o)); drop(L[i]); L.splice(i, 1); }
  if (S.mode === 'WALK' && S.under > 24) { den(C, S.man.pos.clone().addScaledVector(f, .002).addScaledVector(up, .0012), f, S.under, 2); return `${C.name}, in a den ahead.`; }
  const p = S.man.pos.clone().addScaledVector(flat, .0042).addScaledVector(t3.crossVectors(flat, up), -.0014); if (S.mode === 'WALK') { p.setLength(M.groundAt(p)); spawn(C, p, { floor: q => M.groundAt(q), roam: 3, where: placeName(0), kind: 'surface' }); } else spawn(C, p, { roam: 12, where: 'open space', kind: 'eva' });
  return `${C.name} is in front of you.`;
}
