// drillhook.js v1.0 - the way out of a deep hole: aim back at it and hold E. The drill head fires off your gun up the tunnel, opens into a hook at the rim and winches you out.
// Here: the aiming, the warning, and the cable you see. burrow.js moves you (ride)
import * as THREE from 'three';
import * as M from './main.js'; import { S, touch } from './main.js'; import * as BW from './burrow.js'; import * as EA from './earth.js'; import { shape, box, cyl, Pool } from './earth.js'; import { I } from './input.js'; import { binds, parts, keyName, label } from './cmd.js'; import * as snd from './audio.js';
const V = THREE.Vector3, Q = THREE.Quaternion, clamp = THREE.MathUtils.clamp, Y = new V(0, 1, 0), t1 = new V(), t2 = new V(), t3 = new V(), qa = new Q(), qb = new Q();
const HOLD = .8, TAP = .25, CONE = .83;          // seconds to fire, what still counts as a tap, how near the way out you must look (cos)
export const H = { aimed: false, charge: 0, press: -1, armed: 0, back: null, prev: null };          // press: how long the key has been down, -1: it is not ours
let ui, P, fallback = () => { }, shown = '', warmed = false;
// ---------------------------------------------------------------- aiming
const view = (m, up, o) => o.copy(m.h).multiplyScalar(Math.cos(m.pitch)).addScaledVector(up, Math.sin(m.pitch));
// looking back up your own tunnel, or steeply up
function aiming() {
  const m = S.man, up = t1.copy(m.pos).normalize(), L = BW.B.trail, to = L[Math.max(0, L.length - 4)]?.p, way = to && to.distanceTo(m.pos) > .0015 ? t2.copy(to).sub(m.pos).normalize() : up;
  return m.pitch > 1 || view(m, up, t3).dot(way) > CONE;
}
const down = () => [...I.k].some(c => { const b = binds.get(keyName(c)); return b && parts(b).includes('grapple'); });
// the hook key went down (app.js). True when it is ours: then it is not the flashlight or the small hook
export function press() { if (BW.B.rope) return true; if (!H.aimed) return false; H.press = 0; return true; }
// ---------------------------------------------------------------- firing
let was = null;          // what you had in your hands before the drill
export function fire() {
  if (!BW.canRope()) return false;
  const g = M.gun, had = { gun: S.gun, w: g.sp >= 0 ? M.GUNS.length + g.sp : g.want };
  S.gun = true; if (g.sp >= 0 || g.want !== BW.SAW) g.pick(BW.SAW);
  if (!BW.rope()) { BW.note('NO WAY OUT FROM HERE'); return false; }
  was = had; return true;
}
// burrow.js: the ride out has begun
export function launch() { H.charge = 0; H.press = -1; H.armed = 0; H.back = null; M.gun.vm?.kick(1.8, 0xff9a40, 22); EA.at('hook_fire', null, 1); snd.play('flag_warn', .7); S.shake = Math.max(S.shake, 1.2); }
// the head has arrived and bitten at the rim
export function bite(at) { const up = at.clone().normalize(); M.gun.S.spark(at.clone(), up.multiplyScalar(3), 26, 6); EA.at('hook_hit', null, 1); snd.play('land', .5, 1.5); S.shake = Math.max(S.shake, 1.4); }
export const winch = v => EA.hum('reel', 'hook_reel', null, .9, .9 + .8 * v);
// you are out: the hook lets go and comes home
export function release(at) { H.back = { t: 0, tip: at.clone() }; EA.at('hook_off', null, .9); }
function restore() { if (!was) return; const g = M.gun; if (was.w !== BW.SAW) g.pick(was.w); if (!was.gun) S.gun = false; was = null; }
// ---------------------------------------------------------------- what you see
const hand = o => M.gun.muzzle(o);
// the head: a drill bit while it flies, k 0 to 1: its claws come open and it is a hook
function head(p, dir, size, spin, k) {
  qa.setFromUnitVectors(Y, dir); qb.setFromAxisAngle(Y, spin); qa.multiply(qb);
  P.bit.put(p, qa, size); const w = size * (.25 + .95 * k); P.claw.put(p, qa, w, null, size, w);
}
function cable(points, thick) {
  const from = points[0];
  for (let i = 1; i < points.length; i++) {
    const F = i === 1 ? [0, .08, .22, .5, 1] : [0, 1];          // thin at the gun, or it fills half the screen
    for (let j = 1; j < F.length; j++) { const a = new V().lerpVectors(points[i - 1], points[i], F[j - 1]), e = t1.lerpVectors(points[i - 1], points[i], F[j]).sub(a), s = e.length() * 1000; if (s < .001) continue; const w = Math.min(thick, .3 + a.distanceTo(from) * 110); qa.setFromUnitVectors(Y, e.normalize()); P.rope.put(a, qa, w, null, s, w); }
  }
}
function draw(dt) {
  if (!P) return; for (const p of Object.values(P)) p.begin();
  const G = BW.B.rope, size = Math.max(2, BW.size(BW.B.depth) * 1000 / 1.1), thick = Math.max(1, size * .4);
  if (G?.kind === 'out') {
    const C = G.cable, cc = G.cc, len = cc.at(-1), k = clamp(G.t / G.cast, 0, 1), far = k < 1 ? len * (1 - (1 - k) * (1 - k)) : len, at = (s, o) => { let i = 0; while (i < C.length - 2 && cc[i + 1] < s) i++; const l = cc[i + 1] - cc[i]; return o.copy(C[i]).lerp(C[i + 1], l > 0 ? clamp((s - cc[i]) / l, 0, 1) : 1); };
    const tip = at(far, new V()), pts = [hand(new V())]; let cut = false;
    for (let i = 0; i < C.length; i++) { if (cc[i] <= G.s + .005 || cc[i] >= far) continue; if (pts.length > 70) { cut = true; break; } pts.push(C[i]); }          // only what is ahead of you
    if (!cut) pts.push(tip);
    if (k < 1 && pts.length === 2) { const [a, b] = pts, side = t2.subVectors(b, a).cross(t3.copy(a).normalize()).normalize().clone(), up = a.clone().normalize(), d = b.clone().sub(a), wave = .5 * (1 - k); pts.length = 1; for (let i = 1; i <= 12; i++) { const f = i / 12, amp = Math.sin(f * Math.PI) * wave / 1000; pts.push(a.clone().addScaledVector(d, f).addScaledVector(side, amp * Math.sin(f * 14 + G.t * 40)).addScaledVector(up, amp * Math.cos(f * 11 + G.t * 31))); } }          // a straight shot whips like a rope
    cable(pts, thick);
    const dir = tip.clone().sub(at(Math.max(0, far - .002), new V())); if (dir.lengthSq() < 1e-16) dir.copy(tip).normalize(); head(tip, dir.normalize(), size, k < 1 ? G.t * 45 : 0, clamp((G.t - G.cast) / .15, 0, 1));
  } else if (H.back) {
    const B = H.back; B.t += dt; const k = B.t / .35; if (k >= 1) { H.back = null; restore(); } else { const h = hand(new V()), tip = B.tip.clone().lerp(h, k * k), dir = tip.clone().sub(h); if (dir.lengthSq() > 1e-12) { cable([h, tip], thick); head(tip, dir.normalize(), size * (1 - .5 * k), 0, 1 - k); } }
  }
  for (const p of Object.values(P)) p.end();
}
// ---------------------------------------------------------------- the warning
function show(state) {
  if (state !== shown) {
    shown = state; const E = label('grapple', 'E'), k = `<kbd>${E}</kbd>`;
    ui.box.classList.toggle('off', !state); ui.lock.classList.toggle('off', state !== 'warn'); ui.box.classList.toggle('warn', state === 'warn' || state === 'fly');
    ui.small.textContent = state === 'warn' ? '⚠ WARNING: PULLS YOU ALL THE WAY OUT OF THE HOLE' : '';
    ui.main.innerHTML = state === 'idle' ? (touch ? 'DRILL HOOK OUT (TAP TWICE)' : `AIM BACK AT THE WAY OUT, THEN HOLD ${k}: DRILL HOOK`) : state === 'warn' ? (touch || H.armed > 0 ? 'TAP AGAIN TO FIRE THE DRILL HOOK' : `HOLD ${k} TO FIRE THE DRILL HOOK`) : state === 'fly' ? 'HOLD ON!' : '';
    ui.bar.parentNode.classList.toggle('off', state !== 'warn');
  }
  if (state === 'warn') { const f = clamp(H.charge / HOLD, 0, 1); ui.bar.style.width = `${f * 100}%`; ui.lock.style.scale = String(1 - .45 * f); }
}
// for the mouse with no lock on it, and for fingers: once to arm, once more to fire
function click() { if (!BW.canRope()) return; if (H.armed > 0) { fire(); return; } H.armed = 3; shown = ''; snd.play('lock', .6); }
export function update(dt) {
  if (!ui) return;
  const can = BW.canRope() && !BW.B.drill, aimed = can && aiming();
  if (can && !warmed) { warmed = true; snd.preload(['s_hook_fire1', 's_hook_fire2', 's_hook_hit1', 's_hook_hit2', 's_hook_reel', 's_hook_off', 'flag_warn', 'lock']); }
  if (aimed && !H.aimed) snd.play('lock', .45);
  H.aimed = aimed; H.armed = Math.max(0, H.armed - dt); if (!can) H.armed = 0;
  if (H.press >= 0) {
    if (!down()) { if (H.press < TAP) fallback(); H.press = -1; }          // only a tap: the flashlight, as ever
    else if (aimed) { H.press += dt; H.charge += dt; if (H.charge >= HOLD) { H.charge = 0; H.press = -1; fire(); } }
    else H.press = -1;
  }
  if (H.press < 0) H.charge = Math.max(0, H.charge - dt * 3);
  if (!BW.B.rope && !H.back && was) restore();          // the ride was broken off: you still get your gun back
  draw(dt);
  show(!S.ui ? '' : BW.B.rope?.kind === 'out' ? 'fly' : !can ? '' : aimed || H.armed > 0 ? 'warn' : 'idle');
}
// ----------------------------------------------------------------
export function init(scene, hide, tap) {
  fallback = tap || fallback;
  const g = new THREE.Group(); scene.add(g); hide.push(g);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .4, emissive: 0x2a1606 }), D = [.09, .095, .1], St = [.55, .58, .62], O = [.9, .28, .02];
  P = {
    rope: new Pool(g, shape([[cyl(.022, .022, 1, 0, .5, 0, 6), [.4, .28, .15]]]), mat, 90),
    bit: new Pool(g, shape([[cyl(.1, .1, .08, 0, -.04, 0, 10), O], [cyl(0, .085, .3, 0, .15, 0, 9), St], [cyl(.082, .082, .022, 0, .04, 0, 9), D], [cyl(.058, .058, .022, 0, .11, 0, 9), D], [cyl(.034, .034, .022, 0, .18, 0, 9), D], [box(.02, .24, .02, .05, .11, 0).rotateY(.6), D]]), mat, 1),
    claw: new Pool(g, shape([0, 2.094, 4.189].flatMap(a => [[box(.035, .22, .04, 0, -.02, .12).rotateX(.55).rotateY(a), D], [box(.03, .15, .035, 0, -.05, .2).rotateX(-.45).rotateY(a), O]])), mat, 1),
  };
  const css = document.createElement('style'); css.textContent = `#dhook{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);z-index:4;display:flex;flex-direction:column;align-items:center;gap:5px;padding:8px 14px;font:800 11px "JetBrains Mono",monospace;letter-spacing:.14em;color:#cfe3f0;background:rgba(5,11,20,.82);border:1px solid var(--line2);border-radius:6px;cursor:pointer;white-space:nowrap}
#dhook.warn{color:#fff;font-size:13px;padding:14px 18px 10px;background:rgba(22,11,4,.94);border:2px solid #ffce54;box-shadow:0 6px 22px rgba(0,0,0,.6)}
#dhook.warn::before{content:"";position:absolute;left:0;right:0;top:0;height:7px;background:repeating-linear-gradient(135deg,#ffce54 0 8px,#160b04 8px 16px);border-radius:4px 4px 0 0}
#dhook small{font-size:10px;color:#ffce54;letter-spacing:.1em}#dhook small:empty{display:none}#dhook kbd{font:inherit;letter-spacing:0;display:inline-block;min-width:20px;text-align:center;background:#f26822;color:#fff;border-radius:3px;padding:0 6px;margin:0 2px}
#dhook u{display:block;align-self:stretch;height:6px;background:rgba(255,255,255,.14);border-radius:3px;text-decoration:none;overflow:hidden}#dhook u i{display:block;height:100%;width:0;background:#f26822}
#dlock{position:fixed;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;pointer-events:none;z-index:3;border:3px solid #ffce54;border-left-color:transparent;border-right-color:transparent;border-radius:50%;animation:dspin 1.6s linear infinite}@keyframes dspin{to{rotate:360deg}}
body:not(.touch):has(#dhook:not(.off)) #under-hint{bottom:34px}.touch #dhook{bottom:auto;top:96px;font-size:10px}
@media(max-width:700px){#dhook{white-space:normal;text-align:center;width:max-content;max-width:92vw}}`; document.head.append(css);
  const box2 = Object.assign(document.createElement('button'), { id: 'dhook', className: 'off' }); box2.innerHTML = '<small></small><span></span><u class="off"><i></i></u>'; box2.addEventListener('pointerdown', e => e.stopPropagation()); box2.addEventListener('click', e => { e.preventDefault(); box2.blur(); click(); });
  const lock = Object.assign(document.createElement('div'), { id: 'dlock', className: 'off' }); document.body.append(lock, box2);
  ui = { box: box2, lock, small: box2.querySelector('small'), main: box2.querySelector('span'), bar: box2.querySelector('u i') };
}
export const seen = () => ({ aimed: H.aimed, charge: +H.charge.toFixed(2), box: ui?.box.textContent || '', warn: !!ui?.box.classList.contains('warn') });
