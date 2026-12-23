# Downtown Bakersfield Implementation Plan

> Executed inline in the session that wrote it (superpowers:executing-plans). The user asked for the build to go ahead.

**Goal:** land in the user's Quake map of downtown Bakersfield at its real place on Earth.
**Architecture:** `tools/build_town.py` turns a compiled Quake map into `public/town/<key>.*`. `src/site.js` places, draws and collides it. `City` owns the sites, so ground, walls and bullets reach them through the calls the game already makes.
**Tech Stack:** Python (numpy, PIL), three.js, node:test, playwright-core.
**Spec:** docs/superpowers/specs/2026-12-23-bakersfield-design.md

## Global Constraints
- Never write inside `G:\Quake`. Never commit, push or deploy without being asked.
- Small edits in shared files: other sessions are changing `city.js`, `main.js`, `quake.js`.
- 12 map units = 1 ft. Player movement is 32 units = 1 m, so speeds convert by 39.3701 / 32.
- PC budget: one browser at a time, low priority for long jobs.

## Review Focus
- The download fails or is slow: online buildings still appear, no hole in the ground.
- Walking or driving across the map's edge, both ways: no wall, no fall.
- Player saved, respawning or called back while in a basement: stays on the basement floor, not the street.
- A thin awning above the camera or a bullet: neither jumps on top of it.
- Two players inside the same building: each sees the other on the right floor.

## Tasks
1. **Converter.** `tools/build_town.py` -> `.bin` (header + geometry + point and player hulls), texture strips, light map. Check: header counts match the source, spots are not in solid.
2. **`src/hull.js`** (pure). `contents(H, p)`, `trace(H, a, b)`, `slide(H, o, v, dt, onGround)`. Test `test/hull.test.mjs` on the real data: floor under each named spot, a wall stops you, stairs climb, a basement floor is below the street.
3. **`src/site.js` + `src/sites.js` + `src/townworker.js`.** Place, load, draw, `has(p)`, `floor(p, from)`, `inside(p)`, `wall(p, pad, lo, hi)`, `move(m, dt, ev)`.
4. **Hooks.** `planet.js` (levelled elevation, hole, ground), `city.js` (sites, left-out buildings), `cityworker.js` (cut), `quake.js` (`e.hull`), `near.js` (no grass or rocks), `gun.js` and the camera in `main.js`.
5. **Sign and clock tower.** `.map` from the generator / new brushes, compiled with ericw tools in a temporary folder, same converter.
6. **Search.** `SITES` entries and places.
7. **Browser test** `test/play/bakersfield.mjs`: land, walk in, basement, edge both ways, failed download, frame time; screenshots checked by eye.
