// arsenal.js v1.0 - 250 rare animated mod weapons scattered across the universe, unlimited inventory, ground pickups with subtle distant shimmer, dropping & multiplayer sharing.
import * as THREE from 'three';
import * as M from './main.js';
import { S, toW, mpx, low, touch, solid, small } from './main.js';
import * as snd from './audio.js';
import { mp, tx } from './mp.js';
import { label } from './cmd.js';

const V = THREE.Vector3, QU = THREE.Quaternion, t1 = new V(), t2 = new V(), t3 = new V(), qa = new QU();
const VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0';
const INV_KEY = 'axle.arsenal.v1', FOUND_KEY = 'axle.found.v1';

export const AR = {
  list: [],        // 250 weapon definitions from public/arsenal/weapons.json
  ready: false,
  inv: [],         // [{ idx, ammo, max }] unlimited player inventory
  found: new Set(),// world spot keys already collected locally
  near: null,      // closest pickup in interaction range (< 4.5 m)
  drops: [],       // active ground pickups on current body (world-seeded + player-dropped + mp)
  mpDrops: new Map(), // id -> { id, b, p: V, wid, ammo, by }
  open: false,     // Arsenal inventory drawer open?
};

const sprCache = new Map(); // idx -> { img, lifted, tex }
let grp, hud, world, promptEl, drawerEl, beamGeo, moteGeo, bodyKey = '', askedDrops = new Set();

// ---------- Deterministic hash helpers ----------
function hash32(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let s = seed | 0;
  return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------- Persistence ----------
function loadSave() {
  try {
    const a = JSON.parse(localStorage.getItem(INV_KEY) || '[]');
    if (Array.isArray(a)) AR.inv = a.filter(x => x && Number.isInteger(x.idx) && x.idx >= 0 && x.idx < 250 && x.ammo >= 0);
  } catch { AR.inv = []; }
  try {
    const f = JSON.parse(localStorage.getItem(FOUND_KEY) || '[]');
    if (Array.isArray(f)) AR.found = new Set(f.slice(-2000));
  } catch { AR.found = new Set(); }
}
export function saveInv() {
  try { localStorage.setItem(INV_KEY, JSON.stringify(AR.inv)); } catch { }
  try { localStorage.setItem(FOUND_KEY, JSON.stringify([...AR.found].slice(-2000))); } catch { }
}

// ---------- Lazy sprite & lifted canvas cache ----------
export function getSprite(idx) {
  const e = sprCache.get(idx);
  if (e) return e;
  const w = AR.list[idx];
  if (!w) return null;
  const obj = { img: null, lifted: null, tex: null, ready: false };
  sprCache.set(idx, obj);
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    obj.img = im;
    // Lift dark pixels once like gun.js does so Doom sprites stay readable in space
    const c = document.createElement('canvas');
    c.width = im.width; c.height = im.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height), a = d.data;
    const L = Uint8ClampedArray.from({ length: 256 }, (_, v) => 255 * Math.pow(v / 255, 0.72) * 1.08);
    for (let k = 0; k < a.length; k += 4) { a[k] = L[a[k]]; a[k + 1] = L[a[k + 1]]; a[k + 2] = L[a[k + 2]]; }
    x.putImageData(d, 0, 0);
    obj.lifted = c;
    // Ready-frame texture for floating ground pickup billboard
    const [bw, bh, cols] = w.box;
    const rc = document.createElement('canvas');
    rc.width = bw; rc.height = bh;
    rc.getContext('2d').drawImage(c, (w.r % cols) * bw, Math.floor(w.r / cols) * bh, bw, bh, 0, 0, bw, bh);
    const tx3 = new THREE.CanvasTexture(rc);
    tx3.colorSpace = THREE.SRGBColorSpace;
    tx3.magFilter = THREE.NearestFilter;
    tx3.minFilter = THREE.LinearFilter;
    obj.tex = tx3;
    obj.ready = true;
    // Apply texture to any waiting ground pickup meshes
    for (const dp of AR.drops) {
      if (dp.wid === idx && dp.mesh?.iconMat) {
        dp.mesh.iconMat.map = tx3;
        dp.mesh.iconMat.needsUpdate = true;
        if (dp.mesh.icon) dp.mesh.icon.visible = true;
      }
    }
  };
  im.src = w.spr + '?v=' + VER;
  return obj;
}

