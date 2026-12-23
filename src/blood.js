// blood.js v1.0 - Brutal Doom's blood: a spray where something is hit, drops that land and stain, and when it comes apart, bursts and guts flying
import * as THREE from 'three';
import * as M from './main.js';
import { pool } from './gore.js';
const V = THREE.Vector3, R = Math.random, rnd = a => (R() - .5) * 2 * a, seq = (s, f) => [...f].map(c => s + c);
const HIT = seq('BLHT', 'ABCDEFGHI'), DROP = seq('BSPR', 'ABCDEFGH'), BIG = seq('XDT1', 'ABCDEFGHIJKL'), GUTS = seq('GUTS', 'ABCDEFGHIJKL');
export const RED = [.62, .03, .04], count = { hits: 0, bursts: 0 };
const lift = col => col.map(x => Math.min(1, x * 1.3 + .03)), flip = () => R() < .5 ? -1 : 1;
// a speed in m/s: any way at all, thrown up, and carried on the way the shot was going
const fling = (up, dir, side, high) => { const v = new V(rnd(1), rnd(1), rnd(1)).multiplyScalar(side).addScaledVector(up, high * (.4 + R())); if (dir) v.addScaledVector(dir, side * (.4 + R())); return v; };
function drops(B, p, col, dir, n, side, high, stains) {
  const up = p.clone().normalize(), c = lift(col); for (let i = 0; i < n; i++) B.add({ f: [DROP[(R() * DROP.length) | 0]], life: 110, p, c, s: .14 + R() * .2, r: R() * 6.28, v: fling(up, dir, side, high), g: 1, solid: 1, land: i < stains ? q => pool(q, col, .12 + R() * .24) : () => { } });
}
// k: how big a hit
export function bleed(p, col, dir, k = 1) {
  const B = M.gun?.BL; if (!B) return; count.hits++;
  B.add({ f: HIT, t: 2, p, s: .36 * k, c: lift(col), v: dir ? dir.clone().multiplyScalar(1.2) : null, sx: flip() }); drops(B, p, col, dir, Math.round((M.low ? 3 : 7) * k), 1.9, 2.6, 2);
}
export function gibs(p, col, dir, k = 1) {
  const B = M.gun?.BL; if (!B) return; count.bursts++; const c = lift(col), up = p.clone().normalize();
  for (let i = 0; i < 2; i++) B.add({ f: BIG, t: 2, p, s: (.55 + i * .2) * k, c, a: .95, sx: i ? -1 : 1, w: i * 3 });
  for (let i = 0; i < (M.low ? 2 : 4); i++) B.add({ f: HIT, t: 2, p, s: (.4 + R() * .4) * k, c, v: fling(up, dir, 2.2, 1.2), sx: flip(), w: R() * 5 });
  drops(B, p, col, dir, Math.round((M.low ? 8 : 22) * k), 3.4, 4.5, 5);
  for (let i = 0; i < Math.round((M.low ? 4 : 10) * k); i++) B.add({ f: [GUTS[i % GUTS.length]], life: 230 + R() * 90, p, c: c.map(x => Math.min(1, x * 1.15 + .08)), s: .5 + R() * .45, r: R() * 6.28, sx: flip(), v: fling(up, dir, 3, 4.2), g: 1, solid: 1 });
}
