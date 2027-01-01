// main.js v1.2 - MegaMan Galaxy. State, flight, landing, walking, spacewalks, cameras.
import * as THREE from 'three';
import { Shade, Edge } from './finish.js'; import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'; import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'; import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'; import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as EP from './ephem.js'; import { bodies, list, diff, baseRadius, dirOf, latOf, lonOf } from './ephem.js'; import { C as CITY } from './city.js'; import { Q, makeDetail, setAniso, tex, net } from './planet.js'; import { loadStars, cat, GC, NGP, GCD } from './sky.js'; import { World, alignStars } from './world.js'; import { Near } from './near.js'; import { Sats } from './sats.js'; import { Ship, Cockpit, REST, K as SK, DIM } from './ship.js';
import * as geo from './geo.js'; import * as snd from './audio.js'; import * as BW from './burrow.js'; import * as F from './fmt.js'; import * as log from './log.js'; import { I, init as initInput, axis } from './input.js'; import { Hud, $, size as ovSize, resolvePlace } from './hud.js'; import { AU, LY, C } from './data.js'; import { Marks } from './wheels.js'; import * as DG from './dig.js'; import * as AR from './arsenal.js'; import { Gun } from './gun.js'; import * as Q1 from './quake.js'; import { cv } from './cvar.js'; import { on as held, label } from './cmd.js'; import * as WP from './warp.js'; import * as BN from './burn.js'; import * as OC from './ocean.js'; import * as IM from './impact.js'; import * as BU from './bust.js'; import * as SR from './streets.js'; import * as NYC from './nyc.js'; import { verdict, wallVerdict, isRam, isCrash, ramEnds, SOFT, BUST, RAMBUST } from './crater.js'; import * as FR from './frame.js'; import { start as GFX } from './gfx.js';
export const VERSION = __VERSION__; // from package.json, put in by tools/build.mjs
const V = THREE.Vector3, QU = THREE.Quaternion, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, lerp = THREE.MathUtils.lerp, ex = (dt, k) => 1 - Math.exp(-dt * k);
const X = new V(1, 0, 0), Y = new V(0, 1, 0), Z = new V(0, 0, 1), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), t5 = new V(), qa = new QU(), qb = new QU(), m4 = new THREE.Matrix4(), eu = new THREE.Euler();
const qs = new URLSearchParams(location.search), touch = qs.has('touch') || (matchMedia('(pointer:coarse)').matches && !matchMedia('(pointer:fine)').matches), low = qs.has('low') || ((touch || !GFX.r_detail) && !qs.has('high')); I.touch = touch; if (touch) document.body.classList.add('touch');
if (low) Object.assign(Q, { steps: 8, sky: 10, maxTiles: 230, sse: 1.35, perFrame: 2, imgPar: 5, dir: 'tex/s/' }); if (low) Object.assign(CITY, { r: 1.2, near: .35, n: 4, cap: 6000 });

// ------------------------------------------------------------------ renderer
const canvas = $('#gl'); const R = FR.renderer(canvas, qs.has('logz')); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.autoClear = true; R.info.autoReset = false; setAniso(Math.min(low ? 4 : 8, R.capabilities.getMaxAnisotropy()));
const cam = new THREE.PerspectiveCamera(60, 1, .05, 2e16); let pr = 1, prMax = 1, comp, bloom, W = 1, H = 1; let world, near, ship, cock, pilot, sats, hud, marks, gun; export const mpx = { ships: () => [], pilot: () => null, foot: () => [], hulls: () => [], drones: () => [], dhit: () => { }, close: () => false, parked: () => null, steal: () => { }, fire: () => { }, hit: () => { }, self: () => { } };   // filled in by mp.js
function resize() { W = innerWidth; H = innerHeight; prMax = Math.min(devicePixelRatio || 1, 1.25) * (+qs.get('scale') || 1) * cv.r_scale; pr = Math.min(pr || prMax, prMax); cam.aspect = W / H; cam.updateProjectionMatrix(); R.setPixelRatio(pr); R.setSize(W, H, false); comp?.setPixelRatio(pr); comp?.setSize(W, H); ovSize(W, H, low && !touch ? 1 : devicePixelRatio || 1); }

// ------------------------------------------------------------------ state
export const S = {
  mode: 'TITLE', view: 3, F: { b: null, rot: false }, pos: new V(), q: new QU(), vel: new V(), k: 0, up: 0, side: 0, boost: 0, warp: 0, cruise: false, wx: 0, wy: 0, bank: 0, near: 1e9, nearB: null, nearD: new V(), nav: null, navAlt: 1e9, speed: 0, target: null, ap: null, land: null, liftT: 0, vis: new QU(), camQ: new QU(), zoom: 20, lookY: 0, lookP: 0, ms: Date.now(), rate: 1, time: 0, oz: false, borders: true, labels: true, ui: true, outfit: 'suit', auto: true, wasS: 0, contact: 0, fade: 1, drive: 0, heading: new V(0, 0, 1), shake: 0,
  man: { pos: new V(), h: new V(0, 0, 1), pitch: 0, v: new V(), vz: 0, air: false, jh: false, q: new QU(), vel: new V(), view: 3, dir: new V(0, 0, 1), rootQ: new QU(), dist: 4.6, body: new QU(), face: new V(0, 0, 1), mv: 0 }, vt: new V(), vy: 0, h: 0, ws: 0, wr: 0, skid: 0, burn: 0, slip: 0, lat: 0, imp: 0, loose: 0, lev: null, kick: new V(), sus: 0, susV: 0, gPrev: null, gun: true, hp: 100, shipView: 3,
  hop: null, grab: null, rec: null, jp: {}, jet: false, where: null, whereT: 0, aim: null, aimT: 0, seenOut: false,
};
const toW = (v, o) => S.F.rot ? o.copy(v).applyQuaternion(S.F.b.q) : o.copy(v), toF = (v, o) => S.F.rot ? o.copy(v).applyQuaternion(S.F.b.qInv) : o.copy(v); const fq = () => S.F.rot ? S.F.b.q : qid, qid = new QU();
const relTo = (b, p, o) => { diff(S.F.b, b, o); return o.add(toW(p, t5)); };          // position p (frame km) as seen from body b, space axes
function setFrame(b, rot) {
  const o = S.F, n = { b, rot }; if (o.b === b && o.rot === rot) return; const d = o.b ? diff(o.b, b, new V()) : new V(), oq = (o.rot ? o.b.q : qid).clone(), ni = (rot ? b.qInv : qid).clone(); const P = p => { p.applyQuaternion(oq).add(d).applyQuaternion(ni); }, QQ = q => q.premultiply(oq).premultiply(ni).normalize(), D = v => v.applyQuaternion(oq).applyQuaternion(ni);
  if (S.stand) D(S.man.h); P(S.pos); QQ(S.q); QQ(S.camQ); QQ(S.vis); D(S.vel); if (S.ap?.last) S.ap.last = null; S.F = n;
}
const isPl = b => b && !b.gone && (b.type === 'planet' || b.type === 'moon'), small = b => b && (b.type === 'sat' || b.type === 'craft'); const solid = b => b && (isPl(b) || b.type === 'star');
function soi(b) { if (b.soi) return b.soi; if (!b.parent) return 1e30; const a = diff(b, b.parent, t4).length(), m = b.parent.gm || b.parent.g * 1e-3 * b.parent.R ** 2; return b.soi = Math.min(a * .35, Math.max(b.R * 12, a * Math.pow((b.gm || 1) / m, .4))); }
function chooseFrame() {
  const f = S.F.b; if (small(f) && !S.nuke) { const d = toW(S.pos, t1).length(); if (d < 40) return; setFrame(f.parent, false); }
  let star = null, sd = 1e40; for (const b of list) if (b.root === b) { const d = relTo(b, S.pos, t1).length(); if (d < sd) { sd = d; star = b; } } let best = star; for (const ty of ['planet', 'moon']) for (const b of list) if (b.type === ty && b.root === star && (b.parent === best || (ty === 'moon' && b.parent === best))) { if (relTo(b, S.pos, t1).length() < soi(b)) { best = b; break; } }
  const d = relTo(best, S.pos, t1).length() / best.R, was = S.F.b === best && S.F.rot, lim = best.R < 60 ? 14 : best.type === 'star' ? 1.35 : 2; setFrame(best, best.type !== 'bh' && !best.gone && d < (was ? lim * 1.3 : lim));
  if (S.nuke) return; const g = S.target?.b; const cand = small(g) ? [g] : []; for (const b of sats.live) if (b !== g) cand.push(b); for (const b of cand) if (b.root === star && relTo(b, S.pos, t1).length() < (b === g ? 14 : 6)) { setFrame(b, true); S.vel.set(0, 0, 0); if (S.mode === 'FLY' && !S.ap) hud.toast('Orbit matched', b.speed ? `You and ${b.name} are now flying together at ${F.num(b.speed * 3600)} km/h. Press ${label('eva')} to float over to it.` : `You are drifting along with ${b.name}. Press ${label('eva')} to float over to it.`); break; }
}
function measure() {                                      // nearest thing sets how fast "fast" is
  let m = 1e40, mb = null; const root = S.F.b.root; S.nav = null; let nv = 1e40; for (const b of list) { if (small(b) || b.gone) continue; if (b.root !== root && b.root !== b) continue; const d0 = relTo(b, S.pos, t1).length(), d = d0 - (b.type === 'bh' ? b.R * 1.6 : b.R); if (d < m) { m = d; mb = b; } if (b.root === root && b.type !== 'bh' && d0 < soi(b) && d0 / b.R < nv && (d0 < b.R * 60)) { nv = d0 / b.R; S.nav = b; } if (b.key === 'saturn' && d0 < 3e5) { toRing(b, t1); if (S.ringR > 74000 && S.ringR < 141000) m = Math.min(m, Math.abs(S.ringH) * 1.6 + 2.5); } }
  if (S.nav) { const b = S.nav, r = relTo(b, S.pos, t1); const f = t2.copy(r).applyQuaternion(b.qInv); S.lat = latOf(f); S.lon = lonOf(f); const p = world.planets.get(b), dc = r.length(); S.ground = dc < b.R * 1.4 && p ? p.ground(f, undefined, S.mode === 'WALK' || S.mode === 'EVA' ? 0 : WIDE) : baseRadius(b, t3.copy(f).normalize()); S.navAlt = dc - S.ground; if (mb === b) m = Math.max(0, S.navAlt); } else S.navAlt = 1e30; let nb = small(S.F.b) ? S.F.b : mb;
  if (small(S.F.b)) m = Math.min(m, Math.max(.002, S.pos.length() - S.F.b.R)); else if (small(S.target?.b) && S.target.b.root === root) { const d = Math.max(.05, relTo(S.target.b, S.pos, t1).length()); if (d < m) { m = d; nb = S.target.b; } }
  if (nb) relTo(nb, S.pos, S.nearD).negate(); if (m > 1e4 * LY) { diff(S.F.b, bodies.sun, t2).add(toW(S.pos, t1)); for (const g of world.sky.far) { const u = g.userData; t1.copy(u.gal).multiplyScalar(LY).sub(t2); const d = Math.max(u.size * .03, t1.length() / LY - u.size * .3) * LY; if (d < m) { m = d; mb = u; S.nearD.copy(t1); } } }
  S.nearD.normalize(); S.near = m; S.nearB = mb;
}
function toRing(b, r) { t2.copy(r).applyQuaternion(b.qInv); S.ringH = t2.y; S.ringR = Math.hypot(t2.x, t2.z); }
const WARP_T = 10, WARP_K = 3, WARP_IN = 1.2, TOP = 3e5 * LY;             // seconds of held boost to reach full speed, top speed and top closing speed in "distances to the nearest thing" per second
const pace = (boost) => { const sat = small(S.F.b); const f0 = sat ? .006 : .12, f1 = sat ? .06 : .9; return Math.min(TOP, lerp(Math.max(f0, S.near * .1), Math.max(f1, S.near * warpK()), boost)); };
const warpK = () => { const k = lerp(.42, WARP_K, S.warp * S.warp), c = toW(fwdOf(S.q, t1), t1).dot(S.nearD); return lerp(k, Math.min(k, WARP_IN), sm(c, .3, .9)); };   // ease off when the nearest thing is dead ahead
const fwdOf = (q, o) => o.set(0, 0, -1).applyQuaternion(q);
function lookQ(dir, up, o) { t3.crossVectors(dir, up); if (t3.lengthSq() < 1e-8) t3.crossVectors(dir, Math.abs(dir.y) < .9 ? Y : X); t3.normalize(); t4.crossVectors(t3, dir); m4.makeBasis(t3, t4, t2.copy(dir).negate()); return o.setFromRotationMatrix(m4); }
const upF = o => { if (small(S.F.b) || S.F.b !== S.nav) { return S.nav ? toF(relTo(S.nav, S.pos, o).normalize(), o) : null; } return o.copy(S.pos).normalize(); };   // "up" in frame axes

