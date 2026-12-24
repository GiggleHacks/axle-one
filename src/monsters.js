// monsters.js v1.0 - 500 strange alien creatures (surface, underground, deep-digging, solitary worlds), 4 distinct behaviors, creepy atmospheric audio, rare 9-wave invasion event (2..250), and victory treasure chest.
import * as THREE from 'three';
import { bleed, gibs } from './blood.js';
import * as M from './main.js';
import { S, toW, mpx, low, touch, solid, small } from './main.js';
import * as snd from './audio.js';
import * as DG from './dig.js';
import * as SG from './sentry.js';
import { AR, spawnRewardFountain } from './arsenal.js';
import { label } from './cmd.js';

const V = THREE.Vector3, QU = THREE.Quaternion, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qa = new QU();
const R = Math.random, clamp = THREE.MathUtils.clamp, TIC = 1 / 35;
const VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0';
const QUIET = /[?&]noaliens/.test(location.search);

// Exact 9-wave progression specified
export const WAVES = [2, 4, 6, 8, 16, 32, 64, 128, 250];
const PREP_SECS = [12, 18, 18, 20, 22, 24, 26, 28, 30];
const SOLITARY_WORLDS = new Set(['phobos', 'deimos', 'europa', 'enceladus', 'pluto', 'triton', 'mimas', 'vesta', 'ceres', 'charon', 'iapetus', 'miranda', 'oberon', 'ariel', 'umbriel', 'rhea', 'dione', 'tethys']);

export const MON = {
  list: [],
  ready: false,
  live: [],     // active creature instances on current body
  bolts: [],    // alien projectiles
  wave: null,   // active 9-wave invasion state or null
  chest: null,  // active victory treasure chest or null
  kills: 0,
};

const texCache = new Map();
let grp, hud, world, planeGeo, boltGeo, barEl, hurtEl, bodyKey = '', nextSurfT = 0, lastDigSpawnT = -99;

function hash32(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}

const upOf = p => t4.copy(p).normalize();
const volAt = (p, reach = 32) => {
  const me = S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos;
  const d = p.distanceTo(me) * 1000;
  return d > reach * 3.5 ? 0 : 1 / (1 + (d / reach) * (d / reach));
};
const onFoot = () => S.mode === 'WALK' && !S.hop && !S.dead;

// ---------- Billboard Sprite Material (supports log/reversed depth, UV frame crop, world light, eerie dim glow, hit flash) ----------
function getMonTex(idx) {
  let t = texCache.get(idx);
  if (t) return t;
  const def = MON.list[idx];
  if (!def) return null;
  t = new THREE.TextureLoader().load(def.spr + '?v=' + VER);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  texCache.set(idx, t);
  return t;
}

function makeSpriteMat(def) {
  const map = getMonTex(def.idx);
  const [cw, ch, cols] = def.box;
  const rows = Math.max(1, Math.ceil((Math.max(...def.w.map(x => x[0]), ...def.a.map(x => x[0]), ...def.d.map(x => x[0]), def.idle) + 1) / cols));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      uUV: { value: new THREE.Vector4(0, 0, 1 / cols, 1 / rows) },
      uLit: { value: 1.0 },
      uFlash: { value: 0.0 },
      uAlpha: { value: 1.0 },
      uTint: { value: new THREE.Vector3(def.bl[0] * 0.25 + 0.1, def.bl[1] * 0.25 + 0.1, def.bl[2] * 0.25 + 0.1) },
    },
    transparent: true,
    depthWrite: true,
    side: THREE.DoubleSide,
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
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
}`,
  });
  mat._grid = [cols, rows];
  return mat;
}

function setFrame(mat, idx) {
  const [cols, rows] = mat._grid;
  const col = idx % cols, row = Math.floor(idx / cols);
  mat.uniforms.uUV.value.set(col / cols, row / rows, 1 / cols, 1 / rows);
}

// ---------- Init & UI ----------
export async function init(h, w) {
  hud = h; world = w;
  grp = new THREE.Group();
  world.scene.add(grp);
  world.hide.push(grp);

  planeGeo = new THREE.PlaneGeometry(1, 1);
  planeGeo.translate(0, 0.5, 0);
  boltGeo = new THREE.IcosahedronGeometry(0.18, 1);

  buildUI();

  // Hook into digging blasts to discover underground / deep-dwelling creatures!
  DG.D.onBlast = (c, r, depthM) => onDigBlast(c, r, depthM);

  // Hook into weapon & sentry target lists!
  const prevDrones = mpx.drones, prevDhit = mpx.dhit;
  mpx.drones = () => {
    const base = prevDrones();
    const alive = MON.live.filter(m => !m.dead);
    return alive.length ? [...base, ...alive] : base;
  };
  mpx.dhit = (o, wk, n) => {
    if (!o.alien) return prevDhit(o, wk, n);
    // Map weapon damage cleanly onto alien creatures!
    const dmg = wk === 24 ? n : ({ 0: 13 * n, 2: 110 * n, 3: 38, 5: 45, 8: 28, 9: 18, 10: 16, 12: 340 * n, 13: 24 * n, 14: 45, 15: 95 * n, 17: 26 }[wk] ?? 20 * n);
    damageMonster(o, dmg, 'you');
  };

  try {
    const r = await fetch('arsenal/monsters.json?v=' + VER);
    if (r.ok) {
      MON.list = await r.json();
      MON.ready = true;
    }
  } catch (e) { console.error('monsters load', e); }
}

function buildUI() {
  const css = document.createElement('style');
  css.textContent = `
