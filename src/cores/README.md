# Cores: how to add a world

A core is data. One object per world in a group file under `worlds/`; the engine does the rest. Do not edit the engine to add a world (use `custom`, below). Planet Gnosis has its own core and is not listed here.

| File | Worlds |
|---|---|
| `worlds/inner.js` | sun venus earth |
| `worlds/rocks.js` | phobos deimos ceres vesta |
| `worlds/jovian.js` | jupiter io europa ganymede callisto |
| `worlds/saturnian.js` | saturn mimas enceladus tethys dione rhea titan iapetus |
| `worlds/outer.js` | uranus miranda ariel umbriel titania oberon neptune triton pluto charon |
| `worlds/stars.js` | proximab t1b t1c t1d t1e t1f t1g t1h |

`worlds/examples.js` holds moon, mars and mercury. Read them first. Each group file is `export default [def, ...];` ; shared parts are in `worlds/bits.js`.

Then, from the repo root:

```
node tools/make_core_sounds.mjs sun,venus,earth --list        # what is missing for these world keys (or all)
node tools/make_core_sounds.mjs sun,venus,earth               # needs ELEVENLABS_API_KEY; only makes what is missing
node --test test/cores.test.mjs test/cores-engine.test.mjs    # validates and plays through every definition
node tools/build.mjs
```

Take keys, not group file names, as the sound tool's argument. Never print or commit the API key. The engine test fails on a sound that is played and has no file.

## Coordinates and units

- Chamber positions are **fractions of `chamber.R`** from the middle, `[x, y, z]`: y up, x towards the neck you come in by (+x), z the other way across. Sizes are **metres** unless a field says fraction.
- Depths are metres below the surface. Gravity is m/s² (Earth 9.81). Jumps go about 2.5 times less high than real physics says (quake movement).
- Colours are `'#rrggbb'`.

## The object

```js
{
  key: 'io',                      // a key of BODIES in src/data.js
  name: 'Caldera Symphony', place: 'under Loki Patera', site: [13, -51],   // [lat, lon] of the way in
  difficulty: 3,                  // 1..5: monster strength, heat/cold drain; 3+ guarantees a legendary in the vault
  theme: { rock, rock2, vein, fog, amb, light,      // colours: walls (two), glowing veins, fog, ambient, the light from the middle
           dens: .004, lightI: 1.5, reach: 80 },    // fog per metre, strength and reach (m) of that light
  strata: [ {name, to, hard, temp, atm, hazard, color, story}, ... ],
  chamber: { R, gravity, floor: -.72, invert: true, heart: {r, style, color, spin, bands} },
  seal: { name, open, color, engraving, stages: [...] },
  vault: { count, kinds, plinth, ring: {r, y} },    // or on: [platform indexes]
  reverb, footstep,
  descent: { radius: 5, turn: 34, slope: 23 },      // tunnel radius, helix radius (m), degrees
  platforms: [...], props: [...], twists: [...],
  story: { mouth, enter },        // one toast each: going in, arriving
  sounds: { amb: {...}, boom: {...}, ... },
  custom: ctx => ({ update() {} }),                 // optional
}
```

`validate()` in `rules.js` is the law; the test prints what it rejects.

### strata (3 or 4, top down)
`to`: depth of the layer's floor; each at least 25 more than the last, at most 600, and the last at least `chamber.R + 40`. `hard` 1..8, never falling: shots dig holes 1/`hard` as big, and a rock plug of that hardness (90·hard²+60 hit points, explosives ×3) blocks the tunnel at every layer boundary. `temp` °C and `atm` are shown on screen. `hazard`: `'heat'`, `'cold'` or `'pressure'` drains health (never below 20). `color` is the tunnel wall. `story` is a toast on first entering.

Monsters and weapon caches are placed from `strata` and `difficulty` automatically: more, meaner and better the deeper.

### chamber
`R` 60..225 (the hollow is 2R across). `heart`: the thing in the middle, `r` 3..R/3. `style`: `'mirror'`, `'iron'`, `'molten'`, `'star'`, `'crystal'` (anything else looks like iron). `bands`: rings turning round it. `spin` rad/s. It is solid.

Being airborne more than 12 m above the middle turns the whole chamber over, so the roof becomes the floor. `invert: false` turns that off.

### platforms
The only things to stand on besides the shell's bowl. Every one not at y = 0 is **mirrored** through the middle to the other half (so it works upside down) unless `mirror: false`.

