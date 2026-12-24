// outpost.js v1.0 - your beacon and what you built around it, for everybody on that world to find. The server keeps it as long as it keeps holes. Only the place and the pieces travel: no name, nothing about you.
import * as THREE from 'three';
import * as M from './main.js'; import { S } from './main.js'; import * as BD from './build.js'; import { pack, unpack, isBase, BASE } from './poi.js'; import { mp, tx } from './mp.js'; import { bodies, latOf, lonOf } from './ephem.js'; import { mine } from './hud.js';
const V = THREE.Vector3, bases = new Map(); let ids = {}, body = null, due = 0, lookT = 0, sent = new Map(), all = [];
try { ids = JSON.parse(localStorage.getItem('axle.bases') || '{}'); } catch { } const keep = () => { try { localStorage.setItem('axle.bases', JSON.stringify(ids)); } catch { } };
const at = (b, p) => `${b}:${[p.x, p.y, p.z].map(v => v.toFixed(5)).join()}`, token = () => [...crypto.getRandomValues(new Uint8Array(12))].map(x => x.toString(16).padStart(2, '0')).join('');
export function init() { BD.others.changed = b => { if (b === body) due = S.time + 1.2; }; BD.others.list = () => all.filter(x => bodies[x.b]).map(x => ({ body: x.b, p: new V(...x.p), h: new V(0, 1, 0), n: x.n })); mine.places = places; }
// names for the map, the search box and the autopilot
export function places() { const n = {}, L = []; for (const b of BD.beacons()) { const o = bodies[b.body]; if (!o) continue; const k = (b.mine ? 'm' : 'o') + b.body; n[k] = (n[k] || 0) + 1; const name = `${b.mine ? 'My beacon' : 'Outpost'}${n[k] > 1 ? ' ' + n[k] : ''}, ${o.name}`; L.push({ place: 1, body: o, name, sub: '', lat: latOf(b.p), lon: lonOf(b.p), alt: .35, p: b.p, mine: b.mine }); } return L; }
function tell() {                                            // my beacons on this world, as they stand now
  if (!mp.on || !body) return; const own = BD.B.pieces.filter(q => q.it.k === 'beacon' && !q.far).slice(0, BASE.mine), live = new Set(BD.beacons().filter(q => q.mine).map(q => at(q.body, q.p))); for (const q of own)          /* the store too: pieces may still be on their way */ { const k = at(body, q.p); live.add(k); if (q.p.distanceTo(S.mode === 'WALK' ? S.man.pos : S.pos) > 8) continue; ids[k] ||= token(); const m = pack(q.p, q.h, BD.B.pieces.filter(x => x !== q && !x.far && x.it.w && x.p.distanceTo(q.p) < BASE.reach - .001).map(x => ({ k: x.it.k, p: x.p, h: x.h }))), s = JSON.stringify(m); if (sent.get(k) === s) continue; if (tx({ t: 'base', b: body, id: ids[k], ...m })) sent.set(k, s); }
  for (const k in ids) if (!live.has(k)) { if (tx({ t: 'unbase', b: k.split(':')[0], id: ids[k] })) { delete ids[k]; sent.delete(k); } } keep();
}
const own = new Set(), clear = n => { const o = bases.get(n); if (o) { strike(o); bases.delete(n); } all = all.filter(x => x.n !== n); };
export function got(m) {
  if (m.t === 'based') { own.add(m.n); return clear(m.n); }
  if (m.t === 'bases' && m.b === '*') { all = (m.L || []).filter(x => x && typeof x.b === 'string' && Array.isArray(x.p) && x.p.length === 3 && x.p.every(Number.isFinite) && !own.has(x.n) && !isOwn(x.b, x.p)); return; }
  if (m.t === 'bases') { for (const x of m.L || []) take(m.b, x); } else if (m.t === 'base') { take(m.b, m); if (bases.has(m.n)) { all = all.filter(x => x.n !== m.n); all.push({ b: m.b, p: m.p, n: m.n }); } } else if (m.t === 'unbase') { const o = bases.get(m.n); if (o) { strike(o); bases.delete(m.n); } all = all.filter(x => x.n !== m.n); }
}
const isOwn = (b, p) => BD.beacons().some(q => q.mine && q.body === b && q.p.distanceTo(t1.set(p[0], p[1], p[2])) < 2e-4), t1 = new V();          // it is on this computer already
function take(b, x) { if (!Number.isInteger(x.n) || !isBase(x) || own.has(x.n) || isOwn(b, x.p)) return; const was = bases.get(x.n); if (was) strike(was); if (bases.size > 200) return; bases.set(x.n, { b, n: x.n, p: new V(...x.p), h: new V(...x.h), L: unpack(x), up: [] }); lookT = 0; }
function strike(o) { for (const q of o.up) BD.drop(q); o.up = []; }
export const fresh = () => { own.clear(); sent.clear(); for (const o of bases.values()) strike(o); bases.clear(); body = null; tx({ t: 'bases', b: '*' }); };          // joined, or joined again
export function update() {
  const key = S.F.rot && S.nav === S.F.b && S.navAlt < 60 ? S.F.b.key : null; if (key !== body) { if (due && body) tell(); due = 0; for (const o of bases.values()) o.up = []; body = key; lookT = 0; if (key && mp.on) { tx({ t: 'bases', b: key }); due = S.time + 3; } }
  if (!body) return; if (due && S.time > due) { due = 0; tell(); } if (S.time < lookT) return; lookT = S.time + .8; const e = S.mode === 'WALK' ? S.man.pos : S.pos;
  for (const o of bases.values()) { if (o.b !== body) continue; const near = o.p.distanceTo(e) < 2.5, up = o.up.length && BD.B.pieces.includes(o.up[0]); if (near && !up) { o.up = [BD.add('beacon', o.p, o.h, 1), ...o.L.map(q => BD.add(q.k, new V(...q.p), new V(...q.h), 1))].filter(Boolean); for (const q of o.up) q.on = -99; } else if (!near && up) strike(o); }
}
export const seen = () => ({ bases: bases.size, all: all.length, up: [...bases.values()].reduce((n, o) => n + o.up.length, 0), mine: Object.keys(ids).length });
