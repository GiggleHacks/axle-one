// flow.js v1.0 - what makes digging a game: ore that shows through the rock ahead and that you slide into, a chain that makes you faster, an overdrive that wants cooling, and now and then a glowing box
// burrow.js drills, this says how fast and what turns up. The numbers it works with are in law.js
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import * as BW from './burrow.js'; import * as DG from './dig.js'; import * as snd from './audio.js'; import * as AR from './arsenal.js'; import * as WD from './deep.js'; import { axis, I } from './input.js'; import { mp } from './mp.js'; import { left, law, bite } from './law.js'; import { WORLDS } from './cores/worlds/index.js'; import { label } from './cmd.js'; import { layersFor } from './layers.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), RIGHT = new V();
export const TOP = 20, PER = .05, HOT = 1.48, CREW = .2, DRAFT = .6, SURGE_TIME = 6.5, GEODES = [.25, .5, .75, .9], GEO_GEMS = [10, 25, 50, 100];       // links in the longest chain, what each adds, overdrive, friend, slipstream, surge, geode milestones
export const FL = { chain: 0, best: 0, heat: 0, stuck: 0, rush: 0, crew: 0, draft: 0, mult: 1, mean: 1.8, ores: [], dug: 0, since: 0, next: 24, box: null, wantBox: false, od: 0, hint: 0, hits: 0, last: -9, surge: 0, surgeT: 0, tier: 0, layer: 0, onLayerEnter: null, diveT: 0, diveBody: null, geo: 0, pb: 0, affordTip: false };
let world, ui, lure, sideways = 0, upways = 0, clock = 0; 
// what an ore is: colour, what it says

