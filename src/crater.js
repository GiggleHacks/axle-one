// crater.js v1.1 - hitting a world at speed: how hard counts as a crash, how big a crater it leaves, and when a ship is fast enough to leave a golden trail.
// No graphics and no page needed, so it can be tested. The hole itself is cut, kept and shared by dig.js: here is only its size and shape.
import { Carve, ROUND } from './carve.js';
export const CRASH = 250;                                    // m/s straight down. Flying by hand stays under 100 unless you dive with the boost held
export const DEPTH = .35;                                    // how deep the crater is, in crater radii
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const isCrash = vn => vn > CRASH;
export const sizeOf = vn => clamp(28 + (vn - CRASH) * .09, 28, 120);          // crater radius in metres
export const RAM = 50;                                       // m/s into a building and it blows apart. The wheels do 34 without the boost, a ship in flight far more
export const isRam = speed => speed >= RAM;
export const ramSize = speed => clamp(8 + (speed - RAM) * .02, 8, 14);          // the hole it punches, metres. 14 is as much as the server believes of an ordinary hole
// The ball that cuts it (a hole in dig.js is a bumpy ball). It is wide and mostly up in the air, so only a shallow dish comes out of the ground.
// R: crater radius on the ground, metres. u: unit vector up from where the ship hit. n: which shape, below 100000.
// r: the ball's radius and lift: how far above that spot its middle is, both km. seed: what goes out with the hole
export function dish(R, u, n) {
  const r = R * (1 + DEPTH * DEPTH) / (2 * DEPTH) / 1000, seed = ROUND + n;
  return { r, seed, lift: r * Carve.prototype.bump.call({ seed }, -u.x, -u.y, -u.z) - R * DEPTH / 1000 };
}
// boost held and the nose well below the horizon: the autopilot's care for soft ground is off. nose: how much of "forward" is "up", -1 is straight down
export const diving = ({ boost, k, nose, stand }) => !stand && boost > .5 && k > .4 && nose < -.5;
// 0 to 1: how brightly a ship going speed km/s, alt km over a world of radius R km, trails fire. A speed no engine here reaches is a jump, not flight
export const trailK = (speed, alt, R) => speed > Math.max(3000, R) ? 0 : sm(speed, .35, .85) * sm(R * 2 - alt, 0, R * .5);
