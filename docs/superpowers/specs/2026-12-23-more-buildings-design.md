# More real buildings on Earth: design and plan

Date: 2026-12-23. The approach was approved in chat ("Add them").

## Why

The user wants a more accurate Earth. The game draws OpenStreetMap buildings, which are thin or missing in much of Africa, South Asia and rural land everywhere.

## Approaches

| Approach | Verdict |
|---|---|
| Stream GlobalBuildingAtlas | No. About 2.5 TB in 5 degree files, its owners forbid streaming from the map service, heights and models are non-commercial |
| Replace OpenStreetMap with Overture | No. Manhattan would lose detail (4,373 outlines to 2,621) |
| **Keep OpenStreetMap, add Overture's buildings from other sources** | Chosen. Only ever adds |

## Behaviour

1. The worker finds the newest Overture release from its catalogue, and tries the one before if the newest has no tiles yet. Only the newest two stay online.
2. From each zoom 14 tile it takes buildings whose outline is not from OpenStreetMap, and leaves out underground ones.
3. An added building that overlaps an existing one (either centre inside the other) is dropped.
4. Height: the real one, else floors x 3.2 m, else a guess from the size of the outline that is the same on every visit.
5. Existing buildings never wait for Overture. If it is slow they show first and the rest follow. If it fails, the game is as it was.
6. A tile holds at most 30,000 buildings, 6,000 on phones. Existing ones always stay; the largest added ones come first.

Not included: heights for existing buildings, showing buildings further away, new textures.

## Plan

- `src/extra.js`: pure rules. `area(ring)`, `guess(m2, seed)`, `extras(layer, mu)`, `merge(base, add, cap)`. Tested in `test/extra.test.mjs`.
- `src/overture.js`: `overture(z, x, y)` returns the building layer or null. Finds the release, remembers it.
- `src/cityworker.js`: builds from a merged list, posts once or twice (`more: 1` on the first).
- `src/city.js`: keeps a job open while `more`, swaps the mesh and keeps its roof pictures. `C.cap`.
- `src/main.js`: phone cap. `public/index.html`, `README.md`: credits.
- `test/play/extra.mjs`: the real game over rural Bihar and Kano, and Kano with Overture blocked.
