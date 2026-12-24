// front.js v1.0 - the battle for downtown Bakersfield, the rules: five flags, two teams, first to WIN points. Used by the game when nobody else is there, and by the multiplayer server.
const D = Math.PI / 180, LAT = 35.3766968, LON = -119.0205636, R0 = 6371.1235, my = 2 * Math.PI * 6371000 / 360, at = (X, Y) => [LAT + (Y + 334) * .0254 / my, LON + (X + 6360) * .0254 / (my * Math.cos(LAT * D))];          // places on the hand made map, 39.37 units to the metre
export const TEAMS = [{ name: '', c: '#cfe1ee' }, { name: 'OILERS', c: '#ff9a3c' }, { name: 'DUSTERS', c: '#57b6ff' }];
export const FLAGS = [['A', 'Fox Theater', -9010, 2320], ['B', 'Padre Hotel', -9040, -6020], ['C', "Dagny's Corner", -5200, 2200], ['D', 'The Nile', -11020, -2600], ['E', 'City Garage', -4870, -4160]].map(([k, name, x, y]) => ({ k, name, at: at(x, y) }));
export const SPAWNS = [[-12020, 2220], [-9060, -360], [-6820, 2160], [-3020, 2280], [-7020, -2600], [-3020, -2740], [-12020, -6080], [-2620, -6120], [-7020, 5580], [-11520, 5340]].map(([x, y]) => at(x, y));
export const NEAR = 14, WIN = 250, TAKE = 7, AREA = 2.4;       // metres around a flag that count, points for a win, seconds to take one alone, km around downtown that are the battle
export const vec = (la, lo, r = R0) => [r * Math.cos(la * D) * Math.cos(lo * D), r * Math.sin(la * D), -r * Math.cos(la * D) * Math.sin(lo * D)];
const F3 = FLAGS.map(f => vec(...f.at)), MID = vec(LAT, LON), dist = (a, b) => { const k = Math.hypot(...a) / R0 || 1; return Math.hypot(a[0] / k - b[0], a[1] / k - b[1], a[2] / k - b[2]) * 1000; };          // along the ground, so a roof above the flag counts as well
export const flagAt = p => F3.findIndex(f => dist(p, f) < NEAR), inCity = p => Math.abs(Math.hypot(...p) - R0) < 1.2 && dist(p, MID) < AREA * 1000, toFlag = (p, i) => dist(p, F3[i]);
export class Front {
  constructor() { this.s = [0, 0, 0]; this.ghost = { i: -1, t: 25 }; this.t = 0; this.f = FLAGS.map(() => ({ o: 0, p: 0, a: 0, b: 0 })); }
  // men: [{ id, team, i: the flag he stands at or -1 }]. p goes from -1 (team 2 holds it) to 1 (team 1). Gives back what happened
  step(dt, men) {
    const ev = [], T = [0, 0, 0]; for (const m of men) T[m.team]++; if (!men.length) return ev; const only = T[1] && T[2] ? 0 : T[1] ? 1 : 2, foe = 3 - only, G = this.ghost;
    // with one team alone the other one still tries: somebody unseen goes for one flag at a time that nobody guards
    if (only) { if (G.i >= 0 && (men.some(m => m.i === G.i) || this.f[G.i].o === foe)) { G.i = -1; G.t = 14 + Math.random() * 16; } else if (G.i < 0 && (G.t -= dt) < 0) { const L = this.f.map((f, i) => i).filter(i => this.f[i].o !== foe && !men.some(m => m.i === i)); if (L.length) { G.i = L[Math.floor(Math.random() * L.length)]; ev.push({ t: 'threat', i: G.i, team: foe }); } G.t = 20; } } else G.i = -1;
    this.f.forEach((f, i) => {
      const a = men.filter(m => m.i === i && m.team === 1).length, b = men.filter(m => m.i === i && m.team === 2).length; f.a = a; f.b = b; let v = 0; if (a && !b) v = (1 + .4 * (a - 1)) / TAKE; else if (b && !a) v = -(1 + .4 * (b - 1)) / TAKE; else if (!a && !b) { if (G.i === i) v = (foe === 1 ? 1 : -1) / 22; else if (f.o ? Math.abs(f.p) < 1 : f.p) v = f.o ? (f.o === 1 ? 1 : -1) / 12 : -Math.sign(f.p) / 12; } const was = f.p; f.p = Math.max(-1, Math.min(1, f.p + v * dt)); if (!a && !b && !f.o && G.i !== i && was * f.p < 0) f.p = 0;
      if (f.o && (f.o === 1 ? f.p <= 0 : f.p >= 0)) { ev.push({ t: 'lost', i, team: f.o }); f.o = 0; } const o = f.p >= 1 ? 1 : f.p <= -1 ? 2 : 0; if (o && f.o !== o) { f.o = o; ev.push({ t: 'take', i, team: o, by: men.filter(m => m.i === i && m.team === o).map(m => m.id) }); }
    });
    this.t += dt; while (this.t > 3) { this.t -= 3; for (const f of this.f) if (f.o) this.s[f.o]++; } const w = this.s[1] >= WIN ? 1 : this.s[2] >= WIN ? 2 : 0; if (w) { ev.push({ t: 'win', team: w, s: this.s.slice(1) }); this.s = [0, 0, 0]; this.f.forEach(f => { f.o = f.p = 0; }); G.i = -1; G.t = 30; }
    return ev;
  }
  pack() { return { f: this.f.map(f => [f.o, +f.p.toFixed(2), f.a, f.b]), s: this.s.slice(1), g: this.ghost.i }; }
}
