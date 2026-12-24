// gun.js v5.0 - the eleven guns you carry. Eight from Brutal Doom v21 by Sergeant Mark IV, the sniper rifle, lightning gun and gauntlet from Quake Champions: Doom Edition: same frames, same timing (35 steps a second), same sounds.
import { BL, BLS } from './blooddata.js'; import { bleed, RED } from './blood.js';
import * as THREE from 'three'; import { G as G1 } from './gundata.js'; import { G2 } from './gundata2.js'; import { G3 } from './gundata3.js'; import { Sprites, gunMesh, Arc } from './gunfx.js'; import * as snd from './audio.js'; import { I } from './input.js'; import * as Q1 from './quake.js'; import { cv } from './cvar.js'; import { KICK } from './kickdata.js'; import * as SR from './streets.js'; import * as DB from './debris.js'; import * as DG from './dig.js'; import * as RU from './ruin.js';
import { S, cam, near, toW, camF, emit, groundAt, marks, mpx, pilot, world, small, solid, hud, touch } from './main.js'; export { gunMesh };
const G = { ...G1, ...G2, ...G3 };                              // frames on the second and third sheet carry a seventh number
const V = THREE.Vector3, QU = THREE.Quaternion, Z = new V(0, 0, 1), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), TIC = 1 / 35, U = 1 / 32, RAD = Math.PI / 180, R = Math.random, clamp = THREE.MathUtils.clamp;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const segDist = (a, b, c) => { t1.copy(b).sub(a); const l = t1.lengthSq(), k = l ? Math.max(0, Math.min(1, t2.copy(c).sub(a).dot(t1) / l)) : 0; return [t2.copy(a).addScaledVector(t1, k).distanceTo(c) * 1000, k]; };
// what a shot is. 0 shells, 2 rocket, 3 plasma, 5 plasma burst, 8 the ship's guns, 14 Duke's boot, 10 a bullet (rifle, minigun, flame, and the Ripper of older versions), 12 BFG ball, 13 the BFG's rays, 15 sniper rifle, 16 lightning, 17 gauntlet. 1 and 4 were the old machine gun. v: metres a second (Doom units a tic * 35 / 32)
const K = { 2: { v: 54.7, life: 9 }, 3: { v: 65.6, life: 5 }, 5: { v: 65.6, life: 5 }, 10: { v: 125, life: 2.4 }, 12: { v: 27.3, life: 20 } };
// what blows up: r how far it reaches others (metres), me Quake's damage for the one who fired it (half of it counts, and it throws him), z how big it looks
const BOOM = { 2: { r: 150 * U, me: 120, z: 1 }, 12: { r: 400 * U, me: 200, z: 1 } }, RAYS = 50, REACH = 32, FARSHOT = 1.5, BEAM = .024;     // how far the sniper rifle and the lightning reach, km
export const NAMES = ['SHOTGUN', 'SNIPER RIFLE', 'ROCKET LAUNCHER', 'PLASMA GUN', 'ASSAULT RIFLE', 'BFG 9000', 'SUPER SHOTGUN', 'MINIGUN', 'FLAMETHROWER', 'LIGHTNING GUN', 'GAUNTLET'], MAG = [8, 10, 6, 50, 30, 100, 2, 200, 120, 100, Infinity];
// what a bullet (kind 10) is, by the number fired with it: how far it strays (degrees), how hard it hits, how fast and how long it flies
const SHOT = { 20: { a: .9, pow: 2 }, 21: { a: 2.6, pow: 1 }, 22: { a: .35, pow: 2 }, 23: { a: 9, pow: 1, v: 24, life: .55, flame: 1, n: 2 } }, FIRE = ['EXPLA', 'EXPLB', 'EXPLC', 'EXPLD', 'EXPLE'];
// ---------------------------------------------------------------- the animations. Each step: [picture, tics, glowing, x, y]. F runs a string of frames
const F = function* (s, f, t = 1, b = 0, each) { for (const c of f) { each?.(); yield [s + c, t, b, 0, 0]; } }, no = t => [null, t, 0, 0, 0];
function* scopeOut(g) { g.zoomed = 0; g.z = 1; if (g.w === 2) yield* F('MIAI', 'EDBA'); else yield* F('SHT8', 'DE'); }
function* scopeIn(g, pre, k) { if (S.view !== 1) return yield ['', 1]; g.zoomed = 1; g.z = k; yield* pre; g.held = 0; for (let i = 0; i < 7; i++) { if (g.trig()) { g.held = g.alt() ? 1 : 0; return; } yield [g.w === 2 ? 'SNIPA' : 'SHT8A', 1, g.w === 2 ? 1 : 0, 0, 0]; } g.held = g.alt() ? 1 : 0; }
const W = [{
  ready: 'SHTNA', zoom: 'SHT8A',
  *select(g) { yield no(4); yield* F('SHSS', 'ABCD'); g.snd('stgnpump'); }, *deselect() { yield* F('SHSS', 'DCBA'); yield no(1); },
  *fire(g) {
    if (!g.n[0]) return yield* this.reload(g); g.can = 0; g.n[0]--; g.snd('sgfire', .62); g.snd('farsht', .25); g.shoot(0);
    if (g.zoomed) { g.tilt(10); yield* F('SHT8', 'F', 1, 1); g.tilt(-2); yield* F('SHT8', 'GHIA', 1, 0, () => g.tilt(-2)); yield ['SHT8A', 2, 0, 0, 0]; if (!g.n[0]) { yield* scopeOut(g); return yield* this.reload(g); } g.snd('stgnpump'); yield* F('SHT8', 'JKLL'); g.shell('shell'); g.can = 1; yield* F('SHT8', 'LKJA'); return; }
    g.z = .96; yield* F('SHTA', 'AB', 1, 1); g.tilt(6); g.z = 1; g.tilt(-1); yield* F('SHTA', 'C'); g.tilt(-1); yield* F('SHTA', 'D'); g.tilt(-1); yield* F('SHTA', 'E'); g.tilt(-3); yield* F('SHTN', 'A');
    yield* F('SHTN', 'BCDEFG'); g.shell('shell'); g.can = 1; g.snd('stgnpump'); yield* F('SHTN', 'HIJ'); if (!g.n[0]) { g.dry = 1; return yield* this.insert(g); } yield* F('SHTN', 'KLKJIHGFEDC'); yield* this.settle();
  },
  *settle() { for (const [x, y] of [[10, 4], [9, 8], [4, 8], [0, 0]]) yield ['SHTNA', 1, 0, x, y]; },
  *reload(g) { g.can = 1; if (g.zoomed) yield* scopeOut(g); if (!g.n[0]) g.dry = 1; yield* F('SHTN', 'ABCDE'); yield* this.insert(g); },
  *insert(g) {
    const top = g.dry ? 8 : 9; g.can = 1; while (g.n[0] < top) { yield* F('SSHR', 'AAABC'); g.n[0]++; g.snd('shell_in'); yield* F('SSHR', 'DEF'); if (g.fresh('fire')) break; }
    if (g.dry) { g.dry = 0; yield* F('SHTN', 'FG'); g.snd('stgnpump'); yield* F('SHTN', 'HIJKLKJIHGFEDC'); yield* this.settle(); } else yield* F('SHTN', 'FEDCBA');
  },
  *alt(g) { if (g.zoomed) return yield* scopeOut(g); yield* scopeIn(g, F('SHT8', 'ED'), 1.2); }
}, {
  ready: 'UTSPA', zoom: null,                                // the sniper rifle: one round, then the bolt. Right button: the scope, and the wheel turns it up
  *select(g) { yield no(3); g.snd('clipin'); for (const y of [80, 52, 30, 14, 5]) yield ['UTSPA', 1, 0, y / 2, y]; }, *deselect() { for (const y of [5, 14, 30, 52, 80]) yield ['UTSPA', 1, 0, y / 2, y]; yield no(1); },
  *fire(g) {
    if (!g.n[1]) return yield* this.reload(g); g.can = 0; g.n[1]--; g.snd('sniper', .9); g.snd('farsht', .3); g.shoot(15); const k = g.zoomed ? 2.4 / g.z : 1; let t = 0; g.tilt(3.5 * k);
    const L = [['B', 0], ['B', 9], ['B', 12], ['C', 14], ['D', 15], ['E', 16], ...Array(31).fill(['F', 16]), ['F', 15], ['F', 14], ['F', 13], ['F', 12], ['F', 11], ['F', 10], ['G', 9], ['H', 8], ['I', 7], ['J', 6], ['K', 5], ['A', 4], ['A', 3], ['A', 2], ['A', 1]];
    for (const [c, o] of L) { t++; if (t > 1 && t < 9) g.tilt(-.5 * k); if (t === 24) { g.snd('snipload', .7); g.shell('brass'); } if (t > 36) g.can = 1; if (g.fresh('alt')) g.scope(); yield [g.zoomed ? null : 'UTSP' + c, 1, t < 6 ? 1 : 0, o, o]; if (!g.on) return; }
    if (!g.n[1]) yield* this.reload(g);
  },
  *alt(g) { g.scope(); yield [g.zoomed ? null : 'UTSPA', 1, 0, 0, 0]; },
  *reload(g) { g.can = 1; if (g.zoomed) g.scope(); yield* this.deselect(g); g.snd('clipin'); yield no(16); g.snd('snipload', .8); yield no(14); g.n[1] = 10; yield* this.select(g); }
}, {
  ready: 'RLNGA', zoom: 'SNIPA', bright: 1,
  *select(g) { yield no(1); g.snd('rlandraw'); yield no(2); yield* F('MISS', 'ABCD'); }, *deselect() { yield* F('MISS', 'DCBA'); yield no(1); },
  *fire(g) {
    if (!g.n[2]) return yield* this.reload(g); g.can = 0; const z = g.zoomed, s = z ? 'SNIP' : 'RLNG'; yield* F(s, 'A', 1, z); g.snd('dsrfire', .6); g.z = z ? 2.9 : .98; if (z) yield* F('SNIP', 'A', 1, 1); else yield* F('RLNF', 'A', 1, 1); g.shoot(2); g.snd('dsrlaun', .4); g.n[2]--; g.z = z ? 3 : 1;
    if (z) { yield* F('SNIP', 'A', 1, 1); g.tilt(.6); yield* F('SNIP', 'AAA', 1, 1); yield* F('SNIP', 'AAAAAA', 1, 1, () => g.tilt(-.1)); yield* F('SNIP', 'AAA', 2, 1); g.can = 1; return yield* F('SNIP', 'A', 1, 1); }
    yield* F('RLNF', 'B', 1, 1); yield* F('RLNF', 'CDEFGH'); g.can = 1; yield* F('RLNG', 'AAA'); yield* F('RLNG', 'BCD', 2); yield* F('RLNG', 'A');
  },
  *reload(g) { g.can = 1; if (g.zoomed) yield* scopeOut(g); yield ['RLNGA', 1, 0, 0, 0]; g.snd('reload'); yield* F('MISR', 'ABCDEEFGGGHIJJJJKLMMNOPONMQR'); yield* F('RLNG', 'BCD', 2); yield* F('RLNG', 'A'); g.n[2] = 6; },
  *alt() { yield ['RLNGA', 1, 0, 0, 0]; }                    // right button: the tracker, see track()
}, {
  ready: 'PLSNA',
  *select(g) { yield no(1); g.snd('plsdraw'); yield* F('PLS9', 'ABC'); }, *deselect() { yield* F('PLS9', 'CBA'); yield no(1); },
  *fire(g) { if (!g.n[3]) return yield* this.reload(g); g.can = 0; g.n[3]--; g.snd('plsm9', .42); g.shoot(3); g.z = .99; yield* F('PLST', 'A', 1, 1); g.z = 1; yield* F('PLST', 'B', 1, 1); yield* F('PLST', 'CD'); },
  *alt(g) {
    if (g.n[3] < 11) return yield* this.reload(g); g.can = 0; g.snd('plscharg'); for (let i = 0; i < 9; i++) { g.n[3] -= i ? 1 : 2; yield* F('PLSA', 'ABCD', 1, 1); if (!g.on) return; } g.can = 1; let t = 0; while (g.alt() && g.on) { if (t++ % 14 === 0) { g.quiet(); g.loop = g.snd('plsfull', .5); } for (const [c, x, y] of [['A', 0, 0], ['C', 0, 1], ['A', 1, 0], ['C', -1, 0]]) yield ['PLFA' + c, 1, 1, x, y]; } g.can = 0; g.quiet();
    g.snd('plsaltfr', .6); yield* F('PLST', 'A'); g.z = .9; yield* F('PLST', 'B', 2, 1); g.z = 1; g.shoot(5); yield* F('PLSN', 'KLKJ'); g.tilt(8); yield* F('PLSN', 'BCD'); g.can = 1; yield* F('PLSN', 'EEEEEEEEEEEE', 3, 0, () => g.tilt(-8 / 12)); yield* F('PLSN', 'DCB'); g.snd('bepbep', .4);
  },
  *reload(g) { g.can = 1; g.snd('plready'); yield* F('PLSR', 'ABCDEEEEEEEEEEEEEEEFGHHIIIJJJJJJJJIKLBAAAAA'); g.n[3] = 50; }
}, {
  ready: 'RIFGA',                                            // the assault rifle: quick single rounds, right button: a tight three-round burst
  *select(g) { yield no(2); g.snd('clipin'); yield* F('RIFS', 'CBA'); }, *deselect() { yield* F('RIFS', 'ABC'); yield no(1); },
  *fire(g) { if (!g.n[4]) return yield* this.reload(g); g.can = 0; do { yield* this.round(g, 20); yield* F('RIFS', 'B'); } while (g.n[4] && g.trig() && g.want === g.w && g.on); g.can = 1; },
  *round(g, x) { g.n[4]--; g.snd('rifle', .5); g.shoot(10, x); g.shell('brass'); g.tilt(.6); g.z = .985; yield* F('RIFF', 'AB', 1, 1); g.z = 1; g.tilt(-.4); yield* F('RIFF', 'C'); },
  *alt(g) { if (!g.n[4]) return yield* this.reload(g); g.can = 0; for (let i = 0; i < 3 && g.n[4]; i++) yield* this.round(g, 22); yield* F('RIFS', 'ABCBA', 2); g.can = 1; },
  *reload(g) { g.can = 1; yield* F('RIFR', 'ABCDEF', 2); g.snd('clipin'); yield* F('RIFR', 'GHIKLM', 2); g.snd('reload', .35); yield* F('RIFR', 'NOPQRST', 2); g.n[4] = 30; }
}, {
  ready: 'BFGNA',                                            // 50 cells a shot. The cells fill up again by themselves
  *select(g) { g.snd('bfgready'); yield* F('BFGS', 'ABCDE'); }, *deselect() { yield* F('BFGS', 'EDCBA'); yield no(1); },
  *fire(g) { if (g.n[5] < 50) { g.snd('dryfire', .5); return yield ['BFGNA', 12, 0, 0, 0]; } g.can = 0; g.snd('bfgcharg', .7); for (let i = 0; i < 7; i++) { yield* F('BFGC', 'ABCD', 1, 1); if (!g.on) return g.quiet(); } yield ['BFGAA', 2, 1, 0, 0]; g.n[5] -= 50; g.snd('bfgfire', .7); g.shoot(12); g.z = .9; yield ['BFGAB', 2, 1, 0, 0]; g.z = 1; yield* F('BFGA', 'CDCB', 2, 1); yield ['BFGNA', 9, 0, 0, 0]; },
  *alt() { yield ['BFGNA', 1, 0, 0, 0]; }, *reload() { yield ['BFGNA', 1, 0, 0, 0]; }
}, {
  ready: 'SHTZA',                                            // both barrels at once, then break it open
  *select(g) { yield no(3); yield* F('SHT5', 'DCBA'); g.snd('stgnpump'); }, *deselect() { yield* F('SHT5', 'ABCD'); yield no(1); },
  *fire(g) {
    if (!g.n[6]) return yield* this.reload(g); g.can = 0; g.n[6] = 0; g.snd('sgfire', .9); g.snd('explode1', .25); g.snd('farsht', .3); g.shoot(0, 30); g.tilt(9); g.z = .9; S.shake = Math.max(S.shake, .9);
    yield* F('SHOF', 'AB', 2, 1); g.z = 1; yield* F('SHOF', 'CDEFGHI', 1, 0, () => g.tilt(-1.1)); yield* this.reload(g);
  },
  *reload(g) { g.can = 1; yield* F('SHT5', 'ABCD', 2); yield* F('SHT7', 'LM', 2); g.snd('dryfire'); yield* F('SHT7', 'NO', 2); g.shell('shell'); g.shell('shell'); g.snd('shell_in'); yield* F('SHT7', 'PP', 4); g.snd('shell_in'); yield* F('SHT7', 'ONML', 2); g.n[6] = 2; g.snd('stgnpump'); yield* F('SHT5', 'DCBA', 2); },
  *alt() { yield ['SHTZA', 1, 0, 0, 0]; }
}, {
  ready: 'CHGSA',                                            // the minigun: the barrels spin up, then a round every step
  *select(g) { yield no(3); g.snd('minispin', .35); yield* F('CHSP', 'GFEDCBA'); }, *deselect() { yield* F('CHSP', 'ABCDEFG'); yield no(1); },
  *fire(g) {
    if (!g.n[7]) return yield* this.reload(g); g.can = 0; g.snd('minispin', .5); yield* F('CHSP', 'ABCDEFG'); let i = 0;
    while (g.n[7] && g.trig() && g.want === g.w && g.on) { g.n[7]--; if (i % 2 === 0) { g.snd('minifire', .42); g.shell('brass'); } g.shoot(10, 21); g.tilt(i % 2 ? -.12 : .2); g.z = i % 2 ? 1 : .99; yield ['CHAF' + 'ABCD'[i++ % 4], 1, 1, i % 2 * 2, 0]; }
    g.z = 1; yield* F('CHSP', 'GFEDCBA', 2); g.can = 1;
  },
  *alt() { yield ['CHGSA', 1, 0, 0, 0]; }, *reload(g) { g.can = 1; yield* this.deselect(g); g.snd('clipin'); yield no(14); g.snd('reload', .4); yield no(14); g.n[7] = 200; yield* this.select(g); }
}, {
  ready: 'FLMTA',                                            // the flamethrower: short, wide, and very good against anything that creeps
  *select(g) { yield no(3); g.snd('clipin'); yield* F('FLMT', 'CBA'); }, *deselect() { yield* F('FLMT', 'ABC'); yield no(1); },
  *fire(g) {
    if (!g.n[8]) return yield* this.reload(g); g.can = 0; let i = 0;
    while (g.n[8] && g.trig() && g.want === g.w && g.on) { g.n[8]--; if (i % 9 === 0) g.snd('flamer', .45); g.shoot(10, 23); g.z = .997; yield ['FLMT' + 'DE'[i++ % 2], 2, 1, i % 2, 0]; }
    g.z = 1; g.can = 1;
  },
  *alt() { yield ['FLMTA', 1, 0, 0, 0]; }, *reload(g) { g.can = 1; yield* this.deselect(g); yield no(10); g.snd('clipin'); yield no(16); g.n[8] = 120; yield* this.select(g); }
}, {
  ready: 'HLG6A',                                            // the lightning gun: a beam for as long as you hold it, 24 metres long
  *select(g) { yield no(3); g.snd('plready', .5); for (const y of [60, 38, 20, 8]) yield ['HLG6A', 1, 0, y / 3, y]; }, *deselect() { for (const y of [8, 20, 38, 60]) yield ['HLG6A', 1, 0, y / 3, y]; yield no(1); },
  *fire(g) {
    if (!g.n[9]) return yield* this.reload(g); g.can = 0; g.quiet(); g.loop = g.snd('lgloop', .55, .4); let i = 0;
    while (g.n[9] && g.trig() && g.want === g.w && g.on) { if (i % 3 === 0) { g.n[9]--; g.zap(); } yield ['HLG6' + 'GHIJKL'[i++ % 6], 1, 1, i % 2, 0]; }
    g.quiet(); g.arcs.delete('me'); g.snd('lgend', .4); g.can = 1; yield ['HLG6A', 3, 0, 0, 0];
  },
  *alt() { yield ['HLG6A', 1, 0, 0, 0]; }, *reload(g) { g.can = 1; yield* this.deselect(g); g.snd('clipin'); yield no(12); g.snd('plready', .6); yield no(18); g.n[9] = 100; yield* this.select(g); }
}, {
  ready: 'Q2G1A',                                            // the gauntlet: hold it against something
  *select(g) { yield no(2); g.snd('gaunthit', .3); for (const y of [60, 38, 20, 8]) yield ['Q2G1A', 1, 0, 0, y]; }, *deselect() { for (const y of [8, 20, 38, 60]) yield ['Q2G1A', 1, 0, 0, y]; yield no(1); },
  *fire(g) {
    g.can = 0; g.quiet(); g.loop = g.snd('gauntloop', .55, .35); yield* F('Q2G1', 'EF'); let i = 0;
    do { if (i % 5 === 0) g.bite(); yield ['Q2G1' + 'CD'[i % 2], 1, 0, i++ % 3 - 1, 0]; } while ((i < 12 || g.trig()) && g.want === g.w && g.on);
    g.quiet(); g.snd('gauntend', .45); g.can = 1; yield* F('Q2G1', 'FEBB');
  },
  *alt() { yield ['Q2G1A', 1, 0, 0, 0]; }, *reload() { yield ['Q2G1A', 1, 0, 0, 0]; }
}];
export class Gun {
  constructor(scene, pil, low) {
    this.scene = scene; this.low = low; this.w = this.want = clamp(+(localStorage.getItem('axle.gun') || 0) | 0, 0, NAMES.length - 1); this.n = [...MAG]; this.cell = 0; this.zl = 8; this.arcs = new Map(); this.kick = 0; this.zs = this.z = 1; this.acc = 0; this.wait = 0; this.at = { fire: -9, alt: -9 }; this.rl = 0; this.bob = 0; this.B = []; this.heat = this.jam = this.gap = 0; this.S = new Sprites(scene, low); this.BL = new Sprites(scene, low, 'tex/blood.png?v=1.9.0', BL, BLS);      // the second: blood
    const bg = new THREE.CylinderGeometry(.012, .012, 1, 6, 1); bg.rotateX(Math.PI / 2); const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.3, .9), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }); this.tr = Array.from({ length: low ? 16 : 36 }, () => { const m = new THREE.Mesh(bg, bm); m.visible = false; m.renderOrder = 10; scene.add(m); return { m, t: 0, p: new V(), d: new V(), l: 0 }; }); this.ti = 0; this.tm = bm; this.lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, .35, .2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    pil.gun = gunMesh(); pil.gun.traverse(o => { if (o.isMesh) o.castShadow = true; }); pil.root.add(pil.gun); this.gen = this.run();
    const c = this.cv = document.createElement('canvas'); c.id = 'gv'; c.width = 560; c.height = 230; document.querySelector('#ov').before(c); this.cx = c.getContext('2d', { willReadFrequently: true }); this.img = new Image(); this.img.onload = () => { this.sheet = this.lift(this.img); this.key = ''; }; this.img.src = 'tex/guns.png?v=1.5.0'; this.img2 = new Image(); this.img2.onload = () => { this.sheet2 = this.lift(this.img2); this.key = ''; }; this.img2.src = 'tex/guns2.png?v=1.9.0'; this.img3 = new Image(); this.img3.onload = () => { this.sheet3 = this.lift(this.img3, .78); this.key = ''; }; this.img3.src = 'tex/guns3.webp?v=1.10.0'; this.sc = Object.assign(document.createElement('div'), { id: 'scope', innerHTML: '<b></b>' }); document.querySelector('#ov').before(this.sc);
    this.boot = c.cloneNode(); this.boot.id = 'kv'; document.querySelector('#ov').before(this.boot); this.bx = this.boot.getContext('2d', { willReadFrequently: true }); this.bimg = new Image(); this.bimg.onload = () => this.bsheet = this.lift(this.bimg); this.bimg.src = 'tex/kick.png?v=1.6.0'; this.kickAt = -9;
    this.mk = Object.assign(document.createElement('div'), { id: 'lock' }); document.body.append(this.mk); this.tgt = null; this.tlock = 0; this.key = '';
  }
  // Doom drew these guns to be seen in lit corridors: lift the dark half of every picture once, so they stand out in space
  // The browser learns how to draw a layer with these effects the first time it sees one, and the game stands still for it: on the title screen, with an empty picture
  prime() { for (const [c, f] of [[this.cv, ''], [this.boot, '']]) { if (this.vis) return; Object.assign(c.style, { display: 'block', width: '1120px', height: '552px', transform: 'translate(3.4px,5.6px)', filter: f }); } this.l = this.sz = null; setTimeout(() => { if (!this.vis) this.cv.style.display = 'none'; if (!this.bf) this.boot.style.display = 'none'; }, 400); }
  // The pictures come out of one big sheet. Both canvases stay in ordinary memory (willReadFrequently), so the small one is all that ever goes to the graphics card. Sending it the sheet stopped the game for 70 ms at the first shot
  lift(i, e = .6) { const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height), a = d.data, L = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.pow(v / 255, e) * 1.06); for (let k = 0; k < a.length; k += 4) { a[k] = L[a[k]]; a[k + 1] = L[a[k + 1]]; a[k + 2] = L[a[k + 2]]; } x.putImageData(d, 0, 0); return c; }
  // ---- the state machine: one step is one Doom tic
  *run(skip) {
    for (;;) {
      this.zoomed = 0; this.z = 1; this.can = 0; if (!skip) { if (!this.on) { this.w = this.want; yield no(1); continue; } yield* W[this.w].select(this); } while (this.on && this.want === this.w && !skip) {
        const w = W[this.w], z = this.zoomed; this.can = 1; if (z && S.view !== 1) this.zoomed = 0, this.z = 1; if (this.trig()) yield* w.fire(this); else if (z ? this.held ? !this.alt() : this.fresh('alt') : this.fresh('alt')) yield* w.alt(this); else if (this.rl) { this.rl = 0; if (this.n[this.w] < MAG[this.w]) yield* w.reload(this); } else yield [z ? w.zoom : w.ready, 1, z && w.bright ? 1 : 0, 0, 0, 1];
      } skip = 0; this.zoomed = 0; this.z = 1; this.quiet(); this.can = 0; yield* W[this.w].deselect(this); this.w = this.want;
    }
  }
  trig() { return I.lmb || I.hold.fire || S.time - this.at.fire < .12; } alt() { return I.free || I.hold.alt; } fresh(k) { const r = S.time - this.at[k] < .25; if (r) this.at[k] = -9; return r; }
  snd(n, v = .5, loop) { const s = snd.play('bd_' + n, v * .6); if (s && loop) { s.loop = true; s.loopStart = s.buffer.duration * loop; s.loopEnd = s.buffer.duration - .08; } return s; } quiet() { try { this.loop?.stop(); } catch { } this.loop = null; } tilt(d) { S.man.pitch = clamp(S.man.pitch + d * RAD, -1.35, 1.3); }
  pick(w) { if (w === this.want || !NAMES[w]) return; this.want = w; try { localStorage.setItem('axle.gun', w); } catch { } } next(d) { this.pick((this.want + d + NAMES.length) % NAMES.length); }
  tic() { if (this.wait > 1) { this.wait--; if (!(this.can && (this.want !== this.w || !this.on))) return; } if (this.can && (this.shown || this.zoomed) && (this.want !== this.w || !this.on)) { this.can = 0; this.gen = this.run(1); } let s; do s = this.gen.next().value; while (s[0] === ''); this.wait = s[1]; this.fr = s; this.shown = !!s[0]; }
  // ---- the sniper rifle's scope. In third person it borrows your eyes and gives them back after
  scope(on = !this.zoomed) { this.held = 0; if (on) { if (S.view !== 1) { this.back = 1; S.view = 1; S.cut = true; } this.zoomed = 1; this.z = this.zl = 8; this.snd('snipin', .6); } else { this.zoomed = 0; this.z = 1; this.snd('snipout', .5); } }
  dial(d) { this.z = this.zl = clamp(this.zl * Math.pow(1.25, -d), 2, 24); }
  get scoped() { return this.zoomed && this.w === 1 && this.on && S.view === 1; }
  lens() {
    const on = this.scoped, k = on ? this.zs.toFixed(this.zs < 9.95 ? 1 : 0) : ''; if (!this.zoomed && this.back) { this.back = 0; if (S.mode === 'WALK' || S.stand) { S.view = 3; S.cut = true; } } if (k !== this.lk) { this.lk = k; this.sc.classList.toggle('on', !!on); if (on) this.sc.firstChild.textContent = k + '\u00d7'; }
    if (this.on && this.w === 1 && S.mode === 'WALK' && !this.toldScope) { this.toldScope = 1; hud.hint('scope', 'Sniper rifle', touch ? 'AIM / ALT looks through the scope. Pinch to zoom.' : 'Right click looks through the scope. The wheel zooms further.'); }
  }
  // ---- the rocket launcher's tracker: hold the right button near something and it is followed; once locked, rockets chase it
  chest(id) { const f = mpx.foot(null).find(x => x.id === id); return f ? f.p.clone().addScaledVector(f.p.clone().normalize(), .0009) : null; }
  targets() { const L = []; for (const h of mpx.hulls()) if (h.id && !h.me) L.push({ ship: h.id, at: () => mpx.hulls().find(x => x.id === h.id)?.p }); for (const o of mpx.drones()) L.push({ o, at: () => mpx.drones().includes(o) && !o.dead ? o.p : null }); for (const f of mpx.foot(null)) L.push({ foot: f.id, at: () => this.chest(f.id) }); return L; }
  track(dt) {
    if (this.on && this.w === 2 && S.mode === 'WALK' && !this.toldLock) { this.toldLock = 1; hud.hint('lock', 'Rocket tracker', touch ? 'Hold the second fire button near a target until it says LOCKED.' : 'Hold the right button near a target until it says LOCKED, then fire.'); }
    const e = this.mk; if (!(this.on && this.w === 2 && this.alt())) { this.tgt = null; if (e.className) e.className = ''; return; }
    const d = new V(0, 0, -1).applyQuaternion(cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); const see = p => { const v = t4.copy(p).sub(camF), l = v.length(); return l < .6 && l > .003 ? v.dot(d) / l : -1; };
    let T = this.tgt, p = T?.at(); if (!p || see(p) < .9) { T = null; let c = .94; for (const t of this.targets()) { const q = t.at(); if (!q) continue; const k = see(q), s = k + (t.foot ? .012 : t.ship ? 0 : .006); if (k > .94 && s > c) { c = s; T = t; p = q; } } this.tlock = 0; if (T) snd.play('bd_bepbep', .2, 1.6); this.tgt = T; }
    if (!T) { e.className = 'seek'; e.style.transform = `translate(${innerWidth / 2}px,${innerHeight / 2}px)`; return; }
    const was = this.tlock > .45; this.tlock += dt; const is = this.tlock > .45; if (is && !was) snd.play('bd_bepbep', .45);
    const s = this.toCam(p, new V()).project(cam); e.className = is ? 'on' : 'trk'; e.style.transform = `translate(${((s.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - s.y) / 2 * innerHeight).toFixed(1)}px)`;
  }
  // ---- shooting
  ship(dt) {                                                 // the two laser guns on the axle: hold the button, both fire together, they get hot
    const ok = (S.mode === 'FLY' || S.mode === 'LANDED') && !S.dead && !S.racing && !S.stand; S.hot = ok && ((S.F.b === S.nav && S.F.rot && solid(S.nav) && S.navAlt < 30) || mpx.close(4)); const go = S.hot && !this.jam && (I.lmb || I.hold.fire);
    if (!go) { this.heat = Math.max(0, this.heat - dt * .5); if (this.jam && this.heat < .3) this.jam = 0; this.gap = Math.max(0, this.gap - dt); return; } for (this.gap -= dt; this.gap <= 0 && !this.jam; this.gap += .14) this.round(); this.gap = Math.max(this.gap, -.02);
  }
  round() {                                                  // one volley: a bolt from each gun
    const inv = v => S.F.rot ? v.applyQuaternion(S.F.b.qInv) : v, nose = new V(0, 0, -1).applyQuaternion(S.q), d = inv(new V(0, 0, -1).applyQuaternion(cam.quaternion)).normalize(); if (S.mode !== 'LANDED' && d.dot(nose) < .7) d.copy(nose);   /* on the ground they swivel all the way round */                  const eye = camF.clone(); this.shots = (this.shots || 0) + 1; this.lastShip = S.time;
    let to = null, c = .9991; const see = (p, r = 0) => { const v = t4.copy(p).sub(eye), l = v.length(); if (l > 1.3 || l < (r ? .003 : .012)) return; const k = v.dot(d) / l, need = r ? Math.min(c, Math.cos(Math.atan((r + 1) / (l * 1000)))) : c; if (k > need) { c = Math.max(c, k); to = p.clone(); } }; for (const h of mpx.hulls()) if (!h.me) see(h.p); for (const o of mpx.drones()) see(o.p, o.local ? o.r : 0); for (const f of mpx.foot(null)) see(t2.copy(f.p).addScaledVector(t1.copy(f.p).normalize(), .0009).clone());      // both barrels meet at what is under the cross
    if (!to && S.mode === 'LANDED') {                        // driving: point left or right and the lasers find it, near or far, up to 90 m out
      const up = S.pos.clone().normalize(), f = d.clone().addScaledVector(up, -d.dot(up)).normalize(); let best = .975;
      const near = p => { const v = t4.copy(p).sub(S.pos), h = v.dot(up), l = v.addScaledVector(up, -h).length(); if (l > .09 || l < .004 || h > l + .004) return; const k = v.dot(f) / l; if (k > best) { best = k; to = p.clone(); } };
      for (const h of mpx.hulls()) if (!h.me) near(h.p); for (const o of mpx.drones()) near(o.p); for (const o of mpx.foot(null)) near(t2.copy(o.p).addScaledVector(t1.copy(o.p).normalize(), .0009).clone());
    }
    if (!to) { const e = eye.clone().addScaledVector(d, 1.3), g = this.ground(eye, e, 2, 4); to = eye.clone().addScaledVector(d, g > 0 ? Math.max(.03, g * 1.3) : .7); }
    const rt = new V(1, 0, 0).applyQuaternion(S.vis), vel = S.vel.clone().multiplyScalar(1000), bolt = s => { const p = new V(s * 1.7, .22, -2.42).multiplyScalar(.001).applyQuaternion(S.vis).add(S.pos), v = to.clone().sub(p).normalize(), w = .003; v.x += (R() - R()) * w; v.y += (R() - R()) * w; v.z += (R() - R()) * w; return [p, v.normalize()]; }, [p, v] = bolt(-1), [p2, v2] = bolt(1);
    mpx.fire(p, v, 8, this.shots, 0, vel); this.S.flash(p, 1.2, vel); this.S.flash(p2, 1.2, vel); this.launch(8, p, v, this.shots, { own: true, p2, d2: v2, vel }); snd.play(this.shots % 2 ? 'laser1' : 'laser2', .34, .97 + R() * .06); S.shake = Math.max(S.shake, .1); this.kick = Math.min(1, this.kick + .3); if ((this.heat += .042) >= 1) { this.heat = 1; this.jam = 1; snd.play('bd_dryfire', .5, .7); }
  }
  shoot(k, x = 0, side = 0) {                                // x: what kind of shot (see SHOT)
    const m = S.man, d = t3.set(0, 0, -1).applyQuaternion(cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); const eye = S.view === 1 ? camF.clone() : camF.clone().addScaledVector(d, m.dist / 1000), seed = Math.floor(R() * 1e9); this.kick = Math.min(1.4, this.kick + (k === 10 ? .4 : k === 11 ? .7 : 1)); S.shake = Math.max(S.shake, k === 10 ? .08 : k === 3 ? .05 : k === 12 ? .6 : .3);
    const mz = this.muzzle(new V(), side); const e2 = eye.clone(), d2 = d.clone(); const T = k === 2 && this.tlock > .45 ? this.tgt : null, lock = k === 2 ? T ? T.ship || -(T.foot || 0) : this.lockOn(eye, d) : x; const vel = S.stand ? S.vel.clone().multiplyScalar(1000) : null; mpx.fire(e2, d2, k, seed, lock, vel); this.launch(k, e2, d2, seed, { own: true, from: mz, lock: lock > 0 ? lock : 0, seek: T?.at, vel }); if (S.view !== 1 && k !== 3 && k !== 5 && k !== 12 && x !== 23) this.S.flash(mz, 1, vel); if (k === 0) { this.S.spark(mz, t4.copy(d).multiplyScalar(13), this.low ? 6 : 14, 3); }
  }
  aim() { const d = new V(0, 0, -1).applyQuaternion(cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); return [S.view === 1 ? camF.clone() : camF.clone().addScaledVector(d, S.man.dist / 1000), d]; }
  zap() { const [eye, d] = this.aim(); mpx.fire(eye, d, 16, 0, 0, S.stand ? S.vel.clone().multiplyScalar(1000) : null); this.kick = Math.min(.5, this.kick + .2); S.shake = Math.max(S.shake, .07); this.beam('me', eye, d, true); }
  beam(id, p, d, own, from) {                                // one bite of lightning. The beam itself is redrawn every frame by bolts()
    const q = p.clone().addScaledVector(d, BEAM); let [b, k] = this.near(p, q, own, own ? undefined : id); const g = this.ground(p, q, k, .8); if (g >= 0) { b = { ground: 1 }; k = g; } k = Math.min(1, k); const h = p.clone().lerp(q, k), o = this.arcs.get(id) || {}; Object.assign(o, { p: p.clone(), d: d.clone(), k, from, own, F: S.F.b, end: S.time + (own ? .16 : .22) }); this.arcs.set(id, o); if (!b) return;
    const up = h.clone().normalize(); h.addScaledVector(d, -.00006); this.S.add({ f: ['LENBA'], life: 6, p: h, s: .3, a: .5, k: .08, m: 2 }); for (let i = 0; i < 2; i++) this.S.add({ f: ['SPKBA'], life: 16, p: h, v: new V(R() - .5, R() - .5, R() - .5).multiplyScalar(9).addScaledVector(up, 3), s: .035, a: 1, k: .06, m: 2, g: 1 }); if (b.foot && R() < .4) bleed(h, RED, d, .6); if (b.rock) this.rock(b.rock, 1, up, own); if (b.ground && R() < .3 && !mpx.inside?.(t1.copy(h).addScaledVector(d, .0003))) marks.spot(h, S.F.b, groundAt); if (!own) return; if (b.wall) mpx.struck(b.wall, h, d, 1.5); this.credit(b, 16, 1, d);
  }
  bolts(dt) {
    let i = 0; for (const [id, o] of this.arcs) { if (S.time > o.end || o.F !== S.F.b) { this.arcs.delete(id); continue; } const A = (this.bolt ||= [])[i] ||= new Arc(this.scene); i++; if (o.own) { const [p, d] = this.aim(); o.p.copy(p); o.d.copy(d); } const a = new V(); if (o.own && S.view === 1) a.set(.055, -.11, -1).applyQuaternion(cam.quaternion); else this.toCam(o.own ? this.muzzle(new V()) : o.from || o.p, a); A.set(a, this.toCam(o.p.clone().addScaledVector(o.d, BEAM * o.k), new V()), dt); } if (this.bolt) for (; i < this.bolt.length; i++) this.bolt[i].m.visible = false;
  }
  bite() {                                                   // the gauntlet, two and a half metres like the boot
    const [p, d] = this.aim(), eye = S.view === 1 ? p : S.man.pos.clone().addScaledVector(t1.copy(S.man.pos).normalize(), .0012), q = eye.clone().addScaledVector(d, .0025); mpx.fire(eye, d, 17, 0); this.kick = Math.min(.6, this.kick + .2); let [b, k] = this.near(eye, q, true); const g = this.ground(eye, q, k, .3); if (g >= 0) { b = { ground: 1 }; k = g; } if (!b) return;
    const h = eye.clone().lerp(q, Math.min(1, k)), up = h.clone().normalize(); this.snd('gaunthit', .7); S.shake = Math.max(S.shake, .35); this.S.spark(h, d.clone().multiplyScalar(-4).addScaledVector(up, 2), b.foot || b.drone?.critter ? 2 : 6, 3); if (b.foot) bleed(h, RED, d, 1);
    if (b.ground) {                                          // the saw eats the ground: dust at every bite, a hole at every fourth in the same spot
      const c = (near.al || [.35, .3, .25]).map(x => Math.min(1, x * 1.7 + .04)); this.S.puff(h, up); for (let i = 0; i < (this.low ? 5 : 12); i++) emit(t1.copy(h).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), .0009), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.0055).addScaledVector(up, .002 + R() * .005), .8 + R() * 1.2, .7 + R() * .9, c, .75);
      const same = this.sawAt && S.time - this.sawT < .6 && h.distanceTo(this.sawAt) < .0025; this.sawT = S.time; this.sawN = same ? this.sawN + 1 : 1; if (!same) this.sawAt = h.clone(); if (this.sawN >= 4 && this.sawN % 4 === 0) { DG.blast(h, d, 17); this.sawAt.copy(h); } return;
    } if (b.wall) mpx.struck(b.wall, h, d, 3); if (b.rock) this.rock(b.rock, 8, up, true); else this.credit(b, 17, 1, d);
  }
  lockOn(p, d) { let b = 0, c = .990; for (const h of mpx.hulls()) { if (!h.id || h.me) continue; const v = t4.copy(h.p).sub(p), l = v.length(); if (l > .9 || l < .012) continue; const k = v.dot(d) / l; if (k > c) { c = k; b = h.id; } } return b; }       // rockets chase a ship you point at
  muzzle(o, side = 0) { if (S.view === 1) { const p = cam.aspect < 1 ? .8 : 1; o.set(side * .13, -.13 * p, -.62).applyQuaternion(cam.quaternion).multiplyScalar(.001); } else { const g = pilot.gun; g.updateWorldMatrix(true, false); o.copy(g.userData.hold.muzzle).applyMatrix4(g.matrixWorld).multiplyScalar(.001); } if (S.F.rot) o.applyQuaternion(S.F.b.qInv); return o.add(camF); }
  grip(o) { pilot.gun.getWorldPosition(o).multiplyScalar(.001); if (S.F.rot) o.applyQuaternion(S.F.b.qInv); return o.add(camF); }
  shell(k) { if (this.low && k === 'link') return; const q = cam.quaternion, f = (o, x, y, z) => { o.set(x, y, z).applyQuaternion(q); if (S.F.rot) o.applyQuaternion(S.F.b.qInv); return o; }; const p = S.view === 1 ? f(new V(), .2, -.3, -.72).multiplyScalar(.001).add(camF) : this.grip(new V()); this.S.casing(k, p, S.stand ? f(new V(), 1.4 + R() * .9, 1.8 + R() * .9, 0).addScaledVector(S.vel, 1000) : f(new V(), 1.4 + R() * .9, 1.8 + R() * .9, -.2 + R() * .4)); }
  launch(k, p, d, seed, o) {                                 // the same shot comes out on every screen: the seed decides the spread
    const r = rng(seed), tri = a => (r() - r()) * a * RAD, up = t4.copy(p).normalize().clone(), rt = d.clone().cross(up).normalize(), u2 = rt.clone().cross(d), bend = (a, b) => d.clone().addScaledVector(rt, Math.tan(a)).addScaledVector(u2, Math.tan(b)).normalize();
    if (k === 0) { const n = new Map(), two = o.lock === 30; for (let i = 0; i < (two ? 20 : 9); i++) { const h = this.ray(p, two ? bend(tri(9), tri(4)) : i < 4 ? bend(tri(5), tri(1)) : bend(tri(2.5), tri(2.5)), o, .5, i % 2 === 0); const v = h?.foot || h?.ship || h?.drone; if (v && (v.id || h.drone)) { const e = n.get(v) || [h, 0]; e[1]++; n.set(v, e); } } if (o.own) for (const [h, c] of n.values()) this.credit(h, 0, c, d); }
    else if (k === 15) { const h = this.ray(p, d, { ...o, lock: 0, far: FARSHOT, v: 1400 }, 30, true); if (h && o.own) this.credit(h, 15, h.head ? 2 : 1, d); }
    else if (k === 10 && SHOT[o.lock]) { const s = SHOT[o.lock]; for (let i = 0; i < (s.n || 1); i++) this.ball(10, p, bend(tri(s.a), tri(s.a)), { ...o, lock: 0, shot: s }); }
    else if (k === 10) for (const x of o.lock === 1 ? [-5, 5] : o.lock === 2 ? [-5] : o.lock === 3 ? [5] : [0]) { const a = o.lock > 1 ? .8 : 2.4; this.ball(10, p.clone().addScaledVector(rt, x * U / 1000), bend(tri(a), tri(a)), { ...o, lock: 0 }); }
    else if (k === 8) for (const [q, e] of [[p, d], [o.p2, o.d2 || d]]) { if (!q) continue; const h = this.ray(q, e, { ...o, far: 1.3, v: 420, laser: 1 }, 1.5, true); if (h && o.own) { this.credit(h, 8, 1, e); if (h.ground && (this.lh = (this.lh || 0) + 1) % 6 === 0) DG.blast(h.p, e, 8); } }      // both guns
    else if (k === 5) for (const x of [-8, -6, -4, -2, 0, 1, 2, 4, 6, 8]) this.ball(5, p.clone().addScaledVector(rt, x * U / 1000), bend(0, x ? (r() * 4 - 2) * RAD : 0), o); else if (K[k]) this.ball(k, p, d, o);
  }
  ball(k, p, d, o) { if (this.B.length > 170) this.B.shift(); this.B.push({ k, p: p.clone().addScaledVector(d, .0004), d: d.clone().multiplyScalar(o.shot?.v || K[k].v).add(o.vel || t5v), pow: o.shot?.pow, flame: o.shot?.flame, life: o.shot?.life, off: o.from ? o.from.clone().sub(p) : new V(), own: o.own, id: o.id, lock: o.lock, seek: o.seek, t: 0, F: S.F.b, n: 0, r: R() * 6 }); }
  score(id, w, n, part, dir) { this.mark = .25; if (S.time - (this.ot || 0) > .12) { this.ot = S.time; if (!part) snd.play('h_splat', .3, 1.5); } mpx.hit(id, w, n, part, dir); }
  credit(h, w, n, dir) { if (h.foot) this.score(h.foot.id, w, n, 0, dir); else if (h.ship?.id && !h.ship.me) this.score(h.ship.id, w, n, 1); else if (h.drone) { this.mark = .25; mpx.dhit(h.drone, w, n); } }
  other(p, d, id, from, k, seed, lock, vel) { if (k === 16 || k === 17) { const v = this.vol(p), n = k === 16 ? 'lgloop' : 'gauntloop'; if (k === 16) this.beam(id, p, d.normalize(), false, from); const L = this.hum ||= new Map(), o = L.get(id) || {}; if (!o.s || o.n !== n) { try { o.s?.stop(); } catch { } o.s = this.snd(n, .8 * v + .01, .4); o.n = n; } o.end = S.time + .35; L.set(id, o); return; } const h = k === 8 && mpx.hulls().find(x => x.id === id), p2 = h ? p.clone().addScaledVector(h.r, .0034) : null; const who = k === 2 && lock < 0 ? -lock : 0, mine = who && mpx.hulls().find(x => x.me)?.id === who; this.launch(k, p, d.normalize(), seed, { own: false, id, from, lock: k === 2 && lock < 0 ? 0 : lock, seek: who ? () => mine ? S.man.pos.clone().addScaledVector(S.man.pos.clone().normalize(), .0009) : this.chest(who) : null, vel, p2 }); if (k === 8) { const v = this.vol(p); this.S.flash(p, 1.2, vel); if (p2) this.S.flash(p2, 1.2, vel); return snd.play('laser1', .5 * v, .85); } const v = this.vol(p), far = 1 - v, [n, f] = { 0: ['sgfire', 'farsht'], 2: ['dsrfire'], 3: ['plsm9'], 5: ['plsaltfr'], 10: ['ripprpew', 'farhmg'], 12: ['bfgfire', 'distantexp'], 15: ['sniper', 'farsht'] }[k] || []; if (!n) return; const own = k === 10 && { 20: 'rifle', 21: 'minifire', 22: 'rifle', 23: 'flamer' }[lock]; if (lock !== 23 || R() < .1) snd.play('bd_' + (own || n), .5 * v); if (f && lock !== 23) snd.play('bd_' + f, .3 * far * Math.min(1, v * 4)); if (from && k !== 3 && k !== 5 && k !== 12 && lock !== 23) this.S.flash(from, 1); }
  vol(p) { const d = p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) * 1000; return 1 / (1 + d / 28); }
  near(p, q, own, id) {                                      // people, rocks and ships between p and q
    let best = null, k = 2; for (const o of near.hits) { const [d, j] = segDist(p, q, o.c); if (d < o.r && j < k) { k = j; best = { rock: o }; } if (o.tree) for (const h of [.5, 1.4]) { const [d2, j2] = segDist(p, q, t3.copy(o.p).addScaledVector(t4.copy(o.p).normalize(), h * o.s / 1000)); if (d2 < .5 * o.s && j2 < k) { k = j2; best = { rock: o }; } } }      // and the trunk
    for (const f of mpx.foot(own ? null : id)) { const u = f.p.clone().normalize(); for (const h of [.35, .85, 1.35, 1.7]) { const [d, j] = segDist(p, q, t3.copy(f.p).addScaledVector(u, h / 1000).clone()); if (d < (h > 1.5 ? .24 : .40) && j < k) { k = j; best = { foot: f, head: h > 1.5 }; } } }
    if (!own) { const u = t4.copy(S.man.pos).normalize().clone(); if (S.mode === 'WALK') for (const h of [.35, .85, 1.35]) { const [d, j] = segDist(p, q, t3.copy(S.man.pos).addScaledVector(u, h / 1000).clone()); if (d < .4 && j < k) { k = j; best = { me: 1 }; } } }
    for (const h of mpx.hulls()) { if ((own && h.me && S.mode !== 'WALK') || (!own && h.id === id)) continue; for (const [x, r] of [[0, 1.9], [-3.8, 1], [3.8, 1], [-7.6, 3.4], [7.6, 3.4]]) { const [d, j] = segDist(p, q, t3.copy(h.p).addScaledVector(h.r, x / 1000).clone()); if (d < r && j < k) { k = j; best = { ship: h }; } } }
    for (const o of mpx.drones()) { const [d, j] = segDist(p, q, o.p); if (d < (o.r || 1.05) && j < k) { k = j; best = { drone: o }; } } const w = mpx.wallRay?.(p, q); if (w && w.k < k) { k = w.k; best = { wall: w.q }; } const ru = RU.ray(p, q); if (ru < k) { k = ru; best = { ground: 1 }; } return [best, k];
  }
  solid(p) { return !small(S.F.b) && (S.F.rot && !S.sea ? DG.rock(p) : p.length() < groundAt(p)) || !!mpx.inside?.(p); }
  ground(p, q, k, step) { const L = p.distanceTo(q) * 1000, c = new V(); let end = Math.min(L, L * k), a = 0, s = step; const w = mpx.site?.(p, q, end / L), f = w ? w.f : -1; if (w?.all) return f; if (f >= 0) end = f * L; while (a < end) { const b = Math.min(end, a + s); if (this.solid(c.lerpVectors(p, q, b / L))) { let lo = a, hi = b; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (this.solid(c.lerpVectors(p, q, m / L))) hi = m; else lo = m; } return lo / L; } a = b; s = Math.min(8, s * 1.14); } return f; }
  ray(p, d, o, dmg, tracer) {
    const q = p.clone().addScaledVector(d, o.far || .28); let [b, k] = this.near(p, q, o.own, o.id); const g = this.ground(p, q, k, .8); if (g >= 0) { b = { ground: 1 }; k = g; } const h = new V().lerpVectors(p, q, Math.min(1, k)); if (tracer) { const t = this.tr[this.ti = (this.ti + 1) % this.tr.length], f = o.from || p; t.p.copy(f); t.d.copy(h).sub(f); t.l = t.d.length() * 1000; t.d.normalize(); t.t = 1; t.x = 0; t.F = S.F.b; t.v = o.v || 0; t.laser = !!o.laser; t.vel = o.vel || null; t.ride = o.own && o.laser && S.mode === 'FLY'; t.m.material = o.laser ? this.lm : this.tm; }
    if (!b) return null; b.p = h; this.impact(b, d, dmg, o.own); if (o.v && b.ground) for (let i = 0; i < 2; i++) this.S.fume(b.p, .9, .55, 3); return b;
  }
  impact(b, d, dmg, own) {
    const up = t4.copy(b.p).normalize().clone(), v = this.vol(b.p); b.p.addScaledVector(d, -.00006); this.S.puff(b.p, up); if (b.foot) bleed(b.p, RED, d, 1.2); if (b.drone?.head) snd.play('h_splat', .3 * v + .03, 1.5 + R() * .5); else if (b.ship || b.drone) snd.play('clang', .3 * v + .02, 1.5 + R() * .4); else if (!b.foot && !b.me && R() < .5 && S.time - (this.rt || 0) > .09) { this.rt = S.time; snd.play(`bd_ricoche${1 + Math.floor(R() * 7)}`, .3 * v); } if (b.rock) this.rock(b.rock, dmg, up, own); if (b.wall && own) mpx.struck(b.wall, b.p, d, dmg); if (b.ground && own) DG.chip(b.p, d, dmg); if (b.ground && !mpx.inside?.(t1.copy(b.p).addScaledVector(d, .0003)) && !DG.near(b.p, .0002)) marks.spot(b.p, S.F.b, groundAt);
  }
  rock(o, dmg, up, own) { if (o.hp <= 0) return; o.hp -= dmg; if (o.hp > 0) return; const v = this.vol(o.c); if (o.street) return SR.broke(o, own); near.crush(o); if (o.tree) return this.timber(o, v); snd.play('crumble', Math.min(.8, .3 + o.r * .5) * Math.max(.25, v), 1.25 - Math.min(.5, o.r * .25)); const c = o.col || near.al || [.4, .38, .35]; for (let i = 0; i < 14 + o.r * 22; i++) emit(t1.copy(o.c).addScaledVector(t3.set(R() - .5, R() - .5, R() - .5), o.r * .0012), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.009).addScaledVector(up, .002 + R() * .005), .12 + R() * (.4 + o.r * .7), .6 + R(), c.map(x => Math.min(1, x * (1.4 + R())))); if (own) S.crushed = (S.crushed || 0) + 1; }
  timber(o, v) {                                             // trees do not fall over here, they go off
    const up = o.p.clone().normalize(), mid = o.p.clone().addScaledVector(up, 2.2 * o.s / 1000), far = mid.distanceTo(S.man.pos) * 1000;
    this.S.boom(mid, up, 1.6 * o.s); this.S.boom(o.p.clone().addScaledVector(up, .8 * o.s / 1000), up, .9 * o.s); DB.timber(o.p, o.s); snd.play('crumble', Math.min(.9, .5 + o.s * .3) * Math.max(.25, v), .75); snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .45 * v + .03, 1.2); snd.play('boom_deep2', .5 * v + .03, 1.15);
    for (let i = 0; i < 10; i++) emit(t1.copy(mid).addScaledVector(t3.set(R() - .5, R() - .5, R() - .5), o.s * .0022), t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.005).addScaledVector(up, .001), .8 + R() * 1.4, 1 + R() * 1.6, i < 5 ? [.12, .11, .1] : [.1, .22, .06]);
    S.shake = Math.max(S.shake, 1.8 / (1 + far / 10));
  }
  boom(b, p, direct) {                                       // rockets and the BFG ball
    const B = BOOM[b.k], up = t4.copy(p).normalize().clone(), v = this.vol(p), far = p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) * 1000, q = p.clone().addScaledVector(up, .0003), big = b.k === 12; if (big) this.S.green(q, up); else this.S.boom(q, up, B.z);
    if (big) { snd.play('bd_bfgexplo', .8 * v + .05); snd.play('bd_bfgexpl2', .7 * v + .04); } else snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .75 * v + .03); if (far > 40) snd.play('bd_distantexp', .35 / (1 + far / 400)); S.shake = Math.max(S.shake, (big ? 3 : 1.6) / (1 + far / 9)); for (const o of [...near.hits]) if (o.c.distanceTo(p) * 1000 < B.r * .64 + o.r) this.rock(o, 60, up, b.own);
    for (let i = 0; i < (this.low ? 5 : 12); i++) { const m = t1.copy(p).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), .0016); if (!mpx.inside?.(m) && !DG.near(m, .0002)) marks.spot(m, S.F.b, groundAt); } if (!b.own) return; const cave = S.under > 0; mpx.blast?.(p, B.r, big ? 90 : 34);
    const hit = (o, is, d, dir) => { if (is || d < B.r) this.credit(o, b.k, is ? 2 : +(1 - d / B.r).toFixed(2), dir); };
    for (const h of mpx.hulls()) if (h.id && !h.me) hit({ ship: h }, direct?.ship === h, Math.max(0, h.p.distanceTo(p) * 1000 - 5)); for (const o of mpx.drones()) hit({ drone: o }, direct?.drone === o, Math.max(0, o.p.distanceTo(p) * 1000 - 1));
    for (const f of mpx.foot(null)) { const is = direct?.foot?.id === f.id; hit({ foot: f }, is, Math.max(0, t3.copy(f.p).addScaledVector(t1.copy(f.p).normalize(), .0009).distanceTo(p) * 1000 - .4), is ? b.d : Q1.shove(p, f.p, 1, new V())); } if (big) this.rays(b);
    const m = S.man; if (S.mode === 'WALK' && !S.hop) { const e = Q1.blast(p, m.pos, B.me, true); if (e.p > 0) { const dig = cave || !m.air; if (!dig) Q1.push(m, e.push, S.F.b.g || 1); if (!cave) mpx.self(b.k, e.p * .5); } }          /* jump first for the big push. Standing still you are digging, and want to stay where you are */          // rocket jumping. Down a hole your own rockets do not hurt, or nobody would ever dig deep
    DG.blast(p, b.d.clone().normalize(), b.k);
  }
  rays(b) {                                                  // the BFG's second punch: 50 rays from the shooter, a quarter circle wide, the way the ball was going
    const out = S.mode === 'WALK' || S.mode === 'EVA', eye = (out ? S.man.pos : S.pos).clone(); eye.addScaledVector(t1.copy(eye).normalize(), .0014); const d0 = b.d.clone().normalize(), see = (o, p, r) => { const v = p.clone().sub(eye), l = v.length() * 1000; if (l > REACH || l < .1 || v.normalize().dot(d0) < .707 || this.ground(eye, p, .97, .8) >= 0) return; this.S.add({ f: ['BFGBA', 'BFGBB', 'BFGBC', 'BFGBD', 'BFGBE', 'BFGBF', 'BFGBG'], t: 2, p, s: .6, a: .75, m: 2 }); this.credit(o, 13, clamp(Math.round(RAYS / 90 * 2 * Math.atan(r / l) / RAD), 1, RAYS), v); };
    for (const f of mpx.foot(null)) see({ foot: f }, f.p.clone().addScaledVector(t1.copy(f.p).normalize(), .0011), .4); for (const h of mpx.hulls()) if (h.id && !h.me) see({ ship: h }, h.p.clone(), 3); for (const o of mpx.drones()) see({ drone: o }, o.p.clone(), 1);
  }
  fly(b, dt) {
    const c = K[b.k]; b.t += dt; if (b.F !== S.F.b || b.t > (b.life || c.life)) return false; const up = t4.copy(b.p).normalize().clone(); if ((b.lock || b.seek) && b.t > .08) { const goal = b.seek ? b.seek() : mpx.hulls().find(x => x.id === b.lock)?.p; if (goal) { const v = Math.min(165, b.d.length() + 130 * dt); b.d.normalize().lerp(t2.copy(goal).sub(b.p).normalize(), Math.min(1, dt * (b.seek ? 7 : 3.4))).normalize().multiplyScalar(v); } else { b.lock = 0; b.seek = null; } } if (b.fast === undefined) b.fast = S.under > 60 && BOOM[b.k] ? Math.max(1, DG.room(b.p, t2.copy(b.d).normalize()) / .1) : 1; const q = b.p.clone().addScaledVector(b.d, dt / 1000 * b.fast); let [h, k] = this.near(b.p, q, b.own, b.id);          /* in a cavern as wide as a city a rocket would take an hour */ const g = this.ground(b.p, q, k, .5); if (g >= 0) { h = { ground: 1 }; k = g; }
    if (h) { const p = new V().lerpVectors(b.p, q, Math.min(1, k)).addScaledVector(b.d, -.00008 / c.v); if (BOOM[b.k]) this.boom(b, p, h); else if (b.k === 10) { const d = b.d.clone().normalize(); h.p = p.clone(); if (!b.flame) this.impact(h, d, 1, b.own); else { if (h.rock && R() < .2) this.rock(h.rock, 1, up, b.own); if (h.ground || h.wall) this.S.flame(p, .5); if (h.wall && b.own) mpx.struck(h.wall, p, d, .5); } if (b.own) { if (h.drone?.local) mpx.dhit(h.drone, b.flame ? 23 : 10, b.pow || 1); else for (let i = 0; i < Math.min(2, b.pow || 1); i++) this.credit(h, 10, 1, d); } } else { const v = this.vol(p); this.S.zap(p, up); snd.play('impact', .35 * v + .02, 1.25 + R() * .2); if (h.rock) this.rock(h.rock, 2, up, b.own); if (h.wall && b.own) mpx.struck(h.wall, p, b.d.clone().normalize(), 4); if (b.own) this.credit(h, b.k, 1, b.d.clone().normalize()); if (h.ground && !mpx.inside?.(p) && !DG.near(p, .0002)) marks.spot(p, S.F.b, groundAt); } return false; }
    b.p.copy(q); b.n += dt / TIC; const e = Math.max(0, 1 - b.t / .22), at = t1.copy(b.p).addScaledVector(b.off, e).clone(), s = this.toCam(at, new V()), dist = s.length(), a = clamp((dist - .5) / 1.2, 0, 1);
    if (b.k === 3 || b.k === 5) { this.S.put('LENBA', s, .15, .45 * a, 2); this.S.put('SPKBA', s, .125, .8 * a, 2, b.r + b.t * 20); this.S.put('FIR5C', s, .16, .45 * a, 2, b.r - b.t * 30); return true; }
    if (b.flame) { const age = b.t / b.life; this.S.put(FIRE[Math.min(4, Math.floor(age * 5))], s, .1 + age * .6, (.6 - age * .35) * a, 2, b.r + age * 2); return true; }
    if (b.k === 10) { const w = toW(t2.copy(b.d), t3).normalize(); this.S.put('LENYA', s, .1, .5 * a, 2); for (let i = 0; i < (this.low ? 4 : 8); i++) this.S.put('SPKOB', t1.copy(s).addScaledVector(w, -i * .16), .09 - i * .006, (1 - i * .11) * a, 2); return true; }
    if (b.k === 12) { this.S.put('LENGB', s, .5, .35 * a, 2); this.S.put(Math.floor(b.t / TIC) % 2 ? 'BFS1B' : 'BFS1A', s, .7, 1, 1); if (b.n > 1) { b.n %= 1; for (let i = 0; i < 2; i++) this.S.add({ f: ['SPKGA'], life: 22, p: t1.copy(at).addScaledVector(t2.set(R() - .5, R() - .5, R() - .5), .0008), v: t3.set(R() - .5, R() - .5, R() - .5).multiplyScalar(3).clone(), s: .05, k: .045, m: 2 }); } return true; }
    if (b.n > 1) { b.n %= 1; if (b.k === 2) this.S.trail(at); else this.S.wisp(at); } const vd = toW(t2.copy(b.d), t3).normalize().applyQuaternion(t5.copy(cam.quaternion).invert()), side = Math.hypot(vd.x, vd.y), away = -vd.z, ang = Math.atan2(vd.y, vd.x), r = vd.x > 0 ? ang : ang - Math.PI, sx = vd.x > 0 ? -1 : 1;
    const z = b.k === 2 ? 1 : .6; this.S.put(b.k === 2 ? 'LEYSO' : 'LENYA', t1.copy(s).addScaledVector(toW(t2.copy(b.d), t3).normalize(), -.5 * z), b.k === 2 ? .6 : .14, .8 * a, 2); const f = away > .92 ? 'MISLA5' : away > .38 ? 'MISLA4A6' : away > -.38 ? 'MISLA3A7' : away > -.92 ? 'MISLA2A8' : 'MISLA1'; this.S.put(f, s, .5 * z, a, 1, side > .3 ? r : 0, side > .3 ? sx : 1); return true;
  }
  toCam(p, o) { return toW(t2.copy(p).sub(camF), o).multiplyScalar(1000); }
  // ---- Duke's Mighty Boot
  stomp() { if (!((S.mode === 'WALK' && !S.hop) || S.stand) || S.dead || S.time - this.kickAt < .65) return; this.kickAt = S.time; this.kicked = 0; pilot.chop(); snd.play('bd_kickswing', .5); }
  strike() {                                                 // two and a half metres in front of your face
    const d = new V(0, 0, -1).applyQuaternion(cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); const eye = S.view === 1 ? camF.clone() : S.man.pos.clone().addScaledVector(t1.copy(S.man.pos).normalize(), .0012), q = eye.clone().addScaledVector(d, .0025); mpx.fire(eye, d, 14, 0);
    const [b, k] = this.near(eye, q, true); if (!b) return; if (b.wall) mpx.struck(b.wall, eye.clone().lerp(q, k), d, 7); const p = eye.clone().lerp(q, Math.min(1, k)), up = p.clone().normalize(); snd.play('bd_kickhit', .7); this.S.puff(p, up); S.shake = Math.max(S.shake, .7); if (b.rock) this.rock(b.rock, 40, up, true); else this.credit(b, 14, 1, d);
  }
  boots() {
    const t = S.time - this.kickAt, on = t < .63, c = this.boot; if (on && !this.kicked && t > .17) { this.kicked = 1; this.strike(); }
    const f = on && S.view === 1 && cv.r_drawviewmodel && this.bsheet ? 'KICK' + 'JLMNOOONMLJ'[Math.floor(t / .0572)] : ''; if (f === this.bf) return; this.bf = f; if (!f) { c.style.display = 'none'; return; }
    const r = KICK[f], W0 = innerWidth, H0 = innerHeight, kx = Math.min(H0 / 240, W0 / 235), ky = kx * 1.2; this.bx.clearRect(0, 0, 560, 230); this.bx.drawImage(this.bsheet, r[0], r[1], r[2], r[3], r[4] + 120, r[5] + 30, r[2], r[3]); c.style.display = 'block'; c.style.width = 560 * kx + 'px'; c.style.height = 230 * ky + 'px'; c.style.transform = `translate(${(W0 / 2 - 280 * kx).toFixed(1)}px,${(H0 - 230 * ky).toFixed(1)}px)`;
  }
  // ---- every frame
  update(dt) {
    this.ship(dt); const m = S.man, walk = (S.mode === 'WALK' && m.armed && !S.hop) || !!S.stand; this.on = walk && S.gun && !S.building; if (I.lmb || I.hold.fire) { if (!this.pf) this.at.fire = S.time; this.pf = 1; } else this.pf = 0; if (this.alt()) { if (!this.pa) this.at.alt = S.time; this.pa = 1; } else this.pa = 0; if (!this.on) this.at.fire = this.at.alt = -9; if (!walk && (this.shown || this.zoomed)) { this.gen = this.run(); this.wait = 0; this.shown = 0; this.zoomed = 0; this.z = 1; this.quiet(); this.fr = no(1); }
    this.kick *= Math.exp(-dt * 11); this.zs += (this.z - this.zs) * Math.min(1, dt * 22); this.acc = Math.min(6, this.acc + dt / TIC); while (this.acc >= 1) { this.acc--; this.tic(); } pilot.gun.userData.set(this.w); this.boots(); this.track(dt); this.lens(); this.view(dt); this.hud(); this.bolts(dt); if (this.hum) for (const [id, o] of this.hum) if (S.time > o.end) { try { o.s?.stop(); } catch { } this.hum.delete(id); }
    this.B = this.B.filter(b => this.fly(b, dt)); for (const t of this.tr) if (t.t) { if (t.ride) t.p.addScaledVector(S.vel, dt); else if (t.vel) t.p.addScaledVector(t.vel, dt / 1000); /* a shot keeps the speed of the ship it left, or a fast ship would overtake it */ t.x += (t.v || 153) * dt; const L = Math.min(t.laser ? 48 : t.v ? 12 : 3.2, t.x + .2), wd = t.laser ? 11 : t.v ? 3.5 : 1; if (t.F !== S.F.b || t.x >= t.l) { t.t = 0; t.m.visible = false; continue; } t.m.visible = t.x > .6; this.toCam(t1.copy(t.p).addScaledVector(t.d, t.x / 1000), t.m.position); t.m.quaternion.setFromUnitVectors(Z, toW(t.d, t3).normalize()); t.m.scale.set(wd, wd, L); }
    if (this.n[5] < 100) { this.cell += dt * 5; if (this.cell >= 1) { this.cell--; this.n[5]++; } } const cx = { F: S.F.b, g: S.F.b.g || 1, light: .1 + .9 * world.lit * (.25 + .75 * (world.day ?? 1)), ear: m.pos, ground: groundAt, toCam: (p, o) => this.toCam(p, o) }; this.S.update(dt, cx); cx.light = Math.max(.4, cx.light); this.BL.update(dt, cx);          /* blood stays readable at night */
  }
  view(dt) {                                                 // Doom's 320 x 200 screen, laid over ours: the weapon stands on the bottom edge
    const c = this.cv, f = this.fr, on = S.view === 1 && (S.mode === 'WALK' || S.stand) && f?.[0] && cv.r_drawviewmodel, W0 = innerWidth, H0 = innerHeight; document.body.classList.toggle('armed', !!this.on); if (!on || !this.img.complete || !this.img3.complete) { if (this.vis) { c.style.display = 'none'; this.vis = 0; this.key = ''; } return; } const r = G[f[0]]; if (!r) return;
    const kx = f[0] === 'SNIPA' ? H0 / 240 : Math.min(H0 / 240, W0 / 235), ky = kx * 1.2, m = S.man, a = f[5] && !this.zoomed && !m.air ? Math.min(14, m.mv * 1.7) : 0; this.bob += (a - this.bob) * Math.min(1, dt * 9); const ph = S.time * 35 / 64 * 6.283, bx = Math.cos(ph) * this.bob * cv.cl_bob * 50, by = Math.abs(Math.sin(ph)) * this.bob * cv.cl_bob * 50, l = f[2] ? 1 : Math.round((.85 + .15 * Math.min(1, world.lit * (.2 + .8 * (world.day ?? 1)))) * 20) / 20;
    if (this.key !== f[0] || this.l !== l) { const x = this.cx; this.key = f[0]; this.l = l; x.clearRect(0, 0, 560, 230); if (f[0] === 'SNIPA') { x.fillStyle = '#000'; x.fillRect(0, 0, 560, 230); x.clearRect(r[4] + 120, Math.max(0, r[5] + 30), r[2], r[3]); } x.drawImage(r[6] === 2 ? this.sheet3 || this.img3 : r[6] ? this.sheet2 || this.img2 : this.sheet || this.img, r[0], r[1], r[2], r[3], r[4] + 120, r[5] + 30, r[2], r[3]); if (f[0] !== 'SNIPA') finish(x, l); }
    if (!this.vis) { c.style.display = 'block'; this.vis = 1; } const sz = kx.toFixed(3); if (this.sz !== sz) { this.sz = sz; c.style.width = 560 * kx + 'px'; c.style.height = 230 * ky + 'px'; } c.style.transform = `translate(${(W0 / 2 - 280 * kx + (bx + f[3]) * kx).toFixed(1)}px,${(H0 - 230 * ky + (by + f[4]) * ky).toFixed(1)}px)`;
  }
  hud() { const k = `${this.on ? 1 : 0}${this.want}${this.n[this.want]}`; if (k === this.hk) return; this.hk = k; const e = document.querySelector('#ammo'); if (!e) return; e.querySelector('b').textContent = this.n[this.want] === Infinity ? '\u221e' : this.n[this.want]; e.querySelector('i').textContent = NAMES[this.want]; e.querySelectorAll('u').forEach((u, i) => u.classList.toggle('on', i === this.want)); }
}
// How bright the gun is, and the thin light edge that keeps it apart from a dark street. Both are painted into the small picture: as a CSS filter on the big one they were worked out again for every screen pixel of every frame, 24 ms each
const RIM = [[-1, 0], [1, 0], [0, -1], [0, 1]], rim = document.createElement('canvas'); rim.width = 560; rim.height = 230; const rx = rim.getContext('2d', { willReadFrequently: true });
function finish(x, l) {
  rx.globalCompositeOperation = 'source-over'; rx.clearRect(0, 0, 560, 230); rx.drawImage(x.canvas, 0, 0); rx.globalCompositeOperation = 'source-in'; rx.fillStyle = 'rgb(175,205,255)'; rx.fillRect(0, 0, 560, 230);
  if (l < 1) { x.globalCompositeOperation = 'source-atop'; x.fillStyle = `rgba(0,0,0,${(1 - l).toFixed(2)})`; x.fillRect(0, 0, 560, 230); }
  x.globalCompositeOperation = 'destination-over'; x.globalAlpha = .16; for (const [a, b] of RIM) x.drawImage(rim, a, b); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
}
const t5 = new QU(), t5v = new V();
export const SOUNDS = 'sgfire stgnpump shell_in dryfire hmgfire ripprpew sniper snipload snipin snipout lgloop lgend gauntloop gauntend gaunthit rifle minifire minispin flamer clipin bfgready bfgcharg bfgfire bfgexplo bfgexpl2 dsrfire dsrlaun rlandraw reload plsm9 plsdraw plready plscharg plsfull plsaltfr bepbep farsht farhmg explode1 explode2 distantexp dscasin1 dscasin2 dscasin3 ricoche1 ricoche2 ricoche3 ricoche4 ricoche5 ricoche6 ricoche7'.split(' ').map(n => 'bd_' + n);
