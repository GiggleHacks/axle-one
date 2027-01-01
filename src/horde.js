// horde.js v3.0 - floating Rob Heads: contact-only damage (never hurt unless physically touching you), 20 doubling waves (4..2,097,152), spawn far away above ground so you can zoom in and watch them come, persistent per planet when you leave.
import * as THREE from 'three';
import { bleed, gibs as guts } from './blood.js';
import * as M from './main.js'; import { S, toW, mpx, low } from './main.js'; import * as snd from './audio.js'; import * as SG from './sentry.js'; import * as A from './arena.js'; import { label } from './cmd.js'; import { bodies } from './ephem.js'; import { MAG } from './gun.js'; import { MAX_WAVES, KINDS, waveSize, isBoss, pickKind, headHp } from './rules.js'; import * as RN from './run.js'; import { role } from './hive.js';
const V = THREE.Vector3, QU = THREE.Quaternion, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qa = new QU(), m4 = new THREE.Matrix4(), col = new THREE.Color(), R = Math.random, rnd = a => (R() - .5) * 2 * a;
export const ALIENS = true;                                                    // the head is a real person's face; the user confirmed on 2026-12-22 that they agreed. false leaves it out of dist/
const QUIET = /[?&]noaliens/.test(location.search);                             // for the tests of guns and movement, which would otherwise be bitten
const ICHOR = [.3, .75, .2], home = () => S.F.b?.key === 'uranus', lives = () => !QUIET && !/^(Star|$)/.test(S.F.b?.d?.kind || ''), SIZE = .68, IDLE = low ? 9 : 14, ALIVE = low ? 64 : 160, GIBS = low ? 180 : 520;
const FAR_MIN = 210, FAR_MAX = 390;                                            // metres: spawn far off in the open so you can zoom in and watch them coming
export const SOUNDS = ((ALIENS ? 'h_gargle1 h_gargle2 h_gargle3 h_gargle4 h_boom h_splat h_hit h_bite ' : '') + 't_set t_spot t_idle t_fire bd_explode1 bd_explode2 bd_dryfire').split(' ');
export const H = { heads: [], wave: 0, phase: 'idle', t: 0, queue: [], queueLeft: 0, next: null, bearing: 0, body: null };      // queueLeft holds the true doubling count (up to 2,097,152) without OOM
const SAVED = new Map();                                                       // per-planet persisted waves when a pilot leaves
let grp, hud, geo, headMat, gib, gibs = [], gi = 0, flashes = [], rings = [], light, blasts = [], bar, popEl, popT = 0, spawnT = 0, gone = 0;
function pop(t, c = '#eaf5fc', sz = 34, sec = 1.1) { if (!popEl) return; popEl.textContent = t; popEl.style.color = c; popEl.style.fontSize = sz + 'px'; popT = sec; }
const up = p => t4.copy(p).normalize();
const fq = () => S.F.rot ? S.F.b.q : qa.identity();
const eye = o => o.copy(S.man.pos).addScaledVector(up(S.man.pos), .0015);
const vol = (p, reach = 20) => 1 / (1 + p.distanceTo(S.man.pos) * 1000 / reach);
const onFoot = () => S.mode === 'WALK' && !S.hop && !S.dead;
// exact distance from a point to the player's vertical body capsule (feet+0.3m to feet+1.55m), in metres
function bodyDist(p) {
  const u = t4.copy(S.man.pos).normalize();
  const a = t3.copy(S.man.pos).addScaledVector(u, .0003);
  const rel = t1.copy(p).sub(a);
  const h = clamp(rel.dot(u), 0, .00125);
  return rel.addScaledVector(u, -h).length() * 1000;
}

