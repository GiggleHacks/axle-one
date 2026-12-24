// creatures.js v1.0 - what lives out there. Harmless animals that graze, small things that creep up in the dark with red eyes, and now and then something in the sky.
// They are local to each player: nobody else online sees yours.
import * as THREE from 'three';
import * as M from './main.js'; import { S, toW, mpx, low } from './main.js'; import { call } from './calls.js'; import * as snd from './audio.js'; import * as GO from './gore.js'; import { bleed } from './blood.js'; import { hash, nights } from './climate.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, R = Math.random, rnd = a => (R() - .5) * 2 * a, pick = L => L[Math.floor(R() * L.length)];
const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qa = new THREE.Quaternion(), idq = new THREE.Quaternion();
const QUIET = /[?&]noaliens/.test(location.search), PARADE = /[?&]creatures\b/.test(location.search);
export const C = { list: [], dark: false, landed: 0, kills: 0 };
let grp, hud, veil, veilV = 0, clock = {}, herd = [], light = () => null, wall = () => null, near = () => ({});
export const hooks = o => { light = o.light || light; wall = o.wall || wall; near = o.near || near; };

// ---------------------------------------------------------------- building blocks. Everything faces -z, stands on y = 0, sizes in metres
const G = { box: new THREE.BoxGeometry(1, 1, 1), ball: new THREE.SphereGeometry(1, 14, 10), cyl: new THREE.CylinderGeometry(1, 1, 1, 8), cone: new THREE.ConeGeometry(1, 1, 8), ring: new THREE.TorusGeometry(1, .22, 6, 18), tube: new THREE.CapsuleGeometry(1, 6, 4, 12) };
const MATS = new Map(), mat = (c, glow = .09) => { const k = c + ':' + glow; let m = MATS.get(k); if (!m) MATS.set(k, m = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: glow, roughness: .82 })); return m; };
const lit = (r, g, b) => { const k = `L${r},${g},${b}`; let m = MATS.get(k); if (!m) MATS.set(k, m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) })); return m; };
let dotTex; const glow = (col, size, a = 1) => { if (!dotTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); } const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, color: col, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; };
const part = (to, geo, m, p, s, r) => { const o = new THREE.Mesh(G[geo], m); o.position.set(...p); o.scale.set(...(typeof s === 'number' ? [s, s, s] : s)); if (r) o.rotation.set(...r); to.add(o); return o; };
const limb = (g, m, x, y, z, len, w, legs, tilt = 0) => { const hip = new THREE.Group(); hip.position.set(x, y, z); hip.rotation.z = tilt; part(hip, 'cyl', m, [0, -len / 2, 0], [w, len, w]); g.add(hip); legs.push(hip); return hip; };
const eyes = (g, x, y, z, r, col = [7, .25, .12]) => { const e = new THREE.Group(); for (const s of [-1, 1]) { part(e, 'ball', lit(...col), [s * x, y, z], r); const h = glow(new THREE.Color(col[0] / 4, col[1] / 4, col[2] / 4), r * 9, .85); h.position.set(s * x, y, z - r); e.add(h); } g.add(e); return e; };
const BLACK = 0x07070b, DARKEYE = () => mat(0x050506, 0);