#wavebar{position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:11;display:none;align-items:center;gap:12px;background:rgba(16,6,12,.86);border:1px solid rgba(255,77,109,.65);border-radius:8px;padding:8px 16px;font:700 12.5px "JetBrains Mono",monospace;color:#ffe6ec;box-shadow:0 6px 28px rgba(0,0,0,.65),0 0 22px rgba(255,77,109,.18);backdrop-filter:blur(6px);white-space:nowrap}
#wavebar.prep{background:rgba(6,16,28,.88);border-color:rgba(52,214,244,.65);color:#dff6ff;box-shadow:0 6px 28px rgba(0,0,0,.65),0 0 22px rgba(52,214,244,.16)}
#wavebar button{font:700 11.5px "JetBrains Mono",monospace;border:0;border-radius:4px;padding:5px 10px;cursor:pointer;background:#34d6f4;color:#041a24}
#wavebar button.b2{background:#56f09a;color:#041a10}
#mhurt{position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(ellipse at center,transparent 46%,rgba(175,18,52,.78))}
body.touch #wavebar{top:auto;bottom:215px;font-size:11px;gap:7px;padding:6px 10px}`;
  document.head.append(css);

  barEl = document.createElement('div');
  barEl.id = 'wavebar';
  barEl.innerHTML = `<span id="wb-txt"></span><button id="wb-bld" class="b2">BUILD [B]</button><button id="wb-go">READY NOW</button>`;
  document.body.append(barEl);
  barEl.querySelector('#wb-go').onclick = () => { if (MON.wave?.prep > 0) MON.wave.prep = 0.2; };
  barEl.querySelector('#wb-bld').onclick = () => window.AX?.action?.('build');

  hurtEl = document.createElement('div');
  hurtEl.id = 'mhurt';
  document.body.append(hurtEl);
}

// ---------- Picking Planet-Specific Creatures ----------
function pickMonsterDef(bKey, habitat, waveMode = false) {
  if (!MON.list.length) return null;
  let pool = MON.list.filter(m => m.hab === habitat);
  if (!pool.length) pool = MON.list;
  if (waveMode) {
    // Waves draw from aggressive/charger/spooky creatures with rich variety
    pool = MON.list.filter(m => m.hab !== 'ultra_rare');
    const h = hash32(bKey + ':wave');
    const slice = 40;
    const base = h % Math.max(1, pool.length - slice);
    return pool[base + Math.floor(R() * slice)];
  }
  // Solitary planets always return their single signature rare creature!
  if (SOLITARY_WORLDS.has(bKey)) {
    const rares = MON.list.filter(m => m.hab === 'ultra_rare' || m.role === 'boss');
    return rares[hash32(bKey + ':solo') % rares.length];
  }
  // Each planet gets a curated local ecosystem (~18 species per planet)
  const h = hash32(bKey + ':' + habitat);
  const sub = [];
  for (let i = 0; i < Math.min(18, pool.length); i++) {
    sub.push(pool[(h + i * 37) % pool.length]);
  }
  return sub[Math.floor(R() * sub.length)];
}

