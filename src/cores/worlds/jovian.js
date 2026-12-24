// jovian.js v1.0 - the cores of Jupiter and its moons: the Diamond-Storm Abyss, the Caldera Symphony, the Abyssal Cathedral of Glass, the Twin-Pole Magnetic Sanctum and the Star-Scarred Obsidian Vault.
// The format is in ../README.md. No imports: what a world draws of its own it makes from ctx.THREE, ctx.mat (lit by the core's light) and the little helpers below. Chamber places are metres from the middle there.
const TAU = Math.PI * 2;
const glow = (x, color, opacity = 1) => new x.THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: x.THREE.AdditiveBlending, depthWrite: false, side: x.THREE.DoubleSide });
const put = (x, geo, mat, to = x.content) => { const o = new x.THREE.Mesh(geo, mat); o.frustumCulled = false; to.add(o); return o; };
// n of one thing. set(i, fn) moves one again; say o.instanceMatrix.needsUpdate afterwards
const many = (x, geo, mat, n, fn, to = x.content) => { const o = new x.THREE.InstancedMesh(geo, mat, n), d = new x.THREE.Object3D(); o.set = (i, f) => { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); f(d, i); d.updateMatrix(); o.setMatrixAt(i, d.matrix); }; for (let i = 0; i < n; i++) o.set(i, fn); o.frustumCulled = false; to.add(o); return o; };
const rod = (x, color, w, to) => { const o = put(x, new x.THREE.CylinderGeometry(1, 1, 1, 5, 1, true).translate(0, .5, 0), glow(x, color), to); o.userData.w = w; return o; };
const aim = (x, o, a, b) => { const V = x.THREE.Vector3, d = new V().subVectors(b, a), l = d.length() || 1e-6; o.position.copy(a); o.quaternion.setFromUnitVectors(new V(0, 1, 0), d.divideScalar(l)); o.scale.set(o.userData.w, l, o.userData.w); };
// a forked stroke: strike(from, to, jag) shows it, step(dt) lets it die
const bolt = (x, color, w = .25, n = 7, to) => {
  const seg = Array.from({ length: n }, () => { const r = rod(x, color, w, to); r.visible = false; return r; }), p = new x.THREE.Vector3(), q = new x.THREE.Vector3(), R = x.rng; let t = 0;
  return { strike(a, b, jag = 8) { p.copy(a); seg.forEach((s, i) => { q.copy(a).lerp(b, (i + 1) / n); if (i < n - 1) { q.x += (R() - .5) * jag; q.y += (R() - .5) * jag; q.z += (R() - .5) * jag; } aim(x, s, p, q); p.copy(q); }); t = .4; }, step(dt) { if (t <= 0) return; t -= dt; for (const s of seg) { s.visible = t > 0; s.material.opacity = Math.max(0, Math.min(1, t * 2.5)); } } };
};
const dots = (x, n, fn, { color = '#ffffff', size = .5, opacity = .8, vary = false } = {}, to = x.content) => {
  const T = x.THREE, P = new Float32Array(n * 3), C = new Float32Array(n * 3), v = new T.Vector3(), c = new T.Color(color), g = new T.BufferGeometry();
  for (let i = 0; i < n; i++) { c.set(color); fn(v, i, c); v.toArray(P, i * 3); c.toArray(C, i * 3); }
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('color', new T.BufferAttribute(C, 3));
  const o = new T.Points(g, new T.PointsMaterial({ color: '#ffffff', vertexColors: true, size, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })); o.frustumCulled = false; to.add(o); return o;
};
const onBall = (x, r, v = new x.THREE.Vector3()) => { do v.set(x.rng() * 2 - 1, x.rng() * 2 - 1, x.rng() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < .05); return v.normalize().multiplyScalar(r); };
const vec = (x, a, b, c) => new x.THREE.Vector3(a, b, c);
// how far my middle is from a place on the way down (me.local coordinates)
const off = (m, p) => Math.hypot(m.local.x - p.x, m.local.y + 1 - p.y, m.local.z - p.z);
// across the tunnel at a place on the way: a level unit vector
const across = p => { const l = Math.hypot(p.tx, p.tz) || 1; return { x: -p.tz / l, z: p.tx / l }; };