// Role -> 3rd-person visual model index (0..5 matching the 6 default side models in gunfx.js)
export function visModel(w) {
  if (!w) return 0;
  if (w.kind === 'melee') return 5;
  if (w.kind === 'bfg' || w.kind === 'vortex' || w.kind === 'nova') return 4;
  if (w.kind === 'rail') return 1;
  if (w.kind === 'rocket' || w.kind === 'homing' || w.kind === 'grenade') return 2;
  if (w.kind === 'hitscan') return 0;
  return 3;
}

// ---------- Init & UI ----------
export async function init(h, w) {
  hud = h; world = w;
  loadSave();
  grp = new THREE.Group();
  world.scene.add(grp);
  world.hide.push(grp);

  beamGeo = new THREE.CylinderGeometry(0.015, 0.085, 8.5, 12, 1, true);
  beamGeo.translate(0, 4.25, 0);
  moteGeo = new THREE.OctahedronGeometry(0.055, 0);
  buildUI();

  try {
    const r = await fetch('arsenal/weapons.json?v=' + VER);
    if (r.ok) {
      AR.list = await r.json();
      AR.ready = true;
    }
  } catch (e) { console.error('arsenal load', e); }
}

function buildUI() {
  const css = document.createElement('style');
  css.textContent = `
#wprompt{position:fixed;left:50%;bottom:172px;transform:translateX(-50%);z-index:12;display:none;flex-direction:column;align-items:center;gap:6px;background:rgba(5,13,24,.88);border:1px solid rgba(52,214,244,.6);border-radius:8px;padding:10px 18px;font:500 13px "JetBrains Mono",monospace;color:#eaf6ff;box-shadow:0 8px 32px rgba(0,0,0,.6),0 0 24px rgba(52,214,244,.16);backdrop-filter:blur(6px);pointer-events:auto;text-align:center}
#wprompt .wt{font-size:12px;color:#56f09a;letter-spacing:.03em}
#wprompt .wn{font-size:15px;font-weight:700;color:#fff}
#wprompt .wm{font-size:11px;color:#8fb0c5}
#wprompt button{margin-top:4px;font:700 12px "JetBrains Mono",monospace;background:#34d6f4;color:#041a24;border:0;border-radius:5px;padding:6px 14px;cursor:pointer}
#wprompt button:hover{background:#7fe7fa}
#arsenal{position:fixed;inset:0;z-index:30;display:none;align-items:center;justify-content:center;background:rgba(3,8,16,.82);backdrop-filter:blur(6px)}
#arsenal.on{display:flex}
#arsenal .box{width:min(860px,94vw);max-height:82vh;display:flex;flex-direction:column;background:#08131f;border:1px solid #28597f;border-radius:10px;overflow:hidden;font:13px "JetBrains Mono",monospace;color:#cfe4f1;box-shadow:0 24px 80px rgba(0,0,0,.78)}
#arsenal header{display:flex;align-items:center;gap:10px;padding:12px 16px;border-bottom:1px solid #16344d;background:#050b14;flex-wrap:wrap}
#arsenal header b{font-size:15px;color:#eef7fc;margin-right:auto}
#arsenal header input{background:#0b1a2b;border:1px solid #16344d;border-radius:4px;padding:5px 9px;color:#eaf5fc;font:inherit;width:210px}
#arsenal header button{font:inherit;background:none;border:1px solid #28597f;border-radius:4px;padding:5px 11px;color:#cfe4f1;cursor:pointer}
#arsenal header button:hover{border-color:#34d6f4;color:#fff}
#arsenal .grid{overflow-y:auto;padding:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
#arsenal .it{background:#0b1a2b;border:1px solid #16344d;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:5px}
#arsenal .it.eq{border-color:#56f09a;box-shadow:inset 0 0 0 1px rgba(86,240,154,.22)}
#arsenal .it .top{display:flex;justify-content:space-between;gap:6px;align-items:baseline}
#arsenal .it .nm{font-weight:700;color:#eef7fc;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#arsenal .it .am{color:#ffce54;font-weight:700;font-size:12px;flex-shrink:0}
#arsenal .it .tr{font-size:10.5px;color:#34d6f4}
#arsenal .it .md{font-size:10.5px;color:#6c8ea5}
#arsenal .it .bt{display:flex;gap:6px;margin-top:4px}
#arsenal .it .bt button{flex:1;font:700 11.5px "JetBrains Mono",monospace;border:1px solid #28597f;border-radius:4px;padding:5px 0;background:none;color:#cfe4f1;cursor:pointer}
#arsenal .it .bt button.eqb{background:#34d6f4;border-color:#34d6f4;color:#041c26}
#arsenal .it .bt button.drb:hover{border-color:#ff7a59;color:#ff7a59}
#arsenal .empty{grid-column:1/-1;text-align:center;color:#7fa3ba;padding:36px 12px;line-height:1.7}
#ars-btn{display:none;position:fixed;left:var(--pad,18px);bottom:78px;z-index:6;font:700 11px "JetBrains Mono",monospace;background:rgba(8,19,31,.82);color:#34d6f4;border:1px solid rgba(52,214,244,.45);border-radius:5px;padding:5px 10px;cursor:pointer}
.armed #ars-btn{display:block}
#ars-btn:hover{border-color:#7fe7fa;color:#fff}
body.touch #wprompt{bottom:205px}
body.touch #ars-btn{left:10px;top:calc(132px + env(safe-area-inset-top));bottom:auto}`;
  document.head.append(css);

  promptEl = document.createElement('div');
  promptEl.id = 'wprompt';
  promptEl.innerHTML = `<div class="wt">You found a special weapon! Pick it up.</div><div class="wn"></div><div class="wm"></div><button id="wp-btn"></button>`;
  document.body.append(promptEl);
  promptEl.querySelector('#wp-btn').onclick = () => pickupNear();

  const btn = document.createElement('button');
  btn.id = 'ars-btn';
  btn.textContent = 'ARSENAL (0) [I]';
  btn.onclick = () => toggleDrawer();
  document.body.append(btn);

  drawerEl = document.createElement('div');
  drawerEl.id = 'arsenal';
  drawerEl.innerHTML = `<div class="box"><header><b id="ar-t">SPECIAL ARSENAL</b><input id="ar-q" placeholder="Search weapons..."><button id="ar-drop">Drop Equipped [G]</button><button id="ar-x">Close [Esc]</button></header><div class="grid" id="ar-g"></div></div>`;
  document.body.append(drawerEl);
  drawerEl.querySelector('#ar-x').onclick = () => toggleDrawer(false);
  drawerEl.querySelector('#ar-drop').onclick = () => { dropCurrent(); renderDrawer(); };
  drawerEl.querySelector('#ar-q').oninput = () => renderDrawer();
  drawerEl.addEventListener('click', e => { if (e.target === drawerEl) toggleDrawer(false); });
}

