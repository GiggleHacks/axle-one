// stars.js v1.0 - cores of the worlds of other stars: Proxima b and the seven of TRAPPIST-1. Here the heart is big: a little world of its own in the middle of the hollow, and you walk round it. The format is in ../README.md
import { TAU, amb, snd, sphere, mesh, glow, many, dots, clock, stand, spread, near } from './bits.js';
const V = (x, a) => new x.THREE.Vector3(...a);
const rim = (color, n = 90, glow = .3, size = [4, 16], kit = 'prism') => ({ kit, where: 'shell', n, size, color, glow });
// ================================================================ Proxima b: somebody left the machines on
const proximab = {
  key: 'proximab', name: 'The Last Arcade', place: 'under the flare-burnt plains', site: [6, 24], difficulty: 3,
  theme: { rock: '#2c1840', rock2: '#0c0818', vein: '#ff3fd0', fog: '#0a0416', dens: .0034, amb: '#341a4c', light: '#ffb8f4', lightI: 1.15, reach: 120 },
  strata: [
    { name: 'Flare-baked crust', to: 60, hard: 1.5, temp: 40, atm: .8, color: '#9a5a48', story: 'Its star burns this ground clean every few weeks. Whoever lived here went down.' },
    { name: 'Ticket drifts', to: 115, hard: 2.5, temp: 12, atm: 1, color: '#6a3f78', story: 'The rock is full of paper. Tickets. Millions of tickets.' },
    { name: 'Cable roots', to: 180, hard: 4, temp: 24, atm: 1, color: '#2f2350', story: 'Something hums behind the wall, and it hums in tune.' },
  ],
  chamber: { R: 120, gravity: 3, heart: { r: 28, style: 'mirror', color: '#ff7ae0', spin: .1 } },
  seal: { name: 'Coin gate', open: 'iris', color: '#3a2050', engraving: 'INSERT COIN', stages: [{ type: 'nodes', label: 'coin slot', goal: 'Pay with bullets: hit the coin slots', n: 3, hp: 300, r: .5, color: '#ffd23f' }] },
  vault: { count: 5, kinds: ['nuke', 'beam', 'slam'], plinth: 'glass', ring: { r: .3, y: .05 } }, reverb: 'cavernous', footstep: 'metal',
  platforms: [{ shape: 'disc', at: [.42, .2, .1], r: .07, h: 2, style: 'glass', color: '#3fe8ff', move: { type: 'orbit', speed: .12 } }, { shape: 'disc', at: [-.4, -.2, .3], r: .07, h: 2, style: 'glass', color: '#ff4fd8', move: { type: 'orbit', speed: -.1 } }, { shape: 'disc', at: [.05, .52, -.2], r: .08, h: 2, style: 'glass', color: '#ffe04a' }],
  props: [rim('#ff3fd0', 90, .6), rim('#30e0ff', 90, .6), { kit: 'torus', where: 'volume', n: 40, size: [1.5, 5], color: '#ffe04a', glow: .9 }],
  twists: [{ use: 'heartbeat', bpm: 118, depth: .22 }, { use: 'particles', kind: 'sparks', n: 400, speed: .6, dir: [0, 1, 0], color: '#ff9cf0', size: 1.4 }],
  story: { mouth: 'Down there somebody is playing.', enter: 'An arcade the size of a hill. Touch the bumpers. Everything here counts points.' },
  sounds: {
    amb: amb('Huge abandoned underground arcade hall, dozens of old arcade machines blipping and chirping far away, deep electric hum, dreamy echo, no melody, no voices'),
    boom: snd('Giant pinball machine starting up: relays clacking, rising electric whine, a heavy steel gate springing open with a bell', 5),
    bump: snd('Pinball bumper hit hard: punchy springy electric thwack with a bright bell ding', .9, -20), jackpot: snd('Pinball jackpot: cascade of bells, rising electronic arpeggio, coins pouring out of a machine, triumphant', 4, -20),
  },
  custom: x => {
    const T = x.THREE, r = x.rng, H = 28, B = spread(14).map((d, i) => ({ ...stand(x, d, H), c: ['#ff3fd0', '#30e0ff', '#ffe04a', '#7aff5a'][i % 4], k: 0 }));
    for (const b of B) { const g = b.g = new T.Group(); g.position.set(...b.p); g.quaternion.copy(b.q); x.content.add(g); mesh(x, new T.CylinderGeometry(1.7, 2.3, 1.6, 24), x.mat('#20142c', { glow: .05 }), [0, .8, 0], g); b.cap = mesh(x, new T.SphereGeometry(2.1, 24, 10, 0, TAU, 0, Math.PI / 2), x.mat(b.c, { glow: .9, grain: .1 }), [0, 1.6, 0], g); b.ring = mesh(x, new T.TorusGeometry(2.5, .16, 8, 40).rotateX(Math.PI / 2), glow(x, b.c, .9), [0, 1.5, 0], g); }
    const cab = spread(46).filter(d => !B.some(b => b.n.distanceTo(V(x, d)) < .22)).map(d => ({ ...stand(x, d, H + 1.5, r() * TAU), c: ['#30304c', '#4c2040', '#1c3c4c'][r() * 3 | 0] })); many(x, new T.BoxGeometry(1.5, 3, 1.3), x.mat('#3a3050', { grain: .2 }), cab); const scr = cab.map(o => ({ q: o.q, p: V(x, o.p).add(new T.Vector3(0, .55, .67).applyQuaternion(o.q)).toArray(), c: ['#48ffd0', '#ff6ae0', '#ffe860', '#6a9cff'][r() * 4 | 0] })); const S = many(x, new T.PlaneGeometry(1.15, .95), new T.MeshBasicMaterial({ side: T.DoubleSide }), scr);
    const lanes = Array.from({ length: 6 }, (_, i) => { const o = mesh(x, new T.TorusGeometry(52 + i * 8, .5, 6, 140), glow(x, ['#ff3fd0', '#30e0ff', '#ffe04a'][i % 3], .5), null); o.rotation.set(i * 1.1, i * .7, 0); return o; });
    const ball = mesh(x, new T.SphereGeometry(3.4, 32, 20), x.mat('#e8ecff', { glow: .25, grain: .05 }), null), aura = mesh(x, new T.SphereGeometry(4, 20, 12), glow(x, '#c8d8ff', .12), null); let pts = 0, chain = 0, last = -9, told = 0, win = -9;
    const score = n => { chain = x.t - last < 4 ? chain + 1 : 1; last = x.t; const was = pts; pts += n * chain; if (Math.floor(pts / 5000) > Math.floor(was / 5000)) { win = x.t; x.sound('jackpot', null, { v: 1 }); x.heal(100); x.toast('JACKPOT', `${pts.toLocaleString('en')} points`); } else if (x.t - told > 1.2) { told = x.t; x.toast(`${pts.toLocaleString('en')} points`, chain > 1 ? `${chain} in a row` : ''); } };
    return { shot(s) { if (s.tag === 'heart' && x.t - last > .4) { score(50); x.sound('bump', null, { v: .5, rate: 1.4 }); } }, update() {
      const m = x.me; for (const b of B) { b.k = Math.max(0, b.k - x.dt * 3); b.cap.material.uniforms.uGlow.value = .7 + 2.5 * b.k; b.ring.scale.setScalar(1 + b.k * .5); if (m.inside && b.k < .2 && near(m, b.p, 3.9)) { b.k = 1; x.sound('bump', b.g.position, { v: 1, rate: 1 + Math.min(8, chain) * .09, vary: 0 }); x.launch(7 + r() * 3); const d = new T.Vector3(m.x, m.y, m.z).sub(b.g.position).normalize().multiplyScalar(.7); x.push(d.x, d.y, d.z); x.shake(.8); score(100); } }
      const a = x.t * .55; ball.position.set(Math.cos(a) * 34, Math.sin(a * 1.31) * 14, Math.sin(a) * 34).setLength(32.2); aura.position.copy(ball.position); ball.rotation.x = -a * 9; if (m.inside && near(m, ball.position.toArray(), 5) && x.t - last > .5) { x.launch(13); x.shake(2); x.sound('bump', null, { v: 1, rate: .6 }); score(500); }
      lanes.forEach((o, i) => { o.rotation.z += x.dt * (.2 + i * .06); o.material.opacity = .3 + .3 * Math.max(0, Math.sin(x.t * 6.2 + i)); }); S.material.color.setScalar(.75 + .25 * Math.sin(x.t * 17)); if (x.t - win < 4) { x.flare(1.6 + Math.sin(x.t * 30)); x.light(1.5); }
    } };
  },
};
// ================================================================ TRAPPIST-1 b: do not wake the baby
const t1b = {
  key: 't1b', name: "The Dragon's Egg", place: 'under the bare lava plain', site: [-12, 30], difficulty: 5,
  theme: { rock: '#3a1c14', rock2: '#120808', vein: '#ff5a18', fog: '#140503', dens: .0038, amb: '#3a1810', light: '#ffa050', lightI: 1.0, reach: 115 },
  strata: [
    { name: 'Cracked basalt', to: 60, hard: 2, temp: 230, atm: 0, color: '#4a3a34', story: 'No air, no wind, and still there are claw marks on the rock.' },
    { name: 'Nesting ash', to: 120, hard: 3, temp: 320, atm: 0, hazard: 'heat', color: '#6a4a38', story: 'Warm ash, heaped up on purpose. This is a nest.' },
    { name: 'Vertebra tunnels', to: 185, hard: 4, temp: 480, atm: .1, hazard: 'heat', color: '#8a6a50', story: 'What you took for a layer of pale stone has ribs.' },
    { name: 'The hot straw', to: 250, hard: 5.5, temp: 760, atm: .4, hazard: 'heat', color: '#a83c14' },
  ],
  chamber: { R: 135, gravity: 5, heart: { r: 26, style: 'molten', color: '#ff6a18', spin: .02 } },
  seal: { name: 'The mother\'s jaw', open: 'collapse', color: '#c8b090', engraving: 'SHE IS ONLY SLEEPING', stages: [{ type: 'nodes', label: 'fang', goal: 'Break the four fangs', n: 4, hp: 420, r: .6, color: '#fff0d0' }] },
  vault: { count: 6, kinds: ['drill', 'nuke', 'slam'], plinth: 'anvil', ring: { r: .3, y: .1 } }, reverb: 'cavernous', footstep: 'rock',
  platforms: [{ shape: 'island', at: [.46, .1, .2], r: .09, h: 4, color: '#5a3424' }, { shape: 'island', at: [-.44, .2, -.22], r: .1, h: 4, color: '#5a3424' }, { shape: 'island', at: [0, -.5, .24], r: .1, h: 4, color: '#5a3424' }],
  props: [rim('#ff5a18', 60, .5, [5, 22], 'spike'), rim('#2a1410', 200, 0, [6, 26], 'spike'), { kit: 'rock', where: 'shell', n: 120, size: [4, 14], color: '#4a2a1c' }],
  twists: [{ use: 'heartbeat', bpm: 34, depth: .45, sound: 'heart' }, { use: 'particles', kind: 'sparks', n: 700, speed: 1.1, dir: [0, 1, 0], color: '#ffb060', size: 1.5 }],
  story: { mouth: 'Go down softly.', enter: 'An egg as big as a cathedral, and what is left of the mother curled around it. Something inside it knocks.' },
  sounds: {
    amb: amb('Inside a gigantic dragon nest: low rumbling lava far below, slow hot breathing air, faint crackling embers, ominous and warm, no melody'),
    boom: snd('Enormous dragon jaw bones cracking open: four huge fangs snapping, heavy bone collapse, deep dusty boom', 6), heart: snd('One huge slow heartbeat heard through a thick shell, deep double thump', 1.6, -26),
    roar: snd('Newborn dragon roar from inside an egg, muffled and then piercing, huge resonance, rocks trembling', 4, -19), knock: snd('Something big knocking from inside a thick stone eggshell, three dull cracks', 2, -22),
  },
  custom: x => {
    const T = x.THREE, H = 26, r = x.rng, egg = new T.Group(); x.content.add(egg);
    const scale = new T.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2), skin = many(x, scale, x.mat('#5a1c14', { glow: .04, grain: .7, vein: .5, veinC: '#ff8a30' }), spread(520).map(d => ({ ...stand(x, d, H - .35, r() * 6), s: [1.75, .75 + r() * .3, 1.75] })), egg);
    // the mother: a spine that winds round the egg from the wall to the skull, every bone of it with ribs
    const at = u => { const a = u * TAU * 1.9, l = 44 + 50 * (1 - u) ** 1.2, y = Math.sin(u * 5.2) * 34; return new T.Vector3(Math.cos(a) * l, y, Math.sin(a) * l); }, bone = '#d8c4a0', L = [], ribs = []; for (let i = 0; i < 74; i++) { const u = i / 73, p = at(u), t = at(Math.min(1, u + .01)).sub(at(Math.max(0, u - .01))).normalize(), out = p.clone().normalize(), side = new T.Vector3().crossVectors(t, out).normalize(), up = new T.Vector3().crossVectors(side, t), q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(side, up, t)), k = .5 + 1.3 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** .6; L.push({ p: p.toArray(), q, s: k }); if (u > .18 && u < .8 && i % 2) for (const s of [-1, 1]) ribs.push({ p: p.toArray(), q: q.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(0, s > 0 ? 0 : Math.PI, 0))), s: k * 1.05 }); }
    const vert = new T.CylinderGeometry(1.5, 1.8, 2.7, 9).rotateX(Math.PI / 2); many(x, vert, x.mat(bone, { grain: .8 }), L); many(x, new T.ConeGeometry(.7, 5, 6).translate(0, 3, 0), x.mat(bone, { grain: .8 }), L); many(x, new T.TorusGeometry(8, .55, 6, 20, 2.3).rotateZ(-2.1).translate(0, -8, 0), x.mat(bone, { grain: .8 }), ribs);
    const sk = new T.Group(), sp = at(1), bm = x.mat('#e4d2ae', { grain: .8 }); sk.position.copy(sp); x.content.add(sk); sk.scale.setScalar(1.7); mesh(x, new T.SphereGeometry(4, 20, 14).scale(1, .75, 1.15), bm, null, sk); mesh(x, new T.BoxGeometry(4.2, 2, 8.5).translate(0, -.5, 6.5), bm, null, sk); mesh(x, new T.BoxGeometry(3.6, .9, 9).translate(0, 0, 5.5), bm, [0, -3, .6], sk).rotation.x = .28; for (const s of [-1, 1]) { mesh(x, new T.ConeGeometry(.9, 8, 8).translate(0, 4, 0), bm, [s * 2.6, 2, -2], sk).rotation.set(-1.1, 0, -s * .4); for (let i = 0; i < 6; i++) mesh(x, new T.ConeGeometry(.35, 1.7, 6).rotateX(Math.PI), bm, [s * 1.9, -2, 3.6 + i * 1.3], sk); }
    const eyes = [-1, 1].map(s => mesh(x, new T.SphereGeometry(.8, 14, 10), glow(x, '#ffb020', .15), [s * 2.7, .7, 2.6], sk)); let mad = 0, wait = 0; const look = new T.Vector3(), M4 = new T.Matrix4(), q = new T.Quaternion(); const knock = clock(x, 14, 26, r, () => { x.sound('knock', null, { v: .8 }); x.shake(.9); });
    return { shot(s) { if (s.tag !== 'heart' || x.t < wait) return; wait = x.t + 9; mad = 1; x.sound('roar', null, { v: 1 }); x.shake(4); x.flare(2.2); x.launch(5); x.wake(2, new T.Vector3(x.me.x, x.me.y, x.me.z)); x.toast('It is awake', 'And it did not like that.'); }, update() {
      if (x.me.inside) knock(); mad = Math.max(0, mad - x.dt / 7); const w = Math.sin(x.t * (3 + mad * 20)) * (.004 + .02 * mad); egg.rotation.set(w, 0, w * .7); skin.material.uniforms.uGlow.value = .04 + mad * .8; for (const e of eyes) e.material.opacity = .15 + .8 * mad + .05 * Math.sin(x.t * 2);
      look.set(x.me.x, x.me.y, x.me.z).sub(sp); M4.lookAt(look, new T.Vector3(), sp.clone().normalize()); q.setFromRotationMatrix(M4); sk.quaternion.slerp(q, Math.min(1, x.dt * (x.me.inside ? .5 + mad * 2 : 0)));
    } };
  },
};
// ================================================================ TRAPPIST-1 c: sweet, and watched
const t1c = {
  key: 't1c', name: 'The Golden Hive', place: 'under the ochre storms', site: [18, -40], difficulty: 4,
  theme: { rock: '#8a5a18', rock2: '#3a2208', vein: '#ffd050', fog: '#1c0f02', dens: .0036, amb: '#5a3a10', light: '#ffd070', lightI: 0.8, reach: 125 },
  strata: [
    { name: 'Ochre dust', to: 60, hard: 1.5, temp: 107, atm: .1, color: '#b88a50', story: 'The dust is soft, yellow and a little sticky.' },
    { name: 'Wax seams', to: 120, hard: 2, temp: 60, atm: .4, color: '#c89838', story: 'This is not rock. It is wax, and it is warm.' },
    { name: 'Six-sided galleries', to: 190, hard: 3.5, temp: 38, atm: 1, color: '#a06c18', story: 'Every hollow has six sides. Every one is the same size. Somebody measured.' },
  ],
  chamber: { R: 140, gravity: 3.4, heart: { r: 24, style: 'molten', color: '#ffb41e', spin: .04 } },
  seal: { name: 'Wax cap', open: 'collapse', color: '#d8a030', engraving: 'WIPE YOUR FEET', stages: [{ type: 'wall', label: 'wax', goal: 'Melt or blast through the wax cap', hp: 1500, bullets: 1, boost: 2 }] },
  vault: { count: 6, kinds: ['beam', 'mole', 'drill'], plinth: 'glass', ring: { r: .27, y: -.05 } }, reverb: 'cathedral', footstep: 'mud',
  platforms: [{ shape: 'disc', at: [.4, .3, 0], r: .1, h: 3, color: '#e0a030' }, { shape: 'disc', at: [-.3, -.35, .3], r: .1, h: 3, color: '#e0a030' }, { shape: 'disc', at: [-.1, .3, -.48], r: .09, h: 3, color: '#e0a030' }, { shape: 'ring', at: [0, 0, 0], r0: .56, r1: .62, h: 2, color: '#ffc850', style: 'glass', move: { type: 'spin', speed: .06 } }],
  props: [{ kit: 'bulb', where: 'shell', n: 70, size: [4, 14], color: '#ffc030', glow: .55 }],
  twists: [{ use: 'particles', kind: 'spores', n: 600, speed: .3, color: '#ffe090', size: 1.5 }],
  story: { mouth: 'It smells of honey.', enter: 'A hive for bees made of light. Stand still and they mend you. Shoot the honey and they remember it.' },
  sounds: {
    amb: amb('Inside a gigantic glowing beehive: thousands of bees humming in warm harmony, soft honey drips, resonant golden drone, calm, no melody'), boom: snd('Thick wall of wax tearing and collapsing, sticky crunch, warm air rushing out, deep soft boom', 5),
    swarm: snd('Furious swarm of large bees attacking, loud aggressive buzzing circling close around the listener', 4, -20), mend: snd('Tiny warm magical shimmer with soft buzzing wings, healing, gentle rising chime', 2, -26),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, hex = new T.CylinderGeometry(6.6, 6.6, 9, 6, 1, true), D = spread(330), cells = D.map(d => stand(x, d, R - 2.5)); many(x, hex, x.mat('#c88a20', { glow: .12, grain: .4, side: T.DoubleSide }), cells); many(x, new T.CylinderGeometry(6, 6, 1, 6), x.mat('#ffb828', { glow: .8, alpha: .85, grain: .15 }), cells.filter(() => r() < .42).map(o => ({ ...o, p: V(x, o.p).setLength(R - 3 - r() * 2).toArray() })));
    const comb = many(x, new T.CylinderGeometry(2.15, 2.15, 1.1, 6, 1, true), x.mat('#ffcf60', { glow: .25, side: T.DoubleSide }), spread(250).map(d => stand(x, d, 24.1))); const drips = many(x, new T.CylinderGeometry(.22, .7, 1, 8), x.mat('#ffc030', { glow: .9, alpha: .8 }), spread(40).map(d => ({ ...stand(x, d, 40 + r() * 60), s: [1, 14 + r() * 40, 1] })));
    const n = 90, B = Array.from({ length: n }, () => ({ d: V(x, sphere(r)).normalize(), p: V(x, sphere(r)).multiplyScalar(60), s: r() * 9, w: .5 + r() })), body = many(x, new T.SphereGeometry(.34, 8, 6).scale(1, .8, 1.6), new T.MeshBasicMaterial({ color: '#ffd860' }), B.map(b => ({ p: b.p.toArray() }))), halo = many(x, new T.SphereGeometry(1, 12, 8), glow(x, '#ffc040', .16), B.map(b => ({ p: b.p.toArray() }))), M = new T.Matrix4(), to = new T.Vector3(), me = new T.Vector3(); let mad = 0, still = 0, wait = 0, hum = 0;
    return { shot(s) { if (s.tag === 'heart') { if (mad <= 0) { x.sound('swarm', null, { v: 1 }); x.toast('You shot the honey', 'Run. Or fly.'); } mad = 9; } }, update() {
      const m = x.me; me.set(m.x, m.y, m.z); mad = Math.max(0, mad - x.dt); still = m.inside && m.speed < .6 && !x.firing ? still + x.dt : 0; const care = still > 1.5 && !mad, hot = mad > 0 && m.inside; if (care) { x.heal(6 * x.dt); if (x.t > hum) { hum = x.t + 2.4; x.sound('mend', null, { v: .7 }); } }
      if (hot && m.speed < 14) x.drain(4); B.forEach((b, i) => { const a = x.t * b.w + b.s; if (hot || (care && i < 34)) to.copy(me).add(me.clone().normalize().multiplyScalar(1.2)).add(new T.Vector3(Math.sin(a * 3), Math.cos(a * 2.3), Math.sin(a * 2.7 + 1)).multiplyScalar(hot ? 2.2 : 1.7)); else to.copy(b.d).applyAxisAngle(new T.Vector3(.2, 1, .1).normalize(), a * .25).multiplyScalar(33 + 30 * (.5 + .5 * Math.sin(a * .37 + i))); b.p.lerp(to, Math.min(1, x.dt * (hot ? 2.4 : 1.1))); M.makeTranslation(b.p.x, b.p.y, b.p.z); body.setMatrixAt(i, M); halo.setMatrixAt(i, M); }); body.instanceMatrix.needsUpdate = halo.instanceMatrix.needsUpdate = true; body.material.color.set(hot ? '#ff5020' : '#ffd860'); halo.material.color.set(hot ? '#ff4010' : '#ffc040');
      if (m.onFloor && Math.hypot(m.x, m.y, m.z) < 27 && x.t > wait) x.slow(.35); comb.material.uniforms.uGlow.value = .25 + .1 * Math.sin(x.t); drips.material.uniforms.uGlow.value = .8 + .2 * Math.sin(x.t * 1.4);
    } };
  },
};
// ================================================================ TRAPPIST-1 d: whose room is this
const TOY = ['#e83a30', '#2f78e8', '#ffcf2a', '#34b84c', '#f07ab8', '#f4f0e4'];
const t1d = {
  key: 't1d', name: 'The Toy Room', place: 'under the dusk line', site: [30, 70], difficulty: 2,
  theme: { rock: '#6a7cae', rock2: '#28305a', vein: '#ffd86a', fog: '#10142c', dens: .0028, amb: '#48548a', light: '#fff0d0', lightI: 0.85, reach: 130 },
  strata: [
    { name: 'Grey dust', to: 55, hard: 1, temp: 15, atm: .1, color: '#8c867e', story: 'Ordinary dust. The kind you find under a bed.' },
    { name: 'Lost buttons', to: 105, hard: 2, temp: 18, atm: .6, color: '#8a6a9a', story: 'Buttons, marbles, one sock. All of them are three metres wide.' },
    { name: 'Wallpaper rock', to: 165, hard: 3, temp: 20, atm: 1, color: '#5a78b0', story: 'Little rockets are painted on the rock. In rows.' },
  ],
  chamber: { R: 115, gravity: 3.2, heart: { r: 22, style: 'iron', color: '#e83a30', spin: .05 } },
  seal: { name: 'Bedroom door', open: 'inward', color: '#e8dcc0', engraving: 'KEEP OUT · THIS MEANS YOU', stages: [{ type: 'nodes', label: 'sticker', goal: 'Shoot the three stickers off the door', n: 3, hp: 220, r: .5, color: '#ffcf2a' }] },
  vault: { count: 4, kinds: ['slam', 'mole', 'drill'], plinth: 'salt', ring: { r: .32, y: .06 } }, reverb: 'cathedral', footstep: 'street',
  platforms: [{ shape: 'disc', at: [.5, .02, 0], r: .06, h: 2.5, color: TOY[1], move: { type: 'orbit', speed: .3 } }, { shape: 'disc', at: [-.5, .02, 0], r: .06, h: 2.5, color: TOY[2], move: { type: 'orbit', speed: .3 } }, { shape: 'disc', at: [0, .46, .1], r: .1, h: 5, color: TOY[3] }, { shape: 'disc', at: [.1, -.46, -.1], r: .1, h: 5, color: TOY[4] }],
  props: [{ kit: 'plate', where: 'volume', n: 40, size: [1, 3], color: '#ffd86a', glow: .7 }],
  twists: [{ use: 'particles', kind: 'dust', n: 500, speed: .2, color: '#fff0c8', size: 1.6 }],
  story: { mouth: 'There is a light on under the door.', enter: 'Blocks, a train, a ball. Something very big was very young here. The boxes with the cranks are loaded.' },
  sounds: {
    amb: amb('Giant sleeping nursery at night: faint slow detuned music box fragments far away, soft wooden creaks, warm quiet room tone, dreamlike and slightly eerie'), boom: snd('Gigantic wooden bedroom door creaking open with a huge latch click and a deep soft thud', 5),
    boing: snd('Huge jack in the box springing open: comical giant metal spring boing with a rattling lid', 2, -20), train: snd('Toy steam train whistle, two cheerful toots, giant scale, echoing', 2.2, -24), squeak: snd('Gigantic rubber squeaky toy squeezed once, comical', 1.2, -21),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, H = 22, Y = new T.Vector3(0, 1, 0); for (const [a, c] of [[0, TOY[5]], [Math.PI / 2, TOY[1]], [1.1, TOY[2]]]) { const o = mesh(x, new T.TorusGeometry(H - .5, 1.1, 8, 90), x.mat(c, { grain: .15 }), null); o.rotation.set(a, a * .6, 0); }
    many(x, new T.BoxGeometry(1, 1, 1), x.mat('#ffffff', { grain: .25, vcol: false }), spread(120).map((d, i) => ({ ...stand(x, d, R - 6, r() * 6), s: 7 + r() * 9 }))).material.uniforms.uC.value.set('#7a88c0'); TOY.forEach((c, k) => many(x, new T.BoxGeometry(1, 1, 1), x.mat(c, { grain: .2, glow: .06 }), spread(150).filter((_, i) => i % 6 === k).map(d => ({ ...stand(x, d, R - 14 - r() * 6, r() * 6), s: 4 + r() * 6 })))); TOY.forEach((c, k) => many(x, new T.SphereGeometry(1, 18, 12), x.mat(c, { grain: .08, glow: .1 }), Array.from({ length: 7 }, () => ({ p: V(x, sphere(r)).setLength(58 + r() * 30).toArray(), s: 1 + r() * 2.6 }))));
    // the train goes round and round, and carries whoever jumps on
    const track = many(x, new T.BoxGeometry(5, .5, .9), x.mat('#8a5a30'), Array.from({ length: 110 }, (_, i) => { const a = i / 110 * TAU; return { p: [Math.cos(a) * R * .5, -2.4, Math.sin(a) * R * .5], r: [0, -a, 0] }; })), cars = Array.from({ length: 6 }, (_, i) => { const g = new T.Group(), c = TOY[i % 5]; mesh(x, new T.BoxGeometry(3.4, i ? 2.2 : 3, 5), x.mat(c, { grain: .15 }), [0, .4, 0], g); if (!i) { mesh(x, new T.CylinderGeometry(1.3, 1.3, 4.4, 18).rotateX(Math.PI / 2), x.mat(TOY[2]), [0, .5, 4.2], g); mesh(x, new T.CylinderGeometry(.75, .45, 2.2, 14), x.mat(TOY[0]), [0, 2.6, 5.2], g); mesh(x, new T.SphereGeometry(.6, 12, 8), glow(x, '#fff0b0', 1), [0, .6, 6.5], g); } for (const s of [-1, 1]) for (const z of [-1.5, 1.5]) mesh(x, new T.CylinderGeometry(.9, .9, .5, 16).rotateZ(Math.PI / 2), x.mat('#20242c'), [s * 1.9, -1.1, z], g); x.content.add(g); return g; });
    const jack = spread(9).map((d, i) => { const o = stand(x, d, H, r() * 6), g = new T.Group(); g.position.set(...o.p); g.quaternion.copy(o.q); x.content.add(g); mesh(x, new T.BoxGeometry(3, 2.6, 3), x.mat(TOY[i % 5], { grain: .15 }), [0, 1.3, 0], g); const lid = mesh(x, new T.BoxGeometry(3.1, .25, 3.1).translate(0, 0, 1.5), x.mat(TOY[5]), [0, 2.7, -1.5], g), up = new T.Group(); g.add(up); for (let k = 0; k < 7; k++) mesh(x, new T.TorusGeometry(.8, .1, 6, 20).rotateX(Math.PI / 2), x.mat('#c8ccd4'), [0, k * .16, 0], up); mesh(x, new T.SphereGeometry(1.1, 18, 12), x.mat('#ffe0c0', { grain: .1 }), [0, 1.9, 0], up); mesh(x, new T.SphereGeometry(.35, 12, 8), x.mat('#e83a30', { glow: .5 }), [0, 1.9, 1.1], up); mesh(x, new T.ConeGeometry(.9, 1.8, 14), x.mat(TOY[(i + 2) % 5]), [0, 3.3, 0], up); return { o, g, lid, up, k: 0 }; });
    // the bear on the wall, who watches
    const bear = new T.Group(), bo = stand(x, [.3, .75, -.6], R - 30), fur = x.mat('#a8743c', { grain: .9 }), pale = x.mat('#e0bc88', { grain: .7 }), eye = x.mat('#181410', { glow: .02 }); bear.position.set(...bo.p); x.content.add(bear); for (const [p, s, m] of [[[0, 0, 0], [11, 10, 10], fur], [[-8.5, 8, 0], [4, 4, 2.4], fur], [[8.5, 8, 0], [4, 4, 2.4], fur], [[0, -2.4, 8.4], [4.4, 3.4, 3.4], pale], [[0, -.8, 11.6], [1.4, 1, .8], eye], [[-4, 2.6, 8.8], [1.3, 1.5, .8], eye], [[4, 2.6, 8.8], [1.3, 1.5, .8], eye]]) mesh(x, new T.SphereGeometry(1, 24, 16).scale(...s), m, p, bear); const nose = V(x, bo.p), t = x.target({ pos: nose, r: 11, onShot() { if (x.t > sq) { sq = x.t + 1; x.sound('squeak', nose, { v: 1 }); hop = 1; } } }); let sq = 0, hop = 0; const toot = clock(x, 12, 22, r, () => x.sound('train', cars[0].position, { v: .9 })), M4 = new T.Matrix4(), q = new T.Quaternion();
    return { update() {
      const m = x.me; if (m.inside) toot(); cars.forEach((g, i) => { const a = x.t * .3 - i * 5.9 / (R * .5) + .35; g.position.set(Math.cos(a) * R * .5, .2, -Math.sin(a) * R * .5); g.rotation.y = a; }); hop = Math.max(0, hop - x.dt * 1.5); bear.scale.set(1 + hop * .15, 1 - hop * .25, 1 + hop * .15); M4.lookAt(V(x, [m.x, m.y, m.z]), V(x, bo.p), Y); bear.quaternion.slerp(q.setFromRotationMatrix(M4), Math.min(1, x.dt * .8));
      for (const j of jack) { if (m.inside && j.k <= 0 && near(m, j.o.p, 4.6)) { j.k = 1; x.sound('boing', j.g.position, { v: 1 }); x.launch(15); x.shake(1.5); } j.k = Math.max(0, j.k - x.dt * .45); const o = j.k > 0 ? Math.min(1, (1 - j.k) * 12) * Math.min(1, j.k * 3) : 0; j.lid.rotation.x = -2 * o; j.up.scale.set(1, .15 + o * (1.6 + .5 * Math.sin(x.t * 22) * j.k), 1); j.up.position.y = .2 + 2.2 * o; }
    } };
  },
};
// ================================================================ TRAPPIST-1 e: the sea without water
const t1e = {
  key: 't1e', name: 'The Reef That Breathes', place: 'under the shallow sea', site: [4, 12], difficulty: 3,
  theme: { rock: '#1c5a78', rock2: '#06182c', vein: '#48f0ff', fog: '#031826', dens: .0052, amb: '#12405c', light: '#8fe8ff', lightI: 0.95, reach: 120 },
  strata: [
    { name: 'Wet sand', to: 60, hard: 1, temp: 6, atm: 1, color: '#6a8088', story: 'Real sand, really wet. This is the best world you have stood on in light years.' },
    { name: 'Shell limestone', to: 125, hard: 2, temp: 9, atm: 2, color: '#8aa8a8', story: 'The rock is made of shells. Nobody has ever seen the animals.' },
    { name: 'Blue siphons', to: 200, hard: 3.5, temp: 14, atm: 6, hazard: 'pressure', color: '#2a7898', story: 'Your ears pop. Something very large is singing below you.' },
    { name: 'Living coral', to: 270, hard: 4, temp: 21, atm: 4, color: '#3a4a90' },
  ],
  chamber: { R: 175, gravity: 1.1, heart: { r: 32, style: 'crystal', color: '#2fd0ff', spin: .03 } },
  seal: { name: 'Clam door', open: 'iris', color: '#c8e0e8', engraving: 'IT OPENS WHEN IT IS READY', stages: [{ type: 'rhythm', label: 'clam', goal: 'Tap the clam on the beat', period: 1.4, hits: 3 }] },
  vault: { count: 6, kinds: ['beam', 'mole', 'nuke'], plinth: 'glass', ring: { r: .26, y: .04 } }, reverb: 'underwater', footstep: 'sand',
  platforms: [{ shape: 'island', at: [.4, .24, .1], r: .09, h: 5, color: '#3a7c94', move: { type: 'bob', amp: 4, period: 19 } }, { shape: 'island', at: [-.34, .1, .38], r: .1, h: 5, color: '#3a6c94', move: { type: 'bob', amp: 5, period: 23 } }, { shape: 'island', at: [-.1, -.46, -.24], r: .11, h: 5, color: '#3a7c94', move: { type: 'bob', amp: 4, period: 27 } }],
  props: [rim('#ff6a9c', 110, .35, [4, 18], 'mushroom'), rim('#ffb060', 80, .3, [4, 14], 'bulb'), rim('#48f0d0', 110, .45, [6, 26], 'column')],
  twists: [{ use: 'particles', kind: 'bubbles', n: 900, speed: 1.1, dir: [0, 1, 0], color: '#c8f8ff', size: 1.5 }],
  story: { mouth: 'Hold your breath. You will not need to, but it feels right.', enter: 'A sea with the water taken out, and everything still swims. Catch a jellyfish. Wait for the whale.' },
  sounds: {
    amb: amb('Deep underwater coral cave ambience, soft bubbling, distant slow whale tones, gentle current, magical and vast, no melody'), boom: snd('Gigantic clam shell opening underwater: heavy creak, burst of bubbles, deep resonant boom', 5),
    whale: snd('Huge gentle whale song, one long rising and falling call, very deep and close, underwater reverb', 6, -20), jelly: snd('Soft wobbly jelly bounce with a glassy underwater chime', 1.4, -22),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, H = 32, J = Array.from({ length: 26 }, (_, i) => ({ d: V(x, spread(26)[i]), h: H + 6 + r() * 48, a: r() * 6, s: 1.8 + r() * 2.2, k: 0, p: new T.Vector3() })), dome = many(x, new T.SphereGeometry(1, 20, 10, 0, TAU, 0, 1.75), x.mat('#ff9ce8', { glow: .75, alpha: .5, grain: .1, side: T.DoubleSide }), J.map(j => ({ p: [0, 0, 0], c: null }))), arms = many(x, (() => { const P = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; for (let k = 0; k < 8; k++) for (const e of [k, k + 1]) P.push(Math.cos(a + e * .25) * (.7 - e * .04), -e * .42, Math.sin(a + e * .25) * (.7 - e * .04)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); return new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(0, .3, 0), new T.Vector3(.15, -1.2, .1), new T.Vector3(-.12, -2.6, -.1), new T.Vector3(.05, -4, 0)]), 14, .1, 5); })(), glow(x, '#ff9ce8', .6), J.map(() => ({ p: [0, 0, 0] })));
    // light from above, through a hole that is not there
    const shafts = Array.from({ length: 7 }, (_, i) => { const o = mesh(x, new T.CylinderGeometry(4 + r() * 5, 20 + r() * 16, R * 1.5, 20, 1, true).translate(0, -R * .3, 0), glow(x, '#58d8ff', .03), [(r() - .5) * 60, R * .55, (r() - .5) * 60]); o.rotation.set((r() - .5) * .3, 0, (r() - .5) * .3); return o; }); mesh(x, new T.SphereGeometry(30, 24, 12).scale(1, .25, 1), glow(x, '#b8f4ff', .55), [0, R * .96, 0]);
    // the whale
    const W = new T.Group(), hide = x.mat('#2c4c70', { grain: .5, glow: .05, vein: .5, veinC: '#70f0ff' }), belly = x.mat('#a8c8d8', { grain: .3, glow: .08 }), tail = new T.Group(); x.content.add(W); mesh(x, new T.SphereGeometry(1, 36, 22).scale(6.2, 5.6, 17), hide, null, W); mesh(x, new T.SphereGeometry(1, 30, 16).scale(5.5, 4.2, 14), belly, [0, -1.9, 2], W); mesh(x, new T.ConeGeometry(3.6, 17, 18).rotateX(-Math.PI / 2), hide, [0, .3, -19], W); tail.position.set(0, .3, -26); W.add(tail); const fins = [-1, 1].map(s => { mesh(x, new T.SphereGeometry(1, 16, 8).scale(6, .45, 2.6), hide, [s * 4.6, 0, -2.4], tail).rotation.y = s * .5; const f = mesh(x, new T.SphereGeometry(1, 16, 8).scale(6.5, .4, 2.2).translate(s * 5.5, 0, 0), hide, [s * 5, -2, 5], W); mesh(x, new T.SphereGeometry(.5, 12, 8), glow(x, '#d8fbff', 1), [s * 5.3, .3, 10.5], W); return f; });
    const fish = Array.from({ length: 5 }, (_, i) => dots(x, 90, () => sphere(r).map(v => v * 9), ['#ffe070', '#80ffe8', '#ff9cc0', '#a0c0ff', '#ffffff'][i], .6)), sing = clock(x, 16, 28, r, () => x.sound('whale', W.position, { v: 1, ref: 120 })), M = new T.Matrix4(), q = new T.Quaternion(), s = new T.Vector3(), up = new T.Vector3(0, 1, 0), P = u => new T.Vector3(Math.cos(u) * 84, Math.sin(u * 2) * 36, Math.sin(u) * 84), M4 = new T.Matrix4();
    return { update() {
      const m = x.me; if (m.inside) sing(); J.forEach((j, i) => { const b = (x.t * .45 + j.a) % 1, h = j.h + Math.sin(x.t * .2 + j.a) * 5; j.d.applyAxisAngle(up, x.dt * .012 * (i % 2 ? 1 : -1)); j.p.copy(j.d).multiplyScalar(h); j.k = Math.max(0, j.k - x.dt * 2); if (m.inside && j.k <= 0 && near(m, j.p.toArray(), j.s + 1.9)) { j.k = 1; x.launch(9); x.sound('jelly', j.p, { v: 1, rate: 1.5 - j.s * .15 }); x.heal(5); } const w = 1 + .22 * Math.exp(-b * 5) + j.k * .5; q.setFromUnitVectors(up, j.d); M.compose(j.p, q, s.set(j.s * w, j.s * (1.5 - w * .45), j.s * w)); dome.setMatrixAt(i, M); M.compose(j.p, q, s.setScalar(j.s)); arms.setMatrixAt(i, M); }); dome.instanceMatrix.needsUpdate = arms.instanceMatrix.needsUpdate = true;
      const u = x.t * .055, p = P(u); W.position.copy(p); M4.lookAt(P(u + .04), p, p.clone().normalize()); W.quaternion.setFromRotationMatrix(M4); tail.rotation.x = Math.sin(x.t * 1.1) * .4; fins.forEach((f, i) => f.rotation.z = Math.sin(x.t * .8) * .3 * (i ? 1 : -1)); if (m.inside && near(m, p.toArray(), 11)) x.launch(6);
      fish.forEach((f, i) => { f.position.copy(P(x.t * (.13 + i * .03) + i * 1.3)).multiplyScalar(.62 + i * .06); f.rotation.y = x.t * .7; }); shafts.forEach((o, i) => o.material.opacity = .02 + .016 * Math.sin(x.t * .3 + i * 2));
    } };
  },
};
// ================================================================ TRAPPIST-1 f: it was going somewhere else
const t1f = {
  key: 't1f', name: 'The Mothership That Missed', place: 'under a scar in the ice', site: [-20, -65], difficulty: 4,
  theme: { rock: '#8a98a4', rock2: '#1c2026', vein: '#ff3020', fog: '#0a0608', dens: .0032, amb: '#2c2428', light: '#ff9c88', lightI: 0.85, reach: 125 },
  strata: [
    { name: 'Refrozen ice', to: 60, hard: 1.5, temp: -54, atm: 1, hazard: 'cold', color: '#b8ccd8', story: 'This ice melted once, all at the same moment, and froze again.' },
    { name: 'Torn plating', to: 125, hard: 3, temp: -20, atm: 1, color: '#70757c', story: 'Steel, folded like paper. It came in at an angle, and fast.' },
    { name: 'Crew decks', to: 190, hard: 4, temp: 11, atm: 1, color: '#6a2c28', story: 'Doors three times your height. All of them open, all of them empty.' },
    { name: 'Reactor shield', to: 260, hard: 5.5, temp: 66, atm: 1.4, color: '#40343a' },
  ],
  chamber: { R: 155, gravity: 3.6, heart: { r: 20, style: 'star', color: '#ff3a20', spin: .8, bands: 3 } },
  seal: { name: 'Blast door 9', open: 'inward', color: '#9c2018', engraving: 'EVACUATE · EVACUATE · EVACU', stages: [{ type: 'nodes', label: 'door motor', goal: 'Blow the four door motors', n: 4, hp: 480, r: .66, color: '#ff5a30' }, { type: 'wall', label: 'blast plate', goal: 'Blast the plate', hp: 1400, bullets: .6, boost: 2 }] },
  vault: { count: 6, kinds: ['nuke', 'drill', 'beam'], plinth: 'anvil', ring: { r: .25, y: 0 } }, reverb: 'metallic', footstep: 'metal',
  platforms: [{ shape: 'ring', at: [0, 0, 0], r0: .3, r1: .38, h: 2, style: 'iron', color: '#8c9098' }, { shape: 'gear', at: [.02, .4, .24], r: .1, h: 3, style: 'iron', color: '#a83028', move: { type: 'spin', speed: .2 } }, { shape: 'gear', at: [.1, -.42, -.2], r: .1, h: 3, style: 'iron', color: '#a83028', move: { type: 'spin', speed: -.2 } }, { shape: 'ring', at: [0, 0, 0], r0: .6, r1: .66, h: 2, style: 'iron', color: '#a83028', move: { type: 'spin', speed: .04 } }],
  props: [{ kit: 'plate', where: 'shell', n: 260, size: [8, 26], color: '#5c6068' }, { kit: 'pipe', where: 'shell', n: 140, size: [8, 30], color: '#7a2820' }, { kit: 'plate', where: 'volume', n: 60, size: [1, 5], color: '#9aa0a8', glow: .05 }],
  twists: [{ use: 'arcs', n: 4, hurt: 8, color: '#ff8060', every: 7, sound: 'arc' }, { use: 'particles', kind: 'sparks', n: 350, speed: .8, color: '#ffb090', size: 1.3 }],
  story: { mouth: 'Follow the scar down.', enter: 'The engine room of something that fell out of the sky before there were people. The engine is still on. The blue beam goes up.' },
  sounds: {
    amb: amb('Engine room of a gigantic crashed alien spaceship: deep pulsing reactor drone, distant slow alarm, groaning metal, electrical flicker, ominous, no melody'), boom: snd('Massive spaceship blast door motors exploding one by one, then a huge steel door slamming inward with a metallic boom', 6),
    arc: snd('Violent electrical arc discharging through metal, sharp crack and sizzling tail', 1.6, -22), beam: snd('Science fiction tractor beam lifting a person: warbling humming pulsing energy field', 3, -23), core: snd('Alien ship computer waking: descending cryptic synthetic tones and clicks, no words, metallic reverb', 3.5, -22),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, st = x.mat('#8a9098', { grain: .5 }), rd = x.mat('#a82a20', { grain: .4, glow: .05 }), hoop = (n, rr, w, m) => many(x, new T.TorusGeometry(1, w, 4, 40), m, Array.from({ length: n }, (_, i) => { const y = (i / (n - 1) - .5) * 1.7; return { p: [y * R * .95, 0, 0], r: [0, Math.PI / 2, 0], s: Math.sqrt(1 - y * y) * R * rr }; })); hoop(17, .97, .022, st); hoop(9, .9, .012, rd); many(x, new T.BoxGeometry(R * 1.3, 3, 5), st, Array.from({ length: 14 }, (_, i) => { const a = i / 14 * TAU; return { p: [0, Math.cos(a) * R * .8, Math.sin(a) * R * .8], r: [a, 0, 0] }; }));
    const strips = many(x, new T.BoxGeometry(R * 1.2, .5, .5), glow(x, '#ff3a24', .9), Array.from({ length: 14 }, (_, i) => { const a = (i + .5) / 14 * TAU; return { p: [0, Math.cos(a) * R * .82, Math.sin(a) * R * .82] }; })); const alarm = Array.from({ length: 5 }, (_, i) => { const o = new T.Group(), a = i / 5 * TAU; o.position.set(Math.sin(a * 2) * R * .4, Math.cos(a) * R * .72, Math.sin(a) * R * .72); x.content.add(o); for (const s of [0, Math.PI]) mesh(x, new T.ConeGeometry(12, 60, 20, 1, true).rotateX(-Math.PI / 2).translate(0, 0, 30), glow(x, '#ff2010', .09), null, o).rotation.y = s; return o; });
    const beams = [1, -1].map(s => { const g = new T.Group(); x.content.add(g); for (const [w, o] of [[7, .1], [5, .14], [2.4, .22]]) mesh(x, new T.CylinderGeometry(w, w, R * .72, 28, 1, true).translate(0, s * (20 + R * .36), 0), glow(x, '#50b8ff', o), null, g); return g; }), rings = many(x, new T.TorusGeometry(6.2, .22, 6, 40).rotateX(Math.PI / 2), glow(x, '#a0e0ff', .8), Array.from({ length: 16 }, () => ({ p: [0, 0, 0] }))), M = new T.Matrix4(); let hum = 0, talk = 0, k = 0;
    const con = spread(26).map(d => stand(x, d, 20 + 1, r() * 6)); many(x, new T.BoxGeometry(2.6, 2, 1.1), st, con); const scr = many(x, new T.PlaneGeometry(2.2, .9), new T.MeshBasicMaterial({ color: '#ff7a50', side: T.DoubleSide }), con.map(o => ({ q: o.q, p: V(x, o.p).add(new T.Vector3(0, .45, .58).applyQuaternion(o.q)).toArray() })));
    return { shot(s) { if (s.tag === 'heart' && x.t > talk) { talk = x.t + 8; k = 1; x.sound('core', null, { v: 1 }); x.shake(2.5); x.toast('The ship says something', 'It does not sound like thank you.'); } }, update() {
      const m = x.me; k = Math.max(0, k - x.dt * .25); alarm.forEach((o, i) => o.rotation.set(0, x.t * (1.4 + k * 4) + i, 0)); strips.material.opacity = .55 + .45 * Math.sin(x.t * (2 + k * 14)); scr.material.color.setHSL(.03 + .02 * Math.sin(x.t * 9), 1, .55 + .1 * Math.sin(x.t * 31)); x.light(1 + .12 * Math.sin(x.t * 2.1) + k * .6 * Math.sin(x.t * 25));
      for (let i = 0; i < 16; i++) { const u = (x.t * .16 + (i % 8) / 8) % 1, y = (20 + u * R * .72) * (i < 8 ? 1 : -1); M.makeTranslation(0, y, 0); rings.setMatrixAt(i, M); } rings.instanceMatrix.needsUpdate = true;
      if (m.inside && Math.hypot(m.x, m.z) < 6.8 && Math.abs(m.y) > 19) { if (Math.abs(m.y) < R * .84) x.launch(5.5); const c = Math.min(1, x.dt * .5); x.push(-m.x * c, 0, -m.z * c); if (x.t > hum) { hum = x.t + 2.7; x.sound('beam', null, { v: .8 }); } }
    } };
  },
};
// ================================================================ TRAPPIST-1 g: up is an opinion
const t1g = {
  key: 't1g', name: 'The Endless Stair', place: 'under the white high plains', site: [44, 100], difficulty: 5,
  theme: { rock: '#d8d0e4', rock2: '#5a4c78', vein: '#c8a0ff', fog: '#141020', dens: .0024, amb: '#50466c', light: '#fff0e0', lightI: 0.7, reach: 170 },
  strata: [
    { name: 'Wind-packed snow', to: 65, hard: 1.5, temp: -75, atm: 2, hazard: 'cold', color: '#dce4ee', story: 'Snow, all the way to the horizon. One step is cut into it.' },
    { name: 'Marble courses', to: 135, hard: 3, temp: -40, atm: 2, color: '#c0b8d0', story: 'Laid stones. Somebody built this from the inside out.' },
    { name: 'The first landing', to: 205, hard: 4.5, temp: -4, atm: 1, color: '#9a8cb4', story: 'You have been going down for a long time. Are you sure?' },
    { name: 'The same landing', to: 285, hard: 5.5, temp: -4, atm: 1, color: '#8a7ca8', story: 'You have been going down for a long time. Are you sure?' },
  ],
  chamber: { R: 200, gravity: 4, heart: { r: 24, style: 'mirror', color: '#f4e8ff', spin: .03 } },
  seal: { name: 'The door you came from', open: 'inward', color: '#b8a8d0', engraving: 'EXIT', stages: [{ type: 'nodes', label: 'keyhole', goal: 'One of them has the key. Shoot every keyhole', n: 5, hp: 320, r: .62, color: '#e0b0ff' }] },
  vault: { count: 7, kinds: ['nuke', 'beam', 'drill', 'mole'], plinth: 'salt', ring: { r: .24, y: 0 } }, reverb: 'cathedral', footstep: 'rock',
  platforms: [...[[.45, 0, 0], [-.45, 0, 0], [0, .45, 0], [0, -.45, 0], [0, 0, .45], [0, 0, -.45]].map((at, i) => ({ shape: 'disc', at, r: .07, h: 3, color: ['#f0c8d0', '#c8d8f0', '#f0e4b8', '#c8ecd0', '#e0c8f0', '#f0d0b8'][i], style: 'salt' }))],
  props: [{ kit: 'arch', where: 'shell', n: 130, size: [10, 30], color: '#cfc4e0', glow: .04 }, { kit: 'column', where: 'shell', n: 120, size: [10, 34], color: '#e4dcf0', glow: .04 }],
  twists: [{ use: 'tilt', amp: .1, period: 40 }, { use: 'particles', kind: 'dust', n: 500, speed: .2, color: '#fff4e0', size: 1.5 }],
  story: { mouth: 'Down is a good start.', enter: 'Stairs in every direction and six doors. Every door leads to a door. Go through one.' },
  sounds: {
    amb: amb('Impossible endless marble staircase hall, soft reverberant wind, very faint footsteps far above and below, mysterious airy choir breath, no melody'), boom: snd('Enormous marble door with many locks: five clicks, then heavy stone grinding inward and a deep hall opening up', 6),
    door: snd('Stepping through a magic doorway: reversed whoosh, soft pop and a bright airy shimmer', 1.6, -21), step: snd('One single footstep on marble far away in a gigantic hall, long reverb', 2, -29),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, st = x.mat('#c4b8d4', { grain: .5 }), L = [], up = new T.Vector3(0, 1, 0), q = new T.Quaternion(), M4 = new T.Matrix4(); for (let k = 0; k < 16; k++) { const a = V(x, sphere(r)).normalize(), b = V(x, sphere(r)).cross(a).normalize(), h0 = 60 + r() * 60, h1 = 60 + r() * 90, w = 1.2 + r() * 2.4, n = 64; for (let i = 0; i < n; i++) { const u = i / n, d = a.clone().applyAxisAngle(b, u * w), h = h0 + (h1 - h0) * u, t = new T.Vector3().crossVectors(b, d); q.setFromRotationMatrix(M4.makeBasis(b, k % 2 ? d : d.clone().negate(), k % 2 ? t : t.clone().negate())); L.push({ p: d.multiplyScalar(h).toArray(), q: q.clone(), s: [7, 1.5, 3.4] }); } } many(x, new T.BoxGeometry(1, 1, 1), st, L); many(x, new T.BoxGeometry(1, 1, 1), x.mat('#b89ad8', { grain: .3, glow: .1 }), L.filter((_, i) => i % 4 === 0).flatMap(o => [-1, 1].map(s => ({ q: o.q, p: V(x, o.p).add(new T.Vector3(s * 3.3, 2, 0).applyQuaternion(o.q)).toArray(), s: [.3, 3.4, .3] }))));
    const C = ['#ff7a9c', '#6aa8ff', '#ffd050', '#58e890', '#c078ff', '#ff9a50'], D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map((d, i) => { const o = stand(x, d, R * .45 + 1.5), g = new T.Group(); g.position.set(...o.p); g.quaternion.copy(o.q); x.content.add(g); for (const s of [-1, 1]) mesh(x, new T.BoxGeometry(.7, 6, 1), st, [s * 2.2, 3, 0], g); mesh(x, new T.BoxGeometry(5.6, .8, 1.2), st, [0, 6.3, 0], g); const v = mesh(x, new T.PlaneGeometry(3.8, 6), glow(x, C[i], .75), [0, 3, 0], g); mesh(x, new T.SphereGeometry(1, 16, 10).scale(5, 5, 5), glow(x, C[i], .06), [0, 3, 0], g); return { ...o, g, v, mid: V(x, o.p).setLength(R * .45 + 2.6) }; }), next = [4, 2, 5, 0, 3, 1];
    const small = spread(6).map((d, i) => { const o = stand(x, d, 24), g = new T.Group(); g.position.set(...o.p); g.quaternion.copy(o.q); x.content.add(g); for (const s of [-1, 1]) mesh(x, new T.BoxGeometry(.6, 5, .9), st, [s * 1.8, 2.5, 0], g); mesh(x, new T.BoxGeometry(4.6, .7, 1), st, [0, 5.2, 0], g); mesh(x, new T.PlaneGeometry(3, 5), glow(x, C[i], .75), [0, 2.5, 0], g); return { mid: V(x, o.p).setLength(25.4), to: i }; }); let cool = 0, n = 0, foot = 0; const out = (m, p) => { const t = p.clone().add(new T.Vector3().crossVectors(p, Math.abs(p.y) > Math.abs(p.x) ? new T.Vector3(1, 0, 0) : up).setLength(4)); t.setLength(p.length() + .6); x.push(t.x - m.x, t.y - m.y, t.z - m.z); cool = x.t + 1.6; x.sound('door', null, { v: 1, vary: 0 }); x.flare(.8); n++; if (n === 7) x.toast('Seven doors', 'You have been here before.'); else if (n === 1) x.toast('Another door', 'This is not where it should be.'); };
    return { update() {
      const m = x.me; D.forEach((d, i) => d.v.material.opacity = .55 + .25 * Math.sin(x.t * 1.7 + i)); if (!m.inside) return; if (x.t > foot) { foot = x.t + 3 + r() * 7; for (let i = 0; i < 3; i++) setTimeout(() => x.sound('step', null, { v: .5 }), i * 620); } if (x.t < cool) return;
      for (let i = 0; i < 6; i++) if (near(m, D[i].mid.toArray(), 2.3)) return i % 3 === 2 ? out(m, small[i].mid) : out(m, D[next[i]].mid); for (const s of small) if (near(m, s.mid.toArray(), 2.1)) return out(m, D[s.to].mid);
    } };
  },
};
// ================================================================ TRAPPIST-1 h: somebody has to keep it warm
const t1h = {
  key: 't1h', name: 'The Giant Who Holds the Sun', place: 'under the last snow', site: [0, -90], difficulty: 5,
  theme: { rock: '#98a8bc', rock2: '#1c2438', vein: '#8fd0ff', fog: '#080c18', dens: .0028, amb: '#2a3450', light: '#ffdc98', lightI: .55, reach: 140 },
  strata: [
    { name: 'The last snow', to: 60, hard: 1.5, temp: -104, atm: .1, hazard: 'cold', color: '#e4ecf4', story: 'The coldest, farthest of the seven. Even so, the snow has melted here. From below.' },
    { name: 'Blue ice', to: 125, hard: 3, temp: -90, atm: .2, hazard: 'cold', color: '#88b4dc', story: 'Every nine seconds the ice creaks. In. And out.' },
    { name: 'Frozen beard', to: 200, hard: 4, temp: -60, atm: .4, color: '#a8b8cc', story: 'These are not icicles. They grow from a chin.' },
    { name: 'The palm', to: 280, hard: 5, temp: 8, atm: .8, color: '#7888a0', story: 'Lines in the rock, crossing. A palm reader would weep.' },
  ],
  chamber: { R: 195, gravity: 2.4, heart: { r: 18, style: 'star', color: '#ffc860', spin: .2 } },
  seal: { name: 'A closed fist', open: 'collapse', color: '#8898b0', engraving: 'PLEASE KNOCK', stages: [{ type: 'nodes', label: 'finger', goal: 'Pry the four fingers open', n: 4, hp: 520, r: .6, color: '#b8d8ff' }] },
  vault: { count: 7, kinds: ['slam', 'nuke', 'drill', 'beam'], plinth: 'salt', ring: { r: .2, y: 0 } }, reverb: 'cavernous', footstep: 'snow',
  platforms: [{ shape: 'island', at: [.36, .08, .1], r: .08, h: 5, color: '#90a0b8' }, { shape: 'island', at: [-.36, .08, .1], r: .08, h: 5, color: '#90a0b8' }, { shape: 'island', at: [0, .38, .1], r: .07, h: 5, color: '#a8b8d0' }],
  props: [rim('#a8d8ff', 180, .15, [8, 34], 'spike'), rim('#d0e4f4', 120, .06, [5, 18], 'rock')],
  twists: [{ use: 'particles', kind: 'snow', n: 900, speed: .5, dir: [0, -.4, 1], color: '#f0f8ff', size: 1.3 }],
  story: { mouth: 'It is warmer the further down you go. That is not how this usually works.', enter: 'He has been holding it since before the ice. Do not shoot his nose.' },
  sounds: {
    amb: amb('Enormous frozen giant sleeping in an ice cavern: extremely slow deep breathing, creaking ice, soft warm glow hum, peaceful and colossal, no melody'), boom: snd('Gigantic stone fist slowly opening: four huge knuckles cracking, ice breaking off, deep rumbling boom', 6),
    breath: snd('One colossal slow exhale of a sleeping giant, deep rushing warm air, distant rumble', 4.5, -22), sneeze: snd('A colossal giant sneezing: huge build up inhale then an absurdly loud explosive sneeze echoing in an ice cave, comical', 3.5, -17), wakes: snd('Colossal stone eyelids grinding open, ice falling, a very deep questioning grunt', 3.5, -20),
  },
  custom: x => {
    const T = x.THREE, R = x.R, r = x.rng, skin = x.mat('#8496b0', { grain: .8, vein: .25, veinC: '#a8d8ff' }), ice = x.mat('#cfe4f8', { grain: .4, glow: .06 }), F = new T.Group(); F.position.set(0, 6, -R * .66); x.content.add(F); const ball = (s, p, m = skin, to = F) => mesh(x, new T.SphereGeometry(1, 36, 24).scale(...s), m, p, to);
    ball([52, 64, 40], [0, 0, 0]); ball([9, 17, 13], [0, -6, 38]); ball([12, 8, 9], [0, -16, 41]); ball([46, 9, 13], [0, 18, 31]); for (const s of [-1, 1]) { ball([14, 12, 9], [s * 25, -15, 29]); ball([9, 17, 7], [s * 53, -2, 0]); } ball([19, 4.2, 7], [0, -33, 34]); ball([16, 4.8, 7], [0, -40, 33]);
    const eyes = [-1, 1].map(s => { const g = new T.Group(); g.position.set(s * 21, 5, 32); F.add(g); mesh(x, new T.SphereGeometry(8, 28, 18), x.mat('#f4f0e0', { glow: .35, grain: .1 }), null, g); const iris = new T.Group(); g.add(iris); mesh(x, new T.CircleGeometry(4.2, 28), new T.MeshBasicMaterial({ color: '#58b0ff' }), [0, 0, 7.4], iris); mesh(x, new T.CircleGeometry(2, 20), new T.MeshBasicMaterial({ color: '#04060c' }), [0, 0, 7.9], iris); const lid = mesh(x, new T.SphereGeometry(8.9, 28, 14, 0, TAU, 0, Math.PI / 2), skin, null, g), low = mesh(x, new T.SphereGeometry(8.9, 28, 14, 0, TAU, 0, Math.PI / 2), skin, null, g); return { g, iris, lid, low }; });
    many(x, new T.ConeGeometry(1, 1, 7).rotateX(Math.PI).translate(0, -.5, 0), ice, Array.from({ length: 170 }, () => { const a = (r() - .5) * 2.3, y = -34 - r() * 20; return { p: [Math.sin(a) * 44, y, Math.cos(a) * 34], s: [1.2 + r() * 2.2, 14 + r() * 34, 1.2 + r() * 2.2], r: [.1, 0, 0] }; }), F); many(x, new T.SphereGeometry(1, 10, 8), ice, Array.from({ length: 44 }, (_, i) => { const s = i % 2 ? 1 : -1; return { p: [s * (6 + r() * 34), 27 + r() * 5, 38 - r() * 8], s: [5, 2 + r() * 2, 3] }; }), F);
    // two hands round the little sun
    const cap = (a, b, w, to) => { const d = V(x, b).sub(V(x, a)), l = d.length(), o = mesh(x, new T.CapsuleGeometry(w, l, 6, 14), skin, null, to); o.position.copy(V(x, a)).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return o; }, hands = [-1, 1].map(s => { const h = new T.Group(); x.content.add(h); ball([9, 25, 23], [s * 44, -14, 0], skin, h); cap([s * 48, -30, -14], [s * 66, -84, -R * .4], 13, h); for (let i = 0; i < 4; i++) { const z = -16 + i * 11, b = [s * 43, 7, z], c = [s * 39, 27 + (i % 3), z * .8], e = [s * 24, 40 + (i === 1 || i === 2 ? 3 : 0), z * .55]; cap(b, c, 5.2, h); cap(c, e, 4.5, h); ball([3, 1.6, 3], [e[0] - s * 1, e[1] + 3.6, e[2]], ice, h); } cap([s * 38, -20, 16], [s * 24, -8, 33], 6, h); return h; });
    mesh(x, new T.SphereGeometry(30, 32, 20), glow(x, '#ffb040', .1), null); const rays = Array.from({ length: 9 }, () => { const o = mesh(x, new T.ConeGeometry(9, R * .8, 14, 1, true).translate(0, -R * .4, 0), glow(x, '#ffc860', .045), null); o.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), V(x, sphere(r)).normalize()); return o; });
    const nose = new T.Vector3(0, -8, -R * .66 + 46); let open = 0, want = 0, ah = -9, breath = 0, out = 0; x.target({ pos: nose, r: 12, onShot() { if (x.t - ah < 9) return; ah = x.t; x.sound('sneeze', nose, { v: 1, ref: 150 }); } }); const to = new T.Vector3(), q = new T.Quaternion(), M4 = new T.Matrix4();
    return { update() {
      const m = x.me, s = x.t - ah; if (m.inside && x.battle()) { if (want < x.t && open < .1) x.sound('wakes', nose, { v: 1, ref: 120 }); want = x.t + 14; } const k = s > 0 && s < 1.6 ? 0 : want > x.t ? 1 : .0; open += (k - open) * Math.min(1, x.dt * 1.6);
      if (m.inside && x.t > breath && s > 6) { breath = x.t + 9; out = x.t + 3; x.sound('breath', nose, { v: .9, ref: 120 }); } if (x.t < out && m.inside && !m.onFloor) x.push(0, 0, 5 * x.dt); if (s > 1.7 && s < 1.7 + x.dt * 1.5 && m.inside) { x.launch(17); x.shake(6); x.flare(1.4); x.toast('Bless you', 'You shot him in the nose. What did you expect?'); } if (s > 1.7 && s < 2.8 && m.inside) x.push(0, 0, 26 * x.dt);
      F.position.y = 6 + Math.sin(x.t * TAU / 9) * 1.4; F.rotation.x = s > 0 && s < 1.7 ? -.12 * s : s >= 1.7 && s < 2.6 ? .22 * (2.6 - s) : 0; hands.forEach((h, i) => h.position.y = Math.sin(x.t * TAU / 9 - .6) * 1.1); rays.forEach((o, i) => o.material.opacity = .03 + .025 * Math.sin(x.t * .4 + i * 1.7));
      for (const e of eyes) { e.lid.rotation.x = Math.PI / 2 - .12 - open * 1.05; e.low.rotation.x = Math.PI / 2 + .12 + open * .75; if (m.inside && open > .1) { to.set(m.x, m.y, m.z); M4.lookAt(to, e.g.getWorldPosition(new T.Vector3()).sub(x.content.getWorldPosition(new T.Vector3())), new T.Vector3(0, 1, 0)); e.iris.quaternion.slerp(q.setFromRotationMatrix(M4), Math.min(1, x.dt * 3)); } }
    } };
  },
};
export default [proximab, t1b, t1c, t1d, t1e, t1f, t1g, t1h];
