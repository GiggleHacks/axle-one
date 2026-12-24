// specials.js v2.0 - what the digging relics do (arsenal.js keeps them, armory/relics.js made them). These methods belong to the Gun in gun.js. The Black Hole Ripper's own story is in ripper.js.
// A relic digs about three times as fast as the digging gun, for as long as its fuel lasts: that is the whole joy of it
import * as THREE from 'three'; import { S, near, mpx, hud, emit } from './main.js'; import * as snd from './audio.js'; import * as DG from './dig.js'; import * as EA from './earth.js'; import * as SR from './streets.js'; import * as BW from './burrow.js'; import * as RP from './ripper.js'; import { shove } from './quake.js'; import { saveInv, discardEmpty, AR } from './arsenal.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), t3 = new V(), R = Math.random, clamp = THREE.MathUtils.clamp, TIC = 1 / 35;
const FIRE = ['EXPLA', 'EXPLB', 'EXPLC', 'EXPLD', 'EXPLE'], one = () => t2.set(R() - .5, R() - .5, R() - .5).normalize();
export const SPECIAL = {
  // 35 times a second while a relic is in your hands. down: the trigger
  ticSpecial(down) {
    const w = this.curSpecial, s = this.curSlot; if (!w || !s) return; const vm = this.vm; if (this.on && this.vmDip) this.vmDip = 0;
    if (w.kind === 'ripper') return RP.tic(this, w, s, down);
    if (s.ammo <= 0) { this.endSpecial(); snd.play('rel_empty', .8); discardEmpty(this.sp); return; }
    if (w.kind === 'drill') return this.bertha(w, s, down); if (w.kind === 'beam') return this.lance(w, s, down);
    if (!down || this.spCool > 0) return; this.spCool = w.rate; this.use(s, 1); const [p, d] = this.aim(); mpx.fire(p.clone(), d.clone(), 24, R() * 1e9 | 0, w.idx, S.stand ? S.vel.clone().multiplyScalar(1000) : null);
    if (w.kind === 'slam') { vm.want.charge = 0; vm.kick(2.2, 0xb050ff, 26); this.tilt(3); this.thump(p, d, w, true); }
    else { vm.kick(2, w.kind === 'nuke' ? 0xffb040 : 0x60c0ff, 30); this.tilt(4); S.shake = Math.max(S.shake, .9); snd.play(w.snd, .9); this.toss(w, p, d, { own: true, from: this.muzzle(new V()) }); }
  },
  use(s, n) { const was = Math.ceil(s.ammo); s.ammo = Math.max(0, s.ammo - n); if (Math.ceil(s.ammo) !== was || !s.ammo) saveInv(); },
  endSpecial() { const v = this.vm; v.want.spin = v.want.charge = 0; if (this.spOn) { this.spOn = 0; } snd.loop('rel_bertha', 0); snd.loop('rel_lance', 0); this.arcs.delete('lance'); RP.lower(this); },
  // ---- Big Bertha: hold the trigger and she eats. In the ground she is the digging gun three times over (burrow.js asks for that), elsewhere a very large blender
  bertha(w, s, down) {
    const go = down && s.ammo > 0; this.vm.want.spin = go ? 1 : .06; if (go && !this.spOn) snd.play('rel_bertha_start', .8); this.spOn = go; snd.loop('rel_bertha', go ? .75 : 0, BW.B.drill ? .86 : 1.05); if (!go) return; this.use(s, TIC); S.shake = Math.max(S.shake, .3); if (S.time - (this.spT || 0) < .13) return; this.spT = S.time; this.bite(); this.vm.kick(.12, 0, 0);
  },
  // ---- the Sunlance: a hole wherever you point, as long as you hold it. BW.beam says how fast one may go here
  lance(w, s, down) {
    const go = down && s.ammo > 0; this.vm.want.spin = this.vm.want.charge = go ? 1 : 0; snd.loop('rel_lance', go ? .7 : 0); this.spOn = go; if (!go) { this.arcs.delete('lance'); return; } this.use(s, TIC); S.shake = Math.max(S.shake, .16);
    const [p, d] = this.aim(), reach = Math.max(.06, BW.size(S.under) * 14), q = p.clone().addScaledVector(d, reach), [h, k] = this.near(p, q, true), g = this.ground(p, q, k, .5), f = g >= 0 ? g : h ? k : 1, at = p.clone().lerp(q, Math.min(1, f)); this.arcs.set('lance', { p: p.clone(), d: d.clone(), k: Math.min(1, f), len: reach, own: true, F: S.F.b, end: S.time + .1 });
    if (S.time - (this.netT || 0) > .3) { this.netT = S.time; mpx.fire(p.clone(), d.clone(), 24, 0, w.idx); } if (f >= 1) return; for (let i = 0; i < 2; i++) this.S.add({ f: FIRE, t: 2, p: at, v: one().multiplyScalar(5).addScaledVector(d, -7).clone(), s: .5 + R() * .5, a: .8, m: 2 });
    if (g >= 0) BW.melt(at, d); else if (h.rock) this.rock(h.rock, 4, t1.copy(at).normalize().clone(), true, at, d); else if (h.wall) mpx.struck(h.wall, at, d, 4); else if (S.time - (this.spT || 0) > .1) { this.spT = S.time; this.creditRelic(h, w.dmg, d); }
  },
  // ---- the Thumper: one blow at the ground under the cross, three holes deep, and everything with legs flies
  thump(p, d, w, own) {
    let q = p.clone().addScaledVector(d, .02), [h, k] = this.near(p, q, own), g = this.ground(p, q, k, .5); if (own && !h && g < 0) { d = up0(p).negate(); q = p.clone().addScaledVector(d, .02); g = this.ground(p, q, 1, .5); }          // nothing under the cross: then the floor you stand on
    const f = g >= 0 ? g : h ? k : 1, at = p.clone().lerp(q, Math.min(1, f)), up = at.clone().normalize(), v = this.vol(at); snd.play('rel_thumper', v); S.shake = Math.max(S.shake, 2.6 * v); this.S.boom(at, up, 1.6);
    for (let i = 0; i < (this.low ? 16 : 44); i++) { const a = i * 2.399, x = up.clone().cross(t3.set(.3, 1, .2)).normalize(), y = up.clone().cross(x), o = x.multiplyScalar(Math.cos(a)).addScaledVector(y, Math.sin(a)); emit(at.clone().addScaledVector(o, .001), o.clone().multiplyScalar(.024).addScaledVector(up, .003), .9, 1.6, [.7, .35, 1], .7); }
    if (!own) return; if (g >= 0) BW.burst(at, d, 3, 1.5); this.shock(at, 14, w.dmg);
  },
  shock(p, r, dmg, not = null) {                             // hurts and throws whatever is within r metres
    EA.note('blast', p, 130, true); SR.jolt(p, r * 1.5, true); mpx.blast?.(p, r, dmg * .45); const u = p.clone().normalize(); for (const f of [...near.hits]) if (f !== S.car && f.c && f.c.distanceTo(p) * 1000 < r * .7 + f.r) this.rock(f, dmg, u, true, f.car || f.wreck ? p : null, u);
    for (const o of mpx.drones()) { const l = o.dist?.call ? o.dist(p) : Math.max(0, o.p.distanceTo(p) * 1000 - (o.r || 1)); if (l < r) this.creditRelic({ drone: o }, dmg * (1 - l / r), t1.copy(o.p).sub(p).normalize()); } for (const f of mpx.foot(null)) { const l = Math.max(0, f.p.distanceTo(p) * 1000 - .4); if (l < r) this.creditRelic({ foot: f }, dmg * (1 - l / r), shove(p, f.p, 1, new V())); } for (const h of mpx.hulls()) if (h.id && !h.me) { const l = Math.max(0, h.p.distanceTo(p) * 1000 - 4); if (l < r) this.creditRelic({ ship: h }, dmg * (1 - l / r)); }
  },
  // ---- what is thrown: the pocket nuke, which falls, and the mole, which goes its own way
  toss(w, p, d, o) { if (this.CB.length > 24) this.CB.shift(); this.CB.push({ w, p: p.clone().addScaledVector(d, .0006), d: d.clone().multiplyScalar(w.spd), off: o.from ? o.from.clone().sub(p) : new V(), own: o.own, t: 0, n: 0, F: S.F.b, in: 0, r: 0 }); },
  flyRelic(b, dt) {
    const w = b.w; b.t += dt; if (b.F !== S.F.b) return false; const up = t1.copy(b.p).normalize().clone(); if (b.in) return this.burrowing(b, dt); if (b.t > 9) { if (w.kind === 'nuke') this.nuke(b, b.p); return false; }
    if (w.kind === 'nuke') b.d.addScaledVector(up, -clamp(S.F.b.g || 9.8, 3, 14) * dt); const wide = S.under > 60 ? Math.max(1, DG.room(b.p, t2.copy(b.d).normalize()) / .12) : 1, q = b.p.clone().addScaledVector(b.d, dt / 1000 * wide), [h, k] = this.near(b.p, q, b.own), g = this.ground(b.p, q, k, .5);
    if (g >= 0 || h) { const at = b.p.clone().lerp(q, Math.min(1, g >= 0 ? g : k)); if (w.kind === 'mole' && g >= 0) { b.in = 1; b.t = 0; b.d.normalize(); b.p.copy(at); b.v = 0; snd.play('rel_mole', .9 * this.vol(at)); return true; } if (w.kind === 'nuke') this.nuke(b, at); else { this.S.boom(at, up, 1.6); if (b.own) this.shock(at, 8, w.dmg); } return false; }
    b.p.copy(q); const at = q.clone().addScaledVector(b.off, Math.max(0, 1 - b.t / .25)), s = this.toCam(at, new V()); if (w.kind === 'nuke') { this.S.put('LENYA', s, .9, .5, 2); this.S.put('MISLA1', s, 1.3, 1, 1); } else { this.S.put('LENBA', s, .7, .6, 2); this.S.put('MISLA5', s, 1.1, 1, 1); } if ((b.n += dt / TIC) > 1) { b.n %= 1; this.S.trail(at); } return true;
  },
  nuke(b, p) {                                               // a flash, a ball of fire, a pillar, and a shaft where the floor was
    const up = p.clone().normalize(), v = this.vol(p), far = p.distanceTo(S.mode === 'WALK' ? S.man.pos : S.pos) * 1000, z = S.under > 30 ? 3 : 4.5; snd.play('rel_nuke_boom', Math.min(1, .25 + v * 1.6)); S.shake = Math.max(S.shake, 7 / (1 + far / 90)); if (far < 900) RP.flash([1, .93, .75], .9 / (1 + far / 140), .5); for (let i = 0; i < 5; i++) this.S.boom(p.clone().addScaledVector(up, i * .005 * z), up, z * (1 - i * .1));
    for (let i = 0; i < (this.low ? 20 : 60); i++) this.S.add({ f: ['SPKOB'], life: 60, p, v: one().multiplyScalar(18 + R() * 40).addScaledVector(up, 14).clone(), s: .3, a: 1, k: .016, m: 2, g: .5 }); if (!b.own) return; BW.burst(p, S.under > 20 ? b.d.clone().normalize() : up.clone().negate().lerp(b.d.clone().normalize(), .3).normalize(), 6, 2.2); this.shock(p, 30, b.w.dmg);
    const m = S.man, l = m.pos.distanceTo(p) * 1000; if (S.mode === 'WALK' && !S.hop && l < 30 && S.under < 3) { m.vz += 380 * (1 - l / 30); m.air = true; }
  },
  burrowing(b, dt) {                                         // the mole has gone in. Yours cuts the tunnel, everybody sees and hears it go
    if (!b.own) return b.t < 3; b.v = BW.pace(DG.under(b.p)) * 3.4; const r = BW.size(Math.max(0, DG.under(b.p))) * 1.05, end = b.t > 15 || DG.under(b.p) < -2 && b.t > 1; b.p.addScaledVector(b.d, b.v * dt / 1000); S.shake = Math.max(S.shake, .5 / (1 + b.p.distanceTo(S.man.pos) * 1000 / 60));
    if (!b.last || b.p.distanceTo(b.last) > r * .9) { b.last = b.p.clone(); if (!DG.bore(b.p.clone(), r)) b.t = 99; const u = b.p.clone().normalize(); if (this.vol(b.p) > .1) this.S.boom(b.p.clone(), u, .8); this.shock(b.p, Math.max(5, r * 900), b.w.dmg * .3); } if (end || b.t > 90) { this.S.boom(b.p, up0(b.p), 3); BW.burst(b.p, b.d, 2, 1.6); snd.play('bd_explode1', .7 * this.vol(b.p) + .05); return false; } return true;
  },
  otherSpecial(p, d, id, from, idx, seed) {                  // somebody else used one
    const w = AR.by[idx], v = this.vol(p); if (!w) return; if (w.kind === 'beam') { this.arcs.set('l' + id, { p: from ? from.clone() : p.clone(), d: d.clone(), k: 1, len: .05, from, F: S.F.b, end: S.time + .4 }); if (!(S.time - (this.lz || 0) < 1.2)) { this.lz = S.time; snd.play('bd_plsm9', .3 * v, .5); } return; }
    if (w.kind === 'slam') return this.thump(p, d, w, false); if (w.kind === 'nuke' || w.kind === 'mole') { snd.play(w.snd, .8 * v); if (from) this.S.flash(from, 2); this.toss(w, p, d, { own: false, from }); }
  },
  creditRelic(t, e, i) { if (t.foot) this.score(t.foot.id, 24, clamp(Math.round(e / 15), 1, 20), 0, i); else if (t.ship?.id && !t.ship.me) this.score(t.ship.id, 24, clamp(Math.round(e / 15), 1, 20), 1); else if (t.drone) { this.mark = .25; mpx.dhit(t.drone, 24, e); } }
};
const up0 = p => p.clone().normalize();
