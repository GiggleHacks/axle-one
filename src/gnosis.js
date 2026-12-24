// gnosis.js v1.0 - Planet Gnosis: the way down through its layers, the sealed room, the hollow core, and what comes for you there and on top
import * as THREE from 'three';
import * as M from './main.js';
import { S, mpx, low, groundAt } from './main.js';
import * as snd from './audio.js';
import { bodies, dirOf } from './ephem.js';
import * as DG from './dig.js';
import * as SG from './sentry.js';
import * as BD from './build.js';
import { MON, spawnMonster, spawnTreasureChest } from './monsters.js';
import { AR, spawnGroundDrop } from './arsenal.js';
import { shape } from './gnosis-head.js';
import * as CV from './cave.js';
import * as LD from './gnosis-land.js';
import { flow, floor, push, solid, base, ceiling, water, centre, cellOf, HALF, ANTE, DOOR, TOWER, THICK } from './cave-maze.js';
import { order, wave, director, step, wiped, STRATA, SEAL_AT, stratumAt, tierPool } from './gnosis-waves.js';
const V = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V();
let body = null, RC = 0;          // set in init, once the worlds exist. RC: km from the middle of the planet to the floor of the core
const CN = dirOf(80, 20, new V()), EX = new V(0, 1, 0).cross(CN).normalize(), NZ = new V().crossVectors(EX, CN), basisQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(EX, CN, NZ));
const SOUNDS = ['gn_amb', 'gn_water', 'gn_fish', 'gn_crystal', 'gn_shroom', 'gn_magic', 'gn_critter1', 'gn_critter2', 'gn_critter3', 'gn_horde_far', 'gn_wave', 'gn_roar1', 'gn_roar2', 'gn_barricade', 'gn_breach', 'gn_core_amb', 'gn_boom', 'gn_pulse', 'gn_chime', 'step_core1', 'step_core2', 'step_core3'];
let hud, world, banner, rig = null, drill = null, fuse = null, rev = null, went = new V(), view = 3;
let visit = false, inside = false, deepest = 0, seededCore = false, seededTop = false, pulse = 0, splashed = false, critterT = 0, roarT = 20, fishT = 8;
let D = director(), queue = [], tracked = [], scout = null, ord = null, pump = 0, flows = new Map();
const done = new Set();          // idols already touched
const onG = () => S.F.b === body && S.F.rot, deep = p => { const l = p.length(); return l > body.R * .3 && l < body.R * .75; }, afoot = () => S.mode === 'WALK' && !S.dead;
export function local(p) { const l = p.length(), f = RC / p.dot(CN); return { x: p.dot(EX) * f * 1000, z: p.dot(NZ) * f * 1000, y: l * (1 - f) * 1000 }; }          // core metres
export function at(x, y, z, o = new V()) { o.copy(CN).multiplyScalar(RC).addScaledVector(EX, x / 1000).addScaledVector(NZ, z / 1000); const l = o.length(); return o.multiplyScalar((l + y / 1000) / l); }          // and back to the planet's own km
const terrain = p => world.planets.get(body)?.terrain(p) || body.R, fade = () => { const f = document.querySelector('#fade'); if (!f) return; f.style.opacity = 1; setTimeout(() => f.style.opacity = 0, 320); };
const sfx = (n, v = .7, rate = 1) => snd.play(n, v, rate), heard = (p, far) => clamp(1 - p.distanceTo(S.man.pos) * 1000 / far, 0, 1), heal = n => { S.hp = Math.min(100, (S.hp ?? 100) + n); };

