// twists.js v1.0 - the tricks a core can play, each named in a definition's twists list: { use: 'wind', ...options }. A twist is made once per core and gives back { update(), step?(), shot?(s, dmg, at) }.
// ctx is what index.js offers, see README.md. Places are the chamber's: metres from its middle, as the content lies (turning it over is done for you).
import * as THREE from 'three';
import * as A from './art.js';
import { rng } from './rules.js';
const V = THREE.Vector3, TAU = Math.PI * 2, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep;
const onShell = (R, r, v = new V()) => { do v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .1); return v.normalize().multiplyScalar(R); };
export const TWIST = {
  // gusts out of the middle: you, the dust and the rockets all curve away
  wind(x, { period = 12, dur = 4, speed = 7, sound } = {}) {
    let next = -1, end = 0; const dir = new V(), m = x.me, R = x.rng;
    return { update() {
      if (next < 0 || Math.abs(next - x.t) > period * 2) next = x.t + period * .5;
      if (x.t > next) { next = x.t + period * (.7 + R() * .6); end = x.t + dur; const a = Math.atan2(m.z, m.x) + (R() < .5 ? 1 : -1) * (.9 + R() * .7); dir.set(Math.cos(a), 0, Math.sin(a)); if (sound && m.inside) x.sound(sound, null, { v: .8 }); }
      const k = x.t < end ? Math.sin((end - x.t) / dur * Math.PI) : 0; x.windNow.copy(dir).multiplyScalar(k * speed); if (k > 0 && m.inside && !(m.x > x.R - 18 && Math.abs(m.z) < 8)) { x.push(dir.x * k * speed * x.dt, 0, dir.z * k * speed * x.dt); x.shake(.25 * k); }
    } };
  },
  // a standing wind round the outside: get into it and it flings you round
  windloop(x, { radius = .78, width = 9, height = .2, speed = 30, sound } = {}) {
    let was = false; return { update() { const m = x.me, d = Math.hypot(m.x, m.z), on = m.inside && Math.abs(d - radius * x.R) < width && Math.abs(m.y) < height * x.R; if (on) { x.push(-m.z / d * speed * x.dt, 0, m.x / d * speed * x.dt); if (!was && sound) x.sound(sound, null, { v: .7 }); } was = on; } };
  },
  // geysers, bubbles and springy caps: step on one and up you go
  pads(x, { list = [], power = 14, style = 'geyser', period = 0, color = '#bfefff', sound } = {}) {
    const L = list.map(([a, b, c], i) => { const g = new THREE.Mesh(style === 'bubble' ? new THREE.SphereGeometry(2.2, 18, 12) : style === 'mushroom' ? new THREE.SphereGeometry(2.8, 18, 8, 0, TAU, 0, Math.PI / 2) : new THREE.CylinderGeometry(2.4, 2.9, .7, 20), A.mat(x.U, color, { glow: .6, alpha: style === 'bubble' ? .35 : 1 })), jet = style === 'geyser' ? A.beam(color, 1.1) : null; g.position.set(a * x.R, b * x.R, c * x.R); x.content.add(g); if (jet) x.content.add(jet); return { g, jet, p: g.position, up: 0, off: i * 1.7, cool: 0 }; });
    const fire = (o, near) => { o.up = 1; if (near) x.launch(power); if (sound) x.sound(sound, o.p, { v: .8 }); };
    return { erupt() { for (const o of L) { const d = Math.hypot(x.me.x - o.p.x, x.me.z - o.p.z); fire(o, x.me.inside && d < 4 && Math.abs(x.me.y - o.p.y) < 5); } }, update() {
      for (const o of L) { const m = x.me, near = m.inside && Math.hypot(m.x - o.p.x, m.z - o.p.z) < 2.6 && Math.abs(m.y - o.p.y) < 2; o.cool -= x.dt; if (near && o.cool <= 0 && !period) { o.cool = 1.2; fire(o, true); } if (period && (x.t + o.off) % period < x.dt) fire(o, near); o.up = Math.max(0, o.up - x.dt * 1.4); o.g.scale.setScalar(1 + .12 * Math.sin(x.t * 3 + o.off) + o.up * .25); if (o.jet) { o.jet.visible = o.up > 0; A.aim(o.jet, o.p, { x: o.p.x, y: o.p.y + 16 * o.up, z: o.p.z }); o.jet.material.opacity = o.up * .7; } }
    } };
  },
  heartbeat(x, { bpm = 50, depth = .3, sound } = {}) {
    let last = -1; return { update() { const b = x.t * bpm / 60, k = b % 1, p = Math.exp(-k * 9) + Math.exp(-((k - .28 + 1) % 1) * 11) * .6; x.light(1 + depth * (p - .25)); if (Math.floor(b) !== last) { last = Math.floor(b); if (sound && x.me.inside) x.sound(sound, x.zero, { v: .6, ref: x.R }); } } };
  },
  ice(x, { k = .96 } = {}) { return { update() { if (x.me.inside && x.me.onFloor) x.slip(k); } }; },
  // things hung in the air that answer when they are shot: chime, lantern, crystal, bubble
  shootables(x, { kind = 'chime', n = 24, r = 1.4, rr = .55, y = .15, color = '#bfefff', sound, limit = 6 } = {}) {
    const R = x.rng, geo = kind === 'lantern' ? new THREE.SphereGeometry(r, 12, 10) : kind === 'bubble' ? new THREE.SphereGeometry(r * 2, 16, 12) : new THREE.OctahedronGeometry(r, 0).scale(.6, 1.6, .6); let dim = 1, popped = 0;
    const L = Array.from({ length: n }, (_, i) => {
      const a = i / n * TAU, d = rr * x.R * (.7 + R() * .5), g = new THREE.Mesh(geo, A.mat(x.U, color, { glow: 1.1, alpha: kind === 'bubble' ? .4 : 1, grain: .2 })), o = { g, i, y0: (y + (R() - .5) * .5) * x.R, x0: Math.cos(a) * d, z0: Math.sin(a) * d, lit: 0, gone: 0 }; g.position.set(o.x0, o.y0, o.z0); x.content.add(g);
      o.t = x.target({ pos: g.position, r: r * (kind === 'bubble' ? 2.2 : 1.4), onShot() {
        if (o.gone || x.t < o.lit) return; o.lit = x.t + .35; if (sound) x.sound(sound, g.position, { v: .7, rate: .7 + (i % 8) / 8, vary: 0 });
        if (kind === 'lantern') { o.gone = 1e9; g.material.uniforms.uGlow.value = .03; dim = Math.max(.25, dim - .75 / n); if (R() < .25) x.wake(1, g.position); } else if (kind === 'bubble') { o.gone = x.t + 14; g.visible = false; if (++popped >= limit) { popped = 0; x.wake(3, g.position); } } else if (kind === 'crystal') for (const q of L) if (q !== o && q.g.position.distanceTo(g.position) < x.R * .25) q.lit = x.t + .1 + q.g.position.distanceTo(g.position) * .01;
      } });
      return o;
    });
    return { update() {
      if (kind === 'lantern') x.light(dim);
      for (const o of L) { if (o.gone && x.t > o.gone) { o.gone = 0; o.g.visible = true; } o.g.position.y = o.y0 + Math.sin(x.t * .7 + o.i) * (kind === 'bubble' ? 3 : .8); o.g.rotation.y = x.t * .3 + o.i; o.g.scale.setScalar(x.t < o.lit ? 1.35 : 1); o.t.off = !!o.gone && kind !== 'lantern'; }
    } };
  },
  // the thing in the middle is a mirror: shots break on it into light that runs round the walls
  mirror(x, { rays = 12, color = '#cfe8ff', sound } = {}) {
    const R = x.rng, L = Array.from({ length: rays }, () => { const b = A.beam(color, .16); b.visible = false; x.content.add(b); return { b, t: 0 }; }); let wait = 0;
    return { shot(s, dmg, at) { if (s.tag !== 'heart' || x.t < wait) return; wait = x.t + .12; const d = new V(), to = new V(); for (const o of L) { onShell(1, R, d); if (d.dot(at) < 0) d.negate(); to.copy(d).multiplyScalar(x.R * .98); A.aim(o.b, at, to); o.t = 1; o.b.visible = true; } if (sound) x.sound(sound, at, { v: .8, ref: x.R }); x.flare(.7); },
      update() { for (const o of L) if (o.b.visible) { o.t -= x.dt * 1.6; o.b.material.opacity = Math.max(0, o.t); if (o.t <= 0) o.b.visible = false; } } };
  },
  // a ring of light that sweeps the chamber: jump it. from: 'heart' sends one only when the middle is shot
  sweep(x, { period = 9, height = .8, hurt = 12, launch = 0, color = '#40ff90', sound, from = null } = {}) {
    const g = new THREE.Mesh(new THREE.TorusGeometry(x.R * .9, .35, 6, 120).rotateX(Math.PI / 2), A.glowMat(color, .8)); g.visible = false; x.content.add(g); let start = from ? -1 : period, hit = false, was = 0;
    return { shot(s) { if (from === 'heart' && s.tag === 'heart' && x.t > start + 4) this.fire(); }, fire() { start = x.t; hit = false; if (sound) x.sound(sound, null, { v: .9 }); }, update() {
      if (!from && x.t > start + period) this.fire(); const k = start < 0 ? 2 : (x.t - start) / 3.2; g.visible = k <= 1; if (!g.visible) return; const y = (k * 2 - 1) * height * x.R; g.position.y = y;
      const m = x.me; if (!hit && m.inside && (m.y - y) * (was - y) <= 0 && x.t - start > .1) { hit = true; if (hurt) x.hurt(hurt); if (launch) x.launch(launch); } was = m.y;
    } };
  },
  // hanging veils that swallow sound and shapes
  curtains(x, { n = 9, color = '#cfd8e8', w = 26, h = 34, rr = .5 } = {}) {
    const R = x.rng, L = Array.from({ length: n }, (_, i) => { const a = i / n * TAU, o = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 24, 1), A.mat(x.U, color, { alpha: .34, glow: .12, grain: .8, side: THREE.DoubleSide })); const p = o.geometry.attributes.position; for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin(p.getX(k) * .9 + i) * 1.2); o.position.set(Math.cos(a) * rr * x.R, (R() - .5) * x.R * .5, Math.sin(a) * rr * x.R); o.rotation.y = -a + Math.PI / 2 + (R() - .5); x.content.add(o); return o; }); let was = false; const v = new V();
    return { update() { let inn = false; if (x.me.inside) for (const o of L) { o.updateMatrix(); v.set(x.me.x, x.me.y + 1, x.me.z).sub(o.position).applyQuaternion(o.quaternion.clone().invert()); if (Math.abs(v.x) < w / 2 && Math.abs(v.y) < h / 2 && Math.abs(v.z) < 4) inn = true; } if (inn !== was) x.muffle(was = inn); } };
  },
  // two halves: one burning, one frozen. axis: which side of the middle is the hot one ('x', 'z', '-x', '-z')
  split(x, { axis = 'z', hot = '#ff7a20', cold = '#304a8a', heat = .6, coldSlow = .6, hotName = 'Into the furnace', hotText = 'The heat hits like a wall.', coldName = 'Into the dark', coldText = 'Frost. Your boots drag.' } = {}) {
    const n = new V(); n[axis.at(-1)] = axis[0] === '-' ? -1 : 1; x.U.uSplit.value = 1; x.U.uHot.value.set(hot); x.U.uCold.value.set(cold); let side = 0;
    return { update() { x.world(n, x.U.uSplitN.value, true); x.world(x.zero, x.U.uSplitP.value); const m = x.me; if (!m.inside) return; const s = m.x * n.x + m.z * n.z; if (s > 3) x.drain(heat); else if (s < -3 && m.onFloor) x.slow(coldSlow); const now = Math.sign(s); if (now !== side && Math.abs(s) > 3) { if (side) x.toast(now > 0 ? hotName : coldName, now > 0 ? hotText : coldText); side = now; } } };
  },
  tilt(x, { amp = .14, period = 17 } = {}) { return { update() { if (x.me.inside) x.roll(Math.sin(x.t * TAU / period) * amp); } }; },
  particles(x, { kind = 'dust', n = 300, speed = .2, dir = null, color = '#aaaaaa', size } = {}) {
    const D = { dust: [[.3, -.2, .1], 1], snow: [[.2, -1, .1], 1.6], spores: [[0, .3, 0], 1.8], rain: [[1, -.25, 0], 1.1], sparks: [[0, 1, 0], 1.4], bubbles: [[0, 1, 0], 2.4] }[kind] || [[0, -1, 0], 1], o = A.motes(x.U, n, x.R, color, { speed, dir: dir || D[0], size: size || D[1], seed: x.def.key + kind }); x.content.add(o);
    return { update() { o.material.uniforms.uT.value = x.t; } };
  },
  // rings of dust round the middle that hang dead still unless you move fast
  stillDust(x, { rings = 3, n = 240, color = '#d8d8e4' } = {}) {
    const R = x.rng, L = Array.from({ length: rings }, (_, i) => { const r = x.R * (.34 + i * .15), P = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const a = k / n * TAU, d = r + (R() - .5) * 5; P.set([Math.cos(a) * d, (R() - .5) * 2.4, Math.sin(a) * d], k * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color, size: .28, transparent: true, opacity: .75, depthWrite: false })); o.rotation.set((R() - .5) * .5, 0, (R() - .5) * .5); o.frustumCulled = false; x.content.add(o); return { o, s: (i % 2 ? -1 : 1) * (.14 + R() * .1) }; });
    let k = 0; return { rate: () => k, update() { k += (sm(x.me.speed, .6, 3.5) - k) * Math.min(1, x.dt * 4); for (const { o, s } of L) o.rotateY(s * k * x.dt); } };
  },
  // near weightless: every shot kicks you back
  recoil(x, { strength = 4 } = {}) { const v = new V(); return { update() { if (x.me.inside && x.firing) x.kick(strength * x.dt); } }; },
  tornado(x, { n = 4, color = '#d9785a', r = .45, h = 26, points = 260 } = {}) {
    const R = x.rng, L = Array.from({ length: n }, (_, i) => { const P = new Float32Array(points * 3); for (let k = 0; k < points; k++) { const t = R(), a = R() * TAU, w = 1 + t * t * 5.5 + R(); P.set([Math.cos(a) * w, t * h, Math.sin(a) * w], k * 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ color, size: .5, transparent: true, opacity: .55, depthWrite: false })); o.frustumCulled = false; x.content.add(o); return { o, a: i / n * TAU }; });
    return { update() { for (const q of L) { const a = q.a + x.t * .06, d = r * x.R * (1 + .25 * Math.sin(x.t * .13 + q.a * 3)); q.o.position.set(Math.cos(a) * d, x.floor, Math.sin(a) * d); q.o.rotation.y = -x.t * 3; const m = x.me; if (m.inside && Math.hypot(m.x - q.o.position.x, m.z - q.o.position.z) < 4.5 && m.y - x.floor < h) x.launch(7); } } };
  },
  // great sparks jumping between the walls and the middle
  arcs(x, { n = 5, hurt = 8, color = '#ffd070', every = 1.6, sound } = {}) {
    const R = x.rng, L = Array.from({ length: n }, () => { const seg = Array.from({ length: 7 }, () => { const b = A.beam(color, .1); b.visible = false; x.content.add(b); return b; }); return { seg, t: 0 }; }); let next = 1, i = 0; const a = new V(), b = new V(), p = new V(), q = new V();
    return { update() {
      if (x.t > next) { next = x.t + every * (.4 + R()); const o = L[i++ % n]; o.t = .45; onShell(x.R * .97, R, a); onShell(x.R * .3, R, b); p.copy(a); o.seg.forEach((s, k) => { q.copy(a).lerp(b, (k + 1) / 7); if (k < 6) q.add(new V(R() - .5, R() - .5, R() - .5).multiplyScalar(x.R * .08)); A.aim(s, p, q); s.visible = true; p.copy(q); });
        const m = x.me; if (m.inside) { const d = new V().subVectors(b, a), k = clamp(new V(m.x, m.y + 1, m.z).sub(a).dot(d) / d.lengthSq(), 0, 1); if (d.multiplyScalar(k).add(a).distanceTo(q.set(m.x, m.y + 1, m.z)) < 5) x.hurt(hurt); if (sound) x.sound(sound, d, { v: .6, ref: 30 }); } }
      for (const o of L) if (o.t > 0) { o.t -= x.dt; for (const s of o.seg) { s.visible = o.t > 0; s.material.opacity = Math.max(0, o.t * 2) * (.6 + R() * .4); } }
    } };
  },
  // old carvings on the walls that wake when there is a fight
  lichen(x, { n = 50, color = '#ffb347' } = {}) {
    const R = x.rng, mats = A.glowMat(color, .05), geo = new THREE.BufferGeometry(), P = []; const g = [[0, 0, .2, 1], [.3, .7, 1, 1], [.3, .35, .8, .5], [.6, 0, .75, .65], [-.4, .1, -.2, .6], [-.6, .6, -.1, .75]];
    const u = new V(), e1 = new V(), e2 = new V(), Y = new V(0, 1, 0);
    for (let i = 0; i < n; i++) { onShell(1, R, u); if (u.x > .95) continue; e1.crossVectors(Y, u).normalize(); e2.crossVectors(u, e1); const s = 4 + R() * 9, c = u.clone().multiplyScalar(x.R * .985); for (const [a, b, d, f] of g) { if (R() < .3) continue; const pt = (i2, j) => c.clone().addScaledVector(e1, i2 * s).addScaledVector(e2, j * s).toArray(); P.push(...pt(a, b), ...pt(d, b), ...pt(d, f), ...pt(a, b), ...pt(d, f), ...pt(a, f)); } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const o = new THREE.Mesh(geo, mats); o.frustumCulled = false; x.content.add(o); let k = 0;
    return { lit: () => k, update() { k += ((x.battle() ? 1 : 0) - k) * Math.min(1, x.dt * .8); mats.opacity = .05 + k * (.55 + .15 * Math.sin(x.t * 2)); x.U.uLit.value = k; } };
  },
  // silent boots, except on one kind of floor, which rings
  footsteps(x, { silent = true, ring = 'crystal', sound = 'bell' } = {}) { return { update() { }, step: () => x.me.tag === ring ? x.soundName(sound) : silent && x.me.inside ? '' : undefined }; },
  // every so often a wave rolls out from the middle and whatever can erupt does
  pressureWave(x, { period = 13, power = 12, sound } = {}) {
    const g = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 18), A.glowMat('#ffd080', 0)); x.content.add(g); let next = period, t = 9;
    return { update() { if (x.t > next) { next = x.t + period * (.9 + x.rng() * .2); t = 0; if (sound) x.sound(sound, null, { v: 1 }); x.shake(1.2); if (x.me.inside && x.me.onFloor) x.launch(power); x.each('erupt'); } t += x.dt; g.visible = t < 1.4; g.scale.setScalar(1 + t / 1.4 * x.R * .95); g.material.opacity = Math.max(0, .22 * (1 - t / 1.4)); } };
  },
  flipShot(x, { sound } = {}) { let wait = 0; return { update() { }, shot(s) { if (s.tag === 'heart' && x.t > wait) { wait = x.t + 6; if (sound) x.sound(sound, null, { v: 1 }); x.flip(); } } }; },
  // falls of molten metal (or water, or acid) down the walls of some layers of the way in: keep to the middle
  falls(x, { strata = [1], color = '#dfe6ff', hurt = 6, every = 26, name = 'Molten lead' } = {}) {
    const L = x.along(strata, every).map((p, i) => { const k = i % 2 ? 1 : -1, sx = -p.tz * k, sz = p.tx * k, l = Math.hypot(sx, sz) || 1, o = A.beam(color, .55); const at = { x: p.x + sx / l * (p.r - .5), y: p.y - p.r, z: p.z + sz / l * (p.r - .5) }; A.aim(o, at, { x: at.x, y: p.y + p.r, z: at.z }); x.fixed.add(o); return { o, at }; }); let t = 0;
    return { update() { for (const q of L) q.o.material.opacity = .55 + .2 * Math.sin(x.t * 9 + q.at.x); t -= x.dt; const m = x.me.local; if (t <= 0 && L.some(q => Math.hypot(m.x - q.at.x, m.z - q.at.z) < 1.3 && Math.abs(m.y - q.at.y - 4) < 6)) { t = .5; x.hurt(hurt); x.toast(name, 'Keep to the middle of the ledge.'); } } };
  },
};
export const seeded = (def, i) => rng(def.key + ':twist' + i);
