// heat.js v1.0 - how badly the police want you: 0 to 5 stars. No graphics and no page, so it can be tested. What you do adds heat, staying out of sight takes the stars away one by one.
export const NEED = [0, 1, 3.4, 7.5, 13.5, 22];               // heat for each star
// what a thing you do adds, and how many stars that alone can bring
export const CRIME = { shot: [.16, 1], hit: [.45, 2], kill: [1.25, 4], hijack: [1.05, 2], car: [.4, 1], wreck: [.12, 1], boom: [1.3, 4], prop: [.09, 1], tank: [1.6, 3], ram: [.8, 3], hurtcop: [.7, 3], killcop: [2.3, 5], copcar: [2.6, 5], fall: [6, 5], heli: [5.5, 5], jet: [3, 5] };
export const CALL = 14;                                     // seconds they need to get to a new call: until then, being out of sight does not count
export const HIDE = 7, LOSE = [0, 9, 11, 13, 15, 17], TOP = 27;   // seconds out of sight before they give up looking, seconds for each star after that
export const fresh = () => ({ heat: 0, stars: 0, hide: 0, cool: 0, max: 0, call: 0 });
export const starsOf = h => { let s = 0; while (s < 5 && h >= NEED[s + 1]) s++; return s; };
export function crime(w, kind, k = 1) {
  const c = CRIME[kind]; if (!c) return w; const top = c[1] >= 5 ? TOP : NEED[c[1] + 1] - .01; if (w.heat < top) w.heat = Math.min(top, w.heat + c[0] * k); const s = starsOf(w.heat); if (s > w.stars) { w.stars = s; w.cool = 0; w.call = CALL; } if (w.stars) { w.hide = Math.min(w.hide, 1); w.cool = 0; } w.max = Math.max(w.max, w.stars); return w;
}
// seen: somebody of theirs sees you. out: you have left the air, they turn back
export function step(w, dt, seen, out) {
  if (!w.stars) { w.heat = Math.max(0, w.heat - dt * .035); return w; } if (out) { w.cool += dt; if (w.cool > .8) drop(w); return w; } if (seen) { w.hide = w.cool = w.call = 0; return w; } if (w.call > 0) { w.call -= dt; return w; } w.hide += dt; if (w.hide < HIDE) return w; w.cool += dt; if (w.cool >= LOSE[w.stars]) drop(w); return w;
}
function drop(w) { w.stars--; w.cool = 0; w.heat = w.stars ? Math.min(w.heat, NEED[w.stars] + .4) : 0; if (!w.stars) w.hide = w.max = 0; }
export const cooling = w => w.stars > 0 && (w.hide >= HIDE || w.cool > 0);
// who comes for how many stars: cars, vans with men in black, helicopters, jets, how many on foot at most
export const FORCE = [[0, 0, 0, 0, 0], [1, 0, 0, 0, 2], [3, 0, 0, 0, 5], [3, 1, 0, 0, 8], [3, 2, 1, 0, 10], [4, 2, 2, 2, 12]];