// ---------------------------------------------------------------- moving about
function launch(m, vz, name, v = .8) { m.vz = vz; m.air = true; sfx(name, v, .9 + R() * .25); }
function caveWalls(m) {
  const L = local(m.pos); let [x, z] = push(CV.C, L.x, L.z, L.y, .34), y = L.y; const top = ceiling(x, z) - 2;
  if (y > top) { y = top; if (m.vz > 0) m.vz = 0; }
  const w = water(CV.C, x, z), in_ = w && y < w.surf - .2; if (in_) { m.v?.multiplyScalar(.985); if (!splashed) snd.splash(.5); } splashed = in_;
  if (Math.hypot(x - L.x, z - L.z) < 1e-4 && y === L.y) return null;
  const from = t2.copy(m.pos).clone(); at(x, y, z, m.pos); return m.pos.clone().sub(from).normalize();
}
function topWalls(m) {
  let n = null; for (const o of LD.items) { if (!o.solid) continue; const reach = (o.r + .34) / 1000; if (o.p.distanceToSquared(m.pos) > (reach + .004) ** 2) continue; const up = t1.copy(m.pos).normalize(), d = t2.copy(m.pos).sub(o.p); d.addScaledVector(up, -d.dot(up)); const l = d.length(); if (l < reach && l > 1e-7) { d.divideScalar(l); m.pos.addScaledVector(d, reach - l); n = d.clone(); } }
  return n;
}
function arrive(x, y, z, face) {          // set down somewhere in the core, looking along face
  const m = S.man; at(x, y, z, m.pos); const up = t1.copy(m.pos).normalize(); m.h.copy(face).addScaledVector(up, -face.dot(up)).normalize(); m.dir?.copy(m.h); m.face?.copy(m.h); m.v.set(0, 0, 0); m.vz = m.mv = 0; m.air = true; m.jt = 0; m.pitch = 0; m.tb = null; S.cut = true; fade();
}
export function breach() {
  if (!onG() || !afoot()) return; went.copy(S.man.pos); drill = null; CV.build(world.scene);
  arrive(HALF + 20, base(HALF, 0) + 6, 3, t2.copy(EX).negate()); sfx('gn_breach', 1); S.shake = 2;
  hud.toast(CV.C.open ? 'Back in the hollow' : 'The ground gives way', CV.C.open ? '' : 'Something vast is breathing behind that membrane. Blow it open.', 'good');
}
const exitPoint = () => { const up = went.clone().normalize(), side = new V().crossVectors(up, EX).normalize(), p = went.clone().addScaledVector(side, .025); return p.setLength(terrain(p) + .001); };
export function climb() { const m = S.man; fuse = null; m.pos.copy(exitPoint()); m.v.set(0, 0, 0); m.vz = 0; m.air = true; m.tb = null; S.cut = true; fade(); sfx('gn_breach', .5, 1.4); }
export function rupture() {
  if (CV.C.open) return; CV.burst(); fuse = null; sfx('gn_boom', 1); snd.play('bd_explode2', .8, .6); S.shake = 3;
  for (let i = 0; i < 7; i++) { const p = at(HALF + (R() - .5) * 2, base(HALF, 0) + 1 + R() * 7, (R() - .5) * DOOR * 2); M.gun.S.boom(p, t1.copy(p).normalize().clone(), 1 + R() * 2); }
  hud.toast('THE SEAL IS BROKEN', 'The middle of his head is hollow, and it is alive.', 'good');
}

