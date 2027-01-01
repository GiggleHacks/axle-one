// follow.js v1.0 - FOLLOW on a player: you are beside them, really close, and stay there until you touch the controls. Somebody in a ship: your ship right behind theirs. Somebody on foot or in a vehicle: you on foot at their shoulder
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import { mp, sync } from './mp.js'; import * as A from './arena.js'; import { behind, veer } from './death.js'; import { axis, I } from './input.js'; import * as snd from './audio.js';
const V = THREE.Vector3, up = new V(), f = new V(), h = new V(), to = new V(), t = new V(), SHIP = [.015, .0045], FOOT = [.0026, .0011], RIDE = [.009, .004];          // km behind, km to the side or above
export const FO = { id: 0, t: undefined };
const who = () => { const o = FO.id && mp.others.get(FO.id); return o && o.s && o.body && !o.away && !(o.dead > performance.now()) ? o : null; };
// where I belong, in the axes of the frame. Returns whether that is on foot
function spot(o, out, k) { const foot = o.mode === 2, p = o.mode >= 2 ? o.man : o.pos, D = foot ? o.s[22] >= 8 ? RIDE : FOOT : SHIP; up.copy(p).normalize(); veer(h, behind(o, f), up, k); out.copy(p).addScaledVector(h, -D[0]); if (foot) { out.addScaledVector(t.crossVectors(h, up), D[1]).setLength(Math.max(p.length() - .0002, Math.abs(p.length() - M.groundAt(p)) < .003 ? M.groundAt(out) : 0)); } else out.addScaledVector(up, D[1]); return foot; }
export function start(id) {
  FO.id = id; FO.t = undefined; const o = who(); if (!o || S.dead || S.arrest || S.racing) { FO.id = 0; M.hud.toast('Nobody to follow', o ? 'Not right now.' : 'They are away at the moment.'); return false; }
  const fade = document.getElementById('fade'); fade.style.opacity = 1; setTimeout(() => { fade.style.opacity = 0; const o = who(); if (!o || S.dead) return void (FO.id = 0); arrive(o); snd.play('arrive', .7); M.hud.toast(`Following ${o.name}`, M.touch ? 'Move the stick to let go.' : 'You stay right beside them. Press a movement key to let go.'); }, 380); return true;
}
function arrive(o) {
  S.rv && M.mpx.rvLeave?.(1); S.car = null; sync(o); h.set(0, 0, 0); const foot = spot(o, to, 1), p = (o.mode >= 2 ? o.man : o.pos).clone(), at = to.clone(), rot = !!o.s[2], far = at.clone(); if (foot) { far.addScaledVector(h, -.03).setLength(Math.max(at.length(), 0) + .05); }
  A.jump(o.body, rot, far, p); FO.t = 0; FO.foot = foot; if (!foot) return; const m = S.man; M.still(m); m.pos.copy(at); m.h.copy(h); m.face.copy(h); m.dir.copy(h); m.pitch = -.05; S.mode = 'WALK'; S.view = 3; m.dist = 2.4; S.shipView = 3; S.cut = true; M.callShip();
}
// in place of flying or walking (app.js). true: I am being carried along
export function step(dt) {
  if (!FO.id) return false; if (FO.t === undefined) return false; const o = who(), a = axis(); if (S.mode !== 'FLY' && S.mode !== 'WALK') return false; FO.t += dt;
  if (!o || S.dead || FO.t > .6 && (a.fwd || a.side || a.up || a.boost) || S.ap || S.land || S.rv || S.car) { if (o && !S.dead) M.hud.toast('You have the controls', `${o.name} is right here.`); stop(); return false; }
  sync(o); const foot = o.mode === 2; if (o.body !== S.F.b || !!o.s[2] !== S.F.rot || foot !== (S.mode === 'WALK')) { arrive(o); sync(o); }
  spot(o, to, 1 - Math.exp(-dt / .5)); const [mx, my] = M.mouseTurn(dt, .0022), m = S.man;
  if (foot) { const v = t.copy(to).sub(m.pos).divideScalar(Math.max(dt, .004)).length() * 1000; m.pos.copy(to); S.navPos = m.pos; M.measure2(m.pos); M.recall(dt); m.h.applyAxisAngle(up, -mx); m.h.addScaledVector(up, -m.h.dot(up)).normalize(); m.pitch = Math.max(-1.3, Math.min(1.3, m.pitch - my)); if (Math.abs(mx) + Math.abs(my) < 1e-4) m.h.lerp(h, 1 - Math.exp(-dt * .8)).normalize(); M.still(m); m.face.copy(h); m.dir.copy(h); m.armed = false; const st = v > .6 ? 'run' : 'idle'; m.st = st; m.sp = Math.min(17, v); M.pilot.update(dt, st, { speed: m.sp }); M.lookQ(h, up, m.body).multiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 1, 0), Math.PI)); S.speed = v / 1000; }
  else { S.vel.set(0, 0, 0); S.k = S.boost = S.warp = 0; S.pos.copy(to); M.measure(); M.lookQ(t.copy(o.pos).addScaledVector(up, .002).sub(S.pos).normalize().clone(), up, S.q); S.vis.copy(S.q); S.lookY -= mx; S.lookP = Math.max(-1.2, Math.min(1.2, S.lookP - my)); S.speed = 0; S.camQ.copy(S.q); }
  return true;
}
export function stop() { FO.id = 0; FO.t = undefined; }
