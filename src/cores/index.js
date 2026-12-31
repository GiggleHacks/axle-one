// cores/index.js v1.0 - the hollow middle of a world: the way down, the seal, the chamber, what lives there and what is kept there. One engine for all of them; a world is a few lines of data (worlds/, README.md).
// The core lies under a fixed place on its world: its way down and chamber are real holes in the digging code's rock (dig.js, carve.js), so walking, shooting, building and the camera work in there as anywhere underground.
import { label } from '../cmd.js'; import * as THREE from 'three';
import { WORLDS, COMMON } from './worlds/index.js';
import * as R from './rules.js';
import { bite } from '../law.js';
import * as G from './geom.js';
import * as X from './radial.js';
import * as A from './art.js';
import { TWIST } from './twists.js';
import * as M from '../main.js';
import { S, mpx, toW } from '../main.js';
import { I } from '../input.js';
import { mp, tx } from '../mp.js';
import { bodies, dirOf } from '../ephem.js';
import * as DG from '../dig.js';
import * as Q1 from '../quake.js';
import { cut, fine } from '../carve.js';
import * as snd from '../audio.js';
import * as MON from '../monsters.js';
import * as AR from '../arsenal.js';
import { rocket as makeRocket, free as freeRocket } from '../riprocket.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, TAU = Math.PI * 2, NECK = G.NECK, KEEP = 3 * 36e5, NOALIENS = typeof location !== 'undefined' && location.search.includes('noaliens');
// every world with ground to dig keeps its core at its very middle. The Sun and the gas giants cannot be dug, so theirs stay at the end of a way down
const middle = k => !!bodies[k] && !bodies[k].gas && k !== 'sun';
const floorAt = (c, x, z, y, step) => c.mid ? X.floorUnder(c.solids, x, y, z, step) : G.floorUnder(c.solids, x, z, y, step);
export const CO = { cores: new Map(), cur: null, state: null, pending: new Map() };
// how far the eye closes in each heart, measured from pictures of it (test/play/coreexp.mjs). Whatever is not here: 1
export const EXPO = { moon: .448, phobos: .722, ceres: .4, europa: .85, callisto: 2.2, saturn: .661, mimas: .85, enceladus: .213, tethys: .334, dione: .655, rhea: .471, iapetus: .471, uranus: .85, ariel: .318, umbriel: 2.2, titania: .722, oberon: 1.69, pluto: .35, proximab: 2.2, t1b: 2.2, t1c: .133, t1g: .85, t1h: .475 };
export const expo = () => CO.cur?.inside ? EXPO[CO.cur.def.key] ?? 1 : null;          // in a heart the daylight and the pale rock up top have no say
let hud, world, panel, mark, said = new Set(), roomK = '', looped = '', muffled = false;          // looped: the ambience that is playing, which has to be told to stop
const walkingNow = () => S.mode === 'WALK', t1 = new V(), t2 = new V(), qa = new THREE.Quaternion(), mx = new THREE.Matrix4(), L = { x: 0, y: 0, z: 0 };
// ---------------------------------------------------------------- hooks into the rest of the game. Each answers only for its own core and hands the rest on
export function init(h, w) {
  hud = h; world = w; page(); mp.core = got;
  const floor = mpx.floor; mpx.floor = (p, g) => standOn(p, floor ? floor(p, g) : g);
  const walls = mpx.walls; mpx.walls = (m, up, from, hh) => { const n = walls?.(m, up, from, hh); return push(m) || n; };
  const ins = mpx.inside; mpx.inside = p => solid(p) || ins?.(p);
  const ray = mpx.wallRay; mpx.wallRay = (p, q) => shotAt(p, q) || ray?.(p, q);
  const struck = mpx.struck; mpx.struck = (w2, p, d, dmg) => w2?.core ? shot(w2.core, p, Math.min(80, dmg * 13)) : struck?.(w2, p, d, dmg);
  const drones = mpx.drones, dhit = mpx.dhit; mpx.drones = () => { const d = drones ? drones() : [], c = CO.cur; return c?.targets.length ? [...d, ...c.targets.filter(t => !t.off)] : d; }; mpx.dhit = (o, w2, n) => o.coreT ? o.coreT(w2 === 24 ? n : w2 === 2 || w2 === 12 ? 0 : ({ 0: 13 * n, 3: 38, 5: 45, 8: 28, 9: 18, 10: 16, 13: 24 * n, 14: 45, 15: 95 * n, 17: 26 }[w2] ?? 20 * n)) : dhit?.(o, w2, n);          // rockets and BFG balls count once, by their blast
  const blast = mpx.blast; mpx.blast = (p, r, dmg) => { boomAt(p, r, Math.min(400, dmg * 4)); blast?.(p, r, dmg); };
  mpx.gee = (p, g) => { const c = CO.cur; if (!c) return g; G.toLocal(c.F, p, L); const d = Math.hypot(L.x, L.y - c.yc, L.z); return d < c.R ? c.def.chamber.gravity * (c.gk ?? 1) : c.mid && d < c.R * 5 ? Math.max(g, c.def.chamber.gravity) : g; };          // a small moon hardly pulls, and you would sail out of the far side of its middle
  mpx.normal = p => { const c = CO.cur; if (!c) return null; G.toLocal(c.F, p, L); const f = floorAt(c, L.x, L.z, L.y, .8); return f.on && (c.mid ? Math.hypot(L.x, L.y, L.z) : L.y) - f.top < .8 ? p.clone().normalize() : null; };
  mpx.inCore = () => !!CO.cur?.inside;          // the tunnels' crystals and specks stay out of a heart: grown to its size they were a milky wash
  mpx.step = () => { const c = CO.cur; if (!c || !(c.inside || !c.mid && c.deep > 3)) return undefined; for (const t of c.twists) { const s = t.step?.(); if (s !== undefined) return s; } return `step_${c.def.footstep}${1 + (Math.random() * 3 | 0)}`; };
  mpx.wind = (p, d, dt) => { const c = CO.cur; if (!c?.inside || !c.windNow.lengthSq()) return; G.toLocal(c.F, p, L); if (Math.hypot(L.x, L.y - c.yc, L.z) < c.R) d.addScaledVector(bodyOf(c, c.windNow, t2), dt * 4); };
  DG.D.soft = soft; DG.D.core = size; DG.D.calm = p => { const c = CO.cur; if (!c) return false; G.toLocal(c.F, p, L); if (c.mid) return Math.hypot(L.x, L.y, L.z) < c.R * 1.3; return Math.hypot(L.x, L.z) < c.R * 2.2 && L.y < 10; };
}
// how big a hole may be on the way to the middle of a world, km. The pace goes by the world's size, so that it is a good while's work everywhere
let bitT = 0;
function size(b, p, k, deep) {
  if (!WORLDS[b?.key] || !middle(b.key)) return undefined; const dt = S.time - bitT; bitT = S.time; return bite(b.R, k, deep * 1000, p.length() * 1000 - WORLDS[b.key].chamber.R, dt) / 1000;
}
function soft(b, p) {          // how big a hole may be here: smaller the harder the layer. The walls of the way and of the chamber are rock like any other: dig round the barriers, in through the roof or out through the floor
  const c = CO.cores.get(b?.key); if (!c || c.mid) return 1; G.toLocal(c.F, p, L); if (Math.hypot(L.x, L.z) > 600 || L.y > 40) return 1; return Math.max(.45, R.digScale(c.def, c.groundY(L.x, L.z) - L.y));
}
// holes of yours in the walls we draw: what is in a hole is cut out of them, exactly as dig.js does with its own
function gouge(c) {
  const W = DG.field(c.b); if (!c.vis || !W || c.cutSv === W.sv) return; c.cutSv = W.sv; const here = new Set(), q = {};
  for (const o of W.F.list) if (!o.core && !o.wait) { G.toLocal(c.F, o, q); if (Math.hypot(q.x, q.y - c.yc, q.z) - (c.mid ? o.R * 1000 : 0) < c.R * 2 + 260) here.add(o); }
  const lost = [...c.cut].some(o => !here.has(o)); if (lost) c.cut.clear(); const fresh = [...here].filter(o => !c.cut.has(o)); if (!lost && !fresh.length) return; for (const o of here) c.cut.add(o);
  const at = {}, d = {};
  for (const w of c.walls) {
    let touched = lost; if (lost) for (const u of w.parts) u.V = u.V0;
    for (const o of lost ? here : fresh) {
      G.toLocal(c.F, o, at); const f = w.ball && c.flip ? -1 : 1, cx = at.x, cy = w.ball ? (at.y - c.yc) * f : at.y, cz = at.z * f, r = o.R * 1000, k = DG.lip(o, o), e = Math.max(.3, o.r * 200), box = Q => Math.max(Q[0] - cx, cx - Q[3], Q[1] - cy, cy - Q[4], Q[2] - cz, cz - Q[5]) > r;
      for (const u of w.parts) { if (box(u.box)) continue; const was = u.V; u.V = cut(fine(was, 9, cx, cy, cz, r, e), 9, (x, y, z) => { x -= cx; y -= cy; z -= cz; if (x * x + y * y + z * z > r * r) return -1; G.dirBody(c.F, x, y * f, z * f, d); return o.sd(d.x / 1000, d.y / 1000, d.z / 1000) * 1000 - k; }); if (u.V !== was) touched = true; }
    }
    if (touched) { let n = 0; for (const u of w.parts) n += u.V.length; const all = new Float32Array(n), b = new THREE.InterleavedBuffer(all, 9); n = 0; for (const u of w.parts) { all.set(u.V, n); n += u.V.length; } w.mesh.geometry.dispose(); const g = w.mesh.geometry = new THREE.BufferGeometry(); for (const [name, off] of [['position', 0], ['normal', 3], ['aCol', 6]]) g.setAttribute(name, new THREE.InterleavedBufferAttribute(b, 3, off)); }
  }
}
function cuttable(c, mesh, ball) {          // a wall as plain numbers, in lumps of 12 m so that one shot does not go through all of it: place, normal, colour of every corner
  const a = mesh.geometry.attributes, n = a.position.count, P = a.position.array, M3 = new Map(); for (let t = 0; t < n; t += 3) {
    const key = [0, 1, 2].map(k => Math.floor(P[t * 3 + k] / 12)).join(); let u = M3.get(key); if (!u) M3.set(key, u = { V: [], box: [1e9, 1e9, 1e9, -1e9, -1e9, -1e9] });
    for (let i = t; i < t + 3; i++) { for (let k = 0; k < 3; k++) { const v = P[i * 3 + k]; u.V.push(v); u.box[k] = Math.min(u.box[k], v); u.box[k + 3] = Math.max(u.box[k + 3], v); } for (let k = 0; k < 3; k++) u.V.push(a.normal.array[i * 3 + k]); for (let k = 0; k < 3; k++) u.V.push(a.aCol.array[i * 3 + k]); }
  }
  const parts = [...M3.values()]; for (const u of parts) u.V0 = u.V; c.walls.push({ mesh, ball, parts });
}
function standOn(p, g) {
  const c = CO.cur; if (!c) return g; G.toLocal(c.F, p, L); if (c.mid && Math.hypot(L.x, L.y, L.z) > c.R + 3) return g; const mine = p.distanceToSquared(S.man.pos) < 4e-6, fall = mine ? Math.max(0, c.lastY - L.y) : 0, f = floorAt(c, L.x, L.z, L.y, .6 + Math.min(3, fall));
  return f.on ? Math.max(g, c.mid ? f.top / 1000 : G.radiusAt(c.F, p, f.top)) : g;
}
function push(m) {
  const c = CO.cur; if (!c || S.noclip) return null; G.toLocal(c.F, m.pos, L); if (c.mid && Math.hypot(L.x, L.y, L.z) > c.R + 3) return null; const hit = c.mid ? X.pushOut(c.solids, L) : G.pushOut(c.solids, L); if (!hit) return null;
  const r = m.pos.length(); G.toWorld(c.F, L.x, L.y, L.z, m.pos); if (!c.mid && Math.abs(hit.y) < .3) m.pos.setLength(r); if (hit.ceil && m.vz > 0) m.vz = 0; return new V().copy(G.dirBody(c.F, hit.x, hit.y, hit.z));
}
const solid = p => { const c = CO.cur; if (!c) return false; G.toLocal(c.F, p, L); if (c.mid && Math.hypot(L.x, L.y, L.z) > c.R) return false;          // nothing of it reaches further than its chamber, and most of the way down that is all there is to know
  for (const s of c.solids) if (!s.off && (c.mid ? X : G).contains(s, L.x, L.y, L.z)) return true; return false; };
