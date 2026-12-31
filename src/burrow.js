// burrow.js v1.0 - burrowing with the digging gun. Hold it against the ground and you go where you look, as deep as you like and out the other side of the world.
// Here: the drill, the trail back, the map of it, the jetpack out and the dark. What lives down there is in deep.js, the holes themselves are dig.js's.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import * as DG from './dig.js'; import * as WD from './deep.js'; import * as FK from './folk.js'; import { axis } from './input.js'; import * as DB from './debris.js'; import { label } from './cmd.js'; import { paceAt, sizeAt } from './law.js'; import * as FL from './flow.js'; import * as JT from './jet.js'; import * as DH from './drillhook.js'; import * as AR from './arsenal.js'; import { mp } from './mp.js'; import * as snd from './audio.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, ex = (dt, k) => 1 - Math.exp(-dt * k), R = Math.random;
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V();
export const SAW = 5, SNAP = 1.1;                             // the gun that burrows. SNAP: look steeper than this and the drill goes dead straight, so "down" really goes to the middle of the world
const STEP = .95, MID = .0009, BEST = 'axle.burrow';                       // km: from your feet to your middle
// How fast it goes. The middle of a world is 30 to 40 minutes away for somebody who plays well, or a little less with a friend: that is what the numbers in law.js are for. The deeper the faster, or Earth would take a month
const rest = under => { const b = S.F.b, r = FL.reach(b); return r ? Math.abs(b.R * 1000 - under) - r : Infinity; };          // metres from there to the hollow at the middle
export const pace = under => paceAt(S.F.b?.R || 1737, under, rest(under));           // m/s: the drill by itself, nothing helping it
export const size = under => sizeAt(S.F.b?.R || 1737, under, rest(under));           // km: how wide the tunnel is, under: metres down
export const B = { pause: 0, drill: null, rope: null, trail: [], top: null, last: null, body: null, depth: 0, deepest: 0, best: 0, passed: false, view: 0, zone: 0, note: null, done: null };
// ---------------------------------------------------------------- depth, and what it is called down there
export const ZONES = [        // from this many metres down: name, colour of the dark, colour of the bands of light, the screen's edge
  [0, 'TOPSOIL', [.006, .0035, .0018], [1, .6, .25], '24,12,4'],
  [15, 'BEDROCK', [.0025, .003, .006], [.5, .7, 1], '6,8,16'],
  [80, 'CRYSTAL CAVES', [.002, .007, .013], [.15, .9, 1], '2,14,26'],
  [400, 'WORM COUNTRY', [.011, .002, .008], [1, .25, .7], '24,3,18'],
  [3000, 'THE DEEP DARK', [.0006, .0003, .0015], [.55, .3, 1], '4,0,10'],
  [30000, 'THE MANTLE', [.03, .007, .001], [1, .35, .04], '40,9,0'],
  [0, 'THE CORE', [.04, .024, .007], [1, .8, .3], '48,28,4'],
];
export const zoneOf = (under, toCore, radius) => under > 200 && toCore < radius * .15 ? 6 : ZONES.reduce((z, x, i) => i < 6 && under >= x[0] ? i : z, 0);
// ---------------------------------------------------------------- the drill
const live = () => S.mode === 'WALK' && !S.dead && !S.hop && !S.sea && S.F.rot;
export const bertha = () => M.gun.sp >= 0 && M.gun.curSpecial?.kind === 'drill' && M.gun.curSlot.ammo > 0;          // the big drill, a relic
const sawing = () => live() && S.man.armed && S.gun && M.gun.on && (M.gun.sp >= 0 ? bertha() : M.gun.w === SAW && M.gun.want === SAW) && M.gun.trig();
const aim = (m, up, o) => { const p = m.pitch; return Math.abs(p) > SNAP ? o.copy(up).multiplyScalar(Math.sign(p)) : o.copy(m.h).multiplyScalar(Math.cos(p)).addScaledVector(up, Math.sin(p)); };
export function note(text, t = 2.6) { B.note = { text, t }; }
function firstPerson() { if (!B.view) B.view = S.view; if (S.view !== 1) { S.view = 1; S.cut = true; } }
function ownView() { if (B.view && B.view !== S.view && !S.dead) { S.view = B.view; S.cut = true; } B.view = 0; }
// the saw bit into the ground at h, looking along d. True when this is the drill's business, so no small hole is to be cut
export function bite(h, d) {
  if (!live() || S.noclip || B.rope) return false; if (B.drill) return true;
  if (!DG.rock(t1.copy(h).addScaledVector(d, .0003))) return false;          // a wall of a building, not the ground
  const m = S.man, up = m.pos.clone().normalize(), tip = h.clone().addScaledVector(d, .0004); if (!DG.bore(tip, size(0))) return false;
  B.drill = { p: m.pos.clone().addScaledVector(up, MID), tip, aim: h.clone().addScaledVector(d, .0012), dir: d.clone(), t: 0, rev: 0, fx: 0, speed: 0 };
  if (!B.trail.length) B.top = m.pos.clone(); firstPerson(); WD.sfx.bite(); S.shake = Math.max(S.shake, .9); return true;
}
// every picture from walk(), in place of walking. True while the drill or the rope has you
export function drive(m, dt, core) {
  if (B.rope) { pull(m, dt); return true; }
  const D = B.drill; if (!D) return false; if (!sawing()) { stop(m); return false; }
  const up = m.pos.clone().normalize(), from = m.pos.clone(), under = Math.max(0, DG.under(m.pos)); D.t += dt; D.rev = Math.min(1, D.rev + dt / 1.1);
  aim(m, up, D.dir); FL.steer(D.dir, m, up, dt); const frac = FL.depthFrac(under), T = WD.tierFor(frac), U = WD.upStats(), go = D.t < .25 ? t2.copy(D.aim).sub(D.p).normalize() : t2.copy(D.dir), r = size(under) * (bertha() ? 1.45 : 1) * T.width * U.widthMul;
  if (B.pause > 0) { B.pause -= dt; D.rev = .2; }          // broke into somewhere: the drill idles while you look
  D.speed = B.pause > 0 ? 0 : pace(under) * (.35 + .65 * D.rev) * FL.speed(dt, under); D.p.addScaledVector(go, D.speed * dt / 1000);
  const want = t4.copy(D.p).addScaledVector(go, r * .5);
  for (let n = 0; n < 12 && !(B.pause > 0) && D.tip.distanceTo(want) > r * STEP; n++) { D.tip.add(t3.copy(want).sub(D.tip).setLength(r * STEP)); if (!DG.bore(D.tip, r)) { clank(m, D.dir); return true; } WD.bored(D.tip, r, go, under); FL.bored(D.tip, r, go, under); if (FK.dig(D.tip, r, go, under)) { B.pause = 2.8; note('YOU BROKE INTO SOMETHING', 3.5); } }
  m.pos.copy(D.p).addScaledVector(t1.copy(D.p).normalize(), -MID); m.v.set(0, 0, 0); m.vz = 0; m.air = true; m.jh = false;
  const hollow = FL.reach(S.F.b); if (hollow && m.pos.length() * 1000 < hollow - 4 && D.dir.dot(up) < 0) {
    stop(m); const pb = FL.recordCoreBreach(S.F.b);
    if (AR.AR.ready) AR.spawnRewardFountain(m.pos, 8, true);
    note(pb.isPb ? `CORE BREACHED! NEW PB ${FL.fmtTime(pb.time)} (+150◆)` : `CORE BREACHED! ${FL.fmtTime(pb.time)} (+150◆)`, 7);
    WD.sfx.fanfare(); S.shake = Math.max(S.shake, 2.8); JT.remember(S.F.b.key, m.pos, under); return true;
  }          // through the roof of the hollow at the middle: the drill has done its work
  if (from.dot(m.pos) < 0) core(m, from);                                    // past the middle: down becomes up, and you carry straight on
  else if (D.t > .6 && D.dir.dot(up) > .1 && DG.under(m.pos) < -1.2) emerge(m, D.dir);
  return true;
}
function stop(m) { B.drill = null; B.pause = 0; m.air = true; m.vz = 0; m.v.set(0, 0, 0); }
function clank(m, d) { const p = m.pos.clone().addScaledVector(d, .0016); stop(m); M.gun.S.spark(p, d.clone().multiplyScalar(-6), 24, 6); WD.sfx.thud(); S.shake = Math.max(S.shake, 1.6); note('TOO HARD TO DRILL'); }
function dirt(at, up, speed = 14, n = 30) { DB.burst(at.clone(), null, { n, size: .16, speed, mix: [6], glow: 0, tint: M.near.al || [.35, .28, .2] }); for (let i = 0; i < 14; i++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), .002), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.006).addScaledVector(up, .004 + R() * .006), .9 + R(), 1.4 + R() * 2, M.near.al || [.45, .36, .26], .8); }
function emerge(m, d) {                                        // out into the open: jump clear of the hole
  const up = m.pos.clone().normalize(), flat = d.clone().addScaledVector(up, -d.dot(up)); if (flat.lengthSq() < .04) flat.copy(m.h); flat.normalize(); B.drill = null; m.air = true; m.v.copy(flat).multiplyScalar(230); m.vz = 250;
  dirt(m.pos, up, 20, 46); WD.sfx.pop(); S.shake = Math.max(S.shake, 1.8); m.pitch = clamp(m.pitch, -.3, .3);
}
// ---------------------------------------------------------------- guns against the walls, deep down: a lump comes off for every few hits
let dent = null, chipped = 0;
export function shot(p, d, dmg) {
  if (!live() || S.noclip || B.depth < 8) return false; const dir = d.clone().normalize(), q = p.clone().addScaledVector(dir, .0003); if (!DG.rock(q)) return false;
  const r0 = Math.max(.0008, size(B.depth) * .42); if (!dent || dent.p.distanceTo(q) > r0 * 2.5 || S.time - dent.t > 1.2) dent = { p: q.clone(), n: 0 }; dent.p.copy(q); dent.t = S.time; if ((dent.n += dmg) < 4 || S.time - chipped < .13) return true;          // .13: the server takes only so many holes a second
  const r = r0 * Math.min(2, Math.sqrt(dent.n / 4)); dent.n = 0; chipped = S.time; if (DG.bore(q.addScaledVector(dir, r * .5), r)) { const at = q.clone().addScaledVector(dir, -r); dirt(at, dir.clone().negate(), 10, 12); WD.chip(at, r); }
  return true;
}
// ---------------------------------------------------------------- what the relics do to the rock. All of it at three times the pace of the digging gun, whatever the depth
let melted = 0; export function melt(at, d) {               // the Sunlance: one link further along the beam, as soon as it may
  const u = Math.max(0, DG.under(at)), r = size(u) * .8, gap = r * 900 / (3 * pace(u)); if (S.time - melted < Math.max(.1, gap)) return false; melted = S.time; const c = at.clone().addScaledVector(d, r * .55); if (!DG.bore(c, r)) return false; if (B.depth > 3) { WD.bored(c, r, d, u); FL.bored(c, r, d, u); } dirt(at, d.clone().negate(), 9, 8); return true;
}
export function burst(at, d, n, wide) {                      // the Thumper, the nuke, the end of the mole: n holes one behind the other
  const c = at.clone(); let r = 0; for (let i = 0; i < n; i++) { const u = Math.max(0, DG.under(c)); r = size(u) * wide * (1 - i / n * .35); c.addScaledVector(d, i ? r * 1.15 : r * .4); if (!DG.bore(c.clone(), r)) break; } dirt(at, d.clone().negate(), 22, 40); FL.blasted(c, r, d); return r;
}
// ---------------------------------------------------------------- the jetpack takes over: out of the hole, to a friend, back down (the ways are found in jet.js)
export const canRope = () => live() && !B.rope && B.depth > 4;
const byTrail = () => { const L = B.trail; return L.length > 1 ? [S.man.pos.clone(), ...L.slice(1).reverse().map(n => n.p.clone())] : null; };          // no way through the holes: back the way you came
export function rope() {
  if (!canRope()) return JT.lowest() ? JT.dive() : false; const pts = JT.escape() || byTrail(); if (!pts) return false; JT.remember(S.F.b.key, S.man.pos, B.depth);
  const m = S.man, entry = pts.at(-1), u = entry.clone().normalize(), top = entry.length() + DG.under(entry) / 1000, side = m.h.clone().addScaledVector(u, -m.h.dot(u)); if (side.lengthSq() < .01) side.set(0, 1, 0).cross(u); side.normalize();
  const wide = Math.max(.0035, JT.width(entry) * 1.25); side.copy(clearSide(u.clone().multiplyScalar(top), u, side, wide)); pts.push(u.clone().multiplyScalar(top + .0016), u.clone().multiplyScalar(top + .003 + wide * .35).addScaledVector(side, wide)); return ride(pts, { kind: 'out', side });
}
// which way off the mouth you can come down on solid ground, and not into the next hole
function clearSide(mouth, u, side, wide) {
  for (const a of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, Math.PI]) { const d = side.clone().applyAxisAngle(u, a); if ([wide, wide + .007, wide + .014].every(k => { const q = mouth.clone().addScaledVector(d, k); q.setLength(q.length() + DG.under(q) / 1000 - .0006); return DG.rock(q); })) return d; }
  return side;
}
// along these places, body axes, km. o.kind: out, friend or dive. Out goes on the drill hook (drillhook.js), the others on the jetpack
export function ride(pts, o) {
  if (!live() || B.rope) return false; const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1])); const len = cum.at(-1); if (!(len > 0)) return false; B.drill = null;
  B.rope = { pts, cum, len, t: 0, i: 0, ...o, side: o.side || S.man.h.clone(), dur: clamp(1 + Math.log10(1 + len * 1000) * 1.05, 1.4, 9), lead: .28, s: 0 }; firstPerson(); if (o.kind === 'out') hooked(B.rope); else { WD.sfx.zip(Math.min(4.5, B.rope.dur)); snd.play('jetpack_start', .8); S.shake = Math.max(S.shake, .9); } return true;
}
// the cable lies along your way, up out of the mouth of the hole and down into the ground beside it
function hooked(G) {
  const end = G.pts.at(-1), u = end.clone().normalize(), side = G.side.clone().addScaledVector(u, -G.side.dot(u)).normalize(), mouth = G.pts.at(-2), mu = mouth.clone().normalize(), at = mouth.clone().addScaledVector(side, Math.max(.009, end.distanceTo(mouth) + .006));
  at.addScaledVector(mu, -at.clone().sub(mouth).dot(mu)); at.setLength(at.length() + DG.under(at) / 1000);          // down onto the ground there
  G.cable = [...G.pts.slice(0, -1), at]; G.cc = [0]; for (let i = 1; i < G.cable.length; i++) G.cc.push(G.cc[i - 1] + G.cable[i].distanceTo(G.cable[i - 1]));
  G.cast = clamp(.35 + Math.log10(1 + G.len * 1000) * .25, .55, 1.3); G.lead = G.cast + .4; DH.launch();
}
function along(G, s, o) { while (G.i < G.pts.length - 2 && G.cum[G.i + 1] < s) G.i++; const a = G.pts[G.i], b = G.pts[G.i + 1], l = G.cum[G.i + 1] - G.cum[G.i]; return o.copy(a).lerp(b, l > 0 ? clamp((s - G.cum[G.i]) / l, 0, 1) : 1); }
function pull(m, dt) {
  const G = B.rope, out = G.kind === 'out', before = G.t; G.t += dt; const f = clamp((G.t - G.lead) / G.dur, 0, 1), g = f * f * f * (f * (6 * f - 15) + 10), s = G.s = G.len * g; G.v = f > 0 && f < 1 ? 30 * f * f * (1 - f) * (1 - f) / 1.875 : 0; if (!out) snd.loop('jetpack', .3 + .6 * G.v, .8 + .7 * G.v, .1, 'sfx'); else { if (before < G.cast && G.t >= G.cast) { DH.bite(G.cable.at(-1)); note('HOOKED! HOLD ON'); } if (f > 0) DH.winch(G.v); } along(G, s, m.pos); m.v.set(0, 0, 0); m.vz = 0; m.air = true; m.jh = false;
  const up = m.pos.clone().normalize(), d = t1.copy(G.pts[Math.min(G.i + 3, G.pts.length - 1)]).sub(m.pos);
  if ((f > 0 || out) && d.lengthSq() > 1e-12) { d.normalize(); const v = d.dot(up); m.pitch += (clamp(Math.asin(clamp(v, -1, 1)), -1.3, 1.2) - m.pitch) * ex(dt, 5); d.addScaledVector(up, -v); if (d.length() > .35) m.h.lerp(d.normalize(), ex(dt, 4)).addScaledVector(up, -m.h.dot(up)).normalize(); if (f > 0) S.shake = Math.max(S.shake, .35); }
  if (f < 1) return;
  B.rope = null; if (out) DH.release(G.cable.at(-1)); else { snd.loop('jetpack', 0); snd.play('jetpack_stop', .7); } const u = m.pos.clone().normalize(); if (G.kind !== 'out') { ownView(); B.last = null; B.trail = []; if (G.kind === 'friend') { const o = mp.others.get(G.id); if (o) { const d = o.man.clone().sub(m.pos); d.addScaledVector(u, -d.dot(u)); if (d.lengthSq() > 1e-12) m.h.copy(d.normalize()); m.face.copy(m.h); m.pitch = 0; } note('FOUND ' + G.name.toUpperCase(), 3.5); snd.play('friend_made', .6); } else { note('BACK AT THE FACE', 3); m.pitch = -1.2; } dirt(m.pos, u, 8, 16); return; }
  m.v.copy(G.side).addScaledVector(u, -G.side.dot(u)).setLength(120); m.vz = 190; m.h.copy(G.side).negate().addScaledVector(u, G.side.dot(u)).normalize(); m.face.copy(m.h); m.pitch = -.45;          // you land beside the hole, looking back at it
  dirt(m.pos, u, 12, 24); WD.sfx.pop(); S.shake = Math.max(S.shake, 1.2); clear(); B.top = m.pos.clone(); note('OUT IN THE OPEN', 2.5);
}
// ---------------------------------------------------------------- the trail: the shortest way back that you have dug or walked
function clear() { B.trail = []; B.deepest = 0; B.passed = false; B.zone = 0; ownView(); }
export function track(m, under) {
  const L = B.trail; if (under < .4 && !B.drill) { if (L.length) { if (B.passed && L[0].p.dot(m.pos) < 0) through(); clear(); } B.top = m.pos.clone(); return; }
  if (!L.length) { if (under < (B.drill ? .4 : 1.2)) return; const top = B.top && B.top.distanceTo(m.pos) < .5 + under * .001 ? B.top : m.pos.clone().setLength(m.pos.length() + under / 1000); L.push({ p: top.clone(), d: 0 }); }
  const tol = Math.max(2.2, under * .04) / 1000; for (let i = 0; i < L.length - 6; i++) if (L[i].p.distanceTo(m.pos) < tol) { L.length = i + 1; break; }          // back where you have been: forget the loop
  if (L.at(-1).p.distanceTo(m.pos) > Math.max(1, under * .03) / 1000) L.push({ p: m.pos.clone(), d: under }); if (L.length > 1400) B.trail = L.filter((n, i) => i < 2 || i % 2 === 0 || i > L.length - 8);
}
function through() { const b = S.F.b; B.done = { t: 7, pts: B.trail.map(n => n.p.clone()).concat(S.man.pos.clone()), name: b.key === 'moon' ? 'THE MOON' : b.name.toUpperCase(), km: Math.round(b.R * 2), R: b.R }; note('RIGHT THROUGH!', 7); WD.sfx.fanfare(); }
// ---------------------------------------------------------------- every picture, after dig.js has set the lights
let ui, mapT = 0, clock = 0, world;
// you hold the jetpack and hang under a ceiling: after a second of that it says how to get out. It never takes you out unasked
const hang = { t: 0, l: 0 };
function stuck(dt) { const l = S.man.pos.length(); if (!S.jet || B.rope || B.drill || !canRope() || (l - hang.l) * 1000 > .5) { hang.t = 0; hang.l = l; return; } hang.t += dt; if (hang.t > 1.1) { hang.t = 0; note(`STUCK? AIM UP AT THE WAY OUT, HOLD ${label('grapple', 'E')}`, 3.5); } }
export function update(dt) {
  if (S.mode === 'WALK') stuck(dt);
  if (!world) return; clock += dt; const b = S.F.b, m = S.man, on = live(); if (b !== B.body || !on) { if (B.trail.length || B.drill || B.rope) { B.drill = B.rope = null; clear(); } B.body = b; B.top = B.last = null; }
  const under = on ? DG.under(m.pos) : 0; B.depth = Math.max(0, under);
  if (on) {
    if (B.last && !B.drill && !B.rope && B.last.distanceTo(m.pos) > .5 + B.depth * .001) { clear(); B.top = null; }          // moved there, not walked there
    (B.last ||= new V()).copy(m.pos); if (!B.rope) track(m, under);
    if (B.trail.length) { if (B.depth > B.deepest) { B.deepest = B.depth; if (B.depth > B.best + 1) { B.best = B.depth; B.dirty = 1; } } if (B.depth > b.R * 300) B.passed = true; }
  }
  const radius = b?.R * 1000 || 1, z = zoneOf(B.depth, m.pos.length() * 1000, radius); if (B.trail.length && z !== B.zone) { if (z > B.zone && B.depth > 10) { note(ZONES[z][1]); WD.entered(z); if (B.drill) FL.breakthrough(z, ZONES[z][1]); } B.zone = z; }
  dark(dt, z); effects(dt, z);
  WD.update(dt, frame(z)); FK.update(dt); FL.update(dt); if (B.drill && (B.mark = (B.mark || 0) - dt) < 0) { B.mark = 5; JT.remember(b.key, m.pos, B.depth); }
  if (B.note && (B.note.t -= dt) <= 0) B.note = null; if (B.done && (B.done.t -= dt) <= 0) B.done = null;
  if (B.dirty && (B.saved ?? 0) < clock - 4) { B.saved = clock; B.dirty = 0; try { localStorage.setItem(BEST, Math.round(B.best)); } catch { } }
  panel(dt, z); line(); DH.update(dt);
}
// what deep.js needs to know: where your head is, which way the drill faces, and the sideways and upward that go with it (km, planet axes)
const HEAD = { p: new V(), f: new V(), s: new V(), u: new V(), up: new V() };
function frame(z) {
  const m = S.man, H = HEAD; H.on = live() && B.depth > 3 && !M.mpx.inCore?.(); H.depth = B.depth; H.zone = z; H.drill = !!B.drill; H.speed = B.drill?.speed || 0; H.size = size(B.depth) * 1000 / 1.7; H.eye = M.camF; H.body = S.F.b; if (!H.on) return H;
  H.up.copy(m.pos).normalize(); H.p.copy(m.pos).addScaledVector(H.up, .00165); if (B.drill) H.f.copy(B.drill.dir); else aim(m, H.up, H.f); H.s.crossVectors(m.h, H.up).normalize(); H.u.crossVectors(H.s, H.f).normalize(); H.trail = B.trail; return H;
}
// ---------------------------------------------------------------- the dark
const fogC = [0, 0, 0], ringC = [1, .6, .25], edge = [24, 12, 4];
function dark(dt, z) {
  const d = B.depth, K = DG.D.dark, Z = ZONES[z], k = ex(dt, 1.6), dk = live() ? sm(d, 1.5, 35) : 0, lamp = DG.D.lit;          // floodlights drive the dark away
  for (let i = 0; i < 3; i++) { fogC[i] += (Z[2][i] * (z > 4 ? 1 : 1.9) + Z[3][i] * .004 - fogC[i]) * k; ringC[i] += (Z[3][i] - ringC[i]) * k; edge[i] += (+Z[4].split(',')[i] - edge[i]) * k; }
  const wide = size(d) * 1000, surging = FL.FL.surgeT > 0; K.fill = lerp(1, z > 5 ? .5 : .8, dk);K.hot = z > 5 ? .3 : 1;          /* near a core the rock glows by itself */ K.fog = dk ? (1 - .9 * lamp) / (Math.max(24, wide * 15) * lerp(3, 1, dk)) : 0; K.col = fogC; K.reach = dk ? Math.max(1, wide / 3) : 1; K.ring = dk ? sm(d, 20, 130) * (surging ? .16 : .095) * (1 - .6 * lamp) : 0; K.ringC = surging ? [1, .4, .92] : ringC;
  ui.dark.style.opacity = (surging ? .42 : dk * (.34 + .16 * sm(d, 40, 900)) * (1 - .85 * lamp)).toFixed(3); if (surging) ui.dark.style.setProperty('--edge', '88,12,78'); else if (dk) ui.dark.style.setProperty('--edge', edge.map(x => x | 0).join(','));
  if (dk) { world.amb.intensity *= 1 - .4 * dk; world.amb.intensity += .16 * dk; world.scene.environmentIntensity *= 1 - .65 * dk; world.envK *= 1 - .65 * dk; }
}
function effects(dt, z) {
  const D = B.drill, surging = FL.FL.surgeT > 0, drafting = FL.FL.draft > .15;
  WD.sfx.grind(D ? .38 + .62 * D.rev : 0, D ? Math.min(2.8, .85 + D.speed / 110 + FL.FL.tier * .08 + (surging ? .25 : 0)) : 1);
  if (!D) return; S.shake = Math.max(S.shake, .28 + .42 * D.rev + (surging ? .32 : 0));
  const r = size(B.depth), al = M.near.al || [.36, .27, .18], tint = surging ? [1, .45, .92] : drafting ? [.25, .9, 1] : z > 1 ? ZONES[z][3].map(x => x * .7) : al.map(x => Math.min(1, x * 1.15 + .02)), face = t1.copy(D.p).addScaledVector(D.dir, r * 1.05).clone();
  for (D.fx += dt * (surging ? 62 : 44); D.fx >= 1; D.fx--) { const off = t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(r * 1.5); M.emit(t3.copy(face).add(off), t4.copy(D.dir).multiplyScalar(-D.speed * .0006 - .002).addScaledVector(off, 1.8), .22 + R() * .35, (.05 + R() * .13) * r / .0017, R() < (surging ? .45 : .24) ? (surging ? [1, .6, 1] : [1, .75, .3]) : tint, .65); }
}
export const poke = (eye, d) => FK.poke(eye, d);          // a shot went by
export const kick = () => B.rope ? 1.08 + .5 * (B.rope.v || 0) : B.drill ? 1 + .17 * B.drill.rev + .2 * FL.FL.od + (FL.FL.surgeT > 0 ? .28 : 0) + (FL.FL.draft > .15 ? .1 : 0) + FL.FL.tier * .025 : 1;          // how much wider you see
// ---------------------------------------------------------------- the fire that comes off you while the jetpack has you (not on the hook)
let puff = 0;
function line() {
  const G = B.rope; if (!G || G.kind === 'out') return; const r = Math.max(.0017, size(B.depth)), up = t1.copy(S.man.pos).normalize().clone(), dir = t2.copy(G.pts[Math.min(G.i + 1, G.pts.length - 1)]).sub(S.man.pos).clone(); if (dir.lengthSq() < 1e-14) dir.copy(up); dir.normalize();
  for (puff += 1.4; puff > 1; puff--) M.emit(t3.copy(S.man.pos).addScaledVector(up, .0008).addScaledVector(dir, r * (.6 + R())).addScaledVector(t4.set(R() - .5, R() - .5, R() - .5), r * 1.4).clone(), dir.clone().multiplyScalar(-r * (3 + 9 * (G.v || 0))), .25 + R() * .25, (.04 + R() * .09) * r / .0017, R() < .5 ? [1, .62, .2] : [.45, .8, 1], .7);
}
// ---------------------------------------------------------------- the panel: how deep, the map, the way out
const metres = m => m < 995 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 99500 ? 1 : 0)} km`;
function arrow(to) {                                           // which way on your screen the way out lies
  const m = S.man, up = t1.copy(m.pos).normalize(), d = to.clone().sub(m.pos).normalize(), right = t2.crossVectors(m.h, up), f = t3.copy(m.h).multiplyScalar(Math.cos(m.pitch)).addScaledVector(up, Math.sin(m.pitch)), top = t4.crossVectors(right, f), x = d.dot(right), y = d.dot(top), ahead = d.dot(f);
  return ahead > .9 ? { a: 0, t: 'AHEAD' } : ahead < -.85 ? { a: 180, t: 'BEHIND' } : { a: Math.atan2(x, y) * 180 / Math.PI, t: '' };
}
let lowT, lowO = null, raceSig = '', raceTimeSig = '';
function panel(dt, z) {
  if (!S.ui) { ui.map.classList.add('off'); ui.race.classList.add('off'); ui.rope.classList.add('off'); return; }
  const show = live() && (B.depth > 8 || (B.rope && B.deepest > 8)), done = B.done; ui.map.classList.toggle('off', !(show || done)); ui.race.classList.toggle('off', !(live() && B.depth > 6)); const out = canRope(), low = !out && (lowT = (lowT ?? 0) - dt) < 0 ? (lowT = .5, lowO = JT.lowest()) : out ? lowO = null : lowO; ui.rope.classList.toggle('off', !low || !!B.rope); document.body.classList.toggle('burrow', out);
  if (low) { const k = label('impulse 9', '9'), t = `DIVE BACK DOWN ${metres(low.d)}`; if (ui.key.textContent !== k) ui.key.textContent = k; const w = ui.rope.lastElementChild; if (w.textContent !== t) w.textContent = t; }
  if (ui.map.classList.contains('off') || (mapT -= dt) > 0) return; mapT = .08;
  const m = S.man, n = B.note, locked = B.drill && m.pitch < -SNAP; ui.head.textContent = n ? n.text : locked ? '▼ CENTER LOCKED' : ZONES[z][1]; ui.map.classList.toggle('flash', !!n);
  if (!show) { ui.depth.textContent = metres(done.km * 1000); ui.speed.textContent = 'of rock'; ui.way.textContent = `Out the other side of ${done.name}`; draw(done.pts, done.R, true, null); return; }
  ui.depth.textContent = '▼ ' + metres(B.depth); ui.speed.textContent = B.drill ? `${metres(B.drill.speed)}/s` : '';
  const L = B.trail; let back = 0; for (let i = 1; i < L.length; i++) back += L[i].p.distanceTo(L[i - 1].p); if (L.length) back += L.at(-1).p.distanceTo(m.pos);
  const to = L[Math.max(0, L.length - 4)]?.p; if (to) { const a = arrow(to); ui.way.innerHTML = `<i style="transform:rotate(${a.a | 0}deg)">↑</i> WAY OUT ${metres(back * 1000)} ${a.t}`; } else ui.way.textContent = '';
  const R0 = S.F.b.R, inner = L.length && L[0].p.dot(m.pos) < 0, far = inner ? B.depth : m.pos.length() * 1000;
  const wait = FL.eta(), when = !inner && FL.reach(S.F.b) && B.drill && Number.isFinite(wait) ? ` · ${wait > 90 ? Math.round(wait / 60) + 'm' : Math.round(wait) + 's'}` : ''; ui.goal.textContent = B.deepest > 60 ? `${inner ? 'OTHER SIDE' : 'CORE'} ${metres(far)}${when}` : `BEST ${metres(B.best)}`;
  const pct = clamp(inner ? 100 - B.depth / (R0 * 1000) * 50 : FL.depthFrac(B.depth) * 100, 0, 100);
  ui.bar.style.width = pct + '%';
  const T = WD.tierFor(FL.depthFrac(B.depth));
  ui.loot.textContent = `${T.mk} · ◆ ${WD.score.gems}` + (WD.score.worms ? ` · § ${WD.score.worms}` : '');
  // live depth race strip: surface (0%) to core (100%) with other deep drillers + timer/PB (dirty-checked, zero localStorage thrash)
  if (!ui.race.classList.contains('off')) {
    const D0 = Math.max(1, R0 * 1000 - FL.reach(S.F.b)), myPct = Math.round(clamp(B.depth / D0 * 100, 0, 100)), pb = FL.FL.pb;
    let sig = `${myPct}`, dots = `<i class="me" style="top:${myPct}%"><span>${myPct}%</span></i>`;
    for (const o of mp.others.values()) if (o.s && !o.away && o.body === S.F.b && o.mode === 2 && o.deep > 6) {
      const op = Math.round(clamp(o.deep / D0 * 100, 0, 100)); sig += `,${o.id}:${op}`;
      dots += `<i class="ot" style="top:${op}%;background:${o.c}"><span>${o.name.slice(0, 8)}</span></i>`;
    }
    if (sig !== raceSig) { raceSig = sig; ui.rBar.innerHTML = dots; }
    const ts = FL.fmtTime(FL.FL.diveT) + (pb ? ` / PB ${FL.fmtTime(pb)}` : '');
    if (ts !== raceTimeSig) { raceTimeSig = ts; ui.rTime.textContent = ts; }
  }
  draw(L.map(x => x.p).concat(m.pos), R0, B.deepest > R0 * 1000 * .02, m, L.map(x => x.d).concat(B.depth));
}
// the map: seen from the side, depth downwards. Once the tunnel counts against the size of the world, the whole world, cut open
function draw(P, R0, whole, you, depth) {
  const c = ui.cv, g = ui.g, w = c.width, h = c.height; g.clearRect(0, 0, w, h); if (P.length < 1) return;
  const u = P[0].clone().normalize(), e = new V(); let far = 0; for (const p of P) { t1.copy(p).addScaledVector(u, -p.dot(u)); if (t1.lengthSq() > far) { far = t1.lengthSq(); e.copy(t1); } } if (far < 1e-10) e.set(0, 1, 0).cross(u); e.normalize();
  let xy;
  if (whole) {
    const r = Math.min(w, h) / 2 - 16, cx = w / 2, cy = h / 2, k = r / R0; xy = p => [cx + p.dot(e) * k, cy - p.dot(u) * k];
    const G = g.createRadialGradient(cx, cy, 0, cx, cy, r); G.addColorStop(0, '#ffe08a'); G.addColorStop(.16, '#d2641c'); G.addColorStop(.5, '#4a2416'); G.addColorStop(1, '#2b2420'); g.fillStyle = G; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.strokeStyle = '#8fb0c4'; g.lineWidth = 2; g.stroke();
    g.setLineDash([3, 7]); g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke(); g.setLineDash([]);
  } else {
    const x = P.map(p => Math.atan2(p.dot(e), p.dot(u)) * p.length() * 1000), y = depth.map(d => Math.max(0, d)), lo = Math.min(0, ...x), hi = Math.max(0, ...x), deep = Math.max(14, ...y) * 1.12, k = Math.min((h - 44) / deep, (w - 36) / Math.max(14, hi - lo)), cx = w / 2 - (lo + hi) / 2 * k, top = 22;
    for (let i = 0; i < 6; i++) { const at = top + ZONES[i][0] * k; if (at > h) break; const col = ZONES[i][3].map(v => v * 62 | 0); g.fillStyle = `rgb(${col.map(v => v + 12)})`; g.fillRect(0, at, w, h - at); }
    g.strokeStyle = '#7fd68a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, top); g.lineTo(w, top); g.stroke();
    let i = 0; xy = () => { const j = i++; return [cx + x[j] * k, top + y[j] * k]; };
  }
  const Q = P.map(xy), stroke = (col, width, dash, off = 0) => { g.strokeStyle = col; g.lineWidth = width; g.setLineDash(dash); g.lineDashOffset = off; g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.setLineDash([]); };
  g.lineCap = g.lineJoin = 'round'; stroke('rgba(0,0,0,.75)', 13, []); stroke('#f26822', 7, []); if (you) stroke('#eafff0', 3, [5, 13], clock * 46 % 18);          // the dashes run toward the way out
  const dot = (q, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); };
  dot(Q[0], 9, '#56f09a'); g.fillStyle = '#04140b'; g.font = '800 12px monospace'; g.textAlign = 'center'; g.fillText('⌂', Q[0][0], Q[0][1] + 4);
  if (you) { const q = Q.at(-1); if (whole) for (const p of WD.blips()) dot(xy(p), 4, '#ff3a6a'); dot(q, 8 + Math.sin(clock * 7) * 1.5, '#fff'); dot(q, 4.5, '#f26822'); } else dot(Q.at(-1), 9, '#ffce54');
}
// ----------------------------------------------------------------
export function init(w) {
  world = w; try { B.best = +localStorage.getItem(BEST) || 0; } catch { }
  const css = document.createElement('style'); css.textContent = `#bdark{position:fixed;inset:0;pointer-events:none;opacity:0;--edge:24,12,4;background:radial-gradient(ellipse 72% 66% at 50% 52%,rgba(var(--edge),0) 28%,rgba(var(--edge),.72) 72%,rgba(var(--edge),.97) 100%)}
