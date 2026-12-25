// sentry.js v1.0 - Team Fortress's sentry gun: the original models and sounds, dropped on any world. Up to 10 a world, one every two seconds.
import * as THREE from 'three';
import * as M from './main.js'; import { S, toW, mpx } from './main.js'; import * as snd from './audio.js'; import { label } from './cmd.js'; import { cast } from './sight.js';
const V = THREE.Vector3, QU = THREE.Quaternion, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), qa = new QU(), R = Math.random, Y = new V(0, 1, 0);
export const MAX = 10, WAIT = 2;          // seconds between one and the next
const footing = p => { const g = M.groundAt(p); return mpx.floor ? mpx.floor(p, g) : g; };          // the ground, or whatever stands on it (a ledge in a core, a built floor)
const HP = 180, RANGE = 42, TURN = 3.4, BUILD = 1;
export const L = [];                                                          // every sentry, on whatever world it was left
let grp, hooks, base, gunGeo, gunMat, baseMat, readyAt = 0, shotT = 0, told = 0, tipped = 0, walked = 0; const tracers = []; let ti = 0;
const vol = p => { const d = p.distanceTo(S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos) * 1000; return d < HEAR ? (1 - d / HEAR) ** 2 : 0; }, HEAR = 45;     // beyond HEAR metres a sentry is silent
export const here = () => L.filter(s => s.body === S.F.b);
export const wait = () => Math.max(0, readyAt - S.time);

async function load(name) {
  const [j, tex] = await Promise.all([fetch(`horde/${name}.json`).then(r => r.json()), new THREE.TextureLoader().loadAsync(`horde/${name}.png`)]);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.magFilter = THREE.NearestFilter;
  const frames = j.frames.map(f => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(j.uv, 2)); g.computeVertexNormals(); return g; });
  return { frames, mat: new THREE.MeshStandardMaterial({ map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .28, roughness: .6, metalness: .25, side: THREE.DoubleSide }) };
}
export async function init(scene, h) {
  hooks = h; grp = new THREE.Group(); scene.add(grp);
  const geo = new THREE.CylinderGeometry(.02, .02, 1, 5); geo.rotateX(Math.PI / 2); const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.6, 2.4, .8), transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false });
  for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(geo, mat); m.visible = false; m.frustumCulled = false; grp.add(m); tracers.push({ m, t: 0, a: new V(), b: new V() }); }
  const [b, g] = await Promise.all([load('turrbase'), load('turrgun')]); base = b.frames[0]; baseMat = b.mat; gunGeo = g.frames; gunMat = g.mat;
  return grp;
}

function lean(s) {                                          // stand square on the hill it is on, not level with the planet
  const r = s.p.clone().normalize(), e1 = new V().crossVectors(s.face, r).normalize(), e2 = new V().crossVectors(r, e1), at = (e, k) => { const o = s.p.clone().addScaledVector(e, k / 1000); return o.setLength(footing(o)); };
  const n = at(e1, .6).sub(at(e1, -.6)).cross(at(e2, .6).sub(at(e2, -.6))).normalize(); if (n.dot(r) < 0) n.negate();
  s.up.copy(n); s.fwd.copy(s.face).addScaledVector(n, -s.face.dot(n)).normalize(); s.right.crossVectors(s.fwd, n);
}
export const ready = () => wait() <= 0 && here().length < MAX;
export function model() {                                   // the tripod with the gun on it: a sentry, and the outline of where one will go
  if (!base) return null; const g = new THREE.Group(), tri = new THREE.Mesh(base, baseMat), head = new THREE.Mesh(gunGeo[3], gunMat);
  tri.scale.setScalar(1.15); head.scale.setScalar(1.15); g.add(tri, head); return g;
}
export function spot(aim) {                                 // where the next one goes: where you are looking, never underfoot, behind you, or on another one
  const m = S.man, h = aim?.h || m.h; let at = aim?.p.clone();
  if (!at || t1.copy(at).sub(m.pos).dot(m.h) < .0015) at = m.pos.clone().addScaledVector(m.h, .0024);
  const side = new V().crossVectors(m.h, at).normalize(), mine = here();
  for (const k of [0, 1.8, -1.8, 3.6, -3.6, 5.4, -5.4]) { const p = at.clone().addScaledVector(side, k / 1000); p.setLength(footing(p)); if (!mine.some(s => s.p.distanceTo(p) < .0015)) return { p, h }; }
  return null;
}
export function build(aim) {
  if (!base || S.dead) return; const m = S.man, mine = here();
  if (S.mode !== 'WALK' || S.hop) return hooks.toast('Sentry guns need a world', `Land, step outside, then press ${label('sentry')}.`);
  if (m.air) return hooks.toast('You need your feet on the ground to build');          // on water it floats
  if (mine.length >= MAX) return hooks.toast(`All ${MAX} sentry guns are up`);
  if (wait() > 0) { snd.play('bd_dryfire', .4, .8); return hooks.toast(`Next sentry in ${Math.ceil(wait())} s`); }
  const at = spot(aim); if (!at) return hooks.toast('Not enough room to build here');
  const { p, h } = at;
  const up = p.clone().normalize(), fwd = h.clone().addScaledVector(up, -h.dot(up)).normalize(), root = model(), head = root.children[1];
  grp.add(root);
  L.push({ body: S.F.b, p, up, fwd, face: fwd.clone(), lt: 0, right: new V().crossVectors(fwd, up), yaw: 0, sweep: R() * 6, root, head, hp: HP, age: 0, cool: 0, aim: null, think: 0, frame: 0, flash: 0 });
  readyAt = S.time + WAIT; snd.play('t_set', .8);
  if (!told++) hooks.toast('Sentry gun', 'It shoots anything that floats.');
}