// ---------------------------------------------------------------- things to do
function sing(o) { const t = S.time; if (t - o.used < .8) return; o.used = t; sfx('gn_crystal', .8, o.note || .8 + R() * .5); }
function chime(o) { const t = S.time; if (t - o.used < 1.5) return; o.used = t; sfx('gn_chime', .7, o.note); sfx('gn_magic', .35, o.note); heal(8); }
const seed = (p, tier) => { const pool = tierPool(AR.list, tier), i = pool[R() * pool.length | 0], w = AR.getWeapon(i); if (w) spawnGroundDrop(w.idx, w.ammo, p, '', false); };
const near = (p, d = .003) => { const up = p.clone().normalize(), a = new V(0, 1, 0).cross(up).normalize(), b = new V().crossVectors(up, a), t = R() * 6.283, q = p.clone().addScaledVector(a, Math.cos(t) * d).addScaledVector(b, Math.sin(t) * d); return q.setLength(groundAt(q)); };
function idol(o) {
  done.add(o.key); sfx('gn_magic', .9, .7 + R() * .6); const k = R() * 3 | 0;
  if (k === 0) { heal(100); hud.toast('The idol is warm', 'You feel whole again.', 'good'); }
  else if (k === 1) { launch(S.man, 620, 'gn_shroom'); hud.toast('The idol laughs', 'Up you go.'); }
  else if (AR.ready) { seed(near(o.p, .002), 3); hud.toast('The idol gives', 'Something rare lies at its feet.', 'good'); }
}
function usable() {
  if (!onG() || S.mode !== 'WALK' || S.dead || S.hop || S.car) return null; const m = S.man;
  if (drill) return { label: `DRILLING… ${Math.ceil(drill.t)}`, use: () => { } };
  if (deep(m.pos)) {
    const L = local(m.pos);
    if (L.x > HALF) { if (!CV.C.open && L.x < HALF + 14) return fuse ? { label: `STAND BACK… ${Math.ceil(fuse.t)}`, use: () => { } } : { label: 'PLANT THE CHARGES', use: () => { fuse = { t: 8 }; snd.play('t_set', .9); hud.toast('Charges set', 'Eight seconds. Or just keep shooting it.'); } }; return L.x >= ANTE.x1 - 8 ? { label: 'CLIMB BACK TO THE SURFACE', use: climb } : null; }
    for (const s of CV.singers) if (Math.hypot(L.x - s.x, L.z - s.z) < 3.2) return { label: 'MAKE IT SING', use: () => sing(s) };
    return null;
  }
  if (rig && rig.p.distanceTo(m.pos) < .0042) return { label: 'DRILL DOWN INTO GNOSIS', use: () => { drill = { t: 4.5, n: 0 }; hud.toast('Drilling', 'Stay close. It is loud down there.'); } };
  for (const o of LD.items) {
    if (!['crate', 'singer', 'idol'].includes(o.kind) || o.p.distanceTo(m.pos) * 1000 > o.r + 1.8) continue;
    if (o.kind === 'singer') return { label: 'STRIKE THE CRYSTAL', use: () => { o.used ??= -9; sing(o); } };
    if (o.kind === 'idol') { if (done.has(o.key)) continue; return { label: 'TOUCH THE IDOL', use: () => idol(o) }; }
    return AR.ready ? { label: 'OPEN THE CRATE', use: () => { LD.used.add(o.key); LD.items.splice(LD.items.indexOf(o), 1); LD.relay(); snd.play('clang', .6, 1.4); seed(near(o.p, .0012), 1); seed(near(o.p, .0016), R() < .3 ? 3 : 2); } } : null;
  }
  return null;
}
function shot(p, k) {          // a rocket or worse went off at p
  if (!onG() || !deep(p) || CV.C.open) return; const L = local(p); if (Math.abs(L.x - HALF) > 5 || Math.abs(L.z) > DOOR + 2 || Math.abs(L.y - CV.SEAL.y) > 8) return;
  CV.SEAL.hp -= k === 2 || k === 12 ? 1 : 2; S.shake = Math.max(S.shake, 1); sfx('gn_pulse', 1, 1.5); if (CV.SEAL.hp <= 0) rupture();
}

