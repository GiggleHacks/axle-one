import * as DEEP from './deep.js'; import * as FO from './follow.js'; import * as NK from './nuke.js'; import * as RV from './rovers.js'; import * as RB from './robots.js'; import * as FU from './fury.js'; import * as TABP from './tabp.js';
import { isTyping, blurName, toggle, isOpen, focusName, update, init, refresh } from './tabp.js'; import * as STALKER from './stalker.js'; import { drillProg, DRILLS, selectDrill } from './deep.js';
// app.js v1.2 - loading, main loop, targeting, info cards, cockpit screens, sound mix
import { TORCH } from './torchu.js'; import * as NV from './night.js'; import * as M from './main.js'; import { gfx, S, THREE, R, cam, toW, relTo, small, isPl, solid, env, touch, low, qs, VERSION } from './main.js';
import * as EP from './ephem.js'; import { bodies, list, diff, dirOf, latOf, lonOf } from './ephem.js'; import { makeDetail, tex, net, Q } from './planet.js'; import { loadStars, cat } from './sky.js'; import { World, alignStars } from './world.js'; import { Near, albedo } from './near.js'; import { Sats } from './sats.js'; import { Ship, Cockpit } from './ship.js'; import { loadHands, Pilot } from './pilot.js'; import { loadRanger, newLook } from './ranger.js';
import { Pace } from './frame.js'; import * as GX from './gfx.js'; import { warm } from './warm.js'; import * as AX from './axes.js'; import * as TIDY from './tidy.js'; import * as PM from './planetmap.js'; import * as WS from './watersplash.js'; import * as CR from './creatures.js'; import * as AR from './arsenal.js'; import * as CO from './cores/index.js'; import * as RM from './rooms.js'; import * as UC from './undercity.js'; import * as SK from './stacks.js'; import { layersFor } from './layers.js'; import * as MON from './monsters.js'; import * as GN from './gnosis.js'; import * as WX from './weather.js'; import * as POI from './poi.js'; import * as AN from './anomalies.js'; import * as MY from './mystery.js'; import * as NE from './nest.js'; import * as SI from './signals.js'; import * as OP from './outpost.js'; import * as DG from './dig.js'; import * as BW from './burrow.js'; import * as DH from './drillhook.js'; import * as FI from './find.js'; import * as FLOW from './flow.js'; import * as JT from './jet.js'; import * as LA from './lamps.js'; import * as RIP from './ripper.js'; import * as RU from './ruin.js'; import * as CA from './cars.js'; import * as PE from './peds.js'; import * as PO from './props.js'; import * as WA from './wanted.js'; import * as RP from './ramps.js'; import * as CH from './chute.js'; import * as GR from './grapple.js'; import * as HU from './hub.js'; import * as SH from './shared.js'; import * as SFX from './soundfx.js'; import * as EA from './earth.js'; import * as RO from './radio.js'; import * as SR from './streets.js'; import * as NYC from './nyc.js'; import * as FR from './frontline.js'; import * as BU from './bust.js'; import * as AP from './apollo.js'; import * as KY from './keys.js'; import * as BN from './burn.js'; import * as OC from './ocean.js'; import * as IM from './impact.js'; import * as GO from './gore.js'; import * as RD from './radar.js'; import * as BD from './build.js'; import { SOUNDS as GS } from './gun.js'; import * as geo from './geo.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import * as log from './log.js'; import { I, init as initInput } from './input.js'; import { Hud, $, resolvePlace } from './hud.js'; import { AU, LY, C, SATS, CRAFT, BODIES } from './data.js'; import * as MP from './mp.js'; import * as A from './arena.js'; import { overlay as arenaMarks } from './arena.js'; import * as chat from './chat.js'; import * as con from './console.js'; import * as torch from './torch.js'; import { cv, set as setCvar } from './cvar.js'; import { binds, parts, label } from './cmd.js'; import { mp } from './mp.js'; import * as HO from './horde.js'; import * as SG from './sentry.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, sm = THREE.MathUtils.smoothstep, t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qa = new THREE.Quaternion(), eu = new THREE.Euler();
let world, near, ship, cock, pilot, sats, hud, offset = 0, started = false;

// a key goes to the console, the menu, the map, the help window or the title screen first. True when one of them took it
function firstLook(e, t) {
  if (S.quit) return true;
  if (e === "`") return (started || con.isOpen()) && (con.isOpen() ? con.close() : (hud.isOpen && hud.close(), con.open())), true;
  if (con.isOpen()) return true;
  if (isTyping()) return e === "escape" && blurName(true), true;
  if (e === "f2" && started) return toggleMenu(), true;
  if (menuOpen()) return e === "escape" && toggleMenu(false), true;
  let k = (i) => parts(binds.get(e) || "").includes(i);
  if (hud.isOpen) return (e === "escape" || e === "m" || e === "tab" || k("map")) && hud.close(), true;
  if (!started) return (e === "enter" || e === "space") && $("#go").click(), true;
  if (e === "tab" && !chat.isOpen()) return action("Tab"), true;
  if (e === "f3") return isOpen() ? focusName() : toggle(), true;
  if (AR.AR.open) return (e === "escape" || k("borders") || k("arsenal")) && AR.toggleDrawer(false), true;
  let o = $("#help");
  return !o.classList.contains("off") && (e === "escape" || k("help")) ? (o.classList.add("off"), true) : chat.isOpen();
}
function action(c) {
  if (chat.isOpen() && (/^(Key|Digit|Tab|Space|Enter|Back|Slash|Quote|Escape|Arrow)/.test(c) || (chat.close(), c === "chat"))) return;
  if (hud.isOpen) {
    (c === "KeyM" || c === "Tab" || c === "players" || c === "Escape") && hud.close();
    return;
  }
  if (!started) {
    (c === "Enter" || c === "Space") && $("#go").click();
    return;
  }
  let h = $("#help");
  if (!h.classList.contains("off") && (c === "KeyH" || c === "Escape")) return h.classList.add("off");
  if (S.dead && !/Key[MTHNUP]|Tab|map|chat|sound|help|mute|pilots/.test(c) || S.arrest && !/Key[THNUP]|chat|sound|help|mute/.test(c) || S.bust && !/^(Key[FMTHNUPLOVJ]|Tab|act|eva|map|chat|sound|help|mute|pilots|players|keys|borders|torch|nightvision|KeyG|KeyZ|fight|go|Minus|Equal)$/.test(c)) return;
  if (S.nuke && !/^(Key[THNUP]|chat|sound|help|mute|Minus|Equal)$/.test(c)) return;          // both hands on the rocket
  let seat = S.mode === "FLY" || S.mode === "LANDED";
  if (BD.B.on) {
    if (/^Digit/.test(c)) return BD.select(+c[5] - 1);
    if (c === "KeyR" || c === "reload") return BD.rotate();
    if (c === "nextgun" || c === "prevgun") return BD.cycle(c === "nextgun" ? 1 : -1);
    if (c === "KeyQ" || c === "gun" || c === "Escape") return BD.toggle(false);
  }
  switch (c) {
    case "KeyT":
    case "chat":
      chat.open();
      break;
    case "sentry":
      BD.sentry();
      break;
    case "KeyB":
    case "build":
      BD.toggle();
      break;
    case "nyc":
      bodies.earth.gone ? hud.toast("There is no New York right now", "Somebody ripped Earth apart.", "bad") : NYC.enter({ name: "New York City" });
      break;
    case "KeyZ":
    case "fight":
      S.time - (S.asked ?? -9) < 5 ? (S.asked = -9, A.fight()) : (S.asked = S.time, hud.toast("Jump to where the action is?", `That takes you somewhere else. ${touch ? "Tap FIGHT" : "Press Z"} again to go.`));
      break;
    case "Backspace":
    case "quit":
    case "quitrace":
      A.quit(1);
      break;
    case "KeyQ":
    case "gun":
      if (seat && (S.stand || c === "gun")) {
        M.stand(!S.stand);
        break;
      }
      if (S.mode !== "WALK") break;
      S.gun = !S.gun, touch && hud.toast(S.gun ? "Gun out" : "Gun away");
      break;
    case "Digit1":
    case "Digit2":
    case "Digit3":
    case "Digit4":
    case "Digit5":
    case "Digit6":
    case "Digit7":
    case "Digit8":
    case "Digit9":
    case "Digit0":
      if (seat && !S.stand && M.stand(true), S.mode !== "WALK" && !S.stand) break;
      if (c === "Digit9" && JT.lowest()) {
        BW.rope();
        break;
      }
      S.gun = true, M.gun.pick((+c[5] + 9) % 10);
      break;
    case "gun11":
      if (seat && !S.stand && M.stand(true), S.mode !== "WALK" && !S.stand) break;
      S.gun = true, M.gun.pick(5);
      break;
    case "nextgun":
      (S.mode === "WALK" || S.stand) && (S.gun = true, M.gun.next(1));
      break;
    case "prevgun":
      (S.mode === "WALK" || S.stand) && (S.gun = true, M.gun.next(-1));
      break;
    case "arsenal":
      (S.mode === "WALK" || S.stand) && AR.toggleDrawer();
      break;
    case "dropgun":
      S.mode === "WALK" && !S.car && AR.dropCurrent();
      break;
    case "pickup":
      S.mode === "WALK" && !S.car && !S.rv && AR.pickupNear();
      break;
    case "KeyC":
      S.mode === "WALK" && S.gun && !S.sea && !near.sea && M.callShip();
      break;
    case "reload":
      M.gun.rl = 1;
      break;
    case "pilots":
      document.exitPointerLock?.(), hud.open("pilots"), I.k.clear();
      break;
    case "Minus":
    case "Equal":
      snd.setLevel("music", snd.lev.music + (c === "Equal" ? 0.08 : -0.08)), levels(), hud.toast(`Music ${Math.round(snd.lev.music * 100)}%`);
      break;
    case "sound":
      $("#sound").classList.toggle("off"), levels(), document.exitPointerLock?.();
      break;
    case "grapple":
      if (DH.press()) break;
    case "hooktap":
      if (GR.can()) {
        GR.fire();
        break;
      }
    case "torch":
      S.car ? CA.beams() : torch.toggle();
      break;
    case "nightvision":
      NV.toggle();
      break;
    case "KeyV":
    case "view":
      S.view = S.view === 1 ? 3 : 1, S.cut = true, S.lookY = S.lookP = 0, snd.play("view", 0.8);
      break;
    case "KeyM":
    case "map":
      document.exitPointerLock?.(), hud.open(S.under > 2 || S.mode === "WALK" && S.F.rot || S.mode === "WALK" && FI.digging() ? "inside" : void 0), snd.play("map", 0.8), I.k.clear();
      break;
    case "Tab":          // the map with the players beside it
      document.exitPointerLock?.(), hud.tab = "pilots", hud.open(S.under > 2 || S.mode === "WALK" && FI.digging() ? "inside" : void 0), snd.play("map", 0.8), I.k.clear();
      break;
    case "follow":
      S.target?.pilot && FO.start(S.target.pilot);
      break;
    case "players":
      toggle();
      break;
    case "strike":
      FR.strike();
      break;
    case "KeyG":
    case "go":
      if (S.mode === "WALK") {
        S.battle && FR.F.power >= 1 ? FR.strike() : S.car || AR.dropCurrent();
        break;
      }
      S.ap ? (S.ap = null, S.k = 0) : S.target ? M.engageAP() : S.aim ? (M.setTarget(S.aim), M.engageAP()) : hud.toast("No target", touch ? "Tap something, or open the map." : `Click on something, or press ${label("map")} for the map.`);
      break;
    case "KeyF":
    case "act":
      M.act();
      break;
    case "KeyJ":
    case "eva":
      S.mode === "FLY" || S.mode === "LANDED" ? (BN.H.on && (BN.H.on = false, BN.H.scorch = 0), S.racing && A.quit(), M.stepOut()) : M.act();
      break;
    case "rope":
      BW.canRope() ? DH.fire() : BW.rope();
      break;
    case "KeyR":
      if ((S.mode === "WALK" || S.stand) && S.gun && S.man.armed) {
        M.gun.rl = 1;
        break;
      }
    case "recall":
      (S.mode === "WALK" || S.mode === "EVA") && M.callShip();
      break;
    case "lift":
      I.hold.up = true, setTimeout(() => I.hold.up = false, 120);
      break;
    case "KeyX":
      if (!seat) break;
    case "cruise":
      S.cruise = !S.cruise, $("#t-cr").classList.toggle("dn", S.cruise), snd.play("click");
      break;
    case "KeyY":
      S.mode !== "WALK" && cycle();
      break;
    case "KeyL":
      S.labels = !S.labels, snd.play("click");
      break;
    case "borders":
      if (S.mode === "WALK" || S.stand) {
        AR.toggleDrawer();
        break;
      }
      S.borders = !S.borders, snd.play("click"), hud.toast(S.borders ? "Borders on" : "Borders off");
      break;
    case "KeyO":
      S.oz = !S.oz, snd.play("click"), hud.toast(S.oz ? "Ozone layer visible" : "Ozone layer hidden", S.oz ? "Drawn far brighter than real. It sits 15 to 35 km up, and is clearest at the edge of the planet." : ""), S.oz && S.nav?.key === "earth" && snd.say("ozone", 500);
      break;
    case "KeyK":
      S.outfit = pilot.outfit === "suit" ? "space" : "suit", snd.play("click");
      break;
    case "KeyN":
      snd.vol.narr = !snd.vol.narr, snd.vol.narr || snd.hush(), hud.toast(snd.vol.narr ? "Narrator on" : "Narrator off");
      break;
    case "KeyU":
    case "mute":
      snd.vol.muted = !snd.vol.muted, snd.sync(), levels();
      break;
    case "KeyP":
      setHudMode(hudMode === "hidden" ? "normal" : "hidden");
      break;
    case "menu":
      toggleMenu();
      break;
    case "keys":
      KY.toggle(), snd.play("click", 0.6);
      break;
    case "horn":
      CA.horn();
      break;
    case "radio":
      S.car && RO.turn();
      break;
    case "KeyH":
    case "help":
      if (S.car && $("#help").classList.contains("off")) {
        CA.horn();
        break;
      }
      con.help(), h.classList.toggle("off"), document.exitPointerLock?.(), snd.play("click");
      break;
    case "Enter": {
      let m = log.next();
      m?.[2] ? M.go(m[2]) : m && hud.toast(m[1], m[3]);
      break;
    }
    case "BracketRight":
    case "BracketLeft": {
      let o = [-1e5, -1e4, -1e3, -100, -10, 1, 10, 100, 1e3, 1e4, 1e5];
      S.rate = o[clamp(o.indexOf(S.rate) + (c === "BracketRight" ? 1 : -1), 0, o.length - 1)], hud.toast(S.rate === 1 ? "Normal time" : `Time runs ${S.rate < 0 ? "backwards, " : ""}${Math.abs(S.rate).toLocaleString("en-US")} times faster`);
      break;
    }
    case "Backslash":
      S.rate = 1, offset = 0, hud.toast("Back to right now");
      break;
  }
}
const levels = () => { for (const e of document.querySelectorAll('[data-l]')) e.value = Math.round(snd.lev[e.dataset.l] * 100); $('#b-mute').classList.toggle('on', snd.vol.muted); $('#b-mute').textContent = snd.vol.muted ? 'SOUND IS OFF' : 'MUTE ALL'; $('#b-snd').classList.toggle('mut', snd.vol.muted); };
for (const e of document.querySelectorAll('[data-l]')) e.addEventListener('input', () => { snd.setLevel(e.dataset.l, e.value / 100); if (e.dataset.l === 'sfx' && !(e.t > Date.now())) { e.t = Date.now() + 220; snd.play('click'); } }); for (const e of document.querySelectorAll('[data-l]')) e.addEventListener('change', () => e.blur()); document.addEventListener('pointerdown', e => { if (!e.target.closest('#sound,#b-snd')) $('#sound').classList.add('off'); });
function cycle() { const c = world.vis.filter(v => v.b !== S.F.b && (v.sat ? !v.dim : v.b.type !== 'moon' || v.d < 6e6) && (v.b.root === S.F.b.root || v.d < 30 * LY)).sort((a, b) => a.d - b.d).slice(0, 14); if (!c.length) return; S.cy = ((S.cy ?? -1) + 1) % c.length; const b = c[S.cy].b; M.setTarget({ b, name: b.name }); }

