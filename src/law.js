// law.js v1.1 - how long it takes to dig to the middle of a world, in numbers only: no page needed, so it can be tested (test/law.test.mjs)
// The drill goes V0 metres a second at the top and faster the deeper it is, and slows down again for the last stretch, so that nobody shoots past a chamber of a hundred metres at a thousand metres a second.
// How much faster is worked out for each world, so that the way down takes SLOW minutes if you only hold the trigger. Whoever keeps the flow up (flow.js: ore, overdrive, surge, upgrades, relics) goes 2-3x as fast: ~2-3 minutes to the core!
export const V0 = 8.5, SLOW = 6.0, SMALL = .65, NEAR = .18;     // m/s, minutes, what part of that a tiny moon takes, how the last stretch is taken (metres a second per metre left)
// how many holes of a world are kept. One person makes a few hundred on the way to a core; this easily holds dozens of players and huge caverns. The server and the game must agree
export const HOLES = b => b === 'gnosis' ? 4000 : 20000;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), made = new Map();
export const minutes = R => SLOW * (SMALL + (1 - SMALL) * clamp((Math.log10(Math.max(1, R)) - 1) / 2.3, 0, 1));          // R km: up to 10 km the shortest, from 2000 km on the longest
const leg = (k, d) => k > 1e-9 ? Math.log(1 + d * k / V0) / k : d / V0;          // seconds for d metres at V0 + k * d
// seconds for the rest of the way: under metres down, D metres altogether
export function left(D, a, under = 0) { const turn = D * NEAR / (NEAR + a), u = clamp(under, 0, D); return u < turn ? leg(a, turn) - leg(a, u) + leg(NEAR, D - turn) : leg(NEAR, D - u); }
export function law(R) {
  let a = made.get(R); if (a !== undefined) return a; const D = R * 1000, T = minutes(R) * 60; if (left(D, 0) <= T) a = 0; else { let lo = 0, hi = 1; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; left(D, m) > T ? lo = m : hi = m; } a = hi; } made.set(R, a); return a;
}
// m/s at under metres down. to: metres left to the wall of the chamber
export const paceAt = (R, under, to = Infinity) => V0 + Math.min(law(R) * Math.max(0, under), NEAR * Math.max(0, to));
export const sizeAt = (R, under, to) => clamp(1.7 + 1.6 * (paceAt(R, under, to) - V0), 1.7, 60000) / 1000;          // km: the radius of the tunnel. Wider as it gets faster, so that the walls always go by at the same rate
// a layer is a tenth of the way down and always takes work, whatever drill you have: this is the fastest one goes, m/s, for a drill that is so many times as strong. Without it the drills, their pull and the upgrades multiplied to 20x and the last 97% of the Moon went by in eleven seconds
export const LAYER = { slow: 13, fast: 6.5 };          // seconds for one
export const most = (R, strong = 1) => R * 100 / clamp(LAYER.slow / (1 + .11 * Math.max(0, strong - 1)), LAYER.fast, LAYER.slow);
// the hard shell at the bottom of a layer. left: metres to go. The rock holds the drill more the nearer it gets, and the tunnel draws in to a neck with it: kilometres wide, it had eaten all the rock round the city below before you got there
export const SHELL = { near: 2.5, neck: .45 };
export const inShell = (v, left) => Math.min(v, clamp(v * .35, 6, 25) + SHELL.near * Math.max(0, left));          // m/s
export const neck = left => .004 + SHELL.neck * Math.max(0, left) / 1000;          // km: as wide as the tunnel may be so many metres from a city
// the guns. How big a hole one makes on the way to the middle of a world, metres. w: how it compares with a rocket, since: seconds since the last one. A gun makes a gun's hole wherever you are, GUN times what it does in the grass at most. It used to go with the width of the tunnel, and one shot far down blew out kilometres of rock: you fell after it for minutes and could not get at anything to drill
export const GUN = 2.5;
export const WEIGHT = { 2: 1, 26: 1, 12: 2, 24: 2, 9: 1.2, 8: .5, 17: .4, 30: 3.4 };
export function bite(R, k, under, to, since) { const w = WEIGHT[k] || 1, small = Math.min(9, 3.4 * w); if (under < 25) return small; const v = paceAt(R, under, to); return Math.max(.9, Math.min(v * .9 * clamp(since, .1, 2.6) * Math.min(2.1, w), small * GUN, 8 + Math.max(0, to) * .35)); }
