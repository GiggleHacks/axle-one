// arrest.js - caught in Bakersfield. They take hold of you, fire, cuff you, put you in the back of a patrol car and drive you to the police station on Truxtun Avenue, where they let you go. Not a death: you keep your ship and your place in the world
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import * as EA from './earth.js'; import * as SR from './streets.js'; import * as CA from './cars.js'; import * as WA from './wanted.js'; import * as H from './heat.js'; import { tx, mp } from './mp.js'; import { dirOf } from './ephem.js'; import { I } from './input.js'; import * as snd from './audio.js';
export const STATION = [35.3728, -119.0187];          // Bakersfield Police Department, 1601 Truxtun Avenue
export const AT = { again: 0 };          // no second arrest before this. What goes on lives in S.arrest
const T = { shoot: 1.6, cuff: 4, walk: 5.6, load: 8, drive: 8.6, arrive: 18, door: 19.2, free: 21.5 }, SHOTS = [1.9, 2.15, 2.4, 3, 3.25];
const V = THREE.Vector3, Q = THREE.Quaternion, Y = new V(0, 1, 0), qa = new Q(), t1 = new V(), t2 = new V(), up = new V(), cam = new V(), look = new V(), ex = (dt, k) => 1 - Math.exp(-dt * k);
const level = v => EA.level(v, up), right = h => new V().crossVectors(h, up).normalize(), ground = p => p.setLength(M.groundAt(p)), m3 = (p, h, f, r = null, side = 0, high = 0) => { const o = p.clone().addScaledVector(h, f / 1000); if (r) o.addScaledVector(r, side / 1000); return o.addScaledVector(up, high / 1000); };
let box = null;
function caption(text) { box ||= document.getElementById('cine'); if (!box) return; box.classList.toggle('off', text === null); const p = box.children[1]; if (text !== null && p.textContent !== text) p.textContent = text; }
function officer(p, car) { const o = WA.officer(p, car, false), L = WA.WA.cops, i = L.indexOf(o); if (i >= 0) L.splice(i, 1); o.brain = hold; o.goal = { p: p.clone(), face: S.man.pos, pose: 'idle' }; return o; }          // mine now, not the chase's
function hold(o, dt) {
  const g = o.goal; if (!S.arrest) { o.gone = 1; return; } const u = EA.upOf(o.p, t2).clone(), to = t1.copy(g.p).sub(o.p); to.addScaledVector(u, -to.dot(u)); const d = to.length() * 1000, st = Math.min(d, 3.6 * dt); if (d > .05) o.p.addScaledVector(to.normalize(), st / 1000); o.v = d > .4 ? 2 : 0; ground(o.p);
  const face = (d > .9 ? to : t1.copy(g.face).sub(o.p)).clone(); EA.level(face, u); o.h.lerp(face, ex(dt, 10)); EA.level(o.h, u); M.lookQ(o.h, u, o.q); o.pose = d > .4 ? 'walk' : g.pose; o.vm.copy(o.h).multiplyScalar(o.v); o.up = -.1;
}
export function start(by) {
  if (S.arrest || S.dead || S.mode !== 'WALK' || S.car) return false; const m = S.man; up.copy(m.pos).normalize(); const h = level(by.p.clone().sub(m.pos)); if (h.lengthSq() < .5) level(h.copy(m.h)); const r = right(h), from = m.pos.clone();
  const station = ground(dirOf(STATION[0], STATION[1], new V()).multiplyScalar(m.pos.length())), path = WA.route(from, station); let cp = path?.[0], ch = path?.[1] ? level(path[1].clone().sub(path[0])) : r.clone(); if (!cp || cp.distanceTo(from) > .016 || cp.distanceTo(from) < .003) cp = ground(m3(from, h, -1, r, 4.2)); else cp = cp.clone();
  WA.clearAll(); const car = CA.spawn(4, cp, ch, [.62, .63, .65], { cop: 1, keep: 1, siren: 1, on: 1, driver: 1, doors: 1, crew: 0, ghost: () => { } });
  const A = S.arrest = { t: 0, from, h, r, view: S.view, car, station, path: path && path.length > 1 ? path : null, hidden: false, shot: 0, flag: {}, cops: [], cut: -1, off: new V(), fixed: null, end: null, s: 0, len: null };
  A.cops = [officer(ground(m3(from, h, .3, r, -1.3)), car), officer(ground(m3(from, h, .3, r, 1.3)), car), officer(ground(m3(from, h, 4.6, r, .6)), car)];
  m.armed = false; m.v.set(0, 0, 0); m.vz = m.mv = 0; m.air = false; S.view = 3; S.cut = true; S.shake = 1; snd.play('cop_grab', .9); if (mp.on) tx({ t: 'held', s: 1 }); caption('“Police! Stop resisting!”'); M.pilot.hurt(); return true;
}
// once, when the time passes t
const at = (A, key, t) => A.t >= t && !A.flag[key] && (A.flag[key] = 1);
function along(P, s, out) { for (let i = 1; i < P.length; i++) { const l = P[i - 1].distanceTo(P[i]) * 1000; if (s <= l || i === P.length - 1) { out.lerpVectors(P[i - 1], P[i], l > 0 ? Math.min(1, s / l) : 1); return ground(out); } s -= l; } return out.copy(P[0]); }
const length = P => P.reduce((a, p, i) => i ? a + p.distanceTo(P[i - 1]) * 1000 : 0, 0);
function fade() { const f = document.getElementById('fade'); if (!f) return; f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 450); }
function drive(A, dt) {
  const c = A.car; if (!A.path) A.path = [c.p.clone(), m3(c.p, c.h, 90)]; A.len ??= length(A.path); const left = T.arrive - A.t;
  if (at(A, 'cut', T.drive + 4.6) && (A.len - A.s > 13 * left * 1.2 || A.path[A.path.length - 1].distanceTo(A.station) > .12)) {          // too far to watch all of it: the last stretch
    if (A.path[A.path.length - 1].distanceTo(A.station) > .12) { const n = level(t1.set(0, 1, 0).clone()); A.path = [ground(A.station.clone().addScaledVector(n, -.07)), A.station.clone()]; A.len = length(A.path); }
    A.s = Math.max(0, A.len - 9 * left); A.fixed = null; A.cut = -1; fade(); }
  const sp = THREE.MathUtils.clamp((A.len - A.s) / Math.max(.4, left), 0, 22) * Math.min(1, (A.t - T.drive) / 1.2); A.s = Math.min(A.len, A.s + sp * dt); along(A.path, A.s, c.p); const h = along(A.path, A.s + 4, t1).sub(c.p); level(h); if (h.lengthSq() > .5) c.h.lerp(h, ex(dt, 5)); level(c.h); c.v.copy(c.h).multiplyScalar(sp); c.steer = 0; if (sp > 1) EA.hum('arrest', 'siren', c.p, .5, 1, 75);
}
// called by walk() in main.js in place of the legs, every picture until they let go
export function held(dt) {
  const A = S.arrest, m = S.man; I.mx = I.my = 0; A.t += dt; up.copy(m.pos).normalize(); const { h, r, from, car } = A, [a, b, gun] = A.cops; let anim = 'idle', speed = 0, face = h; m.armed = false; m.v.set(0, 0, 0); m.vz = 0; m.air = false; m.jt = 0;
  const door = () => { const u = EA.upOf(car.p), side = new V().crossVectors(car.h, u).normalize(), s = side.dot(t1.copy(from).sub(car.p)) < 0 ? -1 : 1; return ground(car.p.clone().addScaledVector(side, s * 1.45 / 1000).addScaledVector(car.h, -.6 / 1000)); };
  if (A.t < T.shoot) { m.pos.copy(ground(m3(from, r, Math.sin(A.t * 23) * .07 * (1 - A.t / T.shoot)))); a.goal.p.copy(m3(m.pos, h, .05, r, -.55)); b.goal.p.copy(m3(m.pos, h, .05, r, .55)); a.goal.pose = b.goal.pose = 'aim'; gun.goal.p.copy(m3(from, h, 4, r, .5)); gun.goal.pose = 'aim'; }
  else if (A.t < T.cuff) { a.goal.p.copy(m3(from, h, -.4, r, -1.9)); b.goal.p.copy(m3(from, h, -.4, r, 1.9)); a.goal.pose = b.goal.pose = 'idle'; if (at(A, 'aim', T.shoot)) caption('“Get down! Get down!”'); while (A.shot < SHOTS.length && A.t >= SHOTS[A.shot]) { A.shot++; WA.shot(gun); M.pilot.hurt(); S.shake = Math.max(S.shake, .9); document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 170); } }
  else if (A.t < T.walk) { a.goal.p.copy(m3(from, h, -.6, r, -.35)); b.goal.p.copy(m3(from, h, -.6, r, .35)); a.goal.pose = b.goal.pose = 'aim'; gun.goal.pose = 'idle'; if (at(A, 'cuffs', T.cuff)) { snd.play('cuffs', .9); caption('“You are under arrest.”'); } }
  else if (A.t < T.load) { const d = door(), k = Math.min(1, (A.t - T.walk) / (T.load - T.walk - .2)); face = level(d.clone().sub(m.pos)); m.pos.copy(ground(from.clone().lerp(d, k))); if (k < 1) { anim = 'walk'; speed = from.distanceTo(d) * 1000 / (T.load - T.walk - .2); } a.goal.p.copy(m3(m.pos, face, -.65, right(face), -.4)); b.goal.p.copy(m3(m.pos, face, -.65, right(face), .4)); a.goal.pose = b.goal.pose = 'idle'; gun.goal.p.copy(m3(d, car.h, 1.6)); }
  else if (A.t < T.arrive) { if (at(A, 'in', T.load)) { snd.play('car_door', .9); A.hidden = true; for (const o of A.cops) o.gone = 1; if (mp.on) tx({ t: 'held', s: 2 }); caption(''); } if (A.t >= T.drive) { if (at(A, 'go', T.drive)) caption('Bakersfield Police Department, 1601 Truxtun Avenue'); drive(A, dt); } up.copy(car.p).normalize(); m.pos.copy(car.p).addScaledVector(up, .0002); face = car.h.clone(); anim = 'sit'; }
  else { if (at(A, 'out', T.arrive)) { car.v.set(0, 0, 0); car.siren = 0; snd.play('car_door', .9); A.hidden = false; up.copy(car.p).normalize(); const side = new V().crossVectors(car.h, up).normalize(); A.end = ground(car.p.clone().addScaledVector(side, 2.6 / 1000)); A.hf = side; if (mp.on) tx({ t: 'held', s: 0 }); S.cut = true; }
    up.copy(A.end).normalize(); m.pos.copy(A.end); face = level(A.hf.clone()); if (at(A, 'jail', T.door)) { snd.play('jail_door', .9); caption('Booked. Processed. Released.'); } if (A.t >= T.free) return free(); }
  level(m.h.copy(face)); M.lookQ(m.h, up, m.body).multiply(qa.setFromAxisAngle(Y, Math.PI)); m.face.copy(m.h); m.dir?.copy(m.h); m.pitch = 0; m.mv = speed; m.st = anim; M.pilot.update(dt, anim === 'sit' ? 'idle' : anim, { speed });
}
// the police and their car go away, whatever the reason
function clear() {
  const A = S.arrest; if (!A) return null; S.arrest = null; for (const o of A.cops) o.gone = 1; SR.drop(A.car); S.view = A.view; S.cut = true; AT.again = S.time + 25; caption(null); WA.WA.w = H.fresh(); WA.clearAll(); return A;
}
function free() { fade(); const A = clear(), m = S.man; if (!A) return; m.pos.copy(A.end); m.st = 'idle'; m.mv = 0; S.hp = 100; M.hud.toast('Released at the police station', 'The charges are dropped. This time.'); }
export function abort() { if (clear() && mp.on) tx({ t: 'held', s: 0 }); }
// the camera work: sets q and at (from the man), one shot after another
export function view(q, out) {
  const A = S.arrest; if (!A) return false; const m = S.man, me = m.pos, c = A.car, { h, r, from } = A; up.copy(me).normalize(); let shot, tight = false;
  if (A.t < T.shoot) { shot = 0; const a = -1.3 + A.t * .7; cam.copy(m3(me, h, Math.cos(a) * 3.2, r, Math.sin(a) * 3.2, 1.7)); look.copy(m3(me, h, 0, null, 0, 1.15)); }
  else if (A.t < T.cuff) { shot = 1; const g = A.cops[2].p, d = level(me.clone().sub(g)); cam.copy(m3(g, d, -1.7, right(d), .75, 1.8)); look.copy(m3(me, h, 0, null, 0, 1.1)); }
  else if (A.t < T.walk) { shot = 2; cam.copy(m3(me, h, -2.3, r, 1.2, 1.55)); look.copy(m3(me, h, .3, null, 0, 1.05)); }
  else if (A.t < T.drive) { shot = 3; if (A.cut !== 3) A.fixed = m3(from, h, -2, r, r.dot(t1.copy(c.p).sub(from)) > 0 ? -6 : 6, 2.4); cam.copy(A.fixed); look.copy(m3(me, h, 0, null, 0, .9)); }
  else if (A.t < T.arrive) { const k = A.t - T.drive; up.copy(c.p).normalize(); look.copy(m3(c.p, c.h, 0, null, 0, 1)); if (k < 3.4) { shot = 4; cam.copy(m3(c.p, c.h, -8, null, 0, 2.8)); tight = true; } else if (k < 6.4) { shot = 5; if (A.cut !== 5) A.fixed = m3(c.p, c.h, Math.max(6, c.v.length() * 1.6), right(c.h), 4.5, 1.4); cam.copy(A.fixed); } else { shot = 6; cam.copy(m3(c.p, c.h, -15, right(c.h), 5, 14)); tight = true; } }
  else { shot = 7; if (A.cut !== 7) A.fixed = m3(A.end || me, c.h, 5.5, A.hf || r, 5, 2.3); cam.copy(A.fixed); look.copy(m3(me, h, 0, null, 0, 1.1)); }
  cam.sub(look); if (A.cut !== shot) { A.off.copy(cam); S.cut = true; S.camK = 1; } else A.off.lerp(cam, tight ? .08 : .2); A.cut = shot; cam.copy(A.off).add(look);
  M.lookQ(t1.copy(look).sub(cam).normalize(), up, q); out.copy(cam).sub(me); return true;
}
