// audio.js v1.1 - soft, deep, never loud. Loops crossfade with themselves so there are no seams.
let ac = null, master, bus = {}, buf = {}, have = new Set(), loops = {}, want = {}; // levels the player sets in the SOUND panel, 0 to 1, remembered on this device
export const lev = { master: .8, music: .45, sfx: .85, amb: .85, voice: .3 }; try { const o = JSON.parse(localStorage.getItem('axle.snd') || '{}'); if (!o.v) delete o.voice; for (const k in lev) if (typeof o[k] === 'number') lev[k] = Math.max(0, Math.min(1, o[k])); } catch { }
const duck = { amb: 1, music: 1 }, lg = k => (k === 'voice' ? lev.voice : k in lev ? (lev[k] / { music: .8, sfx: .85, amb: .85, voice: .9, master: .8 }[k]) ** 1.7 : 1) * (duck[k] ?? 1);
export function setLevel(k, v) { lev[k] = Math.max(0, Math.min(1, v)); try { localStorage.setItem('axle.snd', JSON.stringify({ ...lev, v: 2 })); } catch { } sync(); }
const bg = (k, d, t) => { duck[k] = d; bus[k].gain.setTargetAtTime(lg(k), ac.currentTime, t); };
export const vol = { master: .75, voice: true, music: true, muted: false, narr: false };     // narr: the spoken narrator, off until N asks for it
export async function start() {
  if (ac) { ac.resume(); return; } ac = new (window.AudioContext || window.webkitAudioContext)(); const lim = ac.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.release.value = .3; master = ac.createGain(); master.gain.value = 0; master.connect(lim); lim.connect(ac.destination); master.gain.linearRampToValueAtTime(vol.muted ? 0 : vol.master * lg('master'), ac.currentTime + 2.5);
  for (const k of ['sfx', 'amb', 'voice', 'music']) { bus[k] = ac.createGain(); bus[k].gain.value = lg(k); bus[k].connect(master); } bus.helm = ac.createBiquadFilter(); bus.helm.type = 'lowpass'; bus.helm.frequency.value = 20000; bus.helm.connect(bus.sfx);
  try { have = new Set(await fetch('snd/index.json?v=1.7.0').then(r => r.json())); } catch { } for (const k of ['engine', 'cabin', 'space', 'boost', 'ignite', 'click', 'ping', 'lock', 'cut', 'join', 'leave', 'impact', 'bounce1', 'bounce2', 'bump', 'chirp', 'skid', 'burnout', 'spin', 'crumble', 'clang']) get(k);
}
function get(n) { if (!have.has(n)) return null; if (buf[n] === undefined) { buf[n] = null; fetch(`snd/${n}.mp3`).then(r => r.arrayBuffer()).then(b => ac.decodeAudioData(b)).then(b => buf[n] = b).catch(() => { }); } return buf[n]; }
export const sync = () => { if (!master) return; master.gain.setTargetAtTime(vol.muted ? 0 : vol.master * lg('master'), ac.currentTime, .15); for (const k of ['sfx', 'amb', 'voice', 'music']) bus[k].gain.setTargetAtTime(lg(k), ac.currentTime, .12); };
export const preload = L => { if (ac) for (const n of L) get(n); };
export function play(n, v = 1, rate = 1, b = 'sfx') { if (!ac) return; const x = get(n); if (!x) { if (have.has(n)) setTimeout(() => { if (buf[n]) play(n, v, rate, b); }, 350); return; } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = x; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(bus[b]); s.start(); return s; }
export function loop(n, v, rate = 1) { want[n] = [v, rate]; }                    // called every frame with the wanted level
export function tick() {
  if (!ac) return; const t = ac.currentTime; for (const n in want) {
    const [v, r] = want[n]; let L = loops[n]; if (!L) { if (v < .004) continue; const x = get(n); if (!x) continue; const g = ac.createGain(); g.gain.value = 0; g.connect(bus.amb); L = loops[n] = { g, x, next: 0, src: [], r: 1 }; } if (Math.abs(L.r - r) > .004) { L.r += (r - L.r) * .08; for (const s of L.src) s.playbackRate.setTargetAtTime(L.r, t, .1); }
    L.g.gain.setTargetAtTime(v, t, .35); if (v < .004 && t > L.next) continue; const F = Math.min(1.2, L.x.duration * .2); if (t > L.next - .15) { const s = ac.createBufferSource(), e = ac.createGain(), d = L.x.duration / L.r, a = Math.max(t, L.next); s.buffer = L.x; s.playbackRate.value = L.r; e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(1, a + F); e.gain.setValueAtTime(1, a + Math.max(F, d - F)); e.gain.linearRampToValueAtTime(0, a + d); s.connect(e); e.connect(L.g); s.start(a); s.stop(a + d + .05); L.src.push(s); s.onended = () => L.src.splice(L.src.indexOf(s), 1); L.next = a + d - F; }
  }
}
let vo = null, vq = null; export function say(n, delay = 0) { if (!ac || !vol.voice || !vol.narr || !have.has('v_' + n)) return false; clearTimeout(vq); vq = setTimeout(() => { hush(); const go = k => { const x = get('v_' + n); if (!x) { if (k < 20) vq = setTimeout(() => go(k + 1), 200); return; } vo = play('v_' + n, 1, 1, 'voice'); bg('amb', .55, .3); bg('music', .5, .3); const me = vo; vo.onended = () => { if (vo === me) { vo = null; bg('amb', 1, .8); bg('music', 1, .8); } }; }; go(0); }, delay); return true; }
export function hush() { if (vo) { try { vo.stop(); } catch { } vo = null; bg('amb', 1, .5); bg('music', 1, .5); } }
let mi = 0, mt = 0, ms = null; export function music(now) { if (!ac || ms || now < mt) return; const L = ['m_drift', 'm_wonder'].filter(n => have.has(n)); if (!L.length || !vol.music) return; const n = L[mi % L.length]; if (!get(n)) return; mi++; ms = play(n, .62, 1, 'music'); if (ms) ms.onended = () => { ms = null; mt = now + 160; }; mt = now + 160; }
export function musicOff() { if (ms) { try { ms.stop(); } catch { } } }
export const graph = () => ({ ac, master });
export const out = (k = 'sfx') => ac && { ac, to: bus[k] };
// one struck bell: a note, a fifth above it and a ring, dying away
function bell(o, f, at, len, v) { for (const [m, k] of [[1, 1], [1.5, .35], [2.76, .16]]) { const s = o.ac.createOscillator(), g = o.ac.createGain(); s.frequency.value = f * m; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v * k, at + .008); g.gain.exponentialRampToValueAtTime(.001, at + len / m ** .5); s.connect(g); g.connect(o.to); s.start(at); s.stop(at + len + .1); } }
// somebody joined: a low thump, four bells going up, and a shimmer on top
export function chime() {
  const o = out(); if (!o) return false; const t = o.ac.currentTime + .02;
  const th = o.ac.createOscillator(), tg = o.ac.createGain(); th.frequency.setValueAtTime(160, t); th.frequency.exponentialRampToValueAtTime(48, t + .22); tg.gain.setValueAtTime(.55, t); tg.gain.exponentialRampToValueAtTime(.001, t + .35); th.connect(tg); tg.connect(o.to); th.start(t); th.stop(t + .4);
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(o, f, t + .05 + i * .075, i === 3 ? 1.5 : .55, .2)); for (let i = 0; i < 6; i++) bell(o, 2093 * [1, 1.25, 1.5, 2][i % 4], t + .36 + i * .055, .5, .035); return true;
}
export const helmet = on => { if (ac) bus.helm.frequency.setTargetAtTime(on ? 900 : 20000, ac.currentTime, .3); };
