// mp.mjs v2.5 - MegaMan Galaxy multiplayer. Keeps who is flying, passes positions and chat around, referees every hit, runs the drones and keeps score. Craters, holes, broken buildings and the bases people put a beacon on are saved in STORE, so they are still there after a restart; nothing about people is ever written down.
// STORE (a folder, none: nothing is saved), PORT (default 8946), HOST (127.0.0.1), ORIGINS (comma list of allowed sites). nginx passes /mp here. FAST=1 makes drones come quickly, for tests.
import * as CR from '../src/crater.js'; import { Repair, cellOf, small, WALLS, SMALL } from '../src/repair.js'; import { Front, flagAt, inCity } from '../src/front.js'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { WebSocketServer } from 'ws'; import { HOT, HOT_MS, hotAt, RACES } from '../src/spots.js'; import { isBase, BASE } from '../src/poi.js'; import * as X from '../src/ripped.js'; import { HOLES } from '../src/law.js'; import * as NK from '../src/nukelaw.js';
const PORT = +process.env.PORT || 8946, HOST = process.env.HOST || '127.0.0.1', ORIGINS = (process.env.ORIGINS || 'https://galaxy.larrywew.fun').split(','), FAST = !!process.env.FAST;
const CROWD = 12, TICK = 25, MID = 8, FAR = 24, CLOSE = 60, MAX = 80, PER_IP = 10, MAX_MSG = 2600, RATE = 160, IDLE = 180e3;   // ms per snapshot. People within CLOSE km get every report, the rest of the same world the newest one every MID ticks, other worlds every FAR ticks. Then the limits
const COLORS = ['#ff9a63', '#6fd3ff', '#8dffb0', '#ffd75e', '#ff8fb8', '#b7a2ff', '#5ff0de', '#ffb35c', '#a8e05f', '#ff7d7d', '#86b8ff', '#f2a3ff'];
const P = new Map(); let nid = 1, tick = 0; const num = v => typeof v === 'number' && Number.isFinite(v), D = Math.PI / 180;
const send = (p, o) => { if (p.ws.readyState === 1 && p.ws.bufferedAmount < 262144) p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const post = (p, t) => { if (p.ws.readyState === 1 && p.ws.bufferedAmount < 24e3) p.ws.send(t); };         // positions: old ones are worthless, so a line that is stuck skips them instead of queueing them up
const all = (o, not) => { const s = JSON.stringify(o); for (const p of P.values()) if (p !== not) send(p, s); };
const clean = s => String(s ?? '').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
const words = s => String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\b(?:https?:\/\/|www\.)\S+/gi, '(link)').replace(/\b[\w-]+\.(?:com|net|org|io|gg|xyz|ru|cn|top|shop|info|biz|me|tv|co|link|site|online)\b\S*/gi, '(link)').replace(/\s+/g, ' ').trim().slice(0, 140);
const flying = () => [...P.values()].filter(p => p.on), info = p => ({ id: p.id, name: p.name, c: p.c, tags: p.tags, pts: p.pts, ks: p.ks });
const count = () => all({ t: 'n', n: flying().length });
const okState = s => Array.isArray(s) && s.length === 28 && typeof s[1] === 'string' && /^[\w-]{1,24}$/.test(s[1]) && s.every((v, i) => i === 1 || num(v));
const vec = a => Array.isArray(a) && a.length === 3 && a.every(num), len = a => Math.hypot(...a), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const M = { b: 1, rot: 2, mode: 3, p: 4, man: 15 };                                        // places inside a state array, see src/mp.js
// weapons: 9 a sentry gun on a drone (nothing is fired, so it is only slowed down), 0 shells, 2 rocket, 3 plasma, 5 plasma burst, 7 run over by a ship, 8 the ship's lasers, 10 Ripper, 11 Devastator, 12 BFG ball, 13 BFG rays, 14 a kick, 15 sniper rifle (n 2: the head), 16 lightning, 17 gauntlet. Only what you do to yourself: 20 a long fall, 21 the kill command, 22 a building came down on you
const near1 = n => Math.max(0, Math.min(1, n)), DMG = { 0: n => 13 * Math.min(9, Math.max(1, n | 0)), 9: () => 25, 2: n => n >= 2 ? 300 : 100 * near1(n), 3: () => 40, 5: () => 50, 7: () => 150, 8: () => 16, 10: () => 12, 11: n => n >= 2 ? 70 : 45 * near1(n), 12: n => n >= 2 ? 1000 : 200 * near1(n), 13: n => 20 * Math.min(50, Math.max(1, n | 0)), 14: () => 40, 15: n => n >= 2 ? 180 : 90, 16: () => 10, 17: () => 20, 24: n => 15 * Math.min(20, Math.max(1, n | 0)), 26: n => n >= 2 ? 200 : 110 * near1(n), 30: n => 170 * near1(n) }, GAP = { 0: 500, 2: 350, 3: 90, 5: 900, 8: 40, 10: 35, 11: 170, 12: 1000, 14: 550, 15: 1000, 16: 60, 17: 110, 24: 40, 26: 300, 30: 350 }, CRED = { 0: 1, 2: 6, 3: 1, 5: 10, 8: 2, 10: 2, 11: 4, 12: 8, 14: 1, 15: 1, 16: 1, 17: 1, 24: 12, 26: 6, 30: 8 }, SELF = { 2: 60, 11: 30, 12: 100, 20: 5, 22: 60, 26: 60, 30: 0 };   // damage, fastest allowed shots in ms, hits one shot can earn, the most each can do to the one who fired it
const SHIP = 400, DRONE = 60, BODY = 100, HEAL = 6000, FIX = 10000;                        // health of a ship, a drone and a person, ms without a hit until it is full again
const foot = p => p.s && p.s[M.mode] >= 2, can = (p, w) => p.s && (w === 8 ? !foot(p) : foot(p) || p.s[25] > 0), at = p => p.s.slice(foot(p) ? M.man : M.p, (foot(p) ? M.man : M.p) + 3), ship = p => p.s.slice(M.p, M.p + 3), same = (a, b) => a.s && b.s && a.s[M.b] === b.s[M.b] && a.s[M.rot] === b.s[M.rot];
const wOf = m => Number.isInteger(m.w) && Object.hasOwn(DMG, m.w) ? m.w : -1, nOf = m => num(m.n) ? m.n : 1;
// ---------------------------------------------------------------- the hot spot
const dirOf = (la, lo) => [Math.cos(la * D) * Math.cos(lo * D), Math.sin(la * D), -Math.cos(la * D) * Math.sin(lo * D)]; let hot = hotAt(Date.now()); const hotMsg = () => ({ t: 'hot', i: hot, left: HOT_MS - Date.now() % HOT_MS });
const inHot = p => { if (!p.s || !p.s[M.rot] || p.s[M.b] !== HOT[hot][0]) return false; const d = dirOf(HOT[hot][2], HOT[hot][3]), a = at(p), l = len(a) || 1; return (a[0] * d[0] + a[1] * d[1] + a[2] * d[2]) / l > Math.cos(.01); };
// ---------------------------------------------------------------- score
let king = 0; function crown() { let b = null; for (const p of flying()) if (p.ks >= 3 && (!b || p.ks > b.ks)) b = p; const id = b ? b.id : 0; if (id !== king) { king = id; all({ t: 'king', id, ks: b?.ks || 0 }); } }
function score(p, n) { const k = inHot(p) ? 2 : 1; p.pts += n * k; return n * k; }
function kill(v, by, w, how) {                               // how: s in a ship, f on foot
  const now = Date.now(), wasKing = v.id === king && by && by !== v, ks = v.ks; v.hp = BODY; v.sh = SHIP; v.ks = 0; v.down = now; v.safe = now + (how === 's' ? 8000 : 4500); let got = 0; if (by === v) { v.pts--; got = -1; } else if (by) { by.tags++; by.ks++; got = score(by, 3 + (wasKing ? 5 : 0)); } all({ t: 'tag', id: v.id, by: by ? by.id : 0, w, how, tags: by?.tags || 0, pts: by?.pts || 0, ks: by?.ks || 0, got, ended: ks >= 3 ? ks : 0, king: wasKing ? 1 : 0 }); crown();
}
function hurt(v, n, by, w, part, dir) {                      // dir: which way it pushes, Quake style, 8 units a second for every point. part 1: the ship. An empty parked ship can be blown up too, its owner walks on
  const now = Date.now(); if (now < v.safe || down(v, now) || held(v, now) || by && by !== v && by.friends.has(v.id) || by && by !== v && by.team && by.team === v.team && foot(v) && !part) return; if (part || !foot(v)) {
    if (now < v.wreck) return; if (now - v.shT > FIX) v.sh = SHIP; v.shT = now; v.sh = Math.round(v.sh - n); if (by) send(by, { t: 'ok', id: v.id, ship: 1, hp: Math.max(0, v.sh / SHIP) }); if (v.sh > 0) return all({ t: 'sh', id: v.id, h: +(v.sh / SHIP).toFixed(2), by: by ? by.id : 0 }); v.sh = SHIP;
    if (foot(v)) { v.wreck = now + 9000; if (by) score(by, 1); return all({ t: 'wreck', id: v.id, by: by ? by.id : 0, pts: by?.pts || 0 }); } return kill(v, by, w, 's');
  }
  if (now - v.hurt > HEAL) v.hp = BODY; v.hurt = now; v.hp = Math.round(v.hp - n); if (v.hp <= 0) return kill(v, by, w, 'f'); const l = dir ? len(dir) : 0; send(v, { t: 'hp', hp: v.hp, by: by ? by.id : 0, k: l > .01 ? dir.map(x => Math.round(x / l * Math.min(200, n) * 8)) : undefined }); if (by && by !== v) send(by, { t: 'ok', id: v.id, hp: v.hp });
}
// dead: nothing touches them until they have sat out the countdown (their reports stop while it runs). held: under arrest, until the police let go
const down = (p, now) => p.down && p.last < p.down + 1500 && now < p.down + 12000, held = (p, now) => now < p.heldUntil;
const spend = (p, w) => { if (!((p.cred[w] || 0) > 0)) return false; p.cred[w]--; return true; };   // no hit without a shot
// ---------------------------------------------------------------- drones: they come when someone walks around with a gun out
const Z = new Map(); let zid = 1; const WAIT = FAST ? 1500 : 14000, NEXT = FAST ? 1500 : 11000;
function drones(dt) {
  const now = Date.now(), L = flying().filter(p => p.zone && now - p.zone.at < 8000 && p.s && p.s[M.rot] && p.s[M.b] === p.zone.b); for (const z of Z.values()) z.who = [];
  for (const p of L) { let z = null, zd = .8; for (const o of Z.values()) if (o.b === p.zone.b) { const d = dist(o.a, p.zone.p); if (d < zd) { zd = d; z = o; } } if (!z) { if (now - p.zone.since < WAIT || Z.size > 30) continue; const u = p.zone.p, l = len(u), x = Math.random() - .5, y = Math.random() - .5, q = Math.random() - .5, k = (x * u[0] + y * u[1] + q * u[2]) / l / l, s = .11 / (Math.hypot(x - k * u[0], y - k * u[1], q - k * u[2]) || 1); z = { id: zid++, b: p.zone.b, a: [u[0] + (x - k * u[0]) * s, u[1] + (y - k * u[1]) * s, u[2] + (q - k * u[2]) * s], w: 0, hp: [], sd: 0, next: now, who: [], seen: now, shot: now + 4000 }; Z.set(z.id, z); } z.who.push(p); }
  for (const z of Z.values()) {
    const near = o => flying().filter(p => p.s && p.s[M.b] === z.b && dist(at(p), z.a) < 6); if (z.who.length) z.seen = now; else if (now - z.seen > 12000) { Z.delete(z.id); for (const p of near()) send(p, { t: 'sx', id: z.id }); continue; }
    if (z.who.length) { let t = null, td = 1e9; for (const p of z.who) { const d = dist(p.zone.p, z.a); if (d < td) { td = d; t = p; } } const a = foot(t) ? at(t) : t.zone.p, k = len(t.zone.p) / (len(a) || 1), g = a.map(v => v * k), d = dist(g, z.a), s = Math.min(1, .013 * dt / (d || 1)); z.a = z.a.map((v, i) => v + (g[i] - v) * s); }
    const alive = z.hp.map((h, i) => h > 0 ? i : -1).filter(i => i >= 0); if (!alive.length && z.who.length) { if (!z.next) z.next = now + NEXT; else if (now >= z.next) { z.next = 0; z.w++; z.sd = 1 + Math.floor(Math.random() * 1e6); z.hp = Array(Math.min(9, 2 + z.w + (z.who.length - 1) * 2)).fill(DRONE); z.shot = now + 5000; } }
    if (alive.length && now > z.shot) { const T = z.who.filter(p => now > p.safe && p.s[M.mode] < 3 && dist(at(p), z.a) < .13); z.shot = now + Math.max(650, 2300 - z.w * 150) / Math.max(1, T.length); if (T.length) { const to = T[Math.floor(Math.random() * T.length)], i = alive[Math.floor(Math.random() * alive.length)], m = { t: 'dz', id: z.id, i, to: to.id }; to.owed = Math.min(6, (to.owed || 0) + 1); for (const p of near()) send(p, m); } }
    const m = JSON.stringify({ t: 'sw', id: z.id, a: z.a.map(v => +v.toFixed(6)), w: z.w, sd: z.sd, hp: z.hp.map(h => Math.max(0, h)) }); for (const p of near()) send(p, m);
  }
}
// ---------------------------------------------------------------- the battle for Bakersfield (src/front.js): who walks in the city is in one of two teams, and people of one team cannot hurt each other
const front = new Front(); let frontT = Date.now(); const inTown = p => p.s && p.s[M.b] === 'earth' && p.s[M.rot] && inCity(at(p));
function battle() {
  const now = Date.now(), dt = Math.min(1, (now - frontT) / 1000); frontT = now; const L = flying().filter(inTown); for (const p of P.values()) if (p.team && !L.includes(p)) { if (now - p.townT > 45e3) p.team = 0; } if (!L.length) return;
  for (const p of L) { p.townT = now; if (!p.team) { const n = [0, 0, 0]; for (const o of P.values()) if (o !== p && o.team) n[o.team]++; p.team = n[1] < n[2] ? 1 : n[2] < n[1] ? 2 : 1 + (Math.random() * 2 | 0); } }
  const men = L.filter(foot).map(p => ({ id: p.id, team: p.team, i: flagAt(at(p)) })), ev = front.step(dt, men); for (const e of ev) { if (e.t === 'take') for (const id of e.by) { const p = P.get(id); if (p) score(p, 3); } for (const p of L) send(p, { t: 'fev', e }); }
  const s = front.pack(); for (const p of L) send(p, { t: 'front', ...s, T: p.team, m: L.filter(o => o !== p && o.team === p.team).map(o => o.id) });
}
setInterval(battle, 250);
const best = {}; for (const r of RACES) best[r[0]] = null;

