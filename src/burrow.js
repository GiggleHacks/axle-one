import { nearBed, bulletKick } from './ocean.js';
// burrow.js v1.0 - burrowing with the digging gun. Hold it against the ground and you go where you look, as deep as you like and out the other side of the world.
// Here: the drill, the trail back, the map of it, the jetpack out and the dark. What lives down there is in deep.js, the holes themselves are dig.js's.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import * as DG from './dig.js'; import * as WD from './deep.js'; import * as FK from './folk.js'; import { axis } from './input.js'; import * as DB from './debris.js'; import { label } from './cmd.js'; import { paceAt, sizeAt, most, inShell, neck } from './law.js'; import * as FL from './flow.js'; import * as JT from './jet.js'; import * as DH from './drillhook.js'; import * as RF from './rockface.js'; import * as AR from './arsenal.js'; import { mp } from './mp.js'; import * as snd from './audio.js'; import { layersFor, layerColors, layerAt } from './layers.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, ex = (dt, k) => 1 - Math.exp(-dt * k), R = Math.random;
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V();
export const SAW = 5, SNAP = 1.1;                             // the gun that burrows. SNAP: look steeper than this and the drill goes dead straight, so "down" really goes to the middle of the world
const STEP = .95, MID = .0009, BEST = 'axle.burrow';                       // km: from your feet to your middle
// How fast it goes. The middle of a world is 30 to 40 minutes away for somebody who plays well, or a little less with a friend: that is what the numbers in law.js are for. The deeper the faster, or Earth would take a month
const WIDEST = 110, GUNS = .0032;                              // km: the server takes no hole wider than 120 km. And what a few bullets knock out of a wall, however deep you are
const rest = under => { const b = S.F.b, r = FL.reach(b); return r ? Math.abs(b.R * 1000 - under) - r : Infinity; };          // metres from there to the hollow at the middle
export const pace = under => paceAt(S.F.b?.R || 1737, under, rest(under));           // m/s: the drill by itself, nothing helping it
export const size = under => sizeAt(S.F.b?.R || 1737, under, rest(under));           // km: how wide the tunnel is, under: metres down
export const B = { pause: 0, drill: null, rope: null, trail: [], top: null, last: null, body: null, depth: 0, deepest: 0, best: 0, passed: false, view: 0, zone: 0, note: null, done: null, pulling: 0, sparking: 0, onBreakthrough: null, breakAtLayer: -1 };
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
const live = () => S.mode === "WALK" && !S.dead && !S.hop && S.F.rot;
export const bertha = () => M.gun.sp >= 0 && M.gun.curSpecial?.kind === 'drill' && M.gun.curSlot.ammo > 0;          // the big drill, a relic
const sawing = () => live() && S.man.armed && S.gun && M.gun.on && (M.gun.sp >= 0 ? bertha() : M.gun.w === SAW && M.gun.want === SAW) && M.gun.trig();
const aim = (m, up, o) => { const p = m.pitch; return Math.abs(p) > SNAP ? o.copy(up).multiplyScalar(Math.sign(p)) : o.copy(m.h).multiplyScalar(Math.cos(p)).addScaledVector(up, Math.sin(p)); };
export function note(text, t = 2.6) { B.note = { text, t }; }
function firstPerson() { if (!B.view) B.view = S.view; if (S.view !== 1) { S.view = 1; S.cut = true; } }
function ownView() { if (B.view && B.view !== S.view && !S.dead) { S.view = B.view; S.cut = true; } B.view = 0; }
// the saw bit into the ground at h, looking along d. True when this is the drill's business, so no small hole is to be cut
// how far it is to the rock that way, km, looking no further than l; -1: nothing there
function rockAhead(p, d, l) { const n = Math.max(6, Math.min(22, Math.ceil(l * 1000 / 1.2))); for (let i = 0; i <= n; i++) if (DG.rock(t1.copy(p).addScaledVector(d, l * i / n))) return l * i / n; return -1; }
// through the shell of a layer and out of the roof of the city under it (rooms.js), which turns your eyes to it. Once you are down and still hold the trigger, you look where you were digging again: otherwise every dig went off at a slant from there and missed the core. Move the mouse and it is yours
const inCity = () => !!M.mpx.cityLit?.();
function lookBack(m, dt) { const L = B.look; if (!L || m.air && !B.drill) return; if (Math.abs(m.pitch - L.now) > .03 || L.now <= L.p) { B.look = null; return; } L.now = m.pitch = Math.max(L.p, L.now - dt * 4); }
// the drill is running again, in the air of your own tunnel: whatever you aim at and can nearly reach, it goes for
function again(m, up) {
  const d = aim(m, up, new V()), p = m.pos.clone().addScaledVector(up, MID), D = Math.max(0, DG.under(m.pos)); if (S.time < (B.no || 0) || inCity() || rockAhead(p, d, size(D) * 2.7 + .003) < 0) return false;
  B.drill = { p, tip: p.clone(), aim: p.clone().addScaledVector(d, .003), dir: d, t: 0, rev: .45, fx: 0, speed: 0 }; firstPerson(); WD.sfx.bite(); S.shake = Math.max(S.shake, 1.1); return true;
}
// you let go: your feet are on the rock you were cutting, not one tunnel width above it. That width is metres at the top and kilometres far down, and on a small world you hung in the air for half a minute
function settle(m, dir) {
  const up = m.pos.clone().normalize(); if (DG.under(m.pos) < 3 || dir.dot(up) > .5 || inCity()) return; const g = M.groundAt(m.pos), h = m.pos.length() - g; if (h > .0004 && h < size(Math.max(0, DG.under(m.pos))) * 6 + .004) { m.pos.setLength(g + .0003); m.tb = null; m.vz = -60; S.cut = true; (B.last ||= new V()).copy(m.pos); }
}
export function bite(h, d) {
  if (!live() || S.noclip || B.rope) return false;
  if (B.drill) return true;
  if (!(S.sea ? nearBed(h) : DG.rock(t1.copy(h).addScaledVector(d, 3e-4)) || M.mpx.cityRock?.(t1))) return false;
  let o = S.man, i = o.pos.clone().normalize(), s = h.clone().addScaledVector(d, 4e-4);
  return DG.bore(s, size(0)) ? (B.drill = { p: o.pos.clone().addScaledVector(i, MID), tip: s, aim: h.clone().addScaledVector(d, 12e-4), dir: d.clone(), t: 0, rev: 0, fx: 0, speed: 0 }, B.trail.length || (B.top = o.pos.clone()), firstPerson(), WD.sfx.bite(), S.shake = Math.max(S.shake, 0.9), true) : false;
}
let c4e = 0;
let f4e = 0;
let u4e = 0;
let lastBand = 0;
// every picture from walk(), in place of walking. True while the drill or the rope has you
export function drive(m, dt, core) {
  if (B.rope) return B.pulling = 0, B.sparking = 0, pull(m, dt), true;
  let o = WD.activeDrill(), i = sawing() && o.pull > 0 && m.pitch < -0.32 && !(m.air && inCity()), hollow = B.drill;
  if (sawing()) lookBack(m, dt); else B.look = null;
  if (!hollow) {
    if (B.sparking = Math.max(0, (B.sparking || 0) - dt * 4), i) {
      B.pulling = Math.min(1, (B.pulling || 0) + dt * 5);
      let x = m.pos.clone().normalize();
      m.air && (m.vz = Math.min(m.vz, -120) - 620 * o.pull * dt);
      let b = m.pos.clone().addScaledVector(x, -12e-4);
      DG.rock(b) && bite(m.pos.clone(), x.clone().negate());
    } else B.pulling = Math.max(0, (B.pulling || 0) - dt * 5);
    if (sawing() && m.air && S.under > 3) { const up = m.pos.clone().normalize(); if (again(m, up)) return true; if (m.pitch < -.32 && !i) m.vz = inCity() ? m.vz - 420 * dt : Math.min(m.vz, -160) - 900 * dt; }          // nothing in reach: down after it
    return false;
  }
  if (!sawing()) return stop(m), false;
  let a = m.pos.clone().normalize(), r = m.pos.clone(), D = Math.max(0, DG.under(m.pos));
  hollow.t += dt, hollow.rev = Math.min(1, hollow.rev + dt / 1.1), aim(m, a, hollow.dir), FL.steer(hollow.dir, m, a, dt);
  let c = o.pull > 0 && hollow.dir.dot(a) < -0.32;
  B.pulling += ((c ? 1 : 0) - (B.pulling || 0)) * ex(dt, 7), c && hollow.dir.lerp(t1.copy(a).negate(), Math.min(0.65, dt * 3.2 * o.pull)).normalize();
  let under = FL.layerProgress(D), frac = WD.upStats(), d = hollow.t < 0.25 ? t2.copy(hollow.aim).sub(hollow.p).normalize() : t2.copy(hollow.dir), want = Math.min(WIDEST, size(D) * (bertha() ? 1.45 : 1) * o.width * frac.widthMul), m2 = hollow.dir.dot(a) < -0.15, y = m2 && under.idx < 9 && D > 12 && (under.within > 0.83 || under.distToNextM < Math.max(24, hollow.speed * 2.2)) ? clamp((under.within - 0.82) / 0.16, 0.25, 1) : 0;
  B.sparking += (y - (B.sparking || 0)) * ex(dt, 8), B.pause > 0 && (B.pause -= dt, hollow.rev = 0.2), hollow.speed = B.pause > 0 ? 0 : pace(D) * (0.35 + 0.65 * hollow.rev) * FL.speed(dt, D, c);
  if (!(B.pause > 0)) hollow.speed = Math.min(hollow.speed, most(S.F.b.R, FL.FL.mult));
  hollow.jam = 0; const down = m2 && under.idx < 9 && D > 12, hard = down ? inShell(hollow.speed, under.distToNextM) : hollow.speed, shell = !(B.pause > 0) && hard < hollow.speed * .7; if (!shell) hollow.speed = hard; else { hollow.speed = hard; hollow.jam = .8; hollow.rush = 0; S.shake = Math.max(S.shake, 1.35); if (Math.random() < dt * 7) WD.sfx.spark(.5); if (!hollow.shell) { WD.sfx.thud(); WD.sfx.crack(.8); } } hollow.shell = shell;
  {          // hard spots
    const K = hollow.knot ||= RF.knot(); if (B.pause > 0 || shell) K.wait = Math.max(K.wait, .8); else if (K.wait > 0) { if ((K.wait -= dt) <= 0) { WD.sfx.thud(); WD.sfx.spark(.6); S.shake = Math.max(S.shake, 1.5); } }
    else if (K.jam > 0) { K.jam -= dt; hollow.jam = 1; hollow.speed *= RF.KNOT.slow; S.shake = Math.max(S.shake, 1.25); if (K.jam <= 0) { WD.sfx.crack(.95); RF.burst(1); S.shake = Math.max(S.shake, 2.1); hollow.rush = RF.KNOT.lead; if (K.ore) { const n = 2 + FL.layerProgress(D).idx; WD.loot(n); WD.sfx.gem(n); note(`STRUCK GEMS +${n}`, 1.8); } hollow.knot = RF.knot(); } }
    if (hollow.rush > 0) { hollow.rush -= dt; hollow.speed *= RF.KNOT.rush; }
  }
  let v = hollow.speed * dt; hollow.gone = (hollow.gone || 0) + v; want = Math.min(want, neck(hollow.gone), down ? neck(under.distToNextM) : 1e9); hollow.want = want;          // and it starts as a neck too: the city behind you stays whole
  if (hollow.p.addScaledVector(d, v / 1e3), lastBand += v, lastBand >= 12) {
    let x = WD.recordDrillProgress({ meters: lastBand });
    lastBand = 0, x && note(`UNLOCKED: ${x.mk} ${x.name}${x.pull ? " (AIM DOWN TO PULL!)" : ""}`, 4.5);
  }
  let w = t4.copy(hollow.p).addScaledVector(d, want * 0.5);
  for (let x = 0; x < 12 && !(B.pause > 0) && hollow.tip.distanceTo(w) > want * STEP; x++) {
    if (hollow.tip.add(t3.copy(w).sub(hollow.tip).setLength(want * STEP)), !DG.bore(hollow.tip, want)) return clank(m, hollow.dir), true;
    WD.bored(hollow.tip, want, d, D), FL.bored(hollow.tip, want, d, D), FK.dig(hollow.tip, want, d, D) && (B.pause = 2.8, note("YOU BROKE INTO SOMETHING", 3.5));
  }
  m.pos.copy(hollow.p).addScaledVector(t1.copy(hollow.p).normalize(), -MID), m.v.set(0, 0, 0), m.vz = 0, m.air = true, m.jh = false;
  let M2 = Math.max(0, DG.under(m.pos)), A = FL.layerProgress(M2);
  if (m2 && A.idx > under.idx && A.idx !== B.breakAtLayer) {
    B.breakAtLayer = A.idx;
    let x = layerAt(S.F.b?.key, A.frac);
    WD.sfx.breakthrough(), dirt(m.pos, a, 26, 48), M.gun.S.spark(m.pos.clone(), a.clone().multiplyScalar(8), 36, 7), S.shake = Math.max(S.shake, 3.2), RF.burst(2); const eye = m.pitch; B.onBreakthrough?.(A.idx, m.pos.clone(), d.clone(), want);
    if (inCity()) { B.look = m.pitch > eye + .05 ? { p: eye, now: m.pitch } : null; B.drill = null; stop(m); m.vz = -140; } else m.pitch = eye;          // no room for a city: on you go
    let b = WD.recordDrillProgress({ layerBroken: true });
    return note(b ? `UNLOCKED ${b.mk} ${b.name}!` : `BROKE THROUGH \xB7 L${A.idx + 1} ${x.short}`, 4.2), true;
  }
  let S2 = FL.reach(S.F.b);
  if (S2 && m.pos.length() * 1e3 < S2 - 4 && hollow.dir.dot(a) < 0) {
    stop(m);
    let x = FL.recordCoreBreach(S.F.b);
    return AR.AR.ready && AR.spawnRewardFountain(m.pos, 8, true), note(x.isPb ? `CORE REACHED! ${FL.fmtTime(x.time)}` : `CORE REACHED! ${FL.fmtTime(x.time)}`, 6), WD.sfx.breakthrough(), S.shake = Math.max(S.shake, 3.2), JT.remember(S.F.b.key, m.pos, D), true;
  }
  return r.dot(m.pos) < 0 ? core(m, r) : hollow.t > 0.6 && hollow.dir.dot(a) > 0.1 && DG.under(m.pos) < -1.2 && emerge(m, hollow.dir), true;
}
function stop(m) {
  const d = B.drill?.dir; B.drill = null, B.pause = 0, B.pulling = 0, B.sparking = 0, m.air = true, m.vz = 0, m.v.set(0, 0, 0); if (d) settle(m, d);
}
function clank(m, d) { B.no = S.time + .7; const p = m.pos.clone().addScaledVector(d, .0016); stop(m); M.gun.S.spark(p, d.clone().multiplyScalar(-6), 24, 6); WD.sfx.thud(); S.shake = Math.max(S.shake, 1.6); note('TOO HARD TO DRILL'); }
function dirt(at, up, speed = 14, n = 30) { DB.burst(at.clone(), null, { n, size: .16, speed, mix: [6], glow: 0, tint: M.near.al || [.35, .28, .2] }); for (let i = 0; i < 14; i++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), .002), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.006).addScaledVector(up, .004 + R() * .006), .9 + R(), 1.4 + R() * 2, M.near.al || [.45, .36, .26], .8); }
function emerge(m, d) {                                        // out into the open: jump clear of the hole
  const up = m.pos.clone().normalize(), flat = d.clone().addScaledVector(up, -d.dot(up)); if (flat.lengthSq() < .04) flat.copy(m.h); flat.normalize(); B.drill = null; m.air = true; m.v.copy(flat).multiplyScalar(230); m.vz = 250;
  dirt(m.pos, up, 20, 46); WD.sfx.pop(); S.shake = Math.max(S.shake, 1.8); m.pitch = clamp(m.pitch, -.3, .3);
}
// ---------------------------------------------------------------- guns against the walls, deep down: a lump comes off for every few hits
let dent = null, chipped = 0;
export function shot(p, d, dmg) {
  if (!live() || S.noclip || B.depth < 8) return false; const dir = d.clone().normalize(), q = p.clone().addScaledVector(dir, .0003); if (!DG.rock(q)) return false;
  const r0 = Math.min(GUNS, Math.max(.0008, size(B.depth) * .42)); if (!dent || dent.p.distanceTo(q) > r0 * 2.5 || S.time - dent.t > 1.2) dent = { p: q.clone(), n: 0 }; dent.p.copy(q); dent.t = S.time; if ((dent.n += dmg) < 4 || S.time - chipped < .13) return true;          // .13: the server takes only so many holes a second
  const r = Math.min(GUNS, r0 * Math.min(2, Math.sqrt(dent.n / 4))); dent.n = 0; chipped = S.time; if (DG.bore(q.addScaledVector(dir, r * .5), r)) { const at = q.clone().addScaledVector(dir, -r); dirt(at, dir.clone().negate(), 10, 12); WD.chip(at, r); }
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
function clear() {
  B.trail = [], B.deepest = 0, B.passed = false, B.zone = 0, B.breakAtLayer = -1, B.pulling = 0, B.sparking = 0, ownView();
}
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
  const radius = b?.R * 1000 || 1, z = zoneOf(B.depth, m.pos.length() * 1000, radius); if (B.trail.length && z !== B.zone) { if (z > B.zone && B.depth > 10) { const lc = layerAt(b?.key, FL.depthFrac(B.depth)); note(`L${lc.idx + 1} · ${lc.short}`); WD.entered(z); if (B.drill) FL.breakthrough(z, `L${lc.idx + 1} · ${lc.short}`); } B.zone = z; }
  dark(dt, z); effects(dt, z); rock(dt, z);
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
  let D = B.drill, o = WD.activeDrill(), i = B.pulling || 0, surging = B.sparking || 0;
  if (WD.sfx.grind(D ? 0.44 + 0.56 * D.rev : i > 0.1 ? 0.25 * i : 0, D ? Math.min(2.6, 0.88 + D.speed / 120 + o.idx * 0.09 + i * 0.22 + surging * 0.28) : 1, { tier: o.idx, pull: i, spark: surging }), !D) {
    if (i > 0.2 && R() < dt * 28) {
      let h = S.man, d = t1.copy(h.pos).normalize();
      M.emit(t2.copy(h.pos).addScaledVector(t3.set(R() - 0.5, R() - 0.5, R() - 0.5), 25e-4), d.clone().multiplyScalar(0.018), 0.25 + R() * 0.2, 0.12 + R() * 0.1, [0.22, 0.92, 1], 0.85);
    }
    return;
  }
  S.shake = Math.max(S.shake, 0.42 + 0.5 * D.rev + surging * 0.85 + i * 0.25);
  let r = size(B.depth), al = M.near.al || [0.38, 0.3, 0.22], tint = z > 4 ? [0.55, 0.22, 0.1] : z > 1 ? ZONES[z][3].map((x) => x * 0.55 + 0.18) : al.map((x) => Math.min(1, x * 1.15 + 0.06)), face = t1.copy(D.p).addScaledVector(D.dir, r * 1.02).clone(), u = 56 + o.idx * 10 + surging * 55;
  for (D.fx += dt * u; D.fx >= 1; D.fx--) {
    let off = t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(r * 1.4), d = R() < 0.32 + surging * 0.48, p = !d && i > 0.25 && R() < 0.35, m = d ? surging > 0.35 && R() < 0.5 ? [1, 0.95, 0.75] : [1, 0.68 + R() * 0.28, 0.18] : p ? [0.22, 0.92, 1] : tint, g = t4.copy(D.dir).multiplyScalar(-D.speed * 75e-5 - (d ? 7e-3 : 28e-4)).addScaledVector(off, d ? 3.2 : 1.7);
    M.emit(t3.copy(face).add(off), g, d ? 0.14 + R() * 0.24 : 0.32 + R() * 0.48, (d ? 0.05 + R() * 0.08 : 0.14 + R() * 0.22) * r / 17e-4, m, d ? 0.98 : 0.52);
  }
  (u4e -= dt) <= 0 && (u4e = Math.max(0.08, 0.19 - o.idx * 0.018 - surging * 0.06), DB.burst(face.clone(), null, { n: 5 + o.idx * 2 + Math.round(surging * 6), size: clamp(0.09 + r * 45, 0.1, 2.4), speed: 9 + Math.min(28, D.speed * 0.25), mix: [6], glow: surging > 0.3 ? 0.35 : 0, tint: tint })), (c4e -= dt) <= 0 && (c4e = surging > 0.2 ? 0.09 + R() * 0.11 : 0.38 + R() * 0.55, M.gun.S.spark(face.clone(), D.dir.clone().multiplyScalar(-5 - surging * 6), surging > 0.2 ? 14 : 6, 4 + surging * 3), WD.sfx.spark(surging > 0.2 ? 0.38 + surging * 0.42 : 0.16)), surging > 0.25 && (f4e -= dt) <= 0 && (f4e = 0.55 + R() * 0.55, WD.sfx.crack(0.4 + surging * 0.45));
}
export const poke = (eye, d) => FK.poke(eye, d);          // a shot went by
export const kick = () => B.rope ? 1.08 + 0.5 * (B.rope.v || 0) : B.drill ? 1 + 0.16 * B.drill.rev + 0.18 * FL.FL.od + (B.pulling || 0) * 0.22 + (B.sparking || 0) * 0.12 + WD.activeDrill().idx * 0.03 : S.sea ? bulletKick() : 1;          // how much wider you see
// ---------------------------------------------------------------- the fire that comes off you while the jetpack has you (not on the hook)
const LOCAL = new V(), ORES = [[1, .74, .2], [.25, .9, 1], [1, .3, .75], [.5, 1, .45]];
// the rock face in front of you (rockface.js), in the colours of the layer you are in
function rock(dt, z) {
  const D = B.drill, m = S.man, p = m.pitch; LOCAL.set(0, Math.cos(p), -Math.sin(p)); let c = rockC; if (D) { const f = FL.layerProgress(B.depth), hex = planetLayers(S.F.b?.key)[f.idx] || '#8a6f55', n = parseInt(hex.slice(1), 16), al = B.depth < 40 && M.near.al ? M.near.al : null; for (let i = 0; i < 3; i++) { const v = ((n >> (16 - 8 * i)) & 255) / 255, w = al ? al[i] * .8 + .05 : .09 + v * v * .62; c[i] += (w - c[i]) * ex(dt, 3); } }
  RF.update(dt, { on: !!D && !(B.pause > 0) && DG.under(m.pos) > .9, show: live() && !B.rope, speed: D?.speed || 0, rev: D?.rev || 0, jam: D?.jam || 0, hot: clamp((B.sparking || 0) + (B.pulling || 0) * .3 + (z > 4 ? .5 : 0), 0, 1), ore: D?.knot?.ore && D.knot.wait < .9, oreC: ORES[D ? FL.layerProgress(B.depth).idx % 4 : 0], tint: c, up: LOCAL });
}
const rockC = [.38, .3, .22];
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
let lowT, lowO = null, raceSig = '', cachedCols = null, cachedLayers = null;
function planetLayers(key) {
  let k = key || "earth";
  return k !== raceSig && (raceSig = k, cachedCols = layerColors(k), cachedLayers = layersFor(k)), cachedCols;
}
const rgbCache = new Map();
function tintHex(hex, k) {
  const ck = hex + '|' + k; let v = rgbCache.get(ck); if (v) return v;
  const n = parseInt(hex.slice(1), 16), r = clamp(((n >> 16) & 255) * k | 0, 0, 255), g = clamp(((n >> 8) & 255) * k | 0, 0, 255), b = clamp((n & 255) * k | 0, 0, 255);
  v = `rgb(${r},${g},${b})`; rgbCache.set(ck, v); return v;
}
function panel(dt, z) {
  if (!S.ui || document.body.classList.contains("hud-hidden")) {
    ui.map.classList.add("off"), ui.rope.classList.add("off");
    return;
  }
  let show = live() && (B.depth > 6 || B.rope && B.deepest > 6), done = B.done;
  ui.map.classList.toggle("off", !(show || done));
  let out = canRope(), low = !out && (lowT = (lowT ?? 0) - dt) < 0 ? (lowT = 0.5, lowO = JT.lowest()) : out ? lowO = null : lowO;
  if (ui.rope.classList.toggle("off", !low || !!B.rope), document.body.classList.toggle("burrow", out), low) {
    let k = label("impulse 9", "9"), t = `DIVE ${metres(low.d)}`;
    ui.key.textContent !== k && (ui.key.textContent = k);
    let w = ui.rope.lastElementChild;
    w.textContent !== t && (w.textContent = t);
  }
  if (ui.map.classList.contains("off") || (mapT -= dt) > 0) return;
  mapT = 0.08;
  let m = S.man, n = B.note, key = S.F.b?.key || "earth";
  planetLayers(key);
  let frac = FL.layerProgress(B.depth), Lcur = layerAt(key, frac.frac), layerTag = WD.activeDrill(), d = frac.idx >= 6 && frac.idx < 9, p = frac.idx === 9, n2 = n ? n.text : B.sparking > 0.25 ? `\u26A1 BREAKING INTO L${Math.min(10, frac.idx + 2)}!` : B.pulling > 0.25 ? "\u25BC GRAVITY PULL-DOWN" : `L${frac.idx + 1}/10 \xB7 ${Lcur.short}`;
  if (ui.head.textContent = n2, ui.head.style.color = n ? "#ffce54" : B.sparking > 0.25 ? "#ffe878" : B.pulling > 0.25 ? "#38f0ff" : p ? "#ff4b4b" : d ? "#ff8240" : "#eaf6ff", ui.map.classList.toggle("flash", !!n || B.sparking > 0.35), !show) {
    ui.depth.textContent = metres(done.km * 1e3), ui.speed.textContent = "", ui.rig.textContent = done.name, ui.way.textContent = "", draw(done.pts, done.R, true, null, null, key, 9);
    return;
  }
  let g = Math.round(clamp(frac.frac * 100, 0, 100));
  ui.depth.textContent = `\u25BC ${metres(B.depth)} (${g}%)`, ui.speed.textContent = B.drill ? `${metres(B.drill.speed)}/s` : "", ui.rig.textContent = `${layerTag.mk} ${layerTag.name}` + (layerTag.pull ? " \xB7 PULL" : "");
  let y = B.trail, v = 0;
  for (let L = 1; L < y.length; L++) v += y[L].p.distanceTo(y[L - 1].p);
  y.length && (v += y.at(-1).p.distanceTo(m.pos));
  let w2 = y[Math.max(0, y.length - 4)]?.p;
  if (w2) {
    let x = arrow(w2);
    ui.way.innerHTML = `<i style="transform:rotate(${x.a | 0}deg)">\u2191</i> EXIT ${metres(v * 1e3)}`;
  } else ui.way.textContent = "";
  let M = S.F.b.R, A = y.length && y[0].p.dot(m.pos) < 0, S2 = A ? B.depth : m.pos.length() * 1e3;
  ui.goal.textContent = frac.idx < 9 ? `NEXT L${frac.idx + 2}: ${metres(frac.distToNextM)}` : "\u2622 CORE NUKE", ui.loot.textContent = `${A ? "EXIT" : "CORE"} ${metres(S2)}`, ui.bar.style.width = `${g}%`, draw(y.map((x) => x.p).concat(m.pos), M, B.deepest > M * 1e3 * 0.02, m, y.map((x) => x.d).concat(B.depth), key, frac.idx);
}
// the map: renders ALL 10 unique planet layers (from layers.js) in BOTH whole-planet cross-section (10 concentric rings + crimson nuke core) and zoomed-in view (10 stacked horizontal strata bands + nuke dot)
function draw(P, R0, whole, you, depth, bodyKey = S.F.b?.key, curIdx = 0) {
  const c = ui.cv, g = ui.g, w = c.width, h = c.height; g.clearRect(0, 0, w, h); if (P.length < 1) return;
  const cols = planetLayers(bodyKey);
  const u = P[0].clone().normalize(), e = t2; let far = 0; for (const p of P) { t1.copy(p).addScaledVector(u, -p.dot(u)); if (t1.lengthSq() > far) { far = t1.lengthSq(); e.copy(t1); } } if (far < 1e-10) e.set(0, 1, 0).cross(u); e.normalize();
  const pulse = 0.5 + 0.5 * Math.sin(clock * 7.5);
  let xy, nx = w / 2, ny = h / 2;
  if (whole) {
    const r = Math.min(w, h) / 2 - 14, cx = w / 2, cy = h / 2, k = r / R0; xy = p => [cx + p.dot(e) * k, cy - p.dot(u) * k];
    nx = cx; ny = cy;
    // 10 crisp concentric colored layer rings (outer crust i=0 -> crimson red center i=9)
    for (let i = 0; i < 10; i++) {
      const ri = r * (1 - i * 0.088);
      const isCur = i === curIdx, isCore = i === 9;
      g.fillStyle = isCore ? '#8e0014' : tintHex(cols[i], isCur ? 1.0 : 0.44);
      g.beginPath(); g.arc(cx, cy, ri, 0, 7); g.fill();
      g.strokeStyle = isCur ? '#ffffff' : isCore ? '#ff3838' : 'rgba(255,255,255,0.20)';
      g.lineWidth = isCur ? 3.0 : isCore ? 2.2 : 1.0;
      g.stroke();
    }
    // Inner glowing crimson core halo
    const cg = g.createRadialGradient(cx, cy, 0, cx, cy, r * 0.22);
    cg.addColorStop(0, `rgba(255,40,40,${0.85 + pulse * 0.15})`);
    cg.addColorStop(0.55, 'rgba(210,8,20,0.45)');
    cg.addColorStop(1, 'rgba(120,0,10,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(cx, cy, r * 0.22, 0, 7); g.fill();
    g.strokeStyle = '#9ac6df'; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.setLineDash([3, 7]); g.strokeStyle = 'rgba(255,255,255,.26)'; g.beginPath(); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke(); g.setLineDash([]);
  } else {
    const x = P.map(p => Math.atan2(p.dot(e), p.dot(u)) * p.length() * 1000), y = depth.map(d => Math.max(0, d));
    const lo = Math.min(0, ...x), hi = Math.max(0, ...x), deep = Math.max(14, ...y) * 1.15;
    const top = 18, bot = h - 8, bandH = (bot - top) / 10;
    // 10 stacked horizontal strata bands matching the planet's 10 unique colors
    for (let i = 0; i < 10; i++) {
      const by = top + i * bandH, isCur = i === curIdx, isCore = i === 9;
      g.fillStyle = isCore ? '#8e0014' : tintHex(cols[i], isCur ? 0.96 : 0.42);
      g.fillRect(0, by, w, bandH + 0.5);
      if (isCur) {
        g.strokeStyle = '#ffffff'; g.lineWidth = 2;
        g.strokeRect(1, by + 1, w - 2, bandH - 2);
      } else {
        g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, by, w, 1);
      }
      // Subtle L1..L10 tick label on left edge
      g.fillStyle = isCur ? '#ffffff' : 'rgba(255,255,255,0.52)';
      g.font = '800 11px monospace'; g.textAlign = 'left';
      g.fillText(`L${i + 1}`, 6, by + bandH * 0.68);
    }
    // Glowing crimson bar wash over Layer 10
    const cg = g.createLinearGradient(0, bot - bandH * 1.4, 0, bot);
    cg.addColorStop(0, 'rgba(255,20,20,0)'); cg.addColorStop(1, `rgba(255,30,30,${0.55 + pulse * 0.25})`);
    g.fillStyle = cg; g.fillRect(0, bot - bandH * 1.4, w, bandH * 1.4);
    g.strokeStyle = '#7fd68a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, top); g.lineTo(w, top); g.stroke();
    nx = w / 2; ny = bot - bandH * 0.5;
    const k = Math.min((bot - top) / deep, (w - 56) / Math.max(14, hi - lo)), cx = w / 2 + 12 - (lo + hi) / 2 * k;
    let i = 0; xy = () => { const j = i++; return [cx + x[j] * k, top + y[j] * k]; };
  }
  const Q = P.map(xy), stroke = (col, width, dash, off = 0) => { g.strokeStyle = col; g.lineWidth = width; g.setLineDash(dash); g.lineDashOffset = off; g.beginPath(); Q.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.stroke(); g.setLineDash([]); };
  g.lineCap = g.lineJoin = 'round'; stroke('rgba(0,0,0,.75)', 11, []); stroke('#f26822', 6, []); if (you) stroke('#eafff0', 2.5, [5, 13], clock * 46 % 18);          // the dashes run toward the way out
  const dot = (q, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); };
  // Glowing nuke dot dead in the center of Layer 10
  dot([nx, ny], 11 + pulse * 4, `rgba(255,35,35,${0.28 + pulse * 0.2})`);
  dot([nx, ny], 6.5, '#ff2020');
  dot([nx, ny], 3, '#ffdf6e');
  dot(Q[0], 8, '#56f09a'); g.fillStyle = '#04140b'; g.font = '800 11px monospace'; g.textAlign = 'center'; g.fillText('⌂', Q[0][0], Q[0][1] + 4);
  if (you) { const q = Q.at(-1); if (whole) for (const p of WD.blips()) dot(xy(p), 3.5, '#ff3a6a'); dot(q, 7 + Math.sin(clock * 7) * 1.4, '#fff'); dot(q, 4, '#f26822'); } else dot(Q.at(-1), 8, '#ffce54');
}
// ----------------------------------------------------------------
export function init(w) {
  world = w;
  try {
    B.best = +localStorage.getItem(BEST) || 0;
  } catch {
  }
  let css = document.createElement("style");
  css.textContent = `#bdark{position:fixed;inset:0;pointer-events:none;opacity:0;--edge:24,12,4;background:radial-gradient(ellipse 72% 66% at 50% 52%,rgba(var(--edge),0) 28%,rgba(var(--edge),.72) 72%,rgba(var(--edge),.97) 100%)}
body:has(#bmap:not(.off)) #axes{visibility:hidden}
#bmap{position:fixed;right:var(--pad);top:12px;width:214px;z-index:6;pointer-events:none;background:rgba(5,11,20,.88);border:1px solid rgba(52,214,244,.34);border-radius:7px;padding:8px 9px 9px;font:600 9.5px/1.35 "JetBrains Mono",monospace;color:#bcd7e8;box-shadow:0 8px 26px rgba(0,0,0,.62)}
#bmap header{font-weight:800;letter-spacing:.1em;color:#eaf6ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px}#bmap.flash header{color:#ffce54;animation:bflash .34s steps(2,end) 4}@keyframes bflash{50%{opacity:.25}}
#bmap .d{display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 2px}#bmap .d b{font-size:17px;line-height:1.1;color:#eaf6ff;font-weight:800;font-variant-numeric:tabular-nums}#bmap .d span{color:#ffae5c;font-size:10px;font-weight:800}
#bmap .rig{font-size:9px;color:#62e8ff;letter-spacing:.06em;margin-bottom:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#bmap canvas{display:block;width:194px;height:148px;border-radius:4px;background:#071320;border:1px solid rgba(52,214,244,.16)}#bmap .w{margin-top:4px;color:#56f09a;font-weight:800;min-height:13px;font-size:9.5px}#bmap .w i{display:inline-block;font-style:normal;font-size:12px;line-height:11px}
#bmap u{display:block;height:5px;margin:4px 0 4px;background:#10263a;border-radius:3px;text-decoration:none;overflow:hidden}#bmap u i{display:block;height:100%;width:0;border-radius:3px;background:linear-gradient(90deg,#34d6f4,#f26822,#ff1e1e)}#bmap .f{display:flex;flex-wrap:nowrap;justify-content:space-between;gap:0 6px;color:#9dbdd0;white-space:nowrap;font-size:9px}#bmap .f span:first-child{color:#8ae6ff;font-weight:700}#bmap .f span+span{color:#ff9470;font-weight:700}
#rope{position:fixed;left:50%;bottom:54px;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:8px;padding:7px 14px;font:800 11px "JetBrains Mono",monospace;letter-spacing:.14em;color:#fff;background:rgba(242,104,34,.92);border:1px solid #ffb079;border-radius:6px;box-shadow:0 3px 0 #8a3509,0 6px 18px rgba(0,0,0,.5);cursor:pointer;white-space:nowrap}#rope kbd{font:inherit;letter-spacing:0;min-width:20px;text-align:center;background:rgba(0,0,0,.3);border-radius:3px;padding:0 4px}
body.hud-hidden #bmap,body.hud-hidden #rope{display:none!important}
.touch #rope{bottom:auto;top:96px}.touch #rope kbd{display:none}.touch #bmap{top:138px;right:auto;left:10px;width:156px;padding:5px}.touch #bmap canvas{width:144px;height:102px}.touch #bmap .d b{font-size:14px}.touch #bmap .f{display:none}
@media(max-height:660px){#bmap canvas{height:112px}}`, document.head.append(css);
  let dk = Object.assign(document.createElement("div"), { id: "bdark" });
  document.querySelector("#gl").after(dk);
  let el = Object.assign(document.createElement("div"), { id: "bmap", className: "off" });
  el.innerHTML = '<header></header><div class="d"><b></b><span></span></div><div class="rig"></div><canvas width="388" height="296"></canvas><div class="w"></div><u><i></i></u><div class="f"><span></span><span></span></div>';
  let rp = Object.assign(document.createElement("button"), { id: "rope", className: "off" });
  rp.innerHTML = "<kbd>9</kbd><span>DIVE BACK DOWN</span>", rp.dataset.a = "rope", rp.addEventListener("pointerdown", (e) => e.stopPropagation()), document.body.append(el, rp);
  let q = (s) => el.querySelector(s), f = el.querySelectorAll(".f span");
  ui = { dark: dk, map: el, rope: rp, key: rp.querySelector("kbd"), head: q("header"), depth: q(".d b"), speed: q(".d span"), rig: q(".rig"), cv: q("canvas"), g: q("canvas").getContext("2d"), way: q(".w"), bar: q("u i"), goal: f[0], loot: f[1] }, WD.init(w), FK.init(w), FL.init(w), JT.init(M.hud), w.hide.push(RF.init(w.scene, M.low)), M.mpx.bagged = w => note(`${(w?.name || 'RELIC').toUpperCase()}: IN YOUR BAG [I]`, 3.4), DH.init(w.scene, w.hide, () => window.AX?.action("hooktap"));
}
export const spare = () => { const g = new THREE.Group(); g.add(WD.spare(), FK.spare()); return g; };          // for warm.js