const MAKE = {
  moolump(g, o) { const w = mat(0xe8e4da), k = mat(0x241c1a); part(g, 'box', w, [0, .95, 0], [.95, .8, 1.7]); for (const [x, y, z, s] of [[.47, 1.05, -.3, .34], [-.47, .85, .35, .42], [.1, 1.36, .3, .36], [-.47, 1.15, -.55, .22]]) part(g, 'ball', k, [x, y, z], [Math.abs(x) > .4 ? .05 : s, Math.abs(x) > .4 ? s * .8 : .05, s]); part(g, 'box', w, [0, 1.25, -1.1], [.55, .55, .6]); part(g, 'box', mat(0xe39a94), [0, 1.12, -1.45], [.5, .28, .16]); for (const s of [-1, 1]) { part(g, 'cone', mat(0xcdbb8a), [s * .3, 1.62, -1.02], [.07, .26, .07], [0, 0, -s * .6]); part(g, 'ball', DARKEYE(), [s * .2, 1.34, -1.42], .055); limb(g, k, s * .32, .6, -.6, .6, .11, o.legs); limb(g, k, s * .32, .6, .6, .6, .11, o.legs); } part(g, 'ball', mat(0xeea7a0), [0, .52, .38], [.24, .18, .24]); part(g, 'cyl', k, [0, .85, .95], [.04, .75, .04], [-.35, 0, 0]); },
  snort(g, o) { const p = mat(0xe79aa0), d = mat(0xc9737c); part(g, 'ball', p, [0, .5, .05], [.38, .36, .55]); part(g, 'ball', p, [0, .62, -.52], .27); part(g, 'cyl', d, [0, .58, -.8], [.12, .12, .12], [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { part(g, 'cone', d, [s * .17, .88, -.5], [.09, .2, .05], [-.3, 0, -s * .35]); part(g, 'ball', DARKEYE(), [s * .11, .72, -.74], .032); part(g, 'ball', mat(0x3a1c20), [s * .045, .58, -.862], .022); limb(g, d, s * .2, .28, -.25, .28, .075, o.legs); limb(g, d, s * .2, .28, .35, .28, .075, o.legs); } part(g, 'ring', d, [0, .6, .62], [.09, .09, .09], [0, Math.PI / 2, 0]); },
  fluff(g, o) { const w = mat(0xdfe3ea, .12), f = mat(0x2b2730); for (const [x, y, z, r] of [[0, .72, 0, .4], [.2, .8, .22, .27], [-.22, .82, .15, .28], [.16, .86, -.24, .27], [-.18, .7, -.22, .29], [0, .93, .05, .28], [0, .68, .38, .27]]) part(g, 'ball', w, [x, y, z], r); part(g, 'ball', f, [0, .86, -.55], [.17, .2, .22]); part(g, 'ball', w, [0, 1.04, -.5], .13); for (const s of [-1, 1]) { part(g, 'ball', f, [s * .22, .93, -.5], [.12, .04, .06], [0, 0, -s * .4]); part(g, 'ball', lit(1, 1, 1), [s * .09, .9, -.73], .028); limb(g, f, s * .2, .45, -.22, .45, .055, o.legs); limb(g, f, s * .2, .45, .25, .45, .055, o.legs); } },
  hopper(g, o) { const f = mat(0xc7a478), w = mat(0xf1e9dc); part(g, 'ball', f, [0, .28, .04], [.19, .2, .26]); part(g, 'ball', f, [0, .48, -.18], .14); part(g, 'ball', w, [0, .3, .3], .08); for (const s of [-1, 1]) { part(g, 'ball', f, [s * .07, .74, -.14], [.035, .2, .06], [-.15, 0, -s * .2]); part(g, 'ball', DARKEYE(), [s * .075, .52, -.3], .028); part(g, 'ball', f, [s * .15, .17, .12], [.09, .14, .18]); limb(g, f, s * .09, .18, -.14, .18, .04, o.legs); } },
  longneck(g, o) { const c = mat(0xd9a94f), d = mat(0x7a4a22); part(g, 'ball', c, [0, 1.95, .1], [.42, .5, .85]); part(g, 'cyl', c, [0, 2.95, -.72], [.14, 1.85, .14], [-.42, 0, 0]); part(g, 'ball', c, [0, 3.9, -1.2], [.2, .2, .34]); for (const [x, y, z] of [[.35, 2.15, 0], [-.36, 1.9, .3], [.28, 1.8, .55], [-.3, 2.2, -.25], [0, 2.43, .2]]) part(g, 'ball', d, [x, y, z], [.14, .12, .18]); for (const s of [-1, 1]) { part(g, 'cyl', d, [s * .08, 4.18, -1.14], [.025, .2, .025]); part(g, 'ball', d, [s * .08, 4.3, -1.14], .05); part(g, 'ball', DARKEYE(), [s * .15, 3.96, -1.34], .045); limb(g, c, s * .28, 1.75, -.45, 1.75, .09, o.legs); limb(g, c, s * .28, 1.75, .6, 1.75, .09, o.legs); } part(g, 'cyl', d, [0, 1.6, 1.0], [.03, .85, .03], [-.4, 0, 0]); },
  waddler(g, o) { const k = mat(0x1c2230), w = mat(0xf0f2f5), y = mat(0xf0952c); part(g, 'ball', k, [0, .46, .03], [.26, .38, .24]); part(g, 'ball', w, [0, .42, -.07], [.2, .3, .18]); part(g, 'ball', k, [0, .9, -.02], .18); part(g, 'cone', y, [0, .87, -.24], [.07, .2, .07], [-Math.PI / 2, 0, 0]); for (const s of [-1, 1]) { part(g, 'ball', k, [s * .27, .5, .02], [.04, .22, .11], [0, 0, s * .25]); part(g, 'ball', w, [s * .07, .95, -.16], .04); part(g, 'ball', DARKEYE(), [s * .07, .95, -.19], .022); const l = limb(g, y, s * .11, .16, 0, .14, .035, o.legs); part(l, 'ball', y, [0, -.15, -.07], [.075, .025, .12]); } },
  glowsnail(g, o) { const b = mat(0x6fd8c0, .35); part(g, 'ball', b, [0, .09, -.08], [.11, .09, .34]); part(g, 'ball', mat(0x2b9c94, .55), [0, .3, .1], [.17, .24, .24]); part(g, 'ring', lit(.6, 2.6, 2.2), [.14, .3, .1], [.13, .13, .13], [0, Math.PI / 2, 0]); part(g, 'ring', lit(.6, 2.6, 2.2), [-.14, .3, .1], [.13, .13, .13], [0, Math.PI / 2, 0]); for (const s of [-1, 1]) { part(g, 'cyl', b, [s * .05, .25, -.36], [.012, .2, .012], [-.3, 0, 0]); part(g, 'ball', lit(1.4, 3, 2.4), [s * .05, .36, -.39], .028); } const h = glow(0x3fe0c8, 1.1, .35); h.position.set(0, .3, .1); g.add(h); },
  stalker(g, o) { const k = mat(BLACK, 0); part(g, 'ball', k, [0, .52, .08], [.2, .22, .42]); part(g, 'ball', k, [0, .66, -.34], [.2, .17, .2]); for (const s of [-1, 1]) { part(g, 'cone', k, [s * .14, .9, -.3], [.055, .26, .04], [.2, 0, -s * .3]); for (const [z, a] of [[-.2, .55], [.3, .45]]) { const l = limb(g, k, s * .15, .55, z, .34, .04, o.legs, s * a); part(l, 'cyl', k, [-s * .06, -.5, 0], [.028, .38, .028], [0, 0, -s * .5]); } } o.eyes = eyes(g, .082, .69, -.52, .028); part(g, 'cyl', k, [0, .62, .62], [.022, .55, .022], [1, 0, 0]); },
  skitter(g, o) { const k = mat(0x0b0809, 0), b = mat(0x1c0d10, .05); part(g, 'ball', b, [0, .34, .22], [.26, .2, .32]); part(g, 'ball', k, [0, .3, -.14], [.17, .12, .2]); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -.26 + i * .14, hip = new THREE.Group(); hip.position.set(s * .1, .3, z); part(hip, 'cyl', k, [s * .2, .12, (i - 1.5) * .06], [.022, .5, .022], [0, 0, -s * 1.0]); part(hip, 'cyl', k, [s * .5, -.04, (i - 1.5) * .13], [.016, .6, .016], [0, 0, s * .42]); g.add(hip); o.legs.push(hip); } o.eyes = eyes(g, .06, .34, -.33, .02); for (const s of [-1, 1]) part(g, 'ball', lit(5, .2, .1), [s * .11, .37, -.27], .012); },
  watcher(g, o) { const k = mat(0x030305, 0); part(g, 'ball', k, [0, 2.0, 0], [.17, .62, .11]); part(g, 'ball', k, [0, 2.86, 0], [.13, .22, .13]); for (const s of [-1, 1]) { part(g, 'cyl', k, [s * .11, .75, 0], [.045, 1.5, .045], [0, 0, s * .04]); part(g, 'cyl', k, [s * .27, 1.72, 0], [.03, 1.6, .03], [0, 0, s * .09]); for (let i = -1; i <= 1; i++) part(g, 'cyl', k, [s * .34 + i * .035, .83, 0], [.008, .3, .008], [0, 0, i * .18]); } o.eyes = eyes(g, .05, 2.9, -.12, .018, [6, 5.6, 4.4]); },
  wisp(g, o) { const s = new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, 1.1, 2.2), transparent: true, opacity: .42, blending: THREE.AdditiveBlending, depthWrite: false }); part(g, 'ball', s, [0, .1, 0], [.34, .28, .34]); part(g, 'ball', lit(2.2, 3.4, 5), [0, .1, 0], .08); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283, hip = new THREE.Group(); hip.position.set(Math.cos(a) * .2, -.05, Math.sin(a) * .2); part(hip, 'cyl', s, [0, -.3, 0], [.018, .62, .018]); g.add(hip); o.legs.push(hip); } const h = glow(0x6fb4ff, 2.2, .45); g.add(h); },
  burrower(g, o) { const c = mat(0x8a5f52), d = mat(0x3b2220); for (let i = 0; i < 8; i++) { const seg = part(g, 'ball', i % 2 ? c : d, [0, .12 + i * .22, 0], .27 - i * .012); o.legs.push(seg); } const top = o.legs[7]; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; part(top, 'cone', mat(0xe8dfc8, .2), [Math.cos(a) * .55, .9, Math.sin(a) * .55], [.17, .8, .17], [Math.sin(a) * .4, 0, -Math.cos(a) * .4]); } part(top, 'ball', lit(1.8, .15, .1), [0, .75, 0], .5); },
  grey(g, o) { const s = mat(0x8e9a95, .12), k = DARKEYE(); part(g, 'ball', s, [0, .72, 0], [.15, .28, .1]); const head = new THREE.Group(); head.position.set(0, 1.22, 0); part(head, 'ball', s, [0, 0, 0], [.24, .27, .23]); part(head, 'ball', s, [0, -.16, -.05], [.11, .13, .13]); for (const x of [-1, 1]) { part(head, 'ball', k, [x * .1, -.02, -.2], [.085, .055, .05], [0, 0, x * .55]); part(head, 'ball', lit(2, 2, 2.4), [x * .08, .0, -.252], .009); part(g, 'cyl', s, [x * .2, .66, 0], [.028, .62, .028], [0, 0, x * .22]); limb(g, s, x * .08, .52, 0, .52, .038, o.legs); } g.add(head); o.head = head; },
  saucer(g, o) { const h = mat(0x8d97a6, .14); part(g, 'ball', h, [0, 0, 0], [4.2, .7, 4.2]); part(g, 'ball', mat(0x39465a, .2), [0, -.35, 0], [2.3, .5, 2.3]); part(g, 'ball', lit(.5, 2.2, 1.9), [0, .6, 0], [1.5, 1.0, 1.5]); o.lamps = new THREE.Group(); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, c = i % 2 ? [3.5, .6, .4] : [3.2, 2.8, .7]; part(o.lamps, 'ball', lit(...c), [Math.cos(a) * 3.7, -.05, Math.sin(a) * 3.7], .22); const l = glow(new THREE.Color(...c).multiplyScalar(.3), 1.6, .7); l.position.set(Math.cos(a) * 3.8, -.05, Math.sin(a) * 3.8); o.lamps.add(l); } g.add(o.lamps); const beam = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(.45, 1.3, .9), transparent: true, opacity: .09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.visible = false; g.add(beam); o.beam = beam; },
  cigar(g, o) { part(g, 'tube', mat(0x6f7786, .1), [0, 0, 0], [1.6, 2.6, 1.6], [Math.PI / 2, 0, 0]); o.lamps = new THREE.Group(); for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) part(o.lamps, 'ball', lit(3, 2.7, 1.6), [s * 1.58, 0, i * 1.5], .2); const a = glow(0xff3020, 5, .9); a.position.z = 10.6; const b = glow(0x40a0ff, 5, .9); b.position.z = -10.6; o.lamps.add(a, b); g.add(o.lamps); },
  orbs(g, o) { for (let i = 0; i < 3; i++) { const b = new THREE.Group(); part(b, 'ball', lit(4, 3.2, 1.8), [0, 0, 0], .3); b.add(glow(0xffb060, 4.5, .75)); g.add(b); o.legs.push(b); } },
};
// r: how big a target, mid: where its middle is above its feet, speed in m/s, say: its call, every: seconds between calls, col: what flies off it
export const KINDS = {
  moolump: { blood: [.62, .03, .04], name: 'Moo-lump', tame: 1, hp: 8, r: 1.0, mid: .95, speed: .8, say: 'moo', every: [9, 24], col: [.8, .76, .7] },
  snort: { blood: [.62, .03, .04], name: 'Snort', tame: 1, hp: 5, r: .6, mid: .5, speed: 1, say: 'oink', every: [6, 18], col: [.85, .5, .52] },
  fluff: { blood: [.62, .03, .04], name: 'Fluff', tame: 1, hp: 5, r: .65, mid: .72, speed: .7, say: 'baa', every: [8, 22], col: [.85, .87, .9] },
  hopper: { blood: [.62, .03, .04], name: 'Hopper', tame: 1, hp: 2, r: .35, mid: .3, speed: 2.4, say: 'squeak', every: [7, 20], col: [.75, .62, .45] },
  longneck: { blood: [.62, .03, .04], name: 'Longneck', tame: 1, hp: 14, r: 1.2, mid: 2.1, speed: .7, say: 'hum', every: [14, 34], col: [.8, .62, .3] },
  waddler: { blood: [.62, .03, .04], name: 'Waddler', tame: 1, hp: 3, r: .45, mid: .5, speed: .65, say: 'peep', every: [5, 16], col: [.2, .24, .3] },
  glowsnail: { blood: [.2, 1, .85], pop: 1, name: 'Glow snail', tame: 1, hp: 2, r: .35, mid: .2, speed: .12, say: 'squeak', every: [30, 60], col: [.3, .9, .8] },
  stalker: { blood: [.3, .75, .08], name: 'Stalker', foe: 1, hp: 9, r: .55, mid: .6, speed: 2.3, say: 'growl', every: [6, 15], col: [.25, .02, .02], bite: 8 },
  skitter: { blood: [.45, .8, .1], name: 'Skitter', foe: 1, hp: 5, r: .55, mid: .3, speed: 6, say: 'chitter', every: [3, 9], col: [.15, .3, .06], bite: 5 },
  watcher: { name: 'Watcher', hp: 14, r: .6, mid: 1.8, speed: 0, say: 'wail', every: [16, 30], col: [.03, .03, .04] },
  wisp: { blood: [.4, .75, 1], pop: 1, name: 'Wisp', hp: 3, r: .5, mid: 2.3, speed: .8, say: 'hoot', every: [10, 22], col: [.4, .7, 1] },
  burrower: { blood: [.55, .1, .3], pop: 1, name: 'Burrower', hp: 12, r: .6, mid: 1.0, speed: 0, say: 'clicks', every: [3, 7], col: [.45, .3, .24] },
  grey: { blood: [.25, .85, .5], name: 'Visitor', hp: 8, r: .5, mid: .9, speed: 1.1, say: 'clicks', every: [7, 14], col: [.5, .6, .55] },
  saucer: { name: 'Saucer', ufo: 1, hp: 70, r: 4, mid: 0, speed: 38, say: 'saucer', every: [1.4, 1.5], col: [.6, .65, .72] },
  cigar: { name: 'Long ship', ufo: 1, hp: 110, r: 6, mid: 0, speed: 24, say: 'wail', every: [6, 9], col: [.5, .55, .62] },
  orbs: { name: 'Lights', ufo: 1, hp: 4, r: 1.6, mid: 0, speed: 14, say: 'wail', every: [5, 10], col: [1, .7, .4] },
};
const TAME = Object.keys(KINDS).filter(k => KINDS[k].tame);