// ------------------------------------------------------------------ flying
const wrapPi = a => a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a;
const kx = () => cv.sensitivity / 3 * cv.m_yaw / .022, ky = () => cv.sensitivity / 3 * cv.m_pitch / .022;          // 1 at the default settings. A negative m_pitch flies like a plane
function mouseTurn(dt, sens) { const mx = I.mx * sens * kx(), my = I.my * sens * ky(); I.mx = I.my = 0; return [mx, my]; }
function fly(dt) {
  let a = axis(), man = a.fwd || a.up || a.roll;
  measure(), S.ap && (a.fwd || a.up) && (S.ap = null, hud.toast("Autopilot off", "You have the controls.")), S.land && (a.fwd > 0 || a.up > 0) && (S.land = null);
  let [mx, my] = mouseTurn(dt, 16e-4), free = I.free || S.ap || S.land || S.stand;
  S.stand ? (standAim(mx * 1.375, my * 1.375), S.lookY = S.lookP = S.wx = S.wy = 0) : free ? (S.lookY = S.view === 1 ? clamp(S.lookY - mx * 1.1, -2.7, 2.7) : wrapPi(S.lookY - mx * 1.1), S.lookP = clamp(S.lookP - my * 1.1, -1.54, 1.54), S.wx = S.wy = 0) : (S.lookY *= 1 - ex(dt, 5), S.lookP *= 1 - ex(dt, 5), S.wy += (-mx / Math.max(dt, 4e-3) - S.wy) * ex(dt, 13), S.wx += (-my / Math.max(dt, 4e-3) - S.wx) * ex(dt, 13));
  let yaw = (free ? 0 : clamp(S.wy, -3.2, 3.2)) - a.side * 0.85, pit = free ? 0 : clamp(S.wx, -3, 3);
  S.yawR = lerp(S.yawR || 0, yaw, ex(dt, 9)), S.pitR = pit, !S.ap && !S.land && (qa.setFromEuler(eu.set(pit * dt, S.yawR * dt, S.stand ? 0 : -a.roll * 1.5 * dt, "YXZ")), S.q.multiply(qa).normalize());
  let up = upF(new V());
  if (up && !a.roll && !S.ap && !S.land && S.nav && !S.nav.d.bh) {
    let w = sm(-S.navAlt / S.nav.R, -0.9, -0.25);
    if (w > 0) {
      t1.copy(X).applyQuaternion(S.q), t2.copy(Y).applyQuaternion(S.q);
      let e = Math.atan2(t1.dot(up), t2.dot(up)), fz = Math.abs(fwdOf(S.q, t3).dot(up));
      qa.setFromAxisAngle(Z, -e * ex(dt, 1.7) * w * (1 - fz ** 6)), S.q.multiply(qa);
    }
  }
  if (!a.roll && !S.ap && !S.land && !S.stand) {
    let b = bodies.gnosis;
    if (b && !b.gone && b.root === S.F.b.root) {
      let d = relTo(b, S.pos, t1).length() / b.R, w = (1 - sm(d, 30, 50)) * sm(d, 1.7, 2.4);
      if (w > 0) {
        let c = crown(t3);
        t1.copy(X).applyQuaternion(S.q), t2.copy(Y).applyQuaternion(S.q);
        let e = Math.atan2(t1.dot(c), t2.dot(c)), fz = Math.abs(fwdOf(S.q, t1).dot(c));
        qa.setFromAxisAngle(Z, -e * ex(dt, 1.7) * w * (1 - fz ** 6)), S.q.multiply(qa);
      }
    }
  }
  S.stand && up && S.nav && S.navAlt < S.nav.R * 0.3 && !S.ap && !S.land && (lookQ(headingOf(up).clone(), up, qb), S.q.slerp(qb, ex(dt, 1.6))), S.bank += (clamp(S.yawR * 0.42, -0.75, 0.75) - S.bank) * ex(dt, 4.5), S.cruise && a.fwd < 0 && (S.cruise = false);
  let c2 = S.cruise ? 1 : a.fwd < 0 ? a.fwd * 0.5 : a.fwd, u = a.boost && c2 > 0 ? 1 : 0;
  S.wasB = u, S.boost += (u - S.boost) * ex(dt, u ? 2.2 : 3), S.warp = u && !S.ap && !S.land && !S.stand ? Math.min(1, S.warp + dt / WARP_T) : S.warp * (1 - ex(dt, 3));
  let h = S.k;
  S.k += (c2 - S.k) * ex(dt, c2 ? 2.6 : 2.1), Math.abs(S.k) < 2e-3 && (S.k = 0), c2 > 0 && h < 0.02 && snd.play("ignite", 0.35, 0.8), !c2 && S.wasS > 0.5 && snd.play("cut", 0.5), S.wasS = c2, S.up += (a.up - S.up) * ex(dt, 4);
  let up2 = false;
  if (S.ap ? (autopilot(dt, up), up2 = true) : S.land && (landing(dt, up), up2 = true), !up2) {
    let m = pace(S.boost);
    if (t1.copy(Y).applyQuaternion(S.q), up && S.nav && S.navAlt < S.nav.R && t1.copy(up), fwdOf(S.q, t2).multiplyScalar(m * S.k).addScaledVector(t1, S.up * Math.max(m * 0.55, 0.03)), S.liftT > 0 && (S.liftT -= dt, t2.addScaledVector(up || t1, 0.024 * sm(S.liftT, 0, 0.8))), up && solid(S.nav) && !IM.diving(up)) {
      let g = t2.dot(up), hard = a.fwd > 0 || S.cruise, v = -(Math.max(0, S.navAlt - 36e-4) * (hard ? 2.4 : 1.1) + (hard ? 0.05 : 45e-4));
      g < v && t2.addScaledVector(up, v - g);
    }
    if (S.vel.lerp(t2, ex(dt, S.loose && !a.fwd && !a.up && !a.side && !S.cruise ? 1.2 : 5)), S.warp > 0.02) {
      let g = toW(S.vel, t1).dot(S.nearD), y = Math.max(0.9, S.near * WARP_IN * 1.25);
      g > y && S.vel.multiplyScalar(y / g);
    }
  }
  if (S.pos.addScaledVector(S.vel, dt), S.speed = S.vel.length(), S.kick.lengthSq() > 1e-12 && (S.pos.addScaledVector(S.kick, dt), S.kick.multiplyScalar(1 - ex(dt, 1.5))), S.loose && up && S.nav) {
    let m = holdG(5) / 1e3;
    (a.fwd || a.up || S.cruise || S.ap) && S.imp <= 0 ? (S.imp *= 1 - ex(dt, 4), S.imp > -4e-4 && (S.loose = S.imp = 0)) : S.imp = Math.max(-0.06, S.imp - m * dt), S.pos.addScaledVector(up, S.imp * dt), S.navAlt > 2 && (S.loose = 0);
  } else S.imp = 0;
  if (S.lev && (S.lev.t -= dt, S.q.slerp(S.lev.q, ex(dt, 7)), S.lev.t <= 0 && (S.lev = null)), bumpShips(), S.wr += (Math.sign(S.k || 1) * Math.min(1, Math.abs(S.k)) * 11 + S.boost * 24 + S.warp * 10 - S.wr) * ex(dt, S.k || S.boost > 0.05 ? 1.6 : 0.7), S.skid = S.burn = S.slip = 0, ship.spin += S.wr * dt, S.F.b.type === "bh") {
    let m = S.pos.length(), g = S.F.b.R * 2.2;
    m < g && (S.pos.multiplyScalar(g / m), S.warned || (S.warned = 1, hud.toast("As close as it gets", "Any nearer and even light could not find a way back out.")));
  } else if (small(S.F.b)) {
    let m = S.pos.length(), g = S.F.b.R * 0.55 + 9e-3;
    m < g && (S.pos.multiplyScalar(g / Math.max(m, 1e-6)), knock(t1.copy(S.pos).normalize(), 0.8));
  }
  if (city() && S.navAlt < 1) {
    let m = S.vel.length() * dt, g = Math.min(16, Math.ceil(m / 8e-3)), y = S.vel.length() * 1e3, v = null;
    for (let w = g - 1; w >= 0 && !v; w--) {
      if (t3.copy(S.pos).addScaledVector(S.vel, -dt * w / g), S.lastR && t3.length() > S.lastR + 0.02) continue;
      let M = ram(t3, S.vel, y, 4.5, 0);
      if (M === 2) return;
      if (M) break;
      v = city().wall(t3, 4.5, 0, 3e-3, isRam(y) || NYC.isLoaded() && y >= 18), v && S.pos.copy(t3);
    }
    if (v) {
      let w2 = -S.vel.dot(v) * 1e3, w = S.vel.length() * 1e3, sp = S.ap || S.land || S.god ? "knock" : wallVerdict(w2, w);
      if (NYC.isLoaded() && w >= 10 && NYC.crashBump(S.pos, w), sp === "crash" && IM.crash(up, w, true)) return;
      if (sp === "bust") {
        let vn = S.vel.clone().multiplyScalar(1e3).addScaledVector(v, 1.25 * w2).multiplyScalar(0.6);
        if (IM.smash(S.pos, v, w2), BU.bust(vn, v)) return;
      }
      knock(v, 0.8), S.vel.multiplyScalar(0.7), S.loose = 0;
    }
  }
  if (S.F.rot && S.navAlt < 0.03 && !S.ap && !S.land && low2(up), S.nav && S.F.b === S.nav && S.F.rot && solid(S.nav)) {
    let m = world.planets.get(S.nav), g = m ? DG.hull(S.pos, knock) || m.ground(S.pos, S.lastR, WIDE) : S.nav.R, y = S.lastR = S.pos.length(), v = SK / 1e3 + 1e-4, w = y < g + v && !isCrash(-(S.vel.dot(up) + S.imp) * 1e3) ? ram(S.pos, S.vel, S.vel.length() * 1e3, 1, v + 1e-3, true) : 0;
    if (w === 2) return;
    if (y < g + v && !w) {
      S.pos.multiplyScalar((g + v) / y);
      let c = Math.sqrt(Math.max(0, S.vel.lengthSq() - S.vel.dot(up) ** 2)) * 1e3, how = -(S.vel.dot(up) + S.imp) * 1e3;
      if (S.nav.type === "star" && !S.land && !BN.H.safe && !S.god) {
        BN.start();
        return;
      }
      if (!S.ap && OC.wet()) {
        OC.plunge(up, how, S.vel.clone());
        return;
      }
      let S2 = S.ap || S.land || S.god ? "" : verdict(how, c);
      if (S2 === "crash" && IM.crash(up, how) || S2 === "bust" && BU.bust(S.vel.clone().multiplyScalar(1e3).addScaledVector(up, S.imp * 1e3 + how * 1.35), null, "land")) return;
      S.ap ? S.pos.addScaledVector(up, 2e-3) : S.land || how < SOFT ? touchdown(up, Math.max(how, S.land ? 5 : 1)) : bounce(up, how);
    }
  }
  up && S.navAlt < 0.4 && S.nav?.type !== "star" && !S.nav?.d.gas && warnFast(up), chooseFrame();
  let p = S.nav && S.navAlt < 0.3 && S.F.b === S.nav;
  near.fly = p;
}
const crown = o => toF(o.copy(Y).applyQuaternion(bodies.gnosis.q), o);
function autopilot(dt, up) {
  const A = S.ap, T = A.t; A.age += dt; const sh = new V(), tg = new V(), aim = new V(); let R0 = 0, stop, face = new V(), obs = 1e40, k = .55, fq_ = fq();
  if (T.pilot) { const o = mpx.pilot(T.pilot); if (!o?.s || o.d > 1e30) { S.ap = null; hud.toast(T.name + ' has gone'); return; } tg.copy(o.near).add(camW).sub(toW(S.pos, t1)); const u = (o.mode === 1 || o.mode === 2) && o.body ? relTo(o.body, S.pos, new V()).add(tg).normalize() : t2.copy(tg).negate().normalize().clone(); aim.copy(tg).addScaledVector(u, .012); stop = .006; if ((o.mode === 1 || o.mode === 2) && o.body) { const e = A.side || (A.side = tg.clone().negate()); e.addScaledVector(u, -e.dot(u)); if (e.lengthSq() < 1e-12) e.copy(u).cross(X); e.normalize(); aim.copy(tg).addScaledVector(u, .004).addScaledVector(e, .013); face.copy(e).negate().addScaledVector(u, -.38); }          /* right up to them: a dozen metres off, beside them if they are on the ground, looking at them */ k = .8; const p = toF(o.mode >= 2 ? o.manS : o.relS, new V()); if (A.last && A.lb === o.body && S.F.b === o.body) A.v = (A.v || new V()).lerp(t3.copy(p).sub(A.last).divideScalar(Math.max(dt, .004)), .15); A.last = p; A.lb = o.body; }          /* their speed over the ground, from where they are and nothing else */
  else if (T.outside) { diff(S.F.b, bodies.sun, sh).add(toW(S.pos, t1)); aim.copy(GC).multiplyScalar(GCD * .72).addScaledVector(NGP, 62000).multiplyScalar(LY).sub(sh); tg.copy(GC).multiplyScalar(GCD * LY).sub(sh); stop = 900 * LY; k = .5; }
  else {
    const b = T.b; relTo(b, S.pos, sh); tg.copy(sh).negate(); const u = t1.copy(sh).normalize(), sun = t2.copy(b.loc).negate(); if (b.parent) sun.normalize(); else sun.copy(u);
    if (T.place) { dirOf(T.place.lat, T.place.lon, t3); const p = world.planets.get(b), r = (p && T.place.alt < 100 ? p.ground(t3) : b.R) + T.place.alt; aim.copy(t3).normalize().multiplyScalar(r).applyQuaternion(b.q); tg.copy(aim).multiplyScalar((r - T.place.alt) / r).sub(sh); aim.sub(sh); stop = Math.max(.6, T.place.alt * .06); }
    else if (small(b)) { R0 = b.R; if (!A.off) A.off = u.clone().addScaledVector(sun, .4).normalize().applyQuaternion(b.qInv); aim.copy(A.off).applyQuaternion(b.q).multiplyScalar(R0 * 1.25 + .017).sub(sh); stop = .003 + R0 * .12; k = .85; }
    else { const m = b.type === 'bh' ? 15 : b.key === 'saturn' ? 4.4 : b.type === 'star' ? 3.4 : b.d.gas ? 3 : b.R < 60 ? 5 : 2.7; if (!A.off) { A.off = u.clone().multiplyScalar(.75).addScaledVector(sun, .8); if (b.key === 'saturn' || b.type === 'bh') { t3.copy(Y).applyQuaternion(b.q); A.off.addScaledVector(t3, (Math.sign(sun.dot(t3)) || 1) * .32 - A.off.dot(t3)); } A.off.normalize(); } aim.copy(A.off).multiplyScalar(b.R * m).sub(sh); stop = b.R * .05; }
    if (!A.last || A.lf !== S.F.b) { A.last = null; } const wpos = diff(b, S.F.b, new V()); if (small(b) && S.F.b !== b) { if (A.last) { const w = sm(-aim.length(), -9000, -1500); t3.copy(wpos).sub(A.last).multiplyScalar(w); S.pos.add(toF(t3, t4)); aim.sub(t3); } A.last = wpos; A.lf = S.F.b; }
  }
  const D0 = aim.length(); A.d0 = Math.max(A.d0 || 0, D0); let dir = aim.clone().divideScalar(D0 || 1);
  for (const b of list) { if (small(b) || b.root !== S.F.b.root) continue; const c = relTo(b, S.pos, new V()).negate(), dc = c.length(), al = dir.dot(c); const TB = T.b || (T.pilot && mpx.pilot(T.pilot)?.body), pl = T.place || T.pilot, lim = b === TB ? (pl ? 1.012 : 1.35) : b.type === 'bh' ? 4 : 1.2; if (dc > b.R * 60 && b !== S.nav) { continue; } if (b !== TB || pl) obs = Math.min(obs, (dc - b.R) * 1.2 + b.R * (pl ? .12 : .35)); if (al > 0 && al < D0) { const n = dir.clone().multiplyScalar(al).sub(c); const h = n.length(); if (h < b.R * lim) { if (h < b.R * .02) n.copy(up ? toW(up, t3) : Y).addScaledVector(X, .1); n.normalize(); dir = c.clone().addScaledVector(n, b.R * (lim + .12)); if (dc < b.R * (lim + .1)) dir.addScaledVector(c, -.35); dir.normalize(); } } }
  A.k = (A.k || 0) + (1 - (A.k || 0)) * ex(dt, .9); let v = Math.min(k * D0 + (small(T.b) ? .008 : 0), Math.max(obs * .62, .3)) * A.k; v = Math.min(v, D0 / dt * .5); const hot = v > 200 || (small(T.b) && v > 1); S.boost += ((hot && D0 > stop * 8 ? .85 : 0) - S.boost) * ex(dt, 1.6); S.k += (clamp(D0 / (stop * 6), .15, 1) - S.k) * ex(dt, 3);
  toF(dir, dir); S.vel.copy(dir).multiplyScalar(v); if (T.pilot && A.v && D0 < 400 && A.v.length() < 40) S.vel.add(A.v); const near1 = D0 < stop * 7 || (T.b && D0 < T.b.R * 2 && !T.place && !small(T.b)); const fd = near1 ? toF(face.lengthSq() ? face.normalize() : tg.normalize(), new V()) : dir; const u2 = up && (T.place || small(T.b) || (S.nav && S.navAlt < S.nav.R)) ? up.clone() : t1.copy(Y).applyQuaternion(S.q).clone(); if (T.b?.key === 'gnosis' && !T.place && !(S.nav && S.nav !== T.b && S.navAlt < S.nav.R)) crown(u2); if (T.place && near1) { u2.copy(up); fd.addScaledVector(headingOf(up), .55).normalize(); } lookQ(fd, u2, qb); const an = S.q.angleTo(qb); S.q.rotateTowards(qb, Math.min(an, an * ex(dt, 2.6)));
  if (D0 < stop) { S.ap = null; S.vel.multiplyScalar(.2); S.k = 0; arrive(T); }
}
const headingOf = up => { fwdOf(S.q, t3).addScaledVector(up, -t3.dot(up)); return t3.lengthSq() > 1e-6 ? t3.normalize() : t3.set(0, 1, 0).addScaledVector(up, -up.y).normalize(); };
function arrive(T) {
  snd.play('arrive', .9); const k = T.place ? null : T.b?.key; S.shake = .5; if (T.pilot) { hud.toast('You reached ' + T.name, 'Say hello.'); return; } if (T.outside) { hud.toast('Outside the Milky Way', 'Our galaxy is about 100,000 light years across. The Sun is one of its 100 billion or more stars.'); return; } hud.toast(T.name, T.place ? T.sub || (T.b.key === 'earth' ? 'You are here.' : 'On ' + T.b.name) : T.b.d.facts?.[0]); if (k) { visit(T.b); if (S.narr !== false) snd.say(k); }
}
function visit(b) { if (log.add('v', b.key) && !b.d.generic) snd.play('found', .6); if (b.key === 'sat25544') mission('iss'); if (b.key === 'io') mission('io'); if (b.key === 'sgra') mission('hole'); if (b.root !== bodies.sun && b.type === 'star') mission('star'); }
function mission(id) { if (!log.add('m', id)) return; const m = log.MISSIONS.find(x => x[0] === id); setTimeout(() => { snd.play('found', .85); hud.toast('Done: ' + m[1], log.next() ? 'Next: ' + log.next()[1] : 'That is the whole flight plan. Go anywhere.', 'good'); }, 1200); }
function landing(dt, up) {
  const L = S.land; L.t += dt; const alt = S.navAlt; const h = headingOf(up).clone(); L.h = (L.h || h); L.h.addScaledVector(up, -L.h.dot(up)).normalize(); const pitch = clamp(alt / 40, 0, .5); lookQ(L.h.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, -Math.sin(pitch)), up, qb); S.q.slerp(qb, ex(dt, 3)); const v = Math.min(alt * 1.35 + .005, S.nav.R * .4) * sm(L.t, 0, 1.1); S.vel.lerp(t1.copy(up).multiplyScalar(-v), ex(dt, 6)); S.k += (.35 - S.k) * ex(dt, 3); S.boost += ((v > 3 ? .5 : 0) - S.boost) * ex(dt, 2);
}
const holdG = (lo = 3.2) => Math.max(lo, Math.min(30, S.F.b.g || 1)), hop = (v, h) => Math.min(v, Math.sqrt(2 * holdG() * h));          /* small worlds hardly pull at all: the jets push her down, or one touch would leave you floating for a minute. hop: never higher than h metres */
const boing = v => 34 * (1 - Math.exp(-v / 52));             // impact speed -> rebound speed, m/s
function bounce(up, vn) {                                  // tires hit the ground hard: up we go again
  const tan = S.vel.clone().addScaledVector(up, -S.vel.dot(up)), vt = tan.length() * 1000; S.vel.copy(tan).multiplyScalar(.86); S.imp = hop(boing(vn), 16) / 1000; S.loose = 1; S.k *= .7; S.pos.addScaledVector(up, .0002); const f = fwdOf(S.q, new V()), d = f.dot(up); if (d < .1) { f.addScaledVector(up, -d + clamp(-d * .4 + .08, .08, .3)); if (f.lengthSq() < .05) f.copy(headingOf(up)); lookQ(f.normalize(), up, qb); S.lev = { q: qb.clone(), t: .55 }; } S.wr = Math.min(60, vt / SK); hitFx(vn, vt);
}
function hitFx(vn, vt) { snd.play(vn > 16 ? 'bounce1' : vn > 5 ? 'bounce2' : 'bump', clamp(.35 + vn / 45, .3, 1), .9 + Math.random() * .2); if (vt > 9) snd.play('chirp', clamp(vt / 70, .25, .9), .9 + Math.random() * .25); S.shake = Math.max(S.shake, clamp(vn / 22, .15, 1.6)); S.susV -= Math.min(7, vn * .35); if (vn > 3) dust(clamp(vn / 30, .15, 1)); if (vt > 9 || vn > 12) smoke(clamp(vt / 60 + vn / 60, .3, 1.4), 9); IM.touch(vn, vt); }
function knock(n, k) { const vn = -S.vel.dot(n); S.vel.addScaledVector(n, Math.max(0, vn)); if (vn < .0008 && S.kick.lengthSq() > 1e-9) return; S.kick.copy(n).multiplyScalar(clamp(vn * k + .003, .003, .03)); S.ap = null; if (S.time - (S.kt || 0) > .35) { S.kt = S.time; snd.play('clang', clamp(vn * 40, .35, .9), .85 + Math.random() * .3); S.shake = Math.max(S.shake, .7); } }
// a building of the map met at speed blows apart. vel: km/s. 0: it stands in the way, 1: the ship carries on through it, 2: that was the ship (ramEnds in crater.js)
function ram(p, vel, speed, pad, lo, roof) {
  const nycHit = NYC.isLoaded() && speed >= 18;
  if (!(isRam(speed) || nycHit) || S.ap || S.land || !city()?.struck(p, pad, lo, .003)) return 0; if (S.time < S.ramT) return 1; const at = p.clone(), up = at.clone().normalize(), v = vel.clone().multiplyScalar(1000), w = roof ? up : city().wall(at.clone(), pad, lo, .003, true), into = w ? roof ? Math.max(0, -v.dot(up)) : Math.abs(v.dot(w)) : speed, nth = S.ramN = S.time < (S.ramRow || 0) ? S.ramN + 1 : 1, end = S.god ? 'through' : ramEnds(into, nth, speed > 0 ? into / speed : 0);          // into: the part of the speed that goes straight at the wall
  if (end === 'crash') { const was = S.pos.clone(); S.pos.copy(at); if (IM.crash(up, into, true)) return 2; S.pos.copy(was); } if (!DG.ram(at, nycHit ? Math.max(speed, 75) : speed)) return 0;
  S.ramT = S.time + .08; S.ramRow = S.time + 6; if (end !== 'through') { S.ramRow = 0; if (BU.bust(v.multiplyScalar(.6).addScaledVector(up, 5), null, 'wall')) return 2; } S.vel.multiplyScalar(.94); S.vt.multiplyScalar(.94); S.ws *= .94; return 1;
}
function bumpShips() { for (const p of mpx.ships()) { const d = S.pos.distanceTo(p), m = .0125; if (d < m && d > 1e-7) { const n = t3.copy(S.pos).sub(p).normalize().clone(); S.pos.copy(p).addScaledVector(n, m); knock(n, .8); } } }
function touchdown(up0, vn = 5) {
  { const u = S.pos.clone().normalize(), v = S.vel.clone().addScaledVector(u, -S.vel.dot(u)).multiplyScalar(1000); if (v.length() > 240) v.setLength(240); S.vt.copy(v); S.vy = hop(boing(vn) * .55, .7); S.h = .01; S.gPrev = null; S.imp = S.loose = 0; S.lev = null; S.kick.set(0, 0, 0); const vt = v.length(); S.ws = S.wr * SK * .3; hitFx(vn, vt); }
  const b = S.nav, again = S.lastLand === b && S.time - (S.lastT || -99) < 25; S.lastLand = b; S.lastT = S.time; S.mode = 'LANDED'; S.land = null; S.ap = null; S.cruise = false; S.vel.set(0, 0, 0); S.k = S.boost = S.warp = 0; S.up = 0; S.drive = 0; S.contact = 0; const up = t1.copy(S.pos).normalize().clone(); S.heading.copy(headingOf(up)); S.pitchG = 0; S.lookY = 0; S.lookP = -.05; if (again) return; if (S.vt.length() < 12) snd.play('land', .7); const first = log.add('l', b.key); log.add('v', b.key); if (first) hud.toast(`Landed on ${b.name}`, b.d.ground || (S.where?.[0] ?? '')); if (first && log.count('l') === 1) snd.say('landed', 900); else if (S.narr !== false && first) snd.say(b.key, 900);
}
// ------------------------------------------------------------------ on the ground
const city = () => { const c = S.F.rot && S.F.b.key === 'earth' && world.planets.get(S.F.b)?.city; return c && (c.count || c.sites.on || NYC.isLoaded()) ? c : null; }, site = p => city()?.sites.at(p);
const WIDE = .0115;                                          // a hole smaller than this (km) does not exist for the ship: it rolls and flies right over it
mpx.site = (p, q, k) => city()?.sites.hit(p, q, k); mpx.inside = p => city()?.inside(p); mpx.walls = m => city()?.wall(m.pos, .38, -.0009, .0018);
function groundAt(dir, min) { if (S.sea) return OC.floorAt(dir); const p = world.planets.get(S.F.b), g = p ? p.ground(dir, undefined, min) : S.F.b.R; return S.F.b.key === 'earth' ? mpx.deck ? mpx.deck(dir, g) : g : mpx.kick ? mpx.kick(dir, g) : g; }
function slope(pos, h, d, min) { const up = t1.copy(pos).normalize().clone(), r = new V().crossVectors(h, up), s = d / 1000, L = groundAt(pos, min), cave = DG.floorNormal(new V()); if (cave) return cave; const rough = city() || DG.near(pos, s), g = o => { const p = pos.clone().add(o); let q = groundAt(p, min); if (rough && Math.abs(q - L) > s * 1.5) q = L; return p.setLength(q); }; const a = g(h.clone().multiplyScalar(s)), b = g(h.clone().multiplyScalar(-s)), c = g(r.clone().multiplyScalar(s)), e = g(r.clone().multiplyScalar(-s)); const n = a.sub(b).normalize(), m = c.sub(e).normalize(); const o = m.cross(n).normalize(); return o.dot(up) < 0 ? o.negate() : o; }
// low over the ground: what stands in the way of the ship goes flying
function low2(up) { const v = t5.copy(S.vel).multiplyScalar(1000), sp = v.length(); if (sp < 8) return; const hard = SR.ram(S.pos, v); if (hard > 20) S.vel.multiplyScalar(.94); for (const o of [...near.solid]) if (o.tree && o.p.distanceToSquared(S.pos) < 1.4e-4 && (S.pos.length() - o.p.length()) * 1000 < 4.6 * o.s) { gun.rock(o, 99, up, true); S.vel.multiplyScalar(.93); S.shake = Math.max(S.shake, .8); } }
function warnFast(up) { const vn = -S.vel.dot(up) * 1000; if (vn > BUST + 4 && !S.ap && !S.land && !S.god && S.navAlt * 1000 < vn * 1.6 + 20 && S.time > (S.warnedFast || 0)) { S.warnedFast = S.time + 25; hud.toast('Too fast!', `Ease off before you touch down${touch ? '' : `, or press ${label('use')} and the ship lands by itself`}.`, 'bad'); snd.play('bd_bepbep', .3, 1.1); } }
function landed(dt) {
  const a = axis(), [mx, my] = mouseTurn(dt, .0022); measure(); if (near.sea && S.h < .3 && OC.wet()) return OC.plunge(S.pos.clone().normalize(), 3); if (S.stand) { standAim(mx, my); S.lookY = S.lookP = 0; } else { S.lookY = wrapPi(S.lookY - mx); S.lookP = clamp(S.lookP - my, -1.52, 1.52); } if (S.view === 1) S.lookY = clamp(S.lookY, -2.6, 2.6);
  const up = S.pos.clone().normalize(), H = S.heading; H.addScaledVector(up, -H.dot(up)).normalize(); const r = new V().crossVectors(H, up); let vf = S.vt.dot(H), vl = S.vt.dot(r);
  if (a.up > 0) { S.mode = 'FLY'; S.liftT = 1.8; S.up = 0; snd.play('launch', 1); S.shake = Math.max(S.shake, 1.3); dust(2.2); lookQ(H, up, S.q); S.vel.copy(S.vt).multiplyScalar(.001); S.k = clamp(vf / 120, 0, 1); S.loose = 0; S.imp = 0; S.lookY = S.lookP = 0; S.skid = S.burn = S.slip = 0; marks.lift(0); marks.lift(1); return; }
  // tires: the engine turns the wheels, the wheels push the ship only as hard as the ground can hold
  const G = holdG(), air = S.h > .3, ice = near.ice, brake = a.up < 0 || (a.fwd < 0 && vf > 2), hot = a.boost && a.fwd > 0, top = hot ? 110 : a.fwd < 0 ? 13 : 34, mu = (ice ? 6 : 17) * (hot ? 1.4 : 1); let slip = 0;
  if (brake) S.ws += -S.ws * ex(dt, 9); else if (a.fwd) S.ws += (a.fwd * top - S.ws) * ex(dt, hot ? 2.3 : .75); else S.ws += (vf - S.ws) * ex(dt, air ? .4 : 14);
  if (!air) {
    slip = S.ws - vf; vf += clamp(slip * 2.4, -mu, mu) * dt; if (brake || !a.fwd) vf = Q1.slow(vf, dt, brake); const hold = 15 * (ice ? .35 : 1); vl -= clamp(vl * ex(dt, 9), -hold * dt, hold * dt);
    const turn = a.side * 1.6 / (1 + Math.abs(vf) / 38) * (vf < -.3 ? -1 : 1), v = t2.copy(H).multiplyScalar(vf).addScaledVector(r, vl).clone(); H.applyAxisAngle(up, -turn * dt).addScaledVector(up, -H.dot(up)).normalize(); S.vt.copy(v); vf = v.dot(H); r.crossVectors(H, up); vl = v.dot(r);
  } else {                                                   // off the ground: little jets still turn her, push and brake, so a hop on a small world is never out of your hands
    const turn = a.side * 1.3 / (1 + Math.abs(vf) / 60); H.applyAxisAngle(up, -turn * dt).addScaledVector(up, -H.dot(up)).normalize(); S.vt.applyAxisAngle(up, -turn * dt); r.crossVectors(H, up); vf = S.vt.dot(H); vl = S.vt.dot(r); if (brake || !a.fwd) { const k = brake ? dt : dt * .5; vf = Q1.slow(vf, k, brake); vl = Q1.slow(vl, k, brake); } else if (vf * a.fwd < top) vf += a.fwd * 14 * dt; S.vt.copy(H).multiplyScalar(vf).addScaledVector(r, vl);
  } S.vt.addScaledVector(up, -S.vt.dot(up)); S.pos.addScaledVector(S.vt, dt / 1000);
  // suspension, humps and jumps
  const g = groundAt(S.pos, WIDE), c = SK / 1000; let dg = S.gPrev === null ? 0 : (g - S.gPrev) * 1000; S.gPrev = g; const flat = Math.hypot(vf, vl); const off = dg < -1.2 && city(); if (off) S.h -= dg; if (Math.abs(dg) > .25 + flat * dt * 1.6) dg = 0; const sl = clamp(dg / dt, -30, 30); S.sl = lerp(S.sl || 0, sl, ex(dt, 14)); S.vy -= G * dt; S.h += S.vy * dt - dg;
  if (S.h <= 0) { const vn = S.sl - S.vy; S.h = 0; S.vy = S.sl > 0 ? hop(Math.max(0, S.sl * .6 - 1.2), 2.5) : S.sl; if (vn > 2.8) { S.vy += hop(boing(vn) * .5, 1.6); hitFx(vn, Math.abs(S.ws - vf) > 9 || flat > 40 ? flat : 0); if (vn > BUST && BU.bust(S.vt.clone().addScaledVector(up, vn * .4))) return; } }
  { const k = SR.ram(S.pos, S.vt); if (k > 4) { S.vt.multiplyScalar(1 - Math.min(.3, .04 + k * .003)); S.ws *= .86; S.vy = Math.max(S.vy, Math.min(5, k * .06)); hitFx(5 + k * .2, 0); if (k > RAMBUST && BU.bust(S.vt.clone().addScaledVector(up, 9))) return; } }
  const fast = S.vt.length(), thru = city() ? ram(S.pos, t5.copy(S.vt).multiplyScalar(.001), fast, 4.5, -.0002) : 0; if (thru === 2) return; if (city() && !thru) { const w = city().wall(S.pos, 4.5, -.0002, .003, isRam(fast)); if (w) { const v = -S.vt.dot(w); if (v > RAMBUST && !S.god) { const o = S.vt.clone().addScaledVector(w, 1.3 * v).multiplyScalar(.65).addScaledVector(up, 4 + v * .1); IM.smash(S.pos, w, v); if (BU.bust(o, w)) return; } else if (v > 15 && S.time - (S.kt || 0) > .5) IM.smash(S.pos, w, v); if (v > 0) { S.vt.addScaledVector(w, v * 1.35); S.ws *= .5; if (v > 2 && S.time - (S.kt || 0) > .3) { S.kt = S.time; snd.play('clang', clamp(v / 30, .25, .9), .85 + Math.random() * .3); S.shake = Math.max(S.shake, clamp(v / 25, .1, 1)); } } } }
  { const bw = mpx.shipWall?.(S.pos); if (bw) { const v = -S.vt.dot(bw); if (v > 0) { S.vt.addScaledVector(bw, v * 1.3); S.ws *= .5; if (v > 2) { snd.play('clang', clamp(v / 30, .25, .8), .8); S.shake = Math.max(S.shake, clamp(v / 25, .1, .8)); } } } }      // what you built stops the ship too
  if (S.time > (S.rockT || 0)) for (const o of near.solid) { const d = t2.copy(S.pos).sub(o.p), v = d.dot(up) * 1000, l = Math.sqrt(Math.max(0, d.lengthSq() * 1e6 - v * v)), side = Math.abs(d.dot(r)) * 1000, k = o.tree ? .5 : o.s * .8; const wheel = Math.abs(side - DIM.H * SK) < k + 1 && l < DIM.H * SK + k + 1.2 && Math.abs(d.dot(H)) * 1000 < k + 2.6, nose = side < k + .5 && Math.abs(d.dot(H)) * 1000 < k + 5; if (S.h > (o.tree ? 6 : o.s * 1.3) || !(wheel || nose)) continue; if (flat < 1.5) continue; S.rockT = S.time + .45; if (flat > RAMBUST && (o.tree || o.s > 1.1)) { if (o.tree) gun.rock(o, 99, up, true); if (BU.bust(S.vt.clone().multiplyScalar(.7).addScaledVector(up, 11))) return; } if (o.tree && flat > 13) { gun.rock(o, 99, up, true); S.vt.multiplyScalar(.72); S.ws *= .6; hitFx(5 + flat * .15, 0); break; }
      if (o.tree || o.s > 1.5) { const n = d.addScaledVector(up, -d.dot(up)).normalize(), w = S.vt.dot(n); if (w < 0) S.vt.addScaledVector(n, -1.45 * w); S.ws *= .2; S.vy = Math.max(S.vy, Math.min(6, 1 + flat * .08)); hitFx(6 + flat * .25, 0); snd.play(o.tree ? 'crumble' : 'clang', .6); } else { S.vy = Math.max(S.vy, Math.min(9, 1.2 + flat * .13 * (.5 + o.s))); S.h = Math.max(S.h, .06); hitFx(4 + flat * .12, 0); } break; }
  S.pos.setLength(g + c + S.h / 1000); vf = S.vt.dot(H); vl = S.vt.dot(r); slip = air ? 0 : S.ws - vf;
  S.burn += (clamp((Math.abs(slip) - 7) / 26, 0, 1) - S.burn) * ex(dt, 10); S.slip += ((air ? 0 : clamp((Math.abs(vl) - 2.2) / 9, 0, 1)) - S.slip) * ex(dt, 10); S.skid = Math.max(S.burn, S.slip); if (!air && flat > RAMBUST && Math.abs(vl) > 60 && !S.god && BU.bust(S.vt.clone().addScaledVector(up, 6))) return;          /* sideways at speed: a wheel digs in */ S.drive = vf / 1000; S.speed = flat / 1000; S.vel.copy(S.vt).multiplyScalar(.001); S.wr = S.ws / SK; ship.spin += S.wr * dt; S.k = clamp(Math.abs(S.ws) / 110 * .6, 0, 1); S.boost += ((hot ? .8 : 0) - S.boost) * ex(dt, 3);
  if (S.skid > .1) { for (let n = dt * 80; n > 0; n--) if (Math.random() < n) smoke(S.skid, 1); for (const s of [0, 1]) marks.add(s, S.F.b, t2.copy(S.pos).addScaledVector(r, (s ? 1 : -1) * DIM.H * SK / 1000), groundAt, .9); } else { marks.lift(0); marks.lift(1); if (!air && S.speed > .006 && Math.random() < S.speed * 9) dust(.2); }
  if (S.F.b.key === 'mars' && (S.drove = (S.drove || 0) + S.speed * dt) > .15) mission('mars');
  S.yawR = -a.side; const n = air ? up.clone() : slope(S.pos, H, 5, WIDE); S.pitchG += ((S.speed > .004 || a.fwd ? .02 + S.burn * .10 + (air ? clamp(S.vy * .012, -.12, .16) : 0) - (brake ? .03 : 0) : REST) - S.pitchG) * ex(dt, 3); const f = H.clone().addScaledVector(n, -H.dot(n)).normalize(); lookQ(f, n, qb); qa.setFromAxisAngle(X, -S.pitchG); qb.multiply(qa); qa.setFromAxisAngle(Z, clamp(-vl * .010 + a.side * Math.min(1, flat / 40) * .05, -.16, .16)); qb.multiply(qa); S.vis.slerp(qb, ex(dt, 8)); lookQ(H, up, qb); S.q.copy(qb);
}
// smoke from both tires. n: puffs per wheel
function smoke(k, n) { if (!S.nav || S.F.b !== S.nav) return; const up = S.pos.clone().normalize(), r = new V().crossVectors(fwdOf(S.vis, new V()), up).normalize(); smokeAt(S.pos, r, up, S.vel, k, n); }
function smokeAt(pos, r, up, vel, k, n) { const al = near.al || [.4, .38, .35], c = al.map(x => .40 * .72 + Math.min(1, x * 1.6) * .22); for (const s of [1, -1]) for (let i = 0; i < n; i++) emit(t2.copy(pos).addScaledVector(r, s * DIM.H * SK / 1000).addScaledVector(up, -SK / 1000 + .0004), t3.copy(vel || t3.set(0, 0, 0)).multiplyScalar(.35).addScaledVector(up, .0009 + Math.random() * .0022).add(t4.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.005)), 1.7 + Math.random() * 2.4 * k, 1.2 + Math.random() * 1.8, c, .8 + k * .9); }
// ------------------------------------------------------------------ out of the ship
const seatW = o => o.copy(ship.sit).applyQuaternion(S.vis).multiplyScalar(.001).add(S.pos);
function wear() { const b = S.F.b, air = b.key === 'earth' && S.navAlt < 6; const w = S.outfit === 'auto' ? (S.mode === 'FLY' || S.mode === 'LANDED' || S.mode === 'TITLE' ? 'suit' : air ? 'suit' : 'space') : S.outfit; if (pilot.outfit !== w) pilot.wear(w); snd.helmet((S.mode === 'WALK' || S.mode === 'EVA') && w === 'space'); return w; }
S.outfit = 'auto';
const hatchUp = o => { if (S.nav && S.navAlt < S.nav.R && upF(o)) return o; return o.copy(Y).applyQuaternion(S.vis); };
function standAim(mx, my) { const m = S.man, up = hatchUp(t1).clone(); m.h.applyAxisAngle(up, -mx / gun.zs); m.h.addScaledVector(up, -m.h.dot(up)).normalize(); m.pitch = clamp(m.pitch - my / gun.zs, -1.56, 1.56); }
function stand(on) {                                       // you stand up in the hatch and use the guns you carry, in any direction
  if (!!S.stand === !!on) return; const m = S.man; if (on) {
    if ((S.mode !== 'FLY' && S.mode !== 'LANDED') || S.dead || S.racing) return; if (small(S.F.b)) return hud.toast('Not next to ' + S.F.b.name, 'Somebody has to repair it later.'); S.ap = null; S.cruise = false; S.seatView = S.view; S.view = 1; S.gun = true; S.stand = true; const up = hatchUp(t1).clone(); fwdOf(S.vis, m.h); m.h.addScaledVector(up, -m.h.dot(up)).normalize(); m.pitch = 0; still(m); m.st = 'idle'; m.sp = 1; m.face.copy(m.h); lookQ(m.h, up, m.body).multiply(qa.setFromAxisAngle(Y, Math.PI)); standPose(0); snd.play('hatch', .7);
    if (!S.saidJ) { S.saidJ = 1; hud.hint('stand', 'You are out of the hatch', touch ? 'Drag to aim, FIRE to shoot. The stick still flies the ship. SIT takes you back in.' : 'The mouse aims your gun. The movement keys still fly the ship. ' + label('togglegun') + ' sits down.'); }
  } else { S.stand = false; S.view = S.seatView || 3; m.armed = false; S.camQ.copy(S.q); snd.play('close', .5); } S.cut = true; S.lookY = S.lookP = 0;
}
function standPose(dt) { const m = S.man, up = hatchUp(t1).clone(); m.pos.copy(ship.sit).setY(ship.sit.y + .52).applyQuaternion(S.vis).multiplyScalar(.001).add(S.pos); m.h.addScaledVector(up, -m.h.dot(up)).normalize(); m.face.copy(m.h); m.armed = true; m.mv = 0; lookQ(m.h, up, qb); qb.multiply(qa.setFromAxisAngle(Y, Math.PI)); m.body.slerp(qb, dt ? ex(dt, 18) : 1); pilot.update(dt, 'idle', { aim: m.pitch, kick: gun.kick }); }
function stepOut() {
  stand(false); const m = S.man, torn = S.bust ? S.bust.v.clone().multiplyScalar(.001) : null; if (S.bust) BU.clear();
  if (S.mode === 'LANDED') {
    const dv = torn || S.vt.clone().multiplyScalar(.001); S.drift = dv.length() > .001 ? { v: dv, ground: 1, t: 0 } : null;          // she rolls on without you
    const up = S.pos.clone().normalize(), r = new V().crossVectors(S.heading, up); seatW(m.pos); const to = S.pos.clone().addScaledVector(S.heading, .0062).addScaledVector(r, .0026); if (site(S.pos)) site(S.pos).reach(S.pos, to); else to.setLength(groundAt(to)); S.hop = { a: m.pos.clone(), b: to, t: 0, d: 1, up, h: .0018, end: () => { m.pos.setLength(groundAt(m.pos)); snd.play(stepSnd(), .25); } }; const run = S.vt.clone().multiplyScalar(16).clampLength(0, 320); S.hop.end = () => { m.pos.setLength(groundAt(m.pos)); m.v.copy(run); snd.play(stepSnd(), .25); }; m.h.copy(S.heading); S.shipView = S.view; S.view = 1; S.cut = true; m.dir.copy(S.heading); m.pitch = -.05; S.vt.set(0, 0, 0); S.vy = S.h = S.ws = S.skid = S.burn = S.slip = 0; S.pos.setLength(groundAt(S.pos, WIDE) + SK / 1000); if (!S.saidG) { S.saidG = 1; hud.hint('foot', 'On foot', touch ? 'Left stick to run, drag to look, FIRE to shoot. GUN puts it away.' : `Click to shoot, 1 to 0 or the wheel change guns, ${label('+jump')} jumps, ${label('+jet')} is the jetpack, ${label('build')} builds. Press \` for the console.`); } still(m); m.face.copy(S.heading); S.mode = 'WALK'; lookQ(m.h, up, m.body); if (S.F.b.key === 'moon') mission('moonwalk'); if (S.F.b.key === 'sun') mission('sunwalk'); if (S.nav?.d.gas || S.F.b.type === 'star') hud.toast('This should be impossible', S.F.b.d.ground); S.drive = 0;
  } else if (overGround()) bail();
  else { S.drift = S.vel.length() > .001 ? { v: S.vel.clone(), ground: 0, t: 0 } : null; S.vel.set(0, 0, 0); S.k = S.boost = S.warp = 0; S.cruise = false; S.ap = S.land = null; seatW(m.pos); const u = t1.copy(Y).applyQuaternion(S.vis).clone(), f = fwdOf(S.vis, new V()); const to = m.pos.clone().addScaledVector(u, .0052).addScaledVector(f, .004); S.hop = { a: m.pos.clone(), b: to, t: 0, d: 1.3, up: u, h: .0006, end: () => { } }; m.q.copy(S.q); m.vel.copy(u).multiplyScalar(.0004); m.body.copy(S.vis); S.shipView = S.view; S.mode = 'EVA'; mission('eva'); if (!S.saidE) { S.saidE = 1; snd.say('eva', 1200); } }
  snd.play('hatch', .8); S.lookY = S.lookP = 0;
  const i = AR.AR.inv.findIndex(w => AR.AR.by[w.idx]?.kind === 'ripper' && w.ammo > 0); if (i >= 0 && (S.mode === 'WALK' || S.mode === 'EVA')) { S.gun = true; gun.pickSpecial(i); if (S.mode === 'EVA') { S.view = 1; S.cut = true; } }          // the Ripper comes off the roof and into your hands
}
// over a world with ground you fall to it; the higher you are the faster, and the chute takes the sting out of the last stretch. The ship follows you down
const overGround = () => S.nav && solid(S.nav) && !S.nav.d.gas && S.nav.type !== 'star' && S.F.b === S.nav && S.F.rot && S.navAlt < 60;
function bail() {
  const m = S.man, up = S.pos.clone().normalize(), f = fwdOf(S.vis, new V()).addScaledVector(up, 0); f.addScaledVector(up, -f.dot(up)); if (f.lengthSq() < 1e-6) f.copy(headingOf(up)); f.normalize();
  const sp = S.vel.length(), quick = sp > .05; S.drift = sp > .001 ? { v: S.vel.clone(), ground: 0, t: 0 } : null;          // out of a fast ship you drop straight down and she flies on
  const vel = quick ? new V() : S.vel.clone().multiplyScalar(1000), vz = quick ? 0 : vel.dot(up); if (!quick) vel.addScaledVector(up, -vz).clampLength(0, 30);
  S.vel.set(0, 0, 0); S.k = S.boost = S.warp = S.loose = S.imp = 0; S.cruise = false; S.ap = S.land = null; seatW(m.pos); m.pos.addScaledVector(up, .004); still(m); m.v.copy(vel).multiplyScalar(32); m.vz = clamp(vz, -60, 12) * 32 + 160; m.air = true;
  m.h.copy(f); m.face.copy(f); m.dir.copy(f); m.pitch = S.navAlt > .03 ? -.7 : -.1; S.shipView = S.view; S.view = 1; S.cut = true; S.mode = 'WALK'; lookQ(m.h, up, m.body); S.bail = 1; if (S.navAlt > .03) hud.toast('You jumped', 'Steer with the movement keys. Your chute opens by itself.');
}
function falling(m, up, dt, a) {
  const h = (m.pos.length() - groundAt(m.pos)) * 1000, want = h * .3, ch = m.air ? mpx.chute?.(m, up, dt, h, a) : 0, top = (ch || clamp(want, 7, 60)) * 32; if (m.air && m.vz < -top) m.vz = ch ? Math.min(-top, m.vz + dt * 32 * 60) : -top; if (m.air && want > 60 && !ch && !S.jet) m.pos.setLength(m.pos.length() - (want - 60) * dt / 1000);      // Quake stops at 62 m/s, too slow from 30 km
  if (!m.air) { const far = m.pos.distanceTo(S.pos) * 1000; S.bail = 0; if ((far > 40 || S.pos.length() - groundAt(S.pos) > .008) && !S.noShip && !S.battle) callShip(); }          /* too far, or left hanging in the air out of reach */
}
function board() { const wet = !S.sea && near.sea && OC.wet(); snd.play('close', .8); if (S.mode === 'WALK' || S.mode === 'EVA') S.view = S.shipView; S.cut = true; S.gPrev = null; S.vt.set(0, 0, 0); S.vy = S.h = S.ws = 0; S.mode = !wet && S.F.b === S.nav && S.F.rot && S.navAlt < .006 ? 'LANDED' : 'FLY'; if (wet) S.pos.setLength(Math.max(S.pos.length(), S.F.b.R + .006));                 /* on water you take off again, or getting in would drag you under */ S.grab = null; S.hop = null; S.rec = null; S.drift = null; S.lookY = S.lookP = 0; S.camQ.copy(S.q); near.clear(); }
// footsteps sound like what is under the boots: the world, then what part of it
const GROUND = { moon: 'dust', mercury: 'dust', phobos: 'dust', deimos: 'dust', ceres: 'dust', venus: 'rock', io: 'rock', sun: 'rock', titan: 'mud', europa: 'ice', ganymede: 'ice', callisto: 'ice', triton: 'ice', pluto: 'ice', charon: 'ice', enceladus: 'snow', gnosis: 'grass' };
function underfoot() {
  const b = S.F.b, p = S.man.pos; if (b.d.step) return b.d.step; if (S.under > 2.5) return 'cave'; if (ENV.ground(p) - groundAt(p) > .00035) return 'metal';          // a roof, a ramp, a floor you built
  const c = near.al || [.4, .38, .35], dark = c[0] + c[1] + c[2], warm = c[0] > c[2] * 1.45 && c[0] > .22;
  if (b.key === 'earth') return city()?.town?.(p) > 7 || site(p) ? 'street' : near.ice ? 'snow' : near.green ? 'grass' : warm ? 'sand' : near.sea || dark < .2 ? 'mud' : 'rock';
  if (b.key === 'mars') return near.ice ? 'snow' : 'dust';
  return GROUND[b.key] || (near.ice ? 'snow' : near.green ? 'grass' : b.d.gas ? 'snow' : warm ? 'sand' : dark < .3 ? 'rock' : 'dust');
}
let stepN = 0; export const stepSnd = () => { let i = 1 + (Math.random() * 2 | 0); if (i >= stepN) i++; stepN = i; return mpx.step?.(i) ?? `step_${underfoot()}${i}`; };          // three takes, never the same one twice running
function hopping(dt) { const h = S.hop, m = S.man; h.t += dt / h.d; const e = sm(h.t, 0, 1); m.pos.lerpVectors(h.a, h.b, e).addScaledVector(h.up, Math.sin(Math.PI * e) * h.h); if (h.t >= 1) { S.hop = null; h.end(); } }
function drift(dt) {                                       // the empty ship goes on the way she was going
  const r = S.drift; if (!r || S.rec || S.noShip) return; if ((r.t += dt) > 90) { S.drift = null; return; } S.pos.addScaledVector(r.v, dt);
  if (S.nav && S.F.b === S.nav && S.F.rot && solid(S.nav)) { const g = groundAt(S.pos, WIDE) + SK / 1000; if (S.pos.length() < g) { S.pos.setLength(g); if (!r.ground) { const u = t1.copy(S.pos).normalize(), v = r.v.dot(u); if (v < 0) r.v.addScaledVector(u, -v * 1.4); r.v.multiplyScalar(.85); } } if (r.ground) r.v.multiplyScalar(Math.exp(-dt * 1.1)); } if (r.v.lengthSq() < 1e-6) S.drift = null;
}
function recall(dt) { const r = S.rec, m = S.man; if (!r) return drift(dt); r.t += dt; const e = sm(r.t, 0, r.d); S.pos.lerpVectors(r.a, r.b, e); if (S.mode === 'WALK') S.pos.setLength(Math.max(topAt(S.pos) + SK / 1000, 0) + Math.sin(Math.PI * e) * .012); S.k = .5 * (1 - e); if (r.t >= r.d) { S.rec = null; S.k = 0; if (S.mode === 'WALK') { snd.play('land', .6); const up = S.pos.clone().normalize(); S.heading.addScaledVector(up, -S.heading.dot(up)).normalize(); settle(); } } }
export function respawn(now) { const m = S.man; if (S.mode !== 'WALK' && S.mode !== 'EVA' || !now && mpx.footDeath?.()) return; const home = S.mode === 'WALK' && S.F.rot && !S.sea && S.F.b.key !== 'earth' ? mpx.home?.(m.pos) : null; if (home) { m.pos.copy(home.p).addScaledVector(home.h, .0024); m.pos.setLength(groundAt(m.pos)); m.h.copy(home.h); S.under = 0; S.hp = 100; still(m); hud.toast('Back at your beacon', 'It called you home.'); } else if (S.mode === 'WALK' && S.F.b) { const R0 = S.F.b.R || 1000, u = m.pos.clone().normalize(), e = new V(0, 1, 0).cross(u); if (e.lengthSq() < 1e-6) e.set(1, 0, 0); e.normalize(); const n = new V().crossVectors(u, e), ang = Math.random() * Math.PI * 2, arc = clamp(.35 + Math.random() * .9, .2, 1.4), dir = u.clone().multiplyScalar(Math.cos(arc)).addScaledVector(e.multiplyScalar(Math.cos(ang)).addScaledVector(n, Math.sin(ang)).normalize(), Math.sin(arc)).normalize(); m.pos.copy(dir).multiplyScalar(groundAt(dir)); S.pos.copy(dir).multiplyScalar(topAt(dir) + SK / 1000); S.under = 0; S.hp = 100; still(m); hud.toast(`Respawned far away on ${S.F.b.name}`, 'A long way from where you fell.'); } else if (S.mode === 'EVA') { const d = new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize(); m.pos.addScaledVector(d, Math.max(.5, (S.F.b?.R || 1) * .25)); S.pos.copy(m.pos).addScaledVector(d, .012); S.hp = 100; } S.hop = null; S.cut = true; $('#fade').style.opacity = 1; setTimeout(() => $('#fade').style.opacity = 0, 260); }
export { gunMesh as makeGun, NAMES as GUNS } from './gun.js';
const topAt = p => { const P = world.planets.get(S.F.b); return S.sea || !P ? groundAt(p) : P.ground(p, undefined, 1e9); };          // the open ground above, holes or not: where the ship waits
function settle() { const n = slope(S.pos, S.heading, 5, WIDE), f = S.heading.clone().addScaledVector(n, -S.heading.dot(n)).normalize(); lookQ(f, n, S.vis); qa.setFromAxisAngle(X, -REST); S.vis.multiply(qa); }
function parked() {                                        // sharper ground came in under the waiting ship: it stays as high above it as before, or it would hang in the air, out of reach
  const b = S.F.b, P = world.planets.get(b), k = S.park ||= { b: null, p: new V(), t: 0 }; if (!P || S.rec || S.drift || S.sea || S.noShip || !S.F.rot || site(S.pos)) return void (k.b = null); const t = P.terrain(S.pos);
  if (k.b === b && k.p.equals(S.pos) && Math.abs(t - k.t) > 1e-6) { S.pos.setLength(S.pos.length() + t - k.t); settle(); } k.b = b; k.p.copy(S.pos); k.t = t;
}
function callShip() { const m = S.man; let to; if (S.noShip) return; S.drift = null; if (S.mode === 'WALK') { to = m.pos.clone().addScaledVector(m.h, .013); const deep = S.under > 4; to.setLength(topAt(to) + SK / 1000); to = site(m.pos)?.park(m.pos, SK / 1000) || to; if (deep) { S.rec = { a: S.pos.clone(), b: to, t: 0, d: clamp(S.pos.distanceTo(to) * 6, 1.6, 4) }; snd.play('ignite', .3); return hud.toast('Your ship waits up at the surface', `${F.dist(S.under / 1000)} above your head.`); } } else to = m.pos.clone().addScaledVector(fwdOf(m.q, t1), .014); S.rec = { a: S.pos.clone(), b: to, t: 0, d: clamp(S.pos.distanceTo(to) * 6, 1.6, 4) }; snd.play('ignite', .5); hud.toast('Ship on its way'); }
const still = m => { m.v.set(0, 0, 0); m.vz = m.mv = m.jt = m.jhold = 0; m.air = m.jh = false; m.tb = null; }, ENV = { ground: p => SR.floor(p, mpx.floor ? mpx.floor(p, groundAt(p)) : groundAt(p)), normal: p => mpx.normal?.(p) || slope(p, S.man.h, .5), block: (m, up) => { const p = t5.copy(m.pos).clone(), n = blockWalk(m, up, p); DG.body(m, up); if (n) return n; p.subVectors(m.pos, p); return p.lengthSq() > 1e-18 ? p.normalize() : null; }, hull: (m, up, dt, ev) => { const c = city(); if (!c?.sites.on) return false; for (const s of c.sites.L) if (s.st === 2 && s.move(m, dt, ev)) { mpx.built?.(m); return true; } return false; } };
function foothold(m) { m.te = world.planets.get(S.F.b)?.terrain(m.pos) || 0; m.tb = S.F.b; m.low = (m.te - m.pos.length()) * 1000 > 1.6; (m.tp ||= new V()).copy(m.pos); }          // where the ground was when you last stood on it. low: in a hole
function walk(dt) {
  if (S.arrest) return mpx.held(dt);
  if (S.rv && !S.hop) return mpx.rvRide(dt); if (S.car && !S.hop) return mpx.ride(dt);
  let m = S.man, a = axis(), [mx, my] = mouseTurn(dt, 22e-4 / gun.zs), up = t1.copy(m.pos).normalize().clone(), yaw = (held("left") - held("right")) * cv.cl_yawspeed * Math.PI / 180 * dt;
  if (S.navPos = m.pos, measure2(m.pos), recall(dt), parked(), m.h.applyAxisAngle(up, yaw - mx), m.h.addScaledVector(up, -m.h.dot(up)).normalize(), m.pitch = clamp(m.pitch - my + (held("lookup") - held("lookdown")) * 2.4 * dt, -1.56, 1.56), S.hop) return hopping(dt), pilot.update(dt, "jump", {}), still(m), foothold(m), m.open ??= !m.low, bodyWalk(dt, up);
  if (m.open != null && (m.open && S.under > 0 && (m.pos.setLength(world.planets.get(S.F.b)?.terrain(m.pos) || m.pos.length()), foothold(m), S.under = 0), m.open = null), m.tb === S.F.b && !m.low && S.under > 0 && !site(m.pos) && m.tp.equals(m.pos)) {
    let T = world.planets.get(S.F.b)?.terrain(m.pos) || 0;
    T > m.te + 1e-6 && (m.pos.setLength(m.pos.length() + T - m.te), m.te = T, m.tp.copy(m.pos), S.under = 0);
  }
  S.under > 0 && !S.noclip && !DG.near(m.pos, 4e-3) && !site(m.pos) && !mpx.inRoom?.() ? (m.lost = (m.lost || 0) + dt) > 0.4 && (m.lost = 0, m.pos.setLength(groundAt(m.pos)), still(m), m.v.set(0, 0, 0), m.vz = 0, S.under = 0) : m.lost = 0;
  let b = S.F.b, deep = S.under > 0, g = Q1.footG(b.g, b.R) * (S.under > 500 ? clamp(m.pos.length() / b.R, 0.02, 1) : 1), u = mpx.gee?.(m.pos, g) ?? g, P = world.planets.get(b), te = P?.terrain(m.pos) || 0;
  if (m.tb === b && !site(m.pos) && m.tp.equals(m.pos) && Math.abs(te - m.te) > 1e-6 && !(S.under > 0) && m.pos.setLength(m.pos.length() + te - m.te), near.sea && a.up < 0 && !m.air && OC.wet()) return OC.dive(1.2, m.v.clone().multiplyScalar(1 / 32).addScaledVector(up, -8));
  let sea = near.sea && (m.pos.length() - groundAt(m.pos)) * 1e3 < 1.5, C = Q1.CV, slow = a.boost || cv.cl_alwaysrun ? 1 : 0.5, run = I.sx || I.sy ? 1 : slow, wish = m.h.clone().multiplyScalar(a.fwd * (a.fwd < 0 ? C.cl_backspeed : C.cl_forwardspeed) * run).addScaledVector(new V().crossVectors(m.h, up), a.side * C.cl_sidespeed * (run < 1 ? 0.55 : 1)), l = wish.length();
  l > 0 && wish.divideScalar(l);
  let M = a.up > 0, taken = M && !S.jp.t && !!(mpx.leap?.() || mpx.chuteKey?.()) || M && !!S.bail && !!mpx.chuteKey && S.F.b.key === "earth" && !deep, jet = Q1.jetHold(S.jp, M, m.air, dt, { high: deep || m.air && (m.pos.length() - groundAt(m.pos)) * 1e3 > 1.9, taken: taken }) || !!held("jet"), armed = S.gun && !near.sea;
  if (S.jet = jet, S.noclip) {
    let d = fwdOf(lookQ(m.h, up, qa).multiply(qb.setFromAxisAngle(X, m.pitch)), new V()).multiplyScalar(a.fwd).addScaledVector(new V().crossVectors(m.h, up), a.side).addScaledVector(up, a.up);
    m.pos.addScaledVector(d, dt * (slow < 1 ? 0.01 : 0.04)), m.v.set(0, 0, 0), m.vz = 0, m.air = true;
    let R = groundAt(m.pos);
    S.noclip === 2 && m.pos.length() < R && m.pos.setLength(R);
  } else if (!BW.drive(m, dt, core)) {
    mpx.rope?.(m, up, dt, a, Q1.gravity(u));
    if (m.air && !jet && m.vz <= 0 && S.under > 1 && u < 9.81 && m.pos.length() > b.R * .05 && !mpx.inCore?.()) u = 9.81;          // down your own shaft you drop like a stone, on the smallest moon too. Jumps and the way up keep the world's own pull
    let E = m.pos.clone(), R = Q1.move(m, { wish: wish, speed: Math.min(l, C.sv_maxspeed * (sea ? 0.7 : 1)) * (jet && !sea && S.jetx || 1), jump: a.up > 0, hop: cv.cl_autohop, jet: jet && !sea, boost: S.jetx, down: a.up < 0 && u < 3, g: u }, ENV, dt);
    deep && (DG.rush(m, E, dt), E.dot(m.pos) < 0 && core(m, E)), R.jump && snd.play("jump", 0.7), jet && !sea && (m.air = true, m.jt = 1, S.jetSnd = S.time, jetFx(m, up, dt));
    let k = S.bail;
    if (S.bail && falling(m, up, dt, a), R.land < -140 && near.sea && OC.wet()) {
      let Y = m.v.clone().multiplyScalar(0.03125).addScaledVector(up, R.land / 32);
      return OC.dive(clamp(-R.land / 90, 1.5, 9), Y);
    }
    if (R.land) {
      m.jt = 0;
      let Y = -R.land / 32;
      Y > 2.5 ? snd.play("land", Math.min(0.6, Y * 0.05), 1.3) : snd.play(stepSnd(), 0.6), R.land < -650 && !sea && !deep && mpx.self(20, k && R.land < -1100 ? 38 : 5), SR.stomp(Y);
    }
  }
  foothold(m), m.mv = m.v.length() / 32, m.air ? m.jt = (m.jt || 0) + dt : m.jt = 0;
  let b2 = t2.copy(m.v);
  m.mv > 0.3 && m.dir.lerp(b2.normalize(), ex(dt, 14)).addScaledVector(up, -m.dir.dot(up)).normalize(), m.face.lerp(armed || S.view === 1 ? m.h : m.dir, ex(dt, 16)).addScaledVector(up, -m.face.dot(up)).normalize(), S.speed = Math.hypot(m.mv, m.air ? m.vz / 32 : 0) / 1e3;
  let m2 = sea && !m.air ? "swim" : m.air ? m.jt > 0.15 || u < 3 ? "jump" : "run" : m.mv < 0.25 ? "idle" : "run";
  m.st = m2, m.sp = (m.dir.dot(m.face) < -0.35 ? -1 : 1) * (m2 === "run" ? 11 * clamp(m.mv / 9.5, 0.4, 1.6) : 0.8), m.armed = armed && m2 !== "swim", pilot.update(dt, m2, { speed: m.sp, aim: m.armed ? m.pitch : void 0, kick: gun.kick }), bodyWalk(dt, up);
}
function core(m, from) { m.vz = -m.vz; m.pitch = -m.pitch; S.turn = Math.PI; const u = m.pos.clone().normalize(); for (const d of [m.h, m.dir, m.face]) d.addScaledVector(u, -d.dot(u)).normalize(); if (S.cored !== S.F.b.key) { S.cored = S.F.b.key; snd.play('found', .8); hud.toast(`The middle of ${S.F.b.name}`, 'Nothing pulls on you here. From now on every way is up.', 'good'); } }          // past the centre, down becomes up
function blockWalk(m, up, from) {
  if (SR.riding(m) && m.v.length() < 1.2) return;
  if (SR.push(m.pos, 0.3), mpx.shoulder?.(m.pos, 0.3), S.under > 3) return mpx.walls?.(m, up, from, 0);
  let h = (m.pos.length() - groundAt(m.pos)) * 1e3, i = m.mv > 10.5;
  for (let o of [...near.solid]) {
    let k = (o.tree ? 0.28 : o.s * 0.82) + 0.25;
    if (h > (o.tree ? 5 : o.s * 0.8)) continue;
    let d = t2.copy(m.pos).sub(o.p);
    d.addScaledVector(up, -d.dot(up));
    let l = d.length() * 1e3;
    if (l < k && l > 1e-3) {
      if (i) {
        let c = near.hits.find((u) => u.key === o.key);
        if (c) {
          gun.rock(c, 999, up, true, m.pos, m.v.clone().normalize());
          continue;
        }
      }
      m.pos.addScaledVector(d.normalize(), (k - l) / 1e3);
    }
  }
  return mpx.walls?.(m, up, from, h);
}
function bodyWalk(dt, up) { const m = S.man; lookQ(m.face, up, qb); qa.setFromAxisAngle(Y, Math.PI); qb.multiply(qa); if (m.st === 'swim' && !S.hop) { qa.setFromAxisAngle(X, 1.25); qb.multiply(qa); } m.body.slerp(qb, ex(dt, 14)); }
function measure2(p) { const s = S.pos; S.pos = p; measure(); S.pos = s; }
function eva(dt) {
  const m = S.man, a = axis(), [mx, my] = mouseTurn(dt, .0019); measure2(m.pos); recall(dt); if (!S.grab) { qa.setFromEuler(eu.set(-my, -mx, -a.roll * 1.3 * dt, 'YXZ')); m.q.multiply(qa).normalize(); }
  if (S.hop) { hopping(dt); pilot.update(dt, 'float', {}); m.body.slerp(qb.copy(m.q).multiply(qa.setFromAxisAngle(Y, Math.PI)), ex(dt, 2)); return; }
  if (S.grab) { const G = S.grab; G.t += dt / 4.2; m.pos.lerp(G.p, ex(dt, 6)); lookQ(t1.copy(G.n).negate(), t2.copy(Y).applyQuaternion(m.q), qb); qb.multiply(qa.setFromAxisAngle(Y, Math.PI)); m.body.slerp(qb, ex(dt, 6)); pilot.update(dt, 'grab', {}); S.speed = 0; m.vel.set(0, 0, 0); m.q.multiply(qa.setFromEuler(eu.set(-my, -mx, 0, 'YXZ'))); if (G.t >= 1 && !G.done) { G.done = 1; const b = S.F.b, n = log.add('s', b.key); snd.play('found', .7); hud.toast(n ? `${b.name} repaired` : `${b.name} checked`, b.d.facts?.[1] || b.d.facts?.[0], 'good'); log.add('v', b.key); mission('fix'); } if (a.fwd < 0 || a.up || (G.done && a.fwd)) { m.vel.copy(G.n).multiplyScalar(.0016); S.grab = null; } return; }
  const f = fwdOf(m.q, new V()), r = t2.copy(X).applyQuaternion(m.q).clone(), u = t3.copy(Y).applyQuaternion(m.q).clone(), v = a.boost ? .028 : .0052, on = a.fwd || a.side || a.up; const w = f.clone().multiplyScalar(a.fwd).addScaledVector(r, a.side * .8).addScaledVector(u, a.up * .8).multiplyScalar(v); m.vel.lerp(w, ex(dt, on ? 1.5 : .55)); m.pos.addScaledVector(m.vel, dt); S.speed = m.vel.length();
  if (on) S.jetSnd = S.time; if (on && Math.random() < dt * 22) puff(m.pos, w.clone().normalize(), -1);
  const b = S.F.b; if (S.nav && S.F.b === S.nav && S.F.rot) { const g = groundAt(m.pos); if (m.pos.length() < g + .0004) { m.pos.setLength(g); S.mode = 'WALK'; const up = m.pos.clone().normalize(); m.h.copy(f).addScaledVector(up, -f.dot(up)).normalize(); m.face.copy(m.h); m.dir.copy(m.h); S.view = 1; S.cut = true; m.pitch = -.1; still(m); m.st = 'idle'; } } else if (small(b)) { const l = m.pos.length(); if (l < .0009) m.pos.setLength(.0009); }
  const fw = a.fwd > 0 || (S.speed > .001 && a.fwd >= 0); m.lean = lerp(m.lean || 0, fw ? 1 : .15, ex(dt, 2)); qb.copy(m.q).multiply(qa.setFromAxisAngle(Y, Math.PI)).multiply(qa.setFromAxisAngle(X, 1.35 * m.lean)); m.body.slerp(qb, ex(dt, 3.5)); pilot.update(dt, fw ? 'swim' : 'float', { speed: clamp(S.speed / .0052, .3, 2.2) });
}
const ray = new THREE.Raycaster(); function tryGrab() {
  const b = S.F.b, m = S.man; if (!small(b)) return; const mo = world.models.get(b); if (!mo) return; const p = toW(m.pos, new V()).applyQuaternion(b.qInv).multiplyScalar(1000), o = mo.clone(); o.position.set(0, 0, 0); o.quaternion.identity(); if (b.type === 'craft') { o.quaternion.copy(mo.quaternion).premultiply(b.qInv); } o.updateMatrixWorld(true); let best = null; for (let i = 0; i < 26; i++) { const c = i ? t1.set(Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 3.1 + 1)).multiplyScalar(b.R * 1000 * .5 * ((i % 5) / 4)) : t1.set(0, 0, 0); ray.set(p, c.clone().sub(p).normalize()); ray.far = 400; const h = ray.intersectObject(o, true)[0]; if (h && (!best || h.distance < best.distance)) best = h; } const n = best ? p.clone().sub(best.point).normalize() : p.clone().normalize(), q = best ? best.point : n.clone().multiplyScalar(1); S.grab = { t: 0, p: q.clone().addScaledVector(n, .62).multiplyScalar(.001), n }; toF2(S.grab.p, b); toF2(S.grab.n, b); snd.play('grab', .8); setTimeout(() => S.grab && snd.play('fix', .7), 900);
}
const toF2 = (v, b) => { if (!S.F.rot) v.applyQuaternion(b.q); };