export function toggleDrawer(force) {
  const on = force === undefined ? !AR.open : !!force;
  AR.open = on;
  drawerEl.classList.toggle('on', on);
  if (on) {
    document.exitPointerLock?.();
    renderDrawer();
    drawerEl.querySelector('#ar-q').value = '';
    setTimeout(() => drawerEl.querySelector('#ar-q').focus(), 20);
  } else {
    drawerEl.querySelector('#ar-q').blur();
    if (!touch && S.mode === 'WALK' && !S.quit) try { M.canvas.requestPointerLock?.()?.catch?.(() => { }); } catch { }
  }
}

export function renderDrawer() {
  const g = drawerEl.querySelector('#ar-g');
  const q = (drawerEl.querySelector('#ar-q').value || '').trim().toLowerCase();
  const curSp = M.gun?.sp ?? -1;
  drawerEl.querySelector('#ar-t').textContent = `SPECIAL ARSENAL — ${AR.inv.length} COLLECTED (OF 250)`;
  drawerEl.querySelector('#ar-drop').disabled = curSp < 0;
  if (!AR.inv.length) {
    g.innerHTML = `<div class="empty">No special weapons discovered yet.<br>Explore distant planets and look for subtle shimmering glints on the horizon.<br>Press <b>F</b> near a weapon to pick it up, and <b>G</b> to drop it for another player.</div>`;
    return;
  }
  const items = AR.inv.map((slot, i) => ({ slot, i, w: AR.list[slot.idx] })).filter(x => x.w && (!q || (x.w.name + ' ' + x.w.traits + ' ' + x.w.mod).toLowerCase().includes(q)));
  if (!items.length) { g.innerHTML = `<div class="empty">No collected weapons match "${q}".</div>`; return; }
  g.innerHTML = '';
  for (const { slot, i, w } of items) {
    const el = document.createElement('div');
    el.className = 'it' + (i === curSp ? ' eq' : '');
    el.innerHTML = `<div class="top"><span class="nm">${w.name}</span><span class="am">${slot.ammo}/${slot.max}</span></div><div class="tr">${w.traits}</div><div class="md">${w.mod} · DMG ${w.dmg}${w.cnt > 1 ? '×' + w.cnt : ''}</div><div class="bt"><button class="eqb">${i === curSp ? 'Equipped' : 'Equip'}</button><button class="drb">Drop</button></div>`;
    el.querySelector('.eqb').onclick = () => { S.gun = true; M.gun.pickSpecial(i); toggleDrawer(false); };
    el.querySelector('.drb').onclick = () => { dropInvIndex(i); renderDrawer(); };
    g.append(el);
  }
}

