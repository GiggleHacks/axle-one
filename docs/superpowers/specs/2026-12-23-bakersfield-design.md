# Downtown Bakersfield: design

Date: 2026-12-23. Approved in chat ("Build it").

## Why
The user made a downtown Bakersfield map for their BakersfieldQuake mod and is very happy with it. In AXLE ONE you should be able to fly to Bakersfield, land in that map, and explore it.

## Approaches
| Approach | Verdict |
|---|---|
| Rebuild downtown by hand from research | No. Loses the detail of the existing map |
| Separate level behind a loading screen | No. Breaks flying in from space |
| **Convert the compiled Quake map and set it into the globe at its real place** | Chosen. It is already to scale (12 units = 1 ft) and anchored to the Fox Theater's latitude and longitude |

## Behaviour
1. Source: `maps/bakersfielddowntown.bsp` and `.lit` (12 December 2026), G St to past Chester Ave, 18th to 21st St.
2. It loads only when the player comes near, about 12 MB. Until then, or if it fails, the game is as it was.
3. Online buildings inside the map's rectangle are left out. The land around is levelled to meet the streets, and the ground under the map is open so basements work.
4. On foot the map's own collision and Quake's own movement apply: walls, ceilings, stairs, basements. Ship, bullets and camera collide too.
5. The baked light follows the game's sun. At night streets are dark, interiors and neon stay lit.
6. The Bakersfield Sign (from the mod's generator) and the Beale Memorial Clock Tower (new) stand at their real places.
7. Search finds Bakersfield, its downtown, the Fox Theater, the sign and the clock tower.
8. Phones get smaller textures.

Left out: pickups, jump pads and teleporters, moving traffic, bots, weapons mounted in the map.
Anti-goals: a loading screen; a visible seam at the map's edge; changing the Quake mod's files.

## Calls made by the builder
- Nothing in `BakersfieldQuake` is written to. The converter reads it and works in a temporary folder.
- Textures go into texture arrays, so the map costs tens of draw calls, not two thousand.
