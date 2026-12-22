# Horde Runs Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the head waves into runs: shoot a crate for an upgrade after every wave, five new heads, saved records and one key to start again.

**Architecture:** Everything runs in the player's own browser, as the heads do today. Rules that need no page live in `src/rules.js` and are tested with `node --test`. `src/run.js` holds the state of a run, health taken by heads, records and the summary. `src/foes.js`, `src/crates.js` and `src/boons.js` hold the new heads, the crates and the upgrade effects. `src/horde.js` keeps spawning, thinking and bursting, and calls them.

**Tech Stack:** JavaScript modules, three.js 0.188, esbuild, node:test, playwright-core with the installed Chrome. No new packages.

**Spec:** `docs/superpowers/specs/2026-12-22-horde-runs-design.md`. Read it first. Numbers marked [tune] there may change in Task 9 only.

## Global Constraints

- Work in a git worktree on branch `horde-runs`, made from `master` at `45a0d4a` or later. Never edit, commit or switch branch in `D:\vibe\galaxy-dolly` itself: another session works there.
- No change to `server/mp.mjs`. No deploy. No change to the What's new page or the version number.
- An upgrade never changes damage or push on pilots, ships or drones. Upgrade effects never go through `mpx.hit`, `mpx.fire` or `gun.credit`.
- Living heads stay capped at `ALIVE` (48, or 26 on low), plus at most 3 from a splitter. Gibs stay capped at `GIBS`.
- With `ALIENS = false` the build works and the sentry gun works, with no crates, summary or KICK button.
- No new downloads: shapes are built in code, sounds are existing ones at another pitch.
- Positions are km in the world's own axes. Heights and distances in this plan are metres unless marked.
- Match the code style around you: dense lines, one header comment per file, short comments that say why.
- This PC is also a workstation: one browser test at a time, no two heavy jobs together.

## Review Focus

1. **Dying in the same moment a crate is picked or a wave clears:** the summary shows, and the next run starts with no upgrade. Pinned in Task 6.
2. **Crates on a steep hill or beside buildings:** all three can be seen and hit. Pinned in Task 6.
3. **Saved data that is blocked, broken or from the future:** the game plays on with no records and no error. Pinned in Tasks 2 and 3.
4. **A last head that keeps its distance or gets left behind:** every wave can be finished. Pinned in Task 5.
5. **Enter while the map, chat or console is open, or with no summary showing:** it does what it does today. Pinned in Task 3.

## Files

| File | Job |
|---|---|
| Create `src/rules.js` | Pure rules: waves, health, damage on heads, upgrades, crate offers, records. No three.js, no page |
| Create `src/run.js` | Run state, health taken by heads, pause, cheats, saving, summary panel |
| Create `src/foes.js` | Looks and behaviour of the new heads, spit globs, boss and its bar |
| Create `src/crates.js` | Crates: rise, label, hit, pick, sink |
| Create `src/boons.js` | What the upgrades do |
| Modify `src/horde.js` | Spawning by kind, bursting, who gets credit, calls into the files above |
| Modify `src/gun.js` | Hit radius per target, tracker skips crates, blast hook |
| Modify `src/quake.js`, `src/main.js` | Second jump, landing hook |
| Modify `src/sentry.js` | Wait multiplier, clearing, firing hook |
| Modify `src/arena.js`, `src/app.js`, `src/console.js` | Death hook, health shown, Enter, cheat mark, test access |
| Modify `public/index.html`, `public/style.css` | KICK button, summary, boss bar |
| Create `test/rules.test.mjs`, `test/play/runs.mjs`, `heads.mjs`, `crates.mjs`, `boons.mjs`, `fair.mjs` | Tests |

---

### Task 1: Waves and damage as pure rules

**Files:** Create `src/rules.js`, `test/rules.test.mjs`.

**Interfaces — Produces:**
- `KINDS: { [kind]: { hp, size, speed, from, hr } }` for `floater, sprinter, armoured, spitter, splitter, boss`. `hr` is the hit radius in metres.
- `waveSize(w: number, home: boolean): number`
- `isBoss(w): boolean`
- `waveOf(w, home, rnd = Math.random): string[]` — kinds in the order they come
- `hpMul(w, home): number`, `headHp(kind, w, home): number`
- `headDmg(weapon: number, n: number): number`
- `soak(h: { kind, helm: boolean, max: number }, dmg, weapon, n): { dmg: number, pop: boolean }` — `pop` means the helmet comes off

- [ ] **Step 1: Set up the worktree**

Use superpowers:using-git-worktrees. Branch `horde-runs`. Then copy what git does not carry and check the start is good:

```bash
cp D:/vibe/galaxy-dolly/public/horde/head.* public/horde/
cp D:/vibe/galaxy-dolly/public/whats-new/head.jpg public/whats-new/
cp -n D:/vibe/galaxy-dolly/docs/superpowers/plans/2026-12-22-horde-runs.md docs/superpowers/plans/
npm ci
npm test
node tools/build.mjs && node test/play/merged.mjs
```

