// death.js - between dying and coming back: ten seconds counted down, first on the spot, then over the shoulder of somebody else who is playing. arena.js decides where you come back
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import { mp, sync } from './mp.js'; import * as snd from './audio.js';
export const WAIT = 10, LOOK = 2.5, SWAP = 4;          // seconds: the whole wait, your own end, how long with each pilot
export const DE = { on: false, t: 0, foot: false, city: false, who: 0 };
const V = THREE.Vector3, Q = THREE.Quaternion, p = new V(), up = new V(), f = new V(), e = new V(), n = new V(), cam = new V(), look = new V();
// DE.scene: something better to look at than the spot where I fell (ripper.js: my world, from outside, in pieces)
let save = null, tick = 0, sw = 0, skip = 0, fresh = true, box = null;
// called before anything changes: where I was, in what
export function begin(foot) {
  if (DE.on) restore(); const out = S.mode === 'WALK' || S.mode === 'EVA';
  DE.on = true; DE.t = 0; DE.foot = foot; DE.city = !!S.battle; DE.who = 0; sw = skip = 0; fresh = true; tick = -1;
  save = { mode: S.mode, F: { b: S.F.b, rot: S.F.rot }, pos: S.pos.clone(), view: S.view, at: (out ? S.man.pos : S.pos).clone() }; return save.at;
}
function place(F) { if (S.F.b === F.b && S.F.rot === F.rot) return false; S.F = { b: F.b, rot: F.rot }; M.near.clear(); S.cut = true; return true; }
function restore() { if (!save) return; place(save.F); S.pos.copy(save.pos); S.mode = save.mode; S.view = save.view; S.cut = true; DE.who = 0; }
function end() { DE.on = false; save = null; DE.scene?.end(); box?.classList.add('off'); }
// the ten seconds are over: everything back as it was, and say how I died
export function finish() { const r = { foot: DE.foot, city: DE.city }; if (DE.on) { restore(); end(); } return r; }
const others = () => [...mp.others.values()].filter(o => o.s && o.body && !o.away && !(o.dead > performance.now())).sort((a, b) => a.id - b.id);
function show(num, name, more) {
  box ||= document.getElementById('respawn'); if (!box) return; box.classList.remove('off'); const [b, , s] = box.children; if (b.textContent !== num) b.textContent = num; const t = name ? `Watching ${name}${more ? ' · click for the next' : ''}` : ''; if (s.textContent !== t) s.textContent = t;
}
export function step(dt) {
  if (!DE.on) return; DE.t += dt; const left = Math.max(0, Math.ceil(S.dead)); if (left !== tick) { tick = left; if (left) snd.play('countdown_tick', .5); }
  if (DE.scene?.on()) { const s = DE.scene.step(dt); show(String(left), ''); if (box && box.children[2].textContent !== s) box.children[2].textContent = s; return; }
  const L = DE.t < LOOK ? [] : others(); let o = L.find(x => x.id === DE.who); sw += dt;
  if (o && sw > SWAP && L.length > 1) { o = L[(L.indexOf(o) + 1) % L.length]; sw = 0; fresh = true; } else if (!o && L.length) { o = L.reduce((a, b) => b.d < a.d ? b : a); sw = 0; fresh = true; } else if (!o && DE.who) { place(save.F); S.pos.copy(DE.foot ? save.at : save.pos); }
  DE.who = o?.id || 0; show(String(left), o?.name, L.length > 1); if (!o) return; sync(o);          // where they are in this very frame: one frame old it would tremble

  if (place({ b: o.body, rot: !!o.s[2] })) { skip = 2; fresh = true; } if (skip) p.fromArray(o.s, o.mode >= 2 ? 15 : 4); else p.copy(o.mode >= 2 ? o.man : o.pos);          // their ground has to be under me before their smoothed place means anything
  if (skip) skip--; S.pos.copy(p).addScaledVector(up.copy(p).normalize(), .0015);          // the world loads around where I look
}
// the camera: false while the ordinary one (or the crash camera) will do. at is measured from the ship
// What moves quickly is never followed directly: their heading, the distance to a wall and the way over to somebody else all glide, by the clock and not by the frame
const h = new V(), was = new V(), wasL = new V(); let pull = 1, glide = 1, seenF = null, last = 0;
const ease = (dt, sec) => 1 - Math.exp(-dt / sec);
export const behind = (o, out) => { const foot = o.mode >= 2; if (foot) out.set(0, 0, 1).applyQuaternion(o.mq); else out.set(0, 0, -1).applyQuaternion(o.q); return out; };
// one vector turned towards another over the ground, never through the middle
export function veer(a, b, up, k) { a.addScaledVector(up, -a.dot(up)); b.addScaledVector(up, -b.dot(up)); if (b.lengthSq() < 1e-6) return a.lengthSq() < 1e-9 ? a.set(1, 0, 0).addScaledVector(up, -up.x).normalize() : a.normalize(); b.normalize(); if (a.lengthSq() < 1e-6) return a.copy(b); a.normalize(); const w = Math.acos(Math.max(-1, Math.min(1, a.dot(b)))); if (w < 1e-4) return a.copy(b); const s = Math.sign(e.crossVectors(a, b).dot(up)) || 1; return a.applyAxisAngle(up, s * w * k).normalize(); }
export function view(q, at) {
  if (!DE.on) return false; if (!(S.dead > 0)) { end(); return false; }          // something else took me away: the map
  if (DE.scene?.on()) return DE.scene.view(q, at); const dt = Math.min(.1, S.dt || .016);
  const o = DE.who && !skip && mp.others.get(DE.who); let back, high, aim;
  if (o && o.body === S.F.b && !!o.s[2] === S.F.rot) {
    const foot = o.mode >= 2, big = o.s[22] >= 8; p.copy(foot ? o.man : o.pos); up.copy(p).normalize(); behind(o, f); [back, high, aim] = big ? [.017, .0075, .003] : foot ? [.0054, .0024, .0013] : [.024, .008, .001];
    if (fresh || last !== DE.who) { if (last !== DE.who && seenF === S.F.b && was.distanceTo(p) < .25 && last) glide = 0; else { glide = 1; pull = 1; } h.copy(f); veer(h, f, up, 1); } else veer(h, f, up, ease(dt, foot ? .55 : .4)); last = DE.who;
    cam.copy(p).addScaledVector(h, -back).addScaledVector(up, high);
  } else if (DE.foot && save.F.b === S.F.b) {          // alone: once round the place where it happened
    p.copy(save.at); up.copy(p).normalize(); e.set(0, 1, 0).cross(up).normalize(); n.crossVectors(up, e); const a = DE.t * .35; aim = .0006; cam.copy(p).addScaledVector(e, Math.cos(a) * .009).addScaledVector(n, Math.sin(a) * .009).addScaledVector(up, .0055); last = 0;
  } else return false;
  fresh = false; look.copy(p).addScaledVector(up, aim); let k = 1; const c = M.city?.(); if (c) for (let i = 1; i <= 8; i++) if (c.inside(e.copy(look).lerp(cam, i / 8))) { k = Math.max(.15, (i - 1) / 8); break; }
  pull += (k - pull) * ease(dt, k < pull ? .09 : .7); cam.sub(look).multiplyScalar(pull).add(look);
  if (glide < 1) { glide = Math.min(1, glide + dt / 1.1); const w = glide * glide * (3 - 2 * glide); cam.lerpVectors(was, cam, w); look.lerpVectors(wasL, look, w); if (glide >= 1) { was.copy(cam); wasL.copy(look); } } else { was.copy(cam); wasL.copy(look); } seenF = S.F.b;
  M.lookQ(n.copy(look).sub(cam).normalize(), up, q); at.copy(cam).sub(S.pos); return true;
}
const next = () => { if (DE.on && DE.t > LOOK) sw = SWAP + 1; };
if (typeof addEventListener === 'function') { addEventListener('pointerdown', next); addEventListener('keydown', k => { if (!k.repeat && (k.code === 'Space' || k.code === 'ArrowRight' || k.code === 'ArrowLeft')) next(); }); }
