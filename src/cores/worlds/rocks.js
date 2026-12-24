// rocks.js v1.0 - the cores of the small rocks: the Hollow Bone-Yard (Phobos), the Whispering Lantern Chamber (Deimos), the Brine Crystal Rotunda (Ceres) and the Shattered Basalt Arena (Vesta).
// The format is in ../README.md. No imports: what a world draws of its own it makes from ctx.THREE, ctx.mat (lit by the core's light) and the little helpers below. Chamber places are metres from the middle there.
const TAU = Math.PI * 2;
const glow = (x, color, opacity = 1) => new x.THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: x.THREE.AdditiveBlending, depthWrite: false, side: x.THREE.DoubleSide });
const put = (x, geo, mat, to = x.content) => { const o = new x.THREE.Mesh(geo, mat); o.frustumCulled = false; to.add(o); return o; };
// n of one thing. set(i, fn) moves one again; say o.instanceMatrix.needsUpdate afterwards
const many = (x, geo, mat, n, fn, to = x.content) => { const o = new x.THREE.InstancedMesh(geo, mat, n), d = new x.THREE.Object3D(); o.set = (i, f) => { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.quaternion.identity(); d.scale.set(1, 1, 1); f(d, i); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }; for (let i = 0; i < n; i++) o.set(i, fn); o.frustumCulled = false; to.add(o); return o; };
const rod = (x, color, w, to) => { const o = put(x, new x.THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), glow(x, color), to); o.userData.w = w; return o; };
const aim = (x, o, a, b) => { const V = x.THREE.Vector3, d = new V().subVectors(b, a), l = d.length() || 1e-6; o.position.copy(a); o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.divideScalar(l)); o.scale.set(o.userData.w, l, o.userData.w); };
const dots = (x, n, fn, { color = '#ffffff', size = .5, opacity = .8 } = {}, to = x.content) => {
  const T = x.THREE, P = new Float32Array(n * 3), v = new T.Vector3(), g = new T.BufferGeometry(); for (let i = 0; i < n; i++) { v.set(0, 0, 0); fn(v, i); v.toArray(P, i * 3); } g.setAttribute('position', new T.BufferAttribute(P, 3));
  const o = new T.Points(g, new T.PointsMaterial({ color, size, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })); o.frustumCulled = false; to.add(o); return o;
};
const onBall = (x, r, v = new x.THREE.Vector3()) => { do v.set(x.rng() * 2 - 1, x.rng() * 2 - 1, x.rng() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .05); return v.normalize().multiplyScalar(r); };
const vec = (x, a, b, c) => new x.THREE.Vector3(a, b, c);
// how far my middle is from a place on the way down (me.local coordinates)
const off = (m, p) => Math.hypot(m.local.x - p.x, m.local.y + 1 - p.y, m.local.z - p.z);
// a direction square to the way at a place on it, turned by an angle round it (a = 0: level, pi/2: up)
const round = (p, a) => { const l = Math.hypot(p.tx, p.tz) || 1, c = Math.cos(a), n = Math.sin(a); return { x: -p.tz / l * c - p.tx * p.ty / l * n, y: l * n, z: p.tx / l * c - p.tz * p.ty / l * n }; };
const nearest = (m, way, max) => { let best = null, d = max; for (const p of way) { const q = off(m, p); if (q < d) d = q, best = p; } return best; };

