// rooms.js - restored from the live 1.14.37 build
import * as THREE from 'three';
import * as M from './main.js';
import { S, mpx, toW } from './main.js'; import * as DG from './dig.js'; import * as WD from './deep.js'; import * as FL from './flow.js'; import * as BW from './burrow.js'; import * as snd from './audio.js'; import { layersFor } from './layers.js'; import { rocket as makeRocket } from './riprocket.js'; import { capGeo, stemGeo, crystalGeo, fernGeo, vineGeo, spireGeo, archGeo, boulderGeo, quad, bioMat, STEMTOP, haloMat, T } from './gnosis-fx.js'; import { EXTRA } from './lamps.js'; import { waterMat, stoneMat, caveMat, steelMat, lavaMat, basaltMat, flameMat, sparkTex, uTime } from './pbr.js'; import { giantNuke2 } from './armory/relics.js'; import { build } from './armory/index.js'; import { MON, spawnMonster } from './monsters.js'; import { AR, addWeaponToInv } from './arsenal.js'; import { burst } from './debris.js'; import { flash, detonateCore } from './ripper.js';
import * as UC from './undercity.js'; import * as CL from './citylaw.js'; import * as Q1 from './quake.js'; import { I } from './input.js';
let V = THREE.Vector3;
let Q = THREE.Quaternion;
let C = THREE.Color;
let M4 = THREE.Matrix4;
let TAU = Math.PI * 2;
let n0 = Math.PI;
let clamp = THREE.MathUtils.clamp;
let R = Math.random;
let RM = { layerIdx: -1, layer: null, biome: "", roomOpen: false, nukeGroup: null, shootables: [], monsters: [], nukeHp: 450, nukeMaxHp: 450, detonating: 0, detonateBody: null };
let ensureNuke = new V();
let awardAndBurst = new V();
let _v2 = new V();
let Wmt = new Q();
let _q1 = new Q();
let _m4 = new M4();
let _c1 = new C();
let _c2 = new C();
let _c3 = new C();
let _yAxis = new V(0, 1, 0);
let _roomBasis = new M4();
let _up = new V();
let _east = new V();
let _north = new V();
let _anchor = new V();
let _roomQ = new Q();
let hud = null;
let world = null;
let root = null;
let pg = null;
let bodyKey = "";
let roomR = 46;
let roomH = 38;
let clock = 0;
let hasAnchor = false;
let manualLayer = -1;
let nukeForced = false;
let ambSaved = null;
let ambTinted = false;
let makeRoomShell = [];
let wxPoints = null;
let wxGeo = null;
let wxMat = null;
let wxPos = null;
let wxVel = null;
let wxPhase = null;
let WX_COUNT = 260;
let om = [];
let propMeshes = null;
let PROP_KITS = null;
let U7 = 0;
let pfe = 0;
let propMat = null;
let z7 = false;
let mfe = [];
let lastAutoIdx = null;
function rng(seed) {
  let s = seed | 0;
  return () => {
    s = s + 1831565813 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    return t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t, ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
let ufe = ["bio_jungle", "ancient_ruins", "sunshaft_cave", "scifi_outpost", "glowworm_grotto", "crystal_neon"];
function biomeFor(e, t) {
  let n = clamp(t | 0, 0, 9);
  if (n === 9) return "nuke_hell_core";
  if (n === 8) return "lake_of_fire";
  if (n >= 6) return "volcanic_hell";
  let o = hashStr(String(e || "earth")) % ufe.length;
  return ufe[(o + n) % ufe.length];
}
function localToBody(x, y, z, out) {
  return out.copy(_anchor).addScaledVector(_east, x / 1e3).addScaledVector(_up, y / 1e3).addScaledVector(_north, z / 1e3);
}
function tot(e, t) {
  return ensureNuke.copy(e).sub(_anchor).multiplyScalar(1e3), t.set(ensureNuke.dot(_east), ensureNuke.dot(_up), ensureNuke.dot(_north));
}
function setAnchor(pos) {
  _anchor.copy(pos), _anchor.lengthSq() < 1e-10 && _anchor.set(0, 1, 0), _up.copy(_anchor).normalize(), _east.set(-_up.z, 0, _up.x), _east.lengthSq() < 1e-6 && _east.set(1, 0, 0), _east.normalize(), _north.crossVectors(_east, _up).normalize(), _roomBasis.makeBasis(_east, _up, _north), _roomQ.setFromRotationMatrix(_roomBasis), hasAnchor = true;
}
// ---------------------------------------------------------------- the cities (undercity.js, citylaw.js). One hole holds a whole one; its seed says which layer, its place what the city is like
let hole = null, cutAt = -1, lastY = 0, lookT = 0; const loc = { x: 0, y: 0, z: 0 }, eyeL = new V(), BIG = CL.RAD / 1e3;
const fieldNow = () => S.F.b && S.F.rot ? DG.field(S.F.b) : null, cityHole = (p, pad = 0) => { let W = fieldNow(); if (!W) return null; for (let c of W.F.list) if (c.r > .18 && CL.cityOf(c.seed, c.r) >= 0 && (pad ? Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < pad : c.has(p.x, p.y, p.z))) return c; return null; };
const cityLoc = p => { tot(p, loc3); loc.x = loc3.x; loc.y = loc3.y; loc.z = loc3.z; return loc; }, loc3 = new V();
// how far from the middle of the world a height y of the city is, right here: the city is flat, the world is not
const lengthAt = (p, y) => (_anchor.length() + y / 1e3) / Math.max(.5, p.dot(_up) / p.length());
function cityFloor(p, step) { let l = cityLoc(p), f = CL.floorAt(UC.UC.P, l.x, l.y, l.z, step); return lengthAt(p, f.top); }
const inCity = p => RM.roomOpen && UC.UC.P && hasAnchor && p.distanceTo(_anchor) < .24;
// bore it, when there is none here yet. from: where the drill came through the roof. False: too close to another one
function carveCity(from, idx, up = .175) {
  let u = from.clone().normalize(), c = from.clone().addScaledVector(u, -up); if (c.length() < .25) return null; let near = cityHole(c, BIG * 2.1); if (near) return near.has(from.x, from.y, from.z) ? near : null;
  if (!DG.bore(c, BIG, CL.citySeed(idx))) return null; up > .1 && DG.bore(from.clone(), .012); return cityHole(c, .001) || { x: +c.x.toFixed(6), y: +c.y.toFixed(6), z: +c.z.toFixed(6), seed: CL.citySeed(idx), r: BIG };
}
// what came down is written in the rock too, as tiny holes
function ruins(fx) { let W = fieldNow(); if (!W || W.sv === cutAt) return; cutAt = W.sv; for (let c of W.F.list) { if (c.r > .0008 || c.r < .0007) continue; let id = CL.pieceOf(c.seed, c.r); if (id < 0 || Math.hypot(c.x - hole.x, c.y - hole.y, c.z - hole.z) > BIG) continue; let q = UC.UC.P.pieces[id]; if (q && !q.off) topple(q, fx); } }
function topple(q, fx) {
  let gone = CL.fall(UC.UC.P, q); if (!gone.length) return; UC.drop(gone, fx); if (!fx) return; let p = localToBody(q.x, q.bridge ? q.y0 : q.y1, q.z, new V()), d = p.distanceTo(S.man.pos) * 1e3, v = 1 / (1 + d / 90);
  snd.play('crumble', .95 * v + .05, .45), snd.play('boom_deep1', .9 * v + .08, .7), S.shake = Math.max(S.shake || 0, 3.4 * v);
  for (let g of gone) { let n = g.bridge ? 5 : 8; for (let i = 0; i < n; i++) { let a = R() * TAU, k = i / n, at = g.bridge ? localToBody(g.x0 + g.ux * g.L * k, g.y0 + (g.y1 - g.y0) * k, g.z0 + g.uz * g.L * k, new V()) : localToBody(g.x + Math.cos(a) * g.r, g.y0 + R() * (g.y1 - g.y0), g.z + Math.sin(a) * g.r, new V()); burst(at, null, { n: 9, size: g.bridge ? .5 : .9, speed: 13, mix: [7, 6], glow: 0, tint: [.2, .16, .24] }); for (let j = 0; j < 3; j++) M.emit(at.clone(), awardAndBurst.set(R() - .5, R() - .3, R() - .5).multiplyScalar(.02).clone(), 2 + R() * 2, 5 + R() * 9, [.3, .22, .34], .7); } }
  q.bridge || BW.note('THE KEEP COMES DOWN', 2.4);
}
function hurtCity(p, r, dmg) {
  if (!inCity(p)) return; let l = cityLoc(p), { x, y, z } = l, hit = null, d = 1e9; UC.flash(x, y, z, Math.min(5, .8 + r * .12));
  for (let a of UC.scatter(x, y, z, r * .8).slice(0, 14)) { let at = localToBody(...a, new V()); M.emit(at, awardAndBurst.set(R() - .5, R(), R() - .5).multiplyScalar(.02).clone(), 1, 1.5, [1, .6, .25], .9); }
  let n = 0; for (let q of UC.UC.P.pieces) { if (q.off) continue; let k = CL.away(q, x, y, z); if (k > r) continue; q.hp -= Math.min(dmg, 400) * (1 - .6 * k / r) + r * 1.5; if (q.hp <= 0 && n++ < 3) { fell(q); } }
}
function fell(q) { if (q.off) return; let p = localToBody(q.x, q.bridge ? (q.y0 + q.y1) / 2 : q.y0 + 1, q.z, new V()); topple(q, true); DG.bore(p, CL.TIER / 1e3, CL.pieceSeed(q.id)); let W = fieldNow(); W && (cutAt = W.sv); }
let $n = null;
function iot() {
  return $n || ($n = { cap: capGeo(), stem: stemGeo(), crystal: crystalGeo(3, 8), fern: fernGeo(7), vine: vineGeo(), spire: spireGeo(4, 0.05, 8, 12), arch: archGeo(3), boulder: boulderGeo(5, 2, 0.22), quad: quad(), cone: new THREE.ConeGeometry(1, 1, 14, 1, true), cyl: new THREE.CylinderGeometry(1, 1, 1, 10), box: new THREE.BoxGeometry(1, 1, 1), sphere: new THREE.SphereGeometry(1, 14, 10), torus: new THREE.TorusGeometry(1, 0.08, 8, 36), disc: new THREE.CircleGeometry(1, 32).rotateX(-n0 / 2), ring: new THREE.RingGeometry(0.84, 1, 40).rotateX(-n0 / 2) }, $n.cone.translate(0, -0.5, 0), $n);
}
function oRe(e) {
  if (!e) return;
  let t = $n ? new Set(Object.values($n)) : /* @__PURE__ */ new Set();
  for (e.traverse((n) => {
    n.geometry && !t.has(n.geometry) && n.userData?.ownGeo && n.geometry.dispose(), n.material && n.userData?.ownMat && (Array.isArray(n.material) ? n.material.forEach((o) => o.dispose()) : n.material.dispose());
  }); e.children.length; ) e.remove(e.children[0]);
}
function Pu(e, t) {
  return e === "basic" ? new THREE.MeshBasicMaterial(t) : e === "lambert" ? new THREE.MeshLambertMaterial(t) : new THREE.MeshStandardMaterial(t);
}
function ec(e, t, n, o, i, s = false, a = true) {
  let r = new THREE.Mesh(e, t);
  return n && r.position.set(...n), o && r.rotation.set(...o), i && (typeof i == "number" ? r.scale.setScalar(i) : r.scale.set(...i)), r.frustumCulled = false, r.userData.ownGeo = s, r.userData.ownMat = a, pg.add(r), r;
}
function Hs(e, t, n, o, i = true) {
  let s = new THREE.InstancedMesh(e, t, n);
  s.frustumCulled = false, s.userData.ownMat = i;
  let a = new THREE.Object3D();
  for (let r = 0; r < n; r++) {
    a.position.set(0, 0, 0), a.rotation.set(0, 0, 0), a.scale.set(1, 1, 1);
    let l = o(a, r);
    a.updateMatrix(), s.setMatrixAt(r, a.matrix), l && s.setColorAt(r, l);
  }
  return s.instanceMatrix.needsUpdate = true, s.instanceColor && (s.instanceColor.needsUpdate = true), pg.add(s), s;
}
let nukeState = [];
function closeRoom() {
  for (let e of makeRoomShell) e.intensity = 0, e.visible = false;
  nukeState.length = 0, EXTRA.length = 0;
}
function os(e, t, n, o, i, s, a) {
  let r = new C(o), l = nukeState.length;
  if (l < makeRoomShell.length) {
    let h = makeRoomShell[l];
    h.color.copy(r), h.intensity = i, h.distance = s, h.position.set(e, t, n), h.visible = true;
  }
  let c = localToBody(e, t, n, new V()), u = { lx: e, ly: t, lz: n, p: c, r: a || s * 0.7, col: [r.r * 1.4, r.g * 1.4, r.b * 1.4] };
  nukeState.push(u), EXTRA.push(u);
}
let localV = new V(), t1u = new V(); function cityLights(big) {
  let k = UC.UC.look, hex = (c, m = 1) => '#' + new C(Math.min(1, c[0] * m), Math.min(1, c[1] * m), Math.min(1, c[2] * m)).getHexString(), r = UC.UC.P.plaza.r;
  if (!big) os(0, 9, 6, hex(k.b), 60, 90, 34);
  os(0, CL.LAVA + 14, 0, hex(k.melt), 420, 260, 110), os(0, 130, 0, hex(k.haze, 4), 500, 300, 120), nukeState.forEach(n => { n.p = localToBody(n.lx, n.ly, n.lz, new V()); }); void r;
}
function _v1(e, t, n) {
  iot();
  let o = roomR, i = roomH;
  if (e === "bio_jungle") {
    os(0, i * 0.62, 0, "#6cf2ff", 4.2, o * 2.2, o * 1.15), os(o * 0.42, 10, o * 0.22, "#ff9c4a", 3.4, o * 1.6, o * 0.8), os(-o * 0.4, 9, -o * 0.28, "#9b5cff", 3.6, o * 1.6, o * 0.85), os(0, 3, -o * 0.38, "#28ffd4", 3, o * 1.4, o * 0.75), ec($n.disc, waterMat({ deep: "#03131e", tint: "#1eb8c8", scale: 16 }), [0, 0.08, 0], null, o * 0.44);
    let s = 28, a = [];
    for (let u = 0; u < s; u++) {
      let h = u / s * TAU + (n() - 0.5) * 0.3, d = 11 + n() * (o * 0.72 - 11), p = 2.6 + n() * 7.5, m = [[0.15, 0.95, 1.5], [0.95, 0.28, 1.6], [0.2, 1.45, 0.9], [1.45, 0.75, 0.2]];
      a.push({ x: Math.cos(h) * d, z: Math.sin(h) * d, sz: p, spin: n() * TAU, c: m[u % m.length] });
    }
    Hs($n.stem, bioMat(1, { i: 1.1 }), s, (u, h) => {
      let d = a[h];
      return u.position.set(d.x, 0, d.z), u.rotation.y = d.spin, u.scale.set(d.sz * 0.15, d.sz, d.sz * 0.15), _c1.setRGB(...d.c);
    }), Hs($n.cap, bioMat(0, { i: 1.25 }), s, (u, h) => {
      let d = a[h], p = d.sz * 0.56;
      return u.position.set(d.x + Math.cos(d.spin) * STEMTOP * d.sz * 0.15, d.sz - p * 0.08, d.z), u.rotation.y = d.spin, u.scale.set(p, p * 0.55, p), _c1.setRGB(...d.c);
    }), Hs($n.quad, haloMat({ i: 0.32 }), s, (u, h) => {
      let d = a[h];
      return u.position.set(d.x, d.sz * 1.05, d.z), u.scale.setScalar(d.sz * 1.8), _c1.setRGB(...d.c);
    }), Hs($n.fern, bioMat(4, { sway: 0.05, side: THREE.DoubleSide, i: 1.15 }), 64, (u, h) => {
      let d = n() * TAU, p = 8 + n() * (o * 0.78 - 8), m = 1.6 + n() * 3.8;
      return u.position.set(Math.cos(d) * p, 0, Math.sin(d) * p), u.rotation.y = n() * TAU, u.scale.setScalar(m), _c1.setRGB(...[[0.18, 0.9, 1.4], [0.75, 0.28, 1.4], [0.22, 1.25, 0.65]][h % 3]);
    });
    let r = Pu("basic", { color: "#ffcf78", side: THREE.DoubleSide }), l = Pu("lambert", { color: "#26382e" }), c = [];
    for (let u = 0; u < 9; u++) {
      let h = u / 9 * TAU + 0.2, d = 10 + n() * (o * 0.52), p = i * (0.52 + n() * 0.26), m = Math.cos(h) * d, g = Math.sin(h) * d;
      c.push({ x: m, y: p, z: g });
      let y = ec($n.cone, r, [m, p, g], [n0, 0, 0], [2.4 + n() * 1.6, 1.2, 2.4 + n() * 1.6], false, u === 0);
      ec($n.cyl, l, [m, (p + i) * 0.5, g], null, [0.12, i - p, 0.12], false, u === 0), om.push((v) => {
        y.rotation.y = v * 0.2 + u;
      });
    }
    Hs($n.quad, haloMat({ i: 0.55 }), c.length, (u, h) => {
      let d = c[h];
      return u.position.set(d.x, d.y - 0.5, d.z), u.scale.setScalar(9.5), _c1.setRGB(1.6, 1.05, 0.38);
    }), Hs($n.vine, bioMat(4, { sway: 0.03, side: THREE.DoubleSide }), 36, (u) => {
      let h = n() * TAU, d = 6 + n() * (o * 0.72), p = 6 + n() * 14;
      return u.position.set(Math.cos(h) * d, i * 0.88, Math.sin(h) * d), u.rotation.y = n() * TAU, u.scale.set(p * 0.5, p, p * 0.5), _c1.setRGB(0.22, 0.85, 1.2);
    });
  } else if (e === "ancient_ruins") {
    os(0, 6, 0, "#28e6e0", 5, o * 2.2, o * 1.15), os(o * 0.52, 10, 0, "#ffaa44", 3.4, o * 1.5, o * 0.75), os(-o * 0.52, 10, 0, "#ffaa44", 3.4, o * 1.5, o * 0.75), os(0, i * 0.72, 0, "#88d8ff", 2.8, o * 1.8, o * 0.9), ec($n.disc, waterMat({ deep: "#03151d", tint: "#16c8d2", scale: 14 }), [0, 0.06, 0], null, o * 0.34);
    let s = stoneMat({ color: "#8e98a0", emissive: "#060c10", emissiveIntensity: 0.18 }), a = 14;
    Hs($n.arch, s, a, (u, h) => {
      let d = h / a * TAU, p = o * 0.56;
      u.position.set(Math.cos(d) * p, 0, Math.sin(d) * p), u.rotation.y = -d + n0 / 2, u.scale.set(5.5, 9.5, 5.5);
    }), Hs($n.arch, s, 12, (u, h) => {
      let d = h / 12 * TAU + 0.25, p = o * 0.74;
      u.position.set(Math.cos(d) * p, 11, Math.sin(d) * p), u.rotation.y = -d + n0 / 2, u.scale.set(6.2, 8.8, 6.2);
    }, false), ec($n.torus, s, [0, 0.4, 0], [n0 / 2, 0, 0], [o * 0.44, o * 0.44, 14], false, false);
    let r = 20, l = Pu("basic", { color: "#ffcc55", toneMapped: false });
    Hs($n.cyl, Pu("lambert", { color: "#383430" }), r, (u, h) => {
      let d = h / r * TAU, p = o * (h % 2 ? 0.38 : 0.64);
      u.position.set(Math.cos(d) * p, 1.3, Math.sin(d) * p), u.scale.set(0.32, 2.6, 0.32);
    });
    let c = Hs($n.sphere, l, r, (u, h) => {
      let d = h / r * TAU, p = o * (h % 2 ? 0.38 : 0.64);
      u.position.set(Math.cos(d) * p, 2.85, Math.sin(d) * p), u.scale.setScalar(0.42);
    });
    Hs($n.quad, haloMat({ i: 0.45 }), r, (u, h) => {
      let d = h / r * TAU, p = o * (h % 2 ? 0.38 : 0.64);
      return u.position.set(Math.cos(d) * p, 2.9, Math.sin(d) * p), u.scale.setScalar(4.8), _c1.setRGB(1.4, 0.85, 0.3);
    }), om.push((u) => {
      c.position.y = Math.sin(u * 9) * 0.06;
    });
  } else if (e === "sunshaft_cave") {
    os(0, i * 0.68, 0, "#d8f4ff", 4.6, o * 2.2, o * 1.2), os(o * 0.28, 8, o * 0.18, "#88ffaa", 3, o * 1.5, o * 0.8), os(-o * 0.35, 12, -o * 0.2, "#ffae66", 2.8, o * 1.5, o * 0.8);
    let s = Pu("basic", { color: "#b4ecff", transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    for (let r = 0; r < 4; r++) {
      let l = (r - 1.5) * 9, c = (n() - 0.5) * 14, u = ec($n.cone, s, [l, i * 0.92, c], [0.28, r * 0.5, -0.22], [8 + r * 2.2, i * 1.15, 8 + r * 2.2], false, r === 0);
      om.push((h) => {
        u.material.opacity = 0.13 + 0.05 * Math.sin(h * 1.2 + r);
      });
    }
    let a = caveMat({ color: "#9c8c78", emissive: "#080604", emissiveIntensity: 0.14 });
    Hs($n.spire, a, 42, (r) => {
      let l = n() * TAU, c = 8 + n() * (o * 0.78 - 8), u = 6 + n() * 16;
      r.position.set(Math.cos(l) * c, i * 0.92, Math.sin(l) * c), r.rotation.set(n0, n() * TAU, (n() - 0.5) * 0.12), r.scale.set(u * 0.16, u, u * 0.16);
    }), Hs($n.spire, a, 28, (r) => {
      let l = n() * TAU, c = 11 + n() * (o * 0.76 - 11), u = 3.5 + n() * 11;
      r.position.set(Math.cos(l) * c, 0, Math.sin(l) * c), r.rotation.y = n() * TAU, r.scale.set(u * 0.22, u, u * 0.22);
    }, false), Hs($n.boulder, caveMat({ color: "#6b7c62", emissive: "#060c08", emissiveIntensity: 0.16 }), 32, (r) => {
      let l = n() * TAU, c = 7 + n() * (o * 0.72 - 7), u = 1.4 + n() * 3.8;
      r.position.set(Math.cos(l) * c, u * 0.3, Math.sin(l) * c), r.rotation.set(n(), n() * TAU, n()), r.scale.set(u * 1.2, u * 0.75, u);
    }), Hs($n.fern, bioMat(4, { sway: 0.04, side: THREE.DoubleSide }), 38, (r) => {
      let l = n() * TAU, c = 3 + n() * (o * 0.52), u = 1.2 + n() * 2.6;
      return r.position.set(Math.cos(l) * c, 0, Math.sin(l) * c), r.rotation.y = n() * TAU, r.scale.setScalar(u), _c1.setRGB(0.3, 1.1, 0.45);
    });
  } else if (e === "scifi_outpost") {
    os(0, i * 0.5, 0, "#2aa8ff", 5.2, o * 2.4, o * 1.2), os(o * 0.48, 8, 0, "#ffaa44", 3.5, o * 1.6, o * 0.8), os(-o * 0.48, 8, 0, "#ffaa44", 3.5, o * 1.6, o * 0.8), os(0, 6, o * 0.42, "#44d8ff", 3.2, o * 1.5, o * 0.8);
    let s = Pu("basic", { color: "#38c8ff", transparent: true, opacity: 0.52, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), a = ec($n.cyl, s, [0, i * 0.46, 0], null, [2.6, i * 0.95, 2.6]), r = ec($n.cyl, Pu("basic", { color: "#78e8ff", transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0, i * 0.46, 0], null, [5.4, i * 0.95, 5.4]);
    ec($n.disc, waterMat({ deep: "#051424", tint: "#28a8f0", scale: 16 }), [0, 0.1, 0], null, o * 0.38), om.push((h) => {
      a.scale.x = a.scale.z = 2.4 + Math.sin(h * 7) * 0.35, r.rotation.y = h * 1.1;
    });
    let l = steelMat({ color: "#6b7886", roughness: 0.46, metalness: 0.78, rep: 3 }), c = Pu("basic", { color: "#ffbe66", toneMapped: false }), u = Pu("basic", { color: "#34d6ff", toneMapped: false });
    for (let h = 0; h < 10; h++) {
      let d = h / 10 * TAU, p = o * 0.66, m = 9 + h % 3 * 3, g = 6 + h % 2 * 5, y = 7, v = Math.cos(d) * p, w = Math.sin(d) * p;
      ec($n.box, l, [v, g * 0.5, w], [0, -d + n0 / 2, 0], [m, g, y], false, h === 0);
      let M = Math.cos(d) * (p - y * 0.52), A = Math.sin(d) * (p - y * 0.52);
      ec($n.box, c, [M, g * 0.55, A], [0, -d + n0 / 2, 0], [m * 0.75, 1.3, 0.22], false, h === 0), ec($n.box, u, [M, g - 0.3, A], [0, -d + n0 / 2, 0], [m * 0.9, 0.28, 0.28], false, h === 0);
    }
    Hs($n.cyl, u, 12, (h, d) => {
      let p = d / 12 * TAU, m = o * 0.36;
      h.position.set(Math.cos(p) * m, 3.2, Math.sin(p) * m), h.scale.set(0.28, 6.4, 0.28);
    }, false);
  } else if (e === "glowworm_grotto") {
    os(0, i * 0.74, 0, "#2e90ff", 4.8, o * 2.4, o * 1.25), os(o * 0.4, i * 0.45, o * 0.3, "#38e8ff", 3.4, o * 1.8, o * 0.9), os(-o * 0.4, i * 0.45, -o * 0.3, "#6868ff", 3.4, o * 1.8, o * 0.9);
    let s = 180, a = [];
    for (let l = 0; l < s; l++) {
      let c = n() * TAU, u = Math.sqrt(n()) * o * 0.84, h = 5 + n() * (i * 0.48);
      a.push({ x: Math.cos(c) * u, z: Math.sin(c) * u, len: h, ph: n() * TAU });
    }
    Hs($n.cyl, Pu("basic", { color: "#44b8ff", transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false }), s, (l, c) => {
      let u = a[c];
      l.position.set(u.x, i * 0.92 - u.len * 0.5, u.z), l.scale.set(0.055, u.len, 0.055);
    });
    let r = Hs($n.sphere, Pu("basic", { color: "#a8f0ff", toneMapped: false }), s, (l, c) => {
      let u = a[c];
      l.position.set(u.x, i * 0.92 - u.len, u.z), l.scale.setScalar(0.18);
    });
    om.push((l) => {
      r.position.y = Math.sin(l * 1.8) * 0.18;
    }), Hs($n.crystal, bioMat(3, { i: 1.15 }), 26, (l, c) => {
      let u = n() * TAU, h = 10 + n() * (o * 0.74 - 10), d = 1.8 + n() * 4.2;
      return l.position.set(Math.cos(u) * h, 0, Math.sin(u) * h), l.rotation.set((n() - 0.5) * 0.35, n() * TAU, (n() - 0.5) * 0.35), l.scale.setScalar(d), _c1.setRGB(...c % 2 ? [0.2, 0.85, 1.8] : [0.4, 0.55, 1.9]);
    });
  } else if (e === "crystal_neon") {
    os(o * 0.32, 10, o * 0.18, "#ff34cc", 4.6, o * 2, o * 1.05), os(-o * 0.34, 9, -o * 0.22, "#24a8ff", 4.6, o * 2, o * 1.05), os(0, i * 0.74, 0, "#ffd480", 4, o * 2, o * 1.05);
    let s = [[1.9, 0.2, 1.3], [0.2, 0.9, 2], [1.8, 1.1, 0.25], [1.1, 0.3, 2]];
    Hs($n.crystal, bioMat(3, { i: 1.3 }), 52, (a, r) => {
      let l = r / 52 * TAU + (n() - 0.5) * 0.25, c = 11 + n() * (o * 0.78 - 11), u = 2.6 + n() * 8.5;
      return a.position.set(Math.cos(l) * c, 0, Math.sin(l) * c), a.rotation.set((n() - 0.5) * 0.45, n() * TAU, (n() - 0.5) * 0.45), a.scale.setScalar(u), _c1.setRGB(...s[r % s.length]);
    }), Hs($n.crystal, bioMat(3, { i: 1.2 }), 28, (a, r) => {
      let l = n() * TAU, c = 8 + n() * (o * 0.72 - 8), u = 2.8 + n() * 7.5;
      return a.position.set(Math.cos(l) * c, i * 0.92, Math.sin(l) * c), a.rotation.set(n0 + (n() - 0.5) * 0.35, n() * TAU, (n() - 0.5) * 0.35), a.scale.setScalar(u), _c1.setRGB(...s[(r + 1) % s.length]);
    }, false), Hs($n.quad, haloMat({ i: 0.28 }), 28, (a, r) => {
      let l = r / 28 * TAU, c = 14 + n() * (o * 0.62 - 14);
      return a.position.set(Math.cos(l) * c, 5 + n() * 14, Math.sin(l) * c), a.scale.setScalar(9 + n() * 7), _c1.setRGB(...s[r % s.length]);
    });
  } else if (e === "volcanic_hell") {
    os(0, 7, 0, "#ff6820", 4.6, o * 2.4, o * 1.25), os(o * 0.45, 10, o * 0.25, "#e8380c", 3.4, o * 1.8, o * 0.95), os(-o * 0.45, 10, -o * 0.25, "#ff9830", 3.2, o * 1.8, o * 0.95), os(0, i * 0.74, 0, "#ff7828", 2.4, o * 1.9, o * 0.9), ec($n.disc, lavaMat({ heat: 0.72, scale: 11 }), [0, 0.06, 0], null, o * 0.74);
    let s = basaltMat({ hot: true, roughness: 0.82, metalness: 0.16 });
    Hs($n.spire, s, 56, (a) => {
      let r = n() * TAU, l = 13 + n() * (o * 0.8 - 13), c = 8 + n() * 24;
      a.position.set(Math.cos(r) * l, 0, Math.sin(r) * l), a.rotation.set((n() - 0.5) * 0.28, n() * TAU, (n() - 0.5) * 0.28), a.scale.set(c * 0.16, c, c * 0.16);
    }), Hs($n.crystal, bioMat(3, { i: 1.2 }), 24, (a, r) => {
      let l = n() * TAU, c = 10 + n() * (o * 0.68 - 10), u = 2.2 + n() * 5.2;
      return a.position.set(Math.cos(l) * c, 0, Math.sin(l) * c), a.rotation.y = n() * TAU, a.scale.setScalar(u), _c1.setRGB(1.8, r % 2 ? 0.36 : 0.78, 0.08);
    }), Hs($n.quad, haloMat({ i: 0.28 }), 20, (a, r) => {
      let l = r / 20 * TAU, c = 10 + n() * (o * 0.68 - 10);
      return a.position.set(Math.cos(l) * c, 3 + n() * 9, Math.sin(l) * c), a.scale.setScalar(8 + n() * 7), _c1.setRGB(1.5, 0.42 + r % 3 * 0.16, 0.06);
    });
  } else if (e === "lake_of_fire") {
    os(0, 8, 0, "#ff5a14", 5.2, o * 2.5, o * 1.35), os(o * 0.42, 6, 0, "#ff8e24", 3.8, o * 2, o * 1.05), os(-o * 0.42, 6, 0, "#e62808", 3.8, o * 2, o * 1.05), os(0, i * 0.65, 0, "#ff6a1c", 2.6, o * 2, o * 1), ec($n.disc, lavaMat({ heat: 0.84, scale: 15 }), [0, 0.05, 0], null, o * 0.94);
    let s = basaltMat({ hot: true, roughness: 0.84, metalness: 0.16 });
    Hs($n.boulder, s, 22, (l, c) => {
      let u = c / 22 * TAU, h = c < 6 ? 7 + c * 2 : 14 + n() * (o * 0.68 - 14), d = 3.2 + n() * 4.5;
      l.position.set(Math.cos(u) * h, 0.3, Math.sin(u) * h), l.rotation.y = n() * TAU, l.scale.set(d * 1.6, d * 0.35, d * 1.4);
    }), Hs($n.spire, s, 36, (l) => {
      let c = n() * TAU, u = o * 0.66 + n() * o * 0.2, h = 12 + n() * 24;
      l.position.set(Math.cos(c) * u, 0, Math.sin(c) * u), l.scale.set(h * 0.16, h, h * 0.16);
    }, false);
    let a = flameMat(), r = basaltMat({ hot: true, emissive: "#6a1204", emissiveIntensity: 0.55 });
    for (let l = 0; l < 16; l++) {
      let c = l / 16 * TAU + (n() - 0.5) * 0.25, u = 12 + n() * (o * 0.62 - 12), h = Math.cos(c) * u, d = Math.sin(c) * u, p = 5.5 + n() * 4.5, m = ec($n.cone, a, [h, p * 0.52, d], [n0, 0, 0], [1.9 + n() * 1.2, p, 1.9 + n() * 1.2], false, l === 0), g = new THREE.Group();
      g.position.set(h, 0.15, d), g.rotation.y = n() * TAU;
      for (let y = 0; y < 3; y++) {
        let v = y / 3 * TAU + n() * 0.4, w = new THREE.Mesh($n.spire, r), M = 1.6 + n() * 2.4;
        w.scale.set(M * 0.22, M, M * 0.22), w.position.set(Math.cos(v) * 0.85, 0, Math.sin(v) * 0.85), w.rotation.set((n() - 0.5) * 0.4, v, (n() - 0.5) * 0.4), g.add(w);
      }
      g.traverse((y) => {
        y.frustumCulled = false;
      }), pg.add(g), om.push((y) => {
        let v = Math.sin(y * (3.2 + l % 4 * 0.6) + l);
        m.scale.y = p * (0.88 + v * 0.22);
      });
    }
  } else {
    os(0, 14, 0, "#ff7828", 5.6, o * 2.6, o * 1.35), os(11, 7, 18, "#68b4ff", 2.4, o * 1.3, o * 0.75), os(o * 0.48, 12, 0, "#ff5018", 3.2, o * 1.8, o * 0.9), os(-o * 0.48, 12, 0, "#d8280c", 3.2, o * 1.8, o * 0.9), ec($n.disc, lavaMat({ heat: 0.8, scale: 14 }), [0, 0.06, 0], null, o * 0.92);
    let s = basaltMat({ hot: true, roughness: 0.82, metalness: 0.16 });
    Hs($n.arch, s, 12, (m, g) => {
      let y = g / 12 * TAU, v = o * 0.68;
      m.position.set(Math.cos(y) * v, 0, Math.sin(y) * v), m.rotation.y = -y + n0 / 2, m.scale.set(6.5, 13, 6.5);
    }), Hs($n.spire, s, 32, (m) => {
      let g = n() * TAU, y = o * 0.52 + n() * o * 0.3, v = 10 + n() * 22;
      m.position.set(Math.cos(g) * y, 0, Math.sin(g) * y), m.scale.set(v * 0.16, v, v * 0.16);
    }, false);
    let a = steelMat({ color: 5397092, roughness: 0.42, metalness: 0.86, rep: 3 }), r = steelMat({ color: 8818844, roughness: 0.32, metalness: 0.9, rep: 2 });
    ec($n.torus, a, [0, 0.35, 0], [n0 / 2, 0, 0], [15, 15, 6], false, true), ec($n.torus, r, [0, 0.22, 0], [n0 / 2, 0, 0], [23, 23, 4], false, true);
    for (let m = 0; m < 2; m++) {
      let g = ec($n.ring, Pu("basic", { color: m === 0 ? "#ff6a18" : "#ff2e10", transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), [0, 0.16 + m * 0.03, 0], null, 16.5 + m * 7.5);
      om.push((y) => {
        let v = 0.5 + 0.5 * Math.sin(y * 3.8 - m * 1.4);
        g.material.opacity = 0.18 + v * 0.28;
      });
    }
    propMeshes = giantNuke2(Math.min(22, Math.max(15, o * 0.34))), propMeshes.position.set(0, 1.8, 0), pg.add(propMeshes), RM.nukeGroup = propMeshes, RM.nukeHp = RM.nukeMaxHp, U7 = 0, PROP_KITS = { roomNuke: true, alive: true, p: localToBody(0, 11, 0, new V()), r: 10.5, tame: true, dead: 0 }, z7 = false;
    let l = new THREE.Group();
    l.position.set(11, 0, 18);
    let c = new THREE.Mesh(new THREE.CylinderGeometry(3.8, 4.5, 1.1, 8), a);
    c.position.y = 0.55, l.add(c);
    let u = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, 0.65, 8), r);
    u.position.y = 1.42, l.add(u);
    for (let m = 0; m < 4; m++) {
      let g = m / 4 * TAU + n0 / 4, y = new THREE.Mesh($n.box, a);
      y.scale.set(0.48, 2.2, 0.9), y.position.set(Math.cos(g) * 3.3, 1.1, Math.sin(g) * 3.3), y.rotation.y = -g, y.rotation.z = 0.28, l.add(y);
    }
    let h = new THREE.Mesh($n.torus, Pu("basic", { color: "#58b8ff", transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false }));
    h.rotation.x = n0 / 2, h.scale.setScalar(3.15), h.position.y = 1.82, l.add(h);
    let d = new THREE.Mesh($n.cone, Pu("basic", { color: "#4ea8f0", transparent: true, opacity: 0.055, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    d.position.y = i * 0.78, d.scale.set(4, i * 0.78, 4), l.add(d);
    let p = build("ripper");
    p.scale.setScalar(4.4), p.position.set(0, 4.2, 0), l.add(p), l.traverse((m) => {
      m.frustumCulled = false;
    }), pg.add(l), propMat = { group: l, gun: p, ring: h, beam: d, lx: 11, ly: 3.5, lz: 18 }, om.push((m, g) => {
      propMeshes?.userData?.tick?.(g, m), propMat && !z7 && (p.rotation.y = m * 0.65, p.position.y = 4.2 + Math.sin(m * 2.2) * 0.42, h.rotation.z = m * 1.1);
    });
  }
}
function syncTargetWorldPos() {
  for (let i of mfe) if (!i.dead) {
    i.m?.removeFromParent(), i.mat?.dispose();
    let t = MON.live.indexOf(i);
    t >= 0 && MON.live.splice(t, 1);
  }
  mfe.length = 0, RM.monsters.length = 0;
}
function MAX_MONSTERS(e, t, n) {
  if (syncTargetWorldPos(), !MON.ready || !MON.list.length || t === 0) return;
  let spots = UC.UC.P.spots;
  let o = MON.list.filter((h) => h.rng && h.h < 6 && h.role !== "boss"), i = MON.list.filter((h) => !h.rng && h.h < 6 && h.role !== "boss" && (h.beh === "aggressive" || h.beh === "charger")), s = MON.list.filter((h) => h.rng && (h.kind === "f" || h.kind === "m" || h.hab === "deep" || h.hab === "ultra_rare")), a = t === 9 ? 7 : clamp(8 + t, 9, 16), r = 0.65 + t * 0.16, l = 0.6 + t * 0.12, c = _anchor.length(), u = (p) => cityFloor(p, 1.1);
  for (let h = 0; h < a; h++) {
    let d = h % 3 !== 2 && o.length > 0, p = t >= 6 && s.length && d ? s : d ? o : i.length ? i : MON.list, m = p[Math.floor(n() * p.length)], g = h / a * TAU + (n() - 0.5) * 0.35, y = (t === 9 ? 16 : 12) + n() * Math.max(6, roomR * 0.58 - 14), v = localToBody(...(t === 9 || h >= spots.length ? [Math.cos(g) * Math.min(y, 26), .2, Math.sin(g) * Math.min(y, 26)] : [spots[h][0], spots[h][1] + .2, spots[h][2]]), new V()), w = spawnMonster(m, v, { underground: true, forceHostile: true, hpMul: r, dmgMul: l, spdMul: 0.95 + t * 0.04, scaleMul: t >= 7 ? 1.15 : 1 });
    w && (w.cityGuard = 1, w.cavernFloor = u, w.cavernLayer = t, w.onDie = () => {
      let M = 4 + t * 2;
      WD.shootLoot(M, t * 0.1), S.dead || (S.hp = Math.min(100, S.hp + 8));
      let A = WD.recordDrillProgress({ kill: true });
      A && BW.note(`DRILL UNLOCKED: ${A.mk} ${A.name}!`, 4);
    }, mfe.push(w), RM.monsters.push(w));
  }
}
function damageTarget(target) {
  if (!(!PROP_KITS || !PROP_KITS.alive || RM.detonating > 0)) {
    RM.nukeHp = Math.max(0, RM.nukeHp - Math.max(12, target)), U7 = 0.25, snd.play("core_hit", 0.85, 0.85 + R() * 0.25), S.shake = Math.max(S.shake || 0, 1.4);
    for (let t = 0; t < 18; t++) awardAndBurst.set((R() - 0.5) * 0.02, (R() - 0.1) * 0.02, (R() - 0.5) * 0.02), M.emit(PROP_KITS.p.clone(), awardAndBurst, 0.35 + R() * 0.4, 0.6 + R() * 0.8, [1, 0.35 + R() * 0.5, 0.1], 0.98);
    RM.nukeHp <= 0 && triggerDetonation();
  }
}
function triggerDetonation() {
  return RM.detonating > 0 || !S.F.b ? false : (RM.detonating = 6, RM.detonateBody = S.F.b, PROP_KITS && (PROP_KITS.alive = false), pfe = 0, WD.sfx.meltdown(1), S.shake = Math.max(S.shake || 0, 4.5), BW.note(`CORE MELTDOWN \u2014 DETONATING ${S.F.b.name.toUpperCase()}!`, 6), true);
}
function rot() {
  if (z7 || !AR.ready) return;
  z7 = true, propMat && (propMat.gun.visible = false, propMat.beam.visible = false);
  let e = addWeaponToInv(13, 2, false);
  e >= 0 && M.gun && (S.gun = true, M.gun.pickSpecial(e)), BW.note("GIANT CENTER GUN ACQUIRED: BLACK HOLE RIPPER!", 4.2);
}
function makeWeatherPool() {
  wxGeo = new THREE.BufferGeometry(), wxPos = new Float32Array(WX_COUNT * 3), wxVel = new Float32Array(WX_COUNT * 3), wxPhase = new Float32Array(WX_COUNT), wxGeo.setAttribute("position", new THREE.BufferAttribute(wxPos, 3)), wxMat = new THREE.PointsMaterial({ color: "#ffffff", map: sparkTex(), size: 0.75, transparent: true, opacity: 0.82, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }), wxPoints = new THREE.Points(wxGeo, wxMat), wxPoints.frustumCulled = false, wxPoints.visible = false, root.add(wxPoints);
}
function propGlowMesh(e, t, n) {
  let o = e === "volcanic_hell" || e === "lake_of_fire" || e === "nuke_hell_core";
  wxPoints.visible = true, wxMat.color.set(o ? "#ff5518" : e === "glowworm_grotto" ? "#68d8ff" : e === "bio_jungle" ? "#70ffe0" : t?.light || "#ffd890"), wxMat.size = o ? 0.85 : e === "sunshaft_cave" ? 0.45 : 0.65, wxMat.opacity = o ? 0.88 : 0.72;
  for (let i = 0; i < WX_COUNT; i++) {
    let s = n() * TAU, a = Math.sqrt(n()) * roomR * 0.86;
    wxPos[i * 3] = Math.cos(s) * a, wxPos[i * 3 + 1] = n() * roomH, wxPos[i * 3 + 2] = Math.sin(s) * a, wxPhase[i] = n() * TAU, o ? (wxVel[i * 3] = (n() - 0.5) * 3.2, wxVel[i * 3 + 1] = 4.5 + n() * 8.5, wxVel[i * 3 + 2] = (n() - 0.5) * 3.2) : (wxVel[i * 3] = (n() - 0.5) * 1.4, wxVel[i * 3 + 1] = (n() - 0.5) * 1.1, wxVel[i * 3 + 2] = (n() - 0.5) * 1.4);
  }
  wxGeo.attributes.position.needsUpdate = true;
}
function buildLayerRoom(key, idx, n, o = null, was = null) {
  let list = layersFor(key), layer = list[clamp(idx | 0, 0, list.length - 1)];
  if (!layer) return null;
  bodyKey = key, RM.layerIdx = layer.idx, RM.layer = layer, RM.biome = biomeFor(key, layer.idx), roomR = 50, roomH = 60, propMeshes = null, PROP_KITS = null, propMat = null, RM.nukeGroup = null;
  let big = layer.idx === 9, c = was || carveCity(n, layer.idx, o === null ? .035 : .175); if (!c) { RM.layerIdx = -1; RM.layer = null; return null; } hole = c, setAnchor(localV.set(c.x, c.y, c.z).setLength(Math.hypot(c.x, c.y, c.z) - CL.MID / 1e3)), cutAt = -1;
  let s = rng(hashStr(key + ":cav:" + layer.idx)), cs = hashStr(key + layer.idx + ":" + Math.round(c.x * 1e3) + "," + Math.round(c.y * 1e3) + "," + Math.round(c.z * 1e3)), st = null; if (!big && M.ship?.tpl) { st = M.ship.tpl.clone(true); st.traverse(x => { if (x.material?.isShaderMaterial) x.visible = false; }); }
  iot(), oRe(pg), om.length = 0, closeRoom(), UC.open(root, cs, layer.idx, key, big, st), ruins(false), cityLights(big);
  return big && _v1(RM.biome, layer, s), propGlowMesh(RM.biome, layer, s), MAX_MONSTERS(key, layer.idx, s), RM.roomOpen = true, S.inRoom = true, root.visible = true, layer;
}
function applyRoomTint(e, layer, dt) {
  if (!layer) return;
  let o = false, k = 1 - Math.exp(-dt * 3.5), D = DG.D.dark, lk = UC.UC.look; if (!lk) return;
  _c1.setRGB(lk.haze[0] * .8, lk.haze[1] * .8, lk.haze[2] * .8), _c2.setRGB(...lk.a), _c3.setRGB(lk.haze[0] * 2.4, lk.haze[1] * 2.4, lk.haze[2] * 2.4), D && (D.col[0] += (_c1.r - D.col[0]) * k, D.col[1] += (_c1.g - D.col[1]) * k, D.col[2] += (_c1.b - D.col[2]) * k, D.ringC[0] += (_c2.r - D.ringC[0]) * k, D.ringC[1] += (_c2.g - D.ringC[1]) * k, D.ringC[2] += (_c2.b - D.ringC[2]) * k, D.ring = 0, D.fog = 46e-4, D.fill = Math.max(D.fill || 0.35, o ? 0.36 : 0.34)), world?.scene?.fog && world.scene.fog.color.lerp(_c1, clamp(dt * 4, 0, 0.65)), world?.amb && (ambTinted || (ambSaved = { c: world.amb.color.clone(), i: world.amb.intensity }, ambTinted = true), world.amb.color.lerp(_c3, clamp(dt * 3, 0, 0.5)), world.amb.intensity = Math.max(world.amb.intensity, 3));
}
function restoreTint() {
  ambTinted && ambSaved && world?.amb && (world.amb.color.copy(ambSaved.c), world.amb.intensity = ambSaved.i), ambTinted = false;
}
function YX() {
  RM.roomOpen = false, S.inRoom = false, RM.layerIdx = -1, RM.layer = null, RM.biome = "", RM.nukeGroup = null, manualLayer = -1, nukeForced = false, propMeshes = null, PROP_KITS = null, propMat = null, syncTargetWorldPos(), closeRoom(), oRe(pg), UC.close(), hole = null, root && (root.visible = false), lastAutoIdx && lastAutoIdx.classList.add("off"), restoreTint();
}
function enterLayer(idx) {
  if (!root) return null;
  let key = S.F.b?.key || "earth", clamped = clamp(idx | 0, 0, 9);
  manualLayer = clamped;
  let pos = S.man?.pos || M.camF;
  if (!pos) return null;
  let layer = buildLayerRoom(key, clamped, pos.clone());
  if (!layer) return null;
  if (S.man?.pos) {
    let s = localToBody(0, 0.6, 20, new V());
    S.man.pos.copy(s), S.man.v.set(0, 0, 0), S.man.vz = 0, S.man.air = false;
    let a = localToBody(0, 1.5, 0, ensureNuke).sub(s), r = s.clone().normalize();
    a.addScaledVector(r, -a.dot(r)), a.lengthSq() > 1e-8 && S.man.h.copy(a.normalize()), S.man.pitch = 0;
  }
  return BW.note(`L${clamped + 1} \xB7 ${layer.name.toUpperCase()}`, 3), FL.FL.onLayerEnter?.(clamped, layer), layer;
}
function showNuke(on = true) {
  return nukeForced = !!on, nukeForced && RM.layerIdx !== 9 && root && enterLayer(9), RM.nukeGroup;
}
function hitRay(origin, dir, maxDist = 180) {
  if (!RM.roomOpen || !PROP_KITS?.alive) return null;
  ensureNuke.copy(PROP_KITS.p).sub(origin).multiplyScalar(1e3);
  let proj = ensureNuke.dot(dir);
  return proj < 0 || proj > maxDist ? null : ensureNuke.lengthSq() - proj * proj <= PROP_KITS.r * PROP_KITS.r ? (damageTarget(35), { kind: "nuke", dist: proj, killed: RM.nukeHp <= 0, gems: 0 }) : null;
}
function dot() {
  if (lastAutoIdx || typeof document > "u") return;
  let e = document.createElement("style");
  e.textContent = '#nuke-hud{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:7;pointer-events:none;text-align:center;font:800 11px/1.3 "JetBrains Mono",monospace;color:#ffe6e6;background:rgba(28,4,8,.9);border:1px solid rgba(255,46,46,.78);border-radius:7px;padding:7px 16px;min-width:250px;box-shadow:0 4px 24px rgba(255,20,20,.32)}#nuke-hud.off{display:none}#nuke-hud b{display:block;font-size:12px;letter-spacing:.12em;color:#ff4b4b}#nuke-hud u{display:block;height:6px;margin:5px 0 3px;background:rgba(255,255,255,.14);border-radius:3px;overflow:hidden;text-decoration:none}#nuke-hud i{display:block;height:100%;background:linear-gradient(90deg,#ff1e1e,#ffae2b);transition:width .12s}#nuke-hud small{display:block;font-size:9.5px;color:#ffd0b0;letter-spacing:.06em}body:has(#nuke-hud:not(.off)) #core-hud{display:none!important}body:has(#nuke-hud:not(.off)) #nv{top:86px!important}', document.head.append(e), lastAutoIdx = Object.assign(document.createElement("div"), { id: "nuke-hud", className: "off" }), lastAutoIdx.innerHTML = "<b>\u2622 PLANETARY CORE NUKE</b><u><i></i></u><small>SHOOT THE NUKE TO DETONATE THIS WORLD \xB7 GRAB THE CENTER GUN!</small>", document.body.append(lastAutoIdx);
}
function init(h, w) {
  hud = h, world = w, root = new THREE.Group(), root.visible = false, root.frustumCulled = false, pg = new THREE.Group(), pg.frustumCulled = false, root.add(pg), w.scene.add(root), w.hide.push(root), makeRoomShell = [];
  for (let a = 0; a < 4; a++) {
    let r = new THREE.PointLight(16777215, 0, 80, 1.4);
    r.visible = false, root.add(r), makeRoomShell.push(r);
  }
  makeWeatherPool(), dot(), BW.B.onBreakthrough = (a, r, l) => {
    let c = S.F.b?.key || "earth";
    manualLayer = -1; if (RM.roomOpen) YX(); if (buildLayerRoom(c, a, r, l)) { let m = S.man; t1u.copy(m.pos).normalize(); m.h.copy(_north).negate(); m.h.addScaledVector(t1u, -m.h.dot(t1u)).normalize(); m.pitch = -.62; }
  };
  let d = mpx.floor;
  mpx.floor = (a, r) => {
    let l = d ? d(a, r) : r;
    if (!RM.roomOpen || !hasAnchor) return l;
    if (!inCity(a)) return l; let c = cityLoc(a), mine = S.man?.pos && a.distanceToSquared(S.man.pos) < 4e-6, f = CL.floorAt(UC.UC.P, c.x, c.y, c.z, .7 + (mine ? clamp(lastY - c.y, 0, 4) : 0)); return f.top <= CL.LAVA && c.y < CL.LAVA - 8 ? l : Math.max(l, lengthAt(a, f.top));
  };
  let w0 = mpx.walls, i0 = mpx.inside, r0 = mpx.wallRay, k0 = mpx.struck; mpx.walls = (m, up, from, hh) => { let n = w0?.(m, up, from, hh); if (S.noclip || BW.B.drill || !inCity(m.pos)) return n; let c = cityLoc(m.pos), o = { x: c.x, y: c.y, z: c.z }, h = CL.pushOut(UC.UC.P, o); if (!h) return n; let len = m.pos.length(); localToBody(o.x, o.y, o.z, m.pos); h.ceil ? m.vz > 0 && (m.vz = 0) : m.pos.setLength(len); return new V().addScaledVector(_east, h.x).addScaledVector(_north, h.z); };
  mpx.inside = p => i0?.(p) || inCity(p) && !!CL.solidAt(UC.UC.P, ...Object.values(cityLoc(p)));
  mpx.cityLit = () => !!S.man?.pos && inCity(S.man.pos);
  mpx.cityRock = p => inCity(p) && !!CL.solidAt(UC.UC.P, ...Object.values(cityLoc(p)));          // the drill bites into a city as into rock
  let o2 = mpx.drones, i = mpx.dhit, s = mpx.blast;
  mpx.drones = () => {
    let a = o2 ? o2() : [];
    return RM.roomOpen && PROP_KITS?.alive ? [...a, PROP_KITS] : a;
  }, mpx.dhit = (a, r, l) => {
    if (a?.roomNuke) {
      let c = r === 12 ? 180 : r === 2 || r === 26 ? 95 : r === 15 ? 85 : r === 24 ? Math.max(40, l) : 18 * (l || 1);
      damageTarget(c);
      return;
    }
    return i?.(a, r, l);
  }, mpx.blast = (prevDhit, r, o) => {
    if (RM.roomOpen) {
      hurtCity(prevDhit, r, o);
      PROP_KITS?.alive && prevDhit.distanceTo(PROP_KITS.p) * 1e3 < r + PROP_KITS.r && damageTarget(Math.max(45, o * 1.4));
      let c = _c1.set(RM.layer?.light || "#ff7a30");
      burst(prevDhit.clone(), prevDhit.clone().normalize().multiplyScalar(12), { n: 18, size: 0.42, speed: 18, mix: [6, 1], glow: 0.35, tint: [c.r, c.g, c.b] });
    }
    s?.(prevDhit, r, o);
  };
}
function update(dt) {
  if (!root) return;
  if (clock += dt, T.value = clock % 1e3, uTime.value = clock % 1e3, RM.detonating > 0 && (RM.detonating -= dt, S.shake = Math.max(S.shake || 0, 2.2 + (6 - Math.max(0, RM.detonating)) * 0.8), (pfe -= dt) <= 0 && (pfe = Math.max(0.28, RM.detonating * 0.14), WD.sfx.meltdown(1 - clamp(RM.detonating / 6, 0, 1)), flash([1, 0.16, 0.08], 0.35, 0.25)), lastAutoIdx && (lastAutoIdx.classList.remove("off"), lastAutoIdx.querySelector("b").textContent = `\u2622 DETONATING ${(RM.detonateBody?.name || "WORLD").toUpperCase()} IN ${Math.max(0, RM.detonating).toFixed(1)}s!`, lastAutoIdx.querySelector("i").style.width = `${clamp(RM.detonating / 6, 0, 1) * 100}%`, lastAutoIdx.querySelector("small").textContent = "BRACE FOR PLANETARY ANNIHILATION!"), RM.detonating <= 0)) {
    let layer = RM.detonateBody || S.F.b;
    RM.detonating = 0, RM.detonateBody = null, YX(), layer && !layer.gone && detonateCore(layer);
    return;
  }
  let t = S.F.b;
  if (!t || !S.F.rot) {
    RM.roomOpen && YX();
    return;
  }
  t.key !== bodyKey && bodyKey && RM.roomOpen && YX();
  if (!RM.roomOpen && S.mode === 'WALK' && (S.under || 0) > 60 && (lookT -= dt) < 0) { lookT = .4; let c = S.man?.pos && cityHole(S.man.pos); c && buildLayerRoom(t.key, CL.cityOf(c.seed, c.r), S.man.pos.clone(), null, c); }          // a friend dug this one, or you came back to it
  let n = S.under || 0;
  if (RM.roomOpen && hasAnchor && S.man?.pos) {
    let o = S.man.pos.distanceTo(_anchor) * 1e3;
    if (n < 4 || o > 260) {
      YX();
      return;
    }
  }
  if (RM.roomOpen) {
    ensureNuke.copy(_anchor).sub(M.camF), toW(ensureNuke, root.position).multiplyScalar(1e3), root.quaternion.copy(t.q).multiply(_roomQ);
    tot(M.camF, eyeL); ruins(true); for (let p of UC.update(dt, clock, eyeL, innerHeight / 2 / Math.tan((M.cam?.fov || 75) * Math.PI / 360) * (M.R?.getPixelRatio?.() || 1))) { let at = localToBody(p.x, CL.LAVA + 2, p.z, new V()); snd.play('boom_deep2', .6, .8); burst(at, at.clone().normalize().multiplyScalar(30), { n: 26, size: .8, speed: 26, mix: [6, 1], glow: .6, tint: UC.UC.look.melt }); S.shake = Math.max(S.shake || 0, 1.2); }
    if (S.man?.pos && S.mode === 'WALK') { let c = cityLoc(S.man.pos); lastY = c.y; if (c.y < CL.LAVA + 1.2 && c.y > CL.LAVA - 6 && !BW.B.drill && !I.lmb && !I.hold.fire && S.man.vz <= 0) { S.man.vz = Q1.apex(Q1.footG(S.F.b.g, S.F.b.R), 130); S.man.air = true; snd.play('car_launch', .9, .7); S.shake = Math.max(S.shake || 0, 1.5); burst(S.man.pos.clone(), S.man.pos.clone().normalize().multiplyScalar(20), { n: 30, size: .4, speed: 16, mix: [1, 6], glow: 1, tint: UC.UC.look.melt }); } }          // the gold throws you back up
    for (let o = 0; o < nukeState.length; o++) {
      let i = nukeState[o];
      localToBody(i.lx, i.ly, i.lz, i.p);
    }
    PROP_KITS && localToBody(0, 12, 0, PROP_KITS.p), propMat && !z7 && S.mode === "WALK" && S.man?.pos && localToBody(propMat.lx, propMat.ly, propMat.lz, awardAndBurst).distanceTo(S.man.pos) * 1e3 < 5.5 && rot(), applyRoomTint(RM.biome, RM.layer, dt);
    for (let o = 0; o < om.length; o++) om[o](clock, dt);
    if (U7 > 0 && propMeshes ? (U7 = Math.max(0, U7 - dt), propMeshes.scale.setScalar(1 + U7 * 0.45)) : propMeshes && propMeshes.scale.setScalar(1), lastAutoIdx && RM.detonating <= 0) {
      let o = RM.layerIdx === 9 && S.ui !== false && !document.body.classList.contains("hud-hidden");
      if (lastAutoIdx.classList.toggle("off", !o), o) {
        let i = Math.round(RM.nukeHp / RM.nukeMaxHp * 100);
        lastAutoIdx.querySelector("b").textContent = `\u2622 ${(t.name || "CORE").toUpperCase()} CORE NUKE \xB7 ${i}%`, lastAutoIdx.querySelector("i").style.width = `${i}%`, lastAutoIdx.querySelector("small").textContent = z7 ? "SHOOT THE GIANT NUKE TO DETONATE THIS WORLD!" : "WALK TO THE STEEL WEAPONS DAIS FOR THE GIANT CENTER GUN \xB7 SHOOT THE NUKE TO DETONATE!";
      }
    }
    if (wxPoints?.visible) {
      let ix = roomR * 0.86;
      for (let i = 0; i < WX_COUNT; i++) {
        let s = i * 3;
        wxPos[s] += wxVel[s] * dt + Math.sin(clock * 1.4 + wxPhase[i]) * 0.7 * dt, wxPos[s + 1] += wxVel[s + 1] * dt, wxPos[s + 2] += wxVel[s + 2] * dt, wxPos[s + 1] < 0 ? wxPos[s + 1] += roomH : wxPos[s + 1] > roomH && (wxPos[s + 1] -= roomH), wxPos[s] > ix ? wxPos[s] = -ix : wxPos[s] < -ix && (wxPos[s] = ix), wxPos[s + 2] > ix ? wxPos[s + 2] = -ix : wxPos[s + 2] < -ix && (wxPos[s + 2] = ix);
      }
      wxGeo.attributes.position.needsUpdate = true;
    }
  }
}
const at = (x, y, z) => localToBody(x, y, z, new V()), where = p => ({ ...cityLoc(p) }), shut = () => YX();          // for the tests
export { at, where, shut, RM, biomeFor, enterLayer, hitRay, init, showNuke, triggerDetonation, update };