Expected: `fail 0`, then `all N good`. If `merged.mjs` fails here, write down which lines: they are not caused by this work.

- [ ] **Step 2: Write the failing tests** in `test/rules.test.mjs`

```js
const seq = (s = 1) => () => (s = (s * 16807) % 2147483647) / 2147483647;
test('wave sizes stay as they were', () => { assert.deepEqual([1, 5, 10, 30].map(w => waveSize(w, true)), [5, 25, 60, 60]); assert.deepEqual([1, 5, 6, 30].map(w => waveSize(w, false)), [3, 7, 8, 8]); });
test('every wave from 1 to 30 follows the rules', () => { for (const home of [true, false]) for (let w = 1; w <= 30; w++) for (let s = 1; s < 20; s++) {
  const L = waveOf(w, home, seq(s)), boss = L.filter(k => k === 'boss').length, rest = L.filter(k => k !== 'boss'), special = rest.filter(k => k !== 'floater');
  assert.equal(boss, w % 5 ? 0 : 1); assert.equal(rest.length, w % 5 ? waveSize(w, home) : Math.floor(waveSize(w, home) / 2));
  assert.ok(special.length <= rest.length / 2); for (const k of rest) assert.ok(KINDS[k].from <= w, k + ' in wave ' + w);
} });
test('a new head comes alone or in twos', () => { for (const home of [true, false]) for (const [k, w] of [['sprinter', 2], ['armoured', 4], ['spitter', 6], ['splitter', 8]]) { const n = waveOf(w, home, seq(3)).filter(x => x === k).length; assert.ok(n === 1 || n === 2, `${k} ${n}`); } });
test('health grows for ever, added up', () => { assert.equal(hpMul(10, true), 1); assert.ok(Math.abs(hpMul(20, true) - 1.8) < 1e-9); assert.equal(hpMul(6, false), 1); assert.ok(Math.abs(hpMul(16, false) - 1.8) < 1e-9); });
test('boss health', () => { const b = headHp('boss', 5, true); assert.equal(headHp('boss', 10, true), b * 1.5); assert.equal(headHp('boss', 15, true), b * 2); assert.ok(Math.abs(headHp('boss', 5, false) - b * .6) < 1e-9); });
test('gun damage is what it was', () => { assert.deepEqual([[0, 5], [2, 2], [3, 1], [8, 1], [10, 1], [11, 2], [12, 2], [13, 3], [14, 1]].map(a => headDmg(...a)), [5, 12, 2.5, 4, 2.2, 10, 40, 12, 3]); });
test('a helmet soaks, a kick or a direct BFG takes it off', () => { const h = { kind: 'armoured', helm: true, max: 6 }; assert.ok(Math.abs(soak(h, 10, 2, 1).dmg - 1.5) < 1e-9); assert.deepEqual(soak(h, 3, 14, 1), { dmg: 0, pop: true }); assert.deepEqual(soak(h, 40, 12, 2), { dmg: 0, pop: true }); assert.equal(soak(h, 20, 12, 1).pop, false); assert.deepEqual(soak({ ...h, helm: false }, 3, 14, 1), { dmg: 3, pop: false }); });
test('one BFG shot takes at most half a boss', () => { const h = { kind: 'boss', helm: false, max: 600 }; assert.equal(soak(h, 40, 12, 2).dmg, 150); assert.equal(soak(h, 9999, 13, 50).dmg, 150); });
```

- [ ] **Step 3: Run** `node --test test/rules.test.mjs`. Expected: fails, `rules.js` not found.

- [ ] **Step 4: Write `src/rules.js`** with these values

| Kind | hp | size | speed | from | hr |
|---|---|---|---|---|---|
| floater | 4 | 1 | 1 | 1 | 1.05 |
| sprinter | 2 | .6 | 1.8 | 2 | .8 |
| armoured | 6 | 1.1 | .8 | 4 | 1.05 |
| spitter | 4 | 1 | 1 | 6 | 1.05 |
| splitter | 8 | 1.5 | .8 | 8 | 1.3 |
| boss | 600 | 4.4 | 1 | 5 | 1.7 |

  - `waveSize`: the two formulas now in `horde.js`.
  - `hpMul`: `1 + .08 * max(0, w - 10)` on Uranus, `w - 6` elsewhere. Not used for the boss.
  - Boss health: `600 * (1 + .5 * (w / 5 - 1)) * (home ? 1 : .6)`.
  - `waveOf`: `n` is the number of heads without the boss: `waveSize`, or half of it rounded down in a boss wave. `special = min(floor(n / 2), round(n * min(.5, .1 + .04 * w)))`, at least 1 when a kind is new this wave. A new kind comes 1 time when `n < 12`, else 2, and first. The other specials are drawn evenly from kinds with `from < w`, the rest are floaters, shuffled. `boss` always goes first in the list.
  - `headDmg`: the map now inside `mpx.dhit` in `horde.js`, plus 9 → 2.2 as there. Unknown weapon → `n`.
  - `soak`: helmet lets through 15%. For a boss, weapon 12 with `n >= 2` does exactly `max / 4`, weapons 12 and 13 otherwise at most `max / 4`.

