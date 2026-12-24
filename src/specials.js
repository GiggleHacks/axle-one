// specials.js v1.0 - how the found weapons shoot (arsenal.js keeps them): shells, rails, beams, blades, grenades, rockets that chase, vortexes. These methods belong to the Gun in gun.js.
// Recovered from the live v1.12.4, whose source was never pushed: names and comments are new, the working is the same
import * as THREE from 'three'; import * as M from './main.js'; import { S, near, mpx, hud, groundAt } from './main.js'; import * as snd from './audio.js'; import * as DG from './dig.js'; import * as SR from './streets.js'; import * as EA from './earth.js'; import { shove } from './quake.js'; import { saveInv, discardEmpty, AR as AR_STATE } from './arsenal.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), t4 = new V(), TIC = 1 / 35, RAD = Math.PI / 180, R = Math.random, clamp = THREE.MathUtils.clamp;
export const SPECIAL = {
  fireSpecial() {
    let t = this.curSlot, e = this.curSpecial, slotIdx = this.sp;
    if (!t || !e) return;
    if (t.ammo <= 0) {
      this.snd("dryfire", 0.65);
      discardEmpty(slotIdx);
      return;
    }
    t.ammo--, (t.ammo % 5 === 0 || t.ammo === 0) && saveInv();
    const emptied = t.ammo <= 0;
    const finishEmpty = () => { if (emptied) setTimeout(() => { const k = AR_STATE.inv.indexOf(t); if (k >= 0 && t.ammo <= 0) discardEmpty(k); }, 180); };
    this.spCool = Math.max(1, e.rate), this.spAnim = e.f?.length ? { steps: e.f, i: 0, t: 0 } : null, snd.playUrl(e.snd, e.op ? 0.62 : 0.52, 0.97 + R() * 0.06), e.kind === "vortex" ? snd.play("ev_vortex", 0.42) : e.kind === "nova" && snd.play("ev_nova", 0.42);
    if (e.model && this.vm) { const c = e.col || [1, .8, .4]; const hex = ((Math.min(255, Math.round(c[0] * 255)) << 16) | (Math.min(255, Math.round(c[1] * 255)) << 8) | Math.min(255, Math.round(c[2] * 255))); this.vm.kick(clamp(e.rec * 0.28, 0.18, 1.45), hex, e.kind === "melee" ? 0 : 12 + (e.op ? 10 : 0)); }
    let [i, s] = this.aim(), o = this.muzzle(new V()), r = t4.copy(i).normalize().clone(), a = s.clone().cross(r).normalize(), l = a.clone().cross(s), h = (p, g) => s.clone().addScaledVector(a, Math.tan(p * RAD)).addScaledVector(l, Math.tan(g * RAD)).normalize(), u = (p) => (R() - R()) * p, A = S.stand ? S.vel.clone().multiplyScalar(1e3) : null;
    this.kick = Math.min(1.6, this.kick + clamp(e.rec * 0.25, 0.15, 1.2)), this.tilt(Math.min(7, e.rec * 0.85)), S.shake = Math.max(S.shake, clamp(e.rec * 0.14 + (e.op ? 0.35 : 0), 0.05, 1.3)), S.view !== 1 && this.S.flash(o, clamp(e.scl, 0.7, 2.2), A), mpx.fire(i.clone(), s.clone(), 24, Math.floor(R() * 1e9), e.idx, A);
    let f = e.col, d = e.brt;
    if (e.kind === "melee") {
      let p = e.op ? 45e-4 : 32e-4, g = i.clone().addScaledVector(s, p), [m, y] = this.near(i, g, true), w = this.ground(i, g, y, 0.3);
      if (w >= 0 && (m = { ground: 1 }, y = w), m) {
        let v = i.clone().lerp(g, Math.min(1, y)), S = v.clone().normalize();
        this.S.spark(v, s.clone().multiplyScalar(-5).addScaledVector(S, 3), 8, 4), m.ground && e.cr ? DG.blast(v, s, 17, e.op ? 1.8 : 1) : m.rock ? this.rock(m.rock, e.dmg, S, true, v, s) : m.wall ? mpx.struck(m.wall, v, s, e.dmg * 0.2) : this.creditCustom(m, e.dmg, s);
      }
      finishEmpty();
      return;
    }
    if (e.kind === "beam") {
      let p = e.op ? 0.065 : 0.042, g = i.clone().addScaledVector(s, p), [m, y] = this.near(i, g, true), w = this.ground(i, g, y, 0.6);
      w >= 0 && (m = { ground: 1 }, y = w);
      let v = i.clone().lerp(g, Math.min(1, y));
      if (this.beamColor("me_sp", i, s, Math.min(1, y), p, f), m) {
        let S = v.clone().normalize();
        this.S.add({ f: ["LENBA"], life: 8, p: v, s: 0.45 * e.scl, a: 0.75, k: 0.09, m: 2, c: f.map((T) => T * d) }), m.rock ? this.rock(m.rock, e.dmg * 0.5, S, true, v, s) : m.wall ? mpx.struck(m.wall, v, s, e.dmg * 0.15) : m.ground && e.cr && R() < 0.35 ? DG.blast(v, s, 2, 0.8) : this.creditCustom(m, e.dmg, s);
      }
      finishEmpty();
      return;
    }
    if (e.kind === "hitscan" || e.kind === "rail") {
      let p = e.kind === "rail" ? 1.5 : 0.35, g = new Map();
      for (let m = 0; m < e.cnt; m++) {
        let y = e.sprd > 0 ? h(u(e.sprd), u(e.sprd)) : s.clone(), w = this.rayCustom(i, y, o, p, e.dmg, f, d, e.kind === "rail", A);
        if (w) {
          let v = w.foot || w.ship || w.drone;
          v && g.set(v, [w, (g.get(v)?.[1] || 0) + 1]), e.cr && (w.ground || v) && this.customBoom(w.p, y, e, w);
        }
      }
      for (let [m, y] of g.values()) this.creditCustom(m, e.dmg * y, s);
      finishEmpty();
      return;
    }
    for (let p = 0; p < e.cnt; p++) {
      let g;
      if (e.kind === "nova" && e.cnt > 1) {
        let m = (p / (e.cnt - 1) - 0.5) * 2 * e.sprd, y = (p % 3 - 1) * (e.sprd * 0.25);
        g = h(m, y);
      } else g = e.sprd > 0 ? h(u(e.sprd), u(e.sprd)) : s.clone();
      this.spawnCustomProj(e, i, g, o, A);
    }
    finishEmpty();
  },
  rayCustom(t, e, i, s, o, r, a, l, h) {
    let u = t.clone().addScaledVector(e, s), [A, f] = this.near(t, u, true), d = this.ground(t, u, f, 0.8);
    d >= 0 && (A = { ground: 1 }, f = d);
    let p = new V().lerpVectors(t, u, Math.min(1, f)), g = this.tr[this.ti = (this.ti + 1) % this.tr.length];
    if (g.p.copy(i), g.d.copy(p).sub(i), g.l = g.d.length() * 1e3, g.d.normalize(), g.t = l ? 1.8 : 1, g.x = 0, g.F = S.F.b, g.v = l ? 1400 : 320, g.laser = l, g.vel = h || null, g.ride = false, g.m.material.color.setRGB(r[0] * a * 2.4, r[1] * a * 2.4, r[2] * a * 2.4), l) {
      let m = Math.min(18, Math.max(4, Math.floor(g.l / 6)));
      for (let y = 1; y <= m; y++) {
        let w = new V().lerpVectors(i, p, y / m);
        this.S.add({ f: ["LENBA"], life: 16, p: w, s: 0.28, a: 0.65, k: 0.04, m: 2, c: r.map((v) => v * a) });
      }
    }
    return A ? (A.p = p, this.impact(A, e, Math.max(1, o * 0.2), true), A) : null;
  },
  spawnCustomProj(t, e, i, s, o) {
    this.CB.length > 140 && this.CB.shift();
    let r = Math.max(16, t.spd || 55), a = i.clone().multiplyScalar(r);
    t.kind === "grenade" && a.addScaledVector(t4.copy(e).normalize(), 6.5), o && a.add(o), this.CB.push({ w: t, p: e.clone().addScaledVector(i, 45e-5), d: a, off: s ? s.clone().sub(e) : new V(), t: 0, life: t.kind === "vortex" ? 4.2 : t.kind === "grenade" ? 3.2 : t.kind === "bfg" ? 12 : 6, bnc: t.bnc || 0, F: S.F.b, n: 0, r: R() * 6.28 });
  },
  customBoom(t, e, i, s) {
    let o = t4.copy(t).normalize().clone(), r = this.vol(t), a = t.distanceTo(S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos) * 1e3, l = i.cr >= 3 ? 16 : i.cr === 2 ? 9.5 : i.kind === "bfg" || i.kind === "vortex" ? 13 : 5.5, h = i.col, u = i.brt, A = clamp(i.scl * (i.cr >= 3 ? 1.7 : 1), 0.7, 2.8);
    i.kind === "bfg" || i.kind === "vortex" ? this.S.green(t, o) : this.S.boom(t, o, A);
    for (let f = 0; f < (this.low ? 3 : 7); f++) this.S.add({ f: ["FLARB"], life: 16, p: t1.copy(t).addScaledVector(t2.set(R() - 0.5, R() - 0.5, R() - 0.5), 12e-4 * A), s: 2.2 * A, a: 0.75, k: 0.045, m: 2, c: h.map((d) => d * u) });
    for (let f = 0; f < (this.low ? 10 : 24); f++) this.S.add({ f: ["SPKBA"], life: 28, p: t, v: t2.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().multiplyScalar(8 + R() * 14 * A), s: 0.12 * A, a: 1, k: 0.034, m: 2, g: 0.3, c: h.map((d) => d * u) });
    i.cr >= 3 ? (snd.play("bfg_boom", 1.15 * r + 0.08), snd.play("boom_deep2", 0.6 * r + 0.04, 0.6)) : snd.play(R() < 0.5 ? "explo_big1" : "explo_big2", 0.7 * r + 0.03), S.shake = Math.max(S.shake, (i.cr >= 3 ? 3.2 : 1.5) / (1 + a / 10));
    for (let f of [...near.hits]) f !== S.car && f.c.distanceTo(t) * 1e3 < l * 0.7 + f.r && this.rock(f, i.dmg, o, true, f.car || f.wreck ? t : null, e);
    EA.note('blast', t, 130, true); SR.jolt(t, l * 1.5, true);
    mpx.blast?.(t, l, i.dmg * 0.45);
    for (let f of mpx.drones()) {
      let d = f.dist?.call ? f.dist(t) : Math.max(0, f.p.distanceTo(t) * 1e3 - (f.r || 1)), p = s?.drone === f;
      if (p || d < l) {
        let g = p ? i.dmg : i.dmg * (1 - d / l);
        this.creditCustom({ drone: f }, g, t1.copy(f.p).sub(t).normalize());
      }
    }
    for (let f of mpx.foot(null)) {
      let d = Math.max(0, f.p.distanceTo(t) * 1e3 - 0.4);
      d < l && this.creditCustom({ foot: f }, i.dmg * (1 - d / l), shove(t, f.p, 1, new V()));
    }
    if (i.cl > 0) {
      let f = { ...i, cl: 0, cr: Math.max(0, i.cr - 2), dmg: Math.round(i.dmg * 0.42), kind: "grenade", bnc: 1, scl: i.scl * 0.65 };
      for (let d = 0; d < i.cl; d++) {
        let p = t1.set(R() - 0.5, R() - 0.5, R() - 0.5).normalize().addScaledVector(o, 0.75).normalize();
        this.spawnCustomProj(f, t.clone().addScaledVector(o, 5e-4), p, null, null);
      }
    }
    i.cr >= 3 ? DG.blast(t, e.clone().normalize(), 24, 1.55) : i.cr === 2 ? DG.blast(t, e.clone().normalize(), 12, 1) : i.cr === 1 && DG.blast(t, e.clone().normalize(), 2, 1);
  },
  flyCustom(t, e) {
    let i = t.w;
    if (t.t += e, t.F !== S.F.b || t.t > t.life) return (i.kind === "vortex" || i.kind === "grenade" || i.kind === "bfg") && this.customBoom(t.p, t.d.clone().normalize(), i, null), false;
    let s = t4.copy(t.p).normalize().clone();
    if (i.kind === "rocket" || i.kind === "homing" || i.kind === "grenade") mpx.wind?.(t.p, t.d, e);
    if (i.kind === "grenade" && t.d.addScaledVector(s, -Math.min(22, (S.F.b.g || 9.8) * 1.15) * e), i.kind === "homing" && t.t > 0.08) {
      let m = null, y = 0.07;
      for (let w of mpx.drones()) {
        if (w.dead || w.tame) continue;
        let v = (w.mid || w.p).distanceTo(t.p);
        v < y && (y = v, m = w.mid || w.p);
      }
      if (m) {
        let w = t.d.length();
        t.d.normalize().lerp(t2.copy(m).sub(t.p).normalize(), Math.min(1, e * 6.5)).normalize().multiplyScalar(w);
      }
    }
    if (i.kind === "vortex") for (let m of mpx.drones()) {
      if (m.dead || m.tame) continue;
      let y = m.p.distanceTo(t.p) * 1e3;
      y < 18 && y > 0.6 && m.p.addScaledVector(t2.copy(t.p).sub(m.p).normalize(), e * 11 / 1e3);
    }
    let o = t.p.clone().addScaledVector(t.d, e / 1e3), [r, a] = this.near(t.p, o, true), l = this.ground(t.p, o, a, 0.5);
    if (l >= 0 && (r = { ground: 1 }, a = l), r) {
      let m = new V().lerpVectors(t.p, o, Math.min(1, a));
      if (t.bnc > 0 && (r.ground || r.wall || r.rock)) {
        t.bnc--, t.p.copy(m).addScaledVector(s, 25e-5);
        let w = t.d.dot(s);
        return w < 0 ? t.d.addScaledVector(s, -w * 1.65) : t.d.multiplyScalar(-0.7), t.d.multiplyScalar(i.kind === "blade" ? 0.94 : 0.65), snd.play("clang", 0.32 * this.vol(m), 1.3 + R() * 0.4), true;
      }
      let y = t.d.clone().normalize();
      return i.cr > 0 || i.kind === "rocket" || i.kind === "homing" || i.kind === "grenade" || i.kind === "bfg" || i.kind === "vortex" ? this.customBoom(m, y, i, r) : (this.S.zap(m, s), this.S.add({ f: ["LENBA"], life: 10, p: m, s: 0.55 * i.scl, a: 0.9, k: 0.09, m: 2, c: i.col.map((w) => w * i.brt) }), snd.play("impact", 0.35 * this.vol(m) + 0.02, 1.1 + R() * 0.3), r.rock && this.rock(r.rock, i.dmg * 0.4, s, true, m, y), r.wall && mpx.struck(r.wall, m, y, i.dmg * 0.15), this.creditCustom(r, i.dmg, y)), i.prc && r.drone ? (t.p.copy(o), true) : false;
    }
    t.p.copy(o), t.n += e / TIC;
    let h = Math.max(0, 1 - t.t / 0.18), u = t1.copy(t.p).addScaledVector(t.off, h).clone(), A = this.toCam(u, new V()), f = A.length(), d = clamp((f - 0.35) / 1, 0, 1), p = i.col.map((m) => m * i.brt), g = i.scl;
    return this.S.put("LENBA", A, 0.24 * g, 0.72 * d, 2, 0, 1, 1, p), this.S.put("SPKBA", A, 0.18 * g, 0.95 * d, 2, t.r + t.t * 24, 1, 1, p), (i.brt >= 2.2 || i.op) && this.S.put("FLARB", A, 0.32 * g, 0.55 * d, 2, t.r - t.t * 14, 1, 1, p), i.kind === "vortex" || i.kind === "bfg" ? (this.S.put("FIR5C", A, 0.42 * g, 0.85 * d, 2, t.r - t.t * 36, 1, 1, p), t.n > 1 && (t.n %= 1, this.S.add({ f: ["SPKGA"], life: 22, p: u, v: t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(4).clone(), s: 0.09 * g, k: 0.04, m: 2, c: p }))) : t.n > 1.2 && (t.n %= 1.2, i.kind === "rocket" || i.kind === "homing" || i.kind === "grenade" ? this.S.trail(u) : this.low || this.S.add({ f: ["LENBA"], life: 8, p: u, s: 0.12 * g, a: 0.45, k: 0.055, m: 2, c: p })), true;
  },
  creditCustom(t, e, i) {
    t.foot ? this.score(t.foot.id, 24, Math.max(1, Math.min(20, Math.round(e / 15))), 0, i) : t.ship?.id && !t.ship.me ? this.score(t.ship.id, 24, Math.max(1, Math.min(20, Math.round(e / 15))), 1) : t.drone && (this.mark = 0.25, mpx.dhit(t.drone, 24, e));
  },
  beamColor(t, e, i, s, o, r) {
    let a = this.arcs.get(t) || {};
    Object.assign(a, { p: e.clone(), d: i.clone(), k: s, len: o, own: true, F: S.F.b, end: S.time + 0.14, col: r }), this.arcs.set(t, a);
  }
};