| shape | fields |
|---|---|
| `disc`, `island` | `at`, `r` (fraction), `h` (thickness, m). Island has rock hanging under it |
| `gear` | as disc, with teeth and spokes |
| `ring` | `at`, `r0`, `r1` (fractions), `h` |
| `slab` | `at`, `size: [wide x, thick, deep z]` in metres. Not rotatable |
| `steps` | `from`, `to` (fraction points), `n` discs of radius `r` **in metres**, `h` |

Common: `color`, `style: 'glass' | 'salt' | 'iron'`, `tag` (`'crystal'` for a ringing floor), `move: {type:'spin', speed}` (rad/s), `{type:'bob', amp, period}` (m, s) or `{type:'orbit', speed, radius}` (rad/s, fraction). Moving platforms carry you.

`at` is the **middle** of the piece; its top is `at.y·R + h/2`. The floor platform is the one with `at[1] == chamber.floor`; floor props stand on it.

**The way in:** you arrive at x = R, with the neck floor at y = −6 m. A porch 16 m long is added for you. Lay a bridge from there to the rest: a slab at y ≈ −.055 (fraction) reaching from about x = R − 18 inwards, with its top no more than 0.6 m off −6 (more needs a jump).

### props (instanced scenery)
`{kit, where, n, size: [min, max], color, glow, solid, flat, y}`

- `kit`: `prism spike rock column arch torus plate mushroom bulb pipe` (each one unit tall, scaled by size in metres)
- `where`: `shell` (growing inwards off the wall), `ceil` (upper wall), `floor`, `volume` (floating), `ring` (round the middle, at height fraction `y`, sizes stepping from min to max)
- `solid: true`: walked into (floor only; column spike rock prism mushroom). `flat`: squashed to a pool or disc. `glow` 0..1.5.

### seal
The door at the chamber's side; `stages` (1..4) fall one after another. `open`: `'inward'` (default), `'collapse'`, `'iris'`. `color` is the door, `engraving` a line of text on it.

| type | fields | |
|---|---|---|
| `wall` | `hp`, `bullets` (damage factor, default 1), `boost` (explosive factor, default 2) | shoot it down. `color` piles that masonry over the door |
| `seam` | `hp`, `boost` | explosives only (unless `bullets` > 0) |
| `nodes` | `n` (1..8), `hp`, `layout`, `r`, `window`, `bullets` | destroy them all. `layout`: `'ring'` (bolts round the door, `r` = fraction of it), `'pylons'` (standing before it), `'sides'` (on the side walls). `window`: seconds between the first and the last, or they grow back. `color` is theirs |
| `rhythm` | `period` (s), `hits`, `tol` (s, .22), `splash` (hp, 1600) | single shots on the beat, which you hear near it; or explosives |

Every stage needs `type` and `label`; `goal` replaces the line on screen. For scale: a rocket does about 270 to a wall, rifle fire roughly 13 a round.

### vault
`count` 2..8 weapons, tier 2 and up, from `kinds`: `grenade beam vortex bfg homing rocket rail hitscan nova plasma bullet melee blade`. `plinth`: `'glass'`, `'salt'`, `'anvil'`. Either `ring: {r, y}` (fractions; put a platform under it) or `on: [indexes into platforms]` (they ride those). They appear when the seal is open and somebody is inside.

### reverb, footstep
`reverb`: `cavernous metallic underwater crystalline cathedral`. `footstep`: `dust rock sand snow ice grass mud metal street cave`.

### sounds
`{name: {prompt, sec, loop, lufs}}` → `public/snd/core_<key>_<name>.mp3`. `amb` and `boom` are required. Names `[a-z0-9]`, prompt 10..450 characters, `sec` .5..22, `lufs` default −24 (ambience about −27). Twists refer to sounds by `name`. Shared sounds (hit, break, node, resist, beat, vault, plate) are in `worlds/index.js`.

## twists
`twists: [{use: 'wind', ...options}]`. At least one.

