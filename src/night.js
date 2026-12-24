// night.js v1.0 - night vision for the black side of a world: the switch, a button that offers itself there, and the green picture
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { S, env, world } from './main.js'; import * as snd from './audio.js'; import { label } from './cmd.js'; import { TORCH } from './torchu.js';
const PIC = { uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; varying vec2 vUv;
void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = max(dot(c, vec3(.2126,.7152,.0722)), 0.), v = pow(l/(l+.016), .80);          // the tube: faint things come up a long way, bright ones hardly at all
  float n = fract(sin(dot(vUv*vec2(913.1,527.7) + fract(uTime*7.3), vec2(12.9898,78.233)))*43758.5453);
  v = max(v*(.9+.2*n) + (n-.5)*.025, 0.) * (.93+.07*sin(gl_FragCoord.y*2.1)) * (1. - smoothstep(.45,.85,distance(vUv, vec2(.5)))*.75);
  gl_FragColor = vec4(vec3(.16,1.,.28)*v*.75 + vec3(.14)*smoothstep(.85,1.,v), 1.); }` };
const AMB = 16;          // how much more of the faint light of the night the tube is fed
let pass = null, btn = null, on = false, shown = null, lifted = null, base = 0;
function lift(P) { if (lifted === P) return; if (lifted) lifted.u.uAmb.value = base; lifted = P; if (P) { base = P.u.uAmb.value; P.u.uAmb.value = base * AMB; } }
function set(v) {
  if (v === on) return; on = v; snd.play(v ? 'nvg_on' : 'nvg_off', .8);
  if (v && !pass) { pass = new ShaderPass(PIC); env.comp.insertPass(pass, env.comp.passes.length - 1); }          // made the first time it is wanted, ahead of the output pass
  if (pass) pass.enabled = v; TORCH.uNV.value = v ? 1 : 0; if (!v) lift(null); if (btn) btn.classList.toggle('on', v);
}
export function toggle() { if (on) set(false); else if (S.dark > .5 || S.under > 3) set(true); }          // there is nothing to see with it by daylight
// every frame. here: on foot or low in the ship, where there is a world around to look at
export function update(here) {
  if (!btn) {
    const css = document.createElement('style'); css.textContent = `#nv{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:4;display:none;cursor:pointer;font:700 11px "JetBrains Mono",monospace;letter-spacing:.18em;color:#7dffa0;background:rgba(3,18,8,.7);border:1px solid rgba(90,255,130,.45);border-radius:4px;padding:8px 14px;white-space:nowrap}#nv.on{color:#021207;background:#5cf584}body.touch #nv{top:auto;bottom:176px}`;
    btn = Object.assign(document.createElement('button'), { id: 'nv' }); btn.dataset.a = 'nightvision'; document.head.append(css); document.body.append(btn);
  }
  if (on && (!here || S.dark < .2)) set(false);
  const show = here && S.ui !== false && (on || S.dark > .6); if (show !== shown) { shown = show; btn.style.display = show ? 'block' : 'none'; if (show) btn.textContent = document.body.classList.contains('touch') ? 'NIGHT VISION' : `NIGHT VISION  [${label('nightvision')}]`; }
  if (!on) return; const P = world.planets.get(S.F.b); lift(P?.u?.uAmb ? P : null); TORCH.uNV.value = 1; pass.uniforms.uTime.value = S.time % 64; world.amb.intensity = Math.max(world.amb.intensity + .7, 1.35);
}
