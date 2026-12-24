// hub.js v1.0 - Bakersfield is home: people hang about at the places everybody knows, special cars wait there, there are ramps to jump and a helicopter on a roof. Found again every time you come back.
import * as THREE from 'three'; import * as M from './main.js'; import { S, low } from './main.js'; import * as SR from './streets.js'; import * as EA from './earth.js'; import * as PE from './peds.js'; import * as CA from './cars.js'; import * as RA from './ramps.js'; import { dirOf } from './ephem.js';
const V = THREE.Vector3, D = Math.PI / 180, t1 = new V();
// where: a hand made place and a point on its map (39.37 units are a metre, x east, y north), or degrees. a: which way, degrees, 0 is east, 90 north
export const SPOTS = {
  folk: [
    { id: 'dagny', s: 'downtown', at: [-5210, 2110], n: 4 }, { id: 'dagny2', s: 'downtown', at: [-5560, 2090], n: 2 }, { id: 'sandrini', s: 'downtown', at: [-7300, 2100], n: 4 }, { id: 'fox', s: 'downtown', at: [-8900, 2060], n: 4 }, { id: 'padre', s: 'downtown', at: [-8900, -5650], n: 3 }, { id: 'nile', s: 'downtown', at: [-10250, -2540], n: 3 },
    { id: 'sign', ll: [35.386142, -119.04282], off: [7, -9], n: 3 }, { id: 'clock', ll: [35.39308, -119.01915], off: [7, 8], n: 4 },
  ],
  cars: [{ id: 'sport', s: 'downtown', at: [-5050, -2420], a: 180, k: 6, col: [.75, .02, .03] }, { id: 'truck', s: 'downtown', at: [-5450, -2420], a: 180, k: 7, col: [.16, .19, .15] }, { id: 'buggy', s: 'downtown', at: [-5750, -2420], a: 180, k: 8, col: [.95, .4, .02] }, { id: 'bike', s: 'downtown', at: [-5950, -2420], a: 200, k: 9, col: [.03, .16, .5] }],
  ramps: [{ id: 'r1', s: 'downtown', at: [-7900, -2500], a: 0 }, { id: 'r2', s: 'downtown', at: [-6300, 1790], a: 180 }],
  pad: { id: 'pad', s: 'downtown', at: [-9420, -5520], a: 90, col: [.62, .05, .04] },
};
export const HU = { cars: new Map(), wait: new Map(), on: false }; let T = 0, laid = 0;
const site = k => SR.cityOf()?.sites.L.find(s => s.p.key === k && s.st === 2);
export function place(o, up = 0) { let p; if (o.s) { const s = site(o.s); if (!s) return null; p = s.pos([o.at[0], o.at[1], (o.z || 40) + up], new V()); } else { const [la, lo] = o.ll, off = o.off || [0, 0]; p = dirOf(la + off[1] / 111195, lo + off[0] / (111195 * Math.cos(la * D)), new V()).setLength(S.F.b.R + .2); p.setLength(SR.P().terrain(p) + .001); } return p.setLength(M.groundAt(p)); }
const facing = (p, a) => { const u = SR.eastNorth(p); return u.e.clone().multiplyScalar(Math.cos(a * D)).addScaledVector(u.n, Math.sin(a * D)); };
function folk(g) {
  if (S.time < (HU.wait.get(g.id) || 0)) return; const L = PE.PE.list.filter(o => o.hub === g.id); if (L.length) { if (L.some(o => o.st === 'dead')) HU.wait.set(g.id, S.time + 200); return; } const c = place(g); if (!c || c.distanceTo(M.focus) > .13) return; const N = low ? Math.min(2, g.n) : g.n, all = [], W = SR.cityOf();
  for (let i = 0; i < N; i++) { const a = i / N * 360 + 25 + (g.at?.[0] || 0) % 60, r = N < 3 ? .75 : 1.15, p = c.clone().addScaledVector(facing(c, a), r / 1000), q = p.clone(); W?.wall(q, .35, -.0003, .0015); q.setLength(M.groundAt(q)); if (Math.abs(q.length() - c.length()) > .0009) continue; const o = PE.person(q, facing(q, a + 180)); Object.assign(o, { hub: g.id, habit: 'stand', st: 'walk', stT: 20 + Math.random() * 30, k2: null, v: 0, want: 0, act: i === N - 1 && N > 2 ? 'phone' : i ? null : 'chat' }); all.push(o); }
  all.forEach((o, i) => { o.face = all.length > 1 && o.act !== 'phone' ? all[(i + 1) % all.length] : null; });
}
function car(g) { const c = HU.cars.get(g.id); if (c) { if (c.out || c.taken) { HU.cars.delete(g.id); HU.wait.set(g.id, S.time + 150); } return; } if (S.time < (HU.wait.get(g.id) || 0)) return; const p = place(g); if (!p || p.distanceTo(M.focus) > .33 || SR.ST.live.some(o => o.car && o.p.distanceTo(p) < .004)) return; const n = CA.spawn(g.k, p, facing(p, g.a), g.col, { keep: 1, hold: 1 }); HU.cars.set(g.id, n); }
export function update(dt) {
  if ((T -= dt) > 0) return; T = .7; const at = M.focus, near = EA.alive() && !!SR.cityOf() && S.F.b?.key === 'earth' && t1.copy(at).normalize().distanceTo(dirOf(35.38, -119.02, new V())) < .0012; HU.on = near; if (!near) { if (laid) { laid = 0; RA.RA.fixed.length = RA.RA.fixedPads.length = 0; HU.cars.clear(); } return; }
  const s = site('downtown'); if (s && laid !== s.H) { laid = s.H; RA.RA.fixed = SPOTS.ramps.map(r => { const p = place(r); return p && RA.put(p, facing(p, r.a), r.id); }).filter(Boolean); const q = SPOTS.pad, p = place({ ...q, z: 3000 }); RA.RA.fixedPads = p ? [Object.assign(RA.put(p, facing(p, q.a), 'pad'), { g: p.length(), site: 1, col: q.col })] : []; RA.again(); }
  for (const g of SPOTS.folk) folk(g); if (s) for (const g of SPOTS.cars) car(g);
}
export const seen = () => ({ on: HU.on, folk: PE.PE.list.filter(o => o.hub).length, cars: HU.cars.size });
