// torch.js v1.1 - your flashlight, and the ship's high beams in the dark. A real cone on the ground (planet shader), a spot on rocks and objects (own light only), a faint beam, and a glow others can pick out from kilometres away.
import * as THREE from 'three';
import { S, mpx, pilot, ship, toW, touch } from './main.js'; import { darkness, torchDark } from './dark.js'; import * as NV from './night.js'; import { mp } from './mp.js'; import { label } from './cmd.js'; import * as snd from './audio.js';
import { TORCH } from './torchu.js';
const V = THREE.Vector3, Z = new V(0, 0, 1), head = new V(), dir = new V(), up = new V(), fw = new V(), side = new V(), Q = new THREE.Quaternion();
let world, hud, grp, spot, mine, lamps, dotTex, coneGeo; const theirs = new Map();
function beamMat() { return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } }, vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
varying float t, n; void main(){ t = position.z / 24.; vec4 m = modelViewMatrix*vec4(position,1.); n = abs(dot(normalize(normalMatrix*normal), normalize(m.xyz))); gl_Position = projectionMatrix*m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float k; varying float t, n; void main(){
#include <logdepthbuf_fragment>
gl_FragColor = vec4(vec3(1.,.93,.78) * k * pow(1.-t, 2.2) * pow(n, 1.6) * smoothstep(0., .04, t), 1.); }` }); }
function make() {
  if (!dotTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,244,214,.95)'); r.addColorStop(.45, 'rgba(255,220,160,.22)'); r.addColorStop(1, 'rgba(255,210,150,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); dotTex = new THREE.CanvasTexture(c); coneGeo = new THREE.CylinderGeometry(4.2, .05, 24, 28, 1, true); coneGeo.rotateX(Math.PI / 2); coneGeo.translate(0, 0, 12); }
  const beam = new THREE.Mesh(coneGeo, beamMat()), glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex, sizeAttenuation: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); beam.frustumCulled = glow.frustumCulled = false; beam.renderOrder = 9; glow.renderOrder = 10; grp.add(beam, glow); return { beam, glow };
}
function show(t, p, d, lens, beam) {                         // lens: how much of the bulb to draw (none for my own in first person)
  const dist = p.length(), face = Math.max(0, -d.dot(p) / (dist || 1)); t.beam.visible = beam && dist < 600; if (t.beam.visible) { t.beam.position.copy(p); t.beam.quaternion.setFromUnitVectors(Z, d); t.beam.material.uniforms.k.value = S.under > 2 ? .22 : .1; }
  t.glow.visible = lens > 0; if (!t.glow.visible) return; const near = THREE.MathUtils.clamp(dist / 35, .2, 1); t.glow.position.copy(p).addScaledVector(d, .12); t.glow.scale.setScalar((.016 + .062 * face ** 3) * near * lens); t.glow.material.color.setScalar(1.2 + 2.6 * face ** 3);
}
const drop = t => { grp.remove(t.beam, t.glow); t.beam.material.dispose(); t.glow.material.dispose(); };
function cone(i, p, d, k) { TORCH.uTorchP.value[i].set(p.x, p.y, p.z, k); TORCH.uTorchD.value[i].copy(d); }
export function init(h, w) { hud = h; world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); spot = new THREE.SpotLight(0xfff0d8, 0, 150, .52, .72, 1.3); w.scene.add(spot, spot.target); mine = make(); mine.beam.visible = mine.glow.visible = false; lamps = [make(), make()]; for (const t of lamps) { t.beam.scale.set(2.4, 2.4, 4.5); t.beam.visible = t.glow.visible = false; } }
let was = null, wasLow = null; export function toggle() { if (S.mode === 'WALK') S.torch = !S.torchOn; else if (S.mode === 'FLY' || S.mode === 'LANDED') S.beams = !S.beamsOn; else return; snd.play('click', 1); }
export function update() {
  if (!grp) return; const walk = S.mode === 'WALK' && !S.dead, low = !S.dead && (S.mode === 'LANDED' || S.mode === 'FLY' && S.navAlt < 3); let dark = false, black = 0; if (walk || low) { up.copy(walk ? S.man.pos : S.pos).normalize(); if (S.F.rot) toW(up, up); const at = { sun: up.dot(world.sunDir), lit: world.lit, under: walk ? S.under : 0, alt: walk ? 0 : S.navAlt }; dark = torchDark(at); black = darkness(at); } S.dark = (S.dark || 0) + (black - (S.dark || 0)) * Math.min(1, (S.dt || .016) * 4); NV.update(walk || low);
  if (!walk) { S.torch = null; was = null; } else { if (was != null && was !== dark) S.torch = null; was = dark; }          // the switch is yours until you leave your feet or the light changes, then it looks after itself again
  S.torchOn = walk && !S.car && !S.rv && (S.torch ?? (dark && !mpx.cityLit?.() && (!TORCH.lit || S.under > 3)));          // in a car it stays in your pocket, under street lamps nobody needs it
  if (S.torchOn && dark && S.torch == null) hud.hint('torch', 'Flashlight on', touch ? 'It is dark here. LIGHT turns it off.' : `It is dark here. ${label('torch')} turns it off.`);
  if (!low || (wasLow != null && wasLow !== dark)) S.beams = null; wasLow = low ? dark : null;          // the same for the switch in the ship
  S.beamsOn = low && (S.beams ?? (black > .5 && !TORCH.lit)); for (const t of lamps) t.beam.visible = t.glow.visible = false;
  if (S.torchOn) {
    const m = S.man, first = S.view === 1; fw.copy(m.h); if (S.F.rot) toW(fw, fw); fw.addScaledVector(up, -fw.dot(up)).normalize(); side.crossVectors(fw, up).normalize(); dir.copy(fw).multiplyScalar(Math.cos(m.pitch)).addScaledVector(up, Math.sin(m.pitch));
    if (first) head.set(0, 0, 0).addScaledVector(up, -.28); else pilot.root.getWorldPosition(head).addScaledVector(up, 1.22); head.addScaledVector(side, .22).addScaledVector(dir, .3);
    spot.intensity = 70 * (S.dim ?? 1); spot.angle = .42; spot.distance = 90; spot.position.copy(head); spot.target.position.copy(head).addScaledVector(dir, 10); spot.target.updateMatrixWorld(); cone(0, head, dir, (S.under > 3 ? 3.5 : 3.1) * (S.dim ?? 1)); show(mine, head, dir, first ? 0 : .55, !first);
  } else { spot.intensity = 0; TORCH.uTorchP.value[0].w = 0; mine.beam.visible = mine.glow.visible = false; }
  let i = 1;
  if (S.beamsOn) {                                            // two big lamps in the nose, like a submarine's: far on the ground, and the light itself hangs in the dark
    const first = S.view === 1; fw.set(0, 0, -1).applyQuaternion(ship.root.quaternion); side.crossVectors(fw, up).normalize(); dir.copy(fw).addScaledVector(up, -.09).normalize();
    for (let k = 0; k < 2; k++) { head.copy(ship.root.position).addScaledVector(fw, 5.6).addScaledVector(up, .9).addScaledVector(side, k ? 2.2 : -2.2); cone(k, head, dir, 9.6); show(lamps[k], head, dir, 0, false); }          // above 6 the planet shader takes it for a high beam
    spot.intensity = 800; spot.angle = .55; spot.distance = 260; spot.position.copy(ship.root.position).addScaledVector(fw, 5.8).addScaledVector(up, 1.4); spot.target.position.copy(spot.position).addScaledVector(dir, 10); spot.target.updateMatrixWorld(); i = 2;
  }
  const L = [...mp.others.values()].filter(o => o.s && !o.away && (o.s[24] & 2) && o.mode === 2 && o.body === S.F.b && o.mrel && o.mrel.length() < 40 && !(S.under > 3 && o.apart > 1500 && o.mrel.length() > 1.5)).sort((a, b) => a.mrel.lengthSq() - b.mrel.lengthSq());
  const seen = new Set();
  for (const o of L) { let t = theirs.get(o); if (!t) theirs.set(o, t = make()); seen.add(o); const u = o.manS.clone().normalize(), f = new V(0, 0, 1).applyQuaternion(o.mwq); f.addScaledVector(u, -f.dot(u)).normalize(); const p = o.s[26] || 0, d = f.multiplyScalar(Math.cos(p)).addScaledVector(u, Math.sin(p)), at = o.mrel.clone().multiplyScalar(1000).addScaledVector(u, 1.25).addScaledVector(d, .3); show(t, at, d, 1, true); if (i < 4 && at.length() < 250) cone(i++, at, d, 3.1); }
  for (; i < 4; i++) TORCH.uTorchP.value[i].w = 0; for (const [o, t] of theirs) if (!seen.has(o)) { drop(t); theirs.delete(o); }
}
