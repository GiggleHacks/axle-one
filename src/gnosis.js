// gnosis.js v2.0 - Planet Gnosis: what comes for you, on top and in every cavern on the way down. All of it is one world: you get to the middle of his head by digging there, and by nothing else
import * as THREE from 'three';
import * as M from './main.js';
import { S, mpx, low, groundAt } from './main.js';
import * as snd from './audio.js';
import { bodies } from './ephem.js';
import * as DG from './dig.js';
import * as SG from './sentry.js';
import * as BD from './build.js';
import { MON, spawnMonster, spawnTreasureChest } from './monsters.js';
import { AR, spawnGroundDrop } from './arsenal.js';
import { shape } from './gnosis-head.js';
import * as DP from './gnosis-deep.js';
import * as LD from './gnosis-land.js';
import { bite } from './hollow.js';
import { order, wave, director, step, wiped, CROWD, HERD, tierPool } from './gnosis-waves.js';
const V = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V();
const SOUNDS = ['gn_amb', 'gn_water', 'gn_fish', 'gn_crystal', 'gn_shroom', 'gn_magic', 'gn_critter1', 'gn_critter2', 'gn_critter3', 'gn_horde_far', 'gn_wave', 'gn_roar1', 'gn_roar2', 'gn_barricade', 'gn_breach', 'gn_core_amb', 'gn_boom', 'gn_pulse', 'step_core1', 'step_core2', 'step_core3'];
let body = null, hud, world, banner, rev = null, visit = false, roarT = 20, critterT = 5, lifeT = 1, shaftT = 40, bitT = -9, safeT = 0, heart = false;
let D = director(), queue = [], tracked = [], scout = null, ord = null, pump = 0; const safe = new V(), safeH = new V(), deepAt = new V(), met = new Set(), done = new Set();          // met: the caverns you have set foot in. done: idols already touched
const onG = () => S.F.b === body && S.F.rot, afoot = () => S.mode === 'WALK' && !S.dead, cavern = () => DP.E.in, shaft = () => (S.under || 0) > 12 && DP.E.in < 0;          // shaft: in a hole of your own, with nothing but rock round you
const sfx = (n, v = .7, rate = 1) => snd.play(n, v, rate), heard = (p, far) => clamp(1 - p.distanceTo(S.man.pos) * 1000 / far, 0, 1), heal = n => { S.hp = Math.min(100, (S.hp ?? 100) + n); };
function launch(m, vz, name, v = .8) { m.vz = vz; m.air = true; sfx(name, v, .9 + R() * .25); }
function topWalls(m) {
  let n = null; for (const o of LD.items) { if (!o.solid) continue; const reach = (o.r + .34) / 1000; if (o.p.distanceToSquared(m.pos) > (reach + .004) ** 2) continue; const up = t1.copy(m.pos).normalize(), d = t2.copy(m.pos).sub(o.p); d.addScaledVector(up, -d.dot(up)); const l = d.length(); if (l < reach && l > 1e-7) { d.divideScalar(l); m.pos.addScaledVector(d, reach - l); n = d.clone(); } }
  return n;
}
function sing(o) { const t = S.time; if (t - o.used < .8) return; o.used = t; sfx('gn_crystal', .8, o.note || .8 + R() * .5); }
const seed = (p, tier) => { const pool = tierPool(AR.list, tier), i = pool[R() * pool.length | 0], w = AR.by[i]; if (w) spawnGroundDrop(w.idx ?? i, w.ammo, p, '', false); };
const near = (p, d = .003) => { const up = p.clone().normalize(), a = new V(0, 1, 0).cross(up).normalize(), b = new V().crossVectors(up, a), t = R() * 6.283, q = p.clone().addScaledVector(a, Math.cos(t) * d).addScaledVector(b, Math.sin(t) * d); return q.setLength(groundAt(q)); };
function idol(o) {
  done.add(o.key); sfx('gn_magic', .9, .7 + R() * .6); const k = R() * 3 | 0;
  if (k === 0) { heal(100); hud.toast('The idol is warm', 'You feel whole again.', 'good'); }
  else if (k === 1) { launch(S.man, 620, 'gn_shroom'); hud.toast('The idol laughs', 'Up you go.'); }
  else if (AR.ready) { seed(near(o.p, .002), 3); hud.toast('The idol gives', 'Something rare lies at its feet.', 'good'); }
}
function usable() {
  if (!onG() || S.mode !== 'WALK' || S.dead || S.hop || S.car || S.under > 5) return null; const m = S.man;
  for (const o of LD.items) {
    if (!['crate', 'singer', 'idol'].includes(o.kind) || o.p.distanceTo(m.pos) * 1000 > o.r + 1.8) continue;
    if (o.kind === 'singer') return { label: 'STRIKE THE CRYSTAL', use: () => { o.used ??= -9; sing(o); } };
    if (o.kind === 'idol') { if (done.has(o.key)) continue; return { label: 'TOUCH THE IDOL', use: () => idol(o) }; }
    return AR.ready ? { label: 'OPEN THE CRATE', use: () => { LD.used.add(o.key); LD.items.splice(LD.items.indexOf(o), 1); LD.relay(); snd.play('clang', .6, 1.4); seed(near(o.p, .0012), R() < .3 ? 3 : 2); } } : null;
  }
  return null;
}

