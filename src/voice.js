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
function grind(level, pitch = 1) {
  const o = snd.out(); if (!o) return; const { ac, to } = o;
  if (!G) {
    if (level <= 0) return; const g = ac.createGain(); g.gain.value = 0; g.connect(to); const n = ac.createBufferSource(); n.buffer = noise(ac); n.loop = true; const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .9; n.connect(bp).connect(g);
    const s = ac.createOscillator(), lp = ac.createBiquadFilter(), sg = ac.createGain(), am = ac.createOscillator(), ag = ac.createGain(); s.type = 'sawtooth'; lp.type = 'lowpass'; lp.frequency.value = 380; sg.gain.value = .3; s.connect(lp).connect(sg).connect(g); am.type = 'square'; ag.gain.value = .18; am.connect(ag).connect(sg.gain);
    n.start(); s.start(); am.start(); G = { g, n, s, am, bp, idle: 0 };
  }
  const t = ac.currentTime; G.g.gain.setTargetAtTime(level * .34, t, .08); G.bp.frequency.setTargetAtTime(620 * pitch, t, .1); G.s.frequency.setTargetAtTime(58 * pitch, t, .12); G.am.frequency.setTargetAtTime(21 * pitch, t, .1);
  if (level > 0) G.idle = 0; else if (++G.idle > 45) { G.n.stop(); G.s.stop(); G.am.stop(); G.g.disconnect(); G = null; }
}
export const sfx = {
  grind,
  bite() { hiss(900, { f2: 250, len: .5, v: .5 }); tone(130, { f2: 44, type: 'sawtooth', len: .45, v: .3, lp: 500 }); },
  pop() { tone(150, { f2: 620, len: .22, v: .35 }); hiss(1800, { f2: 500, len: .4, v: .25 }); },
  thud() { tone(95, { f2: 38, len: .35, v: .45 }); tone(1900, { f2: 1500, type: 'square', len: .12, v: .08 }); },
  zip(dur) { hiss(500, { f2: 3200, len: dur + .3, v: .22, q: 3, a: .15 }); tone(180, { f2: 720, type: 'triangle', len: dur + .25, v: .12, a: .2, vib: [26, 30] }); tone(1400, { type: 'square', len: .09, v: .1 }); },
  fanfare() { [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', len: i === 4 ? 1.4 : .35, v: .25, wait: i * .13 })); },
  gem(n = 0) { const f = 880 * 2 ** ((n % 6) * 2 / 12); tone(f, { len: .5, v: .16 }); tone(f * 1.5, { len: .6, v: .12, wait: .06 }); tone(f * 2.01, { len: .35, v: .06, wait: .1 }); },
  squish() { hiss(600, { f2: 120, len: .3, v: .5, q: 3 }); tone(240, { f2: 70, type: 'square', len: .22, v: .2, lp: 700 }); tone(520, { f2: 1300, len: .14, v: .1, wait: .05 }); },
  groan(v = 1) { tone(72, { f2: 41, type: 'sawtooth', len: 2.6, v: .24 * v, a: .5, vib: [5.5, 7], lp: 320 }); tone(108, { f2: 55, type: 'triangle', len: 2.2, v: .1 * v, a: .7, wait: .15 }); },
  heart() { tone(62, { f2: 40, len: .16, v: .4 }); tone(55, { f2: 36, len: .2, v: .3, wait: .23 }); },
  drip() { tone(1500 + Math.random() * 900, { f2: 500, len: .09, v: .07 }); tone(1100, { f2: 450, len: .09, v: .03, wait: .17 }); },
  knock() { for (const w of [0, .22, .44]) { tone(190, { f2: 120, len: .09, v: .3, wait: w }); hiss(1200, { len: .04, v: .15, wait: w }); } },
  skitter() { for (let i = 0; i < 9; i++) hiss(2600 + Math.random() * 1500, { len: .03, v: .12, wait: i * .045, q: 4 }); },
  stinger(z) { const f = [220, 196, 262, 147, 110, 82, 165][z] || 196; tone(f, { type: 'triangle', len: 2.2, v: .18, a: .3, vib: [4, 3] }); tone(f * (z > 2 ? 1.414 : 1.5), { type: 'sine', len: 2.4, v: .12, a: .6, wait: .2 }); },
  squeak() { tone(700, { f2: 1150, type: 'square', len: .09, v: .1, lp: 2400 }); tone(1100, { f2: 620, type: 'square', len: .16, v: .1, lp: 2200, wait: .11 }); },
  dink() { tone(2400, { f2: 2100, type: 'square', len: .05, v: .05 }); hiss(3000, { len: .06, v: .1 }); },
};