// ------------------------------------------------------------------ pointing at things
const prj = new V(), ci = new V(), pv = new THREE.Matrix4(); const proj = r => { prj.copy(r).normalize(); if (cock.root.visible) { dsh.copy(prj).applyQuaternion(dq); const h = Math.abs(dsh.z), x = dsh.x / h; if (dsh.z < 0 ? -dsh.y / h > .27 + .13 * x * x : dsh.y < .5) return null; } prj.applyQuaternion(ci.q); if (prj.z > -.02) return null; const f = env.H / 2 / Math.tan(cam.fov * Math.PI / 360); return [env.W / 2 + prj.x / -prj.z * f, env.H / 2 - prj.y / -prj.z * f]; }; ci.q = new THREE.Quaternion(); const dsh = new V(), dq = new THREE.Quaternion();
const hidden = (rel, d, self) => { for (const o of world.big) { if (o.b === self) continue; const k = rel.dot(o.rel) / d; if (k <= 0 || k > d) continue; if (o.d * o.d - k * k < o.R * o.R * .995) return true; } return false; };
function pickStar(dir, max) { const L = world.ly, a = cat.pos, m = cat.abs; let best = -1, bs = 1e9; for (let i = 0; i < cat.n; i++) { const x = a[i * 3] - L.x, y = a[i * 3 + 1] - L.y, z = a[i * 3 + 2] - L.z, d = Math.sqrt(x * x + y * y + z * z), c = (x * dir.x + y * dir.y + z * dir.z) / d; if (c < max || d < .025) continue; const mg = m[i] + 5 * Math.log10(d / 32.6156); if (mg > 5) continue; const s = Math.acos(Math.min(1, c)) * 57.3 + mg * .16; if (s < bs) { bs = s; best = i; } } return best; }
let pickT = 0, swarm = null, starI = -1; const COL = { star: '#ffd97a', planet: '#9fdcff', moon: '#9db4c4', sat: '#56f09a', craft: '#ffce54', bh: '#ff9b6b' };
function overlay(dt) {
  hud.begin(TIDY.rects()); ci.q.copy(cam.quaternion).invert(); dq.copy(ship.root.quaternion).invert(); world.big = world.vis.filter(v => !v.sat && v.px > 2 && v.b.type !== 'bh'); const cx = env.W / 2, cy = env.H / 2, gunner = S.mode === 'WALK' || !!S.stand, out3 = gunner || S.mode === 'EVA' || S.dead > 0 || BN.H.on || S.sea; let aim = null, as = 1e9; let tap = I.tap; I.tap = null; if (gunner && S.man.armed && !touch) tap = null; const px = tap && !tap.center && (touch || tap.first) ? tap.x : cx, py = tap && !tap.center && (touch || tap.first) ? tap.y : cy; const on = S.ui; const reach = touch ? 34 : 24;
  const fo = S.mode === 'EVA' ? S.man.pos : S.pos, quiet = small(S.F.b) && fo.length() < S.F.b.R * 5; const T = S.target, tb = T?.b, vis = out3 || S.racing ? [] : [...world.vis].sort((a, b) => a.d - b.d); if (T && (!out3 || T.pilot)) drawTarget(T);
  for (const v of vis) {
    const b = v.b; if (b === S.F.b && small(b) && v.d < .5) continue; const p = proj(v.rel); if (!p) continue; const same = b.root === S.F.b.root, r = v.px; const d2 = Math.hypot(p[0] - px, p[1] - py); if (p[0] < -r - 60 || p[0] > env.W + r + 60 || p[1] < -r - 60 || p[1] > env.H + r + 60) continue; if (hidden(v.rel, v.d, b)) continue;
    const big = r > 26; if (d2 < Math.max(reach, r)) { const s = (big ? 2000 + v.d * 1e-9 : d2 + (v.sat ? 0 : 6)) + (v.dim ? 300 : 0); if (s < as) { as = s; aim = b; } }
    if (!on || !S.labels || b === tb) continue; if (v.dim || (S.fast > .3 && b.type === 'star') || (quiet && (v.sat || b.type === 'star' || b.R < 1500))) continue; const c = COL[b.type]; if (r > env.H * .33) continue; if (!same && v.d > 70 * LY && b.type !== 'bh') continue; if (b.type === 'moon' && v.d > 2.5e7) continue;
    if (v.sat) { hud.tick(p[0], p[1], 4, c, .85); hud.text(p[0] + 9, p[1] + 4, b.name, { f: c, a: .8 }); } else { if (r < 5) hud.ring(p[0], p[1], 8, c, .38); hud.text(p[0] + Math.max(12, r * .72 + 8), p[1] + (r < 5 ? 4 : r * .72), b.name, { f: c, w: b.type === 'planet' || b.type === 'star' ? 700 : 500 }); }
  }
  // the satellite swarm and the star catalogue, a few times a second
  if (out3 || S.racing) { swarm = null; starI = -1; } else if ((pickT -= dt) < 0 || (tap && (touch || tap.first))) { pickT = .14; const f = env.H / 2 / Math.tan(cam.fov * Math.PI / 360), dir = t1.set((px - cx) / f, -(py - cy) / f, -1).normalize().applyQuaternion(cam.quaternion).clone(); swarm = null; starI = -1; const e = bodies.earth, re = world.rel(e, S.F, M.camW, t2).clone(); if (e.root === S.F.b.root && re.length() < 9e4 && (!aim || as >= 2000)) { const c = re.negate(), k = sats.pick(c, dir, reach / f * .8); if (k && !quiet && !(aim && !aim.d.gas && bodies['sat' + sats.ids[k.i]])) swarm = { i: k.i, name: sats.names[k.i], id: sats.ids[k.i], c }; } if (!aim && !swarm && !quiet && !(S.fast > .15) && world.dim > .55 && !hidden(t2.copy(dir).multiplyScalar(1e15), 1e15)) starI = pickStar(dir, Math.cos(reach / f)); }
  let A = null; if (swarm && !(aim && as < 2000)) { const b = bodies['sat' + swarm.id]; A = b ? { b, name: b.name } : { sw: swarm, name: swarm.name }; const p = proj(sats.at(swarm.i, t1).sub(swarm.c)); if (p && on) { hud.tick(p[0], p[1], 6, '#56f09a', 1); if (S.labels) hud.text(p[0] + 11, p[1] + 4, swarm.name, { f: '#56f09a', force: 1 }); } } else if (aim) A = { b: aim, name: aim.name }; else if (starI >= 0) { const h = world.starMap.get(starI); A = h ? { b: h, name: h.name } : { st: starI, name: cat.names[starI] || 'Unnamed star' }; const p = proj(t1.set(cat.pos[starI * 3], cat.pos[starI * 3 + 1], cat.pos[starI * 3 + 2]).sub(world.ly)); if (p && on) { hud.ring(p[0], p[1], 10, '#ffd97a', .8); hud.text(p[0] + 14, p[1] + 4, A.name, { f: '#ffd97a', force: 1 }); } }
  if (on || tap) { const o = MP.labels(on ? hud : MUTE, proj, hidden, px, py); if (o && !quiet) A = { pilot: o.id, name: o.name, c: o.c }; }
  S.aim = A; if (tap && A && S.hot && (A.b === S.nav || (A.pilot && A.pilot === S.target?.pilot))) tap = null; if (tap && A && !(tap.first && !A)) { let t = A; if (A.pilot) t = { pilot: A.pilot, name: A.name }; else if (A.sw) { const b = sats.spawn(A.sw.id); t = b ? { b, name: b.name } : null; } else if (A.st !== undefined) t = M.starTarget(A.st); if (t) { if (S.target?.b === t.b && S.target?.pilot === t.pilot && !S.target?.place && touch) $('#card').classList.toggle('open'); M.setTarget(t); } } else if (tap && tap.center && !S.hot) M.setTarget(null, 1);
  if (on && S.labels && !quiet && !out3 && !S.racing) starNames(cx, cy); if (on) { arenaMarks(hud, proj, env.W, env.H); AP.marks(hud, proj); FI.overlay(hud, proj, env.W, env.H); FR.overlay(hud, proj, env.W, env.H); } if (on && (gunner && S.man.armed || S.mode === 'EVA' && M.gun.on)) { if (cv.crosshair) sight(cx, cy); } else if (on && S.hot) shipSight(cx, cy); else if (on && !touch && S.mode !== 'TITLE' && !S.dead) { hud.ring(cx, cy, 11, '#bcd7e8', .35, .5, 2.64); hud.ring(cx, cy, 11, '#bcd7e8', .35, 3.64, 5.78); hud.dot(cx, cy, 'rgba(188,215,232,.85)'); } if (on && S.labels && !out3) earthNames(); if (on && !S.noShip && (S.mode === 'WALK' || S.mode === 'EVA')) { const r = toW(t1.copy(S.pos).sub(M.camF), t2).clone(), d = S.man.pos.distanceTo(S.pos), p = proj(r); if (d > .02) { if (p) { hud.tick(p[0], p[1], 7, '#f26822', 1); hud.text(p[0] + 12, p[1] + 4, 'Ship ' + F.dist(d), { f: '#f26822', force: 1 }); } } }
}
const shipSight = (x, y) => { const g = M.gun, k = g.kick * 5, c = g.jam ? '#ff6a3a' : '#eaf5fc'; for (const a of [-.45, 2.69]) hud.ring(x, y, 17 + k, c, .8, a, a + .9); hud.dot(x, y, '#ff8a4a'); if (g.heat > .04) hud.ring(x, y, 25, g.jam || g.heat > .75 ? '#ff6a3a' : '#ffce54', .9, 1.571 - g.heat * 1.1, 1.571 + g.heat * 1.1); if ((g.mark = (g.mark || 0) - (S.dt || .016)) > 0) hud.hitmark(x, y); };
const MUTE = { tick() { }, text() { } }, sight = (x, y) => { const g = 5 + M.gun.kick * 7 + Math.min(9, S.man.mv), c = '#eaf5fc'; if (!M.gun.zoomed) { hud.cross(x, y, g, c); hud.dot(x, y, '#ff8a4a'); } if ((M.gun.mark = (M.gun.mark || 0) - .016) > 0) hud.hitmark(x, y); };
function targetRel(T, o) { if (T.pilot) { const p = mp.others.get(T.pilot); return p?.near ? o.copy(p.near) : o.set(0, 0, -1); } if (T.outside) { diff(S.F.b, bodies.sun, o).add(M.camW).negate(); return o.addScaledVector(gc, LY); } if (T.place) return dirOf(T.place.lat, T.place.lon, o).multiplyScalar(T.b.R).applyQuaternion(T.b.q).add(world.rel(T.b, S.F, M.camW, t3)); return world.rel(T.b, S.F, M.camW, o); }
const gc = new V(); let tgD = 0; function drawTarget(T) {
  const r = targetRel(T, t1).clone(); tgD = r.length(); if (!S.ui) return; const f = env.H / 2 / Math.tan(cam.fov * Math.PI / 360), p = proj(r), rad = T.place || T.outside || T.pilot ? 12 : Math.max(12, (T.b.R / tgD) * f * 1.08), W = env.W, H = env.H; if (rad > H * .46) return; const m = 34;
  if (p && p[0] > m && p[0] < W - m && p[1] > m && p[1] < H - m) { hud.bracket(p[0], p[1], rad, '#f26822'); hud.text(p[0], p[1] + rad + 17, `${T.name}  ${F.dist(Math.max(0, tgD - (T.place || T.outside || T.pilot ? 0 : T.b.R)))}`, { c: 1, f: '#ff9a63', w: 700, s: 12, force: 1, a: 1 }); hud.lab.push([p[0] - 70, p[1] + rad + 5, p[0] + 70, p[1] + rad + 20]); }
  else { t2.copy(r).normalize().applyQuaternion(ci.q); const a = Math.atan2(-t2.y, t2.x), e = Math.min(W, H) * .5 - 62; hud.arrow(W / 2 + Math.cos(a) * e, H / 2 + Math.sin(a) * e, a, '#f26822'); hud.text(W / 2 + Math.cos(a) * (e - 26), H / 2 + Math.sin(a) * (e - 26) + 4, T.name, { c: 1, f: '#ff9a63', force: 1 }); }
}
function starNames() { if (world.dim < .5) return; const L = world.ly; let n = 0; for (const i of cat.named) { if (n > 16 || i > 400) break; if (world.starMap.get(i)?.root === S.F.b.root) continue; t1.set(cat.pos[i * 3], cat.pos[i * 3 + 1], cat.pos[i * 3 + 2]).sub(L); const d = t1.length(); if (d < .03) continue; const mg = cat.abs[i] + 5 * Math.log10(d / 32.6156); if (mg > 1.9) continue; const p = proj(t1); if (!p || p[0] < 0 || p[1] < 0 || p[0] > env.W || p[1] > env.H) continue; if (hidden(t1.normalize().multiplyScalar(1e15), 1e15)) continue; if (hud.text(p[0] + 8, p[1] + 3, cat.names[i], { a: .42, s: 10, f: '#cbb98a' })) n++; } if (world.ly.length() < 300) for (const m of world.sky.far) { t1.copy(m.userData.gal).sub(L); if (hidden(t1.normalize().multiplyScalar(1e15), 1e15)) continue; const p = proj(t1); if (p) hud.text(p[0] + 12, p[1] + 4, m.userData.name, { a: .4, s: 10, f: '#b59cc9' }); } }
let enT = 0, en = []; function earthNames() {
  const e = bodies.earth; if (S.nav !== e || S.F.b.root !== e.root) return; const rel = world.rel(e, S.F, M.camW, t2).clone(), alt = rel.length() - e.R; if (alt > 45000 || alt < 4 || !geo.ready()) return; const c = rel.clone().negate(), cl = c.length(); if ((enT -= S.dt || .016) < 0) { enT = .33; en = []; const near = c.clone().normalize().applyQuaternion(e.qInv), la = latOf(near), lo = lonOf(near), hor = Math.acos(e.R / cl) * 57.3 * .93; const ang = (a, b) => { const d = dirOf(a, b, t3); return Math.acos(clamp(d.dot(near), -1, 1)) * 57.3; }; if (alt > 180) for (const k of geo.countries()) { const a = ang(k.la, k.lo); if (a < hor) en.push([0, Math.log10((k.pop || 1) + 1) - a / hor * 2, k.n, k.la, k.lo]); } if (alt < 2600) { const min = alt > 1200 ? 6.3 : alt > 600 ? 5.7 : 0; for (const p of geo.places()) if (Math.log10(p[4] + 1) >= min || (p[5] && alt < 1800)) { const a = ang(p[2], p[3]); if (a < hor) en.push([1, Math.log10(p[4] + 1) - 3 - a / hor * 2, p[0], p[2], p[3]]); } } en.sort((a, b) => b[1] - a[1]); en.length = Math.min(en.length, touch ? 14 : 28); }
  for (const x of en) { dirOf(x[3], x[4], t1).multiplyScalar(e.R).applyQuaternion(e.q).add(rel); const p = proj(t1); if (!p || p[0] < 0 || p[0] > env.W || p[1] < 0 || p[1] > env.H) continue; if (x[0]) { hud.dot(p[0], p[1], '#ffce54'); hud.text(p[0] + 6, p[1] + 4, x[2], { f: '#f0d9a0', a: .8, s: 11 }); } else hud.text(p[0], p[1], x[2].toUpperCase(), { c: 1, f: '#e8f4fb', a: .72, s: 11, w: 700 }); }
}
// ------------------------------------------------------------------ words
function cardInfo() {
  if (S.mode === 'WALK' || S.mode === 'EVA' || S.dead || BN.H.on || S.sea || S.stand || S.racing) return hud.card(null); let t = S.target, lock = true; if (!touch && (!t || (S.aim && !(S.aim.b ? S.aim.b === t.b : S.aim.pilot && S.aim.pilot === t.pilot)))) { if (S.aim) { t = S.aim; lock = false; } } if (!t || !S.ui) return S.time - (S.cardT || 0) > .7 || !S.ui ? hud.card(null) : 0; S.cardT = S.time; const rows = [], key = t.name; if (S.ck !== key) { S.ck = key; S.factT = S.time; S.fact = 0; } if (S.time - S.factT > 11) { S.factT = S.time; S.fact++; } let d, kind = '', facts = [];
  if (t.pilot) { const o = mp.others.get(t.pilot); if (!o?.near) return hud.card(null); d = o.near.length(); kind = o.away ? 'Pilot, away right now' : 'Pilot'; rows.push(['Where', MP.where(o)], ['Doing', { 0: 'flying', 1: 'driving on the ground', 2: 'on foot', 3: 'on a spacewalk' }[o.mode]]); if (o.pts) rows.push(['Points', o.pts]); }
  else if (t.sw) { const at = sats.at(t.sw.i, t1), a = at.length() - 6371; d = at.sub(t.sw.c).length(); kind = 'Satellite'; rows.push(['Altitude', F.dist(a)], ['Catalog no.', t.sw.id]); facts = ['Click to learn more about it.']; if (touch) facts = ['Tap to learn more about it.']; } else if (t.st !== undefined) { const i = t.st; d = t1.set(cat.pos[i * 3], cat.pos[i * 3 + 1], cat.pos[i * 3 + 2]).sub(world.ly).length() * LY; kind = 'Star, type ' + (cat.spect[i] || 'unknown'); rows.push(['Surface', '~' + F.num(Math.round(cat.T[i] / 100) * 100) + ' K']); }
  else if (t.outside) { d = tgD; kind = 'Viewpoint'; } else if (t.place) { const p = t.place, lt = p.body.key === 'earth' ? geo.localTime(p.lat, p.lon, S.ms) : null; d = targetRel(t, t1).length(); kind = p.country ? 'Country, ' + p.country.c : p.sub ? 'City, ' + p.sub : 'Place on ' + p.body.name; if (lt) rows.push(['Local time', lt.t]); if (p.country) rows.push(['People', '~' + F.num(p.country.pop / 1e6, 1) + ' million']); rows.push(['Position', F.ll(p.lat, p.lon)]); }
  else {
    const b = t.b, D = b.d; d = Math.max(0, relTo(b, S.mode === 'WALK' || S.mode === 'EVA' ? S.man.pos : S.pos, t1).length() - (small(b) ? 0 : b.R)); kind = D.kind || ''; facts = D.facts || [];
    if (b.type === 'sat') rows.push(['Altitude', F.num(b.alt) + ' km'], ['Speed', F.num(b.speed * 3600) + ' km/h'], ['Over', overName(b)]); else if (b.type === 'craft') { rows.push(['From the Sun', F.dist(b.loc.length())], ['Signal to Earth', F.light(diff(b, bodies.earth, t2).length())]); } else if (b.type === 'star' || b.type === 'bh') { rows.push(['Surface', b.type === 'bh' ? 'none' : D.temp || F.num(b.T) + ' K'], ['Width', b.pulsar || b.R < 1e4 ? F.num(b.R * 2) + ' km' : `${F.num(b.R / 695700, b.R < 7e6 ? 2 : 0)} x the Sun`]); if (b.key !== 'sun') rows.push(['From the Sun', F.dist(b.gal.length())]); } else { rows.push(['Width', F.num(b.R * 2) + ' km'], ['Gravity', `${F.num(b.g / 9.81, b.g < .3 ? 3 : 2)} of Earth's`], ['Temperature', D.temp]); if (D.day) rows.push(['One spin', F.hours(D.day)]); if (D.year) rows.push([b.type === 'moon' ? 'One orbit' : 'One year', F.days(D.year)]); if (D.moons !== undefined) rows.push(['Moons', D.moons]); }
    if (b === bodies.earth && S.nav === b && !lock) { const q = underCross(b); if (q) { const c = geo.country(q[0], q[1]); rows.length = 0; rows.push(['Pointing at', c ? c.n : geo.sea(q[0], q[1])], ['Local time', geo.localTime(q[0], q[1], S.ms).t], ['Position', F.ll(...q)]); } }
  }
  const at = M.here(t) || (t.b && S.nav === t.b && !t.place && S.navAlt < t.b.R * 2); let act = ''; if (S.ap && lock) act = `Arriving in about ${eta()}`; else if (S.mode === 'FLY' || S.mode === 'LANDED') { if (lock && !at) act = `<button data-a="go">${touch ? '' : '[G] '}FLY THERE</button>${t.pilot ? '<button data-a="follow">FOLLOW</button>' : ''}`; else if (!lock && !touch) act = 'Click to select'; } hud.card({ name: t.name, kind }, { dist: at && d < 1e5 ? F.dist(d) + ' away' : F.dist(d) + ' away', light: d > 3e5 && !(at && d < 1e5) ? `Light takes ${F.light(d)}` : '', rows, fact: facts.length ? facts[S.fact % facts.length] : '', act, lock, brief: !!(S.ap && lock) });
}
const overName = b => { t2.copy(b.loc).sub(bodies.earth.loc).applyQuaternion(bodies.earth.qInv); const la = latOf(t2), lo = lonOf(t2), c = geo.country(la, lo); return c ? c.n : geo.sea(la, lo); };
function eta() { const T = S.ap.t, d = tgD, st = T.pilot ? .05 : T.place ? T.place.alt * .1 : T.outside ? 1e18 : small(T.b) ? .01 : T.b.R * 2.5; const s = Math.max(1, Math.log(Math.max(1.2, d / st)) / .55 + (S.navAlt < 2000 ? 4 : 0)); return s < 60 ? Math.ceil(s) + ' seconds' : (s / 60).toFixed(1) + ' minutes'; }
function underCross(b) { const o = world.rel(b, S.F, M.camW, t1).clone().negate(), d = t2.set(0, 0, -1).applyQuaternion(cam.quaternion), k = o.dot(d), h = k * k - o.lengthSq() + b.R * b.R; if (h < 0) return null; const s = -k - Math.sqrt(h); if (s < 0) return null; o.addScaledVector(d, s).applyQuaternion(b.qInv); return [latOf(o), lonOf(o)]; }
const LAYERS = [[12, 'Troposphere, where weather happens'], [50, 'Stratosphere, home of the ozone layer'], [85, 'Mesosphere, where meteors burn up'], [600, 'Thermosphere, home of the space station'], [10000, 'Exosphere, the last wisps of air']];
function whereAmI() {
  const n = S.nav, alt = S.navAlt; const o = []; if (n?.key === 'earth' && alt < 1.2e5) { const c = geo.country(S.lat, S.lon), lt = geo.localTime(S.lat, S.lon, S.ms), ci = alt < 3000 ? geo.city(S.lat, S.lon) : null; S.country = c; o.push(c ? c.n : ci && ci[1] < 25 && (alt < 5) ? ci[0][1] : geo.sea(S.lat, S.lon)); o.push(`Local time <b>${lt.t}</b>`); if (ci) o.push(ci[1] < 25 ? `Over <b>${ci[0][0]}</b>` : `<b>${F.num(ci[1])} km</b> from ${ci[0][0]}${ci[0][1] !== c?.n ? ', ' + ci[0][1] : ''}`); o.push(F.ll(S.lat, S.lon)); const L = alt < .02 ? null : LAYERS.find(x => alt < x[0]); if (L) o.push(L[1]); else if (alt > 1e4) o.push('Outer space'); if (alt >= 15 && alt <= 35) o.push('<b>You are inside the ozone layer</b>'); if (c?.n === 'Thailand' && alt < 1500 && S.mode !== 'TITLE' && started) M.mission('thailand'); }
  else if (n) { o.push(n.name); if (alt < n.R * 3 && n.type !== 'star') { o.push(F.ll(S.lat, S.lon)); const sun = solar(n); o.push(`Local solar time <b>${sun}</b>`); } o.push(`Gravity here <b>${F.num((n.gm / (relTo(n, S.pos, t1).length()) ** 2 * 1000) / 9.81, 3)} g</b>`); if (n.type !== 'star') o.push(n.d.temp); if (n.parent && n.type === 'moon') o.push('Orbiting ' + n.parent.name); }
  else { const r = S.F.b.root, d = relTo(r, S.pos, t1).length(); const au = d / AU; if (r.key === 'sun') { if (au > 150 && !S.left) { S.left = 1; if (S.narr !== false) snd.say('leave'); } o.push(d > .1 * LY ? 'Interstellar space' : au > 1000 ? 'Oort cloud, probably' : au > 120 ? 'Beyond the solar wind' : au > 30 ? 'Kuiper Belt' : au > 5.4 ? 'Outer solar system' : au > 2.1 && au < 3.4 ? 'Asteroid belt' : 'Inner solar system'); o.push(`Sun <b>${F.dist(d)}</b>`); o.push(`A call to Earth would take <b>${F.light(relTo(bodies.earth, S.pos, t1).length())}</b>`); if (au > 2.1 && au < 3.4) o.push('Mostly empty: rocks are a million km apart'); } else { const g = world.ly?.length() || 0, out = g > 15000 && Math.abs(gal(world.ly)) > 9000; o.push(out ? 'Outside the Milky Way' : d < 2000 * AU ? r.name + ' system' : 'Interstellar space'); o.push(`Home <b>${F.dist(g * LY)}</b>`); o.push(`The light arriving here from the Sun left it <b>${F.num(g, g < 100 ? 1 : 0)} years ago</b>`); if (out && !S.seenOut && Math.abs(gal(world.ly)) > 22000) { S.seenOut = true; M.mission('galaxy'); if (S.narr !== false) snd.say('outside'); } } S.country = null; } S.where = o;
}
import { GC, NGP, GCD } from './sky.js'; const gal = l => l.dot(NGP);
const solar = b => { t1.copy(b.loc).negate().normalize().applyQuaternion(b.qInv); let h = ((S.lon - lonOf(t1)) / 15 * (b.d.day < 0 ? -1 : 1) + 36) % 24; return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`; };
// ------------------------------------------------------------------ cockpit screens
function screens() {
  const c = cock.cx, k = cock.cv.width / 1440; c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#040a12'; c.fillRect(0, 0, 1440, 384); const f = (s, w = 500) => c.font = `${w} ${s}px "JetBrains Mono",monospace`, T = (s, x, y, col = '#bcd7e8', al = 'left') => { c.fillStyle = col; c.textAlign = al; c.fillText(s, x, y); }; const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;
  const [v, u] = F.speed(S.speed); f(20); T('SPEED', 28, 44, '#5f8299'); f(76, 800); T(v, 26, 120, '#eaf5fc'); f(26); T(u, 452, 120, '#7fa3ba', 'right'); c.fillStyle = '#0e2436'; c.fillRect(28, 142, 424, 16); c.fillStyle = S.boost > .4 ? '#f26822' : '#34d6f4'; c.fillRect(28, 142, 424 * clamp(Math.abs(S.k) * .45 + S.boost * .25 + S.warp * .3, 0, 1), 16); f(20); T('ALTITUDE', 28, 204, '#5f8299'); f(38, 700); T(S.nav ? F.dist(S.navAlt) : 'deep space', 28, 246, '#bcd7e8'); f(20); T('LIGHT SPEED', 28, 300, '#5f8299'); T('GRAVITY', 262, 300, '#5f8299'); f(28, 700); T(S.speed > C ? F.num(S.speed / C, S.speed / C < 100 ? 1 : 0).slice(0, 11) + 'x' : (S.speed / C * 100).toFixed(S.speed > 300 ? 1 : 4) + '%', 28, 338); const nb = S.nav, g = nb ? nb.gm / relTo(nb, S.pos, t1).lengthSq() * 1000 / 9.81 : 0; T(F.num(g, 3) + ' g', 262, 338);
  c.save(); c.beginPath(); c.rect(480, 0, 480, 384); c.clip(); const X = 720, Y = 178; const up = M.upF(t1); c.save(); c.beginPath(); c.arc(X, Y, 138, 0, 7); c.clip(); if (up) { t2.set(0, 0, -1).applyQuaternion(S.vis); const p = Math.asin(clamp(t2.dot(up), -1, 1)); t3.set(1, 0, 0).applyQuaternion(S.vis); t4.set(0, 1, 0).applyQuaternion(S.vis); const r = Math.atan2(t3.dot(up), t4.dot(up)); c.translate(X, Y); c.rotate(r); c.translate(0, p * 200); c.fillStyle = '#0d3148'; c.fillRect(-400, -900, 800, 900); c.fillStyle = '#2a1a10'; c.fillRect(-400, 0, 800, 900); c.strokeStyle = '#bcd7e8'; c.lineWidth = 3; c.beginPath(); c.moveTo(-400, 0); c.lineTo(400, 0); c.stroke(); c.lineWidth = 1.5; f(15); c.fillStyle = '#7fa3ba'; for (let a = -80; a <= 80; a += 10) if (a) { const y = -a * Math.PI / 180 * 200, w = a % 20 ? 22 : 44; c.beginPath(); c.moveTo(-w, y); c.lineTo(w, y); c.stroke(); } } else { c.fillStyle = '#071521'; c.fillRect(480, 0, 480, 384); c.strokeStyle = 'rgba(52,214,244,.25)'; for (const r of [46, 92, 137]) { c.beginPath(); c.arc(X, Y, r, 0, 7); c.stroke(); } } c.restore(); c.strokeStyle = '#1f4a6b'; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, 138, 0, 7); c.stroke(); c.strokeStyle = '#f26822'; c.lineWidth = 5; c.beginPath(); c.moveTo(X - 62, Y); c.lineTo(X - 24, Y); c.lineTo(X, Y + 16); c.lineTo(X + 24, Y); c.lineTo(X + 62, Y); c.stroke();
  if (S.target) { targetRel(S.target, t1).normalize().applyQuaternion(qa.copy(ship.root.quaternion).invert()); const a = Math.atan2(-t1.y, t1.x), o = Math.acos(clamp(-t1.z, -1, 1)) / Math.PI, r = Math.min(124, o * 300); c.fillStyle = '#f26822'; c.beginPath(); c.arc(X + Math.cos(a) * r, Y + Math.sin(a) * r, 9, 0, 7); c.fill(); } f(24, 700); T(S.ap ? 'AUTOPILOT' : S.land ? 'LANDING' : S.mode === 'LANDED' ? 'ON THE GROUND' : S.cruise ? 'CRUISE' : 'MANUAL', X, 358, S.ap || S.land ? '#56f09a' : '#7fa3ba', 'center'); c.restore();
  const w = S.where || []; f(30, 800); T(cut(w[0] || '', 23), 988, 50, '#eaf5fc'); f(21); w.slice(1, 5).forEach((s, i) => T(cut(s.replace(/<[^>]+>/g, ''), 33), 988, 88 + i * 31, '#8fb0c4')); c.strokeStyle = '#16344d'; c.lineWidth = 2; c.beginPath(); c.moveTo(988, 212); c.lineTo(1412, 212); c.stroke(); f(20); T('TARGET', 988, 246, '#5f8299'); if (S.target) { f(28, 700); T(cut(S.target.name, 25), 988, 284, '#ff9a63'); f(24); T(cut(F.dist(tgD), 28), 988, 318, '#bcd7e8'); } else { f(24); T('none selected', 988, 284, '#4d6b80'); } f(22); T(new Date(S.ms).toISOString().slice(0, 19).replace('T', ' ') + ' UTC', 988, 358, '#5f8299'); cock.ct.needsUpdate = true;
}
// ------------------------------------------------------------------ sound
// the ramjet that comes up as you go fast, the jetpack, and the swoosh as you dive in through the top of a world's sky (km up)
const SKY = { earth: 30, venus: 65, mars: 40, titan: 200, jupiter: 150, saturn: 220, uranus: 150, neptune: 150, pluto: 20 }; let skyB = null, skyA = 0, skyT = 0, jetWas = false;
function motion(inShip) {
  const f = inShip && !S.dead && !S.sea ? Math.max(S.boost * .9, S.mode === 'FLY' ? S.fast || 0 : 0, sm(Math.log10(S.speed + 1e-9), -1.15, 1.1)) : 0; snd.loop('ramjet', sm(f, .1, 1) * .85, .82 + f * .36, .2, 'sfx');
  const jt = !S.dead && (S.mode === 'WALK' || S.mode === 'EVA') && S.time - (S.jetSnd ?? -9) < .22; if (jt !== jetWas) { jetWas = jt; snd.play(jt ? 'jetpack_start' : 'jetpack_stop', jt ? .65 : .5); } snd.loop('jetpack', jt ? (S.mode === 'EVA' ? .45 : .8) : 0, S.mode === 'EVA' ? .85 : 1, .07, 'sfx');
  const n = S.nav, a = S.navAlt; if (n !== skyB) skyB = n; else if (n && inShip && (n.type === 'planet' || n.type === 'moon')) { const h = SKY[n.key] ?? Math.min(12, n.R * .02); if (skyA >= h && a < h && S.time > skyT) { skyT = S.time + 8; snd.play('ozone_entry', SKY[n.key] ? 1 : .65); S.shake = Math.max(S.shake, SKY[n.key] ? 1.6 : .8); } } skyA = a;
}
const earR = new THREE.Vector3(); function mix() {
  // up: under the ground the air is no thicker than on it. Without that it was e to the 280 at the core of Mars: a scream on the way down, then no sound and no frame at all. roof: the wind stays outside
  const inShip = S.mode === 'FLY' || S.mode === 'LANDED', fp = S.view === 1, n = S.nav, out = S.mode === 'WALK' || S.mode === 'EVA', up = Math.max(0, S.navAlt), roof = 1 - sm(S.under, 4, 40), dens = n ? { earth: Math.exp(-up / 12), venus: Math.exp(-up / 18), titan: Math.exp(-up / 45), mars: Math.exp(-up / 12) * .3, jupiter: Math.exp(-up / 90), saturn: Math.exp(-up / 120), uranus: Math.exp(-up / 80), neptune: Math.exp(-up / 80) }[n.key] || 0 : 0, th = Math.abs(S.k), low1 = S.navAlt < .5; const L = S.car || S.rv ? (n, v, r) => { if (!/^(drive|skid|burnout|wind)$/.test(n)) snd.loop(n, v, r); } : snd.loop; snd.ears(M.camF, earR.set(1, 0, 0).applyQuaternion(cam.quaternion).applyQuaternion(qa.copy(S.F.b.q).invert()));
  L('engine', inShip ? .16 + th * .42 : 0, .82 + th * .22 + S.boost * .16); snd.turbo(inShip ? S.boost : 0); L('cabin', inShip && fp ? .55 : 0); L('space', (1 - dens) * (S.mode === 'TITLE' ? .7 : n?.type === 'star' && S.navAlt < n.R ? .1 : .5)); L('wind', inShip ? dens * sm(S.speed, .01, 1.5) * .6 : 0, .9 + S.boost * .1); L('surface', low1 && n && n.key !== 'earth' && n.type !== 'star' ? (.12 + dens * .5) * roof : 0); L('earth', low1 && n?.key === 'earth' && !S.sea ? (S.battle ? .12 : .55) * roof : 0); L('sun', n?.type === 'star' ? sm(-S.navAlt / n.R, -2, -.02) * .75 : 0); L('giant', n?.d.gas ? Math.max(dens, sm(-S.navAlt / n.R, -1.2, 0) * .4) * .7 : 0); L('hole', S.F.b.type === 'bh' ? sm(-S.pos.length() / S.F.b.R, -60, -5) * .85 : 0); L('breath', out && pilot.outfit === 'space' ? .5 : 0); const gd = S.mode === 'LANDED', fl = gd && S.h < .3; L('drive', fl ? Math.min(.6, S.speed * 13) : 0, .8 + Math.min(1.4, S.speed * 12)); L('skid', fl ? S.slip * .55 : 0, .9 + Math.min(.35, S.speed * 4)); L('burnout', fl ? S.burn * .62 : 0, .85 + S.burn * .3); L('spin', inShip && !out ? sm(Math.abs(S.wr), 7, 40) * (gd ? .3 : .22) * (fp ? .6 : 1) : 0, .7 + Math.min(1, Math.abs(S.wr) / 45) * .6); L('ice', M.world && S.mode !== 'WALK' && S.iceOn ? .5 : 0); motion(inShip); snd.tick(); snd.music(S.time);
}
// ------------------------------------------------------------------ frame
let last = 0, scr = 0, wh = 0; const pace = new Pace(R), run = (m, dt) => { try { m.update(dt); } catch (e) { if (oops++ < 5) console.error(e); } }; /* one broken part (a walker, a car) must not take your gun with it */ export function step(dt) {
  S.dt = dt, S.time += dt, offset += dt * 1e3 * (S.rate - 1), S.ms = Date.now() + (S.freeze || 0) + offset, EP.update(S.ms), sats.update(S.ms, S.rate);
  let st = { x: 0, y: 0 };
  S.racing = !!A.A.race;
  let burning = BN.step(dt);
  S.dead > 0 ? A.deadStep(dt) : NK.step(dt) || FO.step(dt) || burning || OC.step(dt) || (S.mode === "FLY" ? (M.fly(dt), S.mode === "FLY" && S.vis.copy(S.q).multiply(qa.setFromEuler(eu.set((S.pitR || 0) * 0.035, 0, S.bank, "YXZ")))) : S.mode === "LANDED" ? S.bust ? BU.step(dt) : M.landed(dt) : S.mode === "WALK" ? M.walk(dt) : S.mode === "EVA" ? M.eva(dt) : (I.mx = I.my = 0, I.wheel = 0, M.measure(), S.vis.copy(S.q))), ship.fast = Math.abs(S.wr) * (S.mode === "WALK" || S.mode === "EVA" ? 0 : 1), S.hp < 100 && S.time - (S.hpT || 0) > 6 && (S.hp = S.srv = 100, S.bit = S.held = 0);
  let w = M.wear();
  st.x = clamp(-(S.yawR || 0) * 0.5, -1, 1), st.y = clamp((S.pitR || 0) * 0.4, -1, 1);
  let out = S.mode === "WALK" || S.mode === "EVA", idle = S.mode === "LANDED" ? 0 : 0.12;
  if (ship.update(dt, out && !S.rec && !S.drift ? 0 : S.mode === "LANDED" ? Math.abs(S.k) * 0.4 : Math.max(idle, Math.abs(S.k) * 0.8 + S.boost * 0.2 + (S.liftT > 0 ? 0.5 : 0)), S.boost, S.time, st), S.stand ? M.standPose(dt) : out || pilot.update(dt, "sit", { yaw: st.x, pitch: st.y, look: [clamp(S.lookY * 0.5, -0.8, 0.8), 0] }), (S.mode === "WALK" || S.hot || S.stand) && !S.gs) {
    S.gs = 1, snd.preload(GS), snd.preload(HO.SOUNDS);
    for (let k of ["arm_", "rel_", "ui_"]) snd.preload(snd.kin(k));
  }
  M.camera(dt), adapt(dt);
  let e = S.nav;
  world.draw(S.F, M.camW, cam, { now: performance.now(), time: S.time, H: env.H, pr: env.pr, oz: S.oz, nav: S.nav, target: S.target?.b, borders: S.borders && geo.ready(), bAlpha: S.mode === "TITLE" ? 0.25 : 0.8 }), M.place(), MP.update(dt);
  let re = world.rel(bodies.earth, S.F, M.camW, t1).clone(), dl = re.length(), al = Math.max(1, dl - 6371);
  sats.draw(re, null, al * 1e3 < 1e9 ? 1 : 1e9 * (1 + Math.log(al * 1e3 / 1e9)) / (al * 1e3), env.pr, bodies.earth.root === S.F.b.root ? sm(-dl, -3e5, -1e5) * world.dim * (S.navAlt < 30 && e?.key === "earth" ? 0.4 : 1) : 0, world.sunDir);
  let foc = out ? S.man.pos : S.pos, P = e && world.planets.get(e), on = !!P && e === S.F.b && S.F.rot && solid(e) && S.navAlt < 0.4 && !S.sea && !(S.under > 300);
  if (run(DG, dt), run(FI, dt), run(LA, dt), run(RIP, dt), run(BW, dt), near.update(P || { b: e || S.F.b }, foc, t1.copy(M.camW).negate(), on), run(CA, dt), run(RV, dt), run(SK, dt), run(SR, dt), run(PE, dt), run(PO, dt), run(HU, dt), run(RP, dt), run(NK, dt), run(CH, dt), run(GR, dt), run(WA, dt), run(SH, dt), run(FR, dt), run(AP, dt), shadows(foc, on || S.sea), run(OC, dt), run(WS, dt), M.fx(dt), A.update(dt), run(IM, dt), run(BU, dt), torch.update(), run(CR, dt), run(WX, dt), run(AN, dt), run(MY, dt), run(NE, dt), run(SI, dt), OP.update(), run(BD, dt), run(HO, dt), run(AR, dt), run(MON, dt), run(FU, dt), run(CO, dt), run(RM, dt), run(STALKER, dt), run(GN, dt), run(RD, dt), started && S.F.rot && S.F.b && S.mode === "WALK" && PM.recordTrail(S.F.b.key, foc, S.under > 1.5, S.F.b.R), PM.updateUnderBadge(), AX.update(), S.iceOn = world.hide[3]?.visible, S.under > 10 || world.env(low ? cv.r_fps > 60 ? 600 : 220 : 120, performance.now()), cock.root.visible) {
    S.av = S.av || new THREE.Vector2(), S.av.set(clamp((S.yawR || 0) * 0.5, -1.4, 1.4), clamp((S.wasV || 0) - S.k - S.boost, -1, 1) * 2), S.wasV = (S.wasV ?? 0) + (S.k + S.boost - (S.wasV ?? 0)) * Math.min(1, dt * 1.5), cock.update(dt, S.time, { x: st.x, y: st.y, roll: 0, thr: Math.abs(S.k), boost: S.boost, acc: S.av, suit: w });
    let g = cock.glass.uniforms;
    g.sun.value.copy(world.sunDir), world.lit < 0.1 && g.sun.value.multiplyScalar(0), g.amb.value.copy(world.shine.color).multiplyScalar(world.shine.intensity * 0.06 + world.day * 0.1), g.heat.value = e && ["earth", "venus", "titan", "mars"].includes(e.key) ? sm(S.speed, 1.5, 9) * Math.exp(-S.navAlt / 14) * 0.7 : 0, (scr -= dt) < 0 && (scr = low ? 0.2 : 0.09, screens());
  }
  if ((wh -= dt) < 0 && (wh = 0.25, whereAmI()), NYC.update(dt), update(dt), mix(), !started) return;
  overlay(dt), hud.cut(), cardInfo(), KY.update(), out || S.dead ? hud.life(S.dead ? 100 : Math.max(0, S.hp)) : hud.life(A.shipLife() * 100, 1);
  {
    let c = document.body.classList;
    if (c.toggle("foot", S.mode === "WALK"), c.toggle("out", out || S.dead > 0 || !!S.stand), c.toggle("hot", !!S.hot), c.toggle("racing", !!A.A.race), c.toggle("stand", !!S.stand), touch) {
      let g = $("#t-gun"), l = S.stand ? "SIT" : S.mode === "WALK" ? "GUN" : "STAND";
      g.textContent !== l && (g.textContent = l);
    }
    S.hot && !S.saidS && S.navAlt < 8 && (S.saidS = 1, hud.hint("guns", "Guns ready", touch ? "Hold FIRE for the laser guns. STAND gets you up to shoot in any direction." : `Hold ${label("+attack")} for the laser guns. Press ${label("impulse 1")} to stand up and shoot in any direction.`));
  }
  S.prompt = M.context();
  let pg = S.grab ? Math.min(1, S.grab.t) : BU.progress();
  hud.frame({ ui: S.ui, view: S.stand ? 3 : S.view, mode: S.mode, speed: out && S.mode === "EVA" ? S.speed : S.speed, thr: clamp(Math.abs(S.k) * 0.45 + S.boost * 0.25 + S.warp * 0.3, 0, 1), boost: S.boost, altLabel: S.sea ? `${Math.max(0, Math.round((S.F.b.R - (out ? S.man.pos : S.pos).length()) * 1e3))} m under the sea` : small(S.F.b) ? `${F.dist(fo2().length())} from ${S.F.b.name}` : S.under > 2 ? `${F.dist(S.under / 1e3)} under ${S.nav?.key === "moon" ? "the Moon" : S.nav?.name}` : S.nav && S.navAlt < S.nav.R * 40 ? `${F.dist(Math.max(0, S.navAlt - (S.mode === "LANDED" ? 34e-4 : 0)))} above ${S.nav.name}` : S.nearB ? `${F.dist(S.near)} from ${S.nearB.name}` : "", modeText: S.sea ? "Diving" : S.racing ? "Racing" : S.nuke ? "Steering the nuke" : S.ap ? "Autopilot" : S.land ? "Landing" : S.bust ? S.bust.fix ? "Rebuilding" : "Wrecked" : { FLY: S.cruise ? "Cruise" : "Flying", LANDED: "Landed", WALK: S.car ? "Driving" : S.rv ? S.rv.k ? "Mega Megaman" : "Moon buggy" : "On foot", EVA: "Spacewalk" }[S.mode], ms: S.ms, rate: S.rate, where: S.where || [], prompt: S.prompt, progress: pg >= 1 ? 0 : pg });
}
const fo2 = () => S.mode === 'EVA' ? S.man.pos : S.pos;
let gaT = 0, gaV = null, gaB = null; const groundAl = n => { if (gaB !== n || (gaT -= S.dt || .016) < 0) { gaT = .25; gaV = albedo(n, S.lat, S.lon) || (gaB === n ? gaV : null); gaB = n; } return gaV; };          // how bright the ground below is, known long before you reach it
function adapt(dt) { let e = 1 - .24 * (world.day || 0); const n = S.nav, P = n && world.planets.get(n);
  let lk = 0; if (P && P.kind !== 'sun' && S.navAlt < .12) { const up = t3.copy(fo2()).normalize(); if (S.F.rot) toW(up, up); lk = (1 - sm(up.dot(world.sunDir), -.08, .1)) * (1 - sm(S.navAlt, .04, .12)) * (S.torchOn ? .16 : TORCH.lit ? .3 : 1); const c = toW(t1.copy(M.camO).negate(), t2).multiplyScalar(1000).addScaledVector(up, 3.2); world.lamp.position.copy(c); P.u.uLamp.value.set(c.x, c.y, c.z, lk * 2.6); } else if (P) P.u.uLamp.value.w = 0; world.lamp.intensity = lk * 16;
  if (P && n.key === 'earth') { const a = S.navAlt < 60 ? groundAl(n) : null, l = a ? a[0] * .25 + a[1] * .65 + a[2] * .1 : 1, k = .92 * THREE.MathUtils.lerp(clamp(.17 / Math.max(.01, l), 1.4, 3.6), 1, sm(S.navAlt, .2, 7)); P.u.uExp.value += (k - P.u.uExp.value) * Math.min(1, dt * 1.5); const w = near.green ? 1 - sm(S.navAlt, .1, 5) : 0; P.u.uTileTint.value.set(.98 + .3 * w, .97 + .06 * w, .95 - .42 * w); }
  if (n?.d.gas) e = S.navAlt < 40 ? THREE.MathUtils.lerp(1.1, .62, sm(S.navAlt, 4, 40)) : THREE.MathUtils.lerp(.62, 1, sm(S.navAlt / n.R, 0, .8)); if (P && P.kind === 'rock' && S.navAlt < 40 && n.key !== 'earth' && groundAl(n)) { const a = gaV, l = (a[0] * .25 + a[1] * .65 + a[2] * .1) * P.u.uExp.value, k = clamp(.26 / Math.max(.03, l), .45, 2) * (world.day > .1 ? .8 : 1); e = THREE.MathUtils.lerp(k, e, sm(S.navAlt, 1, 40)); } else if (n?.key === 'earth' && S.navAlt < 40 && world.day < .3) e = 1.5; if (n?.type === 'star') e = THREE.MathUtils.lerp(.8, 1, sm(S.navAlt / n.R, 0, 2)); e = CO.expo() ?? e; R.toneMappingExposure += (e / cv.gamma - R.toneMappingExposure) * Math.min(1, dt * 1.6); }
function shadows(foc, on) { const s = world.sun; if (!s.castShadow) return; const need = (on || S.navAlt < 2) && !(S.under > 12) && world.lit > .08; R.shadowMap.autoUpdate = need; if (!need) return; const c = toW(t1.copy(M.camO).negate(), t2).multiplyScalar(1000); s.target.position.copy(c); s.position.copy(c).addScaledVector(world.sunDir, 60); s.target.updateMatrixWorld(); const w = on ? 24 : 10; if (s.shadow.camera.right !== w) { Object.assign(s.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 140 }); s.shadow.camera.updateProjectionMatrix(); } }
export function render(dt = .016) { if (hud?.isOpen) { if (hud.mode === 'inside') hud.pm.frame(dt, S.time, hud.m3.r); else hud.m3.frame(dt, S.time); return; } gfx(); R.info.reset(); world.ready(); env.comp.render(); }
GX.rescue(M.canvas); let oops = 0; function loop(t) { requestAnimationFrame(loop); const raw = t - last; last = t; S.clock = t; if (document.hidden || S.quit) return; con.frame(); const dt = Math.min(.05, Math.max(.001, raw / 1000)); pace.begin(); try { step(dt); render(dt); } catch (e) { S.ap = null; if (oops++ < 5) console.error(e); }   // one bad frame must never stop the game
  pace.end(); if (started && !hud.isOpen && !qs.has('scale')) pace.tick(raw, dt, env, low); }
// ------------------------------------------------------------------ start
async function main() {
  let done = 0, N = 10, pc = $("#pc"), P = (p) => p.then((v) => (done++, pc.textContent = Math.round(done / N * 100) + "%", v));
  makeDetail();
  let te = ["earth", "earth_night", "earth_clouds"].map((n) => new Promise((r) => {
    let t = tex(n, n !== "earth_clouds");
    t.load();
    let k = setInterval(() => {
      t.userData.ready && (clearInterval(k), r());
    }, 60);
    setTimeout(r, 25e3);
  })), [eph] = await Promise.all([P(fetch("data/ephem.json").then((r) => r.json())), P(loadStars()), P(loadHands()), P(loadRanger()), P(document.fonts.load('700 12px "JetBrains Mono"').catch(() => {
  }))]);
  S.freeze = 0, EP.init(eph), qs.has("t") && (offset = +new Date(qs.get("t")) - Date.now()), S.ms = Date.now() + offset, EP.update(S.ms), world = new World(R, low), world.starMap = alignStars(list.filter((b) => b.root === b));
  {
    let s = world.sky.stars.geometry;
    s.attributes.position.needsUpdate = s.attributes.am.needsUpdate = true;
  }
  gc.copy(GC).multiplyScalar(GCD * 0.72).addScaledVector(NGP, 62e3), near = new Near(world.scene, low), ship = new Ship(), cock = new Cockpit(low), pilot = new Pilot(newLook()), sats = new Sats(), world.scene.add(ship.root, cock.root, sats.pts), cock.root.visible = false, pilot.onStep = () => {
    S.mode === "WALK" && !S.man.air && !near.sea && (S.foot = -(S.foot || 1), snd.play(M.stepSnd(), 0.28, 0.94 + Math.random() * 0.12), !near.green && S.F.b.type !== "star" && !S.F.b.d.gas && near.footprint(S.man.pos, S.man.face, S.foot));
  };
  let a = world.sun;
  low || (a.castShadow = !!cv.r_shadows, a.shadow.mapSize.set(1024, 1024), a.shadow.bias = -8e-4, a.shadow.normalBias = 0.04, a.shadow.camera.right = 0);
  for (let S2 of [ship.root]) S2.traverse((x) => {
    x.isMesh && !x.material.transparent && (x.castShadow = true, x.receiveShadow = true);
  });
  let r2 = { me: () => mode0() ? null : { id: mp.me?.id, name: mp.me?.name || MP.getName() || "You", c: "#f26822", where: S.where?.[0], body: S.F.b, rel: toW(S.mode === "WALK" || S.mode === "EVA" ? S.man.pos : S.pos, new V()), q: ship.root.quaternion, gal: S.F.b.root === bodies.sun ? null : relTo(bodies.sun, S.pos, new V()) }, pilots: MP.pilots, online: () => mp.on, go: (k, x) => A.go(k) || M.go(k, x), follow: id => FO.start(id), rename: n => MP.rename(n), mute: chat.mute, play: () => ({ races: A.races(), clock: A.clock, pts: A.A.pts, isMuted: chat.isMuted }), dist: (S2) => Math.max(0, relTo(S2, S.pos, new V()).length() - (small(S2) ? 0 : S2.R)), here: () => {
    let S2 = relTo(bodies.sun, S.pos, new V());
    return S2.length() < 200 * AU ? S2 : null;
  }, closed: () => {
    S.fadeT = 0;
  }, findStars: (S2) => {
    let x = [];
    for (let n of cat.named) {
      let T = cat.names[n];
      if (T && T.toLowerCase().includes(S2) && !world.starMap.has(n) && (x.push({ i: n, name: T, sp: cat.spect[n] || "?", d: Math.hypot(cat.pos[n * 3], cat.pos[n * 3 + 1], cat.pos[n * 3 + 2]) * LY }), x.length > 9)) break;
    }
    return x;
  }, findSats: (S2) => {
    let i = [];
    if (S2.length > 2) for (let b = 0; b < sats.n && i.length < 9; b++) sats.names[b].toLowerCase().includes(S2) && !SATS[sats.ids[b]] && i.push({ id: sats.ids[b], name: sats.names[b] });
    return i;
  } };
  hud = new Hud(r2), init(r2), AX.init(hud, world), WS.init(world), M.boot({ world: world, near: near, ship: ship, cock: cock, pilot: pilot, sats: sats, hud: hud }), M.makeFx(), world.hide = [ship.root, cock.root, near.g, null, pilot.root, near.steps], world.scene.traverse((S2) => {
    S2.isInstancedMesh && S2.seed && (world.hide[3] = S2);
  }), world.hide = world.hide.filter(Boolean), MP.init(hud, world, ship, online), A.init(hud, world, ship), torch.init(hud, world), CR.init(hud, world), BD.init(hud, world), KY.init(), TIDY.init(), BN.init(hud, world);
  let l = IM.init(hud, world); NK.init(hud, world); M.mpx.unnuke = () => S.nuke && NK.home(); M.mpx.nuke = NK.launch; M.mpx.nukeView = NK.view; M.mpx.nukeGot = NK.got;
  world.hide.push(l), OC.init(hud, world), RD.init(), CR.hooks({ near: BD.lair, light: BD.lightNear, wall: BD.creatureWall }), M.mpx.buildWheel = BD.cycle, AR.init(hud, world), HO.init(hud, world).catch((S2) => console.error("horde", S2)).then(() => MON.init(hud, world)), DG.init(hud, world), SK.init(hud, world), BW.init(world), FI.init(hud, world), LA.init(world), RIP.init(hud, world), M.mpx.rip = RIP.remote, M.mpx.riding = RIP.riding, M.mpx.roof = RIP.roof, M.mpx.jump = A.jump, M.mpx.ripped = (S2) => A.got({ t: "tag", id: mp.me?.id, by: mp.me?.id, w: 31, how: S.mode === "WALK" || S.mode === "EVA" ? "f" : "s", tags: 0, pts: A.A.pts, ks: 0, got: 0 }), SR.init(hud, world), CA.init(), RV.init(hud, world, ship), FU.init(hud, world), PE.init(world.scene, world.hide), PO.init(world.scene, world.hide), WA.init(world.scene, world.hide), RP.init(world.scene, world.hide), CH.init(world.scene, world.hide), GR.init(world.scene, world.hide), SH.init(), FR.init(hud, world), AP.init(hud, world), WX.init(world), AN.init(world), MY.init(world), OP.init(), SI.init(world), BU.init(hud, world), GN.init(hud, world), NE.init(world), CO.init(hud, world), RM.init(hud, world), STALKER.init(hud, world), M.mpx.inRoom = () => !!RM.RM?.roomOpen, initMenu(), world.hide.push(MP.group, M.gun.S.m, M.marks.mesh, ...M.gun.tr.map((S2) => S2.m)), M.post(), addEventListener("resize", M.resize);
  let c = bodies.earth;
  S.F = { b: c, rot: true };
  let u = t1.copy(c.loc).negate().normalize().applyQuaternion(c.qInv).clone(), h = dirOf(9, 99, new V()), sd = 9, Number2 = 97;
  h.dot(u) < 0.35 && (sd = 14, Number2 = lonOf(u) + 28), qs.has("at") && ([sd, Number2] = qs.get("at").split(",").map(Number)), dirOf(sd, Number2, S.pos);
  let m = S.pos.clone();
  S.pos.multiplyScalar(c.R + (+qs.get("alt") || 850));
  let g = t2.set(0, 1, 0).addScaledVector(m, -m.y).normalize().clone().applyAxisAngle(m, 0.5).multiplyScalar(Math.cos(0.3)).addScaledVector(m, -Math.sin(0.3));
  M.lookQ(g, m, S.q), S.vis.copy(S.q), S.camQ.copy(S.q), S.cut = true, P(geo.load()).then(() => {
    world.lines();
    let S2 = setInterval(() => {
      world.borders && clearInterval(S2);
    }, 100);
  }), P(sats.load()), con.init({ action: action, bodies: bodies }), initInput(M.canvas, firstLook, () => started && !hud.isOpen && !con.isOpen() && !S.quit), document.addEventListener("click", (document2) => {
    let ev = document2.target.closest("[data-a]");
    ev && (action(ev.dataset.a), ev.blur?.());
  }), addEventListener("mousemove", () => {
    (I.locked || touch || !started) && (document.body.style.cursor = "");
  });
  let y = -1, v2 = geo.country;
  setInterval(() => {
    if (world.bu) {
      let S2 = S.country;
      world.bu.uSel.value = S2 ? geo.indexOf(S2) : -1;
    }
  }, 200), te.forEach(P), await Promise.all(te), step(0.016), touch && $("#touch").classList.add("off"), requestAnimationFrame((S2) => {
    last = S2, loop(S2);
  }), $("#fade").style.opacity = 0, pc.textContent = "100%";
  let w = $("#go"), go = $("#nm");
  go.value = MP.getName(), go.addEventListener("keydown", (nm) => {
    nm.key === "Enter" && (go.blur(), w.click());
  }), w.disabled = false, w.textContent = "START FLYING";
  let A2 = () => {
    if (started) return;
    let S2 = diff(bodies.moon, bodies.earth, new V()).length(), x = diff(bodies.mars, bodies.earth, new V()).length(), b = bodies.sat25544;
    $("#tk").innerHTML = `Right now the Moon is ${F.num(S2)} km away and Mars is ${F.num(x / 1e6)} million km away.${b && geo.ready() ? `<br>The space station is over ${overName(b)}.` : ""}${sats.n ? `<br>${F.num(sats.n)} satellites are flying in this sky, on their real orbits.` : ""}`, setTimeout(A2, 1e3);
  };
  A2(), online(), qs.has("cold") || setTimeout(() => warm(world, ship, () => started), 200), w.addEventListener("click", () => {
    if (!started) {
      if (started = true, S.pos.addScaledVector(t1.set(1, 0, 0).applyQuaternion(S.q), (Math.random() - 0.5) * 0.16).addScaledVector(t1.set(0, 0, 1).applyQuaternion(S.q), Math.random() * 0.12).addScaledVector(t1.set(0, 1, 0).applyQuaternion(S.q), (Math.random() - 0.5) * 0.04), MP.setName(go.value.trim()), MP.enter(go.value.trim()), online(), snd.start(), snd.play("ignite", 0.9), $("#title").classList.add("bye"), setTimeout(() => $("#title").remove(), 1100), S.mode = "FLY", touch) {
        $("#touch").classList.remove("off");
        try {
          document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.("landscape").catch(() => {
          })).catch(() => {
          });
        } catch {
        }
      } else M.canvas.requestPointerLock?.()?.catch?.(() => {
      });
      S.narr !== false && snd.say("hello", 900), hud.toast("You are flying", touch ? "Left stick to move, drag to steer, tap things to select them." : `${label("+forward")} to go, hold ${label("+speed")} to go faster and faster, mouse to steer. Press ${label("map")} for the star map, ${label("help")} for all controls.`);
    }
  }), qs.has("go") && w.click(), qs.has("uranus") && (w.click(), HO.drop());
}
const mode0 = () => S.mode === 'TITLE'; function online() {
  let n = mp.n, o = $("#ol"), t = $("#on");
  o && (o.textContent = mp.open ? n ? `${n} pilot${n > 1 ? "s" : ""} flying right now. Join in.` : "Nobody is flying right now. Be the first." : ""), started && (t.classList.toggle("off", !mp.on), t.textContent = n > 1 ? `${n} pilots online` : "Online, only you so far"), hud?.isOpen && hud.tab === "pilots" && hud.fill(), refresh();
}
MP.connect();
window.AX = { TIDY, UC, SK, FO, NK, RV, RB, FU, FL: FLOW, WD: DEEP, STALKER, TABP, DH, FI, JT, LA, RIP, AX, PM, WS, SND: snd, SFX, SH, RP, CH, GR, HU, CA, PE, PO, WA, EA, RO, FR, DG, BW, IM, RU, SR, NYC, BU, AP, GO, KY, BN, OC, WX, AN, MY, NE, SI, OP, POI: () => POI, GL: M.R, CR, BD, RD, HO, SG, AR, MON, CO, RM, GN, MP, mp, A, chat,  sky: { GC, NGP, GCD }, S, M, con, cv, step, render, bodies, net, get world() { return world; }, get hud() { return hud; }, get sats() { return sats; }, action, Q, R, I, geo, snd, toggleMenu, jumpToPlanet, jumpToLayer, setHudMode };
main().catch(e => { console.error(e); $('#go').textContent = 'COULD NOT START'; $('#tk').textContent = 'This browser could not start the 3D engine. Try Chrome, Edge, Safari or Firefox with graphics acceleration turned on.'; });

// ------------------------------------------------------------------ mid-game switcher / menu (#gamemenu)
let hudMode = 'normal', menuEl = null, menuBtn = null;
const FEATURED_WORLDS = ['earth', 'moon', 'mars', 'mercury', 'venus', 'jupiter', 'io', 'europa', 'saturn', 'titan', 'uranus', 'neptune', 'pluto', 'sun', 'gnosis', 'proximab'];
const menuOpen = () => !!menuEl && !menuEl.classList.contains('off');
function setHudMode(mode) {
  hudMode = mode === 'minimal' ? 'minimal' : mode === 'hidden' ? 'hidden' : 'normal';
  document.body.classList.toggle('hud-minimal', hudMode === 'minimal');
  document.body.classList.toggle('hud-hidden', hudMode === 'hidden');
  S.ui = hudMode !== 'hidden';
  if (menuEl) menuEl.querySelectorAll('[data-hm]').forEach(b => b.classList.toggle('on', b.dataset.hm === hudMode));
}
function safeBodyRadius(b, dir) {
  const P = world?.planets?.get(b);
  return P?.ground ? P.ground(dir, undefined, 1e9) : b.R;
}
function jumpToPlanet(key, onSurface = true) {
  const b = bodies[key]; if (!b || !world) return;
  BW.B.drill = BW.B.rope = null; BW.B.trail = []; BW.B.depth = 0; BW.B.deepest = 0; BW.B.passed = false; BW.B.zone = 0; BW.B.note = null;
  FLOW.resetDive?.();
  S.dead = 0; S.car = null; S.sea = 0; S.under = 0; S.ap = null; S.land = null; S.bust = null; S.grab = null; S.hop = null; S.rec = null; S.drift = null; S.cruise = false;
  S.F = { b, rot: true }; S.nav = b;
  const dir = b.parent ? t1.copy(b.loc).negate().normalize().applyQuaternion(b.qInv).clone() : new V(0, 0, 1);
  if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0); dir.normalize();
  const canWalk = onSurface && !b.d?.gas && b.type !== 'star' && b.type !== 'bh';
  const r = safeBodyRadius(b, dir);
  const side = new V(0, 1, 0).cross(dir); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
  if (canWalk) {
    S.man.pos.copy(dir).multiplyScalar(r + .0002);
    S.man.h.copy(side); S.man.face.copy(side); S.man.dir.copy(side); S.man.pitch = 0;
    S.man.v.set(0, 0, 0); S.man.vz = 0; S.man.air = false; S.man.jh = false;
    S.pos.copy(S.man.pos).addScaledVector(side, .013).setLength(r + .0034);
    S.heading.copy(side); S.mode = 'WALK'; S.view = 1; S.gun = true; S.hp = 100;
    RM.showNuke?.(false);
  } else {
    S.pos.copy(dir).multiplyScalar(b.R * 1.45 + 1.5);
    S.vel.set(0, 0, 0); S.k = 0; S.boost = 0; S.mode = 'FLY'; S.view = 3;
    M.lookQ(dir.clone().negate(), side, S.q); S.vis.copy(S.q); S.camQ.copy(S.q);
    RM.showNuke?.(false);
  }
  S.cut = true; S.under = 0;
  try { refreshMenu(); } catch { }
  hud?.toast?.(b.name, canWalk ? 'Surface' : 'Orbit');
}
function jumpToLayer(idx) {
  let b = S.F.b || bodies.earth;
  if (!b || !world) return;
  let clamped = clamp(idx | 0, 0, 9);
  BW.B.drill = BW.B.rope = null, S.dead = 0, S.car = null, S.sea = 0, S.ap = null, S.land = null, S.bust = null, S.grab = null, S.hop = null, S.rec = null;
  let hollow = FLOW.reach(b) || 45, maxD = Math.max(20, b.R * 1e3 - hollow), frac = clamped === 9 ? 0.94 : (clamped + 0.45) / 10, dM = clamp(maxD * frac, 14, maxD), up = (S.man?.pos?.lengthSq() > 1e-6 ? S.man.pos : S.pos).clone().normalize();
  up.lengthSq() < 1e-6 && up.set(0, 1, 0);
  let side = new V(0, 1, 0).cross(up);
  side.lengthSq() < 1e-6 && side.set(1, 0, 0), side.normalize();
  let targetR = Math.max(0.05, b.R - dM / 1e3);
  S.F = { b: b, rot: true }, S.nav = b, S.pos.copy(up).multiplyScalar(b.R + 4e-3), S.vel.set(0, 0, 0), S.k = S.boost = S.warp = 0, S.man.pos.copy(up).multiplyScalar(targetR), S.man.h.copy(side), S.man.face.copy(side), S.man.dir.copy(side), S.man.pitch = 0, S.man.v.set(0, 0, 0), S.man.vz = 0, S.man.air = false, S.man.jh = false, S.man.tb = null, S.man.open = null, S.man.lost = 0, S.mode = "WALK", S.view = 1, S.gun = true, S.hp = 100, S.under = dM, S.cut = true, BW.B.depth = dM, BW.B.deepest = Math.max(BW.B.deepest, dM), BW.B.trail = [{ p: up.clone().multiplyScalar(b.R), d: 0 }, { p: S.man.pos.clone(), d: dM }], DG.bore(S.man.pos.clone(), Math.max(0.018, BW.size(dM) * 2.4)), RM.enterLayer?.(clamped), clamped === 9 ? RM.showNuke?.(true) : RM.showNuke?.(false);
  try {
    refreshMenu();
  } catch {
  }
}
function refreshMenu() {
  if (!menuEl) return;
  con.marks();
  let curKey = S.F.b?.key || "earth", sel = menuEl.querySelector("#gm-world");
  sel && sel.value !== curKey && bodies[curKey] && (sel.value = curKey), menuEl.querySelectorAll("[data-pl]").forEach((btn) => btn.classList.toggle("on", btn.dataset.pl === curKey));
  let L = layersFor(curKey);
  menuEl.querySelectorAll("[data-ly]").forEach((btn) => {
    let i = +btn.dataset.ly;
    btn.title = L[i]?.name || `Layer ${i + 1}`;
  }), menuEl.querySelectorAll("[data-dr]").forEach((c) => {
    let u = +c.dataset.dr, h = u <= drillProg.unlocked;
    c.disabled = !h, c.classList.toggle("on", u === drillProg.equipped);
  });
  let muteBtn = menuEl.querySelector("#gm-mute");
  muteBtn && (muteBtn.textContent = snd.vol.muted ? "MUTED" : "SOUND ON", muteBtn.classList.toggle("on", snd.vol.muted));
  let fov = menuEl.querySelector("#gm-fov"), fovN = menuEl.querySelector("#gm-fov-n");
  fov && (fov.value = cv.fov, fovN.textContent = Math.round(cv.fov));
  let sn = menuEl.querySelector("#gm-sens"), snN = menuEl.querySelector("#gm-sens-n");
  sn && (sn.value = cv.sensitivity, snN.textContent = (+cv.sensitivity).toFixed(1));
  let l = menuEl.querySelector("#gm-name");
  l && document.activeElement !== l && (l.value = mp.me?.name || MP.getName() || "");
}
function toggleMenu(force) {
  if (!menuEl) return;
  const open = force !== undefined ? !!force : !menuOpen();
  menuEl.classList.toggle('off', !open);
  if (open) {
    if (hud?.isOpen) hud.close();
    if (chat.isOpen()) chat.close();
    document.exitPointerLock?.();
    I.k.clear();
    refreshMenu();
  } else if (!touch && started && !con.isOpen() && !hud?.isOpen && !S.quit) {
    try { M.canvas.requestPointerLock?.()?.catch?.(() => { }); } catch { }
  }
}
function initMenu() {
  if (menuEl || !document.body) return;
  let css = document.createElement("style");
  css.id = "gamemenu-css", css.textContent = `
#b-menu{position:fixed;left:var(--pad,14px);top:12px;z-index:4;padding:5px 10px;border:1px solid var(--line2);border-radius:4px;background:rgba(5,11,20,.78);color:#eaf6ff;font:800 10px "JetBrains Mono",monospace;letter-spacing:.16em;cursor:pointer;backdrop-filter:blur(4px);text-shadow:0 1px 2px #000}
#b-menu:hover{border-color:var(--acc);color:#fff;background:rgba(12,30,48,.92)}
body:has(#title:not(.bye)) #b-menu{display:none!important}
body.hud-hidden #b-menu{opacity:.35}
body:not(.out) #b-menu{left:calc(var(--pad,16px) + 256px);top:12px}
@media(max-width:760px){body:not(.out) #b-menu{left:var(--pad,16px);top:116px}}
#gamemenu{position:fixed;inset:0;z-index:12;display:grid;place-items:center;background:rgba(3,8,15,.68);backdrop-filter:blur(4px)}
#gamemenu.off{display:none!important}
#gamemenu .gm-card{width:min(540px,94vw);max-height:90dvh;overflow-y:auto;background:rgba(7,16,27,.96);border:1px solid #28597f;border-radius:10px;padding:14px 16px;font:600 11px/1.35 "JetBrains Mono",monospace;color:#cfe4f1;box-shadow:0 20px 54px rgba(0,0,0,.78)}
#gamemenu header{display:flex;align-items:center;justify-content:space-between;padding-bottom:9px;margin-bottom:10px;border-bottom:1px solid #16344d}
#gamemenu header b{font-size:12px;letter-spacing:.2em;color:#fff}
#gamemenu header span{font-size:9.5px;color:#7fa3ba;margin-left:8px}
#gamemenu header button{border:1px solid #28597f;border-radius:4px;padding:4px 10px;font:inherit;font-size:10px;letter-spacing:.12em;color:#eaf6ff}
#gamemenu header button:hover{border-color:var(--hot);color:#fff}
#gamemenu h4{font-size:9.5px;letter-spacing:.16em;color:#7fa3ba;margin:10px 0 5px;text-transform:uppercase}
#gamemenu .gm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:5px}
#gamemenu .gm-layers{display:grid;grid-template-columns:repeat(6,1fr);gap:5px}
#gamemenu .gm-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#gamemenu button.pill{border:1px solid #1f4a6b;border-radius:4px;padding:5px 7px;background:#0a1929;color:#cfe4f1;font:inherit;font-size:10px;text-align:center;cursor:pointer}
#gamemenu button.pill:hover{border-color:#34d6f4;color:#fff;background:#10293d}
#gamemenu button.pill.on{border-color:#56f09a;color:#04140b;background:#56f09a;font-weight:800}
#gamemenu button.pill.nuke{grid-column:span 2;border-color:#ff3838;color:#ff8080;background:#2a060b;font-weight:800}
#gamemenu button.pill.nuke:hover{background:#ff1e1e;color:#fff}
#gamemenu select{width:100%;margin-top:6px;background:#050b14;border:1px solid #1f4a6b;border-radius:4px;color:#eaf6ff;font:inherit;font-size:10.5px;padding:5px 8px}
#gamemenu .gm-sl{display:grid;grid-template-columns:96px 1fr 40px;gap:8px;align-items:center;margin:5px 0;font-size:10.5px}
#gamemenu .gm-sl input{width:100%;accent-color:var(--hot)}
#gamemenu .gm-sl b{text-align:right;color:#34d6f4;font-variant-numeric:tabular-nums}
#gamemenu .gm-foot{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px;padding-top:10px;border-top:1px solid #16344d}
#gamemenu .gm-foot button{flex:1;min-width:110px}
body.hud-hidden #flow,body.hud-hidden #pop,body.hud-hidden #under-hint,body.hud-hidden #axes{display:none!important}
`, document.head.append(css), menuBtn = Object.assign(document.createElement("button"), { id: "b-menu", textContent: "MENU", title: "Game Menu (F2)" }), menuBtn.addEventListener("pointerdown", (e) => e.stopPropagation()), menuBtn.addEventListener("click", (e) => {
    e.stopPropagation(), toggleMenu(), menuBtn.blur();
  }), document.body.append(menuBtn), menuEl = Object.assign(document.createElement("div"), { id: "gamemenu", className: "off" });
  let allKeys = Object.keys(bodies).filter((k) => bodies[k] && (bodies[k].type === "planet" || bodies[k].type === "moon" || bodies[k].type === "star")).sort((a, b) => bodies[a].name.localeCompare(bodies[b].name));
  menuEl.innerHTML = `<div class="gm-card">
    <header><div><b>MENU</b><span>F2</span></div><button id="gm-x">CLOSE</button></header>
    <h4>Pilot Name (Change Anytime)</h4>
    <div class="gm-row"><input id="gm-name" maxlength="16" placeholder="Your pilot name" style="flex:1;min-width:0;background:#050b14;border:1px solid #1f4a6b;border-radius:4px;color:#eaf6ff;font:inherit;font-size:11px;padding:5px 8px;user-select:text;-webkit-user-select:text"><button class="pill" id="gm-name-save" style="border-color:#34d6f4;color:#8ae6ff;padding:5px 12px">SAVE NAME</button></div>
    <h4>Switch Planet</h4>
    <div class="gm-grid">${FEATURED_WORLDS.filter((k) => bodies[k]).map((k) => `<button class="pill" data-pl="${k}">${bodies[k].name}</button>`).join("")}</div>
    <select id="gm-world" aria-label="All worlds">${allKeys.map((k) => `<option value="${k}">${bodies[k].name}</option>`).join("")}</select>
    <h4>Jump to Layer</h4>
    <div class="gm-layers">${Array.from({ length: 10 }, (_, i) => `<button class="pill" data-ly="${i}">L${i + 1}</button>`).join("")}<button class="pill nuke" data-ly="9">\u2622 CORE / NUKE</button></div>
    <h4>Drill Rig (Unlock by Drilling)</h4>
    <div class="gm-grid">${DRILLS.map((s, a) => `<button class="pill" data-dr="${a}" title="${s.desc}">${s.mk}${s.pull ? " \u25BC" : ""}</button>`).join("")}</div>
    <h4>HUD Mode</h4>
    <div class="gm-row">
      <button class="pill on" data-hm="normal">NORMAL</button>
      <button class="pill" data-hm="minimal">MINIMAL</button>
      <button class="pill" data-hm="hidden">HIDDEN</button>
      <button class="pill" id="gm-mute" style="margin-left:auto">SOUND ON</button>
    </div>
    <h4>Graphics</h4>
    <div class="gm-row"><button class="pill" data-g="fastest">FASTEST</button><button class="pill" data-g="fast">FAST</button><button class="pill" data-g="best">BEST LOOKS</button><button class="pill" id="gm-gfx" style="margin-left:auto">MORE</button></div>
    <h4>Camera</h4>
    <div class="gm-sl"><span>FOV</span><input type="range" id="gm-fov" min="60" max="140" step="1"><b id="gm-fov-n">90</b></div>
    <div class="gm-sl"><span>Sensitivity</span><input type="range" id="gm-sens" min="0.5" max="10" step="0.1"><b id="gm-sens-n">3.0</b></div>
    <div class="gm-foot">
      <button class="pill" id="gm-surf">SURFACE</button>
      <button class="pill" id="gm-shop">DRILL SHOP (M)</button>
      <button class="pill" id="gm-close">RESUME</button>
    </div>
  </div>`, menuEl.addEventListener("pointerdown", (e) => {
    e.target === menuEl && toggleMenu(false), e.stopPropagation();
  }), menuEl.addEventListener("wheel", (s) => s.stopPropagation()), menuEl.addEventListener("keydown", (s) => {
    s.stopPropagation(), (s.key === "Escape" || s.key === "F2") && (s.preventDefault(), toggleMenu(false));
  }), menuEl.querySelector("#gm-x").addEventListener("click", () => toggleMenu(false)), menuEl.querySelector("#gm-close").addEventListener("click", () => toggleMenu(false)), menuEl.querySelector("#gm-surf").addEventListener("click", () => {
    toggleMenu(false), jumpToPlanet(S.F.b?.key || "earth", true);
  }), menuEl.querySelector("#gm-shop").addEventListener("click", () => {
    toggleMenu(false), document.exitPointerLock?.(), hud.open("inside");
  }), menuEl.querySelector("#gm-gfx").addEventListener("click", () => {
    toggleMenu(false), document.exitPointerLock?.(), action('help');
  }), menuEl.querySelector("#gm-mute").addEventListener("click", () => {
    snd.vol.muted = !snd.vol.muted, snd.sync(), levels(), refreshMenu();
  }), menuEl.querySelector("#gm-world").addEventListener("change", (s) => {
    let e = s.target.value;
    toggleMenu(false), jumpToPlanet(e, true);
  }), menuEl.querySelectorAll("[data-pl]").forEach((s) => s.addEventListener("click", () => {
    toggleMenu(false), jumpToPlanet(s.dataset.pl, true);
  })), menuEl.querySelectorAll("[data-ly]").forEach((s) => s.addEventListener("click", () => {
    toggleMenu(false), jumpToLayer(+s.dataset.ly);
  })), menuEl.querySelectorAll("[data-dr]").forEach((s) => s.addEventListener("click", () => {
    selectDrill(+s.dataset.dr) && refreshMenu();
  })), menuEl.querySelectorAll("[data-hm]").forEach((s) => s.addEventListener("click", () => setHudMode(s.dataset.hm))), menuEl.querySelector("#gm-fov").addEventListener("input", (s) => {
    setCvar("fov", s.target.value), refreshMenu();
  }), menuEl.querySelector("#gm-sens").addEventListener("input", (s) => {
    setCvar("sensitivity", s.target.value), refreshMenu();
  });
  let n = menuEl.querySelector("#gm-name"), o = menuEl.querySelector("#gm-name-save"), i2 = () => {
    let s = MP.rename(n.value);
    s && (n.value = s, o.textContent = "SAVED!", setTimeout(() => {
      o.textContent = "SAVE NAME";
    }, 1200));
  };
  n.addEventListener("keydown", (s) => {
    s.stopPropagation(), s.key === "Enter" && (s.preventDefault(), i2());
  }), o.addEventListener("click", i2), document.body.append(menuEl), refreshMenu();
}