// ---------------------------------------------------------------- what comes for you
function put(n) {          // where a newcomer turns up: a ring out on top, one of the three throats below
  const m = S.man;
  if (deep(m.pos)) { const mouths = [0, 2, 3], [cx, cz] = CV.C.m.mouths[mouths[R() * 3 | 0]], [x, z] = centre(CV.C.m, cx, cz), a = x + (R() - .5) * 9, b = z + (R() - .5) * 9; return at(a, base(a, b) + (n?.fly ? 3 : .2), b); }
  return near(m.pos, .07 + R() * .06);
}
function bring(def, p, o) { const u = spawnMonster(def, p, o); if (u) { u.gn = 1; tracked.push(u); } return u; }
function reset() { D = director(); queue = []; tracked = []; scout = null; }
function fight(dt) {
  if (!MON.ready || !MON.list.length) return; ord ||= order(MON.list); const m = S.man;
  if (tracked.some(u => !u.dead && !MON.live.includes(u))) { wiped(D); queue = []; tracked = []; scout = null; }          // swept away: you died, or left
  tracked = tracked.filter(u => MON.live.includes(u)); const alive = tracked.filter(u => !u.dead);
  if (!afoot()) return;
  if (D.phase === 'scout' && !scout && !tracked.length) D.phase = 'peace';          // nowhere to put the visitor yet: try again
  const ev = step(D, dt, { landed: true, hurt: !!scout && (scout.dead || scout.hp < scout.maxHp), left: alive.length + queue.length, R });
  if (ev === 'scout') {
    const def = MON.list[ord.find(i => !MON.list[i].fly) ?? ord[0]], p = deep(m.pos) ? put(def) : m.pos.clone().addScaledVector(m.h, .028); scout = bring(def, p, { wave: true });
    if (scout) { Object.assign(scout, { beh: 'passive', hostile: false, tame: true }); def.s?.see && snd.playUrl(def.s.see, .5); hud.toast('Something is watching you', 'Just the one. So far.'); }
  } else if (ev === 'far') { sfx('gn_horde_far', 1); hud.toast('Far off, something answers', 'A lot of somethings. Build while you can.'); setTimeout(() => sfx('gn_roar1', .35, .7), 4000); }
  else if (ev === 'wave') { queue = wave(ord, D.wave).map(i => MON.list[i]); scout = null; sfx('gn_wave', .9); S.shake = Math.max(S.shake, 1.2); hud.toast(`WAVE ${D.wave + 1}`, `${queue.length} of them, some you have not met.`); }
  else if (ev === 'clear') { snd.play('ev_clear', .8); hud.toast('They have stopped coming', 'For now.', 'good'); if (D.wave % 3 === 0) spawnTreasureChest(); }
  if (D.phase === 'fight') {
    if (queue.length && (pump -= dt) <= 0 && alive.length < (low ? 14 : 26)) { pump = .9; for (let i = 0; i < 3 && queue.length; i++) { const def = queue.shift(); bring(def, put(def), { forceHostile: true, wave: true, hpMul: .35 + Math.min(.65, D.wave * .07), spdMul: 1 + D.wave * .03 }); } }
    if ((roarT -= dt) <= 0 && alive.length) { roarT = 9 + R() * 14; sfx(R() < .5 ? 'gn_roar1' : 'gn_roar2', .25 + .5 * heard(alive[0].p, 120), .8 + R() * .3); }
    for (const u of alive) if (u.p.distanceTo(m.pos) > .32) u.p.copy(put(u.def));
  }
}
function banners() {
  const text = D.phase === 'fight' ? `WAVE ${D.wave + 1} · ${tracked.filter(u => !u.dead).length + queue.length} LEFT` : D.phase === 'alarm' ? 'THEY ARE COMING' : D.phase === 'rest' ? `NEXT WAVE IN ${Math.ceil(D.t)}` : '';
  banner.textContent = text; banner.style.display = text && onG() ? 'block' : 'none';
}
// monsters.js has moved n from `was` in a straight line. Down in the core they go round the walls, and everywhere they have your barricades to get through
function steer(n, was, dt) {
  if (!onG() || n.dead) return;
  if (deep(n.p) && deep(S.man.pos)) {
    const Mz = CV.C.m, a = local(was), me = local(S.man.pos); let goal = me, far = Math.hypot(me.x - a.x, me.z - a.z);
    for (const s of SG.here()) { if (!deep(s.p)) continue; const q = local(s.p), d = Math.hypot(q.x - a.x, q.z - a.z); if (d < 45 && d < far * .7) { goal = q; far = d; } }
    let x = a.x, z = a.z, tx = goal.x, tz = goal.z; const door = goal.x > HALF, east = cellOf(Mz, HALF - 2, 0);
    if (a.x > HALF - THICK) { if (!door) { tx = HALF - 4; tz = 0; if (Math.abs(a.z) > DOOR - 1) tx = a.x; } }
    else {
      const to = door ? east : cellOf(Mz, goal.x, goal.z), from = cellOf(Mz, a.x, a.z);
      if (from !== to) { let next = flows.get(to); if (!next) { if (flows.size > 60) flows.clear(); flows.set(to, next = flow(Mz, to)); } const k = next[from]; if (k >= 0) [tx, tz] = centre(Mz, k % Mz.n, k / Mz.n | 0); }
      else if (door && CV.C.open) { tx = HALF + 4; tz = 0; }
    }
    const r = Math.min(n.r, 2.4), reach = n.def.rng ? 10 : n.r + 1.2, l = Math.hypot(tx - a.x, tz - a.z), sp = Math.min(l, n.spd * (n.beh === 'charger' ? 1.25 : 1) * dt);
    if (n.hostile && far > reach && l > .05) { const dx = (tx - a.x) / l * sp, dz = (tz - a.z) / l * sp; [x, z] = push(CV.C, a.x + dx, a.z + dz, a.y, r); if (Math.hypot(x - a.x, z - a.z) < sp * .3) [x, z] = push(CV.C, a.x - dz, a.z + dx, a.y, r); }          // stuck on something: sidle round it
    else [x, z] = push(CV.C, x, z, a.y, r);
    at(x, a.y, z, n.p);
  }
  if (!n.hostile) return; const blocked = BD.creatureWall(n.p, Math.min(n.r, 1.6)); if (!blocked) { n.gnaw = .4; return; }
  if ((n.gnaw = (n.gnaw ?? .4) - dt) > 0) return; n.gnaw = 1.1; let q = null, d = (n.r + 3) / 1000;
  for (const b of BD.B.pieces) { const k = b.p.distanceTo(n.p); if (k < d && b.hp > 0 && !b.far) { d = k; q = b; } }
  if (q) { n.anim = 'a'; n.fi = n.ft = 0; BD.struck(q, q.p.clone(), q.p.clone().sub(n.p).normalize(), 3 + n.maxHp * .01); snd.play('gn_barricade', .7 * heard(q.p, 60), .85 + R() * .3); }
}

