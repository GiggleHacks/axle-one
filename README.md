# MegaMan Galaxy

A space exploration game in the browser, written from scratch. You fly the polished steel ship from `generated_video.mp4` through the real solar system, with real positions for the current time, and on to the stars and the galaxy.

- Project folder: `D:\vibe\galaxy-dolly` (v1.5.0 merged v1.3.2, v1.4.1 and the Quake work here; `galaxy-dolly-quake` and `galaxy-dolly-release` are now old copies)
- Live site: https://galaxy.larrywew.fun (VPS folder `/var/www/galaxy`)

## Build and deploy

```
npm install
node tools/build.mjs          # makes dist/, static files for any web server
node tools/build.mjs --dev    # same, with source maps and no minifying
```

```
sh tools/deploy_mp.sh         # multiplayer server: service galaxy-mp on the VPS (only when server/ changed)
sh tools/deploy.sh            # the game: new version number, build, dist/ to /var/www/galaxy, leaves the live data files alone
```

The version number is on the start screen, in the top left corner while playing, and in the console (`version`). It lives in `package.json`. Every full `sh tools/deploy.sh` gives the game a new one, one past the number on the live site; for a bigger step, raise it in `package.json` first. Commit `package.json` after deploying.

Multiplayer runs as the service `galaxy-mp` in `/opt/galaxy-mp` on 127.0.0.1:8946. nginx passes `/mp` to it. `https://galaxy.larrywew.fun/mp` shows how many are flying. Browsers must be able to reach the live tile servers listed under Sources.

## Console, keys and movement

