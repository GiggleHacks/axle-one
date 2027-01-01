// horde.js v4.0 - the sentry gun on the screen and its bar, and ?uranus on the web address. The floating heads that used to be here are gone: the monsters are the waves now (monsters.js)
import * as THREE from 'three';
import * as M from './main.js'; import { S, mpx } from './main.js'; import * as SG from './sentry.js'; import * as A from './arena.js'; import { label } from './cmd.js'; import { bodies } from './ephem.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), t3 = new V(), qa = new THREE.Quaternion();
export const SOUNDS = 'h_boom h_splat h_hit h_bite t_set t_spot t_idle t_fire bd_explode1 bd_explode2 bd_dryfire'.split(' ');
let bar, ready = false;
export async function init(hud, world) {
  dom(); const s = await SG.init(world.scene, { toast: (c, u) => hud.toast(c, u), hit });
  world.hide.push(s); ready = true;
}
// a sentry's bullets are small: they add up, and every sixth point lands
const owed = new WeakMap(); function hit(o, n) { const k = (owed.get(o) || 0) + n; if (k >= 6) { mpx.dhit(o, 9, 1); owed.set(o, 0); } else owed.set(o, k); }
function dom() {
  const css = document.createElement('style'); css.textContent = `#horde{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:5;display:none;gap:14px;align-items:center;font:700 13px "JetBrains Mono",monospace;color:#eaf5fc;background:rgba(4,10,18,.72);border:1px solid #1f4a6b;border-radius:8px;padding:7px 14px;white-space:nowrap}
#horde button{font:700 12px "JetBrains Mono",monospace;color:#04111c;background:#56f09a;border:0;border-radius:5px;padding:5px 10px;cursor:pointer;pointer-events:auto}#horde button.no{background:#24384a;color:#8fb0c4}
body.touch #horde{top:auto;bottom:170px;font-size:11px;gap:8px}`;
  document.head.append(css); bar = document.createElement('div'); bar.id = 'horde'; bar.innerHTML = '<button data-a="sentry"></button>'; document.body.append(bar);
}
// straight there: ?uranus on the web address
export function drop(key = 'uranus') {
  const b = bodies[key], d = t1.copy(b.loc).negate().normalize().applyQuaternion(b.qInv).clone().add(t2.set(.25, .2, 0)).normalize(), ahead = t3.set(0, 1, 0).addScaledVector(d, -d.y).normalize().clone();
  const hover = r => { const p = d.clone().multiplyScalar(r); A.jump(b, true, p, p.clone().addScaledVector(ahead, .05)); };
  hover(b.R); setTimeout(() => { hover(M.groundAt(d.clone().multiplyScalar(b.R)) + .06); M.act(); let n = 0; const out = setInterval(() => { if (S.mode === 'LANDED') M.act(); if (S.mode === 'WALK' || n++ > 100) clearInterval(out); }, 300); }, 900);
}
let last = '';
export function update(dt) {
  if (!ready) return; SG.update(dt, mpx.drones().filter(o => !o.tame), S.F.rot ? S.F.b.q : qa.identity());
  const n = SG.here().length, w = Math.ceil(SG.wait()), show = S.ui && S.mode === 'WALK' && !S.hop, full = n >= SG.MAX, t = full ? `SENTRIES ${n}/${SG.MAX}` : w > 0 ? `SENTRY ${n}/${SG.MAX} · ${w}s` : `${M.touch ? '' : `[${label('sentry')}] `}DROP SENTRY ${n}/${SG.MAX}`, key = [show, t].join();
  if (key === last) return; last = key; bar.style.display = show ? 'flex' : 'none'; const b = bar.children[0]; b.textContent = t; b.classList.toggle('no', w > 0 || full);
}
