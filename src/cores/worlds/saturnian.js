// saturnian.js v1.0 - cores of Saturn and its moons. The format is in ../README.md. No imports, so the tests and the sound tool can read it; what a world does of its own is in its custom(ctx).
const TAU = Math.PI * 2, rnd = (c, a, b) => a + (b - a) * c.rng(), dist3 = (a, x, y, z) => Math.hypot(a.x - x, a.y - y, a.z - z);
// light that only adds, a mesh put into the chamber (or into `to`), a handful of points, and lines that shine
const glow = (c, color, opacity = .6, side) => new c.THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: c.THREE.AdditiveBlending, depthWrite: false, side: side ?? c.THREE.DoubleSide });
const put = (c, geo, mat, x = 0, y = 0, z = 0, to) => { const o = new c.THREE.Mesh(geo, mat); o.position.set(x, y, z); o.frustumCulled = false; (to || c.content).add(o); return o; };
const cloud = (c, n, color, size, opacity, fill, to) => { const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) fill(i, P); const g = new c.THREE.BufferGeometry(); g.setAttribute('position', new c.THREE.BufferAttribute(P, 3)); const o = new c.THREE.Points(g, new c.THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: c.THREE.AdditiveBlending })); o.frustumCulled = false; (to || c.content).add(o); return o; };
const sheet = (c, P, I, mat, to) => { const g = new c.THREE.BufferGeometry(); g.setAttribute('position', new c.THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return put(c, g, mat, 0, 0, 0, to); };
// turned so that its own face points down the way at p
const along = (c, o, p) => o.quaternion.setFromUnitVectors(new c.THREE.Vector3(0, 0, 1), new c.THREE.Vector3(p.tx, p.ty, p.tz));
// a bridge in from the neck to x = `to` metres, its top level with the floor of the neck
const bridge = (R, to, color, w = 4, style, z = 0) => ({ shape: 'slab', at: [(R - 14 + to) / 2 / R, -6.8 / R, z / R], size: [R - 14 - to, 1.6, w], color, style });
// a shining crack across the outer face of the door, gone when the door is
const crack = (c, color, w = .45, h = 11.5) => { const g = new c.THREE.PlaneGeometry(w, h, 1, 14), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (Math.floor(i / 2) % 2 ? .35 : -.35)); g.rotateY(Math.PI / 2); return put(c, g, glow(c, color, .95), c.R + 7.1, 0, 0, c.fixed); };
// ---------------------------------------------------------------- SATURN
const TRACKS = [{ r: .3, y: -.12, rise: .09, speed: .12, n: 14, d: 7.4 }, { r: .5, y: -.33, rise: .12, speed: -.075, n: 22, d: 7.8 }];          // tilted rings to ride. d: radius of each stepping piece, m
const saturn = {
  key: 'saturn', name: 'The Golden Ring-Heart Palace', place: 'the eye of the north polar hexagon', site: [76, 0], difficulty: 4,
  theme: { rock: '#c8a460', rock2: '#64481e', vein: '#ffe0a0', fog: '#241a08', dens: .0028, amb: '#4a3c24', light: '#ffd8b0', lightI: 1.9, reach: 125 },
  strata: [
    { name: 'Pale ammonia haze', to: 55, hard: 1, temp: -140, atm: 1.4, hazard: 'cold', color: '#d8c07c', story: 'Gold fog, going sideways, very fast.' },
    { name: 'Crosswind bands', to: 110, hard: 2, temp: -105, atm: 12, color: '#b89450' },
    { name: 'Hexagonal storm cells', to: 170, hard: 3, temp: -20, atm: 110, hazard: 'pressure', color: '#8a7848', story: 'Every turning has six sides. So does the one after it.' },
    { name: 'Metallic hydrogen skin', to: 230, hard: 5, temp: 900, atm: 2400, hazard: 'pressure', color: '#8a8890', story: 'Hydrogen, pressed until it shines like a coin.' },
  ],
  chamber: { R: 150, gravity: 2.2, floor: -.72, heart: { r: 16, style: 'molten', color: '#ff8c70', spin: .2, bands: 3 } },
  seal: {
    name: 'Golden hexagon gate', open: 'collapse', color: '#c89a38', engraving: 'SIX CORNERS · ONE DOOR',
    stages: [{ type: 'nodes', label: 'corner pylon', goal: 'Blast all six hexagonal corner pylons', n: 6, hp: 330, r: .8, color: '#ffb030' }],
  },
  vault: { count: 7, kinds: ['beam', 'plasma', 'bfg', 'nova', 'homing', 'vortex'], plinth: 'glass', ring: { r: .165, y: -.14 } },
  reverb: 'cathedral', footstep: 'sand', descent: { radius: 5.5, slope: 23 },
  platforms: [
    { shape: 'ring', at: [0, -.15, 0], r0: .135, r1: .2, h: 2, color: '#e0b850' },          // the walk round the golden spire
    bridge(150, 30, '#a8843c', 4.5),
    { shape: 'steps', from: [.19, -.13, .06], to: [.25, -.06, .03], n: 4, r: 3, color: '#a8843c' },
    ...TRACKS.flatMap(t => Array.from({ length: t.n }, (_, i) => { const a = i / t.n * TAU + .11; return { shape: 'disc', at: [Math.cos(a) * t.r, t.y, Math.sin(a) * t.r], r: t.d / 150, h: 1.4, tag: 'ring', style: 'glass', color: '#f0e0b8', move: { type: 'orbit', speed: t.speed, radius: t.r, rise: t.rise } }; })),
    { shape: 'steps', from: [0, -.69, -.18], to: [-.04, -.47, -.45], n: 9, r: 4.5, color: '#8a6a30' },
    { shape: 'disc', at: [0, -.72, 0], r: .6, h: 3, color: '#6a5024' },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 230, size: [2, 9], color: '#fff2d0', glow: .85 },          // white diamonds
    { kit: 'plate', where: 'shell', n: 160, size: [6, 18], color: '#c09440', glow: .1 },
    { kit: 'column', where: 'floor', n: 22, size: [14, 40], color: '#d8b058', glow: .15, solid: true },
    { kit: 'torus', where: 'ring', n: 6, size: [40, 62], color: '#ffd890', glow: .4 },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 600, speed: 1.1, dir: [1, 0, .4], color: '#ffe0a0' },
    { use: 'heartbeat', bpm: 10, depth: .06 },
  ],
  story: { mouth: 'A six-sided storm, and a way down through the middle of it.', enter: 'A palace of amber, rings turning round a rose-gold heart. The rings can be ridden.' },
  sounds: {
    amb: { prompt: 'Golden royal palace hall inside a gas giant: warm harmonic pipe-organ like drones, slow swelling chords without melody, airy shimmer, vast reverb', sec: 20, loop: true, lufs: -26 },
    boom: { prompt: 'Giant golden hexagon gate shattering: six heavy metal locks snapping one after another, then a huge ringing gong-like blast and falling shards', sec: 6 },
    gale: { prompt: 'Violent alien crosswind gust roaring sideways through a narrow tunnel, fast deep whoosh with whistling edge', sec: 3 },
    tinkle: { prompt: 'Delicate crystalline ring tinkles: tiny ice and diamond particles chiming together, sparkling, light reverb', sec: 2, lufs: -26 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me;
    // the racetracks of light the pieces ride on, above the middle and below it
    for (const k of TRACKS) for (const half of [1, -1]) { const P = [], I = [], w = k.d + 1.5; for (let i = 0; i <= 96; i++) { const a = i / 96 * TAU; for (const d of [-w, w]) { const r = k.r * R + d, z = Math.sin(a) * r; P.push(Math.cos(a) * r, half * k.y * R + k.rise * R * z / r - 1.2, z); } if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } sheet(c, P, I, glow(c, '#ffd070', .09)); }
    // ice, champagne dust and diamonds in their own rings close round the heart
    const jewels = [['#c8e8ff', 22, 600, .7], ['#ffd890', 27, 900, .5], ['#ffffff', 33, 260, 1.3]].map(([color, r, n, size], i) => { const o = cloud(c, n, color, size, .85, (k, P) => { const a = k / n * TAU, d = r + (c.rng() - .5) * 3.5; P.set([Math.cos(a) * d, (c.rng() - .5) * 1.2, Math.sin(a) * d], k * 3); }); o.rotation.set((i - 1) * .35, 0, (i % 2 ? .3 : -.2)); return o; });
    // the swirling hexagon of aurora overhead
    const aurora = [[.42, '#7a8cff'], [.33, '#b070ff'], [.23, '#60c0ff']].map(([r, color], i) => { const o = put(c, new T.TorusGeometry(R * r, 2.4 - i * .5, 6, 6), glow(c, color, .35), 0, R * (.82 + i * .03), 0); o.rotation.order = 'YXZ'; o.rotation.x = Math.PI / 2; return o; });
    // the golden spire that rises through the gap in the inner ring
    const h = -18 - c.floor; put(c, new T.CylinderGeometry(.5, 6, h, 6), c.mat('#f0c050', { glow: .4, grain: .5, vein: .6, veinC: '#fff0c0' }), 0, c.floor + h / 2, 0);
    for (let i = 1; i <= 4; i++) put(c, new T.TorusGeometry(6 - i * 1.1, .35, 6, 6).rotateX(Math.PI / 2), glow(c, '#ffe8a0', .7), 0, c.floor + h * i / 5, 0);
    // the way down: storm cells with six sides, and the hexagon round the door
    const cells = c.along([0, 1, 2, 3], 7).map((p, i) => { const o = put(c, new T.TorusGeometry(p.r * .94, .22, 4, 6), glow(c, i % 3 ? '#ffd070' : '#90a0ff', .5), p.x, p.y, p.z, c.fixed); along(c, o, p); return { o, p, s: (i % 2 ? -1 : 1) * (.2 + (i % 5) * .07) }; });
    const frame = put(c, new T.TorusGeometry(7.2, .7, 4, 6), c.mat('#f0b840', { glow: .7 }), R + 7, 0, 0, c.fixed); frame.rotation.y = Math.PI / 2;
    let next = 4, blow = 0, side = 1, chime = 3, on = false;
    return {
      update() {
        const t = c.t;
        jewels.forEach((o, i) => o.rotateY(c.dt * (.25 - i * .06) * (i % 2 ? -1 : 1))); aurora.forEach((o, i) => { o.rotation.y = t * (.08 + i * .05) * (i % 2 ? -1 : 1); o.material.opacity = .28 + .14 * Math.sin(t * .8 + i * 2); });
        for (const q of cells) q.o.rotateZ(q.s * c.dt);
        const riding = m.inside && m.tag === 'ring'; if (riding && !on && t > chime) { chime = t + 4; c.sound('tinkle', null, { v: .8 }); } on = riding; if (m.inside && t > chime + 7) { chime = t; c.sound('tinkle', null, { v: .45 }); }
        if (!m.inside) {          // crosswinds: hard from one side, then from the other
          if (t > next) { next = t + rnd(c, 5, 8); blow = t + 2; side = -side; c.sound('gale', null, { v: .9 }); }
          if (t < blow) { const l = m.local; let best = null, d = 30; for (const q of cells) { const e = dist3(q.p, l.x, l.y, l.z); if (e < d) d = e, best = q.p; } if (best) { const k = Math.sin((blow - t) / 2 * Math.PI) * 4.5 * side * c.dt; c.push(-best.tz * k, 0, best.tx * k); c.shake(.35); } }
        }
      },
    };
  },
};
// ---------------------------------------------------------------- MIMAS
const mimas = {
  key: 'mimas', name: 'The Death-Star Reactor Well', place: 'the rim of the Herschel crater', site: [-1.4, -93], difficulty: 2,
  theme: { rock: '#68727a', rock2: '#1e242a', vein: '#40ff80', fog: '#030a06', dens: .0046, amb: '#14281c', light: '#60ff90', lightI: 1.8, reach: 80 },
  strata: [
    { name: 'Fractured crater ice', to: 45, hard: 1, temp: -209, atm: 0, color: '#9aa6b0' },
    { name: 'Hollow resonant shafts', to: 90, hard: 2, temp: -200, atm: 0, color: '#6a7680', story: 'Knock on the wall and it knocks back, much later.' },
    { name: 'Ribbed ice-metal', to: 140, hard: 3.5, temp: -180, atm: .1, color: '#46525a', story: 'The ribs are evenly spaced. Ice does not do that.' },
    { name: 'Reactor casing', to: 190, hard: 5, temp: -60, atm: .4, color: '#2a3430', story: 'Green light leaks between the plates. Something below is still on.' },
  ],
  chamber: { R: 110, gravity: .9, floor: -.74, heart: { r: 10, style: 'molten', color: '#38ff70', spin: .7 } },
  seal: {
    name: 'Ribbed steel-ice iris', open: 'iris', color: '#38444e',
    stages: [{ type: 'nodes', label: 'cooling vent', goal: 'Shoot out the four cooling vents', n: 4, hp: 260, r: .9, color: '#60ffc0' }],
  },
  vault: { count: 5, kinds: ['rail', 'beam', 'hitscan', 'bfg'], plinth: 'anvil', ring: { r: .09, y: -.19 } },
  reverb: 'metallic', footstep: 'metal', descent: { radius: 4.5, slope: 25 },
  platforms: [
    { shape: 'disc', at: [0, -.21, 0], r: .13, h: 2, style: 'iron', color: '#3a464e' },          // the control core, under the orb
    bridge(110, 22, '#3a464e', 3.5, 'iron'),
    { shape: 'ring', at: [0, -6.8 / 110, 0], r0: .16, r1: .22, h: 1.6, style: 'iron', color: '#4a5660' },          // concentric ribbed walkways
    { shape: 'ring', at: [0, -.25, 0], r0: .4, r1: .48, h: 1.6, style: 'iron', color: '#4a5660' },
    { shape: 'ring', at: [0, -.42, 0], r0: .22, r1: .29, h: 1.6, style: 'iron', color: '#4a5660' },
    { shape: 'ring', at: [0, -.57, 0], r0: .48, r1: .57, h: 1.6, style: 'iron', color: '#4a5660' },
    { shape: 'slab', at: [0, -.25, 0], size: [2, .8, 90], color: '#2c363e' },          // catwalks without rails
    { shape: 'slab', at: [-.3, -.42, 0], size: [62, .8, 2], color: '#2c363e' },
    { shape: 'steps', from: [.14, -.08, .14], to: [.3, -.22, .3], n: 5, r: 3, color: '#3a464e' },
    { shape: 'steps', from: [-.32, -.26, -.3], to: [-.18, -.4, -.18], n: 5, r: 3, color: '#3a464e' },
    { shape: 'steps', from: [.19, -.44, -.18], to: [.37, -.55, -.34], n: 5, r: 3, color: '#3a464e' },
    { shape: 'steps', from: [-.36, -.59, .34], to: [-.18, -.72, .16], n: 6, r: 3, color: '#3a464e' },
    { shape: 'disc', at: [0, -.74, 0], r: .3, h: 3, style: 'iron', color: '#202a28' },
  ],
  props: [
    { kit: 'plate', where: 'shell', n: 340, size: [6, 14], color: '#56606a' },
    { kit: 'pipe', where: 'shell', n: 110, size: [8, 26], color: '#2e3a40' },
    { kit: 'bulb', where: 'shell', n: 120, size: [.4, 1.1], color: '#40ff80', glow: 1.4 },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 260, speed: .8, dir: [0, 1, 0], color: '#80ffb0' },
    { use: 'heartbeat', bpm: 30, depth: .1 },
  ],
  story: { mouth: 'The crater rim has a hole in it, and the hole hums.', enter: 'A reactor the size of a mountain, and a green orb turning in the middle. Somebody left it running.' },
  sounds: {
    amb: { prompt: 'Inside a gigantic sci-fi reactor sphere: steady electrical power hum, slow pulsing energy conduits, distant metal creaks, cavernous metallic reverb, no music', sec: 20, loop: true, lufs: -27 },
    boom: { prompt: 'Huge circular steel and ice iris door spinning open with hydraulic venting, heavy blades sliding apart, deep booming metallic clunk', sec: 5 },
    capacitor: { prompt: 'Giant capacitor bank discharging: rising electric whine, huge boom, then dramatic booming echoes rolling away in a vast metal dome', sec: 6, lufs: -22 },
    thrum: { prompt: 'Single faint metallic thrum resonating through hollow ice shafts, low and eerie with long ringing tail', sec: 3, lufs: -28 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me;
    // glowing conduits up the walls and round them
    const lit = glow(c, '#30ff80', .7); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .35; put(c, new T.CylinderGeometry(.8, .8, R * 1.3, 8), lit, Math.cos(a) * R * .74, 0, Math.sin(a) * R * .74); }
    for (const y of [-.66, -.34, .34, .66]) put(c, new T.TorusGeometry(Math.sqrt(1 - y * y) * R * .97, .7, 8, 120).rotateX(Math.PI / 2), lit, 0, y * R, 0);
    // the sweeping ring the orb sends out
    const laser = put(c, new T.TorusGeometry(1, .012, 8, 140).rotateX(Math.PI / 2), glow(c, '#90ffb0', .9)), shell = put(c, new T.IcosahedronGeometry(1, 3), new T.MeshBasicMaterial({ color: '#40ff80', wireframe: true, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false })); laser.visible = shell.visible = false;
    const slit = crack(c, '#30ff90', .6, 10);
    const rings = c.along([1, 2, 3], 9).map(p => { const o = put(c, new T.TorusGeometry(p.r * .95, .12, 6, 32), glow(c, '#30ff80', .15), p.x, p.y, p.z, c.fixed); along(c, o, p); return o; });
    let fired = -99, thrum = 2;
    return {
      shot(s) { if (s.tag !== 'heart' || c.t < fired + 9) return; fired = c.t; c.sound('capacitor', null, { v: 1 }); c.flare(1.2); if (m.onFloor) c.launch(6); },
      update() {
        const t = c.t, k = (t - fired) / 3, live = k >= 0 && k < 1;
        laser.visible = shell.visible = live; if (live) { const r = 10 + k * (R - 12); laser.scale.set(r, r, r); shell.scale.setScalar(r); laser.material.opacity = .95 * (1 - k); shell.material.opacity = .35 * (1 - k); }
        if (t - fired < 8 && m.inside) { c.gravity(.3); c.light(1 + .25 * Math.sin(t * 9) * (1 - (t - fired) / 8)); }          // the surge: everything weighs less for a while
        lit.opacity = .5 + .25 * Math.sin(t * 3.1); slit.visible = !!c.stagesLeft(); slit.material.opacity = .6 + .4 * Math.sin(t * 4);
        rings.forEach((o, i) => o.material.opacity = .08 + .5 * Math.max(0, Math.sin(t * 2 - i * .5)) ** 8);
        if (!m.inside && t > thrum) { thrum = t + rnd(c, 6, 10); c.sound('thrum', null, { v: .7 }); }
      },
    };
  },
};
// ---------------------------------------------------------------- ENCELADUS
const VENTS = [36, 108, 180, 252, 324].map(d => d * Math.PI / 180), ALOFT = VENTS.map(a => a + .42), FLOORPADS = VENTS.map(a => [Math.cos(a) * .4, -.706, Math.sin(a) * .4]), ICEPADS = ALOFT.map(a => [Math.cos(a) * .58, -.349, Math.sin(a) * .58]), twin = L => [...L, ...L.map(([x, y, z]) => [x, -y, -z])];
const enceladus = {
  key: 'enceladus', name: 'The Geyser Prism Cathedral', place: 'a tiger stripe by the south pole', site: [-80, 20], difficulty: 3,
  theme: { rock: '#dcecf6', rock2: '#6a9ab8', vein: '#58f0e0', fog: '#2a5a66', dens: .0042, amb: '#5a8494', light: '#dff8ff', lightI: 2, reach: 105 },
  strata: [
    { name: 'Blinding snow trench', to: 45, hard: 1, temp: -198, atm: 0, color: '#f4fbff', story: 'So white it hurts. Something hisses ahead.' },
    { name: 'Tiger-stripe fissure', to: 95, hard: 1.5, temp: -140, atm: .1, color: '#c8ecf4' },
    { name: 'Steam-cut channels', to: 150, hard: 2.5, temp: -45, atm: .7, color: '#90d0dc', story: 'The walls are polished smooth by what comes up through here.' },
    { name: 'Roof of the hidden ocean', to: 200, hard: 4, temp: -1, atm: 7, hazard: 'pressure', color: '#4aa0b0', story: 'Water on the other side of this. A great deal of it.' },
  ],
  chamber: { R: 135, gravity: 1.1, floor: -.72, heart: { r: 9, style: 'crystal', color: '#eaffff', spin: .25 } },
  seal: {
    name: 'Pressure ice dam', open: 'collapse', color: '#a8dcf4',
    stages: [{ type: 'wall', label: 'blue fissure line', goal: 'Crack the glowing fissure down the middle', hp: 1500, bullets: .6 }],
  },
  vault: { count: 6, kinds: ['beam', 'bullet', 'hitscan', 'nova'], plinth: 'glass', on: [0] },
  reverb: 'crystalline', footstep: 'snow', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [-.4, -.16, 0], r: .07, h: 2, style: 'glass', color: '#d8fbff', mirror: false },          // 0: the prism pedestal, in the tallest mist column
    bridge(135, 34, '#b8e4f0', 4.5, 'glass'),
    { shape: 'ring', at: [0, -6.8 / 135, 0], r0: .2, r1: .27, h: 1.6, style: 'glass', color: '#c8f0fc', tag: 'crystal' },          // crystal arches' walk
    ...ALOFT.map(a => ({ shape: 'disc', at: [Math.cos(a) * .58, -.36, Math.sin(a) * .58], r: .095, h: 2, style: 'glass', color: '#c0ecfa' })),          // upper ice balconies
    { shape: 'disc', at: [0, -.72, 0], r: .64, h: 3, style: 'glass', color: '#1a8a70' },          // the boiling emerald floor
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 260, size: [4, 24], color: '#d8f6ff', glow: .4 },
    { kit: 'prism', where: 'floor', n: 60, size: [3, 14], color: '#b0e8ff', glow: .35, solid: true },
    { kit: 'arch', where: 'floor', n: 6, size: [28, 46], color: '#c8ecff', glow: .25 },
    { kit: 'bulb', where: 'floor', n: 40, size: [2, 6], color: '#30ffb0', glow: .7, flat: true },
  ],
  twists: [
    { use: 'pads', list: twin(FLOORPADS), power: 18, style: 'geyser', color: '#b8fff4', sound: 'jet' },
    { use: 'pads', list: twin(ICEPADS), power: 16.5, style: 'geyser', color: '#e8fcff', sound: 'jet' },
    { use: 'particles', kind: 'snow', n: 450, speed: .45, color: '#e8ffff' },
  ],
  story: { mouth: 'A blue crack in blinding snow, breathing.', enter: 'A diamond. Geysers stand up from a green floor into rainbows, and the plumes will carry you.' },
  sounds: {
    amb: { prompt: 'Bright crystalline ice cathedral with geysers: soft airy spray, gentle high glassy shimmer, distant water rushing under ice, spacious, no music', sec: 20, loop: true, lufs: -27 },
    boom: { prompt: 'Thin ice dam cracking then bursting under huge water pressure: sharp splitting cracks, explosive gush of water and tinkling ice shards', sec: 5.5 },
    jet: { prompt: 'Powerful geyser launch: sudden pressurised water and steam jet blasting straight up with an airy whoosh', sec: 2.2 },
    shimmer: { prompt: 'Sparkling crystalline shimmer echo with a delicate chorus of tiny ice cracks, glassy and bright, long tail', sec: 2.2, lufs: -27 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me;
    // titanic plumes over every floor vent, coming and going
    const plumes = VENTS.map((a, i) => ({ o: put(c, new T.CylinderGeometry(5.5, 2.2, R * .8, 16, 1, true), glow(c, '#a8fff4', .16), Math.cos(a) * R * .4, c.floor + R * .4, Math.sin(a) * R * .4), off: i * 1.9 }));
    const spray = plumes.map(p => cloud(c, 160, '#ffffff', 1, .6, (k, P) => P.set([p.o.position.x + (c.rng() - .5) * 8, c.floor + c.rng() * R * .8, p.o.position.z + (c.rng() - .5) * 8], k * 3)));
    // rainbow curtains of mist wrapped round the pearl, and the tallest column with its pedestal
    const veils = ['#ff6a8a', '#ffb050', '#f4ff70', '#60ffa0', '#50d0ff', '#a080ff'].map((color, i) => put(c, new T.CylinderGeometry(R * (.17 + i * .012), R * (.17 + i * .012), 22, 48, 1, true, i * 1.05, 1.9), glow(c, color, .11), 0, 2 + i * 1.5, 0));
    const tall = put(c, new T.CylinderGeometry(9, 9, R * 1.2, 24, 1, true), glow(c, '#c8f0ff', .1), -.4 * R, -.12 * R, 0);
    for (let i = 0; i < 6; i++) { const o = put(c, new T.TorusGeometry(10, .25, 6, 40), glow(c, ['#ff80a0', '#ffd060', '#80ff90', '#60e0ff', '#90a0ff', '#e080ff'][i], .6), -.4 * R, -.16 * R + 6 + i * 3, 0); o.rotation.x = Math.PI / 2; }
    put(c, new T.SphereGeometry(13, 24, 16), glow(c, '#d8f8ff', .2, T.BackSide));
    const fissure = crack(c, '#40b0ff', .9);
    // the way down: steam that tries to throw you back out
    const jets = c.along([0, 1, 2], 12).map((p, i) => ({ p, o: cloud(c, 90, '#e8ffff', .8, 0, (k, P) => P.set([(c.rng() - .5) * p.r * 1.4, (c.rng() - .8) * p.r * 1.6, (c.rng() - .5) * p.r * 1.4], k * 3), c.fixed), off: i * 2.3, was: false })); for (const j of jets) j.o.position.set(j.p.x, j.p.y, j.p.z);
    let ring = 0, told = false;
    return {
      update() {
        const t = c.t;
        for (const [i, p] of plumes.entries()) { const k = Math.max(0, Math.sin(t * .8 + p.off)); p.o.material.opacity = .06 + .2 * k; p.o.scale.x = p.o.scale.z = .7 + .5 * k; spray[i].material.opacity = .15 + .6 * k; }
        veils.forEach((o, i) => o.rotation.y = t * (.08 + i * .015) * (i % 2 ? -1 : 1)); tall.rotation.y = t * .2; fissure.visible = !!c.stagesLeft(); fissure.material.opacity = .65 + .35 * Math.sin(t * 5);
        if (c.firing && m.inside && t > ring) { ring = t + 1.1; c.sound('shimmer', null, { v: .65, rate: rnd(c, .85, 1.2) }); c.flare(.3); }
        for (const j of jets) {
          const k = (t + j.off) % 7, on = k > 5.6, warn = k > 4.6 && !on; j.o.material.opacity = on ? .7 : warn ? .18 : 0; if (on) j.o.position.y = j.p.y + Math.sin((k - 5.6) / 1.4 * Math.PI) * 2;
          const near = !m.inside && dist3(j.p, m.local.x, m.local.y + 1, m.local.z) < j.p.r + 2;
          if (on && !j.was && dist3(j.p, m.local.x, m.local.y, m.local.z) < 26) c.sound('jet', null, { v: near ? 1 : .5 }); j.was = on;
          if (near && on) { c.push(-j.p.tx * 9 * c.dt, 0, -j.p.tz * 9 * c.dt); c.launch(3.5); c.shake(.6); if (!told) { told = true; c.toast('Steam jet', 'It wants you back on the surface. Time the gaps.'); } }
        }
      },
    };
  },
};
// ---------------------------------------------------------------- TETHYS
const tethys = {
  key: 'tethys', name: 'The Great Rift Ice-Bridge', place: 'the walls of Ithaca Chasma', site: [14, -6], difficulty: 2,
  theme: { rock: '#c4d8e8', rock2: '#3e5a70', vein: '#9ad8ff', fog: '#14303c', dens: .0036, amb: '#385060', light: '#eef6ff', lightI: 1.8, reach: 150 },
  strata: [
    { name: 'Chasm-wall frost', to: 60, hard: 1, temp: -187, atm: 0, color: '#e8f4fc', story: 'The crack runs most of the way round this moon. You are walking into it.' },
    { name: 'White ice canyon', to: 120, hard: 1.5, temp: -175, atm: 0, color: '#c0daee' },
    { name: 'Brittle crystal arches', to: 175, hard: 2.5, temp: -162, atm: 0, color: '#9cc4e4', story: 'Arches as thin as porcelain. Do not shout.' },
    { name: 'Deep blue rift', to: 235, hard: 4, temp: -138, atm: .1, hazard: 'cold', color: '#4a7ca8' },
  ],
  chamber: { R: 180, gravity: 1.1, floor: -.72, heart: { r: 4, style: 'crystal', color: '#f4fbff', spin: .1 } },
  seal: {
    name: 'Frosted twin slabs', open: 'inward', color: '#c4dcf0',
    stages: [{ type: 'seam', label: 'white split', goal: 'Wedge explosives into the glowing split', hp: 620 }],
  },
  vault: { count: 5, kinds: ['rail', 'hitscan', 'beam', 'vortex', 'homing'], plinth: 'salt', on: [1] },
  reverb: 'cavernous', footstep: 'ice', descent: { radius: 5, slope: 23 },
  platforms: [
    bridge(180, -135, '#bfeaff', 2.6, 'glass', 5),          // 0: one thin glowing bridge, the whole way over
    { shape: 'disc', at: [0, -7.2 / 180, .05], r: .05, h: 2, style: 'glass', color: '#e8fbff', mirror: false },          // 1: the shrine at its middle
    ...[[.3, -.14, .34, .075, 6, 17], [-.22, -.2, -.36, .09, 9, 23], [-.45, -.12, .3, .055, 5, 13], [.12, -.3, -.52, .065, 8, 19], [-.55, -.32, -.2, .08, 7, 29], [.5, -.4, -.24, .06, 10, 21], [.2, -.46, .44, .1, 6, 25], [-.2, -.55, .1, .07, 9, 31]]
      .map(([x, y, z, r, amp, period]) => ({ shape: 'island', at: [x, y, z], r, h: 3, style: 'glass', color: '#b4d8f4', move: { type: 'bob', amp, period } })),          // glacier slabs adrift
    { shape: 'steps', from: [-.3, -.79, .04], to: [-.64, -.46, .2], n: 17, r: 4, color: '#88b4d4' },          // a way back up out of the mist
    { shape: 'steps', from: [-.64, -.45, .2], to: [-.72, -.06, .09], n: 20, r: 4, color: '#88b4d4' },
  ],
  props: [
    { kit: 'spike', where: 'shell', n: 240, size: [10, 44], color: '#dceefc', glow: .14 },          // fluted walls
    { kit: 'column', where: 'shell', n: 90, size: [16, 46], color: '#c0dcf4', glow: .1 },
    { kit: 'rock', where: 'floor', n: 70, size: [2, 9], color: '#e0f0fc' },
  ],
  twists: [{ use: 'particles', kind: 'snow', n: 420, speed: .35, color: '#e8f4ff' }],
  story: { mouth: 'A razor cut in the ice, deeper than it has any right to be.', enter: 'A canyon inside a moon, and one thin bridge of light across it.' },
  sounds: {
    amb: { prompt: 'Vast hollow glacier canyon: soft cold wind far below, deep blue silence, faint distant ice ticks, immense echo, airy, no music', sec: 20, loop: true, lufs: -29 },
    boom: { prompt: 'Explosives splitting two towering frosted ice slabs apart: huge crack, grinding separation of massive ice doors, booming canyon echo', sec: 6 },
    groan: { prompt: 'Deep hollow glacier groan: enormous ice straining and a chunk breaking free and falling away into a bottomless canyon, long reverb', sec: 5, lufs: -24 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me;
    // the slow snowflake that lights the canyon
    const flake = new T.Group(), ice = glow(c, '#eef8ff', .55); for (let i = 0; i < 6; i++) { const arm = new T.Group(); arm.rotation.y = i / 6 * TAU; put(c, new T.BoxGeometry(20, .35, .55), ice, 14, 0, 0, arm); for (const [d, l] of [[10, 6], [16, 4.5], [21, 2.5]]) for (const k of [1, -1]) { const o = put(c, new T.BoxGeometry(l, .25, .35), ice, d + l * .35, 0, k * l * .35, arm); o.rotation.y = -k * Math.PI / 4; } flake.add(arm); } c.content.add(flake);
    put(c, new T.SphereGeometry(9, 24, 16), glow(c, '#dff2ff', .16, T.BackSide));
    // banks of turquoise mist filling the abyss
    const mist = [-.5, -.58, -.66, -.74].map((y, i) => { const o = put(c, new T.CircleGeometry(Math.sqrt(1 - y * y) * R * .97, 64), c.mat('#58c8c8', { glow: .25, grain: 2, alpha: .16, side: T.DoubleSide }), 0, y * R, 0); o.rotation.x = -Math.PI / 2; return { o, i }; });
    // chunks that shimmer free and drop into it
    const lump = new T.DodecahedronGeometry(1, 0), chunkM = c.mat('#d8f0ff', { glow: .35, grain: .8 }), chunks = Array.from({ length: 6 }, () => { const o = put(c, lump, chunkM); o.visible = false; return { o, v: 0 }; });
    for (const p of c.along([0, 1, 2, 3], 9)) { const o = put(c, new T.TorusGeometry(p.r * .9, .3, 5, 28, Math.PI), glow(c, '#b8e4ff', .3), p.x, p.y, p.z, c.fixed); along(c, o, p); }
    const slit = crack(c, '#ffffff', .5, 12); let next = 5, i = 0;
    return {
      update() {
        const t = c.t; flake.rotation.y = t * .09; slit.visible = !!c.stagesLeft(); slit.material.opacity = .7 + .3 * Math.sin(t * 2);
        for (const q of mist) q.o.position.x = Math.sin(t * .11 + q.i * 2) * 6;
        if (m.inside && t > next) { next = t + rnd(c, 6, 12); const q = chunks[i++ % chunks.length], a = rnd(c, 0, TAU), d = rnd(c, .35, .72) * R; q.o.position.set(Math.cos(a) * d, rnd(c, -.05, .45) * R, Math.sin(a) * d); q.o.scale.setScalar(rnd(c, 2, 5.5)); q.o.visible = true; q.v = 0; c.sound('groan', q.o.position, { v: 1, ref: 90 }); }
        for (const q of chunks) if (q.o.visible) { q.v += c.dt * 3.5; q.o.position.y -= q.v * c.dt; q.o.rotation.x += c.dt; q.o.rotation.z += c.dt * .6; if (q.o.position.y < -.66 * R) q.o.visible = false; }
      },
    };
  },
};
// ---------------------------------------------------------------- DIONE
const dione = {
  key: 'dione', name: 'The Wispy Marble Labyrinth', place: 'the wispy cliffs of the trailing side', site: [6, 90], difficulty: 2,
  theme: { rock: '#e4e2ec', rock2: '#7a7896', vein: '#d8e4ff', fog: '#2a2840', dens: .0048, amb: '#6a688a', light: '#e4dcff', lightI: 1.7, reach: 90 },
  strata: [
    { name: 'Bright icy crust', to: 45, hard: 1, temp: -186, atm: 0, color: '#f4f4fa' },
    { name: 'Silver cliff veins', to: 95, hard: 1.5, temp: -176, atm: 0, color: '#b8bccc', story: 'Silver seams. Each one is a cliff, seen edge on.' },
    { name: 'Mirrored galleries', to: 145, hard: 2.5, temp: -165, atm: 0, color: '#d0ccdc', story: 'The left wall is the right wall. Which way were you going?' },
    { name: 'Dense marble ice', to: 195, hard: 4, temp: -150, atm: .1, color: '#8c88a8' },
  ],
  chamber: { R: 125, gravity: 1.4, floor: -.72, heart: { r: 9, style: 'mirror', color: '#f0eef8', spin: .12 } },
  seal: {
    name: 'Frosted marble gate', open: 'inward', color: '#d8d6e0', engraving: '— · — · —',
    stages: [{ type: 'nodes', label: 'silver lock', goal: 'Crack the silver locks round the frame', n: 5, hp: 300, r: .85, color: '#cfe0ff' }],
  },
  vault: { count: 5, kinds: ['plasma', 'bullet', 'beam', 'hitscan'], plinth: 'glass', on: [0] },
  reverb: 'cathedral', footstep: 'ice', descent: { radius: 5, slope: 23, turn: 27 },
  platforms: [
    { shape: 'disc', at: [-.4, -.45, .05], r: .08, h: 3, style: 'glass', color: '#cfd8ea', mirror: false },          // 0: the carved dais behind the veils
    bridge(125, 40, '#dcdae8', 4.5),
    { shape: 'ring', at: [0, -6.8 / 125, 0], r0: .28, r1: .36, h: 1.6, color: '#dcdae8' },          // the rotunda
    { shape: 'ring', at: [0, -.38, 0], r0: .55, r1: .66, h: 2, color: '#d0cede' },
    { shape: 'steps', from: [.32, -.08, .12], to: [.55, -.36, .2], n: 8, r: 3.5, color: '#c4c2d6' },
    { shape: 'steps', from: [-.55, -.4, -.22], to: [-.34, -.69, -.3], n: 9, r: 3.5, color: '#c4c2d6' },
    { shape: 'disc', at: [0, -.72, 0], r: .66, h: 3, color: '#cccad8' },
  ],
  props: [
    { kit: 'column', where: 'floor', n: 30, size: [22, 52], color: '#eeecf6', glow: .08, solid: true },          // the tall curved pillars
    { kit: 'arch', where: 'floor', n: 8, size: [30, 44], color: '#dedcec', glow: .06 },
    { kit: 'plate', where: 'shell', n: 180, size: [8, 20], color: '#c8c4e0', glow: .08 },
    { kit: 'prism', where: 'shell', n: 130, size: [2, 9], color: '#d8e8ff', glow: .4 },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 320, speed: .15, color: '#d8d4ff' },
    { use: 'tilt', amp: .045, period: 23 },
  ],
  story: { mouth: 'The ice is split into two corridors that look exactly alike.', enter: 'A rotunda of white marble, hung with silk made of ice. It drinks sound.' },
  sounds: {
    amb: { prompt: 'Dreamlike white marble rotunda: soft floating airy pad, faint silk rustles, very gentle icy chimes far away, long cathedral reverb, calm, no music', sec: 20, loop: true, lufs: -29 },
    boom: { prompt: 'Frosted marble gate unsealing: silver locks cracking one by one, then two heavy stone doors gliding open with a soft deep boom and chime', sec: 5.5 },
    silk: { prompt: 'Passing through a heavy curtain of frozen silk: soft muffled whoosh and hush, delicate tiny ice whispers', sec: 2, lufs: -25 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me, V = T.Vector3;
    // veils of ice-silk, swaying as under water; three of them hang before the dais
    const places = Array.from({ length: 12 }, (_, i) => { const a = i / 12 * TAU + .26; return [Math.cos(a) * R * .46, rnd(c, -.4, .05) * R, Math.sin(a) * R * .46, Math.PI / 2 - a]; });
    for (const d of [.3, .335, .37]) places.push([-d * R + 6 * (d - .335) * R, -.4 * R, .05 * R + rnd(c, -4, 4), Math.PI / 2]);
    const silk = places.map(([x, y, z, yaw], i) => { const w = 24, h = 36, g = new T.PlaneGeometry(w, h, 18, 14), o = put(c, g, c.mat(i % 2 ? '#d8d4ff' : '#c8e4ff', { alpha: .36, glow: .2, grain: 1.3, side: T.DoubleSide }), x, y, z); o.rotation.y = yaw; o.updateMatrix(); const lamp = put(c, new T.CircleGeometry(7, 24), glow(c, i % 2 ? '#8878ff' : '#70a8ff', .12), x * 1.09, y, z * 1.09); lamp.rotation.y = yaw; return { o, w, h, i, inv: o.quaternion.clone().invert(), base: g.attributes.position.array.slice() }; });
    // gallery mouths, two by two, identical
    const mirror = new T.MeshBasicMaterial({ color: '#14141f', side: T.DoubleSide });
    for (const p of c.along([0, 1, 2], 10)) for (const k of [1, -1]) { const l = Math.hypot(p.tx, p.tz) || 1, x = p.x - p.tz / l * k * (p.r - .35), z = p.z + p.tx / l * k * (p.r - .35), y = p.y - p.r * .2, yaw = Math.atan2(-p.tz * k, p.tx * k); const hole = put(c, new T.CircleGeometry(1.7, 24), mirror, x, y, z, c.fixed); hole.rotation.y = yaw; hole.scale.y = 1.5; const rim = put(c, new T.TorusGeometry(1.75, .12, 6, 32), glow(c, '#e0e8ff', .7), x, y, z, c.fixed); rim.rotation.y = yaw; rim.scale.y = 1.5; }
    const v = new V(); let was = false, wave = 0;
    return {
      update() {
        const t = c.t; let inside = false; wave += c.dt;
        for (const s of silk) {
          if (wave > .05) { const a = s.o.geometry.attributes.position; for (let k = 0; k < a.count; k++) { const x = s.base[k * 3], y = s.base[k * 3 + 1], hang = .5 - y / s.h; a.setZ(k, Math.sin(x * .35 + t * .9 + s.i) * 2.2 * hang + Math.sin(y * .2 + t * .6 + s.i * 2) * 1.1); } a.needsUpdate = true; }
          if (m.inside) { v.set(m.x, m.y + 1, m.z).sub(s.o.position).applyQuaternion(s.inv); if (Math.abs(v.x) < s.w / 2 && Math.abs(v.y) < s.h / 2 && Math.abs(v.z) < 4.5) inside = true; }
        }
        if (wave > .05) wave = 0;
        if (inside !== was) { was = inside; c.muffle(inside); c.sound('silk', null, { v: .8 }); }
        if (inside) c.light(.4);          // in the silk the hall goes dim, and what is beyond it stands out against the lamps
        if (!m.inside) c.roll(Math.sin(m.local.y * .07) * .07);
      },
    };
  },
};
// ---------------------------------------------------------------- RHEA
const rhea = {
  key: 'rhea', name: 'The Ancient Crystalline Archive', place: 'the floor of the Tirawa basin', site: [34, -150], difficulty: 2,
  theme: { rock: '#8c909e', rock2: '#32343f', vein: '#ffc070', fog: '#0e1018', dens: .0038, amb: '#363a4c', light: '#c8d8f8', lightI: 1.6, reach: 105 },
  strata: [
    { name: 'Dust-streaked ice', to: 45, hard: 1, temp: -174, atm: 0, color: '#a4a2a4' },
    { name: 'Fossil impact hollows', to: 95, hard: 1.5, temp: -190, atm: 0, color: '#787680', story: 'Round hollows, one inside another. Old blows, kept.' },
    { name: 'Smooth ice shelves', to: 150, hard: 2.5, temp: -205, atm: 0, hazard: 'cold', color: '#9cb0c4', story: 'Shelves, stacked level. Someone, or something, is tidy.' },
    { name: 'Smoked ice', to: 200, hard: 4, temp: -212, atm: 0, color: '#525666' },
  ],
  chamber: { R: 140, gravity: 1.3, floor: -.72, heart: { r: 10, style: 'crystal', color: '#d4ecff', spin: .08 } },
  seal: {
    name: 'Smoked-ice slab', open: 'inward', color: '#5a6070', engraving: 'ARCHIVE · SPEAK SOFTLY',
    stages: [{ type: 'nodes', label: 'frost-iron wedge', goal: 'Blast both frost-iron wedges', n: 2, hp: 540, layout: 'sides', color: '#8ab8d8' }],
  },
  vault: { count: 5, kinds: ['rail', 'vortex', 'hitscan', 'homing', 'nova'], plinth: 'salt', ring: { r: .56, y: -.47 } },
  reverb: 'cathedral', footstep: 'ice', descent: { radius: 5, slope: 23 },
  platforms: [
    bridge(140, 28, '#8a92a8', 4.5),
    { shape: 'ring', at: [0, -6.8 / 140, 0], r0: .15, r1: .21, h: 1.6, color: '#8a92a8' },
    { shape: 'ring', at: [0, -.25, 0], r0: .68, r1: .79, h: 2, color: '#767e94' },          // terraces
    { shape: 'ring', at: [0, -.48, 0], r0: .5, r1: .62, h: 2, color: '#767e94' },
    { shape: 'ring', at: [0, -.63, 0], r0: .6, r1: .7, h: 2, color: '#767e94' },
    { shape: 'steps', from: [.2, -.07, .06], to: [.55, -.23, .44], n: 15, r: 3.5, color: '#6a7288' },
    { shape: 'steps', from: [-.6, -.28, .36], to: [-.44, -.46, .34], n: 7, r: 3.5, color: '#6a7288' },
    { shape: 'steps', from: [.36, -.51, -.38], to: [.24, -.69, -.26], n: 7, r: 3.5, color: '#6a7288' },
    { shape: 'disc', at: [0, -.72, 0], r: .52, h: 3, color: '#5c6276' },
  ],
  props: [
    { kit: 'bulb', where: 'shell', n: 260, size: [.5, 1.5], color: '#ffb458', glow: 1.3 },          // candle light in the veins
    { kit: 'prism', where: 'shell', n: 120, size: [3, 12], color: '#a8c0e0', glow: .2 },
    { kit: 'column', where: 'floor', n: 20, size: [12, 30], color: '#9ca8c0', solid: true },
  ],
  twists: [
    { use: 'particles', kind: 'dust', n: 240, speed: .08, color: '#c8d0e8' },
    { use: 'heartbeat', bpm: 4, depth: .04 },
  ],
  story: { mouth: 'Cold, and very quiet. The walls further down look shelved.', enter: 'An archive: thousands of ledges, candle-coloured and blue, and a ring of crystal turning in the hush.' },
  sounds: {
    amb: { prompt: 'Hushed ancient crystalline archive cavern: near silence, very soft warm low drone, rare faint glassy ticks, reverent cathedral stillness, no music', sec: 20, loop: true, lufs: -31 },
    boom: { prompt: 'Tall slab of dense ice sliding away after two iron wedges blow out: two sharp blasts, long heavy grinding slide, deep hollow boom', sec: 6 },
    note: { prompt: 'One single pure glass harmonica note struck on a crystal shard, clear bell-like tone with a long shimmering tail', sec: 2.5, lufs: -23 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me, V = T.Vector3;
    // thousands of natural ledges round the walls, slate blue and candle amber by turns
    const box = new T.BoxGeometry(1, 1, 1), ledges = new T.InstancedMesh(box, c.mat('#aab4cc', { grain: .8, vein: .25, veinC: '#ffc070' }), 2600), lips = new T.InstancedMesh(box, new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false }), 2600), M4 = new T.Matrix4(), q = new T.Quaternion(), p = new V(), s = new V(), Y = new V(0, 1, 0), col = new T.Color(); let n = 0;
    for (let lev = 0; lev < 26 && n < 2600; lev++) { const y = (-.82 + lev * .066) * R, rr = Math.sqrt(Math.max(0, R * R - y * y)), many = Math.floor(rr * TAU / 8); for (let i = 0; i < many && n < 2600; i++) { const a = i / many * TAU + lev * .4 + c.rng() * .03; if (Math.cos(a) * rr > R * .9 && Math.abs(y) < 22) continue; if (c.rng() < .12) continue; const w = rnd(c, 4, 7.5), d = rnd(c, 1.6, 4), cs = Math.cos(a), sn = Math.sin(a); q.setFromAxisAngle(Y, -a); ledges.setMatrixAt(n, M4.compose(p.set(cs * (rr - d / 2), y, sn * (rr - d / 2)), q, s.set(d, .7, w))); lips.setMatrixAt(n, M4.compose(p.set(cs * (rr - d - .05), y + .2, sn * (rr - d - .05)), q, s.set(.12, .22, w * .8))); lips.setColorAt(n, col.set(lev % 3 === 1 ? '#ffa848' : '#5878b0')); n++; } }
    ledges.count = lips.count = n; ledges.frustumCulled = lips.frustumCulled = false; c.content.add(ledges, lips);
    // the floating ring of shards, and the frost about the nucleus
    const sh = new T.OctahedronGeometry(1.5, 0).scale(.6, 2.1, .6), shards = Array.from({ length: 24 }, (_, i) => { const o = put(c, sh, c.mat('#c8e8ff', { glow: .8, grain: .3 })), e = { o, a: i / 24 * TAU, at: -9 }; c.target({ pos: o.position, r: 2.6, onShot: () => ring(e) }); return e; });
    put(c, new T.SphereGeometry(14, 24, 16), glow(c, '#bfe0ff', .14, T.BackSide));
    const prism = glow(c, '#ff80c0', 0, T.BackSide); put(c, new T.SphereGeometry(R * .96, 40, 28), prism);
    let lit = -9, busy = 0;
    const ring = from => { if (c.t < busy) return; busy = c.t + 3; lit = c.t; for (const e of shards) { const gap = Math.abs(((e.a - from.a) % TAU + TAU + Math.PI) % TAU - Math.PI); e.at = c.t + gap * .7; e.rang = false; } };
    return {
      update() {
        const t = c.t;
        for (const [i, e] of shards.entries()) {
          const a = e.a + t * .14; e.o.position.set(Math.cos(a) * 29, 2 + Math.sin(t * .6 + i * .8) * 1.5, Math.sin(a) * 29); e.o.rotation.y = -a;
          if (!e.rang && e.at > 0 && t >= e.at) { e.rang = true; c.sound('note', e.o.position, { v: .7, ref: 60, rate: .6 + (i * 5 % 12) / 12, vary: 0 }); }
          e.o.scale.setScalar(t > e.at && t < e.at + .7 ? 1.6 : 1);
        }
        const k = t - lit; prism.opacity = k >= 0 && k < 5 ? .16 * Math.sin(k / 5 * Math.PI) : 0; if (prism.opacity > 0) { prism.color.setHSL((k * .28) % 1, .9, .6); c.flare(prism.opacity * 3); lips.material.color.setHSL((k * .28 + .4) % 1, .6, .75); } else lips.material.color.set('#ffffff');
      },
    };
  },
};
// ---------------------------------------------------------------- TITAN
const STONES = [[-.02, .0], [.08, .07], [.17, .14], [.24, .22], [.2, .33], [.09, .39], [-.04, .36], [-.16, .28], [-.27, .18], [.14, -.1], [.22, -.2], [.3, -.3], [-.08, -.2], [-.2, -.26], [.36, .05], [.44, .14], [-.4, .1], [-.46, -.04]];
const titan = {
  key: 'titan', name: 'The Hydrocarbon Neon Swamp', place: 'the dunes beside Selk crater', site: [7, -161], difficulty: 3,
  theme: { rock: '#4c3624', rock2: '#140e0c', vein: '#ff9a28', fog: '#3a1a04', dens: .0062, amb: '#3a2410', light: '#ff9c40', lightI: 1.9, reach: 115 },
  strata: [
    { name: 'Burnt-orange murk', to: 50, hard: 1, temp: -179, atm: 1.5, hazard: 'cold', color: '#9a5a20' },
    { name: 'Wet ice-rock', to: 100, hard: 1.5, temp: -176, atm: 2.6, color: '#6a5444', story: 'Everything is slick. Lean into the slope.' },
    { name: 'Black tar-sand shafts', to: 160, hard: 2.5, temp: -168, atm: 5, color: '#1c1410', story: 'Amber pockets cough in the dark.' },
    { name: 'Methane aquifer', to: 215, hard: 4, temp: -165, atm: 11, hazard: 'pressure', color: '#3a2a18' },
  ],
  chamber: { R: 155, gravity: 2, floor: -.72, heart: { r: 4, style: 'iron', color: '#ff9a30' } },
  seal: {
    name: 'Methane sluice gate', open: 'collapse', color: '#8a6628', engraving: 'SLUICE 4 · KEEP DRAINED',
    stages: [{ type: 'nodes', layout: 'pylons', label: 'pilot-valve pipe', goal: 'Blast the pilot valves to drain the sluice', n: 3, hp: 470, bullets: .6, color: '#b8842c' }],
  },
  vault: { count: 6, kinds: ['grenade', 'rocket', 'bfg', 'plasma'], plinth: 'anvil', on: [0] },
  reverb: 'cavernous', footstep: 'mud', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [-.36, -.678, .06], r: .075, h: 3, style: 'iron', color: '#8a5a24', mirror: false },          // 0: the head of the half-sunk pier
    { shape: 'slab', at: [-.19, -.679, .06], size: [40, 1.6, 5], color: '#6a4a24', mirror: false },
    bridge(155, 26, '#2c1c14', 4.5),
    { shape: 'ring', at: [0, -6.8 / 155, 0], r0: .14, r1: .2, h: 1.6, color: '#241812' },
    { shape: 'ring', at: [0, -.36, 0], r0: .5, r1: .58, h: 2.4, color: '#241c20' },          // walks of root
    { shape: 'steps', from: [.19, -.07, 0], to: [.5, -.33, .1], n: 11, r: 4, color: '#2a1e1c' },
    { shape: 'steps', from: [.08, -.39, -.53], to: [.3, -.66, -.32], n: 11, r: 4, color: '#2a1e1c' },
    ...STONES.map(([x, z], i) => ({ shape: 'disc', at: [x, -.694, z], r: (3.5 + i % 3) / 155, h: 7, color: '#3a2c20' })),          // stepping-stone basalt
    { shape: 'disc', at: [0, -.72, 0], r: .64, h: 3, color: '#0c0806' },
  ],
  props: [
    { kit: 'arch', where: 'floor', n: 28, size: [32, 72], color: '#1e2c36' },          // mangrove roots of dark ice
    { kit: 'column', where: 'floor', n: 24, size: [14, 52], color: '#182028', solid: true },
    { kit: 'bulb', where: 'ceil', n: 260, size: [.4, 1.5], color: '#ffb030', glow: 1.3 },          // amber sap
    { kit: 'spike', where: 'ceil', n: 150, size: [4, 18], color: '#1a2630' },
    { kit: 'rock', where: 'floor', n: 60, size: [1.5, 5], color: '#2c2018' },
  ],
  twists: [
    { use: 'particles', kind: 'spores', n: 380, speed: .35, color: '#ffc050' },
    { use: 'heartbeat', bpm: 9, depth: .07, sound: 'slosh' },
  ],
  story: { mouth: 'Orange dusk, and a black shaft that smells of nothing you can smell.', enter: 'A bayou inside a moon. Black lakes, roots of dark ice, and a bonfire hanging over oil.' },
  sounds: {
    amb: { prompt: 'Moody alien bayou in a huge cavern: thick liquid methane sloshing slowly, deep bubbling, soft low wind, eerie swamp atmosphere, no music', sec: 20, loop: true, lufs: -26 },
    boom: { prompt: 'Heavy brass and stone sluice gate bursting open as trapped liquid drains: pipes venting, a huge metal clang and a roaring gush of thick fluid', sec: 6 },
    pop: { prompt: 'Small gas wisp popping softly with a gentle airy puff and a little liquid ripple', sec: 1.2 },
    slosh: { prompt: 'One slow heavy slosh of a thick oily wave against rock, with a few deep bubbles', sec: 2.5, lufs: -27 },
    horn: { prompt: 'Distant deep foghorn-like resonant wind blowing through a vast cavern, long mournful low tone', sec: 6, lufs: -26 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me, V = T.Vector3, level = c.floor + 4.6, rl = Math.sqrt(R * R - level * level) * .985;
    // the black mirror of methane, below and above
    const oil = c.mat('#140a04', { grain: .7, vein: .7, veinC: '#ff8a20', alpha: .82, side: T.DoubleSide });
    for (const k of [1, -1]) { const o = put(c, new T.CircleGeometry(rl, 72), oil, 0, k * level, 0); o.rotation.x = -Math.PI / 2; }
    // slow amber waves rolling out across it
    const hoop = new T.TorusGeometry(1, .02, 5, 72).rotateX(Math.PI / 2), waves = Array.from({ length: 10 }, (_, i) => ({ o: put(c, hoop, glow(c, '#ff9028', .4)), at: -i * 1.3, len: 9 + i % 4, x: 0, z: 0, max: 30 }));
    const ripple = (x, z, max = 14, len = 3) => { const w = waves.reduce((a, b) => a.at < b.at ? a : b); Object.assign(w, { at: c.t, x, z, max, len }); };
    // the hearth: a bonfire hung low over the middle of the lake
    const hy = -.42 * R, coal = put(c, new T.IcosahedronGeometry(12, 4), c.mat('#e0701c', { glow: 1.4, grain: 1.2, vein: 1.2, veinC: '#fff0a0' }), 0, hy, 0);
    put(c, new T.SphereGeometry(19, 24, 16), glow(c, '#ff7a18', .18, T.BackSide), 0, hy, 0);
    const flames = Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU, o = put(c, new T.ConeGeometry(3.2, 16, 7, 1, true), glow(c, i % 2 ? '#ff6010' : '#ffb830', .28), Math.cos(a) * 6, hy + 14, Math.sin(a) * 6); return { o, a }; });
    // golden wisps drifting up, to be popped
    const orb = new T.SphereGeometry(1, 10, 8), wisps = Array.from({ length: 22 }, (_, i) => { const a = rnd(c, 0, TAU), d = Math.sqrt(c.rng()) * R * .52 + 8, w = { o: put(c, orb, glow(c, '#ffd860', .85)), x: Math.cos(a) * d, z: Math.sin(a) * d, at: c.rng(), v: rnd(c, .02, .05), gone: 0 }; w.tg = c.target({ pos: w.o.position, r: 1.8, onShot: () => { if (w.gone) return; w.gone = c.t + 8; w.o.visible = false; w.tg.off = true; c.sound('pop', w.o.position, { v: .9 }); ripple(w.x, w.z, 24, 3.5); c.flare(.35); } }); return w; });
    // the sluice before the door, half drowned in orange
    const sluice = put(c, new T.BoxGeometry(16, 4.6, 11), c.mat('#e8781c', { glow: .6, grain: 1.4, alpha: .55 }), R + 15, -3.7, 0, c.fixed); let drain = 0;
    // the way down: amber pockets that sputter
    const gas = c.along([0, 1, 2, 3], 11).map((p, i) => ({ p, o: put(c, new T.SphereGeometry(.75, 10, 8), glow(c, '#ffaa30', .8), p.x + (i % 2 ? 1 : -1) * p.tz * (p.r - .5), p.y - p.r * .3, p.z - (i % 2 ? 1 : -1) * p.tx * (p.r - .5), c.fixed), i }));
    let horn = 6, told = false;
    return {
      update() {
        const t = c.t;
        if (m.inside && m.onFloor && Math.abs(Math.abs(m.y) - (-c.floor - 1.5)) < 1.6) { c.slow(.72); if (!told) { told = true; c.toast('Liquid methane', 'Waist deep and thick. The basalt is quicker.'); } }
        for (const w of waves) { let k = (t - w.at) / w.len; if (k >= 1) { const a = rnd(c, 0, TAU), d = rnd(c, 0, R * .45); Object.assign(w, { at: t, x: Math.cos(a) * d, z: Math.sin(a) * d, max: rnd(c, 18, 42), len: rnd(c, 8, 13) }); k = 0; } const on = k >= 0; w.o.visible = on; if (!on) continue; const r = 1 + k * w.max, y = m.y > 0 ? -level : level; w.o.position.set(w.x, y + .15, m.y > 0 ? -w.z : w.z); w.o.scale.set(r, r, r); w.o.material.opacity = .55 * (1 - k); }
        coal.rotation.y = t * .2; for (const f of flames) { const k = .75 + .35 * Math.sin(t * 7 + f.a * 5) * Math.sin(t * 3.1 + f.a); f.o.scale.set(1, k, 1); f.o.position.y = hy + 6 + 8 * k; }
        for (const w of wisps) { if (w.gone) { if (t < w.gone) continue; w.gone = 0; w.at = 0; w.o.visible = true; w.tg.off = false; } w.at = (w.at + w.v * c.dt) % 1; const y = level + 2 + w.at * 30, up = c.flipped ? -1 : 1; w.o.position.set(w.x + Math.sin(t + w.z) * 1.5, up * y, up * w.z); w.o.scale.setScalar(.6 + .25 * Math.sin(t * 3 + w.x)); }
        drain += ((c.stagesLeft() ? 0 : 1) - drain) * Math.min(1, c.dt); sluice.position.y = -3.7 - drain * 5; sluice.visible = drain < .95;
        if (m.inside && t > horn) { horn = t + rnd(c, 16, 28); c.sound('horn', null, { v: .8 }); }
        if (!m.inside && m.onFloor) c.slip(.88);          // wet ice-rock
        for (const g of gas) g.o.scale.setScalar(.7 + .6 * Math.max(0, Math.sin(t * 2.3 + g.i * 1.7) * Math.sin(t * 7 + g.i)));
      },
    };
  },
};
// ---------------------------------------------------------------- IAPETUS
const both = p => [{ ...p, mirror: false }, { ...p, mirror: false, at: [p.at[0], -p.at[1], p.at[2]] }];          // the halves do not swap over: the dark stays on its own side, up or down
const side = (p, z, dark) => both({ ...p, at: [p.at[0], p.at[1], z], color: dark ? '#141216' : '#e8f0ff', style: dark ? undefined : 'glass' });
const iapetus = {
  key: 'iapetus', name: 'The Yin-Yang Ridge Sanctuary', place: 'under the equatorial ridge', site: [.5, 178], difficulty: 3,
  theme: { rock: '#86868e', rock2: '#222228', vein: '#b8c8ff', fog: '#08080c', dens: .0038, amb: '#2a2a34', light: '#ffffff', lightI: 1.6, reach: 95 },
  strata: [
    { name: 'Ridge-crest frost', to: 45, hard: 1, temp: -173, atm: 0, color: '#b0b0b4', story: 'One wall is soot. The other is snow. The line between them is perfectly straight.' },
    { name: 'The split seam', to: 100, hard: 2, temp: -160, atm: 0, color: '#8a8a90' },
    { name: 'Charcoal and ice', to: 150, hard: 3, temp: -150, atm: 0, color: '#66666c' },
    { name: 'Root of the ridge', to: 200, hard: 4.5, temp: -130, atm: .2, color: '#48484e', story: 'A thousand kilometres of mountain, standing on whatever is under you.' },
  ],
  chamber: { R: 130, gravity: 1.2, floor: -.72, heart: { r: 9, style: 'iron', color: '#909090' } },
  seal: {
    name: 'Yin-yang monolith', open: 'iris', color: '#18171c',
    stages: [{ type: 'nodes', label: 'dividing seam', goal: 'Crack both halves at the dividing seam', n: 2, hp: 540, r: .55, color: '#ff6a50' }],
  },
  vault: { count: 6, kinds: ['rocket', 'grenade', 'melee', 'beam', 'plasma'], plinth: 'anvil', on: [0, 1] },
  reverb: 'cavernous', footstep: 'rock', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [-.24, -.3, .3], r: .085, h: 3, color: '#141216', mirror: false },          // 0: the obsidian pedestal, facing
    { shape: 'disc', at: [-.24, -.3, -.3], r: .085, h: 3, style: 'glass', color: '#eef4ff', mirror: false },          // 1: the quartz one, across the divide
    ...side(bridge(130, 34, '', 3.4), 1.7 / 130, true), ...side(bridge(130, 34, '', 3.4), -1.7 / 130, false),
    { shape: 'ring', at: [0, -6.8 / 130, 0], r0: .2, r1: .27, h: 1.6, color: '#5c5c66' },
    ...[1, -1].flatMap(k => [
      ...side({ shape: 'disc', at: [.24, -.14, 0], r: .07, h: 2 }, k * .18, k > 0), ...side({ shape: 'disc', at: [.05, -.22, 0], r: .06, h: 2 }, k * .34, k > 0), ...side({ shape: 'disc', at: [-.13, -.27, 0], r: .06, h: 2 }, k * .37, k > 0),
      ...side({ shape: 'disc', at: [-.42, -.42, 0], r: .07, h: 2 }, k * .28, k > 0), ...side({ shape: 'disc', at: [-.44, -.56, 0], r: .07, h: 2 }, k * .14, k > 0), ...side({ shape: 'disc', at: [-.32, -.66, 0], r: .06, h: 2 }, k * .06, k > 0),
    ]),
    { shape: 'disc', at: [0, -.72, 0], r: .66, h: 3, color: '#141216' },
  ],
  props: [{ kit: 'column', where: 'floor', n: 20, size: [10, 30], color: '#80808a', solid: true }],
  twists: [
    { use: 'split', axis: 'z', hot: '#5a140c', cold: '#a8d0ff', heat: 0, coldSlow: 1, hotName: 'The dark side', hotText: 'Dull stone. Something low is humming.', coldName: 'The bright side', coldText: 'Mirror ice. The air rings.' },
    { use: 'particles', kind: 'dust', n: 220, speed: .15, color: '#c0c0d0' },
  ],
  story: { mouth: 'A slot under the ridge, black on one side and white on the other.', enter: 'A world cut cleanly in two. Step over the line and everything changes.' },
  sounds: {
    amb: { prompt: 'Dark obsidian chamber drone: very deep sustained cello and double bass tone, slow ember crackle, ominous and warm, cavernous, no melody', sec: 20, loop: true, lufs: -27 },
    air: { prompt: 'Airy high chime drone in a mirror ice hall: shimmering glassy overtones, light breath of cold air, bright and serene, no melody', sec: 20, loop: true, lufs: -28 },
    boom: { prompt: 'Circular obsidian and quartz monolith cracking along its seam and spiralling open: one stone split, one crystal split, deep resonant boom', sec: 5.5 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, m = c.me, V = T.Vector3;
    // the two hemispheres, cut razor clean, with the way in left open
    for (const k of [1, -1]) {
      const g = new T.SphereGeometry(R * .97, 72, 48, k > 0 ? 0 : Math.PI, Math.PI).toNonIndexed(), a = g.attributes.position.array, keep = []; for (let i = 0; i < a.length; i += 9) if (Math.max(a[i], a[i + 3], a[i + 6]) < R * .93) for (let j = 0; j < 9; j++) keep.push(a[i + j]); g.dispose();
      const shell = new T.BufferGeometry(); shell.setAttribute('position', new T.Float32BufferAttribute(keep, 3)); shell.computeVertexNormals(); put(c, shell, k > 0 ? new T.MeshBasicMaterial({ color: '#050406', side: T.DoubleSide }) : c.mat('#e8f2ff', { glow: .55, grain: .5, side: T.DoubleSide }));
    }
    // crimson ember cracks on the dark side, sapphire light standing out of the bright
    const cr = [], u = new V(), v = new V(); for (let i = 0; i < 90; i++) { u.set(rnd(c, -1, .8), rnd(c, -1, 1), rnd(c, .08, 1)).normalize().multiplyScalar(R * .96); for (let j = 0; j < 7; j++) { v.copy(u).add(new V(rnd(c, -9, 9), rnd(c, -9, 9), rnd(c, -3, 3))).setLength(R * .96); if (v.z < 1) break; cr.push(u.x, u.y, u.z, v.x, v.y, v.z); u.copy(v); } }
    const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute(cr, 3)); const embers = new T.LineSegments(cg, new T.LineBasicMaterial({ color: '#ff3818', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); embers.frustumCulled = false; c.content.add(embers);
    const gem = new T.OctahedronGeometry(1, 0).scale(.4, 2, .4), blue = glow(c, '#3878ff', .6); for (let i = 0; i < 150; i++) { u.set(rnd(c, -1, .8), rnd(c, -1, 1), -rnd(c, .08, 1)).normalize(); const o = put(c, gem, blue); o.position.copy(u).multiplyScalar(R * .945); o.quaternion.setFromUnitVectors(new V(0, 1, 0), v.copy(u).negate()); o.scale.setScalar(rnd(c, 1, 3.5)); }
    // the white half of the floor, and the line itself
    for (const k of [1, -1]) { const o = put(c, new T.CircleGeometry(R * .66, 48, 0, Math.PI), c.mat('#e8f4ff', { glow: .3, grain: .3, side: T.DoubleSide }), 0, k * (c.floor + 1.56), 0); o.rotation.x = -Math.PI / 2; put(c, new T.BoxGeometry(R * 1.3, .12, .35), glow(c, '#ffffff', .9), 0, k * (c.floor + 1.62), 0); }
    // the spinning half-black, half-white sphere on the divide
    const ball = new T.Group(); for (const k of [1, -1]) put(c, new T.SphereGeometry(10, 36, 24, k > 0 ? 0 : Math.PI, Math.PI), new T.MeshBasicMaterial({ color: k > 0 ? '#000000' : '#ffffff', side: T.DoubleSide }), 0, 0, 0, ball); put(c, new T.TorusGeometry(10.1, .2, 8, 72), glow(c, '#c8b8ff', .8), 0, 0, 0, ball); c.content.add(ball);
    // the door's white half
    const half = put(c, new T.CircleGeometry(5.6, 40, -Math.PI / 2, Math.PI), c.mat('#f0f4ff', { glow: .5, grain: .5, side: T.DoubleSide }), R + 7.05, 0, 0, c.fixed); half.rotation.y = Math.PI / 2;
    // the tunnel: soot on one wall, snow on the other
    const way = c.along([0, 1, 2, 3], 2.5);
    for (const k of [1, -1]) { const P = [], I = []; let n = 0; for (const p of way) { const l = Math.hypot(p.tx, p.tz) || 1, sx = -p.tz / l * k, sz = p.tx / l * k; for (let j = 0; j < 5; j++) { const a = -.15 + j * .28, d = p.r * .96; P.push(p.x + sx * Math.cos(a) * d, p.y + Math.sin(a) * d, p.z + sz * Math.cos(a) * d); } if (n) for (let j = 0; j < 4; j++) { const q = (n - 1) * 5 + j; I.push(q, q + 1, q + 5, q + 1, q + 6, q + 5); } n++; } sheet(c, P, I, new T.MeshBasicMaterial({ color: k > 0 ? '#060506' : '#dfe8f4', side: T.DoubleSide }), c.fixed); }
    let dark = true;
    return {
      update() {
        const t = c.t; if (m.inside && Math.abs(m.z) > .4) dark = m.z > 0;
        c.ambience(m.inside && !dark ? 'air' : 'amb');
        ball.rotation.z = t * .5; embers.material.opacity = .55 + .35 * Math.sin(t * 1.3); blue.opacity = .45 + .2 * Math.sin(t * .9 + 2); half.visible = !!c.stagesLeft();
      },
      step() { return m.inside ? `step_${dark ? 'rock' : 'ice'}${1 + (Math.random() * 3 | 0)}` : undefined; },
    };
  },
};
export default [saturn, mimas, enceladus, tethys, dione, rhea, titan, iapetus];