// ---------------------------------------------------------------- loading
async function loadHead() {
  let r = await fetch("horde/head.bin").catch(() => null);
  if (!r || !r.ok) return false;
  let buf = await r.arrayBuffer(), tex = await new THREE.TextureLoader().loadAsync("horde/head.jpg").catch(() => null);
  if (!tex) return false;
  let [nv, nt] = new Uint32Array(buf, 0, 2), pos = new Float32Array(buf, 8, nv * 3), uv = new Float32Array(buf, 8 + nv * 12, nv * 2), idx = new Uint32Array(buf, 8 + nv * 20, nt * 3), g = new THREE.BufferGeometry();
  return g.setAttribute("position", new THREE.BufferAttribute(pos, 3)), g.setAttribute("uv", new THREE.BufferAttribute(uv, 2)), g.setIndex(new THREE.BufferAttribute(idx, 1)), g.computeVertexNormals(), tex.colorSpace = THREE.SRGBColorSpace, tex.anisotropy = 4, geo = g, headMat = new THREE.MeshStandardMaterial({ map: tex, emissive: 16777215, emissiveMap: tex, emissiveIntensity: 0.62, roughness: 0.72, side: THREE.DoubleSide }), true;
}
export async function init(h, world) {
  hud = h, grp = new THREE.Group(), world.scene.add(grp), gib = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: 0.4, emissive: 4199714, emissiveIntensity: 1 }), GIBS), gib.frustumCulled = false, gib.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let c = 0; c < GIBS; c++) gib.setColorAt(c, col.set(16777215)), gib.setMatrixAt(c, m4.makeScale(0, 0, 0)), gibs.push({ t: 0, p: new V(), v: new V(), r: new V(), s: 0, a: 0 });
  grp.add(gib);
  let n2 = new THREE.SphereGeometry(1, 18, 12), o = new THREE.RingGeometry(0.82, 1, 48);
  o.rotateX(-Math.PI / 2);
  let i2 = (c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) {
    let u = new THREE.Mesh(n2, i2(new THREE.Color(4, 2.2, 0.9))), a = new THREE.Mesh(o, i2(new THREE.Color(1.6, 2.6, 2.8)));
    u.visible = a.visible = false, u.frustumCulled = a.frustumCulled = false, grp.add(u, a), flashes.push({ m: u, t: 1, p: new V(), s: 1 }), rings.push({ m: a, t: 1, p: new V(), s: 1 });
  }
  light = new THREE.PointLight(16756832, 0, 40, 1.6), grp.add(light), dom(), RN.init(hud, { over: () => {
    H.body && SAVED.delete(H.body.key), clear(), SG.clear(H.body || S.F.b), gone = S.time + 4;
  }, lost: () => {
    H.body && SAVED.delete(H.body.key), clear(), gone = S.time + 4, hud.toast("The heads got you", "They are drifting back.");
  } });
  let s = await SG.init(world.scene, { toast: (c, u) => hud.toast(c, u), hit: (by, u, h2) => damage(by, u, h2) });
  if (world.hide.push(grp, s), !ALIENS || !await loadHead()) return;
  let r = mpx.drones, drones = mpx.dhit;
  mpx.drones = () => {
    let c = r();
    return H.heads.length ? [...c, ...H.heads] : c;
  }, mpx.dhit = (c, u, n) => {
    if (!c.head) return drones(c, u, n);
    damage(c, { 0: n, 2: 6 * n, 3: 2.5, 5: 2.5, 8: 4, 9: 2.2, 10: 2.2, 11: 5 * n, 12: 20 * n, 13: 4 * n, 14: 3, 15: 14 * n, 16: 1.6, 17: 3, 29: 18 * n }[u] ?? n, "you");
  };
}
function dom() {
  const css = document.createElement('style'); css.textContent = `#horde{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:5;display:none;gap:14px;align-items:center;font:700 13px "JetBrains Mono",monospace;color:#eaf5fc;background:rgba(4,10,18,.72);border:1px solid #1f4a6b;border-radius:8px;padding:7px 14px;white-space:nowrap}
#horde b{color:#ff9a63}#horde button{font:700 12px "JetBrains Mono",monospace;color:#04111c;background:#56f09a;border:0;border-radius:5px;padding:5px 10px;cursor:pointer;pointer-events:auto}#horde button.no{background:#24384a;color:#8fb0c4}
#hpop{position:fixed;left:50%;top:26%;transform:translate(-50%,0);z-index:5;pointer-events:none;font:800 34px "JetBrains Mono",monospace;text-shadow:0 2px 12px #000;opacity:0;white-space:nowrap}
body.touch #horde{top:auto;bottom:170px;font-size:11px;gap:8px}`;
  document.head.append(css);
  bar = document.createElement('div'); bar.id = 'horde'; bar.innerHTML = '<span></span><span></span><button data-a="sentry"></button>'; popEl = Object.assign(document.createElement('div'), { id: 'hpop' }); document.body.append(bar, popEl);
}

