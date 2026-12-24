// repair.js v1.0 - Bakersfield mends itself. The city is cut into blocks; a block is repaired two hours after the first hit it took, once nobody has shot at it for a few minutes. Used by the server and, when you play alone, by the game itself.
const D = Math.PI / 180, LAT = 35.3734, LON = -119.0188, HALF = .27, SIDE = 160;          // the middle of town, how far out it goes (degrees), a block in metres
export const HOURS = 2, WAIT = HOURS * 36e5, QUIET = 5 * 6e4, MOST = 3 * 36e5;
const MX = 6371008 * Math.cos(LAT * D) * D, MY = 6371008 * D, N0 = 200;
// which block a point (km, axes of the turning Earth) is in, or null outside Bakersfield
export function cellOf(e) { const lat = Math.atan2(e[1], Math.hypot(e[0], e[2])) / D, lon = Math.atan2(-e[2], e[0]) / D; if (Math.abs(lat - LAT) > HALF || Math.abs(lon - LON) > HALF * 1.25) return null; return (Math.floor((lon - LON) * MX / SIDE) + N0) * 1000 + Math.floor((lat - LAT) * MY / SIDE) + N0; }
export const middle = k => [LAT + (k % 1000 - N0 + .5) * SIDE / MY, LON + (Math.floor(k / 1000) - N0 + .5) * SIDE / MX];
export class Repair {
  constructor({ wait = WAIT, quiet = QUIET, most = MOST } = {}) { this.c = new Map(); this.wait = wait; this.quiet = quiet; this.most = most; }
  hurt(e, now) { const k = cellOf(e); if (k === null) return; const c = this.c.get(k); if (c) { c[0] = Math.min(c[0], now); c[1] = Math.max(c[1], now); } else this.c.set(k, [now, now]); }
  due(now) { const o = []; for (const [k, [a, b]] of this.c) if (now - a >= this.wait && now - b >= this.quiet || now - a >= this.most) { o.push(k); this.c.delete(k); } return o; }
  left(e, now) { const c = this.c.get(cellOf(e)); return c ? Math.max(this.wait - (now - c[0]), this.quiet - (now - c[1]), 0) : -1; }          // milliseconds until the block round a point is mended, -1: it is whole
}
// how many events are kept: holes in the ground cost much more than broken buildings
export const GROUND = 600, WALLS = 2600, SMALL = 1500;
export const small = e => e[5] === 8;