- [ ] **Step 5: Run** `npm test`. Expected: `fail 0`.

- [ ] **Step 6: Commit** `git add src/rules.js test/rules.test.mjs docs && git commit -m "Horde rules: waves with new heads, health and damage"`

---

### Task 2: Upgrades, crate offers and records as pure rules

**Files:** Modify `src/rules.js`, `test/rules.test.mjs`.

**Interfaces — Produces:**
- `UPGRADES: { [id]: { name: string, line: string, v: any[] } }` — `v[level - 1]` is the value, `v.length` the top level
- `offer(lv: {[id]: number}, rnd = Math.random): string[]` — 0 to 3 different ids
- `take(lv, id, by = 1): number` — raises `lv[id]`, never above the top, gives the new level
- `readRecords(text: string | null): { uranus: Rec | null, other: Rec | null }`, `Rec = { wave, kills, combo, world }`
- `better(recs, set: 'uranus' | 'other', run: { wave, kills, combo, world }): { recs, record: boolean, first: boolean }` — new object. `record` only when the wave is higher than an earlier one

| id | name | line | v |
|---|---|---|---|
| split | Split rockets | Rockets throw out small bombs | `[3, 5]` bombs |
| chain | Big chain | Bursting heads reach further | `[4.5, 6]` m |
| bounce | Bouncing bullets | Shotgun and Ripper hits jump to the next head | `[1, 2]` jumps |
| arc | Arc plasma | Plasma zaps heads nearby | `[2, 4]` heads |
| frost | Frost | Heads you hit slow down | `[.35, .6]` |
| boot | Heavy boot | Kicked heads fly and burst what they hit | `[{ x: 3, dmg: 4 }, { x: 5, dmg: 8 }]` |
| pound | Ground pound | Land hard to hurt heads around you | `[{ dmg: 3, r: 5 }, { dmg: 6, r: 7 }]` |
| bomb | Combo bomb | Every 10 in a row sets off a blast | `[6, 12]` |
| jump | Double jump | Jump again in the air | `[1]` |
| suit | Thick suit | Bites and spit hurt less | `[.65, .4]` of the damage |
| rocket | Rocket sentries | Sentries also fire rockets | `[4, 2.5]` s |
| quick | Quick sentries | The next sentry comes sooner | `[.6, .35]` of the wait |

- [ ] **Step 1: Write the failing tests**

```js
test('offers are different and never past the top', () => { for (let s = 1; s < 200; s++) { const lv = { jump: 1, split: 2 }, o = offer(lv, seq(s)); assert.equal(o.length, 3); assert.equal(new Set(o).size, 3); assert.ok(!o.includes('jump') && !o.includes('split')); } });
test('offers run dry', () => { const lv = Object.fromEntries(Object.entries(UPGRADES).map(([k, u]) => [k, u.v.length])); assert.deepEqual(offer(lv), []); lv.arc = 1; assert.deepEqual(offer(lv), ['arc']); });
test('two levels at once stop at the top', () => { const lv = {}; assert.equal(take(lv, 'split', 2), 2); assert.equal(take(lv, 'jump', 2), 1); });
test('records per set', () => { let r = readRecords(null); assert.deepEqual(r, { uranus: null, other: null }); let b = better(r, 'uranus', { wave: 4, kills: 30, combo: 9, world: 'Uranus' }); assert.ok(b.first && !b.record); b = better(b.recs, 'uranus', { wave: 3, kills: 50, combo: 2, world: 'Uranus' }); assert.ok(!b.record); assert.deepEqual([b.recs.uranus.wave, b.recs.uranus.kills, b.recs.uranus.combo], [4, 50, 9]); assert.equal(b.recs.other, null); assert.ok(better(b.recs, 'uranus', { wave: 5, kills: 1, combo: 1, world: 'Uranus' }).record); });
test('the other set keeps the world of its best wave', () => { let b = better(readRecords(null), 'other', { wave: 6, kills: 1, combo: 1, world: 'Io' }); b = better(b.recs, 'other', { wave: 2, kills: 9, combo: 9, world: 'Mars' }); assert.equal(b.recs.other.world, 'Io'); });
test('broken records count as none', () => { for (const t of ['', '{', '[]', 'null', '7', '{"uranus":{"wave":"x"}}', '{"uranus":{"wave":-3,"kills":1,"combo":1}}', '{"uranus":5,"other":[]}']) assert.deepEqual(readRecords(t), { uranus: null, other: null }, t); });
```

