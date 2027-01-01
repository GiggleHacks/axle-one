// nuke.js v1.0 - the Black Hole Ripper's rocket, in your own hands: you ride behind it, the mouse steers it, SHIFT makes it faster and faster, and the faster it hits the bigger the bang. From KILLER on the whole world goes (ripper.js). The numbers: nukelaw.js
// While it flies, S.pos is the rocket and everything loads around it. You yourself stand where you fired, for everybody to see and to shoot at: where that was is kept here and comes back when it has gone off
import * as THREE from 'three'; import * as M from './main.js'; import { S, toW, low } from './main.js'; import { I, axis } from './input.js'; import * as snd from './audio.js'; import * as X from './nukelaw.js'; import { canRip } from './ripped.js'; import * as RR from './riprocket.js'; import * as RP from './ripper.js'; import * as IM from './impact.js'; import * as DG from './dig.js'; import * as BM from './boom.js'; import * as A from './arena.js'; import { bodies } from './ephem.js'; import { mp, tx } from './mp.js'; import { squash } from './world.js'; import * as F from './fmt.js';
let world; const V = THREE.Vector3, Q = THREE.Quaternion, t1 = new V(), t2 = new V(), t3 = new V(), up = new V(), d = new V(), qa = new Q(), qb = new Q(), ex = (dt, k) => 1 - Math.exp(-dt * k), sm = THREE.MathUtils.smoothstep, R = Math.random;
export const NK = { seen: new Map(), last: null }; let grp, hud, body, save = null, ui, camQ = new Q(), back = .016;
const pr = v => v.toArray().map(x => +x.toPrecision(13));
export function init(h, w) { hud = h; world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); }
export function launch(p, dir) {
  const m = S.man; save = { F: { ...S.F }, pos: S.pos.clone(), vel: S.vel.clone(), q: S.q.clone(), vis: S.vis.clone(), cq: S.camQ.clone(), mode: S.mode, view: S.view, stand: S.stand, zoom: S.zoom, ly: S.lookY, lp: S.lookP, h: m.h.clone(), man: m.pos.clone(), ap: S.ap, heading: S.heading.clone() };
  M.still(m); const n = S.nuke = { t: 0, v: X.START, phase: 'fly', fov: 66, sent: 0, lmb: true }; up.copy(p).normalize(); M.lookQ(dir.clone().normalize(), Math.abs(up.dot(dir)) > .97 ? m.h.clone() : up.clone(), S.q); S.pos.copy(p).addScaledVector(dir, .003); S.vel.copy(dir).multiplyScalar(n.v / 1000); S.mode = 'FLY'; S.view = 3; S.stand = false; S.ap = null; S.k = S.boost = S.warp = 0; camQ.copy(S.q); back = .004; S.cut = true;
  body ||= RR.rocket(); grp.add(body); snd.preload(['rip_fly', 'rip_boom', 'rip_warn', 'crash_nuke']); if (mp.on) tx({ t: 'nk', s: 1, ...where(n) }); show(true); hud.toast('YOU ARE STEERING IT', M.touch ? 'Drag to steer. Push the stick up to go faster. Tap FIRE to set it off.' : 'Mouse steers. Hold SHIFT to go faster and faster: the faster, the bigger the bang. Click sets it off.', 'good'); return true;
}
const where = n => ({ b: S.F.b.key, r: S.F.rot ? 1 : 0, p: pr(S.pos), d: t1.copy(S.vel).normalize().toArray().map(x => +x.toFixed(4)), v: Math.round(n.v) });
// in place of walking and flying, while it is out there
export function step(dt) {
  const n = S.nuke; if (!n) return false; n.t += dt; if (n.phase === 'boom') { I.mx = I.my = 0; M.measure(); if (n.t > n.T) home(); return true; }
  const a = axis(), k = X.turn(n.v), [mx, my] = M.mouseTurn(dt, .003), lim = 3.2 * dt, c = x => Math.max(-lim, Math.min(lim, x));
  qa.setFromEuler(new THREE.Euler(c(-my * k) , c((-mx - a.side * .022 * Math.min(2, dt * 60)) * k), 0, 'YXZ')); S.q.multiply(qa);
  up.copy(S.pos).normalize(); if (S.F.rot && S.navAlt < S.F.b.R) { d.set(0, 0, -1).applyQuaternion(S.q); if (Math.abs(d.dot(up)) < .93) { M.lookQ(d, up, qb); S.q.slerp(qb, ex(dt, 1.8 * (1 - Math.abs(d.dot(up))))); } } S.q.normalize();
  const push = a.boost || a.fwd > 0; n.push = push; n.v = X.faster(n.v, push, dt, Math.max(X.KILLER * 1.35, S.near * 1000 / 1.1)); d.set(0, 0, -1).applyQuaternion(S.q);
  // in small steps, so that it never flies through a wall
  const way = n.v * dt / 1000, N = Math.min(40, Math.max(1, Math.ceil(way * 1000 / 5))); let hit = ''; const armed = n.t > X.WARM;
  for (let i = 0; i < N && !hit; i++) { S.pos.addScaledVector(d, way / N); hit = touch(S.pos, n, armed); }
  S.vel.copy(d).multiplyScalar(n.v / 1000); S.vis.copy(S.q); M.measure(); if (!hit) { M.chooseFrame(); if (M.small(S.F.b)) M.setFrame(S.F.b.parent, false); M.measure(); if (S.nav && S.navAlt <= 0 && S.nav.type !== 'bh') hit = 'ground'; } d.set(0, 0, -1).applyQuaternion(S.q);
  const shot = I.lmb || I.hold.fire; if (!shot) n.lmb = false; else if (!n.lmb && armed) hit ||= 'air'; if (n.t > X.FUEL) hit ||= 'air';
  if ((n.sent -= dt) < 0) { n.sent = .09; if (mp.on) tx({ t: 'nk', ...where(n) }); } smoke(S.pos, d, n.v, dt); snd.loop('rip_fly', .75, .6 + Math.min(1.5, Math.log10(1 + n.v / 30) * .5), .1, 'sfx'); S.shake = Math.max(S.shake, Math.min(2.2, n.v / 6000)); if (hit) burst(hit); else show(true); return true;
}
function touch(p, n, armed) {
  if (!S.F.rot) return ''; if (S.F.b === S.nav && M.solid(S.nav) && S.navAlt < 30) { if (DG.near(p, .001) ? DG.rock(p) : p.length() < M.groundAt(p)) return 'ground'; if (armed && M.city()?.inside(p)) return 'wall'; } if (!armed) return '';
  for (const o of mp.others.values()) if (o.s && o.body === S.F.b && !!o.s[2] && !o.away) { const r = .007; if (o.man.distanceTo(p) < r && o.mode >= 2 || o.pos.distanceTo(p) < .009) return 'player'; }
  if (S.navAlt < .2) for (const o of M.mpx.drones()) if (!o.dead && (o.mid || o.p)?.distanceTo(p) < .004) return 'beast'; return '';
}
function burst(how) {
  const n = S.nuke, b = S.nav, on = S.F.rot && S.F.b === b, p = S.pos.clone(), size = X.sizeOf(n.v), kill = b && how === 'ground' && n.v >= X.KILLER && canRip(b.key) && !b.gone; n.phase = 'boom'; n.t = 0; n.T = kill ? 1.1 : 4.2 + size / 400; n.size = size; n.at = p; n.up = p.clone().normalize(); n.dir = d.clone(); S.vel.set(0, 0, 0); body.removeFromParent(); snd.loop('rip_fly', 0); show(false); S.cut = false;
  const ground = on && M.solid(b) && !kill && (p.length() - M.groundAt(p)) * 1000 < size * .5; if (mp.on) tx({ t: 'nkb', b: S.F.b.key, r: S.F.rot ? 1 : 0, p: pr(p), R: +size.toFixed(1), g: ground ? 1 : 0, v: Math.round(n.v) });
  if (kill) { n.rip = { b, from: world.rel(b, S.F, M.camW, new V()).negate().addScaledVector(toW(t1.copy(p).sub(M.camF), t2), 1).multiplyScalar(1.01) }; }
  bang(p, size, ground, on); if (ground) DG.crater(p, size, true); else if (on && M.solid(b) && !kill) DG.blast(p, d.clone(), 9, 3); S.shake = Math.max(S.shake, 4 + size / 90); RP.flash([1, .93, .8], .9, .7 + size / 900);
  A.pop(kill ? `${b.name.toUpperCase()} IS HISTORY` : `${Math.round(size * 2)} m OF NOTHING LEFT`, '#ffb35c'); if (!mp.on && !kill && S.F.b === save.F.b && save.man) { const q = X.pain(save.man.distanceTo(p) * 1000, size); if (q > 0 && !S.god) n.own = q; }
}
function bang(p, size, ground, on) { if (on && M.solid(S.F.b)) return IM.nuke(S.F.b, p, size, ground); BM.boom(p, size * 2.6, { up: p.clone().normalize() }); snd.play('crash_nuke', Math.min(1, 1.2 / (1 + p.distanceTo(M.camF) / 20))); }
// it is over: back in your own boots
export function home() {
  const n = S.nuke, s = save; if (!n) return; S.nuke = null; save = null; body?.removeFromParent(); show(false); snd.loop('rip_fly', 0); S.F = { ...s.F }; S.pos.copy(s.pos); S.vel.copy(s.vel); S.q.copy(s.q); S.vis.copy(s.vis); S.camQ.copy(s.cq); S.heading.copy(s.heading); S.mode = s.mode; S.view = s.view; S.stand = s.stand; S.zoom = s.zoom; S.lookY = s.ly; S.lookP = s.lp; S.man.h.copy(s.h); S.man.pos.copy(s.man); S.cut = true; I.mx = I.my = 0; M.near.clear(); M.measure(); if (S.mode !== 'FLY') { const q = S.pos; S.pos = S.man.pos; M.measure(); S.pos = q; }
  if (n.rip) RP.guided(n.rip.b, n.rip.from); if (n.own) { if (n.own > 99) A.got({ t: 'tag', id: mp.me?.id, by: mp.me?.id, w: 33, how: 'f', tags: mp.me?.tags || 0, pts: A.A.pts, ks: 0, got: 0 }); else A.ouch(Math.max(1, Math.round(S.hp - n.own))); }
}
function smoke(p, dir, v, dt) { const k = Math.min(3, 1 + v * dt / 6 | 0); for (let i = 0; i < k; i++) { t1.copy(p).addScaledVector(dir, -.0036 - i * v * dt / 1000 / k); M.emit(t1.clone(), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.0016).clone(), 1.4 + R() * 1.6, 1.2 + R() * 1.6, R() < .3 ? [1, .6, .25] : [.55, .55, .58], .55); } }
// ---------------------------------------------------------------- the camera
export function view(q, at) {
  const n = S.nuke; if (!n) return false; const dt = Math.min(.1, S.dt || .016);
  if (n.phase === 'boom') { const m = Math.max(.05, n.size / 1000), e = 1 - Math.exp(-n.t * .9); t3.copy(n.dir).addScaledVector(n.up, -n.dir.dot(n.up)); if (t3.lengthSq() < 1e-3) t3.set(0, 1, 0).cross(n.up); t3.normalize().applyAxisAngle(n.up, n.t * .07); at.copy(n.at).addScaledVector(t3, -m * (1.6 + 5.2 * e + n.t * .25)).addScaledVector(n.up, m * (1 + 2.6 * e + n.t * .2)); if (!n.from) { n.from = M.camF.clone(); n.fq = M.camF && qb.copy(camQ).clone(); } const w = sm(n.t, 0, .8); at.lerpVectors(n.from, at, w); M.lookQ(t1.copy(n.at).addScaledVector(n.up, m * .6).sub(at).normalize().clone(), n.up, q); q.slerp(n.fq, 1 - w); at.sub(S.pos); n.fov = 62; return true; }
  camQ.slerp(S.q, ex(dt, 9)); q.copy(camQ); const f = sm(Math.log10(Math.max(1, n.v / X.CRUISE)), 0, 2.4); back += (.0135 + .012 * f - back) * ex(dt, 2.4); at.set(0, back * .27, back).applyQuaternion(camQ); n.fov = 64 + 34 * f; return true;
}
// ---------------------------------------------------------------- everybody else's
export function got(m) {
  if (m.t === 'nkx') { const n = S.nuke; if (n) { hud.toast('It was switched off', 'The server said no.', 'bad'); home(); } return; }
  const o = mp.others.get(m.id), b = bodies[m.b]; if (!b) return; if (m.t === 'nkb') { drop(m.id); const p = new V(...m.p); if (S.F.b === b && S.F.rot === !!m.r) { if (!(S.dead > 0 && !S.nuke)) S.shake = Math.max(S.shake, 5 / (1 + p.distanceTo(M.camF) * 1000 / (m.R * 6))); bang(p, m.R, !!m.g, !!m.r); } return; }
  let k = NK.seen.get(m.id); if (!k) { k = { g: RR.rocket(), p: new V(...m.p), d: new V(), to: new V(), v: m.v }; grp.add(k.g); NK.seen.set(m.id, k); if (S.F.b === b) { snd.play('rip_warn', .8); hud.toast('NUKE IN THE AIR', `${o?.name || 'Somebody'} is steering it. Run, or shoot them: they cannot move while it flies.`, 'bad'); } }
  if (k.b !== b || k.rot !== !!m.r) { k.p.set(...m.p); k.b = b; k.rot = !!m.r; } k.to.set(...m.p); k.d.set(...m.d); k.v = m.v; k.at = S.time;
}
const drop = id => { const k = NK.seen.get(id); if (k) { RR.free(k.g); NK.seen.delete(id); } };