const jupiter = {
  key: 'jupiter', name: 'Diamond-Storm Abyss', place: 'under the Great Red Spot', site: [-22, 30], difficulty: 5,
  theme: { rock: '#c8903c', rock2: '#2a1650', vein: '#b96cff', fog: '#150a2a', dens: .0022, amb: '#2a1c48', light: '#66c8ff', lightI: 2.2, reach: 140 },
  strata: [
    { name: 'Ammonia storm crust', to: 70, hard: 2, temp: -110, atm: 8, color: '#a8764a', story: 'The wind is trying to take the boots off your feet.' },
    { name: 'Helium rain shafts', to: 130, hard: 3.5, temp: 640, atm: 4000, hazard: 'pressure', color: '#6a4a7a' },
    { name: 'Metallic-hydrogen haze', to: 190, hard: 5.5, temp: 2400, atm: 200000, hazard: 'pressure', color: '#7a3ab0', story: 'Violet, orange, and heavy as a sea. The hydrogen here is a metal.' },
    { name: 'Black-diamond sleet', to: 260, hard: 7, temp: 5600, atm: 2000000, hazard: 'heat', color: '#1c1430', story: 'It rains diamonds this far down. Some of them are bigger than your helmet.' },
  ],
  chamber: { R: 200, gravity: 9.81, floor: -.72, heart: { r: 20, style: 'crystal', color: '#cfefff', spin: .9 } },
  seal: {
    name: 'Lightning cage', open: 'collapse', color: '#1a1030', engraving: 'THREE SPIRES HOLD THE STORM',
    stages: [{ type: 'nodes', label: 'capacitor spire', goal: 'Overload the three capacitor spires', n: 3, hp: 800, bullets: .3, layout: 'pylons', color: '#8a3adc' }],
  },
  vault: { count: 6, kinds: ['bfg', 'nova', 'beam', 'vortex'], plinth: 'glass', ring: { r: .2, y: -.028 } },
  reverb: 'cavernous', footstep: 'metal', descent: { radius: 5.5, turn: 36, slope: 25 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .69, h: 2, style: 'glass', color: '#1460ff', tag: 'sea', mirror: false },          // the sea of liquid metallic hydrogen
    { shape: 'ring', at: [0, -.034, 0], r0: .15, r1: .25, h: 1.6, style: 'iron', color: '#4a3470', mirror: false },          // the anti-gravity ring in the eye
    { shape: 'slab', at: [.575, -.033, 0], size: [138, 1.2, 4], color: '#3a2a5a', mirror: false },
    { shape: 'island', at: [.42, -.42, .42], r: .07, h: 3, color: '#2a2250', move: { type: 'bob', amp: 6, period: 14 } },
    { shape: 'island', at: [-.5, -.36, .25], r: .08, h: 3, color: '#2a2250', move: { type: 'bob', amp: 8, period: 19 } },
    { shape: 'island', at: [-.15, -.45, -.55], r: .07, h: 3, color: '#2a2250', move: { type: 'bob', amp: 5, period: 11 } },
    { shape: 'island', at: [.3, -.28, -.45], r: .05, h: 2.5, color: '#3a2a68', move: { type: 'orbit', speed: .08 } },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 220, size: [3, 16], color: '#d8ecff', glow: .5 },          // black diamond and its glints
    { kit: 'spike', where: 'shell', n: 200, size: [6, 22], color: '#160e26', glow: 0 },
    { kit: 'prism', where: 'volume', n: 130, size: [.6, 3], color: '#e8f6ff', glow: 1 },
    { kit: 'rock', where: 'volume', n: 60, size: [1, 6], color: '#2c1c48' },
  ],
  twists: [
    { use: 'wind', period: 10, dur: 4, speed: 10, sound: 'howl' },
    { use: 'pads', list: [[.3, -.7133, .2], [-.3, -.7133, .1], [.05, -.7133, -.32], [-.1, -.7133, .34]], power: 76, style: 'geyser', color: '#7fd0ff', sound: 'updraft' },
    { use: 'arcs', n: 4, hurt: 6, color: '#b070ff', every: 2.2, sound: 'zap' },
    { use: 'heartbeat', bpm: 17, depth: .2, sound: 'hum' },
    { use: 'particles', kind: 'sparks', n: 600, speed: 14, dir: [1, -.15, .4], color: '#cfe4ff' },
  ],
  story: { mouth: 'A violet throat in the clouds. Thunder comes up out of it from very far down.', enter: 'A sea of blue metal under a sky of storm. In the middle of it all a hurricane of diamond turns, and it is holding something.' },
  sounds: {
    amb: { prompt: 'Inside a colossal storm cavern on a giant planet: deep sub bass thunder rolling, howling super winds, crackling magnetic electric hum, boiling liquid metal ocean, no music', sec: 22, loop: true, lufs: -26 },
    boom: { prompt: 'Gigantic electric cage overloading and collapsing: three capacitors exploding with violent electric discharge, huge metal rods crashing, earth shaking thunder clap', sec: 7 },
    howl: { prompt: 'Terrifying super-hurricane gust screaming past through a dark shaft, deep roaring howl with electric crackle, rising and falling', sec: 4.5 },
    thunder: { prompt: 'One enormous close thunder strike with very deep sub bass rumble rolling away in a vast cavern', sec: 4.5, lufs: -20 },
    zap: { prompt: 'Sharp violent lightning arc snapping between metal rods, crisp electric crack with sizzle', sec: 1.3 },
    hum: { prompt: 'One deep magnetic pulse, a huge low frequency electromagnetic throb that swells and fades', sec: 3 },
    updraft: { prompt: 'Powerful upward blast of storm wind launching something into the sky, deep whoosh with electric shimmer', sec: 2 },
    refract: { prompt: 'Lightning refracting through a giant diamond: bright crystalline ring with electric crackle splitting in many directions', sec: 2 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y;
    // the sky: bands of gold, crimson and indigo, two layers turning against each other
    const sky = (r, hues, phase, opacity) => {
      const g = new T.SphereGeometry(r, 96, 40, 0, TAU, 0, Math.PI * .46), p = g.attributes.position, C = new Float32Array(p.count * 3), c = new T.Color(), cols = hues.map(h => new T.Color(h));
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), lat = p.getY(i) / r, w = lat * 13 + Math.sin(a * 3 + lat * 9 + phase) * 1.3 + Math.sin(a * 7 - lat * 23 + phase) * .55 + 40, k = Math.floor(w), f = w - k; c.copy(cols[k % cols.length]).lerp(cols[(k + 1) % cols.length], f * f); c.toArray(C, i * 3); }
      g.setAttribute('color', new T.BufferAttribute(C, 3)); return put(x, g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, transparent: true, opacity, depthWrite: false }));
    };
    const skyA = sky(R * .972, ['#d9a036', '#8a1a30', '#241a6a', '#c06428'], 0, .6), skyB = sky(R * .955, ['#ffd070', '#401050', '#b0203c', '#101040'], 2.4, .28);
    const auroras = ['#40ffb0', '#b060ff', '#40a0ff'].map((col, i) => { const o = put(x, new T.TorusGeometry(R * (.45 + i * .09), 2.2 + i, 4, 90, Math.PI * 1.1).rotateX(Math.PI / 2), glow(x, col, .1)); o.position.y = R * (.74 - i * .07); return o; });
    // the sea moves
    const sg = new T.RingGeometry(1, R * .69, 96, 24).rotateX(-Math.PI / 2), sp = sg.attributes.position, sea = put(x, sg, glow(x, '#2a86ff', .34)), sy = -.72 * R + 1.25;
    // the tempest: a captive hurricane of diamonds round the middle
    const S = Array.from({ length: 300 }, () => ({ a: rnd() * TAU, d: 26 + rnd() ** 2 * 30, h: (rnd() - .5) * 20, s: .5 + rnd() * 1.6, k: rnd() * TAU }));
    const at = (d, i) => { const q = S[i], a = q.a + x.t * (46 / q.d); d.position.set(Math.cos(a) * q.d, q.h * (q.d / 40) + Math.sin(x.t * 2 + q.k) * 1.5, Math.sin(a) * q.d); d.rotation.set(q.k + x.t * 2, q.k, x.t); d.scale.set(q.s * .5, q.s, q.s * .5); };
    const storm = many(x, new T.OctahedronGeometry(1, 0), x.mat('#dff4ff', { glow: 1.2, grain: 0 }), S.length, at);
    const inner = [0, 1, 2].map(() => bolt(x, '#c9a2ff', .3, 7)), far = [0, 1, 2].map(() => bolt(x, '#e8dcff', .7, 9)), prism = Array.from({ length: 6 }, () => bolt(x, '#aef4ff', .45, 8));
    let tInner = 0, tFar = 0, used = 0;
    // diamonds that answer a shot with lightning across the canopy
    const gems = Array.from({ length: 14 }, (_, i) => {
      const a = i / 14 * TAU + .2, r = R * (.34 + (i % 3) * .11), home = vec(x, Math.cos(a) * r, -R * (.05 + (i % 4) * .09), Math.sin(a) * r), o = put(x, new T.OctahedronGeometry(3, 0).scale(.7, 1.5, .7), x.mat('#f2fbff', { glow: 1.1, grain: .1 }));
      o.position.copy(home); let lit = 0;
      x.target({ pos: o.position, r: 4.5, onShot() { if (x.t < lit) return; lit = x.t + .5; for (let k = 0; k < 2; k++) { const to = onBall(x, R * .93); to.y = Math.abs(to.y) * .8 + R * .15; prism[used++ % prism.length].strike(o.position, to, 18); } x.flare(.9); x.shake(.5); x.sound('refract', o.position, { v: .9, ref: 60 }); x.sound('thunder', null, { v: .6 }); } });
      return { o, home, i };
    });
    // the cage round the door: down when the spires are dead
    const cage = new T.Group(); cage.position.set(R + 8, yc, 0); x.fixed.add(cage);
    for (let i = 0; i < 7; i++) { const o = put(x, new T.TorusGeometry(5.6, .16, 5, 40), x.mat('#0c0816', { grain: .3, vein: 1.4, veinC: '#b060ff' }), cage); o.rotation.y = i * Math.PI / 7; }
    for (const h of [-3, 3]) put(x, new T.TorusGeometry(4.7, .14, 5, 40).rotateX(Math.PI / 2).translate(0, h, 0), x.mat('#1a1030', { glow: .3 }), cage);
    const crawl = [0, 1, 2].map(() => bolt(x, '#a060ff', .12, 6, cage)); let tCrawl = 0, fell = 0;
    // the way down: winds that shove, lightning in the dark
    const way = x.along([1, 2, 3], 18), flash = way.filter((_, i) => i % 2).map(p => ({ p, b: bolt(x, '#cfa8ff', .11, 6, x.fixed) })); let gust = 0, gustEnd = 0, side = 1, zap = 0;
    return {
      update() {
        const t = x.t, dt = x.dt;
        for (const b of [...inner, ...far, ...prism, ...crawl, ...flash.map(f => f.b)]) b.step(dt);
        if (x.stagesLeft()) { if (t > tCrawl) { tCrawl = t + .18; const a = onBall(x, 5.6), b = onBall(x, 5.6); crawl[(rnd() * 3) | 0].strike(a, b, 2); } }
        else { fell = Math.min(1, fell + dt * .7); cage.position.y = yc - fell * fell * 9; cage.rotation.z = fell * .7; cage.scale.y = 1 - fell * .75; cage.visible = fell < 1; }
        if (!m.inside) {
          if (t > gust) { gust = t + 6 + rnd() * 5; gustEnd = t + 2.8; side = rnd() < .5 ? -1 : 1; x.sound('howl', null, { v: .7 }); }
          if (t < gustEnd) { const k = Math.sin((gustEnd - t) / 2.8 * Math.PI); let near = null, d = 30; for (const p of way) { const q = off(m, p); if (q < d) d = q, near = p; } if (near) { const s = across(near); x.push(s.x * side * 6 * k * dt, 0, s.z * side * 6 * k * dt); x.shake(.3 * k); } }
          if (t > zap) { zap = t + .5 + rnd() * 1.8; const L = flash.filter(f => off(m, f.p) < 45); if (L.length) { const f = L[(rnd() * L.length) | 0], s = across(f.p), r = f.p.r * .95; f.b.strike(vec(x, f.p.x + s.x * r, f.p.y + 2, f.p.z + s.z * r), vec(x, f.p.x - s.x * r, f.p.y - 2, f.p.z - s.z * r), 3); x.flare(.6); if (rnd() < .45) x.sound('zap', null, { v: .5, rate: .8 + rnd() * .5 }); } }
          return;
        }
        skyA.rotation.y = t * .018; skyB.rotation.y = -t * .031; auroras.forEach((o, i) => { o.rotation.y = t * (.05 + i * .02) * (i % 2 ? -1 : 1); o.material.opacity = .07 + .09 * (.5 + .5 * Math.sin(t * .7 + i * 2)); });
        for (let i = 0; i < sp.count; i++) { const a = sp.getX(i), b = sp.getZ(i); sp.setY(i, sy + Math.sin(a * .07 + t * 1.3) * .8 + Math.sin(b * .11 - t * 1.7) * .5); } sp.needsUpdate = true; sea.material.opacity = .28 + .08 * Math.sin(t * .9);
        for (let i = 0; i < S.length; i++) storm.set(i, at); storm.instanceMatrix.needsUpdate = true;
        if (t > tInner) { tInner = t + .22 + rnd() * .4; const a = onBall(x, 21), b = onBall(x, 30 + rnd() * 20); b.y *= .4; inner[(rnd() * 3) | 0].strike(a, b, 7); }
        if (t > tFar) { tFar = t + 2 + rnd() * 3.5; const a = onBall(x, R * .93); a.y = Math.abs(a.y) * .6 + R * .35; const b = onBall(x, R * .6); b.y = Math.abs(b.y) * .5 + R * .2; far[(rnd() * 3) | 0].strike(a, b, 30); x.flare(.45); if (rnd() < .6) x.sound('thunder', a, { v: .45, ref: R, rate: .6 + rnd() * .3 }); }
        for (const g of gems) { g.o.position.y = g.home.y + Math.sin(t * .6 + g.i) * 2.5; g.o.rotation.y = t * .5 + g.i; }
        if (m.tag === 'sea') { x.drain(2.5); x.toast('Liquid metallic hydrogen', 'It boils through the soles. Ride an updraft out.'); }
      },
    };
  },
};