// ------------------------------------------------------------------ what can I do here
const KN = { Q: 'togglegun', F: 'use', G: 'go', J: 'eva', 1: 'impulse 1', C: 'callship', R: 'reload', SPACE: '+jump', BACKSPACE: 'quitrace' }, context = () => what().map(p => [p[0] && label(KN[p[0]] || '', ''), p[1], p[2]]);           // the prompt shows the key you bound yourself
function what() {
  const o = [], m = S.man, d = S.noShip ? 1e9 : m.pos.distanceTo(S.pos) * 1000; if (S.dead || S.nuke || BN.H.on || (S.sea && S.mode !== 'WALK')) return o; if (S.bust) return BU.ready() ? [['F', 'REBUILD THE SHIP', 'act'], ['J', 'JUMP OUT', 'eva']] : [['J', 'JUMP OUT', 'eva']]; if (S.stand) return touch ? [] : [['Q', 'SIT DOWN', 'gun']]; if (S.racing) return [['BACKSPACE', 'QUIT RACE', 'quitrace']]; if (S.mode === 'FLY') { if (S.ap) o.push(['G', 'STOP AUTOPILOT', 'go']); else if (S.land) o.push(['F', 'CANCEL LANDING', 'act']); else { if (canLand()) o.push(['F', OC.wet() ? 'DIVE INTO THE SEA' : `LAND ON ${S.nav.name.toUpperCase()}`, 'act']); else if (S.target && !here(S.target)) o.push(['G', `FLY TO ${S.target.name.toUpperCase()}`, 'go']); o.push(['J', 'JUMP OUT', 'eva']); if (S.hot && !touch && !S.ap && (mpx.close(1.5) || mpx.drones().some(o => !o.tame))) o.push(['1', 'JOHN SHOOTS', 'gun']); } }
  else if (S.mode === 'LANDED') { o.push(['J', 'JUMP OUT', 'eva'], [touch ? '' : 'SPACE', 'TAKE OFF', 'lift']); } else if (S.mode === 'WALK') { if (!S.hop) { const k = d < 14 ? null : mpx.parked(), w = mpx.what?.(o); if (w) return o; if (d < 14) o.push(['F', 'BOARD SHIP', 'act']); else { if (k) o.push(['F', `TAKE ${k.name.toUpperCase()}'S SHIP`, 'act']); if (!S.noShip && d > 60) o.push([S.sea || near.sea ? 'F' : S.gun ? 'C' : 'R', 'CALL SHIP', 'recall']); } } } else if (S.mode === 'EVA' && !S.hop) { if (S.grab) o.push(['F', 'LET GO', 'act']); else if (d < 15) o.push(['F', 'BOARD SHIP', 'act']); else o.push(['R', 'CALL SHIP', 'recall']); if (!S.grab && satNear()) o.unshift(['F', 'GRAB ON AND REPAIR', 'act']); } return o;
}
const canLand = () => S.nav && solid(S.nav) && S.F.b === S.nav && S.navAlt < Math.max(3, Math.min(S.nav.type === 'star' ? 40000 : 1000, S.nav.R * .35)), satNear = () => small(S.F.b) && S.man.pos.length() < S.F.b.R + .007, here = t => t.b && !t.place && S.F.b === t.b;
function act() {
  if (S.hop || S.dead || S.nuke) return; if (S.mode === 'WALK' && !S.car && !S.rv && AR.AR.near) return AR.pickupNear(); if (S.bust) return BU.fix(); if (S.mode === 'WALK' && mpx.car?.()) return; if (S.mode === 'WALK' && (S.noShip || S.man.pos.distanceTo(S.pos) > .014) && mpx.greet?.()) return; if (S.mode === 'FLY') { if (S.land) { S.land = null; return; } if (canLand()) { S.ap = null; S.land = { t: 0 }; S.lookY = S.lookP = 0; snd.play('lock', .6); } else if (small(S.F.b)) stepOut(); else hud.toast('Too high to land', S.nav ? `Get closer to ${S.nav.name} first, or press ${label('eva')} to jump out here.` : `Fly up to a world first, or press ${label('eva')} to jump out here.`); } else if (S.mode === 'LANDED') stepOut(); else if (S.mode === 'WALK') { const k = mpx.parked(); if (!S.noShip && S.man.pos.distanceTo(S.pos) < .014) S.sea ? OC.rise() : board(); else if (k) mpx.steal(k); else if (!S.noShip && (S.sea || near.sea)) callShip(); else if (!S.noShip) hud.toast('The ship is too far away', touch ? 'CALL SHIP brings it to you.' : `Press ${label('callship')} and it will come to you.`); } else if (S.mode === 'EVA') { if (S.grab) { S.man.vel.copy(S.grab.n).multiplyScalar(.0016); S.grab = null; } else if (satNear()) tryGrab(); else if (S.man.pos.distanceTo(S.pos) < .016) board(); }
}
function setTarget(t, quiet) { S.target = t; if (t && !quiet) snd.play('lock', .6); S.fact = 0; S.factT = S.time; }
function go(key, engage = true) {
  let t = null; if (key.startsWith('pilot:')) { const o = mpx.pilot(+key.slice(6)); if (o) t = { pilot: o.id, name: o.name }; } else if (key === 'outside') t = { outside: 1, name: 'Outside the Milky Way' }; else if (key.startsWith('place:')) { const p = resolvePlace(key.slice(6)); if (p) t = { b: p.body, place: p, name: p.name, sub: p.sub }; } else if (key.startsWith('hyg:')) t = starTarget(+key.slice(4)); else if (key.startsWith('norad:')) { const b = sats.spawn(key.slice(6)); if (b) t = { b, name: b.name }; } else if (bodies[key]) t = { b: bodies[key], name: bodies[key].name }; if (!t) { hud.toast('Still loading', 'Satellite and place data is on its way. Try again in a few seconds.'); return; } setTarget(t, engage); if (engage) engageAP();
}
function engageAP() { const t = S.target; if (!t) return; if (S.bust) return void hud.toast('Course set: ' + t.name, 'Put the ship back together first.'); if (S.mode === 'WALK' || S.mode === 'EVA') { snd.play('course_set', .7); hud.toast('Course set: ' + t.name, 'Get back in the ship first.'); return; } if (here(t) && S.pos.length() < t.b.R * 2 + .05) { hud.toast('You are already here'); return; } stand(false); const lifting = S.mode === 'LANDED' || S.navAlt < 1; if (S.mode === 'LANDED') { S.mode = 'FLY'; S.liftT = 0; lookQ(S.heading, S.pos.clone().normalize(), S.q); dust(2.2); } S.land = null; S.cruise = false; S.ap = { t, age: 0 }; S.lookY = S.lookP = 0; snd.play('course_set', .95); if (lifting) setTimeout(() => { snd.play('launch', 1); S.shake = Math.max(S.shake, 1.5); }, 420); hud.toast('Course: ' + t.name, touch ? 'Autopilot is flying. Drag to look around.' : 'Autopilot is flying. Move the mouse to look around.'); }
function starTarget(i) { const h = world.starMap.get(i); if (h) return { b: h, name: h.name }; const key = 'hyg' + i; if (!bodies[key]) { const T = cat.T[i], M = cat.abs[i], bc = T < 4500 ? -(((4500 - T) / 1000) ** 1.6) : T > 8000 ? -((T - 8000) / 9000) : 0, L = 10 ** (-.4 * (M + bc - 4.74)), R = clamp(Math.sqrt(L) * (5772 / T) ** 2, .01, 1200); const gal = new V(cat.pos[i * 3], cat.pos[i * 3 + 1], cat.pos[i * 3 + 2]).multiplyScalar(LY); const cl = (cat.spect[i] || '')[0], cn = { O: 'Blue star', B: 'Blue-white star', A: 'White star', F: 'Yellow-white star', G: 'Yellow star', K: 'Orange star', M: 'Red star' }[cl] || 'Star'; const b = EP.addStar(key, { name: cat.names[i] || 'Unnamed star', kind: `${cn} (${cat.spect[i] || 'type unknown'})`, R: R * 695700, T, temp: F.num(Math.round(T / 100) * 100) + ' K', facts: [L > 1 ? `It gives off about ${F.num(L, L < 10 ? 1 : 0)} times as much light as the Sun.` : `It gives off about ${(L * 100).toPrecision(2)}% of the Sun's light.`, `The light you see from it at home left ${F.num(gal.length() / LY)} years ago.`, 'Its size here is estimated from its brightness and colour.'] }, gal); b.cat = i; world.starMap.set(i, b); } return { b: bodies[key], name: bodies[key].name }; }

