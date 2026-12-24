// nest.js v1.0 - nests, and nights that go bad. A few worlds have mounds that hum. Wake one and they come, wave after wave, for as long as you dare: the chest beside it grows, and dying loses it. On the same worlds they sometimes come by themselves in the dark.
// Before it the animals run, the calls stop and the lights sink, and then you hear from which side. After it nothing at all for a while. The rules are in hive.js. Only you see yours, like all creatures, but nests and nights are the same for everybody.
import * as THREE from 'three';
import * as M from './main.js'; import { S, mpx, low } from './main.js'; import * as H from './hive.js'; import * as MO from './monsters.js'; import { MON } from './monsters.js'; import { RUN } from './run.js'; import { AR } from './arsenal.js'; import * as POI from './poi.js'; import * as BD from './build.js'; import * as EA from './soundfx.js'; import * as snd from './audio.js'; import { mine } from './hud.js'; import { bodies, latOf, lonOf } from './ephem.js';
const V = THREE.Vector3, C3 = THREE.Color, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), KEY = 'axle.waves', NONE = /[?&]noaliens/.test(location.search), SEE = 2.2, REACH = 3.6;
const SOUNDS = ['gn_horde_far', 'gn_roar1', 'gn_roar2', 'gn_wave', 'gn_barricade', 'ev_clear', 'ev_chest'];
export const NE = { st: H.fresh(), run: null, live: new Map(), near: [], blip: null, off: false, quiet: 0, calm: 0, foot: 0, asleep: new Map() };
let grp, line, body = null, lookT = 0, pingT = 4, pumpT = 0, cryT = 0, aboard = 0, queue = [], said = '', extra = 0;
try { NE.st = H.read(JSON.parse(localStorage.getItem(KEY))); } catch { }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(NE.st)); } catch { } };
const walking = () => S.mode === 'WALK' && !S.dead, me = () => S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos;
const here = () => { const b = S.F.b; return !NE.off && !!b && S.F.rot && S.nav === b && !!H.WORLDS[b.key] && !S.sea && S.navAlt < 14 && S.mode !== 'TITLE'; };
const left = () => queue.length + MON.live.reduce((n, u) => n + (u.nest && !u.dead ? 1 : 0), 0);

