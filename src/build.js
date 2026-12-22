// build.js v1.0 - build mode: walls, platforms you can climb, lights that keep the creeping things off, and the sentry gun. What you build stays on that world, on this computer.
import * as THREE from 'three';
import * as M from './main.js'; import { S, toW, mpx, touch } from './main.js'; import * as snd from './audio.js'; import * as SG from './sentry.js'; import { I } from './input.js'; import { label } from './cmd.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), idq = new THREE.Quaternion(), KEY = 'axle.build', MAX = 80, STEP = .56;
// w wide, h high, d deep (metres). solid: you cannot walk through it
export const ITEMS = [
  { k: 'wall', name: 'Wall', w: 3, h: 2.4, d: .4, solid: 1 },
  { k: 'platform', name: 'Platform', w: 2.6, h: .5, d: 2.6, solid: 1 },
  { k: 'lamp', name: 'Floodlight', w: .5, h: 3.2, d: .5, solid: 1, light: { c: 0xdfeaff, i: 26, r: 34, keep: 15 } },
  { k: 'fire', name: 'Campfire', w: 1.2, h: .4, d: 1.2, light: { c: 0xff8a30, i: 11, r: 22, keep: 9 } },
  { k: 'sentry', name: 'Sentry gun' },
];
export const B = { on: false, item: 0, turn: 0, pieces: [] };
let grp, hud, ghost, panel, store = {}, body = null, aim = null, hit = null, prevL = 0, prevR = 0, pool = [];
const mats = {}, std = (n, c, o = {}) => mats[n] ||= new THREE.MeshStandardMaterial({ color: c, roughness: .75, metalness: .25, emissive: c, emissiveIntensity: .07, ...o });
const box = (g, m, p, s) => { const o = new THREE.Mesh(new THREE.BoxGeometry(...s), m); o.position.set(...p); g.add(o); return o; };
let discTex; function pool_(r, col, a) { if (!discTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.4, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); discTex = new THREE.CanvasTexture(c); } const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: discTex, color: col, transparent: true, opacity: a, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 })); m.rotation.x = -Math.PI / 2; m.position.y = .08; return m; }
function make(it) {
  const g = new THREE.Group(), { w, h, d, k } = it;
  if (k === 'wall') { box(g, std('wall', 0x5a6472), [0, h / 2, 0], [w, h, d]); for (const y of [.12, h - .12]) box(g, std('trim', 0xc8772a), [0, y, 0], [w + .06, .16, d + .06]); for (const x of [-1, 1]) box(g, std('post', 0x333a44), [x * (w / 2 - .1), h / 2, 0], [.2, h + .06, d + .1]); }
  else if (k === 'platform') { box(g, std('deck', 0x4b5058), [0, h / 2, 0], [w, h, d]); box(g, std('plate', 0x767d88), [0, h - .02, 0], [w - .2, .08, d - .2]); for (const x of [-1, 1]) box(g, std('trim', 0xc8772a), [x * (w / 2 - .06), h, 0], [.1, .06, d]); }
  else if (k === 'lamp') { box(g, std('post', 0x333a44), [0, h / 2, 0], [.14, h, .14]); box(g, std('post', 0x333a44), [0, .08, 0], [.7, .16, .7]); box(g, std('post', 0x333a44), [0, h, -.05], [.7, .34, .24]); const l = box(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.9, 3.4) }), [0, h, -.18], [.56, .22, .04]); l.userData.lens = 1; g.add(pool_(9, 0x9fb8e0, .2)); }
  else if (k === 'fire') { for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; box(g, std('stone', 0x4a4440), [Math.cos(a) * .55, .1, Math.sin(a) * .55], [.3, .2, .3]).rotation.y = -a; } for (let i = 0; i < 3; i++) { const l = box(g, std('log', 0x4a2d18), [0, .2, 0], [.14, .14, .95]); l.rotation.y = i * 1.05; } g.flames = []; for (let i = 0; i < 5; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(.17 - i * .012, .6, 7), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7 - i * .05, .5 + i * .1, .07), transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false })); f.position.set((i % 3 - 1) * .14, .5, (i % 2 - .5) * .2); g.add(f); g.flames.push(f); } g.add(pool_(7, 0xff7020, .24)); }
  return g;
}
const save = () => { if (body) store[body] = B.pieces.map(p => [p.it.k, ...p.p.toArray().map(v => +v.toFixed(7)), ...p.h.toArray().map(v => +v.toFixed(4))]); try { localStorage.setItem(KEY, JSON.stringify(store)); } catch { } };
function add(k, p, h) { const it = ITEMS.find(i => i.k === k); if (!it || !it.w) return; const up = p.clone().normalize(), f = h.clone().addScaledVector(up, -h.dot(up)).normalize(), m = make(it); grp.add(m); const q = { it, p: p.clone(), h: f, r: new V().crossVectors(f, up).normalize(), up, m }; B.pieces.push(q); return q; }
function load(key) { for (const p of B.pieces) p.m.removeFromParent(); B.pieces.length = 0; body = key; for (const [k, a, b, c, d, e, f] of store[key] || []) add(k, new V(a, b, c), new V(d, e, f)); }