const phobos = {
  key: 'phobos', name: 'Hollow Bone-Yard Asteroid', place: 'under Stickney crater', site: [1, -50], difficulty: 3,
  theme: { rock: '#776a64', rock2: '#25202c', vein: '#c8d8ff', fog: '#08060e', dens: .0045, amb: '#241e34', light: '#b49ae8', lightI: 1.7, reach: 65 },
  strata: [
    { name: 'Thin fractured crust', to: 30, hard: 1, temp: -40, atm: 0, color: '#8a7a70', story: 'Nearly no weight at all. Push off too hard and the walls are where you end up.' },
    { name: 'Razor fracture maze', to: 70, hard: 2, temp: -60, atm: 0, color: '#5c5058' },
    { name: 'Collapsing rubble', to: 115, hard: 2.5, temp: -80, atm: 0, color: '#6a5c50', story: 'None of this is attached to any of the rest of it.' },
    { name: 'Iron shard ribcage', to: 170, hard: 4, temp: -95, atm: 0, color: '#4a3c38', story: 'Iron ribs, too regular. Something this moon was built round, or something it swallowed.' },
  ],
  chamber: { R: 90, gravity: .35, floor: -.72, heart: { r: 6, style: 'crystal', color: '#8a70c0', spin: .8 } },
  seal: {
    name: 'Jammed hatch', open: 'iris', color: '#5a5254', engraving: 'PRESSURE HATCH 4 · JAMMED',
    stages: [
      { type: 'wall', label: 'jammed debris', goal: 'Blast the debris out of the hatch', hp: 1300, bullets: .35, boost: 2.5, color: '#6a4c3c' },
      { type: 'nodes', label: 'wedged iron rib', goal: 'Break the four ribs wedged across it', n: 4, hp: 200, r: .78, color: '#d08050' },
    ],
  },
  vault: { count: 4, kinds: ['bullet', 'plasma', 'homing', 'vortex'], plinth: 'anvil', on: [3] },
  reverb: 'metallic', footstep: 'rock', descent: { radius: 4.5, turn: 30, slope: 24 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .5, h: 2, color: '#4a4048' },
    { shape: 'slab', at: [.57, -.073, 0], size: [48, 1.2, 4], color: '#5a5258' },
    { shape: 'ring', at: [0, -.075, 0], r0: .2, r1: .32, h: 1.6, style: 'iron', color: '#6a5c58', move: { type: 'spin', speed: .05 }, mirror: false },          // the boulder ring
    { shape: 'disc', at: [0, -.075, -.43], r: .1, h: 2, style: 'iron', color: '#8a8490', mirror: false },          // 3: the floor of the pod
    { shape: 'island', at: [.55, -.38, 0], r: .09, h: 3.5, color: '#6a5c58', move: { type: 'orbit', speed: .09, radius: .55 } },
    { shape: 'island', at: [-.5, -.2, .2], r: .08, h: 3, color: '#7a6a60', move: { type: 'orbit', speed: -.07, radius: .58 } },
    { shape: 'island', at: [.1, -.5, -.4], r: .1, h: 4, color: '#5a4c50', move: { type: 'bob', amp: 6, period: 21 } },
    { shape: 'island', at: [-.3, -.42, -.35], r: .07, h: 3, color: '#6a5c58', move: { type: 'bob', amp: 9, period: 16 } },
    { shape: 'island', at: [.4, -.18, .5], r: .06, h: 3, color: '#7a6a60', move: { type: 'bob', amp: 5, period: 12 } },
    { shape: 'slab', at: [0, -.04, .26], size: [9, 6, 1.4], style: 'iron', color: '#7a5a4a' },          // barricades, on the ring and in mid air
    { shape: 'slab', at: [.3, -.3, -.3], size: [1.5, 8, 11], style: 'iron', color: '#7a5a4a', move: { type: 'bob', amp: 4, period: 9 } },
    { shape: 'slab', at: [-.45, .08, .05], size: [1.5, 7, 9], style: 'iron', color: '#7a5a4a', move: { type: 'orbit', speed: .15 } },
  ],
  props: [
    { kit: 'rock', where: 'volume', n: 190, size: [.6, 7], color: '#8a7a70' },
    { kit: 'prism', where: 'volume', n: 110, size: [.5, 3], color: '#e0ecff', glow: .6 },          // silver ice
    { kit: 'spike', where: 'shell', n: 220, size: [3, 15], color: '#4a3c38' },
    { kit: 'rock', where: 'shell', n: 180, size: [3, 11], color: '#5c5058' },
    { kit: 'arch', where: 'floor', n: 10, size: [12, 28], color: '#a89888' },          // bones
  ],
  twists: [
    { use: 'recoil', strength: 9 },
    { use: 'particles', kind: 'dust', n: 400, speed: .5, dir: [.4, .1, .2], color: '#b8a8d0' },
    { use: 'heartbeat', bpm: 22, depth: .25, sound: 'knot' },
  ],
  story: { mouth: 'A crack in the crater floor. Grit drifts up out of it and does not come down.', enter: 'A bone-yard in free fall. Boulders, splinters of ore strung like web, and a knot of purple gravity winding it all up.' },
  sounds: {
    amb: { prompt: 'Hollow asteroid interior in zero gravity: low metallic groaning, drifting rocks gently knocking, distant iron creaks, eerie airless resonance, no music', sec: 20, loop: true, lufs: -28 },
    boom: { prompt: 'Jammed heavy metal hatch finally ripping free: screeching iron, debris blasting outward, loud clanging metallic impacts echoing inside a hollow asteroid', sec: 6.5 },
    knot: { prompt: 'Short soft warbling gravity distortion pulse, deep science fiction whum bending in pitch', sec: 2 },
    clank: { prompt: 'Astronaut suit bouncing off a rock wall in a hollow metal cave, short dull thud with metallic clank', sec: .8 },
    collapse: { prompt: 'Sudden collapse of loose rocks and rubble tumbling down a narrow cave shaft, short heavy clatter', sec: 3 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y;
    // ribs round the way in to the hatch
    for (let i = 0; i < 6; i++) { const o = put(x, new T.TorusGeometry(5.7 - (i % 2) * .4, .28, 6, 30, TAU * .82).rotateY(Math.PI / 2), x.mat('#7a6660', { grain: .9, vein: .5, veinC: '#ff9a60' }), x.fixed); o.position.set(R + 8 + i * 2.6, yc, 0); o.rotation.x = i * 1.9; }
    // splintered ore veins strung across the hollow
    const web = x.mat('#a898d8', { glow: .55, grain: .3 }), strut = new T.CylinderGeometry(1, 1, 1, 4, 1, true).translate(0, .5, 0);
    const hubs = Array.from({ length: 16 }, () => onBall(x, R * (.45 + rnd() * .3))), strand = (a, b, w) => { const o = put(x, strut, web); o.userData.w = w; aim(x, o, a, b); };
    for (const h of hubs) { for (let k = 0; k < 3; k++) strand(h, onBall(x, R * .99), .12 + rnd() * .2); strand(h, hubs[(rnd() * hubs.length) | 0], .09); }
    // the knot: rings of dust, spent shells and rock slowly going round
    const rings = [0, 1, 2].map(i => { const g = new T.Group(); g.rotation.set(.5 - i * .55, 0, i * .4 - .3); x.content.add(g); const r = 9 + i * 4.5;
      dots(x, 260, v => { const a = rnd() * TAU, d = r + (rnd() - .5) * 2.4; v.set(Math.cos(a) * d, (rnd() - .5), Math.sin(a) * d); }, { color: '#cbb8ff', size: .28, opacity: .7 }, g);
      many(x, i === 1 ? new T.CylinderGeometry(.1, .1, .5, 6) : new T.DodecahedronGeometry(.5, 0), x.mat(i === 1 ? '#c8a050' : '#8a7a80', { glow: i === 1 ? .3 : .05 }), 38, (d, k) => { const a = k / 38 * TAU + rnd() * .1, q = r + (rnd() - .5) * 1.6; d.position.set(Math.cos(a) * q, (rnd() - .5) * 1.2, Math.sin(a) * q); d.rotation.set(rnd() * 6, rnd() * 6, 0); d.scale.setScalar(.4 + rnd() * .9); }, g);
      return { g, s: .55 - i * .13 }; });
    // my own spent shells, caught by it
    const S = Array.from({ length: 60 }, () => ({ p: vec(x, 0, 1e4, 0), v: vec(x, 0, 0, 0) })), shell = (d, i) => { const q = S[i]; d.position.copy(q.p); d.rotation.set(x.t * 7 + i, i, x.t * 5); };
    const shells = many(x, new T.CylinderGeometry(.07, .07, .34, 6), x.mat('#e0b450', { glow: .5 }), S.length, shell); let used = 0, eject = 0;
    // pinballing
    const bv = vec(x, 0, 0, 0); let clank = 0;
    const bounce = (nx, ny, nz, speed) => { bv.set(nx, ny, nz).multiplyScalar(speed); if (ny * speed > 3) x.launch(ny * speed * .8); if (x.t > clank) { clank = x.t + .5; x.sound('clank', null, { v: .7, rate: .8 + rnd() * .4 }); x.shake(.5); } };
    // the pod, wedged among the boulders
    const pz = -.43 * R, py = -.075 * R;
    put(x, new T.CylinderGeometry(9.5, 9.5, 13, 24, 1, true, Math.PI * .62, Math.PI * 1.26).rotateZ(Math.PI / 2), x.mat('#9a98a8', { grain: .5, vein: .6, veinC: '#c8d8ff', side: T.DoubleSide })).position.set(0, py + 3.5, pz - 1);
    for (const s of [-1, 1]) put(x, new T.TorusGeometry(9.5, .45, 8, 40).rotateY(Math.PI / 2), x.mat('#b8b0c0', { glow: .12 })).position.set(s * 6.5, py + 3.5, pz - 1);
    const drift = many(x, new T.DodecahedronGeometry(1, 0), x.mat('#6a5a58', { grain: .9 }), 46, (d, i) => { const a = i / 46 * TAU; d.position.set(Math.cos(a) * 17, Math.sin(a * 3) * 2.5, Math.sin(a) * 17); d.rotation.set(i, i * 2, i * 3); d.scale.setScalar(1.2 + (i * 7 % 5) * .55); }); drift.position.set(0, py + 6, pz - 3); drift.rotation.x = .9;
    // the way down: spikes off the walls, rubble that lets go
    const way = x.along([0, 1, 2, 3], 5), tips = [];
    for (const p of x.along([1, 3], 7)) for (let k = 0; k < 3; k++) { const n = round(p, rnd() * TAU), o = put(x, new T.ConeGeometry(.35, 2.4, 5), x.mat('#b8a8a0', { grain: .8, glow: .06 }), x.fixed); o.position.set(p.x + n.x * (p.r - 1), p.y + n.y * (p.r - 1), p.z + n.z * (p.r - 1)); o.quaternion.setFromUnitVectors(vec(x, 0, 1, 0), vec(x, -n.x, -n.y, -n.z)); tips.push({ x: p.x + n.x * (p.r - 2.1), y: p.y + n.y * (p.r - 2.1), z: p.z + n.z * (p.r - 2.1) }); }
    const traps = x.along([2], 24).map(p => { const o = many(x, new T.DodecahedronGeometry(1, 0), x.mat('#8a7460', { grain: .9 }), 9, (d, i) => { d.position.set((rnd() - .5) * 4.5, (rnd() - .5) * 1.5, (rnd() - .5) * 4.5); d.rotation.set(rnd() * 6, rnd() * 6, 0); d.scale.setScalar(.45 + rnd() * .8); }, x.fixed); const home = p.y + p.r * .72; o.position.set(p.x, home, p.z); return { p, o, home, at: -99, hit: false }; });
    let cut = 0;
    return {
      update() {
        const t = x.t, dt = x.dt; cut -= dt;
        for (const q of traps) {
          const age = t - q.at;
          if (age > 28 || age < 0) { q.o.position.y = q.home; if (!m.inside && off(m, q.p) < 6.5) { q.at = t; q.hit = false; x.sound('collapse', null, { v: .8 }); } continue; }
          const fall = Math.min(q.p.r * 1.45, age * age * 5.5); q.o.position.y = q.home - fall; q.o.rotation.y = Math.min(age, 1.4) * .7;
          if (!q.hit && age > .5 && age < 1.8 && Math.hypot(m.local.x - q.p.x, m.local.z - q.p.z) < 3 && m.local.y + 1.8 > q.o.position.y - 1) { q.hit = true; x.hurt(9); x.shake(1.4); }
        }
        if (!m.inside) {
          if (cut <= 0 && tips.some(p => off(m, p) < 1.2)) { cut = .9; x.hurt(4); x.toast('Razor rock', 'The edges here never wore down.'); }
          const p = m.air && nearest(m, way, 12);
          if (p) { const dx = m.local.x - p.x, dy = m.local.y + 1 - p.y, dz = m.local.z - p.z, k = dx * p.tx + dy * p.ty + dz * p.tz, ax = dx - p.tx * k, ay = dy - p.ty * k, az = dz - p.tz * k, d = Math.hypot(ax, ay, az); if (d > p.r - 1.4 && bv.lengthSq() < 4) bounce(-ax / d, -ay / d, -az / d, 6); }
        } else {
          const d = Math.hypot(m.x, m.y, m.z);
          if (m.air && d > R - 7 && bv.lengthSq() < 9) bounce(-m.x / d, -m.y / d, -m.z / d, 16);
          if (m.air && d > 8) x.push(-m.x / d * 1.1 * dt, -m.y / d * 1.1 * dt, -m.z / d * 1.1 * dt);          // the knot's weak pull
        }
        if (bv.lengthSq() > .1) { x.push(bv.x * dt, Math.min(0, bv.y) * dt, bv.z * dt); bv.multiplyScalar(Math.pow(.25, dt)); }
        if (!m.inside) return;
        for (const r of rings) r.g.rotateY(r.s * dt);
        if (x.firing && t > eject) { eject = t + .11; const q = S[used++ % S.length]; q.p.set(m.x, m.y + 1.3, m.z); onBall(x, 5, q.v); }
        for (const q of S) { const d = q.p.length(); if (d > 500) continue; const want = 13 + (used % 3), tx = -q.p.z / (d || 1), tz = q.p.x / (d || 1); q.v.addScaledVector(q.p, -(d - want) / (d || 1) * 1.6 * dt); q.v.x += tx * 6 * dt; q.v.z += tz * 6 * dt; q.v.y -= q.p.y * .25 * dt; q.v.multiplyScalar(Math.pow(.45, dt)); q.p.addScaledVector(q.v, dt); }
        for (let i = 0; i < S.length; i++) shells.set(i, shell); shells.instanceMatrix.needsUpdate = true;
        drift.rotateY(dt * .07);
      },
    };
  },
};

