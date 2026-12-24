// dark.js v1.0 - how dark it is where you are. No page needed, so it can be tested
const sm = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// sun: up . towards the sun. lit: how much of the sun is not behind another world. under: metres below the ground. alt: km up. Returns 0 (day) to 1 (pitch black)
export const darkness = ({ sun, lit, under, alt }) => under > 3 ? 1 : (1 - sm(alt, 8, 40)) * Math.max(1 - sm(sun, -.12, .12), 1 - sm(lit, .05, .6));
export const torchDark = ({ sun, lit, under }) => sun < .12 || lit < .35 || under > 3;          // when the flashlight comes on by itself
