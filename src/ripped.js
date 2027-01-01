// ripped.js v1.0 - the rules of the Black Hole Ripper, in numbers only, so that the server (server/mp.mjs), the game (ripper.js) and the tests go by the same ones
import { BODIES, EXO, STARS } from './data.js';
export const EARTH = 6378, HOURS = 6, SUCK = 1.6, REACH = 1.35, CHARGE = 8.2, SHOW = 66, CORE = 9, LAST = 58;          // how long a world stays gone, seconds between the hit and the bang, how many radii off nobody survives, seconds you hold the trigger, seconds the explosion goes on, when in it the core goes, when the black hole itself does
const own = (o, k) => Object.hasOwn(o, k) ? o[k] : undefined, D = k => own(BODIES, k) || own(EXO, k) || own(STARS, k), km = k => { const d = D(k); return !d ? 0 : own(BODIES, k) ? d.R : own(EXO, k) ? (d.R > 20 ? d.R : d.R * 6371) : d.Rkm || (d.R || 0) * 695700; };
export const sizeOf = km;
// can this world be blown up? Every one of them, giants and stars too. Only a black hole does not care
export const canRip = k => { const d = D(k); return !!d && km(k) > 0 && !d.bh && !/black hole/i.test(d.kind || ''); };
export const WORLDS = [...Object.keys(BODIES), ...Object.keys(EXO), ...Object.keys(STARS)].filter(canRip);
export const flight = d => Math.min(15, Math.max(9, 7 + Math.log10(Math.max(1, d)) * .9));          // seconds it is on its way, d km
// how far it is at u (0 to 1), l km to go: [what is left of the way, how far it has swung up]. It leaves the barrel at walking pace, and is twice as fast every second. home: shot at the world you stand on. It goes up, thinks about it, and comes back down
export const path = (u, home, l = 1e5) => { if (home) return [1 - u ** 16, .55 * Math.sin(Math.PI * Math.min(1, u)) ** 5]; const k = Math.log(1 + l / .012); return [1 - Math.expm1(k * u) / Math.expm1(k), 0]; };
// how big the blast is at t seconds, in radii of the world it was: the first swell, the long rolling out, the core. src/ripblast.js has the same sum
export const swell = t => .42 + .7 * (1 - Math.exp(-t * 1.6)) + 2.9 * (1 - Math.exp(-t * .05)) + (t > CORE ? 1.3 * (1 - Math.exp(-(t - CORE) * .35)) : 0);
// which world you point at, null for none: then it flies off into the open sky, like a rocket. L: [{ key, R, ang: radians off its middle, d: km to its middle, home: you are on it }], deep: you are inside it. A world in the sky is hit within four degrees, your own only when you really point at it
export function lock(L, deep = false) {
  const home = L.find(o => o.home); if (home && (deep || home.ang < Math.asin(Math.min(1, home.R / Math.max(home.R, home.d))) - .02)) return canRip(home.key) ? home.key : null; let best = null, bs = .07;
  for (const o of L) { if (o.home || !canRip(o.key)) continue; const r = Math.asin(Math.min(1, o.R / Math.max(o.R, o.d))), s = o.ang - r - (o.want ? .05 : 0); if (s < bs) { bs = s; best = o; } } return best?.key ?? null;
}
// how long the giant rocket is, km. d: how far it is from your eyes, u: how much of its way it has done, R: the world it is going to, far: you watch from another world. It always fills a good part of your sky, but never swallows you
const ease = (x, a, b) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const long = (d, u, R, far) => Math.min(d * .9, Math.max(d * (far ? .14 : .06 + (.34 + .5 * (1 - ease(u, 0, .6))) * (1 - ease(u, .72, 1))), Math.min(d * .42, R * 1.5 * ease(u, .6, .95))));
export const SKY = 3e4, BURST = 2600;          // a shot at nothing goes off this far out, km, as if it had hit a world this big
export const left = ms => { const m = Math.max(1, Math.ceil(ms / 6e4)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