const deimos = {
  key: 'deimos', name: 'Whispering Lantern Chamber', place: 'under Swift crater', site: [12, 2], difficulty: 2,
  theme: { rock: '#6c6460', rock2: '#1c1c22', vein: '#6ae8d0', fog: '#030a0c', dens: .0042, amb: '#14242a', light: '#58c8c0', lightI: 1.4, reach: 55 },
  strata: [
    { name: 'Loose powdery rubble', to: 30, hard: 1, temp: -40, atm: 0, color: '#8a7c6c', story: 'It pours back into every step. The hole behind you is already smaller.' },
    { name: 'Sliding regolith', to: 60, hard: 1.5, temp: -55, atm: 0, color: '#6e6256' },
    { name: 'Spiralling charcoal tunnels', to: 95, hard: 2.5, temp: -68, atm: 0, color: '#2c2a2e', story: 'Smooth, black, and quiet enough to hear your own suit.' },
    { name: 'Pale resonant stone', to: 140, hard: 3.5, temp: -75, atm: 0, color: '#b8bcb0', story: 'Tap it and it hums back. Tap it again, in time.' },
  ],
  chamber: { R: 70, gravity: .9, floor: -.72, heart: { r: 9, style: 'crystal', color: '#1c2f8a', spin: .12 } },
  seal: {
    name: 'Resonant lattice', open: 'iris', color: '#aab4aa', engraving: 'STRIKE AS IT BREATHES',
    stages: [{ type: 'rhythm', label: 'pale lattice', goal: 'Strike the lattice on the beat, or hit it very hard', period: 1.2, hits: 5, tol: .25, splash: 1400 }],
  },
  vault: { count: 3, kinds: ['rail', 'hitscan', 'blade', 'melee'], plinth: 'glass', ring: { r: .23, y: -.086 } },
  reverb: 'crystalline', footstep: 'dust', descent: { radius: 4.5, turn: 28, slope: 24 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .65, h: 2, color: '#2a282e' },
    { shape: 'slab', at: [.52, -.094, 0], size: [38, 1.2, 3.5], color: '#6c6460' },
    { shape: 'ring', at: [0, -.096, 0], r0: .18, r1: .28, h: 1.4, style: 'glass', color: '#7ac8c0', mirror: false },          // the heart of the web
    { shape: 'steps', from: [.33, -.15, .16], to: [.4, -.68, .3], n: 6, r: 3, color: '#4a4448' },
    { shape: 'disc', at: [-.45, -.35, .25], r: .08, h: 1.5, color: '#4a4448', move: { type: 'bob', amp: 3, period: 17 } },
    { shape: 'disc', at: [-.1, -.45, -.55], r: .08, h: 1.5, color: '#4a4448', move: { type: 'bob', amp: 2, period: 23 } },
  ],
  props: [
    { kit: 'rock', where: 'floor', n: 130, size: [.5, 3], color: '#7a6e64' },
    { kit: 'spike', where: 'shell', n: 120, size: [1.5, 7], color: '#3a363e' },
    { kit: 'prism', where: 'shell', n: 90, size: [1, 5], color: '#7ae8d8', glow: .35 },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 650, speed: .35, dir: [.5, .05, .2], color: '#7ad8c8' },
  ],
  story: { mouth: 'Grey grit slides into a small round hole, and somewhere below, something tinkles.', enter: 'A tiny hollow moon full of lanterns, each on its own thread. Walk softly: everything you do rings.' },
  sounds: {
    amb: { prompt: 'Small serene hollow cave with very faint wind chimes far away, soft airy drone, occasional delicate glass tinkle, spooky and gentle, no music', sec: 20, loop: true, lufs: -32 },
    boom: { prompt: 'Delicate crystalline stone lattice shattering in resonance: a rising pure ringing tone then a cascade of breaking stone and glass chimes', sec: 6 },
    thread: { prompt: 'A single gentle wind chime note, thin and pure, small hanging crystal tapped once', sec: 1.8, lufs: -27 },
    snuff: { prompt: 'Small glass lantern popping and going dark, soft crystal crack with a whispering exhale', sec: 1.4 },
    hum: { prompt: 'Deep soft humming tone from a glass sphere, warm resonant drone swelling and fading', sec: 5, lufs: -30 },
    slide: { prompt: 'Loose dry gravel and dusty rubble sliding down a tunnel, hissing granular rush with small stones', sec: 3.2 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y, fy = -.72 * R, n = 300;
    // lanterns on their threads
    const L = Array.from({ length: n }, (_, i) => { let p; do p = onBall(x, R * (.22 + rnd() * .68)); while (p.y < fy + 4 || (p.x > R * .25 && Math.abs(p.y + 5) < 8 && Math.abs(p.z) < 6)); return { p, k: rnd() * TAU, lit: true, c: ['#7affd8', '#b8fff0', '#58d8ff', '#e8ffd0'][i % 4] }; });
    const lantern = (d, i) => { const q = L[i]; d.position.set(q.p.x, q.p.y + Math.sin(x.t * .8 + q.k) * .45, q.p.z); d.rotation.y = x.t * .2 + q.k; };
    const lamps = many(x, new T.OctahedronGeometry(.55, 0).scale(.8, 1.35, .8), glow(x, '#ffffff', .9), n, lantern), c = new T.Color(); L.forEach((q, i) => lamps.setColorAt(i, c.set(q.c)));
    const P = []; for (const q of L) { const up = q.p.y > 0 ? 1 : -1, top = up * Math.sqrt(Math.max(0, R * R - q.p.x * q.p.x - q.p.z * q.p.z)); P.push(q.p.x, q.p.y, q.p.z, q.p.x, top, q.p.z); }
    const tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(P, 3)); const threads = new T.LineSegments(tg, new T.LineBasicMaterial({ color: '#8ab8b0', transparent: true, opacity: .28, depthWrite: false })); threads.frustumCulled = false; x.content.add(threads);
    let out = 0, last = -99, shots = 0, level = 1;
    const snuff = (i) => { const q = L[i]; if (!q.lit) return; q.lit = false; out++; lamps.setColorAt(i, c.set('#000000')); lamps.instanceColor.needsUpdate = true; };
    const targets = L.map((q, i) => i % 5 ? null : x.target({ pos: q.p, r: 1.1, onShot() { if (!q.lit) return; last = x.t; x.sound('snuff', q.p, { v: .9, rate: .85 + rnd() * .4 }); snuff(i); L.forEach((o, j) => { if (o.lit && o.p.distanceToSquared(q.p) < 160) snuff(j); }); targets[i].off = true; if (++shots % 5 === 2) x.wake(1, q.p); } }));
    // small bright things that come out in the dark
    const D = Array.from({ length: 44 }, () => ({ p: onBall(x, R * (.2 + rnd() * .5)), v: onBall(x, 9) })), darters = dots(x, D.length, (v, i) => v.copy(D[i].p), { color: '#d0fff0', size: .7, opacity: 0 }), dp = darters.geometry.attributes.position;
    let chime = 0, hum = 0;
    // the way down: the rubble comes after you
    const way = x.along([0, 1], 6), chunks = many(x, new T.DodecahedronGeometry(1, 0), x.mat('#8a7a68', { grain: .9 }), 34, (d, i) => d.scale.setScalar(0), x.fixed), C = Array.from({ length: 34 }, () => ({ dx: (rnd() - .5) * 4, dz: (rnd() - .5) * 4, lag: rnd() * 1.4, s: .25 + rnd() * .6 }));
    const heap = { t: 'cyl', x: 0, y: -1e4, z: 0, r: 2, h: .45, off: true }, heapAt = x.solid(heap); let slide = 0, from = null, began = -99;
    return {
      update() {
        const t = x.t, dt = x.dt;
        if (!m.inside) {
          if (t > slide && m.speed > 1) { const behind = way.filter(p => p.y > m.local.y + 3 && off(m, p) < 26); if (behind.length) { from = behind.at(-1); began = t; slide = t + 9 + rnd() * 6; x.sound('slide', null, { v: .8 }); heap.off = true; } else slide = t + 2; }
          const age = t - began;
          if (from && age < 30) {
            const hx = Math.hypot(from.tx, from.tz) || 1, fx = from.tx / hx, fz = from.tz / hx, drop = from.ty / hx;
            C.forEach((q, i) => chunks.set(i, d => { const s = Math.max(0, Math.min(1, (age - q.lag) / 1.6)) * 7 * (i % 3 ? 1 : .2) + q.dz; d.position.set(from.x + fx * s - fz * q.dx * .8, from.y - from.r + drop * s + q.s * .5 - Math.max(0, age - 26) * .4, from.z + fz * s + fx * q.dx * .8); d.rotation.set(s * 2 + i, i, s); d.scale.setScalar(q.s); })); chunks.instanceMatrix.needsUpdate = true;
            if (age < 1.8 && off(m, from) < 14 && m.local.y < from.y) { x.push(fx * 2.8 * dt, 0, fz * 2.8 * dt); x.shake(.45); }          // shoved on down the slope
            if (age > 2.2 && age < 26) { heap.off = false; heapAt.x = from.x; heapAt.y = from.y - from.r + .35 - yc; heapAt.z = from.z; } else heap.off = true;          // and it half fills the way behind you
          } else heap.off = true;
          return;
        }
        heap.off = true;
        if (m.speed > .8 && t > chime) { chime = t + .22 + rnd() * .35; x.sound('thread', null, { v: Math.min(.8, .2 + m.speed * .05), rate: [.75, .84, 1, 1.12, 1.26, 1.5][(rnd() * 6) | 0], vary: 0 }); }
        if (t > hum) { hum = t + 6.5; x.sound('hum', x.zero, { v: .7 * level + .15, ref: R }); }
        if (out && t - last > 45 && t > chime) { const i = L.findIndex(q => !q.lit); if (i >= 0) { L[i].lit = true; out--; lamps.setColorAt(i, c.set(L[i].c)); lamps.instanceColor.needsUpdate = true; if (targets[i]) targets[i].off = false; chime = t + .12; x.sound('thread', L[i].p, { v: .35, rate: 1.2 }); } }
        level += (Math.max(0, 1 - out / (n * .42)) - level) * Math.min(1, dt * 3);
        const flash = x.firing ? (1 - level) * (.3 + Math.random() * 1.5) : 0; x.light(Math.max(.035, level) + flash);          // pitch black but for the muzzle
        for (let i = 0; i < n; i++) lamps.set(i, lantern); lamps.instanceMatrix.needsUpdate = true; lamps.material.opacity = .15 + .75 * level; threads.material.opacity = .05 + .23 * level + flash * .2;
        darters.material.opacity = Math.max(0, .9 - level * 1.3);
        if (darters.material.opacity > 0) { D.forEach((q, i) => { if (rnd() < dt * 2.5) onBall(x, 6 + rnd() * 10, q.v); q.p.addScaledVector(q.v, dt); if (q.p.lengthSq() > R * R * .5) q.v.copy(q.p).multiplyScalar(-.2); dp.setXYZ(i, q.p.x, q.p.y, q.p.z); }); dp.needsUpdate = true; }
      },
    };
  },
};