- [ ] **Step 2: Run** `node --test test/rules.test.mjs`. Expected: the new tests fail, the ones from Task 1 pass.
- [ ] **Step 3: Implement** the five exports. A record is valid only when `wave`, `kills` and `combo` are finite numbers of 0 or more; `world` falls back to `''`.
- [ ] **Step 4: Run** `npm test`. Expected: `fail 0`.
- [ ] **Step 5: Commit** `"Horde rules: upgrades, crate offers and records"`

---

### Task 3: A run that starts, pauses, ends and is remembered

**Files:** Create `src/run.js`, `test/play/runs.mjs`. Modify `src/horde.js`, `src/arena.js` (`ouch`, `harm`, `got` case `tag`), `src/app.js` (lines with `S.hp < 100`, `hud.life`, `case 'Enter'`, `window.AX`), `src/sentry.js`, `src/console.js` (`give`), `public/style.css`, `test/play/all.sh`.

**Interfaces:**
- Consumes: `readRecords`, `better`, `waveOf`, `headHp`, `UPGRADES`.
- Produces in `src/run.js`:
  - `RUN = { on, wave, kills, combo, best, lv: {}, cheat, ended }`
  - `begin()`, `wave(w)`, `popped(mine: boolean)`, `end(how: 'heads' | 'death' | 'left')`
  - `val(id): any` — the upgrade's value at the level owned, `null` when not owned or no run is on
  - `paused(): boolean` — a run is on and the player is not on foot
  - `shown(): number` — health on screen, `max(0, S.hp - S.bit)`
  - `bite(n: number): void` — head damage: suit, `S.god`, red flash, death at 0
  - `showing(): boolean` — the summary is up
- Produces in `src/horde.js`: `start(w = 1, kinds = null)` clears heads and starts wave `w` in 2 s with full health and full guns (`kinds` replaces `waveOf`, for tests); `again(): boolean` starts a run when the summary shows and says if it did; `died()` for deaths that are not by heads.
- Produces in `src/sentry.js`: `clear(body)` removes every sentry there with a small burst and no toast, and sets the wait to 0.
- `window.AX` gains `RN` (all of `run.js`).

**Behaviour decided here:**
- `H` in `horde.js` keeps spawning state only. `kills`, `combo` and `best` move to `RUN`.
- Credit names passed as `by`: `'you'` a gun or kick, `'boon'` an upgrade, `'chain'` a chain started by either, `'sentry'`, `'schain'` a chain started by a sentry. `mine = by is you, boon or chain`. Only `mine` builds the combo. All count for popped.
- Head damage is kept in `S.bit`, apart from `S.hp`. It returns to 0 together with health after 6 s without damage. While `paused()`, `S.hpT` moves along with time so nothing heals.
- `harm()` alone dies when `S.hp - S.bit - n <= 0`. `ouch(hp)` online, after taking the server's number, dies by heads when `shown()` is 0.
- `got` case `tag` for the player calls `HO.died()` after the respawn.
- While `paused()`: no spawning, thinking, bursting or damage to heads, and sentries get a target list without heads.
- Cheat mark: `S.god`, `S.noclip`, any `sv_` value different from `DEF`, or `give` during a run.
- Storage key `axle.horde`, every access in try/catch, written at each new wave and at the end.
- Killed by heads: health 100, stay where you are, short fade. No `M.respawn()`.
- Enter: `action('Enter')` first tries `HO.again()`, and only when the player is on foot and no window (map, help, console, chat) is open.

**Summary text**, in order, using the look of `#horde` (same colours, border and font), centred, 44 px button:

```
THE HEADS GOT YOU            (or: YOUR RUN IS OVER, for any other death)
WAVE 9   your best is 11     (or: NEW RECORD, best was 8 / your first record / not counted)
popped 143   best combo x12
Split rockets 2 · Big chain 1
[Enter] AGAIN                (key from label('nextgoal'), phones: AGAIN)
```

It goes after 15 s, after walking 10 m, or on entering the ship. The bar shows `WAVE 4 · best 11`. `NEW RECORD` pops once per run, never on the first. `end('left')` shows a toast: `Run over at wave 4`, `Your best is 11.`

