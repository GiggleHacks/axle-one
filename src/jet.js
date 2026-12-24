// jet.js v1.0 - the jetpack finds its own way: out of a hole, down to a friend, back to where you were digging. burrow.js flies it (ride)
import * as THREE from 'three'; import * as M from './main.js'; import { S } from './main.js'; import * as DG from './dig.js'; import * as BW from './burrow.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import { mp } from './mp.js'; import { friends } from './friend.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, t1 = new V(), DIVE = 'axle.dive'; let hud;
const holes = key => (DG.D.worlds.get(key)?.F?.list || []).filter(c => c.r > 0 && !c.layer);
// the way through holes that touch, from one place to another, or (to = null) to the open air. L: things with x y z R. top(c): is it open to the sky. Gives places, or null. Numbers only, so it is tested
export function trace(L, from, to, top) {
  const n = L.length; if (!n) return null; const gap = (c, p) => Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) - c.R, best = p => { let b = 0, d = 1e30; for (let i = 0; i < n; i++) { const g = gap(L[i], p); if (g < d) { d = g; b = i; } } return [b, d]; };
  const [a, da] = best(from); if (da > Math.max(.004, L[a].R * .5)) return null; let z = -1; if (to) { const [q, dq] = best(to); if (dq > Math.max(.004, L[q].R * .5)) return null; z = q; }
  const D = new Float64Array(n).fill(Infinity), P = new Int32Array(n).fill(-1), done = new Uint8Array(n); D[a] = 0;
  for (let k = 0; k < n; k++) {
    let i = -1, d = Infinity; for (let j = 0; j < n; j++) if (!done[j] && D[j] < d) { d = D[j]; i = j; } if (i < 0) return null; done[i] = 1; const c = L[i];
    if (to ? i === z : top(c)) { const out = []; for (let j = i; j >= 0; j = P[j]) out.push(L[j]); return out.reverse(); }
    for (let j = 0; j < n; j++) { if (done[j]) continue; const o = L[j], x = o.x - c.x, y = o.y - c.y, w = o.z - c.z, r = c.R + o.R, l2 = x * x + y * y + w * w; if (l2 < r * r * .98) { const l = d + Math.sqrt(l2) + 1e-6; if (l < D[j]) { D[j] = l; P[j] = i; } } }
  }
  return null;
}
const terrain = p => p.length() + DG.under(p) / 1000, open = c => { t1.set(c.x, c.y, c.z); return terrain(t1) - t1.length() < c.R * .92; };
export const route = (key, from, to) => { const L = trace(holes(key), from, to, open); return L && L.map(c => new V(c.x, c.y, c.z)); };
export const mouth = c => { const u = c.clone().normalize(); return u.multiplyScalar(terrain(u.clone().multiplyScalar(c.length()))); };          // the place on the grass over the end of a way
// over the ground from a to b, both up there
function arc(a, b) { const A = a.clone().normalize(), B = b.clone().normalize(), w = A.angleTo(B), far = w * a.length(), n = clamp(Math.ceil(far / .05), 4, 40), h = clamp(far * .12, .006, 90), out = [], ax = new V().crossVectors(A, B); if (ax.lengthSq() < 1e-18) return [b.clone()]; ax.normalize(); for (let i = 1; i <= n; i++) { const k = i / n, d = A.clone().applyAxisAngle(ax, w * k); out.push(d.multiplyScalar(terrain(d.clone().multiplyScalar(a.length())) + .0015 + h * Math.sin(Math.PI * k))); } return out; }
// a whole way from where you stand to p. deep: p is under the ground
export function way(p) {
  const m = S.man.pos, key = S.F.b.key, deep = q => DG.under(q) > 2; if (deep(m) && deep(p)) { const w = route(key, m, p); if (w) return [m.clone(), ...w, p.clone()]; }
  const out = [m.clone()]; let at = m; if (deep(m)) { const w = route(key, m, null) || [m.clone()]; out.push(...w); at = mouth(w.at(-1)); out.push(at); }
  if (!deep(p)) return [...out, ...arc(at, p)]; const w = (route(key, p, null) || [p.clone()]).reverse(); return [...out, ...arc(at, mouth(w[0])), ...w, p.clone()];
}
export const width = p => { let r = .0017; for (const c of holes(S.F.b.key)) if (c.R > r && Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < c.R) r = c.R; return r; };          // how wide the hole at p is, km
export function escape() { const m = S.man.pos, w = route(S.F.b.key, m, null); if (!w) return null; return [m.clone(), ...w]; }
// a place to stand next to them: never in the rock, or the ground would throw you out at the top. In a narrow tunnel that is right where they are
export function beside(p, q, rock = DG.rock) {
  const u = p.clone().normalize(), a = new V(0, 0, 1).applyQuaternion(q), free = c => !rock(c.clone().addScaledVector(u, .0003)) && !rock(c.clone().addScaledVector(u, .0017)); a.addScaledVector(u, -a.dot(u)); if (a.lengthSq() < 1e-6) a.set(u.y, u.z, u.x).addScaledVector(u, -a.dot(u)); a.normalize();
  for (const far of [.0022, .0015, .001]) for (let i = 0; i < 8; i++) { const c = p.clone().addScaledVector(a.clone().applyAxisAngle(u, (i % 2 ? -1 : 1) * Math.ceil(i / 2) * Math.PI / 4), far); if (free(c)) return c; } return p.clone();
}
// ---------------------------------------------------------------- to a friend
export function goTo(id) {
  const o = mp.others.get(id); if (!o?.s) return false; const name = o.name; if (!friends.has(id)) { hud.toast(`${name} is not a friend yet`, 'Right-click them on the map and ask.'); return false; }
  if (o.body !== S.F.b || !S.F.rot) { window.AX?.hud?.api.go('pilot:' + id, true); hud.toast(`${name} is on ${o.body?.name || 'another world'}`, 'The autopilot is taking you there. Jump out when you arrive and go again.'); return true; }
  if (S.mode !== 'WALK' || S.hop || S.dead) { if (S.mode === 'LANDED') { M.stepOut(); setTimeout(() => goTo(id), 1400); return true; } window.AX?.hud?.api.go('pilot:' + id, true); return true; }
  if (S.car) M.act(); const to = beside(o.mode >= 2 ? o.man : o.pos, o.mq), w = way(to); snd.play('ui_goto', .8); hud.toast(`Jetpack to ${name}`, `${F.dist(to.distanceTo(S.man.pos))} away. It knows the way.`, 'good'); return BW.ride(w, { kind: 'friend', id, name });
}
// ---------------------------------------------------------------- back down to where you were. A hole of half an hour is not lost by dying in it or going up for air
let D = {}; try { D = JSON.parse(localStorage.getItem(DIVE)) || {}; } catch { }
export function remember(key, p, depth) { const o = D[key]; if (depth < 60 || o && o.d > depth && Date.now() - o.t < 864e5) return; D[key] = { p: p.toArray().map(v => +v.toFixed(6)), d: Math.round(depth), t: Date.now() }; try { localStorage.setItem(DIVE, JSON.stringify(D)); } catch { } }
export const forget = key => { delete D[key]; try { localStorage.setItem(DIVE, JSON.stringify(D)); } catch { } };
export function lowest() { const o = S.F.rot && D[S.F.b?.key]; return o && Date.now() - o.t < 30 * 864e5 && S.mode === 'WALK' && !S.dead && !S.hop && !S.car && S.under < 2 ? o : null; }
export function dive() {
  const o = lowest(); if (!o || BW.B.rope) return false; const p = new V(...o.p), L = holes(S.F.b.key); if (!L.some(c => Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < c.R * 1.2)) { forget(S.F.b.key); hud.toast('That hole is gone', 'The ground has closed over it.'); return false; }
  snd.play('ui_goto', .8, .9); return BW.ride(way(p), { kind: 'dive' });
}
export function init(h) { hud = h; }