const put = (g, p, dir, len) => { toW(t1.copy(p).sub(M.camF), t2); const l = Math.max(1e-3, t2.length()) * 1000, s = l > 2e4 ? squash(l) / l : 1; RR.pose(g, t2.multiplyScalar(1000 * s), toW(dir, t3).normalize(), Math.max(len, l * .012) * s, S.time); };
export function update(dt) {
  const n = S.nuke; if (n && n.phase === 'fly') { if (body.parent !== grp) grp.add(body); put(body, S.pos, d.set(0, 0, -1).applyQuaternion(S.q), 6.4); }
  let near = 1e9; for (const [id, k] of NK.seen) { if (S.time - k.at > 3 || !mp.others.has(id)) { drop(id); continue; } const on = k.b === S.F.b && k.rot === S.F.rot; k.g.visible = on; if (!on) continue; k.to.addScaledVector(k.d, k.v * dt / 1000); k.p.addScaledVector(k.d, k.v * dt / 1000).lerp(k.to, ex(dt, 9)); put(k.g, k.p, k.d, 6.4); smoke(k.p, k.d, k.v, dt); near = Math.min(near, k.p.distanceTo(M.camF)); }
  if (!n) snd.loop('rip_fly', near < 6 ? Math.min(1, .9 / (1 + near * 3)) : 0, 1, .15, 'sfx');
}
function show(on) {
  if (!ui) { ui = document.createElement('div'); ui.id = 'nukeui'; ui.innerHTML = '<div class="nk-x"><i></i><i></i><i></i><i></i></div><div class="nk-b"><b></b><span></span><u><s></s></u><small></small></div>'; document.body.append(ui); } const n = S.nuke; ui.classList.toggle('on', !!on && !!n);  document.body.classList.toggle("nuking", !!n); if (!on || !n) return;
  const kill = n.v >= X.KILLER, set = (e, t) => { if (e.textContent !== t) e.textContent = t; }, kmh = n.v * 3.6; set(ui.querySelector('b'), kmh > 36e3 ? `${F.num(+(n.v / 1000).toPrecision(3))} km/s` : `${F.num(Math.round(kmh))} km/h`); set(ui.querySelector('span'), kill ? 'IT TAKES THE WHOLE PLANET' : `BLAST ${Math.round(X.killOf(X.sizeOf(n.v)) * 2)} m WIDE`); ui.querySelector('s').style.width = `${Math.max(0, Math.min(100, 100 * Math.log(n.v / X.CRUISE) / Math.log(X.KILLER / X.CRUISE))).toFixed(0)}%`; set(ui.querySelector('small'), `${M.touch ? 'STICK UP: FASTER · FIRE: SET IT OFF' : 'SHIFT: FASTER · CLICK: SET IT OFF'} · FUEL ${Math.max(0, Math.ceil(X.FUEL - n.t))} s`); ui.classList.toggle('kill', kill);
}