const io = {
  key: 'io', name: 'Caldera Symphony', place: 'under Loki Patera', site: [13, -51], difficulty: 3,
  theme: { rock: '#3a241c', rock2: '#0e0a0a', vein: '#ffd21a', fog: '#1c0a02', dens: .0033, amb: '#3a1c0c', light: '#ff9a30', lightI: 2.2, reach: 95 },
  strata: [
    { name: 'Brittle sulfur crust', to: 45, hard: 1, temp: -130, atm: 0, color: '#d8c832', story: 'It breaks like sugar under your boots, neon yellow all the way down.' },
    { name: 'Sizzling basalt tunnels', to: 95, hard: 2, temp: 240, atm: .1, color: '#b4461c' },
    { name: 'Lava river galleries', to: 140, hard: 3, temp: 620, atm: .2, hazard: 'heat', color: '#4a1c10', story: 'Rivers of rock. Jet from pillar to pillar; the floor will not have you.' },
    { name: 'Silicate magma throat', to: 190, hard: 4.5, temp: 940, atm: .5, hazard: 'heat', color: '#24100c' },
  ],
  chamber: { R: 140, gravity: 1.8, floor: -.72, heart: { r: 20, style: 'molten', color: '#ff7a10', spin: .22, bands: 2 } },
  seal: {
    name: 'Obsidian-sulfur valve', open: 'collapse', color: '#181214', engraving: 'BREAK THE CRUST · MIND THE BREATH',
    stages: [
      { type: 'wall', label: 'outer crust ring', hp: 900, bullets: .5, color: '#c8b020' },
      { type: 'wall', label: 'inner crust ring', hp: 900, bullets: .4, color: '#a0401c' },
      { type: 'seam', label: 'obsidian valve', goal: 'Explosives into the obsidian valve', hp: 700, boost: 2 },
    ],
  },
  vault: { count: 5, kinds: ['grenade', 'rocket', 'plasma', 'nova'], plinth: 'anvil', on: [2, 3, 4, 5, 6] },
  reverb: 'cavernous', footstep: 'rock', descent: { radius: 5.5, slope: 22 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .42, h: 2, color: '#2a1a14' },          // the basalt stage
    { shape: 'ring', at: [0, -.72, 0], r0: .42, r1: .69, h: 1.4, style: 'glass', color: '#ff4a08', tag: 'magma' },          // the lava lake round it
    ...[0, 1, 2, 3, 4].map(i => ({ shape: 'disc', at: [Math.cos(i * 1.257 + .63) * .55, -.694, Math.sin(i * 1.257 + .63) * .55], r: .055, h: 4, color: '#4a3428', mirror: false, move: { type: 'bob', amp: 1.1, period: 7 + i } })),          // 2..6: the pedestals
    { shape: 'ring', at: [0, -.047, 0], r0: .17, r1: .25, h: 1.6, color: '#3a2218' },
    { shape: 'slab', at: [.564, -.047, 0], size: [92, 1.2, 4], color: '#3a2218' },
    { shape: 'steps', from: [.25, -.06, .16], to: [.32, -.68, .26], n: 14, r: 4.2, color: '#44281c' },
  ],
  props: [
    { kit: 'column', where: 'floor', n: 30, size: [8, 28], color: '#3a2a26', solid: true },
    { kit: 'spike', where: 'shell', n: 260, size: [3, 18], color: '#201414' },
    { kit: 'rock', where: 'floor', n: 110, size: [.6, 3.5], color: '#d8c832' },          // sulfur
    { kit: 'bulb', where: 'shell', n: 120, size: [.5, 1.8], color: '#ffe020', glow: 1.3 },
    { kit: 'bulb', where: 'floor', n: 20, size: [4, 11], color: '#ff6a08', glow: .8, flat: true },
  ],
  twists: [
    { use: 'pressureWave', period: 13.5, power: 9, sound: 'roar' },
    { use: 'pads', list: [[.28, -.71, 0], [.09, -.71, .27], [-.23, -.71, .16], [-.23, -.71, -.16], [.09, -.71, -.27]], power: 22, style: 'geyser', color: '#ffd23a', sound: 'geyser' },
    { use: 'heartbeat', bpm: 36, depth: .12 },
    { use: 'particles', kind: 'rain', n: 320, speed: 6, dir: [0, -1, 0], color: '#ffd820' },          // liquid sulfur off the ribs
    { use: 'particles', kind: 'sparks', n: 340, speed: 3, dir: [.1, 1, 0], color: '#ff6a20' },
  ],
  story: { mouth: 'Yellow crust round a hole that breathes. Something in it is keeping time.', enter: 'A sun of molten rock hangs under black ribs. Listen: when the brass sounds, everything erupts.' },
  sounds: {
    amb: { prompt: 'Inside an enormous active volcano cavern: bubbling lava lakes, hissing sulfur gas, deep rumbling magma, occasional rock cracks, no music', sec: 20, loop: true, lufs: -26 },
    boom: { prompt: 'Massive obsidian volcanic plug blowing open: cracking crust, violent eruption blast, boiling magma surge, huge deep boom with echo', sec: 7 },
    roar: { prompt: 'A colossal musical volcanic pressure wave: a deep low brass section roar swelling like a giant horn with rumbling earth, epic single blast', sec: 4.5, lufs: -20 },
    geyser: { prompt: 'Tall geyser column erupting with a powerful gushing hiss and roaring jet of hot gas and liquid', sec: 2.8 },
    sizzle: { prompt: 'Boot landing in molten lava, short violent sizzle and crackle of burning', sec: 1.5 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y, fy = -.72 * R;
    // black basalt ribs overhead, dripping
    for (let i = 0; i < 7; i++) { const o = put(x, new T.TorusGeometry(R * .95, 2.6, 6, 70, Math.PI * .8).rotateZ(Math.PI * .1), x.mat('#171010', { grain: 1, vein: .7, veinC: '#ffd23a' })); o.rotation.y = i * Math.PI / 7 + .22; }
    // the sun's plumes, erupting in turn: yellow, crimson, electric blue
    const plumes = ['#ffe63a', '#ff2a4a', '#3a9cff'].map((col, c) => ({ c, o: dots(x, 420, (v, i) => v.set(0, 0, 0), { color: col, size: 1.6, opacity: .85 }), dirs: Array.from({ length: 4 }, (_, k) => onBall(x, 1).setY((rnd() - .3) * 1.4).normalize()) }));
    const v = vec(x, 0, 0, 0), e = vec(x, 0, 0, 0);
    const pads = [[.28, 0], [.09, .27], [-.23, .16], [-.23, -.16], [.09, -.27]].map(([a, b]) => ({ x: a * R, z: b * R }));
    const craters = pads.map(p => { const o = put(x, new T.RingGeometry(2.8, 5.5, 32).rotateX(-Math.PI / 2), glow(x, '#ff5a10', 0)); o.position.set(p.x, fy + 1.15, p.z); const up = put(x, new T.CylinderGeometry(6, 6, 34, 24, 1, true), glow(x, '#ffd060', 0)); up.position.set(p.x, fy + 18, p.z); return { o, up, p }; });
    let hot = 0, waveAt = -99;
    // the way down: rivers of lava across the floor, stepping stones over them
    const rivers = x.along([1, 2], 34).map(p => {
      const h = Math.hypot(p.tx, p.tz) || 1, fx = p.tx / h, fz = p.tz / h, slope = p.ty / h, floor = s => p.y - p.r + slope * s, o = put(x, new T.CircleGeometry(4.2, 30).rotateX(-Math.PI / 2), glow(x, '#ff5008', .8), x.fixed);
      o.position.set(p.x, floor(0) + .35, p.z); o.quaternion.setFromUnitVectors(vec(x, 0, 1, 0), vec(x, -fx * p.ty, h, -fz * p.ty).normalize());
      for (const s of [-2.6, 2.6]) { const top = floor(s) + 1.3, cx = p.x + fx * s, cz = p.z + fz * s; put(x, new T.CylinderGeometry(1.2, 1.5, 2, 10), x.mat('#2a1a14', { grain: .9, vein: 1, veinC: '#ff8a20' }), x.fixed).position.set(cx, top - 1, cz); x.solid({ t: 'cyl', x: cx, y: top - .8 - yc, z: cz, r: 1.2, h: .8 }); }
      return { p, o, floor, fx, fz };
    });
    let burn = 0;
    // eruptions before the valve while it still stands
    const vent = put(x, new T.CylinderGeometry(1.4, 2.4, 11, 14, 1, true).translate(0, 5.5, 0), glow(x, '#ff7a20', 0), x.fixed), warn = put(x, new T.RingGeometry(1.6, 3, 24).rotateX(-Math.PI / 2), glow(x, '#ffd020', 0), x.fixed); let next = 0, ex = R + 12, ez = 0, struck = true;
    return {
      erupt() { hot = 9; waveAt = x.t; },          // the brass has sounded
      update() {
        const t = x.t, dt = x.dt;
        for (const q of rivers) q.o.material.opacity = .65 + .2 * Math.sin(t * 3 + q.p.y);
        burn -= dt;
        if (!m.inside) for (const q of rivers) { const dx = m.local.x - q.p.x, dz = m.local.z - q.p.z, s = dx * q.fx + dz * q.fz; if (burn <= 0 && Math.hypot(dx, dz) < 4.2 && m.local.y - q.floor(s) < .7 && m.local.y - q.floor(s) > -3) { burn = .7; x.hurt(5); x.sound('sizzle', null, { v: .7 }); x.toast('Lava river', 'Jump to the pillars, or jet over it.'); } }
        const sealed = x.stagesLeft() > 0;
        if (sealed && t > next) { next = t + 4 + rnd() * 2; ex = R + 9 + rnd() * 15; ez = (rnd() - .5) * 7; struck = false; }
        const k = next - t, age = 4 - k; warn.position.set(ex, yc - 5.6, ez); warn.material.opacity = sealed && age < 1.2 ? .4 + .4 * Math.sin(t * 25) : 0; vent.position.set(ex, yc - 6, ez);
        const up = sealed && age > 1.2 && age < 2.2; vent.material.opacity = up ? .7 : 0; if (up && !struck) { struck = true; x.sound('geyser', vec(x, ex, -4, ez), { v: .9 }); if (Math.hypot(m.local.x - ex, m.local.z - ez) < 3.2 && m.local.y - yc < 3) { x.hurt(9); x.launch(8); } }
        if (!m.inside) return;
        for (const q of plumes) { const beat = (t / 1.6 + q.c / 3) % 1, amp = .35 + .65 * Math.pow(Math.max(0, Math.sin(beat * Math.PI)), 2), p = q.o.geometry.attributes.position;
          for (let i = 0; i < p.count; i++) { const d = q.dirs[i % 4], s = (i / p.count * 7 + t * .55 + q.c * .33) % 1, r = 21 + s * 26 * amp, j = Math.sin(i * 91.7) * 2.6 * s; p.setXYZ(i, d.x * r + j, d.y * r + Math.sin(s * Math.PI) * 15 * amp + Math.cos(i * 37.1) * 2.6 * s, d.z * r + Math.sin(i * 53.3) * 2.6 * s); } p.needsUpdate = true; q.o.material.opacity = .35 + .6 * amp; }
        hot = Math.max(0, hot - dt); const lift = t - waveAt < 4.5 ? 1 - Math.max(0, t - waveAt - 3.5) : 0;
        let onHot = false;
        for (const c of craters) {
          c.o.material.opacity = Math.min(.75, hot / 8); c.up.material.opacity = .08 * lift; c.up.rotation.y = t * 2;
          const d = Math.hypot(m.x - c.p.x, m.z - c.p.z);
          if (lift > 0 && d > 2.8 && d < 8.5 && m.y > fy && m.y < fy + 40) x.launch(11 * lift);          // the outer updraft
          if (hot > 1 && m.onFloor && d > 2.8 && d < 5.5 && m.y < fy + 3) onHot = true;
        }
        if (onHot || m.tag === 'magma') { x.drain(onHot ? 3 : 4); if (burn <= 0) { burn = 1.2; x.sound('sizzle', null, { v: .5 }); } if (m.tag === 'magma') x.toast('Lava lake', 'The pedestals stand clear of it.'); }
      },
    };
  },
};

