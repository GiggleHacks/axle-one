// gore.js v1.0 - how things die: they fall over kicking, swell up and pop, or fly through the air, and a big hit takes them apart into the pieces they were built from.
import * as THREE from 'three';
import * as M from './main.js'; import { S, toF, low } from './main.js'; import * as snd from './audio.js'; import { BL, BLS } from './blooddata.js'; import { bleed, gibs } from './blood.js';
const V = THREE.Vector3, R = Math.random, rnd = a => (R() - .5) * 2 * a, t1 = new V(), t2 = new V(), t3 = new V(), qa = new THREE.Quaternion(), idq = new THREE.Quaternion(), MAX = low ? 50 : 170;
const FLAT = new THREE.PlaneGeometry(2, 2), spare = []; export const D = { dying: [], parts: [], pools: [], ways: {} }; let grp, tex, say = () => { };
export const init = (g, f) => { grp = g; say = f; };
const grav = () => Math.max(3.5, Math.min(14, S.F.b.g || 1)), upOf = p => t1.copy(p).normalize().clone(), dist = p => p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) * 1000;
const spray = (p, col, n, sp, big = 1) => { const u = upOf(p); for (let i = 0; i < n; i++) M.emit(p, t2.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(sp * (.4 + R())).addScaledVector(u, sp * (.3 + R())), (.12 + R() * .4) * big, .5 + R() * .9, col.map(x => Math.min(1, x * (.7 + R() * .6)))); };
// the splats are Brutal Doom's. Until the sheet has loaded, a drawn one stands in
const DOTS = ['BSPLNEW', 'BSPLNEW2', 'BSPLNEW3', 'BSPLBIG1', 'BSPLBIG2'], tiles = {}; let sheet = null;
function decal(big) {
  if (!sheet) sheet = new THREE.TextureLoader().load('tex/blood.png?v=1.9.0', t => { t.colorSpace = THREE.SRGBColorSpace; }); if (!sheet.image) return null;
  const k = big ? (R() < .7 ? 'BIGBLOODPOOL' : 'BLOODPOOL') : DOTS[(R() * DOTS.length) | 0]; if (!tiles[k]) { const [x, y, w, h] = BL[k], t = sheet.clone(); t.colorSpace = THREE.SRGBColorSpace; t.repeat.set(w / BLS[0], h / BLS[1]); t.offset.set(x / BLS[0], 1 - (y + h) / BLS[1]); t.needsUpdate = true; t.userData = { a: [w / Math.max(w, h), h / Math.max(w, h)] }; tiles[k] = t; } return tiles[k];
}
function splat() { if (tex) return tex; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; const b = (a, r, s) => { x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s, 0, 7); x.fill(); }; b(0, 0, 25); for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 14 + (i * 37 % 100) / 100 * 42; b(a, r, 13 * (1 - r / 64) + 1.5); } return tex = new THREE.CanvasTexture(c); }
export function pool(p, col, r) {                               // the stain it leaves
  if (D.pools.length > (low ? 18 : 60)) kill(D.pools.shift()); const g = M.groundAt(p), q = p.clone().setLength(g + .00004), u = upOf(q), map = decal(r > .5) || splat(), m = new THREE.Mesh(FLAT, spare.pop() || new THREE.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.material.map = map; m.material.color.setRGB(...col).multiplyScalar(.34 * (.25 + .75 * (M.world.lit ?? 1))); m.renderOrder = 1;
  const f = new V(rnd(1), rnd(1), rnd(1)); f.addScaledVector(u, -f.dot(u)).normalize(); const n = M.slope(q, f, .6); D.pools.push({ m, p: q, f, n, r, t: 0, a: map.userData?.a || [1, 1] }); grp.add(m);
}
const kill = o => { o.m.removeFromParent(); spare.push(o.m.material); };                                 // the paint goes back in the tin for the next stain
// ---------------------------------------------------------------- apart. Every mesh of the animal becomes a thing of its own
export function apart(m0, mid, power, dir, col, max = 26, loud = 1) {
  const u = upOf(mid); m0.updateWorldMatrix(true, true); const L = []; m0.traverse(o => { if (o.isMesh && o.visible && !o.userData.whole) L.push(o); }); L.sort(() => R() - .5);
  for (const o of L.slice(0, low ? Math.ceil(max / 2.6) : max)) {
    if (D.parts.length > MAX) D.parts.shift().m.removeFromParent(); const bx = o.geometry.parameters?.depth && o.geometry.parameters, m = new THREE.Mesh(o.geometry, o.material), p = new V(), q = new THREE.Quaternion(), s = new V(); o.matrixWorld.decompose(p, q, s); m.scale.copy(s); m.quaternion.copy(q); grp.add(m); const at = toF(p, new V()).divideScalar(1000).add(M.camF), out = at.clone().sub(mid); if (out.lengthSq() < 1e-12) out.copy(u); out.normalize();
    const v = out.multiplyScalar(2.2 + R() * 4 * power).addScaledVector(u, 2.5 + R() * 5 * power).add(t2.set(rnd(1.6), rnd(1.6), rnd(1.6))); if (dir) v.addScaledVector(dir, 2 + R() * 4 * power); D.parts.push({ m, p: at, v, s: s.clone(), r: Math.max(.03, bx ? Math.min(bx.width * s.x, bx.height * s.y, bx.depth * s.z) / 2 : Math.min(s.x, s.y, s.z)), ax: new V(rnd(1), rnd(1), rnd(1)).normalize(), w: 4 + R() * 14, life: 5 + R() * 4, t: 0, col: loud ? col : null, drip: 0 });
  }
}
export function burst(c, power = 1, dir) {
  const col = c.K.blood || c.K.col, u = upOf(c.p); apart(c.m, c.p, power, dir, col); if (!c.ufo) gibs(c.p, col, dir, Math.max(.6, Math.min(1.4, c.r + .3)));
  spray(c.p, col, low ? 16 : 46, .0065, 1.25); spray(c.p, col.map(x => x * .5), low ? 6 : 18, .003, 2.4); M.gun.S.puff(c.p, u); if (power > .8) M.gun.S.boom(c.p, u, .55 * Math.min(1.6, power) * Math.max(.6, c.r)); for (let i = 0; i < 3; i++) pool(c.p.clone().add(t2.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(i ? .0014 : 0)), col, (i ? .35 : .95) * (.5 + c.r));
  const d = dist(c.p), v = 1 / (1 + d / 22); snd.play('h_splat', Math.min(1, 1.1 * v), .55 + R() * .25); snd.play('h_splat', .6 * v, 1.3 + R() * .5); if (power > .8) snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .4 * v, 1.5); S.shake = Math.max(S.shake, Math.min(1.5, power * 1.3) / (1 + d / 10));
}
// ---------------------------------------------------------------- the last seconds. force: how much more than needed it was hit with
export function die(c, force, dir) {
  const small = c.K.mid < .45, way = force > 1.6 || c.K.pop ? 'burst' : c.K.way || (R() < .4 ? 'topple' : R() < .55 ? 'fly' : 'swell'); D.ways[way] = (D.ways[way] || 0) + 1; if (way === 'burst') { burst(c, Math.min(1.8, .85 + force * .2), dir); c.m.removeFromParent(); return way; }
  const u = upOf(c.p); say(c.K.say, c.p, 1.1, 34, way === 'swell' ? 1.7 : 1.35); bleed(c.p, c.K.blood || c.K.col, dir, 1.6); spray(c.p, c.K.blood || c.K.col, low ? 8 : 20, .0045); snd.play('h_splat', .5 / (1 + dist(c.p) / 22), .9 + R() * .4);
  D.dying.push({ c, way, t: 0, side: R() < .5 ? 1 : -1, a: 0, spin: 0, lift: c.alt || 0, v: way === 'fly' ? (dir ? dir.clone().multiplyScalar(4 + R() * 3) : new V()).addScaledVector(u, 5.5 + R() * 3) : new V(), hit: 0, small }); return way;
}
function gone(o) { o.c.m.removeFromParent(); o.end = 1; }
function dying(o, dt) {
  const c = o.c, u = upOf(c.foot), col = c.K.blood || c.K.col; o.t += dt; let sc = 1, sy = 1, squat = 0;
  if (o.way === 'topple' || o.way === 'down') {
    const T = o.t, k = Math.min(1, Math.max(0, T - .12) / .5), e = k * k; o.a = o.side * (Math.PI / 2 * e + (k >= 1 ? Math.sin((T - .62) * 17) * .16 * Math.exp(-(T - .62) * 5) : 0)); if (k >= 1 && !o.thud) { o.thud = 1; snd.play('bump', .5 / (1 + dist(c.p) / 18), .8); spray(c.foot, [.4, .36, .3], 10, .002, 1.6); pool(c.foot, col, .7 + c.r * .8); }
    o.lift = Math.abs(Math.sin(o.a)) * c.r * .5 + (T < .3 ? Math.sin(T / .3 * Math.PI) * .22 : 0); squat = o.a; const kick = Math.exp(-T * .8) * .9; c.legs.forEach((l, i) => l.rotation.x = Math.sin(T * 21 + i * 1.8) * kick); if (T < 1.6 && R() < dt * 26) spray(c.p, col, 1, .003); if (T > 5) { sy = Math.max(.02, 1 - (T - 5) / 1.1); if (R() < dt * 20) spray(c.p, [.35, .33, .32], 1, .0012, 2); } if (T > 6.1) return gone(o);
  } else if (o.way === 'swell') {                               // something is very wrong with this one
    const k = Math.min(1, o.t / 1.15); sc = 1 + k * k * .85 + Math.sin(o.t * (20 + 40 * k)) * .05 * (1 + k); o.lift = k * k * 1.3; c.legs.forEach((l, i) => l.rotation.x = Math.sin(o.t * 30 + i) * .5); o.a = Math.sin(o.t * 24) * .14 * k; if (k > .55 && !o.cry) { o.cry = 1; say(c.K.say, c.p, 1.3, 34, 2.1); } if (k >= 1) { c.p.addScaledVector(u, o.lift / 1000); burst(c, 1.35); return gone(o); }
  } else {                                                      // head over heels
    o.v.addScaledVector(u, -grav() * dt); const vu = o.v.dot(u); o.lift += vu * dt; t2.copy(o.v).addScaledVector(u, -vu); c.foot.addScaledVector(t2, dt / 1000); o.spin += dt * (9 + t2.length()); c.legs.forEach((l, i) => l.rotation.x = Math.sin(o.t * 26 + i * 2) * .9); if (R() < dt * 34) spray(c.p, col, 1, .0014, .9);
    if (o.lift <= 0 && vu < 0) { o.lift = 0; pool(c.foot, col, .5 + c.r * .5); if (o.hit++ || R() < .6) { burst(c, 1.05, t2.normalize()); return gone(o); } o.v.addScaledVector(u, -vu * 1.5).multiplyScalar(.6); snd.play('bump', .6 / (1 + dist(c.p) / 18), 1); }
  }
  c.foot.setLength(M.groundAt(c.foot)); const at = t3.copy(c.foot).addScaledVector(u, o.lift / 1000); c.p.copy(c.foot).addScaledVector(u, (c.K.mid * c.size * Math.max(.3, Math.cos(squat)) + o.lift) / 1000); M.gun.toCam(at, c.m.position); M.lookQ(c.h, u, c.m.quaternion); c.m.quaternion.premultiply(S.F.rot ? S.F.b.q : idq);
  if (o.spin) { const h = c.K.mid * c.size; c.m.translateY(h); c.m.rotateX(-o.spin); c.m.translateY(-h); } if (o.a) c.m.rotateZ(o.a); c.m.scale.set(c.size * sc, c.size * sc * sy, c.size * sc);
}
export function update(dt) {
  if (D.F !== S.F.b) { clear(); D.F = S.F.b; } for (const o of D.dying) dying(o, dt); if (D.dying.some(o => o.end)) D.dying = D.dying.filter(o => !o.end);
  const g = S.sea ? .7 : grav(), wet = S.sea ? Math.exp(-dt * 1.7) : 1; D.parts = D.parts.filter(o => {
    o.t += dt; const left = o.life - o.t; if (left <= 0) { o.m.removeFromParent(); return false; }
    if (!o.rest) { const u = upOf(o.p); o.v.addScaledVector(u, -g * dt).multiplyScalar(wet); o.p.addScaledVector(o.v, dt / 1000); o.m.quaternion.premultiply(qa.setFromAxisAngle(o.ax, o.w * dt)); const G = M.groundAt(o.p) + o.r * .0006; if (o.p.length() < G) { o.p.setLength(G); const vn = o.v.dot(u); if (vn > -1.2) o.rest = 1; else { o.v.addScaledVector(u, -vn * 1.38).multiplyScalar(.62); o.w *= .5; if (!o.hit) { o.hit = 1; if (o.col && R() < .3) pool(o.p, o.col, .16 + R() * .25); } } } if (o.col && (o.drip -= dt) < 0 && o.t < 1.4) { o.drip = .05; M.emit(o.p, t2.set(rnd(.001), rnd(.001), rnd(.001)), .16 + R() * .12, .55, o.col); } }
    M.gun.toCam(o.p, o.m.position); const k = Math.min(1, left / .7); o.m.scale.copy(o.s).multiplyScalar(k); return true;
  });
  D.pools = D.pools.filter(o => { o.t += dt; if (o.t > 26) { kill(o); return false; } M.gun.toCam(o.p, o.m.position); M.lookQ(o.f, o.n, o.m.quaternion); o.m.quaternion.premultiply(S.F.rot ? S.F.b.q : idq); o.m.rotateX(-Math.PI / 2); { const s = o.r * 1.6 * Math.min(1, .35 + o.t * 2.6); o.m.scale.set(s * o.a[0], s * o.a[1], s); } o.m.material.opacity = .95 * Math.min(1, (26 - o.t) / 4); return true; });
}
export function clear() { for (const o of D.dying) o.c.m.removeFromParent(); for (const o of D.parts) o.m.removeFromParent(); D.pools.forEach(kill); D.dying = []; D.parts = []; D.pools = []; }