Press `` ` `` for the console. `cmdlist`, `cvarlist` and `bindlist` show everything. Settings and keys are kept in the browser.

```
bind g "impulse 6"      // g takes out the BFG
bind mouse3 +jump
unbind g
alias rj "impulse 3; wait; +jump; wait; -jump"
fov 110
invertmouse             // or m_pitch -0.022, or the switch in the help window (H)
kill
quit
writeconfig, exec default.cfg
```

`sv_` variables, `god`, `noclip`, `fly` and `give` only work alone: type `disconnect` first, `reconnect` to go back.

On foot the game follows Quake 1: 320 units a second, friction 4, air control 30, 32 units to a metre. Jump and keep holding jump to fly on the jetpack; press jump again just before you land to chain hops (`cl_autohop 0` turns that off). Turning in the air while you hop builds speed. Each world's own gravity applies, except that on giant planets and stars you jump as on Earth. An explosion pushes 8 units a second for every point of damage, and a quarter of your own blast hurts you, underground none of it. The push of your own rocket needs a jump first.

| Key | Gun | Damage |
|---|---|---|
| 1 | Shotgun | 13 a pellet, 9 pellets |
| 2 | Sniper rifle | 90 a round, 180 to the head, up to 1.5 km away. Right click looks through the scope at 8 times, the wheel goes from 2 to 24 |
| 3 | Rocket launcher | 100 blast. Hold right mouse to lock on |
| 4 | Plasma gun | 40 a ball |
| 5 | Assault rifle | 10 a round, right mouse fires a burst of three |
| 6 | BFG 9000 | kills outright, plus rays at everyone in sight. 50 cells a shot, they refill |
| 7 | Super shotgun | both barrels, 20 pellets |
| 8 | Minigun | spins up, 200 rounds |
| 9 | Flamethrower | short range fire |
| . or 0 | Gauntlet | a saw for up close, 20 a bite, seven bites a second. Held against the ground it burrows |

The two ship guns fire lasers, also while driving. Trees can be blown up. `tools/add_guns.py`, `tools/add_mod_guns.py` (from the QCDE mod files) and `tools/make_fx.py` rebuild the gun and laser assets.

## Creatures, building and jumping out

Harmless animals graze wherever you land. In the dark, things with red eyes creep up while you are not looking; a floodlight or campfire holds them off. Watchers, burrowers, wisps, visitors and three kinds of craft in the sky turn up now and then. Creatures are local: other players do not see yours. `?creatures` in the address lines up every kind, `?noaliens` turns them all off.

`B` is build mode: wall, platform, floodlight, campfire, sentry gun, roof, beacon, dome. What you build is saved in the browser, per world.

`J` jumps out at any moment. In flight over a world you fall all the way down and the ship comes to you.

When you are killed, your ship blows up where it is and a new one puts you in space beside another world. Your name is picked on the start screen and can be changed any time under PLAY on the star map. `Z` and the FIGHT button ask for a second press before moving you. `Tab` opens the star map with the player list, and picking a player flies you up to them. On foot the flashlight comes on by itself when the sun is low; switching it by hand lasts until the light changes.

What you build can be shot to pieces. Set the ship down on open sea on Earth, or hold `C` while floating, and you are under water: a sea bed made from noise around the place you went in, with fish to shoot. `F` by the ship goes back up. Flying into the Sun burns the ship up unless `F` lands it in time.

## Nests and bad nights

Most worlds stay empty for good, and that is what makes the few others count (`src/hive.js` holds the rules, `src/nest.js` puts them into the world).

- **Silent** (the Moon, Pluto, Europa and every world not named here): never a wave. One lone creature at most, a quarter of an hour apart, and it leaves you alone unless you shoot it. No pack waits there.
- **Uneasy** (Mars, Titan, Mercury): few nests, far apart, and now and then a bad night. **Hive** (Io, Venus, Uranus, Proxima b): a nest within a few km, and bad nights more often. Each hive has its own kind of creature: chargers, brutes, fliers, small ones.
- **A nest** hums, pings and blinks on the radar. F or a shot wakes it. First come the signs: the animals run, the lights sink, something calls from one side. Then wave after wave. After each one you have 20 seconds to take the chest and end it, or stay and let it grow. Dying loses the chest, not your best wave for that world. Going 300 m away, or 20 seconds in the ship, ends it too.
- **A bad night** comes by the clock, the same for everybody, once you have been on foot for 4 minutes in the dark. It stops by itself after 3 to 5 waves and leaves its chest.
- **Afterwards** nothing at all turns up for 5 minutes (`S.hush`). A nest and the waves (`src/monsters.js`) never happen at the same time.

Gnosis has waves of its own, and the Earth its cities. In the console, alone: `nest` and `night`. Records are kept in the browser as `axle.waves`.

## The quiet worlds

Everywhere but Earth it is calm nearly all the time. What does happen is rare, starts slowly, and is never announced in words.

- **Weather** (`src/weather.js`, timing in `src/climate.js`): dust storms on Mars, cold fog on the icy moons and Titan, ash on Io and Venus, a minute of small falling stones on worlds without air. One slot of time per world gives one storm or none, from the clock alone, so everybody on that world has the same weather. First come the signs, then the storm. A wall in the wind, a roof, a cave, a dome or the ship keeps it off you.
- **A home** (`src/build.js`): a fire or lamp inside walls heals you slowly and quietens the storm. The dome keeps all weather and all creatures out. The beacon blinks, is a place on the star map you can fly back to, and is where you wake up if you die within 4 km of it.
- **Shared outposts** (`src/outpost.js`, `server/mp.mjs`): the server keeps up to 3 beacons per player and world with 40 pieces around each, 40 beacons per world, for 30 days, in the same file as the holes. No names. Only whoever holds the beacon's secret word (in their browser) can change it.
- **Signals** (`src/anomalies.js`, places from `src/poi.js`): probes, dead satellites, slabs, beacons, crystals and ramps lie at fixed places on every world. Near one there is a faint ping and a dot on the radar, no marker. Ice geysers (Europa, Enceladus, Triton) and lava plumes (Io) throw you up.
- **Encounters** (`src/mystery.js`): one every 10 to 25 minutes on foot. A figure on the skyline that is gone if you run at it, something huge crossing the sky, a field of lights, a falling star that leaves a crater with a glowing stone.
- **Creatures** (`src/creatures.js`): none hostile by day. At night one now and then, drawn by open light and heat; walls or a sentry keep them at the edge of the light.

In the console: `weather dust`, `weather off`, `encounter meteor`, `signal runner`.

## The signal hunt

There are always three signals around you on every solid world but Earth, and on the sea bed: one near, one a walk away, one for the ship. The radar shows which way, a ping gets faster, a light stands over the place. No pop-ups: two short lines under the radar say how far, and what you carry. It is all local, the server knows nothing about it.

- Five kinds: a wreck, something buried (dig at the ring), something alive that runs (a shot stops it for five seconds), a distress call that is a trap, and chests under water. The old places of `src/anomalies.js` count as well.
- What you carry only counts in the ship: stand beside it or get in. Every find you carry makes the next one worth 25% more, up to three times, and from the third on something comes after you. Bringing it home starts that again.
- When you die it lies where you fell, marked on the radar and among the places on the star map. Dying again with a new haul loses the first.
- Points in the ship unlock three things for good: 12 the scanner (says what each signal is), 35 the grappling hook on every world (`E`), 80 a stronger jetpack away from Earth.
- `src/hunt.js`: the rules and all the numbers, plain arithmetic. `src/signals.js`: what you see and hear. The page LOG on the star map lists it. Kept in the browser under `axle.hunt`.

```
node test/play/signals.mjs hunt           # also: unlock, sea. The three can run at the same time
```

## The streets of Earth

In every city with a street map, on foot (`src/earth.js` decides where: Earth, on land, below 1.2 km). Nothing of this exists on other worlds or in space, and there are no missions, money, shops or messages about it.

- **Cars** (`cars.js`, `carmodels.js`, `traffic.js`, `radio.js`): `F` beside any car takes it, also from its driver. `W A S D`, `Space` for the handbrake, `H` horn or siren. Cars take damage, burn, blow up and set off the next one. Drivers brake, swerve, honk and flee.
- **People, pigeons, dogs** (`people.js`, `peds.js`): they walk, look, film, panic, and fly a long way.
- **Street things** (`props.js`): hydrants, signs, lights, bins, tanks, all of which break in their own way.
- **Police** (`heat.js`, `wanted.js`): one to five stars, from a cruiser to jets. Get out of sight, or leave the atmosphere, and they go out one by one.
- **Ramps, parachute, hook, helicopters** (`ramps.js`, `chute.js`, `grapple.js`): `E` throws the hook, `Space` in a long fall opens the parachute, helicopters stand on flat roofs.
- **Downtown Bakersfield** (`hub.js`) has its own cars, people, ramps and a helicopter pad.
- **Others** (`shared.js`): people within 3 km see the car you drive, what you blow up and your stars.

## Downtown Bakersfield

The map `bakersfielddowntown` from the BakersfieldQuake mod stands at its real place in California: search for Bakersfield, land in a street, go inside, upstairs and down into the cellar. It is loaded (12 MB) only when you come within 30 km. The Bakersfield Sign and the Beale Memorial Clock Tower stand where they are in town. After changing the map in the mod:

```
python tools/build_town.py downtown       # needs G:/Quake/Combat/BakersfieldQuake, only reads it
python tools/build_landmarks.py           # the sign and the clock tower
node test/play/bakersfield.mjs            # PICS=1 also takes pictures
```

`src/sites.js` lists the places: position, height above the sea, size. Pickups, launch pads, traffic and bots stay in Quake.

The jungle house (`isle` in `src/sites.js`) is an island at 8.5 N, 148 W, in real metres. `tools/jungle_export.gd` reads it out of its Godot project, `tools/build_jungle.py` packs it into `public/town/jungle*`. `src/jungle.js` draws it with its own sun shadows, `src/junglepack.js` unpacks it off the main thread, `src/brush.js` does walls and floors made of convex solids. Nothing there can be broken or dug up. Tests: `test/jungle.test.mjs`, `test/play/jungle.mjs` (`SHOTS=beach,39.5` takes pictures from the places in `jungleviews.mjs`), `test/play/junglefly.mjs`.

## The battle for Bakersfield

`bakersfield` in the console, or PLAY on the map, drops you over the city by parachute. Two teams fight over five flags, points come from breaking things, and `G` calls an air strike when the bar is full.

- `src/front.js`: the rules, used by the server and by the game when you play alone: flags, spawn points, how long a flag takes, how a round is won. `src/frontline.js`: the drop, the flags, the points and the air strike on the screen.
- `src/repair.js`: the city is cut into blocks of 160 m. A block is mended two hours after its first hit, once nobody has shot there for five minutes, and after three hours in any case. `MEND=1 node server/mp.mjs` makes it one minute, for tests.
- Every building in the city was checked by machine: all 234,075 have a door one can walk through, and rockets bring every one of them down. To get there `single()` in `src/bake.js` tidies the map first: buildings drawn twice become one, a shed drawn into a house moves out of it, one walled in on all sides becomes part of its neighbour, and a closed yard with a building in it gets an alley. Footprints too narrow to stand in are left out
- Whoever stands on a car rides along. At the end of a one way street the car brakes and waits until he is gone (`wait()` in `src/streets.js`). Cars keep their distance and wait for each other at crossings (`yields()`); one that is stuck, or would end up inside another, fades and comes back where there is room, so there is always a whole roof to land on
- Light: while the sun is low the sky keeps lighting the streets, the lamps come on before sunset, and a town glows in the night sky above it. `node test/play/city.mjs` measures the light in streets and rooms at five times of day, and checks that every car carries you
- The six hand made buildings (Fox Theater, Padre Hotel, the garage and the others) come down as well: `src/fall.js` counts how much of the ground floor is gone and shapes the heap that is left, `src/gash.js` cuts the holes.
- Sounds: `snd.at()` in `src/audio.js` plays one from a place, softer, duller, later and from its own side with distance. The 38 battle sounds are made with ElevenLabs by `tools/make_sounds.mjs` (key in `ELEVENLABS_API_KEY`). `node test/play/sounds.mjs` does every new thing once and checks what was heard, `node test/play/landmarks.mjs` brings all six landmarks down.
- `public/bake/`: building outlines, heights, names and kinds for all of Bakersfield, made by `tools/build_bakersfield.py`. `src/bake.js` reads them, `src/fit.js` fits rooms into an outline, `src/inside.js` furnishes them, `src/glass.js` does panes and shop signs.
- `public/town/blocks.json`, made by `tools/build_downtown.mjs`: which solid blocks of the downtown map make way for buildings with rooms. The landmarks of the map stay, and `src/gash.js` cuts the holes in them.
- Heights, uses and rooms nobody has recorded are made up from the size and place of the building.

```
node test/play/battle.mjs                 # two players: drop, flag, holes, air strike, cars, dying, mending
```

## Digging and breaking buildings

A ship that meets a building of the map at 50 m/s or more (`RAM` in `src/crater.js`) brings it down and flies on through, in flight, on wheels or onto its roof. The wheels only come off above 300 m/s straight in, or after 12 buildings in a row; above 500 m/s straight in the ship is gone. Into the ground it takes 180 m/s for the wheels and 400 for the ship, again only when most of the speed goes straight in (`DIRECT`): anything flatter skids and bounces. The gauntlet cuts the ground as well. Autopilot and landing never ram.

A rocket, a BFG ball, a ship laser or a crashing ship takes a bite out of the ground on every solid world. Holes get bigger the deeper you are, so it is possible to dig right through: about 260 rockets for the Moon. Hold jump in the air for the jetpack. At sea and on stars nothing is dug.

- `src/citylaw.js`, `src/undercity.js`: the cities in the caverns. One hole of 190 m in the dig list holds a whole one; its seed says which layer, its place what the city is like, and every piece that came down is a tiny hole of its own, so the server needs no new message. `rooms.js` opens them.
- `src/tidy.js`: keeps the panels off each other in any window. A new fixed panel is found by itself; give it a rank in `ORDER` if it matters. Checked by `test/play/tidy.mjs` (`PART=1`, `2`, `3`).
- `src/rovers.js`, `src/roverlaw.js`, `src/robots.js`, `src/endo.js`, `src/rovermodels.js`: the moon buggy and Mega Megaman (`endo.js` is its chrome skeleton body, `robots.js` how it moves).
- `src/nuke.js`, `src/nukelaw.js`: the steered rocket of the Ripper.
- `src/fury.js`, `src/furylaw.js`: streaks, chain reactions, power-ups and bosses in the waves.
- `src/stacks.js`, `src/stacklaw.js`: rock towers and arches. Each player has their own; `loose()` says what falls.
- `src/finish.js`: shade from the depth of the picture, smooth edges, and the stone material.
- `src/hollow.js`: the seven caverns and the hollow heart of Planet Gnosis. Each is one more hole in the same rock (a shell of air all the way round), so digging in, falling through and shooting the roof down need no code of their own. `bite()` there sets how fast one digs on Gnosis: 15 to 20 minutes to the middle with any gun. `src/gnosis-deep.js`: what they look like. `test/play/descent.mjs` digs the whole way, `test/play/caverns.mjs` looks into each one.
- `src/carve.js`: the shape of a hole and all holes of a world, plain maths. `src/dig.js`: drawing them, walking and flying in them.
- `src/building.js`: one building made of walls, floors and columns. Each blast cuts parts open, parts with no way down to the ground fall, and a storey that has lost about half its strength brings the building down. `src/ruin.js`: puts it in the city, with the collapse, dust and rubble.
- `src/cores/`: the core of every world. On worlds you can dig it lies at the very middle (`radial.js`: floors are pieces of spheres, and `bite()` there sets how fast you get down, by the world's size). The Sun and the gas giants keep theirs at the end of a way down.
- `test/play/tocore.mjs world lat lon minutes` digs all the way down in the real game.
- The server keeps the last 20000 blasts of each world (`HOLES` in `src/law.js`; one full dig to a core is about 4500) for 30 days and gives them to whoever arrives. Every browser works out the same holes and ruins from that list. When it is full, small holes from guns go before crash craters. They are saved in `/var/lib/galaxy-mp/holes.json`, so a restart keeps them.

## Burrowing

Take the saw (`.` or `0`), aim at the ground and hold fire: you go where you look, as deep as you like. Look steeply down and it goes dead straight, so it comes out on the other side of the world. It gets faster the deeper you are (Shift doubles it), so the Moon takes about three minutes. Let go to stop. `R` (or the orange button) throws the escape rope from anywhere down there.

The deeper, the darker: topsoil, bedrock, crystal caves, worm country, the deep dark, the mantle, the core. There are gems to drill through, worms, eyes, and things that have no business being there. A map shows your tunnel, the way out, and past a point the whole world cut open. Once deep, guns take lumps out of the walls, and floodlights (`B`) can be set up down there to light up the whole cave.

A hundred creatures, each with its own look, voice and habits, hide in dens you break into, in out of the way spots on the surface, and very rarely out on a spacewalk. There is also a secret village. All very rare; the star map's LOG tab keeps what you found. Alone, the console's `folk 1` to `folk 100`, `folk <name>` and `folk village` bring one to you.

- `src/burrow.js`: the drill, the rope, the map and the dark. `src/deep.js`: gems, crystals, worms and oddities. `src/folk.js`, `src/folktable.js`, `src/bodies.js`: the creatures and the village. `src/gloom.js`, `src/voice.js`: what they look and sound like.

## Streets, wrecks and the Moon flags

- `src/roads.js`: turns the street layer of the map tiles into a picture of the streets, and says where cars, trees and lamps stand. `src/streets.js`: shows them near the player, runs the traffic and throws things over. Everybody sees the same cars, because they come from the map and the clock.
- `src/crater.js`: how hard a hit is: fine, wheels off, or a crash. The limits are at the top. `src/bust.js`: the wheels coming off, the tumbling and the rebuild (one press of F). `src/impact.js`: the big crash and the wide view after it.
- `src/flags.js`: the six Apollo landing sites, and `src/apollo.js`: the flag, lander, rover and footprints there. Lander and rover positions are from LROC. How far the flag stands from its lander is a guess. Nobody can dig within 60 m of a flag.

## Tests

```
npm test                                  # movement rules and command line
sh test/play/server.sh                    # multiplayer server, and how smoothly others move
node test/play/bench.mjs street,fight     # frames a second, scene by scene, needs: node tools/build.mjs --dev
node test/play/move.mjs                   # also guns, console, touch: the real game in hidden Chrome, run node tools/build.mjs first
node test/play/duel.mjs ws://127.0.0.1:8971   # two players, needs: PORT=8971 ORIGINS=* FAST=1 node server/mp.mjs
```

## The player

Everyone is the player from the original Quake, with all his frames. Every new life gets two different bright colours and one of four space suits (bubble, hard, moonwalker, night glow), by chance. Two players never wear the same shirt while another colour is free. The suit is on where there is no air, and `K` changes it. The gun you use is the one in his hands. Put away, it hangs on his back and he takes out the axe.

A new gun needs one row in each of three lists in `src/gunfx.js`: `SIDE` (its picture from the side, which becomes the 3D model), `HOLD` (where the hands and the muzzle are) and `FIRE` (how he moves when it goes off). `npm test` fails until all three are there.

## Where things are

| File | Job |
|---|---|
| `src/app.js` | loading, main loop, aiming, info cards, cockpit screens, sound mix, keys |
| `src/main.js` | flight, autopilot, landing, driving, walking, spacewalks, camera |
| `src/ocean.js`, `reef.js` | under water: sea bed, light, swimming, animals; the shapes of plants, fish and ruins |
| `src/burn.js`, `warp.js` | burning up in the Sun; star streaks at speed |
| `src/blood.js` | Brutal Doom's blood: sprays, drops, guts (pictures built by `tools/build_blood.py`) |
| `src/gore.js`, `build.js`, `keys.js` | how animals die and things break apart; walls and other buildings; the key list on screen |
| `src/roads.js`, `streets.js`, `bust.js`, `flags.js`, `apollo.js` | streets, cars and trees; the ship losing its wheels; the Apollo sites |
| `src/ephem.js`, `sats.js` | where every planet, moon, spacecraft and satellite is right now |
| `src/planet.js`, `glsl.js` | planets, atmospheres, streamed imagery and terrain |
| `src/sky.js`, `world.js` | stars, Milky Way, galaxy, black hole, lighting |
| `src/near.js` | rocks, trees, grass, footprints |
| `src/ship.js`, `pilot.js`, `models.js` | ship, cockpit, pilot, spacecraft |
| `src/data.js` | facts and figures shown in the game |
| `src/aerial.js`, `city.js`, `cityworker.js` | close-up aerial photos and buildings on Earth |
| `src/sites.js`, `site.js`, `hull.js`, `townworker.js` | hand made places on the globe: the list, drawing them, walls and floors by Quake's rules, loading |
| `src/extra.js`, `overture.js` | the buildings OpenStreetMap does not have, from Overture Maps: which to add, how tall, and loading them |
| `src/debris.js` | what flies off an exploding ship or tree |
| `src/creatures.js`, `calls.js` | the creatures, and their noises made on the spot |
| `src/build.js`, `radar.js` | build mode, and the radar with its alarm |
| `src/weather.js`, `climate.js` | weather on the other worlds, and its timing and shelter rules |
| `src/anomalies.js`, `poi.js`, `mystery.js` | things to find, geysers and plumes, rare encounters |
| `src/outpost.js` | beacons and bases shared between players |
| `src/hive.js`, `nest.js` | nests and bad nights: the rules, without a page, and the nests, signs, waves and chest in the world |
| `src/sentry.js`, `horde.js` | the sentry gun (any world) and its bar |
| `src/monsters.js`, `gnosis-waves.js` | the monsters and their waves. On every world that is not silent a pack of ten different ones stands about where you step out. Shoot one and all of them come, kill one and the waves begin: 16, then 32, 64 and so on, dealt like cards so that no kind comes twice before all have come once |
| `src/torch.js`, `torchu.js` | your flashlight |
| `src/wheels.js`, `map3d.js` | tyres, skids and burnouts, the 3D map |
| `src/net.js` | plays other people back from a short buffer, so a late or lost report does not show |
| `src/frame.js`, `warm.js` | what keeps the frame rate up: depth, drawing order, a fixed number of lights, sharpness that follows the graphics card; shaders learned on the title screen |
| `src/mp.js`, `server/mp.mjs` | multiplayer: browser side and server (server decides hits and damage) |
| `tools/build_gunvote.py` | makes `gun-vote.html`, the page for choosing guns from the QCDE mod (kept out of git) |
| `src/quake.js` | Quake 1 movement and blast rules |
| `src/cmd.js`, `cvar.js`, `console.js` | commands and binds, settings, the console window |
| `src/gun.js`, `gunfx.js`, `gundata.js` | the ten guns, their effects, and the generated picture index |
| `src/ranger.js` | the player everyone is: frames, colours, suits. `tools/build_ranger.py` makes his data from your own Quake `PAK0.PAK` |
| `tools/build_hands.py` | the hands in the cockpit, out of the pilot `tools/build_pilot.py` makes |
| `src/hud.js`, `input.js`, `audio.js` | screen text and map, controls, sound |
| `tools/fetch_ephem.py`, `fetch_tle.py` | refresh live data from NASA JPL and CelesTrak |
| `tools/build_guns.py` | `python -I tools/build_guns.py raw/brutal/pk3 <duke folder>` rebuilds gun pictures and sounds from an unpacked Brutal Doom v21 and Brutal Duke Nukem 3D |
| `tools/make_sounds.mjs` | regenerates sounds, needs `ELEVENLABS_API_KEY` in the environment |

Web address options for testing: `?at=lat,lon`, `alt=km`, `t=2026-12-22T05:00:00Z`, `low`, `high`, `touch`, `scale=0.7`, `logz` (the old depth buffer), `cold` (no shader warm-up).

## Refreshing the live data

The VPS does this every 6 hours: `/etc/cron.d/galaxy-data` runs `/opt/galaxy-tools/refresh.sh` as `www-data`. The last run is logged in `/var/log/galaxy-data/last.log`, and a failed download keeps the old file. When deploying, do not overwrite `data/ephem.json` and `data/sats.tle` with older local copies. To run it by hand:

```
python3 fetch_ephem.py /var/www/galaxy/data/ephem.json
python3 fetch_tle.py /var/www/galaxy/data/sats.tle
```

Planets are calculated and never go stale. Satellite orbits drift after a week or two, and the Mars and Moon orbiters have exact data for about 8 days. After that they repeat known orbits.

## What is real and what is not

- Real: positions, sizes, spins, tilts, star map, satellite orbits, country borders, time zones, Earth terrain and imagery, Moon and Mars terrain.
- Downtown Bakersfield is built by hand from the real streets and buildings. The height of its clock tower is an estimate.
- Travel speed is a cheat. Nothing real goes faster than light.
- Brightness is adjusted for each world so dark ones can be seen.
- Exoplanet surfaces are artistic guesses. Parts of some moons and Pluto were never photographed, so they look plain.
- Buildings are real outlines. Most of the ones added from Overture have no known height, so it is guessed from their size.
- Small ground detail (rocks, grass, trees, fine bumps) is generated.
- Clouds on Earth are a typical pattern, not live weather.
- The ozone layer is drawn far brighter than real.

## Sources

NASA JPL Horizons, astronomy-engine, CelesTrak, Solar System Scope textures (CC BY 4.0), NASA/JPL/USGS maps, Sentinel-2 cloudless by EOX (contains modified Copernicus Sentinel data), AWS Terrain Tiles, MOLA, LOLA, HYG star database, Natural Earth, OpenStreetMap buildings by OpenFreeMap, further buildings by Overture Maps (ODbL; Google Open Buildings, Microsoft and others), national aerial photos (listed in the game's help), ElevenLabs for sound.

Guns, their animations and sounds, and the blood, come from Brutal Doom v21 by Sergeant Mark IV and contributors. The sniper rifle (after Unreal Tournament) and the gauntlet (after Quake 2) come from Quake Champions: Doom Edition v3.0 by the QCDE team. The boot comes from Brutal Duke Nukem 3D. Movement follows the published Quake source by id Software. The player is the original Quake player model, also by id Software. Downtown Bakersfield comes from the BakersfieldQuake mod. Doom and Quake belong to id Software, Duke Nukem to Gearbox. The original Doom data is not included, so the plasma ball picture and its hit sound are stand-ins.