export const reach = (b) => WORLDS[b?.key]?.chamber.R || (b ? Math.min(220, Math.max(45, b.R * 25)) : 0);     // metres: how big the hollow at the middle is
export const toGo = (b, p) => { const r = reach(b); return r ? Math.max(0, p.length() * 1000 - r) : Infinity; };
export const depthFrac = (under = BW.B.depth) => { const b = S.F.b, r = reach(b), D = b ? Math.max(1, b.R * 1000 - r) : 1; return clamp(under / D, 0, 1); };
function layerProgress(e = BW.B.depth) {
  let t = S.F.b, n = reach(t), o = t ? Math.max(1, t.R * 1e3 - n) : 1, i = clamp(e / o, 0, 1), s = Math.min(9, Math.floor(i * 10)), a = Math.min(1, (s + 1) * 0.1), r = s >= 9 ? 1 : clamp((i - s * 0.1) / 0.1, 0, 1), l = Math.max(0, (a - i) * o);
  return { idx: s, nextIdx: Math.min(9, s + 1), frac: i, within: r, distToNextM: l, totalM: o };
}
export const getPb = key => { try { return +localStorage.getItem('axle.corepb.' + key) || 0; } catch { return 0; } };
export function recordCoreBreach(b) {
  let key = b?.key || "world", t = Math.max(1, FL.diveT), prev = getPb(key), isPb = !prev || t < prev;
  if (isPb) try {
    localStorage.setItem("axle.corepb." + key, String(+t.toFixed(2)));
  } catch {
  }
  FL.pb = isPb ? t : prev;
  let s = WD.recordDrillProgress({ coreBreached: true });
  return WD.loot(150), s && BW.note(`DRILL UNLOCKED: ${s.mk} ${s.name}!`, 4.5), { time: t, prev: prev, isPb: isPb };
}
export const fmtTime = s => { const m = Math.floor(s / 60), q = Math.floor(s % 60); return `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`; };
export function resetDive() {
  FL.tier = 0, FL.layer = 0, FL.diveT = 0, FL.geo = 0, FL.surge = 0, FL.surgeT = 0, FL.since = 0, FL.next = 24, FL.wantBox = false, FL.pb = getPb(S.F.b?.key), FL.affordTip = false;
}
function enterLayer(idx) {
  if (FL.layer = idx, idx > 0) {
    FL.heat = Math.max(0, FL.heat - 0.55), FL.stuck = 0;
    let t = WD.recordDrillProgress({ layerBroken: true });
    t && BW.note(`NEW DRILL: ${t.mk} ${t.name}${t.pull ? " (AIM DOWN TO PULL!)" : ""}`, 4.5);
  }
  FL.onLayerEnter?.(idx, layersFor(S.F.b?.key)?.[idx] || null);
}
// ---------------------------------------------------------------- the drill asks. dir: where it goes. W A S D slide it across, so that you can get at the ore
export function steer(dir, m, up, dt) {
  let a = axis(), k = 1 - Math.exp(-dt * 5);
  return sideways += (a.side - sideways) * k, upways += (clamp(a.fwd - (I.hold.boost && I.sy > -0.2 ? 1 : 0), -1, 1) - upways) * k, t3.crossVectors(m.h, up).normalize(), RIGHT.crossVectors(t3, dir).normalize(), Math.abs(sideways) + Math.abs(upways) > 0.01 && dir.addScaledVector(t3, sideways * 0.58).addScaledVector(RIGHT, upways * 0.58).normalize(), dir;
}
export function speed(dt, under, n = false) {
  let frac = depthFrac(under), T = WD.activeDrill(), U = WD.upStats(), layerIdx = Math.min(9, Math.floor(frac * 10));
  FL.tier = T.idx, layerIdx > FL.layer && enterLayer(layerIdx);
  let push = axis().boost && !FL.stuck;
  FL.od += ((push ? 1 : 0) - FL.od) * (1 - Math.exp(-dt * 6)), push ? (FL.heat += dt * U.heatMul / (9 * T.cool), FL.heat >= 1 && (FL.heat = 1, FL.stuck = 2.2, snd.play("rel_empty", 0.6), BW.note("DRILL OVERHEATED", 1.8))) : FL.heat = Math.max(0, FL.heat - dt * U.coolMul * T.cool / (FL.stuck ? 2.4 : 7.5)), FL.stuck && (FL.stuck -= dt) <= 0 && (FL.stuck = 0), FL.rush = Math.max(0, FL.rush - dt);
  let k = n && T.pull > 0 ? T.pull : 1, c = (1 + (HOT - 1) * FL.od) * (FL.stuck ? 0.62 : 1) * (1 + CREW * Math.min(3, FL.crew)) * (1 + DRAFT * FL.draft) * (FL.rush > 0 ? 1.35 : 1) * (BW.bertha() ? 2.4 : 1) * T.speed * k * U.speedMul;
  return FL.mult += (Math.min(24, c) - FL.mult) * (1 - Math.exp(-dt * 4.5)), FL.mean += (FL.mult - FL.mean) * (1 - Math.exp(-dt / 30)), FL.mult;
}

// one more link of the tunnel. Lays out what comes next
export function bored(tip, r, f, under) {
  if (under < 14) return;
  let frac = WD.upStats();
  !FL.box && AR.AR.ready && under > 18 && (FL.wantBox || FL.since > FL.next / frac.luckMul) && (FL.wantBox = false, box(tip, r, f));
}
export function blasted() {
  FL.since += 6;
}          // a relic took a lump out: what was in it is yours





