// sight.js v1 - does anything solid stand between two points? Marched, then narrowed down. Shots of every kind use it, so none goes through a building
// p, q in km, anything with distanceTo and lerpVectors. end: metres to look along. step: the first stride in metres, which grows to max (keep max under the thinnest building)
export function cast(p, q, solid, end = p.distanceTo(q) * 1000, step = 2.5, max = 2.5, c = p.clone()) {
  const L = p.distanceTo(q) * 1000; let a = 0, s = Math.min(step, max);
  while (a < end) { const b = Math.min(end, a + s); if (solid(c.lerpVectors(p, q, b / L))) { let lo = a, hi = b; for (let i = 0; i < 7; i++) { const m = (lo + hi) / 2; if (solid(c.lerpVectors(p, q, m / L))) hi = m; else lo = m; } return lo / L; } a = b; s = Math.min(max, s * 1.14); }
  return -1;                                                  // the way is free
}
