// examples.js v1.0 - the three finished cores: the Moon, Mars and Mercury. Read these with ../README.md before writing another. Plain data: no imports, so the tests and the sound tool can read it.
// Places in the chamber are fractions of its radius R from its middle (y up), sizes are metres. The neck you come in by is at +x, level with the middle.
const moon = {
  key: 'moon', name: 'Silent Apollo Relic Vault', place: 'a skylight in the Marius Hills', site: [14.1, -56.77], difficulty: 2,
  theme: { rock: '#77767c', rock2: '#2c2c34', vein: '#9fd8ff', fog: '#010104', dens: .0028, amb: '#242c3c', light: '#cfe4ff', lightI: 1.5, reach: 85 },
  strata: [
    { name: 'Dusty regolith', to: 45, hard: 1, temp: -30, atm: 0, color: '#8d8981', story: 'Boot prints that are not yours go down the slope, and do not come back.' },
    { name: 'Fractured mare basalt', to: 95, hard: 2, temp: -22, atm: 0, color: '#55545c' },
    { name: 'Volcanic lava tube', to: 150, hard: 3, temp: -14, atm: 0, color: '#2e2d36', story: 'A lava river cut this pipe three billion years ago. Nothing has made a sound in it since.' },
    { name: 'Buried metallic struts', to: 215, hard: 4, temp: 4, atm: .2, color: '#3f4a5c', story: 'Struts. Somebody built under the Moon, and labelled nothing.' },
  ],
  chamber: { R: 120, gravity: .9, floor: -.72, heart: { r: 15, style: 'mirror', color: '#dfeaff', spin: .05 } },
  seal: {
    name: 'Titanium bulkhead', open: 'inward', color: '#9aa4b4', engraving: '00.6741 N  23.4730 E',
    stages: [{ type: 'wall', label: 'outer masonry', hp: 1100, bullets: .5, color: '#6f6a62' }, { type: 'nodes', label: 'explosive bolt', goal: 'Blow the recessed bolts', n: 4, hp: 140, r: .6, color: '#ffb057' }],
  },
  vault: { count: 5, kinds: ['rail', 'beam', 'nova', 'vortex'], plinth: 'glass', ring: { r: .235, y: -.06 } },
  reverb: 'crystalline', footstep: 'cave', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .56, h: 2, tag: 'crystal', style: 'glass', color: '#7ea6c8' },          // the crystalline floor, and its twin overhead
    { shape: 'ring', at: [0, -.055, 0], r0: .185, r1: .29, h: 1.2, style: 'glass', color: '#9fc4e0' },          // the walk round the mirror, where the plinths are
    { shape: 'slab', at: [.6, -.055, 0], size: [80, 1.2, 4], color: '#3a404c' },          // the bridge in from the neck
    { shape: 'steps', from: [.84, -.09, .14], to: [.34, -.69, .2], n: 11, r: 4, color: '#3c4250' },
    { shape: 'slab', at: [-.52, -.36, .3], size: [12, 1.4, 7], color: '#3a404c', move: { type: 'bob', amp: 7, period: 19 } },
  ],
  props: [
    { kit: 'prism', where: 'shell', n: 190, size: [3, 17], color: '#8fbfe6', glow: .5 },
    { kit: 'prism', where: 'shell', n: 60, size: [8, 26], color: '#b8dcff', glow: .25 },
    { kit: 'plate', where: 'shell', n: 120, size: [4, 14], color: '#0e1016', glow: 0 },          // glassy obsidian
    { kit: 'spike', where: 'floor', n: 70, size: [1, 5], color: '#1b1c24', solid: true },
  ],
  twists: [
    { use: 'footsteps', silent: true, ring: 'crystal', sound: 'bell' },
    { use: 'mirror', rays: 14, sound: 'mirror' },
    { use: 'stillDust', rings: 3, n: 240, color: '#d8d8e4' },
    { use: 'particles', kind: 'dust', n: 260, speed: .12, color: '#8890a0' },
  ],
  story: { mouth: 'Silence under the Marius Hills. The hole goes a long way down.', enter: 'A sphere of black glass. Your own light looks back at you from the middle of it.' },
  sounds: {
    amb: { prompt: 'Vast airless glass cavern deep under the moon, almost total silence, very faint low sub bass hum, rare distant crystalline ticks, eerie and still, no music', sec: 20, loop: true, lufs: -30 },
    boom: { prompt: 'Huge titanium bulkhead unlocking: a row of explosive bolts firing in quick succession, then a massive heavy metal door groaning inward, deep boom with long cold echo', sec: 6 },
    bell: { prompt: 'One boot step on a crystal floor that rings like a struck glass bell, single clear pure chime with long shimmering tail', sec: 2.5, lufs: -24 },
    mirror: { prompt: 'Laser light shattering off a great mirror into many beams, bright glassy refracting shimmer with a soft whoosh, science fiction, magical', sec: 2.2 },
  },
};
const mars = {
  key: 'mars', name: 'Rust Cathedral of Dry Oceans', place: 'the floor of Valles Marineris', site: [-13.9, -59.2], difficulty: 3,
  theme: { rock: '#a4482a', rock2: '#4c1d12', vein: '#ff7a3a', fog: '#1a0906', dens: .0042, amb: '#3a1a12', light: '#ff8a55', lightI: 1.7, reach: 100 },
  strata: [
    { name: 'Crumbling red sandstone', to: 40, hard: 1, temp: -55, atm: .1, color: '#b0563a' },
    { name: 'Dry riverbed gravel', to: 90, hard: 1.5, temp: -40, atm: .3, color: '#8a5038', story: 'Rounded pebbles. Water rolled them here, a very long time ago.' },
    { name: 'Buried ice lenses', to: 145, hard: 2.5, temp: -68, atm: .6, hazard: 'cold', color: '#8fb0c0', story: 'Old ice. The cold gets into the suit.' },
    { name: 'Deep basalt canyons', to: 205, hard: 4, temp: -5, atm: 1.1, color: '#3a2420', story: 'Red vents breathe along the walls. Something beneath them answers.' },
  ],
  chamber: { R: 132, gravity: 2.4, floor: -.72, heart: { r: 17, style: 'iron', color: '#ff3a24', spin: .12, bands: 3 } },
  seal: {
    name: 'Iron-oxide dam', open: 'collapse', color: '#c2402a',
    stages: [{ type: 'nodes', label: 'rusted support pylon', goal: 'Blow the three rusted pylons', n: 3, hp: 520, bullets: .25, layout: 'pylons', color: '#8a3b1c' }],
  },
  vault: { count: 5, kinds: ['grenade', 'rocket', 'rail', 'hitscan'], plinth: 'salt', ring: { r: .42, y: -.71 } },
  reverb: 'cathedral', footstep: 'sand', descent: { radius: 5, slope: 23 },
  platforms: [
    { shape: 'disc', at: [0, -.72, 0], r: .62, h: 2, style: 'salt', color: '#e8d8c8', mirror: false },          // the dry salt flats
    { shape: 'ring', at: [0, -.053, 0], r0: .2, r1: .28, h: 2, style: 'iron', color: '#7a3a24' },
    { shape: 'slab', at: [.6, -.053, 0], size: [88, 2, 5], color: '#7a3020' },
    { shape: 'steps', from: [.84, -.09, -.14], to: [.38, -.69, -.22], n: 11, r: 4.5, color: '#8a3b24' },
    { shape: 'disc', at: [-.55, -.3, .25], r: .09, h: 2.5, color: '#8a3b24' },
    { shape: 'disc', at: [-.2, -.45, -.6], r: .08, h: 2.5, color: '#8a3b24' },
  ],
  props: [
    { kit: 'arch', where: 'floor', n: 9, size: [22, 40], color: '#9a3c22', glow: 0 },
    { kit: 'column', where: 'floor', n: 26, size: [10, 34], color: '#a04628', solid: true },
    { kit: 'spike', where: 'shell', n: 210, size: [3, 16], color: '#8a3420' },
    { kit: 'rock', where: 'floor', n: 120, size: [.6, 3.5], color: '#e9ddd0' },          // loose salt
    { kit: 'bulb', where: 'floor', n: 26, size: [3, 9], color: '#ff6a1a', glow: .55, flat: true },          // brine pools, blood orange
  ],
  twists: [
    { use: 'wind', period: 13, dur: 4, speed: 8, sound: 'gust' },
    { use: 'tornado', n: 4, color: '#d9785a', r: .45 },
    { use: 'lichen', n: 60, color: '#ffb347' },
    { use: 'heartbeat', bpm: 5, depth: .05, sound: 'groan' },          // the slow turn of the core
    { use: 'particles', kind: 'dust', n: 500, speed: 5, dir: [0, .05, 1], color: '#c86a48' },
  ],
  story: { mouth: 'A dry riverbed runs straight into the ground here.', enter: 'A cathedral built by an ocean that left. In the middle, something red is still turning.' },
  sounds: {
    amb: { prompt: 'Howling wind inside an enormous underground rust cavern, deep metallic groans of an iron core slowly turning, sand hiss, cathedral echo, no music', sec: 20, loop: true, lufs: -26 },
    boom: { prompt: 'Colossal stone and rusted iron dam collapsing: steel pylons snapping, thousands of tons of red rock slabs crashing down, huge deep rumble and dust rush', sec: 7 },
    gust: { prompt: 'Sudden violent sandstorm gust sweeping past, deep roaring whoosh with grit and a low metallic moan, rising then falling away', sec: 4 },
    groan: { prompt: 'Giant iron machine groaning under strain deep underground, long low metallic creak with echo', sec: 3.5 },
  },
};
const mercury = {
  key: 'mercury', name: 'Clockwork Iron Forge', place: 'the rim of the Caloris basin', site: [31.5, 162.7], difficulty: 4,
  theme: { rock: '#5a4a40', rock2: '#24201f', vein: '#ff8c1a', fog: '#0c0503', dens: .0036, amb: '#241410', light: '#ffb060', lightI: 2.1, reach: 75 },
  strata: [
    { name: 'Sun-baked basalt', to: 40, hard: 1.5, temp: 390, atm: 0, hazard: 'heat', color: '#6a5446', story: 'The rock still holds the noon. Your suit does not like it.' },
    { name: 'Blistering metallic shafts', to: 85, hard: 2.5, temp: 310, atm: 0, color: '#8a6a3a' },
    { name: 'Molten lead falls', to: 135, hard: 3, temp: 430, atm: .2, hazard: 'heat', color: '#4a4654', story: 'Lead comes down the walls like water. Keep to the middle of the ledge.' },
    { name: 'Riveted iron plates', to: 195, hard: 5, temp: 180, atm: .8, color: '#565a62', story: 'Rivets. The planet is bolted together from here down.' },
  ],
  chamber: { R: 105, gravity: 2.8, floor: -.74, heart: { r: 11, style: 'molten', color: '#ff7a14', spin: .5, bands: 3 } },
  seal: {
    name: 'Pressure bulkhead', open: 'inward', color: '#7a5a48',
    stages: [{ type: 'nodes', label: 'slag pipe', goal: 'Blast the slag pipes on BOTH sides', n: 2, hp: 500, layout: 'sides', window: 20, color: '#ff5a10' }],
  },
  vault: { count: 4, kinds: ['bullet', 'plasma', 'grenade', 'bfg'], plinth: 'anvil', on: [0, 1] },
  reverb: 'metallic', footstep: 'metal', descent: { radius: 4.5, slope: 25 },
  platforms: [
    { shape: 'gear', at: [.34, -.38, .34], r: .2, h: 3, color: '#b08a3a', mirror: false, move: { type: 'spin', speed: .22 } },          // 0 and 1 carry the anvils
    { shape: 'gear', at: [-.34, -.38, -.34], r: .2, h: 3, color: '#b08a3a', mirror: false, move: { type: 'spin', speed: -.22 } },
    { shape: 'gear', at: [0, -.74, 0], r: .58, h: 3, color: '#5a5048', move: { type: 'spin', speed: .07 } },
    { shape: 'gear', at: [-.4, -.22, .38], r: .16, h: 2.5, color: '#8a6a30', move: { type: 'spin', speed: -.34 } },
    { shape: 'ring', at: [0, -.07, 0], r0: .2, r1: .3, h: 1.6, color: '#c09040', move: { type: 'spin', speed: .2 }, mirror: false },          // the two counter-turning rings on the line between day and night
    { shape: 'ring', at: [0, -.07, 0], r0: .31, r1: .41, h: 1.6, color: '#707680', move: { type: 'spin', speed: -.2 }, mirror: false },
    { shape: 'slab', at: [.68, -.065, 0], size: [62, 1.6, 4], color: '#4a4038' },
    { shape: 'steps', from: [.82, -.11, .12], to: [.45, -.36, .3], n: 6, r: 3.5, color: '#6a5a48' },
    { shape: 'steps', from: [.3, -.44, .4], to: [.12, -.7, .38], n: 5, r: 3.5, color: '#6a5a48' },
  ],
  props: [
    { kit: 'torus', where: 'ring', n: 7, size: [52, 70], color: '#b88a38', glow: .08 },          // the gimbals round the mini-core
    { kit: 'plate', where: 'shell', n: 260, size: [5, 16], color: '#4a4038' },
    { kit: 'pipe', where: 'shell', n: 90, size: [6, 22], color: '#8a5a30' },
    { kit: 'bulb', where: 'shell', n: 70, size: [.5, 1.4], color: '#ff6a10', glow: 1.4 },
    { kit: 'spike', where: 'ceil', n: 60, size: [3, 12], color: '#9ab0c8', glow: .12 },          // frost on the night side
  ],
  twists: [
    { use: 'split', axis: 'z', hot: '#ff7a20', cold: '#304a8a', coldSlow: .55 },
    { use: 'arcs', n: 6, hurt: 8, sound: 'arc' },
    { use: 'falls', strata: [2], color: '#dfe6ff', hurt: 7 },
    { use: 'particles', kind: 'sparks', n: 260, speed: 3, dir: [0, 1, 0], color: '#ffb040' },
    { use: 'heartbeat', bpm: 40, depth: .18, sound: 'gears' },
  ],
  story: { mouth: 'Heat rolls up out of the hole, and the slow clank of something enormous.', enter: 'The clockwork of a world. Half of it is white hot, half is frosted black.' },
  sounds: {
    amb: { prompt: 'Inside a titanic underground clockwork forge: huge slow brass and iron gears grinding, furnace roar, distant hammer clanks, steam hiss, metallic reverb, no music', sec: 20, loop: true, lufs: -25 },
    boom: { prompt: 'Giant pressure bulkhead blown inward by depressurization: violent rush of hot gas, enormous metal door slamming with deep clang and long metallic echo', sec: 6 },
    gears: { prompt: 'One heavy slow clank of a colossal gear tooth engaging, deep iron thunk with metallic ring', sec: 1.6 },
    arc: { prompt: 'Huge crackling electric spark arcing between iron plates, sharp zap with sizzle', sec: 1.5 },
  },
};
export default [moon, mars, mercury];