// ---------------------------------------------------------------- the box: a hollow in the rock ahead with something huge in it. Its light comes through the rock from far off, growing; then the wall gives way and there it is
const AHEAD = 8;
function shine(q, l) {
  const near = clamp(1 - (l - q.r * 1.5) / (q.r * 6), 0, 1), k = Math.min(1, q.t * .8) * (q.in ? Math.max(0, 1 - (q.t - q.at) * .9) : 1), beat = .5 + .5 * Math.sin(q.t * (4 + near * 9)), s = q.r * 1000 * (1.5 + near * 1.6 + beat * .25), [a, b, c] = lure.children; lure.visible = k > 0; if (!lure.visible) return;
  lure.position.copy(t1.copy(q.p).sub(M.camF)).multiplyScalar(1000); a.scale.setScalar(s * 1.7); b.scale.setScalar(s * 2.1); c.scale.setScalar(s * 2.7); a.material.opacity = k * (.34 + .2 * near + .14 * beat); b.material.opacity = k * (.2 + .2 * near); c.material.opacity = k * (.16 + .16 * near); b.material.rotation = q.t * .35; c.material.rotation = -q.t * .22;
}
// the last of the rock between the drill and the hollow falls in, all at once
function burst(q) {
  let D = BW.B.drill;
  if (q.in = 1, q.at = q.t, D) {
    let from = D.tip.clone(), d = q.p.clone().sub(from), l = d.length(), r = Math.min(BW.size(BW.B.depth), D.want || 1e9);          // no wider than the tunnel is here: near a city it is a neck
    for (let i = 1; i <= 4; i++) DG.bore(from.clone().addScaledVector(d, i / 4 * Math.max(0, l - q.r * 0.5) / l), r * (1 + i * 0.12));
  }
  for (let i = 0; i < 36; i++) M.emit(t1.copy(q.p).addScaledVector(t2.set(R() - 0.5, R() - 0.5, R() - 0.5), q.r * 1.4), t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(q.r * 1.6), 0.6 + R() * 0.9, (0.1 + R() * 0.2) * q.r / 42e-4, i % 3 ? [1, 0.74, 0.3] : [0.72, 0.45, 1], 0.96);
  BW.B.pause = 0.9, BW.note("RELIC CACHE UNEARTHED", 2.4), snd.play("ui_zone", 0.7, 1.05), S.shake = Math.max(S.shake, 1.8);
}
export function pickRelic(list, had, r = R(), frac = 0) {
  const L = list.filter(w => !had.includes(w.idx)), use = L.length ? L : list;
  const W = use.map(w => { const drill = /drill|breaker|bertha|mole|lance|nuke|thumper/i.test(w.name + ' ' + (w.kind || '')) ? 2.2 : 1; const tierW = w.tier >= 3 ? 1.5 + frac * 4.5 : w.tier >= 2 ? 1.6 + frac * 1.8 : Math.max(.4, 1.8 - frac * 1.4); return drill * tierW; });
  const n = W.reduce((a, b) => a + b, 0); let x = r * n; for (let i = 0; i < use.length; i++) if ((x -= W[i]) <= 0) return use[i]; return use.at(-1);
}
function box(tip, r, f, force = false) {
  let i = depthFrac(BW.B.depth), s = Math.min(9, Math.floor(i * 10)), a = pickRelic(AR.AR.list, AR.AR.inv.map((d) => d.idx), R(), i);
  if (!a) return;
  let at = Math.max(r * 1.9, 42e-4), l = tip.clone().addScaledVector(f, r * AHEAD + at);
  if (!force && (DG.under(l) < 12 || toGo(S.F.b, l) < at * 2400 || DG.near(l, at)) || !DG.bore(l.clone(), at)) return;
  let c = Math.ceil(a.ammo * (1 + Math.floor(s / 2) * 0.5 + i)), bonusAmmo = l.clone().addScaledVector(t1.copy(l).normalize(), -at * 0.55), h = Math.max(1.6, at * 1e3 * 0.32);
  AR.spawnGroundDrop(a.idx, c, bonusAmmo, "", mp.on, null, h), FL.box = { p: l, r: at, w: a, t: 0, in: 0 }, FL.since = 0, FL.next = Math.max(16, 28 - s) + R() * 14, snd.play("rel_near", 0.8, 0.8);
}
// a new layer: the rock gives way into a hall. Only a few of these on the way, and they are the milestones
export function breakthrough(z, name) {
  FL.heat = Math.max(0, FL.heat - 0.5), FL.stuck = 0, S.shake = Math.max(S.shake, 2.8);
}
// seconds to the middle if you go on like this
export const eta = () => { const b = S.F.b, r = reach(b), D = b.R * 1000 - r; return left(D, law(b.R), D - Math.max(0, S.man.pos.length() * 1000 - r)) / Math.max(.5, FL.mean); };
export { bite };
// ---------------------------------------------------------------- every picture
 
