import { drillProg, cycleDrill, activeDrill } from './deep.js';
// gun.js v8.0 - the eight guns everybody carries, the shots that fly and what they do. How the guns look: armory/. The digging relics and the Black Hole Ripper: specials.js
import { BL, BLS } from './blooddata.js'; import { bleed, RED } from './blood.js';
import * as THREE from 'three'; import { Sprites, gunMesh, Arc } from './gunfx.js'; import { VM3D } from './vm3d.js'; import * as BW from './burrow.js'; import { MODELS } from './armory/index.js'; import * as snd from './audio.js'; import { I } from './input.js'; import * as Q1 from './quake.js'; import { cv } from './cvar.js'; import * as SR from './streets.js'; import * as DB from './debris.js'; import * as DG from './dig.js'; import * as RU from './ruin.js'; import { cast } from './sight.js'; import * as EA from './earth.js'; import * as AR from './arsenal.js'; import { SPECIAL } from './specials.js';
import { S, cam, near, toW, camF, emit, groundAt, marks, mpx, pilot, world, small, solid, hud, touch } from './main.js'; export { gunMesh };
const V = THREE.Vector3, QU = THREE.Quaternion, Z = new V(0, 0, 1), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), TIC = 1 / 35, U = 1 / 32, RAD = Math.PI / 180, R = Math.random, clamp = THREE.MathUtils.clamp;
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const segDist = (a, b, c) => { t1.copy(b).sub(a); const l = t1.lengthSq(), k = l ? Math.max(0, Math.min(1, t2.copy(c).sub(a).dot(t1) / l)) : 0; return [t2.copy(a).addScaledVector(t1, k).distanceTo(c) * 1000, k]; };
// what a shot is. 0 shells, 2 rocket, 3 plasma, 5 plasma burst, 8 the ship's guns, 14 Duke's boot, 10 a bullet (rifle, minigun, flame, and the Ripper of older versions), 12 BFG ball, 13 the BFG's rays, 15 sniper rifle, 16 lightning, 17 gauntlet, 24 a found weapon. 1 and 4 were the old machine gun. v: metres a second (Doom units a tic * 35 / 32)
const K = { 2: { v: 54.7, life: 9 }, 3: { v: 65.6, life: 5 }, 5: { v: 65.6, life: 5 }, 10: { v: 125, life: 2.4 }, 12: { v: 27.3, life: 20 }, 26: { v: 29, life: 3.4 } };
// what blows up: r how far it reaches others (metres), me Quake's damage for the one who fired it (half of it counts, and it throws him), z how big it looks
const BOOM = { 2: { r: 150 * U, me: 120, z: 1 }, 12: { r: 400 * U, me: 200, z: 1 }, 26: { r: 215 * U, me: 145, z: 1.5 }, 30: { r: 7.5, me: 0, z: 2.1 } }, RAYS = 50, REACH = 32, FARSHOT = 1.8, BEAM = .034;     // how far the AWP and a found beam reach, km
export const NAMES = ['MACHINE GUN', 'SNIPER', 'ROCKET LAUNCHER', 'SHOTGUN', 'BFG', 'DIGGING GUN', 'GRENADE LAUNCHER', 'EARTHBREAKER'], MAG = [100, 8, 6, 8, 100, Infinity, 6, 4];
// what a bullet (kind 10) is, by the number fired with it: how far it strays (degrees), how hard it hits, how fast and how long it flies
const SHOT = { 20: { a: .55, pow: 1, v: 230 }, 27: { a: .14, pow: 1, v: 260 }, 28: { a: .7, pow: 2, v: 240 }, 22: { a: .35, pow: 2 } }, WARM = [];
// ---------------------------------------------------------------- the guns. Each step: [shown, tics]. A tic is 1/35 s. The gun itself moves in armory/, told by g.vm
const no = t => [null, t, 0, 0, 0], on = t => ['VM3D', t, 0, 0, 0], drop = function* (g, t = 3) { g.vmDip = 1; if (g.zoomed) g.scope(false); yield on(t); }, take = function* (g, t = 5) { g.vmDip = 1; snd.play('arm_draw', .55, .95 + R() * .1); yield on(2); g.vmDip = 0; yield on(t); };
const refill = function* (g, w, t = 30) { g.can = 1; if (g.zoomed) g.scope(false); g.vmDip = .75; snd.play('arm_reload', .7); yield on(t); g.n[w] = MAG[w]; g.vmDip = 0; yield on(7); };
const W = [{                                                  // 0 MACHINE GUN: three barrels. The longer you hold it the faster it goes. Right button: a small scope
  *select(g) { yield* take(g, 3); }, *deselect(g) { g.vm.want.spin = 0; yield* drop(g); }, *reload(g) { g.vm.want.spin = 0; yield* refill(g, 0, 32); },
  *fire(g) {
    if (!g.n[0]) return yield* this.reload(g); g.vm.want.spin = 1; if (!g.zoomed && g.vm.st.spin < .25) { snd.play('arm_spin', .3, 1.2); yield on(3); }
    let n = 0; do { const z = g.zoomed; g.can = 0; g.n[0]--; n++; snd.play('arm_mg', .5, .96 + R() * .08); g.shoot(10, z ? 27 : 20); if (n % 2) g.shell('brass'); g.vm.kick(z ? .1 : .3, 0xffc060, 13); g.tilt(z ? .13 : .26 + R() * .14); S.shake = Math.max(S.shake, z ? .04 : .13); yield on(z || n < 6 ? 3 : 2); g.can = 1; } while (g.n[0] && g.trig() && g.on && g.want === g.w); g.vm.want.spin = 0; if (!g.n[0]) yield* this.reload(g);
  }, *alt(g) { g.scope(undefined, 6); yield on(1); }
}, {                                                          // 1 SNIPER: one shot, a long way. Right button: the scope, wheel: 4x to 40x
  *select(g) { yield* take(g); }, *deselect(g) { yield* drop(g); }, *reload(g) { yield* refill(g, 1, 34); },
  *fire(g) { if (!g.n[1]) return yield* this.reload(g); g.can = 0; g.n[1]--; snd.play('arm_sniper', .9, .97 + R() * .05); g.shoot(15); const k = g.zoomed ? Math.max(.22, 3.2 / g.z) : 1; g.vm.kick(1.5, 0xbfe4ff, 24); g.tilt(4.6 * k); S.shake = Math.max(S.shake, .72); yield on(12); g.vm.cycle(.85); snd.play('arm_bolt', .7); g.shell('brass'); yield on(16); g.tilt(-1.1 * k); yield on(12); g.can = 1; if (!g.n[1]) yield* this.reload(g); },
  *alt(g) { g.scope(undefined, 10); yield on(1); }
}, {                                                          // 2 ROCKET LAUNCHER: hold the right button near a target and the rocket follows it, see track()
  *select(g) { yield* take(g); }, *deselect(g) { yield* drop(g, 4); }, *reload(g) { yield* refill(g, 2, 34); }, *alt() { yield on(1); },
  *fire(g) { if (!g.n[2]) return yield* this.reload(g); g.can = 0; g.n[2]--; snd.play('arm_rocket', .85, .97 + R() * .06); g.shoot(2); g.vm.kick(1.5, 0xff9a40, 24); g.tilt(3.4); S.shake = Math.max(S.shake, .65); yield on(27); g.can = 1; if (!g.n[2]) yield* this.reload(g); }
}, {                                                          // 3 SHOTGUN: nine pellets. Right button: both barrels at once
  *select(g) { yield* take(g, 3); }, *deselect(g) { yield* drop(g); }, *reload(g) { yield* refill(g, 3, 30); },
  *fire(g) { yield* this.go(g, 1); }, *alt(g) { yield* this.go(g, g.n[3] > 1 ? 2 : 1); },
  *go(g, n) { if (!g.n[3]) return yield* this.reload(g); g.can = 0; g.n[3] -= n; snd.play('arm_shotgun', n > 1 ? 1 : .85, n > 1 ? .82 : .98 + R() * .06); g.shoot(0, n > 1 ? 30 : 0); g.vm.kick(n > 1 ? 2 : 1.35, 0xffb050, n > 1 ? 30 : 22); g.tilt(n > 1 ? 6 : 3.2); S.shake = Math.max(S.shake, n > 1 ? 1 : .55); yield on(n > 1 ? 14 : 9); g.vm.cycle(.5); snd.play('arm_pump', .75, n > 1 ? .9 : 1); yield on(6); g.shell('shell'); yield on(n > 1 ? 14 : 8); g.can = 1; if (!g.n[3]) yield* this.reload(g); }
}, {                                                          // 4 BFG: half its cells a shot, and they come back by themselves
  *select(g) { yield* take(g, 6); }, *deselect(g) { g.vm.want.charge = 0; yield* drop(g, 4); }, *alt() { yield on(1); }, *reload() { yield on(1); },
  *fire(g) { if (g.n[4] < 50) { snd.play('click', .5, .7); return yield on(12); } g.can = 0; snd.play('arm_bfg_charge', .8); g.vm.want.charge = 1; for (let i = 0; i < 26; i++) { S.shake = Math.max(S.shake, i * .012); yield on(1); } g.n[4] -= 50; g.vm.want.charge = 0; snd.play('arm_bfg', 1); g.shoot(12); g.vm.kick(2, 0x33ff77, 34); g.tilt(4.5); S.shake = Math.max(S.shake, 1); yield on(26); g.can = 1; }
}, {                                                          // 5 DIGGING GUN: hold it against something. Against the ground it takes you down, see burrow.js
  *select(g) { yield* take(g, 2); }, *deselect(g) { g.vm.want.spin = 0; g.quiet(); yield* drop(g); }, *alt() { yield on(1); }, *reload() { yield on(1); },
  *fire(g) { g.can = 0; g.quiet(); let i = 0; g.vm.want.spin = 1; do { if (i % 5 === 0) { g.bite(); g.vm.kick(.22, 0, 0); } yield on(1); i++; } while ((i < 12 || g.trig()) && g.want === g.w && g.on); g.vm.want.spin = 0; g.quiet(); g.can = 1; yield on(4); }
}, {                                                          // 6 GRENADE LAUNCHER: they bounce once. Right button: they go off now, wherever they are
  *select(g) { yield* take(g, 3); }, *deselect(g) { yield* drop(g); }, *reload(g) { yield* refill(g, 6, 34); },
  *fire(g) { if (!g.n[6]) return yield* this.reload(g); g.can = 0; g.n[6]--; snd.play('arm_gl', .9, .95 + R() * .1); g.shoot(26); g.vm.kick(1.3, 0xff9a40, 18); g.tilt(3.4); S.shake = Math.max(S.shake, .5); yield on(6); snd.play('arm_drum', .5); yield on(9); g.can = 1; if (!g.n[6]) yield* this.reload(g); },
  *alt(g) { const L = g.B.filter(b => b.own && b.k === 26); snd.play('arm_det', .6); for (const b of L) b.t = 99; yield on(10); }
}, {                                                          // 7 EARTHBREAKER: hold to press the pistons together, let go and the ground in front of you is gone. Four charges, and they come back
  *select(g) { yield* take(g, 6); }, *deselect(g) { g.vm.want.charge = 0; yield* drop(g, 4); }, *alt(g) { yield* this.fire(g); }, *reload() { yield on(1); },
  *fire(g) {
    if (!g.n[7]) { snd.play('click', .5, .6); return yield on(12); } g.can = 0; snd.play('arm_breaker_charge', .75); let c = 0; do { c = Math.min(1, c + 1 / 30); g.vm.want.charge = c; S.shake = Math.max(S.shake, c * .3); yield on(1); } while ((c < .35 || (g.trig() || g.alt())) && g.on && g.want === g.w); if (!g.on || g.want !== g.w) { g.vm.want.charge = 0; g.can = 1; return; }
    g.n[7]--; g.vm.want.charge = 0; g.power = .55 + .45 * c; snd.play('arm_breaker', .7 + .3 * c, 1.12 - .16 * c); g.shoot(30, Math.round(g.power * 100)); g.vm.kick(2.2, 0xff8a30, 26 + 12 * c); g.tilt(2 + 4 * c); S.shake = Math.max(S.shake, 1.2 + c); yield on(16); g.can = 1; yield on(6);
  }
}];
// which gun you had last time. A page that may not keep anything starts with the first
const lastGun = () => { try { return clamp(+(localStorage.getItem('axle.gun') || 0) | 0, 0, NAMES.length - 1); } catch { return 0; } };
export class Gun {
  constructor(scene, pil, low) {
    this.scene = scene, this.low = low, this.w = this.want = lastGun(), this.sp = -1, this.spAnim = null, this.spCool = 0, this.n = [...MAG], this.cell = 0, this.pump = 0, this.zl = 10, this.arcs = /* @__PURE__ */ new Map(), this.kick = 0, this.zs = this.z = 1, this.acc = 0, this.wait = 0, this.at = { fire: -9, alt: -9 }, this.rl = 0, this.bob = 0, this.B = [], this.CB = [], this.vm = new VM3D(), this.vmDip = 0, this.heat = this.jam = this.gap = 0, this.S = new Sprites(scene, low), this.BL = new Sprites(scene, low, "tex/blood.png?v=1.9.0", BL, BLS);
    let bg = new THREE.CylinderGeometry(0.012, 0.012, 1, 6, 1);
    bg.rotateX(Math.PI / 2);
    let bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 2.3, 0.9), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    this.tr = Array.from({ length: low ? 20 : 48 }, () => {
      let a = new THREE.Mesh(bg, bm.clone());
      return a.visible = false, a.renderOrder = 10, scene.add(a), { m: a, t: 0, p: new V(), d: new V(), l: 0 };
    }), this.ti = 0, pil.gun = gunMesh(), pil.gun.traverse((a) => {
      a.isMesh && (a.castShadow = true);
    }), pil.root.add(pil.gun), this.gen = this.run(), this.sc = Object.assign(document.createElement("div"), { id: "scope", innerHTML: "<b></b>" }), document.querySelector("#ov").before(this.sc), this.mk = Object.assign(document.createElement("div"), { id: "lock" }), document.body.append(this.mk), this.tgt = null, this.tlock = 0, this.key = "";
  }
  prime() {
  }
  get curSpecial() {
    return this.sp >= 0 && AR.AR.inv[this.sp] ? AR.AR.by[AR.AR.inv[this.sp].idx] : null;
  }
  get curSlot() {
    return this.sp >= 0 ? AR.AR.inv[this.sp] : null;
  }
  get visIdx() {
    let w = this.curSpecial;
    return w ? AR.visModel(w) : this.w;
  }
  pickSpecial(t) {
    t < 0 || t >= AR.AR.inv.length || !AR.AR.by[AR.AR.inv[t].idx] || (this.endSpecial(), this.zoomed = 0, this.z = 1, this.quiet(), this.sp = t, this.spCool = 6, this.vmDip = 0, snd.play("arm_draw", 0.6, 0.8));
  }
  *run(t) {
    for (; ; ) {
      if (this.zoomed = 0, this.z = 1, this.can = 0, !t) {
        if (!this.on || this.sp >= 0) {
          this.w = this.want, yield no(1);
          continue;
        }
        yield* W[this.w].select(this);
      }
      for (; this.on && this.sp < 0 && this.want === this.w && !t; ) {
        let n = W[this.w], o = this.zoomed;
        this.can = 1, o && S.view !== 1 && (this.zoomed = 0, this.z = 1), this.trig() ? yield* n.fire(this) : (o ? this.held ? !this.alt() : this.fresh("alt") : this.fresh("alt")) ? yield* n.alt(this) : this.rl ? (this.rl = 0, this.n[this.w] < MAG[this.w] && (yield* n.reload(this))) : (this.vmDip = 0, yield on(1));
      }
      t = 0, this.zoomed = 0, this.z = 1, this.quiet(), this.can = 0, this.sp < 0 && (yield* W[this.w].deselect(this)), this.w = this.want;
    }
  }
  trig() {
    return I.lmb || I.hold.fire || S.time - this.at.fire < 0.12;
  }
  alt() {
    return I.free || I.hold.alt;
  }
  fresh(t) {
    let n = S.time - this.at[t] < 0.25;
    return n && (this.at[t] = -9), n;
  }
  snd(t, n2 = 0.5, n) {
    let s = snd.play("bd_" + t, n2 * 0.6);
    return s && n && (s.loop = true, s.loopStart = s.buffer.duration * n, s.loopEnd = s.buffer.duration - 0.08), s;
  }
  ns(t, n = 0.7) {
    return snd.play("ns_" + t, n);
  }
  quiet() {
    try {
      this.loop?.stop();
    } catch {
    }
    this.loop = null;
  }
  tilt(t) {
    S.man.pitch = clamp(S.man.pitch + t * RAD, -1.56, 1.56);
  }
  pick(t) {
    if (t >= NAMES.length) return this.pickSpecial(t - NAMES.length);
    if (NAMES[t]) {
      const back = this.sp >= 0;          // from a found weapon back to the drill: the drill you had, not the next one
      if (back && (this.endSpecial(), this.sp = -1, this.zoomed = 0, this.z = 1), t === this.want) {
        if (!back && t === BW.SAW && drillProg.unlocked > 0) {
          let n = cycleDrill();
          snd.play("arm_draw", 0.55, 1.05 + n.idx * 0.06), BW.note(`${n.mk} ${n.name}${n.pull ? " \xB7 PULL-DOWN" : ""}`, 2.4);
        }
        return;
      }
      this.want = t;
      try {
        localStorage.setItem("axle.gun", t);
      } catch {
      }
    }
  }
  next(t) {
    let n = NAMES.length + AR.AR.inv.length, o = ((this.sp >= 0 ? NAMES.length + this.sp : this.want) + t + n) % n;
    this.pick(o);
  }
  tic() {
    if (this.sp >= 0) {
      if (!AR.AR.inv[this.sp]) {
        this.endSpecial(), this.sp = -1;
        return;
      }
      this.spCool > 0 && this.spCool--, this.ticSpecial(this.on && this.trig());
      return;
    }
    if (this.wait > 1 && (this.wait--, !(this.can && (this.want !== this.w || !this.on)))) return;
    this.can && (this.shown || this.zoomed) && (this.want !== this.w || !this.on) && (this.can = 0, this.gen = this.run(1));
    let t;
    do
      t = this.gen.next().value;
    while (t[0] === "");
    this.wait = t[1], this.fr = t, this.shown = !!t[0];
  }
  scope(t = !this.zoomed, n = this.w === 1 ? 10 : 6) {
    this.held = 0, t ? (S.view !== 1 && (this.back = 1, S.view = 1, S.cut = true), this.zoomed = 1, this.z = this.zl = n, this.snd("snipin", 0.6)) : (this.zoomed = 0, this.z = 1, this.snd("snipout", 0.5));
  }
  dial(t) {
    this.z = this.zl = clamp(this.zl * Math.pow(1.25, -t), this.w === 1 ? 4 : 2, this.w === 1 ? 40 : 14);
  }
  get scoped() {
    return this.sp < 0 && this.zoomed && (this.w === 0 || this.w === 1) && this.on && S.view === 1;
  }
  lens() {
    let t = this.scoped, n = t ? this.zs.toFixed(this.zs < 9.95 ? 1 : 0) : "";
    !this.zoomed && this.back && (this.back = 0, (S.mode === "WALK" || S.stand) && (S.view = 3, S.cut = true)), n !== this.lk && (this.lk = n, this.sc.classList.toggle("on", !!t), t && (this.sc.firstChild.textContent = n + "\xD7")), this.on && this.sp < 0 && this.w === 0 && S.mode === "WALK" && !this.toldLmg && (this.toldLmg = 1, hud.hint("lmgscope", "Machine gun scope", touch ? "AIM / ALT toggles the 6\xD7 scope." : "Right click toggles the 6\xD7 scope. Wheel zooms up to 14\xD7.")), this.on && this.sp < 0 && this.w === 1 && S.mode === "WALK" && !this.toldScope && (this.toldScope = 1, hud.hint("scope", "Sniper scope", touch ? "AIM / ALT toggles the 10\xD7 scope. Pinch up to 40\xD7." : "Right click toggles the 10\xD7 scope. Mouse wheel zooms up to 40\xD7!"));
  }
  chest(t) {
    let n = mpx.foot(null).find((o) => o.id === t);
    return n ? n.p.clone().addScaledVector(n.p.clone().normalize(), 9e-4) : null;
  }
  targets() {
    let t = [];
    for (let n of mpx.hulls()) n.id && !n.me && t.push({ ship: n.id, at: () => mpx.hulls().find((o) => o.id === n.id)?.p });
    for (let n of mpx.drones()) t.push({ o: n, at: () => mpx.drones().includes(n) && !n.dead ? n.mid || n.p : null });
    for (let n of mpx.foot(null)) t.push({ foot: n.id, at: () => this.chest(n.id) });
    return t;
  }
  track(t) {
    this.on && this.sp < 0 && this.w === 2 && S.mode === "WALK" && !this.toldLock && (this.toldLock = 1, hud.hint("lock", "Rocket tracker", touch ? "Hold the second fire button near a target until it says LOCKED." : "Hold the right button near a target until it says LOCKED, then fire."));
    let n = this.mk;
    if (!(this.on && this.sp < 0 && this.w === 2 && this.alt())) {
      this.tgt = null, n.className && (n.className = "");
      return;
    }
    let o = new V(0, 0, -1).applyQuaternion(cam.quaternion);
    S.F.rot && o.applyQuaternion(S.F.b.qInv), o.normalize();
    let i = (u) => {
      let h = t4.copy(u).sub(camF), d = h.length();
      return d < 0.6 && d > 3e-3 ? h.dot(o) / d : -1;
    }, s = this.tgt, a = s?.at();
    if (!a || i(a) < 0.9) {
      s = null;
      let u = 0.94;
      for (let h of this.targets()) {
        let d = h.at();
        if (!d) continue;
        let p = i(d), m = p + (h.foot ? 0.012 : h.ship ? 0 : 6e-3);
        p > 0.94 && m > u && (u = m, s = h, a = d);
      }
      this.tlock = 0, s && snd.play("bd_bepbep", 0.2, 1.6), this.tgt = s;
    }
    if (!s) {
      n.className = "seek", n.style.transform = `translate(${innerWidth / 2}px,${innerHeight / 2}px)`;
      return;
    }
    let r = this.tlock > 0.45;
    this.tlock += t;
    let l = this.tlock > 0.45;
    l && !r && snd.play("bd_bepbep", 0.45);
    let c = this.toCam(a, new V()).project(cam);
    n.className = l ? "on" : "trk", n.style.transform = `translate(${((c.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - c.y) / 2 * innerHeight).toFixed(1)}px)`;
  }
  ship(t) {
    let n = (S.mode === "FLY" || S.mode === "LANDED") && !S.dead && !S.nuke && !S.racing && !S.stand;
    if (S.hot = n && (S.F.b === S.nav && S.F.rot && solid(S.nav) && S.navAlt < 30 || mpx.close(4)), !(S.hot && !this.jam && (I.lmb || I.hold.fire))) {
      this.heat = Math.max(0, this.heat - t * 0.5), this.jam && this.heat < 0.3 && (this.jam = 0), this.gap = Math.max(0, this.gap - t);
      return;
    }
    for (this.gap -= t; this.gap <= 0 && !this.jam; this.gap += 0.14) this.round();
    this.gap = Math.max(this.gap, -0.02);
  }
  round() {
    let t = (g) => S.F.rot ? g.applyQuaternion(S.F.b.qInv) : g, n = new V(0, 0, -1).applyQuaternion(S.q), o = t(new V(0, 0, -1).applyQuaternion(cam.quaternion)).normalize();
    S.mode !== "LANDED" && o.dot(n) < 0.7 && o.copy(n);
    let i = camF.clone();
    this.shots = (this.shots || 0) + 1, this.lastShip = S.time;
    let s = null, a = 0.9991, r = (g, y = 0) => {
      let v = t4.copy(g).sub(i), w = v.length();
      if (w > 1.3 || w < (y ? 3e-3 : 0.012)) return;
      let M = v.dot(o) / w, A = y ? Math.min(a, Math.cos(Math.atan((y + 1) / (w * 1e3)))) : a;
      M > A && (a = Math.max(a, M), s = g.clone());
    };
    for (let g of mpx.hulls()) g.me || r(g.p);
    for (let g of mpx.drones()) r(g.mid || g.p, g.local ? g.r : 0);
    for (let g of mpx.foot(null)) r(t2.copy(g.p).addScaledVector(t1.copy(g.p).normalize(), 9e-4).clone());
    if (!s && S.mode === "LANDED") {
      let g = S.pos.clone().normalize(), y = o.clone().addScaledVector(g, -o.dot(g)).normalize(), v = 0.975, w = (M) => {
        let A = t4.copy(M).sub(S.pos), S2 = A.dot(g), x = A.addScaledVector(g, -S2).length();
        if (x > 0.09 || x < 4e-3 || S2 > x + 4e-3) return;
        let b = A.dot(y) / x;
        b > v && (v = b, s = M.clone());
      };
      for (let M of mpx.hulls()) M.me || w(M.p);
      for (let M of mpx.drones()) w(M.mid || M.p);
      for (let M of mpx.foot(null)) w(t2.copy(M.p).addScaledVector(t1.copy(M.p).normalize(), 9e-4).clone());
    }
    if (!s) {
      let g = i.clone().addScaledVector(o, 1.3), y = this.ground(i, g, 2, 4);
      s = i.clone().addScaledVector(o, y > 0 ? Math.max(0.03, y * 1.3) : 0.7);
    }
    let l = new V(1, 0, 0).applyQuaternion(S.vis), c = S.vel.clone().multiplyScalar(1e3), u = (g) => {
      let y = new V(g * 1.7, 0.22, -2.42).multiplyScalar(1e-3).applyQuaternion(S.vis).add(S.pos), v = s.clone().sub(y).normalize(), w = 3e-3;
      return v.x += (R() - R()) * w, v.y += (R() - R()) * w, v.z += (R() - R()) * w, [y, v.normalize()];
    }, [h, d] = u(-1), [p, m] = u(1);
    EA.note("shot", h, 140, true), mpx.fire(h, d, 8, this.shots, 0, c), this.S.flash(h, 1.2, c), this.S.flash(p, 1.2, c), this.launch(8, h, d, this.shots, { own: true, p2: p, d2: m, vel: c }), snd.play(this.shots % 2 ? "laser1" : "laser2", 0.34, 0.97 + R() * 0.06), S.shake = Math.max(S.shake, 0.1), this.kick = Math.min(1, this.kick + 0.3), (this.heat += 0.042) >= 1 && (this.heat = 1, this.jam = 1, snd.play("bd_dryfire", 0.5, 0.7));
  }
  shoot(t, n = 0, o = 0) {
    let i = S.man, s = t3.set(0, 0, -1).applyQuaternion(cam.quaternion);
    S.F.rot && s.applyQuaternion(S.F.b.qInv), s.normalize();
    let a = S.view === 1 ? camF.clone() : camF.clone().addScaledVector(s, i.dist / 1e3), r = Math.floor(R() * 1e9);
    this.kick = Math.min(1.4, this.kick + (t === 10 ? 0.4 : t === 11 ? 0.7 : 1)), S.shake = Math.max(S.shake, t === 10 ? 0.08 : t === 3 ? 0.05 : t === 12 ? 0.6 : 0.3), BW.poke(a, s);
    let l = this.muzzle(new V(), o), c = a.clone(), u = s.clone(), h = t === 2 && this.tlock > 0.45 ? this.tgt : null, d = t === 2 ? h ? h.ship || -(h.foot || 0) : this.lockOn(a, s) : n, p = S.stand ? S.vel.clone().multiplyScalar(1e3) : null;
    EA.note("shot", a, t === 17 ? 15 : 120, true), mpx.fire(c, u, t, r, d, p), this.launch(t, c, u, r, { own: true, from: l, lock: d > 0 ? d : 0, seek: h?.at, vel: p }), S.view !== 1 && t !== 12 && this.S.flash(l, 1, p), t === 0 && this.S.spark(l, t4.copy(s).multiplyScalar(13), this.low ? 6 : 14, 3);
  }
  aim() {
    let t = new V(0, 0, -1).applyQuaternion(cam.quaternion);
    return S.F.rot && t.applyQuaternion(S.F.b.qInv), t.normalize(), [S.view === 1 ? camF.clone() : camF.clone().addScaledVector(t, S.man.dist / 1e3), t];
  }
  bolts(t) {
    let n = 0;
    for (let [o, i] of this.arcs) {
      if (S.time > i.end || i.F !== S.F.b) {
        this.arcs.delete(o);
        continue;
      }
      let s = (this.bolt ||= [])[n] ||= new Arc(this.scene);
      if (n++, i.own) {
        let [r, l] = this.aim();
        i.p.copy(r), i.d.copy(l);
      }
      let a = new V();
      this.toCam(i.own ? this.muzzle(new V()) : i.from || i.p, a), s.set(a, this.toCam(i.p.clone().addScaledVector(i.d, (i.len || BEAM) * i.k), new V()), t);
    }
    if (this.bolt) for (; n < this.bolt.length; n++) this.bolt[n].m.visible = false;
  }
  bite() {
    let [t, n] = this.aim(), o = S.view === 1 ? t : S.man.pos.clone().addScaledVector(t1.copy(S.man.pos).normalize(), 12e-4), i = o.clone().addScaledVector(n, 25e-4);
    mpx.fire(o, n, 17, 0), BW.poke(o, n), this.kick = Math.min(0.6, this.kick + 0.2);
    let [s, a] = this.near(o, i, true), r = this.ground(o, i, a, 0.3);
    if (r >= 0 && (s = { ground: 1 }, a = r), !s) return;
    let l = o.clone().lerp(i, Math.min(1, a)), c = l.clone().normalize();
    if (this.snd("gaunthit", 0.7), S.shake = Math.max(S.shake, 0.35), this.S.spark(l, n.clone().multiplyScalar(-4).addScaledVector(c, 2), s.foot || s.drone?.critter ? 2 : 6, 3), s.foot && bleed(l, RED, n, 1), !(s.ground && BW.bite(l, n))) {
      if (s.ground) {
        let u = (near.al || [0.35, 0.3, 0.25]).map((d) => Math.min(1, d * 1.7 + 0.04));
        this.S.puff(l, c);
        for (let d = 0; d < (this.low ? 5 : 12); d++) emit(t1.copy(l).addScaledVector(t2.set(R() - 0.5, R() - 0.5, R() - 0.5), 9e-4), t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(55e-4).addScaledVector(c, 2e-3 + R() * 5e-3), 0.8 + R() * 1.2, 0.7 + R() * 0.9, u, 0.75);
        let h = this.sawAt && S.time - this.sawT < 0.6 && l.distanceTo(this.sawAt) < 25e-4;
        this.sawT = S.time, this.sawN = h ? this.sawN + 1 : 1, h || (this.sawAt = l.clone()), this.sawN >= 4 && this.sawN % 4 === 0 && (DG.blast(l, n, 17), this.sawAt.copy(l));
        return;
      }
      s.wall && mpx.struck(s.wall, l, n, 3), s.rock ? this.rock(s.rock, 8, c, true) : this.credit(s, 17, 1, n);
    }
  }
  lockOn(t, n) {
    let o = 0, i = 0.99;
    for (let s of mpx.hulls()) {
      if (!s.id || s.me) continue;
      let a = t4.copy(s.p).sub(t), r = a.length();
      if (r > 0.9 || r < 0.012) continue;
      let l = a.dot(n) / r;
      l > i && (i = l, o = s.id);
    }
    return o;
  }
  muzzle(t, n = 0) {
    if (S.car && S.view !== 1) return t.set(0, 11e-4, 0).applyQuaternion(S.car.q).add(S.car.p);
    if (S.rv && !S.rv.k && S.view !== 1) return mpx.seat(t).addScaledVector(S.rv.h, 15e-4);
    if (S.view === 1) this.vm.muzzle(t, cam.fov) || t.set(0.1, -0.12, -0.7), t.applyQuaternion(cam.quaternion).multiplyScalar(1e-3);
    else {
      let o = pilot.gun;
      o.updateWorldMatrix(true, false), t.copy(o.userData.hold.muzzle).applyMatrix4(o.matrixWorld).multiplyScalar(1e-3);
    }
    return S.F.rot && t.applyQuaternion(S.F.b.qInv), t.add(camF);
  }
  grip(t) {
    return pilot.gun.getWorldPosition(t).multiplyScalar(1e-3), S.F.rot && t.applyQuaternion(S.F.b.qInv), t.add(camF);
  }
  shell(t) {
    if (this.low && t === "link") return;
    let n = cam.quaternion, o = (s, a, r, l) => (s.set(a, r, l).applyQuaternion(n), S.F.rot && s.applyQuaternion(S.F.b.qInv), s), i = S.view === 1 ? o(new V(), 0.2, -0.3, -0.72).multiplyScalar(1e-3).add(camF) : this.grip(new V());
    this.S.casing(t, i, S.stand ? o(new V(), 1.4 + R() * 0.9, 1.8 + R() * 0.9, 0).addScaledVector(S.vel, 1e3) : o(new V(), 1.4 + R() * 0.9, 1.8 + R() * 0.9, -0.2 + R() * 0.4));
  }
  launch(t, n, o, i, s) {
    let a = rng(i), r = (d) => (a() - a()) * d * RAD, l = t4.copy(n).normalize().clone(), c = o.clone().cross(l).normalize(), u = c.clone().cross(o), h = (d, p) => o.clone().addScaledVector(c, Math.tan(d)).addScaledVector(u, Math.tan(p)).normalize();
    if (t === 0) {
      let d = /* @__PURE__ */ new Map(), p = s.lock === 30;
      for (let m = 0; m < (p ? 20 : 9); m++) {
        let g = this.ray(n, p ? h(r(9), r(4)) : m < 4 ? h(r(5), r(1)) : h(r(2.5), r(2.5)), s, 0.5, m % 2 === 0), y = g?.foot || g?.ship || g?.drone;
        if (y && (y.id || g.drone)) {
          let v = d.get(y) || [g, 0];
          v[1]++, d.set(y, v);
        }
      }
      if (s.own) for (let [m, g] of d.values()) this.credit(m, 0, g, o);
    } else if (t === 15) {
      let d = this.ray(n, o, { ...s, lock: 0, far: FARSHOT, v: 1800 }, 45, true);
      d && s.own && this.credit(d, 15, d.head ? 2 : 1, o);
    } else if (t === 10 && SHOT[s.lock]) {
      let d = SHOT[s.lock];
      for (let p = 0; p < (d.n || 1); p++) this.ball(10, n, h(r(d.a), r(d.a)), { ...s, lock: 0, shot: d });
    } else if (t === 10) for (let d of s.lock === 1 ? [-5, 5] : s.lock === 2 ? [-5] : s.lock === 3 ? [5] : [0]) {
      let p = s.lock > 1 ? 0.8 : 2.4;
      this.ball(10, n.clone().addScaledVector(c, d * U / 1e3), h(r(p), r(p)), { ...s, lock: 0 });
    }
    else if (t === 8) for (let [d, p] of [[n, o], [s.p2, s.d2 || o]]) {
      if (!d) continue;
      let m = this.ray(d, p, { ...s, far: 1.3, v: 420, laser: 1 }, 1.5, true);
      m && s.own && (this.credit(m, 8, 1, p), m.ground && (this.lh = (this.lh || 0) + 1) % 6 === 0 && DG.blast(m.p, p, 8));
    }
    else t === 30 ? this.quake(n, o, clamp((s.lock || 100) / 100, 0.4, 1), s) : K[t] && this.ball(t, n, o, s);
  }
  ball(t, n, o, i) {
    this.B.length > 220 && this.B.shift(), this.B.push({ k: t, p: n.clone().addScaledVector(o, 4e-4), d: o.clone().multiplyScalar(i.shot?.v || K[t].v).add(i.vel || t5v), pow: i.shot?.pow, life: i.shot?.life, off: i.from ? i.from.clone().sub(n) : new V(), own: i.own, id: i.id, lock: i.lock, seek: i.seek, t: 0, bounces: 0, F: S.F.b, n: 0, r: R() * 6 });
  }
  quake(t, n, o, i) {
    let s = t.clone().addScaledVector(n, 0.026), [a, r] = this.near(t, s, i.own, i.id), l = this.ground(t, s, r, 0.5), c = l >= 0 ? l : a ? r : -1, u = t4.copy(t).normalize().clone(), h = i.from || t;
    for (let p = 0; p < (this.low ? 6 : 16); p++) this.S.add({ f: ["EXPLA", "EXPLB", "EXPLC", "EXPLD", "EXPLE"], t: 2, p: h, v: n.clone().multiplyScalar(26 + R() * 30).add(t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(16)), s: 0.5 + R() * 0.6, a: 0.7, m: 2 });
    if (c < 0) {
      this.S.fume(t.clone().addScaledVector(n, 6e-3), 2, 0.4, 6);
      return;
    }
    let d = t.clone().lerp(s, Math.min(1, c));
    if (this.S.smoke(d, 6, 2.2, 0.5, 3, 5), this.boom({ k: 30, own: i.own, d: n.clone(), pow: o }, d, l >= 0 ? null : a), i.own && S.mode === "WALK" && this.S) {
      let p = n.dot(u);
      !S.under && p < -0.5 && (S.man.vz = Math.max(S.man.vz, 150 * o));
    }
  }
  score(t, n, o, i, s) {
    this.mark = 0.25, S.time - (this.ot || 0) > 0.12 && (this.ot = S.time, i || snd.play("h_splat", 0.3, 1.5)), mpx.hit(t, n, o, i, s);
  }
  credit(t, n, o, i) {
    t.foot ? this.score(t.foot.id, n, o, 0, i) : t.ship?.id && !t.ship.me ? this.score(t.ship.id, n, o, 1) : t.drone && (this.mark = 0.25, mpx.dhit(t.drone, n, o));
  }
  other(t, n, o, i, s, a, r, l) {
    if (s === 24) return this.otherSpecial(t, n.normalize(), o, i, r, a);
    if (s === 17) {
      let v = this.vol(t), w = "gauntloop", M = this.hum ||= /* @__PURE__ */ new Map(), A = M.get(o) || {};
      if (!A.s || A.n !== w) {
        try {
          A.s?.stop();
        } catch {
        }
        A.s = this.snd(w, 0.8 * v + 0.01, 0.4), A.n = w;
      }
      A.end = S.time + 0.35, M.set(o, A);
      return;
    }
    let c = s === 8 && mpx.hulls().find((v) => v.id === o), u = c ? t.clone().addScaledVector(c.r, 34e-4) : null, h = s === 2 && r < 0 ? -r : 0, d = h && mpx.hulls().find((v) => v.me)?.id === h;
    if (this.launch(s, t, n.normalize(), a, { own: false, id: o, from: i, lock: s === 2 && r < 0 ? 0 : r, seek: h ? () => d ? S.man.pos.clone().addScaledVector(S.man.pos.clone().normalize(), 9e-4) : this.chest(h) : null, vel: l, p2: u }), s === 8) {
      let v = this.vol(t);
      return this.S.flash(t, 1.2, l), u && this.S.flash(u, 1.2, l), snd.play("laser1", 0.5 * v, 0.85);
    }
    let p = this.vol(t), m = 1 - p, [g, y] = { 0: ["arm_shotgun", "bd_farsht"], 2: ["arm_rocket"], 10: ["arm_mg", "bd_farhmg"], 12: ["arm_bfg", "bd_distantexp"], 15: ["arm_sniper", "bd_farsht"], 26: ["arm_gl"], 30: ["arm_breaker", "bd_distantexp"] }[s] || [];
    g && (snd.play(g, 0.7 * p, 0.97 + R() * 0.06), y && snd.play(y, 0.3 * m * Math.min(1, p * 4)), i && s !== 12 && this.S.flash(i, s === 30 ? 2.4 : 1));
  }
  vol(t) {
    return 1 / (1 + t.distanceTo(S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos) * 1e3 / 28);
  }
  near(t, n, o, i) {
    let s = null, a = 2;
    for (let c of near.hits) {
      if (o && c === S.car) continue;
      let [u, h] = segDist(t, n, c.c);
      if (c.box) {
        if (u < c.r * 1.6 + 1) {
          let d = SR.cross(t, n, c);
          d < a && (a = d, s = { rock: c });
        }
        continue;
      }
      if (u < c.r && h < a && (a = h, s = { rock: c }), c.tree) for (let d of [0.5, 1.4]) {
        let [p, m] = segDist(t, n, t3.copy(c.p).addScaledVector(t4.copy(c.p).normalize(), d * c.s / 1e3));
        p < 0.5 * c.s && m < a && (a = m, s = { rock: c });
      }
    }
    for (let c of mpx.foot(o ? null : i)) {
      let u = c.p.clone().normalize();
      for (let h of [0.35, 0.85, 1.35, 1.7]) {
        let [d, p] = segDist(t, n, t3.copy(c.p).addScaledVector(u, h / 1e3).clone());
        d < (h > 1.5 ? 0.24 : 0.4) && p < a && (a = p, s = { foot: c, head: h > 1.5 });
      }
    }
    if (!o) {
      let c = t4.copy(S.man.pos).normalize().clone();
      if (S.mode === "WALK") for (let u of [0.35, 0.85, 1.35]) {
        let [h, d] = segDist(t, n, t3.copy(S.man.pos).addScaledVector(c, u / 1e3).clone());
        h < 0.4 && d < a && (a = d, s = { me: 1 });
      }
    }
    for (let c of mpx.hulls()) if (!(o && c.me && S.mode !== "WALK" || !o && c.id === i)) for (let [u, h] of [[0, 1.9], [-3.8, 1], [3.8, 1], [-7.6, 3.4], [7.6, 3.4]]) {
      let [d, p] = segDist(t, n, t3.copy(c.p).addScaledVector(c.r, u / 1e3).clone());
      d < h && p < a && (a = p, s = { ship: c });
    }
    for (let c of mpx.drones()) {
      if (c.hit?.call) {
        let d = c.hit(t, n);
        d < a && (a = d, s = { drone: c });
        continue;
      }
      let [u, h] = segDist(t, n, c.p);
      u < (c.r || 1.05) && h < a && (a = h, s = { drone: c });
    }
    let r = mpx.wallRay?.(t, n);
    r && r.k < a && (a = r.k, s = { wall: r.q });
    let l = RU.ray(t, n);
    return l < a && (a = l, s = { ground: 1 }), [s, a];
  }
  solid(t) {
    return !small(S.F.b) && (S.F.rot && !S.sea ? DG.rock(t) : t.length() < groundAt(t)) || !!mpx.inside?.(t);
  }
  ground(t, n, o, i) {
    let s = t.distanceTo(n) * 1e3, a = Math.min(s, s * o), r = mpx.site?.(t, n, a / s), l = r ? r.f : -1;
    l >= 0 && (a = l * s);
    let c = cast(t, n, r?.all ? (u) => !!mpx.inside?.(u) || DG.near(u, 2e-3) && DG.rock(u) : (u) => this.solid(u), a, i, r ? 2.5 : 8);
    return c >= 0 ? c : l;
  }
  ray(t, n, o, i, s) {
    let a = t.clone().addScaledVector(n, o.far || 0.28), [r, l] = this.near(t, a, o.own, o.id), c = this.ground(t, a, l, 0.8);
    c >= 0 && (r = { ground: 1 }, l = c);
    let u = new V().lerpVectors(t, a, Math.min(1, l));
    if (s) {
      let h = this.tr[this.ti = (this.ti + 1) % this.tr.length], d = o.from || t;
      h.p.copy(d), h.d.copy(u).sub(d), h.l = h.d.length() * 1e3, h.d.normalize(), h.t = 1, h.x = 0, h.F = S.F.b, h.v = o.v || 0, h.laser = !!o.laser, h.vel = o.vel || null, h.ride = o.own && o.laser && S.mode === "FLY", h.m.material.color.setRGB(o.laser ? 9 : 3.4, o.laser ? 0.35 : 2.3, o.laser ? 0.2 : 0.9);
    }
    if (!r && o.own && !o.laser && S.under > 40) {
      let h = DG.room(t, n);
      h > 0 && h < 30 && (r = { ground: 1 }, u.copy(t).addScaledVector(n, h));
    }
    if (!r) return null;
    if (r.p = u, this.impact(r, n, i, o.own), o.v && r.ground) for (let h = 0; h < 2; h++) this.S.fume(r.p, 0.9, 0.55, 3);
    return r;
  }
  impact(t, n, o, i) {
    let s = t4.copy(t.p).normalize().clone(), a = this.vol(t.p);
    t.p.addScaledVector(n, -6e-5), this.S.puff(t.p, s), t.foot && bleed(t.p, RED, n, 1.2), t.drone?.alien || t.drone?.person || t.drone?.dog ? snd.play("h_splat", 0.3 * a + 0.03, 1.5 + R() * 0.5) : t.ship || t.drone ? snd.play("clang", 0.3 * a + 0.02, 1.5 + R() * 0.4) : !t.foot && !t.me && R() < 0.5 && S.time - (this.rt || 0) > 0.09 && (this.rt = S.time, snd.play(`bd_ricoche${1 + Math.floor(R() * 7)}`, 0.3 * a)), t.rock && this.rock(t.rock, o, s, i, t.p, n), t.wall && i && mpx.struck(t.wall, t.p, n, o), t.ground && i && (DG.chip(t.p, n, o), BW.shot(t.p, n, o)), t.ground && !mpx.inside?.(t1.copy(t.p).addScaledVector(n, 3e-4)) && !DG.near(t.p, 2e-4) && marks.spot(t.p, S.F.b, groundAt);
  }
  rock(t, n, o, i, s, a) {
    if (!t.c && !(t = near.hits.find((u) => u.key === t.key))) return;
    if (t.street) return SR.hit(t, n, i, s, a);
    if (t.stack) return mpx.stack(t, n, o, i, s, a);
    if (t.hp <= 0 || (t.hp -= n, t.hp > 0)) return;
    let r = this.vol(t.c);
    if (near.crush(t), t.tree) return this.timber(t, r);
    snd.play("crumble", Math.min(0.85, 0.35 + t.r * 0.5) * Math.max(0.25, r), 1.2 - Math.min(0.5, t.r * 0.25));
    let l = t.col || near.al || [0.4, 0.38, 0.35], c = a ? a.clone().multiplyScalar(6 + Math.min(18, n * 0.4)).addScaledVector(o, 5 + t.r * 3) : o.clone().multiplyScalar(7);
    DB.burst(t.c.clone(), c, { n: this.low ? 8 : Math.round(14 + t.r * 14), size: clamp(t.r * 0.38, 0.12, 0.95), speed: 10 + t.r * 6, mix: [6, 1], glow: 0, tint: l });
    for (let u = 0; u < 14 + t.r * 22; u++) emit(t1.copy(t.c).addScaledVector(t3.set(R() - 0.5, R() - 0.5, R() - 0.5), t.r * 12e-4), t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(9e-3).addScaledVector(o, 2e-3 + R() * 5e-3), 0.12 + R() * (0.4 + t.r * 0.7), 0.6 + R(), l.map((h) => Math.min(1, h * (1.4 + R()))));
    i && (S.crushed = (S.crushed || 0) + 1);
  }
  timber(t, n) {
    let o = t.p.clone().normalize(), i = t.p.clone().addScaledVector(o, 2.2 * t.s / 1e3), s = i.distanceTo(S.man.pos) * 1e3;
    this.S.boom(i, o, 1.6 * t.s), this.S.boom(t.p.clone().addScaledVector(o, 0.8 * t.s / 1e3), o, 0.9 * t.s), DB.timber(t.p, t.s), snd.play("crumble", Math.min(0.9, 0.5 + t.s * 0.3) * Math.max(0.25, n), 0.75), snd.play(R() < 0.5 ? "bd_explode1" : "bd_explode2", 0.45 * n + 0.03, 1.2), snd.play("boom_deep2", 0.5 * n + 0.03, 1.15);
    for (let a = 0; a < 10; a++) emit(t1.copy(i).addScaledVector(t3.set(R() - 0.5, R() - 0.5, R() - 0.5), t.s * 22e-4), t2.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(5e-3).addScaledVector(o, 1e-3), 0.8 + R() * 1.4, 1 + R() * 1.6, a < 5 ? [0.12, 0.11, 0.1] : [0.1, 0.22, 0.06]);
    S.shake = Math.max(S.shake, 1.8 / (1 + s / 10));
  }
  boom(t, n, o) {
    let i = BOOM[t.k], s = t4.copy(n).normalize().clone(), a = this.vol(n), r = n.distanceTo(S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos) * 1e3, l = n.clone().addScaledVector(s, 3e-4), c = t.k === 12, u = t.k === 26 || t.k === 30;
    c ? this.S.green(l, s) : this.S.boom(l, s, i.z), c ? snd.play("bfg_boom", 1.15 * a + 0.1) : u ? (snd.play("ns_gr_explode", 0.92 * a + 0.05), snd.play("bd_explode2", 0.6 * a + 0.03)) : snd.play(R() < 0.5 ? "bd_explode1" : "bd_explode2", 0.75 * a + 0.03), r > 40 && snd.play("bd_distantexp", 0.35 / (1 + r / 400)), S.shake = Math.max(S.shake, (c ? 3 : u ? 2.4 : 1.6) / (1 + r / 9));
    for (let m of [...near.hits]) !(t.own && m === S.car) && m.c.distanceTo(n) * 1e3 < i.r * (u ? 0.95 : 0.64) + m.r && this.rock(m, u ? 95 : 60, s, t.own, m.car || m.wreck ? n : null, t.d);
    EA.note("blast", n, 130, t.own), SR.jolt(n, i.r * (u ? 1.85 : 1.5), t.own);
    for (let m = 0; m < (this.low ? 5 : 12); m++) {
      let g = t1.copy(n).addScaledVector(t2.set(R() - 0.5, R() - 0.5, R() - 0.5), 16e-4);
      !mpx.inside?.(g) && !DG.near(g, 2e-4) && marks.spot(g, S.F.b, groundAt);
    }
    if (!t.own) return;
    let h = S.under > 1;
    mpx.blast?.(n, i.r, c ? 90 : u ? 58 : 34);
    let d = (m, g, y, v, w) => {
      (g || y < i.r && !(w && mpx.inside && cast(n, w, mpx.inside) >= 0)) && this.credit(m, t.k, g ? 2 : +(1 - y / i.r).toFixed(2), v);
    };
    for (let m of mpx.hulls()) m.id && !m.me && d({ ship: m }, o?.ship === m, Math.max(0, m.p.distanceTo(n) * 1e3 - 5));
    for (let m of mpx.drones()) d({ drone: m }, o?.drone === m, m.dist?.call ? m.dist(n) : Math.max(0, m.p.distanceTo(n) * 1e3 - 1), void 0, m.mid || m.p);
    for (let m of mpx.foot(null)) {
      let g = o?.foot?.id === m.id;
      d({ foot: m }, g, Math.max(0, t3.copy(m.p).addScaledVector(t1.copy(m.p).normalize(), 9e-4).distanceTo(n) * 1e3 - 0.4), g ? t.d : Q1.shove(n, m.p, 1, new V()), t3.clone());
    }
    c && this.rays(t);
    let p = S.man;
    if (S.mode === "WALK" && !S.hop) {
      let m = Q1.blast(n, p.pos, i.me, true);
      m.p > 0 && (h || !p.air || Q1.push(p, m.push, S.F.b.g || 1), h || mpx.self(t.k, m.p * 0.5));
    }
    DG.blast(n, t.d.clone().normalize(), t.k, t.pow || 1);
  }
  rays(t) {
    let n = S.mode === "WALK" || S.mode === "EVA", o = (n ? S.man.pos : S.pos).clone();
    o.addScaledVector(t1.copy(o).normalize(), 14e-4);
    let i = t.d.clone().normalize(), s = (a, r, l) => {
      let c = r.clone().sub(o), u = c.length() * 1e3;
      u > REACH || u < 0.1 || c.normalize().dot(i) < 0.707 || this.ground(o, r, 0.97, 0.8) >= 0 || (this.S.add({ f: ["BFGBA", "BFGBB", "BFGBC", "BFGBD", "BFGBE", "BFGBF", "BFGBG"], t: 2, p: r, s: 0.6, a: 0.75, m: 2 }), this.credit(a, 13, clamp(Math.round(RAYS / 90 * 2 * Math.atan(l / u) / RAD), 1, RAYS), c));
    };
    for (let a of mpx.foot(null)) s({ foot: a }, a.p.clone().addScaledVector(t1.copy(a.p).normalize(), 11e-4), 0.4);
    for (let a of mpx.hulls()) a.id && !a.me && s({ ship: a }, a.p.clone(), 3);
    for (let a of mpx.drones()) s({ drone: a }, (a.mid || a.p).clone(), 1);
  }
  fly(t, n) {
    let o = K[t.k];
    if (t.t += n, t.F !== S.F.b || t.t > (t.life || o.life)) return t.k === 26 && this.boom(t, t.p, null), false;
    let i = t4.copy(t.p).normalize().clone();
    if (t.k === 26 && t.d.addScaledVector(i, -Math.max(5, Math.min(25, S.F.b.g || 9.8)) * 1.4 * n), BOOM[t.k] && mpx.wind?.(t.p, t.d, n), (t.lock || t.seek) && t.t > 0.08) {
      let x = t.seek ? t.seek() : mpx.hulls().find((b) => b.id === t.lock)?.p;
      if (x) {
        let b = Math.min(165, t.d.length() + 130 * n);
        t.d.normalize().lerp(t2.copy(x).sub(t.p).normalize(), Math.min(1, n * (t.seek ? 7 : 3.4))).normalize().multiplyScalar(b);
      } else t.lock = 0, t.seek = null;
    }
    t.fast === void 0 && (t.fast = S.under > 60 && BOOM[t.k] ? Math.max(1, DG.room(t.p, t2.copy(t.d).normalize()) / 0.1) : 1);
    let s = t.p.clone().addScaledVector(t.d, n / 1e3 * t.fast), [a, r] = this.near(t.p, s, t.own, t.id), l = this.ground(t.p, s, r, 0.5);
    if (l >= 0 && (a = { ground: 1 }, r = l), a) {
      let x = new V().lerpVectors(t.p, s, Math.min(1, r)).addScaledVector(t.d, -8e-5 / o.v);
      if (t.k === 26 && (a.ground || a.wall) && t.bounces < 1 && t.t < 1.35) {
        t.bounces++, t.p.copy(x).addScaledVector(i, 2e-4);
        let b = t.d.dot(i);
        return b < 0 && t.d.addScaledVector(i, -b * 1.55), t.d.multiplyScalar(0.62), snd.play("ns_gr_bounce", 0.6 * this.vol(x) + 0.05), true;
      }
      if (BOOM[t.k]) this.boom(t, x, a);
      else if (t.k === 10) {
        let b = t.d.clone().normalize();
        if (a.p = x.clone(), this.impact(a, b, 1, t.own), t.own) if (a.drone?.local) mpx.dhit(a.drone, 10, t.pow || 1);
        else for (let T = 0; T < Math.min(2, t.pow || 1); T++) this.credit(a, 10, 1, b);
      } else {
        let b = this.vol(x);
        this.S.zap(x, i), snd.play("impact", 0.35 * b + 0.02, 1.25 + R() * 0.2), a.rock && this.rock(a.rock, 2, i, t.own, x, t.d.clone().normalize()), a.wall && t.own && mpx.struck(a.wall, x, t.d.clone().normalize(), 4), t.own && this.credit(a, t.k, 1, t.d.clone().normalize()), a.ground && !mpx.inside?.(x) && !DG.near(x, 2e-4) && marks.spot(x, S.F.b, groundAt);
      }
      return false;
    }
    t.p.copy(s), t.n += n / TIC;
    let c = Math.max(0, 1 - t.t / 0.22), u = t1.copy(t.p).addScaledVector(t.off, c).clone(), h = this.toCam(u, new V()), d = h.length(), p = clamp((d - 0.5) / 1.2, 0, 1);
    if (t.k === 26) return this.S.put("LENYA", h, 0.24, 0.55 * p, 2), this.S.put("EXPLA", h, 0.22, 0.65 * p, 2, t.r + t.t * 14), t.n > 1 && (t.n %= 1, this.S.trail(u)), true;
    if (t.k === 10) {
      let x = toW(t2.copy(t.d), t3).normalize();
      this.S.put("LENYA", h, 0.1, 0.5 * p, 2);
      for (let b = 0; b < (this.low ? 4 : 8); b++) this.S.put("SPKOB", t1.copy(h).addScaledVector(x, -b * 0.16), 0.09 - b * 6e-3, (1 - b * 0.11) * p, 2);
      return true;
    }
    if (t.k === 12) {
      if (this.S.put("LENGB", h, 0.5, 0.35 * p, 2), this.S.put(Math.floor(t.t / TIC) % 2 ? "BFS1B" : "BFS1A", h, 0.7, 1, 1), t.n > 1) {
        t.n %= 1;
        for (let x = 0; x < 2; x++) this.S.add({ f: ["SPKGA"], life: 22, p: t1.copy(u).addScaledVector(t2.set(R() - 0.5, R() - 0.5, R() - 0.5), 8e-4), v: t3.set(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(3).clone(), s: 0.05, k: 0.045, m: 2 });
      }
      return true;
    }
    t.n > 1 && (t.n %= 1, t.k === 2 ? this.S.trail(u) : this.S.wisp(u));
    let m = toW(t2.copy(t.d), t3).normalize().applyQuaternion(t5.copy(cam.quaternion).invert()), g = Math.hypot(m.x, m.y), y = -m.z, v = Math.atan2(m.y, m.x), w = m.x > 0 ? v : v - Math.PI, M = m.x > 0 ? -1 : 1, A = t.k === 2 ? 1 : 0.6;
    this.S.put(t.k === 2 ? "LEYSO" : "LENYA", t1.copy(h).addScaledVector(toW(t2.copy(t.d), t3).normalize(), -0.5 * A), t.k === 2 ? 0.6 : 0.14, 0.8 * p, 2);
    let S2 = y > 0.92 ? "MISLA5" : y > 0.38 ? "MISLA4A6" : y > -0.38 ? "MISLA3A7" : y > -0.92 ? "MISLA2A8" : "MISLA1";
    return this.S.put(S2, h, 0.5 * A, p, 1, g > 0.3 ? w : 0, g > 0.3 ? M : 1), true;
  }
  toCam(t, n) {
    return toW(t2.copy(t).sub(camF), n).multiplyScalar(1e3);
  }
  update(t) {
    this.ship(t);
    let n = S.man, o = S.mode === "WALK" && n.armed && !S.hop || !!S.stand || S.mode === "EVA" && S.view === 1 && !S.hop && !S.grab && this.curSpecial?.kind === "ripper";
    for (this.on = o && S.gun && !S.building && !AR.AR.open, I.lmb || I.hold.fire ? (this.pf || (this.at.fire = S.time), this.pf = 1) : this.pf = 0, this.alt() ? (this.pa || (this.at.alt = S.time), this.pa = 1) : this.pa = 0, this.on || (this.at.fire = this.at.alt = -9), !o && (this.shown || this.zoomed) && (this.gen = this.run(), this.wait = 0, this.shown = 0, this.zoomed = 0, this.z = 1, this.quiet(), this.fr = no(1)), this.kick *= Math.exp(-t * 11), this.zs += (this.z - this.zs) * Math.min(1, t * 22), this.acc = Math.min(6, this.acc + t / TIC); this.acc >= 1; ) this.acc--, this.tic();
    if (pilot.gun.userData.set(this.visIdx), this.track(t), this.lens(), this.view(t), this.hud(), this.bolts(t), this.hum) {
      for (let [s, a] of this.hum) if (S.time > a.end) {
        try {
          a.s?.stop();
        } catch {
        }
        this.hum.delete(s);
      }
    }
    this.B = this.B.filter((s) => this.fly(s, t)), this.CB = this.CB.filter((s) => this.flyRelic(s, t));
    for (let s of this.tr) if (s.t) {
      s.ride ? s.p.addScaledVector(S.vel, t) : s.vel && s.p.addScaledVector(s.vel, t / 1e3), s.x += (s.v || 153) * t;
      let a = Math.min(s.laser ? 48 : s.v ? 12 : 3.2, s.x + 0.2), r = s.laser ? 11 : s.v ? 3.5 : 1;
      if (s.F !== S.F.b || s.x >= s.l) {
        s.t = 0, s.m.visible = false;
        continue;
      }
      s.m.visible = s.x > 0.6, this.toCam(t1.copy(s.p).addScaledVector(s.d, s.x / 1e3), s.m.position), s.m.quaternion.setFromUnitVectors(Z, toW(s.d, t3).normalize()), s.m.scale.set(r, r, a);
    }
    this.n[4] < 100 && (this.cell += t * 5, this.cell >= 1 && (this.cell--, this.n[4]++)), this.n[7] < MAG[7] && (this.pump += t, this.pump >= 3.2 && (this.pump = 0, this.n[7]++));
    let i = { F: S.F.b, g: S.F.b.g || 1, light: 0.1 + 0.9 * world.lit * (0.25 + 0.75 * (world.day ?? 1)), ear: n.pos, ground: groundAt, toCam: (s, a) => this.toCam(s, a) };
    this.S.update(t, i), i.light = Math.max(0.4, i.light), this.BL.update(t, i);
  }
  view(t) {
    let n = this.curSpecial, o = n ? n.vis : this.w, i = S.view === 1 && !S.car && !(S.rv && !S.rv.k) && (S.mode === "WALK" || S.stand || S.mode === "EVA") && this.on && !this.scoped && cv.r_drawviewmodel;
    if (document.body.classList.toggle("armed", !!this.on), !i) {
      this.vm.hide();
      return;
    }
    let s = S.man, a = DG.D.dark, r = S.under > 3, l = activeDrill();
    this.vm.render(o, t, S.time, s.air ? 0 : Math.min(1, s.mv * 0.4), this.vmDip || 0, r ? 0.5 : world.lit * (0.25 + 0.75 * (world.day ?? 1)), { q: cam.quaternion, tint: r ? a?.ringC : null, full: n ? this.curSlot.ammo / Math.max(1, this.curSlot.max) : Math.min(1, this.n[4] / 100), loaded: n ? this.curSlot.ammo > 0 : this.n[2] > 0, shots0: n ? Math.ceil(this.curSlot.ammo) : 3, air: s.air ? clamp(-s.vz / 500, -1, 1) : 0, drillTier: l.idx, pulling: BW.B.pulling || 0, sparking: BW.B.sparking || 0 });
  }
  hud() {
    let t = this.curSpecial, n = activeDrill(), o = t ? Math.ceil(this.curSlot.ammo) : this.n[this.want], i = t ? t.name.toUpperCase() : this.want === BW.SAW ? `${n.mk} ${n.name}` : NAMES[this.want], s = `${this.on ? 1 : 0}:${this.sp}:${this.want}:${o}:${i}`;
    if (s === this.hk) return;
    this.hk = s;
    let a = document.querySelector("#ammo");
    a && (a.querySelector("b").textContent = o === 1 / 0 ? "\u221E" : o, a.querySelector("i").textContent = i, a.querySelectorAll("u").forEach((r, e) => r.classList.toggle("on", this.sp < 0 ? e === this.want : e === NAMES.length)));
  }
}
Object.assign(Gun.prototype, SPECIAL);
const t5 = new QU(), t5v = new V();
export const SOUNDS = 'gauntloop gauntend gaunthit dryfire snipin snipout bfgexplo bfgexpl2 bepbep farsht farhmg explode1 explode2 distantexp dscasin1 dscasin2 dscasin3 ricoche1 ricoche2 ricoche3 ricoche4 ricoche5 ricoche6 ricoche7'.split(' ').map(n => 'bd_' + n).concat('mg spin sniper bolt rocket shotgun pump bfg_charge bfg gl drum det breaker_charge breaker reload draw'.split(' ').map(n => 'arm_' + n), ['ns_gr_explode', 'ns_gr_bounce']);