function updateBadge() {
  const b = document.getElementById('ars-btn');
  if (!b) return;
  const txt = touch ? `ARSENAL (${AR.inv.length})` : `ARSENAL (${AR.inv.length}) [I]`;
  if (b.textContent !== txt) b.textContent = txt;
}

// ---------- Ground Pickup Mesh Builder ----------
const BEAM_VS = `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = uv;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
}`;
const BEAM_FS = `
uniform vec3 uCol;
uniform float uAlpha;
uniform float uTime;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float vFade = smoothstep(0.0, 0.14, vUv.y) * pow(max(0.0, 1.0 - vUv.y), 2.4);
  float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.5);
  float shimmer = 0.78 + 0.22 * sin(vUv.y * 14.0 - uTime * 2.6);
  float a = vFade * edge * shimmer * uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uCol, a);
}`;

function makePickupMesh(wid, col) {
  const root = new THREE.Group();
  const c3 = new THREE.Color(col[0], col[1], col[2]);

  // Subtle ethereal shimmer wisp (fades gently at edges and top — curious from afar, unobtrusive up close)
  const bMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: c3 }, uAlpha: { value: 0.24 }, uTime: { value: 0 } },
    vertexShader: BEAM_VS, fragmentShader: BEAM_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  });
  const beam = new THREE.Mesh(beamGeo, bMat);
  root.add(beam);

  // Floating weapon sprite billboard (hidden until WebP finishes loading — zero white boxes!)
  const sp = getSprite(wid);
  const iconMat = new THREE.MeshBasicMaterial({
    map: sp?.tex || null, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide,
    depthWrite: false, color: 0xffffff
  });
  const icon = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.78), iconMat);
  icon.position.y = 0.78;
  icon.visible = !!(sp && sp.tex);
  root.add(icon);

  // Delicate orbiting firefly-like glint motes + soft ground halo
  const mMat = new THREE.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false });
  const m1 = new THREE.Mesh(moteGeo, mMat);
  const m2 = new THREE.Mesh(moteGeo, mMat);
  root.add(m1, m2);

  const rGeo = new THREE.RingGeometry(0.34, 0.43, 24);
  rGeo.rotateX(-Math.PI / 2);
  const rMat = new THREE.MeshBasicMaterial({ color: c3, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(rGeo, rMat);
  ring.position.y = 0.06;
  root.add(ring);

  grp.add(root);
  return { root, beam, bMat, icon, iconMat, m1, m2, ring, rMat };
}

function clearDrops() {
  for (const d of AR.drops) d.mesh?.root.removeFromParent();
  AR.drops.length = 0;
  AR.near = null;
}

// ---------- Deterministic Rare World Spawning ----------
// Divides planet surface into sparse regional sectors (~1.6 km on small moons, ~2.8 km on planets).
// Only ~16% of sectors hold a rare hidden weapon -> quiet, lonely exploration!
function refreshWorldSpawns() {
  const b = S.F.b;
  if (!AR.ready || !AR.list.length || !b || !S.F.rot || small(b) || !solid(b) || b.type === 'star') return;
  const me = S.mode === 'WALK' ? S.man.pos : S.pos;
  const R = b.R || 1737;
  // Angular cell size so each cell is ~1.8 km wide on moons, ~2.6 km on Earth/Mars
  const cellKm = Math.min(2.6, Math.max(0.85, R * 0.0018));
  const cellRad = cellKm / R;
  const dir = t1.copy(me).normalize();
  const lat = Math.asin(Math.max(-1, Math.min(1, dir.y)));
  const lon = Math.atan2(-dir.z, dir.x);
  const ci = Math.floor(lat / cellRad);
  const cj = Math.floor(lon / cellRad);

  const wantKeys = new Set();
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      const i = ci + di, j = cj + dj;
      const sk = `${b.key}:${i}:${j}`;
      if (AR.found.has(sk)) continue;
      const h = hash32('wpn:' + sk);
      // Rare spawn rate: ~17% of sectors (~1 per 4-6 sq km) so discoveries feel special!
      if ((h % 100) >= 17) continue;
      wantKeys.add(sk);
      if (AR.drops.some(d => d.spotKey === sk)) continue;

      const r = rng(h);
      const uLat = (i + 0.15 + r() * 0.7) * cellRad;
      const uLon = (j + 0.15 + r() * 0.7) * cellRad;
      const cl = Math.cos(uLat);
      const p = new V(cl * Math.cos(uLon), Math.sin(uLat), -cl * Math.sin(uLon)).multiplyScalar(R);
      p.setLength(M.groundAt(p));

      // Planet-specific weapon affinity mixed with universe-wide pool
      const planetOffset = hash32(b.key) % 250;
      const wid = (planetOffset + Math.floor(r() * 250)) % AR.list.length;
      const w = AR.list[wid];
      const mesh = makePickupMesh(wid, w.col);
      AR.drops.push({ id: sk, spotKey: sk, wid, ammo: w.ammo, p, mesh, world: true, ph: r() * 6.28 });
    }
  }
  // Prune far world spawns (> 3.5 km away)
  for (let k = AR.drops.length - 1; k >= 0; k--) {
    const d = AR.drops[k];
    if (d.world && !wantKeys.has(d.spotKey) && d.p.distanceTo(me) > cellKm * 2.2) {
      d.mesh?.root.removeFromParent();
      AR.drops.splice(k, 1);
    }
  }
}

