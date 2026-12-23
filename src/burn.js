// burn.js v1.0 - a star is hot. Come close and the ship starts to glow; fly into it and you burn, slowly enough to watch. Landing with the button keeps the shield up.
import * as THREE from 'three';
import * as M from './main.js'; import { S, low } from './main.js'; import * as A from './arena.js'; import * as snd from './audio.js'; import { label } from './cmd.js'; import { I } from './input.js';
const V = THREE.Vector3, R = Math.random, sm = THREE.MathUtils.smoothstep, clamp = THREE.MathUtils.clamp, t1 = new V(), t2 = new V(), qa = new THREE.Quaternion(), X = new V(1, 0, 0), LAST = 5.2;
export const H = { heat: 0, scorch: 0, t: 0, on: false, safe: false }; let hud, fire, u, mats = null, beep = 0, hiss = 0;
export function init(h, w) {
  hud = h; u = { uH: { value: 0 }, uT: { value: 0 }, uW: { value: 0 }, uA: { value: 1 } }; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  fire = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy,0.,1.); }', fragmentShader: `varying vec2 v; uniform float uH, uT, uW, uA; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); } float fb(vec2 p){ return n(p)*.5+n(p*2.1+3.7)*.28+n(p*4.3+9.1)*.15+n(p*8.9)*.07; }