// ---------------------------------------------------------------- the way down
function layer(k) {
  const st = STRATA[k], m = S.man; hud.toast(st.name, st.say); sfx('gn_magic', .5, .6 + k * .12);
  if (k === 3) { const up = m.pos.clone().normalize(), d = m.h.clone(), p = m.pos.clone().addScaledVector(up, .0008); for (let i = 0; i < 6; i++) { d.applyAxisAngle(up, (R() - .5) * 1.7); p.addScaledVector(d, .0022); DG.blast(p, d, 2, 2); } }          // a burrow wandering off
  if (MON.ready) {
    const L = MON.list.filter(d => d.hab === st.hab), W = DG.D.worlds.get(body.key), openSpots = [];
    // Only spawn inside existing carved open tunnel/burrow cavities — never inside solid walls!
    if (W?.F?.list?.length) {
      for (const c of W.F.list) {
        const q = new V(c.x, c.y, c.z), d = q.distanceTo(m.pos) * 1000;
        if (d > 5.5 && d < 55 && !DG.rock(q)) openSpots.push(q);
      }
    }
    for (let i = 0; i < st.beasts && L.length && openSpots.length; i++) {
      const p = openSpots[R() * openSpots.length | 0];
      spawnMonster(L[R() * L.length | 0], p.clone(), { forceHostile: true, underground: true });
    }
  }
  if (AR.ready) {
    const spot = !DG.rock(m.pos) ? near(m.pos, .0012) : m.pos.clone();
    for (let i = 0; i < (k > 2 ? 2 : 1); i++) seed(spot, st.tier);
  }
}
function makeRig(scene) {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x8a8f9c, metalness: .7, roughness: .4 }), hot = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.2, .3) });
  for (let i = 0; i < 3; i++) { const a = i * 2.094, leg = new THREE.Mesh(new THREE.CylinderGeometry(.09, .14, 4.6, 8), steel); leg.position.set(Math.cos(a) * 1.05, 2.1, Math.sin(a) * 1.05); leg.rotation.set(Math.sin(a) * .46, 0, -Math.cos(a) * .46); g.add(leg); }
  const bit = new THREE.Mesh(new THREE.ConeGeometry(.55, 2.2, 7).rotateX(Math.PI), steel); bit.position.y = 1.5; const rod = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 2, 10), steel); rod.position.y = 3.3;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.7, .09, 6, 40).rotateX(Math.PI / 2), hot), lamp = new THREE.Mesh(new THREE.SphereGeometry(.22, 10, 8), hot), beam = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 40, 6).translate(0, 24, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(2, .9, .3), transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false }));
  ring.position.y = .12; lamp.position.y = 4.45; g.add(bit, rod, ring, lamp, beam); g.visible = false; scene.add(g); return { g, bit, p: null, h: new V() };
}
function top(dt) {          // on foot under the sky, or in your own hole
  const m = S.man, up = t1.copy(m.pos).normalize(), depth = (terrain(m.pos) - m.pos.length()) * 1000;
  if (depth < 1 && !m.air && (!rig.p || rig.p.distanceTo(m.pos) > .35)) { rig.p = m.pos.clone().addScaledVector(m.h, .022); rig.p.setLength(groundAt(rig.p)); rig.h.copy(m.h); if (!seededTop && AR.ready) { seededTop = true; for (let i = 0; i < 18; i++) seed(near(m.pos, .004 + i * .0022), i < 8 ? 1 : i < 16 ? 2 : 3); hud.toast('Planet Gnosis', 'Quiet, for now. The beacon ahead marks a drill. Or dig your own way down.'); } }
  const k = stratumAt(depth), dug = depth > 3 && DG.near(m.pos, .008);          // your own digging, not a valley
  if (dug && k > deepest && !m.air) { deepest = k; layer(k); }
  if (dug && depth >= SEAL_AT) return breach();
  if (drill) {
    if (!rig.p || rig.p.distanceTo(m.pos) > .009) { drill = null; hud.toast('The drill stopped', 'You walked off.'); return; }
    drill.t -= dt; S.shake = Math.max(S.shake, .7); if ((drill.n -= dt) <= 0) { drill.n = .35; snd.play('crumble', .7, .7 + R() * .4); M.gun.S.smoke(rig.p, 5, 2, .5); } if (drill.t <= 0) breach();
  }
  for (const o of LD.items) { if (o.kind !== 'bounce' && o.kind !== 'geyser') continue; if (m.air && m.vz > 60 || o.p.distanceTo(m.pos) * 1000 > o.r + .2) continue; if (o.kind === 'bounce') launch(m, 480, 'gn_shroom'); else { launch(m, 620, 'gn_water', .6); M.gun.S.smoke(o.p, 7, 2.5, .6); } break; }
}
function deeper(dt) {          // inside the sealed room and the core
  const m = S.man, L = local(m.pos);
  if (!seededCore && AR.ready && AR.list.length) {
    seededCore = true; const drop = (x, z, y, tier) => { const [a, b] = push(CV.C, x, z, y ?? base(x, z), .5); seed(at(a, floor(CV.C, a, b, y ?? base(a, b)) + .02, b), tier); };
    for (const [cx, cz] of CV.C.m.vaults) { const [x, z] = centre(CV.C.m, cx, cz); drop(x, z, undefined, 2); }
    for (const [x, z] of CV.FALLS) drop(x - Math.sign(x) * -1.4, z - Math.sign(z) * -1.4, undefined, 3);          // behind the falls
    for (const p of CV.C.pads.filter(p => !p.bounce).slice(0, 9)) drop(p.x, p.z, p.y, 2);          // on top of the great mushrooms
    for (let i = 0; i < 4; i++) drop(Math.cos(i * 1.57) * 3, Math.sin(i * 1.57) * 3, TOWER.h, 3);          // the Sanctum Vault
    for (const r of CV.C.m.rooms.slice(1)) { const [x, z] = centre(CV.C.m, r.x, r.z); drop(x + 6, z, undefined, 1); drop(x - 6, z + 3, undefined, 1); }
  }
  if (fuse && (fuse.t -= dt) <= 0) rupture();
  if (!CV.C.open && (pulse -= dt) <= 0) { pulse = 3.3; const d = Math.hypot(L.x - HALF, L.z); if (d < 45) sfx('gn_pulse', .8 * (1 - d / 45), 1); }
  if (!afoot()) return;
  if (!m.air) for (const p of CV.C.pads) if (p.bounce && Math.hypot(L.x - p.x, L.z - p.z) < p.r && Math.abs(L.y - p.y) < .35) { launch(m, 430, 'gn_shroom'); break; }
  for (const o of CV.orbs) if (Math.hypot(L.x - o.x, L.y + 1 - o.y, L.z - o.z) < 1.7) chime(o);
  const w = water(CV.C, L.x, L.z), spring = CV.roomAt('spring'); if (w && L.y < w.surf && Math.hypot(L.x - spring[0], L.z - spring[1]) < 20) heal(dt * 6);
  if ((fishT -= dt) <= 0) { fishT = 7 + R() * 12; sfx('gn_fish', .3, .9 + R() * .4); }
}
// down there the lights bleed into the dark, as far as the bloom lets them
function shine(on) { const b = M.env?.comp?.passes.find(q => q.strength !== undefined); if (b) [b.strength, b.radius, b.threshold] = on ? [.42, .55, .85] : [.13, .45, 1.5]; }
// the long echo of a great hollow: what you fire and break comes back off the far wall
function reverb(on) {
  if (on && !rev) { const o = snd.out('sfx'), g = snd.graph(); if (!o || !g.master) return; const ac = o.ac, n = ac.sampleRate * 3.4 | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = Math.floor(ac.sampleRate * .03); i < n; i++) d[i] = (R() * 2 - 1) * (1 - i / n) ** 3.2 * .6 + (R() < .0004 ? (R() - .5) * (1 - i / n) * 3 : 0); }          // glints off the crystals
    const conv = ac.createConvolver(), wet = ac.createGain(); conv.buffer = b; wet.gain.value = .32; o.to.connect(conv); conv.connect(wet); wet.connect(g.master); rev = { o, conv, wet }; }
  else if (!on && rev) { try { rev.o.to.disconnect(rev.conv); rev.wet.disconnect(); } catch { } rev = null; }
}
function sounds(L) {
  const wet = L && Math.min(Math.max(0, Math.hypot(L.x, L.z) - 30), ...CV.FALLS.map(([x, z]) => Math.hypot(L.x - x, L.z - z)));          // the lake, or the nearest fall
  snd.loop('gn_core_amb', L ? .6 : 0); snd.loop('gn_water', L ? .5 * clamp(1 - wet / 45, .12, 1) : 0); snd.loop('gn_amb', !L && onG() && S.navAlt < 1 ? .45 : 0);
}
const coreBg = new THREE.Color(0x020106);
function leave() { visit = inside = false; reset(); CV.reset(); CV.group.visible = false; LD.group.visible = false; LD.forget(); done.clear(); deepest = 0; seededCore = seededTop = false; drill = fuse = null; rig.g.visible = false; rig.p = null; delete body.d.step; if (!S.sea) { world.sky.group.visible = true; world.dots.visible = world.dim > .05; world.scene.background = null; } reverb(false); banners(); }
export function init(h, w) {
  hud = h; world = w; body = bodies.gnosis; RC = body.R * .45; body.d.shape = shape; LD.init(w.scene); rig = makeRig(w.scene);
  banner = document.createElement('div'); banner.style.cssText = 'position:fixed;left:50%;top:86px;transform:translateX(-50%);display:none;pointer-events:none;font:700 15px/1.4 system-ui,sans-serif;letter-spacing:.12em;color:#ffd9f4;text-shadow:0 0 12px #c030b0,0 1px 2px #000;z-index:5'; document.body.appendChild(banner);
  const kick = mpx.kick, walls = mpx.walls, ins = mpx.inside, what = mpx.what, car = mpx.car, death = mpx.footDeath, hard = M.gun.solid.bind(M.gun);
  mpx.kick = (p, g) => { if (onG() && deep(p)) { const L = local(p); return p.length() + (floor(CV.C, L.x, L.z, L.y) - L.y) / 1000; } return kick ? kick(p, g) : g; };
  mpx.walls = (m, ...a) => { const n = walls?.(m, ...a); return (onG() && (deep(m.pos) ? caveWalls(m) : topWalls(m))) || n; };
  mpx.inside = p => { if (onG() && deep(p)) { const L = local(p); if (solid(CV.C, L.x, L.y, L.z)) return true; } return ins?.(p); };
  M.gun.solid = p => {          // down here rock is what the maze says, not "below the ground". Shots also ring the orbs and crystals
    if (!onG() || !deep(p)) return hard(p); const L = local(p); for (const o of CV.orbs) if (Math.hypot(L.x - o.x, L.y - o.y, L.z - o.z) < .6) { chime(o); return true; } for (const o of CV.singers) if (Math.hypot(L.x - o.x, L.z - o.z) < .9 && Math.abs(L.y - o.y) < 2) { sing(o); return true; } return !!mpx.inside(p);
  };
  mpx.what = L => { const u = usable(); if (u) { L.push(['F', u.label, 'act']); return true; } return what?.(L) || false; };
  mpx.car = () => { const u = usable(); if (u) { u.use(); return true; } return car?.() || false; };
  if (death) mpx.footDeath = (...a) => { if (onG() && deep(S.man.pos)) S.man.pos.copy(exitPoint()); return death(...a); };          // nobody is left lying 16 km down
  MON.calm = () => onG(); MON.move = steer;
  D.phase = 'idle';
  DG.D.keep = (b, p) => { if (b !== body) return false; t2.set(p.x, p.y, p.z); return deep(t2) || (terrain(t2) - t2.length()) * 1000 > SEAL_AT + .5; };
  DG.D.hard = (b, metres) => b === body ? STRATA[stratumAt(metres)].hard : 1;
  DG.D.tint = b => b === body && S.under > STRATA[1].at ? STRATA[stratumAt(S.under)].rock : null;
  DG.D.shot = shot;
}
export function update(dt) {
  if (!hud) return;
  if (!onG()) { if (visit) leave(); sounds(null); return; }
  if (!visit) { visit = true; snd.preload(SOUNDS); }
  const m = S.man, core = deep(M.camF) || afoot() && deep(m.pos), planet = world.planets.get(body);
  if (core !== inside) {
    inside = core; if (core) { CV.build(world.scene); view = S.view; S.view = 1; body.d.step = 'core'; } else { S.view = view; delete body.d.step; if (!S.sea) { world.sky.group.visible = true; world.dots.visible = world.dim > .05; world.scene.background = null; } }
    for (const u of tracked) if (!u.dead) u.p.copy(put(u.def));          // whatever is after you follows you in, and out
    reverb(core); shine(core);
  }
  if (core) M.R && (M.R.toneMappingExposure = .92);
  CV.group.visible = core; LD.group.visible = !core && S.navAlt < 1.5; rig.g.visible = !core && !!rig.p && rig.p.distanceTo(M.camF) < 3;
  let L = null;
  if (core) {
    L = local(afoot() ? m.pos : M.camF);
    M.gun.toCam(t1.copy(CN).multiplyScalar(RC), CV.group.position); CV.group.quaternion.copy(body.q).multiply(basisQ);
    if (CV.update(dt, S.time, [L.x, L.y, L.z]) && (critterT -= dt) <= 0) { critterT = .6; sfx(`gn_critter${1 + (R() * 3 | 0)}`, .35, .9 + R() * .3); }
    // Deep, dark interior: seal off stars/sky/sun completely so nothing bleeds through the chamber walls
    world.sun.intensity = 0; if (world.shine) world.shine.intensity = 0; world.amb.intensity = .03; world.scene.environmentIntensity = .03; world.day = 0; world.lit = 0;
    world.sky.group.visible = false; world.dots.visible = false; if (world.borders) world.borders.visible = false; world.scene.background = coreBg;
    if (planet) planet.group.visible = false;
    deeper(dt);
  } else {
    if (LD.group.visible) LD.update(dt, afoot() ? m.pos : M.camF, body, planet, body.q, Math.max(0, S.under || 0));
    if (rig.g.visible) { M.gun.toCam(rig.p, rig.g.position); M.lookQ(rig.h, t1.copy(rig.p).normalize(), rig.g.quaternion); rig.g.quaternion.premultiply(body.q); rig.bit.rotation.y = S.time * (drill ? 22 : .4); rig.bit.position.y = drill ? .7 + drill.t / 4.5 * .8 : 1.5; }
    if (afoot() && !S.car && !S.hop) top(dt);
  }
  fight(dt); banners(); sounds(L);
  if (core) for (const u of MON.live) if (u.mat.uniforms.uLit) u.mat.uniforms.uLit.value = S.torchOn ? .82 : .32;
}
export const dbg = { get director() { return D; }, get queue() { return queue; }, get rig() { return rig; }, cave: CV, land: LD, seal: () => CV.SEAL, hurry() { D.t = .1; } };
