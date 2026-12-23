// shared.js v1.0 - the street life of Earth with others: the car or helicopter somebody drives, what they blow up, and how many stars they have. Small messages, only to people close by; older versions of the game do not listen to them.
import * as THREE from 'three'; import * as M from './main.js'; import { S, mpx } from './main.js'; import * as SR from './streets.js'; import { ST, SPEC } from './streets.js'; import * as EA from './earth.js'; import * as CA from './cars.js'; import * as PO from './props.js'; import * as WA from './wanted.js'; import { mp, tx, body } from './mp.js';
const V = THREE.Vector3, clamp = THREE.MathUtils.clamp, ex = (dt, k) => 1 - Math.exp(-dt * k), t1 = new V(), t2 = new V(), GAP = .12, FAR = .38;
export const SH = { ghosts: new Map(), got: 0, sent: 0 }; let was = null, next = 0, starN = 0, starT = 0, tell = 0, owed = 0;
const n = (v, d) => +v.toFixed(d), arr = (v, d) => [n(v.x, d), n(v.y, d), n(v.z, d)];
// is anybody there who would see it
const heard = () => { for (const o of mp.others.values()) if (!o.away && o.s && o.body === S.F.b && o.near && o.near.length() < 3) return true; return false; };
export const packed = c => ({ t: 'car', k: c.k, c: c.paint.map(x => n(x, 2)), p: arr(c.p, 7), h: arr(c.h, 4), v: arr(c.v, 1), y: n(c.vy || 0, 1), f: (c.air ? 1 : 0) | (c.burn > .4 || c.slip > .4 ? 2 : 0) | (c.beams ? 4 : 0) | (c.fuse ? 8 : 0), l: n(clamp(c.hp / c.max, 0, 1), 2), a: [n(c.pi || 0, 2), n(c.ro || 0, 2), n(c.rpm || 0, 2)], i: c.was || undefined });
// ---------------------------------------------------------------- what the others tell
function ghost(c, dt) {                                      // in place of driving it: towards where its driver says it is
  const T = c.T, age = Math.min(.5, (performance.now() - T.t) / 1000), to = t1.copy(T.p).addScaledVector(T.v, age / 1000).addScaledVector(EA.upOf(T.p, t2), T.y * age / 1000), d = to.distanceTo(c.p); if (d > .03) c.p.copy(to); else c.p.addScaledVector(T.v, dt / 1000).lerp(to, ex(dt, 9)); const up = EA.upOf(c.p), K = SPEC[c.k]; c.h.lerp(T.h, ex(dt, 11)); EA.level(c.h, up); c.v.copy(T.v); c.vy = T.y; c.air = T.f & 1; c.beams = T.f & 4 ? 1 : undefined; c.age += dt;
  if (K.fly) { c.fly = 1; c.noL = 1; c.pi += (T.a[0] - c.pi) * ex(dt, 6); c.ro += (T.a[1] - c.ro) * ex(dt, 6); c.rpm = T.a[2]; c.rot = (c.rot || 0) + dt * 34 * c.rpm; if (!c.air) c.p.setLength(M.groundAt(t1.copy(c.p).setLength(c.p.length() + .0004))); } else { c.wh += c.v.dot(c.h) / K.wr * dt; if (!c.air) { const l = c.p.length() + .0006, g = s => M.groundAt(t1.copy(c.p).addScaledVector(c.h, s * K.wb / 1000).setLength(l)), a = g(1), b = g(-1); c.p.setLength((a + b) / 2); c.slope = clamp((a - b) * 1000 / (2 * K.wb), -.8, .8); } c.slip = T.f & 2 ? .6 : 0; } if (T.f & 8) SR.reek?.(c.c.clone(), 3, dt, 1.5);
}
function lose(id, how) {                                     // how: 1 the driver got out and the car rolls on
  const c = SH.ghosts.get(id); if (!c) return; SH.ghosts.delete(id); if (c.out) return; c.ghost = null; c.keep = 0; c.driver = null; if (!how) SR.drop(c);
}
export function got(m) {
  const o = mp.others.get(m.id); if (!o) return false; SH.got++; if (m.t === 'star') { o.stars = clamp(m.n | 0, 0, 5); return true; } if (!EA.alive() || !SR.cityOf()) return true;
  if (m.t === 'car') {
    if (m.x) { const c = SH.ghosts.get(m.id); lose(m.id, 1); if (c && c.fly && c.air) { c.fuse = 0; c.taken = 1; } return true; } const p = new V(...m.p); if (p.distanceTo(M.focus) > FAR) { lose(m.id); return true; } if (m.i && !ST.gone.has(m.i)) { const s = ST.live.find(x => x.id === m.i); if (s && !s.run) SR.drop(s); else ST.gone.add(m.i); }
    let c = SH.ghosts.get(m.id); if (c && (c.out || c.k !== m.k)) { lose(m.id); c = null; } if (!c) { c = CA.spawn(m.k, p.clone(), new V(...m.h), m.c, { ghost, keep: 1, from1: m.id }); SH.ghosts.set(m.id, c); } c.T = { p, h: new V(...m.h), v: new V(...m.v), y: m.y, f: m.f, a: m.a, t: performance.now() }; c.hp = Math.max(1, m.l * c.max); return true;
  }
  if (m.t === 'cboom') {
    const p = new V(...m.p); if (p.distanceTo(M.focus) > 1.1) return true; if (m.c) { const c = SH.ghosts.get(m.id); if (c && !c.out) { SH.ghosts.delete(m.id); c.ghost = null; SR.explode(c, false); return true; } } if (m.i) { const s = ST.live.find(x => x.id === m.i); if (s && !s.run && s.car) { SR.explode(s, false); return true; } if (s && s.prop) { PO.smash(s, new V(), false); return true; } ST.gone.add(m.i); } EA.bang(p, clamp(m.r, 1, 12), false); return true;
  }
  if (m.t === 'chit') { if (S.car) SR.hurt(S.car, clamp(m.n, 0, 60), false); return true; } return false;
}
// my shots at somebody's car: its driver keeps count of the damage
ST.tell = (c, dmg) => { owed += dmg; tell = c.from1; };
// ---------------------------------------------------------------- what I tell
export function init() { mpx.street = got; EA.onBang((p, r, by, hard, from) => { if (!by || !mp.on || !heard()) return; const id = from?.o?.id?.replace(/^w/, '') || from?.id, c = was && id === was.id; if (c) was.told = 1; tx({ t: 'cboom', p: arr(p, 6), r: n(r, 1), i: c ? undefined : id, c: c ? 1 : undefined }); }); }
export function update(dt) {
  for (const [id, c] of SH.ghosts) { const o = mp.others.get(id); if (!o || c.out || performance.now() - c.T.t > 2600 || !EA.alive()) lose(id); } for (const o of mp.others.values()) { const c = SH.ghosts.get(o.id); o.rides = c && !c.out ? SPEC[c.k] : null; }
  const c = S.car; if (!mp.on) { was = null; return; } if (was && was !== c) { if (heard() && !was.told) tx(was.boomed ? { t: 'cboom', p: arr(was.p, 6), r: 5.5, c: 1 } : { t: 'car', x: 1 }); was = null; }
  if (c) { was = c; if ((next -= dt) <= 0 && heard()) { next = GAP; SH.sent++; tx(packed(c)); } } if (owed > 0 && (tell !== 0)) { next2 -= dt; if (next2 <= 0) { next2 = .1; tx({ t: 'chit', id: tell, n: n(Math.min(60, owed), 1) }); owed = 0; } }
  const s = WA.WA.w.stars; if (s !== starN || s && (starT -= dt) < 0) { starN = s; starT = 5; tx({ t: 'star', n: s }); }
}
let next2 = 0;
export const seen = () => ({ ghosts: SH.ghosts.size, got: SH.got, sent: SH.sent, stars: [...mp.others.values()].map(o => o.stars || 0) });