// ---------- Spawn One Creature ----------
export function spawnMonster(def, p, opts = {}) {
  if (!def || !grp) return null;
  const mat = makeSpriteMat(def);
  const mesh = new THREE.Mesh(planeGeo, mat);
  const [cw, ch] = def.box;
  const aspect = clamp(cw / Math.max(1, ch), 0.45, 2.2);
  const height = def.h * (0.9 + R() * 0.25);
  mesh.scale.set(height * aspect, height, 1);
  mesh.frustumCulled = true;
  mesh.renderOrder = 8;
  grp.add(mesh);

  const beh = opts.forceHostile ? (def.rng ? 'aggressive' : 'charger') : def.beh;
  const o = {
    alien: 1,
    def,
    p: p.clone(),
    r: def.r,
    h: height,
    hp: opts.hpMul ? Math.round(def.hp * opts.hpMul) : def.hp,
    maxHp: def.hp,
    spd: def.spd * (opts.spdMul || 1),
    beh,
    hostile: beh === 'aggressive' || beh === 'charger' || !!opts.forceHostile,
    tame: beh === 'indifferent' || beh === 'passive', // sentries ignore calm passive/indifferent creatures!
    fly: !!def.fly,
    alt: def.fly ? 1.8 + R() * 2.4 : 0,
    wave: !!opts.wave,
    underground: !!opts.underground,
    m: mesh,
    mat,
    anim: 'w',
    fi: 0,
    ft: 0,
    dead: 0,
    deadT: 0,
    flinch: 0,
    atkCd: 1.0 + R() * 1.5,
    sndCd: 6 + R() * 14,
    yaw: R() * 6.28,
    turnT: 2 + R() * 4,
    kv: new V(),
    seenPlayer: 0,
  };
  setFrame(mat, def.idle);
  if (opts.underground) {
    // Keep at exact carved cavern position
  } else {
    o.p.setLength(M.groundAt(o.p) + (o.fly ? o.alt / 1000 : 0));
  }
  MON.live.push(o);
  return o;
}

function clearMonsters() {
  for (const o of MON.live) { o.m.removeFromParent(); o.mat.dispose(); }
  MON.live.length = 0;
  for (const b of MON.bolts) b.m.removeFromParent();
  MON.bolts.length = 0;
  if (MON.chest) { MON.chest.root.removeFromParent(); MON.chest = null; }
  if (MON.wave) { MON.wave = null; barEl.style.display = 'none'; }
}

// ---------- Deep Digging & Underground Discovery Hook ----------
function onDigBlast(c, rKm, depthM) {
  if (QUIET || !MON.ready || !S.F.rot || !S.F.b || MON.wave) return;
  if (depthM < 14) return;
  if (S.time - lastDigSpawnT < 14) return; // keep discoveries rare & suspenseful!
  const underLive = MON.live.filter(m => !m.dead && m.underground).length;
  if (underLive >= 3) return;

  // Rare chance increases the deeper you dig!
  const chance = depthM > 180 ? 0.24 : depthM > 75 ? 0.17 : 0.11;
  if (R() > chance) return;
  lastDigSpawnT = S.time;

  const hab = depthM > 180 && R() < 0.35 ? 'ultra_rare' : depthM > 75 ? 'deep' : 'underground';
  const def = pickMonsterDef(S.F.b.key, hab);
  if (!def) return;

  const o = spawnMonster(def, c.clone(), { underground: true });
  if (o) {
    if (def.s?.see) snd.playUrl(def.s.see, 0.34, 0.85 + R() * 0.2);
    if (depthM > 75) hud.toast('Something stirred in the deep...', `You uncovered a ${def.name} (${Math.round(depthM)} m deep)`);
  }
}

// ---------- Surface Quiet Exploration Spawning ----------
function maybeSpawnSurface() {
  const b = S.F.b;
  if (QUIET || !MON.ready || !b || !S.F.rot || small(b) || !solid(b) || b.type === 'star' || !onFoot() || S.under > 8) return;
  const maxHere = SOLITARY_WORLDS.has(b.key) ? 1 : 2;
  const surfLive = MON.live.filter(m => !m.dead && !m.wave && !m.underground).length;
  if (surfLive >= maxHere) return;

  // Solitary worlds: only spawn once per visit if not already killed
  const dist = 52 + R() * 75;
  const ang = R() * Math.PI * 2;
  const m = S.man, u = upOf(m.pos).clone(), rt = new V().crossVectors(m.h, u).normalize();
  const p = m.pos.clone().addScaledVector(m.h, Math.cos(ang) * dist / 1000).addScaledVector(rt, Math.sin(ang) * dist / 1000);
  p.setLength(M.groundAt(p));

  const hab = R() < 0.08 ? 'ultra_rare' : 'surface';
  const def = pickMonsterDef(b.key, hab);
  if (!def) return;
  const o = spawnMonster(def, p);
  // Very faint distant eerie sound on rare arrival
  if (o && def.s?.see && R() < 0.45) snd.playUrl(def.s.see, 0.22 * volAt(p, 50), 0.9 + R() * 0.2);
}

