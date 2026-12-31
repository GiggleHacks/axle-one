// find.js v1.0 - finding each other underground: everybody on the inside map (M), a beep that gets quicker the nearer you are, a beam of light over every hole somebody is in, and the menu on a right click: Go to Friend
import * as THREE from 'three'; import * as M from './main.js'; import { S, toW } from './main.js'; import * as DG from './dig.js'; import * as JT from './jet.js'; import * as BW from './burrow.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import { diff } from './ephem.js'; import { mp } from './mp.js'; import { friends, ask } from './friend.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), X = { r: 0 }; export const FI = { beams: new Map(), xrays: new Map(), near: null, beep: 0 };
let world, hud, grp, geo, menu, turn = 0, look = 0, xBodyGeo, xHeadGeo, xRingGeo, xConeGeo;
const under = o => o.mode === 2 && o.deep > 3;
const deep = o => o.mode === 2 && o.deep > 10;
const xrMat = (c, op = .9) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
function makeXray(id, c) {
  const root = new THREE.Group(), mat = xrMat(c, .88), coreMat = xrMat(0xffffff, .95), ringMat = xrMat(c, .75), coneMat = xrMat(0xffce54, .92);
  const body = new THREE.Mesh(xBodyGeo, mat), head = new THREE.Mesh(xHeadGeo, coreMat), ring = new THREE.Mesh(xRingGeo, ringMat), cone = new THREE.Mesh(xConeGeo, coneMat);
  head.position.y = .85; cone.rotation.x = -Math.PI / 2; cone.position.z = -1.1; ring.rotation.x = Math.PI / 2;
  for (const m of [body, head, ring, cone]) { m.renderOrder = 22; m.frustumCulled = false; root.add(m); }
  const tBuf = new Float32Array(42 * 3), tGeo = new THREE.BufferGeometry(), tAttr = new THREE.BufferAttribute(tBuf, 3);
  tAttr.setUsage(THREE.DynamicDrawUsage); tGeo.setAttribute('position', tAttr); tGeo.setDrawRange(0, 0);
  const tMat = new THREE.LineBasicMaterial({ color: c, transparent: true, opacity: .65, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
  const trail = new THREE.Line(tGeo, tMat); trail.renderOrder = 21; trail.frustumCulled = false;
  root.frustumCulled = false; grp.add(root, trail);
  const x = { id, root, body, head, ring, cone, trail, tBuf, pts: [], mat, coreMat, ringMat, coneMat, tMat, bodyKey: null };
  FI.xrays.set(id, x); return x;
}
function dropXray(id) {
  const x = FI.xrays.get(id); if (!x) return;
  x.root.removeFromParent(); x.trail.removeFromParent(); x.trail.geometry.dispose();
  for (const m of [x.mat, x.coreMat, x.ringMat, x.coneMat, x.tMat]) m.dispose();
  FI.xrays.delete(id);
}
export const digging = () => [...mp.others.values()].some(o => o.s && !o.away && o.body === S.F.b && under(o));          // is somebody down there, on the world you stand on? Then the map opens on its inside
// how long between two beeps: d metres apart, wide: the size of the tunnels down there. 0: too far, silence
export const every = (d, wide = 2) => { const far = Math.max(1500, wide * 60); return d > far ? 0 : clamp(.22 + 2.6 * Math.sqrt(d / far), .22, 2.8); };
// ---------------------------------------------------------------- a beam over the hole somebody is digging, in their colour
function beam(id, c) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(c) }, uT: { value: 0 }, uA: { value: 1 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying float h, n; void main(){ h = position.y; vec4 v = modelViewMatrix*vec4(position,1.); n = abs(dot(normalize(normalMatrix*normal), normalize(v.xyz))); gl_Position = projectionMatrix*v;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uC; uniform float uT, uA; varying float h, n; void main(){
#include <logdepthbuf_fragment>
float p = .72 + .28*sin(h*34. - uT*7.); gl_FragColor = vec4((uC*1.6 + .35)*pow(n,1.7)*pow(1.-h,1.3)*p*uA, 1.); }` }), o = new THREE.Mesh(geo, m); o.frustumCulled = false; o.renderOrder = 8; grp.add(o); const b = { id, o, at: null, b: null, seen: S.time, depth: 0 }; FI.beams.set(id, b); return b; }
function shaft(id, c, b, p, depth) {          // p: where they are. The beam stands over the end of the way that leads to them
  let q = FI.beams.get(id); if (!q) { q = beam(id, c); if (S.F.b === b && id !== 'me') snd.play('ui_flare', .4); } const w = JT.route(b.key, p, null); q.at = w ? JT.mouth(w.at(-1)) : JT.mouth(p); q.b = b; q.seen = S.time; q.depth = depth; q.o.material.uniforms.uC.value.set(c);
}
// ---------------------------------------------------------------- every picture
export function update(dt) {
  if (!grp) return; const b = S.F.b, rot = S.F.rot, me = S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos, L = []; for (const o of mp.others.values()) if (o.s && !o.away && o.body === b && o.s[2]) { const P = world.planets.get(b); o.deep = o.mode === 2 && P?.ready !== false && P ? (P.terrain(t1.copy(o.man)) - o.man.length()) * 1000 : 0; o.apart = (o.mode >= 2 ? o.man : o.pos).distanceTo(me) * 1000; L.push(o); }
  // one a turn: finding the way out of a long tunnel is work
  if ((look -= dt) < 0) { look = 1.4; const D = L.filter(under), n = D.length + 1, k = turn++ % n; if (k < D.length) { const o = D[k]; shaft(o.id, o.c, b, o.man.clone(), o.deep); } else if (S.mode === 'WALK' && S.under > 8 && rot && BW.B.drill) shaft('me', mp.me?.c || '#f26822', b, S.man.pos.clone(), S.under); }
  for (const [id, q] of FI.beams) {
    const old = S.time - q.seen, live = old < 40 && q.b === b && rot; if (old > 60) { q.o.material.dispose(); q.o.removeFromParent(); FI.beams.delete(id); continue; } q.o.visible = live && S.under < 6 && S.ui !== false; if (!q.o.visible) continue;
    const e = t1.copy(q.at).sub(M.camF), d = e.length() * 1000, h = clamp(d * .55, 260, b.R * 600), w = clamp(d * .0065, .9, b.R * 6); toW(e, q.o.position).multiplyScalar(1000); q.o.quaternion.setFromUnitVectors(Y, toW(t2.copy(q.at).normalize(), new V())); q.o.scale.set(w, h, w); q.o.material.uniforms.uT.value = S.time % 1000; q.o.material.uniforms.uA.value = Math.min(1, (40 - old) / 8) * (id === 'me' ? .45 : .9) * clamp(d / 12, .15, 1);
  }
  // the beep
  FI.near = null; if (S.mode === 'WALK' && !S.dead) for (const o of L) if (o.mode >= 2 && (under(o) || S.under > 3) && (!FI.near || o.apart < FI.near.apart)) FI.near = o; const n = FI.near, wait = n ? every(n.apart, BW.size(Math.max(0, S.under)) * 1000) : 0;
  if (wait) { if ((FI.beep -= dt) <= 0) { FI.beep = wait; const k = 1 - clamp((wait - .22) / 2.6, 0, 1); if (n.apart > 5) snd.play('ui_ping', .12 + .38 * k, (friends.has(n.id) ? 1 : .8) * (.85 + .55 * k)); X.r = 1; } } X.r = Math.max(0, X.r - dt * 1.6);
  // mutual deep 3D X-ray silhouettes & tunnel trails through solid rock
  const meDeep = S.mode === 'WALK' && !S.dead && S.under > 10 && rot && S.ui !== false, seenX = new Set();
  if (meDeep) for (const o of L) {
    if (!deep(o)) continue; seenX.add(o.id);
    const col = friends.has(o.id) ? '#56f09a' : o.c;
    const x = FI.xrays.get(o.id) || makeXray(o.id, col);
    if (x.bodyKey !== b.key) { x.bodyKey = b.key; x.pts.length = 0; }
    x.mat.color.set(col); x.ringMat.color.set(col); x.tMat.color.set(col);
    const e = t1.copy(o.man).sub(M.camF), d = e.length() * 1000;
    toW(e, x.root.position).multiplyScalar(1000);
    x.root.quaternion.copy(o.mwq || x.root.quaternion);
    const sc = clamp(d * .028, 1.3, Math.max(20, b.R * 28)), pulse = 1 + .18 * Math.sin(S.time * 7 + o.id);
    x.root.scale.setScalar(sc);
    x.ring.scale.setScalar(1.3 + ((S.time * 1.2 + o.id * .3) % 1) * 1.7);
    x.ringMat.opacity = (1 - ((S.time * 1.2 + o.id * .3) % 1)) * .85;
    x.cone.rotation.y += dt * 14; x.cone.scale.setScalar(pulse);
    x.root.visible = true;
    const last = x.pts.at(-1);
    if (last && last.distanceToSquared(o.man) > 1) x.pts.length = 0;          // teleported: start a fresh trail
    if (!last || last.distanceToSquared(o.man) > (.003) ** 2) { x.pts.push(o.man.clone()); if (x.pts.length > 42) x.pts.shift(); }
    if (x.pts.length > 1) {
      const arr = x.tBuf;
      for (let i = 0; i < x.pts.length; i++) { toW(t2.copy(x.pts[i]).sub(M.camF), t2).multiplyScalar(1000); arr[i * 3] = t2.x; arr[i * 3 + 1] = t2.y; arr[i * 3 + 2] = t2.z; }
      x.trail.geometry.attributes.position.needsUpdate = true;
      x.trail.geometry.setDrawRange(0, x.pts.length);
      x.trail.visible = true;
    } else x.trail.visible = false;
  }
  for (const id of [...FI.xrays.keys()]) if (!seenX.has(id)) dropXray(id);
}
const Y = new V(0, 1, 0);
// names of whoever is under the ground, or anywhere if you are: seen through the rock, at the edge of the screen when they are behind you
export function overlay(h, proj, W, H) {
  if (S.mode !== 'WALK' || S.dead) return; const meDeep = S.under > 10, R0 = Math.max(1, (S.F.b?.R || 1) * 1000);
  for (const o of mp.others.values()) { if (!o.s || o.away || o.body !== S.F.b || !o.near || !(under(o) || S.under > 3 || friends.has(o.id)) || o.apart < 60 && S.under < 3 && !under(o)) continue; const r = o.near, p = proj(r), my = o === FI.near, xr = meDeep && deep(o), c = friends.has(o.id) ? '#56f09a' : o.c, d = (o.deep || 0) - S.under, pct = clamp(Math.round(((o.deep || 0) / R0) * 100), 0, 100), text = `${xr ? '[X-RAY] ' : ''}${o.name}  ${F.dist(r.length())}${o.deep > 10 ? ` · ${pct}%` : ''}${Math.abs(d) > 5 ? d > 0 ? ' ▼' : ' ▲' : ''}`; if (p) { h.ring(p[0], p[1], (xr ? 14 : 9) + (my ? 16 * (1 - X.r) : 0), c, xr ? .95 : my ? .25 + .75 * X.r : .7); h.dot(p[0], p[1], c); if (r.length() > .012 || xr) h.text(p[0], p[1] - (xr ? 22 : 18), text, { c: 1, f: c, w: 700, a: 1, force: 1 }); continue; }
    t1.copy(r).applyQuaternion(t3.copy(M.cam.quaternion).invert()); const a = Math.atan2(t1.y, t1.x), x = W / 2 + Math.cos(a) * W * .36, y = H / 2 - Math.sin(a) * H * .34; h.tick(x, y, xr ? 10 : 7, c, .95); h.text(x, y - 16, text, { c: 1, f: c, w: 700, a: 1, force: 1 }); }
}
const t3 = new THREE.Quaternion();
// on the inside map. put(v, text, colour): v in planet radii
export function onMap(b, put) { for (const o of mp.others.values()) { if (!o.s || o.body !== b || !o.s[2]) continue; const p = o.mode >= 2 ? o.man : o.pos, d = o.deep || 0; put(o.id, p, `${o.name}${o.away ? ' (away)' : ''}${d > 3 ? ' ' + F.dist(d / 1000) + ' down' : o.mode >= 2 ? '' : ' in the ship'}`, friends.has(o.id) ? '#56f09a' : o.c, d > 3); } for (const [id, q] of FI.beams) if (q.b === b) put(null, q.at, id === 'me' ? 'YOUR HOLE' : '', '#ffce54', false); }
// ---------------------------------------------------------------- the menu
export function openMenu(id, x, y) {
  const o = mp.others.get(+id); if (!o) return shut(); const here = o.body === S.F.b, is = friends.has(o.id); menu.innerHTML = '<b></b>'; menu.firstChild.textContent = o.name; menu.firstChild.style.color = o.c; const add = (t, f, sub) => { const e = document.createElement('button'); e.textContent = t; if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.addEventListener('click', ev => { ev.stopPropagation(); shut(); f(); }); menu.append(e); };
  if (is) add('Go to Friend', () => { window.AX?.hud?.close(); JT.goTo(o.id); }, here ? 'jetpack, all the way' : `by ship, to ${o.body?.name || 'their world'}`); else { if (here) add('Ask to be friends', () => { if (ask(o.id)) hud.toast(`Asked ${o.name}`, 'As friends you can jetpack to each other, and you cannot hurt each other.'); }); add('Fly to them', () => { const h = window.AX?.hud; h?.close(); h?.api.go('pilot:' + o.id, true); }, 'the autopilot'); }
  menu.style.display = 'block'; const w = menu.offsetWidth, h = menu.offsetHeight; menu.style.left = clamp(x, 6, innerWidth - w - 6) + 'px'; menu.style.top = clamp(y, 6, innerHeight - h - 6) + 'px';
}
const shut = () => { if (menu) menu.style.display = 'none'; };
export function init(h, w) {
  hud = h; world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); geo = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true); geo.translate(0, .5, 0);
  xBodyGeo = new THREE.CapsuleGeometry(.42, .85, 6, 12); xHeadGeo = new THREE.SphereGeometry(.32, 12, 8); xRingGeo = new THREE.RingGeometry(.85, 1.0, 28); xConeGeo = new THREE.ConeGeometry(.45, 1.35, 10);
  const css = document.createElement('style'); css.textContent = `#who{position:fixed;display:none;z-index:60;min-width:190px;padding:6px;background:rgba(6,13,22,.96);border:1px solid var(--line2,#28506c);border-radius:6px;font:600 12px "JetBrains Mono",monospace;box-shadow:0 8px 26px rgba(0,0,0,.6)}#who b{display:block;padding:4px 9px 7px}#who button{display:block;width:100%;text-align:left;padding:9px;border:0;border-radius:4px;background:none;color:#eaf6ff;font:inherit;cursor:pointer}#who button:hover,#who button:focus-visible{background:#f26822;color:#fff}#who small{display:block;font-weight:500;opacity:.7}`; document.head.append(css);
  menu = Object.assign(document.createElement('div'), { id: 'who' }); document.body.append(menu); addEventListener('pointerdown', e => { if (!menu.contains(e.target)) shut(); }, true); addEventListener('keydown', e => { if (e.code === 'Escape') shut(); }, true);
  document.addEventListener('contextmenu', e => { const r = e.target.closest?.('[data-go^="pilot:"]'); if (r) { e.preventDefault(); openMenu(+r.dataset.go.slice(6), e.clientX, e.clientY); } });
}