function shotAt(p, q) {
  const c = CO.cur; if (!c) return null; const a = G.toLocal(c.F, p, {}), b = G.toLocal(c.F, q, {}); if (c.mid) { const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, k = Math.max(0, Math.min(1, -(a.x * dx + a.y * dy + a.z * dz) / (dx * dx + dy * dy + dz * dz || 1))); if (Math.hypot(a.x + dx * k, a.y + dy * k, a.z + dz * k) > c.R) return null; }
  const h = (c.mid ? X : G).segHit(c.solids, a, b); if (!h) return null;
  const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1; return { k: Math.max(0, h.k - .25 / l), q: { core: h.on } };
}
// a bullet of mine on something solid of ours
function shot(s, p, dmg) {
  const c = CO.cur; if (!c) return; if (s.tag === 'plug') hit(c, s.id, dmg); else if (s.tag === 'seal') { const i = R.stageOf(c.def, c.st), k = c.def.seal.stages[i]?.type; if (k && k !== 'nodes') hit(c, 's' + i, dmg); else resist(c, p, 'The door does not care', 'Find what holds it: ' + (c.def.seal.stages[i]?.label || '')); }
  else { const at = contentOf(c, G.toLocal(c.F, p, L), new V()); for (const t of c.twists) t.shot?.(s, dmg, at); }
}
function boomAt(p, r, dmg) {
  const c = CO.cur; if (!c) return; G.toLocal(c.F, p, L); const at = { ...L };
  for (const s of c.static) if (!s.off && s.id !== undefined || s.tag === 'seal' && !s.off) { const d = s.t === 'ball' ? Math.hypot(at.x - s.x, at.y - s.y, at.z - s.z) - s.r : Math.hypot(Math.max(0, Math.abs(at.x - s.x) - s.hx), Math.max(0, Math.abs(at.y - s.y) - s.hy), Math.max(0, Math.abs(at.z - s.z) - s.hz)); if (d < r) { if (s.tag === 'plug') hit(c, s.id, dmg, true); else { const i = R.stageOf(c.def, c.st); if (c.def.seal.stages[i] && c.def.seal.stages[i].type !== 'nodes') hit(c, 's' + i, dmg, true); } } }
  for (const t of c.targets) if (!t.off) { const d = t.p.distanceTo(p) * 1000; if (d < r + t.r) t.coreT(dmg * (1 - .5 * d / (r + t.r)), true); }
}
let resisted = 0; function resist(c, p, a, b) { snd.at('core_resist', p, { v: .6, ref: 14 }); if (S.time > resisted) { resisted = S.time + 6; hud.toast(a, b); } }
// damage to the barriers, and what follows
function hit(c, id, dmg, explosive = false) {
  if (!dmg) return; const ev = R.hitSeal(c.def, c.st, id, dmg, { explosive, t: S.ms / 1000 });
  for (const e of ev) {
    const where = c.where(e.id ?? (e.i !== undefined ? 's' + e.i : id));
    if (e.e === 'hit') snd.at('core_hit', where, { v: .55, ref: 25, gap: .12 }); else if (e.e === 'resist') resist(c, where, 'Ricochet', 'It needs explosives.'); else if (e.e === 'beat') { snd.at('core_beat', where, { v: .9, rate: .8 + e.n * .07, vary: 0 }); } else if (e.e === 'offbeat') resist(c, where, 'Off the beat', 'Wait for the drum.');
    else if (e.e === 'node') { const t = c.targets.find(q => q.id === e.id), o = c.vis?.nodes.find(q => q.id === e.id); if (t) t.off = true; if (o) o.mesh.visible = false; apply(c); boom(c, where, 1.6); snd.at('core_node', where, { v: 1, ref: 60 }); const s = c.def.seal.stages[R.stageOf(c.def, c.st)]; if (s?.window && !R.isOpen(c.def, c.st)) hud.toast('One side is venting', `The other within ${s.window} seconds, or it seals again.`); }
  }
  for (const e of ev) if (e.e === 'plug') { boom(c, c.where(e.id), 2.4); snd.at('core_break', c.where(e.id), { v: 1, ref: 60 }); apply(c); share(c); } else if (e.e === 'stage') { boom(c, c.where('s' + e.i), 2.2); apply(c); share(c); } else if (e.e === 'open') opened(c, true);
}
function boom(c, p, size) { const up = t1.copy(p).normalize().clone(); M.gun.S.boom(p.clone(), up, size); S.shake = Math.max(S.shake, size / (1 + p.distanceTo(S.man.pos) * 40)); }
function opened(c, loud) {
  if (c.openT !== null) return; c.openT = loud ? S.time : -99; if (!loud) return; const p = c.where('seal'); snd.play(`core_${c.def.key}_boom`, 1.1); S.shake = Math.max(S.shake, 3); for (let i = 0; i < 4; i++) boom(c, G.toWorld(c.F, c.seal.x + 2, c.yc + (i - 1.5) * 2.4, (i % 2 ? 3 : -3), new V()), 1.4); hud.toast(`The ${c.def.seal.name.toLowerCase()} gives way`, c.def.name, 'good'); void p;
}
// ---------------------------------------------------------------- shared with everybody on the world: only what is broken for good
function share(c) { const o = [...c.st.broken]; try { localStorage.setItem('mmg.core.' + c.def.key, JSON.stringify({ t: Date.now(), o })); } catch { } if (mp.on) tx({ t: 'core', b: c.def.key, o }); }
export function got(m) { const c = CO.cores.get(m.b); if (!c) return void CO.pending.set(m.b, m.o); if (R.mergeSeal(c.def, c.st, m.o).length) { apply(c); if (R.isOpen(c.def, c.st)) opened(c, c === CO.cur); } }
// make the solid things agree with what is broken
function apply(c) {
  for (const s of c.static) if (s.tag === 'plug') s.off = c.st.broken.has(s.id); else if (s.tag === 'seal') s.off = R.isOpen(c.def, c.st); else if (s.tag === 'pylon') s.off = c.st.broken.has('s' + s.stage) || !!c.st.nodes[s.node];
  if (c.vis) { for (const p of c.plugs) if (p.mesh) p.mesh.visible = !c.st.broken.has(p.id); }
}
// ---------------------------------------------------------------- laying one out: where everything is. Cheap, and needs only the ground's height
function plan(def, b, P) {
  if (middle(b.key)) return heart(def, b);
  const d = dirOf(def.site[0], def.site[1], new V()), high = p => P.exact ? P.exact(p) : P.terrain(p), r0 = high(d.clone().multiplyScalar(b.R)); if (r0 == null) return null; const F = G.frame(def.site[0], def.site[1], r0);
  const groundY = (x, z) => { const p = G.toWorld(F, x, 0, z, t1), l = p.length(), T = high(p) ?? r0; return (T * (p.x * F.u[0] + p.y * F.u[1] + p.z * F.u[2]) / l - F.r0) * 1000; };
  const D = G.descent(def, groundY), c = { def, b, F, r0, groundY, path: D.path, yc: D.yc, R: D.R, seal: D.seal, mouth: D.mouth, st: R.newSeal(), static: [], cham: [], solids: [], plats: [], targets: [], twists: [], plugs: [], pockets: [], caches: [], vault: [], done: new Set(), flip: false, lastY: 0, deep: 0, inside: false, openT: null, vis: null, added: null, windNow: new V(), pulse: 1, dim: 1, flare: 0 };
  // the air: the way, the chamber, a widening where something lurks, a niche for each cache
  c.tubes = G.tubes(c.path); c.ball = { a: { x: 0, y: c.yc, z: 0 }, r: c.R }; c.alcoves = [];
  const niche = (depth, side, r, off) => { const p = G.atDepth(c.path, groundY, depth), l = Math.hypot(p.tz, p.tx) || 1, at = { x: p.x - p.tz / l * side * off, y: p.y, z: p.z + p.tx / l * side * off }; c.alcoves.push({ a: at, r, stratum: R.stratumAt(def, depth) }); return at; };
  const scale = (groundY(c.seal.x, 0) - c.yc) / R.sealDepth(def), dep = v => v * Math.max(.4, scale);          // the layers stretch with the way
  for (const k of R.pockets(def)) { const at = niche(dep(k.depth), 1, 8, 4); c.pockets.push({ ...k, at }); }
  for (const k of R.cachePlan(def)) { const at = niche(dep(k.depth), -k.side || 1, 4.2, 7); c.caches.push({ ...k, at }); }
  c.shapes = [...c.tubes.map(t => new G.Air(F, t, groundY(t.a.x, t.a.z) - t.a.y < t.r + 6 || groundY(t.b.x, t.b.z) - t.b.y < t.r + 6)), new G.Air(F, c.ball), ...c.alcoves.map(a => new G.Air(F, a))];
  c.air = [...c.tubes, c.ball, ...c.alcoves];
  // the barriers across the way, and the door
  for (const q of R.plugs(def)) { const at = G.atDepth(c.path, groundY, dep(q.depth)); c.plugs.push({ ...q, at }); c.static.push({ t: 'ball', x: at.x, y: at.y, z: at.z, r: at.r * 1.02, tag: 'plug', id: q.id }); }
  c.static.push({ t: 'box', x: c.seal.x, y: c.yc, z: 0, hx: 1, hy: NECK + .6, hz: NECK + .6, tag: 'seal' });
  c.where = id => { const q = c.plugs.find(p => p.id === id); if (q) return G.toWorld(F, q.at.x, q.at.y, q.at.z, new V()); const t = c.targets.find(t => t.id === id); return t ? t.p.clone() : G.toWorld(F, c.seal.x + 1.4, c.yc, 0, new V()); };
  // the porch inside the neck, once below and once above, so it is there whichever way up you are
  for (const k of [-1, 1]) c.cham.push({ s: { t: 'box', hx: 8, hy: .6, hz: 7 }, home: { x: c.R - 8, y: k * (NECK + .6), z: 0 }, porch: 1 });
  for (const [i, p] of (def.platforms || []).entries()) lay(c, p, i);
  c.cham.push({ s: { t: 'ball', r: def.chamber.heart.r * (def.chamber.heart.bands ? 1.05 : 1), tag: 'heart' }, home: { x: 0, y: 0, z: 0 } });
  try { const o = JSON.parse(localStorage.getItem('mmg.core.' + def.key) || 'null'); if (o && Date.now() - o.t < KEEP) R.mergeSeal(def, c.st, o.o); } catch { }
  R.mergeSeal(def, c.st, CO.pending.get(def.key)); CO.pending.delete(def.key); if (R.isOpen(def, c.st)) c.openT = -99; apply(c); place(c); if (mp.on) tx({ t: 'core', b: def.key, o: [] });
  return c;
}
// a core at the middle of its world: the chamber and nothing else. No way down and no door, digging is the way in
function heart(def, b) {
  const F = G.frame(def.site[0], def.site[1], 0), R0 = def.chamber.R, c = { mid: true, def, b, F, r0: 0, groundY: () => b.R * 1000, path: [], yc: 0, R: R0, seal: { x: R0, y: 0, z: 0 }, mouth: { x: 0, y: 0, z: 0, r: 0 }, st: R.newSeal(), static: [], cham: [], solids: [], plats: [], targets: [], twists: [], plugs: [], pockets: [], caches: [], vault: [], done: new Set(), flip: false, lastY: 0, deep: 0, inside: false, openT: -99, vis: null, added: null, windNow: new V(), pulse: 1, dim: 1, flare: 0 };
  c.tubes = []; c.alcoves = []; c.ball = { a: { x: 0, y: 0, z: 0 }, r: R0 }; c.shapes = [new G.Air(F, c.ball)]; c.air = [c.ball]; c.where = id => c.targets.find(t => t.id === id)?.p.clone() || new V();
  R.mergeSeal(def, c.st, [...R.plugs(def).map(p => p.id), ...def.seal.stages.map((_, i) => 's' + i)]);
  const somewhere = (seed, r) => { const rnd = R.rng(seed), y = rnd() * 2 - 1, a = rnd() * TAU, h = Math.sqrt(1 - y * y); return { x: Math.cos(a) * h * r, y: y * r, z: Math.sin(a) * h * r }; };
  for (const k of R.pockets(def)) c.pockets.push({ ...k, at: somewhere(def.key + k.id, R0 * .66) });
  for (const k of R.cachePlan(def)) c.caches.push({ ...k, at: somewhere(def.key + k.id, R0 * .55) });
  c.cham.push({ s: X.core(def.chamber.heart.r * (def.chamber.heart.bands ? 1.05 : 1), { tag: 'heart' }), home: { x: 0, y: 0, z: 0 } });
  for (const [i, p] of (def.platforms || []).entries()) lay(c, p, i);
  place(c); return c;
}
// a platform from its line in the definition, and its twin mirrored through the middle
function lay(c, p, i) {
  if (p.shape === 'steps') { for (let k = 0; k < p.n; k++) { const t = (k + .5) / p.n, at = p.from.map((v, j) => v + (p.to[j] - v) * t); lay(c, { ...p, shape: 'disc', at, r: p.r / c.R, h: p.h || 1.4, style: p.style }, i + '.' + k); } return; }
  const [x, y, z] = p.at.map(v => v * c.R), twin = p.mirror !== false && Math.abs(y) > .5;
  if (c.mid) {
    if (p.shape === 'ring') { const s = X.band(p.r0 * c.R, p.r1 * c.R, p.h / 2, y, { tag: p.tag, plat: i }); c.cham.push({ s, home: { x: 0, y: 0, z: 0 }, p, i, up: false }); return; }
    const flat = p.shape === 'slab' ? { t: 'box', hx: p.size[0] / 2, hy: p.size[1] / 2, hz: p.size[2] / 2 } : { t: 'cyl', r: p.r * c.R, h: p.h / 2 }, add = (x, y, z, up) => c.cham.push({ s: X.cap(flat, x, y, z, 0, { tag: p.tag, plat: i }), flat, home: { x, y, z }, p, i, up });
    add(x, y, z, false); if (twin) add(x, -y, -z, true); return;
  }
  const s = p.shape === 'slab' ? { t: 'box', hx: p.size[0] / 2, hy: p.size[1] / 2, hz: p.size[2] / 2 } : p.shape === 'ring' ? { t: 'ring', r0: p.r0 * c.R, r1: p.r1 * c.R, h: p.h / 2 } : { t: 'cyl', r: p.r * c.R, h: p.h / 2 }; s.tag = p.tag; s.plat = i;
  c.cham.push({ s: { ...s }, home: { x, y, z }, p, i, up: false }); if (twin) c.cham.push({ s: { ...s }, home: { x, y: -y, z: -z }, p, i, up: true });
}
// where the chamber's solid things are just now: moving ones by the clock (the same for everybody), and all of them turned over if the chamber is
function place(c) {
  const t = S.ms / 1000 % 1e5; for (const q of c.cham) {
    const m = q.p?.move, h = q.home, at = q.at ||= { x: 0, y: 0, z: 0 }, sign = q.up ? -1 : 1; at.x = h.x; at.y = h.y; at.z = h.z; q.ang = 0;
    if (m?.type === 'spin') q.ang = sign * m.speed * t % TAU; else if (m?.type === 'bob') at.y += sign * m.amp * Math.sin(t / m.period * TAU); else if (m?.type === 'orbit') { const a = m.speed * t + Math.atan2(h.z, h.x), r = m.radius ? m.radius * c.R : Math.hypot(h.x, h.z); at.x = Math.cos(a) * r; at.z = Math.sin(a) * r * sign; if (m.rise) at.y += m.rise * c.R * at.z / r; }          // rise: the circle they go round is tilted
    if (c.mid) { if (q.flat) q.s.A = X.axes(at.x, at.y, at.z, q.ang); if (q.mesh && q.flat) seatUp(q.mesh, at, q.ang); else if (q.mesh && q.p) q.mesh.rotation.y = q.ang; continue; }
    q.s.x = at.x; q.s.y = c.yc + (c.flip ? -at.y : at.y); q.s.z = c.flip ? -at.z : at.z; if (q.mesh) { q.mesh.position.set(at.x, at.y, at.z); q.mesh.rotation.set(q.up ? Math.PI : 0, q.up ? -q.ang : q.ang, 0, 'YXZ'); }
  }
  c.solids.length = 0; for (const s of c.static) c.solids.push(s); for (const q of c.cham) c.solids.push(q.s); if (c.propSolids) for (const q of c.propSolids) { if (c.mid) { c.solids.push(q.s); continue; } q.s.y = c.yc + (c.flip ? -q.y : q.y); q.s.z = c.flip ? -q.z : q.z; c.solids.push(q.s); }
}
// hung at a place in the middle: its top faces outwards
function seatUp(o, at, ang) { const A = X.axes(at.x, at.y, at.z, ang); o.position.set(at.x, at.y, at.z); o.quaternion.setFromRotationMatrix(mx.makeBasis(t1.set(...A.e), t2.set(...A.u), new V(...A.s))); }
// a shape drawn flat, bent round the middle to lie exactly where it is solid. map(x, y, z): where a corner goes
function bend(geo, map, longest = 5) {
  const src = geo.index ? geo.toNonIndexed() : geo, a = src.attributes.position.array, out = [], o = {}, st = [], l2 = longest * longest;
  for (let t = 0; t < a.length; t += 9) st.push(Array.prototype.slice.call(a, t, t + 9));
  while (st.length) { const q = st.pop(); let b = 0, bl = 0; for (let k = 0; k < 3; k++) { const i = k * 3, j = (k + 1) % 3 * 3, l = (q[i] - q[j]) ** 2 + (q[i + 1] - q[j + 1]) ** 2 + (q[i + 2] - q[j + 2]) ** 2; if (l > bl) { bl = l; b = k; } }
    if (bl <= l2) { for (let i = 0; i < 9; i += 3) { map(q[i], q[i + 1], q[i + 2], o); out.push(o.x, o.y, o.z); } continue; }
    const A = q.slice(b * 3, b * 3 + 3), B = q.slice((b + 1) % 3 * 3, (b + 1) % 3 * 3 + 3), C = q.slice((b + 2) % 3 * 3, (b + 2) % 3 * 3 + 3), m = A.map((v, i) => (v + B[i]) / 2); st.push([...A, ...m, ...C], [...m, ...B, ...C]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); g.computeVertexNormals(); geo.dispose(); return g;
}
// ---------------------------------------------------------------- where the player is, in the chamber's own terms
const contentOf = (c, l, out) => out.set(l.x, c.flip ? c.yc - l.y : l.y - c.yc, c.flip ? -l.z : l.z);
const bodyOf = (c, v, out) => out.copy(G.dirBody(c.F, v.x, c.flip ? -v.y : v.y, c.flip ? -v.z : v.z, {}));
const worldOf = (c, v, out = new V()) => out.copy(G.toWorld(c.F, v.x, c.yc + (c.flip ? -v.y : v.y), c.flip ? -v.z : v.z, {}));
const airAt = (c, x, y, z) => { let best = -1e9; for (const s of c.air) { const d = G.inside(s, x, y, z); if (d > best) best = d; } return best; };
// ---------------------------------------------------------------- the pictures, made when you come near and thrown away when you leave
// the giant glowing nuke centerpiece inside every planet's core chamber
const _redC = new THREE.Color('#ff1818'), _fogC = new THREE.Color('#3a0408');
function addCenterNuke(c, H, U, crimson) {
  if (crimson) {
    U.uFog.value.lerp(_fogC, .58);
    U.uAmb.value.lerp(_redC, .36);
    U.uHeartC.value.lerp(_redC, .48);
    U.uHeartI.value = Math.max(U.uHeartI.value, 2.1);
    U.uDens.value = Math.max(U.uDens.value, .0052);
  }
  const len = Math.min(c.R * .62, Math.max(24, c.def.chamber.heart.r * 3.1));
  const grp = new THREE.Group(), rk = makeRocket();
  rk.rotation.x = Math.PI / 2; rk.scale.setScalar(len); grp.add(rk);
  const outer = new THREE.Mesh(new THREE.SphereGeometry(len * .36, 18, 12), A.glowMat('#ff1e1e', .22));
  const inner = new THREE.Mesh(new THREE.SphereGeometry(len * .21, 16, 10), A.glowMat('#ff9e24', .3));
  outer.frustumCulled = inner.frustumCulled = false;
  grp.add(outer, inner);
  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = len * (.34 + i * .12);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, Math.max(.22, len * .014), 6, 48), A.glowMat(i === 1 ? '#ffae2b' : '#ff1e1e', .72 - i * .14));
    ring.rotation.set(i * .9 + .3, i * .6, i * .4); ring.frustumCulled = false;
    grp.add(ring); rings.push(ring);
  }
  H.group.add(grp);
  return { group: grp, rocket: rk, outer, inner, rings };
}
function show(c) {
  c.walls = []; c.cut = new Set(); c.cutSv = -1;
  const U = A.lights(c.def.theme), root = new THREE.Group(), fixed = new THREE.Group(), content = new THREE.Group(), def = c.def, th = def.theme, seed = def.key; content.position.y = c.yc; root.add(fixed, content); world.scene.add(root); world.hide.push(root);
  if (c.mid) return showMid(c, U, root, fixed, content);
  const wall = o => A.mat(U, '#ffffff', { vcol: true, grain: .7, side: THREE.DoubleSide, ...o }), mesh = (g, m, to = fixed) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; to.add(o); return o; };
  cuttable(c, mesh(A.tunnel(c.path, c.groundY, def.strata, [c.ball, ...c.alcoves], seed), wall({ vein: .55, veinC: th.vein })));
  for (const a of c.alcoves) cuttable(c, mesh(A.alcove(a, def.strata[a.stratum].color, [...c.tubes, c.ball], seed), wall({ vein: .9, veinC: th.vein })));
  cuttable(c, mesh(A.shell(c.R, c.yc, th, c.tubes, seed), wall({ vein: .4, veinC: th.vein, grain: .9 }), content), true);
  const frameR = A.frameRing(U, NECK, th.rock2); frameR.position.set(c.R - .5, c.yc, 0); fixed.add(frameR);
  // the mouth: stones round the hole, and a light that can be seen from far off
  const m = c.mouth, lip = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), A.mat(U, def.strata[0].color, { grain: .9, glow: .03 }), 26); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, x = m.x + Math.cos(a) * (m.r + 2.4), z = m.z + Math.sin(a) * (m.r + 2.4), s = .7 + (i * 7 % 5) * .28; lip.setMatrixAt(i, mx.compose(t1.set(x, c.groundY(x, z), z), qa.setFromEuler(new THREE.Euler(i, i * 2.1, i * .7)), t2.set(s, s * 1.3, s))); } lip.frustumCulled = false; fixed.add(lip);
  const sky = A.beam(th.vein, .5); A.aim(sky, { x: m.x, y: c.groundY(m.x, m.z) - 2, z: m.z }, { x: m.x, y: c.groundY(m.x, m.z) + 90, z: m.z }); sky.material.opacity = .28; fixed.add(sky);
  for (const q of c.plugs) { const o = A.plug(U, q.at.r, def.strata[q.stratum].color, seed + q.id); o.position.set(q.at.x, q.at.y, q.at.z); o.quaternion.setFromUnitVectors(t1.set(1, 0, 0), t2.set(q.at.tx, q.at.ty, q.at.tz).normalize()); o.visible = !c.st.broken.has(q.id); fixed.add(o); q.mesh = o; }
  const door = A.door(U, NECK, def.seal, th); door.position.set(c.seal.x, c.yc, 0); fixed.add(door);
  for (const q of c.cham) { if (q.porch) { q.mesh = mesh(new THREE.BoxGeometry(16, 1.2, 14), A.mat(U, th.rock, { grain: .6, vein: .3, veinC: th.vein }), content); continue; } if (!q.p) continue; const pl = A.platform(U, q.p, c.R, th); q.mesh = mesh(pl.geo, pl.mat, content); }
  const H = A.heart(U, def.chamber.heart, th); content.add(H.group);
  const nuke = addCenterNuke(c, H, U, false);
  c.vis = { U, root, fixed, content, door, heart: H, nuke, masonry: null, nodes: [], stage: -1 };
  dress(c);
}
function dress(c) {
  const def = c.def, U = c.vis.U, content = c.vis.content, seed = def.key;
  // furniture. Solid pieces on the floor are walked into
  c.propSolids = []; const deck = def.platforms?.find(p => p.at && Math.abs(p.at[1] - (def.chamber.floor ?? -.72)) < .03), floorY = (def.chamber.floor ?? -.72) * c.R, avoid = c.vaultAt = vaultPlaces(c);
  for (const [i, spec] of (def.props || []).entries()) { const k = A.kit(U, spec, c.R, floorY + (deck?.h || 0) / 2, seed + i, avoid, deck?.r ? deck.r * c.R : deck?.r1 ? deck.r1 * c.R : undefined); content.add(k.mesh); if (c.mid && spec.where === 'floor') around(c, k, floorY, deck); else for (const s of k.solids) c.propSolids.push({ s: c.mid ? X.cap(s, s.x, s.y, s.z) : { ...s }, y: s.y, z: s.z }); }
  twists(c); seat(c, true); apply(c);
  if (typeof snd.preload === 'function') snd.preload([...Object.keys(def.sounds).map(k => `core_${def.key}_${k}`), ...Object.keys(COMMON).map(k => 'core_' + k), ...[1, 2, 3].map(i => `step_${def.footstep}${i}`)]);
}
function showMid(c, U, root, fixed, content) {
  const def = c.def, th = def.theme, seed = def.key;
  cuttable(c, content.add(new THREE.Mesh(A.shell(c.R, 0, th, [], seed), A.mat(U, '#ffffff', { vcol: true, grain: .9, side: THREE.DoubleSide, vein: .4, veinC: th.vein }))).children.at(-1), true); content.children.at(-1).frustumCulled = false;
  for (const q of c.cham) { if (!q.p) continue; const pl = A.platform(U, q.p, c.R, th), s = q.s; q.mesh = new THREE.Mesh(q.flat ? bend(pl.geo, (x, y, z, o) => { X.from({ e: [1, 0, 0], u: [0, 1, 0], s: [0, 0, 1], r0: s.A.r0 }, x, y, z, o); o.y -= s.A.r0; }) : bend(pl.geo, (x, y, z, o) => { const h = Math.hypot(x, z); X.fromBand(s.A, Math.atan2(z, x) * s.A.rm, y, h - (q.p.r0 + q.p.r1) * c.R / 2, o); }), pl.mat); q.mesh.frustumCulled = false; content.add(q.mesh); }
  const H = A.heart(U, def.chamber.heart, th); content.add(H.group);
  const nuke = addCenterNuke(c, H, U, true);
  c.vis = { U, root, fixed, content, door: new THREE.Group(), heart: H, nuke, masonry: null, nodes: [], stage: -1 };
  dress(c);
}
// what stood on the floor, hung round the floor's cap
function around(c, k, floorY, deck) {
  const low = c.cham.find(q => q.flat && !q.up && q.p && Math.abs(q.p.at[1] - (c.def.chamber.floor ?? -.72)) < .03 && Math.hypot(q.home.x, q.home.z) < 1), A0 = low?.s.A || X.axes(0, floorY || -1, 0), top = floorY + (deck?.h || 0) / 2, r0 = Math.abs(floorY) || 1;
  const hang = (x, y, z, o) => X.from({ ...A0, r0 }, x, y - floorY, z, o), m = k.mesh, M4 = new THREE.Matrix4(), P = new V(), Q = new THREE.Quaternion(), Sc = new V(), o = {};
  for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M4); M4.decompose(P, Q, Sc); hang(P.x, P.y, P.z, o); const A1 = X.axes(o.x, o.y, o.z); m.setMatrixAt(i, M4.compose(P.set(o.x, o.y, o.z), new THREE.Quaternion().setFromRotationMatrix(mx.makeBasis(t1.set(...A1.e), t2.set(...A1.u), new V(...A1.s))).multiply(Q), Sc)); } m.instanceMatrix.needsUpdate = true;
  for (const s of k.solids) { hang(s.x, top, s.z, o); c.propSolids.push({ s: X.cap({ ...s, y: 0 }, o.x, o.y, o.z), y: 0, z: 0 }); }
}
function hide(c) { if (!c.vis) return; if (c.vis.nuke?.rocket) freeRocket(c.vis.nuke.rocket); const i = world.hide.indexOf(c.vis.root); if (i >= 0) world.hide.splice(i, 1); A.free(c.vis.root); c.vis = null; c.walls = []; c.twists.length = 0; c.targets.length = 0; c.propSolids = null; c.vault.length = 0; c.was = null; c.cham = c.cham.filter(q => !q.own); for (const q of c.cham) q.mesh = null; for (const q of c.plugs) q.mesh = null; c.static = c.static.filter(s => s.tag !== 'pylon'); if (c.U) c.U = null; }
function vaultPlaces(c) {
  const v = c.def.vault, n = v.count, out = [];
  for (let i = 0; i < n; i++) {
    if (v.on) { out.push({ on: v.on[i % v.on.length], k: Math.floor(i / v.on.length), x: 0, z: 0 }); continue; }
    const a = .55 + i / Math.max(1, n - 1) * (TAU - 1.1); out.push({ x: Math.cos(a) * v.ring.r * c.R, y: v.ring.y * c.R, z: Math.sin(a) * v.ring.r * c.R });
  }
  return out;
}
// the targets and pieces of the stage the seal is at
function seat(c, fresh) {
  const v = c.vis; if (!v) return; const i = R.stageOf(c.def, c.st), s = c.def.seal.stages[i]; if (v.stage === i && !fresh) return; v.stage = i;
  for (const o of v.nodes) A.free(o.mesh); v.nodes.length = 0; c.targets = c.targets.filter(t => !t.node); c.static = c.static.filter(q => q.tag !== 'pylon'); if (v.masonry) A.free(v.masonry), v.masonry = null;
  if (!s) return;
  if (s.type !== 'nodes') { if (s.color) { v.masonry = A.plug(v.U, NECK * 1.05, s.color, c.def.key + 'wall'); v.masonry.scale.x = .35; v.masonry.position.set(c.seal.x + 2.2, c.yc, 0); v.fixed.add(v.masonry); } return; }
  const n = s.n, kind = s.layout || 'ring';
  for (let j = 0; j < n; j++) {
    const id = `s${i}n${j}`; if (c.st.nodes[id]) continue; let x, y, z, r = 1, ry = 0;
    if (kind === 'pylons') { x = c.seal.x + 5; y = c.yc - NECK + 4.6; z = (j - (n - 1) / 2) * 3.8; r = 1.7; c.static.push({ t: 'cyl', x, y, z, r: .8, h: 4.6, tag: 'pylon', node: id, stage: i }); }
    else if (kind === 'sides') { const k = j % 2 ? 1 : -1; x = c.seal.x + 3.4 + Math.floor(j / 2) * 4; y = c.yc - 1.5; z = k * (NECK - 1.1); r = 1.6; ry = k * Math.PI / 2; }
    else { const a = j / n * TAU + .79; x = c.seal.x + 1.5; y = c.yc + Math.sin(a) * NECK * (s.r || .6); z = Math.cos(a) * NECK * (s.r || .6); }
    const mesh = A.node(v.U, kind, s.color || c.def.theme.vein); mesh.position.set(x, y, z); mesh.rotation.y = ry; v.fixed.add(mesh);
    const t = { node: id, id, p: G.toWorld(c.F, x + (kind === 'sides' ? 0 : .6), y, z, new V()), r, tame: true, skull: true, dead: 0, coreT: (dmg, explosive) => hit(c, id, dmg, explosive) };
    v.nodes.push({ mesh, id }); c.targets.push(t);
  }
}
function twists(c) {
  const v = c.vis, def = c.def, me = c.me = { x: 0, y: 0, z: 0, local: { x: 0, y: 0, z: 0 }, speed: 0, onFloor: false, inside: false, air: false, tag: null }; let n = 0;
  const x = c.ctx = {
    def, THREE, U: v.U, R: c.R, content: v.content, fixed: v.fixed, me, t: 0, dt: 0, firing: false, floor: (def.chamber.floor ?? -.72) * c.R, zero: new V(), windNow: c.windNow,
    sound: (k, at, o = {}) => snd.at(`core_${def.key}_${k}`, at ? worldOf(c, at) : null, { ref: 40, ...o }), soundName: k => `core_${def.key}_${k}`,
    push: (a, b, d) => S.man.pos.addScaledVector(bodyOf(c, t1.set(a, b, d), t2), .001),
    launch: s => { const m = S.man; m.vz = Math.max(m.vz, s * 32); m.air = true; m.pos.addScaledVector(t1.copy(m.pos).normalize(), .00006); },
    kick: s => { const m = S.man, d = M.cam.getWorldDirection(t2); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); const u = t1.copy(m.pos).normalize(), z = d.dot(u); m.v.addScaledVector(d.addScaledVector(u, -z), -s * 32); m.vz -= z * s * 32; if (m.vz > 16) m.air = true; },
    hurt: n2 => { if (S.god || S.dead) return; S.hp = Math.max(R.HP_FLOOR, S.hp - n2); S.hpT = S.time; S.shake = Math.max(S.shake, .7); snd.play('bump', .4, .8); }, drain: k => c.draining = Math.max(c.draining || 0, k),
    slow: k => S.man.v.multiplyScalar(Math.pow(k, x.dt * 3)), slip: k => { const m = S.man; if (c.lastV) m.v.lerp(c.lastV, Math.min(1, k * Math.pow(.5, x.dt))); },
    light: k => c.pulse *= k, flare: k => c.flare = Math.max(c.flare, k), roll: a => c.roll = a, muffle: on => { muffled = on; snd.muffle?.(on ? 1 : 0); }, shake: a => S.shake = Math.max(S.shake, a),
    battle: () => S.time - (c.shotT || -9) < 5 || MON.MON.live.some(m => !m.dead && m.hostile && m.p.distanceTo(S.man.pos) < .07),
    wake: (k, at) => wake(c, k, contentLocal(c, at)), toast: (a, b) => hud.toast(a, b),
    target: o => { const t = { pos: o.pos, r: o.r, p: new V(), tame: true, skull: true, dead: 0, off: false, coreT: d => d && o.onShot(d) }; c.targets.push(t); return t; },
    world: (vv, out, dir) => { if (dir) { bodyOf(c, vv, out); return toW(out, out); } return toW(t1.copy(worldOf(c, vv)).sub(M.camF), out).multiplyScalar(1000); },
    along: (strata, every) => { if (c.mid) return []; const out = [], g = c.groundY, top = g(c.seal.x, 0) - c.yc; for (let d = 12; d < top; d += every) if (strata.includes(R.stratumAt(def, d * R.sealDepth(def) / top))) out.push(G.atDepth(c.path, g, d)); return out; },
    each: k => { for (const t of c.twists) t[k]?.(); }, flip: () => { if (c.mid || !c.inside || !walkingNow()) return; const h = c.yc - G.toLocal(c.F, S.man.pos, L).y + 16; if (h > 0) { S.man.vz = Math.max(S.man.vz, Q1.apex(def.chamber.gravity, h)); S.man.air = true; } },          // flung past the middle: the turning over does the rest
    add: o => v.content.add(o),
    gravity: k => c.gk = k, heal: n2 => { if (!S.dead) S.hp = Math.min(100, S.hp + n2); }, ambience: n2 => c.amb = n2, get flipped() { return c.flip; },          // gravity: this frame's share of the chamber's. ambience: which of its sounds is the bed
    mat: (color, o) => A.mat(v.U, color, o), stagesLeft: () => R.stageCount(def) - R.stageOf(def, c.st),          // for a world's own pieces: lit by the core's light, and whether its door still stands
    solid: s => { if (c.mid) { const q = { s: X.cap(s, s.x || 0, s.y || 0.01, s.z || 0), flat: s, home: { x: s.x || 0, y: s.y || .01, z: s.z || 0 }, own: true }; c.cham.push(q); return q.home; } const q = { s, home: { x: s.x || 0, y: s.y || 0, z: s.z || 0 }, own: true }; c.cham.push(q); return q.home; },          // something of a world's own to stand on or walk into (chamber metres). Move the returned place to move it; s.off takes it away
  };
  for (const [i, spec] of def.twists.entries()) { x.rng = R.rng(def.key + ':twist' + i); c.twists.push(TWIST[spec.use](x, spec)); n++; }
  if (def.custom) { x.rng = R.rng(def.key + ':custom'); const h = def.custom(x); if (h) c.twists.push(h); }          // a world's own code
  return n;
}
const contentLocal = (c, p) => ({ x: p.x, y: c.yc + (c.flip ? -p.y : p.y), z: c.flip ? -p.z : p.z });
// ---------------------------------------------------------------- who lives down there
const pick = (hab, seed) => { const L2 = MON.MON.list.filter(m => m.hab === hab && m.role !== 'boss'); const list = L2.length ? L2 : MON.MON.list; return list[R.hash(seed) % list.length]; };
function spawn(c, def2, l, o) { const m = MON.spawnMonster(def2, G.toWorld(c.F, l.x, l.y, l.z, new V()), { underground: true, forceHostile: o.hostile !== false, hpMul: o.hpMul, spdMul: o.spdMul }); if (m) m.core = { q: { ...l } }; return m; }
function wake(c, n, l) { if (NOALIENS || !MON.MON.ready) return; for (let i = 0; i < n && c.woken < 30; i++) { c.woken++; spawn(c, pick('underground', c.def.key + 'wake' + c.woken), { x: l.x + (i - n / 2) * 2, y: l.y, z: l.z + 2 }, { hpMul: .5, spdMul: 1.1 }); } }
function creatures(c, l, dt) {
  if (c.mid) return dwellers(c, l);
  c.woken ||= 0; if (MON.MON.ready && !NOALIENS && c.deep > 3) {
    for (const k of c.pockets) if (!c.done.has(k.id) && Math.hypot(l.x - k.at.x, l.y - k.at.y, l.z - k.at.z) < 36) {
      c.done.add(k.id); const d = pick(k.hab, c.def.key + k.id); for (let i = 0; i < k.n; i++) spawn(c, i && i % 2 === 0 ? pick(k.hab, c.def.key + k.id + i) : d, { x: k.at.x + Math.cos(i * 2.4) * 3.5, y: k.at.y - 4, z: k.at.z + Math.sin(i * 2.4) * 3.5 }, k); if (k.rare) spawn(c, pick('ultra_rare', c.def.key + k.id), { x: k.at.x, y: k.at.y - 4, z: k.at.z }, k);
      hud.toast('Something is awake down here', `${d.name}${k.n > 1 ? ' and company' : ''}`);
    }
    if (c.inside && R.isOpen(c.def, c.st) && !c.done.has('guard')) { c.done.add('guard'); const g = R.guardians(c.def), floor = (c.def.chamber.floor ?? -.72) * c.R + 3; for (let i = 0; i < g.n; i++) { const a = 1.2 + i / g.n * 4; spawn(c, pick(i === 0 && g.rare ? 'ultra_rare' : g.hab, c.def.key + 'guard' + i), { x: Math.cos(a) * c.R * .4, y: c.yc + floor, z: Math.sin(a) * c.R * .4 }, g); } }
    for (const m of MON.MON.live) if (!m.core && !m.dead && m.hostile && c.deep > 6 && m.p.distanceTo(S.man.pos) < .09) { const q = G.toLocal(c.F, m.p, {}); if (Math.hypot(q.x - c.mouth.x, q.z - c.mouth.z) < 40 && c.mouth.y - q.y < 12) { m.core = { q: { ...q, y: c.mouth.y - 2, x: c.mouth.x, z: c.mouth.z } }; m.underground = true; } }          // whatever was after you comes down the hole too
  }
  const pathI = c.inside ? c.path.length - 1 : G.nearPath(c.path, l.x, l.y, l.z).i;
  for (const m of MON.MON.live) { if (!m.core?.q || m.dead) continue; const q = G.toLocal(c.F, m.p, {}), was = m.core.q, dx = l.x - q.x, dy = l.y - q.y, dz = l.z - q.z, far = Math.hypot(dx, dy, dz);
    let clear = true; for (let i = 1; i < 6 && clear; i++) clear = airAt(c, was.x + (l.x - was.x) * i / 6, was.y + 1.2 + (l.y - was.y) * i / 6, was.z + (l.z - was.z) * i / 6) > 0;
    if (!clear && far > 7) { const k = G.nearPath(c.path, was.x, was.y, was.z), deeper = pathI >= k.i, g = c.path[Math.max(0, Math.min(c.path.length - 1, deeper ? k.i : k.i - 1))]; let tx2 = g.x, ty = g.y, tz = g.z; if (Math.hypot(tx2 - was.x, ty - was.y, tz - was.z) < 4) { const h = c.path[Math.max(0, Math.min(c.path.length - 1, deeper ? k.i + 1 : k.i - 2))]; tx2 = h.x; ty = h.y; tz = h.z; } const d = Math.hypot(tx2 - was.x, ty - was.y, tz - was.z) || 1, s = Math.min(d, m.spd * (m.hostile ? 1 : .4) * dt); q.x = was.x + (tx2 - was.x) / d * s; q.y = was.y + (ty - was.y) / d * s; q.z = was.z + (tz - was.z) / d * s; }
    if (airAt(c, q.x, q.y + 1, q.z) < .2 || G.segHit(c.static, { x: was.x, y: was.y + 1.2, z: was.z }, { x: q.x, y: q.y + 1.2, z: q.z })) { q.x = was.x; q.y = was.y; q.z = was.z; }          // not through rock, nor through a closed barrier
    G.toWorld(c.F, q.x, q.y, q.z, t1); let floor = M.groundAt(t1); const f = G.floorUnder(c.solids, q.x, q.z, q.y, 1.2); if (f.on) floor = Math.max(floor, G.radiusAt(c.F, t1, f.top)); const len = t1.length(); t1.setLength(m.fly ? Math.max(floor + .0012, len) : floor); m.p.copy(t1); G.toLocal(c.F, m.p, was); MON.seat?.(m);
  }
}
// at the middle: it is quiet when you break in, so that you can look at what you dug half an hour for. They wake twelve seconds after you took the prize, or after a minute and a half, and the game's own creature code walks them on whatever floor is there
const QUIET = 90;
function dwellers(c, l) {
  c.woken ||= 0; if (!MON.MON.ready || NOALIENS) return; const far = Math.hypot(l.x, l.y, l.z); if (far > c.R + 25) return;
  if (c.hush === undefined) { if (!c.inside) return; c.hush = S.time + QUIET; c.held = !!when?.['rip:' + c.def.key]; } if (c.took && !c.held) { c.held = true; c.hush = Math.min(c.hush, S.time + 12); hud.toast('It knows you took it', `Fight, or jetpack out${M.touch ? '' : ' with ' + label('reload', 'R')}.`); } if (S.time < c.hush) return;
  const put = (d, x, y, z, o) => { const q = spawn(c, d, { x, y, z }, o); if (q) q.core.q = null; };
  for (const k of c.pockets) if (!c.done.has(k.id)) { c.done.add(k.id); const d = pick(k.hab, c.def.key + k.id); for (let i = 0; i < k.n; i++) put(i && i % 2 === 0 ? pick(k.hab, c.def.key + k.id + i) : d, k.at.x + Math.cos(i * 2.4) * 4, k.at.y, k.at.z + Math.sin(i * 2.4) * 4, k); if (k.rare) put(pick('ultra_rare', c.def.key + k.id), k.at.x, k.at.y, k.at.z, k); }
  if (c.inside && !c.done.has('guard')) { c.done.add('guard'); const g = R.guardians(c.def), r = c.def.chamber.heart.r + 6; for (let i = 0; i < g.n; i++) { const a = 1.2 + i / g.n * TAU; put(pick(i === 0 && g.rare ? 'ultra_rare' : g.hab, c.def.key + 'guard' + i), Math.cos(a) * r, (i % 2 ? r : -r) * .4, Math.sin(a) * r, g); } hud.toast('Something is awake down here', c.def.name); }
}
// ---------------------------------------------------------------- weapons left down here: in the niches on the way, and on the pedestals when the seal is open
function drop(c, key, wid, p, big = 0, ammo) {
  if (AR.AR.found.has(key)) return null; let d = AR.AR.drops.find(q => q.spotKey === key); if (d) return d; const w = AR.AR.by[wid]; if (!w) return null; d = AR.spawnGroundDrop(w.idx, ammo || w.ammo, p, '', false, null, big); if (d) { d.spotKey = key; d.fix = true; d.p.copy(p); } return d;
}
// the prize for getting in: the Black Hole Ripper, in a light you cannot miss, on the first solid thing between you and the heart. For everybody who comes, once in three hours. Four shots when you did it together
const TAKEN = 'axle.rip', AGAIN = 3 * 36e5; let when = null;
function prize(c) {
  const key = 'rip:' + c.def.key, F = AR.AR.found, w = AR.AR.by.find?.(w => w?.kind === 'ripper'); if (!w) return; if (!when) try { when = JSON.parse(localStorage.getItem(TAKEN) || '{}'); } catch { when = {}; }
  if (F.has(key)) { if (!c.took && !when[key]) { c.took = 1; when[key] = Date.now(); try { localStorage.setItem(TAKEN, JSON.stringify(when)); } catch { } } if (when[key] && Date.now() - when[key] > AGAIN) { delete when[key]; F.delete(key); c.took = 0; } return; }
  if (AR.AR.drops.some(d => d.spotKey === key)) return; const l = c.me, n = Math.hypot(l.x, l.y, l.z) || 1, r = Math.min(n, c.R * .8); let x = l.x / n * r, y = l.y / n * r, z = l.z / n * r, p;
  { const a = Math.min(1.1, Math.max(.4, 24 / (c.mid ? c.def.chamber.heart.r : r))), q = new V(x, y, z).applyAxisAngle(new V(-z, x * .3, x + 1e-3).cross(new V(x, y, z)).normalize(), a); x = q.x; y = q.y; z = q.z; }          // a short walk off, not where you come down: taking it is something you do, not something that happens to you
  if (c.mid) { const f = X.floorUnder(c.solids, x, y, z, c.R), k = ((f.on ? f.top : c.def.chamber.heart.r) + 3.4) / r; p = G.toWorld(c.F, x * k, y * k, z * k, new V()); } else { const q = c.def.chamber.heart.r + 5; x = l.x / n * q; z = l.z / n * q; if (Math.hypot(x, z) < 2) x = q; const f = G.floorUnder(c.solids, x, z, l.y + 2); p = G.toWorld(c.F, x, (f.on ? f.top : l.y) + 3, z, new V()); }
  const crew = [...(mp.others?.values() || [])].some(o => o.s && o.body === c.b && o.mode === 2 && o.man.distanceTo(S.man.pos) < .5); if (drop(c, key, w.idx, p, 3.2, crew ? 4 : 3)) { snd.play('rel_open', 1); S.shake = Math.max(S.shake, 1.5); hud.toast('Something is waiting here', 'Follow the violet light.', 'good'); }
}
function treasure(c, dt) {
  if (!AR.AR.ready || !AR.AR.list.length || c.deep < 2) return; const def = c.def;
  for (const k of c.caches) if (!AR.AR.found.has(`core:${def.key}:${k.id}`) && !AR.AR.drops.some(d => d.spotKey === `core:${def.key}:${k.id}`)) { const p = G.toWorld(c.F, k.at.x, k.at.y - 1, k.at.z, new V()); p.setLength(c.mid ? Math.max(c.def.chamber.heart.r, X.floorUnder(c.solids, k.at.x, k.at.y, k.at.z, 8).top, Math.hypot(k.at.x, k.at.y, k.at.z) - 1) / 1000 + .0006 : M.groundAt(p)); drop(c, `core:${def.key}:${k.id}`, R.pickLoot(AR.AR.list, { tier: k.tier, seed: def.key + k.id })[0].idx, p); }
  if (c.vis && c.inside && (c.mid || R.isOpen(def, c.st))) prize(c);
  if (!R.isOpen(def, c.st) || !c.vis || Math.hypot(c.me.x, c.me.y, c.me.z) > c.R + 14) return;
  const loot = c.loot ||= R.vaultLoot(AR.AR.list, def);
  if (!c.vault.length) { c.vault = c.vaultAt.map((at, i) => { const mesh = A.plinth(c.vis.U, def.vault.plinth, def.theme); c.vis.fixed.add(mesh); return { at, mesh, i }; }); snd.play('core_vault', .9); hud.toast('The vault is awake', `${loot.length} relics on their ${def.vault.plinth === 'glass' ? 'glass plinths' : def.vault.plinth === 'anvil' ? 'anvils' : 'pillars'}`, 'good'); }
  for (const q of c.vault) {
    const at = q.at; let x = at.x, y, z = at.z;
    if (c.mid) {
      let v; if (at.on !== undefined) { const o = c.cham.find(o => o.i === at.on && !o.up); if (!o) continue; const a = q.i * 1.3 + at.k * Math.PI, r = (o.p.r || .2) * c.R * .62; v = o.flat ? X.from(o.s.A, Math.cos(a) * r, o.flat.h ?? o.flat.hy, Math.sin(a) * r) : X.fromBand(o.s.A, a * r, o.s.s.hy, 0); }
      else { const d = Math.hypot(at.x, at.y, at.z) || 1, f = X.floorUnder(c.solids, at.x, at.y, at.z, 12), k = (f.on ? f.top : d) / d; v = { x: at.x * k, y: at.y * k, z: at.z * k }; }
      const n = Math.hypot(v.x, v.y, v.z) || 1, up = k => (n + k) / n; seatUp(q.mesh, { x: v.x * up(.95), y: v.y * up(.95), z: v.z * up(.95) }, 0); const w = loot[q.i]; if (!w) continue; const d = drop(c, `core:${def.key}:v${q.i}`, w.idx, G.toWorld(c.F, v.x * up(.7), v.y * up(.7), v.z * up(.7), new V())); if (d) G.toWorld(c.F, v.x * up(.7), v.y * up(.7), v.z * up(.7), d.p); q.mesh.visible = true; continue;
    }
    if (at.on !== undefined) { const pl = c.cham.filter(o => o.i === at.on).sort((a, b) => a.s.y - b.s.y)[0]; if (!pl) continue; const a = (c.flip ? -pl.ang : pl.ang) + at.k * Math.PI + q.i * 1.3, r = pl.s.r * .62; x = pl.s.x + Math.cos(a) * r; z = pl.s.z - Math.sin(a) * r; y = pl.s.y + pl.s.h; }          // riding the gear teeth
    else { const f = G.floorUnder(c.solids, x, z, c.yc + at.y + 3); y = f.on ? f.top : c.yc + at.y; }
    q.mesh.position.set(x, y + .95, z); const w = loot[q.i]; if (!w) continue; const d = drop(c, `core:${def.key}:v${q.i}`, w.idx, G.toWorld(c.F, x, y + .7, z, new V())); if (d) G.toWorld(c.F, x, y + .7, z, d.p); q.mesh.visible = true;
  }
}
// ---------------------------------------------------------------- upside down
function flip(c) {
  const m = S.man; G.toLocal(c.F, m.pos, L); const y = 2 * c.yc - L.y - 1.8; G.toWorld(c.F, L.x, y, -L.z, m.pos); c.lastY = y;
  const turn = v => { const l = G.dirLocal(c.F, v, {}); v.copy(G.dirBody(c.F, l.x, 0, -l.z, {})); return v; }; for (const v of [m.h, m.dir, m.face]) if (turn(v).lengthSq() > 1e-8) v.normalize(); turn(m.v); if (c.lastV) turn(c.lastV);
  m.vz = -m.vz; m.pitch = -m.pitch; m.air = true; S.turn = Math.PI; c.flip = !c.flip;
  for (const o of MON.MON.live) if (o.core) { const q = G.toLocal(c.F, o.p, {}); if (Math.hypot(q.x, q.y - c.yc, q.z) < c.R) { G.toWorld(c.F, q.x, 2 * c.yc - q.y, -q.z, o.p); o.core.q = { x: q.x, y: 2 * c.yc - q.y, z: -q.z }; } }
  if (c.vis) c.vis.content.rotation.x = c.flip ? Math.PI : 0; place(c);
  if (!said.has('flip')) { said.add('flip'); snd.play('found', .7); hud.toast('Past the middle, down is up', 'What was the roof is the floor.', 'good'); }
}
// ---------------------------------------------------------------- every picture
export function update(dt) {
  const b = S.F.b, def = S.F.rot && b && WORLDS[b.key], P = def && world.planets.get(b);
  if (!P || !P.ready || !P.dig && !DG.field) return away();
  const walking = S.mode === 'WALK', me = walking || S.mode === 'EVA' ? S.man.pos : S.pos;
  if (middle(def.key)) return deepDown(dt, b, def, P, walking, me);
  let c = CO.cores.get(def.key); const site = c ? G.toWorld(c.F, c.mouth.x, c.mouth.y, c.mouth.z, t2) : dirOf(def.site[0], def.site[1], t2).multiplyScalar(me.length()), dist = me.distanceTo(site) * 1000;
  marker(def, b, dist, c); if (dist > 2500) return away(c);
  const W = DG.field(b); if (!W) return away(c);
  if (!c) { if (!(c = plan(def, b, P))) return away(); CO.cores.set(def.key, c); }
  if (c.added !== W.F) { for (const s of c.shapes) W.F.add(s); W.sv++; c.added = W.F; }
  if (CO.cur && CO.cur !== c) hide(CO.cur); CO.cur = c;
  const l = G.toLocal(c.F, me, {}), near = Math.hypot(l.x, l.z) < c.R * 2.4 && dist < 900;
  if (near && !c.vis) show(c); else if (dist > 1500 && c.vis) hide(c);
  c.deep = c.groundY(l.x, l.z) - l.y; c.inside = Math.hypot(l.x, l.y - c.yc, l.z) < c.R - .3; const under = c.deep > 2 && airAt(c, l.x, l.y + 1, l.z) > -2;
  if (!c.inside && c.flip && Math.hypot(l.x, l.y - c.yc, l.z) > c.R + 3) { c.flip = false; if (c.vis) c.vis.content.rotation.x = 0; }
  R.tickSeal(c.def, c.st, S.ms / 1000) && (seat(c, true), apply(c), hud.toast('It seals again', c.def.seal.stages[R.stageOf(c.def, c.st)].goal || 'Both, and quickly.'));
  // a lattice that wants striking on the beat lets you hear the beat
  const st = def.seal.stages[R.stageOf(c.def, c.st)]; if (st?.type === 'rhythm' && walking && Math.hypot(l.x - c.seal.x, l.y - c.yc, l.z) < 45) { const k = Math.floor(S.ms / 1000 / st.period); if (k !== c.beatK) { c.beatK = k; snd.at('core_beat', G.toWorld(c.F, c.seal.x, c.yc, 0, new V()), { v: .4, ref: 25, rate: .7, vary: 0 }); } }
  // the floor that carries you
  const m = S.man, on = walking && !m.air && !c.mid ? c.cham.find(q => q.s === G.floorUnder(c.solids, l.x, l.z, l.y + .1, .35).on) : null, was = on && { x: on.s.x, y: on.s.y, z: on.s.z, ang: on.ang };
  place(c);
  if (on) { const da = (c.flip ? -1 : 1) * (on.up ? -1 : 1) * (((on.ang - was.ang) % TAU + TAU + Math.PI) % TAU - Math.PI), ox = l.x - was.x, oz = l.z - was.z, ca = Math.cos(da), sa = Math.sin(da); if (Math.abs(da) > 1e-7 || Math.abs(on.s.x - was.x) + Math.abs(on.s.y - was.y) + Math.abs(on.s.z - was.z) > 1e-6) { G.toWorld(c.F, on.s.x + ox * ca + oz * sa, l.y + on.s.y - was.y, on.s.z - ox * sa + oz * ca, m.pos); if (da) { const u = t1.copy(m.pos).normalize(); for (const v of [m.h, m.face, m.dir]) v.applyAxisAngle(u, da); } G.toLocal(c.F, m.pos, l); } }
  if (!c.mid && walking && c.inside && m.air && def.chamber.invert !== false && l.y - c.yc > 12 && Math.hypot(l.x, l.z) < c.R - 2) { flip(c); G.toLocal(c.F, m.pos, l); }
  c.lastY = l.y;
  if (walking) { ambient(c, l, under, dt); if (near) creatures(c, l, dt); } else quiet();
  gouge(c); if (c.vis) draw(c, l, under, walking, dt);
  treasure(c, dt); panelFor(c, l, under && walking);
}
function deepDown(dt, b, def, P, walking, me) {
  const W = DG.field(b); if (!W) return away();
  let c = CO.cores.get(def.key); if (!c) CO.cores.set(def.key, c = plan(def, b, P));
  if (c.added !== W.F) { for (const s of c.shapes) W.F.add(s); W.sv++; c.added = W.F; }
  if (CO.cur && CO.cur !== c) hide(CO.cur); CO.cur = c;
  const l = G.toLocal(c.F, me, {}), far = Math.hypot(l.x, l.y, l.z), top = (P.terrain(me) - me.length()) * 1000;
  if (far < c.R * 6 && !c.vis) show(c); else if (far > c.R * 12 && c.vis) hide(c);
  c.deep = top; c.far = far; c.inside = far < c.R - .3; c.lastY = l.y; const near = far < c.R * 3;
  // falling in at full speed you would go past the heart and out the other side: the middle takes the speed off
  if (walking && S.man.air && far < c.R * 2.5) { const m = S.man, most = 9 + Math.max(0, far - c.R) * .3; if (m.vz < -most * 32) m.vz = -most * 32; const h = m.v.length(); if (h > most * 32) m.v.multiplyScalar(most * 32 / h); }
  place(c);
  if (walking && !c.inside) centerMarker(def, b, far, top); else if (mark) mark.style.display = 'none';
  if (walking) { ambient(c, l, near, dt); if (near) creatures(c, l, dt); if (!said.has(def.key + 'below') && top < 3 && S.ui !== false) { said.add(def.key + 'below'); hud.toast(`${def.name}: at the heart of ${b.name}`, 'Dig straight down, anywhere. Its core is at the very middle of the world.'); } } else quiet();
  gouge(c); if (c.vis) draw(c, l, near, walking, dt);
  treasure(c, dt); panelFor(c, l, walking && top > 4);
}
function centerMarker(def, b, far, top) {
  if (!mark) return; if (S.ui === false || S.navAlt > 120) return void (mark.style.display = 'none');
  const dist = Math.max(0, far - def.chamber.R), D = Math.max(1, b.R * 1000 - def.chamber.R), pct = clamp(Math.round((1 - dist / D) * 100), 0, 100);
  const v = toW(t1.copy(M.camF).negate(), t2).multiplyScalar(1000), q = t1.copy(v).applyMatrix4(M.cam.matrixWorldInverse), behind = q.z > -.1;
  v.project(M.cam);
  let x = behind ? (q.x < 0 ? -0.9 : 0.9) : clamp(v.x, -.9, .9), y = behind ? -.78 : clamp(v.y, -.82, .78);
  mark.style.display = 'block'; mark.style.left = clamp((x + 1) * 50, 8, 92) + '%'; mark.style.top = (1 - y) * 50 + '%';
  mark.style.color = def.chamber.heart?.color || '#ffce54';
  const txt = top > 4 ? `◆ CORE ${length(dist)} (${pct}%)` : `▼ CORE ${length(dist)} · DIG DOWN`;
  if (mark.textContent !== txt) mark.textContent = txt;
}
const length = m => m < 2000 ? `${Math.round(m)} m` : m < 1e5 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 1000).toLocaleString('en-US')} km`;
function draw(c, l, under, walking, dt) {
  const v = c.vis, U = v.U, x = c.ctx, def = c.def, m = S.man;
  v.root.visible = true; v.content.visible = c.mid || c.deep > 12 || c.inside; G.toWorld(c.F, 0, 0, 0, t1); toW(t1.sub(M.camF), v.root.position).multiplyScalar(1000); v.root.quaternion.copy(c.b.q).multiply(qa.setFromRotationMatrix(mx.makeBasis(t1.set(...c.F.e), t2.set(...c.F.u), new V(...c.F.s))));
  toW(G.toWorld(c.F, 0, c.yc, 0, t1).sub(M.camF), U.uHeart.value).multiplyScalar(1000); toW(c.mid ? t1.set(l.x, l.y, l.z).length() > 1 ? t1.copy(G.dirBody(c.F, l.x, l.y, l.z, {})).normalize() : t1.set(...c.F.u) : t1.set(...c.F.u), U.uUp.value); if (c.flip) U.uUp.value.negate();
  seat(c, false); contentOf(c, l, t1); const me = c.me, mv = t2.copy(t1).sub(c.was ||= t1.clone()); c.was.copy(t1);
  me.x = t1.x; me.y = t1.y; me.z = t1.z; me.local = l; me.speed = dt > 0 ? Math.min(60, mv.length() / dt) : 0; me.inside = c.inside && walking; me.air = m.air; me.onFloor = walking && !m.air; me.tag = me.onFloor ? floorAt(c, l.x, l.z, l.y + .1, .5).on?.tag || null : null;
  c.pulse = 1; c.roll = 0; c.gk = 1; x.t = S.ms / 1000 % 1e5; x.dt = dt; x.firing = walking && !!(I.lmb || I.hold.fire) && !!M.gun.on; if (x.firing) c.shotT = S.time;
  if (under || c.inside) for (const t of c.twists) t.update();
  if (c.roll) S.turn = c.roll; c.lastV = (c.lastV || new V()).copy(m.v);
  c.flare = Math.max(0, c.flare - dt * 1.5); U.uPulse.value = c.pulse + c.flare; U.uTime.value = S.time % 1000; U.uFill.value = (S.torchOn ? .3 : .55) * (c.def.theme.fill ?? 1);
  for (const t of c.targets) if (t.pos) worldOf(c, t.pos, t.p);
  const H = v.heart; H.spin.rotation.y = x.t * (def.chamber.heart.spin || 0); H.rings.forEach((r, i) => { r.rotation.x += dt * (.11 + i * .07) * (i % 2 ? -1 : 1); r.rotation.y += dt * .05 * (i + 1); });
  const nk = v.nuke; if (nk) { const pulse = 1 + .14 * Math.sin(x.t * 3.4); nk.group.rotation.y = x.t * .38; nk.outer.scale.setScalar(pulse); nk.outer.material.opacity = .18 + .1 * Math.sin(x.t * 4.2); nk.inner.scale.setScalar(1 + .2 * Math.sin(x.t * 5.6 + 1)); for (const f of nk.rocket.userData.fl) f.material.uniforms.uT.value = x.t; for (let i = 0; i < nk.rings.length; i++) { const r = nk.rings[i]; r.rotation.x += dt * (.55 + i * .28) * (i % 2 ? -1 : 1); r.rotation.z += dt * (.35 + i * .2); } }
  // the door, giving way
  const t = c.openT === null ? 0 : clamp((S.time - c.openT) / (def.seal.open === 'collapse' ? 2.6 : 1.8), 0, 1), D = v.door, k = t * t; D.visible = t < 1;
  if (def.seal.open === 'iris') D.scale.set(1, 1 - k, 1 - k); else if (def.seal.open === 'collapse') { D.position.set(c.seal.x - k * 2, c.yc - k * NECK * 2.2, 0); D.rotation.set(k * .5, 0, k * .9); D.scale.set(1, 1 - k * .7, 1 + k * .2); if (t > 0 && t < 1 && Math.random() < dt * 9) M.gun.S.smoke(G.toWorld(c.F, c.seal.x + 2, c.yc - NECK + Math.random() * 5, (Math.random() - .5) * 9, new V()), 6, 1.4, .5); }
  else { D.position.set(c.seal.x - k * 5.2, c.yc - k * k * 5.4, 0); D.rotation.z = k * 1.35; D.visible = true; }
}
// heat, cold and pressure, the sound of the place
function ambient(c, l, under, dt) {
  const def = c.def, depth = c.deep * R.sealDepth(def) / Math.max(1, c.groundY(c.seal.x, 0) - c.yc), k = under ? (c.inside ? 1 : .7) : c.mid ? 0 : clamp(1 - Math.hypot(l.x - c.mouth.x, l.z - c.mouth.z) / 90, 0, 1) * .3;
  const bed = `core_${def.key}_${c.amb || 'amb'}`; if (looped && looped !== bed) snd.loop(looped, 0); looped = bed; snd.loop(looped, k * .75, 1, 1.4, 'amb'); const wet = c.inside ? .5 : .22, room = under ? def.reverb + wet : ''; if (room !== roomK) { roomK = room; snd.room?.(under ? def.reverb : '', wet); }
  if (c.mid ? c.deep > 20 && !c.inside : under && !c.inside) { const cl = R.climate(def, depth), i = R.stratumAt(def, depth), s = def.strata[i]; c.clim = cl; if (s.story && !said.has(def.key + i)) { said.add(def.key + i); hud.toast(s.name, s.story); } const d = R.drain(cl.hazard, def.difficulty); if (d) c.draining = Math.max(c.draining || 0, d); } else c.clim = null;
  if (under && c.inside && !said.has(def.key + 'in')) { said.add(def.key + 'in'); hud.toast(def.name, def.story?.enter || '', 'good'); }
  if (!c.mid && c.deep > 1 && !said.has(def.key + 'mouth') && Math.hypot(l.x - c.mouth.x, l.z - c.mouth.z) < 40) { said.add(def.key + 'mouth'); hud.toast(`Into ${def.name}`, def.story?.mouth || ''); }
  if (c.draining && !S.god && !S.dead && S.hp > R.HP_FLOOR) { c.lost = (c.lost || 0) + c.draining * dt; if (c.lost >= 1) { c.lost -= 1; S.hp -= 1; S.hpT = S.time; } } c.draining = 0;
}
function away(c) {
  if (c?.vis && c !== CO.cur) hide(c); if (CO.cur) { const q = CO.cur; hide(q); CO.cur = null; q.flip = false; } quiet(); if (panel) panel.style.display = 'none'; if (!c && mark) mark.style.display = 'none';
}
function quiet() { if (looped) { snd.loop(looped, 0, 1, 1, 'amb'); looped = ''; } if (roomK) { roomK = ''; snd.room?.('', 0); } if (muffled) { muffled = false; snd.muffle?.(0); } }
// ---------------------------------------------------------------- on the screen
function page() {
  if (typeof document === 'undefined') return; const s = document.createElement('style'); s.textContent = `#core-hud{position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:3;pointer-events:none;display:none;text-align:center;font:600 10.5px/1.35 "JetBrains Mono",monospace;color:#dfe9f6;background:rgba(6,10,18,.68);border-bottom:2px solid #7fd8ff;border-radius:4px;padding:4px 12px;max-width:min(480px,56vw);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#core-hud b{display:inline;color:#9fe4ff;margin-right:8px}#core-hud span{display:inline}#core-hud i{display:inline;font-style:normal;color:#ffc97a;margin-left:8px}#core-hud i:empty{display:none}#core-mark{position:fixed;z-index:6;pointer-events:none;display:none;transform:translate(-50%,-100%);font:700 11px "JetBrains Mono",monospace;color:#9fe4ff;text-shadow:0 1px 4px #000;white-space:nowrap;text-align:center}body.touch #core-hud{top:10px;bottom:auto;font-size:9.5px;max-width:calc(100vw - 120px);white-space:normal}`; document.head.append(s);
  panel = document.createElement('div'); panel.id = 'core-hud'; mark = document.createElement('div'); mark.id = 'core-mark'; document.body.append(panel, mark);
}
let shown = '';
function panelFor(c, l, on) {
  if (!panel) return; if (!on || S.ui === false) return void (panel.style.display = 'none'); const def = c.def, cl = c.clim;
  if (c.mid) { const head = c.inside ? def.name : cl ? cl.name : def.name, sub = `${length(Math.max(0, c.deep))} down · ${length(c.far)} to the core`, goal = !c.inside && cl ? `${cl.temp > 0 ? '+' : ''}${cl.temp} °C · ${cl.atm} atm${cl.hazard ? ' · ' + cl.hazard.toUpperCase() : ''}` : '', key = head + sub + goal; if (key !== shown) { shown = key; panel.innerHTML = `<b></b><span></span><i></i>`; panel.children[0].textContent = head; panel.children[1].textContent = sub; panel.children[2].textContent = goal; } return void (panel.style.display = 'block'); }
  const head = c.inside ? def.name : cl ? cl.name : def.name, sub = cl ? `${cl.temp > 0 ? '+' : ''}${cl.temp} °C · ${cl.atm} atm${cl.hazard ? ' · ' + cl.hazard.toUpperCase() : ''}` : `${Math.round(c.deep)} m down`;
  const open = R.isOpen(def, c.st), near = Math.hypot(l.x - c.seal.x, l.y - c.yc, l.z) < 60, goal = c.inside ? '' : near ? R.objective(def, c.st) : open ? 'The way is open' : 'The seal lies at the bottom';
  const html = `<b></b><span></span><i></i>`, key = head + sub + goal; if (key !== shown) { shown = key; panel.innerHTML = html; panel.children[0].textContent = head; panel.children[1].textContent = sub; panel.children[2].textContent = goal; }
  panel.style.display = 'block';
}
function marker(def, b, dist, c) {
  if (!mark) return; const walk = S.mode === 'WALK';
  if (S.ui === false || dist < 30 || S.navAlt > 120 || !walk && S.mode !== 'FLY' && S.mode !== 'LANDED' || c?.deep > 4) return void (mark.style.display = 'none');
  if (!said.has(def.key + 'ping') && walk) { said.add(def.key + 'ping'); hud.toast('A hollow signal under ' + b.name, `${def.name}, ${def.place}: ${dist < 2000 ? Math.round(dist) + ' m' : Math.round(dist / 1000).toLocaleString('en-US') + ' km'} from here. Follow the marker.`); }
  const p = c ? G.toWorld(c.F, c.mouth.x, c.mouth.y + 14, c.mouth.z, t1) : dirOf(def.site[0], def.site[1], t1).multiplyScalar(b.R), v = toW(p.sub(M.camF), new V()).multiplyScalar(1000), q = v.clone().applyMatrix4(M.cam.matrixWorldInverse), behind = q.z > -.1; v.project(M.cam);
  let x = behind ? (q.x < 0 ? -1 : 1) : clamp(v.x, -.92, .92), y = behind ? -.6 : clamp(v.y, -.8, .8);
  mark.style.display = 'block'; mark.style.left = clamp((x + 1) * 50, 6, 94) + '%'; mark.style.top = (1 - y) * 50 + '%'; const txt = `◆ CORE ${dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(dist < 10000 ? 1 : 0) + ' km'}`; if (mark.textContent !== txt) mark.textContent = txt;
}
// ---------------------------------------------------------------- for trying it out and for the browser tests: AX.CO.visit('seal'), AX.CO.open(), AX.CO.info()
export function visit(where = 'mouth') {
  const c = CO.cur || CO.cores.get(S.F.b.key); if (!c || S.mode !== 'WALK') return false; const m = S.man; let l;
  if (c.mid) { const k = where === 'core' ? c.def.chamber.heart.r + .5 : where === 'chamber' ? c.R - 6 : 0; if (!k) return false; const u = m.pos.clone().normalize(); m.pos.copy(u).multiplyScalar(k / 1000); m.v.set(0, 0, 0); m.vz = 0; m.air = true; m.tb = null; return true; }
  if (where === 'mouth') { const x = c.mouth.x + 16, z = c.mouth.z; l = { x, y: c.groundY(x, z) + .2, z }; } else if (where === 'seal') l = { x: c.seal.x + 18, y: c.yc - NECK + .3, z: 0 }; else if (where === 'chamber') l = { x: c.R - 8, y: c.yc - NECK + .2, z: 0 };
  else if (/^p\d$/.test(where)) { const q = c.plugs[+where[1]]; if (!q) return false; const a = G.atDepth(c.path, c.groundY, Math.max(1, c.groundY(q.at.x, q.at.z) - q.at.y - 6)); l = { x: a.x, y: a.y - a.r + .4, z: a.z }; }
  else return false;
  G.toWorld(c.F, l.x, l.y, l.z, m.pos); m.v.set(0, 0, 0); m.vz = 0; m.air = false; m.tb = null; const up = m.pos.clone().normalize(), f = new V().copy(G.dirBody(c.F, -1, 0, 0)); m.h.copy(f.addScaledVector(up, -f.dot(up)).normalize()); m.pitch = 0; c.lastY = l.y; return true;
}
export function open() { const c = CO.cur; if (!c) return false; R.mergeSeal(c.def, c.st, [...R.plugs(c.def).map(p => p.id), ...c.def.seal.stages.map((_, i) => 's' + i)]); apply(c); seat(c, true); opened(c, true); share(c); return true; }
export function info() { const c = CO.cur; if (!c) return null; const l = G.toLocal(c.F, S.man.pos, {}); return { key: c.def.key, mid: !!c.mid, far: c.far, local: [l.x, l.y - c.yc, l.z].map(v => +v.toFixed(1)), depth: +c.deep.toFixed(1), inside: c.inside, flip: c.flip, open: R.isOpen(c.def, c.st), goal: R.objective(c.def, c.st), broken: [...c.st.broken], targets: c.targets.filter(t => !t.off).length, solids: c.solids.length, shapes: c.shapes.length, monsters: MON.MON.live.filter(m => m.core && !m.dead).length, drops: AR.AR.drops.filter(d => d.spotKey?.startsWith('core:')).map(d => d.spotKey), seal: c.def.seal.stages.length }; }
export const fire = id => { const c = CO.cur; if (!c) return null; hit(c, id, 1e5, true); seat(c, false); return info(); };          // break one thing by its id: p0, s0, s1n2
export const spot = (x, y, z) => CO.cur && G.toWorld(CO.cur.F, x, y, z, new V());          // chamber metres to the planet's own axes, for the tests
export const siteOf = k => WORLDS[k]?.site;
