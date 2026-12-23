# Destructible worlds

Ask (2026-12-23): more mountains, texture and craters to explore on every planet. A rocket blows a hole in the ground you can go into, and you can keep going down, in theory right through the planet. Characters get around with a bit of a jetpack. In a city everything can be destroyed, "like a red faction". Research Red Faction first, then ship it.

## What Red Faction did
- **Geo-Mod 1** (2001, notes by its author John Slagel): the world is solid, a blast subtracts a cutter shape from it in real time. The cutter is turned at random so no two holes match, the work is spread over frames, pieces that end up cut loose are found with a flood fill and dropped, and the number of cuts per level is capped.
- **Geo-Mod 2** (Guerrilla, 2009): buildings only. They are made of parts with a load on them, and come down when too much of what carries them is gone. The ground could not be dug.

We want both: the first for planets, the second for buildings.

## Approaches
1. Voxels around the player: easy to dig, but memory and seams against the height-map planet, and no way to go thousands of km down.
2. Lower the height map: cheap, but no overhangs and no tunnels.
3. **Chosen: a list of cuts.** Each blast is one bumpy, turned ball: centre, size, seed. Rock is "below the terrain and in none of the balls". It is exact at any depth, one blast is about 50 bytes on the wire, and everybody builds the same hole from the same numbers.

## Parts
- `src/carve.js`: the maths, no graphics. Balls as cube-sphere meshes, a grid to find the ones nearby, floor, ceiling, rays, cutting triangles.
- `src/dig.js`: the holes you see. Walls of each ball cut against the others and the terrain, a hole mask for the terrain tiles, the rock shader with baked daylight, the player's body against rock.
- `src/ruin.js`: buildings in panels, floors and columns; holes; what still stands; collapse and rubble.
- `server/mp.mjs`: message `dig`. Keeps the last 600 cuts per world in memory, hands them to whoever arrives.

## Rules
- Rocket 3.4 m, BFG 8 m. Below about 50 m the rock breaks in bigger pieces: 7 percent of the depth, at most 120 km. So a planet takes a few hundred rockets, not millions.
- Gravity fades towards the middle. Past the core "down" turns round. In a big cavern you fall and fly faster.
- Your own rocket hurts half as much on the surface and not at all underground.
- Jump again in the air and hold: jetpack.
- The ship is too wide for small holes. It drives over them, and comes to the surface above you when called.
- Earth keeps its real mountains, because its real buildings stand on the same height data. All other worlds get higher ranges and more craters.
- At most 600 cuts per world. The oldest closes first.