| use | options (defaults in `twists.js`) | does |
|---|---|---|
| `wind` | period, dur, speed (m/s), sound | gusts that push you and curve rockets |
| `windloop` | radius (fraction), width (m), height (fraction), speed, sound | a ring of wind that flings you round |
| `pads` | list `[[x,y,z],...]`, power (m/s up), style `geyser bubble mushroom`, period (0 = when stepped on), color, sound | launch pads; put them on a platform's top |
| `pressureWave` | period, power, sound | a wave from the middle; fires all pads, throws you off the floor |
| `sweep` | period, height (fraction), hurt, launch, color, sound, from `'heart'` | a ring of light to jump |
| `heartbeat` | bpm, depth, sound | the light beats |
| `ice` | k (.96) | slippery floor |
| `shootables` | kind `chime lantern crystal bubble`, n, r (m), rr, y (fractions), color, sound, limit | hung things that answer shots; lanterns dim the hall, popped bubbles wake creatures |
| `mirror` | rays, color, sound | shots on the middle split into beams |
| `flipShot` | sound | shooting the middle flings you past it, so down turns over |
| `curtains` | n, color, w, h, rr | veils that muffle sound |
| `split` | axis `x z -x -z`, hot, cold, heat (hp/s), coldSlow, hotName, hotText, coldName, coldText | two halves, two climates, two lights |
| `tilt` | amp (rad), period | the view leans |
| `particles` | kind `dust snow spores rain sparks bubbles`, n, speed, dir `[x,y,z]`, color, size | things in the air (dir `[1,0,0]`: sideways snow) |
| `stillDust` | rings, n, color | dust rings that hang still until you move fast |
| `recoil` | strength | each shot pushes you back |
| `tornado` | n, color, r (fraction), h | dust devils that lift you |
| `arcs` | n, hurt, color, every (s), sound | lightning between wall and middle |
| `lichen` | n, color | carvings that light when there is fighting |
| `footsteps` | silent, ring (platform tag), sound | silent boots, except where the floor rings |
| `falls` | strata `[indexes]`, color, hurt, every (m), name | falls in the tunnel that burn |

A new behaviour that several worlds want: add it to `TWIST` in `twists.js` **and** its name to `TWISTS` in `rules.js`.

## custom(ctx)
For one world only. Called when the chamber is drawn; return `{update(), shot(solid, dmg, at), step()}` (all optional). Positions are chamber metres (from the middle), already turned over for you.

- Read: `ctx.t`, `ctx.dt`, `ctx.R`, `ctx.floor` (y of the floor), `ctx.me {x, y, z, speed, inside, onFloor, air, tag}`, `ctx.firing`, `ctx.battle()`, `ctx.rng()`, `ctx.THREE`, `ctx.def`, `ctx.U` (light uniforms, for `art.mat(U, color, ...)`)
- Add to the scene: `ctx.add(object3d)` or `ctx.content`. Freed for you.
- Act on the player: `push(x,y,z)` (m this frame), `launch(m/s)`, `kick(m/s)`, `slow(k)`, `slip(k)`, `hurt(hp)`, `drain(hp/s)`, `shake(a)`, `roll(rad)`, `muffle(bool)`, `flip()`, `toast(title, text)`
- Also: `gravity(k)` (this frame's share of the chamber's gravity), `heal(hp)`, `ambience(name)` (which of the world's looping sounds is the bed), `flipped`, `fixed` (scene group for the way down, in `me.local` coordinates). An `orbit` mover may add `rise` (fraction of R): its circle is tilted, a track to ride
- Act on the place: `light(factor)` and `flare(extra)` (this frame), `wake(n, at)` (creatures), `sound(name, at, {v, ref, rate})`, `target({pos, r, onShot(dmg)})` (something shootable; `pos` is a Vector3 you may move)

- Own solids and looks: `solid({t:'box'|'cyl'|'ring'|'ball', ...})` (chamber metres; returns its place, move it to move it; `s.off = true` removes it), `mat(color, {glow, alpha, grain, vein, veinC})` (lit by the core's own light), `stagesLeft()` (seal stages still standing)

`step()` returns a sound name for the footstep, `''` for silence, or nothing for the usual.

## Where things are

`index.js` engine and hooks · `rules.js` numbers, seal, loot, validation (no graphics) · `geom.js` the descent, air and solids (no graphics) · `art.js` meshes and materials · `twists.js` behaviours.

In the browser console: `AX.CO.visit('mouth' | 'seal' | 'chamber' | 'p0')`, `AX.CO.open()`, `AX.CO.fire('p0' | 's0' | 's1n2')`, `AX.CO.info()`. You must be on foot on that world, near its site.
