// nukelaw.js v1.0 - the steered nuke in numbers only, for the game (nuke.js), the server and the tests: how fast it goes, and how big the bang is for that speed
export const START = 22, CRUISE = 48, PUSH = .78, KILLER = 12000, FUEL = 50, WARM = .35;          // m/s as it leaves and without Shift, how much faster every second with Shift held (e-fold), from where on a whole world goes, seconds it flies, seconds before it can go off
export const clampR = r => Math.max(28, Math.min(900, r));
export const sizeOf = v => clampR(28 * (Math.max(CRUISE, v) / CRUISE) ** .62);          // metres across the crater's radius: 28 at a stroll, 900 near the speed that ends worlds
export const killOf = r => r * 2.3, hurtOf = r => r * 3.6;          // metres: dead for certain, and where it stops hurting
export const pain = (d, r) => d < killOf(r) ? 1e4 : d < hurtOf(r) ? 90 * (1 - (d - killOf(r)) / (hurtOf(r) - killOf(r))) : 0;
// the speed after dt seconds. top: the most it may do here, m/s, so that it cannot fly past a world between two frames
export const faster = (v, push, dt, top) => Math.min(Math.max(top, CRUISE), push ? v * Math.exp(PUSH * dt) + 30 * dt : v > CRUISE ? CRUISE + (v - CRUISE) * Math.exp(-.55 * dt) : v + (CRUISE - v) * (1 - Math.exp(-1.6 * dt)));
export const turn = v => 1 / (1 + .32 * Math.log10(Math.max(1, v / CRUISE)));          // the faster, the heavier it steers