function blow(s, size) {                                    // false when it is already gone
  const i = L.indexOf(s); if (i < 0) return false; L.splice(i, 1); s.root.removeFromParent(); const q = s.p.clone().addScaledVector(s.up, .0008);
  if (s.body === S.F.b) { M.gun.S.boom(q, s.up, size); snd.play('bd_explode1', .7 * size * vol(q) + .03, .9); for (let k = 0; k < 14 * size; k++) M.emit(q, t1.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.012).addScaledVector(s.up, .004), .2 + R() * .4, .8 + R(), [.3, .28, .26]); }
  return true;
}
export function clear(body) { for (const s of L.filter(s => s.body === body)) blow(s, .5); readyAt = 0; }      // a run is over: quietly, and the next one is free
function kill(s) {
  if (!blow(s, 1)) return; if (s.body === S.F.b) hooks.toast('A sentry gun was destroyed');
}
export function hurt(s, n) { s.hp -= n; if (s.hp <= 0) kill(s); }

const muzzle = (s, o) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return o.copy(s.p).addScaledVector(s.up, .00118).addScaledVector(s.fwd, c * .00075).addScaledVector(s.right, n * .00075); };
const chest = (s, o) => o.copy(s.p).addScaledVector(s.up, .001);

export function update(dt, targets, fq) {
  if (!base) return; shotT -= dt;
  if (!tipped && !told && S.mode === 'WALK' && !S.sea && !S.hop && (walked += dt) > 6) { tipped = 1; hooks.toast(`Press ${label('build')} to build`, 'Sentry guns and walls. It works on every planet.'); }
  for (const s of L) {
    s.root.visible = s.body === S.F.b && !!S.F.rot; if (!s.root.visible) continue;
    s.age += dt; const rise = clamp(s.age / BUILD, 0, 1); s.p.setLength(footing(s.p)); if ((s.lt -= dt) <= 0) { s.lt = .5; lean(s); }
    M.gun.toCam(s.p, s.root.position); s.root.position.addScaledVector(toW(s.up, t1), -(1 - rise) * .9);
    M.lookQ(s.fwd, s.up, s.root.quaternion); s.root.quaternion.premultiply(fq);
    if (rise < 1) continue;
    if ((s.think -= dt) <= 0) {                                               // nearest thing it can reach
      s.think = .2; let best = null, d = RANGE / 1000;
      for (const t of targets) { if (t.dead) continue; const k = t.p.distanceTo(s.p); if (k < d && !(mpx.inside && cast(t1.copy(s.p).addScaledVector(s.up, .0012), t.mid ? t2.copy(t.mid) : t2.copy(t.p).addScaledVector(s.up, .0008), mpx.inside) >= 0)) { d = k; best = t; } }          // not at what stands behind a building
      if (best && !s.aim && vol(s.p)) snd.play('t_spot', .5 * vol(s.p));
      s.aim = best;
    }
    const a = s.aim && !s.aim.dead && targets.includes(s.aim) ? s.aim : (s.aim = null);
    let want; if (a) { const d = t1.copy(a.p).sub(s.p); want = Math.atan2(d.dot(s.right), d.dot(s.fwd)); } else { s.sweep += dt * .8; want = Math.sin(s.sweep) * .87; if (R() < dt * .06 && vol(s.p)) snd.play('t_idle', .3 * vol(s.p)); }
    let e = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)); const step = TURN * (a ? 1 : .35) * dt; s.yaw += clamp(e, -step, step);
    s.head.quaternion.setFromAxisAngle(Y, -s.yaw);
    s.cool -= dt; s.flash -= dt;
    if (a && Math.abs(e) < .18 && s.cool <= 0) {
      s.cool = .1; s.frame = (s.frame + 1) % 3; s.head.geometry = gunGeo[3 + s.frame];
      const from = muzzle(s, new V()), to = (a.mid || a.p).clone().add(t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.0006));
      const tr = tracers[ti = (ti + 1) % tracers.length]; tr.a.copy(from); tr.b.copy(to); tr.t = .06; tr.F = s.body;
      if (s.frame === 0) M.gun.S.flash(from, .7);
      if (shotT <= 0) { shotT = .09; if (vol(s.p)) snd.play('t_fire', .32 * vol(s.p), .95 + R() * .1); }
      hooks.hit(a, .8, 'sentry');
    } else if (!a) s.head.geometry = gunGeo[3];
  }
  for (const tr of tracers) {
    if (tr.t <= 0) { tr.m.visible = false; continue; } tr.t -= dt; if (tr.F !== S.F.b) { tr.t = 0; continue; }
    M.gun.toCam(tr.a, t1); M.gun.toCam(tr.b, t2); const len = t1.distanceTo(t2), k = R() * .55; tr.m.visible = true; tr.m.position.lerpVectors(t1, t2, k + .2); tr.m.quaternion.setFromUnitVectors(t3.set(0, 0, 1), t2.sub(t1).normalize()); tr.m.scale.set(1, 1, Math.min(7, len * .35));
  }
}