- [ ] **Step 1: Write the failing browser test** `test/play/runs.mjs` with `rig(1)` on the Moon. Checks, each an `ok(...)`:
  - `start(1)` then all heads burst through `AX.HO.damage(h, 99, 'you')` → `RUN.wave` becomes 2 (until Task 6 the next wave comes after 4.5 s)
  - `RN.bite(200)` → summary visible, `RUN.on` false, no heads left, player within 1 m of where they were, `RN.shown() === 100`
  - Enter → `RUN.on` and wave 1 within 4 s, `RUN.kills === 0`
  - own rocket at the feet twice → summary says `YOUR RUN IS OVER`
  - `localStorage['axle.horde']` holds the wave under `other` with world `Moon`; reload → bar shows `best`
  - with `S.god` once during a run → `not counted` and storage unchanged
  - `localStorage['axle.horde'] = '{'`, and separately `Storage.prototype.getItem`/`setItem` that throw → page loads, a run starts and ends, no `PAGEERROR`
  - Enter with no summary → today's action (autopilot or toast), run not started; Enter with the map open and summary up → run not started
  - two sentries built, `S.mode` set to `'LANDED'` during a wave → for 3 s head count, head health and positions stay the same, `AX.HO.damage` does nothing, bitten health does not return; back on foot it goes on
  - after `bite(200)` no sentries are left on the Moon
  - 5 bursts with `by = 'sentry'` → `RUN.kills` 5, `RUN.combo` 0; 3 with `'you'` → combo 3
- [ ] **Step 2: Run** `node tools/build.mjs --dev && node test/play/runs.mjs`. Expected: fails, `AX.RN` missing.
- [ ] **Step 3: Implement** the above.
- [ ] **Step 4: Run** `npm test`, `runs.mjs`, `merged.mjs`, `move.mjs`. Expected: `fail 0` and `all N good` for each.
- [ ] **Step 5: Add `runs` to the list in `test/play/all.sh`, commit** `"Runs: any death ends one, records are kept, Enter starts again"`

---

### Task 4: Sprinters, armoured heads and splitters

**Files:** Create `src/foes.js`, `test/play/heads.mjs`. Modify `src/horde.js` (`make`, `think`, `damage`, `burst`, `draw`, spawning), `src/gun.js` lines 139, 162, 168 (hit radius), `public/index.html`, `public/style.css`, `all.sh`.

**Interfaces:**
- Consumes: `KINDS`, `headHp`, `headDmg`, `soak`, `start(w, kinds)`.
- Produces: heads carry `{ kind, hr, max, helm, slow: { k, t } }`. `foes.dress(h)` sets looks. `foes.meet(kind)` shows its hint once ever. `damage(o, dmg, by, weapon = null, n = 1)` applies `soak`. Anything in `mpx.drones()` may have `hr`; `gun.js` uses `o.hr || 1.05` in `near()`, `o.hr || 1` for blasts and BFG rays.

**Decided here:**
- One shared head shape. One material per kind made once by cloning `headMat`: sprinter `0xff8a7a`, spitter `0x8dff9a`, splitter `0xc9a0ff`, others unchanged.
- Helmet: half sphere with a brim, steel, one shared shape. When it pops it flies off as a loose piece, sound `clang`.
- Sprinter: no sideways sway, gargle pitch 1.6. Splitter: bursts into 3 sprinters 0.8 m apart that cannot bite for 0.6 s. They count in `left`.
- Hints through `hud.hint('head_' + kind, title, text)`:

| Kind | Title | Text |
|---|---|---|
| sprinter | Sprinters | Small and fast, but they burst easily. Shoot early. |
| armoured | Armoured heads | Bullets hardly hurt them. Kick the helmet off first, key ${label('kick')}. (phones: Kick the helmet off first.) |
| spitter | Spitters | They keep their distance and spit. Step aside, then go after them. |
| splitter | Splitters | One bursts into three. Not next to you. |
| boss | BIG GARGLE | He gets louder before he does something. Move sideways. |

- KICK button: `<button data-a="kick" id="t-kick">KICK</button>`, shown with `.foot`, hidden when `ALIENS` is false.

- [ ] **Step 1: Write the failing test** `heads.mjs`:
  - `start(1, ['armoured'])`: 10 Ripper hits (`mpx.dhit(h, 10, 1)`) leave it alive with the helmet; `mpx.dhit(h, 14, 1)` takes the helmet and no health; three more Ripper hits burst it
  - `start(1, ['splitter'])`: bursting it leaves 3 sprinters, the wave is not cleared until they are gone
  - `start(1, ['sprinter'])`: from 40 m it reaches the player in less time than a floater
  - a real shotgun shot aimed 0.95 m beside a sprinter misses, the same beside a floater hits
  - phone rig (`{ mobile: true, w: 915, h: 412 }`): `#t-kick` is visible on foot, overlaps no other visible button or the stick, and a tap sets `gun.kickAt`
  - no `PAGEERROR`, and a snapshot `heads` with one of each for looking at
- [ ] **Step 2: Run it.** Expected: fails on the first check.
- [ ] **Step 3: Implement.** Spitter and boss spawn as plain floaters with their looks until Task 5.
- [ ] **Step 4: Run** `npm test`, `heads.mjs`, `merged.mjs`, `guns.mjs`, `touch.mjs`. Expected: all good.
- [ ] **Step 5: Look at the snapshot yourself:** kinds can be told apart at 20 m.
- [ ] **Step 6: Commit** `"Sprinters, armoured heads and splitters, and a KICK button on phones"`

