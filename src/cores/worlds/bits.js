// bits.js v1.0 - small parts that the worlds' own code shares: bridges, many of one shape, dots, showers, gates. No graphics import: everything comes in through ctx (x)
export const TAU = Math.PI * 2;
export const amb = (prompt, lufs = -27) => ({ prompt, sec: 20, loop: true, lufs });
export const snd = (prompt, sec, lufs) => ({ prompt, sec, ...(lufs ? { lufs } : {}) });
// a 2 m piece at this height has its top level with the neck floor, at -6 m
export const deck = R => -7 / R;
export const bridge = (R, from, color, w = 5) => ({ shape: 'slab', at: [(from + R - 10) / 2 / R, deck(R), 0], size: [R - 10 - from, 2, w], color });
// ---------------------------------------------------------------- bits for the custom hooks
export const sphere = (r, v = [0, 0, 0]) => { let l; do { v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; l = Math.hypot(...v); } while (l > 1 || l < .1); return v.map(a => a / l); };
export const mesh = (x, geo, mat, pos, to = x.content) => { const o = new x.THREE.Mesh(geo, mat); o.frustumCulled = false; if (pos) o.position.set(...pos); to.add(o); return o; };
export const glow = (x, color, opacity = 1) => new x.THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: x.THREE.DoubleSide, blending: x.THREE.AdditiveBlending });
export const flat = (x, color) => new x.THREE.MeshBasicMaterial({ color });
// many of one shape in one draw call. list: { p: [x,y,z], r: [euler], q, s: number or [x,y,z], c: colour }
export function many(x, geo, mat, list, to = x.content) {
  const T = x.THREE, m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), c = new T.Color();
  list.forEach((o, i) => { p.set(...o.p); if (o.q) q.copy(o.q); else q.setFromEuler(e.set(...(o.r || [0, 0, 0]))); if (Array.isArray(o.s)) s.set(...o.s); else s.setScalar(o.s ?? 1); m.setMatrixAt(i, M.compose(p, q, s)); if (o.c) m.setColorAt(i, c.set(o.c)); });
  m.frustumCulled = false; to.add(m); return m;
}
export function dots(x, n, at, color, size, to = x.content, opacity = .9) {
  const T = x.THREE, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) P.set(at(i), i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
  const o = new T.Points(g, new T.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); o.frustumCulled = false; to.add(o); return o;
}
// now and then: every a to b seconds
export const clock = (x, a, b, r, fn) => { let next = null; return () => { if (next === null || next - x.t > b * 2) next = x.t + a * (.3 + r()); if (x.t > next) { next = x.t + a + r() * (b - a); fn(); } }; };
// things streaming past you on the way down (not in the chamber): hail, soot, sparks
export function shower(x, r, { n = 240, color = '#ffffff', size = .16, v = [14, -2, 0], box = 9 } = {}) {
  const o = dots(x, n, () => [(r() - .5) * box * 2, (r() - .5) * box, (r() - .5) * box * 2], color, size, x.fixed), P = o.geometry.attributes.position;
  return () => {
    o.visible = !x.me.inside; if (!o.visible) return; const m = x.me.local; o.position.set(m.x, m.y + 1.5, m.z);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const h = k === 1 ? box / 2 : box; let a = P.array[i * 3 + k] + v[k] * x.dt * (.7 + (i % 7) / 10); if (a > h) a -= 2 * h; else if (a < -h) a += 2 * h; P.array[i * 3 + k] = a; } P.needsUpdate = true;
  };
}
// something on the face of the door, in the neck; it bursts apart when the door gives. dx: metres in front of the seal
export function gate(x, dx = 1.3) {
  const g = new x.THREE.Group(), at = x.R + 6 + dx; g.position.set(at, x.content.position.y, 0); x.fixed.add(g); let t = x.stagesLeft() ? 0 : 9; g.visible = !t;
  return { g, get shut() { return x.stagesLeft() > 0; }, update() { if (x.stagesLeft() || t > 1.4) return; t += x.dt; const k = Math.min(1, t / 1.4); for (const o of g.children) { o.position.y *= 1 + x.dt * 3; o.position.z *= 1 + x.dt * 3; o.position.x -= x.dt * (3 + k * 6); o.rotation.z += x.dt * 4; o.scale.multiplyScalar(Math.max(0, 1 - x.dt * 1.6)); } g.visible = t < 1.4; } };
}
// pieces set round the way down, in the layers asked for. fn(point on the way, its direction as a quaternion, its number) -> list items
export const alongTube = (x, strata, every, fn) => { const T = x.THREE, Z = new T.Vector3(0, 0, 1); return x.along(strata, every).flatMap((p, i) => fn(p, new T.Quaternion().setFromUnitVectors(Z, new T.Vector3(p.tx, p.ty, p.tz).normalize()), i)); };
export const onWall = (p, a, k = .92) => { const sx = -p.tz, sz = p.tx, l = Math.hypot(sx, sz) || 1; return [p.x + sx / l * Math.cos(a) * p.r * k, p.y + Math.sin(a) * p.r * k, p.z + sz / l * Math.cos(a) * p.r * k]; };
export const chamberOf = (x, p) => ({ x: p[0], y: p[1] - x.content.position.y, z: p[2] });
// for a hollow at the middle of a world, where down is towards the heart: a place h metres from the middle in direction d, standing upright there. Goes straight into many()
export const stand = (x, d, h, turn = 0) => { const T = x.THREE, n = new T.Vector3(...d).normalize(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), n); if (turn) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn)); return { p: [n.x * h, n.y * h, n.z * h], q, n }; };
// n directions, evenly over a ball
export const spread = n => Array.from({ length: n }, (_, i) => { const y = 1 - 2 * (i + .5) / n, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
export const near = (m, p, r) => Math.hypot(m.x - p[0], m.y - p[1], m.z - p[2]) < r;
