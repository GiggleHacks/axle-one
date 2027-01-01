// voice.js - the noises underground, all made here: notes, hisses, the drill, and the voices of the hundred (folk.js).
import * as snd from './audio.js';
let nb = null;
function noise(ac) { if (!nb || nb.sampleRate !== ac.sampleRate) { nb = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } return nb; }
const env = (ac, to, t, a, len, v) => { const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0008, t + len); g.connect(to); return g; };
// a note. f Hz, gliding to f2, len seconds, after wait seconds. vib: [rate, depth in Hz], lp: low pass in Hz
export function tone(f, { f2 = f, type = 'sine', len = .2, v = .2, wait = 0, a = .008, vib = null, lp = 0, to = null } = {}) {
  const o = to || snd.out(); if (!o) return; const ac = o.ac, t = ac.currentTime + .02 + wait, s = ac.createOscillator(); s.type = type; s.frequency.setValueAtTime(Math.max(20, f), t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + len);
  let dst = env(ac, o.to, t, a, len, v); if (lp) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; q.connect(dst); dst = q; }
  if (vib) { const l = ac.createOscillator(), g = ac.createGain(); l.frequency.value = vib[0]; g.gain.value = vib[1]; l.connect(g).connect(s.frequency); l.start(t); l.stop(t + len); }
  s.connect(dst); s.start(t); s.stop(t + len + .02);
}
// a breath of noise through a band at f Hz
export function hiss(f, { f2 = f, len = .2, v = .2, wait = 0, q = 1.5, a = .005, to = null } = {}) {
  const o = to || snd.out(); if (!o) return; const ac = o.ac, t = ac.currentTime + .02 + wait, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noise(ac); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), t + len);
  s.connect(b).connect(env(ac, o.to, t, a, len, v)); s.start(t, Math.random()); s.stop(t + len + .02);
}
// the drill: called every picture with how hard it works (0: quiet) and how high it sings
let G = null;
function grind(level, t = 1, { tier: n2 = 0, pull: o2 = 0, spark: i = 0 } = {}) {
  let o = snd.out();
  if (!o) return;
  let { ac: ac, to: to } = o;
  if (!G) {
    if (level <= 0) return;
    let g = ac.createGain();
    g.gain.value = 0, g.connect(to);
    let n = ac.createBufferSource();
    n.buffer = noise(ac), n.loop = true;
    let d = ac.createBiquadFilter();
    d.type = "bandpass", d.Q.value = 0.85, n.connect(d).connect(g);
    let p = ac.createOscillator(), m = ac.createBiquadFilter(), g2 = ac.createGain(), y = ac.createOscillator(), v = ac.createGain();
    p.type = "sawtooth", m.type = "lowpass", m.frequency.value = 340, g2.gain.value = 0.36, p.connect(m).connect(g2).connect(g), y.type = "square", v.gain.value = 0.22, y.connect(v).connect(g2.gain);
    let w = ac.createOscillator(), M = ac.createGain();
    w.type = "triangle", w.frequency.value = 38, M.gain.value = 0.28, w.connect(M).connect(g);
    let A = ac.createOscillator(), S = ac.createGain(), x = ac.createBiquadFilter();
    A.type = "sine", A.frequency.value = 95, x.type = "lowpass", x.frequency.value = 420, S.gain.value = 0, A.connect(x).connect(S).connect(to);
    let b = ac.createOscillator(), T = ac.createGain();
    b.type = "sawtooth", b.frequency.value = 420, T.gain.value = 0;
    let E = ac.createBiquadFilter();
    E.type = "bandpass", E.frequency.value = 1400, E.Q.value = 2.4, b.connect(E).connect(T).connect(to), n.start(), p.start(), y.start(), w.start(), A.start(), b.start(), G = { g: g, n: n, s: p, am: y, bp: d, lp: m, sub: w, subg: M, grav: A, gravg: S, whine: b, whineg: T, idle: 0 };
  }
  let pitch = ac.currentTime, c = Math.max(0.68, 1 - n2 * 0.06);
  G.g.gain.setTargetAtTime(level * (0.36 + n2 * 0.04), pitch, 0.06), G.bp.frequency.setTargetAtTime((580 + n2 * 55) * t, pitch, 0.08), G.lp.frequency.setTargetAtTime(320 + n2 * 40 + i * 260, pitch, 0.08), G.s.frequency.setTargetAtTime(56 * c * t, pitch, 0.1), G.am.frequency.setTargetAtTime((19 + n2 * 2.5) * t, pitch, 0.08), G.sub.frequency.setTargetAtTime(34 * c * Math.min(1.6, t), pitch, 0.1), G.subg.gain.setTargetAtTime(0.22 + n2 * 0.07, pitch, 0.1), G.gravg.gain.setTargetAtTime(o2 * 0.22, pitch, 0.08), G.grav.frequency.setTargetAtTime(86 + o2 * 68 * t, pitch, 0.1), G.whineg.gain.setTargetAtTime(i * 0.12 * level, pitch, 0.06), G.whine.frequency.setTargetAtTime(340 + i * 520, pitch, 0.06), level > 0 || o2 > 0.05 ? G.idle = 0 : ++G.idle > 45 && (G.n.stop(), G.s.stop(), G.am.stop(), G.sub.stop(), G.grav.stop(), G.whine.stop(), G.g.disconnect(), G.gravg.disconnect(), G.whineg.disconnect(), G = null);
}
export const sfx = { grind: grind, bite() {
  hiss(820, { f2: 210, len: 0.45, v: 0.55 }), tone(125, { f2: 42, type: "sawtooth", len: 0.42, v: 0.34, lp: 480 }), tone(62, { f2: 34, type: "triangle", len: 0.35, v: 0.28 });
}, spark(e = 0.35) {
  hiss(2800 + Math.random() * 1800, { f2: 900, len: 0.11, v: e * 0.85, q: 2.2 }), tone(1800 + Math.random() * 1100, { f2: 650, type: "square", len: 0.065, v: e * 0.22, lp: 3400 });
}, crack(e = 0.55) {
  tone(92, { f2: 36, type: "sawtooth", len: 0.55, v: e * 0.45, lp: 280 }), hiss(1400, { f2: 320, len: 0.38, v: e * 0.6, q: 1.4, wait: 0.04 }), tone(420, { f2: 140, type: "triangle", len: 0.18, v: e * 0.24, wait: 0.06 });
}, breakthrough() {
  tone(78, { f2: 24, type: "sawtooth", len: 1.25, v: 0.5, lp: 260 }), tone(52, { f2: 20, type: "triangle", len: 1.4, v: 0.48 }), hiss(1600, { f2: 180, len: 1.15, v: 0.65, q: 0.9 }), hiss(3200, { f2: 750, len: 0.45, v: 0.42, q: 2, wait: 0.05 }), tone(220, { f2: 330, type: "triangle", len: 0.9, v: 0.18, a: 0.12, wait: 0.18 });
}, unlock() {
  [220, 277.2, 329.6, 440].forEach((e, t) => tone(e, { type: "sawtooth", len: t === 3 ? 0.9 : 0.24, v: 0.16, wait: t * 0.085, lp: 1800 })), hiss(2400, { f2: 600, len: 0.28, v: 0.18, wait: 0.25 });
}, stalkStep(e = 0.4) {
  hiss(760 + Math.random() * 280, { f2: 280, len: 0.14, v: e * 0.65, q: 2.6 }), tone(85 + Math.random() * 25, { f2: 46, type: "triangle", len: 0.12, v: e * 0.45 });
}, stalkGrowl(e = 0.65) {
  tone(68, { f2: 38, type: "sawtooth", len: 1.45, v: e * 0.42, a: 0.18, vib: [14, 11], lp: 310 }), hiss(520, { f2: 220, len: 1.2, v: e * 0.35, q: 3.2, a: 0.2 });
}, meltdown(e = 0.5) {
  let t = 440 + e * 240;
  tone(t, { f2: t * 0.78, type: "sawtooth", len: 0.32, v: 0.28, lp: 1400 }), tone(64, { f2: 42, type: "triangle", len: 0.45, v: 0.32 });
}, pop() {
  tone(150, { f2: 620, len: 0.22, v: 0.35 }), hiss(1800, { f2: 500, len: 0.4, v: 0.25 });
}, thud() {
  tone(95, { f2: 38, len: 0.35, v: 0.45 }), tone(1900, { f2: 1500, type: "square", len: 0.12, v: 0.08 });
}, zip(dur) {
  hiss(500, { f2: 3200, len: dur + 0.3, v: 0.22, q: 3, a: 0.15 }), tone(180, { f2: 720, type: "triangle", len: dur + 0.25, v: 0.12, a: 0.2, vib: [26, 30] }), tone(1400, { type: "square", len: 0.09, v: 0.1 });
}, fanfare() {
  [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: "triangle", len: i === 4 ? 1.4 : 0.35, v: 0.25, wait: i * 0.13 }));
}, gem(n = 0) {
}, squish() {
  hiss(600, { f2: 120, len: 0.3, v: 0.5, q: 3 }), tone(240, { f2: 70, type: "square", len: 0.22, v: 0.2, lp: 700 }), tone(520, { f2: 1300, len: 0.14, v: 0.1, wait: 0.05 });
}, groan(v = 1) {
  tone(72, { f2: 41, type: "sawtooth", len: 2.6, v: 0.24 * v, a: 0.5, vib: [5.5, 7], lp: 320 }), tone(108, { f2: 55, type: "triangle", len: 2.2, v: 0.1 * v, a: 0.7, wait: 0.15 });
}, heart() {
  tone(62, { f2: 40, len: 0.16, v: 0.4 }), tone(55, { f2: 36, len: 0.2, v: 0.3, wait: 0.23 });
}, drip() {
  tone(1500 + Math.random() * 900, { f2: 500, len: 0.09, v: 0.07 }), tone(1100, { f2: 450, len: 0.09, v: 0.03, wait: 0.17 });
}, knock() {
  for (let w of [0, 0.22, 0.44]) tone(190, { f2: 120, len: 0.09, v: 0.3, wait: w }), hiss(1200, { len: 0.04, v: 0.15, wait: w });
}, skitter() {
  for (let i = 0; i < 9; i++) hiss(2600 + Math.random() * 1500, { len: 0.03, v: 0.12, wait: i * 0.045, q: 4 });
}, stinger(z) {
  let f = [220, 196, 262, 147, 110, 82, 165][z] || 196;
  tone(f, { type: "triangle", len: 2.2, v: 0.18, a: 0.3, vib: [4, 3] }), tone(f * (z > 2 ? 1.414 : 1.5), { type: "sine", len: 2.4, v: 0.12, a: 0.6, wait: 0.2 });
}, squeak() {
  tone(700, { f2: 1150, type: "square", len: 0.09, v: 0.1, lp: 2400 }), tone(1100, { f2: 620, type: "square", len: 0.16, v: 0.1, lp: 2200, wait: 0.11 });
}, dink() {
  tone(2400, { f2: 2100, type: "square", len: 0.05, v: 0.05 }), hiss(3e3, { len: 0.06, v: 0.1 });
} };
