// stalker.js - restored from the live 1.14.37 build
import * as THREE from 'three';
import { S, mpx } from './main.js'; import { B, note } from './burrow.js'; import { RM } from './rooms.js'; import { MON, spawnMonster } from './monsters.js'; import { shootLoot, recordDrillProgress, sfx } from './deep.js'; import { AR, spawnGroundDrop } from './arsenal.js'; import { play } from './audio.js';
let tue = THREE.Vector3;
let ZRe = THREE.MathUtils.clamp;
let hw = Math.random;
let lZ = new tue();
let $Re = new tue();
let qRe = new tue();
let STALKER_CONFIG = { minDepthM: 38, minTrailNodes: 3, checkIntervalS: 14, triggerChance: 0.11, cooldownMinS: 95, cooldownMaxS: 155, initialGraceS: 32, stalkMinS: 6.5, stalkMaxS: 10.5, ambushDistM: 14 };
let ST = { state: "idle", cooldown: STALKER_CONFIG.initialGraceS, checkT: STALKER_CONFIG.checkIntervalS, stalkT: 0, stalkDur: 8, stepT: 0, growlT: 0, monster: null, distM: 0, warned: false, kills: 0 };
function isEligible(e) {
  return !(!e || e.mode !== "WALK" || e.dead || e.rope || (e.under || 0) < STALKER_CONFIG.minDepthM || e.inRoom || e.inCore || (e.trailLen || 0) < STALKER_CONFIG.minTrailNodes);
}
function KRe() {
  return { mode: S.mode, dead: !!S.dead, rope: !!B.rope, under: S.under || 0, inRoom: !!RM?.roomOpen, inCore: !!mpx?.inCore?.(), trailLen: B.trail?.length || 0 };
}
function yP(e = true) {
  if (ST.monster && e && !ST.monster.dead) {
    ST.monster.m?.removeFromParent(), ST.monster.mat?.dispose();
    let t = MON.live.indexOf(ST.monster);
    t >= 0 && MON.live.splice(t, 1);
  }
  ST.monster = null, ST.state = "idle", ST.warned = false, ST.stalkT = 0, ST.distM = 0;
}
function lit() {
  let e = B.trail, t = S.man.pos;
  if (e && e.length >= 2) {
    for (let s = e.length - 1; s >= 0; s--) {
      let a = e[s].p, r = a.distanceTo(t) * 1e3;
      if (r >= 20 && r <= 42) return a.clone();
    }
    let i = e[Math.max(0, e.length - 4)].p;
    if (i.distanceTo(t) * 1e3 >= 12) return i.clone();
  }
  let n = lZ.copy(t).normalize(), o = $Re.copy(S.man.h).addScaledVector(n, -S.man.h.dot(n));
  return o.lengthSq() < 1e-6 && o.set(1, 0, 0), o.normalize().negate(), t.clone().addScaledVector(o, 0.024);
}
function cit() {
  let e = MON.list || [];
  if (!e.length) return null;
  let t = e.filter((i) => i.h < 6 && i.role !== "boss" && (i.hab === "deep" || i.hab === "cave" || i.beh === "aggressive" || i.beh === "charger")), n = t.filter((i) => i.rng), o = n.length && hw() < 0.65 ? n : t.length ? t : e;
  return o[Math.floor(hw() * o.length)];
}
function trigger(e = false) {
  if (!MON.ready || !MON.list.length || ST.state !== "idle" || !e && !isEligible(KRe())) return false;
  let t = cit();
  if (!t) return false;
  let n = lit(), o = spawnMonster(t, n, { underground: true, forceHostile: true, hpMul: 1.35, dmgMul: 1.1, spdMul: 1.18, scaleMul: 1.08 });
  return o ? (o.isCaveStalker = true, o.cavernFloor = () => Math.max(0.03, o.p.length()), o.hpStart = o.hp, o.onDie = () => {
    if (ST.kills++, shootLoot(18, 0.45), S.dead || (S.hp = Math.min(100, S.hp + 18)), AR.ready) try {
      spawnGroundDrop?.(o.p.clone(), 1);
    } catch {
    }
    let s = recordDrillProgress({ kill: true });
    note(s ? `CAVE STALKER SLAIN! UNLOCKED ${s.mk}!` : "CAVE STALKER SLAIN! (+18 SALVAGE)", 4), yP(false), ST.cooldown = STALKER_CONFIG.cooldownMinS + hw() * (STALKER_CONFIG.cooldownMaxS - STALKER_CONFIG.cooldownMinS);
  }, ST.monster = o, ST.state = "stalking", ST.stalkT = 0, ST.stalkDur = STALKER_CONFIG.stalkMinS + hw() * (STALKER_CONFIG.stalkMaxS - STALKER_CONFIG.stalkMinS), ST.stepT = 0.8, ST.growlT = 2.6, ST.warned = false, true) : false;
}
function fit() {
  ST.state !== "ambush" && (ST.state = "ambush", sfx.stalkGrowl(1), ST.monster?.def?.snd?.atk && play(ST.monster.def.snd.atk, 0.85, 0.9), S.shake = Math.max(S.shake || 0, 1.5), note("CAVE STALKER ATTACKING BEHIND YOU \u2014 KILL IT!", 3.6));
}
function init() {
  yP(false), ST.cooldown = STALKER_CONFIG.initialGraceS, ST.checkT = STALKER_CONFIG.checkIntervalS;
}
function update(e) {
  let t = KRe();
  if (ST.state === "idle") {
    if (!isEligible(t)) return;
    if (ST.cooldown > 0) {
      ST.cooldown -= e;
      return;
    }
    if ((ST.checkT -= e) > 0) return;
    ST.checkT = STALKER_CONFIG.checkIntervalS, hw() < STALKER_CONFIG.triggerChance && trigger(false);
    return;
  }
  let n = ST.monster;
  if (!n || n.dead) {
    yP(false), ST.cooldown = STALKER_CONFIG.cooldownMinS + hw() * (STALKER_CONFIG.cooldownMaxS - STALKER_CONFIG.cooldownMinS);
    return;
  }
  if (S.mode !== "WALK" || S.dead || (S.under || 0) < 8 || mpx?.inCore?.()) {
    yP(true), ST.cooldown = 45;
    return;
  }
  let o = S.man.pos, i = n.p.distanceTo(o) * 1e3;
  if (ST.distM = i, i > 140) {
    yP(true), ST.cooldown = 40;
    return;
  }
  if (ST.state === "stalking") {
    ST.stalkT += e, n.cd = Math.max(n.cd || 0, 0.8), n.st = "stalk";
    let s = lZ.copy(o).sub(n.p), a = s.length();
    if (a > 8e-3) {
      let d = (B.drill ? 42e-4 : 28e-4) * e;
      n.p.addScaledVector(s.divideScalar(a), Math.min(d, a - 6e-3));          // it always faces you by itself. n.h is how tall it is, not a direction: writing to it broke the whole game step, every picture, for as long as it crept up on you
    }
    let r = ZRe(1 - (i - 10) / 34, 0.25, 1);
    (ST.stepT -= e) <= 0 && (ST.stepT = ZRe(1.55 - r * 0.85, 0.55, 1.6), sfx.stalkStep(0.32 + r * 0.45)), (ST.growlT -= e) <= 0 && (ST.growlT = 3.6 + hw() * 2.4, sfx.stalkGrowl(0.38 + r * 0.42), ST.warned || (ST.warned = true, note("...footsteps echoing behind you in the tunnel...", 3.2)));
    let l = $Re.copy(o).normalize();
    qRe.copy(S.man.h).multiplyScalar(Math.cos(S.man.pitch)).addScaledVector(l, Math.sin(S.man.pitch)).normalize();
    let c = lZ.copy(n.p).sub(o).normalize(), u = qRe.dot(c) > 0.58 && i < 36, h = n.hp < (n.hpStart || n.hp);
    (u || h || i < STALKER_CONFIG.ambushDistM || ST.stalkT >= ST.stalkDur) && fit();
  } else if (ST.state === "ambush") {
    if (n.st = "chase", i > 18) {
      let s = lZ.copy(o).sub(n.p).normalize();
      n.p.addScaledVector(s, 45e-4 * e);
    }
    (ST.growlT -= e) <= 0 && (ST.growlT = 4.5 + hw() * 3, sfx.stalkGrowl(0.65));
  }
}
export { init, ST, STALKER_CONFIG, isEligible, trigger, update };