// ---------------------------------------------------------------- what comes for you
function put(n, a = 45, b = 105) {          // where a newcomer turns up: a ring round you, on top or on the floor of the cavern you are in. null: no room for anybody
  const m = S.man; if (cavern() >= 0) return DP.spot(m.pos, a, Math.min(b, 95), R); if (S.under > 5) return null; return near(m.pos, (a + R() * (b - a)) / 1000);
}
function bring(def, p, o) { if (!def || !p) return null; const u = spawnMonster(def, p, o); if (u) { u.gn = 1; if (o?.wave) tracked.push(u); } return u; }
function reset() { D = director(); queue = []; tracked = []; scout = null; }
function fight(dt) {
  if (!MON.ready || !MON.list.length) return; ord ||= order(MON.list); const m = S.man;
  if (tracked.some(u => !u.dead && !MON.live.includes(u))) { wiped(D); queue = []; tracked = []; scout = null; }          // swept away: you died, or left
  tracked = tracked.filter(u => MON.live.includes(u)); const alive = tracked.filter(u => !u.dead);
  if (!afoot()) return;
  if (D.phase === 'scout' && !scout && !tracked.length) D.phase = 'peace';          // nowhere to put the visitor yet: try again
  const ev = step(D, dt, { landed: true, hurt: !!scout && (scout.dead || scout.hp < scout.maxHp), left: alive.length + queue.length, R });
  if (ev === 'scout') {
    const def = MON.list[ord.find(i => !MON.list[i].fly) ?? ord[0]], p = cavern() >= 0 ? put(def, 20, 40) : near(m.pos.clone().addScaledVector(m.h, .028), .001); scout = bring(def, p, { wave: true });
    if (scout) { Object.assign(scout, { beh: 'passive', hostile: false, tame: true }); def.s?.see && snd.playUrl(def.s.see, .5); hud.toast('Something is watching you', 'Just the one. So far.'); }
  } else if (ev === 'far') { sfx('gn_horde_far', 1); hud.toast('Far off, something answers', 'A lot of somethings. Build while you can.'); setTimeout(() => sfx('gn_roar1', .35, .7), 4000); }
  else if (ev === 'wave') { queue = wave(ord, D.wave).map(i => MON.list[i]); scout = null; sfx('gn_wave', .9); S.shake = Math.max(S.shake, 1.2); hud.toast(`WAVE ${D.wave + 1}`, `${queue.length} of them, some you have not met.`); }
  else if (ev === 'clear') { snd.play('ev_clear', .8); hud.toast('They have stopped coming', 'For now.', 'good'); if (D.wave % 2 === 0) spawnTreasureChest(); }
  if (D.phase === 'fight') {
    if (queue.length && (pump -= dt) <= 0 && alive.length < (low ? CROWD * .45 : CROWD)) { pump = .7; for (let i = 0; i < 4 && queue.length; i++) { const def = queue.shift(), at = put(def, 40, 95); if (!at) { queue.unshift(def); break; } bring(def, at, { forceHostile: true, wave: true, hpMul: .35 + Math.min(.65, D.wave * .07), spdMul: 1 + D.wave * .03 }); } }
    if ((roarT -= dt) <= 0 && alive.length) { roarT = 9 + R() * 14; sfx(R() < .5 ? 'gn_roar1' : 'gn_roar2', .25 + .5 * heard(alive[0].p, 120), .8 + R() * .3); }
    for (const u of alive) if (u.p.distanceTo(m.pos) > .22) { const at = put(u.def); if (at) u.p.copy(at); }
  }
}
function banners() {
  const text = D.phase === 'fight' ? `WAVE ${D.wave + 1} · ${tracked.filter(u => !u.dead).length + queue.length} LEFT` : D.phase === 'alarm' ? 'THEY ARE COMING' : D.phase === 'rest' ? `NEXT WAVE IN ${Math.ceil(D.t)}` : '';
  banner.textContent = text; banner.style.display = text && onG() ? 'block' : 'none';
}
// between and during the waves the place is alive: herds that mind their own business, and now and then something that does not
const fits = (d, o) => o ? o.hab.includes(d.hab) && o.kinds.includes(d.kind) : d.hab !== 'ultra_rare';
function life(dt) {
  if (!MON.ready || !MON.list.length || !afoot() || S.hop || (lifeT -= dt) > 0) return; const k = cavern(), o = k >= 0 ? DP.LAYERS[k] : null, m = S.man; lifeT = .35; if (shaft()) return; const loose = MON.live.filter(u => u.gn && !u.wave && !u.dead), tame = loose.filter(u => !u.hostile), wild = loose.length - tame.length;
  for (const u of loose) if (u.p.distanceTo(m.pos) > .19) u.gone = 1;          // walked out of sight: somebody nearer takes its place
  const cap = HERD.tame * (low ? .5 : 1), rough = D.phase === 'fight' ? 0 : HERD.wild * (low ? .5 : 1);
  if (tame.length < cap) { const L = MON.list.filter(d => fits(d, o) && d.beh !== 'aggressive' && d.beh !== 'charger' && d.hp < 420), def = L[R() * L.length | 0], p = put(def, tame.length < 12 ? 14 : 30, tame.length < 12 ? 45 : 100); if (p) for (let i = 0, n = def.hp > 200 ? 1 + (R() * 2 | 0) : 3 + (R() * 5 | 0); i < n; i++) { const u = bring(def, near(p, .002 + R() * .006), {}); if (u) { u.beh = 'indifferent'; u.hostile = false; u.tame = true; } } lifeT = 1.2; }
  else if (wild < rough) { const L = MON.list.filter(d => fits(d, o) && d.hp < 320), def = L[R() * L.length | 0]; bring(def, put(def, 55, 110), { forceHostile: true, hpMul: .7 }); lifeT = 4 + R() * 5; }
}
function burrowers(dt) {          // they hear you dig, and come through the wall
  if (!shaft() || !afoot() || !MON.ready || (shaftT -= dt) > 0) return; shaftT = 32 + R() * 38; const m = S.man, o = DP.LAYERS[DP.E.near], L = MON.list.filter(d => d.h < 2.6 && !d.fly && o.hab.includes(d.hab)); if (!L.length || !DG.near(m.pos, .002)) return; const def = L[R() * L.length | 0]; let n = 0;
  for (let i = 0; i < 12 && n < 3; i++) { const p = near(m.pos, .003 + R() * .009); if (Math.abs(p.length() - m.pos.length()) < .012 && bring(def, p, { forceHostile: true, hpMul: .6 })) n++; } if (n) { sfx('gn_roar2', .5, 1.2); snd.play('crumble', .7, 1.2); hud.toast('Something heard you digging', `${def.name}${n > 1 ? ', and not alone' : ''}`); }
}
// monsters.js has moved n from `was` in a straight line. In the caverns there are pillars, everywhere there are your barricades to get through
function steer(n, was, dt) {
  if (!onG() || n.dead) return; if (n.gone) { n.p.copy(was).setLength(90); return; }
  if (S.under > 5) {
    const up = t1.copy(was).normalize().clone(), bad = p => { const g = groundAt(p); return g - was.length() > (n.fly ? .03 : .007) || DG.rock(t2.copy(p).setLength(g + .0012)); };
    if (bad(n.p)) { const d = n.p.clone().sub(was); d.addScaledVector(up, -d.dot(up)); n.side ||= R() < .5 ? 1 : -1; const c = new V().crossVectors(up, d).multiplyScalar(n.side); n.p.copy(was).add(c); if (bad(n.p)) { n.p.copy(was); n.side *= -1; n.yaw += 2; } }          // sidle round it
  }
  if (!n.hostile) return; const blocked = BD.creatureWall(n.p, Math.min(n.r, 1.6)); if (!blocked) { n.gnaw = .4; return; }
  if ((n.gnaw = (n.gnaw ?? .4) - dt) > 0) return; n.gnaw = 1.1; let q = null, d = (n.r + 3) / 1000;
  for (const b of BD.B.pieces) { const k = b.p.distanceTo(n.p); if (k < d && b.hp > 0 && !b.far) { d = k; q = b; } }
  if (q) { n.anim = 'a'; n.fi = n.ft = 0; BD.struck(q, q.p.clone(), q.p.clone().sub(n.p).normalize(), 3 + n.maxHp * .01); snd.play('gn_barricade', .7 * heard(q.p, 60), .85 + R() * .3); }
}

