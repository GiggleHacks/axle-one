// crater.js v1.3 - hitting a world at speed: how hard counts as a crash, how big a crater it leaves, and when a ship is fast enough to leave a golden trail.
// No graphics and no page needed, so it can be tested. The hole itself is cut, kept and shared by dig.js: here is only its size and shape.
import { Carve, ROUND } from './carve.js';
export const CRASH = 400;                                    // m/s into something. Flying by hand stays under 130 unless you hold the boost
export const SOFT = 7.5, BUST = 180, DIRECT = .7;             // m/s: gentler than this is a landing, from here the wheels come off. DIRECT: how much of the speed has to go straight in; anything more glancing skids and bounces
export const DEPTH = .35, MEGA = 700;                        // how deep the crater is, in crater radii. MEGA: m/s, from here on it is a nuke: a hole a kilometre wide, and nobody near it lives
export const isMega = vn => vn >= MEGA, depthOf = R => R > 200 ? .5 : DEPTH;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const share = (vn, sp) => sp > 0 ? vn / sp : 0;
export const isCrash = vn => vn > CRASH;
// how a meeting with the ground or a wall ends. vn: speed into it, vt: speed along it, m/s
export const verdict = (vn, vt = 0) => { const d = share(vn, Math.hypot(vn, vt)); return vn > CRASH && d >= DIRECT ? 'crash' : vn > BUST && d >= DIRECT ? 'bust' : vn > SOFT ? 'bounce' : 'land'; };
export const RAM = 50, RAMBUST = 300, RAMCRASH = 500, ROW = 12;          // m/s into a building: it blows apart, it takes the wheels off as well, it is the end of the ship. ROW: how many weak rams in a row the wheels do not survive
export const wallVerdict = (vn, sp) => { const d = share(vn, sp); return vn > RAMCRASH && d >= DIRECT ? 'crash' : vn > RAMBUST && d >= DIRECT ? 'bust' : 'knock'; };          // walls that never give way, like those of the hand made places
export const isRam = speed => speed >= RAM;
export const ramEnds = (speed, nth = 1, direct = 1) => speed > RAMCRASH && direct >= DIRECT ? 'crash' : (speed > RAMBUST && direct >= DIRECT) || (isRam(speed) && nth >= ROW) ? 'bust' : 'through';
export const ramSize = speed => clamp(8 + (speed - RAM) * .02, 8, 14);          // the hole it punches, metres. 14 is as much as the server believes of an ordinary hole
export const sizeOf = vn => isMega(vn) ? clamp(480 + (vn - MEGA) * .3, 480, 900) : clamp(28 + (vn - CRASH) * .13, 28, 67);          // crater radius in metres
export const killOf = vn => sizeOf(vn) * (isMega(vn) ? 2.4 : 2);          // whoever is this near to a crash dies in it, metres
export const watchOf = vn => isMega(vn) ? 15 : 10;          // seconds you watch your own crater before the new ship
export const ballOf = R => R * (1 + depthOf(R) ** 2) / (2 * depthOf(R));          // radius of the ball that cuts it, metres
// The ball that cuts it (a hole in dig.js is a bumpy ball). It is wide and mostly up in the air, so only a shallow dish comes out of the ground.
// R: crater radius on the ground, metres. u: unit vector up from where the ship hit. n: which shape, below 100000.
// r: the ball's radius and lift: how far above that spot its middle is, both km. seed: what goes out with the hole
export function dish(R, u, n) {
  const r = ballOf(R) / 1000, seed = ROUND + n;
  return { r, seed, lift: r * Carve.prototype.bump.call({ seed }, -u.x, -u.y, -u.z) - R * depthOf(R) / 1000 };
}
// boost held and the nose well below the horizon: the autopilot's care for soft ground is off. nose: how much of "forward" is "up", -1 is straight down
export const diving = ({ boost, k, nose, stand }) => !stand && boost > .5 && k > .4 && nose < -.5;
// 0 to 1: how brightly a ship going speed km/s, alt km over a world of radius R km, trails fire. A speed no engine here reaches is a jump, not flight
export const trailK = (speed, alt, R) => speed > Math.max(3000, R) ? 0 : sm(speed, .35, .85) * sm(R * 2 - alt, 0, R * .5);