---

### Task 5: Spitters and the boss

**Files:** Modify `src/foes.js`, `src/horde.js`, `test/play/heads.mjs`, `public/style.css`.

**Interfaces:**
- Consumes: `bite(n)`, `start`, heads as in Task 4.
- Produces: `foes.think(h, dt, me): boolean` — true when it moved the head itself. `foes.GLOBS: []`, `foes.spit(from, dir)`, `foes.update(dt, fq)`, `foes.clear()`.

**Decided here:**
- Glob: straight line with a slight drop (gravity × .15), 14 m/s, 10 damage within 0.6 m of the body, splats on ground or after 5 s. At most 40 alive, 20 on low (oldest goes first).
- Spitter: moves in when over 25 m away, back when under 15 m, sideways in between. Swells for 0.6 s, then spits, every 3 s. At most 4 alive: a fifth in the queue waits and the next head comes instead. **When it is the only kind left in the wave, it stops backing off**, so a wave can always be finished.
- Boss picks a move every 4 s, never the same twice in a row:

| Move | Warning | What |
|---|---|---|
| Charge | .8 s, leans back, red glow, `h_gargle3` at pitch .45 | 1.2 s at 16 m/s in the direction the player was at the start. 20 damage once |
| Fan | .7 s, swells, green glow | 5 globs, 12° apart |
| Scream | 1 s, `h_gargle2` at pitch .4, screen shake | At 2/3 and 1/3 health only: 4 sprinters around him |

- Knockback on him × .05, frost half as strong. A normal bite works too (8).
- Bar at the top under the wave bar: `BIG GARGLE` and a health line.
- Death: 5 bursts over 0.8 s, `boom_deep1` and `boom_deep2`, shake 3, gibs from the existing pool.

- [ ] **Step 1: Write the failing tests** in `heads.mjs`:
  - spitter: after 8 s with the player still, it is 15 to 25 m away and has spat at least twice; a still player loses 10 per hit, one who steps 3 m aside when it swells loses nothing
  - six spitters queued → never more than 4 alive
  - only one spitter left and the player walking to it → distance falls under 5 m within 10 s
  - boss: `hr` 1.7 and a shot 1.5 m beside its middle hits; a full BFG shot from close leaves at least half its health; at 2/3 health 4 sprinters come, once
  - each boss warning lasts at least 0.7 s before damage is possible
  - ending the run removes globs and the boss bar
- [ ] **Step 2: Run it.** Expected: the new checks fail.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `heads.mjs`, `runs.mjs`. Expected: all good.
- [ ] **Step 5: Commit** `"Spitters and Big Gargle, the boss every five waves"`

---

### Task 6: Crates

**Files:** Create `src/crates.js`, `test/play/crates.mjs`. Modify `src/horde.js` (pause phase, `mpx.drones`, `mpx.dhit`, sentry targets), `src/gun.js` `targets()` (skip `o.crate`), `src/app.js` (`overlay` call, `AX.CR`), `test/play/merged.mjs`, `all.sh`.

**Interfaces:**
- Consumes: `offer`, `take`, `UPGRADES`, `RUN`, `paused()`.
- Produces: `CR.L: [{ crate: 1, id, p, hr: .8, up }]`, `CR.show(ids: string[], gold: boolean)`, `CR.hit(o, n)`, `CR.update(dt, fq): string | null` (the id picked this frame), `CR.overlay(hud, proj, W, H)`, `CR.clear()`.

**Decided here:**
- After a cleared wave the phase is `crates`. A pick, or 20 s on foot, sets `pause` with 3 s. No offers left → straight to `pause`.
- `CR.hit` only notes the hit. `CR.update` picks the one with the highest `n` that frame. This gives "direct hit wins, else nearest", because blasts already pass 2 for direct and `1 - d / r` otherwise. Exactly one pick, then the rest cannot be hit.
- `mpx.drones()` includes standing crates, so all guns and the kick work. Crates are left out for sentries and the tracker, and only `mpx.dhit` reaches `CR.hit`. Weapon 9 is ignored.
- Place: 8 m ahead of where the player looks, 3.5 m apart, box centre 1.2 m above the ground. If any of the three is inside a building (`mpx.inside`), behind ground as seen from the eye, or more than 4 m higher or lower than the player, turn the row by 30° steps, then try 5 m. If nothing fits, use the first place anyway.
- Rise takes 0.6 s, they cannot be hit during it. Colours: steel with an orange edge, gold after a boss.
- Text through `hud.text(..., { force: 1 })`: name over each at 14 px bold, `1 > 2` when owned, one line for the aimed crate low in the middle. `WAVE 4 CLEARED - shoot one` stays until the pick, a thin line under it shows the 20 s.
- Bar: owned upgrades as `Split rockets 2`, at most 4 and then `+3`. Phones: `3 upgrades`.

