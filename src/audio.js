// audio.js v1.2 - soft, deep, never loud. Loops crossfade with themselves so there are no seams.
let ac = null, master, last, bus = {}, buf = {}, have = new Set(), loops = {}, want = {}; // levels the player sets in the SOUND panel, 0 to 1, remembered on this device
export const lev = { master: .8, music: .45, sfx: .85, amb: .85, voice: .3 }; try { const o = JSON.parse(localStorage.getItem('axle.snd') || '{}'); if (!o.v) delete o.voice; for (const k in lev) if (typeof o[k] === 'number') lev[k] = Math.max(0, Math.min(1, o[k])); } catch { }
const VER = typeof __VERSION__ === 'string' ? __VERSION__ : '0';
const duck = { amb: 1, music: 1 }, lg = k => (k === 'voice' ? lev.voice : k in lev ? (lev[k] / { music: .8, sfx: .85, amb: .85, voice: .9, master: .8 }[k]) ** 1.7 : 1) * (duck[k] ?? 1);
export function setLevel(k, v) { lev[k] = Math.max(0, Math.min(1, v)); try { localStorage.setItem('axle.snd', JSON.stringify({ ...lev, v: 2 })); } catch { } sync(); }
const bg = (k, d, t) => { duck[k] = d; bus[k].gain.setTargetAtTime(lg(k), ac.currentTime, t); };
export const vol = { master: .75, voice: true, music: true, muted: false, narr: false };     // narr: the spoken narrator, off until N asks for it
export async function start() {
  if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.release.value = .3; master = ac.createGain(); master.gain.value = 0; master.connect(lim); /* the limiter needs a few ms to react, so the crack of a blast gets past it: nothing leaves above .98, bent softly from .7 on */ last = ac.createWaveShaper(); const C = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 4, a = Math.abs(x); C[i] = Math.sign(x) * (a < .7 ? a : .7 + .28 * Math.tanh((a - .7) / .28)); } last.curve = C; const pre = ac.createGain(); pre.gain.value = .25; lim.connect(pre); pre.connect(last); last.connect(ac.destination); master.gain.linearRampToValueAtTime(vol.muted ? 0 : vol.master * lg('master'), ac.currentTime + 2.5);
  for (const k of ['sfx', 'amb', 'voice', 'music']) { bus[k] = ac.createGain(); bus[k].gain.value = lg(k); bus[k].connect(master); } bus.helm = ac.createBiquadFilter(); bus.helm.type = 'lowpass'; bus.helm.frequency.value = 20000; bus.helm.connect(bus.sfx);
  try { have = new Set(await fetch('snd/index.json?v=' + VER).then(r => r.json())); } catch { } for (const k of ['engine', 'cabin', 'space', 'boost', 'ignite', 'click', 'ping', 'q_talk', 'lock', 'cut', 'join', 'leave', 'impact', 'bounce1', 'bounce2', 'bump', 'chirp', 'skid', 'burnout', 'spin', 'crumble', 'clang', 'crash_boom', 'crash_far', 'boom_deep1', 'ramjet', 'ozone_entry', 'jetpack', 'jetpack_start', 'jetpack_stop', 'course_set', 'launch', 'bfg_boom', 'rare_alert']) get(k);
}
function get(n) { if (!have.has(n)) return null; if (buf[n] === undefined) { buf[n] = null; fetch(`snd/${n}.mp3?v=${VER}`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => buf[n] = b).catch(() => { }); } return buf[n]; }
export const names = () => have, buffer = n => ac ? get(n) : null;                // for soundfx.js, which gives its sounds a place
export const sync = () => { if (!master) return; master.gain.setTargetAtTime(vol.muted ? 0 : vol.master * lg('master'), ac.currentTime, .15); for (const k of ['sfx', 'amb', 'voice', 'music']) bus[k].gain.setTargetAtTime(lg(k), ac.currentTime, .12); };
export const preload = L => { if (ac) for (const n of L) get(n); };
export function play(n, v = 1, rate = 1, b = 'sfx') { if (!ac) return; const x = get(n); if (!x) { if (have.has(n)) setTimeout(() => { if (buf[n]) play(n, v, rate, b); }, 350); return; } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = x; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(bus[b]); s.start(); return s; }
// sounds by address, for the found weapons and the creatures: hundreds of them, each fetched the first time it is needed
const far = new Map(), fetchUrl = u => fetch(u + '?v=' + VER).then(r => r.ok ? r.arrayBuffer() : null).then(b => b ? ac.decodeAudioData(b) : null);
export function playUrl(u, v = 1, rate = 1, b = 'sfx') { if (!ac || !u) return null; const x = far.get(u); if (x === undefined) { far.set(u, null); fetchUrl(u).then(d => { far.set(u, d); if (d) playUrl(u, v, rate, b); }).catch(() => far.set(u, false)); return null; } if (!x) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = x; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(bus[b]); s.start(); return s; }
export function warmUrl(u) { if (!ac || !u || far.has(u)) return; far.set(u, null); fetchUrl(u).then(d => far.set(u, d)).catch(() => far.set(u, false)); }
// a sound from a place p (km): softer, duller and later the farther off it is, from its own side, never the same take twice in a row. o: v how loud, ref the distance in metres at which half is left, rate, gap how soon after itself, len to cut it short
const ear = { x: 0, y: 0, z: 0, r: null }, spoke = {}, took = {}; let voices = 0;
export function ears(p, r) { ear.x = p.x; ear.y = p.y; ear.z = p.z; ear.r = r; }
export function at(L, p, { v = 1, ref = 40, rate = 1, vary = .12, gap = .05, len = 0, bus: b = 'sfx', tries = 0 } = {}) {
  if (!ac) return; const dx = p ? p.x - ear.x : 0, dy = p ? p.y - ear.y : 0, dz = p ? p.z - ear.z : 0, km = Math.sqrt(dx * dx + dy * dy + dz * dz), d = km * 1000, g0 = v / (1 + d / ref); if (g0 < .012) return; const key = Array.isArray(L) ? L[0] : L, t = ac.currentTime; if (t - (spoke[key] ?? -9) < gap || voices > 42 && g0 < .3) return; spoke[key] = t;
  let n = key; if (Array.isArray(L)) { const A = L.filter(x => x !== took[key] && have.has(x)); n = A[Math.floor(Math.random() * A.length)] || key; took[key] = n; } const x = get(n); if (!x) { if (have.has(n) && tries < 8) setTimeout(() => at(n, p, { v, ref, rate, vary, gap: 0, len, bus: b, tries: tries + 1 }), 150); return; }          // still on its way: a little late is better than not at all
  const s = ac.createBufferSource(), g = ac.createGain(), when = t + Math.min(1.6, d > 25 ? d / 343 : 0); s.buffer = x; s.playbackRate.value = rate * (1 + (Math.random() - .5) * vary); g.gain.value = g0; let o = s; if (d > 12) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(420, 19000 * Math.exp(-d / 150)); o.connect(f); o = f; } if (ear.r && d > 1.5) { const q = ac.createStereoPanner(); q.pan.value = Math.max(-1, Math.min(1, (dx * ear.r.x + dy * ear.r.y + dz * ear.r.z) / km)) * .75 * Math.min(1, d / 8); o.connect(q); o = q; }
  o.connect(g); g.connect(bus[b]); voices++; s.onended = () => { voices--; g.disconnect(); }; s.start(when); if (len) { g.gain.setValueAtTime(g0, when + len - .15); g.gain.linearRampToValueAtTime(0, when + len); s.stop(when + len + .02); } log?.push([n, +g0.toFixed(3), Math.round(d)]); return s;
}
let log = null; export const listen = on => { const o = log; log = on ? [] : null; return o; };          // for the tests: what was played, how loud, from how far
export function loop(n, v, rate = 1, tc = .35, b = 'amb') { want[n] = [v, rate, tc, b]; }   // called every frame with the wanted level. tc: how fast it follows (s), b: which bus
export function tick() {
  if (!ac) return; const t = ac.currentTime; for (const n in want) {
    const [v, r, tc, b] = want[n]; let L = loops[n]; if (!L) { if (v < .004) continue; const x = get(n); if (!x) continue; const g = ac.createGain(); g.gain.value = 0; g.connect(bus[b]); L = loops[n] = { g, x, next: 0, src: [], r: 1 }; log?.push([n, v, 0]); } if (Math.abs(L.r - r) > .004) { L.r += (r - L.r) * .08; for (const s of L.src) s.playbackRate.setTargetAtTime(L.r, t, .1); }
    L.g.gain.setTargetAtTime(v, t, tc); if (v < .004 && t > L.next) continue; const F = tc < .2 && t > L.next + .1 ? .06 : Math.min(tc < .2 ? .4 : 1.2, L.x.duration * .2); if (t > L.next - .15) { const s = ac.createBufferSource(), e = ac.createGain(), d = L.x.duration / L.r, a = Math.max(t, L.next); s.buffer = L.x; s.playbackRate.value = L.r; e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(1, a + F); e.gain.setValueAtTime(1, a + Math.max(F, d - F)); e.gain.linearRampToValueAtTime(0, a + d); s.connect(e); e.connect(L.g); s.start(a); s.stop(a + d + .05); L.src.push(s); s.onended = () => L.src.splice(L.src.indexOf(s), 1); L.next = a + d - F; }
  }
}
let vo = null, vq = null; export function say(n, delay = 0) { if (!ac || !vol.voice || !vol.narr || !have.has('v_' + n)) return false; clearTimeout(vq); vq = setTimeout(() => { hush(); const go = k => { const x = get('v_' + n); if (!x) { if (k < 20) vq = setTimeout(() => go(k + 1), 200); return; } vo = play('v_' + n, 1, 1, 'voice'); bg('amb', .55, .3); bg('music', .5, .3); const me = vo; vo.onended = () => { if (vo === me) { vo = null; bg('amb', 1, .8); bg('music', 1, .8); } }; }; go(0); }, delay); return true; }
export function hush() { if (vo) { try { vo.stop(); } catch { } vo = null; bg('amb', 1, .5); bg('music', 1, .5); } }
let mi = 0, mt = 0, ms = null; export function music(now) { if (!ac || ms || now < mt) return; const L = ['m_drift', 'm_wonder'].filter(n => have.has(n)); if (!L.length || !vol.music) return; const n = L[mi % L.length]; if (!get(n)) return; mi++; ms = play(n, .62, 1, 'music'); if (ms) ms.onended = () => { ms = null; mt = now + 160; }; mt = now + 160; }
export function musicOff() { if (ms) { try { ms.stop(); } catch { } } }
export const graph = () => ({ ac, master, out: last });
export const out = (k = 'sfx') => ac && { ac, to: bus[k] };
// one struck bell: a note, a fifth above it and a ring, dying away
function bell(o, f, at, len, v) { for (const [m, k] of [[1, 1], [1.5, .35], [2.76, .16]]) { const s = o.ac.createOscillator(), g = o.ac.createGain(); s.frequency.value = f * m; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * k, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + len / m ** .5); s.connect(g); g.connect(o.to); s.start(at); s.stop(at + len + .1); } }
// somebody joined: a low thump, four bells going up, and a shimmer on top
export function chime() {
  const o = out(); if (!o) return false; const t = o.ac.currentTime + .02;
  const th = o.ac.createOscillator(), tg = o.ac.createGain(); th.frequency.setValueAtTime(160, t); th.frequency.exponentialRampToValueAtTime(48, t + .22); tg.gain.setValueAtTime(.55, t); tg.gain.exponentialRampToValueAtTime(.001, t + .35); th.connect(tg); tg.connect(o.to); th.start(t); th.stop(t + .4);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(o, f, t + .05 + i * .075, i === 3 ? 1.5 : .55, .2)); for (let i = 0; i < 6; i++) bell(o, 2093 * [1, 1.25, 1.5, 2][i % 4], t + .36 + i * .055, .5, .035); return true;
}
// the sound of great speed, made here: a low chord that climbs as you go faster, air rushing past it, and a slow throb. v: 0 to 1
let wp = null, wv = 0; export function warp(v) {
  if (!ac || (!wp && v < .06)) return; const t = ac.currentTime;
  if (!wp) {
    const g = ac.createGain(), lp = ac.createBiquadFilter(), bp = ac.createBiquadFilter(), ng = ac.createGain(), b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0), n = ac.createBufferSource(), lfo = ac.createOscillator(), lg2 = ac.createGain(), sg = ac.createGain(), sub = ac.createOscillator(), pan = ac.createStereoPanner(), pl = ac.createOscillator(), pg = ac.createGain(); let q = 0; for (let i = 0; i < d.length; i++) { q = q * .6 + (Math.random() * 2 - 1) * .4; d[i] = q; }
    g.gain.value = 0; lp.type = 'lowpass'; lp.Q.value = 5; bp.type = 'bandpass'; bp.Q.value = .8; n.buffer = b; n.loop = true; n.connect(bp); bp.connect(ng); ng.connect(pan); pan.connect(g); pl.frequency.value = .23; pg.gain.value = .55; pl.connect(pg); pg.connect(pan.pan); lfo.frequency.value = 2; lg2.gain.value = .25; sg.gain.value = .75; lfo.connect(lg2); lg2.connect(sg.gain); sub.connect(sg); sg.connect(g); lp.connect(g); g.connect(bus.sfx);
    const os = [1, 1.004, 1.498, 2.003, 3.01].map((m, i) => { const o = ac.createOscillator(), a = ac.createGain(); o.type = i < 3 ? 'sawtooth' : 'triangle'; a.gain.value = [.2, .2, .11, .12, .07][i]; o.connect(a); a.connect(lp); o.start(); return [o, m]; }); for (const o of [n, lfo, pl, sub]) o.start(); wp = { g, lp, bp, ng, os, lfo, sub };
  }
  const f = 46 * 2 ** (v * 1.6), S = (p, x, k = .12) => p.setTargetAtTime(x, t, k); for (const [o, m] of wp.os) S(o.frequency, f * m); S(wp.sub.frequency, 34 + v * 22); S(wp.lp.frequency, 130 + v * v * 2300); S(wp.bp.frequency, 260 + v * v * 3400); S(wp.ng.gain, .1 + v * 1.1); S(wp.lfo.frequency, 1.5 + v * 7); S(wp.g.gain, v < .05 ? 0 : Math.min(1, v * 1.15) ** 1.4 * .26, v < wv ? .3 : .12);
  if (wv < .62 && v >= .62) jump(1); else if (wv > .5 && v <= .5) jump(0); wv = v;
}
export const warping = () => wp ? { gain: wp.g.gain.value, pitch: wp.os[0][0].frequency.value } : null;
function jump(up) {                                          // the moment you break through, and the moment you drop back out
  const t = ac.currentTime + .01, o = ac.createOscillator(), g = ac.createGain(), n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), d = b.getChannelData(0), f = ac.createBiquadFilter(), ng = ac.createGain(); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  o.frequency.setValueAtTime(up ? 150 : 90, t); o.frequency.exponentialRampToValueAtTime(up ? 30 : 38, t + .9); g.gain.setValueAtTime(up ? .8 : .45, t); g.gain.exponentialRampToValueAtTime(.001, t + 1.1); o.connect(g); g.connect(bus.sfx); o.start(t); o.stop(t + 1.2); n.buffer = b; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(up ? 300 : 4200, t); f.frequency.exponentialRampToValueAtTime(up ? 5200 : 240, t + .7); ng.gain.setValueAtTime(.001, t); ng.gain.linearRampToValueAtTime(up ? .4 : .3, t + .12); ng.gain.exponentialRampToValueAtTime(.001, t + .95); n.connect(f); f.connect(ng); ng.connect(bus.sfx); n.start(t);
}
// turbo, soft and wide: a warm bloom as it lights, a humming chord with air streaming past and a shimmer that climbs for as long as you hold it, and a long breath out when you let go. The hyperdrive recording (boost) runs underneath
export function turboRig(ac, out) {
  const sr = ac.sampleRate, noise = (sec, fn) => { const b = ac.createBuffer(1, sr * sec, sr), d = b.getChannelData(0); for (let i = 0, q = 0; i < d.length; i++) { q = fn(Math.random() * 2 - 1, q); d[i] = q; } return b; }, white = noise(3, w => w), brown = noise(4, (w, q) => (q + w * .02) / 1.02);
  const G = v => { const g = ac.createGain(); g.gain.value = v; return g; }, filt = (type, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }, chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[0]; };
  const src = buffer => { const s = ac.createBufferSource(); s.buffer = buffer; s.loop = true; s.start(); return s; }, osc = (type, f) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(); return o; };
  const g = G(0); g.connect(out);
  chain(src(brown), filt('lowpass', 190), G(1.5), g);                                                     // a soft weight underneath
  const air = filt('bandpass', 800, .5), sway = G(260); chain(osc('sine', .21), sway, air.frequency); chain(src(white), air, G(.11), g);   // air streaming by, swaying
  const pad = filt('lowpass', 900); pad.connect(g); const notes = [110, 110.6, 164.8, 220.7, 277.2].map((f, i) => { const o = osc(i < 2 ? 'triangle' : 'sine', f), a = G([.13, .11, .085, .06, .04][i]), l = G(.022); chain(o, a, pad); chain(osc('sine', .11 + i * .07), l, a.gain); return [o, f]; });   // a chord that breathes
  const shine = G(0), s1 = osc('sine', 660), s2 = osc('sine', 990.8), wob = G(5); chain(osc('sine', 4.3), wob, s1.frequency); s1.connect(shine); chain(s2, G(.5), shine); shine.connect(g);   // the shimmer
  const burst = (t, len, type, f0, f1, v) => { const s = ac.createBufferSource(), f = filt(type, f0, .6), e = G(0); s.buffer = white; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); e.gain.setValueAtTime(.001, t); e.gain.linearRampToValueAtTime(v, t + len * .25); e.gain.exponentialRampToValueAtTime(.001, t + len); chain(s, f, e, out); s.start(t); s.stop(t + len + .05); };
  const to = (p, x, t, k) => { p.cancelScheduledValues(t); p.setTargetAtTime(x, t, k); };
  return {
    set(v, t) { g.gain.setTargetAtTime(v * .36, t, .18); },
    on(t) {
      const o = ac.createOscillator(), e = G(0); o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(41, t + .8); e.gain.setValueAtTime(.001, t); e.gain.linearRampToValueAtTime(.34, t + .05); e.gain.exponentialRampToValueAtTime(.001, t + 1.1); chain(o, e, out); o.start(t); o.stop(t + 1.2);
      burst(t, 1.2, 'bandpass', 260, 2400, .16);
      for (const [p, f] of [[s1.frequency, 660], [s2.frequency, 990.8]]) { p.cancelScheduledValues(t); p.setValueAtTime(f * .5, t); p.setTargetAtTime(f, t + .02, 1.1); } to(shine.gain, .045, t, 1.2); for (const [o2, f] of notes) { to(o2.frequency, f * 1.122, t, 3.5); }
    },
    off(t) {
      to(s1.frequency, 300, t, .5); to(s2.frequency, 450, t, .5); to(shine.gain, 0, t, .45); for (const [o2, f] of notes) to(o2.frequency, f, t, .5);
      burst(t, 1.3, 'lowpass', 2400, 300, .12);
    },
  };
}
let tb = null, tbOn = false, tbPeak = 0, tbWas = 0; export function turbo(v) {   // called every frame with how hard the turbo is pushing, 0 to 1
  if (!ac || (!tb && v < .05)) return; const t = ac.currentTime; tb ||= turboRig(ac, bus.sfx); tb.set(v, t); loop('boost', v * .55, .94 + v * .1);
  if (!tbOn && v > .06 && v > tbWas) { tbOn = true; tbPeak = v; tb.on(t + .01); } else if (tbOn) { tbPeak = Math.max(tbPeak, v); if (v < tbPeak - .12 || v < .02) { tbOn = false; tb.off(t + .01); } } tbWas = v;
}
export const turboing = () => tb ? { on: tbOn, level: tbWas } : null;
// the sound of the place (cores/index.js): everything on the sfx bus can be given a room (an echo made here, not downloaded) or muffled
let mf = null, rv = null; const ROOMS = { cavernous: [3.4, 2.6, .25, 0], metallic: [2.2, 3.2, .8, 37], underwater: [1.8, 3, .08, 0], crystalline: [2.8, 3, .95, 11], cathedral: [4.6, 2.4, .45, 0] };     // seconds, how fast it dies, brightness, ring
const through = () => { if (mf) return; mf = ac.createBiquadFilter(); mf.type = 'lowpass'; mf.frequency.value = 20000; bus.sfx.disconnect(); bus.sfx.connect(mf); mf.connect(master); };
function impulse(kind) { const [len, fall, bright, ring] = ROOMS[kind] || ROOMS.cavernous, n = ac.sampleRate * len | 0, b = ac.createBuffer(2, n, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let q = 0; for (let i = 0; i < n; i++) { q += (Math.random() * 2 - 1 - q) * bright; d[i] = q * Math.pow(1 - i / n, fall) * (i < ac.sampleRate * .02 ? 0 : .6) / Math.sqrt(bright); } if (ring) for (let k = ring * 7 + c * 5; k < n; k++) d[k] += d[k - ring * 7 - c * 5] * .55; } return b; }
export function room(kind, wet = .3) { if (!ac) return; through(); if (!rv) { if (!kind) return; rv = { c: ac.createConvolver(), g: ac.createGain(), kind: '', ir: {} }; rv.g.gain.value = 0; mf.connect(rv.c); rv.c.connect(rv.g); rv.g.connect(master); } if (kind && kind !== rv.kind) { rv.kind = kind; rv.c.buffer = rv.ir[kind] ||= impulse(kind); } rv.g.gain.setTargetAtTime(kind ? wet : 0, ac.currentTime, .4); }
export const muffle = k => { if (!ac) return; through(); mf.frequency.setTargetAtTime(k ? 750 : 20000, ac.currentTime, .25); };
export const helmet = on => { if (ac) bus.helm.frequency.setTargetAtTime(on ? 900 : 20000, ac.currentTime, .3); };
// under the sea: a slow, wide chord that swells and fades note by note, and the rumble of deep water. on: 0 or 1
let dp = null; export function deep(on) {
  if (!ac || (!dp && !on)) return; const t = ac.currentTime;
  if (!dp) {
    const g = ac.createGain(), b = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = b.getChannelData(0), n = ac.createBufferSource(), lp = ac.createBiquadFilter(), ng = ac.createGain(); let q = 0; for (let i = 0; i < d.length; i++) { q = q * .985 + (Math.random() * 2 - 1) * .015; d[i] = q * 6; } g.gain.value = 0; n.buffer = b; n.loop = true; lp.type = 'lowpass'; lp.frequency.value = 240; ng.gain.value = .5; n.connect(lp); lp.connect(ng); ng.connect(g); n.start();
    [110, 164.81, 220, 277.18, 329.63, 415.3, 493.88].forEach((f, i) => { const a = ac.createGain(), l = ac.createOscillator(), lg3 = ac.createGain(), pn = ac.createStereoPanner(); a.gain.value = .032; l.frequency.value = .031 + i * .013; lg3.gain.value = .03; l.connect(lg3); lg3.connect(a.gain); pn.pan.value = (i % 2 ? 1 : -1) * i * .13; for (const m of [1, 1.0035]) { const o = ac.createOscillator(); o.type = i < 3 ? 'triangle' : 'sine'; o.frequency.value = f * m; o.connect(a); o.start(); } a.connect(pn); pn.connect(g); l.start(); }); g.connect(bus.amb); dp = { g, v: 0 };
  }
  if (dp.v !== on) { dp.v = on; dp.g.gain.setTargetAtTime(on ? .8 : 0, t, on ? 1.6 : .35); }
}
// glass: a burst of bright noise and a handful of falling, ringing bits. v: how loud, big: how much of it
// the alarm of a parked car somebody jumped on: two notes, over and over
export function alarm(v = 1) { if (!ac || v < .02) return; const t = ac.currentTime + .15, g = ac.createGain(), f = ac.createBiquadFilter(), k = Math.floor(Math.random() * 3), n = 4.6; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .8; g.gain.value = 0; const o = ac.createOscillator(); o.type = k ? 'square' : 'sawtooth'; for (let i = 0; i < n / .32; i++) { const s = t + i * .32; o.frequency.setValueAtTime(k === 2 ? 620 : i & 1 ? 760 : 980, s); g.gain.setValueAtTime(k === 2 && i & 1 ? 0 : .16 * v, s); } g.gain.setValueAtTime(0, t + n); o.connect(f).connect(g).connect(bus.sfx); o.start(t); o.stop(t + n + .1); }
// jets passing low, for the air strike
export function flyover(v = 1) { if (!ac || v < .02) return; const t = ac.currentTime, L = 3.4, b = ac.createBuffer(1, ac.sampleRate * L | 0, ac.sampleRate), d = b.getChannelData(0); let q = 0; for (let i = 0; i < d.length; i++) { q = q * .86 + (Math.random() * 2 - 1) * .14; d[i] = q * 3; } const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; f.type = 'bandpass'; f.Q.value = .7; f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(2600, t + 1.3); f.frequency.exponentialRampToValueAtTime(260, t + L); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1.1 * v, t + 1.35); g.gain.exponentialRampToValueAtTime(.001, t + L); n.connect(f).connect(g).connect(bus.sfx); n.start(t); }
export function shatter(v = 1, big = 1) { if (!ac || v < .01) return; const t = ac.currentTime + .005, L = .5 + big * .5, b = ac.createBuffer(1, ac.sampleRate * L | 0, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const k = i / d.length; d[i] = (Math.random() * 2 - 1) * (Math.exp(-k * 26) + (Math.random() < .012 * (1 - k) ? 1.2 : 0) * Math.exp(-k * 3)); } const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = b; n.playbackRate.value = .85 + Math.random() * .4; f.type = 'highpass'; f.frequency.value = 2300; g.gain.value = .5 * v; n.connect(f).connect(g).connect(bus.sfx); n.start(t); for (let i = 0; i < 5 + big * 4; i++) { const o = ac.createOscillator(), q = ac.createGain(), s = t + .02 + Math.random() ** 1.6 * L * .8; o.frequency.value = 2400 + Math.random() * 5200; q.gain.setValueAtTime(0, s); q.gain.linearRampToValueAtTime(.05 * v, s + .002); q.gain.exponentialRampToValueAtTime(.0001, s + .06 + Math.random() * .12); o.connect(q).connect(bus.sfx); o.start(s); o.stop(s + .25); } }
export const deepOn = () => dp ? dp.g.gain.value : 0;
export function splash(v = 1) { if (!ac) return; const t = ac.currentTime + .01, n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * 1.6, ac.sampleRate), d = b.getChannelData(0), f = ac.createBiquadFilter(), g = ac.createGain(); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; n.buffer = b; f.type = 'lowpass'; f.frequency.setValueAtTime(5200, t); f.frequency.exponentialRampToValueAtTime(260, t + 1.2); g.gain.setValueAtTime(.001, t); g.gain.linearRampToValueAtTime(.6 * v, t + .03); g.gain.exponentialRampToValueAtTime(.001, t + 1.5); n.connect(f); f.connect(g); g.connect(bus.sfx); n.start(t); }
