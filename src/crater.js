// crater.js v1.0 - hitting a world at speed: how hard counts as a crash, the hole it leaves, and when a ship is fast enough to leave a golden trail.
// No graphics and no page needed, so it can be tested. Crater positions are unit directions in the axes of the turning planet, sizes are metres, heights asked for are km.
export const CRASH = 250;                                    // m/s straight down. Flying by hand stays under 100 unless you dive with the boost held
export const EDGE = 2.2;                                     // how far the thrown-out soil reaches, in crater radii
export const MAX = 16;                                       // craters a world remembers. The oldest fills in first
const DEPTH = .3, RIM = .09, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const isCrash = vn => vn > CRASH;
export const sizeOf = vn => clamp(28 + (vn - CRASH) * .09, 28, 120);          // crater radius in metres
// height of the ground at x crater radii from the middle, in radii: a bowl, a rim, and a blanket of soil that thins to nothing. Steep, but you can still walk out
export const profile = x => x < 1 ? -DEPTH + (DEPTH + RIM) * x * x : x < EDGE ? RIM * (1 - (x - 1) / (EDGE - 1)) ** 2 : 0;
export class Field {
  constructor() { this.map = new Map(); this.n = 0; }
  of(key) { return this.map.get(key) || []; }
  // at: any point above the spot. R: radius in metres. k: depth scale, below 1 in towns, where buildings stand on the ground
  add(key, at, R, k = 1, seed = 1) {
    const l = Math.hypot(at.x, at.y, at.z) || 1, x = at.x / l, y = at.y / l, z = at.z / l, L = this.map.get(key) || [];
    const had = L.find(o => o.seed === seed && Math.hypot(o.x - x, o.y - y, o.z - z) < 1e-6); if (had) return { c: had, dropped: [] };          // told again, after a reconnect
    const c = { id: ++this.n, key, x, y, z, R, k, seed }; L.push(c); this.map.set(key, L); return { c, dropped: L.splice(0, Math.max(0, L.length - MAX)) };
  }
  // how much higher (or lower) the ground is here than it was, km
  dent(key, p) {
    const L = this.map.get(key); if (!L) return 0; const l = Math.hypot(p.x, p.y, p.z) || 1; let h = 0;
    for (let i = 0; i < L.length; i++) { const c = L[i], x = p.x / l - c.x, y = p.y / l - c.y, z = p.z / l - c.z, d = Math.sqrt(x * x + y * y + z * z) * l * 1000; if (d < c.R * EDGE) h += profile(d / c.R) * c.R * c.k / 1000; } return h;
  }
}
export const field = new Field();                             // the holes there are, all worlds. planet.js reads it for the ground you touch
// boost held and the nose well below the horizon: the autopilot's care for soft ground is off. nose: how much of "forward" is "up", -1 is straight down
export const diving = ({ boost, k, nose, stand }) => !stand && boost > .5 && k > .4 && nose < -.5;
// 0 to 1: how brightly a ship going speed km/s, alt km over a world of radius R km, trails fire. A speed no engine here reaches is a jump, not flight
export const trailK = (speed, alt, R) => speed > Math.max(3000, R) ? 0 : sm(speed, .35, .85) * sm(R * 2 - alt, 0, R * .5);