// ---------------------------------------------------------------- where and what
const walking = () => S.mode === 'WALK' && !S.dead, grounded = () => walking() || S.mode === 'LANDED';
const world_ok = () => S.F.b && S.F.rot && S.nav === S.F.b && !!S.F.b.d && !S.F.b.d.gas && S.F.b.type !== 'star' && S.F.b.type !== 'bh' && S.F.b.R > 200;
const ear = () => walking() || S.mode === 'EVA' ? S.man.pos : S.pos;
const gaze = o => { o.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) o.applyQuaternion(S.F.b.qInv); return o.normalize(); };
const flat = (v, up) => { v.addScaledVector(up, -v.dot(up)); return v.lengthSq() > 1e-12 ? v.normalize() : v.set(1, 0, 0).addScaledVector(up, -up.x).normalize(); };
function spot(dist, angle) {                                   // on the ground, so far off and in that direction from where you look (0 ahead, PI behind)
  const e = ear(), u = e.clone().normalize(), f = flat(gaze(new V()), u), r = new V().crossVectors(f, u); const p = e.clone().addScaledVector(f, Math.cos(angle) * dist / 1000).addScaledVector(r, Math.sin(angle) * dist / 1000); return p.setLength(M.groundAt(p));
}
const behind = () => Math.PI + rnd(1.9);                       // somewhere you are not looking
function hear(name, p, loud = 1, reach = 30, pitch = 1) { const e = ear(), d = p.distanceTo(e) * 1000, u = e.clone().normalize(), f = flat(gaze(new V()), u), r = new V().crossVectors(f, u), to = t4.copy(p).sub(e).normalize(); call(name, loud / (1 + d / reach), to.dot(r) * .9, d, pitch * (1 + rnd(.06))); }
const seen = c => { const to = t4.copy(c.p).sub(M.camF), l = to.length(); return l < .06 && to.normalize().dot(gaze(t3)) > .86; };       // in front of your eyes, close enough to make out

