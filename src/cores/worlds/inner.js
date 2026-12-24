// inner.js v1.0 - cores of the Sun, Venus and Earth. The format is in ../README.md. No imports, so the tests and the sound tool can read it; what a world does of its own is in its custom(ctx).
const TAU = Math.PI * 2, rnd = (c, a, b) => a + (b - a) * c.rng(), dist3 = (a, x, y, z) => Math.hypot(a.x - x, a.y - y, a.z - z);
// light that only adds, solid flat colour, a mesh put into the chamber (or into `to`), and a handful of points in the air
const glow = (c, color, opacity = .6, side) => new c.THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: c.THREE.AdditiveBlending, depthWrite: false, side: side ?? c.THREE.DoubleSide });
const put = (c, geo, mat, x = 0, y = 0, z = 0, to) => { const o = new c.THREE.Mesh(geo, mat); o.position.set(x, y, z); o.frustumCulled = false; (to || c.content).add(o); return o; };
const cloud = (c, n, color, size, opacity, fill, to) => { const P = new Float32Array(n * 3); for (let i = 0; i < n; i++) fill(i, P); const g = new c.THREE.BufferGeometry(); g.setAttribute('position', new c.THREE.BufferAttribute(P, 3)); const o = new c.THREE.Points(g, new c.THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, blending: c.THREE.AdditiveBlending })); o.frustumCulled = false; (to || c.content).add(o); return o; };
// turned so that its own up (or its face) points down the way at p
const along = (c, o, p, face = [0, 0, 1]) => o.quaternion.setFromUnitVectors(new c.THREE.Vector3(...face), new c.THREE.Vector3(p.tx, p.ty, p.tz));
// a bridge in from the neck to x = `to` metres, its top level with the floor of the neck
const bridge = (R, to, color, w = 4, style) => ({ shape: 'slab', at: [(R - 14 + to) / 2 / R, -6.8 / R, 0], size: [R - 14 - to, 1.6, w], color, style });
// ---------------------------------------------------------------- THE SUN
const sun = {
  key: 'sun', name: 'The Dyson Cathedral of Frozen Light', place: 'under a quiet sunspot', site: [22, 14], difficulty: 5,
  theme: { rock: '#c8942c', rock2: '#5a3a10', vein: '#fff2b0', fog: '#2a1c06', dens: .0018, amb: '#6a5020', light: '#fff0c8', lightI: 2.2, reach: 130 },
  strata: [
    { name: 'Boiling granulation', to: 60, hard: 2, temp: 5500, atm: .1, hazard: 'heat', color: '#d8741a', story: 'Plasma pours past the shaft. When it flares, be inside a violet shadow.' },
    { name: 'Convective shafts', to: 120, hard: 3, temp: 90000, atm: 40, color: '#e89a24' },
    { name: 'Tungsten-glass baffles', to: 180, hard: 4, temp: 210000, atm: 900, hazard: 'heat', color: '#9a7a42', story: 'Somebody hung glass inside a star, on nothing but a magnet, and it has not melted.' },
    { name: 'Tachocline dark', to: 245, hard: 6, temp: 2000000, atm: 9999, color: '#5a3418', story: 'The last layer is almost dark. The light is all behind the door.' },
  ],
  chamber: { R: 170, gravity: .6, floor: -.72, heart: { r: 18, style: 'iron', color: '#38e0ff', spin: .1 } },
  seal: {
    name: 'Stellar-glass iris', open: 'iris', color: '#e8c068', engraving: 'SHUT BY THREE SMALL SUNS',
    stages: [{ type: 'nodes', label: 'fusion anchor', goal: 'Destroy the three fusion anchors', n: 3, hp: 620, r: .72, color: '#6ff4ff' }],
  },
  vault: { count: 6, kinds: ['plasma', 'beam', 'nova', 'bfg'], plinth: 'glass', ring: { r: .13, y: -.21 } },
  reverb: 'cathedral', footstep: 'metal', descent: { radius: 5.5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.23, 0], r: .2, h: 3, style: 'glass', color: '#e8b440' },          // the sun altar, under the dark star and over it
    bridge(170, 66, '#1c1620', 5),
    { shape: 'ring', at: [0, -.04, 0], r0: .34, r1: .4, h: 1.6, color: '#1c1620' },          // obsidian walkways
    { shape: 'ring', at: [0, -.42, 0], r0: .54, r1: .62, h: 2, color: '#1c1620' },
    { shape: 'steps', from: [.33, -.06, .12], to: [.19, -.21, .08], n: 7, r: 4, color: '#2a2030' },
    { shape: 'steps', from: [0, -.08, .42], to: [.12, -.4, .55], n: 10, r: 4.5, color: '#2a2030' },
    { shape: 'steps', from: [-.3, -.45, .48], to: [-.1, -.69, .42], n: 9, r: 4.5, color: '#2a2030' },
    { shape: 'disc', at: [0, -.72, 0], r: .6, h: 3, color: '#18121c' },
  ],
  props: [
    { kit: 'arch', where: 'shell', n: 60, size: [20, 52], color: '#e0b048', glow: .5 },
    { kit: 'prism', where: 'shell', n: 170, size: [3, 13], color: '#fff0c8', glow: .9 },
    { kit: 'plate', where: 'floor', n: 90, size: [3, 11], color: '#0c080e' },
    { kit: 'torus', where: 'ring', n: 5, size: [48, 84], color: '#ffcc50', glow: .5 },
  ],
  twists: [
    { use: 'flipShot', sound: 'flip' },
    { use: 'particles', kind: 'sparks', n: 500, speed: .8, color: '#fff0b0' },
    { use: 'heartbeat', bpm: 8, depth: .06 },
  ],
  story: { mouth: 'A hole in the Sun. The glare gives out a few metres down.', enter: 'Silence. A cathedral of gold lattice, and in the middle of it a star that is perfectly black.' },
  sounds: {
    amb: { prompt: 'Immense golden cathedral inside a star: impossible hush, very faint high shimmering light drone, soft distant choir breath, reverberant, no music', sec: 20, loop: true, lufs: -30 },
    boom: { prompt: 'Spinning iris of thick stellar glass rings grinding open: ringing glass shriek, three fusion discharges, a huge bright whoosh and a deep reverberant boom', sec: 6 },
    choir: { prompt: 'Harmonic choir-like solar hum swelling warmly, many pure voices on one chord rising and fading away, cosmic, huge reverb', sec: 4.5, lufs: -24 },
    flare: { prompt: 'Violent solar flare eruption rushing past: deep roaring fire whoosh with electric crackle, rising fast then fading', sec: 3 },
    flip: { prompt: 'Gravity turning inside out: deep bass warp whoosh sweeping upward into a bright crystalline chime', sec: 3 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, V = T.Vector3, m = c.me;
    // the dark-core star: pitch black, a blazing cyan and gold rim round it
    put(c, new T.SphereGeometry(19, 40, 28), new T.MeshBasicMaterial({ color: '#000000' }));
    const rim = [[20.5, '#38f0ff', .7], [23, '#ffd860', .34], [28, '#ffb830', .14]].map(([r, color, a]) => put(c, new T.SphereGeometry(r, 32, 20), glow(c, color, a, T.BackSide)));
    // golden geodesic lattice, open where you come in
    const ico = new T.IcosahedronGeometry(R * .975, 4), wire = new T.WireframeGeometry(ico), a = wire.attributes.position.array, keep = []; for (let i = 0; i < a.length; i += 6) if (a[i] < R * .93 && a[i + 3] < R * .93) for (let k = 0; k < 6; k++) keep.push(a[i + k]); ico.dispose(); wire.dispose();
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(keep, 3)); const lattice = new T.LineSegments(lg, new T.LineBasicMaterial({ color: '#ffd24a', transparent: true, opacity: .55, blending: T.AdditiveBlending, depthWrite: false })); lattice.frustumCulled = false; c.content.add(lattice);
    // creatures of pure light, gliding between the arches
    const wingG = new T.BufferGeometry(); wingG.setAttribute('position', new T.Float32BufferAttribute([0, 0, 1.6, 7, .4, -.6, 0, 0, -1.4], 3));
    const birds = Array.from({ length: 9 }, (_, i) => { const g = new T.Group(), l = put(c, wingG, glow(c, '#fffbe8', .8), 0, 0, 0, g), r = put(c, wingG, l.material, 0, 0, 0, g); r.scale.x = -1; c.content.add(g); return { g, l, r, d: rnd(c, .45, .78) * R, y: rnd(c, -.35, .4) * R, a: i / 9 * TAU, w: rnd(c, .05, .1) * (i % 2 ? -1 : 1) }; });
    // arcs that whip round far off, harmless until the star is shot
    const arcs = Array.from({ length: 6 }, (_, i) => { const r = R * rnd(c, .66, .84), o = put(c, new T.TorusGeometry(r, .7, 6, 70, Math.PI * .55), glow(c, '#ffb020', .4)); o.rotation.set(rnd(c, 0, TAU), rnd(c, 0, TAU), i); return { o, r, s: rnd(c, .05, .14) * (i % 2 ? -1 : 1) }; });
    // charges of sunlight on the altar: the suit drinks them
    const orbs = [1, -1].map(k => ({ o: put(c, new T.IcosahedronGeometry(1.3, 2), glow(c, '#fff6a0', .95), k * .17 * R, -.23 * R + 3.4, k * 6), back: 0 }));
    // the way down: violet magnetic shadows, tungsten-glass baffles, and the flares
    const shade = c.along([0, 1, 2, 3], 12).map((p, i) => { const o = put(c, new T.TorusGeometry(2.6, .18, 6, 40), glow(c, '#7040ff', .75), p.x, p.y - p.r + .5, p.z, c.fixed); o.rotation.x = Math.PI / 2; if (i % 2) o.visible = false; return { p, o }; }).filter((q, i) => !(i % 2));
    for (const p of c.along([1, 2], 7)) along(c, put(c, new T.TorusGeometry(p.r * .93, .28, 6, 36), glow(c, '#ffe0a0', .3), p.x, p.y, p.z, c.fixed), p);
    let hot = 0, sing = 0, flareAt = 0, warned = false, told = false, flash = 0; const v = new V(), q = new T.Quaternion();
    return {
      shot(s) { if (s.tag === 'heart') { if (hot < c.t) c.toast('The dark star wakes', 'Down turns out, and the arcs are no longer harmless.'); hot = c.t + 10; } },
      update() {
        const t = c.t; rim.forEach((o, i) => o.scale.setScalar(1 + .025 * Math.sin(t * (2 + i) + i))); lattice.material.opacity = .45 + .18 * Math.sin(t * .6);
        if (m.inside && Math.hypot(m.x, m.y, m.z) < R * .4) c.gravity(.15);          // next to nothing near the middle
        for (const b of birds) { const an = b.a + t * b.w, f = Math.sin(t * 3 + b.a * 5) * .5; b.g.position.set(Math.cos(an) * b.d, b.y + Math.sin(t * .4 + b.a) * 9, Math.sin(an) * b.d); b.g.rotation.y = -an + (b.w < 0 ? Math.PI : 0); b.l.rotation.z = f; b.r.rotation.z = -f; }
        const live = t < hot; for (const A of arcs) { A.o.rotation.z += A.s * c.dt * (live ? 4 : 1); A.o.material.opacity = live ? .75 + .25 * Math.sin(t * 23) : .35; A.o.material.color.set(live ? '#ffffff' : '#ffb020'); if (live && m.inside) { v.set(m.x, m.y + 1, m.z).applyQuaternion(q.copy(A.o.quaternion).invert()); const an = Math.atan2(v.y, v.x); if (an > 0 && an < Math.PI * .55 && Math.hypot(Math.hypot(v.x, v.y) - A.r, v.z) < 4) c.hurt(3); } }
        for (const o of orbs) { o.o.visible = t > o.back; o.o.scale.setScalar(1 + .2 * Math.sin(t * 4)); if (o.o.visible && m.inside && dist3(o.o.position, m.x, m.y + 1, m.z) < 2.6) { o.back = t + 40; c.heal(100); c.launch(5); c.toast('Solar charge', 'The suit is full to the brim.'); } }
        if (c.firing && m.inside && t > sing) { sing = t + 4; c.sound('choir', null, { v: .75 }); c.flare(.5); }
        if (!m.inside) {          // in the shafts: a flare every few seconds, faster the deeper you are
          let near = -1, best = 40; const l = m.local; shade.forEach((s, i) => { const d = dist3(s.p, l.x, l.y + 1, l.z); if (d < best) best = d, near = i; });
          if (near >= 0) { const period = 11 - 6 * near / Math.max(1, shade.length - 1); if (flareAt > t + period || flareAt < t - 3) flareAt = t + period, warned = false;
            const left = flareAt - t; if (left < 1.6 && !warned) { warned = true; c.sound('flare', null, { v: .9 }); if (!told) { told = true; c.toast('A flare is building', 'Get inside a violet ring before it breaks.'); } }
            if (left <= 0) { flareAt = t + period; warned = false; flash = 1; if (best > 4.5) { c.hurt(7); c.shake(1.4); } } }
          for (const s of shade) s.o.material.opacity = flareAt - t < 1.6 ? .7 + .3 * Math.sin(t * 20) : .5;
        }
        if (flash > 0) { flash -= c.dt * 1.5; c.flare(flash); c.shake(.3 * flash); }
      },
    };
  },
};
// ---------------------------------------------------------------- VENUS
const RIVERS = [[-.3, .06, 3.1, 0], [.05, .09, 2.2, 2], [.36, .05, 3.8, 4]];          // across the floor: z = (z0 + amp * sin(x * f + p)) * R
const riverZ = ([z0, amp, f, p], x, R) => (z0 + amp * Math.sin(x / R * f * TAU + p)) * R;
const venus = {
  key: 'venus', name: 'The Acid Bath Greenhouse', place: 'the slope of Maat Mons', site: [1, -165], difficulty: 4,
  theme: { rock: '#b09a3a', rock2: '#46360f', vein: '#3cff9a', fog: '#3a2806', dens: .0056, amb: '#4a3c12', light: '#ffd060', lightI: 1.8, reach: 90 },
  strata: [
    { name: 'Sulfur-yellow shale', to: 55, hard: 1.5, temp: 470, atm: 92, hazard: 'heat', color: '#b89a2c', story: 'The walls hiss. Every seam is venting.' },
    { name: 'Steaming vent seams', to: 105, hard: 2.5, temp: 490, atm: 100, color: '#9a7c24' },
    { name: 'Emerald acid flats', to: 160, hard: 3, temp: 505, atm: 110, hazard: 'heat', color: '#4a6a28', story: 'Green light pools in the floor. Do not wade.' },
    { name: 'Collapsed basalt bridges', to: 215, hard: 4.5, temp: 520, atm: 120, hazard: 'pressure', color: '#38302a', story: 'Bridges of black rock, broken, going nowhere. The pressure would fold a ship.' },
  ],
  chamber: { R: 140, gravity: 4, floor: -.72, heart: { r: 11, style: 'molten', color: '#ffc438', spin: .15 } },
  seal: {
    name: 'Corroded brass pressure dome', open: 'collapse', color: '#8a6a2c',
    stages: [{ type: 'nodes', label: 'dome seam', goal: 'Shatter the four pressurised dome seams', n: 4, hp: 430, r: .62, color: '#e8f850' }],
  },
  vault: { count: 6, kinds: ['plasma', 'grenade', 'vortex', 'nova'], plinth: 'glass', ring: { r: .42, y: -.3 } },
  reverb: 'metallic', footstep: 'rock', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .66, h: 3, color: '#4a4420' },
    bridge(140, 30, '#8a6a30', 4.5, 'iron'),
    { shape: 'ring', at: [0, -6.8 / 140, 0], r0: .14, r1: .22, h: 1.6, style: 'iron', color: '#8a6a30' },          // round the golden bell
    { shape: 'ring', at: [0, -.3, 0], r0: .38, r1: .46, h: 2, style: 'iron', color: '#6a5424' },          // under the bell-jars
    { shape: 'steps', from: [.2, -.08, .06], to: [.39, -.27, .12], n: 6, r: 4, color: '#2c2622' },
    { shape: 'steps', from: [-.4, -.33, .1], to: [-.56, -.69, .14], n: 11, r: 4.5, color: '#2c2622' },
    { shape: 'slab', at: [.2, -.5, -.4], size: [26, 2, 7], color: '#2c2622' },          // the broken causeway
    { shape: 'slab', at: [-.05, -.53, -.46], size: [20, 2, 7], color: '#2c2622' },
    { shape: 'slab', at: [-.3, -.57, -.38], size: [18, 2, 7], color: '#2c2622' },
  ],
  props: [
    { kit: 'mushroom', where: 'floor', n: 30, size: [16, 46], color: '#efe8a8', glow: .28, solid: true },          // the glass mushrooms
    { kit: 'mushroom', where: 'floor', n: 140, size: [2, 8], color: '#f4f0b0', glow: .55 },
    { kit: 'mushroom', where: 'shell', n: 110, size: [4, 16], color: '#c8e088', glow: .3 },
    { kit: 'bulb', where: 'floor', n: 70, size: [1, 3], color: '#b8ff50', glow: .8 },
    { kit: 'rock', where: 'shell', n: 150, size: [3, 12], color: '#8a7420' },
    { kit: 'spike', where: 'ceil', n: 60, size: [4, 14], color: '#d8d050', glow: .2 },
  ],
  twists: [
    { use: 'arcs', n: 4, hurt: 5, color: '#fff4a8', every: 1.9, sound: 'zap' },
    { use: 'heartbeat', bpm: 18, depth: .15, sound: 'rumble' },
    { use: 'particles', kind: 'spores', n: 450, speed: 1.3, color: '#d8ff80' },
  ],
  story: { mouth: 'Yellow steam rolls out of the ground and will not stop.', enter: 'A greenhouse under an amber fog: glass mushrooms, boiling rivers, and a golden bell hung in the middle of it.' },
  sounds: {
    amb: { prompt: 'Toxic underground greenhouse cavern: boiling acid rivers bubbling, sizzling hiss, strange dripping, heavy metallic echo, humid, no music', sec: 20, loop: true, lufs: -27 },
    boom: { prompt: 'Pressurised brass dome bursting: screaming gas release, thick metal plates clanging and tearing, crystals shattering, deep booming metallic echo', sec: 6 },
    rumble: { prompt: 'Deep barometric rumble and soft wet pod pulse, low pressure thud in a huge metal greenhouse', sec: 2.5, lufs: -26 },
    pop: { prompt: 'Large thick acid bubble bursting with a bouncy wet pop and a short fizz', sec: 1 },
    hiss: { prompt: 'Sudden sulfur steam vent hissing and spitting, sharp pressurised jet then fading', sec: 2.5 },
    zap: { prompt: 'Upward bolt of lightning crackling inside a metal chamber, sharp electric snap with echo', sec: 1.5 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, V = T.Vector3, m = c.me, top = c.floor + 1.5;
    // the boiling turquoise rivers, on the floor below and the floor above
    const acid = c.mat('#28e8d0', { glow: .85, grain: 1.5, alpha: .8, side: T.DoubleSide });
    for (const k of [1, -1]) for (const r of RIVERS) { const P = [], I = [], W = Math.sqrt(Math.max(0, R * R - c.floor * c.floor)) * .86; for (let i = 0; i <= 60; i++) { const x = (i / 60 * 2 - 1) * W, z = riverZ(r, x, R); P.push(x, k * (top + .12), k * (z - 5.5), x, k * (top + .12), k * (z + 5.5)); if (i) I.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); put(c, g, acid); }
    // bubbles rise like rain upside down: land on one for a lift
    const bubG = new T.SphereGeometry(2.1, 14, 10), bubM = glow(c, '#80ffc8', .3); let burst = 0;
    const bubs = Array.from({ length: 40 }, (_, i) => { const a = rnd(c, 0, TAU), d = Math.sqrt(c.rng()) * R * .5 + 14, q = { g: put(c, bubG, bubM), x: Math.cos(a) * d, z: Math.sin(a) * d, at: c.rng(), v: rnd(c, .018, .035), gone: 0 }; q.g.visible = true; q.tg = c.target({ pos: q.g.position, r: 2.4, onShot: () => pop(q) }); return q; });
    const pop = q => { if (q.gone) return; q.gone = c.t + 9; q.g.visible = false; q.tg.off = true; c.sound('pop', q.g.position, { v: .9 }); if (++burst >= 7) { burst = 0; c.wake(4, q.g.position); c.toast('Too many bubbles', 'Something sulfurous has noticed.'); } };
    // the pressure-bell hung over the middle, and lightning going up from it
    const bell = put(c, new T.LatheGeometry([[0, 17], [6, 16], [11, 11], [13, 2], [14, -6], [18, -10], [17, -11]].map(([x, y]) => new T.Vector2(x, y)), 48), c.mat('#e8b838', { glow: .55, grain: .5, alpha: .42, side: T.DoubleSide }));
    put(c, new T.CylinderGeometry(.6, .6, R - 17, 8), c.mat('#8a6a30', { grain: .8 }), 0, 17 + (R - 17) / 2, 0);
    const bolts = Array.from({ length: 4 }, () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(30), 3)); const o = new T.Line(g, new T.LineBasicMaterial({ color: '#fff8c0', transparent: true, blending: T.AdditiveBlending, depthWrite: false })); o.frustumCulled = false; c.content.add(o); return o; }); let zap = 0;
    // sealed bell-jars hung over the acid, one round each weapon
    const jar = glow(c, '#c8fff0', .14); for (let i = 0; i < 6; i++) { const a = .55 + i / 5 * (TAU - 1.1), x = Math.cos(a) * .42 * R, z = Math.sin(a) * .42 * R, y = -.3 * R + 1; put(c, new T.SphereGeometry(2.2, 18, 12, 0, TAU, 0, Math.PI * .72), jar, x, y + 1.6, z); put(c, new T.CylinderGeometry(.12, .12, R * .9, 5), c.mat('#8a6a30', { grain: .8 }), x, y + 3.8 + R * .45, z); }
    // spore pods that swell with the rumble
    const pods = Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU + rnd(c, -.1, .1), d = rnd(c, .24, .6) * R; return put(c, new T.SphereGeometry(rnd(c, 1.2, 2.4), 12, 9), c.mat('#c8f060', { glow: .7, grain: .9 }), Math.cos(a) * d, top + 1, Math.sin(a) * d); });
    // the way down: acid pools underfoot, steam from the seams, and geysers before the door
    const pools = c.along([2], 9).map(p => { const o = put(c, new T.CircleGeometry(2.6, 20), glow(c, '#30ff90', .65), p.x, p.y - p.r + .9, p.z, c.fixed); o.rotation.x = -Math.PI / 2; return p; });
    const vents = c.along([0, 1, 3], 16).map((p, i) => ({ p, o: cloud(c, 60, '#e8d860', .7, 0, (k, P) => P.set([(c.rng() - .5) * 2, c.rng() * 7, (c.rng() - .5) * 2], k * 3), c.fixed), t: i * 1.9 })); for (const q of vents) q.o.position.set(q.p.x, q.p.y - q.p.r + .5, q.p.z);
    const geysers = [[14, 3.2], [24, -3.2]].map(([dx, z], i) => ({ o: put(c, new T.CylinderGeometry(1.1, 1.7, 9, 14, 1, true), glow(c, '#50ffa0', .5), R + dx, -1.5, z), x: R + dx, z, off: i * 2.1 }));
    let told = false, wait = 0, hurtAt = 0;
    return {
      update() {
        const t = c.t, way = c.flipped ? -1 : 1, beat = .5 + .5 * Math.sin(t * 18 / 60 * TAU);
        if (m.inside && m.onFloor) { const k = m.y > 0 ? -1 : 1, y = m.y * k, z = m.z * k; if (Math.abs(y - top) < 1.2 && RIVERS.some(r => Math.abs(z - riverZ(r, m.x, R)) < 5.5)) { c.drain(5); c.slow(.8); if (!told) { told = true; c.toast('The river is acid', 'Out. Ride a bubble, or take the basalt.'); } } }
        for (const q of bubs) {
          if (q.gone) { if (t < q.gone) continue; q.gone = 0; q.at = 0; q.g.visible = true; q.tg.off = false; }
          q.at = (q.at + q.v * c.dt) % 1; const y = (top + 3) + q.at * .5 * R; q.g.position.set(q.x + Math.sin(t * .5 + q.z) * 2, way * y, way * q.z); q.g.scale.setScalar(.75 + .25 * Math.sin(t * 2 + q.x));
          if (m.inside && m.air && t > wait && Math.abs(m.x - q.g.position.x) < 2.6 && Math.abs(m.z - q.g.position.z) < 2.6 && Math.abs(m.y - q.g.position.y - 2) < 2.4) { wait = t + .5; c.launch(12); pop(q); }
        }
        bell.rotation.y = t * .1; if (t > zap) { zap = t + .12; for (const o of bolts) { const a = o.geometry.attributes.position, ang = c.rng() * TAU; o.visible = c.rng() < .35; for (let i = 0; i < 10; i++) { const k = i / 9, d = 5 + k * 34; a.setXYZ(i, Math.cos(ang) * d + (c.rng() - .5) * 7, 14 + k * R * .78, Math.sin(ang) * d + (c.rng() - .5) * 7); } a.needsUpdate = true; } }
        pods.forEach((o, i) => o.scale.setScalar(.85 + .5 * beat * beat * (i % 3 ? 1 : .5)));
        const l = m.local; if (!m.inside) {
          if (m.onFloor && t > hurtAt && pools.some(p => Math.hypot(l.x - p.x, l.z - p.z) < 2.4 && Math.abs(l.y - (p.y - p.r)) < 2.5)) { hurtAt = t + .6; c.hurt(3); c.sound('pop', null, { v: .6 }); }
          for (const g of geysers) { const on = (t + g.off) % 4.2 < 1.2; g.o.visible = on; if (on && Math.hypot(l.x - g.x, l.z - g.z) < 2 && t > hurtAt) { hurtAt = t + .7; c.hurt(8); c.launch(6); c.sound('hiss', null, { v: .9 }); } }
        }
        for (const q of vents) { const k = (t + q.t) % 5; const on = k < 1.4; q.o.material.opacity = on ? .5 * Math.sin(k / 1.4 * Math.PI) : 0; q.o.scale.y = .4 + k; if (on && !q.was && !m.inside && dist3(q.p, l.x, l.y, l.z) < 16) { c.sound('hiss', null, { v: .6 }); c.shake(.3); } q.was = on; }
      },
    };
  },
};
// ---------------------------------------------------------------- EARTH
const ISLES = [[.42, -.07, 0, .1], [.14, -.14, .4, .11], [-.34, -.08, .3, .09], [-.45, -.28, -.12, .12], [-.1, -.38, -.48, .1], [.34, -.32, -.36, .08], [.42, -.52, .22, .1]];
const earth = {
  key: 'earth', name: 'The Sunken Pangaea Terrarium', place: 'under the Kola Superdeep Borehole', site: [69.396, 30.609], difficulty: 3,
  theme: { rock: '#5c5048', rock2: '#241c18', vein: '#6affb0', fog: '#0e1608', dens: .0036, amb: '#2a3420', light: '#ffc860', lightI: 2, reach: 115 },
  strata: [
    { name: 'Granite crust', to: 55, hard: 1, temp: 24, atm: 1, color: '#6a5c52', story: 'A borehole casing runs beside you. The stencil says 12 262 M, and stops.' },
    { name: 'Magma veins', to: 115, hard: 2, temp: 420, atm: 8, hazard: 'heat', color: '#5a2a1c', story: 'Red in the walls. The lift cages here melted where they stood.' },
    { name: 'Crushing mantle pockets', to: 175, hard: 3.5, temp: 610, atm: 34, hazard: 'pressure', color: '#3c4228', story: 'The ground shifts. It has been doing that for some time.' },
    { name: 'Fossilised bedrock', to: 235, hard: 5, temp: 180, atm: 40, color: '#8a7a5c', story: 'Ferns in the stone, and the print of something with far too many ribs. This was all one land, once.' },
  ],
  chamber: { R: 160, gravity: 4.5, floor: -.72, heart: { r: 16, style: 'molten', color: '#ffb428', spin: .08 } },
  seal: {
    name: 'Geode-iron vault door', open: 'inward', color: '#4c4a58', engraving: 'PANGAEA · LEAVE IT SLEEPING',
    stages: [{ type: 'nodes', label: 'crystal lock', goal: 'Shatter the crystal lock nodes', n: 5, hp: 390, r: .64, color: '#a8e8ff' }],
  },
  vault: { count: 5, kinds: ['rail', 'rocket', 'hitscan', 'blade', 'nova'], plinth: 'salt', on: [0] },
  reverb: 'cavernous', footstep: 'grass', descent: { radius: 5.5, slope: 23 },
  platforms: [
    { shape: 'island', at: [0, -.5, 0], r: .17, h: 4, color: '#5a5448' },          // 0: the temple island, straight under the inner sun
    bridge(160, 58, '#4a443c', 4.5),
    ...ISLES.map(([x, y, z, r]) => ({ shape: 'island', at: [x, y, z], r, h: 3, color: '#3c3830' })),          // basalt afloat
    { shape: 'steps', from: [.32, -.08, .1], to: [.19, -.12, .3], n: 4, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [.05, -.12, .42], to: [-.25, -.09, .34], n: 6, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [-.38, -.11, .2], to: [-.45, -.25, -.02], n: 8, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [-.4, -.31, -.22], to: [-.18, -.37, -.42], n: 6, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [-.38, -.34, -.06], to: [-.15, -.48, -.02], n: 7, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [.14, -.53, .08], to: [.34, -.53, .2], n: 5, r: 3.5, color: '#4a443c' },
    { shape: 'steps', from: [.44, -.55, .14], to: [.34, -.69, -.06], n: 8, r: 4, color: '#4a443c' },
    { shape: 'disc', at: [0, -.72, 0], r: .62, h: 3, color: '#3a4a28' },          // the sea bed
  ],
  props: [
    { kit: 'column', where: 'floor', n: 26, size: [12, 46], color: '#bfffe8', glow: .6, solid: true },          // quartz spires
    { kit: 'prism', where: 'shell', n: 180, size: [4, 22], color: '#80e8c0', glow: .35 },
    { kit: 'spike', where: 'shell', n: 130, size: [4, 18], color: '#4a4650' },          // iron crystal
    { kit: 'mushroom', where: 'floor', n: 70, size: [1.5, 7], color: '#4aff80', glow: .5 },
    { kit: 'rock', where: 'floor', n: 100, size: [.8, 4], color: '#6a6050' },
  ],
  twists: [
    { use: 'windloop', radius: .66, width: 13, height: .07, speed: 11 },          // the pull round the magnetic equator
    { use: 'particles', kind: 'spores', n: 550, speed: .7, color: '#c8ffb0' },
    { use: 'heartbeat', bpm: 6, depth: .06, sound: 'hum' },
  ],
  story: { mouth: 'An old borehole, capped and rusted. The cap is off.', enter: 'A world inside the world: a sea, floating islands, water falling upward, and a small gold sun in the middle of it all.' },
  sounds: {
    amb: { prompt: 'Huge warm underground lost world: distant waterfalls, soft ocean lapping, strange prehistoric insect chirps, deep magnetic hum, lush, no music', sec: 20, loop: true, lufs: -26 },
    boom: { prompt: 'Colossal iron and crystal vault door unlocking: crystals shattering, magnetic coils powering down with a whine, massive metal slab groaning open, deep boom', sec: 6.5 },
    quake: { prompt: 'Underground mini earthquake: deep tectonic rumble, rock grinding, loose pebbles raining down, then settling', sec: 4 },
    manta: { prompt: 'Gentle haunting song of a giant glowing sky manta, long soft whale-like call echoing in a vast cavern', sec: 4.5, lufs: -26 },
    hum: { prompt: 'Single slow deep magnetic pulse, resonant low bass thrum with a faint crystalline ring', sec: 2.5, lufs: -28 },
  },
  custom(c) {
    const T = c.THREE, R = c.R, V = T.Vector3, m = c.me, bed = c.floor + 1.5, sea = c.floor + 4.6;
    // the ancient ocean, on the floor and on its twin overhead
    const water = c.mat('#1a8a90', { glow: .2, grain: 1.2, alpha: .5, side: T.DoubleSide }), rs = Math.sqrt(R * R - sea * sea) * .985;
    const seas = [1, -1].map(k => { const o = put(c, new T.CircleGeometry(rs, 72), water, 0, k * sea, 0); o.rotation.x = -Math.PI / 2; return o; });
    // giant ferns draped over every island
    const frond = new T.PlaneGeometry(1.6, 8, 1, 8), fp = frond.attributes.position; for (let i = 0; i < fp.count; i++) { const k = (fp.getY(i) + 4) / 8; fp.setXYZ(i, fp.getX(i) * (1 - k * .9), k * 6 - k * k * 3.2, k * 7); } frond.computeVertexNormals();
    const spots = []; for (const [x, y, z, r] of ISLES) for (const k of [1, -1]) for (let j = 0; j < 5; j++) { const a = c.rng() * TAU, d = r * R * rnd(c, .35, .9); spots.push([x * R + Math.cos(a) * d, k * (y * R + 1.5), k * z * R + Math.sin(a) * d, k]); }
    const ferns = new T.InstancedMesh(frond, c.mat('#5ae878', { glow: .35, grain: .7, side: T.DoubleSide }), spots.length * 7), M4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new V(), p = new V(); let n = 0;
    for (const [x, y, z, k] of spots) { const size = rnd(c, .5, 1.3); for (let f = 0; f < 7; f++) ferns.setMatrixAt(n++, M4.compose(p.set(x, y, z), q.setFromEuler(e.set(k < 0 ? Math.PI : 0, f / 7 * TAU + c.rng(), 0)), s.setScalar(size))); } ferns.frustumCulled = false; c.content.add(ferns);
    // waterfalls that pour up towards the middle
    const falls = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU + .5, d = R * .5; return cloud(c, 260, '#a8f0ff', 1.1, .65, (k, P) => P.set([Math.cos(a) * d + (c.rng() - .5) * 7, sea + c.rng() * (-sea - 10), Math.sin(a) * d + (c.rng() - .5) * 7], k * 3)); });
    // god-rays from the inner sun through the mist
    const rays = new T.Group(), rayM = glow(c, '#ffd070', .075); for (let i = 0; i < 14; i++) { const o = put(c, new T.ConeGeometry(rnd(c, 4, 11), R * .85, 12, 1, true).translate(0, -R * .425, 0), rayM, 0, 0, 0, rays); o.rotation.set(rnd(c, 0, TAU), rnd(c, 0, TAU), rnd(c, 0, TAU)); } c.content.add(rays);
    // sky-mantas round the magnetic equator
    const wing = new T.BufferGeometry(); wing.setAttribute('position', new T.Float32BufferAttribute([0, 0, 5, 10, 0, -2, 0, 0, -4], 3));
    const tail = new T.CylinderGeometry(.04, .25, 9, 5).rotateX(Math.PI / 2).translate(0, 0, -8);
    const mantas = Array.from({ length: 5 }, (_, i) => { const g = new T.Group(), mat = glow(c, ['#60ffd8', '#80c8ff', '#c0ffa0'][i % 3], .55), l = put(c, wing, mat, 0, 0, 0, g), r = put(c, wing, mat, 0, 0, 0, g); r.scale.x = -1; put(c, tail, mat, 0, 0, 0, g); c.content.add(g); return { g, l, r, a: i / 5 * TAU, d: rnd(c, .5, .74) * R, y: rnd(c, -10, 10), w: rnd(c, .045, .08) }; });
    // repair gear left on the temple island
    const kits = [1, -1].map(k => ({ o: put(c, new T.BoxGeometry(1.4, 1.4, 1.4), glow(c, '#50ff80', .9), k * .11 * R, -.5 * R + 3.6, k * .05 * R), back: 0 }));
    // the temple itself: columns round the pedestal
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + .31, d = .15 * R; put(c, new T.CylinderGeometry(.9, 1.1, 11, 8), c.mat('#a89c80', { grain: 1, vein: .4, veinC: '#6affb0' }), Math.cos(a) * d, -.5 * R + 7.5, Math.sin(a) * d); }
    // the geomagnetic coils round the door
    const coils = [7.2, 8.6, 10].map((r, i) => { const o = put(c, new T.TorusGeometry(r - 1, .45, 8, 48), c.mat('#c08850', { glow: .35, grain: .9 }), R + 7 + i * 1.6, 0, 0); o.rotation.y = Math.PI / 2; return o; });
    // the way down: dead lift shafts and drill rigs
    const rust = c.mat('#7a4028', { grain: 1, vein: .3, veinC: '#ff8030' });
    for (const [i, t] of c.along([0, 1, 2], 13).entries()) { const g = new T.Group(), r = t.r * .9; g.position.set(t.x, t.y, t.z); along(c, g, t); for (const [x, y, w, h] of [[-r * .8, 0, .35, r * 1.5], [r * .8, 0, .35, r * 1.5], [0, r * .75, r * 1.7, .35]]) put(c, new T.BoxGeometry(w, h, .35), rust, x, y, 0, g); if (i % 3 === 0) { put(c, new T.BoxGeometry(.18, .18, 14), rust, r * .55, r * .3, 7, g); put(c, new T.BoxGeometry(.18, .18, 14), rust, -r * .55, r * .3, 7, g); put(c, new T.ConeGeometry(.7, 2.4, 8), rust, r * .65, -r * .6, 0, g); } c.fixed.add(g); }
    let quake = 6, shaking = 0, told = false, woke = false, compass = false, sing = 4, deepSaid = false;
    return {
      update() {
        const t = c.t;
        for (const o of seas) o.position.y = Math.sign(o.position.y) * sea + Math.sin(t * .7) * .25;
        if (m.inside && m.onFloor && Math.abs(Math.abs(m.y) - bed) < 1.5) c.slow(.82);          // wading
        for (const f of falls) { const a = f.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) + c.dt * (14 + i % 7); if (y > -10) y = sea; a.setY(i, y); } a.needsUpdate = true; }
        rays.rotation.y = t * .03; rays.rotation.x = Math.sin(t * .05) * .2; rayM.opacity = .06 + .025 * Math.sin(t * .4);
        for (const q2 of mantas) { const a = q2.a + t * q2.w, f = Math.sin(t * 1.4 + q2.a * 3) * .45; q2.g.position.set(Math.cos(a) * q2.d, q2.y + Math.sin(t * .3 + q2.a) * 5, Math.sin(a) * q2.d); q2.g.rotation.y = -a; q2.l.rotation.z = f; q2.r.rotation.z = -f; }
        if (m.inside && t > sing) { sing = t + rnd(c, 9, 17); c.sound('manta', mantas[Math.floor(c.rng() * 5)].g.position, { v: .9, ref: 90 }); }
        if (m.inside && m.air && Math.abs(m.y) < 14 && Math.hypot(m.x, m.z) > 24) { c.gravity(.2); c.roll(Math.sin(t * 1.9) * .1 + Math.sin(t * .7) * .08); if (!compass) { compass = true; c.toast('The magnetic equator', 'The compass spins. You weigh next to nothing here.'); } }
        for (const k of kits) { k.o.visible = t > k.back; k.o.rotation.y = t; if (k.o.visible && m.inside && dist3(k.o.position, m.x, m.y + 1, m.z) < 2.8) { k.back = t + 45; c.heal(45); c.toast('Repair gear', 'Patched up.'); } }
        for (const [i, o] of coils.entries()) o.rotation.x = t * (i % 2 ? -1 : 1) * (c.stagesLeft() ? 1.4 : .15);
        const l = m.local;
        if (!woke && c.stagesLeft() && !m.inside && Math.hypot(l.x - (R + 26), l.z) < 22 && Math.abs(m.y) < 14) { woke = true; c.wake(3, { x: R + 40, y: -3, z: 0 }); c.sound('quake', null, { v: 1 }); c.toast('The door is humming', 'And something on this side of it has woken up.'); }
        if (!m.inside) { if (t > quake) { quake = t + rnd(c, 13, 22); shaking = t + 2.6; c.sound('quake', null, { v: .95 }); if (!told) { told = true; c.toast('Tectonic fault', 'A small quake. Probably a small one.'); } } if (t < shaking) { const k = shaking - t; c.shake(.7 * k); c.roll(Math.sin(t * 31) * .012 * k); } }
      },
    };
  },
};
export default [sun, venus, earth];
