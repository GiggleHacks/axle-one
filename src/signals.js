// signals.js v1.0 - always something out there: three signals around you, on every solid world but Earth and on the sea bed. Follow the radar, find it, carry it, bring it to the ship. The rules are in hunt.js.
// Nothing is said in the middle of the screen. The radar shows where, a ping gets faster, a light stands over the place when you are close, and two short lines under the radar say how far and what you carry. Local to each player.
import * as THREE from 'three';
import * as M from './main.js'; import { S, mpx, low } from './main.js'; import * as H from './hunt.js'; import * as BD from './build.js'; import * as DG from './dig.js'; import * as CR from './creatures.js'; import * as OC from './ocean.js'; import * as AN from './anomalies.js'; import * as SFX from './soundfx.js'; import * as snd from './audio.js'; import * as AP from './apollo.js'; import { mine } from './hud.js'; import { bodies, latOf, lonOf } from './ephem.js';
const V = THREE.Vector3, Q = THREE.Quaternion, C3 = THREE.Color, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), qa = new Q(), KEY = 'axle.hunt', Y = new V(0, 1, 0);
export const COL = { wreck: 0xffb84a, buried: 0xb98cff, runner: 0x5cf0c8, guarded: 0xff5a48, chest: 0xffd76a, relic: 0x9fd0ff, lost: 0xff5ad0 };
export const SI = { st: H.fresh(), on: false, L: [null, null, null], lost: null, near: null, off: false };
let grp, body = null, sea = false, cur = 0, lookT = 0, pingT = 2, storeT = 0, last = null, dead = false, say = '', sayT = 0, one, two, was1 = '', was2 = '';
try { SI.st = H.read(JSON.parse(localStorage.getItem(KEY))); } catch { } cur = SI.st.n;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SI.st)); } catch { } }, tell = (t, s = 3.2) => { say = t; sayT = s; };
const walking = () => S.mode === 'WALK' && !S.dead, me = () => S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos, inShip = () => S.mode === 'FLY' || S.mode === 'LANDED';
const land = () => { const b = S.F.b; return !!b && S.F.rot && S.nav === b && !S.sea && b.key !== 'earth' && b.key !== 't1e' && !b.d?.gas && b.type !== 'star' && b.type !== 'bh' && b.R > 200; };
const ok = () => !SI.off && S.mode !== 'TITLE' && !S.racing && !S.battle && (S.sea ? OC.O.on : land() && S.navAlt < 12);
// ---------------------------------------------------------------- what they look like, metres, standing on y = 0
const MT = {}, mat = (n, o) => MT[n] ||= new THREE.MeshStandardMaterial(o), G = {}; const geo = () => { if (G.ball) return; G.ball = new THREE.SphereGeometry(1, 16, 12); G.box = new THREE.BoxGeometry(1, 1, 1); G.cyl = new THREE.CylinderGeometry(1, 1, 1, 10); G.cone = new THREE.ConeGeometry(1, 1, 8); { const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, .5, 0), p = g.attributes.position, c = new Float32Array(p.count * 4).fill(1); for (let i = 0; i < p.count; i++) if (p.getY(i) > .5) c[i * 4 + 3] = 0; g.setAttribute('color', new THREE.BufferAttribute(c, 4)); G.beam = g; } G.ring = new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2); };
const put = (g, k, m, p, s, r) => { const o = new THREE.Mesh(G[k], m); o.position.set(...p); o.scale.set(...(typeof s === 'number' ? [s, s, s] : s)); if (r) o.rotation.set(...r); o.castShadow = !low; g.add(o); return o; };
const shine = (n, c, k = 1.4) => MT[n] ||= new THREE.MeshBasicMaterial({ color: new C3(c).multiplyScalar(k) }), veil = (c, o) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide });          // not added to what is behind it: that would be white on white on the Moon
function box(g, c, n) { const w = mat('case', { color: 0x39424c, roughness: .55, metalness: .6 }), l = shine('in' + n, c, 2.2); put(g, 'box', w, [0, .3, 0], [1.15, .6, .75]); put(g, 'box', w, [0, .68, 0], [1.2, .14, .8]); put(g, 'box', l, [0, .6, 0], [1.17, .05, .77]); for (const x of [-.4, .4]) put(g, 'box', l, [x, .32, .385], [.07, .3, .02]); }
const MAKE = {
  wreck(g, o) { AN.dress(o.seed < .5 ? 'probe' : 'satellite', g, o.seed); const b = new THREE.Group(); b.position.set(0, 0, 2.6); g.add(b); box(b, COL.wreck, 'wreck'); },
  buried(g, o) { AN.dress('crystal', g, o.seed); g.scale.setScalar(.27); },
  guarded(g, o) { AN.dress('beacon', g, o.seed); const b = new THREE.Group(); b.position.set(0, 0, 1.6); g.add(b); box(b, COL.guarded, 'guarded'); },
  chest(g) { const w = mat('wood', { color: 0x5a3a1c, roughness: .9 }), i = mat('gold', { color: 0xc99a35, roughness: .35, metalness: .8, emissive: 0x3a2604 }); put(g, 'box', w, [0, .32, 0], [1.3, .64, .85]); const l = put(g, 'cyl', w, [0, .64, 0], [.425, 1.3, .32], [0, 0, Math.PI / 2]); l.scale.set(.32, 1.3, .425); for (const x of [-.5, 0, .5]) put(g, 'box', i, [x, .36, 0], [.09, .74, .89]); put(g, 'box', shine('lock', COL.chest, 2), [0, .56, .45], [.16, .2, .05]); },
  runner(g, o) { const b = mat('run', { color: 0x1c6a5a, emissive: 0x2ad8ac, emissiveIntensity: .75, roughness: .4 }), d = mat('eye', { color: 0x050606 }); put(g, 'ball', b, [0, .55, .05], [.36, .34, .46]); put(g, 'ball', b, [0, .86, -.34], .23); for (const s of [-1, 1]) { put(g, 'ball', d, [s * .1, .9, -.54], .05); put(g, 'cyl', b, [s * .1, 1.18, -.3], [.018, .34, .018], [.25, 0, -s * .3]); put(g, 'ball', shine('tip', COL.runner, 2.4), [s * .15, 1.36, -.26], .055); for (const z of [-.2, .28]) { const h = new THREE.Group(); h.position.set(s * .2, .34, z); put(h, 'cyl', b, [0, -.17, 0], [.05, .34, .05]); g.add(h); (o.legs ||= []).push(h); } } },
  lost(g) { box(g, COL.lost, 'lost'); },
};
function show(o) { const g = new THREE.Group(), a = new THREE.Group(); MAKE[o.kind](a, o); g.add(a); o.a = a; o.beam = new THREE.Mesh(G.beam, Object.assign(veil(COL[o.kind], 0), { vertexColors: true })); o.beam.scale.set(.16, 34, .16); g.add(o.beam); if (o.kind === 'buried') { o.ring = new THREE.Mesh(G.ring, veil(COL.buried, 0)); o.ring.material.depthTest = false; o.ring.renderOrder = 8; g.add(o.ring); } grp.add(g); o.m = g; }
function hide(o) { if (!o?.m) return; o.m.removeFromParent(); for (const x of [o.beam, o.ring]) x?.material.dispose(); o.m = null; }
export function spare() { geo(); const g = new THREE.Group(); for (const k in MAKE) { const h = new THREE.Group(); MAKE[k](h, { seed: .3 }); g.add(h); } g.add(new THREE.Mesh(G.beam, Object.assign(veil(0xffffff, 0), { vertexColors: true })), new THREE.Mesh(G.ring, veil(0xffffff, 0))); return g; }
// ---------------------------------------------------------------- where they are
const across = u => { const e = new V(0, 1, 0).cross(u); return e.lengthSq() < 1e-6 ? e.set(1, 0, 0) : e.normalize(); };          // some way along the ground
function around(e, a, dist) { const u = e.clone().normalize(), x = across(u), z = new V().crossVectors(u, x); return e.clone().addScaledVector(x, Math.cos(a) * dist / 1000).addScaledVector(z, Math.sin(a) * dist / 1000); }
function settle(o) {                                         // sharper ground comes in as you get closer
  if (S.sea) return void o.p.setLength(OC.floorAt(o.p)); if (o.deep) { const P = M.world.planets.get(S.F.b); if (P && !o.open) o.p.setLength(P.terrain(o.p) - o.deep / 1000); return; } if (o.keep) return; o.p.setLength(M.groundAt(o.p));
}
function lay(i, dist) {                                      // signal i, around where you are now
  const o = SI.L[i], e = me(); let a = o.angle; for (let k = 0; k < 12; k++, a += .55) { o.p = around(e, a, dist || o.dist); if (S.sea || S.F.b.key !== 'moon' || !AP.kept(o.p, 90)) break; }          // nobody digs at the Apollo sites
  o.open = false; settle(o); o.up = o.p.clone().normalize(); o.h = across(o.up).applyAxisAngle(o.up, o.angle); o.mid = o.tg = null; o.st = 'idle'; o.t = 0; o.wake = false;
}
function fill(i, kind, dist) { hide(SI.L[i]); const o = SI.L[i] = H.signal(SI.st, cur++, i, S.sea); if (kind) { o.kind = kind; } if (o.kind === 'buried') o.deep = 3.4 + o.seed * 3; lay(i, dist); return o; }
function empty() { SI.L.forEach(hide); SI.L = [null, null, null]; hide(SI.lost); SI.lost = null; SI.near = null; }
function lostHere() { const l = SI.st.lost; if (!l || l.b !== S.F.b.key || l.sea !== !!S.sea) return null; const o = { kind: 'lost', lost: 1, p: new V(...l.p), seed: .5 }; o.keep = !S.sea && DG.under(o.p) > 2; settle(o); o.up = o.p.clone().normalize(); o.h = across(o.up); return o; }
// the console: signal wreck, 14 m ahead
export function force(kind) { if (!ok() || !!S.sea !== (kind === 'chest') || !MAKE[kind] || kind === 'lost') return false; const o = fill(0, kind, 14), e = me(), u = e.clone().normalize(), f = new V(0, 0, -1).applyQuaternion(M.cam.quaternion).applyQuaternion(S.F.b.qInv); f.addScaledVector(u, -f.dot(u)).normalize(); o.p.copy(e).addScaledVector(f, .014); settle(o); o.up.copy(o.p).normalize(); return true; }
// ---------------------------------------------------------------- finding, carrying, storing, losing
const burst = (p, c, n = 26) => { const u = p.clone().normalize(), k = new C3(c); for (let i = 0; i < (low ? n / 2 : n); i++) M.emit(p, t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.006).addScaledVector(u, .002 + R() * .004).clone(), .08 + R() * .16, .7 + R() * 1.1, [k.r * 2.4, k.g * 2.4, k.b * 2.4], .9); };
function chase(n, near) { if (S.sea || !walking()) return; for (let i = 0; i < n; i++) { const c = CR.spawn(i % 3 === 2 ? 'skitter' : 'stalker', near ? 17 + R() * 9 : 42 + R() * 18, near ? i / n * 6.283 + R() * .5 : Math.PI + (R() - .5) * 2.4); if (c) c.angry = 1; } }
function got(kind, worth, p) { const s = SI.st, w = H.take(s, kind, worth); s.n++; save(); burst(p, COL[kind]); snd.play('ev_chest', .75); SFX.at('found', p, .7, 20); tell(`${H.KINDS[kind].name.toUpperCase()} +${w}`); const n = H.hunters(s.haul.length); if (n) chase(n); return w; }
function pick(o, i) { hide(o); got(o.kind, o.worth, o.p); fill(i); }
function board(dt) {                                         // in the ship, or beside it: one after the other they go in
  const s = SI.st; if (!s.haul.length || !(inShip() && !S.dead || walking() && !S.noShip && !S.rec && S.man.pos.distanceTo(S.pos) < .011)) return void (storeT = .5); if ((storeT -= dt) > 0) return; storeT = .55;
  s.best = Math.max(s.best, H.sum(s.haul)); const x = H.store(s); save(); snd.play('ev_pickup', .7, .9 + .06 * Math.min(8, s.haul.length)); if (x.up) { snd.play('found', .9); tell(`NEW: ${x.up.name.toUpperCase()}`, 9); powers(); } else if (!s.haul.length && !(sayT > 4)) { const n = H.next(s); tell(n ? `SAFE ${s.bank} OF ${n.at}` : `SAFE ${s.bank}`, 5); }
}
function powers() { S.hook = H.has(SI.st, 'hook'); S.jetx = H.has(SI.st, 'jet') && S.F.b?.key !== 'earth' ? 1.6 : 1; }
function died() { const s = SI.st; if (!last || !s.haul.length) return; s.best = Math.max(s.best, H.sum(s.haul)); H.drop(s, last.b, last.p, last.sea); save(); hide(SI.lost); SI.lost = null; lookT = 0; }
// ---------------------------------------------------------------- the one that runs. It is quicker than a walk and slower than a run, and it has to rest. A shot stops it for a while
function run(o, dt, e) {
  const d = o.p.distanceTo(e) * 1000, u = o.up.copy(o.p).normalize(), away = t1.copy(o.p).sub(e); away.addScaledVector(u, -away.dot(u)); if (away.lengthSq() < 1e-14) away.copy(o.h); away.normalize(); o.t -= dt; let v = 0;
  if (o.st === 'stun') { if (o.t <= 0) o.st = 'idle'; } else if (o.st === 'rest') { if (o.t <= 0) o.st = 'idle'; } else if (o.st === 'flee') { v = 8.4; o.h.lerp(t2.copy(away).applyAxisAngle(u, o.bend), Math.min(1, dt * 5)); if (o.t <= 0) { o.st = d < 60 ? 'rest' : 'idle'; o.t = 1.7; } }
  else if (d < 30 && walking()) { o.st = 'flee'; o.t = 3 + R() * 1.6; o.bend = (R() - .5) * 1.5; SFX.at('sig_ping', o.p, .9, 40, 2); } else if (o.t <= 0) { o.t = 1.5 + R() * 3; o.go = R() < .5; o.h.applyAxisAngle(u, (R() - .5) * 2); } else if (o.go) v = 1.3;
  o.h.addScaledVector(u, -o.h.dot(u)).normalize(); if (v) { o.p.addScaledVector(o.h, v * dt / 1000); o.p.setLength(M.groundAt(o.p)); } o.v = v; o.mv = (o.mv || 0) + dt * v * 1.5; o.a.position.y = v > 3 ? Math.abs(Math.sin(o.mv * .6)) * .5 : 0; o.a.rotation.z = o.st === 'stun' ? 1.3 : 0; o.legs?.forEach((l, i) => { l.rotation.x = Math.sin(o.mv + (i % 3 ? Math.PI : 0)) * .7 * Math.min(1, v); });
  o.mid.copy(o.p).addScaledVector(u, .0006);
}
const target = o => ({ local: 1, hunt: o, tame: 1, r: .75, hp: 9, p: o.mid, foot: o.p, dead: 0, K: { mid: .6, col: [.2, 1, .8] } });
// ---------------------------------------------------------------- every picture
const each = f => { for (let i = 0; i < 3; i++) if (SI.L[i]) f(SI.L[i], i); if (SI.lost) f(SI.lost, -1); };
function step(o, i, dt, e) {
  o.d = o.p.distanceTo(e) * 1000; if (o.kind === 'runner' && o.d < 400) { o.mid ||= o.p.clone(); if (!o.m) show(o); run(o, dt, e); o.d = o.p.distanceTo(e) * 1000; } if (o.d < 420 && !o.m) show(o); else if (o.d > 520 && o.m) hide(o); if (!o.m) return;
  const f = S.F.b.q; M.gun.toCam(o.p, o.m.position); M.lookQ(o.h, o.up, o.m.quaternion); o.m.quaternion.premultiply(f);
  if (o.deep) { if (!o.open && o.d < 40 && !DG.rock(t1.copy(o.p).addScaledVector(o.up, .0004))) { o.open = true; SFX.at('found', o.p, .6, 25); } o.a.visible = o.open; o.ring.visible = !o.open; o.ring.position.y = o.deep + .25; o.ring.scale.setScalar(1.2 + 1.6 * (S.time * .7 % 1)); o.ring.material.opacity = clamp(1.6 - o.d / 45, 0, 1) * (1 - S.time * .7 % 1); }
  const k = o.lost ? .75 : clamp(1.5 - o.d / 80, 0, .5); o.beam.visible = k > .01; o.beam.material.opacity = k * (.75 + .25 * Math.sin(S.time * 3)); const w = clamp(o.d * .0022, .08, .6); o.beam.scale.set(w, o.lost ? 120 : 26, w); o.beam.position.y = o.deep ? o.deep : .6;
  if (o.d < 130 && (!o.deep || o.open)) BD.glows.push({ p: o.p, up: o.up, h: 1.3, c: COL[o.kind], i: 7, r: 15 });
  if (o.kind === 'guarded' && !o.wake && o.d < 13 && walking()) { o.wake = true; SFX.at('slab_wake', o.p, .9, 30); chase(3, true); }
  const reach = o.kind === 'wreck' ? 3.9 : o.kind === 'runner' ? 1.9 : o.deep ? 3.3 : S.sea ? 3 : 2.6; if (o.d < reach && S.mode === 'WALK' && !S.dead && !S.hop && (!o.deep || o.open)) { if (!o.lost) return pick(o, i); hide(o); SI.lost = null; const n = H.recover(SI.st); save(); burst(o.p, COL.lost, 40); snd.play('ev_chest', .8); tell(`HAUL BACK: ${n}`); }
}
export function update(dt) {
  if (!grp) return; sayT -= dt; const e = me(); if (S.dead) { if (!dead) { dead = true; died(); } } else { dead = false; if (land() && S.navAlt < 30 || S.sea) last = { b: S.F.b.key, sea: !!S.sea, p: e.toArray() }; else if (S.mode !== 'TITLE') last = null; }
  board(dt); powers(); SI.on = ok() && !S.dead; if (!SI.on) { if (!S.dead && body) { empty(); body = null; } SI.near = null; return lines(); }
  if (body !== S.F.b.key || sea !== !!S.sea) { empty(); body = S.F.b.key; sea = !!S.sea; cur = SI.st.n; lookT = 0; }
  if ((lookT -= dt) < 0) { lookT = .8; const calm = walking() || S.vel.length() < .25; for (let i = 0; i < 3; i++) { const o = SI.L[i]; if (!o) { if (calm) fill(i); } else if (calm && o.p.distanceTo(e) * 1000 > (S.sea ? H.SEA : H.RINGS)[i][1] * 1.5 + 60) { hide(o); lay(i); } else settle(o); } if (!SI.lost && SI.st.lost) SI.lost = lostHere(); else if (SI.lost) settle(SI.lost); }
  each((o, i) => step(o, i, dt, e)); SI.near = null; each(o => { if (o.d >= 0 && (!SI.near || o.d < SI.near.d)) SI.near = o; });
  const n = SI.near; if (n && !AN.AN.sig && (pingT -= dt) < 0) { const far = inShip() ? 3000 : S.sea ? 260 : 900, k = clamp(1 - n.d / far, 0, 1); pingT = 6.5 - 5.8 * Math.sqrt(k); if (k > 0) SFX.at(n.kind === 'guarded' ? 'sig_sos' : 'sig_ping', t1.copy(M.focus).addScaledVector(t2.copy(n.p).sub(M.focus).normalize(), Math.min(.015, n.d / 1000)), .13 + .4 * k, 60, n.deep ? .7 : n.kind === 'runner' ? 1.5 : 1); }
  lines();
}
// two short lines under the radar
const long = d => d < 1000 ? `${Math.round(d)} m` : `${(d / 1000).toFixed(1)} km`;
function lines() {
  if (!one) return; const n = SI.near, s = SI.st, c = s.haul.length; let a = '', b = ''; if (sayT > 0) a = say; else if (n) { const flat = n.deep && !n.open ? Math.sqrt(Math.max(0, n.d ** 2 - n.deep ** 2)) : 99; a = flat < 9 ? `DIG ${Math.round(n.deep)} m DOWN` : `${n.lost ? 'YOUR HAUL' : H.has(s, 'scanner') || n.d < 45 ? H.KINDS[n.kind].name.toUpperCase() : 'SIGNAL'} ${long(n.d)}`; }
  if (c) b = `CARRYING ${c} (${H.sum(s.haul)}) NEXT x${H.times(c)}`; if (a !== was1) one.textContent = was1 = a; if (b !== was2) two.textContent = was2 = b;
}
// for the radar: [where, colour, how bright]
export function marks() { if (!SI.on) return []; const L = [], all = H.has(SI.st, 'scanner'); each(o => L.push([o.p, '#' + new C3(o.lost || all || o.d < 45 ? COL[o.kind] : 0xffd27a).getHexString(), o === SI.near ? .55 + .45 * Math.sin(S.time * 5) : .55])); return L; }
// for the star map: the page LOG, and your lost haul among the places
function page() { const s = SI.st, n = H.next(s); return `<h4>Signals</h4><div class="stats"><div><b>${Object.values(s.got).reduce((a, b) => a + b, 0)}</b>finds</div><div><b>${s.bank}</b>points in the ship</div><div><b>${s.best}</b>best haul</div><div><b>${n ? `${s.bank}/${n.at}` : 'all'}</b>${n ? 'to the ' + n.name.toLowerCase() : 'unlocked'}</div></div>` + H.UPGRADES.map(u => `<button class="row ${s.bank >= u.at ? 'seen' : ''}" disabled><b>${u.name}</b><i>${u.what}</i><u>${s.bank >= u.at ? 'yours' : u.at + ' points'}</u></button>`).join('') + Object.keys(H.KINDS).map(k => `<button class="row ${s.got[k] ? 'seen' : ''}" disabled><b>${s.got[k] ? H.KINDS[k].name[0].toUpperCase() + H.KINDS[k].name.slice(1) : '???'}</b><i>${s.got[k] ? 'found' : 'not found yet'}</i><u>${s.got[k] || ''}</u></button>`).join('') + '<h4>Flight plan</h4>'; }
const lostPlace = () => { const l = SI.st.lost, b = l && bodies[l.b]; if (!b) return []; const p = new V(...l.p), d = p.clone().normalize(); return [{ place: 1, body: b, name: `My lost haul, ${b.name}`, sub: '', lat: latOf(d), lon: lonOf(d), alt: .35, p, mine: 1 }]; };
export function init(w) {
  geo(); grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); const box = document.getElementById('radar'); one = document.createElement('div'); two = document.createElement('div'); one.id = 'sig1'; two.id = 'sig2'; box?.append(one, two); const css = document.createElement('style'); css.textContent = '#sig1,#sig2{white-space:nowrap;letter-spacing:.06em;line-height:1.5}#sig1{color:#ffd27a}#sig2{color:#eaf5fc;font-size:9px}'; document.head.append(css);
  const places = mine.places; mine.places = () => [...lostPlace(), ...places()]; mine.log = page; AN.AN.found = o => { if (!S.dead) got('relic', H.KINDS.relic.worth, o.p); };
  const drones = mpx.drones, dhit = mpx.dhit; mpx.drones = () => { const d = drones(), L = SI.on ? SI.L.filter(x => x?.kind === 'runner' && x.m && x.mid) : []; return L.length ? [...d, ...L.map(o => o.tg ||= target(o))] : d; }; mpx.dhit = (o, w, n) => { if (!o?.hunt) return dhit(o, w, n); const h = o.hunt; h.st = 'stun'; h.t = 5; burst(h.mid, COL.runner, 8); };
}
export const seen = () => ({ on: SI.on, L: SI.L.map(o => o && [o.kind, Math.round(o.d ?? -1), o.st, !!o.open]), lost: SI.lost && Math.round(SI.lost.d ?? -1), haul: SI.st.haul.length, bank: SI.st.bank, best: SI.st.best, got: SI.st.got, line: [was1, was2], hook: S.hook, jet: S.jetx });