export function spawn(kind, dist, angle, o = {}) {
  if (!grp) return null;
  const K = KINDS[kind];
  if (!K.ufo && S.under > 4 && !o.foot) return null; // Ground creatures never pop out of closed underground rock walls
  const foot = o.foot || spot(dist, angle ?? rnd(3.14));
  if (!K.ufo && S.under > 4 && mpx?.inside?.(foot)) return null;
  const g = new THREE.Group(), c = { critter: 1, local: 1, kind, K, tame: !!K.tame, ufo: !!K.ufo, g: grp, legs: [], hp: K.hp, r: K.r, dead: 0, t: 0, state: 'idle', st: 0, ph: R() * 6.28, sayT: 1 + R() * K.every[0], bite: 0, move: 0, size: K.tame ? .85 + R() * .35 : .9 + R() * .25, ...o };
  MAKE[kind](g, c); c.m = g; c.size = c.ufo ? 1 : c.size; g.scale.setScalar(c.size); c.r = K.r * c.size; c.foot = foot; c.h = flat(new V(rnd(1), rnd(1), rnd(1)), c.foot.clone().normalize()); c.alt = o.alt ?? 0; c.p = new V(); put(c); grp.add(g); C.list.push(c); return c;
}
function put(c) { const u = t1.copy(c.foot).normalize(); c.p.copy(c.foot).addScaledVector(u, (c.K.mid * c.size + c.alt) / 1000); }
function remove(c) { c.dead = 1; c.m.removeFromParent(); const i = C.list.indexOf(c); if (i >= 0) C.list.splice(i, 1); }
export function clear() { for (const c of [...C.list]) remove(c); GO.clear(); }
const bits = (p, col, n, sp) => { const u = t1.copy(p).normalize().clone(); for (let i = 0; i < n; i++) M.emit(p, t2.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(sp).addScaledVector(u, sp * R()), .12 + R() * .35, .6 + R() * .9, col); };

