// frame.js v1.0 - what every frame costs, kept small: depth, drawing order, positions, lamps
import * as THREE from 'three'; import { cv } from './cvar.js';
export const FAR = '\n#ifdef USE_REVERSED_DEPTH_BUFFER\ngl_Position.z = 0.;\n#else\ngl_Position.z = gl_Position.w*.9999998;\n#endif\n';          // for the sky: behind everything, on either kind of depth buffer
// Depth. From 5 cm to a galaxy needs either a logarithm in every pixel, which stops the graphics card from skipping what is hidden, or a reversed float depth buffer, which does not. The second where there is one
export const GPU = { R: null }; export function renderer(canvas, old) {
  const a = { alpha: true, depth: false, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: false }, context = canvas.getContext('webgl2', a) || undefined, rev = !old && !!context?.getExtension('EXT_clip_control');
  const R = new THREE.WebGLRenderer({ canvas, context, antialias: false, depth: false, reversedDepthBuffer: rev, logarithmicDepthBuffer: !rev, powerPreference: 'high-performance' }); R.setOpaqueSort(order); return GPU.R = R;
}
export const deep = (R, rt, cube) => { if (R.capabilities.reversedDepthBuffer) rt.depthTexture = cube ? new THREE.CubeDepthTexture(rt.width, THREE.FloatType) : new THREE.DepthTexture(rt.width, rt.height, THREE.FloatType); rt.resolveDepthBuffer = false; return rt; };
// near things first, so that the expensive ground is only worked out where it shows. Small ready-made materials stay sorted by kind
function order(a, b) { if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder; if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder; const s = a.material.isShaderMaterial === true, t = b.material.isShaderMaterial === true; if (s !== t) return s ? 1 : -1; if (!s && a.material.id !== b.material.id) return a.material.id - b.material.id; return a.z !== b.z ? a.z - b.z : a.id - b.id; }
// Where things are: once a frame, and nothing below something hidden
export function place(o, force) {
  if (!o.visible) { o.matrixWorldNeedsUpdate = true; return; } if (o.isCamera || o.isSkinnedMesh) return o.updateMatrixWorld(force); if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) { if (o.parent === null) o.matrixWorld.copy(o.matrix); else o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix); o.matrixWorldNeedsUpdate = false; force = true; } const c = o.children; for (let i = 0; i < c.length; i++) place(c[i], force);
}
export const still = o => { o.updateMatrix(); o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true; return o; };      // for things that never move inside their group
// Lamps. The number of lights is part of every shader: when it changes, all of them are built again and the game stops for it. So there are always four real ones, and they stand in for the brightest of all the lamps in the game
const N = 4, p = new THREE.Vector3(); export class Lamps {
  constructor(scene) { this.scene = scene; this.all = new Set(); this.real = Array.from({ length: N }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 1.5); l.userData.real = 1; scene.add(l); return l; }); this.n = 0; }
  find() { this.scene.traverse(o => { if (o.isPointLight && !o.userData.real && !this.all.has(o)) { this.all.add(o); o.layers.mask = 0; } }); }          // a layer nobody looks at: still moves with its parent, but is not a light of its own any more
  update() {
    if (this.n++ % 30 === 0) this.find(); const L = []; for (const l of this.all) { if (!(l.intensity > .001)) continue; let o = l; while (o && o.visible && o !== this.scene) o = o.parent; if (o !== this.scene) { if (!o) this.all.delete(l); continue; } l.updateWorldMatrix(true, false); p.setFromMatrixPosition(l.matrixWorld); L.push([l.intensity / (1 + p.lengthSq() / 40), l, p.x, p.y, p.z]); }
    if (L.length > N) L.sort((a, b) => b[0] - a[0]); this.real.forEach((r, i) => { const q = L[i]; if (!q) { r.intensity = 0; return; } const l = q[1]; r.intensity = l.intensity; r.color.copy(l.color); r.distance = l.distance; r.decay = l.decay; r.position.set(q[2], q[3], q[4]); });
  }
}
// Sharpness. The picture is as sharp as the graphics card can draw it without dropping below the frames a second you aim for (r_fps, 60 as it comes). Its own stopwatch tells how long a frame takes it, so a slow processor or a 50 Hz screen is not mistaken for a slow card. A long time alone means nothing: a card with little to do slows itself down
const BUSY = 10, LEAST = 8.5, AIM = 10.5; export class Pace {
  constructor(R) { const gl = this.gl = R.getContext(); this.x = gl.getExtension('EXT_disjoint_timer_query_webgl2'); this.q = null; this.open = false; this.n = 0; this.gpu = 0; this.avg = 16.7; this.bad = this.good = 0; this.wait = 5; this.since = 99; this.quick = false; }
  begin() { if (!this.x || this.q || this.n++ % 6) return; this.q = this.gl.createQuery(); this.gl.beginQuery(this.x.TIME_ELAPSED_EXT, this.q); this.open = true; }
  end() { const gl = this.gl; if (this.open) { gl.endQuery(this.x.TIME_ELAPSED_EXT); this.open = false; return; } if (!this.q || !gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(this.x.GPU_DISJOINT_EXT)) { const ms = Math.min(60, gl.getQueryParameter(this.q, gl.QUERY_RESULT) / 1e6); this.gpu = this.gpu ? this.gpu + (ms - this.gpu) * .2 : ms; } gl.deleteQuery(this.q); this.q = null; }
  tick(raw, dt, env, low) {                                  // raw: ms since the last frame
    this.avg += (Math.min(100, raw) - this.avg) * .06; this.since += dt; if (this.avg < 15.5) this.quick = true;          // a screen that shows more than 60. Until one is seen, 60 is all there can be, and a soft picture would not help
    const t = this.x, g = this.gpu, k = 60 / (cv.r_fps || 60), ms = this.quick ? 1000 / (cv.r_fps || 60) : Math.max(16.67, 1000 / (cv.r_fps || 60)), slow = this.avg > ms * 1.056 && (!t || g > BUSY * k), fine = t ? g > 0 && g < LEAST * k : this.avg < ms * 1.038, least = Math.min(env.prMax, k < 1 ? .36 : .55); this.bad = slow ? this.bad + dt : Math.max(0, this.bad - dt); this.good = fine ? this.good + dt : 0; const set = v => { env.pr = Math.min(env.prMax, Math.max(least, v)); this.bad = -.5; this.good = this.gpu = 0; };
    if (this.bad > .65 && env.pr > least + .01) { if (this.since < 8) this.wait = Math.min(60, this.wait * 2); this.since = 99; set(env.pr * (t ? Math.min(.92, Math.max(.7, Math.sqrt(AIM * k / Math.max(1, g)))) : .85)); if (env.pr < .92) env.soft = true; }          // sharper did not work out: drop bloom too on struggling laptops
    else if (this.good > this.wait && env.pr < env.prMax - .01) { this.since = 0; set(env.pr * (t ? Math.min(1.15, Math.sqrt(AIM * k / g)) : 1.1)); }
  }
}
// One big picture made of n x n small ones, each put on the graphics card by itself as it arrives. Sending it all at once held the game up
// The same for a picture made here, as bytes: one strip in every frame
export class Strips extends THREE.DataTexture {
  constructor(data, n) { super(null, n, n); this.source.dataReady = false; this.generateMipmaps = true; this.minFilter = THREE.LinearMipmapLinearFilter; this.magFilter = THREE.LinearFilter; this.unpackAlignment = 4; this.mipmapsAutoUpdate = false; this.px = data; this.n = n; this.y = 0; this.done = false; this.needsUpdate = true; }
  step() { if (this.done) return; const h = 128, w = this.n * h * 4, s = new THREE.DataTexture(this.px.subarray(this.y * this.n * 4, this.y * this.n * 4 + w), this.n, h); GPU.R.copyTextureToTexture(s, this, null, at.set(0, this.y)); this.y += h; if (this.y >= this.n) { this.finish(); this.px = null; this.done = true; } }
  finish() { Mosaic.prototype.finish.call(this); }
}
let one = null; const at = new THREE.Vector2(); export class Mosaic extends THREE.DataTexture {
  constructor(n) { super(null, n * 256, n * 256); this.source.dataReady = false; this.generateMipmaps = true; this.minFilter = THREE.LinearMipmapLinearFilter; this.magFilter = THREE.LinearFilter; this.unpackAlignment = 4; this.mipmapsAutoUpdate = false; }
  put(b, i, j) { let im = b; if (b.width !== 256 || b.height !== 256) { one ||= Object.assign(document.createElement('canvas'), { width: 256, height: 256 }); one.getContext('2d').drawImage(b, 0, 0, 256, 256); im = one; } const s = new THREE.Texture(im); GPU.R.copyTextureToTexture(s, this, null, at.set(i * 256, j * 256)); }
  finish() { const R = GPU.R, gl = R.getContext(); R.initTexture(this); R.state.activeTexture(gl.TEXTURE0); R.state.bindTexture(gl.TEXTURE_2D, R.properties.get(this).__webglTexture); gl.generateMipmap(gl.TEXTURE_2D); R.state.unbindTexture(); }
}