// ------------------------------------------------------------------ cameras
const camW = new V(), camF = new V(), camO = new V(), foc = new V();       // camO: camera offset from what it follows (km), kept apart so it survives at galactic distances
function camera(dt) {
  const inShip = S.mode === 'FLY' || S.mode === 'LANDED' || S.mode === 'TITLE'; let fov = 60; if (I.wheel && S.building) { mpx.buildWheel?.(Math.sign(I.wheel)); I.wheel = 0; } if (I.wheel && gun.scoped) { gun.dial(I.wheel); I.wheel = 0; } if (I.wheel && (S.mode === 'WALK' || S.stand) && S.man.armed && !touch) { S.wa = (S.wa || 0) + I.wheel; if (Math.abs(S.wa) > .6) { gun.next(Math.sign(S.wa)); S.wa = 0; } I.wheel = 0; } if (I.wheel && S.mode !== 'TITLE') { if (S.view === 1) { if (I.wheel > 0 || inShip) { S.view = 3; S.cut = true; if (inShip) S.zoom = 3; else S.man.dist = 2; } } else if (inShip) S.zoom = clamp(S.zoom * Math.pow(1.13, I.wheel), 1.35, 60); else S.man.dist = clamp(S.man.dist * Math.pow(1.13, I.wheel), 1.1, 16); } I.wheel = 0; const q = new QU();
  if (S.mode === 'TITLE') { const t = S.time * .05; const ut = t5.copy(S.pos).normalize().clone(), hv = t1.set(0, 0, -1).applyQuaternion(S.q).clone(); hv.addScaledVector(ut, -hv.dot(ut)).normalize(); lookQ(hv, ut, q); q.multiply(qa.setFromEuler(eu.set(-.36, 2.45 + Math.sin(t) * .35, 0, 'YXZ'))); camF.copy(t1.set(0, 0, 13).applyQuaternion(q)).multiplyScalar(.001).addScaledVector(t2.set(-3.6 * (W > H ? 1 : 0), W > H ? 0 : -3, 0).applyQuaternion(q), .001); fov = W > H ? 46 : 66; }
  else if (mpx.cine?.(q, camF)) { if (S.nuke) fov = S.nuke.fov; }
  else if (IM.view(q, camF)) { }
  else if (S.stand) { const m = S.man, up = hatchUp(t1).clone(), off = m.pos.clone().sub(S.pos); lookQ(m.h, up, q); q.multiply(qa.setFromAxisAngle(X, m.pitch)); if (S.view === 1) { camF.copy(off).addScaledVector(up, .00162).addScaledVector(m.h, .00012); fov = Math.atan(Math.tan(37 * Math.PI / 180) / gun.zs) * 360 / Math.PI; } else camF.copy(t2.set(1.7, 1.7, m.dist + 2.6).applyQuaternion(q)).multiplyScalar(.001).add(off).addScaledVector(up, .0016); }
  else if (inShip && S.view === 1) { const ly = S.lookY - S.yawR * .07, lp = S.lookP + (S.mode === 'LANDED' ? REST * .55 : 0); q.copy(S.vis).multiply(qa.setFromEuler(eu.set(lp + (S.pitR || 0) * .03, ly, 0, 'YXZ'))); camF.copy(eye(t1)).applyQuaternion(S.vis).multiplyScalar(.001); fov = 84 + S.boost * 7 + S.fast * 13; }
  else if (inShip) { const lg = S.mode === 'LANDED'; if (lg) { lookQ(S.heading, t5.copy(S.pos).normalize().clone(), qb); S.camQ.slerp(qb, ex(dt, 4)); } else S.camQ.slerp(S.q, ex(dt, S.ap || S.land ? 3 : 8)); q.copy(S.camQ).multiply(qa.setFromEuler(eu.set(S.lookP - (lg ? .2 : 0), S.lookY, 0, 'YXZ'))); const w = 1 - sm(S.zoom, 3.2, 13), z = S.zoom * (1 + S.boost * .28 * (1 - w)) * (H > W ? 1.4 : 1); camF.copy(t1.set(0, z * lerp(.24, .10, w), z).applyQuaternion(q)); if (w > 0) camF.add(t2.set(0, ship.sit.y + 1.24, ship.sit.z - .12).applyQuaternion(S.vis).multiplyScalar(w)); camF.multiplyScalar(.001); fov = lerp(60 + S.boost * 12 + S.fast * 20, 50, w); }
  else if (S.mode === 'WALK' && (S.car || S.rv)) { const m = S.man, up = t1.copy(m.pos).normalize().clone(); lookQ(m.h, up, q); q.multiply(qa.setFromAxisAngle(X, m.pitch)); fov = mpx.eye(q, camF, up); if (gun.zs > 1) fov = Math.atan(Math.tan(fov * Math.PI / 360) / gun.zs) * 360 / Math.PI; }
  else if (S.mode === 'WALK') { const m = S.man, up = t1.copy(m.pos).normalize().clone(); lookQ(m.h, up, q); q.multiply(qa.setFromAxisAngle(X, m.pitch)); if (S.turn) { q.multiply(qa.setFromAxisAngle(Z, S.turn)); S.turn *= 1 - ex(dt, 2.2); if (S.turn < .002) S.turn = 0; } const sw = S.sea ? 0 : m.st === 'swim' ? .5 : 1; if (S.view === 1) { const bob = m.air ? 0 : Math.min(1, m.mv / 9) * 1.75 * cv.cl_bob; camF.copy(up).multiplyScalar(.00168 * sw + Math.sin(pilot.t * 2) * bob * .001).addScaledVector(m.h, .00012); fov = Math.atan(Math.tan(37 * Math.PI / 180) * BW.kick() / gun.zs) * 360 / Math.PI; } else camF.copy(t2.set(m.armed ? .62 : .45, .1, m.dist).applyQuaternion(q)).multiplyScalar(.001).addScaledVector(up, .0015 * sw); }
  else { const m = S.man; q.copy(m.q); if (S.view === 1) { camF.set(0, 0, 0); fov = 72; } else { camF.copy(t2.set(.3, .75, m.dist).applyQuaternion(q)).multiplyScalar(.001); } }
  camO.copy(camF); foc.copy(inShip ? S.pos : S.man.pos); camF.add(foc);
  if (S.F.b === S.nav && S.F.rot && solid(S.nav) && S.navAlt < 1 && S.view !== 1 || S.mode === 'WALK') { const inRm = !!mpx.inRoom?.(); if (S.mode === 'WALK' && S.view === 1 && !S.sea && S.under > .3 && !inRm && DG.eye(camF, t4.copy(foc).normalize().clone())) camO.copy(camF).sub(foc); if (S.view !== 1 && !site(foc) && !inRm && DG.near(foc, .03)) { const k = DG.look(t5.copy(foc).addScaledVector(t4.copy(foc).normalize(), .0012).clone(), camF); if (k < .999) { camO.multiplyScalar(Math.max(.04, k * .92)).addScaledVector(t4, .0012 * (1 - k)); camF.copy(foc).add(camO); } } const g = (site(foc) || inRm) ? 0 : (DG.near(camF, .001) && !DG.rock(camF) ? 0 : groundAt(camF)) + (S.mode === 'WALK' ? .0004 : .0012), l = camF.length(); if (l < g) { camF.setLength(g); camO.copy(camF).sub(foc); } if (S.view !== 1 && city() && !(S.dead > 0)) { t3.copy(camO); let k = 1; if (site(foc)) k = site(foc).sight(foc, camF); else for (let i = 1; i <= 8; i++) if (city().inside(t2.copy(foc).addScaledVector(t3, i / 8))) { k = (i - 1) / 8; break; } S.camK = Math.min(k, lerp(S.camK ?? 1, k, ex(dt, 4))); if (S.camK < .999) { camO.multiplyScalar(Math.max(.12, S.camK)); camF.copy(foc).add(camO); } if (S.mode === 'WALK') { let n = 0; for (let i = 3; i <= 8; i++) n = Math.max(n, SR.over(t2.copy(foc).addScaledVector(camO, i / 8))); S.camL = lerp(S.camL ?? 0, n, ex(dt, n > (S.camL || 0) ? 16 : 3)); if (S.camL > .01) { camO.addScaledVector(t2.copy(foc).normalize(), S.camL / 1000); camF.copy(foc).add(camO); } } /* a car right behind you: look over it */ } }
  S.shake *= 1 - ex(dt, 2.2); const sh = (S.shake * .012 + (S.mode === 'FLY' ? S.boost * .0016 : 0)) * (S.view === 1 ? .6 : 1) / Math.max(1, gun.zs); if (sh > 1e-5) { const t = S.time * 31; q.multiply(qa.setFromEuler(eu.set(Math.sin(t * 1.3) * sh, Math.sin(t * 1.7 + 2) * sh, Math.sin(t * .9 + 1) * sh))); }
  cam.quaternion.copy(q).premultiply(fq()); cam.position.set(0, 0, 0); if (cv.fov !== 90 && S.mode !== 'TITLE') fov = clamp(Math.atan(Math.tan(fov * Math.PI / 360) * Math.tan(cv.fov * Math.PI / 360)) * 360 / Math.PI, 1, 172); if (H > W && cv.fov <= 90) fov = Math.min(96, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.42) * 180 / Math.PI); if (Math.abs(cam.fov - fov) > .01) { cam.fov += (fov - cam.fov) * (S.cut ? 1 : ex(dt, gun.w === 1 && S.view === 1 ? 22 : 6)); cam.updateProjectionMatrix(); } S.cut = false; cam.updateMatrixWorld(true); toW(camF, camW);
}
const eye = o => o.set(0, 1.02, ship.seat.z + .1);
function place() {                                        // put ship and pilot where the camera sees them
  const w = fq(); ship.root.position.copy(toW(t1.copy(S.pos).sub(foc).sub(camO), t2)).multiplyScalar(1000); ship.root.quaternion.copy(S.vis).premultiply(w); if (Math.abs(S.sus) > .001) ship.root.position.addScaledVector(t3.copy(Y).applyQuaternion(ship.root.quaternion), clamp(S.sus, -.34, .3)); const inShip = S.mode === 'FLY' || S.mode === 'LANDED' || S.mode === 'TITLE', fp = S.view === 1; const cockpit = inShip && fp && !S.stand && S.mode !== 'TITLE'; ship.setInside(cockpit); cock.root.visible = cockpit; ship.root.visible = !S.dead && !S.noShip && !S.nuke;
  if (cockpit) { cock.root.position.set(0, 0, 0); cock.root.quaternion.copy(ship.root.quaternion); }
  if (inShip && !S.stand) { if (pilot.root.parent !== ship.root) { ship.root.add(pilot.root); } pilot.root.position.copy(ship.sit); pilot.root.quaternion.setFromAxisAngle(Y, Math.PI); pilot.root.scale.setScalar(.95); pilot.root.visible = (!fp || S.mode === 'TITLE') && !S.dead; }
  else { if (pilot.root.parent !== world.scene) world.scene.add(pilot.root); const m = S.man; pilot.root.scale.setScalar(1); pilot.root.quaternion.copy(m.body).premultiply(w); const c = S.mode === 'EVA' ? t3.set(0, -1.02, 0) : m.st === 'swim' ? t3.set(0, -1.2, .1) : t3.set(0, 0, 0); pilot.root.position.copy(toW(t1.copy(m.pos).sub(foc).sub(camO), t2)).multiplyScalar(1000).add(t4.copy(c).applyQuaternion(pilot.root.quaternion)); pilot.root.visible = !fp && !S.dead && !S.arrest?.hidden; if (S.car || S.rv) { const s = mpx.seat(t1); pilot.root.visible = !fp && !!s; if (s) { pilot.root.position.copy(toW(t1.copy(s).sub(foc).sub(camO), t2)).multiplyScalar(1000); if (S.rv && mpx.seatQ) pilot.root.quaternion.copy(mpx.seatQ()).premultiply(w); } } }
}
// ------------------------------------------------------------------ particles: exhaust dust, jet puffs, speed lines, ring ice
const PN = low ? 420 : 1100, P = { p: Array.from({ length: PN }, () => ({ l: 0, x: new V(), v: new V(), s: 1, c: 0 })), i: 0 }; let pts, lines, ice, jetGrp, jetLight, jetFlames = [];
function makeFx() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3)); g.setAttribute('a', new THREE.BufferAttribute(new Float32Array(PN * 4), 4)); pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { h: { value: 1000 }, l: { value: 1 } }, transparent: true, depthWrite: false, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute vec4 a; uniform float h; varying vec4 v; void main(){ v = a; vec4 m = modelViewMatrix*vec4(position,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(300.,fract(a.w)*20.*h/max(.3,-m.z)); if(floor(a.w)<1.) gl_Position = vec4(2.,2.,2.,1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying vec4 v; uniform float l; void main(){
#include <logdepthbuf_fragment>
float r = length(gl_PointCoord*2.-1.); if(r>1.) discard; gl_FragColor = vec4(v.rgb*l,(floor(v.w)-1.)/200.*(1.-r)*(1.-r)); }` })); pts.frustumCulled = false; pts.renderOrder = 9; world.scene.add(pts);
  jetGrp = new THREE.Group(); jetGrp.visible = false; jetGrp.renderOrder = 10;
  const fGeo = new THREE.ConeGeometry(.22, 1.8, 12, 1, true); fGeo.rotateX(Math.PI); fGeo.translate(0, -.9, 0);
  const cGeo = new THREE.ConeGeometry(.11, 1.15, 10, 1, true); cGeo.rotateX(Math.PI); cGeo.translate(0, -.58, 0);
  const fMat = new THREE.MeshBasicMaterial({ color: 0xff6b1a, transparent: true, opacity: .78, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const sx of [-.24, .24]) {
    const outer = new THREE.Mesh(fGeo, fMat.clone()), inner = new THREE.Mesh(cGeo, cMat.clone());
    outer.position.set(sx, .12, -.1); inner.position.set(sx, .12, -.1);
    jetGrp.add(outer, inner); jetFlames.push(outer, inner);
  }
  const washGeo = new THREE.RingGeometry(.15, 1.0, 28); washGeo.rotateX(-Math.PI / 2);
  const wash = new THREE.Mesh(washGeo, new THREE.MeshBasicMaterial({ color: 0xff9a3a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  wash.name = 'wash'; jetGrp.add(wash);
  jetLight = new THREE.PointLight(0xff8e30, 0, 34, 1.4); jetLight.position.set(0, -.3, 0); jetGrp.add(jetLight);
  world.scene.add(jetGrp); world.hide?.push(jetGrp);
  const n = low ? 50 : 90, lg = new THREE.BufferGeometry(), lp = new Float32Array(n * 6), la = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = 26 + Math.random() ** .6 * 80, z = Math.random(); lp.set([Math.cos(a) * r, Math.sin(a) * r, z, Math.cos(a) * r, Math.sin(a) * r, z], i * 6); la[i * 2] = 0; la[i * 2 + 1] = 1; } lg.setAttribute('position', new THREE.BufferAttribute(lp, 3)); lg.setAttribute('e', new THREE.BufferAttribute(la, 1)); lines = new THREE.LineSegments(lg, new THREE.ShaderMaterial({ uniforms: { o: { value: 0 }, L: { value: 1 }, A: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float e; uniform float o,L; varying float v; void main(){ float z = fract(position.z+o)*320.-260.; v = (1.-e)*smoothstep(-260.,-120.,z)*smoothstep(60.,10.,z); vec4 m = modelViewMatrix*vec4(position.xy,z-e*L,1.); gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying float v; uniform float A; void main(){
#include <logdepthbuf_fragment>
gl_FragColor = vec4(vec3(.55,.75,1.)*v*A,1.); }` })); lines.frustumCulled = false; lines.renderOrder = 9; world.scene.add(lines);
  const ig = new THREE.IcosahedronGeometry(1, 1), ip = ig.attributes.position; for (let i = 0; i < ip.count; i++) { const x = ip.getX(i), y = ip.getY(i), z = ip.getZ(i), k = 1 + .25 * Math.sin(x * 4 + y * 3) + .18 * Math.sin(z * 6 - y * 2); ip.setXYZ(i, x * k, y * k * .8, z * k); } ig.computeVertexNormals(); const N = low ? 500 : 1500; ice = new THREE.InstancedMesh(ig, new THREE.MeshStandardMaterial({ color: 0xe9e2d6, roughness: .55, envMapIntensity: .6 }), N); ice.frustumCulled = false; ice.visible = false; ice.seed = Array.from({ length: N }, (_, i) => [Math.random(), Math.random(), Math.random(), Math.random() < .985 ? .12 + Math.random() ** 3 * 1.5 : 2 + Math.random() * 4, Math.random() * 6]); world.scene.add(ice); marks = new Marks(world.scene, low); WP.init(world.scene, low); gun = new Gun(world.scene, pilot, low);
}
function emit(xKm, v, s, l, c, o = 1) { const p = P.p[P.i = (P.i + 1) % PN]; p.l = p.m = l; p.x.copy(xKm); p.v.copy(v); p.s = s; p.c = c; p.o = o; }
function dust(k) { if (!S.nav || S.F.b !== S.nav) return; const up = t1.copy(S.pos).normalize().clone(), c = near.al || [.4, .38, .35], g = groundAt(S.pos); for (let i = 0; i < 46 * k; i++) { const a = Math.random() * 6.283, d = new V(Math.cos(a), 0, Math.sin(a)).applyQuaternion(qa.setFromUnitVectors(Y, up)); emit(t2.copy(up).multiplyScalar(g + .0004).addScaledVector(d, .002 + Math.random() * .006), d.multiplyScalar((2 + Math.random() * 7) / 1000).addScaledVector(up, Math.random() * .003), 1.2 + Math.random() * 2.2, 1.4 + Math.random() * 1.6, c.map(x => Math.min(1, x * 2.2 + .03))); } }
function puff(p, dir, sgn) { emit(t2.copy(p).addScaledVector(dir, sgn * .0005), t3.copy(dir).multiplyScalar(sgn * .005).add(t4.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.0016)), .22, .7, [.8, .9, 1]); }
function jetFx(m, up, dt) {
  const jh = m.jhold || 0, k = clamp(1 + jh * .28, 1, 2.8), alt = (m.pos.length() - groundAt(m.pos)) * 1000;
  const r = t3.crossVectors(m.h, up).normalize(), base = t4.copy(m.pos).addScaledVector(up, -.00018);
  const per = low ? 2 : 4;
  for (let i = 0; i < per; i++) {
    const sx = (i & 1 ? 1 : -1) * .00024, p = t2.copy(base).addScaledVector(r, sx).addScaledVector(m.h, -.00008);
    // Bright white-gold core sparks blasting straight downward
    emit(p, up.clone().multiplyScalar(-.018 * k - Math.random() * .014 * k).addScaledVector(r, (Math.random() - .5) * .0035).addScaledVector(m.h, (Math.random() - .5) * .0035), .45 + Math.random() * .35 * k, .22 + Math.random() * .16, [2.8, 1.9, .75], 1.1);
    // Fiery orange plasma exhaust plume
    emit(p, up.clone().multiplyScalar(-.011 * k - Math.random() * .009 * k).addScaledVector(r, (Math.random() - .5) * .005).addScaledVector(m.h, (Math.random() - .5) * .005), .85 + Math.random() * .85 * k, .38 + Math.random() * .26, [2.2, .75, .18], .95);
  }
  // Thick billowing smoke trail
  if (Math.random() < dt * (low ? 22 : 42)) emit(base, up.clone().multiplyScalar(-.004 - Math.random() * .004).add(new V(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.0045)), 1.4 + Math.random() * 1.6 * k, .9 + Math.random() * .8, [.62, .58, .55], .65);
  // Radial ground-wash dust and sparks when hovering close to the surface
  if (alt < 16) {
    const w = 1 - alt / 16, al = near.al || [.45, .42, .38], gPos = up.clone().multiplyScalar(groundAt(m.pos) + .00025);
    const wn = low ? 2 : 5;
    for (let i = 0; i < wn; i++) {
      const a = Math.random() * 6.2832, d = new V(Math.cos(a), 0, Math.sin(a)).applyQuaternion(qa.setFromUnitVectors(Y, up));
      emit(gPos.clone().addScaledVector(d, .0005 + Math.random() * .0014), d.multiplyScalar(.008 + Math.random() * .014 * (1 + w)).addScaledVector(up, .0012 + Math.random() * .0025), 1.1 + Math.random() * 1.8 * (1 + w * .6), .65 + Math.random() * .55, i === 0 ? [2.1, .95, .3] : al.map(x => Math.min(1, x * 2 + .18)), .75);
    }
  }
}
function fx(dt) {
  const mj = S.man, jOn = S.mode === 'WALK' && S.jet && !near.sea && !S.dead && !S.sea;
  if (jetGrp) {
    jetGrp.visible = jOn;
    if (jOn) {
      const up = t1.copy(mj.pos).normalize(), k = clamp(1 + (mj.jhold || 0) * .28, 1, 2.8), flick = .82 + Math.random() * .38;
      toW(t2.copy(mj.pos).sub(foc).sub(camO), jetGrp.position).multiplyScalar(1000);
      jetGrp.quaternion.copy(lookQ(mj.face, up, qb)).premultiply(fq());
      jetFlames.forEach((fm, i) => { const inner = i & 1; fm.scale.set(flick * (inner ? .95 : 1 + (k - 1) * .35), flick * k * (inner ? 1.1 : 1.45), flick * (inner ? .95 : 1 + (k - 1) * .35)); });
      jetLight.intensity = (14 + k * 14) * flick;
      const alt = (mj.pos.length() - groundAt(mj.pos)) * 1000, wash = jetGrp.getObjectByName('wash');
      if (wash) { const w = alt < 16 ? 1 - alt / 16 : 0; wash.visible = w > .02; wash.position.y = -alt + .12; wash.scale.setScalar((1.4 + (1 - w) * 2.2) * (1 + (k - 1) * .4) * flick); wash.material.opacity = w * .48 * flick; }
    } else jetLight.intensity = 0;
  }
  S.susV += (-S.sus * 170 - S.susV * 11) * dt; S.sus = clamp(S.sus + S.susV * dt, -.5, .5); { const b = S.F.b; marks.update(relTo(b, camF, t1).negate().clone(), b); } gun.update(dt);
  const a = pts.geometry.attributes.position.array, b = pts.geometry.attributes.a.array; for (let i = 0; i < PN; i++) { const p = P.p[i]; if (p.l > 0) { p.l -= dt; p.x.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - ex(dt, 1.6)); toW(t1.copy(p.x).sub(camF), t2).multiplyScalar(1000); a[i * 3] = t2.x; a[i * 3 + 1] = t2.y; a[i * 3 + 2] = t2.z; const f = Math.max(0, p.l / p.m); b[i * 4] = p.c[0]; b[i * 4 + 1] = p.c[1]; b[i * 4 + 2] = p.c[2]; b[i * 4 + 3] = 1 + Math.floor(f * 90 * p.o) + Math.min(.95, p.s * (1.6 - f * .8) / 20); } else b[i * 4 + 3] = 0; } pts.geometry.attributes.position.needsUpdate = pts.geometry.attributes.a.needsUpdate = true; pts.material.uniforms.h.value = H * pr / 2 / Math.tan(cam.fov * Math.PI / 360); pts.material.uniforms.l.value = .12 + .9 * world.lit;
  const lv = Math.log10(S.speed + 1e-9), fw = S.mode === 'FLY' ? Math.max(sm(lv, 1.6, 8.2), Math.min(1, S.warp * 1.6) * sm(lv, 0, 2.6)) : 0;       /* or how long you have leaned on Shift: near a planet the real numbers stay small */ S.fast = lerp(S.fast || 0, fw, ex(dt, 1.8));      /* how fast you really go, whoever is flying: 100 km/s is nothing, 300 million km/s is everything */
  const u = lines.material.uniforms, th = S.mode === 'FLY' ? Math.max(Math.abs(S.k) * .25, S.boost, S.fast) : 0, sp = S.vel.lengthSq() > 0 && S.mode === 'FLY'; u.o.value = (u.o.value + dt * (S.k * .25 + S.boost * 1.2 + S.fast * .8)) % 1; u.L.value = 1 + S.boost * 5 + S.fast * 14; u.A.value = (.02 * Math.min(1, Math.abs(S.k) * 2) + S.boost * .05 + S.fast * .02) * (1 - world.day * .8); lines.visible = sp && th > .01; if (lines.visible) { lines.quaternion.copy(S.vel.lengthSq() ? lookQ(t1.copy(S.vel).normalize().clone(), t5.copy(Y).applyQuaternion(S.q).clone(), qb) : S.q).premultiply(fq()); lines.position.set(0, 0, 0); } WP.update(dt, sp ? lines.quaternion : cam.quaternion, S.fast, world.dim * (1 - world.day * .7)); snd.warp(S.fast); if (S.fast > .62 && !S.wjump) { S.wjump = 1; S.shake = Math.max(S.shake, 1.1); } else if (S.fast < .5 && S.wjump) { S.wjump = 0; S.shake = Math.max(S.shake, .7); }
  // ring particles
  const sa = bodies.saturn, on = S.F.b === sa || S.F.b.parent === sa; ice.visible = false; if (on) { const r = relTo(sa, camF, t1).applyQuaternion(sa.qInv).clone(), h = r.y, rr = Math.hypot(r.x, r.z); if (Math.abs(h) < 1.2 && rr > 74500 && rr < 140000) { ice.visible = true; const B = 180; ice.quaternion.copy(sa.q); const cx = r.x * 1000, cz = r.z * 1000; ice.seed.forEach((s, i) => { const x = (((s[0] * B * 2 - cx) % (B * 2)) + B * 3) % (B * 2) - B, z = (((s[2] * B * 2 - cz) % (B * 2)) + B * 3) % (B * 2) - B, y = (s[1] - .5) * 22 - h * 1000, k = s[3]; qa.setFromEuler(eu.set(s[4] + S.time * .06 / k, s[4] * 2 + S.time * .04, 0)); m4.compose(t2.set(x, y, z), qa, t3.set(k, k, k)); ice.setMatrixAt(i, m4); }); ice.instanceMatrix.needsUpdate = true; if (S.oldH !== undefined && Math.sign(S.oldH) !== Math.sign(h) && S.mode === 'FLY') { mission('rings'); hud.toast('Ring plane crossed', 'All of this is water ice, in a layer only about 10 metres thick.'); } S.oldH = h; } else S.oldH = undefined; }
}
export { THREE, R, cam, world, near, ship, cock, pilot, sats, hud, camW, camF, camO, foc as focus, toW, toF, relTo, setFrame, measure, chooseFrame, go, setTarget, engageAP, starTarget, mission, visit, context, act, stepOut, board, callShip, fly, landed, walk, eva, camera, place, fx, wear, makeFx, small, isPl, solid, lookQ, fwdOf, upF, canLand, touch, low, qs, canvas, resize, touchdown, here, emit, puff, dust, smokeAt, groundAt, marks, gun, wrapPi, slope, city, settle, stand, standPose, still, mouseTurn, measure2, recall };
export const env = { get W() { return W; }, get H() { return H; }, get pr() { return pr; }, set pr(v) { pr = v; R.setPixelRatio(v); comp?.setPixelRatio(v); }, get prMax() { return prMax; }, get comp() { return comp; }, get bloom() { return bloom; }, get shade() { return finish.shade; }, soft: false };
// the graphics settings (gfx.js), put to work whenever one of them changes. env.soft: pace has dropped the glow and the corner shade by itself
let fxSig = ''; export function gfx() {
  const sig = `${cv.r_scale} ${cv.r_fps} ${cv.r_shadows} ${cv.r_bloom} ${cv.r_ao} ${cv.r_aa}`; if (sig !== fxSig) { const first = !fxSig; fxSig = sig; env.soft = false; if (!first || cv.r_scale < 1) { pr = 0; resize(); } }
  bloom.enabled = !!cv.r_bloom && !env.soft; if (finish.shade) finish.shade.enabled = !!cv.r_ao && !env.soft; finish.edge.enabled = !!cv.r_aa; const sh = !low && !!cv.r_shadows; if (world.sun.castShadow !== sh) world.sun.castShadow = sh; near.patch.visible = sh || touch;
}
export function boot(parts) { ({ world, near, ship, cock, pilot, sats, hud } = parts); }
export const finish = { shade: null, edge: null }; export function post() {
  let rt = FR.deep(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 }));
  comp = new EffectComposer(R, rt), comp.addPass(new RenderPass(world.scene, cam)), finish.shade = R.capabilities.reversedDepthBuffer && !low ? new Shade(cam, 12) : null, finish.shade && comp.addPass(finish.shade), bloom = new UnrealBloomPass(new THREE.Vector2(192, 192), 0.22, 0.52, 1.12), comp.addPass(bloom), comp.addPass(new OutputPass()), comp.addPass(finish.edge = new Edge()), pr = 0, resize();
}
