// net.js v1.0 - turns other people's late and uneven position reports into smooth movement. Knows nothing about the game, so test/net.test.mjs can run it on a pretend network
// A report is the state array of mp.js: [0] the sender's clock in ms, 4-6 ship km, 7-10 ship attitude, 15-17 person km, 18-21 person attitude, 27 height
const KEEP = 48, MIN = 55, MAX = 1700, REACH = 160;          // reports remembered to judge the line, least and most ms we play behind, how far past the last report we dare to guess
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V3 = [[4, 'p', 'ep'], [15, 'm', 'em']], Q4 = [[7, 'q', 'eq'], [18, 'mq', 'emq']];
const pch = (d0, h0, d1, h1) => { if (d0 * d1 <= 0) return 0; const a = 2 * h1 + h0, b = h1 + 2 * h0; return (a + b) / (a / d0 + b / d1); };   // a slope through a point that never overshoots
export function slerp(o, a, i, b, j, k) {                    // o = from a[i..] to b[j..], the short way round
  let d = a[i] * b[j] + a[i + 1] * b[j + 1] + a[i + 2] * b[j + 2] + a[i + 3] * b[j + 3], s = 1; if (d < 0) { d = -d; s = -1; } let u = 1 - k, v = k; if (d < .9995) { const t = Math.acos(d), n = Math.sin(t); u = Math.sin(u * t) / n; v = Math.sin(v * t) / n; } v *= s;
  const x = a[i] * u + b[j] * v, y = a[i + 1] * u + b[j + 1] * v, z = a[i + 2] * u + b[j + 2] * v, w = a[i + 3] * u + b[j + 3] * v, l = Math.hypot(x, y, z, w) || 1; o[0] = x / l; o[1] = y / l; o[2] = z / l; o[3] = w / l; return o;
}
const mul = (o, a, b, c = 1) => { const x = a[0] * c, y = a[1] * c, z = a[2] * c, w = a[3], X = b[0], Y = b[1], Z = b[2], W = b[3]; o[0] = w * X + x * W + y * Z - z * Y; o[1] = w * Y - x * Z + y * W + z * X; o[2] = w * Z + x * Y - y * X + z * W; o[3] = w * W - x * X - y * Y - z * Z; return o; };      // a times b, c -1 turns a around
const ID = [0, 0, 0, 1], far = (a, b, i) => Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]);
export class Track {
  constructor() { this.B = []; this.need = []; this.off = this.rt = null; this.delay = 110; this.seen = 0; this.s = null; this.h = 0; for (const k of ['p', 'm', 'ep', 'em']) this[k] = [0, 0, 0]; for (const k of ['q', 'mq', 'eq', 'emq']) this[k] = [0, 0, 0, 1]; this.w = []; }
  // a report came in at now. same(a, s) rewrites an old report in the frame of the new one
  push(s, now, same) {
    const B = this.B, n = B.length, l = B[n - 1]; if (l && s[0] <= l[0]) return false; this.seen = now; this.need.push([now - s[0], l ? Math.min(MAX, s[0] - l[0]) : 50]); if (this.need.length > KEEP) this.need.shift(); this.tune();
    let cut = !l; if (l && (l[1] !== s[1] || l[2] !== s[2])) { for (let i = 0; i < n; i++) B[i] = same(B[i], s); cut = true; } if (l && this.jump(n - 2, n - 1, s)) s.jump = 1;
    if (cut || this.rt === null) { B.push(s); this.calm(); return true; }
    this.read(this.rt); const o = this.w; for (let i = 0; i < 3; i++) { o[i] = this.p[i]; o[i + 3] = this.m[i]; } const q = this.q.slice(), mq = this.mq.slice(); B.push(s); this.read(this.rt);         // what we showed a moment ago must not move because of the news: keep the difference and let it fade
    for (let i = 0; i < 3; i++) { this.ep[i] += o[i] - this.p[i]; this.em[i] += o[i + 3] - this.m[i]; } for (const [a, k, e] of [[q, 'q', 'eq'], [mq, 'mq', 'emq']]) { const t = [0, 0, 0, 1]; mul(t, this[k], a, -1); mul(t, t, this[e].slice()); this[e] = t; } return true;
  }
  calm() { this.ep.fill(0); this.em.fill(0); this.eq = ID.slice(); this.emq = ID.slice(); }
  // how far behind to play: far enough that the next report is nearly always here in time. One or two very late ones are not worth making everybody late
  tune() { const N = this.need; let o = Infinity; for (const x of N) if (x[0] < o) o = x[0]; this.off = o; const L = N.map(x => x[0] - o + x[1]), last = L.slice(-4).sort((a, b) => b - a), all = L.sort((a, b) => b - a); this.delay = clamp(Math.max(all[Math.min(N.length > 8 ? 2 : 0, all.length - 1)], last[Math.min(1, last.length - 1)]) + 8, MIN, MAX); }
  jump(i, j, s) { const a = this.B[i], b = this.B[j], d = Math.max(far(b, s, 4), s[3] >= 2 && b[3] >= 2 ? far(b, s, 15) : 0); if (d < .06) return false; const v = d / (s[0] - b[0]); return v > .0004 && (!a || v > 12 * (Math.max(far(a, b, 4), far(a, b, 15)) / Math.max(1, b[0] - a[0]) + .00004)); }      // somewhere else at once (a new ship, a race start): do not fly the line between
  // every frame: now is the frame's own clock
  at(now) {
    const B = this.B; if (!B.length) return false; const want = now - this.off - this.delay, dt = this.last === undefined ? 0 : clamp(now - this.last, 0, 1000); this.last = now;
    if (this.rt === null || Math.abs(want - this.rt) > 1200) { this.rt = want; this.calm(); } else { const e = want - this.rt - dt; this.rt += dt * (1 + clamp(e / 500, -.12, e > 350 ? .5 : .12)); }         // our clock runs a little faster or slower, it never jumps
    while (B.length > 3 && B[2][0] < this.rt) B.shift(); this.read(this.rt); const f = Math.exp(-dt / 90); for (const [, k, e] of V3) { const E = this[e]; if (Math.hypot(E[0], E[1], E[2]) > .5 + this.v * 400) E.fill(0); for (let i = 0; i < 3; i++) this[k][i] += E[i] *= f; } for (const [, k, e] of Q4) if (Math.abs(this[e][3]) < .9999999) { slerp(this[e], ID, 0, this[e], 0, f); mul(this[k], this[k].slice(), this[e]); } return true;
  }
  read(t) {                                                  // the plain curve through the reports
    const B = this.B, n = B.length; let i = 0; while (i < n - 1 && B[i + 1][0] <= t) i++; const a = B[i], b = B[i + 1]; this.s = a; this.v = 0;
    if (!b || t <= a[0]) {                                   // nothing newer: glide on for a moment, slower and slower
      const z = B[i - 1], x = t - a[0], e = z && !a.jump && x > 0 && a[0] - z[0] < 700 ? REACH * (1 - Math.exp(-x / REACH)) / (a[0] - z[0]) : 0; for (const [j, k] of V3) for (let c = 0; c < 3; c++) this[k][c] = a[j + c] + (e ? (a[j + c] - z[j + c]) * e : 0); for (const [j, k] of Q4) for (let c = 0; c < 4; c++) this[k][c] = a[j + c]; this.h = a[27]; if (e) this.v = Math.max(far(z, a, 4), far(z, a, 15)) / (a[0] - z[0]); return;
    }
    const h = b[0] - a[0], k = (t - a[0]) / h; if (b.jump) { for (const [j, o] of V3) for (let c = 0; c < 3; c++) this[o][c] = a[j + c]; for (const [j, o] of Q4) for (let c = 0; c < 4; c++) this[o][c] = a[j + c]; this.h = a[27]; return; }
    const z = i && !a.jump ? B[i - 1] : null, y = B[i + 2] && !B[i + 2].jump ? B[i + 2] : null, h0 = z ? a[0] - z[0] : 0, h1 = y ? y[0] - b[0] : 0, k2 = k * k, k3 = k2 * k, A = 2 * k3 - 3 * k2 + 1, C = k3 - 2 * k2 + k, D = 3 * k2 - 2 * k3, E = k3 - k2; this.v = Math.max(far(a, b, 4), far(a, b, 15)) / h;
    for (const [j, o] of V3) for (let c = j; c < j + 3; c++) { const d = (b[c] - a[c]) / h, m0 = z ? pch((a[c] - z[c]) / h0, h0, d, h) : d, m1 = y ? pch(d, h, (y[c] - b[c]) / h1, h1) : d; this[o][c - j] = a[c] * A + b[c] * D + h * (m0 * C + m1 * E); } for (const [j, o] of Q4) slerp(this[o], a, j, b, j, k); this.h = a[27] + (b[27] - a[27]) * k;
  }
}
// two people looking at each other: a and b where they stand, af and bf the way each faces (unit vectors), k how squarely (cosine)
export function faceToFace(a, af, b, bf, k = .65) { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z); if (!(l > 0)) return false; return (af.x * x + af.y * y + af.z * z) / l > k && -(bf.x * x + bf.y * y + bf.z * z) / l > k; }