- [ ] **Step 1: Write the failing test** `crates.mjs`:
  - clearing a wave shows 3 crates with different ids; one real shotgun shot at the middle one raises that level to 1, the others go, the next wave comes about 3 s later
  - a real rocket into the ground between two crates raises exactly one level in total; a kick at 2 m picks too
  - a sentry standing beside the crates for 6 s: no pick, `s.aim` empty
  - the tracker does not lock on a crate
  - 20 s without a pick → next wave, no level; time does not run while `paused()`
  - `start(5, ['boss'])`, boss dead → gold, one pick gives two levels
  - `CR.hit` and `RN.bite(200)` in the same frame → summary shows, and after Enter `RUN.lv` is empty; same when the last head and the player die together
  - on slopes: at 6 places on the Moon and Mars (among them Tycho's wall at -43.3, -11.36 and Olympus Mons at 18.65, -133.8), all three crates are hit by a ray from the eye
  - next to buildings: Las Vegas Strip, 36.1125, -115.1735 → no crate inside a building
- [ ] **Step 2: Run it.** Expected: fails, `AX.CR` missing.
- [ ] **Step 3: Implement.** In `merged.mjs`, make the aiming loop pick the first crate when crates are up, so its gun checks keep getting heads.
- [ ] **Step 4: Run** `npm test`, `crates.mjs`, `runs.mjs`, `merged.mjs`, `guns.mjs`. Expected: all good.
- [ ] **Step 5: Commit** `"Shoot a crate after every wave to pick an upgrade"`

---

### Task 7: Upgrades for guns, blasts and the body

**Files:** Create `src/boons.js`, `test/play/boons.mjs`. Modify `src/horde.js` (`mpx.dhit`, `burst`), `src/gun.js` (end of `boom()`: `if (b.own) mpx.blast?.(p, b.k)`), `all.sh`.

**Interfaces:**
- Consumes: `val(id)`, `damage(o, dmg, by, weapon, n)`, `H.heads`.
- Produces: `boons.onHit(h, weapon, n, dmg)`, `boons.onBlast(p, k)`, `boons.onPop(h, by)`, `boons.area(p, r, dmg, by)`, `boons.update(dt)`.

**Decided here:**
- Effects start only from `by === 'you'`. Damage they do is `'boon'` and starts nothing further, except the normal chain of a bursting head.
- **split:** weapons 2 and 11. Bombs fly 3 to 6 m, go off after 0.35 to 0.6 s, `area(p, 2.5, 3)`.
- **chain:** replaces the 3.1 m in the chain blast, for every `mine` burst.
- **bounce:** weapons 0 and 10, to the nearest unhit head within 6 m, half the damage of the hit before it, a tracer between them.
- **arc:** weapon 3, nearest heads within 5 m, half damage, a green line for 0.1 s.
- **frost:** any own hit sets `h.slow = { k, t: 2 }`, blue tint. Boss half.
- **boot:** kick damage × `x`. The head flies at 22 m/s for up to 0.8 s and does `dmg` to each head within 1.2 m, once each. The boss does not fly.
- **bomb:** when the combo reaches the next multiple of 10 by `'you'` or `'chain'`, `area(player, 12, v)`. If a `'boon'` burst passes it, it waits for the next `'you'` or `'chain'` burst.
- **suit:** already in `bite()` through `val('suit')`.
- Visuals use `M.gun.S.boom` and the existing flashes and rings. They never call `Q1.blast` or `mpx.self`.

- [ ] **Step 1: Write the failing test** `boons.mjs`, one check per upgrade by setting `RN.RUN.lv` during a run with heads placed by hand (`h.p`), each with the same scene without the upgrade beside it:
  - split: a head 5 m from a rocket hit is hurt only with it; chain: a head 4 m from a burst; bounce level 2: two further heads at 5 m steps hurt by half, then a quarter; arc: exactly 2 of 5; frost: distance covered in 1 s is 60 to 70% of normal; boot: a second head 4 m behind takes 4; bomb: fires at 10, again at 20, not at 11; suit: `bite(10)` takes 6.5
  - 40 heads in a heap with every upgrade at the top: ends within 5 s, no `PAGEERROR`, longest frame reported
  - a rocket at the feet with split 2 takes the same health as without it
- [ ] **Step 2: Run it.** Expected: fails.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `npm test`, `boons.mjs`, `crates.mjs`, `guns.mjs`. Expected: all good.
- [ ] **Step 5: Commit** `"Eight upgrades for guns, blasts, boots and suit"`

---

### Task 8: Double jump, ground pound and sentry upgrades

**Files:** Modify `src/quake.js` `step`, `src/main.js` `walk`, `src/sentry.js`, `src/boons.js`, `test/quake.test.mjs`, `test/play/boons.mjs`.

**Interfaces:**
- `Q1.move`: control gains `c.extra: number` (jumps allowed in the air, 0 by default), player gains `m.ex` (used, back to 0 on the ground). `ev.jump` counts it.
- `mpx.landed(speed)` in m/s, called from `walk` when `ev.land` is not 0.
- `SG.T = { wait: 1 }` multiplies the wait at building. `boons.update` sets it from `val('quick') ?? 1`, and scales a running wait once when the level changes.

- [ ] **Step 1: Write the failing tests** in `quake.test.mjs`:

```js
test('no second jump without the upgrade', () => { const m = mk(); let n = Q.move(m, C({ jump: true }), flat, 1 / 72).jump; for (let i = 0; i < 20; i++) n += Q.move(m, C({ jump: i % 4 < 2 }), flat, 1 / 72).jump; assert.equal(n, 1); });
test('one more jump in the air, twice as high, lands at 11.9 m/s', () => { const m = mk(); let n = Q.move(m, C({ speed: 0, jump: true, extra: 1 }), flat, 1 / 72).jump, top = 0, land = 0; for (let i = 0; i < 200; i++) { const press = m.vz < 8 && m.vz > -40 && !land, e = Q.move(m, C({ speed: 0, jump: press, extra: 1 }), flat, 1 / 72); n += e.jump; top = Math.max(top, (m.pos.length() - R) / KM); land ||= e.land; } assert.equal(n, 2); near(top, 90, 5); near(-land / 32, 11.9, .4); });
test('a plain jump lands under 9 m/s on Earth and the Moon', () => { for (const g of [9.81, 1.62]) { const m = mk(); let land = 0; Q.move(m, C({ speed: 0, jump: true, g }), flat, 1 / 72); for (let i = 0; i < 2000 && !land; i++) land = Q.move(m, C({ speed: 0, g }), flat, 1 / 72).land; assert.ok(-land / 32 > 8 && -land / 32 < 9, String(land)); } });
```

  In `boons.mjs`: with pound 1 a plain jump hurts nobody and a double jump takes 3 from a head 4 m away; double jump does nothing once the run is over; with rocket 1 a sentry hurts a head behind its target within 5 s, and a drone or pilot there takes nothing; with quick 1 the wait after the second sentry is 12 s, not 20.
- [ ] **Step 2: Run** `npm test`. Expected: the double jump test fails, the other two pass.
- [ ] **Step 3: Implement.** Pound: landing at 11 m/s or more → `area(player, r, dmg)` with a dust ring. Sentry rockets: when `s.aim` is a head, one every `v` seconds, 40 m/s, `area(p, 3, 6, 'sentry')`.
- [ ] **Step 4: Run** `npm test`, `boons.mjs`, `move.mjs`, `merged.mjs`. Expected: all good.
- [ ] **Step 5: Commit** `"Double jump, ground pound, rocket sentries and quick sentries"`

---

### Task 9: Fair online, good on phones, tuned

**Files:** Create `test/play/fair.mjs`. Modify `all.sh`, `src/rules.js` ([tune] numbers only), `README.md`.

- [ ] **Step 1: Write `fair.mjs`** (two players, server started as in `all.sh`):
  - same rocket, Ripper burst and kick at the same distance, without and with all upgrades at the top → the other pilot loses the same health and gets the same push
  - bitten for 60, then own rocket online → `shown()` never rises, and at 0 the summary shows
  - killed by the other pilot during a run → summary shows, you stand at your ship, Enter starts a run
  - the other pilot's page has no heads, crates or globs from you
- [ ] **Step 2: Run it.** Expected: all good. If not, fix the cause in the file that owns it, not in the test.
- [ ] **Step 3: Phone:** at 915 × 412 and 412 × 915, crates, summary and boss up. AGAIN is at least 44 px high. No overlap with the stick, FIRE or KICK. Look at the snapshots.
- [ ] **Step 4: Boss time.** Hold the Ripper on the wave 5 boss on Uranus without upgrades, aimed by script at 70% of the time. Set the boss's base health in `KINDS` so it takes 25 to 40 s. Write the measured seconds in the commit message.
- [ ] **Step 5: Frame time.** Uranus wave 10, 20 s of play, median and worst 1% frame, this branch against `master`. The median may be at most 10% worse. If it is more, find out why before going on.
- [ ] **Step 6: Without aliens:** set `ALIENS = false`, build, land on the Moon, drop a sentry, check there is no KICK button, bar text or `PAGEERROR`. Set it back.
- [ ] **Step 7: README:** the five new files in "Where things are", and a short "Head waves" part: crates, records key `axle.horde`, the tests.
- [ ] **Step 8: Run everything:** `sh test/play/all.sh`. Expected: no `FAIL` line.
- [ ] **Step 9: Commit** `"Horde runs: fair online, phones, tuning and README"`. Do not merge, push or deploy: the user plays it first.