// ---------------------------------------------------------------- what a nest looks like, metres, standing on y = 0
let G = null; const geo = () => G ||= { rib: new THREE.ConeGeometry(.16, 1, 6).translate(0, .5, 0), ball: new THREE.SphereGeometry(1, 14, 10) };
const skin = () => skin.m ||= new THREE.MeshStandardMaterial({ color: 0x2a1a1c, roughness: .7, emissive: 0x1a0406, emissiveIntensity: .5, flatShading: true }), bone = () => bone.m ||= new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: .8, emissive: 0x1c1410, emissiveIntensity: .6 });
function model() {
  geo(); const g = new THREE.Group(), add = (k, m, p, s, r) => { const o = new THREE.Mesh(G[k], m); o.position.set(...p); o.scale.set(...s); if (r) o.rotation.set(...r); o.castShadow = o.receiveShadow = !low; g.add(o); return o; };
  add('ball', skin(), [0, -.25, 0], [2.2, 1.5, 2.2]); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + .4; add('ball', skin(), [Math.cos(a) * 1.9, -.3, Math.sin(a) * 1.9], [.8, .8, .8]); }          // round below as well, for the slopes
  for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; add('rib', bone(), [Math.cos(a) * 1.7, .2, Math.sin(a) * 1.7], [1, 1.9 + (i % 3) * .35, 1], [-Math.sin(a) * .55, 0, Math.cos(a) * .55]); }          // bent over the mouth in the middle
  g.core = new THREE.Mesh(G.ball, new THREE.MeshBasicMaterial({ color: 0 })); g.core.position.y = 1.16; g.core.scale.set(.75, .32, .75); g.add(g.core); return g;
}
export const spare = () => model();
const across = u => { const e = new V(0, 1, 0).cross(u); return e.lengthSq() < 1e-6 ? e.set(1, 0, 0) : e.normalize(); };
function show(id, p) {
  const o = { id, p: p.clone(), m: model(), d: 1e9, k: 0 }; o.mid = new V(); o.u = o.p.clone().normalize(); o.h = across(o.u); o.shot = { nest: o, p: o.mid, foot: o.p, r: 1.5, tame: true, skull: true, dead: 0 }; settle(o); grp.add(o.m); NE.live.set(id, o); return o;
}
const settle = o => { o.p.setLength(M.groundAt(o.p)); o.mid.copy(o.p).addScaledVector(o.u, .0009); }, hide = o => { o.m.removeFromParent(); o.m.core.material.dispose(); NE.live.delete(o.id); };
const sleeps = o => (NE.asleep.get(o.id) || 0) > S.time;
function scan(b) {
  const e = me(), d = t1.copy(e).normalize(); NE.near = NONE ? [] : POI.spots(b.key, b.R, d, H.WORLDS[b.key].nests, 16, 'n'); const want = new Set();
  for (const s of NE.near) { if (s.km > SEE) break; want.add(s.id); if (!NE.live.has(s.id)) show(s.id, t2.set(s.x, s.y, s.z).multiplyScalar(b.R)); }
  for (const o of [...NE.live.values()]) if (!want.has(o.id) && !o.made && NE.run?.at !== o) hide(o); else settle(o);
}
function draw(dt) {
  const q = S.F.b.q, e = me(), r = NE.run; for (const o of NE.live.values()) {
    M.gun.toCam(o.p, o.m.position); M.lookQ(o.h, o.u, o.m.quaternion); o.m.quaternion.premultiply(q); o.d = o.p.distanceTo(e) * 1000; const on = r?.at === o, want = on ? 2.4 : sleeps(o) ? .05 : .7; o.k += (want - o.k) * Math.min(1, dt * .8);
    const beat = Math.max(0, Math.sin(S.time * (on ? 5 : 1.6))) ** 3, k = o.k * (.45 + .55 * beat); o.m.core.material.color.setRGB(2.6 * k, .35 * k, .12 * k); if (o.d < 160) BD.glows.push({ p: o.p, up: o.u, h: 2, c: 0xff3a1c, i: 9 * k, r: 18 });
    if (o.k > .1) EA.hum('nest' + o.id, 'slab_hum', o.p, .25 + .25 * Math.min(1, o.k), on ? .8 : .55, 18); if (o.d < 60 && !o.made && H.found(NE.st, o.id, S.F.b.key, o.p.toArray())) save();
  }
}
// a low note from the nearest one that is awake, softer the farther off, and a red blink on the radar. Those you know only blink
function ping(dt) {
  if (NE.run || (pingT -= dt) > 0) return; const e = me(), b = S.F.b, s = NE.near.find(s => !((NE.asleep.get(s.id) || 0) > S.time)); if (!s) return void (pingT = 3); const to = t2.set(s.x, s.y, s.z).multiplyScalar(b.R).sub(t1.copy(e).setLength(b.R)).clone(); t1.normalize(); to.addScaledVector(t1, -to.dot(t1)); const km = to.length(); to.normalize();
  const f = t2.set(0, 0, -1).applyQuaternion(M.cam.quaternion).applyQuaternion(b.qInv); f.addScaledVector(t1, -f.dot(t1)).normalize(); const g = POI.signal(km, to.dot(f), S.mode !== 'WALK' && S.mode !== 'EVA'); pingT = Math.max(2.5, g.every); if (!(g.v > 0)) return;
  if (!NE.st.nests.some(x => x.id === s.id)) EA.at('sig_ping', t1.copy(M.focus).addScaledVector(to, Math.min(.02, km)), g.v * .9, 60, .4); NE.blip = { to, km, t: S.time };
}

