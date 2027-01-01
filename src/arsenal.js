// arsenal.js v2.0 - the digging relics: found in glowing boxes deep underground, in the vault of a core and in the chest after a won fight. They are kept in an inventory (I) and can be dropped for a friend (G).
// Which there are: public/arsenal/weapons.json. How they look: armory/relics.js. What they do: specials.js. Where a box turns up while you dig: flow.js
import * as THREE from 'three';
import * as M from './main.js'; import { S, cam, canvas, groundAt, small, solid, touch } from './main.js'; import { mp, tx } from './mp.js'; import { build } from './armory/index.js'; import * as snd from './audio.js'; import { label } from './cmd.js'; import * as DG from './dig.js';
const V = THREE.Vector3, QU = THREE.Quaternion;
let t1 = new V(), t2 = new V(), t3 = new V(), qa = new QU(), VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0', KEY = "axle.arsenal.v3", FOUND = "axle.found.v3", AR = { list: [], by: [], ready: false, inv: [], found: new Set(), near: null, drops: [], mpDrops: new Map(), open: false }, grp, hud, world, prompt, drawer, beamG, boxG, edgeG, onBody = "", asked = new Set();
const getWeapon = idx => AR.by[idx] || null, RIPPER = 13;
// how good a relic is: its word and its colour, the same in the light round it, in the prompt and in the arsenal
const TIERS = [['Relic', '#a9bccb'], ['Relic', '#6fe39a'], ['Rare relic', '#4fb8ff'], ['Legendary relic', '#ffb52e'], ['One of a kind', '#c77bff']], tier = w => TIERS[w?.tier | 0];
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
    Array.isArray(n) && (AR.inv = n.filter((t) => t && Number.isInteger(t.idx) && t.idx >= 0 && t.idx < 1000 && t.ammo > 0));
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
const visModel = w => w?.vis ?? 0;          // which gun of armory/ it is
async function init(n, t) {
  hud = n, world = t, load(), grp = new THREE.Group(), world.scene.add(grp), world.hide.push(grp), beamG = new THREE.CylinderGeometry(0.03, 0.2, 14, 12, 1, true), beamG.translate(0, 7, 0), boxG = new THREE.BoxGeometry(1, 1, 1), edgeG = new THREE.EdgesGeometry(boxG), page();
  try {
    let e = await fetch("arsenal/weapons.json?v=" + VER);
    if (e.ok) {
      const all = await e.json(); for (const w of all) AR.by[w.idx] = w; AR.list = all.filter(w => w.idx !== RIPPER);          // the Ripper is nobody's lucky find: only a core gives one
      const n = AR.inv.length; AR.inv = AR.inv.filter((w) => AR.by[w.idx]); n !== AR.inv.length && saveInv();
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
#arsenal header input{background:#0b1a2b;border:1px solid #16344d;border-radius:4px;padding:5px 9px;color:#eaf5fc;font:inherit;width:210px}
#arsenal header button{font:inherit;background:none;border:1px solid #28597f;border-radius:4px;padding:5px 11px;color:#cfe4f1;cursor:pointer}
#arsenal header button:hover{border-color:#34d6f4;color:#fff}
#arsenal .grid{overflow-y:auto;padding:14px;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
#arsenal .it{background:#0b1a2b;border:1px solid #16344d;border-radius:6px;padding:10px;display:flex;flex-direction:column;gap:5px}
#arsenal .it.eq{border-color:#56f09a;box-shadow:inset 0 0 0 1px rgba(86,240,154,.22)}
#arsenal .it .top{display:flex;justify-content:space-between;gap:6px;align-items:baseline}
#arsenal .it .th{height:118px;background:radial-gradient(circle at 50% 50%,#14283e,#07111d);border:1px solid #16344d;border-radius:4px;display:flex;align-items:center;justify-content:center;overflow:hidden}
#arsenal .it .th img{max-width:100%;max-height:100%;object-fit:contain}
#arsenal .it .nm{font-weight:700;color:#eef7fc;font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#arsenal .it .am{color:#ffce54;font-weight:700;font-size:11px;flex-shrink:0}
#arsenal .it .tr{font-size:10.5px;color:#34d6f4}
#arsenal .it .md{font-size:10.5px;color:#6c8ea5}
#arsenal .it .bt{display:flex;gap:6px;margin-top:4px}
#arsenal .it .bt button{flex:1;font:700 11.5px "JetBrains Mono",monospace;border:1px solid #28597f;border-radius:4px;padding:5px 0;background:none;color:#cfe4f1;cursor:pointer}
#arsenal .it .bt button.eqb{background:#34d6f4;border-color:#34d6f4;color:#041c26}
#arsenal .it .bt button.drb:hover{border-color:#ff7a59;color:#ff7a59}
#arsenal .empty{grid-column:1/-1;text-align:center;color:#7fa3ba;padding:36px 12px;line-height:1.7}
#ars-btn{display:none;position:fixed;left:calc(var(--pad,18px) + 142px);bottom:24px;z-index:6;font:700 11px "JetBrains Mono",monospace;background:rgba(8,19,31,.82);color:#34d6f4;border:1px solid rgba(52,214,244,.45);border-radius:5px;padding:5px 10px;cursor:pointer}
.armed #ars-btn{display:block}
#ars-btn:hover{border-color:#7fe7fa;color:#fff}
body.touch #wprompt{bottom:205px}
body.touch #ars-btn{left:10px;top:calc(132px + env(safe-area-inset-top));bottom:auto}`, document.head.append(n), prompt = document.createElement("div"), prompt.id = "wprompt", prompt.innerHTML = '<div class="wt">You found a relic! Pick it up.</div><div class="wn"></div><div class="wm"></div><button id="wp-btn"></button>', document.body.append(prompt), prompt.querySelector("#wp-btn").onclick = () => pickupNear();
  let t = document.createElement("button");
  t.id = "ars-btn", t.textContent = "RELICS (0) [I]", t.onclick = () => toggleDrawer(), document.body.append(t), drawer = document.createElement("div"), drawer.id = "arsenal", drawer.innerHTML = '<div class="box"><header><b id="ar-t">DIGGING RELICS</b><input id="ar-q" placeholder="Search relics..."><button id="ar-drop">Drop Equipped [G]</button><button id="ar-x">Close [Esc]</button></header><div class="grid" id="ar-g"></div></div>', document.body.append(drawer), drawer.querySelector("#ar-x").onclick = () => toggleDrawer(false), drawer.querySelector("#ar-drop").onclick = () => {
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
  if (drawer.querySelector("#ar-t").textContent = `DIGGING RELICS \u2014 ${AR.inv.length} IN YOUR BAG`, drawer.querySelector("#ar-drop").disabled = e < 0, !AR.inv.length) {
    n.innerHTML = '<div class="empty">No relics yet.<br>They wait in glowing boxes deep in the rock. Dig: the longer you go without one, the sooner the next.<br>Run into a box to take it. Press <b>G</b> to drop yours for a friend.</div>';
    return;
  }
  let i = AR.inv.map((s, o) => ({ slot: s, i: o, w: AR.by[s.idx] })).filter((s) => s.w && (!t || (s.w.name + " " + s.w.traits).toLowerCase().includes(t)));
  if (!i.length) {
    n.innerHTML = `<div class="empty">No relic matches "${t}".</div>`;
    return;
  }
  n.innerHTML = "";
  for (let { slot: s, i: o, w: r } of i) {
    let a = document.createElement("div");
    a.className = "it" + (o === e ? " eq" : ""), a.innerHTML = `${r.icon ? `<div class="th"><img src="${r.icon}?v=${VER}" alt="" loading="lazy"></div>` : ""}<div class="top"><span class="nm">${r.name}</span><span class="am">${Math.ceil(s.ammo)} ${r.unit}</span></div><div class="tr" style="color:${tier(r)[1]}">${tier(r)[0]}</div><div class="md">${r.traits}</div><div class="bt"><button class="eqb">${o === e ? "Equipped" : "Equip"}</button><button class="drb">Drop</button></div>`, a.querySelector(".eqb").onclick = () => {
      S.gun = true, M.gun.pickSpecial(o), toggleDrawer(false);
    }, a.querySelector(".drb").onclick = () => {
      dropInvIndex(o), renderDrawer();
    }, n.append(a);
  }
}
function button() {
  let n = document.getElementById("ars-btn");
  if (!n) return;
  let t = touch ? `RELICS (${AR.inv.length})` : `RELICS (${AR.inv.length}) [I]`;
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
// a relic lying there: the thing itself, turning in a box of light. low: down a hole, where a beam would only end in the roof
export const spare = () => { const g = new THREE.Group(); for (const w of AR.by) if (w) { const m = marker(w.idx, false); g.add(m.root); } return g; };          // for warm.js: a box with each of them
function marker(n, low) {
  const w = AR.by[n], e = new THREE.Group(), i = new THREE.Color(tier(w)[1]), add = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }, s = new THREE.ShaderMaterial({ uniforms: { uCol: { value: i }, uAlpha: { value: .3 }, uTime: { value: 0 } }, vertexShader: VERT, fragmentShader: FRAG, ...add, side: THREE.DoubleSide }), o = new THREE.Mesh(beamG, s); o.visible = !low; e.add(o);
  const box = new THREE.Group(); box.position.y = 1; const skin = new THREE.MeshBasicMaterial({ color: i, opacity: .1, ...add, side: THREE.DoubleSide }), rim = new THREE.LineBasicMaterial({ color: i.clone().multiplyScalar(2.4), opacity: .95, ...add }); box.add(new THREE.Mesh(boxG, skin), new THREE.LineSegments(edgeG, rim)); const in2 = new THREE.LineSegments(edgeG, rim); in2.scale.setScalar(.92); box.add(in2); e.add(box);
  const g = build(w.vis), b = new THREE.Box3().setFromObject(g), c = b.getCenter(new V()), z = 1.05 / Math.max(.4, b.getSize(new V()).length()), pivot = new THREE.Group(); g.position.copy(c).multiplyScalar(-1); pivot.add(g); pivot.scale.setScalar(z * (low ? 1.55 : 1)); pivot.position.y = 1; e.add(pivot);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: i, opacity: .55, ...add })); glow.position.y = 1; glow.scale.setScalar(4.6); e.add(glow); grp.add(e); return { root: e, bMat: s, beam: o, box, pivot, glow, rim };
}
let haloT = null; function halo() { if (haloT) return haloT; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), G = g.createRadialGradient(32, 32, 0, 32, 32, 32); G.addColorStop(0, 'rgba(255,255,255,.9)'); G.addColorStop(.3, 'rgba(255,255,255,.3)'); G.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = G; g.fillRect(0, 0, 64, 64); return haloT = new THREE.CanvasTexture(c); }
function clearDrops() {
  for (let n of AR.drops) n.mesh?.root.removeFromParent();
  AR.drops.length = 0, AR.near = null;
}
function addWeaponToInv(n, t, e = false) {
  let i = AR.by[n];
  if (!i) return -1;
  let s = t ?? i.ammo, o = AR.inv.findIndex((a) => a.idx === n), r;
  return o >= 0 ? (AR.inv[o].ammo = Math.min(i.ammo * (n === RIPPER ? 1 : 3), AR.inv[o].ammo + s), AR.inv[o].max = Math.max(AR.inv[o].max, AR.inv[o].ammo), r = o) : (AR.inv.push({ idx: n, ammo: s = n === RIPPER ? Math.min(i.ammo, s) : s, max: Math.max(i.ammo, s) }), r = AR.inv.length - 1), saveInv(), button(), e || (snd.play(n === RIPPER ? "rip_get" : "rel_open", 0.95), S.shake = Math.max(S.shake, n === RIPPER ? 3 : 1.2), AR.onGet?.(i), hud.toast(i.name, `${i.traits} ${Math.ceil(s)} ${i.unit}. [G] drops it for a friend.`)), r;
}
const SAW = 5;          // the drill (gun.js). Picking what you hold already would swap the drill for the next one on the list, the best for the worst
function pickupNear() {
  let n = AR.near;
  if (!n || !AR.by[n.wid]) return false;
  n.mpId && mp.on && (tx({ t: "wtake", id: n.mpId }), AR.mpDrops.delete(n.mpId)), n.spotKey && AR.found.add(n.spotKey), n.mesh?.root.removeFromParent();
  let e = AR.drops.indexOf(n);
  e >= 0 && AR.drops.splice(e, 1), AR.near = null, prompt.style.display = "none";
  let i = addWeaponToInv(n.wid, n.ammo, false);
  const hands = M.gun && M.gun.sp < 0 && M.gun.want === SAW && S.under > 1;          // you are digging: it goes in the bag. Put in your hands, it went off at once, because you were still holding the trigger for the drill
  hands && M.mpx.bagged?.(AR.by[n.wid]); return i >= 0 && !hands && M.gun && (S.mode === "WALK" || S.stand) && (S.gun = true, M.gun.pickSpecial(i)), true;
}
function dropInvIndex(n) {
  if (n < 0 || n >= AR.inv.length) return false;
  if (S.mode !== "WALK" || S.hop) return hud.toast("Drop relic", "Get out and stand on the ground first."), false;
  let t = AR.inv[n], e = AR.by[t.idx];
  if (!e) return false;
  AR.inv.splice(n, 1), saveInv(), button(), M.gun && (M.gun.sp === n ? (M.gun.endSpecial(), M.gun.sp = -1, M.gun.want === SAW || M.gun.pick(SAW)) : M.gun.sp > n && M.gun.sp--);
  let i = S.man, s = i.pos.clone().addScaledVector(i.h, 22e-4);
  const u = s.clone().normalize(), g = groundAt(s), high = i.pos.length(); if (Math.abs(g - high) < .002) s.setLength(g); else if (S.under < 1 || DG.rock(s.clone().addScaledVector(u, .0006))) s.copy(i.pos);          // on a brink or down a hole it lies at your feet, not up on the grass or down in the pit
  return spawnGroundDrop(t.idx, t.ammo, s, mp.me?.name || "You", true), snd.play("ev_drop", 0.75), hud.toast(`Dropped ${e.name}`, `${Math.ceil(t.ammo)} ${e.unit} left. Anyone can pick it up.`), true;
}
function discardEmpty(n) {
  if (n < 0 || n >= AR.inv.length) return false;
  let t = AR.inv[n], e = AR.by[t.idx];
  AR.inv.splice(n, 1), saveInv(), button(), AR.open && renderDrawer();
  M.gun && (M.gun.sp === n ? (M.gun.sp = -1, M.gun.want === SAW || M.gun.pick(SAW)) : M.gun.sp > n && M.gun.sp--);
  return snd.play("ev_drop", 0.7), e && hud.toast(`${e.name} empty`, "That was all of it. There are more down there."), true;
}
function dropCurrent() {
  return !M.gun || M.gun.sp < 0 ? (hud.toast("Nothing to drop", "Only relics can be dropped. Take one in your hands first."), false) : dropInvIndex(M.gun.sp);
}
// lays one down at e (km, planet axes). s: tell the others. big: a box deep in the rock that you only have to run into, big times as large as life
function spawnGroundDrop(n, t, e, i = "", s = false, o = null, big = 0) {
  let r = AR.by[n];
  if (!r) return null;
  if (s && mp.on && S.F.rot && S.F.b) return tx({ t: "wdrop", b: S.F.b.key, p: e.toArray().map((h) => +h.toFixed(6)), wid: n, ammo: Math.ceil(t), ...(big ? { big: +big.toFixed(1) } : {}) }), null;
  let a = marker(n, big > 0 || S.under > 3), l = { id: o || "local-" + Math.random().toString(36).slice(2), mpId: o, wid: n, ammo: t ?? r.ammo, p: e.clone(), mesh: a, by: big ? "" : i, big, fix: big > 0 || groundAt(e) - e.length() > .001, world: false, ph: Math.random() * 6.28 };
  return AR.drops.push(l), l;
}
function spawnRewardFountain(n, t = 10, keepY = false) {
  if (!AR.ready || !AR.list.length) return;
  let e = n.clone().normalize(), i = new V(0, 1, 0).cross(e);
  i.lengthSq() < 1e-4 && i.set(1, 0, 0), i.normalize();
  let s = new V().crossVectors(e, i), o = AR.list.filter((r) => r.op || r.cr >= 2);
  for (let r = 0; r < t; r++) {
    let a = r / t * Math.PI * 2 + Math.random() * 0.3, l = 2.6 + Math.random() * 3.8, h = n.clone().addScaledVector(i, Math.cos(a) * l / 1e3).addScaledVector(s, Math.sin(a) * l / 1e3);
    if (!keepY) h.setLength(groundAt(h));
    let u = r < Math.ceil(t * 0.65) && o.length ? o : AR.list, A = u[Math.floor(Math.random() * u.length)];
    spawnGroundDrop(A.idx, A.ammo, h, "Wave Chest", mp.on);
  }
}
function got(n) {
  if (n.t === "wdrop") {
    let t = { id: n.id, b: n.b, p: new V(...n.p), wid: n.wid, ammo: n.ammo, by: n.by || "", big: n.big || 0 };
    AR.mpDrops.set(n.id, t), S.F.rot && S.F.b?.key === n.b && !AR.drops.some((e) => e.mpId === n.id) && spawnGroundDrop(t.wid, t.ammo, t.p, t.by, false, t.id, t.big);
  } else if (n.t === "wdrops") for (let t of n.L || []) {
    let e = { id: t.id, b: n.b, p: new V(...t.p), wid: t.wid, ammo: t.ammo, by: t.by || "", big: t.big || 0 };
    AR.mpDrops.set(t.id, e), S.F.rot && S.F.b?.key === n.b && !AR.drops.some((i) => i.mpId === t.id) && spawnGroundDrop(e.wid, e.ammo, e.p, e.by, false, e.id, e.big);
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
    for (let l of AR.mpDrops.values()) l.b === t.key && spawnGroundDrop(l.wid, l.ammo, l.p, l.by, false, l.id, l.big);
    mp.on && !asked.has(t.key) && (asked.add(t.key), tx({ t: "wdrops", b: t.key }));
  }
  let i = t.q, s = S.mode === "WALK" ? S.man.pos : S.pos, o = cam.quaternion, r = null, a = 4.6;
  for (let l of [...AR.drops]) {
    const z = l.big || 1, h = l.p.distanceTo(s) * 1e3, u = h < 320 * z; if (l.mesh.root.visible = u, !u) continue; if (!l.fix) { const A = groundAt(l.p); Math.abs(l.p.length() - A) > 5e-4 && l.p.setLength(A); }
    const f = t1.copy(l.p).normalize(), k = l.mesh; M.gun.toCam(l.p, k.root.position); qa.setFromUnitVectors(t2.set(0, 1, 0), f).premultiply(i), k.root.quaternion.copy(qa); k.root.scale.setScalar(z); const d = .5 + .5 * Math.sin(S.time * 2.1 + l.ph), near = Math.max(0, 1 - h / (14 * z));
    k.bMat.uniforms.uAlpha.value = .2 + d * .12, k.bMat.uniforms.uTime.value = S.time + l.ph; k.box.rotation.y = k.pivot.rotation.y = S.time * .9 + l.ph; k.box.rotation.z = Math.sin(S.time * .7 + l.ph) * .12; const s0 = 1.25 + .08 * Math.sin(S.time * 5 + l.ph) + near * .25; k.box.scale.setScalar(s0); k.pivot.rotation.x = Math.sin(S.time * .8 + l.ph) * .25; k.glow.material.opacity = (.4 + d * .25 + near * .3) * (l.big ? .3 : 1); k.glow.scale.setScalar(4.2 + d * .8 + near * 2);          // a big one floats in a small hollow: its glow must not hide it
    const m = k.pivot.children[0]; m.userData.model.move?.(m, { t: S.time, dt: Math.min(.05, n), spin: .12, kick: 0, cyc: 0, charge: .1, full: 1, loaded: true, shots: 0, shots0: Math.ceil(l.ammo) });
    if (S.mode === "WALK" && !S.dead && (!S.hop || l.big)) { if (l.big && h < Math.max(2.4, 1.5 * z)) { AR.near = l; pickupNear(); return; } if (h < a) a = h, r = l; }
  }
  if (AR.near = r, r && !AR.open && S.ui) {
    let l = AR.by[r.wid];
    if (!l) return;
    (prompt.style.display !== "flex" || prompt._id !== r.id) && (prompt._id = r.id, prompt.querySelector(".wt").textContent = (prompt.querySelector(".wt").style.color = tier(l)[1], r.by) ? `${r.by} dropped a relic for you.` : "You found a relic! Pick it up.", prompt.querySelector(".wn").textContent = l.name, prompt.querySelector(".wm").textContent = `${l.traits} ${Math.ceil(r.ammo)} ${l.unit}`, prompt.querySelector("#wp-btn").textContent = touch ? "PICK UP" : `[${label("use") || "F"}] PICK UP`, prompt.style.display = "flex");
  } else prompt.style.display !== "none" && (prompt.style.display = "none", prompt._id = null);
}
function debugSpawnWeapon(n = -1) {
  if (!AR.ready || !AR.list.length || S.mode !== "WALK") return null;
  let e = AR.by[n] || AR.list[Math.floor(Math.random() * AR.list.length)], t = e.idx, i = S.man.pos.clone().addScaledVector(S.man.h, 4e-3);
  return i.setLength(groundAt(i)), spawnGroundDrop(t, e.ammo, i, "", false), e;
}

export { AR, addWeaponToInv, debugSpawnWeapon, discardEmpty, dropCurrent, dropInvIndex, fresh, getWeapon, got, init, pickupNear, renderDrawer, saveInv, spawnGroundDrop, spawnRewardFountain, toggleDrawer, update, visModel };