// ---------------------------------------------------------------- being solid. p is a position in km; answers are in the piece's own metres
const local = (q, p) => { t1.copy(p).sub(q.p).multiplyScalar(1000); return { x: t1.dot(q.r), y: t1.dot(q.up), z: t1.dot(q.h) }; };
function push(p, pad, low = 0, high = 1.7) {                  // shoves p out of whatever it is standing in, returns which way
  let out = null; for (const q of B.pieces) { if (!q.it.solid) continue; if (q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p), hw = q.it.w / 2 + pad, hd = q.it.d / 2 + pad; if (Math.abs(L.x) >= hw || Math.abs(L.z) >= hd || L.y + low > q.it.h - STEP || L.y + high < 0) continue;
    const ox = hw - Math.abs(L.x), oz = hd - Math.abs(L.z), n = ox < oz ? t2.copy(q.r).multiplyScalar(Math.sign(L.x) || 1) : t2.copy(q.h).multiplyScalar(Math.sign(L.z) || 1); p.addScaledVector(n, Math.min(ox, oz) / 1000); out = n.clone(); }
  return out;
}
function floor(p, g) {                                       // the height to stand on: the ground, or a deck you are on top of or can step up to
  let best = g; for (const q of B.pieces) { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p); if (Math.abs(L.x) > q.it.w / 2 || Math.abs(L.z) > q.it.d / 2 || L.y < q.it.h - STEP) continue; const top = q.p.length() + q.it.h / 1000; if (top > best) best = top; } return best;
}
const inside = p => B.pieces.some(q => { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) return false; const L = local(q, p); return Math.abs(L.x) < q.it.w / 2 && Math.abs(L.z) < q.it.d / 2 && L.y > 0 && L.y < q.it.h; });
export const lightNear = p => B.pieces.find(q => q.it.light && q.p.distanceTo(p) * 1000 < q.it.light.keep)?.p || null;
export const creatureWall = (p, r) => push(p, r * .7, 0, 1);

