// deep.js - the weird things under the ground: gems in the drill's way, crystals and eyes on the walls, worms crossing, things that have no business being down there.
// burrow.js says where you are; everything here is built and sounded on the spot. Sizes go with the tunnel, which gets wider the deeper you are. The hundred creatures are in folk.js.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import * as DG from './dig.js'; import { gloom, part, painted, face, free, LIGHT } from './gloom.js'; import { sfx as SFX } from './voice.js';
export const sfx = SFX;
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, R = Math.random, t1 = new V(), t2 = new V(), t3 = new V(), t1q = new THREE.Quaternion(), pick = L => L[R() * L.length | 0];
export const score = { gems: 0, worms: 0 }; try { Object.assign(score, JSON.parse(localStorage.getItem('axle.loot')) || {}); } catch { }
export const loot = n => { score.gems += n; save(); };
export function shootLoot(n = 1, frac = 0) {
  let gain = Math.max(1, Math.round(n * veinMult(frac)));
  return score.gems += gain, save(), gain;
}
const save = () => { try { localStorage.setItem('axle.loot', JSON.stringify(score)); } catch { } };
let DRILLS = [{ idx: 0, id: "mk1", mk: "MK.I", name: "INDUSTRIAL AUGER", color: "#f2b10d", speed: 1, width: 1, cool: 1, pull: 0, scale: 1, needLayers: 0, needMeters: 0, desc: "Heavy rotary starter drill. Sparks & shrapnel." }, { idx: 1, id: "mk2", mk: "MK.II", name: "TWIN-BIT CRUSHER", color: "#56f09a", speed: 1.48, width: 1.18, cool: 1.25, pull: 0, scale: 1.12, needLayers: 1, needMeters: 120, desc: "Oversized twin-cutter head. +48% drill speed." }, { idx: 2, id: "mk3", mk: "MK.III", name: "GRAVITY SINKER", color: "#38e8ff", speed: 2.05, width: 1.32, cool: 1.5, pull: 1.75, scale: 1.22, needLayers: 2, needMeters: 450, desc: "Aim down & hold to pull straight down at 2\xD7 dive speed!" }, { idx: 3, id: "mk4", mk: "MK.IV", name: "MAGMA CORE-BORE", color: "#ff7a18", speed: 2.85, width: 1.54, cool: 1.85, pull: 1.45, scale: 1.34, needLayers: 4, needMeters: 1200, desc: "Superheated volcanic auger. Tears through deep mantle." }, { idx: 4, id: "mk5", mk: "MK.V", name: "HELLBREAKER", color: "#ff2b3b", speed: 3.95, width: 1.8, cool: 2.3, pull: 2.2, scale: 1.44, needLayers: 6, needMeters: 3e3, desc: "Colossal triple-bit planet-borer with max grav-pull." }];
let DRILLKEY = "axle.drillprog.v1";
let drillProg = { unlocked: 0, equipped: 0, layersBroken: 0, metersDrilled: 0, kills: 0 };
try { Object.assign(drillProg, JSON.parse(localStorage.getItem(DRILLKEY)) || {}); } catch { }
let saveDrills = () => {
  try {
    localStorage.setItem(DRILLKEY, JSON.stringify(drillProg));
  } catch {
  }
};
let activeDrill = () => DRILLS[clamp(drillProg.equipped | 0, 0, Math.min(DRILLS.length - 1, drillProg.unlocked | 0))] || DRILLS[0];
function selectDrill(e) {
  let t = clamp(e | 0, 0, Math.min(DRILLS.length - 1, drillProg.unlocked | 0));
  return drillProg.equipped = t, saveDrills(), DRILLS[t];
}
function cycleDrill() {
  return drillProg.unlocked <= 0 ? DRILLS[0] : selectDrill((drillProg.equipped + 1) % (drillProg.unlocked + 1));
}
function recordDrillProgress({ meters: t = 0, layerBroken: c = false, kill: n = false, coreBreached: o = false } = {}) {
  t > 0 && (drillProg.metersDrilled += t), c && drillProg.layersBroken++, n && drillProg.kills++;
  let i = null;
  for (let s = drillProg.unlocked + 1; s < DRILLS.length; s++) {
    let a = DRILLS[s];
    (o || drillProg.layersBroken >= a.needLayers || drillProg.metersDrilled >= a.needMeters) && (drillProg.unlocked = s, drillProg.equipped = s, i = a);
  }
  return saveDrills(), i && SFX.unlock(), i;
}
// ---------------------------------------------------------------- permanent gem upgrades & automatic depth tiers (Mk.I - Mk.X)
export const UPGRADES = [{ id: "speed", name: "TURBO MOTOR", desc: "+18% drill speed", costs: [15, 35, 70, 120, 200] }, { id: "width", name: "WIDE BORE", desc: "+16% tunnel width", costs: [15, 35, 70, 120, 200] }, { id: "cool", name: "CRYO JACKET", desc: "cooler & longer boost", costs: [12, 30, 60, 100, 175] }, { id: "magnet", name: "SALVAGE RIG", desc: "+25% monster salvage", costs: [12, 30, 60, 100, 175] }, { id: "luck", name: "RELIC RADAR", desc: "faster relic hollows", costs: [20, 45, 85, 140, 220] }];
export const upgrades = { speed: 0, width: 0, cool: 0, magnet: 0, luck: 0 };
try { Object.assign(upgrades, JSON.parse(localStorage.getItem('axle.upgrades')) || {}); } catch { }
const saveUp = () => { try { localStorage.setItem('axle.upgrades', JSON.stringify(upgrades)); } catch { } };
export const upCost = id => { const u = UPGRADES.find(x => x.id === id), l = upgrades[id] || 0; return u && l < u.costs.length ? u.costs[l] : Infinity; };
export const canAffordAny = () => UPGRADES.some(u => score.gems >= upCost(u.id));
export function buyUpgrade(id) {
  const c = upCost(id); if (!Number.isFinite(c) || score.gems < c) return { ok: false, cost: c, level: upgrades[id] || 0 };
  score.gems -= c; upgrades[id] = (upgrades[id] || 0) + 1; save(); saveUp(); SFX.gem(score.gems + 5);
  return { ok: true, level: upgrades[id], cost: upCost(id) };
}
export const upStats = () => ({
  speedMul: 1 + (upgrades.speed || 0) * .18,
  widthMul: 1 + (upgrades.width || 0) * .16,
  heatMul: Math.max(.35, 1 - (upgrades.cool || 0) * .14),
  coolMul: 1 + (upgrades.cool || 0) * .25,
  magnetMul: 1 + (upgrades.magnet || 0) * .28,
  luckMul: 1 + (upgrades.luck || 0) * .22,
});
export const TIERS = [
  { idx: 0, mk: 'MK.I',    at: .00, name: 'STOCK DRILL',       color: '#9ec5e8', speed: 1.00, width: 1.00, cool: 1.00, magnet: 1.00 },
  { idx: 1, mk: 'MK.II',   at: .10, name: 'OVERCLOCKED BIT',   color: '#56f09a', speed: 1.24, width: 1.12, cool: 1.18, magnet: 1.18 },
  { idx: 2, mk: 'MK.III',  at: .20, name: 'MAGMA AUGER',       color: '#ff9a3a', speed: 1.48, width: 1.24, cool: 1.35, magnet: 1.35 },
  { idx: 3, mk: 'MK.IV',   at: .30, name: 'PLASMA CORE-BORE',  color: '#38e8ff', speed: 1.72, width: 1.38, cool: 1.55, magnet: 1.55 },
  { idx: 4, mk: 'MK.V',    at: .40, name: 'TWIN-V8 RIPPER',    color: '#ffd84d', speed: 1.98, width: 1.52, cool: 1.75, magnet: 1.80 },
  { idx: 5, mk: 'MK.VI',   at: .50, name: 'OBSIDIAN CRUSHER',  color: '#c27dff', speed: 2.26, width: 1.68, cool: 2.00, magnet: 2.05 },
  { idx: 6, mk: 'MK.VII',  at: .60, name: 'VOID SPIRAL',       color: '#ff4fc4', speed: 2.58, width: 1.86, cool: 2.25, magnet: 2.35 },
  { idx: 7, mk: 'MK.VIII', at: .70, name: 'SEISMIC GOLIATH',   color: '#ff7043', speed: 2.95, width: 2.05, cool: 2.55, magnet: 2.70 },
  { idx: 8, mk: 'MK.IX',   at: .80, name: 'STAR-EATER',        color: '#ffe878', speed: 3.40, width: 2.28, cool: 2.90, magnet: 3.10 },
  { idx: 9, mk: 'MK.X',    at: .90, name: 'WORLDBREAKER',      color: '#ff2b3b', speed: 4.00, width: 2.55, cool: 3.40, magnet: 3.60 },
];
export const tierFor = frac => { let t = TIERS[0]; for (const x of TIERS) if (frac >= x.at) t = x; return t; };
export const tierColor = idx => (TIERS[clamp(Math.floor(idx) || 0, 0, TIERS.length - 1)] || TIERS[0]).color;
export const veinMult = frac => frac >= .90 ? 20 : frac >= .65 ? 10 : frac >= .35 ? 5 : frac >= .10 ? 2 : 1;
let grp, world, spores, T = [], body = null, clock = 0, drilled = 0, next = { gem: 3, deco: 2, worm: 14, eyes: 9, curio: 30, big: 160 }, idle = 3, beat = 2, drip = 4;
const HUE = [[0xffb45a, 0xc58f55], [0x8fb8ff, 0x9aa7c8], [0x38e8ff, 0x7df3ff], [0xff4fc4, 0xff8fd8], [0xa76bff, 0xc4a0ff], [0xff7a1a, 0xffa050], [0xffd860, 0xffe89a]];          // per zone: crystals, spores
export function init(w) {
  world = w; grp = new THREE.Group(); grp.visible = false; w.scene.add(grp); w.hide.push(grp);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
  const dot = painted(32, 32, x => { const G = x.createRadialGradient(16, 16, 0, 16, 16, 16); G.addColorStop(0, '#fff'); G.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = G; x.fillRect(0, 0, 32, 32); }).map;
  spores = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, size: .06, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); spores.frustumCulled = false; spores.userData.p = Array.from({ length: 90 }, () => new V()); grp.add(spores);
}
export const spare = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.TorusGeometry(1, .2, 4, 8), gloom(0xffffff)), new THREE.Mesh(new THREE.PlaneGeometry(1, 1), painted(4, 4, () => { }))); return g; };          // for warm.js
function clear() { for (const a of T) free(a.o); T = []; }
// a thing at p (planet km), there until it is left behind
function add(o, p, data) { const a = { o, p: p.clone(), t: 0, ...data }; grp.add(o); T.push(a); return a; }
const around = (f, o) => { o.set(R() - .5, R() - .5, R() - .5); o.addScaledVector(f, -o.dot(f)); return o.lengthSq() > 1e-6 ? o.normalize() : around(f, o); };          // a way out sideways from the line f
// ---------------------------------------------------------------- the things