// ---------- Damage, Blood, Explosion, Death & Rare Wave Trigger ----------
export function damageMonster(o, dmg, by) {
  if (!o || o.dead || !(dmg > 0)) return;
  o.hp -= dmg;
  o.flinch = 0.16;

  // Passive creatures become hostile when attacked!
  if (!o.hostile && o.beh !== 'indifferent') {
    o.hostile = true;
    o.tame = false;
    if (o.def.s?.see) snd.playUrl(o.def.s.see, 0.42 * volAt(o.p, 40), 0.95);
  } else if (o.beh === 'indifferent' && o.hp < o.maxHp * 0.5) {
    // Even indifferent creatures occasionally flee or react when badly hurt
  }

  const me = S.mode === 'WALK' ? S.man.pos : S.pos;
  const push = t1.copy(o.p).sub(me).normalize();
  o.kv.addScaledVector(push, Math.min(8, dmg * 0.06));
  bleed(o.p, o.def.bl, push.clone(), clamp(dmg / 35, 0.6, 2.0));

  // EXTREMELY RARE 9-Wave Invasion Chain Reaction trigger (~3.5% on striking a sentinel creature!)
  if (!MON.wave && by === 'you' && o.def.sen && !o.wave && onFoot() && R() < 0.035) {
    triggerWaveEvent(o);
  }

  if (o.hp <= 0) killMonster(o, push);
}

function killMonster(o, push) {
  o.dead = 1;
  o.deadT = 0;
  o.anim = 'd';
  o.fi = 0;
  o.ft = 0;
  MON.kills++;

  const u = upOf(o.p).clone();
  const v = volAt(o.p, 40);
  if (o.def.s?.die) snd.playUrl(o.def.s.die, 0.52 * v + 0.04, 0.9 + R() * 0.2);
  gibs(o.p, o.def.bl, push, clamp(o.h * 0.55, 0.8, 2.0));
  if (o.maxHp >= 180 || R() < 0.55) {
    M.gun.S.boom(o.p, u, clamp(o.h * 0.45, 0.6, 1.8));
    if (v > 0.15) snd.play(R() < 0.5 ? 'bd_explode1' : 'bd_explode2', 0.35 * v, 1.15);
  }
  S.shake = Math.max(S.shake, clamp(o.h * 0.35, 0.3, 1.4) * v);

  if (o.wave && MON.wave) {
    MON.wave.rem = Math.max(0, MON.wave.rem - 1);
    if (MON.wave.rem === 0 && MON.wave.queued === 0) {
      onWaveCleared();
    }
  }
}

// ---------- Rare 9-Wave Monster Invasion Event ----------
export function triggerWaveEvent(sourceMonster = null) {
  if (MON.wave || !MON.ready || S.mode !== 'WALK') return false;
  const center = (sourceMonster ? sourceMonster.p : S.man.pos).clone();
  snd.play('ev_alert', 0.85);
  S.shake = Math.max(S.shake, 1.1);
  if (sourceMonster) {
    M.gun.S.add({ f: ['FLARB'], life: 22, p: sourceMonster.p, s: 3.5, a: .9, k: .04, m: 2, c: [1.5, 0.25, 0.4] });
  }
  MON.wave = {
    idx: 0,       // 0..8 -> WAVES[0]=2 .. WAVES[8]=250
    prep: PREP_SECS[0],
    queued: 0,
    rem: 0,
    spawnCd: 0,
    center,
    body: S.F.b.key,
  };
  hud.toast('WARNING: Something heard that!', `A strange cry echoed across ${S.F.b.name}... Wave 1 (2 creatures) incoming! Press [B] to build forts & sentry guns.`);
  return true;
}

function startNextWave() {
  const w = MON.wave;
  if (!w) return;
  const count = WAVES[w.idx];
  w.queued = count;
  w.rem = count;
  w.prep = 0;
  w.spawnCd = 0.2;
  snd.play('ev_wave', 0.8);
  const labelW = w.idx === WAVES.length - 1 ? `FINAL WAVE (${count} CREATURES)` : `WAVE ${w.idx + 1} / ${WAVES.length} (${count} CREATURES)`;
  hud.toast(labelW, 'Hold your ground! Defend the perimeter!');
}