// ---------------------------------------------------------------- straight there: ?uranus on the web address
export function drop(key = 'uranus') {
  const b = bodies[key], d = t1.copy(b.loc).negate().normalize().applyQuaternion(b.qInv).clone().add(t2.set(.25, .2, 0)).normalize(), ahead = t3.set(0, 1, 0).addScaledVector(d, -d.y).normalize().clone();
  const hover = r => { const p = d.clone().multiplyScalar(r); A.jump(b, true, p, p.clone().addScaledVector(ahead, .05)); };
  hover(b.R); setTimeout(() => { hover(M.groundAt(d.clone().multiplyScalar(b.R)) + .06); M.act(); H.next = null; let n = 0; const out = setInterval(() => { if (S.mode === 'LANDED') M.act(); if (S.mode === 'WALK' || n++ > 100) clearInterval(out); }, 300); }, 900);
}

// ---------------------------------------------------------------- making heads
function place(dist, angle) {
  const m = S.man, u = up(m.pos).clone(), r = new V().crossVectors(m.h, u).normalize();
  const p = m.pos.clone().addScaledVector(m.h, Math.cos(angle) * dist / 1000).addScaledVector(r, Math.sin(angle) * dist / 1000);
  return p.setLength(M.groundAt(p));
}
function make(p, angry, alt, kind = 'floater', hpOverride = null) {
  const def = KINDS[kind] || KINDS.floater;
  const mat = kind === 'floater' ? headMat : headMat.clone();
  if (kind !== 'floater') { mat.color.setHex(def.tint); mat.emissive.setHex(def.tint); mat.emissiveIntensity = kind === 'boss' ? .85 : .7; }
  const mesh = new THREE.Mesh(geo, mat), s = SIZE * def.size * (.85 + R() * .3); mesh.castShadow = false; mesh.frustumCulled = false; grp.add(mesh);
  const want = alt ?? (kind === 'boss' ? 4.2 : 1.6 + R() * 2.4);
  const h = { head: 1, kind, p: p.clone(), ground: p.clone(), alt: want, want, hp: hpOverride ?? headHp(kind, Math.max(1, H.wave), home()), s, m: mesh, ownMat: kind !== 'floater', angry, ph: R() * 6.28, yaw: R() * 6.28, gt: R() * 5, bite: 0, flinch: 0, kv: new V(), dead: 0, sp: (2.0 + R() * .9) * def.speed * Math.min(2.2, 1 + Math.max(0, H.wave - 1) * .06) };
  h.ground.copy(p); h.p.setLength(M.groundAt(p) + h.alt / 1000); H.heads.push(h); return h;
}
function nextWave() {
  if (H.wave >= MAX_WAVES) { H.phase = 'idle'; H.queueLeft = 0; H.queue = []; pop('ALL 20 WAVES SURVIVED!', '#56f09a', 42, 3.0); return; }
  H.wave++; H.phase = 'fight'; H.bearing = rnd(.45);
  const total = waveSize(H.wave, home());
  H.queue = H.next ? [...H.next] : [];
  H.queueLeft = H.next ? H.next.length : total;
  H.next = null; spawnT = 0;
  const record = RN.wave(H.wave);
  pop(record ? `WAVE ${H.wave}/${MAX_WAVES} · ${total.toLocaleString('en-US')} · RECORD` : `WAVE ${H.wave}/${MAX_WAVES} · ${total.toLocaleString('en-US')}`, record ? '#ffce54' : '#ff9a63', record ? 36 : 42, 2.2);
  snd.play('h_gargle3', .8, .6);
}
function clear() { for (const h of H.heads) { h.m.removeFromParent(); if (h.ownMat) h.m.material.dispose(); } H.heads.length = 0; blasts.length = 0; H.phase = 'idle'; H.wave = 0; H.queue = []; H.queueLeft = 0; H.next = null; }
function stash(b) {
  if (!b || (!H.heads.length && H.phase === 'idle')) return;
  SAVED.set(b.key, {
    wave: H.wave, phase: H.phase, t: H.t, queueLeft: H.queueLeft, queue: [...H.queue], bearing: H.bearing,
    heads: H.heads.slice(0, ALIVE).map(h => ({ p: h.p.toArray(), alt: h.alt, want: h.want, hp: h.hp, angry: h.angry, kind: h.kind })),
  });
}
function restore(b) {
  const s = b && SAVED.get(b.key); if (!s || !geo) return false;
  SAVED.delete(b.key);
  H.wave = s.wave; H.phase = s.phase; H.t = s.t; H.queueLeft = s.queueLeft; H.queue = s.queue || []; H.bearing = s.bearing || 0;
  for (const h of s.heads) make(new V(...h.p), h.angry, h.alt, h.kind || 'floater', h.hp);
  return true;
}
function leave() {
  if (H.body && (H.heads.length || H.phase !== 'idle')) stash(H.body);      // keep the wave alive on that planet if someone lands back
  if (RN.RUN.on) RN.end('left');
  if (H.heads.length || H.wave || H.phase !== 'idle') clear();
}
function provoke(h) { if (h.angry) return; h.angry = 1; snd.play('h_hit', .5 * vol(h.p) + .05, .8 + R() * .3); }

