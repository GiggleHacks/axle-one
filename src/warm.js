// warm.js v1.0 - gets the graphics card ready while the title screen is up. The first shot, the first other pilot and the first trip to another planet used to stop the game for up to a fifth of a second, while the card learned how to draw something new
import * as THREE from 'three'; import { R, env, cam, makeGun, gun } from './main.js'; import { bodies } from './ephem.js'; import { OtherShip } from './ship.js'; import { Pilot } from './pilot.js'; import { spare } from './arena.js'; import * as IM from './impact.js'; import * as SR from './streets.js'; import * as EA from './earth.js'; import * as AP from './apollo.js'; import * as WX from './weather.js'; import * as AN from './anomalies.js'; import * as MY from './mystery.js'; import * as BD from './build.js';
const rest = ms => new Promise(r => setTimeout(r, ms)), keep = new THREE.Group();
const solid = o => { o.traverse(m => { if (m.isMesh && !m.material.transparent) m.castShadow = m.receiveShadow = true; }); return o; };
async function learn(o, scene) { if (o !== scene) o.traverse(l => { if (l.isLight) l.layers.mask = 0; }); const was = R.getRenderTarget(); R.setRenderTarget(env.comp.renderTarget1); let p; try { p = R.compileAsync(o, cam, scene); } finally { R.setRenderTarget(was); } await Promise.race([p, rest(8000)]); await rest(30); }          // with the target the game draws into, or it would learn the wrong thing
export async function warm(world, ship, busy) {
  const s = world.scene, one = new THREE.BufferGeometry(); one.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)); one.setAttribute('normal', one.attributes.position.clone()); world.lamps.find(); const jobs = [() => s, ...[0, 3].map(l => () => { const p = new Pilot(l); p.wear('space'); p.root.add(makeGun()); return solid(p.root); }), () => new OtherShip(ship.tpl).root, () => spare(), () => IM.spare(), () => SR.spare(), () => EA.spare(), () => AP.spare(), () => WX.spare(), () => AN.spare(), () => MY.spare(), () => BD.spare()];
  for (const k of ['earth', 'moon', 'mars', 'jupiter', 'saturn', 'venus', 'titan', 'uranus', 'sun']) if (bodies[k]) jobs.push(() => { const p = world.planet(bodies[k]), g = new THREE.Group(); p.group.visible = false; g.add(new THREE.Mesh(one, p.mat(false, p.u)), new THREE.Mesh(one, p.mat(true, p.u))); if (k === 'earth') g.add(new THREE.Mesh(one, p.cityMat())); if (p.sky) g.add(new THREE.Mesh(one, p.sky.material)); if (p.ring) g.add(new THREE.Mesh(one, p.ring.material)); return g; });
  for (const j of jobs) { try { const o = j(); if (o !== s) keep.add(o); await learn(o, s); } catch (e) { console.warn('warm', e); } if (busy()) await rest(120); }
  // shadows have shaders of their own, and only drawing one teaches those. A triangle without a size casts it, so there is nothing to see
  if (world.sun.castShadow) for (const side of [THREE.FrontSide, THREE.DoubleSide, THREE.BackSide]) for (const kind of [0, 1, 2]) {
    const mat = new THREE.MeshBasicMaterial({ side }), m = kind ? new THREE.InstancedMesh(one, mat, 1) : new THREE.Mesh(one, mat); if (kind > 1) m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(3), 3); m.castShadow = true; m.frustumCulled = false; s.add(m); await rest(60); s.remove(m); keep.add(m); if (busy()) await rest(120);
  }
  // the first use of a shader asks the card what is in it, and waits for the answer. Ask now
  for (const g of [...R.info.programs]) { try { if (g.isReady()) { g.getUniforms(); g.getAttributes(); } } catch (e) { console.warn('warm', e); } await rest(busy() ? 30 : 4); }
  gun.prime();
  // the pictures those things wear, one at a time
  const T = new Set(), look = m => { for (const x of [m.material].flat()) if (x) for (const t of [...Object.values(x), ...Object.values(x.uniforms || {}).map(u => u?.value)]) if (t?.isTexture && !t.isRenderTargetTexture && !t.isCubeTexture && !t.isDepthTexture && t.version > 0 && t.image && t.image.complete !== false) T.add(t); };
  s.traverse(look); keep.traverse(look); for (const t of T) { if (!t.image || t.image.width === 0) continue; try { R.initTexture(t); }          // no width: a photo of the ground that was thrown away while it waited here
    catch (e) { console.warn('warm', e); } await rest(busy() ? 60 : 8); }
  return keep;                                              // kept: a program nobody uses any more is forgotten
}