function onWaveCleared() {
  const w = MON.wave;
  if (!w) return;
  snd.play('ev_clear', 0.78);
  w.idx++;
  if (w.idx >= WAVES.length) {
    // VICTORY! All 9 waves defeated (including the 250-monster Final Wave!)
    MON.wave = null;
    barEl.style.display = 'none';
    spawnTreasureChest();
    hud.toast('ALL 9 WAVES DEFEATED!', 'A massive treasure chest has appeared — weapons incoming!');
    return;
  }
  w.prep = PREP_SECS[w.idx];
  hud.toast(`Wave ${w.idx} cleared!`, `Prepare defenses (${w.prep}s) before Wave ${w.idx + 1} (${WAVES[w.idx]} creatures). Press [B] to build sentries & walls.`);
}

function updateWave(dt) {
  const w = MON.wave;
  if (!w) { barEl.style.display = 'none'; return; }
  if (S.F.b?.key !== w.body || S.dead || S.mode !== 'WALK') {
    if (S.dead) { MON.wave = null; barEl.style.display = 'none'; }
    return;
  }
  // Preparation phase
  if (w.prep > 0) {
    w.prep -= dt;
    barEl.style.display = 'flex';
    barEl.classList.add('prep');
    barEl.querySelector('#wb-txt').textContent = `WAVE ${w.idx + 1}/${WAVES.length} (${WAVES[w.idx]} CREATURES) · PREPARE: ${Math.ceil(w.prep)}s`;
    barEl.querySelector('#wb-go').style.display = 'inline-block';
    if (w.prep <= 0) startNextWave();
    return;
  }
  // Active wave phase
  barEl.style.display = 'flex';
  barEl.classList.remove('prep');
  barEl.querySelector('#wb-go').style.display = 'none';
  const activeWaveCount = MON.live.filter(m => m.wave && !m.dead).length;
  barEl.querySelector('#wb-txt').textContent = `${w.idx === WAVES.length - 1 ? 'FINAL WAVE' : `WAVE ${w.idx + 1}/${WAVES.length}`} · ${w.rem} REMAINING`;

  // Stream spawns cleanly (cap simultaneous on-screen active wave monsters to keep 60 FPS even during Wave 9 = 250!)
  const maxActive = low ? 18 : 34;
  w.spawnCd -= dt;
  if (w.queued > 0 && activeWaveCount < maxActive && w.spawnCd <= 0) {
    const batch = Math.min(w.queued, Math.min(4, maxActive - activeWaveCount));
    w.spawnCd = w.idx >= 6 ? 0.35 : 0.75;
    const m = S.man, u = upOf(m.pos).clone(), rt = new V().crossVectors(m.h, u).normalize();
    for (let i = 0; i < batch; i++) {
      const ang = R() * Math.PI * 2;
      const dist = 34 + R() * 44;
      const p = m.pos.clone().addScaledVector(m.h, Math.cos(ang) * dist / 1000).addScaledVector(rt, Math.sin(ang) * dist / 1000);
      p.setLength(M.groundAt(p));
      const def = pickMonsterDef(w.body, 'surface', true);
      if (def) {
        // Scale HP slightly down on huge waves (64/128/250) so mowing them down feels heroic & punchy!
        const hpMul = w.idx >= 7 ? 0.45 : w.idx >= 5 ? 0.65 : 0.85;
        spawnMonster(def, p, { forceHostile: true, wave: true, hpMul, spdMul: 1.05 + w.idx * 0.03 });
        w.queued--;
      }
    }
  }
}