export function update(dt) {
  if (!world) return;
  clock += dt;
  let D = BW.B.drill, b = S.F.b, on = S.mode === "WALK" && BW.B.depth > 3 && !S.dead;
  if (b !== FL.diveBody && (FL.diveBody = b, resetDive()), !on) (S.dead || !BW.B.depth) && (FL.box = null, FL.rush = 0, BW.B.depth || resetDive());
  else {
    (D || FL.diveT > 0) && (FL.diveT += dt);
    let li = Math.min(9, Math.floor(depthFrac(BW.B.depth) * 10));
    li !== FL.layer && !D && (FL.layer = li, FL.onLayerEnter?.(li, layersFor(b?.key)?.[li] || null));
  }
  FL.crew = 0;
  let i = 0;
  if (on) for (let s of mp.others.values()) s.s && !s.away && s.body === b && s.mode === 2 && s.deep > 8 && s.man.distanceTo(S.man.pos) < Math.max(2, BW.size(BW.B.depth) * 60, BW.B.depth / 2e3) && (FL.crew++, i = Math.max(i, clamp((s.deep - BW.B.depth) / (40 + BW.B.depth * 0.12), 0, 1)));
  if (FL.draft += (i - FL.draft) * (1 - Math.exp(-dt * 1.5)), D ? (FL.dug += dt, FL.since += dt) : (FL.od = 0, FL.heat = Math.max(0, FL.heat - dt / 4.5), FL.stuck = Math.max(0, FL.stuck - dt)), world.visible = on, on && world.quaternion.copy(b.q), FL.box) {
    let s = FL.box, q = s.p.distanceTo(S.man.pos);
    s.t += dt, snd.loop("rel_hum", clamp(1.2 - q / (s.r * 7), 0, 0.8)), !s.in && q < s.r * 1.9 && burst(s), shine(s, q), (!on || q > s.r * 40 || s.in && !AR.AR.drops.some((r) => r.big && r.p.distanceTo(s.p) < s.r * 2)) && (FL.box = null, snd.loop("rel_hum", 0));
  }
  !FL.box && lure.visible && (lure.visible = false);
}


export function init(w) {
  ui = w, world = new THREE.Group(), world.visible = false, w.scene.add(world), w.hide.push(world);
  let t = document.createElement("canvas");
  t.width = t.height = 64;
  let n = t.getContext("2d"), o = n.createRadialGradient(32, 32, 0, 32, 32, 32);
  o.addColorStop(0, "rgba(255,255,255,.95)"), o.addColorStop(0.25, "rgba(255,255,255,.4)"), o.addColorStop(1, "rgba(255,255,255,0)"), n.fillStyle = o, n.fillRect(0, 0, 64, 64);
  let i2 = new THREE.CanvasTexture(t), s = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }, a = document.createElement("canvas");
  a.width = a.height = 256;
  let y = a.getContext("2d");
  y.filter = "blur(5px)", y.translate(128, 128);
  for (let c = 0; c < 17; c++) {
    let l = c / 17 * 6.283 + Math.sin(c * 7.3) * 0.19, i = 62 + 62 * Math.abs(Math.sin(c * 3.7)), d = 0.022 + 0.05 * Math.abs(Math.sin(c * 5.1)), p = y.createRadialGradient(0, 0, 4, 0, 0, i);
    p.addColorStop(0, "rgba(255,255,255,.55)"), p.addColorStop(1, "rgba(255,255,255,0)"), y.fillStyle = p, y.beginPath(), y.moveTo(0, 0), y.arc(0, 0, i, l - d, l + d), y.fill();
  }
  let l2 = new THREE.CanvasTexture(a);
  lure = new THREE.Group(), lure.visible = false;
  for (let [c, u] of [[i2, 16758344], [l2, 16767370], [l2, 11561983]]) {
    let h = new THREE.Sprite(new THREE.SpriteMaterial({ map: c, color: u, ...s, opacity: 0 }));
    h.renderOrder = 8, h.frustumCulled = false, lure.add(h);
  }
  world.add(lure);
}
export { layerProgress };
