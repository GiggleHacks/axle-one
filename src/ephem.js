// ephem.js v1.0 - where everything really is, right now.
// Planets, Moon, Galilean moons and spin axes: astronomy-engine. Other moons + probes: JPL Horizons (ephem.json).
// Internal axes: x = J2000 equinox, y = J2000 north, z = -(J2000 y). Kilometres, double precision.
import * as A from 'astronomy-engine';
import { Vector3, Quaternion, Matrix4 } from 'three';
import { BODIES, STARS, EXO, CRAFT, AU, LY } from './data.js';

const D = Math.PI / 180;
export const P = (x, y, z, o = new Vector3()) => o.set(x, z, -y);     // J2000 equatorial -> game axes
const APL = { sun: 'Sun', mercury: 'Mercury', venus: 'Venus', earth: 'Earth', mars: 'Mars', jupiter: 'Jupiter', saturn: 'Saturn', uranus: 'Uranus', neptune: 'Neptune', pluto: 'Pluto', moon: 'Moon' };
const POLE = { ceres: [291.42, 66.76, 170.65, 952.1532], vesta: [309.03, 42.23, 285.39, 1617.3329428] };
const AXES = { phobos: [13.0 / 11.1, 11.4 / 11.1, 9.1 / 11.1], deimos: [8.0 / 6.2, 6.0 / 6.2, 5.1 / 6.2], vesta: [286.3 / 262.7, 278.6 / 262.7, 223.2 / 262.7] };

export const bodies = {};            // key -> runtime body
export const list = [];
export let ephem = null;
export let jdNow = 0;

export function addBody(key, d, extra = {}) {
  const f = 1 - (d.flat || 0);
  const b = { key, name: d.name, d, R: d.R, gm: d.gm || 0, g: d.g || 0, axes: AXES[key] || [1, 1, f], loc: new Vector3(), gal: null, q: new Quaternion(), qInv: new Quaternion(), parent: null, root: null, ...extra };
  bodies[key] = b; list.push(b); return b;
}
export function radec(raH, dec, distKm, o = new Vector3()) {
  const a = raH * 15 * D, e = dec * D;
  return P(Math.cos(e) * Math.cos(a) * distKm, Math.cos(e) * Math.sin(a) * distKm, Math.sin(e) * distKm, o);
}

export function init(ephemJson) {
  ephem = ephemJson;
  const sun = addBody('sun', BODIES.sun, { type: 'star', T: 5772 }); sun.gal = new Vector3(); sun.root = sun;
  for (const k in BODIES) if (k !== 'sun') {
    const d = BODIES[k], p = bodies[d.parent];
    addBody(k, d, { type: d.kind.startsWith('Moon of') ? 'moon' : 'planet', parent: p, root: sun });
  }
  for (const k in STARS) {
    const s = STARS[k];
    addStar(k, { ...s, R: s.Rkm || s.R * 695700 }, radec(s.ra, s.dec, s.d * LY));
  }
  for (const k in EXO) {
    const e = EXO[k], st = bodies[e.star];
    const b = addBody(k, { ...e, kind: 'Exoplanet (artist\'s impression)', R: e.R * 6371, gm: e.g * 1e-3 * (e.R * 6371) ** 2, year: e.P, temp: 'unknown', ground: 'Nobody has ever seen this surface. This is an educated guess.' }, { type: 'planet', parent: st, root: st, exo: e });
    b.phase = (k.charCodeAt(2) * 1.7) % 6.28;
  }
  for (const k in CRAFT) if (ephem.craft[k]) {
    const par = bodies[ephem.craft[k].parent];
    addBody(k, { ...CRAFT[k], R: .006, gm: 0 }, { type: 'craft', parent: par, root: sun, eph: ephem.craft[k].s });
  }
}
export function addStar(key, d, gal) {
  const g = d.g || (d.R ? 274 * (d.mass || 1) * (695700 / d.R) ** 2 : 274);
  const b = addBody(key, { ...d, g, gm: g * 1e-3 * d.R * d.R }, { type: d.bh ? 'bh' : 'star', T: d.T });
  b.gal = gal; b.root = b; return b;
}