const ceres = {
  key: 'ceres', name: 'Brine Crystal Rotunda', place: 'under Occator crater', site: [19.8, -120.5], difficulty: 2,
  theme: { rock: '#e4f0f2', rock2: '#48707c', vein: '#60f0ff', fog: '#0a2028', dens: .0032, amb: '#2a4852', light: '#aef8ff', lightI: 2, reach: 100 },
  strata: [
    { name: 'Salt-stained chalky ice', to: 40, hard: 1, temp: -100, atm: 0, hazard: 'cold', color: '#e8e4da', story: 'Salt on everything. The bright spots you could see from orbit start down here.' },
    { name: 'Cryovolcanic pipes', to: 85, hard: 2, temp: -70, atm: .3, color: '#a8c0c8', story: 'The pipes are still breathing: freezing mist, in slow gasps.' },
    { name: 'Hexagonal salt corridors', to: 130, hard: 3, temp: -45, atm: .6, color: '#cfeef2' },
    { name: 'Halite and mud-ice', to: 180, hard: 4, temp: -30, atm: 1, color: '#7a9298' },
  ],
  chamber: { R: 125, gravity: .9, floor: -.72, heart: { r: 14, style: 'crystal', color: '#9ff8ff', spin: .1 } },
  seal: {
    name: 'Halite plug', open: 'collapse', color: '#e8fbff', engraving: 'BRINE BELOW',
    stages: [
      { type: 'nodes', label: 'glowing salt vein', goal: 'Shatter the glowing outer veins', n: 5, hp: 260, bullets: .25, r: .84, color: '#60f0ff' },
      { type: 'wall', label: 'mud-ice plug', hp: 1100, bullets: .4, boost: 2, color: '#d8eef0' },
    ],
  },
  vault: { count: 4, kinds: ['beam', 'nova', 'bullet', 'plasma'], plinth: 'salt', on: [3, 4, 5, 6] },
  reverb: 'crystalline', footstep: 'ice', descent: { radius: 5, slope: 22 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .69, h: 2, style: 'glass', color: '#8ed8e8', tag: 'crystal' },          // the brine, hard and slick as a mirror
    { shape: 'slab', at: [.56, -.053, 0], size: [80, 1.2, 4], style: 'salt', color: '#e0f0f0' },
    { shape: 'ring', at: [0, -.054, 0], r0: .17, r1: .25, h: 1.6, style: 'salt', color: '#e0f0f0' },
    ...[0, 1, 2, 3].map(i => ({ shape: 'disc', at: [Math.cos(i * 1.571 + .8) * .52, -.42, Math.sin(i * 1.571 + .8) * .52], r: .048, h: 2, style: 'salt', color: '#c8f4f8', mirror: false })),          // 3..6: alcoves high on the tallest pillars
    { shape: 'steps', from: [.28, -.07, .12], to: [.36, -.69, .2], n: 11, r: 4, style: 'salt', color: '#cfe4e8' },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 240, size: [3, 20], color: '#dffcff', glow: .3 },
    { kit: 'prism', where: 'floor', n: 90, size: [1, 6], color: '#b8f4ff', glow: .25 },
    { kit: 'spike', where: 'ceil', n: 90, size: [6, 24], color: '#f0ffff', glow: .15 },
    { kit: 'rock', where: 'floor', n: 60, size: [.6, 2.5], color: '#f4f8f8' },
  ],
  twists: [
    { use: 'ice', k: .985 },
    { use: 'pads', list: [0, 1, 2, 3].map(i => [Math.cos(i * 1.571 + .8) * .61, -.709, Math.sin(i * 1.571 + .8) * .61]), power: 16, style: 'geyser', period: 7, color: '#f4ffff', sound: 'steam' },
    { use: 'pads', list: [[.34, -.709, 0], [-.3, -.709, .15], [-.05, -.709, -.36]], power: 23, style: 'geyser', period: 11, color: '#dff8ff', sound: 'steam' },          // the big ones, into the dome
    { use: 'heartbeat', bpm: 14, depth: .2, sound: 'pulse' },
    { use: 'particles', kind: 'snow', n: 260, speed: .5, color: '#e8ffff' },
  ],
  story: { mouth: 'A white stain round a hole, hissing frost.', enter: 'A rotunda of mirrors: salt columns standing out of a shining sea, and a pale heart over it, breathing light.' },
  sounds: {
    amb: { prompt: 'Vast crystalline salt cavern over a still brine lake: glassy resonance, slow drips with long echo, faint pressurised hiss far away, airy and bright, no music', sec: 20, loop: true, lufs: -28 },
    boom: { prompt: 'Thick plug of crystalline salt and ice shattering apart: huge glassy explosion of crystals, then rushing cold steam and falling shards', sec: 6.5 },
    steam: { prompt: 'Pressurised geyser of cold salt steam bursting upward, sharp powerful whoosh and hiss', sec: 2.4 },
    pulse: { prompt: 'One soft slow watery pulse with a pale glassy shimmer, deep gentle wobble', sec: 2.4, lufs: -30 },
    hiss: { prompt: 'Freezing mist spraying from a narrow ice pipe, short harsh cold hiss', sec: 1.8 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, fy = -.72 * R;
    // the salt columns: six-sided, out of the brine, and their twins out of the roof
    const col = x.mat('#cdf6fa', { glow: .2, grain: .35, vein: .45, veinC: '#60f0ff' }), hex = new T.CylinderGeometry(1, 1.06, 1, 6), pillars = [];
    for (let i = 0; i < 4; i++) { const a = i * 1.571 + .8; pillars.push({ x: Math.cos(a) * R * .52, z: Math.sin(a) * R * .52, r: 3.4, h: -.42 * R - 1 - (fy + 1) }); }
    const pads = [...[0, 1, 2, 3].map(i => [Math.cos(i * 1.571 + .8) * .61, Math.sin(i * 1.571 + .8) * .61]), [.34, 0], [-.3, .15], [-.05, -.36]];
    for (let i = 0, tries = 0; i < 30 && tries < 400; tries++) { const a = rnd() * TAU, d = R * (.2 + rnd() * .45), p = { x: Math.cos(a) * d, z: Math.sin(a) * d, r: 2.4 + rnd() * 3.6, h: 12 + rnd() ** 2 * 46 }; if (pads.some(([u, w]) => Math.hypot(p.x - u * R, p.z - w * R) < p.r + 7) || pillars.some(q => Math.hypot(p.x - q.x, p.z - q.z) < p.r + q.r + 5)) continue; pillars.push(p); i++; }
    for (const s of [1, -1]) many(x, hex, col, pillars.length, (d, i) => { const p = pillars[i], h = s > 0 || i >= 4 ? p.h : p.h * .4; d.position.set(p.x, s * (fy + 1 + h / 2), s * p.z); d.rotation.y = i; d.scale.set(p.r, h, p.r); });
    pillars.forEach((p, i) => { x.solid({ t: 'cyl', x: p.x, y: fy + 1 + p.h / 2, z: p.z, r: p.r * .92, h: p.h / 2 }); const h = i >= 4 ? p.h : p.h * .4; x.solid({ t: 'cyl', x: p.x, y: -(fy + 1 + h / 2), z: -p.z, r: p.r * .92, h: h / 2 }); });
    // the shine on the water and the slow rings of blue going out over it
    const shine = put(x, new T.CircleGeometry(R * .68, 90).rotateX(-Math.PI / 2), glow(x, '#3ad8ff', .08)); shine.position.y = fy + 1.15;
    const ripples = [0, 1, 2, 3, 4].map(() => { const o = put(x, new T.RingGeometry(.975, 1, 120).rotateX(-Math.PI / 2), glow(x, '#8ff4ff', .3)); o.position.y = fy + 1.3; return o; });
    const sparkle = [0, 1].map(() => dots(x, 500, v => { const a = rnd() * TAU, d = Math.sqrt(rnd()) * R * .67; v.set(Math.cos(a) * d, fy + 1.35, Math.sin(a) * d); }, { color: '#ffffff', size: .55 }));
    // the way down: pipes breathing mist, and the salt growing six-sided
    const vents = x.along([1], 17).map((p, i) => { const n = round(p, i % 2 ? .3 : Math.PI - .3), at = { x: p.x + n.x * p.r, y: p.y + n.y * p.r, z: p.z + n.z * p.r }; put(x, new T.CylinderGeometry(.9, 1.1, 1.6, 8, 1, true), x.mat('#b8d8e0', { grain: .7, side: T.DoubleSide }), x.fixed).position.copy(at); const o = dots(x, 80, v => v.set(at.x, at.y, at.z), { color: '#e8ffff', size: 1.3, opacity: 0 }, x.fixed); return { p, n, at, o, off: i * 1.3, on: false }; });
    for (const p of x.along([2, 3], 5)) for (let k = 0; k < 4; k++) { const n = round(p, rnd() * TAU), h = 1 + rnd() * 2.6, o = put(x, hex, col, x.fixed); o.position.set(p.x + n.x * (p.r - h * .25), p.y + n.y * (p.r - h * .25), p.z + n.z * (p.r - h * .25)); o.quaternion.setFromUnitVectors(vec(x, 0, 1, 0), vec(x, -n.x, -n.y, -n.z)); o.scale.set(.35 + rnd() * .4, h, .35 + rnd() * .4); }
    return {
      update() {
        const t = x.t, dt = x.dt;
        for (const v of vents) {
          const s = (t + v.off) % 4.4, on = s < 1.6, p = v.o.geometry.attributes.position; v.o.material.opacity = on ? .6 * (1 - s / 1.6) + .15 : 0;
          if (on) { for (let i = 0; i < p.count; i++) { const k = ((i * .0125 + s * .8) % 1) * v.p.r * 2; p.setXYZ(i, v.at.x - v.n.x * k + Math.sin(i * 7.3) * k * .25, v.at.y - v.n.y * k + Math.sin(i * 3.1) * k * .25, v.at.z - v.n.z * k + Math.cos(i * 5.7) * k * .25); } p.needsUpdate = true; }
          if (on && !v.on && off(m, v.p) < 30) x.sound('hiss', null, { v: .5 }); v.on = on;
          if (on && !m.inside && off(m, v.p) < v.p.r) { x.push(-v.n.x * 3.5 * dt, 0, -v.n.z * 3.5 * dt); x.slow(.6); x.drain(1.5); }
        }
        if (!m.inside) return;
        ripples.forEach((o, i) => { const k = (t / 9 + i / 5) % 1; o.scale.setScalar(R * (.1 + k * .58)); o.material.opacity = .34 * (1 - k); });
        sparkle.forEach((o, i) => { o.material.opacity = .25 + .55 * Math.max(0, Math.sin(t * 2.6 + i * Math.PI)); }); shine.material.opacity = .06 + .04 * Math.sin(t * .7);
      },
    };
  },
};