// ---------------------------------------------------------------- a run
function start(what, at, last) {
  if (NE.run || RUN.on || !MON.ready || !walking()) return null; const u = S.man.pos.clone().normalize(), key = S.F.b.key; NE.run = Object.assign(H.begin(what, last), { key, at, dir: across(u).applyAxisAngle(u, R() * 6.283), best: NE.st.best[key] || 0 }); queue = []; aboard = 0; cryT = 2;
  MO.dropChest(); snd.preload(SOUNDS); MO.warmUp(H.kinds(MON.list, key)); if (at) { S.shake = Math.max(S.shake, .9); snd.at('gn_roar2', at.p, { v: .9, ref: 40, rate: .55 }); } return NE.run;
}
export const wake = o => o && !sleeps(o) ? start('nest', o, 0) : null;
// somewhere round you, on the side they come from. a: radians to either side of it
function spot(a, d0, d1) { const p = S.man.pos, u = t1.copy(p).normalize(), f = t2.copy(NE.run.dir).addScaledVector(u, -NE.run.dir.dot(u)).normalize().applyAxisAngle(u, (R() - .5) * 2 * a), q = p.clone().addScaledVector(f, (d0 + R() * (d1 - d0)) / 1000); return q.setLength(M.groundAt(q)); }
const cry = (n, v, rate = 1) => snd.at(n, spot(.15, 90, 130), { v, ref: 90, rate });
function end(how) {
  const r = NE.run; if (!r) return; NE.run = null; queue = []; MO.sweep(); NE.quiet = S.time + H.HUSH; NE.calm = S.time + H.AGAIN; NE.last = { how, done: r.done, waves: r.n }; if (r.at) NE.asleep.set(r.at.id, S.time + H.SLEEP);
  if (how === 'chest') MO.openChest(); else MO.dropChest(); if (how === 'over') { const c = H.chest(r.done); snd.play('ev_clear', .5, .9); MO.spawnTreasureChest(null, { guns: c.guns, pool: H.pool(AR.list, c.tier) }); }
}
function cleared(r) {                                        // one more is behind you. It counts now, whatever happens next
  if (!S.god && H.record(NE.st, r.key, r.done)) save(); if (!r.at) return; const c = H.chest(r.done), o = { guns: c.guns, pool: H.pool(AR.list, c.tier), shut: true };
  if (MON.chest?.shut) Object.assign(MON.chest, o); else MO.spawnTreasureChest(r.at.p.clone().addScaledVector(t1.copy(S.man.pos).sub(r.at.p).addScaledVector(r.at.u, -t1.dot(r.at.u)).normalize(), .0048), o); snd.at('gn_chime', MON.chest.p, { v: .8, ref: 60, rate: .8 });
}
function pump(r, dt) {                                       // so many on their feet at once, the others follow
  if ((pumpT -= dt) > 0) return; pumpT = r.n > 6 ? .35 : .75; const live = MON.live.filter(u => u.nest && !u.dead), room = (low ? 18 : 34) - live.length, a = H.spread(r.n);
  for (let i = 0; i < Math.min(4, room) && queue.length; i++) { const d = MON.list[queue.shift()], u = MO.spawnMonster(d, spot(a, 45, 78), { forceHostile: true, wave: true, hpMul: H.health(r.key, r.n), spdMul: H.speed(r.n) }); if (u) { u.nest = 1; u.born = S.time; } }
  for (const u of live) { const d = u.p.distanceTo(S.man.pos) * 1000; if (d > 170 || d > 60 && live.length < 4 && !queue.length && S.time - u.born > 40) { u.p.copy(spot(a, 38, 50)); u.born = S.time; } }          // whoever got lost is back: nobody should have to look for the last one
}
function run(dt) {
  const r = NE.run; if (S.dead) return end('dead'); if (S.F.b?.key !== r.key) return end('left');
  if (!walking()) { if ((aboard += dt) > H.ABOARD || S.navAlt > 2) end('left'); return; } aboard = 0; if (r.at && r.at.p.distanceTo(S.man.pos) * 1000 > H.FAR) return end('left');
  const ev = H.step(r, dt, r.phase === 'fight' ? left() : 0); if (r.phase === 'signs' && r.cried || r.phase === 'lull' && r.t < 7) { if ((cryT -= dt) < 0) { cryT = 2.5 + R() * 3; cry(R() < .5 ? 'gn_roar1' : 'gn_roar2', .55, .7 + R() * .4); } }
  if (ev === 'cries') cry('gn_horde_far', 1.3, .9); else if (ev === 'wave') { queue = H.wave(MON.list, r.key, r.n); pumpT = 0; cry('gn_wave', 1); }
  else if (ev === 'clear') { cleared(r); snd.play('ev_clear', .35, .8); } else if (ev === 'over') { cleared(r); return end('over'); }
  if (r.phase === 'fight') pump(r, dt);
}
function words() {                                           // one small line, and only while it lasts
  const r = NE.run, b = r && Math.max(r.best, NE.st.best[r.key] || 0), s = !r || r.phase === 'signs' || S.ui === false || S.dead ? '' : [r.phase === 'lull' ? `WAVE ${r.n} CLEARED` : `WAVE ${r.n}`, r.best && r.done > r.best ? 'NEW BEST' : b ? `best ${b}` : '', r.done ? `chest ${H.chest(r.done).guns}` : ''].filter(Boolean).join(' · ');
  if (s !== said) { said = s; line.textContent = s; line.style.display = s ? 'block' : 'none'; }
}
// what F does here. Near enough over the ground: on a steep slope it stands well above you, or below
const by = q => { const p = S.man.pos, u = t1.copy(p).normalize(), d = t2.copy(q).sub(p), y = d.dot(u); return Math.abs(y) < .004 && d.addScaledVector(u, -y).length() * 1000 < REACH; };
function usable() {
  if (!walking() || S.hop || S.car || S.under > 5) return null; const r = NE.run; if (RUN.on) return null;           // the heads first (horde.js): one fight at a time
  if (r) { const c = MON.chest; return r.phase === 'lull' && c?.shut && by(c.p) ? { label: 'TAKE THE CHEST', use: () => end('chest') } : null; }
  for (const o of NE.live.values()) if (!sleeps(o) && by(o.p)) return { label: 'WAKE THE NEST', use: () => wake(o) }; return null;
}
export function places() { const n = {}; return NE.st.nests.filter(x => bodies[x.b]).map(x => { const o = bodies[x.b], p = new V(...x.p), k = n[x.b] = (n[x.b] || 0) + 1; return { place: 1, body: o, name: `Nest${k > 1 ? ' ' + k : ''}, ${o.name}`, sub: NE.st.best[x.b] ? `best wave ${NE.st.best[x.b]}` : '', lat: latOf(p), lon: lonOf(p), alt: .35, p, mine: true, nest: true }; }); }
// not through it
function block(m) { for (const o of NE.live.values()) { const d = t1.copy(m.pos).sub(o.p); d.addScaledVector(o.u, -d.dot(o.u)); const l = d.length() * 1000; if (l < 2.3 && l > .01) { m.pos.addScaledVector(d.normalize(), (2.3 - l) / 1000); return d.clone(); } } return null; }

