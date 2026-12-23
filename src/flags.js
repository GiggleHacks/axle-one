// flags.js v1.0 - where people landed on the Moon and what they left there. Numbers only: the ground (planet.js), the holes (dig.js) and the models (apollo.js) all use them.
// n, date, crew, lander, flag: metres east and north of the lander, rover, one true thing
export const FLAGS = [
  { n: 11, when: 'July 1969', who: 'Neil Armstrong and Buzz Aldrin', la: .67416, lo: 23.47314, flag: [-7, 5], down: 1, say: 'The first flag on the Moon. It fell over in the blast when they took off, and it still lies here.' },
  { n: 12, when: 'November 1969', who: 'Pete Conrad and Alan Bean', la: -3.0128, lo: -23.4219, flag: [-8, 7], droop: 1, say: 'The hinge of the crossbar broke, so this flag never stood out straight.' },
  { n: 14, when: 'February 1971', who: 'Alan Shepard and Edgar Mitchell', la: -3.64589, lo: -17.47194, flag: [-9, 4], say: 'Alan Shepard hit two golf balls near here.' },
  { n: 15, when: 'July 1971', who: 'David Scott and James Irwin', la: 26.13239, lo: 3.6333, flag: [-10, 8], car: [26.13174, 3.63803], say: 'The first people to drive a car on another world.' },
  { n: 16, when: 'April 1972', who: 'John Young and Charles Duke', la: -8.9734, lo: 15.5011, flag: [-9, -6], car: [-8.9729, 15.5037], say: 'John Young jumped off the ground and saluted this flag in the air.' },
  { n: 17, when: 'December 1972', who: 'Eugene Cernan and Harrison Schmitt', la: 20.1911, lo: 30.7723, flag: [-8, 9], car: [20.1896, 30.7769], say: 'The last people on the Moon, so far.' },
];
const D = Math.PI / 180, GR = 1737.4;
export const spot = f => f.c ||= [Math.cos(f.la * D) * Math.cos(f.lo * D), Math.sin(f.la * D), -Math.cos(f.la * D) * Math.sin(f.lo * D)];          // a unit vector in the Moon's own axes
// the landing place at p ({x, y, z}, any length) and how far off it is in metres, when nearer than max. o: [place, metres] or null
export function nearest(p, max) { const l = Math.hypot(p.x, p.y, p.z); for (const f of FLAGS) { const c = spot(f), dx = p.x / l - c[0], dy = p.y / l - c[1], dz = p.z / l - c[2], d = Math.hypot(dx, dy, dz) * GR * 1000; if (d < max) return [f, d]; } return null; }
export const kept = (p, pad = 0) => nearest(p, 60 + pad)?.[0] || null;          // nobody digs here. pad: metres more
