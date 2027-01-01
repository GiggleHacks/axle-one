// mp.js v1.3 - other people in the same universe. Sends where we are, draws where they are. The smoothing is in net.js
import * as FR from './frontline.js'; import * as THREE from 'three';
import { bodies, diff } from './ephem.js'; import * as snd from './audio.js'; import * as F from './fmt.js'; import { Pilot } from './pilot.js'; import { packLook, readLook, newLook, parts, SHIRTS } from './ranger.js'; import { OtherShip, K, DIM } from './ship.js'; import { LY } from './data.js';
import * as M from './main.js'; import * as A from './arena.js'; import { push } from './quake.js'; import * as DG from './dig.js'; import * as AR from './arsenal.js'; import * as OP from './outpost.js'; import * as BU from './bust.js'; import * as IM from './impact.js'; import { reset } from './cvar.js'; import { label } from './cmd.js'; import { bubble, sys } from './chat.js'; import { Track } from './net.js'; import * as FF from './friend.js'; import { S, mpx, toF, toW, small, touch } from './main.js';
const V = THREE.Vector3, QU = THREE.Quaternion, Y = new V(0, 1, 0), t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), qa = new QU(), qid = new QU();
const MODES = ['FLY', 'LANDED', 'WALK', 'EVA'], ST = ['sit', 'idle', 'walk', 'run', 'jump', 'swim', 'float', 'grab'], C = K / 1000;
const local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), url = (local && new URLSearchParams(location.search).get('mp')) || (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/mp';
export const mp = { on: false, open: false, me: null, n: 0, others: new Map(), score: 0 }; let ws = null, wait = 1000, wantName = null, hud = null, world = null, ship = null, tk = 0, onList = () => { }; const grp = new THREE.Group();
export const getName = () => { try { return localStorage.getItem('axle.name') || ''; } catch { return ''; } }, setName = n => { try { localStorage.setItem('axle.name', n); } catch { } };
export const tx = o => { if (ws && ws.readyState === 1 && ws.bufferedAmount < 65536) { ws.send(JSON.stringify(o)); return true; } return false; }; export const others3 = () => [...mp.others.values()];
export function connect() {                                 // runs from page load, so the title screen can say who is out there
  if (url === 'off' || mp.off) return; try { ws = new WebSocket(url); } catch { return; } const me = ws;
  ws.onopen = () => { wait = 1000; mp.open = true; if (wantName !== null) tx({ t: 'hi', name: wantName }); }; ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch { return; } got(m); };
  ws.onclose = () => { if (ws !== me) return; mp.open = mp.on = false; for (const o of [...mp.others.values()]) drop(o); mp.n = 0; onList(); if (!mp.off) setTimeout(again, wait * (.7 + Math.random() * .6)); wait = Math.min(20000, wait * 1.8); };
}
const again = () => document.hidden ? addEventListener('visibilitychange', again, { once: true }) : (ws?.readyState > 1 && connect());          // a tab nobody looks at is thrown out after three minutes. It comes back when you do, not every three minutes
export function leave() { mp.off = 1; ws?.close(); } export function back() { if (!mp.off) return false; mp.off = 0; wait = 1000; connect(); return true; }          // disconnect and reconnect in the console
export function enter(name) { wantName = name; if (mp.open) tx({ t: 'hi', name }); }
function cleanName(e) {
  return String(e ?? "").normalize("NFKC").replace(/[^\p{L}\p{N} _.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16).trim();
}
function rename(e) {
  let t = cleanName(e);
  return t ? (setName(t), wantName = t, mp.me && (mp.me.name = t), mp.open && mp.on && tx({ t: "rename", name: t }), sys(`Your name is now ${t}.`, mp.me?.c || "#34d6f4"), onList(), t) : null;
}

export function init(h, w, s, cb) { hud = h; world = w; ship = s; onList = cb; FF.init(); world.scene.add(grp); mpx.ships = ships; mpx.foot = foot; mpx.hulls = hulls; mpx.parked = A.parked; mpx.steal = A.steal; mpx.waveSave = (b, st) => tx({ t: 'wstate', b, st }); mpx.waveLoad = b => tx({ t: 'wask', b }); mpx.close = k => { for (const o of mp.others.values()) if (o.s && !o.away && o.d < k && !out3(o)) return true; return false; }; mpx.fire = (p, d, w, r, x, v) => { M.pilot.shot(w); if (mp.others.size || mpx.drones().length) tx({ t: 'fire', w, r, x: x || 0, v: v && v.lengthSq() > 1 ? v.toArray().map(x => +x.toFixed(1)) : undefined, p: p.toArray().map(x => +x.toFixed(7)), d: d.toArray().map(x => +x.toFixed(4)) }); }; mpx.hit = (id, w, n, s, d) => tx({ t: 'hit', id, w, n, s: s ? 1 : 0, k: d ? d.toArray().map(x => +x.toFixed(3)) : undefined }); mpx.self = A.harm; mpx.pilot = id => mp.others.get(id); }
function add(i) { const o = { ...i, T: new Track(), body: null, relS: new V(), manS: new V(), galV: new V(), gal: null, wq: new QU(), mwq: new QU(), pos: new V(), q: new QU(), man: new V(), mq: new QU(), s: null, seen: performance.now(), rel: new V(), mrel: new V(), d: 1e40, md: 1e40 }; tk = 0; mp.others.set(i.id, o); return o; }
function drop(o) { if (o.ship) { o.ship.root.removeFromParent(); o.ship.dispose(); } o.pilot?.dispose(); mp.others.delete(o.id); if (S.target?.pilot === o.id) { S.ap = null; M.setTarget(null, 1); } }
const where = o => { const b = o.s && body(o.s[1]); return b ? (o.s[3] === 1 || o.s[3] === 2 ? 'on ' : 'near ') + b.name : 'somewhere out there'; }; export { where };
function got(m) {
  let now = performance.now();
  switch (m.t) {
    case "n":
      mp.n = m.n, onList();
      break;
    case "dig":
    case "digs":
    case "fix":
      DG.got(m);
      break;
    case "wstate":
      mpx.waveGot?.(m.b, m.st);
      break;
    case "core":
      mp.core?.(m);
      break;
    case "boom":
      IM.remote(m);
      break;
    case "rip":
    case "ripno":
    case "gone":
    case "gones":
    case "back":
      mpx.rip?.(m);
      break;
    case "wdrop":
    case "wdrops":
    case "wtook":
      AR.got(m);
      break;
    case "base":
    case "bases":
    case "unbase":
    case "based":
      OP.got(m);
      break;
    case "you":
      FF.reset(), DG.fresh(), AR.fresh(), OP.fresh(), mp.me || snd.chime(), mp.me = m, mp.on = true, S.god = S.noclip = 0, reset((n) => n.lock);
      for (let n of [...mp.others.values()]) drop(n);
      m.list.forEach(add), A.A.king = m.king || 0, A.A.best = m.best || {}, A.A.pts = 0, sys(m.list.length ? `You joined as ${m.name}. ${m.list.length} other pilot${m.list.length > 1 ? "s" : ""} out here.` : `You joined as ${m.name}. You are the first one out here.`, m.c), m.list.length || sys(touch ? "CHAT talks to everyone who joins." : `Press ${label("messagemode")} to talk to everyone who joins.`), onList();
      break;
    case "join":
      mp.others.has(m.id) || add(m), sys(`${m.name} joined`, m.c), snd.chime(), onList();
      break;
    case "rename": {
      if (mp.me && m.id === mp.me.id) mp.me.name = m.name, setName(m.name);
      else {
        let n = mp.others.get(m.id);
        n && (n.name = m.name, sys(`${m.old || "A pilot"} is now ${m.name}`, n.c));
      }
      onList();
      break;
    }
    case "leave": {
      let n = mp.others.get(m.id);
      n && (sys(`${n.name} left`, n.c), snd.play("leave", 0.4), drop(n)), onList();
      break;
    }
    case "ss":
      for (let n in m.s) {
        let o = mp.others.get(+n);
        o?.T.push(m.s[n], now, convert) && (o.seen = now, o.s ||= m.s[n]);
      }
      break;
    case "fire": {
      let n = mp.others.get(m.id);
      if (!n || S.F.b.key !== n.s?.[1]) break;
      let o = new V(...m.p), i = new V(...m.d);
      if (S.F.rot !== !!n.s[2]) break;
      let s = null;
      if (m.w !== 8 && n.pilot?.root.parent && n.pilot.gun?.visible) {
        let a = n.pilot.gun;
        a.updateWorldMatrix(true, false), s = a.userData.hold.muzzle.clone().applyMatrix4(a.matrixWorld).multiplyScalar(1e-3), toF(s, s).add(M.camF);
      }
      n.pilot?.shot(m.w | 0), M.gun.other(o, i, m.id, s, m.w | 0, m.r | 0, m.x | 0, m.v ? new V(...m.v) : null);
      break;
    }
    case "hp":
      A.struck(m.hp), m.k && S.mode === "WALK" && !S.hop && push(S.man, t1.set(...m.k), S.F.b.g || 1);
      break;
    case "ok":
      break;
    case "car":
    case "cboom":
    case "chit":
    case "star":
      mpx.street?.(m);
      break;
    case "asked":
    case "friends":
      FF.got(m);
      break;
    case "front":
    case "fev":
    case "strike":
      FR.got(m);
      break;
    case "nk":
    case "nkb":
    case "nkx":
      mpx.nukeGot?.(m);
      break;
    default:
      A.got(m), m.t === "tag" && onList();
  }
}
// ---------------------------------------------------------------- where things are
const tried = {}; export function body(k) { if (bodies[k]) return bodies[k]; if (tried[k] > performance.now()) return null; tried[k] = performance.now() + 4000; if (/^hyg\d+$/.test(k)) return M.starTarget(+k.slice(3))?.b || null; if (/^sat\d+$/.test(k)) return M.sats?.spawn(k.slice(3)) || null; return null; }
function convert(a, s) {                                    // same place, described from another world
  const A = body(a[1]), B = body(s[1]); const r = a.slice(); if (!A || !B) { for (let i = 1; i < 22; i++) if (i !== 3) r[i] = s[i]; return r; } const f = (i, d) => { const v = new V(a[i], a[i + 1], a[i + 2]); if (a[2]) v.applyQuaternion(A.q); v.add(d); if (s[2]) v.applyQuaternion(B.qInv); r[i] = v.x; r[i + 1] = v.y; r[i + 2] = v.z; }, g = i => { const q = new QU(a[i], a[i + 1], a[i + 2], a[i + 3]); if (a[2]) q.premultiply(A.q); if (s[2]) q.premultiply(B.qInv); r[i] = q.x; r[i + 1] = q.y; r[i + 2] = q.z; r[i + 3] = q.w; }; const d = diff(A, B, new V()); f(4, d); f(15, d); g(7); g(18); r[1] = s[1]; r[2] = s[2]; return r;
}
const num = (v, n) => +v.toFixed(n), big = v => +v.toPrecision(14); let stamp = 0;
// what everybody else here looks like. The one who came last changes when two wear the same shirt, as long as there is another
const looks = () => [...mp.others.values()].filter(o => o.s && !o.away).map(o => readLook(o.s[24]).look); export const respawn = () => M.pilot.setLook(newLook(looks()));
function apart() { const a = parts(M.pilot.look).a, me = mp.me?.id; let same = 0; const used = new Set(); for (const o of mp.others.values()) if (o.s && !o.away) { const x = parts(readLook(o.s[24]).look).a; used.add(x); if (x === a && o.id < me) same = 1; } if (same && used.size < SHIRTS) respawn(); }
let lastS = null; function sendState(now) {
  if (S.nuke) { if (lastS) { lastS[0] = stamp = num(Math.max(now, stamp + 1), 1); tx({ t: 's', s: lastS }); } return; }          // steering a nuke: I stand where I fired it
  const m = S.man, mode = Math.max(0, MODES.indexOf(S.mode)), out = mode >= 2, q = S.vis, k = m.body, st = !out ? 0 : S.mode === 'EVA' ? S.grab ? 7 : S.speed > .001 ? 5 : 6 : S.rv ? 20 + S.rv.k : Math.max(1, ST.indexOf(S.hop ? 'jump' : m.st || 'idle')); const h = S.mode === 'LANDED' ? S.h : S.mode === 'WALK' ? (m.pos.length() - (S.sea ? S.F.b.R : M.groundAt(m.pos))) * 1000 : 0; const mp_ = out ? m.pos : S.pos; const T = Math.max(now, stamp + 1); stamp = T;
  const s = [num(T, 1), S.F.b.key, S.F.rot ? 1 : 0, mode, big(S.pos.x), big(S.pos.y), big(S.pos.z), num(q.x, 5), num(q.y, 5), num(q.z, 5), num(q.w, 5), num(S.k, 2), num(S.boost, 2), num(S.wr, 1), num(S.skid, 2), big(mp_.x), big(mp_.y), big(mp_.z), num(k.x, 4), num(k.y, 4), num(k.z, 4), num(k.w, 4), st, num(m.sp || 1, 2), packLook(M.pilot.outfit === 'space', S.torchOn, M.pilot.look, mpx.riding?.() ? 13 : M.gun.visIdx, M.pilot.pains, M.pilot.chops), (S.mode === 'WALK' && m.armed) || S.stand || S.mode === 'EVA' && M.gun.on ? 1 + M.gun.visIdx : 0, num(m.pitch, 2), num(h, 2)]; if (s.every(v => typeof v === 'string' || Number.isFinite(v))) { lastS = s; tx({ t: 's', s }); }
}
export function update(dt) {
  hl = fl = null; const real = performance.now(), now = Math.abs(real - S.clock) < 250 ? S.clock : real; if (mp.on && (tk -= dt) < 0 && S.mode !== 'TITLE' && !(S.dead > 0)) { let k = 1; for (const o of mp.others.values()) if (!o.away) k = Math.min(k, o.body !== S.F.b ? .3 : o.d < 2 ? .033 : o.d < 80 ? .05 : .15); tk = Math.max(0, tk + k); if (!(ws?.bufferedAmount > 4096)) { apart(); sendState(now); } }          // the frame's own clock, not the moment this line runs: that would shake
  const L = []; for (const o of mp.others.values()) { o.away = real - o.seen > 6000; if (!o.s) continue; const b = body(o.s[1]); if (!b) { o.d = 1e40; hide(o); continue; } place(o, b, now); if (b.root !== S.F.b.root || o.dead > real) { hide(o); continue; } L.push(o); }
  FF.update(); L.sort((x, y) => x.d - y.d); let np = 0, ni = 0; for (const o of L) draw(o, dt, o.d < 9 && ni++ < (M.low ? 6 : 20), o.md < .22 * Math.min(7, Math.max(1, M.gun.zs)) && np++ < (M.low ? 3 : 10));
}
function place(o, b, now) {
  const T = o.T; T.at(now); const s = o.s = T.s; o.body = b; o.mode = s[3]; o.pos.fromArray(T.p); o.q.fromArray(T.q); o.man.fromArray(T.m); o.mq.fromArray(T.mq); o.h = T.h; const P = s[2] && world.planets.get(b);
  if (P && b === S.nav && S.navAlt < 5) { const near = t1.copy(o.pos), g = P.ground(near, undefined, .0115); if (o.mode === 1) o.pos.setLength(g + C + Math.max(0, o.h) / 1000); else if (o.mode === 2 && Math.abs(o.pos.length() - g - C) < .02) o.pos.setLength(g + C); if (o.mode === 2) { const n2 = t1.copy(o.man); o.man.setLength(P.ground(n2) + (S.sea ? o.h : Math.max(0, o.h)) / 1000); } }   // stand on the ground we see, not the ground they see
  const base = diff(b, S.F.b, t2).sub(M.camW); const wq = s[2] ? b.q : qid; o.rel.copy(o.pos).applyQuaternion(wq).add(base); o.mrel.copy(o.man).applyQuaternion(wq).add(base); o.relS.copy(o.pos).applyQuaternion(wq); o.manS.copy(o.man).applyQuaternion(wq); o.out = o.mode >= 2; o.gal = b.root === bodies.sun ? null : diff(b, bodies.sun, o.galV); o.wq.copy(o.q).premultiply(wq); o.mwq.copy(o.mq).premultiply(wq); o.d = o.rel.length(); o.md = Math.min(o.d, o.mrel.length()); o.near = o.mode >= 2 ? o.mrel : o.rel;
}
export const sync = o => { const b = o?.s && body(o.s[1]); if (b) place(o, b, Math.abs(performance.now() - S.clock) < 250 ? S.clock : performance.now()); };          // ahead of update(), for a camera that follows somebody
const hide = o => { if (o.ship) o.ship.root.visible = false; if (o.pilot) o.pilot.root.visible = false; };
function draw(o, dt, on, body) {
  const s = o.s, out = o.mode >= 2, sit = o.mode === 2 && s[22] >= 20 && o.mrel.length() < 4 && mpx.rvOther?.(o, dt)?.clone(); body = body && !(o.fell > performance.now()); if (on && !o.ship) { o.ship = new OtherShip(ship.tpl); grp.add(o.ship.root); } if (o.ship) { const on2 = on; on = on && !(o.wreck > performance.now()); o.ship.root.visible = on; if (on) mpx.roof?.(o.ship.root, !out && !s[25] && readLook(s[24]).gun === 13); BU.other(o, o.mode === 1 && s[14] < -.5); if (on2) { o.ship.root.position.copy(o.rel).multiplyScalar(1000); o.ship.root.quaternion.copy(o.wq); o.ship.update(dt, out ? 0 : o.mode === 1 ? s[11] * .4 : Math.max(.12, s[11] * .8 + s[12] * .2), out ? 0 : s[12], out ? 0 : s[13], S.time); if (s[14] > .1 && o.d < 1.2 && o.mode === 1 && o.body === S.F.b && Math.random() < dt * 30) { const p = toF(t1.copy(o.rel), new V()).add(M.camF), up = p.clone().normalize(), r = toF(t2.set(1, 0, 0).applyQuaternion(o.wq), new V()); M.smokeAt(p, r, up, null, s[14], 1); for (const w of [0, 1]) M.marks.add(o.id + '_' + w, S.F.b, t3.copy(p).addScaledVector(r, (w ? 1 : -1) * DIM.H * C), M.groundAt, .9); } else if (s[14] < .05) { M.marks.lift(o.id + '_0'); M.marks.lift(o.id + '_1'); } } }
  if (body && !o.pilot) { o.pilot = new Pilot(readLook(s[24]).look); o.pilot.gun = M.makeGun(); o.pilot.pains = readLook(s[24]).pains; o.pilot.chops = readLook(s[24]).chops; } const p = o.pilot; if (!p) return; p.root.visible = body && !(o.rides && !o.rides.open); if (!body) return; const k = readLook(s[24]), w = k.space ? 'space' : 'suit'; if (p.outfit !== w) p.wear(w); p.setLook(k.look); p.gun.userData.set(k.gun); if (k.pains !== p.pains) { p.pains = k.pains; p.q.hurt(); } if (k.chops !== p.chops) { p.chops = k.chops; p.q.swing(); }
  if (!out && s[25]) { if (p.root.parent !== grp) grp.add(p.root); p.root.scale.setScalar(1); p.root.quaternion.copy(o.mwq); p.root.position.copy(ship.sit).setY(ship.sit.y + .52).applyQuaternion(o.wq).addScaledVector(o.rel, 1000); p.update(dt, 'idle', { speed: 1, aim: s[26] }); }
  else if (!out) { if (p.root.parent !== o.ship?.root) (o.ship ? o.ship.root : grp).add(p.root); p.root.position.copy(ship.sit); p.root.quaternion.setFromAxisAngle(Y, Math.PI); p.root.scale.setScalar(.95); p.update(dt, 'sit', {}); }
  else { if (p.root.parent !== grp) grp.add(p.root); p.root.scale.setScalar(1); p.root.quaternion.copy(o.mwq); const st = ST[s[22]] || 'idle', c = o.mode === 3 ? t3.set(0, -1.02, 0) : st === 'swim' ? t3.set(0, -1.2, .1) : t3.set(0, 0, 0); if (sit) { p.root.position.copy(sit); if (s[22] === 21) { mpx.rvSeatQ(o, p.root.quaternion); p.update(dt, 'ride', { aim: s[25] ? s[26] : undefined }); } else p.update(dt, 'sit', {}); return; } p.root.position.copy(o.mrel).multiplyScalar(1000).add(c.applyQuaternion(p.root.quaternion)); p.update(dt, st === 'sit' ? 'idle' : st, { speed: s[23], aim: s[25] ? s[26] : undefined }); }
}
// ---------------------------------------------------------------- for the rest of the game
const inF = r => toF(t1.copy(r), new V()).add(M.camF);
function ships() { const L = []; for (const o of mp.others.values()) if (o.s && o.d < .4 && !o.away && !out3(o)) L.push(inF(o.rel)); return L; }
const out3 = o => o.dead > performance.now() || o.wreck > performance.now(), xr = q => { const v = new V(1, 0, 0).applyQuaternion(q); return S.F.rot ? v.applyQuaternion(S.F.b.qInv) : v; }; let hl = null;
function hulls() { if (hl) return hl; const L = hl = []; if (!S.dead && !S.noShip) L.push({ id: mp.me?.id || 0, me: 1, p: S.pos, r: new V(1, 0, 0).applyQuaternion(S.vis) }); for (const o of mp.others.values()) if (o.s && o.d < 1.2 && !out3(o) && o.wq) L.push({ id: o.id, name: o.name, p: inF(o.rel), r: xr(o.wq) }); return L; }                      // every ship close by, for the guns
let fl = null; function foot(not) { fl ||= feet(); return not ? fl.filter(f => f.id !== not) : fl; }
function feet() { const L = []; for (const o of mp.others.values()) if (o.s && o.mode === 2 && !(o.dead > performance.now()) && !FF.friends.has(o.id) && o.mrel.length() < (M.gun.w === 1 ? 1.5 : .5) && o.d < 1e30) L.push({ id: o.id, p: inF(o.mrel) }); return L; }
export { grp as group };
export const pilots = () => [...mp.others.values()].filter(o => o.s && o.body).map(o => ({ id: o.id, name: o.name, c: o.c, tags: o.tags, pts: o.pts || 0, body: o.body, rel: o.out ? o.manS : o.relS, q: o.wq, gal: o.gal, d: o.d, where: where(o) + (o.away ? ', away' : '') }));
function talk(hud, x, y, m) { const L = []; let l = ''; for (const w of m.split(' ')) { if ((l + ' ' + w).length > 34 && l) { L.push(l); l = w; } else l = l ? l + ' ' + w : w; } L.push(l); L.slice(0, 4).reverse().forEach((s, i) => hud.text(x, y - i * 16, s, { c: 1, f: '#ffffff', w: 500, s: 13, a: 1, force: 1 })); }
export function labels(hud, proj, hidden, px, py) {          // name tags. Gives back the pilot you point at
  let hit = null, hd = touch ? 34 : 22;
  for (const o of mp.others.values()) { if (!o.s || !o.near || o.d > 1e30 || o.dead > performance.now()) continue; const r = o.near, d = r.length(); if (d > 2 && (S.mode === 'WALK' || S.mode === 'EVA' || S.stand)) continue; if (d > 3e9) continue; const p = proj(d < .06 ? t4.copy(r).addScaledVector(t2.copy(Y).applyQuaternion(o.mode >= 2 ? o.mwq : o.wq), o.mode >= 2 ? .0021 : .0042) : r); if (!p) continue; if (d > .5 && hidden(r, d, null)) continue; const say = bubble.get(o.id); if (say && d < .4) { if (performance.now() - say.t > 6500) bubble.delete(o.id); else talk(hud, p[0], p[1] - (d > .012 ? 28 : 21), say.m); } if (S.mode === 'WALK' && o.body === S.F.b && (S.under > 3 || o.mode === 2 && o.deep > 3)) continue;          /* find.js writes the name of whoever is under the ground */ const oc = FR.F.on && FR.F.st && o.mode >= 2 ? FR.F.mates.has(o.id) ? '#56f09a' : '#ff6a5a' : o.c, tx = `${A.A.king === o.id ? '\u2605 ' : ''}${o.name}${o.away ? ' (away)' : ''}${o.stars && o.body?.key === 'earth' ? '  ' + '\u2605'.repeat(o.stars) : ''}${FF.friends.has(o.id) ? '  \u00b7 friend' : ''}`, h = Math.hypot(p[0] - px, p[1] - py); if (h < hd) { hd = h; hit = o; } if (S.target?.pilot === o.id && d > .012) continue; if (d > .012) hud.tick(p[0], p[1], d < 1 ? 5 : 6, oc, .95); hud.text(p[0], p[1] - (d > .012 ? 12 : 4), d < .012 ? tx : `${tx}  ${F.dist(d)}`, { c: 1, f: oc, w: 700, s: 12, force: d < 5e4 }); }
  return hit;
}
export { rename };
