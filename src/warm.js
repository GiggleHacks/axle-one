// warm.js v1.0 - gets the graphics card ready while the title screen is up. The first shot, the first other pilot and the first trip to another planet used to stop the game for up to a fifth of a second, while the card learned how to draw something new
import * as THREE from 'three'; import { R, env, cam, makeGun } from './main.js'; import { bodies } from './ephem.js'; import { OtherShip } from './ship.js'; import { Pilot } from './pilot.js'; import { spare } from './arena.js';
const rest = ms => new Promise(r => setTimeout(r, ms)), keep = new THREE.Group();
const solid = o => { o.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true; }); return o; };
async function learn(o, scene) { const was = R.getRenderTarget(); R.setRenderTarget(env.comp.renderTarget1); let p; try { p = R.compileAsync(o, cam, scene); } finally { R.setRenderTarget(was); } await Promise.race([p, rest(8000)]); await rest(30); }          // with the target the game draws into, or it would learn the wrong thing
export async function warm(world, ship, busy) {
  const s = world.scene, one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); const jobs = [() => s, ...[0, 3].map(l => () => { const p = new Pilot(l); p.wear('space'); p.root.add(makeGun()); return solid(p.root); }), () => new OtherShip(ship.tpl).root, () => spare()];
  for (const k of ['earth', 'moon', 'mars', 'jupiter', 'saturn', 'venus', 'titan', 'uranus', 'sun']) if (bodies[k]) jobs.push(() => { const p = world.planet(bodies[k]), g = new THREE.Group(); p.group.visible = false; g.add(new THREE.Mesh(one, p.mat(false, p.u)), new THREE.Mesh(one, p.mat(true, p.u))); if (k === 'earth') g.add(new THREE.Mesh(one, p.cityMat())); if (p.sky) g.add(new THREE.Mesh(one, p.sky.material)); if (p.ring) g.add(new THREE.Mesh(one, p.ring.material)); return g; });
  for (const j of jobs) { try { const o = j(); if (o !== s) keep.add(o); await learn(o, s); } catch (e) { console.warn('warm', e); } if (busy()) await rest(120); }
  return keep;                                              // kept: a program nobody uses any more is forgotten
}