const europa = {
  key: 'europa', name: 'Abyssal Cathedral of Glass', place: 'under Conamara Chaos', site: [9.5, 87], difficulty: 4,
  theme: { rock: '#bcd8e4', rock2: '#0a2a3c', vein: '#3ae8d0', fog: '#021622', dens: .0046, amb: '#0c2c3c', light: '#6ff0e0', lightI: 1.5, reach: 105 },
  strata: [
    { name: 'White and ochre crust', to: 55, hard: 1.5, temp: -160, atm: 0, hazard: 'cold', color: '#e4d8bc', story: 'Old ice, stained the colour of tea, cracked from horizon to horizon.' },
    { name: 'Ice-quake fissures', to: 105, hard: 2.5, temp: -110, atm: .4, color: '#a8c4d0' },
    { name: 'Pressurised water pockets', to: 155, hard: 3.5, temp: -12, atm: 40, hazard: 'pressure', color: '#4a8aa8', story: 'Behind this wall is an ocean, and it wants in.' },
    { name: 'Sapphire pressure-ice', to: 215, hard: 4.5, temp: -4, atm: 130, hazard: 'cold', color: '#2a5ac0' },
  ],
  chamber: { R: 160, gravity: 1.3, floor: -.72, heart: { r: 11, style: 'crystal', color: '#9ff4e0', spin: .15 } },
  seal: {
    name: 'Sapphire ice sheet', open: 'collapse', color: '#2c6ad8', engraving: 'THE SEA IS OLDER THAN YOUR SUN',
    stages: [
      { type: 'nodes', label: 'hydrothermal vent', goal: 'Break the copper vents pinning the ice', n: 4, hp: 320, r: .82, color: '#e07a30' },
      { type: 'seam', label: 'glowing fault line', goal: 'Explosives into the fault lines', hp: 800, bullets: .15, boost: 2 },
    ],
  },
  vault: { count: 4, kinds: ['beam', 'nova', 'vortex', 'rail'], plinth: 'salt', ring: { r: .1, y: -.71 } },
  reverb: 'underwater', footstep: 'ice', descent: { radius: 5, turn: 36, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .69, h: 2, color: '#16384a' },          // the sea floor
    { shape: 'disc', at: [.7, -.045, 0], r: .21, h: 1.6, style: 'glass', color: '#bfe8f8', mirror: false },          // the deck of the diving bell
    { shape: 'ring', at: [0, -.044, 0], r0: .13, r1: .2, h: 1.6, style: 'glass', color: '#9fd4e8' },
    { shape: 'slab', at: [.36, -.043, 0], size: [56, 1.2, 4], style: 'glass', color: '#8fc0dc' },
    { shape: 'steps', from: [.7, -.06, .23], to: [.3, -.69, .3], n: 13, r: 4.5, style: 'glass', color: '#7ab0cc' },
    { shape: 'island', at: [-.45, -.35, .3], r: .07, h: 3, color: '#8ab4c4' },
    { shape: 'island', at: [-.2, -.5, -.48], r: .08, h: 3, color: '#8ab4c4' },
  ],
  props: [
    { kit: 'prism', where: 'ceil', n: 230, size: [6, 30], color: '#cfeeff', glow: .2 },          // the fractured underside of the shell
    { kit: 'spike', where: 'shell', n: 150, size: [3, 15], color: '#7ab8d4', glow: .12 },
    { kit: 'column', where: 'floor', n: 24, size: [10, 36], color: '#c89a3a', glow: .12, solid: true },          // chimneys
    { kit: 'mushroom', where: 'floor', n: 90, size: [1, 5], color: '#1ad8c8', glow: .7 },
    { kit: 'rock', where: 'floor', n: 90, size: [.8, 4], color: '#3a5868' },
  ],
  twists: [
    { use: 'curtains', n: 7, color: '#2ad8a8', w: 12, h: 46, rr: .55 },
    { use: 'heartbeat', bpm: 9, depth: .1 },
    { use: 'particles', kind: 'bubbles', n: 420, speed: 2.4, color: '#bfffee' },
  ],
  story: { mouth: 'White ice, ochre veins, and a long groan from underneath.', enter: 'A bell of glassy ice full of air. Beyond the windows: an ocean with its own lights, and something very large passing.' },
  sounds: {
    amb: { prompt: 'Deep alien ocean under ice: underwater drone, distant ice creaking and groaning, soft bubbles from hydrothermal vents, vast and calm, no music', sec: 22, loop: true, lufs: -27 },
    boom: { prompt: 'Enormous sheet of ancient pressure ice fracturing and bursting: sharp cracking like gunshots then a thundering flood of water crashing down', sec: 7 },
    whale: { prompt: 'Haunting deep whale-like call of a gigantic unknown sea creature, long low mournful moan echoing underwater', sec: 6, lufs: -24 },
    quake: { prompt: 'Violent ice quake: deep rumble with sharp cracking and splitting of thick ice', sec: 3.5 },
    jet: { prompt: 'Freezing high pressure water jet bursting from a crack in ice, harsh loud hiss and spray', sec: 2 },
    splash: { prompt: 'Diver plunging into deep water, big soft splash followed by muffled underwater bubbles', sec: 2 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, fy = -.72 * R;
    // the diving bell: air inside, ocean outside, ringed windows between
    const bell = vec(x, R * .68, -R * .05, 0), br = R * .34;
    put(x, new T.SphereGeometry(br, 48, 32), glow(x, '#8fdcff', .06)).position.copy(bell);
    for (let i = 0; i < 16; i++) { const d = onBall(x, 1); if (d.x > .8) d.x = -d.x; const r = 6 + rnd() * 3, o = put(x, new T.TorusGeometry(r, .5, 8, 36), x.mat('#dff8ff', { glow: 1.1, grain: 0 })), pane = put(x, new T.CircleGeometry(r, 30), glow(x, '#3ab0ff', .09)); o.position.copy(d).multiplyScalar(br).add(bell); o.quaternion.setFromUnitVectors(vec(x, 0, 0, 1), d); pane.position.copy(o.position); pane.quaternion.copy(o.quaternion); }
    // jellyfish
    const J = Array.from({ length: 80 }, () => ({ a: rnd() * TAU, d: R * (.2 + rnd() * .65), y: (rnd() - .55) * R * .9, s: 1 + rnd() ** 2 * 3.5, k: rnd() * TAU }));
    const jelly = (tail) => (d, i) => { const q = J[i], a = q.a + x.t * .012 * (i % 2 ? 1 : -1), pulse = 1 + .16 * Math.sin(x.t * 2.2 + q.k); d.position.set(Math.cos(a) * q.d, q.y + Math.sin(x.t * .35 + q.k) * 5, Math.sin(a) * q.d); d.scale.set(q.s * pulse, q.s * (tail ? 1 : 2 - pulse), q.s * pulse); d.rotation.y = q.k; };
    const capAt = jelly(false), tailAt = jelly(true), caps = many(x, new T.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI * .55), glow(x, '#3affe0', .34), J.length, capAt), tails = many(x, new T.CylinderGeometry(.7, .08, 3.4, 9, 1, true).translate(0, -1.7, 0), glow(x, '#c060ff', .14), J.length, tailAt);
    // kelp
    const K = Array.from({ length: 90 }, () => { const a = rnd() * TAU, d = R * (.2 + rnd() * .46); return { x: Math.cos(a) * d, z: Math.sin(a) * d, h: 14 + rnd() * 34, k: rnd() * TAU }; });
    const sway = (d, i) => { const q = K[i]; d.position.set(q.x, fy + 1, q.z); d.rotation.set(Math.sin(x.t * .5 + q.k) * .13, q.k, Math.sin(x.t * .63 + q.k * 2) * .17); d.scale.set(1, q.h, 1); };
    const kelp = many(x, new T.PlaneGeometry(1.5, 1, 1, 8).translate(0, .5, 0), x.mat('#0f8a62', { glow: .25, alpha: .85, side: T.DoubleSide }), K.length, sway);
    // the tallest chimneys round the pearl, pouring gold upward
    const chim = [0, 1, 2, 3, 4].map(i => { const a = i / 5 * TAU + .9, c = { x: Math.cos(a) * R * .19, z: Math.sin(a) * R * .19, h: 40 + (i % 3) * 14 }; put(x, new T.CylinderGeometry(1.1, 3.8, c.h, 9, 4), x.mat('#b88428', { grain: 1, vein: 1.4, veinC: '#ffe070', glow: .08 })).position.set(c.x, fy + c.h / 2, c.z); x.solid({ t: 'cyl', x: c.x, y: fy + c.h / 2, z: c.z, r: 2.8, h: c.h / 2 }); return c; });
    const gold = dots(x, 500, (v, i) => v.set(0, 0, 0), { color: '#ffd45a', size: .9 }), gp = gold.geometry.attributes.position;
    put(x, new T.SphereGeometry(2, 20, 14), x.mat('#fff6e8', { glow: 1, grain: 0 })).position.set(0, fy + 2.4, 0);          // the pearl
    // sunken fissures
    for (let i = 0; i < 26; i++) { const a = rnd() * TAU, d = R * (.2 + rnd() * .46), p = vec(x, Math.cos(a) * d, fy + 1.15, Math.sin(a) * d); for (let k = 0; k < 4; k++) { const q = p.clone().add(vec(x, (rnd() - .5) * 11, 0, (rnd() - .5) * 11)), o = rod(x, '#38f0c8', .18); aim(x, o, p, q); o.material.opacity = .55; p.copy(q); } }
    // the large things out there
    const whales = [0, 1, 2].map(i => { const g = new T.Group(), mat = new T.MeshBasicMaterial({ color: '#010c14', transparent: true, opacity: .86 }); x.content.add(g); put(x, new T.SphereGeometry(1, 24, 14).scale(17 + i * 5, 4.5 + i, 5 + i), mat, g); const tail = put(x, new T.ConeGeometry(3 + i * .7, 18 + i * 4, 10).rotateZ(-Math.PI / 2).translate(-24 - i * 7, 0, 0), mat, g); const fluke = put(x, new T.ConeGeometry(7 + i, 6, 3).scale(1, 1, .12).rotateZ(Math.PI / 2).rotateX(Math.PI / 2).translate(-35 - i * 10, 0, 0), mat, g); for (const s of [-1, 1]) put(x, new T.ConeGeometry(2.4, 15, 4).scale(1, 1, .2).rotateX(s * Math.PI / 2).translate(3, -3, s * (10 + i)), mat, g); for (const s of [-1, 1]) put(x, new T.SphereGeometry(.7, 8, 6), glow(x, '#8ffff0', .9), g).position.set(13 + i * 4, 1, s * (3.5 + i)); return { g, tail, fluke, i }; });
    let call = 0, wet = false;
    // the way down: ice quakes and jets of freezing water
    const jets = x.along([1, 2, 3], 26).map((p, i) => { const s = across(p), k = i % 2 ? 1 : -1, a = vec(x, p.x + s.x * k * p.r, p.y - p.r * .35, p.z + s.z * k * p.r), b = vec(x, p.x - s.x * k * p.r, p.y - p.r * .55, p.z - s.z * k * p.r), o = rod(x, '#dff8ff', .7, x.fixed); aim(x, o, a, b); o.material.opacity = 0; return { p, o, dx: -s.x * k, dz: -s.z * k, off: i * 1.7, on: false }; });
    let quake = 0, quakeEnd = 0, chill = 0, flood = 0, wasShut = x.stagesLeft() > 0;
    const spray = dots(x, 240, (v, i) => v.set(R + 6 + rnd() * 3, x.content.position.y + 6 - rnd() * 12, (rnd() - .5) * 11), { color: '#cfefff', size: .8, opacity: 0 }, x.fixed);
    return {
      update() {
        const t = x.t, dt = x.dt; chill -= dt;
        for (const j of jets) { const on = (t + j.off) % 5 < 1.8; j.o.material.opacity = on ? .5 + .2 * Math.sin(t * 40) : 0; if (!m.inside) { const near = off(m, j.p) < j.p.r; if (on && !j.on && off(m, j.p) < 30) x.sound('jet', null, { v: .45 }); if (on && near) { x.push(j.dx * 5 * dt, 0, j.dz * 5 * dt); if (chill <= 0) { chill = .8; x.hurt(3); } } } j.on = on; }
        if (wasShut && !x.stagesLeft()) { wasShut = false; flood = 3.5; x.sound('splash', null, { v: 1 }); }
        if (flood > 0) { flood -= dt; const p = spray.geometry.attributes.position; for (let i = 0; i < p.count; i++) { let y = p.getY(i) - dt * 14; if (y < x.content.position.y - 6) y += 12; p.setY(i, y); } p.needsUpdate = true; spray.material.opacity = Math.max(0, Math.min(.8, flood / 2)); }
        if (!m.inside) {
          if (wet) x.muffle(wet = false);
          if (t > quake) { quake = t + 13 + rnd() * 10; quakeEnd = t + 2.2; x.sound('quake', null, { v: .8 }); }
          if (t < quakeEnd) x.shake(1.1);
          return;
        }
        const out = Math.hypot(m.x - bell.x, m.y - bell.y, m.z - bell.z) > br;
        if (out !== wet) { wet = out; x.muffle(out); x.sound('splash', null, { v: .7 }); x.toast(out ? 'Into the ocean' : 'Air again', out ? 'You sink slowly; the jetpack swims. The bell keeps your air.' : 'The bell holds the sea back.'); }
        if (wet) { x.gravity(.3); x.slow(.82); }
        caps.instanceMatrix.needsUpdate = tails.instanceMatrix.needsUpdate = kelp.instanceMatrix.needsUpdate = true; for (let i = 0; i < J.length; i++) { caps.set(i, capAt); tails.set(i, tailAt); } for (let i = 0; i < K.length; i++) kelp.set(i, sway);
        for (let i = 0; i < gp.count; i++) { const c = chim[i % 5], s = (i / gp.count * 11 + t * .14) % 1; gp.setXYZ(i, c.x + Math.sin(i * 12.9 + t) * (1 + s * 6), fy + c.h + s * 46, c.z + Math.cos(i * 7.7 + t) * (1 + s * 6)); } gp.needsUpdate = true;
        whales.forEach(w => { const a = t * (.035 + w.i * .008) * (w.i % 2 ? -1 : 1) + w.i * 2.2, r = R * (.62 + w.i * .07); w.g.position.set(Math.cos(a) * r, R * (.22 - w.i * .2) + Math.sin(t * .21 + w.i) * 8, Math.sin(a) * r); w.g.rotation.y = -a + (w.i % 2 ? Math.PI / 2 : -Math.PI / 2); w.fluke.position.y = Math.sin(t * 1.4 + w.i) * 3; w.tail.position.y = Math.sin(t * 1.4 + w.i) * 1.2; });
        if (t > call) { call = t + 11 + rnd() * 10; const w = whales[(rnd() * 3) | 0]; x.sound('whale', w.g.position, { v: wet ? 1 : .55, ref: R, rate: .7 + w.i * .18, vary: 0 }); }
      },
    };
  },
};