body:has(#bmap:not(.off)) #axes{visibility:hidden}#bmap{position:fixed;right:var(--pad);top:14px;width:236px;z-index:3;pointer-events:none;background:rgba(5,11,20,.82);border:1px solid var(--line2);border-radius:6px;padding:8px 9px 9px;font:500 10px/1.5 "JetBrains Mono",monospace;color:#bcd7e8}
#bmap header{font-weight:800;letter-spacing:.2em;color:#9dbdd0;white-space:nowrap}#bmap.flash header{color:#ffce54;animation:bflash .34s steps(2,end) 4}@keyframes bflash{50%{opacity:.15}}
#bmap .d{display:flex;justify-content:space-between;align-items:baseline;margin:1px 0 4px}#bmap .d b{font-size:25px;line-height:1.15;color:#eaf6ff;font-weight:800;font-variant-numeric:tabular-nums}#bmap .d span{color:#f9a46a}
#bmap canvas{display:block;width:216px;height:176px;border-radius:4px;background:#0a1b2b}#bmap .w{margin-top:6px;color:#56f09a;font-weight:800;min-height:15px}#bmap .w i{display:inline-block;font-style:normal;font-size:14px;line-height:12px}
#bmap u{display:block;height:4px;margin:5px 0 3px;background:#16344d;border-radius:2px;text-decoration:none}#bmap u i{display:block;height:100%;width:0;border-radius:2px;background:linear-gradient(90deg,#34d6f4,#f26822,#ffce54)}#bmap .f{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 8px;color:#9dbdd0;white-space:nowrap}#bmap .f span+span{color:#ffce54}
#drace{position:fixed;left:var(--pad,14px);top:50%;transform:translateY(-50%);z-index:3;pointer-events:none;display:flex;flex-direction:column;align-items:center;gap:6px;font:800 9.5px "JetBrains Mono",monospace;color:#cfe4f1;text-shadow:0 1px 4px #000}
#drace .trk{position:relative;width:8px;height:186px;border-radius:4px;background:linear-gradient(180deg,#56f09a 0%,#34d6f4 25%,#f26822 70%,#ffce54 100%);opacity:.9;box-shadow:0 0 10px rgba(0,0,0,.6)}
#drace .trk::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(180deg,transparent 0 45px,rgba(0,0,0,.55) 45px 46.5px);border-radius:4px}
#drace .trk i{position:absolute;left:50%;width:12px;height:12px;margin:-6px 0 0 -6px;border-radius:50%;border:2px solid #04101a;box-shadow:0 0 8px rgba(0,0,0,.8)}
#drace .trk i.me{width:14px;height:14px;margin:-7px 0 0 -7px;background:#ff4fa3;border-color:#fff;z-index:2}
#drace .trk i span{position:absolute;left:16px;top:50%;transform:translateY(-50%);white-space:nowrap;font-size:9px;color:#eaf6ff}
#drace .tm{font-size:10px;color:#ffce54;font-variant-numeric:tabular-nums;white-space:nowrap}
#rope{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:4;display:flex;align-items:center;gap:9px;padding:9px 16px;font:800 12px "JetBrains Mono",monospace;letter-spacing:.16em;color:#fff;background:rgba(242,104,34,.9);border:1px solid #ffb079;border-radius:6px;box-shadow:0 3px 0 #8a3509,0 6px 18px rgba(0,0,0,.5);cursor:pointer;white-space:nowrap}#rope kbd{font:inherit;letter-spacing:0;min-width:22px;text-align:center;background:rgba(0,0,0,.3);border-radius:3px;padding:0 5px}
body:not(.touch):has(#rope:not(.off)) #under-hint{bottom:34px}.touch #rope{bottom:auto;top:96px}.touch #rope kbd{display:none}.touch #bmap{top:auto;bottom:auto;top:138px;right:auto;left:10px;width:158px;padding:6px}.touch #bmap canvas{width:144px;height:104px}.touch #bmap .d b{font-size:18px}.touch #bmap .f{display:none}.touch #drace{display:none}
@media(max-height:620px){#bmap canvas{height:118px}}`; document.head.append(css);
  const dk = Object.assign(document.createElement('div'), { id: 'bdark' }); document.querySelector('#gl').after(dk);
  const el = Object.assign(document.createElement('div'), { id: 'bmap', className: 'off' }); el.innerHTML = '<header></header><div class="d"><b></b><span></span></div><canvas width="432" height="352"></canvas><div class="w"></div><u><i></i></u><div class="f"><span></span><span></span></div>';
  const rc = Object.assign(document.createElement('div'), { id: 'drace', className: 'off' }); rc.innerHTML = '<span>SURF</span><div class="trk"></div><span>CORE</span><div class="tm">00:00</div>';
  const rp = Object.assign(document.createElement('button'), { id: 'rope', className: 'off' }); rp.innerHTML = '<kbd>9</kbd><span>DIVE BACK DOWN</span>'; rp.dataset.a = 'rope'; rp.addEventListener('pointerdown', e => e.stopPropagation()); document.body.append(el, rc, rp);
  const q = s => el.querySelector(s), f = el.querySelectorAll('.f span'); ui = { dark: dk, map: el, race: rc, rBar: rc.querySelector('.trk'), rTime: rc.querySelector('.tm'), rope: rp, key: rp.querySelector('kbd'), head: q('header'), depth: q('.d b'), speed: q('.d span'), cv: q('canvas'), g: q('canvas').getContext('2d'), way: q('.w'), bar: q('u i'), goal: f[0], loot: f[1] };
  WD.init(w); FK.init(w); FL.init(w); JT.init(M.hud); DH.init(w.scene, w.hide, () => window.AX?.action('hooktap'));
}
export const spare = () => { const g = new THREE.Group(); g.add(WD.spare(), FK.spare()); return g; };          // for warm.js