function crystals(at, up, k, z) {
  const c = HUE[z][0], o = new THREE.Group(); for (let i = 0; i < 6; i++) { const h = .25 + R() * (i ? .55 : 1.1), a = R() * 6.28, lean = i ? .25 + R() * .5 : R() * .15; part(o, 'spike', gloom(c, i % 3 ? .28 : .6), [Math.cos(a) * lean * .5, h * .38, Math.sin(a) * lean * .5], [h * .16, h, h * .16], [Math.sin(a) * lean, 0, -Math.cos(a) * lean]); }
  face(o, up, t3.set(R() - .5, R() - .5, R() - .5)); o.scale.setScalar(k * 1.25); add(o, at, { kind: 'deco' });
}
function shrooms(at, up, k, z) {
  const o = new THREE.Group(); for (let i = 0; i < 4; i++) { const x = (R() - .5) * 1.1, y = .15 + R() * .45, q = (R() - .5) * 1.1; part(o, 'cyl', gloom(0xd8d2c0, .08), [x, y / 2, q], [.035, y, .035]); part(o, 'dome', gloom(HUE[z][0], .45), [x, y, q], [y * .45, y * .34, y * .45]); }
  face(o, up, t3.set(R() - .5, R() - .5, R() - .5)); o.scale.setScalar(k); add(o, at, { kind: 'deco' });
}
function eyes(at, up, f, k) {
  const o = new THREE.Group(), c = pick([0xffe23a, 0xff4020, 0x7dff5a, 0xe8f4ff]), n = R() < .12 ? 4 : 1, L = []; for (let j = 0; j < n; j++) { const y = j * .28 - (n - 1) * .14, x = j % 2 ? .22 : 0; for (const s of [-1, 1]) L.push(part(o, 'ball', gloom(c, 1.6), [x + s * .14, y, 0], [.07, .09, .03])); }
  face(o, up, f); o.scale.setScalar(k); add(o, at, { kind: 'eyes', L, blink: R() * 3 });
}
function worm(at, f, r, big) {
  const a = around(f, new V()), b = new V().crossVectors(f, a), o = new THREE.Group(), n = big ? 34 : 13 + (R() * 8 | 0), w = (big ? .38 : .1 + R() * .07) * r, skin = pick([[0xd97a8a, 0xb85a74], [0x8fd05a, 0x5f9a34], [0xc98a4a, 0x9a5f2c], [0x9a6ae0, 0x6a44b0], [0xe8d9c0, 0xb8a488]]), seg = [];
  for (let i = 0; i < n; i++) { const g = new THREE.Group(), s = 1 - .55 * (i / n) ** 2; part(g, 'ball', gloom(skin[i % 3 === 2 ? 1 : 0], .1), [0, 0, 0], w * 1000 * s); if (!i) { for (const q of [-1, 1]) { part(g, 'ball', gloom(0xffffff, .7), [q * w * 420, w * 420, -w * 800], w * 250); part(g, 'ball', gloom(0x101010), [q * w * 420, w * 440, -w * 1010], w * 120); } part(g, 'ring', gloom(0x3a0a14, .1), [0, -w * 250, -w * 900], w * 320); } o.add(g); seg.push(g); }
  add(o, at, { kind: 'worm', seg, a, b, f: f.clone(), r, w, big, speed: (big ? .7 : 1.1 + R() * .8) * r, s: -r * 1.7 - (big ? r : 0), wig: R() * 6 }); (big ? SFX.groan : SFX.drip)(); if (big) S.shake = Math.max(S.shake, 1.5);
}
const SIGNS = [['TURN BACK'], ['NO DIGGING'], ['YOU ARE', 'HERE'], ['WORMS →'], ['FREE', 'CHEESE'], ['KEEP', 'GOING'], ['MIND THE', 'MOLE'], ['EXIT', '↑ UP ↑'], ['WHO', 'DUG THIS?'], ['SHHH'], ['BEWARE', 'OF DOG'], ['LAST', 'TOILET']];
function curio(at, up, f, k) {
  const o = new THREE.Group(), kind = pick(['sign', 'sign', 'fossil', 'fossil', 'duck', 'tv', 'door', 'saucer', 'bones', 'boot']); let tick = null, hello = null;
  if (kind === 'sign') { part(o, 'box', gloom(0x6b4a2a), [0, .5, 0], [.09, 1, .09]); const words = pick(SIGNS), m = painted(256, 160, x => { x.fillStyle = '#a9763f'; x.fillRect(0, 0, 256, 160); x.strokeStyle = '#5b3a1c'; x.lineWidth = 12; x.strokeRect(6, 6, 244, 148); x.fillStyle = '#2a1606'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 40px monospace'; words.forEach((w, i) => x.fillText(w, 128, 80 + (i - (words.length - 1) / 2) * 46)); }); const b = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .75), m); b.position.set(0, 1.2, .06); b.frustumCulled = false; o.add(b); }
  else if (kind === 'fossil') { const c = gloom(0xd9cfae, .12); part(o, 'ball', c, [0, .55, 0], [.5, .42, .45]); for (const s of [-1, 1]) part(o, 'ball', gloom(0x14100a), [s * .2, .62, .36], .12); for (let i = 0; i < 7; i++) part(o, 'cone', c, [-.36 + i * .12, .2, .3], [.04, .22, .04], [Math.PI, 0, 0]); for (let i = 1; i < 8; i++) part(o, 'ring', c, [0, .4, -i * .34], [.42 - i * .03, .36 - i * .03, .18]); for (const s of [-1, 1]) part(o, 'cone', c, [s * .42, 1, -.1], [.1, .55, .1], [0, 0, -s * .6]); }
  else if (kind === 'bones') { const c = gloom(0xe6ddc4, .12); for (let i = 0; i < 6; i++) { const x = R() - .5, z = R() - .5, a = R() * 3; part(o, 'cyl', c, [x, .08, z], [.04, .55, .04], [Math.PI / 2, 0, a]); for (const s of [-1, 1]) part(o, 'ball', c, [x - Math.sin(a) * s * .28, .08, z + Math.cos(a) * s * .28], .075); } part(o, 'ball', c, [0, .3, 0], .2); }
  else if (kind === 'duck') { const y = gloom(0xffd21e, .3); part(o, 'ball', y, [0, .32, 0], [.36, .3, .46]); part(o, 'ball', y, [0, .72, .24], .22); part(o, 'cone', gloom(0xff7a1a, .3), [0, .68, .5], [.11, .24, .07], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) part(o, 'ball', gloom(0x101010), [s * .11, .8, .41], .04); part(o, 'cone', y, [0, .46, -.44], [.14, .26, .14], [-.9, 0, 0]); tick = a => { a.o.children[0].position.y = .32 + Math.sin(a.t * 2) * .02; }; hello = SFX.squeak; }
  else if (kind === 'tv') { part(o, 'box', gloom(0x3a2a20), [0, .62, 0], [1.2, .9, .6]); for (const s of [-1, 1]) part(o, 'cyl', gloom(0x9aa4ac), [s * .2, 1.35, 0], [.015, .7, .015], [0, 0, s * -.55]); const m = painted(64, 48, () => { }), sc = new THREE.Mesh(new THREE.PlaneGeometry(.82, .66), m); sc.position.set(-.1, .62, .31); sc.frustumCulled = false; o.add(sc); let n = 0; tick = () => { if (++n % 4) return; const x = m.userData.ctx, d = x.createImageData(64, 48); for (let i = 0; i < d.data.length; i += 4) { const v = R() * 230; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); if (n % 260 > 230) { x.fillStyle = '#000'; x.fillRect(0, 14, 64, 20); x.fillStyle = '#7f7'; x.font = '900 11px monospace'; x.textAlign = 'center'; x.fillText('I SEE YOU', 32, 28); } m.map.needsUpdate = true; }; }
  else if (kind === 'door') { part(o, 'box', gloom(0x7a3b22, .06), [0, 1, 0], [1.05, 2, .12]); part(o, 'box', gloom(0x3c1c0e), [0, 1.04, -.03], [1.3, 2.2, .08]); part(o, 'ball', gloom(0xffd860, .5), [.36, 1, .1], .07); part(o, 'box', gloom(0xffb040, 1.4), [0, .03, .08], [.95, .05, .02]); let wait = 1; tick = (a, dt, d) => { if (d < 9 && (wait -= dt) < 0) { wait = 5 + R() * 6; SFX.knock(); } }; }
  else if (kind === 'saucer') { part(o, 'ball', gloom(0x9fb0bc, .08), [0, .4, 0], [1.1, .24, 1.1]); part(o, 'dome', gloom(0x7df3ff, .5, .55), [0, .5, 0], [.48, .42, .48]); part(o, 'ball', gloom(0x6fe05a, .4), [0, .66, 0], .17); const L = []; for (let i = 0; i < 8; i++) L.push(part(o, 'ball', gloom(i % 2 ? 0xff3050 : 0x40ff90, 1.4), [Math.cos(i * .785) * 1, .38, Math.sin(i * .785) * 1], .07)); o.rotation.z = .35; tick = a => L.forEach((l, i) => l.visible = Math.sin(a.t * 6 - i) > -.3); }
  else { const c = gloom(0x2c2c30, .05); part(o, 'cyl', c, [0, .5, 0], [.2, .7, .2]); part(o, 'box', c, [0, .14, .14], [.42, .28, .7]); part(o, 'ring', gloom(0x8a8a92, .1), [0, .84, 0], [.2, .2, .2], [Math.PI / 2, 0, 0]); }
  const w = new THREE.Group(); w.add(o); face(w, up, t3.copy(f).negate()); w.scale.setScalar(k); add(w, at, { kind: 'curio', tick, hello });
}
// ---------------------------------------------------------------- what the drill digs up. tip: the last ball cut (km), r: its radius (km), f: the way it goes
let lastTip = null;
export function bored(tip, r, f, under) {
  let step = lastTip && lastTip.distanceTo(tip) < r * 3 ? lastTip.distanceTo(tip) / r : 0.7;
  if ((lastTip ||= new V()).copy(tip), under < 4) return;
  drilled += step;
  let z = zone, k = clamp(r * 1e3 / 1.7, 1, 4e3), up = new V(), at = new V(), wall = (d = 0.74) => (around(f, up).negate(), at.copy(tip).addScaledVector(up, -r * d).addScaledVector(f, r * 0.55));
  if ((next.deco -= step) < 0) {
    next.deco = (z === 2 ? 0.7 : 2.2) + R() * 2;
    let p = wall();
    (z === 3 || z === 1) && R() < 0.5 ? shrooms(p, up, k, z) : (z > 0 || R() < 0.2) && crystals(p, up, k * (z === 2 ? 1.3 : 0.8), z);
  }
  if ((next.eyes -= step) < 0 && (next.eyes = 8 + R() * 14, z > 1)) {
    let p = wall(0.8);
    eyes(p, up, t2.copy(f).negate(), k);
  }
  if ((next.worm -= step) < 0 && (next.worm = (z === 3 ? 4 : 16) + R() * (z === 3 ? 6 : 22), z > 0 && worm(t1.copy(tip).addScaledVector(f, r * (0.45 + R() * 0.3)).clone(), f, r, false)), (next.big -= step) < 0 && (next.big = 140 + R() * 220, z > 1 && worm(t1.copy(tip).addScaledVector(f, r * 0.8).clone(), f, r, true)), (next.curio -= step) < 0) {
    next.curio = 45 + R() * 70;
    let u = wall(0.7);
    curio(u, up, f, clamp(k * 0.8, 0.8, 4e3));
  }
}
let zone = 0;
// a shot took a lump out of a wall: now and then there was something in it
export function chip(at, r) {
  SFX.dink();
}
export function entered(z) { zone = z; SFX.stinger(z); if (z === 3) next.worm = Math.min(next.worm, 2), next.big = Math.min(next.big, 9); }
export const blips = () => T.filter(a => a.kind === 'worm').map(a => a.seg[0].userData.km).filter(Boolean);
// ---------------------------------------------------------------- every picture. H: see frame() in burrow.js
function goo(at, r, color) { for (let i = 0; i < 26; i++) M.emit(t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), r * .4), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(r * 2.4), .35 + R() * .5, (.3 + R() * .5) * r / .0017, color, .9); }
export function update(dt, H) {
  if (!grp) return; clock += dt; zone = H.zone;
  LIGHT.uDay.value = H.depth > 3 ? 0 : world.lit * (world.day ?? 1); LIGHT.uSunV.value.copy(world.sunDir).applyQuaternion(t1q.copy(M.cam.quaternion).invert()); LIGHT.uReach.value = Math.max(14, (H.on ? H.size : 1) * 14) * (1 + 6 * DG.D.lit); LIGHT.uBoost.value = 1 + 1.3 * DG.D.lit;
  if (!H.on || H.body !== body) { if (T.length) clear(); body = H.body; lastTip = null; grp.visible = false; if (!H.on) return; }
  grp.visible = true; grp.quaternion.copy(H.body.q); const r = H.size * .0017, k = clamp(H.size, 1, 4000), head = H.p, eye = H.eye;
  for (let i = T.length - 1; i >= 0; i--) {
    const a = T[i]; a.t += dt; const d = a.p.distanceTo(head); let gone = d > Math.max(.09, r * 16, a.r ? a.r * 8 : 0) || T.length > 90 && i < 8;
    if (a.kind === 'gem') { a.core.rotation.y += dt * 3; a.o.rotation.y += dt * 1.4; if (d < r * 1.9 && H.drill || a.come && a.t > .35) a.p.lerp(head, 1 - Math.exp(-dt * (a.come ? 4 : 7))); if (d < r * .7) { gone = true; score.gems++; save(); SFX.gem(score.gems); goo(a.p, r * .6, [1, .9, .5]); } }
    else if (a.kind === 'eyes') { a.blink -= dt; if (a.blink < 0) { const shut = a.blink > -.14; a.L.forEach(e => e.scale.y = shut ? .008 : .09); if (!shut) a.blink = 1.2 + R() * 3.5; } if (d < r * 1.9) { gone = true; SFX.skitter(); } }
    else if (a.kind === 'worm') {
      a.s += a.speed * dt; const gap = a.w * 1.25; let hit = false; const done = a.s - a.seg.length * gap > a.r * 2; for (let j = 0; j < a.seg.length; j++) { const s = a.s - j * gap, q = s / a.r * 3.2 + a.wig, seg = a.seg[j], p = seg.userData.km ||= new V(); p.copy(a.p).addScaledVector(a.a, s).addScaledVector(a.b, Math.sin(q) * a.r * .22).addScaledVector(a.f, Math.cos(q * .7) * a.r * .16); seg.position.copy(t1.copy(p).sub(eye)).multiplyScalar(1000); face(seg, a.b, t2.copy(a.a).addScaledVector(a.b, Math.cos(q) * .7)); seg.visible = s > -a.r * 2 && s < a.r * 2; if (seg.visible && H.drill && !a.big && p.distanceTo(head) < a.w + r * .3) hit = true; }
      if (hit) { score.worms++; save(); SFX.squish(); goo(a.seg[0].userData.km, a.r, [.55, .95, .25]); S.shake = Math.max(S.shake, 1.2); } if (a.big && a.seg.some(x => x.visible)) S.shake = Math.max(S.shake, .55);
      if (hit || done) { free(a.o); T.splice(i, 1); } continue;
    }
    else if (a.tick) a.tick(a, dt, d * 1000 / k);
    if (a.hello && !a.said && d < r * 2.5) { a.said = 1; a.hello(); }
    if (gone) { free(a.o); T.splice(i, 1); continue; }
    a.o.position.copy(t1.copy(a.p).sub(eye)).multiplyScalar(1000);
  }
  // drifting specks: they stay where they are in the world, so you see yourself go past
  const P = spores.userData.p, A = spores.geometry.attributes.position.array, reach = r * 4; spores.material.color.setHex(HUE[zone][1]); spores.material.size = r * 22; spores.material.opacity = zone ? .85 : .35;
  for (let i = 0; i < P.length; i++) { const p = P[i]; if (p.distanceTo(head) > reach) p.set(R() - .5, R() - .5, R() - .5).multiplyScalar(r * 5).add(head).addScaledVector(H.f, H.drill ? r * 2.5 : 0); else p.addScaledVector(H.up, Math.sin(clock * .7 + i) * r * .06 * dt); t1.copy(p).sub(eye).multiplyScalar(1000); A[i * 3] = t1.x; A[i * 3 + 1] = t1.y; A[i * 3 + 2] = t1.z; }
  spores.geometry.attributes.position.needsUpdate = true;
  // noises of the place
  if (H.depth > 60 && (drip -= dt) < 0) { drip = 2 + R() * 7; R() < .8 || zone < 3 ? SFX.drip() : SFX.groan(.6); }
  if (H.depth > 3000 && (beat -= dt) < 0) { beat = zone > 4 ? .85 : 1.25; SFX.heart(); }
  // standing about down there: now and then something comes to look
  if (!H.drill && H.depth > 12 && (idle -= dt) < 0) { idle = 5 + R() * 9; const side = around(H.f, new V()); if (zone > 1 && R() < .5) eyes(t1.copy(head).addScaledVector(side, r * .8).addScaledVector(H.f, r * 2), side.clone().negate(), t2.copy(H.f).negate(), k); else if (zone > 0) worm(t1.copy(head).addScaledVector(H.f, r * 2.2).clone(), H.f, r, false); }
}
export { recordDrillProgress, activeDrill, drillProg, cycleDrill, DRILLS, selectDrill };