export const power = (w, n) => ({ 0: n, 2: 10 * n, 3: 4, 5: 4, 8: 7, 9: 1, 10: n, 12: 40 * n, 13: 5 * n, 14: 6, 15: 22 * n, 16: 2.5, 17: 5, 23: .7, 24: n / 10, 29: 28 * n, 99: 100 })[w] ?? n;
export function damage(c, w, n = 1) {
  if (c.dead) return; const d = power(w, n); if (!(d > 0)) return; c.hp -= d; c.hurtT = .22; const col = c.K.blood || c.K.col, big = w === 2 || w === 12 || w === 13 || w === 8 || w === 15 || w === 99, dir = flat(t3.copy(c.p).sub(ear()), t4.copy(c.p).normalize().clone()).clone(); if (c.ufo) bits(c.p, col, big ? 12 : 6, .0045); else { bits(c.p, col, big ? 5 : 2, .0045); if (!S.sea) bleed(c.p, col, dir, big ? 1.5 : 1); }
  if (!c.ufo) (c.kv ||= new V()).addScaledVector(dir, Math.min(7, 1 + d * .7) / (.4 + c.r));      // a hit shoves it
  if (c.hp > 0) { if (c.tame) { c.state = 'flee'; c.st = 6; if (S.time - (c.cryT || 0) > .35) { c.cryT = S.time; hear(c.K.say, c.p, 1, 30, 1.5); } } else if (c.kind === 'watcher' || c.kind === 'grey') vanish(c); else if (c.kind === 'stalker') { c.angry = 1; c.state = 'idle'; } else if (c.kind === 'burrower') c.state = 'dive'; return; }
  C.kills++;
  if (c.ufo) { bits(c.p, c.K.col, low ? 14 : 34, .009); const u = c.p.clone().normalize(); M.gun.S.boom(c.p, u, c.kind === 'orbs' ? 1 : 4); snd.play('bd_explode1', .7, .7); snd.play('boom_deep1', .6, .9); S.shake = Math.max(S.shake, 1.4); if (c.prey) c.prey.held = 0; GO.burst(c, 1.8); return remove(c); }
  if (c.K.foe) hear('shriek', c.p, .5); const m = c.m; c.m.scale.setScalar(c.size); remove(c); grp.add(m); GO.die(c, big ? 2 + d / c.K.hp : -c.hp / c.K.hp, dir);
}
function vanish(c) { bits(c.p, [.05, .05, .07], 26, .003); hear('wail', c.p, .7, 40, 1.6); remove(c); }
export { hurtMe as bite };
function hurtMe(c, n) {
  if (S.god || !walking() || S.time < (C.nextBite || 0)) return; C.nextBite = S.time + 4.5; S.hp -= n; S.hpT = S.time; S.shake = Math.max(S.shake, 1.3); hear('shriek', c.p, 1, 20); snd.play('h_bite', .6, 1.1); document.body.classList.add('hurt'); setTimeout(() => document.body.classList.remove('hurt'), 180);
  if (S.hp > 0) return; clear(); S.hp = 100; M.respawn(); hud.toast('Something got you', 'You wake up beside the ship.'); clock.foe = S.time + 40;
}