// ---------------------------------------------------------------- building
function look() {                                             // where the thing would go: the first ground or deck your eye meets
  const d = t3.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); const eye = M.camF.clone(), p = new V(); let found = false;
  for (let s = 1.2; s < 15; s += .25) { p.copy(eye).addScaledVector(d, s / 1000); if (p.length() <= floor(p, M.groundAt(p))) { found = true; break; } }
  const up = p.clone().normalize(); if (!found) p.copy(S.man.pos).addScaledVector(S.man.h, .006); p.setLength(Math.max(M.groundAt(p), floorTop(p)));
  const h = S.man.h.clone().applyAxisAngle(up, B.turn * Math.PI / 4); return { p, h };
}
const floorTop = p => { let best = 0; for (const q of B.pieces) { if (!q.it.solid || q.p.distanceToSquared(p) > 25e-6) continue; const L = local(q, p); if (Math.abs(L.x) <= q.it.w / 2 && Math.abs(L.z) <= q.it.d / 2) best = Math.max(best, q.p.length() + q.it.h / 1000); } return best; };
function aimed() { const d = t3.set(0, 0, -1).applyQuaternion(M.cam.quaternion); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); d.normalize(); let best = null, bk = .93; for (const q of B.pieces) { const to = q.p.clone().addScaledVector(q.up, q.it.h / 2000).sub(M.camF), l = to.length() * 1000, k = to.normalize().dot(d); if (l < 18 && k > bk) { bk = k; best = q; } } return best; }
export function place() {
  if (!B.on || S.mode !== 'WALK' || S.hop) return; const it = ITEMS[B.item];
  if (it.k === 'sentry') return SG.build(); if (B.pieces.length >= MAX) return hud.toast(`${MAX} pieces is the limit here`, 'Remove some first.'); if (!aim) return; if (it.solid && Math.hypot(...Object.values(local({ p: aim.p, r: aim.h.clone().cross(aim.p).normalize(), up: aim.p.clone().normalize(), h: aim.h }, S.man.pos)).filter((_, i) => i !== 1)) < .5) return hud.toast('You are standing there');
  add(it.k, aim.p, aim.h); save(); snd.play('t_set', .6, 1.2); M.gun.S.smoke(aim.p, 4, 1.2, .35);
}
export function removePiece() { if (!B.on || !hit) return; const i = B.pieces.indexOf(hit); if (i < 0) return; hit.m.removeFromParent(); M.gun.S.smoke(hit.p, 5, 1.4, .4); B.pieces.splice(i, 1); hit = null; save(); snd.play('crumble', .5, 1.3); }
export function select(i) { if (i >= 0 && i < ITEMS.length) { B.item = i; draw(); snd.play('click', .7); } }
export const cycle = d => select((B.item + d + ITEMS.length) % ITEMS.length);
export function rotate() { B.turn = (B.turn + 1) % 8; snd.play('click', .5); }
export function toggle(on = !B.on) {
  if (on && (S.mode !== 'WALK' || S.hop || S.dead)) return hud.toast('Build on a world', `Land, step outside, then press ${label('build')}.`);
  B.on = on; S.building = on; prevL = prevR = 1; if (ghost) ghost.visible = false; draw(); snd.play(on ? 'map' : 'close', .6);
}
function draw() {
  panel.style.display = B.on ? 'block' : 'none'; if (!B.on) return;
  panel.innerHTML = `<div class="row">${ITEMS.map((it, i) => `<button data-b="${i}" class="${i === B.item ? 'on' : ''}"><u>${i + 1}</u>${it.name}</button>`).join('')}</div><div class="row act"><button data-b="place" class="go">PLACE</button><button data-b="turn">TURN</button><button data-b="remove">REMOVE</button><button data-b="done">DONE</button></div>${touch ? '' : `<p>click to place &middot; right click removes what you look at &middot; R turns &middot; ${label('build')} done</p>`}`;
}
export function init(h, w) {
  hud = h; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); try { store = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { }
  for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffffff, 0, 30, 1.5); w.scene.add(l); pool.push(l); }
  const css = document.createElement('style'); css.textContent = `#build{position:fixed;left:50%;bottom:92px;transform:translateX(-50%);z-index:5;display:none;text-align:center;font:700 11px "JetBrains Mono",monospace;color:#bcd7e8;white-space:nowrap}
#build .row{display:flex;gap:5px;justify-content:center;margin-top:5px}#build button{pointer-events:auto;font:700 11px "JetBrains Mono",monospace;color:#cfe6f4;background:rgba(4,10,18,.78);border:1px solid #1f4a6b;border-radius:5px;padding:7px 10px;cursor:pointer}#build button.on{border-color:#f26822;color:#ffb184;background:rgba(60,26,8,.85)}#build button u{text-decoration:none;opacity:.55;margin-right:6px}#build .act button.go{background:#56f09a;color:#04111c;border:0}#build p{margin:6px 0 0;text-shadow:0 1px 3px #000}
body.building #prompt,body.building #horde{display:none!important}body.touch #build{bottom:auto;top:164px}@media(max-width:700px){#build{white-space:normal;width:96vw}#build .row{flex-wrap:wrap}}`;
  document.head.append(css); panel = Object.assign(document.createElement('div'), { id: 'build' }); document.body.append(panel);
  panel.addEventListener('pointerdown', e => { const b = e.target.closest('[data-b]')?.dataset.b; e.stopPropagation(); e.preventDefault(); if (b === 'place') place(); else if (b === 'turn') rotate(); else if (b === 'remove') removePiece(); else if (b === 'done') toggle(false); else if (b !== undefined) select(+b); });
  // being solid, to the pilot, the ship and every bullet
  const walls = mpx.walls, ins = mpx.inside; mpx.walls = (m, ...a) => push(m.pos, .34) || walls?.(m, ...a); mpx.inside = p => inside(p) || ins?.(p); mpx.floor = floor; mpx.shipWall = p => push(p, 2.6, -.2, 2);
}
export function update(dt) {
  if (!grp) return; const key = S.F.rot ? S.F.b?.key : null;
  if (key !== body) load(key);
  if (B.on && (S.mode !== 'WALK' || S.dead)) toggle(false);
  document.body.classList.toggle('building', B.on);
  const f = S.F.rot ? S.F.b.q : idq;
  for (const q of B.pieces) { const near = q.p.distanceTo(M.camF) < 1.5; q.m.visible = near; if (!near) continue; M.gun.toCam(q.p, q.m.position); M.lookQ(q.h, q.up, q.m.quaternion); q.m.quaternion.premultiply(f); if (q.m.flames) q.m.flames.forEach((o, i) => { const k = 1 + Math.sin(S.time * (9 + i * 2.3) + i) * .22 + Math.sin(S.time * 23 + i * 5) * .1; o.scale.set(1, k, 1); o.position.y = .2 + .3 * k; o.rotation.y = S.time * (i % 2 ? 2 : -2); }); }
  // the four nearest lamps and fires give real light
  const lamps = B.pieces.filter(q => q.it.light && q.m.visible).sort((a, b) => a.p.distanceToSquared(M.camF) - b.p.distanceToSquared(M.camF));
  pool.forEach((l, i) => { const q = lamps[i]; if (!q) { l.intensity = 0; return; } const L = q.it.light; l.color.set(L.c); l.distance = L.r; l.intensity = L.i * (q.it.k === 'fire' ? .85 + Math.sin(S.time * 13 + i) * .1 + Math.random() * .1 : 1); M.gun.toCam(t2.copy(q.p).addScaledVector(q.up, (q.it.k === 'fire' ? .9 : q.it.h) / 1000), l.position); });
  if (!B.on) { if (ghost) ghost.visible = false; return; }
  if (I.lmb && !prevL) place(); if (I.free && !prevR) removePiece(); prevL = I.lmb; prevR = I.free; if (!B.on) return;
  aim = look(); hit = aimed(); const it = ITEMS[B.item];
  if (ghost?.userData.k !== it.k) { ghost?.removeFromParent(); ghost = null; if (it.w) { ghost = make(it); const g = new THREE.MeshBasicMaterial({ color: 0x56f09a, transparent: true, opacity: .34, depthWrite: false }); ghost.traverse(o => { if (o.isMesh) o.material = g; }); ghost.userData.k = it.k; grp.add(ghost); } }
  if (ghost) { ghost.visible = true; M.gun.toCam(aim.p, ghost.position); M.lookQ(aim.h, t2.copy(aim.p).normalize(), ghost.quaternion); ghost.quaternion.premultiply(f); }
}