// ---------- Massive Victory Treasure Chest ----------
export function spawnTreasureChest(atPos = null) {
  if (MON.chest) MON.chest.root.removeFromParent();
  const p = atPos ? atPos.clone() : S.man.pos.clone().addScaledVector(S.man.h, 0.0055);
  p.setLength(M.groundAt(p));

  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a1c14, metalness: 0.65, roughness: 0.35, emissive: 0x331d08, emissiveIntensity: 0.4 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xffcf48, metalness: 0.9, roughness: 0.2, emissive: 0xffaa22, emissiveIntensity: 0.55 });
  const glowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.5, 2.0, 0.7), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });

  // Massive base box (2.4m wide, 1.3m tall, 1.5m deep)
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.15, 1.5), bodyMat);
  base.position.y = 0.58;
  root.add(base);

  // Golden trim bands
  for (const x of [-0.95, 0, 0.95]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.22, 1.56), goldMat);
    band.position.set(x, 0.6, 0);
    root.add(band);
  }
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.16), goldMat);
  lock.position.set(0, 1.05, 0.78);
  root.add(lock);

  // Hinged lid pivot at rear top edge
  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.16, -0.75);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.52, 1.54), bodyMat);
  lid.position.set(0, 0.26, 0.75);
  lidPivot.add(lid);
  for (const x of [-0.95, 0, 0.95]) {
    const lband = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.56, 1.6), goldMat);
    lband.position.set(x, 0.26, 0.75);
    lidPivot.add(lband);
  }
  root.add(lidPivot);

  // Radiant core + vertical sky beacon
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.75, 14, 10), glowMat);
  core.position.y = 1.15;
  core.scale.set(1.4, 0.5, 0.9);
  root.add(core);

  const bMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0.42 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vUv=uv; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.0); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `uniform float uA; varying vec2 vUv; varying vec3 vN; varying vec3 vV;
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
float a = smoothstep(0.0, 0.1, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 2.2) * pow(abs(dot(normalize(vN), normalize(vV))), 1.5) * uA;
if (a < 0.004) discard;
gl_FragColor = vec4(1.0, 0.84, 0.34, a);
}`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.8, 20, 14, 1, true), bMat);
  beacon.position.y = 10;
  root.add(beacon);

  grp.add(root);
  snd.play('ev_chest', 0.9);
  MON.chest = { root, lidPivot, core, beacon, bMat, p, t: 0, burst: false };
}

function updateChest(dt, f) {
  const c = MON.chest;
  if (!c) return;
  c.t += dt;
  M.gun.toCam(c.p, c.root.position);
  const u = upOf(c.p).clone();
  qa.setFromUnitVectors(t2.set(0, 1, 0), u).premultiply(f);
  c.root.quaternion.copy(qa);

  if (c.t < 1.6) {
    // Rumble & build golden light before bursting open!
    const k = c.t / 1.6;
    c.root.position.x += (R() - 0.5) * 0.06 * k;
    c.root.position.z += (R() - 0.5) * 0.06 * k;
    c.core.scale.setScalar(0.5 + k * 1.4);
  } else {
    // Burst lid open & shower 10 rare/OP weapons!
    if (!c.burst) {
      c.burst = true;
      S.shake = Math.max(S.shake, 1.4);
      M.gun.S.boom(c.p.clone().addScaledVector(u, 0.0015), u, 1.6);
      for (let i = 0; i < 36; i++) {
        M.gun.S.add({ f: ['SPKBA'], life: 45, p: c.p.clone().addScaledVector(u, 0.0012), v: t1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(6 + R() * 12).addScaledVector(u, 6), s: 0.16, a: 1, k: 0.022, m: 2, g: 0.4, c: [2.2, 1.8, 0.5] });
      }
      spawnRewardFountain(c.p, 10);
    }
    const open = clamp((c.t - 1.6) * 2.2, 0, 1);
    c.lidPivot.rotation.x = -open * 1.95;
    c.bMat.uniforms.uA.value = Math.max(0.08, 0.45 * Math.exp(-(c.t - 1.6) * 0.1));
  }
  if (c.t > 90) { c.root.removeFromParent(); MON.chest = null; }
}

// ---------- Alien Projectiles ----------
function fireAlienBolt(o, targetPos) {
  if (MON.bolts.length > 48) { const old = MON.bolts.shift(); old.m.removeFromParent(); }
  const start = o.p.clone().addScaledVector(upOf(o.p), o.h * 0.55 / 1000);
  const dir = targetPos.clone().sub(start).normalize();
  const c = o.def.pc;
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c[0] * 2.5, c[1] * 2.5, c[2] * 2.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const m = new THREE.Mesh(boltGeo, mat);
  grp.add(m);
  if (o.def.s?.atk) snd.playUrl(o.def.s.atk, 0.36 * volAt(o.p, 38), 0.92 + R() * 0.18);
  MON.bolts.push({ p: start, d: dir.multiplyScalar(22 + R() * 10), t: 0, m, dmg: clamp(Math.round(o.maxHp * 0.045), 6, 18), col: c });
}

function updateBolts(dt) {
  const me = S.man.pos.clone().addScaledVector(upOf(S.man.pos), 0.001);
  for (let i = MON.bolts.length - 1; i >= 0; i--) {
    const b = MON.bolts[i];
    b.t += dt;
    b.p.addScaledVector(b.d, dt / 1000);
    M.gun.toCam(b.p, b.m.position);
    b.m.rotation.y += dt * 8;
    const hitMe = onFoot() && b.p.distanceTo(me) * 1000 < 0.9;
    const hitGround = b.p.length() < M.groundAt(b.p);
    if (hitMe || hitGround || b.t > 5) {
      if (hitMe && !S.god) hurtPlayer(b.dmg, b.p);
      if (hitGround) M.gun.S.add({ f: ['LENBA'], life: 8, p: b.p, s: .4, a: .7, k: .08, m: 2, c: b.col.map(x => x * 2) });
      b.m.removeFromParent();
      b.m.material.dispose();
      MON.bolts.splice(i, 1);
    }
  }
}