const ganymede = {
  key: 'ganymede', name: 'Twin-Pole Magnetic Sanctum', place: 'under Galileo Regio', site: [35, -138], difficulty: 3,
  theme: { rock: '#c4d4e0', rock2: '#2a3444', vein: '#6affc8', fog: '#040a18', dens: .0028, amb: '#18243c', light: '#86ffd0', lightI: 1.6, reach: 100 },
  strata: [
    { name: 'Bright frost bands', to: 50, hard: 1.5, temp: -163, atm: 0, hazard: 'cold', color: '#dfeaf2', story: 'Frost and slate in stripes. Underfoot, the stripes are sliding.' },
    { name: 'Dark slate ice', to: 100, hard: 2, temp: -130, atm: 0, color: '#3c4656' },
    { name: 'Banded ice-rock', to: 145, hard: 3, temp: -90, atm: .2, color: '#a4b8c8', story: 'Static. Loose sparks lean toward the walls, all of them, the same way.' },
    { name: 'Magnetised mantle rind', to: 200, hard: 4.5, temp: -40, atm: .7, color: '#3a4a78' },
  ],
  chamber: { R: 150, gravity: 1.4, floor: -.72, heart: { r: 20, style: 'iron', color: '#48ffb0', spin: .3, bands: 3 } },
  seal: {
    name: 'Polarity gate', open: 'iris', color: '#48586c', engraving: 'NORTH PULLS · SOUTH PULLS BACK',
    stages: [
      { type: 'nodes', label: 'outer polarity anchor', goal: 'Destroy the anchors on the OUTER ring', n: 3, hp: 280, r: .92, color: '#3ae8ff' },
      { type: 'nodes', label: 'inner polarity anchor', goal: 'Destroy the anchors on the INNER ring', n: 3, hp: 280, r: .52, color: '#e8eef8' },
    ],
  },
  vault: { count: 4, kinds: ['rail', 'beam', 'vortex', 'nova'], plinth: 'glass', on: [3, 4] },
  reverb: 'crystalline', footstep: 'ice', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .69, h: 2, style: 'glass', color: '#8aa8c8', tag: 'crystal' },          // the hollow sea, frozen at the rim
    { shape: 'ring', at: [0, -.044, 0], r0: .19, r1: .3, h: 1.6, style: 'iron', color: '#56688a' },          // the equator walk, through the aurora
    { shape: 'slab', at: [.59, -.043, 0], size: [92, 1.2, 4], color: '#56688a' },
    { shape: 'disc', at: [0, -.01, .355], r: .055, h: 2, style: 'glass', color: '#4a8cff', mirror: false },          // 3: the north altar
    { shape: 'disc', at: [0, -.01, -.355], r: .055, h: 2, style: 'glass', color: '#a060ff', mirror: false },          // 4: the south altar
    { shape: 'steps', from: [.24, -.07, .2], to: [.42, -.69, .24], n: 14, r: 4.5, color: '#3c4c68' },
  ],
  props: [
    { kit: 'prism', where: 'floor', n: 60, size: [6, 22], color: '#cfe8ff', glow: .15, solid: true },
    { kit: 'plate', where: 'shell', n: 230, size: [6, 18], color: '#2a3444' },
    { kit: 'prism', where: 'shell', n: 150, size: [4, 17], color: '#dff0ff', glow: .3 },
    { kit: 'torus', where: 'ring', n: 5, size: [66, 96], color: '#9ab8d8', glow: .2 },          // the armillary of the observatory
  ],
  twists: [
    { use: 'split', axis: 'z', hot: '#2a7cff', cold: '#9a2aff', heat: 0, coldSlow: 1, hotName: 'North hemisphere', hotText: 'Metal, and your shots, drift north.', coldName: 'South hemisphere', coldText: 'It pulls the other way here.' },
    { use: 'particles', kind: 'snow', n: 300, speed: .4, color: '#cfe8ff' },
    { use: 'heartbeat', bpm: 12, depth: .14 },
  ],
  story: { mouth: 'Striped ice round a hole that tugs, gently, at your gun.', enter: 'A hollow sea under an aurora. A ball of liquid iron floats in it, and two altars wait at its poles.' },
  sounds: {
    amb: { prompt: 'Serene vast ice cavern with a floating magnetic core: deep electromagnetic resonance, soft aurora shimmer, faint synth-like harmonic overtones, calm and huge, no percussion', sec: 22, loop: true, lufs: -27 },
    boom: { prompt: 'Two giant spinning magnetic rings losing power: descending electric whine, heavy metal clunks locking, then a great ice gate grinding open with deep boom', sec: 6.5 },
    chime: { prompt: 'Deep resonant harmonic synthesizer chime swelling up like a choir bell, warm and shimmering, long tail', sec: 4, lufs: -23 },
    grind: { prompt: 'Layers of ice and rock shifting underfoot, short low grinding scrape and creak', sec: 2.2 },
    ringspin: { prompt: 'Huge metal ring spinning fast with magnetic whoosh pulses and electric hum', sec: 3 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng, yc = x.content.position.y, fy = -.72 * R;
    // the gate's two rings, turning until their anchors are gone
    const rings = [[5.4, '#3ae8ff', 1.3], [3.2, '#dfe8f4', -1.8]].map(([r, col, speed]) => { const g = new T.Group(); g.position.set(R + 7.3, yc, 0); g.rotation.y = Math.PI / 2; x.fixed.add(g); put(x, new T.TorusGeometry(r, .3, 8, 60), x.mat(col, { glow: .8, grain: .2 }), g); for (let i = 0; i < 6; i++) put(x, new T.BoxGeometry(.7, 1.1, .6).translate(0, r, 0).rotateZ(i * TAU / 6), x.mat('#687488', { grain: .6 }), g); return { g, speed, w: speed }; });
    let hum = 0;
    // aurora ribbons round the core
    const ribbons = ['#3aff90', '#b45aff', '#3a9cff'].map((col, k) => { const g = new T.BufferGeometry(), n = 120, P = new Float32Array(n * 6), I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setIndex(I); return { o: put(x, g, glow(x, col, .22)), k, n }; });
    const course = (k, a) => ({ r: R * (.245 + .035 * Math.sin(2 * a + k * 2.1 + x.t * .11)), y: -3 + 4 * Math.sin(3 * a + k * 1.7 + x.t * .27) + (k - 1) * 2 });
    let chimed = 0;
    // loose metal, each piece drifting to its own pole
    const D = Array.from({ length: 170 }, () => ({ x: (rnd() - .5) * R * 1.2, y: (rnd() - .55) * R, z: (rnd() - .5) * R * 1.4, s: .25 + rnd() ** 3 * 1.6, k: rnd() * TAU, v: 2 + rnd() * 5 }));
    const scrap = (d, i) => { const q = D[i]; d.position.set(q.x, q.y + Math.sin(x.t * .5 + q.k) * 2, q.z); d.rotation.set(q.k + x.t * .4, q.k, x.t * .3); d.scale.set(q.s * 1.6, q.s * .5, q.s); };
    const metal = many(x, new T.DodecahedronGeometry(1, 0), x.mat('#8a94a8', { grain: .9, vein: .5, veinC: '#8fd0ff' }), D.length, scrap);
    // two great obelisks, leaning to the poles, and the sight lines they keep
    for (const s of [1, -1]) { const o = put(x, new T.ConeGeometry(5, 58, 4).translate(0, 29, 0), x.mat('#cfe4f8', { grain: .4, vein: 1.2, veinC: s > 0 ? '#3a9cff' : '#b45aff', glow: .08 })); o.position.set(-R * .34, fy, s * R * .34); o.rotation.x = s * .32; x.solid({ t: 'cyl', x: -R * .34, y: fy + 8, z: s * R * .34, r: 3.4, h: 8 }); const tip = vec(x, -R * .34, fy + 55, s * R * .34 + s * 18), l = rod(x, s > 0 ? '#3a9cff' : '#b45aff', .18); aim(x, l, tip, vec(x, 0, 0, s * R * .97)); l.material.opacity = .45; put(x, new T.RingGeometry(7, 9, 40), glow(x, s > 0 ? '#3a9cff' : '#b45aff', .6)).position.set(0, 0, s * R * .965); }
    // the way down: the strata shift, and static throws sparks at the walls
    const way = x.along([1, 2, 3], 12), sparks = dots(x, way.length * 14, (v, i, c) => { c.set(rnd() < .5 ? '#8fe8ff' : '#c8a0ff'); v.set(0, 1e4, 0); }, { size: .35, opacity: .9 }, x.fixed), sp = sparks.geometry.attributes.position;
    let shift = 0, shiftEnd = 0, side = 1;
    return {
      update() {
        const t = x.t, dt = x.dt, left = x.stagesLeft();
        rings.forEach((r, i) => { r.w += ((left > 1 - i ? r.speed : 0) - r.w) * Math.min(1, dt * 1.5); r.g.rotation.z += r.w * dt * 2; });
        if (!m.inside) {
          x.windNow.set(0, 0, 0);
          if (left && t > hum && Math.hypot(m.local.x - R - 7, m.local.y - yc) < 45) { hum = t + 2.6; x.sound('ringspin', null, { v: .3 + .15 * left }); }
          for (let i = 0; i < sp.count; i++) { const p = way[(i / 14) | 0], a = i * 2.4, s = (t * (.7 + (i % 5) * .1) + i * .173) % 1, q = across(p), r = p.r * (.15 + .85 * s * s), c = Math.cos(a); sp.setXYZ(i, p.x + q.x * c * r, p.y + Math.sin(a) * r, p.z + q.z * c * r); } sp.needsUpdate = true;
          if (t > shift) { shift = t + 8 + rnd() * 7; shiftEnd = t + 1.2; side = rnd() < .5 ? -1 : 1; x.sound('grind', null, { v: .6 }); }
          if (t < shiftEnd && m.onFloor) { let near = null, d = 12; for (const p of way) { const q = off(m, p); if (q < d) d = q, near = p; } if (near) { const q = across(near); x.push(q.x * side * 2.6 * dt, 0, q.z * side * 2.6 * dt); x.shake(.5); } }
          return;
        }
        const pole = Math.abs(m.z) < 4 ? 0 : Math.sign(m.z); x.windNow.set(0, 0, pole * 8); if (pole) x.push(0, 0, pole * 1.1 * dt);
        for (let i = 0; i < D.length; i++) { const q = D[i], s = q.z >= 0 ? 1 : -1; q.z += s * q.v * dt; if (Math.abs(q.z) > R * .74) q.z = s * 2; metal.set(i, scrap); } metal.instanceMatrix.needsUpdate = true;
        const am = Math.atan2(m.z, m.x), rm = Math.hypot(m.x, m.z);
        for (const b of ribbons) {
          const p = b.o.geometry.attributes.position; for (let i = 0; i < b.n; i++) { const a = i / (b.n - 1) * TAU, c = course(b.k, a), h = 2.5 + 2 * Math.sin(a * 5 + t * 1.3 + b.k); p.setXYZ(i * 2, Math.cos(a) * c.r, c.y - h, Math.sin(a) * c.r); p.setXYZ(i * 2 + 1, Math.cos(a) * c.r, c.y + h * 1.6, Math.sin(a) * c.r); } p.needsUpdate = true; b.o.material.opacity = .17 + .08 * Math.sin(t * .8 + b.k * 2);
          const c = course(b.k, am); if (t > chimed && Math.abs(rm - c.r) < 2.2 && Math.abs(m.y + 1 - c.y) < 6 && m.speed > .5) { chimed = t + 2.4; x.sound('chime', null, { v: .8, rate: [.84, 1, 1.26][b.k], vary: 0 }); x.flare(.45); }
        }
      },
    };
  },
};