// ---------------------------------------------------------------- runs
export function start(w = 1, kinds = null) { if (H.body) SAVED.delete(H.body.key); clear(); RN.begin(); H.wave = Math.max(0, Math.min(MAX_WAVES - 1, w - 1)); H.next = Array.isArray(kinds) ? kinds : null; H.phase = 'pause'; H.t = 2; gone = 0; S.hp = 100; S.bit = 0; M.gun.n = [...MAG]; }
export function again() { if (!RN.showing() || !onFoot() || S.hush) return false; start(); return true; }
export function died() { RN.end('death'); }

// ---------------------------------------------------------------- hurting and bursting
export function damage(o, n, by) {
  if (!o?.head) { if (by === 'sentry') dsentry(o, n); return; } if (o.dead || !(n > 0) || RN.paused()) return;
  o.hp -= n; o.flinch = .18; provoke(o);
  const push = t1.copy(o.p).sub(by === 'you' ? S.man.pos : o.p).normalize(); o.kv.addScaledVector(push, Math.min(6, n * 1.6)); bleed(o.p, ICHOR, push.clone(), .9);
  if (o.hp <= 0) burst(o, by);
  else if (by === 'you' && R() < .5) snd.play('h_hit', .45 * vol(o.p) + .05, 1 + rnd(.2));
}
let dsT = new Map(); function dsentry(o, n) { const k = (dsT.get(o) || 0) + n; if (k >= 6) { mpx.dhit(o, 9, 1); dsT.set(o, 0); } else dsT.set(o, k); }