void main(){ vec2 p = vec2(v.x*uA,v.y); float w = fb(p*1.6+vec2(0.,-uT*.9)), f = fb(p*vec2(3.2,1.9)+vec2(w*1.6,-uT*2.6)); float r = max(abs(v.x)*.92,max(-v.y,abs(v.y)*.86)); float k = smoothstep(1.32-uH*.78,1.62-uH*.5,r+f*.75+(-v.y)*.12);
vec3 c = mix(vec3(.5,.03,0.),vec3(1.05,.24,.02),smoothstep(.1,.6,k)); c = mix(c,vec3(1.7,.85,.18),smoothstep(.65,1.,k*(.6+f*.7))); float a = k*min(1.,uH*1.6); c = mix(c,vec3(3.2,2.9,2.4),uW); gl_FragColor = vec4(c,max(a,uW)); }` })); fire.frustumCulled = false; fire.renderOrder = 60; fire.visible = false; w.scene.add(fire);
}
function glow(k) {                                           // the steel, from dark red to almost white
  if (!mats) { mats = new Set(); M.ship.root.traverse(o => { for (const m of [o.material].flat()) if (m?.emissive && m.isMeshStandardMaterial) mats.add(m); }); mats = [...mats].map(m => ({ m, e: m.emissive.clone(), i: m.emissiveIntensity })); }
  for (const x of mats) { if (k < .02) { if (x.hot) { x.m.emissive.copy(x.e); x.m.emissiveIntensity = x.i; x.hot = 0; } continue; } x.hot = 1; x.m.emissiveIntensity = 1; x.m.emissive.setRGB(1.3 * k, .34 * k ** 2.1, .07 * k ** 4); }
}
function flames(k, dt) {                                     // licking off the axle, the wheels and the tube, away from the star
  const up = t1.copy(S.pos).normalize().clone(), sp = M.gun.S; for (let n = dt * (low ? 26 : 70) * k; n > 0; n--) if (R() < n) { const w = (R() - .5) * 2, p = new V(w * 9.6, (R() - .3) * (Math.abs(w) > .75 ? 3 : .8), (R() - .5) * (Math.abs(w) < .2 ? 7 : 2)).multiplyScalar(.001).applyQuaternion(S.vis).add(S.pos).addScaledVector(up, .0008); if (R() < .72) sp.flame(p, .9 + k * 2.2 * R()); else sp.fume(p, 1.2 + k * 2.4, .55); M.emit(p, t2.set(R() - .5, R() - .5, R() - .5).multiplyScalar(.012).addScaledVector(up, .01 + R() * .022), .1 + R() * .28, .7 + R(), [1, .35 + R() * .45, .08]); }
}
export function start() {
  if (H.on || S.dead) return; H.on = true; H.t = 0; S.mode = 'FLY'; M.stand(false); S.ap = S.land = null; S.cruise = false; S.k = S.boost = S.warp = 0; S.view = 3; S.zoom = 19; S.lookP = -.05; S.lookY = .5; H.tum = new V(R() - .5, .4, R() - .5).normalize(); snd.play('bd_explode2', .6, .7); snd.play('ignite', 1, .7); hud.toast('You are burning up', `${S.nav?.name === 'Sun' ? 'The Sun' : S.nav?.name || 'The star'} is about 5,500 °C at its surface. Steel melts at 1,500.`);
}
// true while you burn: nothing else moves the ship then
export function step(dt) {
  const n = S.nav, star = n?.type === 'star' && !S.dead && S.mode !== 'TITLE', f = star ? S.navAlt / n.R : 9; if (S.land || S.mode === 'LANDED' || S.mode === 'WALK') H.safe = star; else if (f > .06) H.safe = false;
  const want = H.on ? 1 : star && S.mode !== 'EVA' ? (1 - sm(f, .004, .5)) * (H.safe ? .3 : .82) : 0; H.heat += (want - H.heat) * Math.min(1, dt * (want > H.heat ? 1.6 : 1.1)); if (H.heat < .002) H.heat = 0;
  const near = star && !H.safe && !H.on && S.mode === 'FLY' && !S.god && f < .03; H.scorch = clamp(H.scorch + (near ? dt / 3.4 * (1 - f / .04) : -dt * .5), 0, 1); if (star && !H.safe && !H.on && f < .16 && S.mode === 'FLY') { if (!H.told) { H.told = 1; hud.toast('Too hot', `Turn away, or press ${label('use')} to come down behind the heat shield.`, 'bad'); } if ((beep -= dt) < 0) { beep = .25 + f * 5; snd.play('bd_bepbep', .28, 1.2); } } else if (f > .5) H.told = 0;
  if (H.scorch >= 1) start(); const k = H.on ? clamp(H.t / 3.6, 0, 1) : 0, g = H.on ? .55 + k * .45 : H.heat * .3 + H.scorch * .45;
  if (g > .02 || H.was) { glow(g); H.was = g > .02; } if (H.scorch > .15 || H.on) flames(H.on ? .5 + k * .8 : H.scorch * .45, dt); if (H.heat > .25) S.shake = Math.max(S.shake, (H.heat - .25) * (H.on ? 1.1 : .5) * (H.safe ? .2 : 1));
  if (H.on || H.scorch > .3) { if ((hiss -= dt) < 0) { hiss = .28; snd.play('bd_flamer', H.on ? .7 : .3, .55 + R() * .2); } } snd.loop('burnout', H.on ? .75 : H.scorch * .4, .6);
  fire.visible = H.heat > .03; u.uH.value = H.on ? .62 + k * .26 : H.heat * .52 + H.scorch * .16; u.uT.value += dt * (1 + H.heat); u.uA.value = innerWidth / innerHeight; u.uW.value = H.on ? sm(H.t, LAST - .35, LAST) : Math.max(0, u.uW.value - dt * 1.3);
  if (!H.on) return false; if (S.dead) { H.on = false; return false; }
  H.t += dt; I.mx = I.my = 0; S.lookY += dt * .22; S.zoom += (14 - S.zoom) * dt * .4; const up = t1.copy(S.pos).normalize(); S.vel.lerp(t2.copy(up).multiplyScalar(-.03), Math.min(1, dt * 3)); S.pos.addScaledVector(S.vel, dt); const G = n ? n.R + .03 : 0; if (n && S.pos.length() < G) S.pos.setLength(G); S.speed = S.vel.length(); S.q.premultiply(qa.setFromAxisAngle(H.tum, dt * (.25 + k * 1.3))); S.vis.copy(S.q); M.chooseFrame(); M.measure();
  if (H.t >= LAST) { H.on = false; H.scorch = 0; const s = n?.name || 'The star'; S.burnt = 1; A.die('', [`${s === 'Sun' ? 'The Sun' : s} got you`, 'Nothing was left. A new ship is on its way.']); } return true;
}