// b - a in km, safe for bodies in the same system even 40 light years from the Sun
export function diff(b, a, o = new Vector3()) {
  o.copy(b.loc).sub(a.loc);
  if (b.root !== a.root) { o.x += b.root.gal.x - a.root.gal.x; o.y += b.root.gal.y - a.root.gal.y; o.z += b.root.gal.z - a.root.gal.z; }
  return o;
}
const M = new Matrix4(), v1 = new Vector3(), v2 = new Vector3(), v3 = new Vector3();
function setSpin(b, ra, dec, w) {                        // IAU convention, degrees
  const a = (ra + 90) * D, i = (90 - dec) * D, W = w * D;
  const ca = Math.cos(a), sa = Math.sin(a), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(W), sw = Math.sin(W);
  P(ca * cw - sa * sw * ci, sa * cw + ca * sw * ci, sw * si, v1);           // prime meridian
  P(sa * si, -ca * si, ci, v2);                                          // north pole
  v3.crossVectors(v1, v2);
  M.makeBasis(v1, v2, v3); b.q.setFromRotationMatrix(M); b.qInv.copy(b.q).conjugate();
}
function lockTo(b, toParent, north) {                    // tidally locked: longitude 0 faces the parent
  v1.copy(toParent).normalize(); v2.copy(north).addScaledVector(v1, -north.dot(v1)).normalize(); v3.crossVectors(v1, v2);
  M.makeBasis(v1, v2, v3); b.q.setFromRotationMatrix(M); b.qInv.copy(b.q).conjugate();
}
export function kepler(e, jd, o, normal) {               // elements in degrees / km, equatorial J2000
  const m = ((e.ma + e.n * (jd - e.jd)) % 360) * D; let E = m;
  for (let k = 0; k < 8; k++) E -= (E - e.e * Math.sin(E) - m) / (1 - e.e * Math.cos(E));
  const x = e.a * (Math.cos(E) - e.e), y = e.a * Math.sqrt(1 - e.e * e.e) * Math.sin(E);
  const co = Math.cos(e.om * D), so = Math.sin(e.om * D), cw = Math.cos(e.w * D), sw = Math.sin(e.w * D), ci = Math.cos(e.i * D), si = Math.sin(e.i * D);
  P((co * cw - so * sw * ci) * x + (-co * sw - so * cw * ci) * y, (so * cw + co * sw * ci) * x + (-so * sw + co * cw * ci) * y, sw * si * x + cw * si * y, o);
  if (normal) P(so * si, -co * si, ci, normal);
  return o;
}
function hermite(s, jd, o) {
  const n = s.length, L = s[n - 1][0] - s[0][0]; if (s[1][0] - s[0][0] < .02 && (jd < s[0][0] || jd >= s[n - 1][0])) jd = s[0][0] + ((jd - s[0][0]) % L + L) % L;   // low orbiters: past the data, repeat known orbits
  let i = Math.floor((jd - s[0][0]) / (s[1][0] - s[0][0]));
  if (i < 0 || i >= n - 1) {                             // outside the table: coast in a straight line
    const r = i < 0 ? s[0] : s[n - 1]; const dt = Math.max(-4e8, Math.min(4e8, (jd - r[0]) * 86400));
    return P(r[1] + r[4] * dt, r[2] + r[5] * dt, r[3] + r[6] * dt, o);
  }
  const a = s[i], b = s[i + 1], h = (b[0] - a[0]) * 86400, t = (jd - a[0]) * 86400 / h, t2 = t * t, t3 = t2 * t;
  const f = k => (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * a[k + 3] + (-2 * t3 + 3 * t2) * b[k] + (t3 - t2) * h * b[k + 3];
  return P(f(1), f(2), f(3), o);
}
const GAL = ['io', 'europa', 'ganymede', 'callisto'], nrm = new Vector3(), tmp = new Vector3();
let lastT = null;
export function update(ms) {
  if (ms === lastT) return; lastT = ms;
  const t = A.MakeTime(new Date(ms)); const jd = jdNow = 2451545 + t.tt;
  for (const k in APL) {
    const b = bodies[k];
    if (k === 'moon') { const v = A.GeoMoon(t); P(v.x * AU, v.y * AU, v.z * AU, b.loc).add(b.parent.loc); }
    else if (k !== 'sun') { const v = A.HelioVector(APL[k], t); P(v.x * AU, v.y * AU, v.z * AU, b.loc); }
    const ax = A.RotationAxis(APL[k], t); setSpin(b, ax.ra * 15, ax.dec, ax.spin);
  }
  const jm = A.JupiterMoons(t), J = bodies.jupiter;
  for (const k of GAL) { const m = jm[k], b = bodies[k]; P(m.x * AU, m.y * AU, m.z * AU, tmp); P(m.vx, m.vy, m.vz, nrm).crossVectors(tmp, nrm.clone()).normalize(); b.loc.copy(J.loc).add(tmp); lockTo(b, tmp.negate(), nrm); }
  for (const k in ephem.moons) { const b = bodies[k], e = ephem.moons[k]; if (!b) continue; kepler(e, jd, tmp, nrm); b.loc.copy(b.parent.loc).add(tmp); lockTo(b, tmp.negate(), nrm); }
  for (const k in ephem.small) { const b = bodies[k]; kepler(ephem.small[k], jd, b.loc); const p = POLE[k]; setSpin(b, p[0], p[1], p[2] + p[3] * (jd - 2451545)); }
  for (const b of list) {
    if (b.exo) { const w = b.phase + (jd - 2451545) / b.exo.P * 2 * Math.PI, a = b.exo.a * AU; tmp.set(Math.cos(w) * a, Math.sin(w) * a * .02, -Math.sin(w) * a); b.loc.copy(tmp); lockTo(b, tmp.negate(), nrm.set(0, 1, 0)); }
    else if (b.eph) { hermite(b.eph, jd, b.loc).add(b.parent.loc); }
    else if (b.d.orbit) { const o = b.d.orbit, w = o.ph + (jd - 2451545) / o.P * 2 * Math.PI, a = o.a * AU; tmp.set(Math.cos(w) * a, 0, -Math.sin(w) * a); b.loc.copy(tmp); lockTo(b, tmp.negate().applyAxisAngle(nrm.set(0, 1, 0), o.face || 0), nrm); }
  }
}
// Local solar + lat/lon helpers (body-fixed unit vector, game axes)
export const dirOf = (lat, lon, o = new Vector3()) => o.set(Math.cos(lat * D) * Math.cos(lon * D), Math.sin(lat * D), -Math.cos(lat * D) * Math.sin(lon * D));
export const latOf = d => Math.asin(Math.max(-1, Math.min(1, d.y / d.length()))) / D;
export const lonOf = d => Math.atan2(-d.z, d.x) / D;
export function baseRadius(b, d) { const [a, m, c] = b.axes; return b.R / Math.sqrt((d.x / a) ** 2 + (d.z / m) ** 2 + (d.y / c) ** 2); }   // d unit
export const temeToJ2000 = ms => { const r = A.Rotation_EQD_EQJ(A.MakeTime(new Date(ms))).rot; // rot[i][j]: source i -> target j
  const X = P(r[0][0], r[0][1], r[0][2]), Y = P(r[1][0], r[1][1], r[1][2]), Z = P(r[2][0], r[2][1], r[2][2]);
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(X, Z, Y.negate())); };
export { A as Astro };