// ---------------------------------------------------------------- the way down
function arrived(k) {          // your feet are on the floor of a cavern for the first time
  met.add(k); const o = DP.LAYERS[k], m = S.man; hud.toast(o.name, o.say, 'good'); sfx('gn_breach', .8, 1 - k * .05); if (AR.ready) for (let i = 0; i < 2; i++) seed(near(m.pos, .004 + i * .002), k < 2 ? 2 : 3);
  if (D.phase === 'peace') D.t = Math.min(D.t, 25); else if (D.phase === 'rest') D.t = Math.min(D.t, 12); shaftT = 40;
}
function ground(dt) {          // on foot
  const m = S.man, k = cavern(); if (!m.air && (safeT -= dt) < 0 && S.under > 12) { safeT = 1; safe.copy(m.pos); safeH.copy(m.h); }
  if (k >= 0 && !m.air && !met.has(k)) arrived(k);
  if (!heart && m.pos.length() < .3 && !m.air) { heart = true; hud.toast('THE VERY CENTRE OF HIS HEAD', 'Nobody told you to come here. You dug.', 'good'); sfx('gn_boom', .9); if (AR.ready) for (let i = 0; i < 5; i++) seed(near(m.pos, .002 + i * .0008), 3); spawnTreasureChest(); }
  if (S.under < 3) for (const o of LD.items) { if (o.kind !== 'bounce' && o.kind !== 'geyser') continue; if (m.air && m.vz > 60 || o.p.distanceTo(m.pos) * 1000 > o.r + .2) continue; if (o.kind === 'bounce') launch(m, 480, 'gn_shroom'); else { launch(m, 620, 'gn_water', .6); M.gun.S.smoke(o.p, 7, 2.5, .6); } break; }
}
// down there the lights bleed into the dark, as far as the bloom lets them
function shine(on) { const b = M.env?.comp?.passes.find(q => q.strength !== undefined); if (b) [b.strength, b.radius, b.threshold] = on ? [.3, .5, 1] : [.13, .45, 1.5]; }
// the long echo of a great hollow: what you fire and break comes back off the far wall
function reverb(on) {
  if (on && !rev) { const o = snd.out('sfx'), g = snd.graph(); if (!o || !g.master) return; const ac = o.ac, n = ac.sampleRate * 3.4 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = Math.floor(ac.sampleRate * .03); i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 3.2 * .6 + (R() < .0004 ? (R() - .5) * (1 - i / n) * 3 : 0); }          // glints off the crystals
    const conv = ac.createConvolver(), wet = ac.createGain(); conv.buffer = b; wet.gain.value = .32; o.to.connect(conv); conv.connect(wet); wet.connect(g.master); rev = { o, conv, wet }; }
  else if (!on && rev) { try { rev.o.to.disconnect(rev.conv); rev.wet.disconnect(); } catch { } rev = null; }
}
function sounds(on) { const c = on && cavern() >= 0; snd.loop('gn_core_amb', c ? .6 : 0); snd.loop('gn_amb', on && !c && S.navAlt < 1 ? (S.under > 10 ? .2 : .45) : 0); }
function leave() { visit = false; reset(); DP.hide(world, DG.D.mat); LD.group.visible = false; LD.forget(); done.clear(); met.clear(); heart = false; delete body.d.step; reverb(false); shine(false); banners(); }
let echo = false;
export function init(h, w) {
  hud = h; world = w; body = bodies.gnosis; body.d.shape = shape; LD.init(w.scene); DP.init(w.scene, body);
  banner = document.createElement('div'); banner.style.cssText = 'position:fixed;left:50%;top:106px;transform:translateX(-50%);display:none;pointer-events:none;font:700 15px/1.4 system-ui,sans-serif;letter-spacing:.12em;color:#ffd9f4;text-shadow:0 0 12px #c030b0,0 1px 2px #000;z-index:5'; document.body.appendChild(banner);
  const walls = mpx.walls, what = mpx.what, car = mpx.car, home = mpx.home, gee = mpx.gee;
  mpx.walls = (m, ...a) => { const n = walls?.(m, ...a); return onG() && !(S.under > 5) && topWalls(m) || n; };
  mpx.what = L => { const u = usable(); if (u) { L.push(['F', u.label, 'act']); return true; } return what?.(L) || false; };
  mpx.car = () => { const u = usable(); if (u) { u.use(); return true; } return car?.() || false; };
  mpx.home = p => { const own = home?.(p); if (own || !onG() || !(deepAt.lengthSq() > 0) || !(safe.lengthSq() > 0)) return own; return { p: safe.clone().addScaledVector(safeH, -.0024), h: safeH.clone() }; };          // whoever dies down there gets up again down there, not at the top of half an hour of digging
  mpx.gee = (p, g) => { if (!onG() || !(S.under > 20)) return gee ? gee(p, g) : g; const l = p.length(); return g / (S.under > 500 ? clamp(l / body.R, .02, 1) : 1) * clamp(l / .15, .08, 1.35); };          // his head is heavy in the middle: you fall as fast at the bottom as at the top
  MON.calm = () => onG(); MON.move = steer; D.phase = 'idle';
  DG.D.max = b => b === body ? 4000 : 0;
  DG.D.size = (b, p, k, deep) => { if (b !== body) return undefined; const dt = S.time - bitT, r = bite(k, deep * 1000, DP.E.L.length ? DP.clearance(p) : 1e9, world.planets.get(body)?.terrain(p) / body.R || 1, dt) / 1000; bitT = S.time; return r; };
  DG.D.tint = b => b === body && S.under > 4 ? DP.tint() : null;
}
export function update(dt) {
  if (!hud) return;
  if (!onG()) { if (visit) leave(); sounds(false); return; }
  if (!visit) { visit = true; snd.preload(SOUNDS); safe.set(0, 0, 0); }
  const m = S.man, planet = world.planets.get(body), out = S.mode === 'WALK' || S.mode === 'EVA'; if (!planet) return; if (out && !S.dead) S.under > 12 ? deepAt.copy(m.pos) : deepAt.set(0, 0, 0);
  if (S.navAlt < 3 || S.under > 0) { const c = DP.update(dt, out ? m.pos : S.pos, planet, world, DG.D.mat); if (c && c.now >= 0 !== echo) { echo = c.now >= 0; reverb(echo); shine(echo); if (echo) body.d.step = 'core'; else delete body.d.step; } }
  LD.group.visible = S.navAlt < 1.5 && S.under < 25; if (LD.group.visible) LD.update(dt, afoot() ? m.pos : M.camF, body, planet, body.q, Math.max(0, S.under || 0));
  if (afoot() && !S.car && !S.hop) { ground(dt); burrowers(dt); life(dt); }
  if (cavern() >= 0 && (critterT -= dt) < 0) { critterT = 5 + R() * 9; sfx(`gn_critter${1 + (R() * 3 | 0)}`, .3, .8 + R() * .4); }
  if (!shaft()) fight(dt); banners(); sounds(true);
  for (const u of MON.live) if (u.mat.uniforms.uLit) u.mat.uniforms.uLit.value = Math.max(.85, u.mat.uniforms.uLit.value);
}
export const dbg = { get director() { return D; }, get queue() { return queue; }, deep: DP, land: LD, hurry() { D.t = .1; } };
