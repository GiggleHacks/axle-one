// radar.js v1.0 - the round screen that says you are not alone: what is near, which way, and a soft ping when something new shows up. Beacons blink on it, and signals.
import { S, mpx, cam } from './main.js'; import * as M from './main.js'; import { call } from './calls.js'; import * as snd from './audio.js';
import * as THREE from 'three'; import { B } from './build.js'; import { AN } from './anomalies.js'; import { NE } from './nest.js'; import * as SI from './signals.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), fw = new V(), rt = new V(), up = new V(), N = 160;
let box, cv, cx, line, ban, known = new Map(), banT = 0, tickAt = 0, drawAt = 0, quietAt = 0, alarmAt = 0; const scared = new WeakSet();
export const rare = o => !!o && typeof o === 'object' && !o.nest && !o.wave && !o.pack && !!(o.alien && (o.def?.hab === 'ultra_rare' || o.def?.role === 'boss'));          // the ones that set off the creepy alarm. Not in the middle of a wave
export function init() {
  const css = document.createElement('style'); css.textContent = `#radar{position:fixed;right:14px;bottom:96px;width:142px;z-index:3;pointer-events:none;display:none;text-align:center;font:700 10px "JetBrains Mono",monospace;letter-spacing:.14em;color:#6fd8a0;text-shadow:0 1px 3px #000}
#radar canvas{width:142px;height:142px;display:block}#radar.hot{color:#ff6a5a}
/* never over the numbers: above the world card when that is showing, beside it on a short window */
body:not(.touch):not(.out):has(#card:not(.off)) #radar{bottom:calc(var(--pad) + 256px)}
@media(max-height:640px){body:not(.touch):not(.out):has(#card:not(.off)) #radar{right:calc(var(--pad) + 242px);bottom:96px}}
#contact{position:fixed;left:50%;top:57%;transform:translateX(-50%);z-index:5;pointer-events:none;opacity:0;text-align:center;font:800 17px "JetBrains Mono",monospace;letter-spacing:.24em;color:#ff5a4a;text-shadow:0 0 14px rgba(255,40,20,.8),0 1px 3px #000;white-space:nowrap}#contact small{display:block;font-size:11px;letter-spacing:.2em;color:#ffb0a0;margin-top:3px}
#dread{position:fixed;inset:0;pointer-events:none;z-index:1;opacity:0;background:radial-gradient(ellipse at center,transparent 34%,rgba(0,0,0,.8) 100%)}
body.touch #radar{right:auto;left:50%;transform:translateX(-50%);bottom:auto;top:54px;width:92px}body.touch #radar canvas{width:92px;height:92px}
@media(max-width:700px){body.touch #radar{left:auto;right:10px;transform:none;top:250px}body.touch:has(#card.open) #radar{visibility:hidden}}`;
  document.head.append(css);
  box = Object.assign(document.createElement('div'), { id: 'radar' }); cv = document.createElement('canvas'); cv.width = cv.height = N * 2; cx = cv.getContext('2d'); line = document.createElement('div'); box.append(cv, line); ban = Object.assign(document.createElement('div'), { id: 'contact' }); document.body.append(box, ban);
}
// everything that could be out there: [key, position km, kind]. kind 0 harmless, 1 something, 2 a person
function contacts() {
  const L = []; for (const o of mpx.drones()) if (!o.dead && !o.fish && !o.jel && !(o.person && !o.person.cop) && !o.dog && !o.skull) L.push([o, o.foot || o.p, o.tame && !o.cop ? 0 : 1]);
  for (const o of mpx.foot(null)) L.push(['p' + o.id, o.p, 2]); for (const h of mpx.hulls()) if (h.id && !h.me) L.push(['s' + h.id, h.p, 2]); return L;
}
const where = (x, y) => { const a = Math.atan2(x, y), k = Math.abs(a); return k < .8 ? 'AHEAD' : k > 2.35 ? 'BEHIND YOU' : a > 0 ? 'TO YOUR RIGHT' : 'TO YOUR LEFT'; };
export function update(dt) {
  if (!box) return; const out = S.mode === 'WALK' || S.mode === 'EVA', playing = (out || S.mode === 'FLY' || S.mode === 'LANDED') && !S.dead && S.ui !== false;
  banT -= dt; ban.style.opacity = banT > 0 ? Math.min(1, banT * 1.5) * (.75 + .25 * Math.sin(S.time * 14)) : 0;
  const L = playing ? contacts() : [], range = out ? 90 : 450, e = out ? S.man.pos : S.pos, near = S.nav && S.F.b === S.nav && S.navAlt < 2;
  up.copy(e).normalize(); fw.set(0, 0, -1).applyQuaternion(cam.quaternion); if (S.F.rot) fw.applyQuaternion(S.F.b.qInv); fw.addScaledVector(up, -fw.dot(up)); if (fw.lengthSq() < 1e-8) fw.copy(S.man.h); fw.normalize(); rt.crossVectors(fw, up);
  const seen = []; let closest = 1e9;
  for (const [key, p, kind] of L) {
    const d = t1.copy(p).sub(e).length() * 1000, odd = rare(key); if (d > (odd ? range * 2.2 : range)) continue; t1.multiplyScalar(1000); const x = t1.dot(rt), y = t1.dot(fw); seen.push([x, y, d, odd ? 3 : kind]); if (kind === 1 || odd) closest = Math.min(closest, d);
    if (odd && !scared.has(key) && S.time > alarmAt) { scared.add(key); alarmAt = S.time + 9; quietAt = S.time + 4; known.set(key, S.time); snd.play('rare_alert', 1); banT = 3.6; ban.innerHTML = `SOMETHING RARE<small>${key.def?.name ? key.def.name + ' &middot; ' : ''}${Math.round(d)} m &middot; ${where(x, y)}</small>`; continue; }
    if (!known.has(key) && kind > 0 && !key?.cop && S.time > quietAt) { quietAt = S.time + 7; call('ping', kind === 2 ? .9 : .5, x / range); known.set(key, S.time); if (kind !== 2) continue; banT = 2.6; ban.innerHTML = `SOMEONE IS NEAR<small>${Math.round(d)} m &middot; ${where(x, y)}</small>`; }
    known.set(key, S.time);
  }
  // beacons, near or at the edge of the screen, and the blink of a signal
  const mark = []; if (playing && S.F.rot && S.navAlt < 60) { const put = (p, kind, k) => { const d = t1.copy(p).sub(e).length() * 1000; t1.multiplyScalar(1000); const x = t1.dot(rt), y = t1.dot(fw), l = Math.hypot(x, y) || 1; mark.push([x / l, y / l, Math.min(1, Math.sqrt(l / range)), kind, k, d]); }; for (const q of B.pieces) if (q.it.k === 'beacon') put(q.p, q.far ? 'far' : 'home', .35 + .65 * Math.max(0, Math.sin(S.time * 2.1)) ** 4); for (const [p, col, a] of SI.marks()) put(p, col, a); const b = AN.blip; if (b && S.time - b.t < 1.6) put(t2.copy(e).addScaledVector(b.to, b.km), 'sig', 1 - (S.time - b.t) / 1.6); const n = NE.blip; if (n && S.time - n.t < 1.6) put(t2.copy(e).addScaledVector(n.to, n.km), 'nest', 1 - (S.time - n.t) / 1.6); if (NE.run?.at) put(NE.run.at.p, 'nest', .8); }
  for (const [k, t] of known) if (S.time - t > 12) known.delete(k);
  if (closest < 24 && out && S.time > tickAt) { const k = closest / 24; tickAt = S.time + .18 + k * 1.3; call(closest < 6 ? 'heart' : 'tick', closest < 6 ? .8 : .5 - k * .3); }
  const show = playing && (seen.length > 0 || mark.length > 0 || (near && (out || S.mode === 'LANDED'))); box.style.display = show ? 'block' : 'none'; if (!show) return;
  box.classList.toggle('hot', closest < 24); const T = performance.now(); if (T < drawAt) return; drawAt = T + 30;          // thirty pictures a second are plenty, and the label is only touched when it changes: the browser lays the page out again each time
  const c = N, r = N - 6; cx.clearRect(0, 0, N * 2, N * 2); cx.fillStyle = 'rgba(3,18,12,.66)'; cx.beginPath(); cx.arc(c, c, r, 0, 7); cx.fill(); cx.strokeStyle = 'rgba(90,220,150,.5)'; cx.lineWidth = 2;
  for (const k of [1, .66, .33]) { cx.beginPath(); cx.arc(c, c, r * k, 0, 7); cx.stroke(); } cx.beginPath(); cx.moveTo(c, c - r); cx.lineTo(c, c + r); cx.moveTo(c - r, c); cx.lineTo(c + r, c); cx.strokeStyle = 'rgba(90,220,150,.22)'; cx.stroke();
  const a = S.time * 2.4, g = cx.createConicGradient(a - 1.571, c, c); g.addColorStop(0, 'rgba(90,255,170,0)'); g.addColorStop(.82, 'rgba(90,255,170,0)'); g.addColorStop(1, 'rgba(90,255,170,.4)'); cx.fillStyle = g; cx.beginPath(); cx.arc(c, c, r, 0, 7); cx.fill();
  for (const [x, y, d, kind] of seen) { const k = Math.min(1, Math.sqrt(d / range)) * r / Math.max(d, .001), X = c + x * k, Y = c - y * k; cx.fillStyle = kind === 0 ? '#8fe8b0' : kind === 2 ? '#ffffff' : kind === 3 ? '#c96bff' : '#ff4a3a'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 10; cx.beginPath(); cx.arc(X, Y, kind === 0 ? 4 : kind === 3 ? 8 + 3 * Math.sin(S.time * 9) : 6.5, 0, 7); cx.fill(); cx.shadowBlur = 0; }
  for (const [x, y, k, kind, a] of mark) { const X = c + x * k * (r - 5), Y = c - y * k * (r - 5); cx.globalAlpha = a; cx.strokeStyle = cx.fillStyle = kind === 'home' ? '#ff9a4c' : kind === 'far' ? '#7cc4ff' : kind === 'nest' ? '#ff5a3c' : kind[0] === '#' ? kind : '#cfe9ff'; cx.lineWidth = 3; cx.beginPath(); cx.arc(X, Y, 5, 0, 7); cx.fill(); cx.beginPath(); cx.arc(X, Y, 6 + 14 * (1 - a), 0, 7); cx.stroke(); cx.globalAlpha = 1; }
  cx.fillStyle = '#eaf5fc'; cx.beginPath(); cx.moveTo(c, c - 11); cx.lineTo(c + 7, c + 8); cx.lineTo(c - 7, c + 8); cx.closePath(); cx.fill();
  const t = seen.filter(s => s[3] > 0).length; const says = closest < 1e9 ? `${Math.round(closest)} m` : t ? `${t} CONTACT${t > 1 ? 'S' : ''}` : 'RADAR'; if (line.textContent !== says) line.textContent = says;
}