// ---------- Adding, Picking Up, Dropping, Reward Chest Fountain ----------
export function addWeaponToInv(wid, ammo, quiet = false) {
  const w = AR.list[wid];
  if (!w) return -1;
  const amt = ammo ?? w.ammo;
  // Unlimited collection! If player already has this exact weapon, top up / stack ammo cleanly; or allow collecting duplicates if different?
  // Stacking ammo into existing entry keeps arsenal clean while still letting you hold all 250 unique weapons simultaneously!
  const ex = AR.inv.findIndex(x => x.idx === wid);
  let slotIdx;
  if (ex >= 0) {
    AR.inv[ex].ammo += amt;
    AR.inv[ex].max = Math.max(AR.inv[ex].max, AR.inv[ex].ammo);
    slotIdx = ex;
  } else {
    AR.inv.push({ idx: wid, ammo: amt, max: Math.max(w.ammo, amt) });
    slotIdx = AR.inv.length - 1;
  }
  saveInv();
  updateBadge();
  snd.preloadUrl(w.snd);
  getSprite(wid);
  if (!quiet) {
    snd.play('ev_pickup', 0.85);
    hud.toast(`DISCOVERED: ${w.name}`, `${w.traits} · ${amt} rounds · Press [I] for Arsenal, [G] to drop`);
  }
  return slotIdx;
}

