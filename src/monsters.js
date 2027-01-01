// monsters.js v4.0 - a mixed pack waits where you land, and killing one of them brings 20 alien waves (16..4,194,304), all kinds mixed: only wave-worthy monsters invade, monsters spawn far away above ground in crisp view so you can zoom in and watch them come, and abandoned waves persist both locally and on the multiplayer server so whoever lands next has to deal with them.
import * as THREE from 'three';
import * as M from './main.js'; import { S, cam, groundAt, small, solid, mpx, low } from './main.js'; import * as snd from './audio.js'; import * as SG from './sentry.js'; import * as DG from './dig.js'; import { bleed, gibs } from './blood.js'; import { spawnRewardFountain } from './arsenal.js'; import { cast } from './sight.js'; import { boss as bossWave } from './furylaw.js'; import { pace } from './spawns.js'; import { role } from './hive.js'; import * as BD from './build.js'; import { cellOf } from './repair.js';
import { MAX_WAVES, SIZES as WAVES, isWaveMonster, order as waveOrder, open, dealer, waveHpMul, waveSpdMul, waveDmgMul } from './gnosis-waves.js';
const V = THREE.Vector3, QU = THREE.Quaternion;
let t1 = new V(), t2 = new V(), t3 = new V(), tu = new V(), qa = new QU(), R = Math.random, clamp = THREE.MathUtils.clamp, TIC = 1 / 35, VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0', NONE = /[?&]noaliens/.test(location.search);
const PREP = Array.from({ length: MAX_WAVES }, (_, i) => Math.min(26, 12 + i * 2)), FAR_MIN = 210, FAR_MAX = 380;
let LONELY = new Set(["phobos", "deimos", "europa", "enceladus", "pluto", "triton", "mimas", "vesta", "ceres", "charon", "iapetus", "miranda", "oberon", "ariel", "umbriel", "rhea", "dione", "tethys"]);
let MON = { list: [], ready: false, live: [], bolts: [], wave: null, chest: null, kills: 0 }, texes = new Map(), grp, hud, world, plane, shards, boltG, bar, hurtEl, onBody = "", nextAt = 0, stirredAt = -99, syncT = 0, waveOrd = null, waveDeal = null, packAt = 0;
const BEST = 'axle.invasion'; let best = 0; try { best = Math.min(MAX_WAVES, Math.max(0, localStorage.getItem(BEST) | 0)); } catch { }          // the furthest wave this browser has reached
const PERSIST = new Map();                                                     // saved waves & surviving monsters per planet key when you leave
function hash(n) {
  let t = 2166136261;
  for (let e = 0; e < n.length; e++) t ^= n.charCodeAt(e), t = Math.imul(t, 16777619) >>> 0;
  return t >>> 0;
}
var upOf = (n) => tu.copy(n).normalize(), nearness = (n, t = 32) => {
  let e = S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos, i = n.distanceTo(e) * 1e3;
  return i > t * 3.5 ? 0 : 1 / (1 + i / t * (i / t));
}, afoot = () => S.mode === "WALK" && !S.hop && !S.dead;
function texOf(n) {
  let t = texes.get(n);
  if (t) return t;
  let e = MON.list[n];
  return e ? (t = new THREE.TextureLoader().load(e.spr + "?v=" + VER), t.colorSpace = THREE.SRGBColorSpace, t.magFilter = THREE.NearestFilter, t.minFilter = THREE.LinearFilter, t.generateMipmaps = false, t.flipY = false, texes.set(n, t), t) : null;
}
function matOf(n, isWave = false) {
  let t = texOf(n.idx), [e, i, s] = n.box, o = Math.max(1, Math.ceil((Math.max(...n.w.map((a) => a[0]), ...n.a.map((a) => a[0]), ...n.d.map((a) => a[0]), n.idle) + 1) / s)), r = new THREE.ShaderMaterial({ uniforms: { map: { value: t }, uUV: { value: new THREE.Vector4(0, 0, 1 / s, 1 / o) }, uLit: { value: 1 }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uBreak: { value: 0 }, uWave: { value: isWave ? 1 : 0 }, uSc: { value: new V(1, 1) }, uTint: { value: new V(n.bl[0] * 0.25 + 0.1, n.bl[1] * 0.25 + 0.1, n.bl[2] * 0.25 + 0.1) } }, transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
uniform float uBreak; uniform vec2 uSc; attribute vec2 aC; attribute vec4 aR;
void main() {
  vUv = uv; vec3 p = position;
  if (uBreak > 0.) {
    float t = uBreak, a = (aR.x - .5) * 14. * t; vec2 d = (p.xy - aC) * uSc * (1. - .3 * t); d.y *= cos(aR.y * 11. * t); d = mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
    vec2 o = vec2(aC.x * uSc.x, (aC.y - .35) * uSc.y), v = o * 3.2 + (aR.zw - .5) * 7.; v.y += 3.2; p.xy = aC * uSc + d + v * t; p.y = max(.04 + aR.x * .12, p.y - 6.5 * t * t); p.xy /= uSc; p.z += (aR.y - .4) * 7. * t;
  }
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map;
uniform vec4 uUV;
uniform float uLit, uFlash, uAlpha, uBreak, uWave;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
#include <logdepthbuf_fragment>
  vec2 uv = uUV.xy + vec2(vUv.x, 1.0 - vUv.y) * uUV.zw;
  vec4 t = texture2D(map, uv);
  if (t.a < 0.35) discard;
  float minLit = mix(0.32, 0.78, uWave);
  vec3 c = t.rgb * max(minLit, uLit) + t.rgb * uTint * mix(0.24, 0.42, uWave);
  c = mix(c, vec3(1.5, 1.4, 1.4), uFlash);
  if (uBreak > 0.) c += (uTint * 3. + vec3(1.2, .5, .1)) * pow(max(0., 1. - uBreak * 1.6), 2.) * (.4 + t.r);
  gl_FragColor = vec4(c, t.a * uAlpha);
}` });
  return r._grid = [s, o], r;
}
function frame(n, t) {
  let [e, i] = n._grid, s = t % e, o = Math.floor(t / e);
  n.uniforms.uUV.value.set(s / e, o / i, 1 / e, 1 / i);
}
async function init(n, t) {
  hud = n, world = t, grp = new THREE.Group(), world.scene.add(grp), world.hide.push(grp), plane = new THREE.PlaneGeometry(1, 1), plane.translate(0, 0.5, 0), shards = shardGeo(9), boltG = new THREE.IcosahedronGeometry(0.18, 1), page(), DG.D.onBlast = (s, o, r) => stirred(s, o, r);
  let e = mpx.drones, i = mpx.dhit, prevWaveGot = mpx.waveGot;
  mpx.drones = () => {
    let s = e(), o = MON.live.filter((r) => !r.dead);
    return o.length ? [...s, ...o] : s;
  }, mpx.dhit = (s, o, r) => {
    if (!s.alien) return i(s, o, r);
    let a = o === 24 ? r : { 0: 13 * r, 2: 110 * r, 3: 38, 5: 45, 8: 28, 9: 18, 10: 16, 12: 340 * r, 26: 100 * r, 13: 24 * r, 14: 45, 15: 140 * r, 17: 26, 29: 190 * r }[o] ?? 20 * r;
    damageMonster(s, a, "you", o);
  }, mpx.waveGot = (b, st) => {
    if (b === "gnosis") { prevWaveGot?.(b, st); return; }
    if (!st || !MON.ready) return;
    if (S.F.b?.key === b && !MON.wave && !PERSIST.has(b)) restoreFromNet(b, st);
    else if (!PERSIST.has(b)) PERSIST.set(b, { net: st });
  };
  try {
    let s = await fetch("arsenal/monsters.json?v=" + VER);
    s.ok && (MON.list = await s.json(), MON.ready = true, waveOrd = waveOrder(MON.list), waveDeal = dealer(waveOrd));
  } catch (s) {
    console.error("monsters load", s);
  }
}
function page() {
  let n = document.createElement("style");
  n.textContent = `
#wavebar{position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:11;display:none;align-items:center;gap:12px;background:rgba(16,6,12,.86);border:1px solid rgba(255,77,109,.65);border-radius:8px;padding:8px 16px;font:700 12.5px "JetBrains Mono",monospace;color:#ffe6ec;box-shadow:0 6px 28px rgba(0,0,0,.65),0 0 22px rgba(255,77,109,.18);backdrop-filter:blur(6px);white-space:nowrap}
#wavebar.prep{background:rgba(6,16,28,.88);border-color:rgba(52,214,244,.65);color:#dff6ff;box-shadow:0 6px 28px rgba(0,0,0,.65),0 0 22px rgba(52,214,244,.16)}
#wavebar button{font:700 11.5px "JetBrains Mono",monospace;border:0;border-radius:4px;padding:5px 10px;cursor:pointer;background:#34d6f4;color:#041a24}
#wavebar button.b2{background:#56f09a;color:#041a10}
#mhurt{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(ellipse at center,transparent 46%,rgba(175,18,52,.78))}
body.touch #wavebar{top:auto;bottom:215px;font-size:11px;gap:7px;padding:6px 10px}`, document.head.append(n), bar = document.createElement("div"), bar.id = "wavebar", bar.innerHTML = '<span id="wb-txt"></span><button id="wb-bld" class="b2">BUILD [B]</button><button id="wb-go">READY NOW</button>', document.body.append(bar), bar.querySelector("#wb-go").onclick = () => {
    MON.wave?.prep > 0 && (MON.wave.prep = 0.2);
  }, bar.querySelector("#wb-bld").onclick = () => window.AX?.action?.("build"), hurtEl = document.createElement("div"), hurtEl.id = "mhurt", document.body.append(hurtEl);
}
function choose(n, t, e = false) {
  if (!MON.list.length) return null;
  if (e) {
    return MON.list[waveDeal(MON.wave ? MON.wave.idx : 0, R)] || MON.list[0];
  }
  let i = MON.list.filter((r) => r.hab === t);
  if (i.length || (i = MON.list), LONELY.has(n)) {
    let r = MON.list.filter((a) => a.hab === "ultra_rare" || a.role === "boss");
    return r[hash(n + ":solo") % r.length];
  }
  let s = hash(n + ":" + t), o = [];
  for (let r = 0; r < Math.min(18, i.length); r++) o.push(i[(s + r * 37) % i.length]);
  return o[Math.floor(R() * o.length)];
}
function spawnMonster(n, t, e = {}) {
  if (!n || !grp) return null;
  let i = matOf(n, !!e.wave), s = new THREE.Mesh(plane, i), [o, r] = n.box, a = o / Math.max(1, r), k = n.hb, l = n.h * (0.92 + R() * 0.24) * (e.scaleMul || 1); const tall = Math.min(l / (k[3] - k[2]), (e.boss ? 17 : e.wave ? 9.5 : 6) / (a * (k[1] - k[0])));
  l = tall * (k[3] - k[2]), s.scale.set(tall * a, tall, 1), i.uniforms.uSc.value.set(tall * a, tall), s.frustumCulled = false, s.renderOrder = 8, grp.add(s);
  let h = e.forceHostile ? n.rng ? "aggressive" : "charger" : n.beh;
  let maxHp = e.hpMul ? Math.round(n.hp * e.hpMul) : n.hp;
  let u = { alien: 1, def: n, p: t.clone(), mid: new V(), right: new V(1, 0, 0), up: new V(0, 1, 0), S: tall, A: a, sink: n.hb[2], f: n.idle, hit, dist, r: Math.max(.35, tall * a * (k[1] - k[0]) / 2), h: l, hp: e.hpOverride ?? maxHp, maxHp, dmgMul: e.dmgMul || 1, spd: n.spd * (e.spdMul || 1), beh: h, hostile: h === "aggressive" || h === "charger" || !!e.forceHostile, tame: h === "indifferent" || h === "passive", fly: !!n.fly, alt: n.fly ? 2.2 + R() * 3.0 : 0, wave: !!e.wave, underground: !!e.underground, m: s, mat: i, anim: "w", fi: 0, ft: 0, dead: 0, deadT: 0, flinch: 0, atkCd: 1 + R() * 1.5, sndCd: 6 + R() * 14, yaw: R() * 6.28, turnT: 2 + R() * 4, kv: new V(), seenPlayer: 0 };
  return frame(i, n.idle), e.underground || u.p.setLength(groundAt(u.p) + (u.fly ? u.alt / 1e3 : 0)), seat(u), MON.live.push(u), u.boss = !!e.boss, MON.onSpawn?.(u, e), u;
}
function shardGeo(n) {
  const P = [], U = [], C = [], K = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x0 = i / n, y0 = j / n, x1 = x0 + 1 / n, y1 = y0 + 1 / n, r = [R(), R(), R(), R()]; for (const [x, y] of [[x0, y0], [x1, y0], [x1, y1], [x0, y0], [x1, y1], [x0, y1]]) { P.push(x - .5, y, 0); U.push(x, y); C.push((x0 + x1) / 2 - .5, (y0 + y1) / 2); K.push(...r); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2)); g.setAttribute('aR', new THREE.Float32BufferAttribute(K, 4)); return g;
}
const b0 = new V(), b1 = new V(), b2 = new V(), b3 = new V(), mb = new THREE.Matrix4(), qi = new QU();
function seat(n) {
  const h = n.def.hb, b = n.def.fb[n.f] || h, u = n.up.copy(n.p).normalize(), q = S.F.rot && S.F.b ? S.F.b.q : qi.identity(); M.gun.toCam(n.p, n.m.position);
  b1.copy(u).applyQuaternion(q); b2.copy(n.m.position).negate(); const far = b2.length() || 1; b2.addScaledVector(b1, -b2.dot(b1)); if (b2.length() < far * .12) b2.set(0, 1, 0).applyQuaternion(cam.quaternion).addScaledVector(b1, -b1.dot(b2)).negate(); b2.normalize(); b0.crossVectors(b1, b2).normalize();
  n.m.quaternion.setFromRotationMatrix(mb.makeBasis(b0, b1, b2)); n.right.copy(b0).applyQuaternion(qa.copy(q).invert()); n.cx = ((h[0] + h[1]) / 2 - .5) * n.S * n.A;
  n.m.position.addScaledVector(b1, -n.sink * n.S).addScaledVector(b0, -n.cx); n.mid.copy(n.p).addScaledVector(u, Math.max(.2, (b[2] + b[3]) / 2 - n.sink) * n.S / 1000);
  n.x0 = (b[0] - .5) * n.S * n.A - n.cx; n.x1 = (b[1] - .5) * n.S * n.A - n.cx; n.y0 = (b[2] - n.sink) * n.S; n.y1 = (b[3] - n.sink) * n.S; n.z = Math.max(.35, Math.min(1.1, (n.x1 - n.x0) * .35));
}
const inBox = (n, p, o) => { b3.copy(p).sub(n.p).multiplyScalar(1000); const x = b3.dot(n.right), y = b3.dot(n.up); return o.set(x, y, b3.addScaledVector(n.right, -x).addScaledVector(n.up, -y).dot(b2.crossVectors(n.right, n.up))); };
function hit(p, q, pad = .12) {
  const a = inBox(this, p, b0), b = inBox(this, q, b1), n = this; let k0 = 0, k1 = 1;
  for (const [s, e, lo, hi] of [[a.x, b.x, n.x0 - pad, n.x1 + pad], [a.y, b.y, Math.min(0, n.y0) - pad, n.y1 + pad], [a.z, b.z, -n.z - pad, n.z + pad]]) { const d = e - s; if (Math.abs(d) < 1e-9) { if (s < lo || s > hi) return 2; continue; } const u = (lo - s) / d, v = (hi - s) / d; k0 = Math.max(k0, Math.min(u, v)); k1 = Math.min(k1, Math.max(u, v)); if (k0 > k1) return 2; }
  return k0;
}
function dist(p) { const a = inBox(this, p, b0); return Math.hypot(Math.max(0, this.x0 - a.x, a.x - this.x1), Math.max(0, this.y0 - a.y, a.y - this.y1), Math.max(0, Math.abs(a.z) - this.z)); }
function saveWorld(key) {
  if (!key) return;
  const aliveWave = MON.live.filter(u => u.wave && !u.dead);
  if (!MON.wave && !aliveWave.length) return;
  const st = {
    wave: MON.wave ? { ...MON.wave, center: MON.wave.center?.toArray ? MON.wave.center.toArray() : MON.wave.center } : null,
    monsters: aliveWave.slice(0, 150).map(u => ({ idx: u.def.idx, p: u.p.toArray(), hp: u.hp, maxHp: u.maxHp, dmgMul: u.dmgMul || 1, spd: u.spd, scaleMul: 1 })),
  };
  PERSIST.set(key, st);
  if (MON.wave && key !== "gnosis") {
    mpx.waveSave?.(key, {
      w: MON.wave.idx, rem: MON.wave.rem, q: MON.wave.queued, prep: Math.max(0, MON.wave.prep || 0),
      c: (MON.wave.center?.toArray ? MON.wave.center.toArray() : MON.wave.center || [0, 0, 0]).map(v => +v.toFixed(6)),
      live: aliveWave.slice(0, 64).map(u => [u.def.idx, +u.p.x.toFixed(6), +u.p.y.toFixed(6), +u.p.z.toFixed(6), Math.max(1, Math.round(u.hp))]),
    });
  }
}
function restoreFromNet(key, st) {
  if (!st || !MON.ready || key === "gnosis") return false;
  const idx = Math.max(0, Math.min(MAX_WAVES - 1, st.w | 0));
  MON.wave = { idx, prep: st.prep || 0, queued: Math.max(0, st.q || 0), rem: Math.max(0, st.rem || 0), spawnCd: 0.4, center: new V(...(st.c || [0, 0, 0])), body: key, bearing: (R() - .5) * .9 };
  for (const row of st.live || []) {
    const def = MON.list[row[0]];
    if (def) spawnMonster(def, new V(row[1], row[2], row[3]), { forceHostile: true, wave: true, hpMul: waveHpMul(idx), spdMul: waveSpdMul(idx), dmgMul: waveDmgMul(idx), hpOverride: row[4], scaleMul: 1 + Math.min(.55, idx * .035) });
  }
  if (MON.wave.rem > 0) hud.toast(`WAVE ${idx + 1}/${MAX_WAVES} STILL HERE!`, `${MON.wave.rem.toLocaleString("en-US")} monsters were left behind on ${S.F.b?.name || key}!`);
  return true;
}
function restoreWorld(key) {
  const s = PERSIST.get(key);
  if (!s) return false;
  PERSIST.delete(key);
  if (s.net) return restoreFromNet(key, s.net);
  if (s.wave) {
    MON.wave = { ...s.wave, center: new V(...(Array.isArray(s.wave.center) ? s.wave.center : [0, 0, 0])) };
  }
  const idx = MON.wave ? MON.wave.idx : 0;
  for (const m of s.monsters || []) {
    const def = MON.list[m.idx];
    if (def) spawnMonster(def, new V(...m.p), { forceHostile: true, wave: true, hpMul: waveHpMul(idx), spdMul: waveSpdMul(idx), dmgMul: m.dmgMul || waveDmgMul(idx), hpOverride: m.hp, scaleMul: 1 + Math.min(.55, idx * .035) });
  }
  if (MON.wave && MON.wave.rem > 0) hud.toast(`WAVE ${MON.wave.idx + 1}/${MAX_WAVES} STILL HERE!`, `${MON.wave.rem.toLocaleString("en-US")} monsters are waiting for you!`);
  return true;
}
function clearAll(preserve = false) {
  if (preserve && onBody) saveWorld(onBody);
  for (let n of MON.live) n.m.removeFromParent(), n.mat.dispose();
  MON.live.length = 0;
  for (let n of MON.bolts) n.m.removeFromParent();
  MON.bolts.length = 0, MON.chest && (MON.chest.root.removeFromParent(), MON.chest = null), MON.wave && (MON.wave = null, bar.style.display = "none");
}
function stirred(n, t, e) {
  if (NONE || MON.calm?.() || !MON.ready || !S.F.rot || !S.F.b || MON.wave || S.hush || e < 14 || S.time - stirredAt < 14 || MON.live.filter((l) => !l.dead && l.underground).length >= 3) return;
  let s = e > 180 ? 0.24 : e > 75 ? 0.17 : 0.11;
  if (R() > s) return;
  const W = DG.D.worlds.get(S.F.b.key), me = S.mode === "WALK" ? S.man.pos : S.pos;
  let spot = null;
  if (W?.F?.list?.length) {
    const open = W.F.list.filter(c => {
      const q = t1.set(c.x, c.y, c.z), d = q.distanceTo(me) * 1000;
      return d >= 6 && d <= 85 && !DG.rock(q);
    });
    if (open.length) { const c = open[Math.floor(R() * open.length)]; spot = new V(c.x, c.y, c.z); }
  }
  if (!spot) return;
  stirredAt = S.time;
  let o = e > 180 && R() < 0.35 ? "ultra_rare" : e > 75 ? "deep" : "underground", r = choose(S.F.b.key, o);
  if (!r) return;
  spawnMonster(r, spot, { underground: true }) && (r.s?.see && snd.playUrl(r.s.see, 0.34, 0.85 + R() * 0.2), e > 75 && hud.toast("Something stirred in the deep...", `You heard a ${r.name} down in the tunnel (${Math.round(e)} m deep)`));
}
const bako = () => S.F.b?.key === 'earth' && cellOf([S.man.pos.x, S.man.pos.y, S.man.pos.z]) !== null;
function wander() {
  let n = S.F.b;
  if (NONE || MON.calm?.() || !MON.ready || !n || !S.F.rot || small(n) || !solid(n) || n.type === "star" || !afoot() || S.under > 8) return;
  const home = bako(), t = pace(n.key, home).cap;
  if (MON.live.filter((f) => !f.dead && !f.wave && !f.underground).length >= t) return;
  let i = home ? 42 + R() * 55 : 65 + R() * 90, s = R() * Math.PI * 2, o = S.man, r = upOf(o.pos).clone(), a = new V().crossVectors(o.h, r).normalize(), l = o.pos.clone().addScaledVector(o.h, Math.cos(s) * i / 1e3).addScaledVector(a, Math.sin(s) * i / 1e3);
  l.setLength(groundAt(l));
  let h = R() < 0.08 ? "ultra_rare" : "surface", u = choose(n.key, h);
  if (!u) return;
  const w = spawnMonster(u, l); if (w && role(n.key) === 'silent') { w.hostile = false; w.beh = 'passive'; w.tame = true; }          // on a silent world nothing starts a fight but you
  w && u.s?.see && R() < 0.45 && snd.playUrl(u.s.see, 0.22 * nearness(l, 50), 0.9 + R() * 0.2);
}
// The pack: monsters of all kinds standing about where you step out. They leave you alone until you shoot one. Then all of them come, and the first one to die calls the waves
const PACK = low ? 6 : 10;
function pack() {
  const b = S.F.b; if (NONE || MON.calm?.() || S.hush || MON.wave || small(b) || b.type === 'star' || role(b.key) === 'silent' || !afoot() || S.under > 5) return;
  if (MON.live.some(u => u.pack && !u.dead)) { packAt = S.time + 45; return; } if (S.time < packAt) return; packAt = S.time + 45;
  const m = S.man, up = upOf(m.pos).clone(), side = new V().crossVectors(m.h, up).normalize(), deal = dealer(waveOrd), n = b.key === 'uranus' ? PACK * 2 : PACK;
  for (let i = 0; i < n; i++) {
    const a = i < n / 2 ? (R() - .5) * 1.5 : R() * 6.283, d = (i < n / 2 ? 26 + i * 7 : 45 + R() * 75) / 1000, p = m.pos.clone().addScaledVector(m.h, Math.cos(a) * d).addScaledVector(side, Math.sin(a) * d); p.setLength(groundAt(p));
    const u = spawnMonster(MON.list[deal(0, R)], p, { hpMul: waveHpMul(0) }); if (u) u.pack = 1, u.hostile = false, u.tame = true, u.beh = 'passive';
  }
}
function rouse() { for (const u of MON.live) if (u.pack && !u.dead) u.hostile = true, u.tame = false, u.beh = u.def.rng ? 'aggressive' : 'charger'; }
function damageMonster(n, t, e, w) {
  if (!n || n.dead || !(t > 0)) return;
  if (e === "you" && MON.power > 1) t *= MON.power;
  n.pack && !n.hostile && rouse();
  n.hp -= t, n.flinch = 0.16, !n.hostile && n.beh !== "indifferent" ? (n.hostile = true, n.tame = false, n.def.s?.see && snd.playUrl(n.def.s.see, 0.42 * nearness(n.p, 40), 0.95)) : n.beh === "indifferent" && n.hp < n.maxHp * 0.5;
  let i = S.mode === "WALK" ? S.man.pos : S.pos, s = t1.copy(n.p).sub(i).normalize();
  n.kv.addScaledVector(s, Math.min(8, t * 0.06)), bleed(n.mid, n.def.bl, s.clone(), clamp(t / 35, 0.6, 2));
  // Only combat-worthy monsters (never animals, passive creatures, or tiny critters) can trigger waves.
  !MON.wave && !S.hush && role(S.F.b?.key) !== 'silent' && !(S.under > 8) && e === "you" && n.def.sen && isWaveMonster(n.def) && !n.wave && afoot() && R() < 0.035 && triggerWaveEvent(n);
  n.hp <= 0 && die(n, s, n.def.sh || BLAST.has(w) || t > 90 || n.hp < -60);
}
const BLAST = new Set([2, 12, 26]), BURNS = new Set(['m', 'f', 'g', 'p']);
const spray = (n, c) => { for (let j = 0; j < c; j++) M.gun.S.add({ f: ['SPKBA'], life: 22, p: n.mid.clone(), v: new V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(4 + R() * 8), s: .1, a: 1, k: .04, m: 2, g: .35, c: n.def.pc.map(q => .4 + q * 2) }); };
function shatter(n) {
  n.blown = 1; n.deadT = 0; n.m.geometry = shards; n.mat.uniforms.uBreak.value = .001; const k = clamp(n.def.h * .5, .6, 2), i = nearness(n.p, 60);
  M.gun.S.boom(n.mid.clone(), n.up.clone(), k); gibs(n.mid, n.def.bl, b3.copy(n.up), clamp(n.def.h * .6, .9, 2.2));
  for (let j = 0; j < (low ? 6 : 16); j++) M.gun.S.add({ f: ['SPKBA'], life: 30, p: n.mid.clone(), v: new V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(5 + R() * 11), s: .12 * k, a: 1, k: .032, m: 2, g: .35, c: n.def.pc.map(c => .4 + c * 2.2) });
  M.gun.S.add({ f: ['FLARB'], life: 14, p: n.mid.clone(), s: 2.4 * k, a: .8, k: .06, m: 2, c: n.def.pc.map(c => .3 + c * 1.6) }); i > .08 && snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .6 * i, 1.05 + R() * .25); S.shake = Math.max(S.shake, k * i);
}
function die(n, t, blown) {
  n.dead = 1, n.deadT = 0, n.anim = "d", n.fi = 0, n.ft = 0, MON.kills++;
  let i = nearness(n.p, 40), i2 = t && t.lengthSq() > 1e-6 ? t.clone().normalize() : new V(R() - 0.5, 0, R() - 0.5).normalize();
  n.ragV = i2.multiplyScalar(7 + R() * 11).addScaledVector(n.up, 5.5 + R() * 6.5), n.ragSpin = (R() < 0.5 ? 1 : -1) * (5 + R() * 8), n.ragA = 0, n.ragBounce = 0, n.def.s?.die && snd.playUrl(n.def.s.die, 0.8 * i + 0.04, 0.9 + R() * 0.2), blown ? shatter(n) : (gibs(n.mid, n.def.bl, t, clamp(n.h * 0.45, 0.6, 1.6)), spray(n, 8)), S.shake = Math.max(S.shake, clamp(n.h * 0.35, 0.3, 1.4) * i), n.wave && MON.wave && (MON.wave.rem = Math.max(0, MON.wave.rem - 1), MON.wave.rem === 0 && MON.wave.queued === 0 && waveDone()), n.onDie?.(n), MON.onDie?.(n), n.pack && !MON.wave && !S.hush && afoot() && triggerWaveEvent(n);
}
function triggerWaveEvent(n = null) {
  if (MON.wave || !MON.ready || S.mode !== "WALK") return false;
  for (const i of waveOrd) texOf(MON.list[i].idx);          // their pictures are there before they are
  let t = (n ? n.p : S.man.pos).clone();
  return snd.play("ev_alert", 0.85), S.shake = Math.max(S.shake, 1.1), n && M.gun.S.add({ f: ["FLARB"], life: 22, p: n.p, s: 3.5, a: 0.9, k: 0.04, m: 2, c: [1.5, 0.25, 0.4] }), MON.wave = { idx: 0, prep: PREP[0], queued: 0, rem: 0, spawnCd: 0, center: t, body: S.F.b.key, bearing: (R() - .5) * .9 }, saveWorld(S.F.b.key), hud.toast("WARNING: Something heard that!", `A strange cry echoed across ${S.F.b.name}... Wave 1/${MAX_WAVES} (${WAVES[0]} aliens) incoming! Doubles every wave! Press [B] to build forts & sentry guns.`), true;
}
function startWave() {
  let n = MON.wave;
  if (!n) return;
  let t = WAVES[n.idx];
  n.boss = bossWave(n.idx), n.queued = t, n.rem = t, n.prep = 0, n.spawnCd = 0.15, n.bearing = (R() - .5) * .9, snd.play("ev_wave", 0.8);
  const record = n.idx + 1 > best && !S.god && !S.noclip; if (record) { best = n.idx + 1; try { localStorage.setItem(BEST, best); } catch { } }
  let e = n.idx === WAVES.length - 1 ? `FINAL WAVE ${MAX_WAVES}/${MAX_WAVES} (${t.toLocaleString("en-US")} ALIENS!)` : `WAVE ${n.idx + 1} / ${WAVES.length} (${t.toLocaleString("en-US")} ALIENS)`;
  hud.toast(e, `${Math.min(t, open(waveOrd, n.idx).length)} different kinds. ${record && best > 1 ? 'That is further than you have ever been.' : 'Zoom in on the horizon!'}`);
  saveWorld(n.body);
}
function waveDone() {
  let n = MON.wave;
  if (n) {
    MON.onWave?.(n.idx);
    if (snd.play("ev_clear", 0.78), n.idx++, n.idx >= WAVES.length) {
      const k = n.body;
      MON.wave = null, bar.style.display = "none", PERSIST.delete(k), mpx.waveSave?.(k, { clear: 1 }), spawnTreasureChest(), hud.toast(`ALL ${MAX_WAVES} WAVES DEFEATED!`, "You somehow beat over four million aliens — treasure incoming!");
      return;
    }
    n.prep = PREP[n.idx], hud.toast(`Wave ${n.idx} cleared!`, `Prepare defenses (${n.prep}s) before Wave ${n.idx + 1}/${MAX_WAVES} (${WAVES[n.idx].toLocaleString("en-US")} aliens — double!). Press [B] to build.`);
    saveWorld(n.body);
  }
}
function waves(n) {
  let t = MON.wave;
  if (!t) {
    bar.style.display = "none";
    return;
  }
  if (S.F.b?.key !== t.body || S.dead || S.mode !== "WALK") {
    if (S.dead) saveWorld(t.body);
    return;
  }
  if (t.prep > 0) {
    t.prep -= n, bar.style.display = "flex", bar.classList.add("prep"), bar.querySelector("#wb-txt").textContent = `WAVE ${t.idx + 1}/${WAVES.length} (${WAVES[t.idx].toLocaleString("en-US")} ALIENS) · PREPARE: ${Math.ceil(t.prep)}s`, bar.querySelector("#wb-go").style.display = "inline-block", t.prep <= 0 && startWave();
    return;
  }
  bar.style.display = "flex", bar.classList.remove("prep"), bar.querySelector("#wb-go").style.display = "none";
  const alive = MON.live.filter((s) => s.wave && !s.dead);
  let nearest = "";
  if (alive.length && S.man?.pos) {
    let best = 1e9;
    for (const s of alive) { const d = s.p.distanceTo(S.man.pos) * 1000; if (d < best) best = d; }
    if (best < 1e8) nearest = ` · ${Math.round(best)}m`;
  }
  bar.querySelector("#wb-txt").textContent = `${t.idx === WAVES.length - 1 ? "FINAL WAVE" : `WAVE ${t.idx + 1}/${WAVES.length}`} · ${t.rem.toLocaleString("en-US")} REMAINING${nearest}${best > t.idx + 1 ? ` · BEST ${best}` : ''}`;
  let i = low ? 64 : 150;
  if (t.spawnCd -= n, t.queued > 0 && alive.length < i && t.spawnCd <= 0) {
    let s = Math.min(t.queued, Math.min(12, i - alive.length));
    t.spawnCd = Math.max(0.12, 0.5 - t.idx * 0.025);
    let o = S.man, r = upOf(o.pos).clone(), a = new V().crossVectors(o.h, r).normalize();
    for (let l = 0; l < s; l++) {
      // Spawn far away in an unmistakable approaching front above ground so you can zoom in and watch them march in!
      let h = (t.bearing || 0) + (R() - 0.5) * 1.1, u = FAR_MIN + R() * (FAR_MAX - FAR_MIN), A = o.pos.clone().addScaledVector(o.h, Math.cos(h) * u / 1e3).addScaledVector(a, Math.sin(h) * u / 1e3);
      A.setLength(groundAt(A));
      let f = choose(t.body, "surface", true);
      if (f) {
        let sc = 1 + Math.min(.55, t.idx * .035);
        const big = t.boss; t.boss = false; if (big) hud.toast(`BOSS: ${f.name}`, 'Bigger, tougher, and carrying a chest full of guns.');
        spawnMonster(f, A, { forceHostile: true, wave: true, boss: big, hpMul: waveHpMul(t.idx) * (big ? 9 : 1), spdMul: waveSpdMul(t.idx) * (big ? .8 : 1), dmgMul: waveDmgMul(t.idx) * (big ? 1.4 : 1), scaleMul: big ? 2.6 : sc }), t.queued--;
      }
    }
  }
  if ((syncT -= n) <= 0) { syncT = 2.5; saveWorld(t.body); }
}
// n: where, beside you when nothing is said. how: { guns, pool, shut }. A shut one waits until openChest()
function spawnTreasureChest(n = null, how = {}) {
  MON.chest && MON.chest.root.removeFromParent();
  let t = n ? n.clone() : S.man.pos.clone().addScaledVector(S.man.h, 55e-4);
  t.setLength(groundAt(t));
  let e = new THREE.Group(), i = new THREE.MeshStandardMaterial({ color: 2759700, metalness: 0.65, roughness: 0.35, emissive: 3349768, emissiveIntensity: 0.4 }), s = new THREE.MeshStandardMaterial({ color: 16764744, metalness: 0.9, roughness: 0.2, emissive: 16755234, emissiveIntensity: 0.55 }), o = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2, 0.7), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), r = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 1.5), i);
  r.position.y = 0.58, e.add(r);
  for (let d of [-0.95, 0, 0.95]) {
    let p = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.22, 1.56), s);
    p.position.set(d, 0.6, 0), e.add(p);
  }
  let a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.16), s);
  a.position.set(0, 1.05, 0.78), e.add(a);
  let l = new THREE.Group();
  l.position.set(0, 1.16, -0.75);
  let h = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.52, 1.54), i);
  h.position.set(0, 0.26, 0.75), l.add(h);
  for (let d of [-0.95, 0, 0.95]) {
    let p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 1.6), s);
    p.position.set(d, 0.26, 0.75), l.add(p);
  }
  e.add(l);
  let u = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), o);
  u.position.y = 1.15, u.scale.set(1.4, 0.5, 0.9), e.add(u);
  let A = new THREE.ShaderMaterial({ uniforms: { uA: { value: 0.42 } }, vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`, fragmentShader: `uniform float uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
float a = smoothstep(0.0, 0.1, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 2.2) * pow(abs(dot(normalize(vN), normalize(vV))), 1.5) * uA;
if (a < 0.004) discard;
gl_FragColor = vec4(1.0, 0.84, 0.34, a);
}`, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), f = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.8, 20, 14, 1, true), A);
  f.position.y = 10, e.add(f), grp.add(e); const face = t.clone().sub(S.man.pos), un = upOf(t).clone(); face.addScaledVector(un, -face.dot(un)); if (face.lengthSq() < 1e-14) face.copy(S.man.h); how.shut || snd.play("ev_chest", 0.9), MON.chest = { h: face.normalize(), root: e, lidPivot: l, core: u, beacon: f, bMat: A, p: t, t: 0, burst: false, guns: how.guns ?? 4, pool: how.pool, shut: !!how.shut };
}
function openChest() { const c = MON.chest; if (!c?.shut) return false; c.shut = false; c.t = 0; snd.play("ev_chest", 0.9); return true; }
function dropChest() { MON.chest?.root.removeFromParent(); MON.chest = null; }
function sweep() { for (let i = MON.live.length - 1; i >= 0; i--) { const u = MON.live[i]; if (u.nest && !u.dead) u.m.removeFromParent(), u.mat.dispose(), MON.live.splice(i, 1); } }          // the waves are over: whoever is left is gone
const warmUp = (L) => { for (const i of new Set(L)) { const d = MON.list[i]; if (d) { texOf(d.idx); for (const k of ['see', 'atk', 'die']) d.s?.[k] && snd.warmUrl(d.s[k]); } } };          // pictures and voices are there before they are
function chest(n, t) {
  let e = MON.chest;
  if (!e) return;
  e.shut || (e.t += n), M.gun.toCam(e.p, e.root.position);
  let i = upOf(e.p).clone();
  if (M.lookQ(e.h, i, e.root.quaternion), e.root.quaternion.premultiply(t), e.shut) { const k = Math.min(1, e.guns / 10); e.core.scale.setScalar(.35 + k * .9 + .08 * Math.sin(S.time * 2.4)); e.bMat.uniforms.uA.value = .05 + .3 * k; }
  else if (e.t < 1.6) {
    let s = e.t / 1.6;
    e.root.position.x += (R() - 0.5) * 0.06 * s, e.root.position.z += (R() - 0.5) * 0.06 * s, e.core.scale.setScalar(0.5 + s * 1.4);
  } else {
    if (!e.burst) {
      e.burst = true, S.shake = Math.max(S.shake, 1.4), M.gun.S.boom(e.p.clone().addScaledVector(i, 15e-4), i, 1.6);
      for (let o = 0; o < 36; o++) M.gun.S.add({ f: ["SPKBA"], life: 45, p: e.p.clone().addScaledVector(i, 12e-4), v: t1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(6 + R() * 12).addScaledVector(i, 6), s: 0.16, a: 1, k: 0.022, m: 2, g: 0.4, c: [2.2, 1.8, 0.5] });
      spawnRewardFountain(e.p, e.guns, e.pool);
    }
    let s = clamp((e.t - 1.6) * 2.2, 0, 1);
    e.lidPivot.rotation.x = -s * 1.95, e.bMat.uniforms.uA.value = Math.max(0.08, 0.45 * Math.exp(-(e.t - 1.6) * 0.1));
  }
  e.t > 90 && (e.root.removeFromParent(), MON.chest = null);
}
// a crowd takes turns firing, or the first wave would be over in two seconds: a little over one shot a second in wave one, twelve in wave twenty
let volleyAt = 0; const turn = n => { if (!n.wave && !n.pack) return true; if (S.time < volleyAt) return false; volleyAt = S.time + 1 / (1.2 + .57 * (MON.wave?.idx || 0)); return true; };
// and nobody stands inside somebody else
function elbows(dt) {
  const L = MON.live.filter(u => u.wave && !u.dead), k = Math.min(.5, dt * 4);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], min = (Math.min(a.r, 2) + Math.min(b.r, 2)) * .8 / 1000, d2 = a.p.distanceToSquared(b.p); if (d2 >= min * min) continue; if (d2 < 1e-12) { a.p.addScaledVector(a.right, 1e-4); continue; } const d = Math.sqrt(d2); t1.copy(a.p).sub(b.p).multiplyScalar((min - d) / d * k / 2); a.p.add(t1); b.p.sub(t1); }
}
function shoot(n, t) {
  MON.bolts.length > 48 && MON.bolts.shift().m.removeFromParent();
  let e = n.p.clone().addScaledVector(upOf(n.p), n.h * 0.55 / 1e3), i = t.clone().sub(e).normalize(), s = n.def.pc, o = new THREE.MeshBasicMaterial({ color: new THREE.Color(s[0] * 2.5, s[1] * 2.5, s[2] * 2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), a = new THREE.Mesh(boltG, o);
  grp.add(a), n.def.s?.atk && snd.playUrl(n.def.s.atk, 0.36 * nearness(n.p, 38), 0.92 + R() * 0.18), MON.bolts.push({ p: e, d: i.multiplyScalar(24 + R() * 10), t: 0, m: a, dmg: clamp(Math.round(n.def.hp * 0.045 * (n.dmgMul || 1)), 6, 48), col: s, under: !!n.underground });
}
function bolts(n) {
  let t = S.man.pos.clone().addScaledVector(upOf(S.man.pos), 1e-3);
  for (let e = MON.bolts.length - 1; e >= 0; e--) {
    let i = MON.bolts[e];
    if (!i) continue;
    let was = i.p.clone();
    i.t += n, i.p.addScaledVector(i.d, n / 1e3), M.gun.toCam(i.p, i.m.position), i.m.rotation.y += n * 8;
    let s2 = i.under ? DG.rock(i.p) : i.p.length() < groundAt(i.p), s = afoot() && i.p.distanceTo(t) * 1e3 < 1.05, o = s2 || !!mpx.inside && cast(was, i.p, mpx.inside) >= 0;
    (s || o || i.t > 5.5) && (s && !S.god && hurtMe(i.dmg, i.p), o && M.gun.S.add({ f: ["LENBA"], life: 8, p: i.p, s: 0.45, a: 0.75, k: 0.08, m: 2, c: i.col.map((r) => r * 2) }), i.m.removeFromParent(), i.m.material.dispose(), MON.bolts.splice(e, 1));
  }
}
function hurtMe(n, t) {
  if (S.under > 30 && S.time - (S.hpT ?? -9) < .3) return;          // in a tunnel there is nowhere to run: a pack takes turns
  if (MON.wave && S.time - (S.hpT ?? -9) < Math.max(.12, .75 - MON.wave.idx * .07)) return;          // nor does a whole wave bite in the same instant
  S.god || S.dead || (S.hp -= n, S.hpT = S.time, S.shake = Math.max(S.shake, 0.85), hurtEl.style.opacity = 0.9, snd.play("bump", 0.55, 0.75), S.hp <= 0 && (S.hp = 100, clearAll(true), M.respawn(), hud.toast("You were overwhelmed! Those monsters are still waiting there.")));
}
// what you built is in its way: it stops there and chews until that gives. A dome keeps strays out for good, but those from a nest wear it down
function chew(n, dt) {
  const blocked = BD.creatureWall(n.p, Math.min(n.r, 1.6)); if (!blocked) { n.gnaw = .4; return false; }
  if ((n.gnaw = (n.gnaw ?? .4) - dt) > 0) return true; n.gnaw = 1.1; let q = null, d = (n.r + 3) / 1000;
  for (const b of BD.B.pieces) { const k = b.p.distanceTo(n.p) - (n.nest && b.it?.dome || 0) / 1000; if (k < d && b.hp > 0 && !b.far) { d = k; q = b; } }
  if (q) { n.anim = 'a'; n.fi = n.ft = 0; BD.struck(q, q.p.clone(), q.p.clone().sub(n.p).normalize(), q.it?.dome ? .25 : 3 + n.maxHp * .01); snd.play('gn_barricade', .7 * clamp(1 - q.p.distanceTo(S.man.pos) * 1000 / 60, 0, 1), .85 + R() * .3); } return true;
}
function live(n, t, e, i) {
  if (n.dead) {
    if (n.deadT += t, n.mat.uniforms.uFlash.value = Math.max(0, 0.8 - n.deadT * 6), n.blown) return n.mat.uniforms.uBreak.value = 1e-3 + n.deadT, n.mat.uniforms.uAlpha.value = clamp((1.5 - n.deadT) * 2, 0, 1), seat(n), n.deadT < 1.5;
    let d = n.def.d;
    if (n.sink = Math.max(0, n.sink - t * 0.5), n.shown || (n.shown = 1, frame(n.mat, d[0][0])), n.ragV) {
      let g = upOf(n.p).clone(), y = Math.max(5, Math.min(18, S.F.b?.g || 9.8));
      n.ragV.addScaledVector(g, -y * 1.35 * t), n.p.addScaledVector(n.ragV, t / 1e3), n.ragA = (n.ragA || 0) + (n.ragSpin || 0) * t;
      let v = n.cavernFloor ? n.cavernFloor(n.p) : groundAt(n.p);
      if (n.p.length() <= v + 2e-5) {
        n.p.setLength(v);
        let l = n.ragV.dot(g);
        l < -1.5 && (n.ragBounce || 0) < 2 ? (n.ragBounce = (n.ragBounce || 0) + 1, n.ragV.addScaledVector(g, -l * 1.48).multiplyScalar(0.58), n.ragSpin *= 0.6, bleed(n.p.clone(), n.def.bl, g, 0.9), snd.play("bump", 0.45 * nearness(n.p, 35), 0.85 + R() * 0.3)) : (n.ragV = null, n.ragSpin = 0);
      } else R() < t * 18 && bleed(n.p.clone(), n.def.bl, n.ragV.clone().normalize(), 0.45);
    } else {
      let g = n.cavernFloor ? n.cavernFloor(n.p) : groundAt(n.p), l = n.p.length();
      l > g + 2e-5 && (n.fallV = (n.fallV || 0) + 12 * t, n.p.setLength(Math.max(g, l - n.fallV * t / 1e3)));
    }
    n.ft += t / TIC;
    for (let k = 0; k < 4 && n.fi < d.length - 1 && n.ft >= clamp(d[n.fi][1], 2, 9); k++) n.ft -= clamp(d[n.fi][1], 2, 9), n.fi++, frame(n.mat, d[n.fi][0]);
    return n.fi >= d.length - 1 && n.deadT > 0.9 && !n.done && (n.done = 1, BURNS.has(n.def.kind) || n.def.hp >= 500) ? (shatter(n), seat(n), true) : (seat(n), n.ragA && (n.m.rotation.z += n.ragA), n.deadT > 9 && (n.mat.uniforms.uAlpha.value = Math.max(0, 1 - (n.deadT - 9) * 0.7)), n.deadT < 10.5);
  }
  let i2 = S.man, s = upOf(n.p).clone(), a = i2.pos.clone().addScaledVector(upOf(i2.pos), 12e-4), r = n.p.distanceTo(a) * 1e3;
  if (!n.wave && r > 240) return false;
  if (n.flinch = Math.max(0, n.flinch - t), n.atkCd -= t, n.sndCd -= t, n.sndCd <= 0 && r < 65) {
    n.sndCd = (n.beh === "charger" && n.hostile ? 5 : 14) + R() * 16;
    let m = nearness(n.p, 32);
    m > 0.08 && n.def.s?.see && snd.playUrl(n.def.s.see, 0.24 * m, 0.88 + R() * 0.24);
  }
  let p = null, c = null, u = n.spd * 0.45;
  if (n.hostile && (afoot() || n.wave)) {
    let g = r;
    afoot() && (r < 85 || n.wave) && (p = a);
    for (let l of SG.here()) {
      let y = n.p.distanceTo(l.p) * 1e3;
      y < g * 0.7 && y < 45 && (g = y, c = l, p = l.p);
    }
    p && (u = n.beh === "charger" ? n.spd * 1.25 : n.spd, n.wave && r > 90 && (u *= 2.4), n.seenPlayer || (n.seenPlayer = 1, n.def.s?.see && r < 70 && snd.playUrl(n.def.s.see, 0.34 * nearness(n.p, 40), 0.9 + R() * 0.2)));
  }
  let h2 = t1, d2 = MON.move && n.p.clone();
  if (p) {
    let h = n.p.distanceTo(p) * 1e3;
    h2.copy(p).sub(n.p), !n.fly && !n.underground && h2.addScaledVector(s, -h2.dot(s)), h2.lengthSq() > 1e-10 && h2.normalize();
    let g = n.def.rng ? 14 : n.r + 1.4;
    h > g && n.p.addScaledVector(h2, u * t / 1e3), n.atkCd <= 0 && (c && h < 3.2 ? (n.atkCd = 1.4, n.anim = "a", n.fi = 0, n.ft = 0, SG.hurt(c, 14 * (n.dmgMul || 1))) : h < n.r + 2 && afoot() ? (n.atkCd = 1.3, n.anim = "a", n.fi = 0, n.ft = 0, n.def.s?.atk && snd.playUrl(n.def.s.atk, 0.48 * nearness(n.p, 35), 0.95), hurtMe(clamp(Math.round(n.def.hp * 0.05 * (n.dmgMul || 1)), 7, 52), n.p)) : n.def.rng && h < 75 && h > 4 && afoot() && turn(n) && (n.atkCd = 2.1 + R() * 1.4, n.anim = "a", n.fi = 0, n.ft = 0, shoot(n, a)));
  } else {
    (n.turnT -= t) <= 0 && (n.turnT = 3 + R() * 6, n.yaw += (R() - 0.5) * 2.4);
    let m = t2.set(1, 0, 0).addScaledVector(s, -s.x).normalize(), g = t3.crossVectors(s, m);
    h2.copy(m).multiplyScalar(Math.cos(n.yaw)).addScaledVector(g, Math.sin(n.yaw));
    let y = n.beh === "passive" && r < 24 ? 0.15 : u * 0.5;
    n.p.addScaledVector(h2, y * t / 1e3);
  }
  if (n.p.addScaledVector(n.kv, t / 1e3), MON.calm?.() || n.hostile && !n.underground && chew(n, t), MON.move?.(n, d2, t), n.kv.multiplyScalar(Math.exp(-t * 6)), !n.underground) {
    let m = groundAt(n.p);
    n.fly ? n.p.setLength(m + (n.alt + Math.sin(S.time * 2.2 + n.yaw) * 0.45) / 1e3) : n.p.setLength(m);
  } else if (n.cavernFloor) {
    DG.rock(n.p) && n.p.copy(d2 || n.p);
    let m = n.cavernFloor(n.p);
    if (n.ledge && !n.fly && Math.abs(m - n.ledge) > .0013) n.p.copy(d2 || n.p).setLength(m = n.ledge);          // they do not walk off a terrace or through a wall
    else if (n.cityGuard) n.ledge = m;
    m > 0 && n.p.setLength(n.fly ? m + (2.4 + Math.sin(S.time * 2.2 + n.yaw) * 0.6) / 1e3 : m);
  }
  let p2 = n.def[n.anim] || n.def.w;
  if (n.ft += t / TIC, p2.length && n.ft >= Math.max(1, p2[n.fi % p2.length][1])) {
    n.ft = 0, n.fi++, n.fi >= p2.length && (n.anim === "a" && (n.anim = "w"), n.fi = 0);
    let m = n.def[n.anim] || n.def.w;
    frame(n.mat, n.f = m[n.fi % m.length][0]);
  }
  return seat(n), n.mat.uniforms.uLit.value = n.underground ? Math.max(0.75, i) : i, n.mat.uniforms.uFlash.value = n.flinch > 0 ? n.flinch * 5 : 0, true;
}
function update(n) {
  if (!grp || !MON.ready) return;
  +hurtEl.style.opacity > 0 && (hurtEl.style.opacity = Math.max(0, +hurtEl.style.opacity - n * 2));
  let t = S.F.b, e = !!(t && S.F.rot && !small(t) && solid(t) && (t.type !== "star" || S.under > 4) && S.navAlt < 2.2);
  if (grp.visible = e, !e) {
    (MON.live.length || MON.wave || MON.chest) && clearAll(true);
    return;
  }
  onBody !== t.key ? (clearAll(true), onBody = t.key, packAt = S.time + 2.5, nextAt = S.time + pace(t.key, bako(), R()).first, !restoreWorld(t.key) && t.key !== "gnosis" && mpx.waveLoad?.(t.key)) : !MON.wave && PERSIST.has(t.key) && restoreWorld(t.key), !MON.wave && !S.hush && afoot() && S.time > nextAt && (wander(), nextAt = S.time + pace(t.key, bako(), R()).next), pack(), waves(n);
  let r = t.q, i = clamp(0.28 + 0.85 * world.lit * (0.25 + 0.75 * (world.day ?? 1)) + (S.torchOn ? 0.35 : 0), 0.32, 1.15);
  for (let s = MON.live.length - 1; s >= 0; s--) {
    let a = MON.live[s];
    a && (live(a, a.dead ? n : n * (MON.slow ?? 1), r, i) || (a.m.removeFromParent(), a.mat.dispose(), MON.live.splice(s, 1)));
  }
  elbows(n), bolts(n), chest(n, r);
}
function debugSpawnMonster(n = -1, t = 12) {
  if (!MON.ready || !MON.list.length || S.mode !== "WALK") return null;
  let e = n >= 0 && n < MON.list.length ? MON.list[n] : MON.list[Math.floor(R() * MON.list.length)], i = S.man.pos.clone().addScaledVector(S.man.h, t / 1e3);
  return i.setLength(groundAt(i)), spawnMonster(e, i);
}

export { chew, sweep, warmUp, openChest, dropChest, MON, WAVES, seat, damageMonster, debugSpawnMonster, init, spawnMonster, spawnTreasureChest, triggerWaveEvent, update };