function hurtPlayer(dmg, fromPos) {
  if (S.god || S.dead) return;
  S.hp -= dmg;
  S.hpT = S.time;
  S.shake = Math.max(S.shake, 0.85);
  hurtEl.style.opacity = 0.9;
  snd.play('bump', 0.55, 0.75);
  if (S.hp <= 0) {
    S.hp = 100;
    if (MON.wave) { MON.wave = null; barEl.style.display = 'none'; }
    clearMonsters();
    M.respawn();
    hud.toast('You were overwhelmed by an alien creature');
  }
}

// ---------- Per-Frame Creature AI & Animation ----------
function stepMonster(o, dt, f, lit) {
  // Dead corpse animation + gentle fade out
  if (o.dead) {
    o.deadT += dt;
    const seq = o.def.d;
    o.ft += dt / TIC;
    if (o.fi < seq.length - 1 && o.ft >= Math.max(1, seq[o.fi][1])) {
      o.ft = 0; o.fi++;
      setFrame(o.mat, seq[o.fi][0]);
    }
    if (o.deadT > 4.5) o.mat.uniforms.uAlpha.value = Math.max(0, 1 - (o.deadT - 4.5) * 0.5);
    M.gun.toCam(o.p, o.m.position);
    o.m.quaternion.copy(M.cam.quaternion);
    return o.deadT < 6.5;
  }

  const m = S.man, u = upOf(o.p).clone();
  const me = m.pos.clone().addScaledVector(upOf(m.pos), 0.0012);
  const dMe = o.p.distanceTo(me) * 1000;

  // Prune non-wave creatures far away (> 240 m)
  if (!o.wave && dMe > 240) return false;

  o.flinch = Math.max(0, o.flinch - dt);
  o.atkCd -= dt;
  o.sndCd -= dt;

  // Quiet, non-annoying eerie ambient sounds (long cooldowns!)
  if (o.sndCd <= 0 && dMe < 65) {
    o.sndCd = (o.beh === 'charger' && o.hostile ? 5 : 14) + R() * 16;
    const v = volAt(o.p, 32);
    if (v > 0.08 && o.def.s?.see) snd.playUrl(o.def.s.see, 0.24 * v, 0.88 + R() * 0.24);
  }

  // AI movement & target selection
  let goal = null, sentry = null, moveSpd = o.spd * 0.45;
  if (o.hostile && (onFoot() || o.wave)) {
    let best = dMe;
    if (onFoot() && (dMe < 85 || o.wave)) goal = me;
    // Also attack nearby sentry guns!
    for (const s of SG.here()) {
      const ds = o.p.distanceTo(s.p) * 1000;
      if (ds < best * 0.7 && ds < 45) { best = ds; sentry = s; goal = s.p; }
    }
    if (goal) {
      moveSpd = o.beh === 'charger' ? o.spd * 1.25 : o.spd;
      if (!o.seenPlayer) {
        o.seenPlayer = 1;
        if (o.def.s?.see && dMe < 70) snd.playUrl(o.def.s.see, 0.34 * volAt(o.p, 40), 0.9 + R() * 0.2);
      }
    }
  }

  const flat = t1;
  if (goal) {
    const distGoal = o.p.distanceTo(goal) * 1000;
    flat.copy(goal).sub(o.p);
    if (!o.fly && !o.underground) flat.addScaledVector(u, -flat.dot(u));
    if (flat.lengthSq() > 1e-10) flat.normalize();
    const stopR = o.def.rng ? 14 : (o.r + 1.4);
    if (distGoal > stopR) {
      o.p.addScaledVector(flat, moveSpd * dt / 1000);
    }
    // Attack!
    if (o.atkCd <= 0) {
      if (sentry && distGoal < 3.2) {
        o.atkCd = 1.4; o.anim = 'a'; o.fi = 0; o.ft = 0;
        SG.hurt(sentry, 14);
      } else if (distGoal < o.r + 2.0 && onFoot()) {
        o.atkCd = 1.3; o.anim = 'a'; o.fi = 0; o.ft = 0;
        if (o.def.s?.atk) snd.playUrl(o.def.s.atk, 0.48 * volAt(o.p, 35), 0.95);
        hurtPlayer(clamp(Math.round(o.maxHp * 0.05), 7, 20), o.p);
      } else if (o.def.rng && distGoal < 55 && distGoal > 4 && onFoot()) {
        o.atkCd = 2.1 + R() * 1.4; o.anim = 'a'; o.fi = 0; o.ft = 0;
        fireAlienBolt(o, me);
      }
    }
  } else {
    // Indifferent / passive eerie wandering
    if ((o.turnT -= dt) <= 0) { o.turnT = 3 + R() * 6; o.yaw += (R() - 0.5) * 2.4; }
    const side = t2.set(1, 0, 0).addScaledVector(u, -u.x).normalize(), fw = t3.crossVectors(u, side);
    flat.copy(side).multiplyScalar(Math.cos(o.yaw)).addScaledVector(fw, Math.sin(o.yaw));
    const sp = o.beh === 'passive' && dMe < 24 ? 0.15 : moveSpd * 0.5;
    o.p.addScaledVector(flat, sp * dt / 1000);
  }

  // Knockback & soft separation
  o.p.addScaledVector(o.kv, dt / 1000);
  o.kv.multiplyScalar(Math.exp(-dt * 6));
  if (!o.underground) {
    const g = M.groundAt(o.p);
    if (o.fly) o.p.setLength(g + (o.alt + Math.sin(S.time * 2.2 + o.yaw) * 0.45) / 1000);
    else o.p.setLength(g);
  }

  // Sprite frame animation
  const seq = o.def[o.anim] || o.def.w;
  o.ft += dt / TIC;
  if (seq.length && o.ft >= Math.max(1, seq[o.fi % seq.length][1])) {
    o.ft = 0;
    o.fi++;
    if (o.fi >= seq.length) {
      if (o.anim === 'a') o.anim = 'w';
      o.fi = 0;
    }
    const curSeq = o.def[o.anim] || o.def.w;
    setFrame(o.mat, curSeq[o.fi % curSeq.length][0]);
  }

  // Billboard facing camera vertically + lighting
  M.gun.toCam(o.p, o.m.position);
  o.m.quaternion.copy(M.cam.quaternion);
  o.mat.uniforms.uLit.value = lit;
  o.mat.uniforms.uFlash.value = o.flinch > 0 ? o.flinch * 5 : 0;
  return true;
}