function burst(h, by) {
  h.dead = 1; h.m.removeFromParent(); if (h.ownMat) h.m.material.dispose(); const i = H.heads.indexOf(h); if (i >= 0) H.heads.splice(i, 1);
  const u = up(h.p).clone(), v = vol(h.p, 30), near = h.p.distanceTo(S.man.pos) * 1000;
  const mine = by === 'you' || by === 'boon' || by === 'chain';
  if (!RN.RUN.on && onFoot() && !S.hush && role(S.F.b?.key) !== 'silent') { RN.begin(); H.phase = 'pause'; H.t = 2.5; }
  RN.popped(mine); const c = RN.RUN.combo;
  if (mine && c > 1) pop(`x${c}${c >= 12 ? '  GARGLE APOCALYPSE' : c >= 8 ? '  HEAD HURRICANE' : c >= 5 ? '  SPLATTERFEST' : ''}`, c >= 8 ? '#ff5ad0' : c >= 5 ? '#ffce54' : '#eaf5fc', Math.min(58, 28 + c * 3));
  snd.play('h_boom', .85 * v + .06, .9 + R() * .3); snd.play('h_splat', .8 * v + .04, .8 + R() * .5); if (R() < .35) snd.play(R() < .5 ? 'bd_explode1' : 'bd_explode2', .25 * v, 1.3);
  S.shake = Math.max(S.shake, 1.5 / (1 + near / 8));
  const f = flashes[gi % flashes.length], r = rings[gi % rings.length]; f.t = r.t = 0; f.p.copy(h.p); r.p.copy(h.p); f.s = h.s * 3.8; r.s = h.s * 11;
  light.userData.p = h.p.clone(); light.intensity = 60;
  M.gun.S.boom(h.p, u, h.s * 1.7); guts(h.p, ICHOR, null, Math.max(.9, h.s * 1.3));
  const skin = [0xd98a72, 0x2a1a14, 0x9a2338, 0x56f09a, 0xc13fd0];
  for (let k = 0, n = low ? 14 : 34; k < n; k++) { const g = gibs[gi = (gi + 1) % GIBS]; g.t = 2.2 + R() * 2; g.p.copy(h.p).add(t1.set(rnd(.4), rnd(.5), rnd(.4)).multiplyScalar(h.s / 1000)); g.v.set(rnd(1), rnd(1), rnd(1)).normalize().multiplyScalar(4 + R() * 11).addScaledVector(u, 3 + R() * 6).addScaledVector(h.kv, .5); g.r.set(rnd(9), rnd(9), rnd(9)); g.a = 0; g.s = (k < 5 ? .26 : .08 + R() * .12) * h.s * 1.6; gib.setColorAt(gi, col.set(skin[k < 5 ? k % 2 : Math.floor(R() * skin.length)])); }
  gib.instanceColor.needsUpdate = true;
  for (let k = 0; k < 6; k++) M.emit(h.p, t1.set(rnd(1), rnd(1), rnd(1)).multiplyScalar(.012), .25 + R() * .5, .6 + R() * .6, R() < .5 ? [.3, .9, .55] : [.75, .2, .35]);
  blasts.push({ t: S.time + .09 + R() * .06, p: h.p.clone(), by });
}