// ---------------------------------------------------------------- how each one behaves. Returns how fast it moved
function think(c, dt) {
  const K = c.K, e = ear(), up = c.foot.clone().normalize(), to = flat(t2.copy(e).sub(c.foot), up).clone(), d = c.foot.distanceTo(e) * 1000; c.t += dt; c.st -= dt; c.bite -= dt;
  const go = (dir, v) => { c.h.lerp(dir, Math.min(1, dt * 5)); flat(c.h, up); c.foot.addScaledVector(c.h, v * dt / 1000); return v; }, face = () => c.h.lerp(to, Math.min(1, dt * 4)), away = to.clone().negate();
  if ((c.sayT -= dt) <= 0) { c.sayT = K.every[0] + R() * (K.every[1] - K.every[0]); if (!(c.kind === 'stalker' && d > 45)) hear(K.say, c.p, K.ufo ? .9 : .65, K.ufo ? 90 : 22); }
  if (c.tame) {
    if (c.held) return 0;
    if (c.state === 'flee') { if (c.st <= 0) c.state = 'idle'; return go(away, K.speed * 3); }
    if (d < 2.5 && walking()) return go(away, K.speed);
    if (c.st <= 0) { c.st = 2 + R() * 7; c.state = R() < .5 ? 'idle' : 'walk'; flat(c.h.set(rnd(1), rnd(1), rnd(1)), up); }
    return c.state === 'walk' ? go(c.h.clone(), K.speed) : 0;
  }
  const lamp = light(c.foot); if (lamp && K.foe && !c.angry) { c.lurk = S.time + 5 + R() * 9; return go(flat(t3.copy(c.foot).sub(lamp), up).clone(), 3.5); }                     // they do not care for your lights
  if (S.time < c.lurk && K.foe && !c.angry && d > 5) { face(); return c.kind === 'stalker' ? go(flat(t3.crossVectors(to, up), up).multiplyScalar(c.ph > 3 ? 1 : -1).clone(), .45) : 0; }          // but they stay at the edge of them, and look
  switch (c.kind) {
    case 'stalker': {
      if (c.state === 'flee') { if (c.st <= 0) c.state = 'idle'; return go(c.side.clone(), 5); }
      const look = walking() && seen(c); c.seenT = look ? (c.seenT || 0) + dt : Math.max(0, (c.seenT || 0) - dt * .5);
      if (c.seenT > 2.4 && d > 5 && !c.angry) { c.seenT = 0; c.state = 'flee'; c.st = 2.5; c.side = flat(away.clone().addScaledVector(t3.crossVectors(to, up), rnd(1.4)), up).clone(); return 0; }
      if (d < 1.5) { if (c.bite <= 0 && walking()) { c.bite = 3; hurtMe(c, K.bite); c.state = 'flee'; c.st = 3; c.side = away.clone(); c.angry = 0; } return 0; }
      if (look && !c.angry) { face(); return 0; }                                                  // it holds still while you watch
      return go(to, c.angry ? 4.5 : d > 30 ? K.speed * 1.4 : d > 9 ? K.speed : 1.1);
    }
    case 'skitter': {
      if (d < 1.3) { if (c.bite <= 0 && walking()) { c.bite = 2.2; hurtMe(c, K.bite); c.scared = S.time + 4; c.st = 0; } return 0; }
      if (c.st <= 0) { c.dash = !c.dash; c.st = c.dash ? .25 + R() * .4 : .4 + R() * 1.3; c.aim = flat((S.time < (c.scared || 0) ? away : to).clone().addScaledVector(t3.crossVectors(to, up), rnd(1.1)), up).clone(); }
      return c.dash ? go(c.aim, K.speed) : 0;
    }
    case 'watcher': { face(); if (d < 22 || c.t > 75) vanish(c); return 0; }
    case 'wisp': { c.alt = Math.sin(S.time * .7 + c.ph) * .5; if (c.t > 90) c.alt += (c.t - 90) * 3; if (c.t > 100) remove(c); return d > 6 ? go(to, K.speed) : go(flat(t3.crossVectors(to, up), up).clone(), .5); }
    case 'burrower': {
      face(); if (c.state === 'idle') { c.state = 'rise'; c.rise = 0; bits(c.foot, [.4, .32, .26], 22, .004); }
      c.rise = clamp(c.rise + dt * (c.state === 'dive' ? -1.1 : .5), 0, 1); c.alt = (c.rise - 1) * 1.9 * c.size; if (c.t > 14 || d < 3) c.state = 'dive'; if (c.state === 'dive' && c.rise <= 0) { bits(c.foot, [.4, .32, .26], 18, .003); remove(c); } return 0;
    }
    case 'grey': {
      face(); if (c.head) c.head.rotation.z = d < 8 ? Math.sin(c.t * 1.3) * .35 : 0;
      if (d > 7) return go(to, K.speed); c.stare = (c.stare || 0) + dt; if (c.stare > 7) vanish(c); return 0;
    }
  }
  return 0;
}
function fly(c, dt) {                                          // the things in the sky
  const e = ear(), up = c.foot.clone().normalize(); c.t += dt; if ((c.sayT -= dt) <= 0) { c.sayT = c.K.every[0] + R() * (c.K.every[1] - c.K.every[0]); hear(c.K.say, c.p, .9, 90, c.kind === 'cigar' ? .35 : c.kind === 'orbs' ? 1.8 : 1); }
  if (c.kind === 'saucer') {
    if (c.state === 'idle') { c.state = 'come'; c.prey = C.list.find(o => o.tame && !o.held && o.foot.distanceTo(e) < .09) || null; c.goal = c.prey ? c.prey.foot.clone() : spot(24, rnd(.5)); }
    if (c.state === 'come') { const to = flat(c.goal.clone().sub(c.foot), up), left = c.goal.distanceTo(c.foot) * 1000; c.h.copy(to); c.foot.addScaledVector(to, Math.min(left, Math.max(4, Math.min(c.K.speed, left * .9)) * dt) / 1000); c.alt += (16 - c.alt) * Math.min(1, dt); if (left < 1.5) { c.state = 'hover'; c.st = 9; } }
    else if (c.state === 'hover') { c.st -= dt; const q = c.prey; if (q && !q.dead) { q.held = 1; q.alt += dt * 1.9; q.h.applyAxisAngle(t3.copy(q.foot).normalize(), dt * 2); put(q); if (q.alt > 14) { remove(q); c.prey = null; c.st = Math.min(c.st, 1.5); hear('shriek', c.p, .35, 60, .6); } } if (c.st <= 0) { c.state = 'leave'; c.v = 3; } }
    else { c.v = c.v * (1 + dt * 2.2); c.alt += c.v * dt; c.foot.addScaledVector(c.h, c.v * dt / 1000); if (c.alt > 600) return remove(c); }
    c.beam.visible = c.state === 'hover'; if (c.beam.visible) { c.beam.scale.set(2.6, c.alt, 2.6); c.beam.position.y = -c.alt / 2; c.beam.material.opacity = .08 + Math.sin(S.time * 14) * .025; } c.lamps.rotation.y += dt * 2.4;
  } else if (c.kind === 'cigar') { c.foot.addScaledVector(c.h, c.K.speed * dt / 1000); if (c.t > 26) c.alt += (c.t - 26) * 18 * dt * 10; if (c.t > 32) return remove(c); }
  else { if (!c.goal || c.t > c.next) { c.next = c.t + .8 + R() * 2; c.goal = spot(30 + R() * 90, rnd(1)); c.gh = 14 + R() * 26; } const to = flat(c.goal.clone().sub(c.foot), up); c.h.lerp(to, Math.min(1, dt * 6)); c.foot.addScaledVector(c.h, Math.min(c.K.speed * 2, c.goal.distanceTo(c.foot) * 2000) * dt / 1000); c.alt += (c.gh - c.alt) * Math.min(1, dt * 2); if (c.t > 22) c.alt += dt * 120; if (c.t > 25) return remove(c); c.legs.forEach((b, i) => { const a = S.time * 3 + i * 2.09; b.position.set(Math.cos(a) * 1.7, Math.sin(S.time * 5 + i) * .4, Math.sin(a) * 1.7); }); }
  c.foot.setLength(M.groundAt(c.foot)); put(c);
}
function pose(c, v, dt) {
  c.move += dt * Math.min(3, v) * 6; const k = Math.min(1, v), L = c.legs;
  if (c.kind === 'skitter') L.forEach((l, i) => { l.rotation.y = Math.sin(c.move * 2 + i * 1.9) * .35 * k; l.rotation.x = Math.cos(c.move * 2 + i * 1.3) * .12 * k; });
  else if (c.kind === 'wisp') L.forEach((l, i) => { l.rotation.x = Math.sin(S.time * 1.6 + i) * .35; l.rotation.z = Math.cos(S.time * 1.3 + i * 2) * .35; });
  else if (c.kind === 'burrower') L.forEach((l, i) => { l.position.x = Math.sin(S.time * 2.3 + i * .6) * .05 * i; l.position.z = Math.cos(S.time * 1.7 + i * .5) * .03 * i; });
  else L.forEach((l, i) => l.rotation.x = Math.sin(c.move + (i % 4 === 0 || i % 4 === 3 ? 0 : Math.PI)) * .55 * k);
  if (c.eyes) { c.blink = (c.blink ?? 2 + R() * 4) - dt; if (c.blink < -.12) c.blink = 1.5 + R() * 5; c.eyes.visible = c.blink > 0; }
}
function draw(c, dt) {
  const u = t1.copy(c.foot).normalize().clone(), f = S.F.rot ? S.F.b.q : idq; let lift = c.alt; if (c.kind === 'hopper' && c.speedNow > .1) lift += Math.abs(Math.sin(c.move * .7)) * .45; if (c.kind === 'waddler') c.m.userData.roll = Math.sin(c.move * 1.2) * .16 * Math.min(1, c.speedNow);
  t2.copy(c.foot).addScaledVector(u, lift / 1000); M.gun.toCam(t2, c.m.position); M.lookQ(c.h, u, c.m.quaternion); c.m.quaternion.premultiply(f); if (c.m.userData.roll) c.m.rotateZ(c.m.userData.roll);
  c.hurtT -= dt; c.m.scale.setScalar(c.size * (c.hurtT > 0 ? 1 + c.hurtT : 1));
}