export function init(w) {
  grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); line = document.createElement('div'); line.id = 'nestline'; line.style.cssText = 'position:fixed;left:50%;top:108px;transform:translateX(-50%);display:none;pointer-events:none;z-index:5;white-space:nowrap;font:700 12px "JetBrains Mono",monospace;letter-spacing:.1em;color:#ffb9a8;opacity:.85;text-shadow:0 1px 3px #000,0 0 8px rgba(120,10,0,.8)'; document.body.append(line); if (M.touch) document.head.append(Object.assign(document.createElement('style'), { textContent: '#nestline{top:58px!important}@media (orientation:landscape){#nestline{top:26px!important}}' }));          // on a phone it goes between the buttons and the health, or above the radar
  const drones = mpx.drones, dhit = mpx.dhit, what = mpx.what, car = mpx.car, walls = mpx.walls, was = mine.places; mine.places = () => [...was(), ...places()];
  mpx.drones = () => { const d = drones(); if (NE.run || !NE.live.size) return d; const L = [...NE.live.values()].filter(o => o.d < 400 && !sleeps(o)).map(o => o.shot); return L.length ? [...d, ...L] : d; };
  mpx.dhit = (o, k, n) => o.nest?.shot === o ? void wake(o.nest) : dhit(o, k, n); mpx.walls = (m, ...a) => { const n = walls?.(m, ...a); return block(m) || n; };
  mpx.what = L => { const u = usable(); if (u) { L.push(['F', u.label, 'act']); return true; } return what?.(L) || false; }; mpx.car = () => { const u = usable(); if (u) { u.use(); return true; } return car?.() || false; };
}
export function update(dt) {
  if (!grp) return; const ok = here(), key = ok ? S.F.b.key : null; if (key !== body) { if (NE.run) end(S.dead ? 'dead' : 'left'); for (const o of [...NE.live.values()]) hide(o); NE.near = []; NE.blip = null; NE.foot = NE.quiet = 0; lookT = 0; body = key; if (ok) snd.preload(SOUNDS); }
  if (ok) {
    if ((lookT -= dt) < 0) { lookT = 1; scan(S.F.b); } if (NE.run) run(dt); draw(dt); ping(dt); if (walking()) { NE.foot += dt; NE.sat = 0; } else if ((NE.sat = (NE.sat || 0) + dt) > 20) NE.foot = 0;
    if (!NE.run && !RUN.on && !NONE && walking() && NE.foot > H.FOOT && S.time > NE.calm && S.dark > .6 && !(S.under > 3)) { const n = H.night(key, S.ms); if (n) start('night', null, n.waves); }
  }
  S.hush = !!NE.run || S.time < NE.quiet;                    // nothing else turns up: creatures.js, mystery.js, monsters.js and horde.js wait
  const k = H.omen(NE.run), blink = Math.sin(S.time * 11) + Math.sin(S.time * 17.3) > .9 ? 1 : 0, want = 1 - k * (.5 + .4 * blink); S.dim = (S.dim ?? 1) + (want - (S.dim ?? 1)) * Math.min(1, dt * 9); words();
}
// for the console and the tests. A nest right in front of you, awake unless told otherwise, and a bad night now. Not on a silent world
export function put(d = 11) { if (!here() || !walking() || !MON.ready || NE.run) return null; const m = S.man, o = show('here' + ++extra, m.pos.clone().addScaledVector(m.h, d / 1000)); o.made = 1; return o; }
export const force = () => { const o = put(); return !!o && !!wake(o); };
export const forceNight = (n = 3) => here() && walking() && !!start('night', null, n);
export const seen = () => ({ run: NE.run && { what: NE.run.what, phase: NE.run.phase, n: NE.run.n, done: NE.run.done, t: +NE.run.t.toFixed(1), left: left() }, last: NE.last, line: said, hush: !!S.hush, dim: +(S.dim ?? 1).toFixed(2), live: [...NE.live.values()].map(o => [o.id, Math.round(o.d)]), near: NE.near.slice(0, 3).map(s => +s.km.toFixed(2)), best: { ...NE.st.best }, chest: MON.chest && { shut: MON.chest.shut, guns: MON.chest.guns } });
