// ripped.js v1.0 - the rules of the Black Hole Ripper, in numbers only, so that the server (server/mp.mjs), the game (ripper.js) and the tests go by the same ones
import { BODIES, EXO } from './data.js';
export const EARTH = 6378, LIMIT = EARTH * 1.13, HOURS = 3, SUCK = 3, REACH = 1.35, CHARGE = 8.2, SHOW = 66, CORE = 9, LAST = 58;          // the biggest world it takes apart (a little over Earth, for t1b and its sisters), how long that lasts, seconds between the hit and the bang, how many radii off nobody survives, seconds you hold the trigger, seconds the explosion goes on, when in it the core goes, when the black hole itself does
const D = k => BODIES[k] || EXO[k], km = k => { const d = D(k); return !d ? 0 : BODIES[k] ? d.R : d.R > 20 ? d.R : d.R * 6371; };
export const sizeOf = km, gas = k => !!D(k)?.gas;
// can this world be ripped apart? A star, a giant and anything bigger than Earth only get angry
export const canRip = k => { const d = D(k), R = km(k); return !!d && R > 0 && R <= LIMIT && !d.gas && k !== 'sun' && !/star|black hole/i.test(d.kind || ''); };
export const WORLDS = [...Object.keys(BODIES), ...Object.keys(EXO)].filter(canRip);
export const flight = d => Math.min(15, Math.max(9, 7 + Math.log10(Math.max(1, d)) * .9));          // seconds it is on its way, d km
// how far it is at u (0 to 1), l km to go: [what is left of the way, how far it has swung up]. It leaves the barrel at walking pace, and is twice as fast every second. home: shot at the world you stand on. It goes up, thinks about it, and comes back down
export const path = (u, home, l = 1e5) => { if (home) return [1 - u ** 16, .55 * Math.sin(Math.PI * Math.min(1, u)) ** 5]; const k = Math.log(1 + l / .012); return [1 - Math.expm1(k * u) / Math.expm1(k), 0]; };
// how big the blast is at t seconds, in radii of the world it was: the first swell, the long rolling out, the core. src/ripblast.js has the same sum
export const swell = t => .42 + .7 * (1 - Math.exp(-t * 1.6)) + 2.9 * (1 - Math.exp(-t * .05)) + (t > CORE ? 1.3 * (1 - Math.exp(-(t - CORE) * .35)) : 0);
// which world you point at. L: [{ key, R, ang: radians off its middle, d: km to its middle, home }], steep: how far down you look (1 straight down) on the world you stand on. Returns { key, why }
export function lock(L, steep = 0) {
  const home = L.find(o => o.home); if (home && steep > .3) return { key: home.key, why: canRip(home.key) ? '' : 'big' }; let best = null, bs = .07;
  for (const o of L) { if (o.home) continue; const r = Math.asin(Math.min(1, o.R / Math.max(o.R, o.d))), s = o.ang - r - (o.want ? .05 : 0); if (s < bs) { bs = s; best = o; } }
  if (!best) return { key: null, why: 'none' }; if (home && steep > .02) return { key: null, why: 'ground' }; return { key: best.key, why: canRip(best.key) ? '' : 'big' };
}
export const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