export function pickupNear() {
  const d = AR.near;
  if (!d) return false;
  const w = AR.list[d.wid];
  if (!w) return false;
  if (d.mpId && mp.on) {
    tx({ t: 'wtake', id: d.mpId });
    AR.mpDrops.delete(d.mpId);
  }
  if (d.spotKey) AR.found.add(d.spotKey);
  d.mesh?.root.removeFromParent();
  const ix = AR.drops.indexOf(d);
  if (ix >= 0) AR.drops.splice(ix, 1);
  AR.near = null;
  promptEl.style.display = 'none';

  const slot = addWeaponToInv(d.wid, d.ammo, false);
  if (slot >= 0 && M.gun && (S.mode === 'WALK' || S.stand)) {
    S.gun = true;
    M.gun.pickSpecial(slot);
  }
  return true;
}

export function dropInvIndex(slotIdx) {
  if (slotIdx < 0 || slotIdx >= AR.inv.length) return false;
  if (S.mode !== 'WALK' || S.hop) {
    hud.toast('Drop weapon', 'Step onto a planet surface to drop weapons.');
    return false;
  }
  const slot = AR.inv[slotIdx];
  const w = AR.list[slot.idx];
  if (!w) return false;
  AR.inv.splice(slotIdx, 1);
  saveInv();
  updateBadge();
  // Adjust equipped weapon in Gun
  if (M.gun) {
    if (M.gun.sp === slotIdx) { M.gun.sp = -1; M.gun.pick(0); }
    else if (M.gun.sp > slotIdx) M.gun.sp--;
  }
  const m = S.man;
  const p = m.pos.clone().addScaledVector(m.h, 0.0022);
  p.setLength(M.groundAt(p));
  spawnGroundDrop(slot.idx, slot.ammo, p, mp.me?.name || 'You', true);
  snd.play('ev_drop', 0.75);
  hud.toast(`Dropped ${w.name}`, `${slot.ammo} rounds remaining — anyone can pick it up.`);
  return true;
}

export function dropCurrent() {
  if (!M.gun || M.gun.sp < 0) {
    hud.toast('Default weapon', 'Default loadout weapons cannot be dropped. Equip a discovered weapon first.');
    return false;
  }
  return dropInvIndex(M.gun.sp);
}

export function spawnGroundDrop(wid, ammo, p, byName = '', broadcast = false, mpId = null) {
  const w = AR.list[wid];
  if (!w) return null;
  if (broadcast && mp.on && S.F.rot && S.F.b) {
    tx({ t: 'wdrop', b: S.F.b.key, p: p.toArray().map(x => +x.toFixed(6)), wid, ammo });
    return null; // server broadcasts back to everyone including us with canonical mpId!
  }
  const mesh = makePickupMesh(wid, w.col);
  const d = { id: mpId || ('local-' + Math.random().toString(36).slice(2)), mpId, wid, ammo: ammo ?? w.ammo, p: p.clone(), mesh, by: byName, world: false, ph: Math.random() * 6.28 };
  AR.drops.push(d);
  return d;
}