const srv = http.createServer((q, r) => { r.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); r.end(JSON.stringify({ ok: true, flying: flying().length, open: P.size })); });
const wss = new WebSocketServer({ noServer: true, maxPayload: MAX_MSG, perMessageDeflate: false });
srv.on('upgrade', (q, sock, head) => {
  const ip = q.headers['x-real-ip'] || q.socket.remoteAddress, no = c => { sock.write(`HTTP/1.1 ${c}\r\nConnection: close\r\n\r\n`); sock.destroy(); };
  sock.on('error', () => { }); if (!ORIGINS.includes('*') && !ORIGINS.includes(q.headers.origin)) return no('403 Forbidden'); let n = 0; for (const p of P.values()) if (p.ip === ip) n++; if (P.size >= MAX || n >= PER_IP) return no('503 Service Unavailable');
  wss.handleUpgrade(q, sock, head, ws => join(ws, ip));
});
// ---------------------------------------------------------------- holes and broken buildings: kept for 30 days, so whoever comes later finds the same ones. [x, y, z km, size m, seed, 1 ground 2 buildings 3 both 6 a rammed building]
// a way down to the middle of a world is up to two thousand holes, so there is room for two of them. Planet Gnosis heals after three hours
const H = new Map(), KEEP = 30 * 864e5, KEPT = b => b === 'gnosis' ? 3 * 36e5 : KEEP, isDig = d => Array.isArray(d) && d.length === 6 && d.every(num) && d[3] > .3 && d[3] <= 120e3 && Number.isInteger(d[4]) && d[4] > 0 && d[4] < 1e6 && (d[5] === 1 || d[5] === 2 || d[5] === 3 || d[5] === 6 || d[5] === 8 && d[3] <= 1);
// every hole of a world to somebody who comes there: the next piece when the last one has left, for send() throws away what a slow line cannot take, and nobody asks twice. What was mended or blown up meanwhile is left out
function pour(p, b, now) {
  let is = H.get(b) || [], L = is.filter(e => now - e[0] < KEPT(b)), i = 0;
  const next = err => { if (err || p.ws.readyState !== 1) return; const cur = H.get(b) || []; if (cur !== is) { is = cur; const S = new Set(cur); L = L.slice(i).filter(e => S.has(e)); i = 0; } if (i >= L.length) return; const c = L.slice(i, i += 150).map(e => e[1]); p.ws.send(JSON.stringify({ t: 'digs', b, L: c }), next); }; next();
}
// the oldest small hole goes first: a crash crater (seed 5e5 up) stays about four times as long as a hole from a gun
const trim = (L, now, b) => { const max = HOLES(b); while (L.length && now - L[0][0] > KEPT(b)) L.shift(); const S = L.filter(e => small(e[1])).length; if (S > SMALL) L.splice(L.findIndex(e => small(e[1])), 1); const B = L.filter(e => !(e[1][5] & 1) && !small(e[1])).length; if (B > WALLS) L.splice(L.findIndex(e => !(e[1][5] & 1) && !small(e[1])), 1); while (L.length - S - B > max) { const c = L.filter(e => e[1][4] >= 5e5 && e[1][5] & 1).length, i = c > max * .8 ? L.findIndex(e => e[1][4] >= 5e5 && e[1][5] & 1) : L.findIndex(e => e[1][4] < 5e5 && e[1][5] & 1); L.splice(Math.max(0, i), 1); } };
// ---------------------------------------------------------------- bases: a beacon and what stands around it. Whoever put it there holds a secret word for it, and only with that word can it be changed. Kept as long as holes, counted from the last visit of its builder
const BS = new Map(), MW = new Map(), WORD = /^[0-9a-f]{24}$/, NAME = /^[\w-]{1,24}$/, MW_KEEP = 24 * 36e5; let bn = 1; const plain = o => ({ n: o.n, p: o.p, h: o.h, L: o.L }), cut = m => ({ p: m.p.map(v => +v.toFixed(6)), h: m.h, L: m.L });
const isMW = s => s && Number.isInteger(s.w) && s.w >= 0 && s.w < 20 && num(s.rem) && s.rem >= 0 && s.rem <= 5e6 && num(s.q) && s.q >= 0 && s.q <= 5e6 && num(s.prep) && s.prep >= 0 && s.prep <= 60 && vec(s.c) && Array.isArray(s.live) && s.live.length <= 64 && s.live.every(r => Array.isArray(r) && r.length === 5 && Number.isInteger(r[0]) && r[0] >= 0 && r[0] < 300 && num(r[1]) && num(r[2]) && num(r[3]) && num(r[4]) && r[4] > 0 && r[4] < 1e7);
const FILE = process.env.STORE || process.env.STATE_DIRECTORY ? path.join(process.env.STORE || process.env.STATE_DIRECTORY, 'holes.json') : null; let dirty = false, busy = false; const OLD = [];
if (FILE) try { const now = Date.now(), o = JSON.parse(fs.readFileSync(FILE, 'utf8')); for (const [b, L] of Object.entries(o.holes || {})) if (/^[\w-]{1,24}$/.test(b) && Array.isArray(L)) { const l = L.filter(e => Array.isArray(e) && num(e[0]) && e[0] <= now && isDig(e[1])); trim(l, now, b); if (l.length && H.size < 64) H.set(b, l); } for (const [b, g] of Object.entries(o.gone || {})) if (X.canRip(b) && g && num(g.at) && num(g.until) && g.until > now) OLD.push([b, { at: g.at, until: Math.min(g.until, now + X.HOURS * 36e5), by: clean(g.by) }]); for (const [b, L] of Object.entries(o.bases || {})) if (NAME.test(b) && Array.isArray(L)) for (const x of L.slice(-BASE.world)) if (x && WORD.test(x.id) && num(x.at) && now - x.at < KEEP && isBase(x)) { if (!BS.has(b)) BS.set(b, new Map()); BS.get(b).set(x.id, { n: bn++, at: x.at, ...cut(x) }); } for (const [b, s] of Object.entries(o.mw || {})) if (NAME.test(b) && s && num(s.at) && now - s.at < MW_KEEP && isMW(s)) MW.set(b, s); console.log(`${[...H.values()].reduce((n, l) => n + l.length, 0)} holes loaded`); } catch (e) { if (e.code !== 'ENOENT') { console.error('holes not loaded:', e.message); try { fs.renameSync(FILE, FILE + '.bad'); } catch { } } }
// Bakersfield is mended block by block, two hours after it was hit (src/repair.js). MEND: another number of minutes, for tests
const mend = new Repair(process.env.MEND ? { wait: process.env.MEND * 6e4, quiet: process.env.MEND * 15e3, most: process.env.MEND * 9e4 } : {}); for (const [t, d] of H.get('earth') || []) mend.hurt(d, t);
setInterval(() => { const k = mend.due(Date.now()); if (!k.length) return; const L = H.get('earth') || [], is = new Set(k); H.set('earth', L.filter(e => !is.has(cellOf(e[1])))); dirty = true; for (const o of flying()) if (o.s && o.s[M.b] === 'earth') send(o, { t: 'fix', b: 'earth', c: k }); }, FAST || process.env.MEND ? 500 : 5000);
// ---------------------------------------------------------------- worlds the Black Hole Ripper took apart (src/ripped.js): gone for everybody, for six hours, over a restart too. Then they are new, without a hole in them
const GONE = new Map(OLD), RIPT = FAST && process.env.RIP ? process.env.RIP * 1000 : X.HOURS * 36e5;
function rip(b, by, name) {          // whoever fired is thrown clear by the blast (ripper.js), everybody else on it dies
  if (GONE.has(b)) return; const now = Date.now(); GONE.set(b, { at: now, until: now + RIPT, by: name }); H.delete(b); CORES.delete(b); MW.delete(b); for (const [id, d] of DROPS) if (d.b === b) DROPS.delete(id); dirty = true; all({ t: 'gone', b, by: name, age: 0, left: RIPT });
  const R = X.sizeOf(b); for (const v of flying()) if (v.s && v.s[M.b] === b && v.s[M.rot] && v.id !== by?.id && len(at(v)) < R * X.REACH && !down(v, now)) kill(v, by && P.has(by.id) ? by : null, 31, foot(v) ? 'f' : 's');
}
setInterval(() => { const now = Date.now(); for (const [b, g] of GONE) if (now > g.until) { GONE.delete(b); dirty = true; all({ t: 'back', b }); } }, FAST ? 250 : 3000);
const text = () => JSON.stringify({ v: 1, gone: Object.fromEntries(GONE), holes: Object.fromEntries(H), bases: Object.fromEntries([...BS].map(([b, m]) => [b, [...m].map(([id, o]) => ({ id, at: o.at, p: o.p, h: o.h, L: o.L }))])), mw: Object.fromEntries(MW) });
function save(last) {                                        // to a second file first, then swapped: a crash halfway never costs the old one
  if (!FILE || !dirty || (busy && !last)) return; dirty = false; if (last) { try { fs.writeFileSync(FILE + '.last', text()); fs.renameSync(FILE + '.last', FILE); } catch (e) { console.error('not saved:', e.message); } return; }
  busy = true; fs.writeFile(FILE + '.new', text(), e => { if (e) { busy = false; dirty = true; return console.error('not saved:', e.message); } fs.rename(FILE + '.new', FILE, e => { busy = false; if (e) { dirty = true; console.error('not saved:', e.message); } }); });
}
setInterval(() => save(), FAST ? 1000 : 15e3);
// ---------------------------------------------------------------- the streets of Earth: cars people drive, what they blow up, how many stars the police gave them. Only passed on to people nearby, never kept
const NEAR = 3, onEarth = p => p.s && p.s[M.b] === 'earth' && p.s[M.rot], lim = (a, n) => a.every(v => Math.abs(v) <= n), spare = (p, k, per, most, now) => { const b = (p.bk ||= {})[k] ||= [most, now]; b[0] = Math.min(most, b[0] + (now - b[1]) / per); b[1] = now; return b[0] >= 1 && (b[0]--, true); }, thing = s => typeof s === 'string' && /^[\w\-,.:/]{1,48}$/.test(s) ? s : undefined;
const nearby = (p, o, km = NEAR) => { const t = JSON.stringify(o), a = at(p); for (const q of flying()) if (q !== p && same(p, q) && dist(at(q), a) < km) send(q, t); };
const DO = {
  car(p, m, now) {
    if (!onEarth(p) || !foot(p) || !spare(p, 'car', 70, 12, now)) return; if (m.x) return nearby(p, { t: 'car', id: p.id, x: 1 }); if (!Number.isInteger(m.k) || m.k < 0 || m.k > 20 || !vec(m.p) || !vec(m.h) || !lim(m.h, 1.01) || !vec(m.v) || !lim(m.v, 400) || !vec(m.c) || !lim(m.c, 1.5) || !vec(m.a) || !lim(m.a, 7) || !num(m.y) || Math.abs(m.y) > 300 || !num(m.l) || dist(at(p), m.p) > .25) return;
    nearby(p, { t: 'car', id: p.id, k: m.k, c: m.c, p: m.p, h: m.h, v: m.v, y: m.y, f: m.f & 15, l: near1(m.l), a: m.a, i: thing(m.i) });
  },
  cboom(p, m, now) { if (!onEarth(p) || !vec(m.p) || !num(m.r) || m.r <= 0 || !spare(p, 'cb', 200, 10, now) || dist(at(p), m.p) > 1.5) return; nearby(p, { t: 'cboom', id: p.id, p: m.p, r: Math.min(12, m.r), i: thing(m.i), c: m.c ? 1 : undefined }); },
  // a new name in the middle of a visit
  rename(p, m, now) { if (!spare(p, 'rn', 1500, 6, now)) return; let name = clean(m.name); if (!name) return; const taken = n => flying().some(o => o !== p && o.name.toLowerCase() === n.toLowerCase());
    if (taken(name)) { let i = 2; const b = name.slice(0, 13); while (taken(`${b} ${i}`)) i++; name = `${b} ${i}`; } const old = p.name; if (old === name) return; p.name = name; all({ t: 'rename', id: p.id, name, old }); },
  chit(p, m, now) { const v = P.get(m.id); if (!v || v === p || !v.on || !onEarth(p) || !same(p, v) || !num(m.n) || m.n <= 0 || dist(at(p), at(v)) > 1.6 || now < v.safe || down(v, now) || held(v, now) || p.friends.has(v.id) || !spare(p, 'ch', 60, 16, now)) return; send(v, { t: 'chit', id: p.id, n: Math.min(60, m.n) }); },
  star(p, m, now) { if (!Number.isInteger(m.n) || m.n < 0 || m.n > 5 || !p.s || !spare(p, 'st', 700, 6, now)) return; const o = { t: 'star', id: p.id, n: onEarth(p) ? m.n : 0 }; nearby(p, o, 60); },
  boom(p, m, now) {                                         // I flew into the ground. Everyone hears of it. The crater travels as a 'dig'
    if (!p.s || !p.s[M.rot] || p.s[M.b] !== m.b || foot(p) || !vec(m.p) || !num(m.v) || now < p.boomT + 4000 || dist(m.p, ship(p)) > 5) return; const hit = Math.max(250, Math.min(5000, m.v)); p.boomT = now; p.boomB = ''; p.boomAt = m.p; p.boomR = CR.sizeOf(hit); p.craters = 2; p.safe = now + CR.watchOf(hit) * 1000 + 2000; p.ks = 0; p.sh = SHIP; p.hp = BODY;
    all({ t: 'boom', id: p.id, b: m.b, p: m.p, v: Math.round(hit), d: m.d === 0 ? 0 : 1 }, p); crown();
    const km = CR.killOf(hit) / 1000; for (const v of flying()) if (v !== p && v.s && v.s[M.b] === m.b && v.s[M.rot] && dist(at(v), m.p) < km) hurt(v, 1e4, p, 32);          // everybody near it dies, with the usual exceptions: friends, team mates, who has only just come back
    for (const z of Z.values()) if (z.b === m.b && dist(z.a, m.p) < km) z.hp = z.hp.map(() => 0);
  },
  // a crash crater (seed 5e5 up, ROUND in src/carve.js) is only believed right after my crash, where it happened: one for the ground, one for the buildings
  dig(p, m, now) { const nk = p.boomB && m.b === p.boomB && now - p.boomT < 3000; if (!isDig(m.d) || !p.s || !p.s[M.rot] && !nk) return; const c = m.d.slice(0, 3); if (!nk && dist(foot(p) ? at(p) : ship(p), c) > 30 + m.d[3] / 500) return; if (m.d[4] >= 5e5 && !(m.d[3] <= p.boomR * 1.7 + 5 && now - p.boomT < 3000 && dist(p.boomAt, c) < .5 + p.boomR / 1000 && p.craters-- > 0)) return; const L0 = m.d[5] & 1 ? p.digs ||= [24, now, 24, 80] : p.hits ||= [40, now, 40, 60]; L0[0] = Math.min(L0[2], L0[0] + (now - L0[1]) / L0[3]); L0[1] = now; if (L0[0] < 1) return; L0[0]--;          /* holes in the ground no faster than a gun fires; windows and walls may break a little faster */ const b = nk ? p.boomB : p.s[M.b]; let L = H.get(b); if (!L) { if (H.size >= 64) H.delete([...H].sort((x, y) => x[1].length - y[1].length)[0][0]); H.set(b, L = []); } L.push([now, m.d]); trim(L, now, b); dirty = true; if (b === 'earth') mend.hurt(m.d, now); for (const o of flying()) if (o !== p && o.s && o.s[M.b] === b) send(o, { t: 'dig', b, d: m.d }); },
  base(p, m, now) {                                         // I put up a beacon, or built something beside it
    if (!p.s || !p.s[M.rot] || p.s[M.b] !== m.b || m.b === 'earth' || !WORD.test(m.id) || !isBase(m) || dist(foot(p) ? at(p) : ship(p), m.p) > 30 || !spare(p, 'base', 2500, 12, now)) return; let B = BS.get(m.b); if (!B) { if (BS.size >= 64) return; BS.set(m.b, B = new Map()); } const was = B.get(m.id);
    if (!was) { if ((p.bases = (p.bases || 0) + 1) > 12) return; if (B.size >= BASE.world) B.delete([...B].sort((x, y) => x[1].at - y[1].at)[0][0]); } const o = { n: was?.n || bn++, at: now, ...cut(m) }; B.set(m.id, o); dirty = true; for (const q of flying()) if (q !== p) send(q, { t: 'base', b: m.b, ...plain(o) }); send(p, { t: 'based', b: m.b, n: o.n });
  },
  unbase(p, m) { const B = BS.get(m.b), o = B && WORD.test(m.id) && B.get(m.id); if (!o) return; B.delete(m.id); dirty = true; for (const q of flying()) if (q !== p) send(q, { t: 'unbase', b: m.b, n: o.n }); },
  // which bases there are. '*': only where, on every world, for the star map. ids: my own, which I have already
  bases(p, m, now) { if (typeof m.b !== 'string' || !spare(p, 'bases', 1000, 8, now)) return; if (m.b === '*') return void send(p, { t: 'bases', b: '*', L: [...BS].flatMap(([b, B]) => [...B.values()].map(o => ({ b, n: o.n, p: o.p }))).slice(0, 400) }); const L = [...(BS.get(m.b) || new Map())].filter(([, o]) => now - o.at < KEEP).map(([, o]) => plain(o)); for (let i = 0; i < L.length; i += 12) send(p, { t: 'bases', b: m.b, L: L.slice(i, i + 12) }); },
  digs(p, m, now) { if (typeof m.b !== 'string' || now - (p.askT || 0) < 300) return; p.askT = now; pour(p, m.b, now); },
  s(p, m, now) {
    const s = m.s; if (!okState(s)) return; if (p.swap) { const { a, b, t } = p.swap, q = s.slice(4, 7); if (now > t) p.swap = null; else if (dist(q, a) < dist(q, b)) for (let i = 0; i < 7; i++) s[4 + i] = b[i]; else p.swap = null; }     // still on its way from before the ships were swapped
    p.s = s; p.js = JSON.stringify(s); p.ver++; p.last = now; if (P.size > CROWD) { p.q.push(p.js); if (p.q.length > 6) p.q.shift(); return; }          // few people: passed on this very moment, so the wait for the next tick does not make the line uneven. A crowd gets them bundled
    const t = `{"t":"ss","s":{"${p.id}":${p.js}}}`; for (const q of P.values()) if (q !== p && q.on && q.s && q.s[M.b] === s[M.b] && close(q, p)) post(q, t);
  },
  typ(p, m, now) { if (now < (p.typT || 0) + 2500) return; p.typT = now; all({ t: 'typ', id: p.id }, p); },          // somebody is writing a message: three dots over their head
  say(p, m, now) { const s = words(m.m); if (!s) return; p.talk = Math.min(4, p.talk + (now - p.talkT) / 1600); p.talkT = now; if (p.talk < 1 || (s === p.said && now - p.saidT < 8000)) return send(p, { t: 'slow' }); p.talk--; p.said = s; p.saidT = now; all({ t: 'say', id: p.id, m: s }); },
  // friends: two on the same world (face to face, or by the map's menu) who both say so cannot hurt each other any more, for as long as both stay connected
  // the Ripper: seen by everybody, and T seconds and a bit later that world is gone. Four shots in ten minutes at most, whatever the game that asks says
  rip(p, m, now) {
    const sky = m.f !== undefined; if (typeof m.b !== 'string' || !/^\w{1,24}$/.test(m.b) || (sky ? !vec(m.f) || !lim(m.f, 1e12) : !X.canRip(m.b)) || !vec(m.p) || !lim(m.p, 1e12) || !num(m.T) || m.T < (m.g && now - (p.nkT || 0) < 6000 ? .5 : 4) || m.T > 16) return void send(p, { t: 'ripno', why: 'odd' });
    const no = !p.s || !(foot(p) || p.s[25] > 0) ? 'hands' : down(p, now) || held(p, now) ? 'down' : !sky && GONE.has(m.b) ? 'gone' : now - (p.ripT || 0) < 2500 || !spare(p, 'rip', 15e4, 6, now) ? 'wait' : ''; if (no) return void send(p, { t: 'ripno', b: m.b, why: no }); p.ripT = now;          // on foot, afloat in space or standing up in the ship. Whoever is refused is told so and keeps the shot
    all({ t: 'rip', id: p.id, name: p.name, b: m.b, p: m.p, T: m.T, h: m.h ? 1 : 0, d: vec(m.d) && lim(m.d, 1.01) ? m.d : undefined, f: sky ? m.f : undefined }); if (!sky) setTimeout(() => rip(m.b, p, p.name), (m.T + X.SUCK) * 1000);          // f: at nothing, it goes off out there and takes no world with it
  },
  // a steered nuke (src/nuke.js). s 1: it leaves. Whoever steers it stands still where they fired, and can be shot
  nk(p, m, now) {
    if (!p.s || typeof m.b !== 'string' || !NAME.test(m.b) || !vec(m.p) || !lim(m.p, 1e13) || !vec(m.d) || !lim(m.d, 1.01) || !num(m.v) || m.v < 0) return;
    if (m.s === 1) { if (!(foot(p) || p.s[25] > 0) || down(p, now) || held(p, now) || !spare(p, 'nkf', 30e3, 4, now)) return void send(p, { t: 'nkx' }); p.nk = { at: now }; } else if (!p.nk || now - p.nk.at > (NK.FUEL + 8) * 1000 || !spare(p, 'nkm', 60, 8, now)) return;
    const t = JSON.stringify({ t: 'nk', id: p.id, b: m.b, r: m.r ? 1 : 0, p: m.p, d: m.d, v: m.v }); for (const q of flying()) if (q !== p && q.s && q.s[M.b] === m.b) post(q, t);
  },
  nkb(p, m, now) {
    if (!p.nk || now - p.nk.at > (NK.FUEL + 8) * 1000 || typeof m.b !== 'string' || !NAME.test(m.b) || !vec(m.p) || !lim(m.p, 1e13) || !num(m.R)) return; p.nk = null; p.nkT = now; const r = NK.clampR(m.R), rot = m.r ? 1 : 0; if (rot) { p.boomT = now; p.boomB = m.b; p.boomAt = m.p; p.boomR = r; p.craters = 2; }
    const L = flying().filter(v => v.s && v.s[M.b] === m.b); for (const v of L) if (v !== p) send(v, { t: 'nkb', id: p.id, b: m.b, r: rot, p: m.p, R: r, g: m.g ? 1 : 0 });
    for (const v of L) if (!!v.s[M.rot] === !!rot) { const n = NK.pain(dist(at(v), m.p) * 1000, r); if (n > 0) hurt(v, n, p, 33, 0, at(v).map((x, k) => x - m.p[k])); }
    for (const z of Z.values()) if (z.b === m.b && dist(z.a, m.p) * 1000 < NK.killOf(r)) z.hp = z.hp.map(() => 0);
  },
  friend(p, m, now) {
    const v = P.get(m.id); if (!v || v === p || !v.on || p.friends.has(v.id) || !same(p, v) || !spare(p, 'fr', 10000, 6, now)) return;
    p.asked.add(v.id); if (!v.asked.has(p.id)) return void send(v, { t: 'asked', id: p.id }); p.friends.add(v.id); v.friends.add(p.id); send(p, { t: 'friends', id: v.id }); send(v, { t: 'friends', id: p.id });
  },
  // I died of something the server does not referee (a monster, the weather): the others see me fall and stay gone for the countdown
  down(p, m, now) { if (!p.s || now - (p.downT || 0) < 9000) return; p.downT = now; p.down = now; all({ t: 'down', id: p.id }, p); },
  // the police of Bakersfield have me. s 1: caught, 2: in their car, 0: let go
  held(p, m, now) {
    if (m.s === 1) { if (!foot(p) || !inTown(p) || now - (p.heldT || 0) < 25000) return; p.heldT = now; p.heldUntil = now + 24000; } else if (!held(p, now)) return; else if (m.s === 0) { p.heldUntil = 0; p.safe = now + 3000; } else if (m.s !== 2) return;
    all({ t: 'held', id: p.id, s: m.s }, p);
  },
  fire(p, m, now) { if (down(p, now) || held(p, now)) return; const w = wOf(m); if (!(w in GAP) || !can(p, w) || !vec(m.p) || !vec(m.d)) return; const v = vec(m.v) && len(m.v) < 5000 ? m.v : undefined; const r = Number.isInteger(m.r) ? m.r & 0x3fffffff : 0, x = Number.isInteger(m.x) ? m.x : 0; if (now - (p.shots[w] || 0) < GAP[w]) return; p.shots[w] = now; p.cred[w] = Math.min(CRED[w] * 12, (p.cred[w] || 0) + CRED[w]); if (w === 12) p.cred[13] = 24; const t = JSON.stringify({ t: 'fire', id: p.id, w, r, x, v, p: m.p, d: m.d }), a = at(p); for (const o of flying()) if (o !== p && same(o, p) && dist(at(o), a) < CLOSE) send(o, t); },
  hit(p, m, now) {                                           // the shooter says who, the server decides if it counts
    const w = wOf(m), v = P.get(m.id); if (w === 7) { if (!v || v === p || !v.on || foot(p) || !same(p, v) || !foot(v) || dist(ship(p), at(v)) > .05 || now - (p.shots[7] || 0) < 600) return; p.shots[7] = now; return hurt(v, DMG[7](), p, 7, 0); }
    if (w < 0 || !spend(p, w) || !v || v === p || !v.on || !can(p, w) || !same(p, v)) return; const part = m.s ? 1 : 0; if (dist(at(p), part ? ship(v) : at(v)) > 1.6) return; hurt(v, DMG[w](nOf(m)), p, w, part, vec(m.k) ? m.k : null);
  },
  dhit(p, m) { const w = wOf(m); const now = Date.now(); if (w < 0 || w === 7 || (w === 9 ? now - (p.sentryT || 0) < 500 : !spend(p, w))) return; if (w === 9) p.sentryT = now; const z = Z.get(m.id), i = m.i; if (!z || !can(p, w) || p.s[M.b] !== z.b || !(z.hp[i] > 0) || dist(at(p), z.a) > 1.6) return; z.hp[i] -= DMG[w](nOf(m)); if (z.hp[i] > 0) return; p.dr++; const got = score(p, 1), left = z.hp.filter(h => h > 0).length; for (const o of flying()) if (o.s && o.s[M.b] === z.b && dist(at(o), z.a) < 6) send(o, { t: 'dk', id: z.id, i, by: p.id, got, pts: p.pts, left, w: z.w }); if (!left) z.next = Date.now() + NEXT; },
  ow(p, m, now) { if (!(p.owed > 0) || now - (p.owT || 0) < 250) return; p.owed--; p.owT = now; hurt(p, 14, null, 9, 0); },     // a drone's bullet reached me. Only as many as were fired at me
  self(p, m) { const top = Number.isInteger(m.w) && SELF[m.w]; if (top && num(m.n) && m.n > 0 && foot(p)) hurt(p, Math.min(top, m.n), p, m.w, 0); },          // my own rocket, or a long fall
  kill(p, m, now) { if (!p.s || now - (p.killT || 0) < 2000) return; p.killT = now; kill(p, p, 21, foot(p) ? 'f' : 's'); },
  // an air strike: nine shells in a row. Their holes come as ordinary 'dig' messages, here is only who gets hurt and who hears of it
  strike(p, m, now) {
    if (!vec(m.a) || !vec(m.d) || !foot(p) || !inTown(p) || !inCity(m.a) || now - (p.strikeT || 0) < 2e4 || dist(at(p), m.a) > .5) return; p.strikeT = now; const w = { t: 'strike', a: m.a, d: m.d, s: Number.isInteger(m.s) ? Math.abs(m.s) % 1e5 + 1 : 1 }, l = len(m.d) || 1, d = m.d.map(v => v / l); for (const o of flying()) if (o !== p && inTown(o)) send(o, w);
    for (let i = 0; i < 9; i++) setTimeout(() => { if (!P.has(p.id)) return; const c = m.a.map((v, k) => v + d[k] * (i - 1) * .0082); for (const v of flying()) if (v !== p && foot(v) && inTown(v)) { const q = dist(at(v), c) * 1000; if (q < 11) hurt(v, 115 * (1 - q / 13), p, 11, 0, at(v).map((x, k) => x - c[k])); } }, 2250 + i * 170);
  },
  zone(p, m, now) { if (!vec(m.p) || !p.s) return (p.zone = null); const b = p.s[M.b]; p.zone = { b, p: m.p, at: now, since: p.zone && p.zone.b === b && now - p.zone.at < 9000 ? p.zone.since : now }; }, nozone(p) { p.zone = null; },
  steal(p, m, now) {                                         // swap: I drive off in yours, you are left with mine
    const v = P.get(m.id); if (!v || v === p || !v.on || !foot(p) || !foot(v) || !same(p, v) || !p.s[M.rot] || now < v.wreck || now < p.wreck || dist(at(p), ship(v)) > .025) return; const a = p.s.slice(4, 11), b = v.s.slice(4, 11); for (let i = 0; i < 7; i++) { p.s[4 + i] = b[i]; v.s[4 + i] = a[i]; } [p.sh, v.sh] = [v.sh, p.sh]; [p.shT, v.shT] = [v.shT, p.shT]; p.swap = { a, b, t: now + 1500 }; v.swap = { a: b, b: a, t: now + 1500 }; send(p, { t: 'stole', id: v.id, s: b }); send(v, { t: 'robbed', by: p.id, s: a }); all({ t: 'theft', id: v.id, by: p.id });
  },
  race(p, m) { const r = RACES.find(x => x[0] === m.r); if (!r || !num(m.ms) || m.ms < 5000 || m.ms > 36e5) return; const b = best[r[0]], rec = !b || m.ms < b.ms; if (rec) best[r[0]] = { ms: Math.round(m.ms), name: p.name }; all({ t: 'race', id: p.id, r: r[0], ms: Math.round(m.ms), rec: rec ? 1 : 0, best }); },
  // a found weapon laid down for others: it lies there for half an hour, for everybody on that world. A chest throws out ten at once
  wdrop(p, m, now) {
    if (!p.s || !p.s[M.rot] || typeof m.b !== 'string' || !/^[\w-]{1,24}$/.test(m.b) || !vec(m.p) || !Number.isInteger(m.wid) || m.wid < 0 || m.wid >= 250 || !Number.isInteger(m.ammo) || m.ammo < 0 || m.ammo > 5000) return;
    if (now - (p.dropT || 0) > 3000) p.dropN = 0; if (now - (p.dropT || 0) < 200 && (p.dropN || 0) >= 10) return; p.dropN = (p.dropN || 0) + 1; p.dropT = now; const d = { id: 'd' + ++dropId, b: m.b, p: m.p.map(x => +x.toFixed(6)), wid: m.wid, ammo: m.ammo, by: p.name, at: now, ...(num(m.big) && m.big >= 1 && m.big <= 5e4 ? { big: m.big } : {}) }; DROPS.set(d.id, d); if (DROPS.size > 240) DROPS.delete(DROPS.keys().next().value);
    for (const o of flying()) if (o.s && o.s[M.b] === m.b) send(o, { t: 'wdrop', id: d.id, b: d.b, p: d.p, wid: d.wid, ammo: d.ammo, by: d.by, big: d.big });
  },
  wdrops(p, m, now) { if (typeof m.b !== 'string' || !/^[\w-]{1,24}$/.test(m.b)) return; const L = []; for (const [id, d] of DROPS) { if (now - d.at > 18e5) { DROPS.delete(id); continue; } if (d.b === m.b) L.push({ id, p: d.p, wid: d.wid, ammo: d.ammo, by: d.by, big: d.big }); } if (L.length) send(p, { t: 'wdrops', b: m.b, L }); },
  wtake(p, m) { const d = typeof m.id === 'string' && DROPS.get(m.id); if (!d) return; DROPS.delete(m.id); for (const o of flying()) if (o.s && o.s[M.b] === d.b) send(o, { t: 'wtook', id: m.id, by: p.id }); },
  // persistent planet wave state: if someone leaves an unwinnable wave, the monsters stay there for the next pilot who lands
  wstate(p, m, now) { if (typeof m.b !== 'string' || !NAME.test(m.b) || !spare(p, 'ws', 1000, 10, now)) return; if (m.st?.clear) { MW.delete(m.b); dirty = true; return; } if (!isMW(m.st)) return; if (MW.size >= 64 && !MW.has(m.b)) MW.delete(MW.keys().next().value); MW.set(m.b, { w: m.st.w, rem: Math.round(m.st.rem), q: Math.round(m.st.q), prep: +m.st.prep.toFixed(1), c: m.st.c.map(v => +v.toFixed(6)), live: m.st.live.map(r => [r[0], +r[1].toFixed(6), +r[2].toFixed(6), +r[3].toFixed(6), Math.max(1, Math.round(r[4]))]), at: now }); dirty = true; },
  wask(p, m, now) { if (typeof m.b !== 'string' || !NAME.test(m.b) || !spare(p, 'wa', 500, 10, now)) return; const s = MW.get(m.b); if (!s) return; if (now - s.at > MW_KEEP) { MW.delete(m.b); dirty = true; return; } send(p, { t: 'wstate', b: m.b, st: s }); },
  // what has been broken on the way into a world's core (src/cores): the plugs and the stages of its seal, shared with everybody there. No names listed means "what have you got?"
  core(p, m, now) { if (typeof m.b !== 'string' || !/^[a-z]{1,16}$/.test(m.b) || !p.s || p.s[M.b] !== m.b || !Array.isArray(m.o) || m.o.length > 16 || !m.o.every(v => typeof v === 'string' && /^[ps][0-9]{1,2}$/.test(v)) || !spare(p, 'core', 1000, 20, now)) return; let c = CORES.get(m.b); if (c && now - c.at > 3 * 36e5) CORES.delete(m.b), c = null; if (!m.o.length) { if (c) send(p, { t: 'core', b: m.b, o: [...c.o] }); return; } if (!c) { if (CORES.size >= 64) return; CORES.set(m.b, c = { o: new Set(), at: now }); } const had = c.o.size; for (const v of m.o) c.o.add(v); if (c.o.size === had) return; for (const o of flying()) if (o !== p && o.s && o.s[M.b] === m.b) send(o, { t: 'core', b: m.b, o: [...c.o] }); },
};
const CORES = new Map();
const DROPS = new Map(); let dropId = 0;
function join(ws, ip) {
  const p = { id: nid++, ws, ip, on: false, name: '', c: '', s: null, js: '', q: [], ver: 0, mid: 0, far: 0, tags: 0, pts: 0, ks: 0, dr: 0, hp: BODY, hurt: 0, sh: SHIP, shT: 0, wreck: 0, safe: 0, down: 0, downT: 0, heldT: 0, heldUntil: 0, friends: new Set(), asked: new Set(), boomT: 0, shots: [], cred: [], zone: null, owed: 0, talk: 4, talkT: Date.now(), last: Date.now(), n: 0, nt: 0, alive: true }; P.set(p.id, p); send(p, { t: 'n', n: flying().length }); send(p, hotMsg());
  ws.on('pong', () => p.alive = true); ws.on('error', () => { }); ws.on('close', () => { P.delete(p.id); if (p.on) { all({ t: 'leave', id: p.id }); count(); crown(); } });
  ws.on('message', d => {
    const now = Date.now(); if (now - p.nt > 1000) { p.nt = now; p.n = 0; } if (++p.n > RATE) { if (p.n > RATE * 3) ws.terminate(); return; } let m; try { m = JSON.parse(d); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') {
      let name = clean(m.name); if (!name) name = 'Pilot ' + p.id; const taken = n => flying().some(o => o !== p && o.name.toLowerCase() === n.toLowerCase()); if (taken(name)) { let i = 2; const b = name.slice(0, 13); while (taken(`${b} ${i}`)) i++; name = `${b} ${i}`; }
      if (p.on) return;                                       /* the name is picked on the start screen; rename() changes it later */
      const used = new Set(flying().map(o => o.c)); p.name = name; p.c = COLORS.find(c => !used.has(c)) || COLORS[p.id % COLORS.length]; p.on = true; p.last = now; send(p, { t: 'you', ...info(p), list: flying().filter(o => o !== p).map(info), king, best }); send(p, hotMsg()); send(p, { t: 'gones', L: [...GONE].map(([b, g]) => ({ b, by: g.by, age: now - g.at, left: g.until - now })) }); for (const o of flying()) if (o !== p && o.s) send(p, `{"t":"ss","s":{"${o.id}":${o.js}}}`); all({ t: 'join', ...info(p) }, p); count(); return;
    }
    if (p.on && Object.hasOwn(DO, m.t)) DO[m.t](p, m, now);
  });
}
const close = (a, b) => a.s[M.rot] !== b.s[M.rot] || dist(ship(a), ship(b)) < CLOSE || dist(at(a), at(b)) < CLOSE;
setInterval(() => {                                                                        // snapshots. Every report is written out once, whoever it goes to
  tick++; const f = flying().filter(p => p.s), mid = tick % MID === 0, far = tick % FAR === 0; for (const p of f) for (const q of f) q.t = q === p ? 0 : p.s[M.b] !== q.s[M.b] ? (far && q.ver !== q.far ? 1 : 0) : close(p, q) ? 2 : mid && q.ver !== q.mid ? 1 : 0, q.t && (p.out ||= [[]]) && (q.t === 1 ? p.out[0].push(`"${q.id}":${q.js}`) : q.q.forEach((x, i) => (p.out[i] ||= []).push(`"${q.id}":${x}`)));
  for (const p of f) { if (p.out) for (const L of p.out) if (L.length) post(p, `{"t":"ss","s":{${L.join()}}}`); p.out = null; p.q.length = 0; if (mid) p.mid = p.ver; if (far) p.far = p.ver; }
  if (tick % 10 === 0) drones(TICK * 10 / 1000); if (tick % 40 === 0) { const h = hotAt(Date.now()); if (h !== hot) { hot = h; all(hotMsg()); } }
}, TICK);
setInterval(() => { const now = Date.now(); for (const p of P.values()) { if (!p.alive || now - p.last > (p.on ? IDLE : IDLE * 5)) { p.ws.terminate(); continue; } p.alive = false; try { p.ws.ping(); } catch { } } }, 25e3);
srv.listen(PORT, HOST, () => console.log(`MegaMan Galaxy multiplayer on ${HOST}:${PORT}`)); for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { save(true); for (const p of P.values()) p.ws.close(1012); setTimeout(() => process.exit(0), 200); });