// ---------------------------------------------------------------- who turns up, and when
const due = (k, lo, hi) => { if (!clock[k]) clock[k] = S.time + lo + R() * (hi - lo); if (S.time < clock[k]) return false; clock[k] = S.time + lo * 1.6 + R() * (hi * 1.6 - lo * 1.6); return true; };
const count = f => C.list.filter(f).length;
function arrive() {                                            // a fresh landing: the quiet, then the noises, then the first of them
  C.landed = S.time; C.at = ear().clone(); clock = { call: S.time + 9, foe: S.time + (C.dark ? 55 + R() * 60 : 90), tame: S.time + 40 }; herd = [...TAME].sort(() => R() - .5).slice(0, 3); const spread = rnd(3.14);
  for (let i = 0, n = low ? 3 : 5; i < n; i++) spawn(i < 3 ? herd[i] : pick(herd), 28 + R() * 45, spread + rnd(1.3));
}
// something bigger is on its way, or has just been: the animals run, whatever crept up on you is gone, and nobody calls
function hushed() {
  const e = ear(); for (const c of [...C.list]) { if (c.ufo || c.held) continue; if (c.tame) { c.state = 'flee'; c.st = 2; if (c.foot.distanceTo(e) > .07) remove(c); } else if (c.foot.distanceTo(e) > .02) remove(c); }
  for (const k in clock) clock[k] = Math.max(clock[k], S.time + 12 + k.length * 37 % 80);          // and not all at once afterwards
}
function director() {
  if (S.hush) return hushed();
  if (!walking()) { C.stepped = 0; clock.call = Math.max(clock.call, S.time + 2.5); }
  else if (!C.stepped) { C.stepped = S.time; clock.foe = S.time + (C.dark ? 55 + R() * 60 : 90); clock.call = S.time + 9; }                // the fear starts when your boots touch the ground
  const age = S.time - (C.stepped || S.time);
  if (S.time > clock.call) { clock.call = S.time + (age < 60 ? 14 + R() * 16 : 40 + R() * 70) / (C.dark ? 1.4 : 1); const p = spot(60 + R() * 90, rnd(3.14)); hear(pick(C.dark ? ['howl', 'howl', 'hoot', 'clicks', 'growl', 'wail'] : ['howl', 'hoot', 'moo', 'baa', 'clicks']), p, 1, 70, .8 + R() * .3); }
  if (S.time > clock.tame) { clock.tame = S.time + 25 + R() * 30; if (count(c => c.tame) < (low ? 3 : 5)) spawn(pick(herd), 60 + R() * 30, behind()); }
  if (!walking()) return;                                      // nothing hunts you while you are in your seat
  // the days are peaceful. In the dark one of them comes now and then, two in the dead of night, three on a bad night. A fire or a lamp in the open calls them; walls around it or a sentry keep them thinking
  if (S.time > clock.foe) { const f = lure(), b = bold(), [lo, hi] = nights(C.dark, C.deep, b, f); clock.foe = S.time + lo + R() * (hi - lo); if (C.dark && count(c => c.K.foe) < (b ? 3 : C.deep ? 2 : 1)) spawn(R() < .8 ? 'stalker' : 'skitter', 46 + R() * 22, behind()); }
  if (C.dark && due('watcher', 160, 420) && !count(c => c.kind === 'watcher')) spawn('watcher', 42 + R() * 18, rnd(1.2));
  if (due('burrower', 240, 600)) spawn('burrower', 9 + R() * 14, rnd(1.2));
  if (C.dark && due('wisp', 110, 300) && count(c => c.kind === 'wisp') < 2) spawn('wisp', 25 + R() * 20, rnd(2));
  if (C.dark && due('grey', 700, 1500)) spawn('grey', 35 + R() * 15, behind());
  if (due('saucer', 600, 1500) && !count(c => c.ufo)) spawn('saucer', 260, rnd(1), { alt: 90 });
  if (due('cigar', 900, 2000) && !count(c => c.ufo)) { const c = spawn('cigar', 320, (R() < .5 ? -1 : 1) * 1.1, { alt: 75 }), u = c.foot.clone().normalize(); c.h.copy(flat(ear().clone().sub(c.foot), u)).applyAxisAngle(u, rnd(.25)); }
  if (C.dark && due('orbs', 420, 1100) && !count(c => c.ufo)) spawn('orbs', 90, rnd(1), { alt: 30 });
}
const lure = () => { const e = ear(), L = near(e); return !L.light ? 'none' : L.shut ? 'shut' : 'open'; };
export const bold = (ms = S.ms, k = S.F.b?.key || '') => hash(k + 'night', Math.floor(ms / 12e5)) < .1;          // one night in ten, twenty minutes long, the same for everybody on that world
export function parade() { let i = 0; const L = Object.keys(KINDS).filter(k => !KINDS[k].ufo); for (const k of L) spawn(k, 7 + (i % 2) * 4, -.85 + 1.7 * i++ / (L.length - 1)); spawn('saucer', 60, 0, { alt: 20 }); }