// ---------------------------------------------------------------- every frame
function think(h, dt) {
  const m = S.man, u = up(h.p).clone(), me = eye(t2), dMe = h.p.distanceTo(me) * 1000;
  const going = S.time > h.until;
  if (!h.angry && dMe < 5) h.p.addScaledVector(t4.copy(h.p).sub(me).normalize(), (5 - dMe) * dt * 2 / 1000);
  let goal = null, speed = 0, sentry = null;
  if (!h.angry && !going && onFoot() && dMe > 7) { goal = me; speed = 1.3; }
  if (h.angry && !going) {
    let best = onFoot() ? dMe : 1e9; if (onFoot()) goal = me;
    for (const s of SG.here()) { const d = h.p.distanceTo(s.p) * 1000; if (d < best * .6) { best = d; sentry = s; goal = t3.copy(s.p).addScaledVector(s.up, .0011); } }
    speed = h.sp * (best > 110 ? 4.2 : best > 40 ? 2.4 : best < 12 ? 1.45 : 1);
  }
  const flat = t1;
  if (goal) { flat.copy(goal).sub(h.p); flat.addScaledVector(u, -flat.dot(u)).normalize(); h.face = (h.face || new V()).lerp(flat, Math.min(1, dt * 4)); if (h.bite <= .6) h.p.addScaledVector(flat, speed * dt / 1000); h.p.addScaledVector(t4.set(0, 0, 0).crossVectors(flat, u), Math.sin(S.time * 1.7 + h.ph) * 1.4 * dt / 1000); h.want = Math.max(1.2, (goal.length() - M.groundAt(goal)) * 1000 + Math.sin(S.time * 2 + h.ph) * .5); }
  else { h.yaw += rnd(1) * dt * 2; const side = t3.set(1, 0, 0).addScaledVector(u, -u.x).normalize(), fw = t2.crossVectors(u, side); flat.copy(side).multiplyScalar(Math.cos(h.yaw)).addScaledVector(fw, Math.sin(h.yaw)); h.face = (h.face || new V().copy(flat)).lerp(flat, Math.min(1, dt)); h.p.addScaledVector(flat, .5 * dt / 1000); }
  for (const o of H.heads) { if (o === h) continue; const d = h.p.distanceTo(o.p) * 1000, min = (h.s + o.s) * 1.05; if (d < min && d > .001) h.p.addScaledVector(t4.copy(h.p).sub(o.p).normalize(), (min - d) * dt * 3 / 1000); }
  h.p.addScaledVector(h.kv, dt / 1000); h.kv.multiplyScalar(Math.exp(-dt * 5));
  if (going) h.alt += dt * (2 + (S.time - h.until) * 3); else h.alt += (h.want - h.alt) * Math.min(1, dt * 2.2);
  h.p.setLength(M.groundAt(h.p) + Math.max(.9, h.alt) / 1000);
  h.bite -= dt; h.flinch -= dt;
  // Rob Heads deal ZERO damage unless physically touching you (or a sentry).
  if (h.angry && !going && h.bite <= 0) {
    if (sentry && h.p.distanceTo(sentry.p) * 1000 < h.s * .9 + .55) { h.bite = 1.3; SG.hurt(sentry, 18); snd.play('h_bite', .6 * vol(h.p), 1.2); }
    else if (onFoot() && bodyDist(h.p) <= h.s * .88 + .28) { h.bite = 1.4; bitten(h); }
  }
}
function bitten(h) {
  if (S.god) return;
  snd.play('h_bite', .9, .9 + R() * .25); snd.play('bump', .6, .7); h.kv.addScaledVector(t1.copy(h.p).sub(S.man.pos).normalize(), 7); RN.bite(h.kind === 'boss' ? 24 : 8 + Math.min(14, Math.max(0, H.wave - 5) * 1.2));
}
function draw(h, f) {
  M.gun.toCam(h.p, h.m.position); const u = up(h.p).clone(), look = t1.copy(h.face || u);
  if (onFoot()) look.copy(eye(t2)).sub(h.p).normalize();
  M.lookQ(look, u, h.m.quaternion); h.m.quaternion.premultiply(f);
  h.m.rotateZ(Math.sin(S.time * 1.9 + h.ph) * .16); h.m.rotateX(Math.sin(S.time * 2.6 + h.ph) * .1 + (h.flinch > 0 ? h.flinch * 2.5 : 0));
  const g = 1 + Math.sin(S.time * 17 + h.ph) * .025 * (h.angry ? 2 : 1), k = h.s * (h.flinch > 0 ? 1 + h.flinch : 1); h.m.scale.set(k / g, k * g, k);
}
function effects(dt, f) {
  let live = 0; for (let i = 0; i < gibs.length; i++) { const g = gibs[i];
    if (g.t <= 0) continue; live = 1; g.t -= dt; if (g.t <= 0) { gib.setMatrixAt(i, m4.makeScale(0, 0, 0)); continue; }
    const u = up(g.p); g.v.addScaledVector(u, -(S.F.b.g || 1) * dt); g.p.addScaledVector(g.v, dt / 1000); g.a += dt;
    const floor = M.groundAt(g.p) + g.s / 2000; if (g.p.length() < floor) { g.p.setLength(floor); const d = g.v.dot(u); g.v.addScaledVector(u, -d * 1.35).multiplyScalar(.55); g.r.multiplyScalar(.5); }
    const s = g.s * Math.min(1, g.t * 2); M.gun.toCam(g.p, t1); m4.makeRotationFromEuler(new THREE.Euler(g.r.x * g.a, g.r.y * g.a, g.r.z * g.a)); m4.scale(t2.set(s, s * .7, s * 1.2)); m4.setPosition(t1); gib.setMatrixAt(i, m4);
  }
  if (live) gib.instanceMatrix.needsUpdate = true;
  for (const x of flashes) { if (x.t >= .22) { x.m.visible = false; continue; } x.t += dt; const k = x.t / .22; x.m.visible = true; M.gun.toCam(x.p, x.m.position); x.m.scale.setScalar(x.s * (.35 + k)); x.m.material.opacity = Math.max(0, 1 - k) ** 1.5; }
  for (const x of rings) { if (x.t >= .45) { x.m.visible = false; continue; } x.t += dt; const k = x.t / .45; x.m.visible = true; M.gun.toCam(x.p, x.m.position); M.lookQ(t1.copy(S.man.h), up(x.p), x.m.quaternion); x.m.quaternion.premultiply(f); x.m.scale.setScalar(x.s * Math.sqrt(k)); x.m.material.opacity = Math.max(0, 1 - k) * .7; }
  if (light.intensity > 0) { light.intensity = Math.max(0, light.intensity - dt * 260); if (light.userData.p) M.gun.toCam(light.userData.p, light.position); }
}
export function update(dt) {
  if (!gib || (ALIENS && !geo)) return;
  if (H.body !== S.F.b) { leave(); H.body = S.F.b; if (H.body && S.navAlt <= 1.5) restore(H.body); }
  const at = ALIENS && lives() && S.F.rot, down = at && (S.mode === 'WALK' || S.navAlt < .5), f = fq().clone();
  if (!at || S.navAlt > 1.5) leave();
  else if (down && H.phase === 'idle' && !H.heads.length && SAVED.has(H.body.key)) restore(H.body);
  RN.tick(dt); const still = RN.paused();
  if (at && down && !still && S.time > gone) {
    if (S.mode === 'WALK' && H.phase === 'idle' && !H.heads.length && !RN.showing() && !S.hush && !(S.under > 5) && role(S.F.b?.key) !== 'silent') { for (let i = 0, n = home() ? IDLE : low ? 3 : 5; i < n; i++) make(place(i < 5 ? 18 + i * 6 : 36 + R() * 110, i < 5 ? rnd(.5) : rnd(3.14)), 0); hud.hint('heads', 'You are not alone', `Shoot one and the others will notice. ${label('sentry')} drops a sentry gun.`); }
    if (S.mode === 'WALK' && H.phase === 'pause' && (H.t -= dt) <= 0) { for (const h of H.heads) if (h.p.distanceTo(S.man.pos) * 1000 < 45) provoke(h); nextWave(); }
    if (H.phase === 'fight') {
      spawnT -= dt;
      if (H.queueLeft > 0 && spawnT <= 0 && H.heads.length < ALIVE) {
        spawnT = Math.max(.08, .48 - H.wave * .025);
        const burst = Math.min(H.queueLeft, Math.min(10, ALIVE - H.heads.length));
        for (let k = 0; k < burst; k++) {
          let kind = H.queue.length ? H.queue.shift() : (isBoss(H.wave) && H.queueLeft === waveSize(H.wave, home()) ? 'boss' : pickKind(H.wave, R));
          if (!KINDS[kind]) kind = 'floater';
          H.queueLeft--;
          // Spawn far away in an approaching front above ground so you can zoom in and watch them come.
          const ang = H.bearing + rnd(.55), d = FAR_MIN + R() * (FAR_MAX - FAR_MIN);
          make(place(d, ang), 1, kind === 'boss' ? 4.4 : 2.0 + R() * 3.5, kind);
        }
      } else if (H.queueLeft <= 0 && !H.heads.some(h => h.angry)) {
        if (H.wave >= MAX_WAVES) { H.phase = 'idle'; pop('ALL 20 WAVES SURVIVED!', '#56f09a', 42, 3.0); snd.play('ev_clear', .8); }
        else { H.phase = 'pause'; H.t = 4.5; pop(`WAVE ${H.wave} CLEARED`, '#56f09a', 40, 2.2); snd.play('h_gargle2', .5, .5); }
      }
    }
  }
  for (const h of [...H.heads]) {
    if (!H.heads.includes(h)) continue;
    if (!still) { if (h.p.distanceTo(S.man.pos) > 1.1 && S.mode === 'WALK') { h.p.copy(place(FAR_MIN + R() * (FAR_MAX - FAR_MIN), H.bearing + rnd(.6))); h.p.setLength(M.groundAt(h.p) + Math.max(1.4, h.alt) / 1000); } think(h, dt); if (!H.heads.includes(h)) continue; }
    draw(h, f);
  }
  blasts = blasts.filter(b => { if (still || b.t > S.time) return true; const by = b.by === 'you' || b.by === 'chain' ? 'chain' : b.by === 'boon' ? 'boon' : 'schain'; for (const h of [...H.heads]) if (h.p.distanceTo(b.p) * 1000 < 3.1) damage(h, 3, by); return false; });
  effects(dt, f);
  SG.update(dt, (still ? mpx.drones().filter(o => !o.head) : H.heads.length ? [...mpx.drones()] : mpx.drones()).filter(o => !o.tame), f);
  interfaceUpdate(dt, at);
}
let last = ''; function interfaceUpdate(dt, at) {
  if (popT > 0) popT -= dt; popEl.style.opacity = popT > 0 ? Math.min(1, popT * 3) : 0; popEl.style.transform = `translate(-50%,0) scale(${1 + Math.max(0, popT - .7) * .8})`;
  const n = SG.here().length, show = S.ui && (S.mode === 'WALK' && !S.hop && (at || n > 0 || M.touch)); const w = Math.ceil(SG.wait()), left = H.queueLeft + H.heads.filter(h => h.angry).length, best = RN.RUN.on ? RN.bestWave() : 0;
  const a = !at ? '' : H.phase === 'fight' ? `WAVE <b>${H.wave}/${MAX_WAVES}</b>${best ? ` · best <b>${best}</b>` : ''}` : H.phase === 'pause' ? 'More are coming…' : home() ? 'Heads everywhere' : 'Heads about', c = at ? `${H.phase === 'fight' ? `<b>${left.toLocaleString('en-US')}</b> left · ` : ''}Popped <b>${RN.RUN.kills}</b>` : '', btn = n >= SG.MAX ? `SENTRIES ${n}/${SG.MAX}` : w > 0 ? `SENTRY ${n}/${SG.MAX} · ${w}s` : `${M.touch ? '' : `[${label('sentry')}] `}DROP SENTRY ${n}/${SG.MAX}`;
  const key = [show, a, c, btn].join(); if (key === last) return; last = key; bar.style.display = show ? 'flex' : 'none'; const [s1, s2, b] = bar.children; s1.innerHTML = a; s2.innerHTML = c; s1.style.display = a ? '' : 'none'; s2.style.display = c ? '' : 'none'; b.textContent = btn; b.classList.toggle('no', w > 0 || n >= SG.MAX);
}
