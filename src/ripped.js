// ripped.js v1.0 - the rules of the Black Hole Ripper, in numbers only, so that the server (server/mp.mjs), the game (ripper.js) and the tests go by the same ones
import { BODIES, EXO } from './data.js';
export const EARTH = 6378, LIMIT = EARTH * 1.13, HOURS = 3, SUCK = 1.5, REACH = 1.35;          // the biggest world it takes apart (a little over Earth, for t1b and its sisters), how long that lasts, seconds between the hit and the bang, how many radii off nobody survives
const D = k => BODIES[k] || EXO[k], km = k => { const d = D(k); return !d ? 0 : BODIES[k] ? d.R : d.R > 20 ? d.R : d.R * 6371; };
export const sizeOf = km, gas = k => !!D(k)?.gas;
// can this world be ripped apart? A star, a giant and anything bigger than Earth only get angry
export const canRip = k => { const d = D(k), R = km(k); return !!d && R > 0 && R <= LIMIT && !d.gas && k !== 'sun' && !/star|black hole/i.test(d.kind || ''); };
export const WORLDS = [...Object.keys(BODIES), ...Object.keys(EXO)].filter(canRip);
export const flight = d => Math.min(9, Math.max(4.5, 3.4 + Math.log10(Math.max(1, d)) * .62));          // seconds it is on its way, d km
// how far it is at u (0 to 1): [what is left of the way, how far it has swung up]. home: shot at the world you stand on. It goes up, thinks about it, and comes back down
export const path = (u, home) => home ? [1 - u ** 7, .55 * Math.sin(Math.PI * Math.min(1, u)) ** 1.5] : [1 - (u * u * (.35 + .65 * u)), 0];
// which world you point at. L: [{ key, R, ang: radians off its middle, d: km to its middle, home }], steep: how far down you look (1 straight down) on the world you stand on. Returns { key, why }
export function lock(L, steep = 0) {
  const home = L.find(o => o.home); if (home && steep > .3) return { key: home.key, why: canRip(home.key) ? '' : 'big' }; let best = null, bs = .07;
  for (const o of L) { if (o.home) continue; const r = Math.asin(Math.min(1, o.R / Math.max(o.R, o.d))), s = o.ang - r - (o.want ? .05 : 0); if (s < bs) { bs = s; best = o; } }
  if (!best) return { key: null, why: 'none' }; if (home && steep > .02) return { key: null, why: 'ground' }; return { key: best.key, why: canRip(best.key) ? '' : 'big' };
}
export const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
