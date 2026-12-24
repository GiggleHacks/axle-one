// monsters.js v1.0 - wild alien creatures: a few wander on every world, some are dug up from deep down, and very rarely a cry brings nine waves of them and then a chest.
// Recovered from the live v1.12.4, whose source was never pushed: names and comments are new, the working is the same
import * as THREE from 'three';
import * as M from './main.js'; import { S, cam, groundAt, small, solid, mpx, low } from './main.js'; import * as snd from './audio.js'; import * as SG from './sentry.js'; import * as DG from './dig.js'; import { bleed, gibs } from './blood.js'; import { spawnRewardFountain } from './arsenal.js'; import { cast } from './sight.js'; import { pace } from './spawns.js'; import { cellOf } from './repair.js';
const V = THREE.Vector3, QU = THREE.Quaternion;
let t1 = new V(), t2 = new V(), t3 = new V(), tu = new V(), qa = new QU(), R = Math.random, clamp = THREE.MathUtils.clamp, TIC = 1 / 35, VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0', NONE = /[?&]noaliens/.test(location.search), WAVES = [2, 4, 6, 8, 16, 32, 64, 128, 250], PREP = [12, 18, 18, 20, 22, 24, 26, 28, 30], LONELY = new Set(["phobos", "deimos", "europa", "enceladus", "pluto", "triton", "mimas", "vesta", "ceres", "charon", "iapetus", "miranda", "oberon", "ariel", "umbriel", "rhea", "dione", "tethys"]), MON = { list: [], ready: false, live: [], bolts: [], wave: null, chest: null, kills: 0 }, texes = new Map(), grp, hud, world, plane, boltG, bar, hurtEl, onBody = "", nextAt = 0, stirredAt = -99;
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
function matOf(n) {
  let t = texOf(n.idx), [e, i, s] = n.box, o = Math.max(1, Math.ceil((Math.max(...n.w.map((a) => a[0]), ...n.a.map((a) => a[0]), ...n.d.map((a) => a[0]), n.idle) + 1) / s)), r = new THREE.ShaderMaterial({ uniforms: { map: { value: t }, uUV: { value: new THREE.Vector4(0, 0, 1 / s, 1 / o) }, uLit: { value: 1 }, uFlash: { value: 0 }, uAlpha: { value: 1 }, uTint: { value: new V(n.bl[0] * 0.25 + 0.1, n.bl[1] * 0.25 + 0.1, n.bl[2] * 0.25 + 0.1) } }, transparent: true, depthWrite: true, side: THREE.DoubleSide, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform sampler2D map;
uniform vec4 uUV;
uniform float uLit, uFlash, uAlpha;
uniform vec3 uTint;
varying vec2 vUv;
void main() {
#include <logdepthbuf_fragment>
  vec2 uv = uUV.xy + vec2(vUv.x, 1.0 - vUv.y) * uUV.zw;
  vec4 t = texture2D(map, uv);
  if (t.a < 0.35) discard;
  vec3 c = t.rgb * max(0.32, uLit) + t.rgb * uTint * 0.24;
  c = mix(c, vec3(1.5, 1.4, 1.4), uFlash);
  gl_FragColor = vec4(c, t.a * uAlpha);
}` });
  return r._grid = [s, o], r;
}
function frame(n, t) {
  let [e, i] = n._grid, s = t % e, o = Math.floor(t / e);
  n.uniforms.uUV.value.set(s / e, o / i, 1 / e, 1 / i);
}
async function init(n, t) {
  hud = n, world = t, grp = new THREE.Group(), world.scene.add(grp), world.hide.push(grp), plane = new THREE.PlaneGeometry(1, 1), plane.translate(0, 0.5, 0), boltG = new THREE.IcosahedronGeometry(0.18, 1), page(), DG.D.onBlast = (s, o, r) => stirred(s, o, r);
  let e = mpx.drones, i = mpx.dhit;
  mpx.drones = () => {
    let s = e(), o = MON.live.filter((r) => !r.dead);
    return o.length ? [...s, ...o] : s;
  }, mpx.dhit = (s, o, r) => {
    if (!s.alien) return i(s, o, r);
    let a = o === 24 ? r : { 0: 13 * r, 2: 110 * r, 3: 38, 5: 45, 8: 28, 9: 18, 10: 16, 12: 340 * r, 13: 24 * r, 14: 45, 15: 140 * r, 17: 26, 29: 190 * r }[o] ?? 20 * r;
    damageMonster(s, a, "you");
  };
  try {
    let s = await fetch("arsenal/monsters.json?v=" + VER);
    s.ok && (MON.list = await s.json(), MON.ready = true);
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
  let i = MON.list.filter((r) => r.hab === t);
  if (i.length || (i = MON.list), e) {
    i = MON.list.filter((h) => h.hab !== "ultra_rare");
    let r = hash(n + ":wave"), a = 40, l = r % Math.max(1, i.length - a);
    return i[l + Math.floor(R() * a)];
  }
  if (LONELY.has(n)) {
    let r = MON.list.filter((a) => a.hab === "ultra_rare" || a.role === "boss");
    return r[hash(n + ":solo") % r.length];
  }
  let s = hash(n + ":" + t), o = [];
  for (let r = 0; r < Math.min(18, i.length); r++) o.push(i[(s + r * 37) % i.length]);
  return o[Math.floor(R() * o.length)];
}
function spawnMonster(n, t, e = {}) {
  if (!n || !grp) return null;
  let i = matOf(n), s = new THREE.Mesh(plane, i), [o, r] = n.box, a = clamp(o / Math.max(1, r), 0.45, 2.2), l = n.h * (0.9 + R() * 0.25);
  s.scale.set(l * a, l, 1), s.frustumCulled = true, s.renderOrder = 8, grp.add(s);
  let h = e.forceHostile ? n.rng ? "aggressive" : "charger" : n.beh, u = { alien: 1, def: n, p: t.clone(), r: n.r, h: l, hp: e.hpMul ? Math.round(n.hp * e.hpMul) : n.hp, maxHp: n.hp, spd: n.spd * (e.spdMul || 1), beh: h, hostile: h === "aggressive" || h === "charger" || !!e.forceHostile, tame: h === "indifferent" || h === "passive", fly: !!n.fly, alt: n.fly ? 1.8 + R() * 2.4 : 0, wave: !!e.wave, underground: !!e.underground, m: s, mat: i, anim: "w", fi: 0, ft: 0, dead: 0, deadT: 0, flinch: 0, atkCd: 1 + R() * 1.5, sndCd: 6 + R() * 14, yaw: R() * 6.28, turnT: 2 + R() * 4, kv: new V(), seenPlayer: 0 };
  return frame(i, n.idle), e.underground || u.p.setLength(groundAt(u.p) + (u.fly ? u.alt / 1e3 : 0)), MON.live.push(u), u;
}
function clearAll() {
  for (let n of MON.live) n.m.removeFromParent(), n.mat.dispose();
  MON.live.length = 0;
  for (let n of MON.bolts) n.m.removeFromParent();
  MON.bolts.length = 0, MON.chest && (MON.chest.root.removeFromParent(), MON.chest = null), MON.wave && (MON.wave = null, bar.style.display = "none");
}
function stirred(n, t, e) {
  if (NONE || MON.calm?.() || !MON.ready || !S.F.rot || !S.F.b || MON.wave || e < 14 || S.time - stirredAt < 14 || MON.live.filter((l) => !l.dead && l.underground).length >= 3) return;
  let s = e > 180 ? 0.24 : e > 75 ? 0.17 : 0.11;
  if (R() > s) return;
  // Never spawn monsters inside solid rock walls: only emerge from an existing open carved tunnel cavity!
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
const bako = () => S.F.b?.key === 'earth' && cellOf([S.man.pos.x, S.man.pos.y, S.man.pos.z]) !== null;          // Bakersfield, where they are thick on the ground
function wander() {
  let n = S.F.b;
  if (NONE || MON.calm?.() || !MON.ready || !n || !S.F.rot || small(n) || !solid(n) || n.type === "star" || !afoot() || S.under > 8) return;
  const home = bako(), t = pace(n.key, home, LONELY.has(n.key)).cap;
  if (MON.live.filter((f) => !f.dead && !f.wave && !f.underground).length >= t) return;
  let i = home ? 32 + R() * 50 : 52 + R() * 75, s = R() * Math.PI * 2, o = S.man, r = upOf(o.pos).clone(), a = new V().crossVectors(o.h, r).normalize(), l = o.pos.clone().addScaledVector(o.h, Math.cos(s) * i / 1e3).addScaledVector(a, Math.sin(s) * i / 1e3);
  l.setLength(groundAt(l));
  let h = R() < 0.08 ? "ultra_rare" : "surface", u = choose(n.key, h);
  if (!u) return;
  spawnMonster(u, l) && u.s?.see && R() < 0.45 && snd.playUrl(u.s.see, 0.22 * nearness(l, 50), 0.9 + R() * 0.2);
}
function damageMonster(n, t, e) {
  if (!n || n.dead || !(t > 0)) return;
  n.hp -= t, n.flinch = 0.16, !n.hostile && n.beh !== "indifferent" ? (n.hostile = true, n.tame = false, n.def.s?.see && snd.playUrl(n.def.s.see, 0.42 * nearness(n.p, 40), 0.95)) : n.beh === "indifferent" && n.hp < n.maxHp * 0.5;
  let i = S.mode === "WALK" ? S.man.pos : S.pos, s = t1.copy(n.p).sub(i).normalize();
  n.kv.addScaledVector(s, Math.min(8, t * 0.06)), bleed(n.p, n.def.bl, s.clone(), clamp(t / 35, 0.6, 2)), !MON.wave && e === "you" && n.def.sen && !n.wave && afoot() && R() < 0.035 && triggerWaveEvent(n), n.hp <= 0 && die(n, s);
}
function die(n, t) {
  n.dead = 1, n.deadT = 0, n.anim = "d", n.fi = 0, n.ft = 0, MON.kills++;
  let e = upOf(n.p).clone(), i = nearness(n.p, 40);
  n.def.s?.die && snd.playUrl(n.def.s.die, 0.52 * i + 0.04, 0.9 + R() * 0.2), gibs(n.p, n.def.bl, t, clamp(n.h * 0.55, 0.8, 2)), (n.maxHp >= 180 || R() < 0.55) && (M.gun.S.boom(n.p, e, clamp(n.h * 0.45, 0.6, 1.8)), i > 0.15 && snd.play(R() < 0.5 ? "bd_explode1" : "bd_explode2", 0.35 * i, 1.15)), S.shake = Math.max(S.shake, clamp(n.h * 0.35, 0.3, 1.4) * i), n.wave && MON.wave && (MON.wave.rem = Math.max(0, MON.wave.rem - 1), MON.wave.rem === 0 && MON.wave.queued === 0 && waveDone());
}
function triggerWaveEvent(n = null) {
  if (MON.wave || !MON.ready || S.mode !== "WALK") return false;
  let t = (n ? n.p : S.man.pos).clone();
  return snd.play("ev_alert", 0.85), S.shake = Math.max(S.shake, 1.1), n && M.gun.S.add({ f: ["FLARB"], life: 22, p: n.p, s: 3.5, a: 0.9, k: 0.04, m: 2, c: [1.5, 0.25, 0.4] }), MON.wave = { idx: 0, prep: PREP[0], queued: 0, rem: 0, spawnCd: 0, center: t, body: S.F.b.key }, hud.toast("WARNING: Something heard that!", `A strange cry echoed across ${S.F.b.name}... Wave 1 (2 creatures) incoming! Press [B] to build forts & sentry guns.`), true;
}
function startWave() {
  let n = MON.wave;
  if (!n) return;
  let t = WAVES[n.idx];
  n.queued = t, n.rem = t, n.prep = 0, n.spawnCd = 0.2, snd.play("ev_wave", 0.8);
  let e = n.idx === WAVES.length - 1 ? `FINAL WAVE (${t} CREATURES)` : `WAVE ${n.idx + 1} / ${WAVES.length} (${t} CREATURES)`;
  hud.toast(e, "Hold your ground! Defend the perimeter!");
}
function waveDone() {
  let n = MON.wave;
  if (n) {
    if (snd.play("ev_clear", 0.78), n.idx++, n.idx >= WAVES.length) {
      MON.wave = null, bar.style.display = "none", spawnTreasureChest(), hud.toast("ALL 9 WAVES DEFEATED!", "A massive treasure chest has appeared \u2014 weapons incoming!");
      return;
    }
    n.prep = PREP[n.idx], hud.toast(`Wave ${n.idx} cleared!`, `Prepare defenses (${n.prep}s) before Wave ${n.idx + 1} (${WAVES[n.idx]} creatures). Press [B] to build sentries & walls.`);
  }
}
function waves(n) {
  let t = MON.wave;
  if (!t) {
    bar.style.display = "none";
    return;
  }
  if (S.F.b?.key !== t.body || S.dead || S.mode !== "WALK") {
    S.dead && (MON.wave = null, bar.style.display = "none");
    return;
  }
  if (t.prep > 0) {
    t.prep -= n, bar.style.display = "flex", bar.classList.add("prep"), bar.querySelector("#wb-txt").textContent = `WAVE ${t.idx + 1}/${WAVES.length} (${WAVES[t.idx]} CREATURES) \xB7 PREPARE: ${Math.ceil(t.prep)}s`, bar.querySelector("#wb-go").style.display = "inline-block", t.prep <= 0 && startWave();
    return;
  }
  bar.style.display = "flex", bar.classList.remove("prep"), bar.querySelector("#wb-go").style.display = "none";
  let e = MON.live.filter((s) => s.wave && !s.dead).length;
  bar.querySelector("#wb-txt").textContent = `${t.idx === WAVES.length - 1 ? "FINAL WAVE" : `WAVE ${t.idx + 1}/${WAVES.length}`} \xB7 ${t.rem} REMAINING`;
  let i = low ? 18 : 34;
  if (t.spawnCd -= n, t.queued > 0 && e < i && t.spawnCd <= 0) {
    let s = Math.min(t.queued, Math.min(4, i - e));
    t.spawnCd = t.idx >= 6 ? 0.35 : 0.75;
    let o = S.man, r = upOf(o.pos).clone(), a = new V().crossVectors(o.h, r).normalize();
    for (let l = 0; l < s; l++) {
      let h = R() * Math.PI * 2, u = 34 + R() * 44, A = o.pos.clone().addScaledVector(o.h, Math.cos(h) * u / 1e3).addScaledVector(a, Math.sin(h) * u / 1e3);
      A.setLength(groundAt(A));
      let f = choose(t.body, "surface", true);
      if (f) {
        let d = t.idx >= 7 ? 0.45 : t.idx >= 5 ? 0.65 : 0.85;
        spawnMonster(f, A, { forceHostile: true, wave: true, hpMul: d, spdMul: 1.05 + t.idx * 0.03 }), t.queued--;
      }
    }
  }
}
function spawnTreasureChest(n = null) {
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
  f.position.y = 10, e.add(f), grp.add(e), snd.play("ev_chest", 0.9), MON.chest = { root: e, lidPivot: l, core: u, beacon: f, bMat: A, p: t, t: 0, burst: false };
}
function chest(n, t) {
  let e = MON.chest;
  if (!e) return;
  e.t += n, M.gun.toCam(e.p, e.root.position);
  let i = upOf(e.p).clone();
  if (qa.setFromUnitVectors(t2.set(0, 1, 0), i).premultiply(t), e.root.quaternion.copy(qa), e.t < 1.6) {
    let s = e.t / 1.6;
    e.root.position.x += (R() - 0.5) * 0.06 * s, e.root.position.z += (R() - 0.5) * 0.06 * s, e.core.scale.setScalar(0.5 + s * 1.4);
  } else {
    if (!e.burst) {
      e.burst = true, S.shake = Math.max(S.shake, 1.4), M.gun.S.boom(e.p.clone().addScaledVector(i, 15e-4), i, 1.6);
      for (let o = 0; o < 36; o++) M.gun.S.add({ f: ["SPKBA"], life: 45, p: e.p.clone().addScaledVector(i, 12e-4), v: t1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(6 + R() * 12).addScaledVector(i, 6), s: 0.16, a: 1, k: 0.022, m: 2, g: 0.4, c: [2.2, 1.8, 0.5] });
      spawnRewardFountain(e.p, 10);
    }
    let s = clamp((e.t - 1.6) * 2.2, 0, 1);
    e.lidPivot.rotation.x = -s * 1.95, e.bMat.uniforms.uA.value = Math.max(0.08, 0.45 * Math.exp(-(e.t - 1.6) * 0.1));
  }
  e.t > 90 && (e.root.removeFromParent(), MON.chest = null);
}
function shoot(n, t) {
  MON.bolts.length > 48 && MON.bolts.shift().m.removeFromParent();
  let e = n.p.clone().addScaledVector(upOf(n.p), n.h * 0.55 / 1e3), i = t.clone().sub(e).normalize(), s = n.def.pc, o = new THREE.MeshBasicMaterial({ color: new THREE.Color(s[0] * 2.5, s[1] * 2.5, s[2] * 2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), r = new THREE.Mesh(boltG, o);
  grp.add(r), n.def.s?.atk && snd.playUrl(n.def.s.atk, 0.36 * nearness(n.p, 38), 0.92 + R() * 0.18), MON.bolts.push({ p: e, d: i.multiplyScalar(22 + R() * 10), t: 0, m: r, dmg: clamp(Math.round(n.maxHp * 0.045), 6, 18), col: s });
}
function bolts(n) {
  let t = S.man.pos.clone().addScaledVector(upOf(S.man.pos), 1e-3);
  for (let e = MON.bolts.length - 1; e >= 0; e--) {
    let i = MON.bolts[e]; const was = i.p.clone();
    i.t += n, i.p.addScaledVector(i.d, n / 1e3), M.gun.toCam(i.p, i.m.position), i.m.rotation.y += n * 8;
    let s = afoot() && i.p.distanceTo(t) * 1e3 < 0.9, o = i.p.length() < groundAt(i.p) || !!mpx.inside && cast(was, i.p, mpx.inside) >= 0;   // walls stop their shots as well as ours
    (s || o || i.t > 5) && (s && !S.god && hurtMe(i.dmg, i.p), o && M.gun.S.add({ f: ["LENBA"], life: 8, p: i.p, s: 0.4, a: 0.7, k: 0.08, m: 2, c: i.col.map((r) => r * 2) }), i.m.removeFromParent(), i.m.material.dispose(), MON.bolts.splice(e, 1));
  }
}
function hurtMe(n, t) {
  S.god || S.dead || (S.hp -= n, S.hpT = S.time, S.shake = Math.max(S.shake, 0.85), hurtEl.style.opacity = 0.9, snd.play("bump", 0.55, 0.75), S.hp <= 0 && (S.hp = 100, MON.wave && (MON.wave = null, bar.style.display = "none"), clearAll(), M.respawn(), hud.toast("You were overwhelmed by an alien creature")));
}
function live(n, t, e, i) {
  if (n.dead) {
    n.deadT += t;
    let d = n.def.d;
    return n.ft += t / TIC, n.fi < d.length - 1 && n.ft >= Math.max(1, d[n.fi][1]) && (n.ft = 0, n.fi++, frame(n.mat, d[n.fi][0])), n.deadT > 4.5 && (n.mat.uniforms.uAlpha.value = Math.max(0, 1 - (n.deadT - 4.5) * 0.5)), M.gun.toCam(n.p, n.m.position), n.m.quaternion.copy(cam.quaternion), n.deadT < 6.5;
  }
  let s = S.man, o = upOf(n.p).clone(), r = s.pos.clone().addScaledVector(upOf(s.pos), 12e-4), a = n.p.distanceTo(r) * 1e3;
  if (!n.wave && a > 240) return false;
  if (n.flinch = Math.max(0, n.flinch - t), n.atkCd -= t, n.sndCd -= t, n.sndCd <= 0 && a < 65) {
    n.sndCd = (n.beh === "charger" && n.hostile ? 5 : 14) + R() * 16;
    let d = nearness(n.p, 32);
    d > 0.08 && n.def.s?.see && snd.playUrl(n.def.s.see, 0.24 * d, 0.88 + R() * 0.24);
  }
  let l = null, h = null, u = n.spd * 0.45;
  if (n.hostile && (afoot() || n.wave)) {
    let d = a;
    afoot() && (a < 85 || n.wave) && (l = r);
    for (let p of SG.here()) {
      let g = n.p.distanceTo(p.p) * 1e3;
      g < d * 0.7 && g < 45 && (d = g, h = p, l = p.p);
    }
    l && (u = n.beh === "charger" ? n.spd * 1.25 : n.spd, n.seenPlayer || (n.seenPlayer = 1, n.def.s?.see && a < 70 && snd.playUrl(n.def.s.see, 0.34 * nearness(n.p, 40), 0.9 + R() * 0.2)));
  }
  let A = t1; const was = MON.move && n.p.clone();          // gnosis.js steers its own round walls
  if (l) {
    let d = n.p.distanceTo(l) * 1e3;
    A.copy(l).sub(n.p), !n.fly && !n.underground && A.addScaledVector(o, -A.dot(o)), A.lengthSq() > 1e-10 && A.normalize();
    let p = n.def.rng ? 14 : n.r + 1.4;
    d > p && n.p.addScaledVector(A, u * t / 1e3), n.atkCd <= 0 && (h && d < 3.2 ? (n.atkCd = 1.4, n.anim = "a", n.fi = 0, n.ft = 0, SG.hurt(h, 14)) : d < n.r + 2 && afoot() ? (n.atkCd = 1.3, n.anim = "a", n.fi = 0, n.ft = 0, n.def.s?.atk && snd.playUrl(n.def.s.atk, 0.48 * nearness(n.p, 35), 0.95), hurtMe(clamp(Math.round(n.maxHp * 0.05), 7, 20), n.p)) : n.def.rng && d < 55 && d > 4 && afoot() && (n.atkCd = 2.1 + R() * 1.4, n.anim = "a", n.fi = 0, n.ft = 0, shoot(n, r)));
  } else {
    (n.turnT -= t) <= 0 && (n.turnT = 3 + R() * 6, n.yaw += (R() - 0.5) * 2.4);
    let d = t2.set(1, 0, 0).addScaledVector(o, -o.x).normalize(), p = t3.crossVectors(o, d);
    A.copy(d).multiplyScalar(Math.cos(n.yaw)).addScaledVector(p, Math.sin(n.yaw));
    let g = n.beh === "passive" && a < 24 ? 0.15 : u * 0.5;
    n.p.addScaledVector(A, g * t / 1e3);
  }
  if (n.p.addScaledVector(n.kv, t / 1e3), MON.move?.(n, was, t), n.kv.multiplyScalar(Math.exp(-t * 6)), !n.underground) {
    let d = groundAt(n.p);
    n.fly ? n.p.setLength(d + (n.alt + Math.sin(S.time * 2.2 + n.yaw) * 0.45) / 1e3) : n.p.setLength(d);
  }
  let f = n.def[n.anim] || n.def.w;
  if (n.ft += t / TIC, f.length && n.ft >= Math.max(1, f[n.fi % f.length][1])) {
    n.ft = 0, n.fi++, n.fi >= f.length && (n.anim === "a" && (n.anim = "w"), n.fi = 0);
    let d = n.def[n.anim] || n.def.w;
    frame(n.mat, d[n.fi % d.length][0]);
  }
  return M.gun.toCam(n.p, n.m.position), n.m.quaternion.copy(cam.quaternion), n.mat.uniforms.uLit.value = i, n.mat.uniforms.uFlash.value = n.flinch > 0 ? n.flinch * 5 : 0, true;
}
function update(n) {
  if (!grp || !MON.ready) return;
  +hurtEl.style.opacity > 0 && (hurtEl.style.opacity = Math.max(0, +hurtEl.style.opacity - n * 2));
  let t = S.F.b, e = !!(t && S.F.rot && !small(t) && solid(t) && t.type !== "star" && S.navAlt < 2.2);
  if (grp.visible = e, !e) {
    (MON.live.length || MON.wave) && clearAll();
    return;
  }
  onBody !== t.key && (clearAll(), onBody = t.key, nextAt = S.time + pace(t.key, bako(), LONELY.has(t.key), R()).first), !MON.wave && afoot() && S.time > nextAt && (wander(), nextAt = S.time + pace(t.key, bako(), LONELY.has(t.key), R()).next), waves(n);
  let i = t.q, s = clamp(0.28 + 0.85 * world.lit * (0.25 + 0.75 * (world.day ?? 1)) + (S.torchOn ? 0.35 : 0), 0.32, 1.15);
  for (let o = MON.live.length - 1; o >= 0; o--) {
    let r = MON.live[o];
    live(r, n, i, s) || (r.m.removeFromParent(), r.mat.dispose(), MON.live.splice(o, 1));
  }
  bolts(n), chest(n, i);
}
function debugSpawnMonster(n = -1, t = 12) {
  if (!MON.ready || !MON.list.length || S.mode !== "WALK") return null;
  let e = n >= 0 && n < MON.list.length ? MON.list[n] : MON.list[Math.floor(R() * MON.list.length)], i = S.man.pos.clone().addScaledVector(S.man.h, t / 1e3);
  return i.setLength(groundAt(i)), spawnMonster(e, i);
}

export { MON, WAVES, damageMonster, debugSpawnMonster, init, spawnMonster, spawnTreasureChest, triggerWaveEvent, update };
