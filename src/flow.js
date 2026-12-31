// flow.js v1.0 - what makes digging a game: ore that shows through the rock ahead and that you slide into, a chain that makes you faster, an overdrive that wants cooling, and now and then a glowing box
// burrow.js drills, this says how fast and what turns up. The numbers it works with are in law.js
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import * as BW from './burrow.js'; import * as DG from './dig.js'; import * as snd from './audio.js'; import * as AR from './arsenal.js'; import * as WD from './deep.js'; import { axis, I } from './input.js'; import { mp } from './mp.js'; import { left, law, bite } from './law.js'; import { WORLDS } from './cores/worlds/index.js'; import { label } from './cmd.js'; import { layersFor } from './layers.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), RIGHT = new V(), UP = new V();
export const TOP = 20, PER = .05, HOT = 1.45, CREW = .2, DRAFT = .6, SURGE_TIME = 6.5, GEODES = [.25, .5, .75, .9], GEO_GEMS = [10, 25, 50, 100];       // links in the longest chain, what each adds, overdrive, friend, slipstream, surge, geode milestones
export const FL = { chain: 0, best: 0, heat: 0, stuck: 0, rush: 0, crew: 0, draft: 0, mult: 1, mean: 1.8, ores: [], dug: 0, since: 0, next: 10, box: null, wantBox: false, od: 0, hint: 0, hits: 0, last: -9, surge: 0, surgeT: 0, tier: 0, layer: 0, onLayerEnter: null, diveT: 0, diveBody: null, geo: 0, pb: 0, affordTip: false };
let grp, world, ui, lure, sideways = 0, upways = 0, gap = 2, seen = '', clock = 0; const G = {}, MAT = {};
// what an ore is: colour, what it says
const KIND = { gold: { c: 0xffc23a }, cool: { c: 0x46e6ff }, gas: { c: 0xff3b2a }, lode: { c: 0xff7af0 } };
export const reach = b => WORLDS[b?.key]?.chamber.R || 0;     // metres: how big the hollow at the middle is
export const toGo = (b, p) => { const r = reach(b); return r ? Math.max(0, p.length() * 1000 - r) : Infinity; };
export const depthFrac = (under = BW.B.depth) => { const b = S.F.b, r = reach(b), D = b ? Math.max(1, b.R * 1000 - r) : 1; return clamp(under / D, 0, 1); };
export const getPb = key => { try { return +localStorage.getItem('axle.corepb.' + key) || 0; } catch { return 0; } };
export function recordCoreBreach(b) {
  const key = b?.key || 'world', t = Math.max(1, FL.diveT), prev = getPb(key), isPb = !prev || t < prev;
  if (isPb) try { localStorage.setItem('axle.corepb.' + key, String(+t.toFixed(2))); } catch { }
  FL.pb = isPb ? t : prev; WD.loot(150); pop(isPb ? `PB ${fmtTime(t)}` : `CORE ${fmtTime(t)}`, '#ffce54');
  return { time: t, prev, isPb };
}
export const fmtTime = s => { const m = Math.floor(s / 60), q = Math.floor(s % 60); return `${String(m).padStart(2, '0')}:${String(q).padStart(2, '0')}`; };
export function resetDive() { FL.tier = 0; FL.layer = 0; FL.diveT = 0; FL.geo = 0; FL.surge = 0; FL.surgeT = 0; FL.since = 0; FL.next = 10; FL.wantBox = false; FL.pb = getPb(S.F.b?.key); FL.affordTip = false; }
function enterLayer(idx, T) {
  FL.layer = idx;
  if (idx > 0) {
    FL.wantBox = true; FL.next = Math.min(FL.next, FL.since + 1.5);
    FL.surge = Math.min(1, FL.surge + .28 + idx * .02); FL.heat = Math.max(0, FL.heat - .35); FL.stuck = 0;
    FL.rush = Math.max(FL.rush, 2 + idx * .35);
    const col = WD.tierColor(idx);
    BW.note(`LAYER ${idx + 1} · ${T.mk}`, 2.2);
    pop(`LAYER ${idx + 1}`, col);
    snd.play('ui_zone', .85, 1.05 + idx * .07); S.shake = Math.max(S.shake, 1.4 + idx * .15);
  }
  FL.onLayerEnter?.(idx, layersFor(S.F.b?.key)?.[idx] || null);
}
// ---------------------------------------------------------------- the drill asks. dir: where it goes. W A S D slide it across, so that you can get at the ore
export function steer(dir, m, up, dt) {
  const a = axis(), k = 1 - Math.exp(-dt * 5); sideways += (a.side - sideways) * k; upways += (clamp(a.fwd - (I.hold.boost && I.sy > -.2 ? 1 : 0), -1, 1) - upways) * k; RIGHT.crossVectors(m.h, up).normalize(); UP.crossVectors(RIGHT, dir).normalize(); if (Math.abs(sideways) + Math.abs(upways) > .01) dir.addScaledVector(RIGHT, sideways * .62).addScaledVector(UP, upways * .62).normalize(); return dir;
}
export function speed(dt, under) {
  const frac = depthFrac(under), T = WD.tierFor(frac), U = WD.upStats(), layerIdx = Math.min(9, Math.floor(frac * 10));
  if (T.idx > FL.tier) { FL.tier = T.idx; FL.surge = Math.min(1, FL.surge + .35); FL.heat = Math.max(0, FL.heat - .4); FL.stuck = 0; }
  if (layerIdx > FL.layer) enterLayer(layerIdx, T);
  const surging = FL.surgeT > 0; if (surging) { FL.surgeT = Math.max(0, FL.surgeT - dt); FL.stuck = 0; FL.heat = Math.max(0, FL.heat - dt * .5); }
  const push = axis().boost && !FL.stuck && !surging; FL.od += ((push || surging ? 1 : 0) - FL.od) * (1 - Math.exp(-dt * 6));
  if (push) { FL.heat += dt * U.heatMul / (8 * T.cool); if (FL.heat >= 1) { FL.heat = 1; FL.stuck = 2.4; FL.chain = Math.floor(FL.chain / 2); snd.play('rel_empty', .6); BW.B.note = { text: 'OVERHEAT', t: 1.8 }; } }
  else FL.heat = Math.max(0, FL.heat - dt * U.coolMul * T.cool / (FL.stuck ? 2.6 : 8));
  if (FL.stuck && (FL.stuck -= dt) <= 0) FL.stuck = 0;
  FL.rush = Math.max(0, FL.rush - dt);
  const k = (1 + PER * Math.min(TOP, FL.chain)) * (1 + (HOT - 1) * FL.od) * (FL.stuck ? .65 : 1) * (1 + CREW * Math.min(3, FL.crew)) * (1 + DRAFT * FL.draft) * (FL.rush > 0 ? 1.5 : 1) * (surging ? 2.2 : 1) * (BW.bertha() ? 2.6 : 1) * T.speed * U.speedMul;
  FL.mult += (Math.min(28, k) - FL.mult) * (1 - Math.exp(-dt * 4)); FL.mean += (FL.mult - FL.mean) * (1 - Math.exp(-dt / 30)); return FL.mult;
}
function geode(tip, r, f, i) {
  const wide = Math.max(r * 2.8, .006), at = tip.clone().addScaledVector(f, r * 3.5);
  if (toGo(S.F.b, at) < wide * 2500) return;
  DG.bore(at.clone(), wide); const gems = GEO_GEMS[i] || 20; WD.loot(gems);
  FL.heat = 0; FL.stuck = 0; FL.rush = Math.max(FL.rush, 5); FL.surgeT = Math.max(FL.surgeT, 4);
  BW.note(`GEODE +${gems}◆`, 2.6); pop(`GEODE +${gems}◆`, '#56f09a');
  snd.play('ui_zone', .9, 1.25); S.shake = Math.max(S.shake, 2.2);
  for (let k = 0; k < 34; k++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), wide * .8), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(wide * 2.5), .6 + R() * .7, (.14 + R() * .2) * wide / .005, i % 2 ? [.35, .95, .75] : [1, .84, .35], .96);
  if (AR.AR.ready && !FL.box) box(tip, r, f, true);
}
// one more link of the tunnel. Lays out what comes next
export function bored(tip, r, f, under) {
  if (under < 10) return; const frac = depthFrac(under), U = WD.upStats();
  if (FL.geo < GEODES.length && frac >= GEODES[FL.geo]) geode(tip, r, f, FL.geo++);
  if (!FL.box && AR.AR.ready && under > 12 && (FL.wantBox || FL.since > FL.next / U.luckMul)) { FL.wantBox = false; box(tip, r, f); }
  if ((gap -= 1) > 0 || FL.ores.length > 6) return;
  const v = BW.B.drill?.speed || 0; if (!v) { gap = 2; return; } const ahead = clamp(v * 2.1 / (r * 1000), 3.0, 9) * r, a = R() * 6.283, far = r * (.35 + R() * (.55 + Math.min(.55, FL.chain * .04))), x = R(), kind = FL.chain && FL.chain % 10 === 9 && !FL.rush ? 'lode' : FL.heat > .5 && x < .48 ? 'cool' : x < .16 ? 'cool' : x < (FL.hits > 6 && FL.surgeT <= 0 ? .28 : 0) ? 'gas' : 'gold';
  t1.set(R() - .5, R() - .5, R() - .5).cross(f).normalize(); t2.crossVectors(f, t1); lay(tip.clone().addScaledVector(f, ahead).addScaledVector(t1, Math.cos(a) * far).addScaledVector(t2, Math.sin(a) * far), r, kind); gap = clamp(v * (kind === 'gas' ? .9 : 1.3) / (r * 950), 1.2, 5.5);
}
export function blasted(c, r) { FL.since += 6; for (const o of [...FL.ores]) if (o.p.distanceTo(c) < r * 1.3) take(o); }          // a relic took a lump out: what was in it is yours
function lay(p, r, kind) {
  const k = KIND[kind], g = new THREE.Group(), s = r * 1000, gem = new THREE.Mesh(kind === 'gas' ? G.gas : G.ore, MAT[kind]), glow = new THREE.Sprite(MAT[kind + 'G']), ring = new THREE.Mesh(G.ring, MAT[kind + 'R']); gem.scale.setScalar(s * .2); glow.scale.setScalar(s * 1.5); ring.scale.setScalar(s * .42); for (const o of [gem, glow, ring]) { o.frustumCulled = false; o.renderOrder = 9; g.add(o); } grp.add(g); FL.ores.push({ p, r, kind, g, gem, ring, t: 0, c: k.c });
}
const drop = o => { o.g.removeFromParent(); const i = FL.ores.indexOf(o); if (i >= 0) FL.ores.splice(i, 1); };
function igniteSurge(keepPop = false) {
  FL.surge = 0; FL.surgeT = SURGE_TIME; FL.stuck = 0; FL.heat = 0;
  BW.note('SURGE!', 2.2); if (!keepPop) pop('SURGE!', '#ff7af0');
  snd.play('ui_zone', .95, 1.35); S.shake = Math.max(S.shake, 2.5);
}
function take(o) {
  drop(o); const n = new THREE.Color(o.c), col = [n.r, n.g, n.b], at = o.p, vm = WD.veinMult(depthFrac(BW.B.depth));
  for (let i = 0; i < 22; i++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), o.r * .4), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(o.r * 2.2), .4 + R() * .5, (.12 + R() * .22) * o.r / .0017, col, .95);
  if (o.kind === 'gas' && FL.surgeT <= 0) { FL.chain = Math.floor(FL.chain * .4); FL.heat = Math.min(.97, FL.heat + .25); S.shake = Math.max(S.shake, 2.2); snd.play('bd_explode1', .7, .8); pop('GAS!', '#ff6a5a'); return; }
  FL.chain++; FL.hits++; FL.last = clock; FL.best = Math.max(FL.best, FL.chain); FL.heat = Math.max(0, FL.heat - (o.kind === 'cool' ? .6 : .15)); if (o.kind === 'cool' && FL.stuck) FL.stuck = .01; S.shake = Math.max(S.shake, .5);
  const step = [0, 2, 4, 7, 9][FL.chain % 5] + 12 * Math.min(1, Math.floor(FL.chain / 5) * .5); snd.play('ui_combo', .5, 2 ** (step / 12));
  const gain = (o.kind === 'lode' ? 5 : 1) * vm; WD.loot(gain); if (o.kind === 'cool') snd.play('ui_vein', .5, 1.2);
  const willSurge = FL.surgeT <= 0 && FL.surge + (o.kind === 'lode' ? .45 : .14) >= 1;
  if (o.kind === 'gas') pop(willSurge ? `SURGE!` : `+${gain}◆`, '#ff9df4');
  else if (o.kind === 'lode') { FL.rush = 7; snd.play('ui_vein', .9, .8); S.shake = Math.max(S.shake, 1.6); BW.B.note = { text: 'LODE!', t: 2.2 }; pop(willSurge ? `SURGE!` : `LODE +${gain}◆`, '#ff9df4'); }
  else if (!willSurge) pop(FL.chain > 1 ? `×${FL.chain} +${gain}` : `+${gain}◆`, o.kind === 'cool' ? '#7df1ff' : '#ffd36a');
  if (FL.surgeT <= 0) { FL.surge = Math.min(1, FL.surge + (o.kind === 'lode' ? .45 : .14)); if (FL.surge >= 1) { igniteSurge(o.kind === 'lode' || o.kind === 'gas'); } }
}
function miss(o) { drop(o); if (o.kind === 'gas') { FL.hits++; return; } if (FL.chain > 1) FL.chain = Math.max(0, FL.chain - Math.max(1, Math.round(FL.chain * .25))); }
// ---------------------------------------------------------------- the box: a hollow in the rock ahead with something huge in it. Its light comes through the rock from far off, growing; then the wall gives way and there it is
const AHEAD = 8;
function shine(q, l) {
  const near = clamp(1 - (l - q.r * 1.5) / (q.r * 6), 0, 1), k = Math.min(1, q.t * .8) * (q.in ? Math.max(0, 1 - (q.t - q.at) * .9) : 1), beat = .5 + .5 * Math.sin(q.t * (4 + near * 9)), s = q.r * 1000 * (1.5 + near * 1.6 + beat * .25), [a, b, c] = lure.children; lure.visible = k > 0; if (!lure.visible) return;
  lure.position.copy(t1.copy(q.p).sub(M.camF)).multiplyScalar(1000); a.scale.setScalar(s * 1.7); b.scale.setScalar(s * 2.1); c.scale.setScalar(s * 2.7); a.material.opacity = k * (.34 + .2 * near + .14 * beat); b.material.opacity = k * (.2 + .2 * near); c.material.opacity = k * (.16 + .16 * near); b.material.rotation = q.t * .35; c.material.rotation = -q.t * .22;
}
// the last of the rock between the drill and the hollow falls in, all at once
function burst(q) {
  const D = BW.B.drill, layerIdx = Math.min(9, Math.floor(depthFrac(BW.B.depth) * 10));
  q.in = 1; q.at = q.t; if (D) { const from = D.tip.clone(), d = q.p.clone().sub(from), l = d.length(), r = BW.size(BW.B.depth); for (let i = 1; i <= 4; i++) DG.bore(from.clone().addScaledVector(d, i / 4 * Math.max(0, l - q.r * .5) / l), r * (1 + i * .12)); }
  for (let i = 0; i < 40; i++) M.emit(t1.copy(q.p).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), q.r * 1.4), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(q.r * 1.6), .6 + R() * .9, (.1 + R() * .2) * q.r / .0042, i % 3 ? [1, .74, .3] : [.72, .45, 1], .96);
  FL.rush = Math.max(FL.rush, 3.5 + layerIdx * .75); FL.surge = Math.min(1, FL.surge + .25 + layerIdx * .05);
  if (layerIdx >= 5) FL.surgeT = Math.max(FL.surgeT, 2.5 + (layerIdx - 4) * .6);
  BW.B.pause = .9; BW.B.note = { text: 'RELIC!', t: 2 }; pop('RELIC!', '#ffd98a'); snd.play('ui_zone', .7, 1.1 + layerIdx * .04); S.shake = Math.max(S.shake, 1.8);
}
export function pickRelic(list, had, r = R(), frac = 0) {
  const L = list.filter(w => !had.includes(w.idx)), use = L.length ? L : list;
  const W = use.map(w => { const drill = /drill|breaker|bertha|mole|lance|nuke|thumper/i.test(w.name + ' ' + (w.kind || '')) ? 2.2 : 1; const tierW = w.tier >= 3 ? 1.5 + frac * 4.5 : w.tier >= 2 ? 1.6 + frac * 1.8 : Math.max(.4, 1.8 - frac * 1.4); return drill * tierW; });
  const n = W.reduce((a, b) => a + b, 0); let x = r * n; for (let i = 0; i < use.length; i++) if ((x -= W[i]) <= 0) return use[i]; return use.at(-1);
}
function box(tip, r, f, force = false) {
  const frac = depthFrac(BW.B.depth), layerIdx = Math.min(9, Math.floor(frac * 10)), w = pickRelic(AR.AR.list, AR.AR.inv.map(i => i.idx), R(), frac); if (!w) return;
  const wide = Math.max(r * 1.9, .0042), at = tip.clone().addScaledVector(f, r * AHEAD + wide);
  if (!force && (DG.under(at) < 12 || toGo(S.F.b, at) < wide * 2400 || DG.near(at, wide))) return;
  if (!DG.bore(at.clone(), wide)) return;
  const bonusAmmo = Math.ceil(w.ammo * (1 + Math.floor(layerIdx / 2) * .6 + frac * 1.2));
  const floor = at.clone().addScaledVector(t1.copy(at).normalize(), -wide * .55), big = Math.max(1.6, wide * 1000 * .32);
  AR.spawnGroundDrop(w.idx, bonusAmmo, floor, '', mp.on, null, big); FL.box = { p: at, r: wide, w, t: 0, in: 0 }; FL.since = 0; FL.next = Math.max(10, 18 - layerIdx * .7) + R() * 10; snd.play('rel_near', .8, .8);
}
// a new layer: the rock gives way into a hall. Only a few of these on the way, and they are the milestones
export function breakthrough(z, name) {
  const D = BW.B.drill; if (!D) return; const r = BW.size(BW.B.depth), f = D.dir, c = D.p.clone().addScaledVector(f, r * 3); if (toGo(S.F.b, c) < r * 12000) return; for (const [a, b, k] of [[0, 0, 2.6], [1.5, .8, 2.2], [-1.4, 1, 2.1], [.2, 2.2, 2]]) { t1.crossVectors(f, S.man.h); if (t1.lengthSq() < .01) t1.crossVectors(f, t2.set(.3, 1, .1)); t1.normalize(); DG.bore(c.clone().addScaledVector(t1, a * r).addScaledVector(f, b * r), k * r); }
  BW.B.pause = 1.4; S.shake = Math.max(S.shake, 2.4); snd.play('ui_zone', .85); FL.rush = Math.max(FL.rush, 4); pop(name, '#fff');
}
// seconds to the middle if you go on like this
export const eta = () => { const b = S.F.b, r = reach(b), D = b.R * 1000 - r; return left(D, law(b.R), D - Math.max(0, S.man.pos.length() * 1000 - r)) / Math.max(.5, FL.mean); };
export { bite };
// ---------------------------------------------------------------- every picture
let popT = 0; function pop(t, c) { if (!ui) return; ui.pop.textContent = t; ui.pop.style.color = c; ui.pop.classList.remove('go'); void ui.pop.offsetWidth; ui.pop.classList.add('go'); popT = 1.1; }
export function update(dt) {
  if (!grp) return; clock += dt; const D = BW.B.drill, b = S.F.b, on = S.mode === 'WALK' && BW.B.depth > 3 && !S.dead;
  if (b !== FL.diveBody) { FL.diveBody = b; resetDive(); }
  if (!on) { if (FL.ores.length) for (const o of [...FL.ores]) drop(o); if (S.dead || !BW.B.depth) { FL.chain = 0; FL.box = null; FL.rush = 0; FL.surge = 0; FL.surgeT = 0; if (!BW.B.depth) resetDive(); } }
  else {
    if (D || FL.diveT > 0) FL.diveT += dt;
    const li = Math.min(9, Math.floor(depthFrac(BW.B.depth) * 10));
    if (li !== FL.layer && !D) { FL.layer = li; FL.onLayerEnter?.(li, layersFor(b?.key)?.[li] || null); }
  }
  if (on && FL.dug > 6 && !FL.affordTip && WD.canAffordAny()) { FL.affordTip = true; BW.note(`SHOP · ${label('map', 'M')}`, 2.4); }
  // whoever digs down beside you makes you faster, and whoever is ahead of you pulls you along until you are level: friends arrive together
  FL.crew = 0; let pull = 0; if (on) for (const o of mp.others.values()) if (o.s && !o.away && o.body === b && o.mode === 2 && o.deep > 8 && o.man.distanceTo(S.man.pos) < Math.max(2, BW.size(BW.B.depth) * 60, BW.B.depth / 2000)) { FL.crew++; pull = Math.max(pull, clamp((o.deep - BW.B.depth) / (40 + BW.B.depth * .12), 0, 1)); } FL.draft += (pull - FL.draft) * (1 - Math.exp(-dt * 1.5));
  if (!D) { FL.od = 0; FL.heat = Math.max(0, FL.heat - dt / 5); FL.stuck = Math.max(0, FL.stuck - dt); FL.surgeT = Math.max(0, FL.surgeT - dt); if (FL.chain && clock - FL.last > 9) { FL.chain--; FL.last = clock - 7.5; } } else { FL.dug += dt; FL.since += dt; if (FL.dug < 45 && FL.hint < 1) FL.hint = 1; }
  const frac = depthFrac(BW.B.depth), T = WD.tierFor(frac), mag = WD.upStats().magnetMul * T.magnet * (FL.surgeT > 0 ? 1.85 : 1);
  grp.visible = on; if (on) { grp.quaternion.copy(b.q); const eye = M.camF; for (const o of [...FL.ores]) {
    o.t += dt; const head = D ? D.p : S.man.pos, d = t1.copy(o.p).sub(head), l = d.length(), al = D ? d.dot(D.dir) : l, side = D ? Math.sqrt(Math.max(0, l * l - al * al)) : l;
    if (D && al < o.r * (1.05 * mag) && side < o.r * (o.kind === 'gas' ? .62 : .98 * mag)) { take(o); continue; }
    if (D && al < -o.r * .25 || l > o.r * 26 || o.t > 14 && !D) { miss(o); continue; }
    o.g.position.copy(t1.copy(o.p).sub(eye)).multiplyScalar(1000); o.gem.rotation.set(o.t * 1.3, o.t * 2.1, 0); const k = Math.min(1, o.t * 4), pulse = 1 + .16 * Math.sin(o.t * 9); o.g.scale.setScalar(k); o.ring.scale.setScalar(o.r * 1000 * (.36 + .3 * clamp(al / (o.r * 7), 0, 1)) * pulse); o.ring.quaternion.copy(t1q.copy(b.qInv).multiply(M.cam.quaternion));
  } }
  if (FL.box) { const q = FL.box, l = q.p.distanceTo(S.man.pos); q.t += dt; snd.loop('rel_hum', clamp(1.2 - l / (q.r * 7), 0, .8)); if (!q.in && l < q.r * 1.9) burst(q); shine(q, l); if (!on || l > q.r * 40 || q.in && !AR.AR.drops.some(d => d.big && d.p.distanceTo(q.p) < q.r * 2)) { FL.box = null; snd.loop('rel_hum', 0); } } if (!FL.box && lure.visible) lure.visible = false;
  panel(dt, on && (D || clock - FL.last < 5));
}
const t1q = new THREE.Quaternion();
function panel(dt, on) {
  ui.el.classList.toggle('off', !on || !S.ui); if (!on) return; if (popT > 0 && (popT -= dt) <= 0) ui.pop.classList.remove('go');
  const frac = depthFrac(BW.B.depth), T = WD.tierFor(frac), vm = WD.veinMult(frac), surging = FL.surgeT > 0, layerIdx = Math.min(9, Math.floor(frac * 10));
  const k = FL.mult.toFixed(1), key = [k, FL.chain, FL.crew, Math.round(FL.draft * 20), FL.stuck > 0, FL.rush > 0, surging, Math.round(FL.heat * 40), Math.round(FL.surge * 30), T.idx, layerIdx, vm, WD.canAffordAny(), WD.score.gems].join(); if (key === seen) return; seen = key;
  ui.x.textContent = `${T.mk} ×${k}`; ui.x.style.color = surging ? '#ff7af0' : FL.stuck ? '#ff6a5a' : FL.rush ? '#ff9df4' : T.color || (FL.mult > 2 ? '#ffce54' : '#eaf6ff');
  ui.n.textContent = `L${layerIdx + 1}` + (FL.chain ? ` · ×${FL.chain}` : '') + ` · ◆×${vm}`;
  ui.c.textContent = surging ? 'SURGE' : FL.crew ? FL.draft > .15 ? `SLIP +${Math.round(((1 + CREW * Math.min(3, FL.crew)) * (1 + DRAFT * FL.draft) - 1) * 100)}%` : `CREW +${Math.min(3, FL.crew) * 20}%` : WD.canAffordAny() && !M.touch ? `${label('map', 'M')}·◆${WD.score.gems}` : '';
  ui.h.style.width = FL.heat * 100 + '%'; ui.h.style.background = FL.stuck ? '#ff4a34' : FL.heat > .7 ? '#ff8a34' : '#46e6ff';
  ui.s.style.width = (surging ? FL.surgeT / SURGE_TIME : FL.surge) * 100 + '%'; ui.s.style.background = surging ? '#ff7af0' : '#ffce54';
  ui.t.textContent = surging ? 'SURGE' : FL.stuck ? 'OVERHEAT' : FL.rush ? 'LODE' : '';
}
export function init(w) {
  world = w; grp = new THREE.Group(); grp.visible = false; w.scene.add(grp); w.hide.push(grp); const cutGem = g => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.fill([1, .42, .72, .3, .86, .55][(i / 3 | 0) % 6], i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }; G.ore = cutGem(new THREE.OctahedronGeometry(1, 0)); G.ore.scale(.8, 1.35, .8); G.gas = cutGem(new THREE.IcosahedronGeometry(1, 0)); G.ring = new THREE.TorusGeometry(1, .055, 6, 28);          // cut stones: every face its own brightness. The ring: slide it over the middle
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.95)'); q.addColorStop(.25, 'rgba(255,255,255,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); const map = new THREE.CanvasTexture(c), see = { transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending };          // seen through the rock: that is what the drill's ore finder is for
  for (const [k, o] of Object.entries(KIND)) { MAT[k] = new THREE.MeshBasicMaterial({ color: o.c, vertexColors: true, ...see, opacity: .95 }); MAT[k + 'G'] = new THREE.SpriteMaterial({ map, color: o.c, ...see, opacity: .6 }); MAT[k + 'R'] = new THREE.MeshBasicMaterial({ color: o.c, ...see, opacity: .8 }); }
  // the light of a box: rays that come through the rock, and turn
  const rc = document.createElement('canvas'); rc.width = rc.height = 256; const y = rc.getContext('2d'); y.filter = 'blur(5px)'; y.translate(128, 128); for (let i = 0; i < 17; i++) { const a = i / 17 * 6.283 + Math.sin(i * 7.3) * .19, l = 62 + 62 * Math.abs(Math.sin(i * 3.7)), w = .022 + .05 * Math.abs(Math.sin(i * 5.1)), h = y.createRadialGradient(0, 0, 4, 0, 0, l); h.addColorStop(0, 'rgba(255,255,255,.55)'); h.addColorStop(1, 'rgba(255,255,255,0)'); y.fillStyle = h; y.beginPath(); y.moveTo(0, 0); y.arc(0, 0, l, a - w, a + w); y.fill(); } const rays = new THREE.CanvasTexture(rc);
  lure = new THREE.Group(); lure.visible = false; for (const [m, c] of [[map, 0xffb648], [rays, 0xffd98a], [rays, 0xb06bff]]) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, color: c, ...see, opacity: 0 })); o.renderOrder = 8; o.frustumCulled = false; lure.add(o); } grp.add(lure);
  const css = document.createElement('style'); css.textContent = `#flow{position:fixed;left:31%;top:47%;transform:translate(-50%,-50%);z-index:3;pointer-events:none;text-align:center;font:800 10px/1.35 "JetBrains Mono",monospace;letter-spacing:.09em;color:#bcd7e8;text-shadow:0 1px 4px #000,0 0 10px #000;width:210px}
#flow .x{font-size:26px;line-height:1;letter-spacing:0;font-variant-numeric:tabular-nums}#flow .r{display:flex;justify-content:center;gap:10px;opacity:.92}#flow .c{color:#56f09a}#flow u{display:block;height:4px;width:136px;margin:4px auto 2px;background:rgba(8,20,32,.75);border-radius:2px;text-decoration:none;overflow:hidden}#flow u.sg{height:3px;margin:0 auto 3px}#flow u i{display:block;height:100%;width:0;border-radius:2px}
#flow .t{font-weight:800;letter-spacing:.14em;color:#ff9df4;font-size:9px;min-height:12px}#pop{position:fixed;left:50%;top:38%;transform:translate(-50%,0);z-index:3;pointer-events:none;font:800 32px "JetBrains Mono",monospace;text-shadow:0 2px 10px #000;opacity:0;white-space:nowrap}#pop.go{animation:flowpop .95s ease-out}@keyframes flowpop{0%{opacity:0;transform:translate(-50%,20px) scale(.65)}18%{opacity:1;transform:translate(-50%,0) scale(1.1)}100%{opacity:0;transform:translate(-50%,-48px) scale(1)}}.touch #flow{left:50%;top:30%;width:180px}`; document.head.append(css);
  const el = Object.assign(document.createElement('div'), { id: 'flow', className: 'off' }); el.innerHTML = '<div class="x"></div><u><i></i></u><u class="sg"><i class="si"></i></u><div class="r"><span class="n"></span><span class="c"></span></div><div class="t"></div>'; const p = Object.assign(document.createElement('div'), { id: 'pop' }); document.body.append(el, p); const s = k => el.querySelector(k); ui = { el, pop: p, x: s('.x'), h: s('u i'), s: s('.si'), n: s('.n'), c: s('.c'), t: s('.t') };
}