// Spawn a burst of rare/OP guns around a chest victory position!
export function spawnRewardFountain(center, count = 10) {
  if (!AR.ready || !AR.list.length) return;
  const up = center.clone().normalize();
  const e1 = new V(0, 1, 0).cross(up);
  if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0);
  e1.normalize();
  const e2 = new V().crossVectors(up, e1);
  // Bias heavily toward OP / exotic weapons for the 9-wave chest reward!
  const ops = AR.list.filter(w => w.op || w.cr >= 2);
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
    const dist = 2.6 + Math.random() * 3.8;
    const p = center.clone().addScaledVector(e1, Math.cos(ang) * dist / 1000).addScaledVector(e2, Math.sin(ang) * dist / 1000);
    p.setLength(M.groundAt(p));
    const pool = (i < Math.ceil(count * 0.65) && ops.length) ? ops : AR.list;
    const w = pool[Math.floor(Math.random() * pool.length)];
    spawnGroundDrop(w.idx, w.ammo, p, 'Wave Chest', mp.on);
  }
}

// ---------- Multiplayer Message Handler ----------
export function got(m) {
  if (m.t === 'wdrop') {
    const d = { id: m.id, b: m.b, p: new V(...m.p), wid: m.wid, ammo: m.ammo, by: m.by || '' };
    AR.mpDrops.set(m.id, d);
    if (S.F.rot && S.F.b?.key === m.b && !AR.drops.some(x => x.mpId === m.id)) {
      spawnGroundDrop(d.wid, d.ammo, d.p, d.by, false, d.id);
    }
  } else if (m.t === 'wdrops') {
    for (const x of (m.L || [])) {
      const d = { id: x.id, b: m.b, p: new V(...x.p), wid: x.wid, ammo: x.ammo, by: x.by || '' };
      AR.mpDrops.set(x.id, d);
      if (S.F.rot && S.F.b?.key === m.b && !AR.drops.some(o => o.mpId === x.id)) {
        spawnGroundDrop(d.wid, d.ammo, d.p, d.by, false, d.id);
      }
    }
  } else if (m.t === 'wtook') {
    AR.mpDrops.delete(m.id);
    const ix = AR.drops.findIndex(x => x.mpId === m.id);
    if (ix >= 0) {
      AR.drops[ix].mesh?.root.removeFromParent();
      AR.drops.splice(ix, 1);
    }
  }
}

export function fresh() { askedDrops.clear(); AR.mpDrops.clear(); }

