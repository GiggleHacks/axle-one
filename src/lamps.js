// lamps.js v1.0 - the light underground: glow sticks along every tunnel, the shine of a relic, and the cool light each player carries. They make pools of light on the rock and a haze around themselves (the shader in dig.js), with dark in between
// One that hangs right beside you gives less, or it would wash everything out
// Where a glow stick is follows from the hole itself (its seed), so everybody sees the same ones and nothing has to be sent
import * as THREE from 'three'; import * as M from './main.js'; import { S, toW } from './main.js'; import * as DG from './dig.js'; import * as AR from './arsenal.js'; import { mp } from './mp.js'; import { GLOW, NG } from './torchu.js';
const V = THREE.Vector3, t1 = new V(), t2 = new V(), clamp = THREE.MathUtils.clamp, WARM = [[1, .56, .2], [1, .66, .3], [1, .44, .14]]; let grp, bulb, sticks = [], pick = [], wait = 0, world;
let EXTRA = [];
// is there a stick in this hole, and which way from its middle. Numbers only, so it can be tested
export function stick(seed) { if (seed % 8) return null; const k = seed / 8 | 0, a = k * 2.399963, y = .15 + (k * 7 % 10) * .05; return { a, y, warm: k % 5 !== 0, tone: k % 3 }; }
export function update(dt) {
  if (!grp) return;
  let U = GLOW.uGlowP.value, C = GLOW.uGlowC.value, on = S.under > 1.5 || S.F.rot && S.navAlt < 0.4, b = S.F.b, eye = M.camF, W = on && DG.D.worlds.get(b?.key), L = W?.F?.list;
  if (grp.visible = !!L?.length, !grp.visible) {
    for (let u of U) u.w = 0;
    bulb.intensity = 0;
    return;
  }
  if ((wait -= dt) < 0) {
    wait = 0.2;
    let Q = [];
    for (let i = L.length - 1; i >= 0; i--) {
      let c = L[i];
      if (!c.tube || !c.seed || c.seed % 8) continue;
      let d = Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z);
      d < c.r * 34 + 0.03 && Q.push([d / c.r, c]);
    }
    Q.sort((x, y) => x[0] - y[0]), pick = Q.slice(0, NG - 1).map((q) => q[1]);
  }
  let out = [], put = (p, r, col, d) => {
    let v = toW(t1.copy(p).sub(eye), new V()).multiplyScalar(1e3);
    out.push([v, r, col, d ?? v.length() / r]);
  };
  grp.quaternion.identity();
  for (let s of sticks) s.visible = false;
  let u2 = 0;
  for (let h of EXTRA) h && h.p && put(h.p, h.r, h.col, 0);
  for (let h of mp.others.values()) if (h.s && !h.away && h.mode === 2 && h.body === b && h.deep > 1.5 && h.apart < 900) {
    t2.copy(h.man).addScaledVector(t1.copy(h.man).normalize(), 12e-4);
    let d = clamp(h.apart / 11, 0.1, 1);
    put(t2, Math.max(4, DG.D.dark.reach * 2.4), [0.22 * d, 0.56 * d, 0.95 * d]);
  }
  for (let h of AR.AR.drops) if (h.mesh && h.p.distanceTo(eye) < 0.06 * (h.big || 1) && (S.under > 3 || h.big)) {
    let d = h.mesh.glow.material.color, p = h.big || 1;
    t2.copy(h.p).addScaledVector(t1.copy(h.p).normalize(), 1e-3 * p);
    {
      let m = h.big ? 0.42 : 1.5;
      put(t2, 5 * p, [d.r * m, d.g * m, d.b * m], 0);
    }
  }
  for (let h of pick) {
    let d = stick(h.seed);
    if (!d) continue;
    let p = new V(h.x, h.y, h.z).normalize(), up = new V(0, 1, 0).cross(p);
    up.lengthSq() < 1e-6 && up.set(1, 0, 0), up.normalize();
    let g = new V().crossVectors(p, up), y = Math.sqrt(1 - d.y * d.y), v = new V(h.x, h.y, h.z).addScaledVector(up, Math.cos(d.a) * y * h.r * 0.8).addScaledVector(g, Math.sin(d.a) * y * h.r * 0.8).addScaledVector(p, d.y * h.r * 0.8), w = DG.D.dark.ringC, M2 = d.warm ? WARM[d.tone] : [w[0] * 0.9 + 0.08, w[1] * 0.9 + 0.08, w[2] * 0.9 + 0.08], at = h.r * 1e3 * 2.5, S2 = DG.D.dark.hot ?? 1, x2 = v.distanceTo(eye) * 1e3 / at, x = S2 * (0.4 + 0.6 * clamp((x2 - 0.25) / 1.1, 0, 1));
    put(v, at, M2.map((E) => E * x));
    let T = sticks[u2++];
    T && (T.visible = true, T.position.copy(out.at(-1)[0]), T.scale.setScalar(h.r * 1e3 * 0.05), T.material.color.setRGB(M2[0] * 2.2 + 0.5, M2[1] * 2.2 + 0.5, M2[2] * 2.2 + 0.5), T.quaternion.setFromAxisAngle(t1.set(d.y, 0.3, 0.8).normalize(), d.a));
  }
  {
    let h = S.mode === "WALK" && S.view !== 1 ? toW(t2.copy(S.man.pos).sub(eye), new V()).multiplyScalar(1e3) : new V(), l = null, q = 1 / 0;
    for (let m of out) {
      let g = m[0].distanceTo(h) / m[1];
      g < q && (q = g, l = m);
    }
    l && q < 4 ? (bulb.position.copy(l[0]), bulb.color.setRGB(...l[2]), bulb.distance = l[1] * 5, bulb.intensity = 1.6 * l[1] * l[1]) : bulb.intensity = 0;
  }
  out.sort((h, d) => h[3] - d[3]);
  for (let h = 0; h < NG; h++) {
    let d = out[h];
    if (!d) {
      U[h].w = 0;
      continue;
    }
    let p = 0.93 + 0.07 * Math.sin(S.time * (3 + h * 0.7) + h * 2);
    U[h].set(d[0].x, d[0].y, d[0].z, d[1]), C[h].set(d[2][0] * p, d[2][1] * p, d[2][2] * p);
  }
}
// how far the nearest light is, as a part of how far it shines
export const near = () => { let d = null; for (const u of GLOW.uGlowP.value) if (u.w > 0) { const l = Math.hypot(u.x, u.y, u.z) / u.w; if (d === null || l < d) d = +l.toFixed(2); } return d; };
export function init(w) { world = w; grp = new THREE.Group(); w.scene.add(grp); w.hide.push(grp); bulb = new THREE.PointLight(0xffffff, 0, 20, 2); w.scene.add(bulb); const g = new THREE.CapsuleGeometry(.45, 2.6, 3, 8); for (let i = 0; i < NG; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ toneMapped: false })); m.frustumCulled = false; m.visible = false; sticks.push(m); grp.add(m); } }
export { EXTRA };