// ---------- Main Update ----------
export function update(dt) {
  if (!grp || !MON.ready) return;
  if (+hurtEl.style.opacity > 0) hurtEl.style.opacity = Math.max(0, +hurtEl.style.opacity - dt * 2.0);

  const b = S.F.b;
  const active = !!(b && S.F.rot && !small(b) && solid(b) && b.type !== 'star' && S.navAlt < 2.2);
  grp.visible = active;
  if (!active) {
    if (MON.live.length || MON.wave) clearMonsters();
    return;
  }

  if (bodyKey !== b.key) {
    clearMonsters();
    bodyKey = b.key;
    nextSurfT = S.time + 18 + R() * 25; // quiet arrival period!
  }

  // Sparse, quiet surface encounters
  if (!MON.wave && onFoot() && S.time > nextSurfT) {
    maybeSpawnSurface();
    nextSurfT = S.time + (SOLITARY_WORLDS.has(b.key) ? 180 : 48 + R() * 65);
  }

  updateWave(dt);
  const f = b.q;
  const lit = clamp(0.28 + 0.85 * world.lit * (0.25 + 0.75 * (world.day ?? 1)) + (S.torchOn ? 0.35 : 0), 0.32, 1.15);

  for (let i = MON.live.length - 1; i >= 0; i--) {
    const o = MON.live[i];
    if (!stepMonster(o, dt, f, lit)) {
      o.m.removeFromParent();
      o.mat.dispose();
      MON.live.splice(i, 1);
    }
  }
  updateBolts(dt);
  updateChest(dt, f);
}

// Offline test / console helper
export function debugSpawnMonster(idx = -1, dist = 12) {
  if (!MON.ready || !MON.list.length || S.mode !== 'WALK') return null;
  const def = (idx >= 0 && idx < MON.list.length) ? MON.list[idx] : MON.list[Math.floor(R() * MON.list.length)];
  const p = S.man.pos.clone().addScaledVector(S.man.h, dist / 1000);
  p.setLength(M.groundAt(p));
  return spawnMonster(def, p);
}