const callisto = {
  key: 'callisto', name: 'Star-Scarred Obsidian Vault', place: 'under the Valhalla basin', site: [15, -56], difficulty: 2,
  theme: { rock: '#17151c', rock2: '#050507', vein: '#ffb030', fog: '#000000', dens: .0018, amb: '#07070c', light: '#ffae40', lightI: .55, reach: 55 },
  strata: [
    { name: 'Cratered dark ice', to: 45, hard: 1, temp: -139, atm: 0, hazard: 'cold', color: '#5a5860', story: 'No wind, no quakes. Nothing here has moved in four billion years.' },
    { name: 'Powdery carbon dust', to: 90, hard: 1.5, temp: -130, atm: 0, color: '#242228' },
    { name: 'Diamond-dust pockets', to: 135, hard: 2.5, temp: -120, atm: 0, color: '#3a3848', story: 'Pockets that glitter when the light finds them.' },
    { name: 'Frozen mud-rock', to: 180, hard: 3.5, temp: -105, atm: 0, color: '#3c2e24' },
  ],
  chamber: { R: 130, gravity: 1.2, floor: -.72, heart: { r: 16, style: 'iron', color: '#ffb020', spin: .025 } },
  seal: {
    name: 'Slate monolith', open: 'inward', color: '#33363e', engraving: 'BE QUIET · IT REMEMBERS',
    stages: [
      { type: 'wall', label: 'frozen mud-rock collar', hp: 900, bullets: .4, color: '#46342a' },
      { type: 'seam', label: 'amber fracture line', goal: 'Explosives into the amber fractures', hp: 500, bullets: .2 },
    ],
  },
  vault: { count: 4, kinds: ['rail', 'hitscan', 'blade', 'melee'], plinth: 'glass', ring: { r: .075, y: -.71 } },
  reverb: 'cathedral', footstep: 'snow', descent: { radius: 5, slope: 22 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .69, h: 2, color: '#0c0c12' },
    { shape: 'ring', at: [0, -.051, 0], r0: .2, r1: .26, h: 1.6, color: '#1c1a24' },
    { shape: 'slab', at: [.56, -.05, 0], size: [84, 1.2, 4], color: '#1c1a24' },
    { shape: 'steps', from: [.27, -.08, .14], to: [.34, -.69, .3], n: 11, r: 4, color: '#22202a' },
    { shape: 'disc', at: [-.46, -.4, -.2], r: .06, h: 2.5, color: '#14121a' },
    { shape: 'disc', at: [-.15, -.52, .5], r: .07, h: 2.5, color: '#14121a' },
  ],
  props: [
    { kit: 'plate', where: 'shell', n: 260, size: [6, 20], color: '#0a0a10' },          // obsidian panes
    { kit: 'prism', where: 'shell', n: 90, size: [2, 8], color: '#c8d4f0', glow: .1 },
    { kit: 'rock', where: 'floor', n: 100, size: [.6, 4], color: '#1a1820' },
    { kit: 'spike', where: 'floor', n: 40, size: [2, 9], color: '#101018', solid: true },
  ],
  twists: [
    { use: 'stillDust', rings: 2, n: 200, color: '#8088a0' },
    { use: 'particles', kind: 'dust', n: 140, speed: .04, color: '#a0a8c0' },
  ],
  story: { mouth: 'An old crater, a small black hole in it, and no sound at all.', enter: 'Darkness, round and complete. Then your light touches it, and there are stars.' },
  sounds: {
    amb: { prompt: 'Utterly still huge stone chamber in space, near silence, very faint deep air tone, rare distant high crystal tick, eerie calm, no music', sec: 20, loop: true, lufs: -34 },
    boom: { prompt: 'Heavy round slate monolith door breaking free: stone collar shattering, massive slab grinding inward, one enormous deep boom with endless cathedral echo', sec: 8 },
    echo: { prompt: 'A single distant sharp gunshot echoing through an immense stone cathedral with long decaying reflections', sec: 4, lufs: -28 },
    step: { prompt: 'One faint distant footstep echoing in a huge silent stone cathedral', sec: 2.5, lufs: -30 },
    call: { prompt: 'Distant monster moan echoing again and again through a vast black stone dome', sec: 4.5, lufs: -28 },
    glitter: { prompt: 'Thousands of tiny crystals suddenly catching light: magical cascading glassy shimmer rising, delicate and bright', sec: 3.5 },
  },
  custom: x => {
    const T = x.THREE, R = x.R, m = x.me, rnd = x.rng;
    // a private Milky Way on the dome: faint silver always, silver and rainbow fire when a light is on it
    const field = (n, r, band) => (v) => { onBall(x, r - rnd() * 4, v); if (band && rnd() < .55) { v.y = v.y * .14 + v.x * .45; v.setLength(r - rnd() * 4); } };
    const silver = dots(x, 3600, field(3600, R * .955, true), { color: '#c8d4f0', size: .55, opacity: .16 });
    const fire = [0, 1, 2].map(k => dots(x, 1100, (v, i, c) => { field(1100, R * .945, k === 0)(v); c.setHSL(rnd(), rnd() < .5 ? .1 : .95, .7); }, { size: 1.5 + k * .4, opacity: 0 }));
    let k = 0, was = 0;
    // the cradle of crystal under the amber sphere
    const fy = -.72 * R; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, o = put(x, new T.OctahedronGeometry(1, 0).scale(.8, 4.5, .8), x.mat('#dfe8ff', { glow: .35, grain: .1, alpha: .75 })); o.position.set(Math.cos(a) * R * .11, fy + 3.5, Math.sin(a) * R * .11); o.rotation.set(Math.sin(a) * .5, 0, -Math.cos(a) * .5); }
    for (const r of [R * .105, R * .045]) put(x, new T.TorusGeometry(r, .25, 6, 60).rotateX(Math.PI / 2), x.mat('#ffd890', { glow: .7 })).position.y = fy + 1.25;
    // golden lightning under the skin of the sphere
    const veins = [0, 1, 2, 3].map(() => bolt(x, '#ffcf50', .14, 8)); let tv = 0;
    // diamond dust on the way down
    const pockets = x.along([2, 3], 20).map(p => dots(x, 130, (v) => { onBall(x, p.r * (.8 + rnd() * .2), v); v.x += p.x; v.y += p.y; v.z += p.z; }, { color: '#e8f0ff', size: .22, opacity: .2 }, x.fixed));
    // everything you do comes back
    const echoes = []; let shot = 0, call = 0;
    const later = (dt, name, v, rate) => { if (echoes.length < 12) echoes.push({ at: x.t + dt, name, v, rate, p: onBall(x, R * .9) }); };
    return {
      step() { later(.42, 'step', .55, 1); later(1.05, 'step', .25, .88); },          // the boot itself sounds as usual
      update() {
        const t = x.t, dt = x.dt, torch = x.U.uTorchP.value.some(v => v.w > 0), want = torch || x.firing ? 1 : 0;
        k += (want - k) * Math.min(1, dt * (want ? 5 : 1.6));
        if (k > .25 && was <= .25) { x.flare(1.4); x.sound('glitter', null, { v: .8 }); } was = k;
        silver.material.opacity = .13 + .75 * k; fire.forEach((o, i) => { o.material.opacity = k * Math.max(0, .5 + .5 * Math.sin(t * (2.3 + i) + i * 2.1)); o.rotation.y = Math.sin(t * .05 + i) * .02; });
        for (const p of pockets) p.material.opacity = .08 + k * (.55 + .35 * Math.sin(t * 6 + p.geometry.attributes.position.getX(0)));
        veins.forEach(v => v.step(dt)); if (t > tv) { tv = t + .7 + rnd() * 1.6; const a = onBall(x, 16.5), b = onBall(x, 16.5).lerp(a, .5).setLength(16.5); veins[(rnd() * 4) | 0].strike(a, b, 3.5); }
        if (x.firing && t > shot) { shot = t + .55; later(.5, 'echo', .5, .95); later(1.25, 'echo', .24, .82); }
        if (t > call && x.battle()) { call = t + 3.5 + rnd() * 3; later(.2, 'call', .6, .8 + rnd() * .3); }
        for (let i = echoes.length - 1; i >= 0; i--) { const e = echoes[i]; if (t < e.at && e.at - t < 5) continue; echoes.splice(i, 1); x.sound(e.name, m.inside ? e.p : null, { v: e.v, ref: R, rate: e.rate }); }
      },
    };
  },
};

export default [jupiter, io, europa, ganymede, callisto];
