// outer.js v1.0 - cores of Uranus, Neptune, Pluto and their moons. The format is in ../README.md. No imports: a world's own code (custom) works only through ctx.
const TAU = Math.PI * 2;
const amb = (prompt, lufs = -27) => ({ prompt, sec: 20, loop: true, lufs });
const snd = (prompt, sec, lufs) => ({ prompt, sec, ...(lufs ? { lufs } : {}) });
// a 2 m piece at this height has its top level with the neck floor, at -6 m
const deck = R => -7 / R;
const bridge = (R, from, color, w = 5) => ({ shape: 'slab', at: [(from + R - 10) / 2 / R, deck(R), 0], size: [R - 10 - from, 2, w], color });
// ---------------------------------------------------------------- bits for the custom hooks
const sphere = (r, v = [0, 0, 0]) => { let l; do { v = [r() * 2 - 1, r() * 2 - 1, r() * 2 - 1]; l = Math.hypot(...v); } while (l > 1 || l < .1); return v.map(a => a / l); };
const mesh = (x, geo, mat, pos, to = x.content) => { const o = new x.THREE.Mesh(geo, mat); o.frustumCulled = false; if (pos) o.position.set(...pos); to.add(o); return o; };
const glow = (x, color, opacity = 1) => new x.THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: x.THREE.DoubleSide, blending: x.THREE.AdditiveBlending });
const flat = (x, color) => new x.THREE.MeshBasicMaterial({ color });
// many of one shape in one draw call. list: { p: [x,y,z], r: [euler], q, s: number or [x,y,z], c: colour }
function many(x, geo, mat, list, to = x.content) {
  const T = x.THREE, m = new T.InstancedMesh(geo, mat, list.length), M = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), p = new T.Vector3(), s = new T.Vector3(), c = new T.Color();
  list.forEach((o, i) => { p.set(...o.p); if (o.q) q.copy(o.q); else q.setFromEuler(e.set(...(o.r || [0, 0, 0]))); if (Array.isArray(o.s)) s.set(...o.s); else s.setScalar(o.s ?? 1); m.setMatrixAt(i, M.compose(p, q, s)); if (o.c) m.setColorAt(i, c.set(o.c)); });
  m.frustumCulled = false; to.add(m); return m;
}
function dots(x, n, at, color, size, to = x.content, opacity = .9) {
  const T = x.THREE, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) P.set(at(i), i * 3); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3));
  const o = new T.Points(g, new T.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); o.frustumCulled = false; to.add(o); return o;
}
// now and then: every a to b seconds
const clock = (x, a, b, r, fn) => { let next = null; return () => { if (next === null || next - x.t > b * 2) next = x.t + a * (.3 + r()); if (x.t > next) { next = x.t + a + r() * (b - a); fn(); } }; };
// things streaming past you on the way down (not in the chamber): hail, soot, sparks
function shower(x, r, { n = 240, color = '#ffffff', size = .16, v = [14, -2, 0], box = 9 } = {}) {
  const o = dots(x, n, () => [(r() - .5) * box * 2, (r() - .5) * box, (r() - .5) * box * 2], color, size, x.fixed), P = o.geometry.attributes.position;
  return () => {
    o.visible = !x.me.inside; if (!o.visible) return; const m = x.me.local; o.position.set(m.x, m.y + 1.5, m.z);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const h = k === 1 ? box / 2 : box; let a = P.array[i * 3 + k] + v[k] * x.dt * (.7 + (i % 7) / 10); if (a > h) a -= 2 * h; else if (a < -h) a += 2 * h; P.array[i * 3 + k] = a; } P.needsUpdate = true;
  };
}
// something on the face of the door, in the neck; it bursts apart when the door gives. dx: metres in front of the seal
function gate(x, dx = 1.3) {
  const g = new x.THREE.Group(), at = x.R + 6 + dx; g.position.set(at, x.content.position.y, 0); x.fixed.add(g); let t = x.stagesLeft() ? 0 : 9; g.visible = !t;
  return { g, get shut() { return x.stagesLeft() > 0; }, update() { if (x.stagesLeft() || t > 1.4) return; t += x.dt; const k = Math.min(1, t / 1.4); for (const o of g.children) { o.position.y *= 1 + x.dt * 3; o.position.z *= 1 + x.dt * 3; o.position.x -= x.dt * (3 + k * 6); o.rotation.z += x.dt * 4; o.scale.multiplyScalar(Math.max(0, 1 - x.dt * 1.6)); } g.visible = t < 1.4; } };
}
// pieces set round the way down, in the layers asked for. fn(point on the way, its direction as a quaternion, its number) -> list items
const alongTube = (x, strata, every, fn) => { const T = x.THREE, Z = new T.Vector3(0, 0, 1); return x.along(strata, every).flatMap((p, i) => fn(p, new T.Quaternion().setFromUnitVectors(Z, new T.Vector3(p.tx, p.ty, p.tz).normalize()), i)); };
const onWall = (p, a, k = .92) => { const sx = -p.tz, sz = p.tx, l = Math.hypot(sx, sz) || 1; return [p.x + sx / l * Math.cos(a) * p.r * k, p.y + Math.sin(a) * p.r * k, p.z + sz / l * Math.cos(a) * p.r * k]; };
const chamberOf = (x, p) => ({ x: p[0], y: p[1] - x.content.position.y, z: p[2] });
// ================================================================ Uranus: the planet on its side
const uranus = {
  key: 'uranus', name: 'The Sideways Emerald Gyroscope', place: 'below the pale cyan cloud tops', site: [10, 40], difficulty: 4,
  theme: { rock: '#4f8f92', rock2: '#1c3c48', vein: '#5fffe0', fog: '#0a2a30', dens: .0038, amb: '#1f4a50', light: '#a8ffec', lightI: 1.7, reach: 110 },
  strata: [
    { name: 'Silky ammonia clouds', to: 55, hard: 1, temp: -197, atm: 1, color: '#a4dcdc', story: 'Pale cyan cloud, thick as silk. Somewhere below it is ice.' },
    { name: 'Sideways ice-slate tunnels', to: 115, hard: 2, temp: -150, atm: 4, color: '#5f8a94', story: 'Every layer of slate runs up the wall. The whole planet is lying on its side.' },
    { name: 'Diamond hail shafts', to: 180, hard: 3, temp: -96, atm: 12, hazard: 'pressure', color: '#3f7f88', story: 'Diamonds are raining sideways. They rattle off your armour.' },
    { name: 'Tilted mantle ring', to: 260, hard: 4, temp: 14, atm: 40, color: '#2a5a66', story: 'A ring of pale aqua metal is spinning somewhere ahead.' },
  ],
  chamber: { R: 150, gravity: 3.2, heart: { r: 5, style: 'crystal', color: '#7affd8', spin: .9 } },
  seal: {
    name: 'Tilted gyroscope gate', open: 'iris', color: '#8fe0d8',
    stages: [{ type: 'nodes', label: 'stabilizer node', goal: 'Shoot the three teal stabilizer nodes', n: 3, hp: 420, r: .62, color: '#1fffc8' }],
  },
  vault: { count: 6, kinds: ['beam', 'plasma', 'nova', 'rail'], plinth: 'glass', ring: { r: .105, y: -.045 } },
  reverb: 'crystalline', footstep: 'ice', descent: { radius: 5, turn: 40, slope: 22 },
  platforms: [
    { shape: 'ring', at: [0, deck(150), 0], r0: .05, r1: .16, h: 2, style: 'glass', color: '#8ff0e0' },          // the aqua-crystal dock, through the hole of the torus
    bridge(150, 22, '#5fb0b4'),
    { shape: 'disc', at: [0, -.72, 0], r: .5, h: 2, tag: 'crystal', style: 'glass', color: '#6fd8c8' },
    { shape: 'steps', from: [.86, -.09, .12], to: [.36, -.68, .2], n: 12, r: 4.5, color: '#4f9aa0', style: 'glass' },
    { shape: 'disc', at: [.1, -.36, .48], r: .07, h: 2, style: 'glass', color: '#9ff0d0', move: { type: 'orbit', speed: .07 } },
    { shape: 'disc', at: [-.46, -.24, -.14], r: .06, h: 2, style: 'glass', color: '#9fe8ff', move: { type: 'orbit', speed: .07 } },
    { shape: 'ring', at: [0, -.42, 0], r0: .56, r1: .64, h: 1.8, style: 'glass', color: '#5ac8b8', move: { type: 'spin', speed: .05 } },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 240, size: [4, 22], color: '#6fe8d0', glow: .35 },
    { kit: 'prism', where: 'shell', n: 90, size: [10, 30], color: '#a8ffe0', glow: .18 },
    { kit: 'prism', where: 'volume', n: 90, size: [.8, 3], color: '#d8fff4', glow: .7 },
  ],
  twists: [
    { use: 'tilt', amp: .17, period: 26 },
    { use: 'particles', kind: 'rain', n: 1100, speed: 3.5, dir: [1, -.1, 0], color: '#e8fffc', size: 1.4 },
    { use: 'particles', kind: 'dust', n: 500, speed: .25, color: '#3fd8c8', size: 2.4 },
    { use: 'shootables', kind: 'crystal', n: 16, r: 1.6, rr: .5, y: .2, color: '#8ffff0', sound: 'chime' },
  ],
  story: { mouth: 'Down through the pale cyan, where the world rolls on its side.', enter: 'Arches of aquamarine at an impossible angle, and a diamond torus floating on its edge.' },
  sounds: {
    amb: amb('Ethereal glassy wind harmonics inside a vast crystal chamber, slow bowed glass tones, airy shimmering breeze, serene alien ambience, no melody, no voices'),
    boom: snd('Giant spinning crystal gyroscope ring jamming and halting: grinding glassy screech, heavy metallic clunk, then a bright crystalline iris opening with a deep resonant boom', 6),
    hail: snd('Sudden sideways burst of tiny diamond hail rattling hard against metal armour plating, sharp glittering pings and a rushing gust', 3),
    chime: snd('Large hollow aqua crystal struck by a bullet, one clear glassy ringing tone with long shimmering tail', 2.5, -24),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, sh = shower(x, r, { n: 300, color: '#f0ffff', size: .14, v: [22, -1.5, 0] });
    const torus = new T.Group(); torus.rotation.y = Math.PI / 2; x.content.add(torus); const spin = new T.Group(); torus.add(spin);          // standing on its edge, facing the way in
    mesh(x, new T.TorusGeometry(33, 4.2, 6, 26), x.mat('#3fd8b0', { glow: .55, alpha: .72, grain: .2 }), null, spin);
    mesh(x, new T.TorusGeometry(33, 5.2, 4, 26), x.mat('#a8e8ff', { glow: .3, alpha: .22, grain: 0 }), null, spin);
    const caustics = Array.from({ length: 4 }, (_, i) => mesh(x, new T.TorusGeometry(R * (.55 + i * .11), .45, 4, 120), glow(x, i % 2 ? '#8fffe8' : '#bfe8ff', .22), null));
    // the great arches, every one of them at ninety-eight degrees
    for (let i = 0; i < 6; i++) { const o = mesh(x, new T.TorusGeometry(R * (.66 + (i % 3) * .1), 2.6 - (i % 3) * .5, 5, 80, Math.PI * 1.25), x.mat(i % 2 ? '#8fd8b0' : '#6ff0e0', { glow: .28, grain: .3, alpha: .8 }), null); o.rotation.set(0, i / 6 * TAU, 98 * Math.PI / 180, 'YXZ'); }
    const g = gate(x, 1.7), rings = [4.9, 3.9].map((q, i) => mesh(x, new T.TorusGeometry(q, .22, 6, 40), glow(x, i ? '#e0ffff' : '#6fffe0', .8), [0, 0, 0], g.g));
    const hail = clock(x, 3, 7, r, () => { if (x.me.inside) return; x.sound('hail', null, { v: .8 }); x.shake(.45); });
    let a = 0; return { update() {
      sh(); hail(); spin.rotation.z = x.t * .18; caustics.forEach((o, i) => o.rotation.set(1.71 + Math.sin(x.t * .11 + i) * .3, x.t * (.05 + i * .02) * (i % 2 ? -1 : 1), 0));
      if (g.shut) a += x.dt * 2.4; rings.forEach((o, i) => o.rotation.set(Math.sin(a * .7 + i * 2) * .5, Math.PI / 2 + Math.cos(a * .9 + i) * .45, a * (i ? -1 : 1), 'YXZ')); g.update();
    } };
  },
};
// ================================================================ Miranda: broken and put back wrong
const PATCH = ['#e8f0f4', '#3a3a40', '#8fc8e0', '#6a4a40', '#9a9a9a', '#c8d8d8', '#54606a'];
const miranda = {
  key: 'miranda', name: 'The Frankenstein Shatter-Sphere', place: 'at the foot of Verona Rupes', site: [-18, -12], difficulty: 3,
  theme: { rock: '#8a8e94', rock2: '#35333a', vein: '#38f0ff', fog: '#07101a', dens: .0032, amb: '#2a3844', light: '#9ffff0', lightI: 1.7, reach: 90 },
  strata: [
    { name: 'Sheer cliff rubble', to: 45, hard: 1.5, temp: -187, atm: 0, color: '#c8c8cc', story: 'Cliffs twenty kilometres tall, and you are going down inside one.' },
    { name: 'Patchwork ice and rock', to: 100, hard: 2, temp: -180, atm: 0, color: '#5a7488', story: 'White ice, black rock, white ice. Nothing here matches what is next to it.' },
    { name: 'Shatter seams', to: 160, hard: 3, temp: -160, atm: 0, color: '#8a7a6a', story: 'This moon was broken to pieces once. Somebody, or something, put it back.' },
    { name: 'Reassembled mantle', to: 225, hard: 4, temp: -120, atm: .1, color: '#35525c' },
  ],
  chamber: { R: 135, gravity: 1.1, heart: { r: 12, style: 'crystal', color: '#2fe0cc', spin: .25, bands: 2 } },
  seal: {
    name: 'Bolted patchwork wall', open: 'collapse', color: '#77777e',
    stages: [{ type: 'nodes', label: 'amber fault seam', goal: 'Blow out the bright amber fault seams', n: 5, hp: 230, r: .72, color: '#ffb020' }],
  },
  vault: { count: 6, kinds: ['nova', 'vortex', 'homing', 'grenade', 'plasma'], plinth: 'anvil', on: [0] },
  reverb: 'cavernous', footstep: 'rock', descent: { radius: 5, turn: 30, slope: 26 },
  platforms: [
    { shape: 'disc', at: [-.44, -.34, .26], r: .11, h: 3, color: '#b0784a', style: 'iron', mirror: false },          // 0: the vault, under the hanging slab
    { shape: 'slab', at: [-.44, -.19, .26], size: [40, 9, 32], color: '#d8eef4', style: 'glass', mirror: false },
    bridge(135, 30, '#6a6a74'),
    { shape: 'ring', at: [0, deck(135), 0], r0: .17, r1: .24, h: 2, color: '#54606a', move: { type: 'spin', speed: .06 } },
    { shape: 'steps', from: [.84, -.1, -.1], to: [.32, -.68, -.22], n: 11, r: 4, color: '#7a6a5a' },
    { shape: 'disc', at: [0, -.72, 0], r: .34, h: 3, color: '#3a3a40' },
    { shape: 'slab', at: [.3, -.56, .44], size: [24, 5, 14], color: '#e8f0f4', move: { type: 'bob', amp: 5, period: 13 } },
    { shape: 'slab', at: [-.3, -.6, -.4], size: [16, 4, 26], color: '#2e2e34', move: { type: 'bob', amp: 7, period: 17 } },
    { shape: 'island', at: [.1, -.42, -.55], r: .09, h: 4, color: '#8fc8e0', style: 'glass' },
    { shape: 'slab', at: [-.56, -.14, -.2], size: [18, 3, 11], color: '#6a4a40' },
    { shape: 'disc', at: [.2, -.3, .5], r: .06, h: 3, color: '#9a9a9a', move: { type: 'orbit', speed: .09 } },
    { shape: 'disc', at: [-.2, -.46, -.3], r: .05, h: 3, color: '#c8d8d8', move: { type: 'orbit', speed: -.12 } },
    { shape: 'slab', at: [.44, -.22, .2], size: [9, 2, 20], color: '#54606a' },
    { shape: 'slab', at: [-.34, -.26, .62], size: [20, 7, 9], color: '#c8d8d8' },
    { shape: 'gear', at: [.02, -.52, .18], r: .07, h: 3, color: '#5a5048', style: 'iron', move: { type: 'spin', speed: .5 } },
  ],
  props: [
    { kit: 'rock', where: 'shell', n: 180, size: [6, 22], color: '#c8d4dc' },
    { kit: 'rock', where: 'shell', n: 150, size: [5, 20], color: '#35353c' },
    { kit: 'plate', where: 'shell', n: 110, size: [8, 24], color: '#6a7480' },
    { kit: 'prism', where: 'shell', n: 80, size: [5, 17], color: '#8fd8f0', glow: .35 },
    { kit: 'rock', where: 'volume', n: 110, size: [1, 6], color: '#7a7a80' },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 400, speed: .4, color: '#a8b8c0' },
    { use: 'pads', list: [[.12, -.709, .1], [-.16, -.709, -.12]], power: 11, color: '#3fe8d8', sound: 'pad' },
    { use: 'shootables', kind: 'crystal', n: 14, r: 1.4, rr: .62, y: .05, color: '#5ff0ff', sound: 'clank' },
    { use: 'lichen', n: 40, color: '#ffb020' },
  ],
  story: { mouth: 'A crack at the foot of the tallest cliff there is.', enter: 'A world turned inside out and stitched together again, round a heart that will not sit still.' },
  sounds: {
    amb: amb('Deep unstable cavern inside a shattered moon, low grinding rumble of huge rock and ice plates shifting, faint hollow wind, distant ticking cracks, no music'),
    boom: snd('A crooked wall of bolted ice and rock slabs blown apart at its glowing seams: rapid explosions, metal bolts shearing, mismatched slabs crashing and tumbling, huge echo', 6),
    creak: snd('Sharp tectonic snap and long creaking groan of an enormous ice plate under strain, echoing wildly in a giant cavern', 3),
    clank: snd('Wild echoing metallic clank of a scarred iron slab striking rock, bouncing reverberations', 2.2),
    pad: snd('Sudden burst of gas launching upward from a crack in ice, punchy whoosh', 1.4),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // the way down: a different stone every few metres
    many(x, new T.DodecahedronGeometry(1, 0), x.mat('#ffffff', { grain: .9, vein: .2, veinC: '#38f0ff' }), alongTube(x, [0, 1, 2, 3], 4.5, (p, q, i) => [0, 1, 2].map(k => ({ p: onWall(p, i * 1.7 + k * 2.1, 1.04), r: [r() * 6, r() * 6, r() * 6], s: [.9 + r() * 1.3, .7 + r(), .9 + r() * 1.3], c: PATCH[(i + k * 2) % PATCH.length] }))), x.fixed);
    // jigsaw chunks hanging crooked, and the glowing canyons between the plates
    many(x, new T.BoxGeometry(1, 1, 1), x.mat('#ffffff', { grain: .9, vein: .5, veinC: '#38f0ff' }), Array.from({ length: 70 }, (_, i) => { const d = sphere(r), k = R * (.4 + r() * .42), s = 4 + r() * 11; return { p: d.map(v => v * k), r: [r() * 1.4, r() * 6, r() * 1.4], s: [s, s * (.25 + r() * .5), s * (.5 + r())], c: PATCH[i % PATCH.length] }; }));
    for (let i = 0; i < 9; i++) { const o = mesh(x, new T.TorusGeometry(R * .975, .7, 4, 90, 1.5 + r() * 3), glow(x, '#2fe8ff', .65), null); o.rotation.set(r() * 6, r() * 6, r() * 6); }
    const shell = mesh(x, new T.IcosahedronGeometry(15.5, 1), new T.MeshBasicMaterial({ color: '#ffcc50', wireframe: true }), null);
    // the slab hanging over the vault, with its icicles, and the frame the vault is wedged in
    const vx = -.44 * R, vz = .26 * R;
    many(x, new T.ConeGeometry(1, 1, 5), x.mat('#d8f4ff', { glow: .2, alpha: .85 }), Array.from({ length: 22 }, () => ({ p: [vx + (r() - .5) * 36, -.19 * R - 7, vz + (r() - .5) * 28], r: [Math.PI, 0, 0], s: [.7 + r(), 3 + r() * 6, .7 + r()] })));
    many(x, new T.BoxGeometry(.6, 1, .6), x.mat('#ffb020', { glow: .5 }), [-1, 1].flatMap(a => [-1, 1].map(b => ({ p: [vx + a * 12, -.265 * R, vz + b * 9], r: [b * .18, 0, a * .22], s: [1, 20, 1] }))));
    const g = gate(x);
    for (let i = 0; i < 9; i++) { const y = (Math.floor(i / 3) - 1) * 3.2, z = (i % 3 - 1) * 3.2; if (y * y + z * z > 1) { const o = mesh(x, new T.BoxGeometry(.5, 2.6 + r(), 2.4 + r()), x.mat(PATCH[i % PATCH.length], { grain: .7 }), [r() * .3, y, z], g.g); o.rotation.x = (r() - .5) * .5; } }
    const snap = clock(x, 4, 11, r, () => { if (!x.me.local) return; x.sound(r() < .5 ? 'creak' : 'clank', { x: x.me.x + (r() - .5) * 90, y: x.me.y + (r() - .5) * 60, z: x.me.z + (r() - .5) * 90 }, { v: .9, ref: 70 }); if (r() < .3) x.shake(.5); });
    return { update() { if (x.me.inside) snap(); shell.rotation.set(x.t * .31 + Math.sin(x.t * 1.7) * .25, x.t * .23, Math.sin(x.t * 2.3) * .35); shell.position.set(Math.sin(x.t * 2.9) * 1.3, Math.sin(x.t * 3.7) * 1.1, Math.sin(x.t * 2.1) * 1.3); g.update(); } };
  },
};
// ================================================================ Ariel: the bright one
const ariel = {
  key: 'ariel', name: 'The Bright Silver Canyon Dome', place: 'in the Kachina Chasmata', site: [-33, -114], difficulty: 2,
  theme: { rock: '#c4d8dc', rock2: '#86b4ac', vein: '#ffffff', fog: '#42606a', dens: .0022, amb: '#80949c', light: '#ffffff', lightI: 2, reach: 120 },
  strata: [
    { name: 'Silver frost canyon', to: 45, hard: 1, temp: -213, atm: 0, color: '#dce8ee', story: 'Silver frost on every side, bright enough to squint at.' },
    { name: 'Crystal-veined gorge', to: 95, hard: 1.5, temp: -200, atm: 0, color: '#b0ccd8' },
    { name: 'Frozen waterfalls', to: 145, hard: 2, temp: -190, atm: 0, color: '#a8e4e0', story: 'Waterfalls stopped half way down, and nobody has started them again.' },
    { name: 'Silver quartz bed', to: 205, hard: 3, temp: -170, atm: .1, color: '#c8d4e8' },
  ],
  chamber: { R: 125, gravity: 1.6, heart: { r: 9, style: 'crystal', color: '#ffffff', spin: 1.1, bands: 2 } },
  seal: {
    name: 'Frosted quartz lattice', open: 'iris', color: '#dce8f4',
    stages: [{ type: 'nodes', label: 'diamond crossbeam', goal: 'Shatter the inner diamond crossbeams', n: 4, hp: 130, r: .45, color: '#bffcff' }],
  },
  vault: { count: 5, kinds: ['rail', 'beam', 'hitscan', 'plasma'], plinth: 'glass', on: [0] },
  reverb: 'crystalline', footstep: 'ice', descent: { radius: 5, slope: 22 },
  platforms: [
    { shape: 'disc', at: [0, -.42, 0], r: .1, h: 1.6, style: 'glass', color: '#eef8ff', mirror: false },          // 0: the mirrored pavilion over the middle pool
    bridge(125, 26, '#cfe0e4'),
    { shape: 'ring', at: [0, deck(125), 0], r0: .17, r1: .25, h: 2, style: 'glass', color: '#d0f4ec' },
    { shape: 'steps', from: [.2, -.1, .02], to: [.06, -.4, .15], n: 6, r: 3, color: '#e0fff4', style: 'glass' },
    { shape: 'disc', at: [0, -.72, 0], r: .66, h: 2, tag: 'crystal', style: 'glass', color: '#b8e8dc' },
    { shape: 'ring', at: [0, -.66, 0], r0: .5, r1: .6, h: 2, style: 'salt', color: '#e8f4f4' },          // the terraces
    { shape: 'ring', at: [0, -.58, 0], r0: .66, r1: .76, h: 2, style: 'salt', color: '#d8ecec' },
    { shape: 'steps', from: [.84, -.09, -.14], to: [.56, -.62, -.2], n: 9, r: 4, color: '#c0e4e0', style: 'glass' },
  ],
  props: [
    { kit: 'arch', where: 'floor', n: 12, size: [24, 52], color: '#e8fcff', glow: .22 },
    { kit: 'prism', where: 'shell', n: 260, size: [3, 16], color: '#e0f8f4', glow: .4 },
    { kit: 'bulb', where: 'floor', n: 24, size: [5, 16], color: '#8fe8f8', glow: .5, flat: true },          // the cold clear pools
    { kit: 'column', where: 'floor', n: 16, size: [8, 20], color: '#c8ece4', glow: .15, solid: true },
    { kit: 'prism', where: 'volume', n: 80, size: [.5, 2], color: '#ffffff', glow: .9 },
  ],
  twists: [
    { use: 'particles', kind: 'snow', n: 700, speed: .35, color: '#f4ffff', size: 1.2 },
    { use: 'shootables', kind: 'chime', n: 22, r: 1.3, rr: .58, y: -.12, color: '#d8fff0', sound: 'chime' },
    { use: 'pads', list: [[.36, -.71, -.36], [-.36, -.71, .36], [-.4, -.71, -.3]], power: 12, style: 'bubble', color: '#e0ffff', sound: 'chime' },
    { use: 'mirror', rays: 16, color: '#e8ffff', sound: 'sparkle' },
  ],
  story: { mouth: 'A canyon of silver frost goes down, shining.', enter: 'A greenhouse of mint and silver ice, and everything in it throws the light back.' },
  sounds: {
    amb: amb('Bright airy sparkling wind in a huge clean ice greenhouse, gentle glassy shimmer, tiny crisp bell tinkles, calm and cheerful, no melody'),
    boom: snd('Lattice of frosted quartz shattering: humming crystal rising in pitch then breaking into a shower of bright glass shards with a deep clean boom', 5),
    chime: snd('Single crisp airy crystal bell chime with a sparkle of wind', 1.8, -24),
    hum: snd('Frosted quartz lattice humming softly, pure sustained glass tone with faint shimmer', 3.5, -28),
    sparkle: snd('Burst of kaleidoscopic ice sparkles, rapid tiny glassy tinkles scattering outward with a soft whoosh', 1.6, -25),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // frozen falls down the walls
    many(x, new T.CylinderGeometry(.5, 1.1, 1, 7), x.mat('#d8ffff', { glow: .45, alpha: .6, grain: .9 }), alongTube(x, [0, 1, 2], 11, (p, q, i) => [0, 1, 2].map(k => ({ p: onWall(p, (i % 2 ? Math.PI : 0) + (k - 1) * .22, .9), s: [.45 + r() * .4, p.r * (1.2 + r() * .6), .45 + r() * .4] }))), x.fixed);
    // the pavilion's roof on its posts
    const py = -.42 * R; many(x, new T.CylinderGeometry(.22, .3, 8, 8), x.mat('#f4ffff', { glow: .35 }), Array.from({ length: 8 }, (_, i) => ({ p: [Math.cos(i / 8 * TAU) * 11.5, py + 4.8, Math.sin(i / 8 * TAU) * 11.5] })));
    mesh(x, new T.SphereGeometry(12.4, 32, 8, 0, TAU, 0, .62), x.mat('#eaffff', { glow: .4, alpha: .45, grain: 0, side: T.DoubleSide }), [0, py - 1.2, 0]);
    // the kaleidoscope: it lives in the muzzle flash
    const sets = ['#9fffd8', '#ffffff', '#a8d8ff'].map(c => dots(x, 260, () => sphere(r).map(v => v * R * .95), c, 2.6, x.content, 0));
    const g = gate(x); for (let i = -2; i <= 2; i++) for (const a of [.785, -.785]) { const o = mesh(x, new T.BoxGeometry(.16, 10.5 - Math.abs(i) * 2, .16), glow(x, '#dffcff', .6), [0, Math.sin(a) * i * 2.1, -Math.cos(a) * i * 2.1], g.g); o.rotation.x = a; }
    let k = 0, up = false, wait = 0, hum = 0, spark = 0;
    return { update() {
      const m = x.me; if (x.firing) { k = 1; if (x.t > spark) { spark = x.t + 1.1; x.sound('sparkle', null, { v: .5 }); } } else k = Math.max(0, k - x.dt * 2.2);
      sets.forEach((o, i) => { o.material.opacity = k * (.35 + .65 * Math.abs(Math.sin(x.t * 23 + i * 2.1))); o.rotation.set(i * x.t * .3, x.t * .5 * (i - 1), 0); }); if (k > 0) x.flare(k * .6 * Math.abs(Math.sin(x.t * 31)));
      if (m.inside && m.air && !up && x.t > wait) { wait = x.t + .8; x.sound('chime', null, { v: .5, rate: .9 + r() * .5 }); } up = m.air;
      if (g.shut && m.local && x.t > hum && Math.hypot(m.local.x - x.R - 6, m.local.y - x.content.position.y) < 30) { hum = x.t + 3; x.sound('hum', { x: x.R + 6, y: 0, z: 0 }, { v: .8 }); }
      g.update();
    } };
  },
};
// ================================================================ Umbriel: the dark one
const umbriel = {
  key: 'umbriel', name: 'The Midnight Ring Crypt', place: 'under the bright ring of Wunda crater', site: [-8, -86], difficulty: 3,
  theme: { rock: '#121216', rock2: '#050508', vein: '#5a48d0', fog: '#000000', dens: .0046, amb: '#1c1c2c', fill: 2.6, light: '#ffffff', lightI: 2.3, reach: 62 },
  strata: [
    { name: 'Soot-black crust', to: 50, hard: 2, temp: -198, atm: 0, color: '#141416', story: 'The ice is black as soot. Your beam goes in and does not come out. High beams, or night sight.' },
    { name: 'Lightless shafts', to: 110, hard: 2.5, temp: -205, atm: 0, color: '#0e0e12' },
    { name: 'Signpost ring tunnels', to: 170, hard: 3.5, temp: -200, atm: 0, color: '#121018', story: 'Pale indigo rings round the walls, evenly spaced. Signs, for somebody who reads them.' },
    { name: 'Crypt mantle', to: 235, hard: 4.5, temp: -150, atm: .1, color: '#0c0a10' },
  ],
  chamber: { R: 130, gravity: 1.5, heart: { r: 13, style: 'iron', color: '#141022', spin: .08 } },
  seal: {
    name: 'Matte black vault stone', open: 'inward', color: '#050506',
    stages: [{ type: 'nodes', label: 'halo segment', goal: 'Blast the bright halo segments', n: 6, hp: 110, r: .84, color: '#ffffff' }],
  },
  vault: { count: 4, kinds: ['vortex', 'rail', 'blade', 'hitscan'], plinth: 'anvil', on: [0] },
  reverb: 'cavernous', footstep: 'dust', descent: { radius: 4.5, slope: 24 },
  platforms: [
    { shape: 'disc', at: [.33, deck(130), 0], r: .065, h: 2, color: '#08080a', mirror: false },          // 0: the black pedestal, silhouetted before the ring
    bridge(130, 40, '#17171c', 4),
    { shape: 'disc', at: [0, -.72, 0], r: .6, h: 2, color: '#09090d' },
    { shape: 'steps', from: [.84, -.09, .1], to: [.36, -.68, .2], n: 11, r: 4, color: '#101016' },
    { shape: 'ring', at: [0, -.4, 0], r0: .5, r1: .57, h: 1.6, color: '#0e0e14' },
    { shape: 'disc', at: [-.48, -.22, .2], r: .06, h: 2, color: '#0e0e14' },
    { shape: 'disc', at: [.14, -.26, -.5], r: .06, h: 2, color: '#0e0e14', move: { type: 'bob', amp: 6, period: 21 } },
  ],
  props: [
    { kit: 'spike', where: 'floor', n: 90, size: [2, 12], color: '#0b0b10', solid: true },
    { kit: 'spike', where: 'shell', n: 220, size: [3, 18], color: '#0d0c12' },
    { kit: 'column', where: 'floor', n: 18, size: [10, 30], color: '#101014', solid: true },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 240, speed: .1, color: '#4a3a78' },
    { use: 'lichen', n: 34, color: '#8a78ff' },
  ],
  story: { mouth: 'The blackest hole on the blackest moon.', enter: 'One white ring, sharp as a blade, round something that gives nothing back.' },
  sounds: {
    amb: amb('Deep hollow breathy wind in a pitch black crypt, eerie very low sub bass tones, long empty silences, horror noir atmosphere, no music', -28),
    boom: snd('Massive round stone vault door unsealing in darkness: white energy halo bursting, heavy stone grinding inward, very deep sub boom with long hollow tail', 6),
    thunder: snd('Sudden dry crack of lightning inside a huge enclosed cavern, then a short low rolling rumble', 3),
    breath: snd('Eerie low drone swell like a huge hollow breath, unsettling sub tone rising and fading', 5, -28),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, U = x.U;
    // the signposts
    many(x, new T.TorusGeometry(1, .03, 5, 40), flat(x, '#6a5cc8'), alongTube(x, [2, 3], 13, (p, q) => [{ p: [p.x, p.y, p.z], q, s: p.r - .5 }]), x.fixed);
    // the one white ring, facing the way in
    const ring = mesh(x, new T.TorusGeometry(31, .75, 8, 160), flat(x, '#ffffff'), null); ring.rotation.y = Math.PI / 2;
    const halo = mesh(x, new T.TorusGeometry(31, 2.6, 8, 160), glow(x, '#cfd4ff', .13), null); halo.rotation.y = Math.PI / 2;
    const mist = Array.from({ length: 5 }, (_, i) => { const o = mesh(x, new T.CircleGeometry(R * (.66 - i * .05), 48).rotateX(-Math.PI / 2), glow(x, '#7a58c8', .045), [0, x.floor + 2 + i * 2.4, 0]); return o; });
    const eyes = new T.Group(); x.content.add(eyes); const at = Array.from({ length: 16 }, () => { const a = r() * TAU, d = R * (.25 + r() * .4); return [Math.cos(a) * d, x.floor + 2 + r() * 7, Math.sin(a) * d]; });
    dots(x, 32, i => { const p = at[i >> 1]; return [p[0] + (i % 2 ? .45 : -.45), p[1], p[2]]; }, '#ff3050', .5, eyes);
    const crown = gate(x, 1.1); const c = mesh(x, new T.TorusGeometry(5.4, .28, 8, 60), flat(x, '#ffffff'), [0, 0, 0], crown.g); c.rotation.y = Math.PI / 2;
    const base = U.uAmb.value.clone(), hot = new T.Color('#9c98e0'); let flash = 0;
    const bolt = clock(x, 6, 15, r, () => { flash = .5; x.sound('thunder', null, { v: .8 }); }), sigh = clock(x, 11, 22, r, () => x.sound('breath', null, { v: .7 }));
    return { update() {
      if (x.me.inside) { bolt(); sigh(); } flash = Math.max(0, flash - x.dt);
      const on = flash > 0 && Math.sin(flash * 47) > -.2; U.uAmb.value.copy(base); if (on) { U.uAmb.value.lerp(hot, Math.min(1, flash * 2.4)); x.flare(.3); } eyes.visible = !on && Math.sin(x.t * .9) > -.7;
      mist.forEach((o, i) => { o.position.y = x.floor + 2 + i * 2.4 + Math.sin(x.t * .3 + i) * 1.2; o.rotation.y = x.t * .02 * (i % 2 ? -1 : 1); }); crown.update();
    } };
  },
};
// ================================================================ Titania: the court
const titania = {
  key: 'titania', name: 'The Frosted Crown Amphitheatre', place: 'the floor of Messina Chasma', site: [-33, -25], difficulty: 3,
  theme: { rock: '#b08e9c', rock2: '#4a3a50', vein: '#ffc8dc', fog: '#1e1220', dens: .003, amb: '#48364a', light: '#ffd4a8', lightI: 1.9, reach: 115 },
  strata: [
    { name: 'Rose ice-rock trench', to: 50, hard: 1.5, temp: -203, atm: 0, color: '#c8a4a8', story: 'A fault trench the colour of old roses.' },
    { name: 'Buttressed caverns', to: 110, hard: 2.5, temp: -195, atm: 0, color: '#a4848e' },
    { name: 'Echo galleries', to: 170, hard: 3, temp: -180, atm: 0, color: '#8a707e', story: 'Your own step comes back to you, three times.' },
    { name: 'Crown foundations', to: 240, hard: 4, temp: -140, atm: .2, color: '#58485a' },
  ],
  chamber: { R: 145, gravity: 2, heart: { r: 7, style: 'crystal', color: '#ffe0ea', spin: .25 } },
  seal: {
    name: 'Archway of the three crests', open: 'collapse', color: '#705c6c', engraving: 'THE COURT IS IN SESSION',
    stages: [{ type: 'nodes', label: 'crown-crest lock', goal: 'Destroy all three crown crests', n: 3, hp: 420, r: .68, color: '#ffd8e8' }],
  },
  vault: { count: 6, kinds: ['rail', 'hitscan', 'beam', 'bullet', 'blade'], plinth: 'glass', on: [0] },
  reverb: 'cathedral', footstep: 'street', descent: { radius: 5.5, slope: 22 },
  platforms: [
    { shape: 'disc', at: [.34, deck(145), 0], r: .085, h: 2, style: 'glass', color: '#ffc0d4', mirror: false },          // 0: the dais in the front box
    bridge(145, 52, '#8a7080', 6),
    { shape: 'disc', at: [0, -.72, 0], r: .52, h: 2, tag: 'rink', style: 'glass', color: '#d8d0ec' },
    { shape: 'ring', at: [0, -.6, 0], r0: .55, r1: .66, h: 2, style: 'salt', color: '#d0a8b4' },          // the tiers
    { shape: 'ring', at: [0, -.44, 0], r0: .68, r1: .78, h: 2, style: 'salt', color: '#c094a4' },
    { shape: 'ring', at: [0, -.26, 0], r0: .8, r1: .89, h: 2, style: 'salt', color: '#b08494' },
    { shape: 'ring', at: [0, deck(145), 0], r0: .84, r1: .93, h: 2, style: 'salt', color: '#d8b4bc' },          // the royal circle, level with the way in
    { shape: 'steps', from: [-.86, -.09, .08], to: [-.74, -.56, .26], n: 10, r: 4.5, color: '#b898a8' },
    { shape: 'steps', from: [-.68, -.46, .34], to: [-.42, -.7, .34], n: 6, r: 4.5, color: '#b898a8' },
  ],
  props: [
    { kit: 'arch', where: 'floor', n: 10, size: [20, 34], color: '#d8b0bc', glow: .08 },
    { kit: 'prism', where: 'ceil', n: 150, size: [3, 15], color: '#ffd8e4', glow: .3 },
    { kit: 'column', where: 'shell', n: 90, size: [8, 22], color: '#a88894' },
  ],
  twists: [
    { use: 'particles', kind: 'snow', n: 350, speed: .25, color: '#ffe4ec' },
    { use: 'shootables', kind: 'chime', n: 26, r: 1.1, rr: .2, y: .14, color: '#ffe8f0', sound: 'chime' },
    { use: 'curtains', n: 6, color: '#e0b0c8', w: 18, h: 40, rr: .72 },
  ],
  story: { mouth: 'A trench in rose ice, and somewhere under it, applause that never ends.', enter: 'Balcony over balcony round a floor of mirror ice. You have the stage.' },
  sounds: {
    amb: amb('Vast empty frozen concert hall, soft airy room tone, distant choir-like wind, faint chandelier crystals tinkling, regal and calm, no melody', -28),
    boom: snd('Grand quartz and slate archway breaking: three crystal crests cracking in turn, then a tall frosted barrier shattering with cathedral reverb and deep boom', 6),
    echo: snd('A single distant gunshot echoing around the curved balconies of a grand empty concert hall, long rich reverberating tail', 3.5, -26),
    step: snd('One boot heel click on polished ice in a huge concert hall, crisp with long echo', 2, -28),
    chime: snd('Crystal chandelier drop struck, delicate ringing glass tone', 2, -25),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // buttresses on the way down
    many(x, new T.CylinderGeometry(.35, .8, 1, 6), x.mat('#e0c4cc', { glow: .1, grain: .9 }), alongTube(x, [0, 1, 2, 3], 9, p => [0, Math.PI].map(a => ({ p: onWall(p, a, .96), s: [1, p.r * 2, 1] }))), x.fixed);
    // the chandelier, silver and rose, round the middle
    const ch = new T.Group(); x.content.add(ch); const silver = x.mat('#e8e0f0', { glow: .5, grain: .1 }), rose = x.mat('#ffb0c8', { glow: .9, alpha: .85, grain: 0 });
    for (const [y, q] of [[14, 8], [5, 15], [-6, 21], [-15, 12]]) { mesh(x, new T.TorusGeometry(q, .35, 6, 80).rotateX(Math.PI / 2), silver, [0, y, 0], ch); many(x, new T.OctahedronGeometry(1, 0).scale(.45, 1.6, .45), rose, Array.from({ length: Math.round(q * 1.4) }, (_, i) => { const a = i / Math.round(q * 1.4) * TAU; return { p: [Math.cos(a) * q, y - 2.2 - (i % 2), Math.sin(a) * q] }; }), ch); }
    mesh(x, new T.CylinderGeometry(.3, .3, R - 16, 6), silver, [0, (R + 16) / 2, 0]);
    const beams = Array.from({ length: 6 }, (_, i) => { const o = mesh(x, new T.CylinderGeometry(.3, 8, R * .9, 16, 1, true).translate(0, -R * .45, 0), glow(x, i % 2 ? '#a8ccff' : '#ffd0a0', .07), null); return o; });
    // the arch on the door, and the crests
    const g = gate(x, 1.2), arch = mesh(x, new T.TorusGeometry(5.2, .5, 6, 40, Math.PI), x.mat('#ffc8dc', { glow: .3 }), [0, 0, 0], g.g); arch.rotation.y = Math.PI / 2;
    for (let j = 0; j < 3; j++) { const a = j / 3 * TAU + .79; for (let k = -1; k <= 1; k++) { const o = mesh(x, new T.ConeGeometry(.28, 1.3 - Math.abs(k) * .4, 4), x.mat('#fff0f6', { glow: .8 }), [.1, Math.sin(a) * 4.08 + 1 - Math.abs(k) * .2, Math.cos(a) * 4.08 + k * .5], g.g); o.scale.x = .4; } }
    const later = []; let shot = 0, stepped = 0;
    const echo = (name, v) => { for (let k = 1; k <= 3; k++) later.push({ t: x.t + k * .34, name, v: v / (k * 1.4) }); };
    return {
      update() {
        const m = x.me; if (m.inside && m.onFloor && m.tag === 'rink') x.slip(.975);
        if (x.firing && m.inside && x.t > shot) { shot = x.t + .55; echo('echo', .8); }
        for (let i = later.length - 1; i >= 0; i--) if (x.t >= later[i].t || later[i].t - x.t > 3) { const q = later.splice(i, 1)[0], d = sphere(r); x.sound(q.name, { x: d[0] * R * .8, y: d[1] * R * .3, z: d[2] * R * .8 }, { v: q.v, ref: R }); }
        ch.rotation.y = x.t * .09; beams.forEach((o, i) => o.rotation.set(0, i / 6 * TAU + x.t * .12, .75 + Math.sin(x.t * .4 + i) * .25, 'YXZ')); g.update();
      },
      step() { const m = x.me; if (m.inside && m.speed > 3 && x.t > stepped) { stepped = x.t + .7; echo('step', .5); } },
    };
  },
};
// ================================================================ Oberon: the heart that beats
const oberon = {
  key: 'oberon', name: 'The Red-Vein Relic Cavern', place: 'under the dark floor of Hamlet crater', site: [-46, 44], difficulty: 4,
  theme: { rock: '#5c3c3a', rock2: '#1e1012', vein: '#c01830', fog: '#0c0305', dens: .0038, amb: '#6a262e', fill: 2, light: '#ff3848', lightI: 2.4, reach: 105 },
  strata: [
    { name: 'Ancient crater floor', to: 50, hard: 2, temp: -198, atm: 0, color: '#7a625e', story: 'Old ground, grey and red, hit more times than anybody counted.' },
    { name: 'Rust-streaked shafts', to: 110, hard: 3, temp: -180, atm: 0, color: '#6e382c' },
    { name: 'Leviathan ribs', to: 175, hard: 3.5, temp: -150, atm: .1, color: '#4a2c2e', story: 'Ribs arch overhead, each as thick as you are tall. Whatever wore them was not small.' },
    { name: 'Resin deeps', to: 240, hard: 5, temp: -90, atm: .4, color: '#361418', story: 'Something beats, slowly, on the other side of the wall.' },
  ],
  chamber: { R: 140, gravity: 2.2, heart: { r: 15, style: 'crystal', color: '#d0102c', spin: .07 } },
  seal: {
    name: 'Blood-red resin wall', open: 'collapse', color: '#4a060c',
    stages: [{ type: 'wall', label: 'frozen resin', goal: 'Blast the resin apart with heavy fire', hp: 2700, bullets: .7, boost: 1.7, color: '#8a0812' }],
  },
  vault: { count: 5, kinds: ['bfg', 'rocket', 'grenade', 'melee', 'nova'], plinth: 'salt', on: [0] },
  reverb: 'cavernous', footstep: 'cave', descent: { radius: 5, turn: 24, slope: 26 },
  platforms: [
    { shape: 'disc', at: [0, -.3, 0], r: .1, h: 3, style: 'salt', color: '#f0e8dc', mirror: false },          // 0: the bone-white altar under the heart
    bridge(140, 34, '#4a2224'),
    { shape: 'ring', at: [0, deck(140), 0], r0: .2, r1: .28, h: 2, color: '#6a2028', style: 'iron' },
    { shape: 'steps', from: [-.22, -.09, .04], to: [-.07, -.28, .13], n: 6, r: 3.4, color: '#d8c8b8' },
    { shape: 'disc', at: [0, -.72, 0], r: .6, h: 2, style: 'glass', color: '#241014' },          // the dark mirror pools
    { shape: 'steps', from: [.84, -.09, .14], to: [.42, -.69, .2], n: 11, r: 4.5, color: '#5a2028' },
    { shape: 'disc', at: [-.52, -.36, .28], r: .075, h: 3, color: '#6a2a30' },
    { shape: 'disc', at: [.1, -.5, -.56], r: .075, h: 3, color: '#6a2a30' },
  ],
  props: [
    { kit: 'arch', where: 'floor', n: 14, size: [30, 70], color: '#8a1c28', glow: .05 },
    { kit: 'spike', where: 'ceil', n: 220, size: [3, 16], color: '#c8923c', glow: .16 },          // pale amber frost
    { kit: 'bulb', where: 'floor', n: 30, size: [6, 17], color: '#14060a', flat: true },
    { kit: 'spike', where: 'shell', n: 120, size: [4, 14], color: '#4a1418' },
    { kit: 'rock', where: 'floor', n: 80, size: [1, 4], color: '#c8b8a8', solid: true },
  ],
  twists: [
    { use: 'particles', kind: 'spores', n: 260, speed: .5, dir: [0, -1, 0], color: '#e8a040' },
    { use: 'lichen', n: 44, color: '#ff2038' },
  ],
  story: { mouth: 'Rust-red streaks run down the hole like something that dried.', enter: 'The light breathes. In the trough of each beat you cannot see your own boots.' },
  sounds: {
    amb: amb('Ancient sinister ice cavern, low moaning air, slow drips into still pools, distant creaks of frozen resin, ominous, no music, no heartbeat', -28),
    boom: snd('Thick wall of frozen blood-red resin bursting: deep wet crack, heavy splintering, metallic veins snapping, huge low boom', 6),
    beat: snd('One slow gigantic heartbeat, deep double bass thump lub-dub, felt in the chest, cavern reverb', 1.8, -22),
    drip: snd('Single heavy drop falling into a still dark pool in a huge cavern, echoing', 2, -28),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // the ribs
    many(x, new T.TorusGeometry(1, .09, 6, 28, Math.PI * 1.45).rotateZ(-.7), x.mat('#d8c4a8', { grain: .8, glow: .03 }), alongTube(x, [2], 6, (p, q) => [{ p: [p.x, p.y, p.z], q, s: p.r - .35 }]), x.fixed);
    many(x, new T.CylinderGeometry(.35, .5, 1, 6), x.mat('#d8c4a8', { grain: .8 }), alongTube(x, [2], 6, (p, q) => [{ p: onWall(p, Math.PI / 2, .9), q: q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2)), s: [1, 6.4, 1] }]), x.fixed);
    for (let i = 0; i < 7; i++) { const o = mesh(x, new T.TorusGeometry(R * (.82 + (i % 3) * .05), 2.6, 5, 80, Math.PI), x.mat('#a01828', { grain: .9, vein: .5, veinC: '#ffb050', glow: .06 }), null); o.rotation.set(i % 2 ? .5 : -.35, i / 7 * TAU, 0, 'YXZ'); }
    // obsidian plates hanging about the ruby
    const shell = new T.Group(); x.content.add(shell); many(x, new T.DodecahedronGeometry(1, 0), x.mat('#100608', { grain: .9, vein: .9, veinC: '#ff1830' }), Array.from({ length: 34 }, () => { const d = sphere(r), k = 19 + r() * 4; return { p: d.map(v => v * k), r: [r() * 6, r() * 6, 0], s: [1.5 + r() * 2.5, 1 + r(), 1.5 + r() * 2.5] }; }), shell);
    const aura = mesh(x, new T.SphereGeometry(18, 24, 16), glow(x, '#ff1028', .1), null);
    const g = gate(x, 1.15); for (let i = 0; i < 16; i++) { const o = mesh(x, new T.CylinderGeometry(.07, .2, 3 + r() * 6, 5), x.mat('#141018', { grain: .2, vein: 1, veinC: '#8a8aa0' }), [r() * .2, (r() - .5) * 7, (r() - .5) * 7], g.g); o.rotation.x = r() * 3; }
    let last = -1; const drip = clock(x, 3, 8, r, () => x.sound('drip', { x: x.me.x + (r() - .5) * 60, y: x.floor, z: x.me.z + (r() - .5) * 60 }, { v: .8, ref: 40 }));
    return { update() {
      const b = x.t * 34 / 60, k = b % 1, p = Math.exp(-k * 6) + Math.exp(-((k - .24 + 1) % 1) * 8) * .65;
      x.light(.1 + Math.min(1.3, p * 1.25)); shell.scale.setScalar(1 + p * .1); shell.rotation.y = x.t * .05; aura.scale.setScalar(.9 + p * .5); aura.material.opacity = .03 + p * .16;
      if (Math.floor(b) !== last) { last = Math.floor(b); x.sound('beat', x.me.inside ? x.zero : null, { v: x.me.inside ? .9 : .25, ref: R, vary: 0 }); }
      if (x.me.inside) drip(); g.update();
    } };
  },
};
// ================================================================ Neptune: the storm
const neptune = {
  key: 'neptune', name: 'The Supersonic Sapphire Abyss', place: 'down the throat of the Great Dark Spot', site: [-22, 10], difficulty: 5,
  theme: { rock: '#163080', rock2: '#050a28', vein: '#40e0ff', fog: '#020828', dens: .0028, amb: '#122458', light: '#7868ff', lightI: 2.6, reach: 135 },
  strata: [
    { name: 'Cobalt wind tunnels', to: 65, hard: 2, temp: -201, atm: 8, color: '#2450c8', story: 'The wind in here is faster than sound. Lean into it.' },
    { name: 'Sapphire storm walls', to: 140, hard: 3, temp: -150, atm: 60, hazard: 'pressure', color: '#142878', story: 'Walls of dark water and light. The pressure climbs with every step.' },
    { name: 'Diamond hail shafts', to: 215, hard: 4, temp: 40, atm: 900, hazard: 'pressure', color: '#2c6498', story: 'Frozen diamonds pelt the shaft. They are the size of your thumb.' },
    { name: 'Superionic ice', to: 300, hard: 6, temp: 1900, atm: 9000, hazard: 'pressure', color: '#101c50', story: 'Black ice, hot as a furnace, and something spinning beyond it.' },
  ],
  chamber: { R: 180, gravity: 3.4, heart: { r: 14, style: 'star', color: '#4a28ff', spin: 3.5, bands: 4 } },
  seal: {
    name: 'Sapphire turbine gate', open: 'iris', color: '#14247a',
    stages: [{ type: 'nodes', label: 'ice-blue lock hub', goal: 'Jam the turbine: shoot out the lock hubs', n: 4, hp: 700, r: .56, color: '#bff4ff' }],
  },
  vault: { count: 7, kinds: ['plasma', 'rail', 'beam', 'bfg', 'nova'], plinth: 'glass', on: [0] },
  reverb: 'underwater', footstep: 'ice', descent: { radius: 6, turn: 44, slope: 27 },
  platforms: [
    { shape: 'island', at: [0, -.2, 0], r: .1, h: 3, style: 'glass', color: '#70a8ff', mirror: false },          // 0: the spire in the eye of the storm
    bridge(180, 24, '#2c4aa8', 6),
    { shape: 'ring', at: [0, deck(180), 0], r0: .7, r1: .87, h: 2, style: 'glass', color: '#3c70e0' },          // the walk the wind runs round
    { shape: 'steps', from: [.2, -.07, .05], to: [.08, -.19, .14], n: 4, r: 3.6, color: '#90c0ff', style: 'glass' },
    { shape: 'disc', at: [0, -.72, 0], r: .46, h: 3, style: 'glass', color: '#16307a' },
    { shape: 'steps', from: [.62, -.1, -.22], to: [.34, -.69, -.2], n: 12, r: 5, color: '#24489c', style: 'glass' },
    { shape: 'disc', at: [-.4, -.34, .3], r: .06, h: 2.5, style: 'glass', color: '#4a80f0', move: { type: 'orbit', speed: .28 } },
    { shape: 'disc', at: [.26, -.5, -.42], r: .06, h: 2.5, style: 'glass', color: '#4a80f0', move: { type: 'orbit', speed: .28 } },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 280, size: [5, 28], color: '#2c60e0', glow: .35 },
    { kit: 'spike', where: 'ceil', n: 120, size: [6, 24], color: '#18348c', glow: .12 },
    { kit: 'prism', where: 'floor', n: 60, size: [3, 12], color: '#60b8ff', glow: .45, solid: true },
  ],
  twists: [
    { use: 'arcs', n: 10, hurt: 10, color: '#8ff4ff', every: .8, sound: 'thunder' },
    { use: 'particles', kind: 'snow', n: 900, speed: 4, dir: [.7, -.6, .3], color: '#d8f4ff', size: 1.2 },
  ],
  story: { mouth: 'The hole howls. You can hear it from orbit.', enter: 'A sea the colour of sapphire under a roof of storm, and a heart spinning in the middle of it.' },
  sounds: {
    amb: amb('Deep roaring oceanic gale inside an enormous storm cavern, churning heavy water, howling supersonic wind, distant crystalline thunder, no music', -24),
    boom: snd('Colossal turbine of crystal blades jamming and shattering in a hurricane: screeching spin, violent crunch, thousands of sapphire shards exploding, enormous deep boom', 7),
    gale: snd('Sudden supersonic wind current roaring past, violent howling whoosh with a jet-like shriek, rising and falling', 4.5),
    thunder: snd('Crystalline thunder crack, bright electric lightning snap with glassy resonance and low rumble', 2.5),
    hail: snd('Heavy frozen diamond hail pelting a helmet and shaft walls, hard clattering impacts in howling wind', 3),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, sh = shower(x, r, { n: 320, color: '#c8f0ff', size: .2, v: [6, -26, 9] });
    // storm walls and lightning on the way down
    many(x, new T.TorusGeometry(1, .025, 5, 36, Math.PI * 1.6), glow(x, '#3c90ff', .5), alongTube(x, [0, 1], 7, (p, q, i) => [{ p: [p.x, p.y, p.z], q: q.clone().multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), i * 1.9)), s: p.r - .4 }]), x.fixed);
    const zaps = alongTube(x, [1, 2, 3], 17, p => [p]).slice(0, 14).map((p, i) => mesh(x, new T.TorusGeometry(p.r - .3, .09, 3, 9, 2.2), glow(x, '#dffaff', 0), [p.x, p.y, p.z], x.fixed));
    // the sea under it all
    const sea = mesh(x, new T.PlaneGeometry(R * 1.3, R * 1.3, 40, 40).rotateX(-Math.PI / 2), x.mat('#1038a8', { glow: .3, alpha: .5, grain: .9, side: T.DoubleSide }), [0, x.floor + 7, 0]), P = sea.geometry.attributes.position, sr = R * .65;
    for (let i = 0; i < P.count; i++) { const d = Math.hypot(P.getX(i), P.getZ(i)); if (d > sr) { P.setX(i, P.getX(i) * sr / d); P.setZ(i, P.getZ(i) * sr / d); } }
    // plasma cloud under the dome, the diamonds in orbit, the wind you can see
    const clouds = new T.Group(); x.content.add(clouds); many(x, new T.SphereGeometry(1, 10, 8), glow(x, '#ffffff', .07), Array.from({ length: 60 }, (_, i) => { const a = r() * TAU, h = .5 + r() * .38, d = Math.sqrt(1 - h * h) * R * .9; return { p: [Math.cos(a) * d, h * R, Math.sin(a) * d], r: [0, -a, 0], s: [10 + r() * 18, 4 + r() * 6, 24 + r() * 30], c: i % 3 ? '#2038c0' : '#30e8ff' }; }), clouds);
    const orbits = [0, 1, 2].map(i => { const g = new T.Group(); g.rotation.set(i * 1.1 - 1, 0, i * .7); x.content.add(g); const s = new T.Group(); g.add(s); many(x, new T.OctahedronGeometry(1, 0), x.mat('#90d8ff', { glow: 1.2, grain: 0 }), Array.from({ length: 26 }, (_, k) => { const a = k / 26 * TAU, d = 25 + i * 8; return { p: [Math.cos(a) * d, (r() - .5) * 3, Math.sin(a) * d], s: .5 + r() * 1.3 }; }), s); return s; });
    const streaks = new T.Group(); x.content.add(streaks); dots(x, 900, () => { const a = r() * TAU, d = R * .78 + (r() - .5) * 26; return [Math.cos(a) * d, (r() - .5) * R * .34, Math.sin(a) * d]; }, '#9fefff', 1.1, streaks, .7);
    // the spire: a needle of sapphire and diamond under the island
    mesh(x, new T.OctahedronGeometry(1, 0).scale(5, 42, 5), x.mat('#60b0ff', { glow: .7, alpha: .7, grain: .2 }), [0, -.2 * R - 46, 0]);
    // the turbine
    const g = gate(x, 1.7), rotor = new T.Group(); g.g.add(rotor);
    for (let i = 0; i < 10; i++) { const h = new T.Group(); h.rotation.x = i / 10 * TAU; rotor.add(h); const o = mesh(x, new T.OctahedronGeometry(1, 0).scale(.18, 2.7, .75), x.mat('#3878ff', { glow: .8, alpha: .85, grain: .1 }), [0, 2.9, 0], h); o.rotation.y = .5; }
    const hail = clock(x, 2.5, 6, r, () => { if (x.me.inside) return; x.sound('hail', null, { v: .9 }); x.shake(.55); });
    let spin = 0, was = false, wait = 0, gusting = false;
    return { update() {
      const m = x.me, T0 = x.t % 15, k = T0 < 9 ? Math.min(1, T0, 9 - T0) : 0; sh(); hail();
      if (k > 0 && !gusting && m.inside) { x.sound('gale', null, { v: 1 }); x.shake(1); } gusting = k > 0;
      const d = Math.hypot(m.x, m.z), on = k > 0 && m.inside && Math.abs(d - .78 * R) < 14 && Math.abs(m.y) < .2 * R; if (on) { x.push(-m.z / d * 44 * k * x.dt, 0, m.x / d * 44 * k * x.dt); x.shake(.3); if (!was && x.t > wait) { wait = x.t + 3; x.sound('gale', null, { v: 1, rate: 1.3 }); } } was = on;
      spin += x.dt * (.12 + k * 1.4); streaks.rotation.y = -spin; streaks.children[0].material.opacity = .1 + .7 * k;
      clouds.rotation.y = x.t * .06; orbits.forEach((o, i) => o.rotation.y = x.t * (.8 - i * .2));
      if (m.inside || x.battle()) { for (let i = 0; i < P.count; i += 1) P.setY(i, Math.sin(P.getX(i) * .11 + x.t * 1.7) * 1.6 + Math.sin(P.getZ(i) * .17 + x.t * 2.3) * 1.1); P.needsUpdate = true; }
      zaps.forEach((o, i) => { const f = (x.t * 1.3 + i * .37) % 2.3; o.material.opacity = f < .18 ? .9 : 0; if (f < .18) o.rotation.z = Math.floor(x.t * 17 + i) * 2.4; });
      if (g.shut) rotor.rotation.x += x.dt * 5; g.update();
    } };
  },
};
// ================================================================ Triton: cantaloupe and black geysers
const triton = {
  key: 'triton', name: 'The Frozen Cantaloupe Vault', place: 'in the cantaloupe terrain', site: [12, 30], difficulty: 3,
  theme: { rock: '#d8a4a8', rock2: '#7ab4a4', vein: '#140e12', fog: '#2e2028', dens: .0034, amb: '#5c464e', light: '#ffc4d4', lightI: 1.8, reach: 100 },
  strata: [
    { name: 'Cantaloupe dimples', to: 45, hard: 1, temp: -235, atm: 0, color: '#d8a8a4', story: 'The ground is dimpled like the skin of a melon, pink and grey.' },
    { name: 'Nitrogen ice', to: 95, hard: 2, temp: -232, atm: 0, color: '#d8bcc0' },
    { name: 'Pale mint caverns', to: 150, hard: 2.5, temp: -225, atm: .1, color: '#a4d4c4', story: 'Black soot jets out of the walls, straight across the way. Time your run.' },
    { name: 'Black frost bed', to: 215, hard: 3.5, temp: -210, atm: .3, color: '#423a40' },
  ],
  chamber: { R: 130, gravity: 1.2, heart: { r: 10, style: 'crystal', color: '#ffd0de', spin: .09 } },
  seal: {
    name: 'Bulbous nitrogen dome', open: 'collapse', color: '#c89098',
    stages: [{ type: 'nodes', label: 'dark vent seam', goal: 'Blast the dark vent seams to pop the dome', n: 5, hp: 210, r: .7, color: '#7a3090' }],
  },
  vault: { count: 5, kinds: ['plasma', 'vortex', 'homing', 'beam', 'grenade'], plinth: 'glass', on: [0] },
  reverb: 'cavernous', footstep: 'snow', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [-.36, -.705, .22], r: .06, h: 3, style: 'glass', color: '#e8e0f4', mirror: false },          // 0: the pedestal, sunk in its dune
    bridge(130, 30, '#a88890'),
    { shape: 'ring', at: [0, deck(130), 0], r0: .18, r1: .26, h: 2, style: 'salt', color: '#c8e8dc' },
    { shape: 'disc', at: [0, -.72, 0], r: .66, h: 2, style: 'salt', color: '#2a242a' },
    { shape: 'steps', from: [.84, -.09, .14], to: [.4, -.69, .22], n: 11, r: 4.5, color: '#c8a0a8' },
    { shape: 'disc', at: [.16, -.34, -.48], r: .07, h: 2.5, color: '#b8e0d0', move: { type: 'bob', amp: 5, period: 23 } },
    { shape: 'disc', at: [-.5, -.28, -.2], r: .065, h: 2.5, color: '#e0b0b8' },
  ],
  props: [
    { kit: 'bulb', where: 'floor', n: 90, size: [6, 22], color: '#141016', flat: true },          // the black dunes
    { kit: 'bulb', where: 'shell', n: 320, size: [6, 20], color: '#e0b0b0', glow: .06 },          // dimples
    { kit: 'torus', where: 'shell', n: 110, size: [10, 24], color: '#a8d8c8', glow: .1 },
    { kit: 'spike', where: 'floor', n: 60, size: [2, 9], color: '#d8ccd8', solid: true },
  ],
  twists: [
    { use: 'particles', kind: 'snow', n: 900, speed: .9, dir: [1, -.14, .1], color: '#ffeef4', size: 1.3 },
    { use: 'pads', list: [[.34, -.708, -.34], [-.14, -.708, -.46], [.1, -.708, .46]], power: 12, period: 7, color: '#3a3038', sound: 'pop' },
    { use: 'wind', period: 17, dur: 5, speed: 2, sound: 'whistle' },          // a lean you have to walk against, not a fall off the bridge
  ],
  story: { mouth: 'Grey-pink dimples all round, and a soft pop from down below.', enter: 'Pink and mint overhead, black frost underfoot, and tall black geysers breathing round the edge.' },
  sounds: {
    amb: amb('Quiet alien nitrogen cavern, soft low ghostly wind whistling, distant muffled geyser puffs, faint crisp frost crackles, no music', -29),
    boom: snd('A huge bulging dome of frozen nitrogen popping open: swelling strain, a loud hollow pop, rushing gas and crumbling ice with deep thump', 5),
    pop: snd('Soft deep geyser pop followed by a long hiss of dark vapour', 2.5, -26),
    whistle: snd('Low ghostly wind whistle sweeping across a wide icy hollow, rising and fading', 5, -28),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // dimples down the way
    many(x, new T.TorusGeometry(1, .16, 6, 20), x.mat('#e8b8b4', { grain: .8 }), alongTube(x, [0, 1], 3.5, (p, q, i) => [0, 1].map(k => { const a = i * 2.3 + k * 3; return { p: onWall(p, a, 1.02), r: [r() * 3, a, r() * 3], s: .8 + r() * .7 }; })), x.fixed);
    // soot geysers that cross the path
    const jets = x.along([2], 15).map((p, i) => { const l = Math.hypot(p.tx, p.tz) || 1, side = [-p.tz / l, 0, p.tx / l], o = dots(x, 90, () => [0, 0, 0], '#8a8090', .9, x.fixed, .85); o.material.blending = T.NormalBlending; o.material.color.set('#0c080c'); return { p, side, o, i, on: false }; });
    // the towers of black ice round the edge, each pouring a ribbon of vapour at the moonlet
    const towers = Array.from({ length: 9 }, (_, i) => { const a = i / 9 * TAU + .35, h = 24 + r() * 26, d = R * .66; mesh(x, new T.ConeGeometry(4 + r() * 2.5, h, 7), x.mat('#100c12', { grain: .9, vein: .5, veinC: '#6a4a70' }), [Math.cos(a) * d, x.floor + h / 2, Math.sin(a) * d]); const o = dots(x, 120, () => [0, 0, 0], '#242028', 2.2, x.content, .55); o.material.blending = T.NormalBlending; return { a, h, d, o }; });
    const g = gate(x, .9), dome = mesh(x, new T.SphereGeometry(5.6, 28, 14, 0, TAU, 0, Math.PI / 2).rotateZ(-Math.PI / 2).scale(.3, 1, 1), x.mat('#ffc8d0', { glow: .2, alpha: .55, grain: .8, vein: 1.4, veinC: '#08040a', side: T.DoubleSide }), [0, 0, 0], g.g);
    const whiff = clock(x, 4, 10, r, () => x.sound('pop', { x: x.me.x + (r() - .5) * 120, y: x.floor, z: x.me.z + (r() - .5) * 120 }, { v: .7, ref: 60 }));
    return { update() {
      const m = x.me; if (m.inside) whiff();
      for (const t of towers) { const P = t.o.geometry.attributes.position; for (let i = 0; i < 120; i++) { const k = (i / 120 + x.t * .07) % 1, d = t.d * (1 - k * .82); P.array.set([Math.cos(t.a) * d + Math.sin(i * 3 + x.t) * (1 + k * 4), (x.floor + t.h) * (1 - k * k) + Math.sin(i * 7 + x.t * .8) * (1 + k * 3), Math.sin(t.a) * d + Math.cos(i * 5 + x.t) * (1 + k * 4)], i * 3); } P.needsUpdate = true; }
      for (const j of jets) { const on = !m.inside && (x.t + j.i * 1.7) % 5.5 < 1.8, p = j.p; j.o.visible = on; if (on) { const P = j.o.geometry.attributes.position; for (let i = 0; i < 90; i++) { const k = (i / 90 + x.t * 1.4) % 1, s = (k * 2 - 1) * p.r, w = .15 + k * .8; P.array.set([p.x + j.side[0] * s + Math.sin(i * 9.1 + x.t * 7) * w, p.y - p.r * .5 + Math.sin(i * 3.3 + x.t * 5) * w, p.z + j.side[2] * s + Math.cos(i * 5.7 + x.t * 6) * w], i * 3); } P.needsUpdate = true; if (m.local && Math.hypot(m.local.x - p.x, m.local.z - p.z) < 2 && Math.abs(m.local.y - p.y + p.r) < 4) { x.push(j.side[0] * 5 * x.dt, 0, j.side[2] * 5 * x.dt); x.shake(.5); } if (!j.on) x.sound('pop', chamberOf(x, [p.x, p.y, p.z]), { v: .8, ref: 14 }); } j.on = on; }
      dome.scale.setScalar(1 + Math.sin(x.t * 1.4) * .025); g.update();
    } };
  },
};
// ================================================================ Pluto: the heart
const heartPoint = (a, s) => [16 * Math.sin(a) ** 3 * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s];          // half-width 16 s
const heartLine = (x, s, tube) => { const T = x.THREE, pts = Array.from({ length: 96 }, (_, i) => { const [w, h] = heartPoint(i / 96 * TAU, s); return new T.Vector3(0, h + s * 2.5, w); }); return new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 192, tube, 8, true); };
const pluto = {
  key: 'pluto', name: 'The Heart of Frozen Nitrogen', place: 'under Sputnik Planitia', site: [22, 177], difficulty: 4,
  theme: { rock: '#c8a4bc', rock2: '#4c3870', vein: '#ffd0b8', fog: '#160c28', dens: .0026, amb: '#402c58', light: '#ffd4d0', lightI: 1.9, reach: 125 },
  strata: [
    { name: 'Water-ice mountains', to: 60, hard: 2, temp: -229, atm: 0, color: '#f0dcd0', story: 'Mountains of water ice, peach and white, under the great bright heart.' },
    { name: 'Convection cells', to: 125, hard: 2.5, temp: -232, atm: 0, color: '#f0c8d0', story: 'The nitrogen turns over, very slowly. It has been doing it for a million years.' },
    { name: 'Nitrogen glaciers', to: 190, hard: 3, temp: -236, atm: .1, hazard: 'cold', color: '#d8b4d0' },
    { name: 'Methane crystal mantle', to: 265, hard: 4.5, temp: -200, atm: .3, color: '#8a6aa0' },
  ],
  chamber: { R: 160, gravity: 1.8, heart: { r: 9, style: 'crystal', color: '#ffdce4', spin: .04 } },
  seal: {
    name: 'Rose-gold heart slab', open: 'inward', color: '#b07868',
    stages: [{ type: 'nodes', label: 'perimeter ring', goal: 'Fracture the rings round the edge of the heart', n: 8, hp: 160, r: .86, color: '#ffc4a8' }],
  },
  vault: { count: 6, kinds: ['rail', 'hitscan', 'blade', 'beam', 'homing'], plinth: 'glass', ring: { r: .11, y: -.038 } },
  reverb: 'crystalline', footstep: 'snow', descent: { radius: 5, turn: 38, slope: 22 },
  platforms: [
    { shape: 'ring', at: [0, deck(160), 0], r0: .075, r1: .15, h: 2, style: 'glass', color: '#ffd8e4' },          // the shrine, inside the outline of the heart
    bridge(160, 22, '#c8a8c8'),
    { shape: 'disc', at: [0, -.72, 0], r: .6, h: 2, style: 'glass', color: '#e8d8f0' },          // the mirror pools
    { shape: 'steps', from: [.84, -.09, .14], to: [.38, -.69, .24], n: 13, r: 4.5, color: '#e0c0d0' },
    { shape: 'island', at: [.3, -.56, -.44], r: .13, h: 5, style: 'salt', color: '#fff0ee', move: { type: 'bob', amp: 4, period: 37 } },          // glaciers, slowly swelling
    { shape: 'island', at: [-.46, -.48, .2], r: .11, h: 5, style: 'salt', color: '#ffe4e8', move: { type: 'bob', amp: 5, period: 47 } },
    { shape: 'island', at: [-.2, -.34, -.5], r: .085, h: 4, style: 'salt', color: '#f4e0f4', move: { type: 'bob', amp: 4, period: 41 } },
    { shape: 'island', at: [.12, -.4, .56], r: .085, h: 4, style: 'salt', color: '#fff0e8', move: { type: 'bob', amp: 6, period: 53 } },
  ],
  props: [
    { kit: 'bulb', where: 'floor', n: 60, size: [8, 26], color: '#f4dce8', glow: .12, flat: true },
    { kit: 'prism', where: 'ceil', n: 260, size: [2, 14], color: '#b8c8ff', glow: .5 },
    { kit: 'rock', where: 'floor', n: 50, size: [2, 8], color: '#f0d8d8', glow: .05, solid: true },
  ],
  twists: [
    { use: 'particles', kind: 'snow', n: 900, speed: .45, dir: [0, 1, 0], color: '#fff4f8', size: 1.1 },
  ],
  story: { mouth: 'Straight down, under the heart.', enter: 'A rose palace, and not one sound in it that you did not bring.' },
  sounds: {
    amb: amb('Almost total dreamlike silence in a vast frozen palace far from the sun, very faint distant airy shimmer, lonely and peaceful, no melody', -34),
    boom: snd('A colossal heart shaped slab of crystal fracturing round its edge: clear singing cracks, then a soft huge crystalline collapse with deep warm resonance', 7),
    chime: snd('Delicate melancholic glassy piano chime, three slow soft notes falling, long reverb, lonely and beautiful', 5, -25),
    bell: snd('One single soft high glass piano note, very slow decay in a vast silent hall', 4.5, -27),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // a calm starry ceiling
    const stars = [['#ffffff', 1.5], ['#b8ccff', 2.6], ['#ffd8c8', 2]].map(([c, s]) => dots(x, 280, () => { const d = sphere(r); return [d[0] * R * .96, Math.abs(d[1]) * R * .96, d[2] * R * .96]; }, c, s));
    const big = mesh(x, heartLine(x, 2.5, 1.5), x.mat('#ffb0c0', { glow: .8, alpha: .8, grain: .1 }), null), aura = mesh(x, heartLine(x, 2.5, 5), glow(x, '#ff9cb8', .07), null);
    const aurora = Array.from({ length: 5 }, (_, i) => mesh(x, new T.TorusGeometry(R * (.34 + i * .1), 2.2 + i * .6, 3, 100, 1.8 + r() * 2), glow(x, i % 2 ? '#ffc0a0' : '#c8a0ff', .075), null));
    // the slab on the door
    const g = gate(x, 1.0), sh = new T.Shape(); for (let i = 0; i <= 64; i++) { const [w, h] = heartPoint(i / 64 * TAU, .31); i ? sh.lineTo(w, h) : sh.moveTo(w, h); }
    mesh(x, new T.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-.25, .7, 0), x.mat('#ffc0a8', { glow: .2, grain: .4, vein: .9, veinC: '#fff0f4' }), [0, 0, 0], g.g);
    mesh(x, heartLine(x, .31, .14), glow(x, '#ffe0d0', .85), [.3, 0, 0], g.g);
    const seen = new Set(); let wait = 0; const idle = clock(x, 14, 30, r, () => x.sound('bell', null, { v: .6, rate: [1, 1.19, 1.33, 1.5][r() * 4 | 0], vary: 0 }));
    return { update() {
      const m = x.me; if (m.inside) { idle(); const cell = `${Math.round(m.x / 48)},${Math.round(m.y / 48)},${Math.round(m.z / 48)}`; if (!seen.has(cell) && x.t > wait) { if (seen.size) x.sound('chime', null, { v: .8, vary: 0 }); seen.add(cell); wait = x.t + 6; } }
      const p = Math.sin(x.t * 1.1) ** 8; big.scale.setScalar(1 + p * .025); aura.scale.setScalar(1 + p * .06); x.light(.95 + p * .14);
      stars.forEach((o, i) => { o.material.opacity = .65 + .3 * Math.sin(x.t * (.5 + i * .3) + i * 2); });
      aurora.forEach((o, i) => o.rotation.set(1.4 + Math.sin(x.t * .05 + i) * .5, x.t * .025 * (i % 2 ? -1 : 1) + i, x.t * .04 + i * 2)); g.update();
    } };
  },
};
// ================================================================ Charon: the red pole
const charon = {
  key: 'charon', name: 'The Crimson-Polar Lock', place: 'beneath Mordor Macula', site: [72, 10], difficulty: 4,
  theme: { rock: '#4c484e', rock2: '#381018', vein: '#c81c30', fog: '#09040a', dens: .0036, amb: '#1e1016', light: '#ffc8cc', lightI: 1.3, reach: 95 },
  strata: [
    { name: 'Scarred water ice', to: 50, hard: 2, temp: -220, atm: 0, color: '#7c7a82', story: 'Grey ice, scarred all over, stained rust red from the pole.' },
    { name: 'Tholin-stained rifts', to: 110, hard: 3, temp: -216, atm: 0, color: '#6e3428' },
    { name: 'Echoing drops', to: 180, hard: 3.5, temp: -200, atm: 0, color: '#3c343a', story: 'The floor opens into drops you cannot see the bottom of. Listen to how long it takes.' },
    { name: 'Iron-frost collar', to: 250, hard: 4.5, temp: -170, atm: .2, color: '#4c2028' },
  ],
  chamber: { R: 135, gravity: 1.3, heart: { r: 10, style: 'mirror', color: '#e4e4ee', spin: .1 } },
  seal: {
    name: 'Matte crimson ice-gate', open: 'iris', color: '#5a0c16',
    stages: [{ type: 'seam', label: 'frozen iron-dust collar', goal: 'Blow open the collar of iron dust', hp: 1500, bullets: .2, boost: 1.6, color: '#5c3024' }],
  },
  vault: { count: 5, kinds: ['rocket', 'grenade', 'hitscan', 'bullet', 'melee'], plinth: 'anvil', on: [0] },
  reverb: 'metallic', footstep: 'metal', descent: { radius: 5, turn: 28, slope: 31 },
  platforms: [
    { shape: 'disc', at: [-.36, deck(135), 0], r: .075, h: 2, style: 'iron', color: '#6a1c24', mirror: false },          // 0: iron and ruby, facing the crown
    bridge(135, 30, '#3c3a42'),
    { shape: 'slab', at: [-.27, deck(135), 0], size: [16, 2, 5], color: '#3c3a42' },          // from the ring to the pedestal
    { shape: 'ring', at: [0, deck(135), 0], r0: .18, r1: .25, h: 2, style: 'iron', color: '#4a2028' },
    { shape: 'disc', at: [0, -.72, 0], r: .55, h: 2, color: '#2c2a30' },
    { shape: 'steps', from: [.84, -.09, -.12], to: [.38, -.69, -.22], n: 11, r: 4.5, color: '#4a3c42' },
    { shape: 'disc', at: [.42, -.3, .42], r: .065, h: 2.5, color: '#5a2028' },          // ledges for the ambush, high and low
    { shape: 'disc', at: [-.14, -.46, .58], r: .065, h: 2.5, color: '#4c4650' },
    { shape: 'disc', at: [-.56, -.22, -.34], r: .065, h: 2.5, color: '#5a2028' },
    { shape: 'disc', at: [.12, -.36, -.6], r: .065, h: 2.5, color: '#4c4650' },
    { shape: 'disc', at: [-.3, -.55, -.1], r: .05, h: 2.5, color: '#5a2028', move: { type: 'bob', amp: 8, period: 16 } },
  ],
  props: [
    { kit: 'spike', where: 'ceil', n: 200, size: [6, 30], color: '#5a1420', glow: .04 },          // jagged stalactites of dark red mineral
    { kit: 'spike', where: 'ceil', n: 110, size: [3, 12], color: '#d8e0ec', glow: .14 },          // pale frost on them
    { kit: 'spike', where: 'floor', n: 60, size: [3, 11], color: '#38343c', solid: true },
    { kit: 'plate', where: 'shell', n: 180, size: [5, 16], color: '#34303a' },
  ],
  twists: [
    { use: 'particles', kind: 'snow', n: 260, speed: .3, color: '#e8d8dc' },
    { use: 'lichen', n: 40, color: '#ff2a3c' },
  ],
  story: { mouth: 'A rust-red rift under the dark pole.', enter: 'Charcoal and burgundy, a red crown overhead, and a core that will not look away from something you cannot see.' },
  sounds: {
    amb: amb('Stark cold cavern with deep resonating metallic hum, slow creaking iron, faint frost ticks, echoing emptiness, moody, no music', -28),
    boom: snd('Massive circular ice gate blown open through a collar of frozen iron dust: explosion, ringing metal, radial ice cracks racing and breaking, deep echoing boom', 6),
    hum: snd('Deep resonating metallic hum swelling like a struck giant iron ring, tense and ominous', 4.5, -25),
    crack: snd('Crisp sharp frost crack echoing through a tall metallic cavern', 1.8),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng;
    // the two rings, silver and crimson, locked on one face of the sky for ever
    const lock = new T.Group(); lock.rotation.set(.3, -2.4, 0, 'YXZ'); x.content.add(lock);
    const rings = [['#d8dce8', 17], ['#c01428', 22]].map(([c, q], i) => { const s = new T.Group(); lock.add(s); mesh(x, new T.TorusGeometry(q, .8, 8, 100), x.mat(c, { glow: .5, grain: .3 }), null, s); many(x, new T.OctahedronGeometry(1.5, 0), x.mat(c, { glow: .8 }), Array.from({ length: 6 + i * 2 }, (_, k) => { const a = k / (6 + i * 2) * TAU; return { p: [Math.cos(a) * q, Math.sin(a) * q, 0] }; }), s); return s; });
    const sight = mesh(x, new T.CylinderGeometry(.1, 1.4, R * .8, 12, 1, true).rotateX(Math.PI / 2).translate(0, 0, R * .4 + 10), glow(x, '#ff2038', .07), null, lock);
    // the crown ring in the roof, and the spotlights that hang from it
    const top = .78 * R, cr = R * .34; mesh(x, new T.TorusGeometry(cr, 1.8, 8, 120).rotateX(Math.PI / 2), x.mat('#a80c20', { glow: .7, grain: .5 }), [0, top, 0]);
    many(x, new T.ConeGeometry(1.6, 9, 5), x.mat('#c01028', { glow: .5 }), Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return { p: [Math.cos(a) * cr, top - 4.5 - (i % 3), Math.sin(a) * cr], r: [Math.PI, 0, 0] }; }));
    const spots = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * TAU; return mesh(x, new T.CylinderGeometry(.6, 9, R * 1.4, 16, 1, true).translate(0, -R * .7, 0), glow(x, '#e8142c', .075), [Math.cos(a) * cr, top, Math.sin(a) * cr]); });
    // the cracks cut in the gate
    const g = gate(x, 1.12); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + r() * .3, l = 2.2 + r() * 2.6, o = mesh(x, new T.BoxGeometry(.08, l, .12), glow(x, '#ff3040', .8), [0, Math.cos(a) * (l / 2 + .6), Math.sin(a) * (l / 2 + .6)], g.g); o.rotation.x = a; }
    let hum = 0, crack = 0, lit = 0;
    return { update() {
      const fight = x.me.inside && x.battle(); lit += ((fight ? 1 : 0) - lit) * Math.min(1, x.dt * 1.5);
      if (fight && x.t > hum) { hum = x.t + 4; x.sound('hum', null, { v: .8 }); } if (fight && x.t > crack) { crack = x.t + 1.2 + r() * 2.5; x.sound('crack', { x: x.me.x + (r() - .5) * 70, y: x.me.y + 20 * r(), z: x.me.z + (r() - .5) * 70 }, { v: .9, ref: 50 }); }
      rings[0].rotation.z = x.t * .14; rings[1].rotation.z = -x.t * .09; sight.material.opacity = .05 + .03 * Math.sin(x.t * 1.3);
      spots.forEach((o, i) => { o.rotation.set(Math.sin(x.t * (.21 + i * .017) + i * 2) * .42, 0, Math.cos(x.t * (.17 + i * .013) + i) * .42); o.material.opacity = .06 + lit * .09; }); g.update();
    } };
  },
};
export default [uranus, miranda, ariel, umbriel, titania, oberon, neptune, triton, pluto, charon];
