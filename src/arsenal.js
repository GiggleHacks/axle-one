// arsenal.js v1.0 - the special arsenal: the found weapons. They lie about on every world with a faint column of light over them, go into an inventory (I), can be dropped for other players (G), and burst out of the chest after a won invasion.
// Recovered from the live v1.12.4, whose source was never pushed: names and comments are new, the working is the same
import * as THREE from 'three';
import * as M from './main.js'; import { S, cam, canvas, groundAt, small, solid, touch } from './main.js'; import { mp, tx } from './mp.js'; import * as RU from './ruin.js'; import { LIE, buried, prize, holds, grade, spots, hash as named } from './spawns.js'; import * as snd from './audio.js'; import { label } from './cmd.js';
const V = THREE.Vector3, QU = THREE.Quaternion;
let t1 = new V(), t2 = new V(), t3 = new V(), qa = new QU(), VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0', KEY = "axle.arsenal.v1", FOUND = "axle.found.v1", AR = { list: [], by: [], ready: false, inv: [], found: new Set(), near: null, drops: [], mpDrops: new Map(), open: false }, sprites = new Map(), grp, hud, world, prompt, drawer, beamG, moteG, onBody = "", asked = new Set();
// how good a found weapon is: its word and its colour, the same in the light over it, in the prompt and in the arsenal
const TIERS = [['Plain', '#a9bccb', .3], ['Good', '#6fe39a', .45], ['Rare', '#4fb8ff', .7], ['Legendary', '#ffb52e', 1]], tier = w => TIERS[w?.tier | 0];
// one of a grade, always the same for the same r. None of that grade: the nearest below
const ofTier = (t, r) => { for (; t >= 0; t--) { const L = AR.list.filter(w => (w.tier | 0) === t); if (L.length) return L[Math.floor(r * L.length)]; } return AR.list[0]; };
const getWeapon = idx => AR.by[idx] || null;
function hash(n) {
  let t = 2166136261;
  for (let e = 0; e < n.length; e++) t ^= n.charCodeAt(e), t = Math.imul(t, 16777619) >>> 0;
  return t >>> 0;
}
function rng(n) {
  let t = n | 0;
  return () => {
    t = t + 1831565813 | 0;
    let e = Math.imul(t ^ t >>> 15, 1 | t);
    return e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e, ((e ^ e >>> 14) >>> 0) / 4294967296;
  };
}
function load() {
  try {
    let n = JSON.parse(localStorage.getItem(KEY) || "[]");
    Array.isArray(n) && (AR.inv = n.filter((t) => t && Number.isInteger(t.idx) && t.idx >= 0 && t.idx < 1000 && t.idx !== 2 && t.ammo >= 0));
  } catch {
    AR.inv = [];
  }
  try {
    let n = JSON.parse(localStorage.getItem(FOUND) || "[]");
    Array.isArray(n) && (AR.found = new Set(n.slice(-2e3)));
  } catch {
    AR.found = new Set();
  }
}
function saveInv() {
  try {
    localStorage.setItem(KEY, JSON.stringify(AR.inv));
  } catch {
  }
  try {
    localStorage.setItem(FOUND, JSON.stringify([...AR.found].slice(-2e3)));
  } catch {
  }
}
function getSprite(n) {
  let t = sprites.get(n);
  if (t) return t;
  let e = AR.by[n];
  if (!e) return null;
  let i = { img: null, lifted: null, tex: null, ready: false };
  sprites.set(n, i);
  let s = new Image();
  return s.crossOrigin = "anonymous", s.onload = () => {
    i.img = s;
    let o = document.createElement("canvas");
    o.width = s.width, o.height = s.height;
    let r = o.getContext("2d", { willReadFrequently: true });
    r.drawImage(s, 0, 0);
    let a = r.getImageData(0, 0, o.width, o.height), l = a.data, h = Uint8ClampedArray.from({ length: 256 }, (g, m) => 255 * Math.pow(m / 255, 0.72) * 1.08);
    for (let g = 0; g < l.length; g += 4) l[g] = h[l[g]], l[g + 1] = h[l[g + 1]], l[g + 2] = h[l[g + 2]];
    r.putImageData(a, 0, 0), i.lifted = o;
    let [u, A, f] = e.box, d = document.createElement("canvas");
    d.width = u, d.height = A, d.getContext("2d").drawImage(o, e.r % f * u, Math.floor(e.r / f) * A, u, A, 0, 0, u, A);
    let p = new THREE.CanvasTexture(d);
    p.colorSpace = THREE.SRGBColorSpace, p.magFilter = THREE.NearestFilter, p.minFilter = THREE.LinearFilter, i.tex = p, i.ready = true, i.wait?.forEach((q) => q()), i.wait = null;
    for (let g of AR.drops) g.wid === n && g.mesh?.iconMat && (g.mesh.iconMat.map = p, g.mesh.iconMat.needsUpdate = true, g.mesh.icon && (g.mesh.icon.visible = true));
  }, s.src = e.spr + "?v=" + VER, i;
}
function visModel(n) {
  return n ? n.kind === "melee" ? 5 : n.kind === "bfg" || n.kind === "vortex" || n.kind === "nova" ? 4 : n.kind === "rail" ? 1 : n.kind === "rocket" || n.kind === "homing" || n.kind === "grenade" ? 2 : n.kind === "hitscan" ? 0 : 3 : 0;
}
async function init(n, t) {
  hud = n, world = t, load(), grp = new THREE.Group(), world.scene.add(grp), world.hide.push(grp), beamG = new THREE.CylinderGeometry(0.015, 0.085, 8.5, 12, 1, true), beamG.translate(0, 4.25, 0), moteG = new THREE.OctahedronGeometry(0.055, 0), page();
  try {
    let e = await fetch("arsenal/weapons.json?v=" + VER);
    if (e.ok) {
      AR.list = (await e.json()).filter(w => w && w.id !== "bloom-flamethrower" && !/uac\s*flamethrower/i.test(w.name || ""));
      for (const w of AR.list) AR.by[w.idx] = w;          // numbers stay as they were when weapons are taken out of the game, so look one up in here
      const n = AR.inv.length; AR.inv = AR.inv.filter((w) => AR.by[w.idx]); if (n !== AR.inv.length) saveInv();          // saved guns that are no longer in the game
      AR.ready = true;
    }
  } catch (e) {
    console.error("arsenal load", e);
  }
}
function page() {
  let n = document.createElement("style");
  n.textContent = `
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
#arsenal header input{background:#0b1a2b;border:1px solid #16344d;border-radius:4px;padding:5px 9px;color:#eaf5fc;font:inherit;flex:0 1 170px;min-width:90px}
#arsenal header button{font:inherit;background:none;border:1px solid #28597f;border-radius:4px;padding:5px 11px;color:#cfe4f1;cursor:pointer}
#arsenal header button:hover{border-color:#34d6f4;color:#fff}
#arsenal .grid{overflow-y:auto;padding:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
#arsenal .it{background:#0b1a2b;border:1px solid #16344d;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:5px}
#arsenal .it.eq{border-color:#56f09a;box-shadow:inset 0 0 0 1px rgba(86,240,154,.22)}
#arsenal .it .pic{height:74px;display:flex;align-items:flex-end;justify-content:center;background:radial-gradient(ellipse at 50% 100%,rgba(120,170,210,.2),transparent 70%);border-radius:4px;overflow:hidden}
#arsenal .it .pic canvas{height:74px;max-width:100%;object-fit:contain;image-rendering:pixelated}
#arsenal .it .top{position:static;padding:0;display:flex;justify-content:space-between;gap:6px;align-items:baseline}
#arsenal .it .nm{padding:0;margin:0;font-weight:700;color:#eef7fc;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#arsenal .it .am{color:#ffce54;font-weight:700;font-size:12px;flex-shrink:0}
#arsenal .it .tr{font-size:10.5px;color:#34d6f4}
#arsenal .it .md{font-size:10.5px;color:#6c8ea5}
#arsenal .it .bt{display:flex;gap:6px;margin-top:4px}
#arsenal .it .bt button{flex:1;text-align:center;justify-content:center;font:700 11.5px "JetBrains Mono",monospace;border:1px solid #28597f;border-radius:4px;padding:5px 0;background:none;color:#cfe4f1;cursor:pointer}
#arsenal .it .bt button.eqb{background:#34d6f4;border-color:#34d6f4;color:#041c26}
#arsenal .it .bt button.drb:hover{border-color:#ff7a59;color:#ff7a59}
#arsenal .empty{grid-column:1/-1;text-align:center;color:#7fa3ba;padding:36px 12px;line-height:1.7}
#ars-btn{display:none;position:fixed;left:calc(var(--pad,18px) + 142px);bottom:24px;z-index:6;font:700 11px "JetBrains Mono",monospace;background:rgba(8,19,31,.82);color:#34d6f4;border:1px solid rgba(52,214,244,.45);border-radius:5px;padding:5px 10px;cursor:pointer}
.armed #ars-btn{display:block}
#ars-btn:hover{border-color:#7fe7fa;color:#fff}
body.touch #wprompt{bottom:205px}
body.touch #ars-btn{left:10px;top:calc(132px + env(safe-area-inset-top));bottom:auto}`, document.head.append(n), prompt = document.createElement("div"), prompt.id = "wprompt", prompt.innerHTML = '<div class="wt">You found a special weapon! Pick it up.</div><div class="wn"></div><div class="wm"></div><button id="wp-btn"></button>', document.body.append(prompt), prompt.querySelector("#wp-btn").onclick = () => pickupNear();
  let t = document.createElement("button");
  t.id = "ars-btn", t.textContent = "ARSENAL (0) [I]", t.onclick = () => toggleDrawer(), document.body.append(t), drawer = document.createElement("div"), drawer.id = "arsenal", drawer.innerHTML = '<div class="box"><header><b id="ar-t">SPECIAL ARSENAL</b><input id="ar-q" placeholder="Search weapons..."><button id="ar-drop">Drop Equipped [G]</button><button id="ar-x">Close [Esc]</button></header><div class="grid" id="ar-g"></div></div>', document.body.append(drawer), drawer.querySelector("#ar-x").onclick = () => toggleDrawer(false), drawer.querySelector("#ar-drop").onclick = () => {
    dropCurrent(), renderDrawer();
  }, drawer.querySelector("#ar-q").oninput = () => renderDrawer(), drawer.querySelector("#ar-q").addEventListener("keydown", (e) => {
    e.stopPropagation(); if (e.key === "Escape") e.preventDefault(), toggleDrawer(false);          // the search box has the keys while it is open, so the game never hears this one
  }), drawer.addEventListener("click", (e) => {
    e.target === drawer && toggleDrawer(false);
  });
}
function toggleDrawer(n) {
  let t = n === void 0 ? !AR.open : !!n;
  if (AR.open = t, drawer.classList.toggle("on", t), t) document.exitPointerLock?.(), renderDrawer(), drawer.querySelector("#ar-q").value = "", setTimeout(() => drawer.querySelector("#ar-q").focus(), 20);
  else if (drawer.querySelector("#ar-q").blur(), !touch && S.mode === "WALK" && !S.quit) try {
    canvas.requestPointerLock?.()?.catch?.(() => {
    });
  } catch {
  }
}
function renderDrawer() {
  let n = drawer.querySelector("#ar-g"), t = (drawer.querySelector("#ar-q").value || "").trim().toLowerCase(), e = M.gun?.sp ?? -1;
  if (drawer.querySelector("#ar-t").textContent = `SPECIAL ARSENAL \u2014 ${AR.inv.length} COLLECTED (OF ${AR.list.length})`, drawer.querySelector("#ar-drop").disabled = e < 0, !AR.inv.length) {
    n.innerHTML = '<div class="empty">No special weapons discovered yet.<br>They lie out in the open, in buildings and deep in the rock. The light over one is grey, green, blue or gold: gold is the best.<br>Press <b>F</b> near a weapon to pick it up, and <b>G</b> to drop it for another player.</div>';
    return;
  }
  let i = AR.inv.map((s, o) => ({ slot: s, i: o, w: AR.by[s.idx] })).sort((a, b) => (b.w?.tier | 0) - (a.w?.tier | 0)).filter((s) => s.w && (!t || (s.w.name + " " + s.w.traits + " " + s.w.mod).toLowerCase().includes(t)));
  if (!i.length) {
    n.innerHTML = `<div class="empty">No collected weapons match "${t}".</div>`;
    return;
  }
  n.innerHTML = "";
  for (let { slot: s, i: o, w: r } of i) {
    let a = document.createElement("div");
    a.className = "it" + (o === e ? " eq" : ""), a.innerHTML = `<div class="pic"></div><div class="top"><span class="nm">${r.name}</span><span class="am">${s.ammo}/${s.max}</span></div><div class="tr" style="color:${tier(r)[1]}">${tier(r)[0]}. ${r.traits}</div><div class="md">damage ${r.dmg}${r.cnt > 1 ? "\xD7" + r.cnt : ""}, ${Math.round(35 / r.rate * 10) / 10} shots a second \xB7 art: ${r.mod}</div><div class="bt"><button class="eqb">${o === e ? "Equipped" : "Equip"}</button><button class="drb">Drop</button></div>`, a.querySelector(".eqb").onclick = () => {
      S.gun = true, M.gun.pickSpecial(o), toggleDrawer(false);
    }, a.querySelector(".drb").onclick = () => {
      dropInvIndex(o), renderDrawer();
    }, n.append(a);
    const sp = getSprite(r.idx), put = () => { const k = sp?.tex?.image; if (!k || !a.isConnected) return; const c = document.createElement("canvas"); c.width = k.width; c.height = k.height; c.getContext("2d").drawImage(k, 0, 0); a.querySelector(".pic").append(c); };
    sp && (sp.ready ? put() : (sp.wait ||= []).push(put));
  }
}
function button() {
  let n = document.getElementById("ars-btn");
  if (!n) return;
  let t = touch ? `ARSENAL (${AR.inv.length})` : `ARSENAL (${AR.inv.length}) [I]`;
  n.textContent !== t && (n.textContent = t);
}
var VERT = `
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
}`, FRAG = `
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
function marker(n, w, low = false) {
  let e = new THREE.Group(), i = new THREE.Color(tier(w)[1]), s = new THREE.ShaderMaterial({ uniforms: { uCol: { value: i }, uAlpha: { value: 0.24 }, uTime: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), o = new THREE.Mesh(beamG, s);
  e.add(o); const tall = low ? .22 : tier(w)[2];          // the light over it: the better it is the higher. Down a hole only as high as the hole
  let r = getSprite(n), a = new THREE.MeshBasicMaterial({ map: r?.tex || null, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, depthWrite: false, color: 16777215 }), l = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.49), a);
  l.position.y = 0.6, l.visible = !!(r && r.tex), e.add(l);
  let h = new THREE.MeshBasicMaterial({ color: i, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending, depthWrite: false }), u = new THREE.Mesh(moteG, h), A = new THREE.Mesh(moteG, h);
  e.add(u, A);
  let f = new THREE.RingGeometry(0.34, 0.43, 24);
  f.rotateX(-Math.PI / 2);
  let d = new THREE.MeshBasicMaterial({ color: i, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), p = new THREE.Mesh(f, d);
  return p.position.y = 0.06, e.add(p), grp.add(e), { root: e, beam: o, bMat: s, icon: l, iconMat: a, tall, m1: u, m2: A, ring: p, rMat: d };
}
function clearDrops() {
  for (let n of AR.drops) n.mesh?.root.removeFromParent();
  AR.drops.length = 0, AR.near = null;
}
function scatter() {
  let n = S.F.b;
  if (!AR.ready || !AR.list.length || !n || !S.F.rot || small(n) || !solid(n) || n.type === "star") return;
  let t = S.mode === "WALK" ? S.man.pos : S.pos, e = n.R || 1737, i = LIE.km, s = i / e, o = t1.copy(t).normalize(), r = Math.asin(Math.max(-1, Math.min(1, o.y))), a = Math.atan2(-o.z, o.x), l = Math.floor(r / s), h = Math.floor(a / s), u = new Set();
  for (let A = -1; A <= 1; A++) for (let f = -1; f <= 1; f++) {
    let d = l + A, p = h + f, g = `${n.key}:b:${d}:${p}`;
    if (AR.found.has(g)) continue;
    let m = hash("wpn:" + g);
    if (m % 100 >= LIE.chance || (u.add(g), AR.drops.some((_) => _.spotKey === g))) continue;
    let y = rng(m), w = (d + 0.15 + y() * 0.7) * s, v = (p + 0.15 + y() * 0.7) * s, S = Math.cos(w), T = new V(S * Math.cos(v), Math.sin(w), -S * Math.sin(v)).multiplyScalar(e);
    T.setLength(groundAt(T));
    let b = ofTier(grade(y(), 0), y()), x = b.idx, E = marker(x, b);
    AR.drops.push({ id: g, spotKey: g, wid: x, ammo: b.ammo, p: T, mesh: E, world: true, ph: y() * 6.28 });
  }
  below(n, t, u), indoors(n, t, u);
  for (let A = AR.drops.length - 1; A >= 0; A--) {
    let f = AR.drops[A];
    f.world && !u.has(f.spotKey) && (f.kind || f.p.distanceTo(t) > i * 2.2) && (f.mesh?.root.removeFromParent(), AR.drops.splice(A, 1));
  }
}
// lays one down at p (km). key: its name, so that what has been picked up stays picked up. good: how likely it is a rare one
function lay(n, key, p, kind, good = 0, least = 0) {
  if (AR.drops.some((d) => d.spotKey === key)) return;
  const y = rng(named(key)), b = ofTier(grade(y(), good, least), y());
  AR.drops.push({ id: key, spotKey: key, kind, wid: b.idx, ammo: b.ammo, p: p.clone(), mesh: marker(b.idx, b, kind === 'ug'), world: true, ph: y() * 6.28 });
}
// down the holes, on any world: every hole may have one on its floor, and the deeper it was dug the likelier, and the better
function below(n, me, keep) {
  const P = world.planets.get(n), F = P?.dig;
  if (!F?.list.length) return;
  const near = F.list.filter((c) => !c.core && (c.x - me.x) ** 2 + (c.y - me.y) ** 2 + (c.z - me.z) ** 2 < 0.09), taken = [];
  for (const c of near) {
    const mid = t3.set(c.x, c.y, c.z), deep = (P.terrain(mid) - mid.length()) * 1000, key = `${n.key}:ug:${c.x.toFixed(6)}:${c.y.toFixed(6)}:${c.z.toFixed(6)}`;
    if (c.r < 15e-4 || !buried(deep) || !holds(key, deep) || taken.some((q) => (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2 < (LIE.apart / 1000) ** 2)) continue;
    taken.push(c);
    if (AR.found.has(key)) continue;
    keep.add(key);
    if (AR.drops.some((d) => d.spotKey === key)) continue;
    const up = t1.copy(mid).normalize();
    let k = 0;
    while (k < 60 && !F.rock(c.x - up.x * k * 5e-4, c.y - up.y * k * 5e-4, c.z - up.z * k * 5e-4)) k++;          // straight down to its floor, half a metre at a time
    k < 60 && lay(n, key, t2.copy(mid).addScaledVector(up, -Math.max(0, k - 1) * 5e-4), "ug", prize(deep), 1);          // you dug for it: never a plain one
  }
}
// inside the buildings of a town: some of those opened round a walker have one on a floor
function indoors(n, me, keep) {
  if (n.key !== "earth") return;
  for (const r of RU.list()) {
    const b = r.b, name = `${r.t.key}:${r.i}`, key = `${n.key}:in:${name}`;
    if (!b.fit || b.down || AR.found.has(key) || named(key) % 100 >= LIE.indoors) continue;
    const old = AR.drops.find((d) => d.spotKey === key);
    if (old) { keep.add(key); continue; }
    const S0 = spots(name, b.box);
    place: for (let up = S0.up; up >= 0; up--) for (const [x, y] of S0.at) {
      if (b.edge(x, y) < 1.2) continue;
      const z = b.floor(x, y, 2 + up * 3.4);          // 0 is the ground floor
      if (z === null || b.solid(x, y, z + 0.5) || b.solid(x, y, z + 1.2) || z < -0.6 || up && z < up * 2) continue;
      keep.add(key), lay(n, key, t3.copy(r.C).addScaledVector(r.e, x / 1000).addScaledVector(r.n, y / 1000).addScaledVector(r.u, (z + 0.05) / 1000), "in", 0.3);
      break place;
    }
  }
}
function addWeaponToInv(n, t, e = false) {
  let i = AR.by[n];
  if (!i) return -1;
  let s = t ?? i.ammo, o = AR.inv.findIndex((a) => a.idx === n), r;
  return o >= 0 ? (AR.inv[o].ammo = Math.max(AR.inv[o].ammo, Math.min(i.ammo * 3, AR.inv[o].ammo + s)), AR.inv[o].max = Math.max(AR.inv[o].max, AR.inv[o].ammo), r = o) : (AR.inv.push({ idx: n, ammo: s, max: Math.max(i.ammo, s) }), r = AR.inv.length - 1), saveInv(), button(), snd.warmUrl(i.snd), getSprite(n), e || (snd.play("ev_pickup", 0.85), hud.toast(i.name, `${tier(i)[0]}. ${i.traits}. ${s} rounds`)), r;
}
function pickupNear() {
  let n = AR.near;
  if (!n || !AR.by[n.wid]) return false;
  n.mpId && mp.on && (tx({ t: "wtake", id: n.mpId }), AR.mpDrops.delete(n.mpId)), n.spotKey && AR.found.add(n.spotKey), n.mesh?.root.removeFromParent();
  let e = AR.drops.indexOf(n);
  e >= 0 && AR.drops.splice(e, 1), AR.near = null, prompt.style.display = "none";
  let i = addWeaponToInv(n.wid, n.ammo, false);
  return i >= 0 && M.gun && (S.mode === "WALK" || S.stand) && (S.gun = true, M.gun.pickSpecial(i)), true;
}
function dropInvIndex(n) {
  if (n < 0 || n >= AR.inv.length) return false;
  if (S.mode !== "WALK" || S.hop) return hud.toast("Drop weapon", "Step onto a planet surface to drop weapons."), false;
  let t = AR.inv[n], e = AR.by[t.idx];
  if (!e) return false;
  AR.inv.splice(n, 1), saveInv(), button(), M.gun && (M.gun.sp === n ? (M.gun.sp = -1, M.gun.pick(0)) : M.gun.sp > n && M.gun.sp--);
  let i = S.man, s = i.pos.clone().addScaledVector(i.h, 22e-4);
  return s.setLength(groundAt(s)), spawnGroundDrop(t.idx, t.ammo, s, mp.me?.name || "You", true), snd.play("ev_drop", 0.75), hud.toast(`Dropped ${e.name}`, `${t.ammo} rounds remaining \u2014 anyone can pick it up.`), true;
}
function dropCurrent() {
  return !M.gun || M.gun.sp < 0 ? (hud.toast("Default weapon", "Default loadout weapons cannot be dropped. Equip a discovered weapon first."), false) : dropInvIndex(M.gun.sp);
}
function spawnGroundDrop(n, t, e, i = "", s = false, o = null) {
  let r = AR.by[n];
  if (!r) return null;
  if (s && mp.on && S.F.rot && S.F.b) return tx({ t: "wdrop", b: S.F.b.key, p: e.toArray().map((h) => +h.toFixed(6)), wid: n, ammo: t }), null;
  let a = marker(n, r), l = { id: o || "local-" + Math.random().toString(36).slice(2), mpId: o, wid: n, ammo: t ?? r.ammo, p: e.clone(), mesh: a, by: i, world: false, ph: Math.random() * 6.28 };
  return AR.drops.push(l), l;
}
// pool: draw from these only, numbers in the list
function spawnRewardFountain(n, t = 4, pool = null) {
  if (!AR.ready || !AR.list.length) return;
  let e = n.clone().normalize(), i = new V(0, 1, 0).cross(e);
  i.lengthSq() < 1e-4 && i.set(1, 0, 0), i.normalize();
  let s = new V().crossVectors(e, i), o = AR.list.filter((r) => r.tier >= 2);
  for (let r = 0; r < t; r++) {
    let a = r / t * Math.PI * 2 + Math.random() * 0.3, l = 2.6 + Math.random() * 3.8, h = n.clone().addScaledVector(i, Math.cos(a) * l / 1e3).addScaledVector(s, Math.sin(a) * l / 1e3);
    h.setLength(groundAt(h));
    let u = pool?.length ? pool.map((x) => AR.by[x]).filter(Boolean) : r < Math.ceil(t * 0.5) && o.length ? o : AR.list.filter((w) => w.tier < 2), A = u[Math.floor(Math.random() * u.length)];
    spawnGroundDrop(A.idx, A.ammo, h, "Wave Chest", mp.on);
  }
}
function got(n) {
  if (n.t === "wdrop") {
    let t = { id: n.id, b: n.b, p: new V(...n.p), wid: n.wid, ammo: n.ammo, by: n.by || "" };
    AR.mpDrops.set(n.id, t), S.F.rot && S.F.b?.key === n.b && !AR.drops.some((e) => e.mpId === n.id) && spawnGroundDrop(t.wid, t.ammo, t.p, t.by, false, t.id);
  } else if (n.t === "wdrops") for (let t of n.L || []) {
    let e = { id: t.id, b: n.b, p: new V(...t.p), wid: t.wid, ammo: t.ammo, by: t.by || "" };
    AR.mpDrops.set(t.id, e), S.F.rot && S.F.b?.key === n.b && !AR.drops.some((i) => i.mpId === t.id) && spawnGroundDrop(e.wid, e.ammo, e.p, e.by, false, e.id);
  }
  else if (n.t === "wtook") {
    AR.mpDrops.delete(n.id);
    let t = AR.drops.findIndex((e) => e.mpId === n.id);
    t >= 0 && (AR.drops[t].mesh?.root.removeFromParent(), AR.drops.splice(t, 1));
  }
}
function fresh() {
  asked.clear(), AR.mpDrops.clear();
}
var wait = 0;
function update(n) {
  if (!grp || !AR.ready) return;
  button();
  let t = S.F.b, e = !!(t && S.F.rot && !small(t) && solid(t) && t.type !== "star" && S.navAlt < 2);
  if (grp.visible = e, !e) {
    AR.near && (AR.near = null, prompt.style.display = "none");
    return;
  }
  if (onBody !== t.key) {
    clearDrops(), onBody = t.key;
    for (let l of AR.mpDrops.values()) l.b === t.key && spawnGroundDrop(l.wid, l.ammo, l.p, l.by, false, l.id);
    mp.on && !asked.has(t.key) && (asked.add(t.key), tx({ t: "wdrops", b: t.key })), wait = 0;
  }
  (wait -= n) <= 0 && (wait = 1.6, scatter());
  let i = t.q, s = S.mode === "WALK" ? S.man.pos : S.pos, o = cam.quaternion, r = null, a = 4.6;
  for (let l of AR.drops) {
    let h = l.p.distanceTo(s) * 1e3, u = h < 320;
    if (l.mesh.root.visible = u, !u) continue;
    let A = groundAt(l.p);
    !l.fix && Math.abs(l.p.length() - A) > 5e-4 && l.p.setLength(A), M.gun.toCam(l.p, l.mesh.root.position);
    let f = t1.copy(l.p).normalize();
    qa.setFromUnitVectors(t2.set(0, 1, 0), f).premultiply(i), l.mesh.root.quaternion.copy(qa);
    let d = 0.5 + 0.5 * Math.sin(S.time * 2.1 + l.ph), p = h > 220 ? Math.max(0, 1 - (h - 220) / 100) : 1, g = Math.min(1, 0.32 + h / 22);
    l.mesh.bMat.uniforms.uAlpha.value = (0.07 + d * 0.08) * p * g, l.mesh.bMat.uniforms.uTime.value = S.time + l.ph, l.mesh.beam.scale.set(0.9 + d * 0.15, (0.92 + d * 0.12) * l.mesh.tall, 0.9 + d * 0.15), l.mesh.rMat.opacity = (0.15 + d * 0.16) * p, l.mesh.ring.scale.setScalar(0.92 + d * 0.14), l.mesh.icon.position.y = 0.6 + Math.sin(S.time * 2.4 + l.ph) * 0.07, l.mesh.iconMat.opacity = Math.min(1, Math.max(0, (h - 0.7) / 0.9)),          // walking through it: not a gun across the whole screen
     l.mesh.icon.quaternion.copy(qa).invert().multiply(o);
    let m = S.time * 1.4 + l.ph;
    l.mesh.m1.position.set(Math.cos(m) * 0.38, 0.62 + Math.sin(m * 1.5) * 0.2, Math.sin(m) * 0.38), l.mesh.m2.position.set(Math.cos(m + 3.14) * 0.34, 0.8 + Math.cos(m * 1.3) * 0.16, Math.sin(m + 3.14) * 0.34), S.mode === "WALK" && !S.hop && !S.dead && h < a && (a = h, r = l);
  }
  if (AR.near = r, r && !AR.open && S.ui) {
    let l = AR.by[r.wid];
    if (!l) return;
    (prompt.style.display !== "flex" || prompt._id !== r.id) && (prompt._id = r.id, prompt.querySelector(".wt").textContent = (prompt.querySelector(".wt").style.color = tier(l)[1], r.by ? `${tier(l)[0]} weapon, dropped by ${r.by}` : `${tier(l)[0]} weapon`), prompt.querySelector(".wn").textContent = l.name, prompt.querySelector(".wm").textContent = `${l.traits} \xB7 ${r.ammo} rounds`, prompt.querySelector("#wp-btn").textContent = touch ? "PICK UP WEAPON" : `[${label("use") || "F"}] PICK UP`, prompt.style.display = "flex");
  } else prompt.style.display !== "none" && (prompt.style.display = "none", prompt._id = null);
}
function debugSpawnWeapon(n = -1) {
  if (!AR.ready || !AR.list.length || S.mode !== "WALK") return null;
  let e = AR.by[n] || AR.list[Math.floor(Math.random() * AR.list.length)], t = e.idx, i = S.man.pos.clone().addScaledVector(S.man.h, 4e-3);
  return i.setLength(groundAt(i)), spawnGroundDrop(t, e.ammo, i, "", false), e;
}

export { AR, addWeaponToInv, debugSpawnWeapon, dropCurrent, dropInvIndex, fresh, getSprite, getWeapon, got, init, pickupNear, renderDrawer, saveInv, spawnGroundDrop, spawnRewardFountain, toggleDrawer, update, visModel };