export function init(h, w) {
  hud = h; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); GO.init(grp, hear);
  veil = Object.assign(document.createElement('div'), { id: 'dread' }); document.body.append(veil);                 // the edges of the dark close in
  const drones = mpx.drones, dhit = mpx.dhit; mpx.drones = () => { const d = drones(); return C.list.length ? [...d, ...C.list] : d; }; mpx.dhit = (o, w, n) => o.critter ? damage(o, w, n) : dhit(o, w, n);
}
let was = null, gone = 0, paraded = false;
export function update(dt) {
  if (grp && S.sea) { for (const c of [...C.list]) remove(c); GO.update(dt); C.landed = 0; veilV += -veilV * Math.min(1, dt); veil.style.opacity = veilV.toFixed(2); return; }
  if (!grp) return; const ok = !QUIET && world_ok() && S.navAlt < 1.2;
  if (was !== S.F.b) { clear(); was = S.F.b; C.landed = 0; C.stepped = 0; }
  if (!ok) { if ((gone += dt) > 1) { clear(); C.landed = 0; } } else gone = 0;
  if (ok) { const u = t1.copy(ear()).normalize(); if (S.F.rot) toW(u, u); const h = u.dot(M.world.sunDir); C.dark = h < .04; C.deep = h < -.45; }
  if (ok && C.landed && C.at.distanceTo(ear()) > .6) { clear(); C.landed = 0; }               // somewhere else: it all starts again
  if (ok && grounded()) { if (PARADE) { if (!paraded && walking() && !S.hop) { paraded = true; C.landed = S.time; C.at = ear().clone(); parade(); } } else { if (!C.landed && !S.hush) arrive(); director(); } }
  const e = ear(); GO.update(dt);
  for (const c of [...C.list]) {
    if (c.dead) continue; if (c.ufo) { fly(c, dt); if (!c.dead) draw(c, dt); continue; }
    if (c.foot.distanceTo(e) > .17 && walking()) { remove(c); continue; }
    const v = think(c, dt); c.speedNow = v; if (c.dead) continue;
    if (c.kv) { c.foot.addScaledVector(c.kv, dt / 1000); c.kv.multiplyScalar(Math.exp(-dt * 5)); if (c.kv.lengthSq() < .01) c.kv = null; } const w = wall(c.foot, c.r); c.foot.setLength(M.groundAt(c.foot)); put(c); pose(c, v, dt); draw(c, dt);
    if (S.mode === 'LANDED' && S.speed > .0035 && c.foot.distanceTo(S.pos) * 1000 < 4.6 + c.r) { snd.play('bump', .7, .8); S.shake = Math.max(S.shake, .5); damage(c, 99); }       // under the wheels
  }
  veilV += ((ok && walking() && C.dark ? 1 : ok && walking() ? .25 : 0) - veilV) * Math.min(1, dt * .7); veil.style.opacity = veilV.toFixed(2);
}
