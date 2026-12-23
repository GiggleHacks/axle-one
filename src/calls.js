// calls.js v1.0 - the noises in the dark, made on the spot: animal calls, the radar, the saucer. No recordings and no voices.
import * as snd from './audio.js';
const R = Math.random; let noise = null;
const hiss = ac => { if (!noise || noise.sampleRate !== ac.sampleRate) { noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; } const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; return s; };
// one tone or burst of hiss: f0 to f1 over len seconds, with a swell of v. wob: [times a second, how far in Hz], flutter: chops a second
function tone(ac, to, t, { type = 'sine', f0 = 440, f1 = f0, len = .3, v = .3, wob, flutter, lp, bp, q = 4, hissy }) {
  const s = hissy ? hiss(ac) : ac.createOscillator(), g = ac.createGain(); if (!hissy) { s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + len); }
  if (wob && !hissy) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = wob[0]; a.gain.value = wob[1]; l.connect(a); a.connect(s.frequency); l.start(t); l.stop(t + len + .1); }
  let out = s; const chain = n => { out.connect(n); out = n; };
  if (bp) { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = bp; f.Q.value = q; chain(f); }
  if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; chain(f); }
  if (flutter) { const a = ac.createGain(), l = ac.createOscillator(), d = ac.createGain(); a.gain.value = .55; l.type = 'square'; l.frequency.value = flutter; d.gain.value = .45; l.connect(d); d.connect(a.gain); l.start(t); l.stop(t + len + .1); chain(a); }
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + Math.min(.08, len * .25)); g.gain.setValueAtTime(v, t + len * .6); g.gain.exponentialRampToValueAtTime(.001, t + len); chain(g); out.connect(to); s.start(t); s.stop(t + len + .05);
}
const V = {
  moo: (p, t) => p(t, { type: 'sawtooth', f0: 118, f1: 84, len: 1.3, v: .5, lp: 520, wob: [5, 3] }),
  oink: (p, t) => { for (const i of [0, .19]) p(t + i, { type: 'sawtooth', f0: 210, f1: 150, len: .14, v: .45, bp: 700, q: 2, flutter: 34 }); },
  baa: (p, t) => p(t, { type: 'sawtooth', f0: 340, f1: 290, len: .75, v: .35, bp: 900, q: 1.6, wob: [11, 26] }),
  squeak: (p, t) => { for (const i of [0, .13]) p(t + i, { f0: 1500 + R() * 300, f1: 2300, len: .09, v: .22 }); },
  hum: (p, t) => { p(t, { f0: 176, f1: 196, len: 1.8, v: .25, wob: [4, 4] }); p(t + .1, { f0: 264, f1: 294, len: 1.6, v: .12 }); },
  peep: (p, t) => { for (const i of [0, .14, .28]) p(t + i, { f0: 2500, f1: 1800, len: .09, v: .18 }); },
  chitter: (p, t) => { for (let i = 0; i < 9; i++) p(t + i * .055 + R() * .03, { hissy: 1, len: .03, v: .7, bp: 2600 + R() * 2400, q: 9 }); },
  growl: (p, t) => { p(t, { type: 'sawtooth', f0: 62, f1: 44, len: 1.4, v: .6, lp: 380, flutter: 21 }); p(t, { hissy: 1, len: 1.2, v: .25, bp: 310, q: 3, flutter: 23 }); },
  howl: (p, t) => { p(t, { type: 'triangle', f0: 270, f1: 520, len: 1.1, v: .3, wob: [5, 9] }); p(t + 1, { type: 'triangle', f0: 520, f1: 215, len: 1.9, v: .32, wob: [6, 14] }); },
  hoot: (p, t) => { for (const [i, l] of [[0, .28], [.5, .6]]) p(t + i, { f0: 430, f1: 390, len: l, v: .3 }); },
  shriek: (p, t) => { p(t, { type: 'sawtooth', f0: 900, f1: 1900, len: .5, v: .3, bp: 1700, q: 2, wob: [31, 180] }); p(t, { hissy: 1, len: .45, v: .5, bp: 3200, q: 2 }); },
  wail: (p, t) => p(t, { f0: 610, f1: 380, len: 2.6, v: .22, wob: [7, 38] }),
  clicks: (p, t) => { for (let i = 0; i < 5; i++) p(t + i * (.21 - i * .022), { f0: 190, f1: 90, len: .045, v: .55 }); },
  saucer: (p, t) => { p(t, { f0: 520, f1: 560, len: 1.6, v: .25, wob: [9, 90] }); p(t, { f0: 130, f1: 138, len: 1.6, v: .3, wob: [3, 8] }); },
  whale: (p, t) => { p(t, { f0: 210, f1: 96, len: 2.6, v: .5, wob: [3, 14] }); p(t + 2.2, { f0: 120, f1: 330, len: 1.9, v: .38, wob: [5, 10] }); p(t + .3, { type: 'triangle', f0: 420, f1: 190, len: 2.2, v: .1 }); p(t + 4, { f0: 300, f1: 150, len: 2.8, v: .34, wob: [2, 20] }); },
  groan: (p, t) => p(t, { type: 'sawtooth', f0: 90, f1: 42, len: 1.3, v: .5, lp: 260, wob: [6, 6] }),
  ping: (p, t) => { for (const [i, v] of [[0, .3], [.22, .11], [.44, .045]]) { p(t + i, { f0: 1320, f1: 1180, len: .2, v }); p(t + i, { f0: 660, f1: 590, len: .2, v: v * .6 }); } p(t + .02, { f0: 88, f1: 70, len: .7, v: .35 }); },
  // the street
  horn: (p, t) => { for (const f of [392, 494]) p(t, { type: 'sawtooth', f0: f, f1: f * .995, len: .42, v: .3, lp: 2100 }); },
  glass: (p, t) => { p(t, { hissy: 1, len: .12, v: .6, bp: 5200, q: 1.2 }); for (let i = 0; i < 7; i++) p(t + .02 + R() * .22, { f0: 2600 + R() * 3600, f1: 2400 + R() * 3000, len: .05 + R() * .09, v: .1 }); },
  whoosh: (p, t) => { p(t, { hissy: 1, len: .7, v: .8, bp: 420, q: .7 }); p(t + .05, { hissy: 1, len: .5, v: .3, bp: 1700, q: .8, flutter: 17 }); },
  water: (p, t) => { p(t, { hissy: 1, len: .72, v: .5, bp: 1500, q: .5 }); p(t, { hissy: 1, len: .7, v: .4, bp: 4200, q: .6 }); },
  hiss: (p, t) => { p(t, { hissy: 1, len: 1.5, v: .5, bp: 5200, q: .9 }); },
  scream: (p, t) => { const f = 560 + R() * 160, l = .5 + R() * .5; p(t, { type: 'sawtooth', f0: f, f1: f * (1.25 + R() * .4), len: l, v: .34, bp: 1500, q: 1.1, wob: [23 + R() * 9, 60] }); p(t + .02, { type: 'sawtooth', f0: f * 2, f1: f * 2.4, len: l * .9, v: .14, bp: 2900, q: 2, wob: [27, 90] }); p(t, { hissy: 1, len: l, v: .12, bp: 2600, q: 1 }); },
  gasp: (p, t) => { p(t, { hissy: 1, len: .22, v: .4, bp: 1400, q: 1 }); p(t + .05, { type: 'sawtooth', f0: 420, f1: 620, len: .16, v: .16, bp: 1200, q: 1.5 }); },
  hey: (p, t) => { p(t, { type: 'sawtooth', f0: 230, f1: 170, len: .24, v: .4, bp: 900, q: 1 }); p(t, { type: 'sawtooth', f0: 235, f1: 172, len: .22, v: .25, bp: 2100, q: 2 }); },
  hello: (p, t) => { p(t, { type: 'triangle', f0: 200, f1: 250, len: .13, v: .4, bp: 800, q: 1 }); p(t + .15, { type: 'triangle', f0: 270, f1: 190, len: .26, v: .42, bp: 700, q: 1 }); },
  bark: (p, t) => { for (const i of R() < .5 ? [0] : [0, .24]) { p(t + i, { type: 'sawtooth', f0: 420, f1: 170, len: .11, v: .55, bp: 780, q: 1 }); p(t + i, { hissy: 1, len: .08, v: .45, bp: 1100, q: 1 }); } },
  yelp: (p, t) => { p(t, { type: 'triangle', f0: 800, f1: 1500, len: .1, v: .4 }); p(t + .1, { type: 'triangle', f0: 1500, f1: 600, len: .28, v: .4, wob: [14, 80] }); },
  flap: (p, t) => { for (let i = 0; i < 9; i++) p(t + i * .055 + R() * .02, { hissy: 1, len: .035, v: .5 - i * .04, bp: 700 + R() * 600, q: 1 }); },
  crackle: (p, t) => { for (let i = 0; i < 6; i++) p(t + R() * .5, { hissy: 1, len: .02 + R() * .03, v: .5, bp: 900 + R() * 2400, q: 3 }); },
  tick: (p, t) => p(t, { f0: 1560, f1: 1440, len: .07, v: .14 }),
  heart: (p, t) => { p(t, { f0: 78, f1: 44, len: .16, v: .75 }); p(t + .22, { f0: 68, f1: 40, len: .2, v: .55 }); },
};
export const NAMES = Object.keys(V);
// name, how loud (0 to 1), from which side (-1 left to 1 right), how far off in metres (duller and with an echo), pitch
export function call(name, v = 1, pan = 0, far = 0, k = 1) {
  const o = snd.out('sfx'); if (!o || !V[name] || v < .004) return; const { ac } = o, t = ac.currentTime + .02, g = ac.createGain(), lp = ac.createBiquadFilter(), pn = ac.createStereoPanner(); g.gain.value = Math.min(1.2, v); lp.type = 'lowpass'; lp.frequency.value = far > 15 ? Math.max(500, 9000 / (1 + far / 18)) : 16000; pn.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(lp); lp.connect(pn); pn.connect(o.to);
  if (far > 25) { const d = ac.createDelay(1), f = ac.createGain(); d.delayTime.value = .31; f.gain.value = .38; pn.connect(d); d.connect(f); f.connect(d); f.connect(o.to); setTimeout(() => { try { f.disconnect(); } catch { } }, 6000); }
  V[name]((at, n) => tone(ac, g, at, { ...n, f0: n.f0 && n.f0 * k, f1: n.f1 ? n.f1 * k : n.f0 && n.f0 * k }), t);
}