// ---------- Per-Frame Update ----------
let scanT = 0;
export function update(dt) {
  if (!grp || !AR.ready) return;
  updateBadge();
  const b = S.F.b;
  const active = !!(b && S.F.rot && !small(b) && solid(b) && b.type !== 'star' && S.navAlt < 2);
  grp.visible = active;
  if (!active) {
    if (AR.near) { AR.near = null; promptEl.style.display = 'none'; }
    return;
  }

  if (bodyKey !== b.key) {
    clearDrops();
    bodyKey = b.key;
    // Restore any MP drops for this planet
    for (const d of AR.mpDrops.values()) {
      if (d.b === b.key) spawnGroundDrop(d.wid, d.ammo, d.p, d.by, false, d.id);
    }
    if (mp.on && !askedDrops.has(b.key)) {
      askedDrops.add(b.key);
      tx({ t: 'wdrops', b: b.key });
    }
    scanT = 0;
  }

  if ((scanT -= dt) <= 0) {
    scanT = 1.6;
    refreshWorldSpawns();
  }

  const f = b.q;
  const me = S.mode === 'WALK' ? S.man.pos : S.pos;
  const camQ = M.cam.quaternion;
  let closest = null, bestD = 4.6;

  for (const d of AR.drops) {
    const distM = d.p.distanceTo(me) * 1000;
    const vis = distM < 320;
    d.mesh.root.visible = vis;
    if (!vis) continue;

    // Keep grounded (respecting craters/terrain)
    const g = M.groundAt(d.p);
    if (Math.abs(d.p.length() - g) > 0.0005) d.p.setLength(g);

    M.gun.toCam(d.p, d.mesh.root.position);
    const up = t1.copy(d.p).normalize();
    qa.setFromUnitVectors(t2.set(0, 1, 0), up).premultiply(f);
    d.mesh.root.quaternion.copy(qa);

    const pulse = 0.5 + 0.5 * Math.sin(S.time * 2.1 + d.ph);
    // Subtle glint from afar (~40-260m), softens up close so it never distracts
    const farFade = distM > 220 ? Math.max(0, 1 - (distM - 220) / 100) : 1;
    const nearSoft = Math.min(1, 0.32 + distM / 22);
    d.mesh.bMat.uniforms.uAlpha.value = (0.07 + pulse * 0.08) * farFade * nearSoft;
    d.mesh.bMat.uniforms.uTime.value = S.time + d.ph;
    d.mesh.beam.scale.set(0.9 + pulse * 0.15, 0.92 + pulse * 0.12, 0.9 + pulse * 0.15);
    d.mesh.rMat.opacity = (0.15 + pulse * 0.16) * farFade;
    d.mesh.ring.scale.setScalar(0.92 + pulse * 0.14);

    // Floating weapon billboard faces camera
    d.mesh.icon.position.y = 0.78 + Math.sin(S.time * 2.4 + d.ph) * 0.11;
    d.mesh.icon.quaternion.copy(qa).invert().multiply(camQ);

    // Orbiting subtle motes
    const a1 = S.time * 1.4 + d.ph;
    d.mesh.m1.position.set(Math.cos(a1) * 0.52, 0.8 + Math.sin(a1 * 1.5) * 0.28, Math.sin(a1) * 0.52);
    d.mesh.m2.position.set(Math.cos(a1 + 3.14) * 0.44, 1.15 + Math.cos(a1 * 1.3) * 0.22, Math.sin(a1 + 3.14) * 0.44);

    if (S.mode === 'WALK' && !S.hop && !S.dead && distM < bestD) {
      bestD = distM;
      closest = d;
    }
  }

  AR.near = closest;
  if (closest && !AR.open && S.ui) {
    const w = AR.list[closest.wid];
    if (promptEl.style.display !== 'flex' || promptEl._id !== closest.id) {
      promptEl._id = closest.id;
      promptEl.querySelector('.wt').textContent = closest.by ? `${closest.by} dropped a special weapon! Pick it up.` : 'You found a special weapon! Pick it up.';
      promptEl.querySelector('.wn').textContent = w.name;
      promptEl.querySelector('.wm').textContent = `${w.traits} · ${closest.ammo} rounds`;
      promptEl.querySelector('#wp-btn').textContent = touch ? 'PICK UP WEAPON' : `[${label('use') || 'F'}] PICK UP`;
      promptEl.style.display = 'flex';
    }
  } else if (promptEl.style.display !== 'none') {
    promptEl.style.display = 'none';
    promptEl._id = null;
  }
}

// Offline test / console helper: spawn a random special weapon right in front of you!
export function debugSpawnWeapon(idx = -1) {
  if (!AR.ready || !AR.list.length || S.mode !== 'WALK') return null;
  const wid = (idx >= 0 && idx < AR.list.length) ? idx : Math.floor(Math.random() * AR.list.length);
  const w = AR.list[wid];
  const p = S.man.pos.clone().addScaledVector(S.man.h, 0.004);
  p.setLength(M.groundAt(p));
  spawnGroundDrop(wid, w.ammo, p, '', false);
  return w;
}
