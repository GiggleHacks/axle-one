// soundfx.js v1.0 - the recorded sounds of the streets of Earth (public/snd/s_*.mp3, made by tools/make_street_sounds.mjs). Each has a place: it comes from a side, gets softer and duller with distance, and a far bang arrives late. at() plays one, hum() keeps one going as long as it is called every frame.
import * as THREE from 'three'; import * as M from './main.js'; import { S, low } from './main.js'; import * as snd from './audio.js';
export const forget = () => { log.length = 0; };
const V = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), takes = new Map(), last = new Map(), loops = new Map(), made = new Map(); let live = 0, honk = 0, load = null, lt = 0;
export const seen = () => ({ live, loops: [...loops.values()].filter(L => L.v > .003).map(L => L.name), log: log.slice(-40), waiting: load ? load.length : -1 }); const log = [];
const list = n => { let L = takes.get(n); if (L) return L; const have = snd.names(); if (!have.size) return []; L = have.has('s_' + n) ? ['s_' + n] : [1, 2, 3, 4].map(i => 's_' + n + i).filter(x => have.has(x)); takes.set(n, L); return L; };
const side = p => { t1.copy(p).sub(M.camF); if (S.F.rot) t1.applyQuaternion(S.F.b.q); t2.set(1, 0, 0).applyQuaternion(M.cam.quaternion); const d = t1.length() * 1000; return d < 1.5 ? 0 : t1.normalize().dot(t2) * .8 * Math.min(1, d / 6); };
// k: metres at which it is half as loud. late: a blast far away is seen first
export function at(n, p, v = 1, k = 40, pitch = 1, late) {
  const o = snd.out('sfx'), L = list(n); if (!o || !L.length) return false; const d = p ? p.distanceTo(M.focus) * 1000 : 0, g = v / (1 + (d / k) ** 1.5); if (g < .012) return true; const now = o.ac.currentTime; if (now - (last.get(n) ?? -1) < .045 || live > (low ? 14 : 30) && g < .3) return true;
  let i = Math.floor(R() * L.length); if (L.length > 1 && L[i] === last.get(n + '#')) i = (i + 1) % L.length; const b = snd.buffer(L[i]); if (!b) return false; last.set(n, now); last.set(n + '#', L[i]); log.push(n); if (log.length > 200) log.splice(0, 100);
  const s = o.ac.createBufferSource(), a = o.ac.createGain(), f = o.ac.createBiquadFilter(), c = o.ac.createStereoPanner(); s.buffer = b; s.playbackRate.value = pitch * (.96 + R() * .08); a.gain.value = g; f.type = 'lowpass'; f.frequency.value = dull(d); c.pan.value = p ? clamp(side(p), -1, 1) : 0; s.connect(f); f.connect(a); a.connect(c); c.connect(o.to); s.start(now + (late && d > 50 ? Math.min(1.2, d / 343) : 0)); live++; s.onended = () => { live--; c.disconnect(); }; return true;
}
const dull = d => clamp(20000 / (1 + (d / 70) ** 1.4), 700, 20000);
// a loop without a seam: its end is laid over its beginning
function ring(ac, n, b) { let r = made.get(n); if (r) return r; const sr = b.sampleRate, a = Math.floor(sr * .06), e = b.length - Math.floor(sr * .06), x = Math.floor(Math.min(.4, b.duration * .1) * sr), len = e - a - x; r = ac.createBuffer(1, len, sr); const s = b.getChannelData(0), d = r.getChannelData(0); for (let i = 0; i < len; i++) d[i] = s[a + i]; for (let i = 0; i < x; i++) { const k = i / x; d[i] = s[a + i] * Math.sqrt(k) + s[a + len + i] * Math.sqrt(1 - k); } made.set(n, r); return r; }
// id: one voice of its own. p: where, null: around you
export function hum(id, n, p, v, rate = 1, k = 40, bus = 'sfx', cut = 2e4) {          // cut: how dull it is, in hertz, when something stands between
  const o = snd.out(bus); if (!o) return; let L = loops.get(id); const d = p ? p.distanceTo(M.focus) * 1000 : 0, g = v / (1 + (d / k) ** 1.5); if (!L && g < .012) return; if (L && L.name !== n) { stop(id, L); L = null; } const now = o.ac.currentTime;
  if (!L) { if (loops.size > (low ? 10 : 18)) return; const nm = list(n)[0], b = nm && snd.buffer(nm); if (!b) return; const s = o.ac.createBufferSource(), a = o.ac.createGain(), f = o.ac.createBiquadFilter(), c = o.ac.createStereoPanner(); s.buffer = ring(o.ac, nm, b); s.loop = true; a.gain.value = 0; f.type = 'lowpass'; s.connect(f); f.connect(a); a.connect(c); c.connect(o.to); s.start(0, R() * s.buffer.duration); L = { name: n, s, a, f, c, v: 0, d, dp: 0 }; loops.set(id, L); }
  const dt = Math.max(.001, S.time - (L.t ?? S.time - .016)); if (p && L.t !== undefined && dt < .2) { const w = clamp((d - L.d) / dt, -160, 160); L.dp += (w - L.dp) * Math.min(1, dt * 5); } L.d = d; L.t = S.time; L.v = g; L.seen = now; L.a.gain.setTargetAtTime(g, now, .08); L.s.playbackRate.setTargetAtTime(rate * clamp(1 - L.dp / 343, .8, 1.25), now, .06); L.f.frequency.setTargetAtTime(Math.min(cut, dull(d)), now, .1); L.c.pan.setTargetAtTime(p ? clamp(side(p), -1, 1) : 0, now, .08);
}
function stop(id, L) { const t = snd.out()?.ac.currentTime ?? 0; L.a.gain.setTargetAtTime(0, t, .07); L.s.stop(t + .5); L.s.onended = () => L.c.disconnect(); loops.delete(id); }
// on: we are among the streets. Everything is fetched then, a few at a time
export function tick(dt, on) { const o = snd.out(); if (!o) return; const now = o.ac.currentTime; for (const [id, L] of loops) if (now - L.seen > .25) stop(id, L); if (!on) return; if (!load) { const h = snd.names(); if (!h.size) return; load = [...h].filter(n => n.startsWith('s_')); } if (load.length && (lt -= dt) < 0) { lt = .12; for (const n of load.splice(0, 3)) snd.buffer(n); } }
// names the made sounds had (calls.js), and which recording takes their place
export function instead(name, p, v, k, pitch) {
  const f = pitch > 1; switch (name) {
    case 'glass': return at('glass', p, v * 1.5, k); case 'scream': return at(f ? 'scream_f' : 'scream_m', p, v, k); case 'hey': return at(f ? 'hey_f' : 'hey_m', p, v * 1.2, k); case 'hello': return at(f ? 'hi_f' : 'hi_m', p, v * 1.1, k);
    case 'horn': { const mine = S.car && p.distanceToSquared(S.car.p) < 1e-10; if (!mine) { if (S.time < honk) return true; honk = S.time + 1.6 + R() * 3.4; } return at(pitch < .8 ? 'horn_truck' : pitch > 1.4 ? 'horn_bike' : R() < .7 ? 'horn_a' : 'horn_b', p, v * 1.1, k, clamp(pitch, .9, 1.12)); } case 'pain': return at(f ? 'pain_f' : 'pain_m', p, v * 1.1, k); case 'flap': return at('flap', p, v * 1.2, k); case 'bark': return at('bark', p, v, k, pitch); case 'yelp': return at('yelp', p, v, k);
  } return false;
}