const vesta = {
  key: 'vesta', name: 'Shattered Basalt Arena', place: 'under the Rheasilvia peak', site: [-72, -59], difficulty: 4,
  theme: { rock: '#5e5450', rock2: '#1a1412', vein: '#ffa020', fog: '#140c04', dens: .003, amb: '#2a1c10', light: '#ffb040', lightI: 2, reach: 90 },
  strata: [
    { name: 'Crater breccia', to: 40, hard: 1.5, temp: -60, atm: 0, color: '#8a7a6a', story: 'Broken and welded and broken again. This crater nearly split the world in two.' },
    { name: 'Dark volcanic glass', to: 85, hard: 2.5, temp: -40, atm: 0, color: '#1e1a20' },
    { name: 'Unstable rock shelves', to: 135, hard: 3.5, temp: -15, atm: 0, color: '#5a463a', story: 'The shelves hang by their corners. An explosion would bring them down.' },
    { name: 'Iron-nickel armour', to: 195, hard: 6, temp: 20, atm: 0, color: '#8a909a', story: 'Bright metal. Every hit rings like a gong, and barely marks it.' },
  ],
  chamber: { R: 140, gravity: 1.4, floor: -.72, heart: { r: 16, style: 'crystal', color: '#ffac20', spin: .18 } },
  seal: {
    name: 'Obsidian fracture gate', open: 'inward', color: '#141016', engraving: 'TWO SLABS · ONE SEAM',
    stages: [{ type: 'seam', label: 'molten-bronze seam', goal: 'Blow open the molten-bronze seam', hp: 1800, bullets: 0, boost: 2 }],
  },
  vault: { count: 5, kinds: ['rocket', 'grenade', 'bfg', 'bullet'], plinth: 'anvil', on: [3] },
  reverb: 'metallic', footstep: 'metal', descent: { radius: 5, slope: 24 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .55, h: 2, style: 'iron', color: '#3a3438' },
    { shape: 'slab', at: [.565, -.047, 0], size: [92, 1.2, 4], color: '#4a4040' },
    { shape: 'ring', at: [0, -.048, 0], r0: .15, r1: .24, h: 1.6, style: 'iron', color: '#4a4448', mirror: false },
    { shape: 'disc', at: [0, .2, 0], r: .12, h: 3, style: 'iron', color: '#8a5a30', mirror: false },          // 3: the shard above the core, with the ore shrine
    { shape: 'steps', from: [.25, -.07, .16], to: [.32, -.68, .26], n: 14, r: 4.5, color: '#342c2c' },
    { shape: 'slab', at: [.45, -.2, -.25], size: [15, 1.8, 10], color: '#2e2828' },          // basalt, floating, to fight across
    { shape: 'slab', at: [-.3, -.1, .45], size: [12, 1.8, 12], color: '#2e2828', move: { type: 'bob', amp: 5, period: 14 } },
    { shape: 'slab', at: [-.55, -.3, -.1], size: [16, 2, 9], color: '#382e2a', move: { type: 'orbit', speed: .05 } },
    { shape: 'slab', at: [.1, -.35, -.55], size: [11, 1.6, 11], color: '#2e2828', move: { type: 'bob', amp: 7, period: 19 } },
    { shape: 'slab', at: [-.2, -.52, .3], size: [14, 2, 8], color: '#382e2a' },
    { shape: 'slab', at: [.35, -.46, .42], size: [9, 1.6, 9], color: '#2e2828', move: { type: 'bob', amp: 4, period: 11 } },
  ],
  props: [
    { kit: 'plate', where: 'shell', n: 300, size: [7, 22], color: '#6a6c74' },          // scarred iron-nickel
    { kit: 'spike', where: 'shell', n: 150, size: [4, 20], color: '#2a2224' },
    { kit: 'rock', where: 'volume', n: 130, size: [1, 8], color: '#4a3c34' },
    { kit: 'spike', where: 'floor', n: 50, size: [3, 12], color: '#241e22', solid: true },
  ],
  twists: [
    { use: 'pads', list: [[.195, -.0404, 0], [-.195, -.0404, 0], [0, -.0404, .195]], power: 14, style: 'geyser', color: '#ffc060', sound: 'lift' },
    { use: 'particles', kind: 'dust', n: 600, speed: .3, dir: [-.3, -.5, .2], color: '#ffd880' },
    { use: 'heartbeat', bpm: 24, depth: .16 },
  ],
  story: { mouth: 'A shattered floor and a black shaft, ringing faintly, as though something had just struck it.', enter: 'An arena of iron, caught in the instant it blew apart. Above the amber core, on one last shard, something waits.' },
  sounds: {
    amb: { prompt: 'Huge iron sphere arena inside an asteroid: deep metallic resonance, slow grinding rock fragments, distant gong-like pings, warm dusty drone, no music', sec: 20, loop: true, lufs: -27 },
    boom: { prompt: 'Massive obsidian gate blasted apart between two stone slabs: thunderous explosion, molten metal splash, giant forged gong ringing with long decay', sec: 7.5 },
    gong: { prompt: 'Giant forged iron gong struck once by a projectile, sharp metallic impact with rich ringing decay', sec: 3 },
    lift: { prompt: 'Short forceful upward blast of dust and gas launching something, deep whoosh', sec: 1.6 },
    snap: { prompt: 'Heavy rock shelf cracking and snapping free, loud stone crack followed by tumbling boulders', sec: 3 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y, rock = x.mat('#4a3e3a', { grain: 1, vein: .3, veinC: '#ffa020' }), jag = new T.DodecahedronGeometry(1, 0);
    // shards stopped in the middle of flying apart
    many(x, jag, rock, 240, d => { const p = onBall(x, R * (.2 + rnd() ** .7 * .5)), s = .4 + rnd() ** 3 * 2.6; d.position.copy(p); d.quaternion.setFromUnitVectors(vec(x, 0, 1, 0), p.clone().normalize()); d.scale.set(s * .45, s * 2.3, s * .45); });
    // shafts of dusty gold light, slantwise
    const shafts = [0, 1, 2, 3, 4].map(i => { const o = put(x, new T.CylinderGeometry(3 + i, 9 + i * 2, R * 1.7, 20, 1, true), glow(x, '#ffc050', .06)); const a = i * 1.26; o.position.set(Math.cos(a) * R * .34, 0, Math.sin(a) * R * .34); o.rotation.set(.45, a, .3); return o; });
    // the ore shrine on the top shard
    const sy = .2 * R + 1.5; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, h = 3 + (i % 3) * 2, o = put(x, new T.ConeGeometry(.9, h, 5), x.mat('#b86a28', { glow: .25, grain: .9, vein: 1.2, veinC: '#ffd060' })); o.position.set(Math.cos(a) * R * .1, sy + h / 2, Math.sin(a) * R * .1); }
    put(x, new T.TorusGeometry(R * .075, .3, 6, 60).rotateX(Math.PI / 2), x.mat('#ffc050', { glow: 1 })).position.y = sy + .2;
    // rock that an explosion knocks loose: it goes round, turning, and is cover
    const loose = []; let gong = 0;
    const ring = v => { if (x.t > gong) { gong = x.t + .35; x.sound('gong', v, { v: .8, ref: 70, rate: .7 + rnd() * .6, vary: 0 }); } };
    const plate = from => { if (loose.length >= 14) return; const r = 3.5 + rnd() * 3, s = { t: 'cyl', r, h: .7 }, home = x.solid({ ...s, x: from.x, y: from.y, z: from.z }), o = put(x, new T.CylinderGeometry(r, r * .7, 1.4, 7), rock); loose.push({ home, o, a: Math.atan2(from.z, from.x), d: Math.hypot(from.x, from.z), y: from.y, w: (rnd() < .5 ? -1 : 1) * (.05 + rnd() * .1), spin: 1 + rnd() * 2, born: x.t }); };
    const crags = Array.from({ length: 18 }, (_, i) => { const a = i / 18 * TAU + .3, d = R * (.3 + (i % 4) * .09), p = vec(x, Math.cos(a) * d, R * (-.5 + (i % 5) * .12), Math.sin(a) * d), o = put(x, new T.OctahedronGeometry(3.6, 0).scale(1.2, .7, 1), x.mat('#7a5a40', { grain: .8, vein: 1, veinC: '#ffa020' })); o.position.copy(p); let cool = 0; x.target({ pos: o.position, r: 4.2, onShot(dmg) { ring(o.position); if (dmg >= 40 && x.t > cool) { cool = x.t + 2.5; plate(o.position); x.shake(1); x.sound('snap', o.position, { v: .8, ref: 60 }); } } }); return { o, i }; });
    // the way down: black glass, and shelves that a blast snaps off
    const glass = x.mat('#181420', { grain: .2, vein: .4, veinC: '#c8a0ff' });
    for (const p of x.along([1], 6)) for (let k = 0; k < 3; k++) { const n = round(p, rnd() * TAU), h = 1.2 + rnd() * 1.8, o = put(x, new T.ConeGeometry(.45, h, 4), glass, x.fixed); o.position.set(p.x + n.x * (p.r - h * .3), p.y + n.y * (p.r - h * .3), p.z + n.z * (p.r - h * .3)); o.quaternion.setFromUnitVectors(vec(x, 0, 1, 0), vec(x, -n.x, -n.y, -n.z)); }
    const shelves = x.along([2], 15).map((p, i) => { const n = round(p, i % 2 ? 0 : Math.PI), cx = p.x + n.x * (p.r - 1.7), cz = p.z + n.z * (p.r - 1.7), cy = p.y - p.r * .28, s = { t: 'box', x: cx, y: cy - yc, z: cz, hx: 1.9, hy: .35, hz: 1.9 }, o = put(x, new T.BoxGeometry(3.8, .7, 3.8), x.mat('#7a604c', { grain: 1 }), x.fixed); o.position.set(cx, cy, cz); x.solid(s); const q = { s, o, cy, fell: -1 }; const chamberPos = vec(x, cx, cy - yc, cz); x.target({ pos: chamberPos, r: 2.4, onShot(dmg) { if (dmg >= 40 && q.fell < 0) { q.fell = x.t; s.off = true; x.shake(1.2); x.sound('snap', null, { v: 1 }); } } }); return q; });
    return {
      shot(s) { ring(null); },
      update() {
        const t = x.t, dt = x.dt;
        for (const q of shelves) if (q.fell >= 0) { const a = t - q.fell; q.o.position.y = q.cy - Math.min(40, a * a * 4); q.o.rotation.z = Math.min(2.5, a * 1.3); q.o.visible = a < 3; if (a > 40 || a < 0) { q.fell = -1; q.s.off = false; q.o.visible = true; q.o.rotation.z = 0; q.o.position.y = q.cy; } }
        if (!m.inside) return;
        for (const q of loose) { const k = Math.min(1, (t - q.born) / 2), a = q.a + (t - q.born) * q.w; q.home.x = Math.cos(a) * (q.d + k * 10); q.home.z = Math.sin(a) * (q.d + k * 10); q.home.y = q.y + k * 4 + Math.sin(t * .6 + q.a) * 2; q.o.position.set(q.home.x, q.home.y, q.home.z); q.o.rotation.y += dt * q.spin; }
        for (const q of crags) q.o.rotation.y = t * .15 + q.i;
        shafts.forEach((o, i) => { o.material.opacity = .045 + .025 * Math.sin(t * .4 + i * 1.7); });
      },
    };
  },
};

export default [phobos, deimos, ceres, vesta];
