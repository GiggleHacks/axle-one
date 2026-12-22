# Horde runs: upgrades, records and new heads

Date: 2026-12-22. Status: checked by a second reader, waiting for approval. Nothing is built yet.

Marks used below: **[you]** the user decided it. **[proposed]** told to the user in chat, not objected to. **[my call]** chosen while writing this, still to be checked by the user. **[tune]** a starting number, to be adjusted by playing.

## Why

The user wants AXLE ONE to be more fun and engaging, "the type of game you can get addicted to". Movement, guns and worlds are already good. What is missing is a reason to play one more round: the head waves have no choices, one enemy, and forget everything when you die.

**It works if** a player who dies wants to press "again" straight away, because they nearly beat their record or want to try other upgrades.

## Goals

1. After every wave the player picks 1 of 3 upgrades by shooting a crate. **[you]**
2. Best results are saved, shown, and one key starts again. **[you]**
3. Five new heads: sprinter, armoured, spitter, splitter, boss. **[you]**

## Non-goals

Pilot ranks, lasting unlocks, daily challenge, shared online tables, co-op waves, a shop, world hazards. No change to `server/mp.mjs`. Deploying and the What's new page are separate steps after the user has played it.

## Must not happen

- An upgrade does extra damage to, or pushes, another pilot or their ship.
- A menu covers the action or frees the mouse in the middle of a run.
- Tricks that punish people for not playing.
- Slower frames: the current caps on living heads (48, or 26 on low) and gibs stay.

## How it works today

- `src/horde.js` runs everything in the player's own browser. Nothing about heads goes to the server.
- Bursting the first head starts it. Phases: `idle` → `pause` → `fight` → `pause` → ...
- Wave size on Uranus: `2 + 3w + w²/3`, at most 60, reached at wave 10. Other worlds: `2 + w`, at most 8, reached at wave 6. Head speed keeps rising until about wave 14 to 17 (cap 6.5 m/s). After that nothing gets harder.
- One kind of head: 4 health, random size and speed. Bite 8 damage. A bursting head does 3 damage to heads within 3.1 m, 0.09 to 0.15 s later.
- Guns see heads through `mpx.drones()` (hit radius fixed at 1.05 m in `gun.js` `near()`), and damage arrives in `mpx.dhit`, which turns gun damage into head damage. Sentries go through `damage(o, n, 'sentry')`.
- The Ripper never runs out and no gun has limited spare ammo.
- Only a bite that kills ends the run (`bitten`). Dying any other way arrives as a `tag` message in `arena.js` and the wave carries on.
- `H.best` (combo) is counted but never shown or saved. `H.kills` runs for the whole visit.
- Health returns to 100 after 6 seconds without damage. Online, the server keeps its own count of health and does not know about bites. Its number overwrites the local one, so today a bitten player who hits themselves with a rocket can gain health.
- Only the countdown between waves waits for the player to be on foot. During a wave, heads keep coming and sentries keep shooting while the player sits in the ship, where heads cannot bite.
- Popped and combo count every burst, whoever caused it, sentries included.

## Approaches

| | What | Trade-off |
|---|---|---|
| **A. Shoot a crate** (picked by the user) | Three crates rise in front of you, shoot one | Hands stay on the gun, same on phones, no pause. Little room for words |
| B. Cards on screen | Waves wait, press a key | More room to explain. Stops the action, keys 1-6 are taken, other pilots can shoot you while you read |
| C. Shop | Spend points between waves | Most planning. Needs prices, balance and a screen. Better later with ranks |

## 1. A run

- **Starts** when the first head bursts, as today, or with "again". Wave 1 has no crate before it.
- **Order:** wave → `WAVE 4 CLEARED` → crates → 3 seconds after the pick → next wave.
- **Upgrades last until the run ends.** **[proposed]**
- **Any death ends the run:** bite, spit, own blast, fall, drone, another pilot, `kill`. **[proposed]**
- Flying more than 1.5 km up or going to another world ends it too, as today. Records are saved and a short toast replaces the summary. **[my call]**
- **Getting into the ship pauses the run.** Heads, spit, the boss, crates, sentry fire at heads and the return of health all stop, and heads cannot be hurt, until the player is on foot again. This includes standing on the ship. Otherwise the ship is a safe place to let sentries win. With no run going, ship guns hurt heads as today. **[my call]**
- When a run ends, all heads, spit and crates go, and all sentries on that world are removed, so each run starts from zero. Sentries built before the first head bursts are allowed: they cost real waiting time. **[my call]**

## 2. Crates

```
              WAVE 4 CLEARED - shoot one

  SPLIT ROCKETS      BIG CHAIN  1 > 2     DOUBLE JUMP
       ▣                   ▣                   ▣

         Rockets throw out 3 small bombs            <- for the crate you aim at
```

- Three different upgrades, drawn at random from those not yet at their top level. With fewer than three left, show what is left. With none, skip crates.
- They rise out of the ground about 8 m ahead, 3.5 m apart, chest high, standing on the terrain. They must not rise inside a building or another crate.
- Name above each crate always, readable at 8 m on a phone. Current and next level when already owned. The crate under the crosshair brightens and shows one line of explanation.
- Any of the player's own hits picks: bullet, blast or kick. When a blast touches several, a direct hit wins, otherwise the nearest to the blast. Exactly one pick each time.
- Sentries, chain explosions and upgrade effects never pick, and sentries never aim at crates.
- The picked crate bursts open with a sound and its name in the middle of the screen. The others sink.
- After 20 seconds on foot without a pick they sink and the next wave comes without an upgrade. A thin line shows the time left. **[my call]**
- **After a boss** the crates are gold and give two levels where there is room. **[my call]**
- Simple shapes built in code, in the style of the drones and sentries. No new downloads.

## 3. Upgrades

All of them work only on heads. Rockets, blasts and bullets keep exactly today's effect on pilots, ships and drones. **[proposed]**

| Name | Line shown | Levels **[tune]** |
|---|---|---|
| Split rockets | Rockets throw out small bombs | 3 / 5 bombs from rocket and Devastator blasts, 3 damage within 2.5 m. Not from other bombs |
| Big chain | Bursting heads reach further | 3.1 m → 4.5 / 6 m |
| Bouncing bullets | Shotgun and Ripper hits jump to the next head | 1 / 2 jumps, within 6 m, half damage each |
| Arc plasma | Plasma zaps heads nearby | 2 / 4 heads within 5 m, half damage |
| Frost | Heads you hit slow down | 35% / 60% slower for 2 s. Bosses half of that |
| Heavy boot | Kicked heads fly and burst what they hit | Kick damage ×3 / ×5, a flying head does 4 / 8 to heads it hits |
| Ground pound | Land hard to hurt heads around you | Landing at 11 m/s or faster: 3 / 6 damage within 5 / 7 m. A plain jump lands at about 8.4 m/s and never sets it off. A double jump lands at about 11.9, and rocket jumps and the jetpack can too |
| Combo bomb | Every 10 in a row sets off a blast | 6 / 12 damage within 12 m of you |
| Double jump | Jump again in the air | One level |
| Thick suit | Bites and spit hurt less | −35% / −60% |
| Rocket sentries | Sentries also fire rockets | One every 4 / 2.5 s, 6 damage within 3 m, heads only |
| Quick sentries | The next sentry comes sooner | Wait ×0.6 / ×0.35 |

- Upgrade blasts are drawn like small explosions but never hurt or push the player.
- **Who gets the credit:** every burst counts for popped, as today. Only the player's own bursts, including those by upgrades, build the combo, the best combo and the Combo bomb. Sentry bullets and rockets do not. A chain explosion belongs to whoever started it. **[my call]**
- An effect never sets off another upgrade effect. Chain explosions still work. This stops endless loops.
- Double jump helps against pilots too, because it is movement. It works only during a run. **[my call]**
- The jetpack stays as it is.
- Owned upgrades show as short names with their level in the bar at the top. On phones only the count shows.

## 4. New heads

All use the existing head model, changed by size, tint and simple added parts.

| Head | From wave | What it does **[tune]** | How you beat it |
|---|---|---|---|
| Floater | 1 | Today's head, 4 health | Shoot |
| Sprinter | 2 | 0.6 size, 2 health, 1.8× speed, red tint, high voice. Comes straight at you | Shoot early, it bursts easily |
| Armoured | 4 | Steel helmet, 0.8× speed. Guns, blasts and sentries do 15%. 6 health | A kick knocks the helmet off, then it is a normal head. A direct BFG hit also does |
| Spitter | 6 | Green tint. Stays 15 to 25 m away. Slow green glob (14 m/s) every 3 s, 10 damage. Swells for 0.6 s first | Dodge, then go after it. Globs hit the ground, never follow you |
| Splitter | 8 | 1.5 size, 8 health. Bursts into 3 sprinters | Burst it away from you or inside a group |
| Boss | 5, 10, 15... | See below | |

- Each new head's first wave has only 1 or 2 of them, and a one-time hint (existing `hud.hint`) says how to beat it.
- Special heads are never more than half of a wave. The rest are floaters.
- At most 4 spitters alive at once.
- A splitter's sprinters count as "left" in the wave and may go over the living cap by 3.
- Same start waves on every world. **[my call]**
- **Harder forever:** from wave 11 on Uranus, wave 7 elsewhere, every head gains 8% health per wave, added up, not multiplied. **[my call]**

### Boss

- About 3 m tall, deep slow voice, health bar with a name at the top of the screen. The wave has the boss plus half the usual heads.
- Three moves, each with a clear warning of at least 0.7 s: a **charge** in a straight line (20 damage, dodge sideways), a **fan** of 5 globs, and a **scream** at two thirds and one third health that calls 4 sprinters.
- Kicks and knockback barely move it. The BFG hurts it a lot but never kills it from full health.
- **Health target:** the wave 5 boss takes a player with no upgrades 25 to 40 seconds with the Ripper alone, hitting most shots. The builder measures this and sets the number. Each later boss has 50% of the first boss's health more. Outside Uranus, 60% of the health. **[tune]**
- Its hit area matches its size. Today's fixed 1.05 m radius has to depend on the head.
- Bursts bigger than anything else, then gold crates.

## 5. Records and the summary

```
        THE HEADS GOT YOU

        WAVE 9        your best is 11
        popped 143    best combo x12

        Split rockets 2 · Big chain 1 · Frost 1

        [Enter] AGAIN
```

- Best **wave** is the record. Best popped and best combo are kept beside it, each the best of any run.
- Two sets: **Uranus** and **every other world together**, which also remembers the world's name. **[proposed]**
- A wave counts as reached when it starts.
- Kept in this browser as `axle.horde`. Missing or broken data means no records, never an error. Saved when the run ends, and also at each new wave so a closed tab loses nothing.
- During a run the bar shows `WAVE 4 · best 11`. Passing the best shows `NEW RECORD` once per run, not on the very first run.
- Runs that used `god`, `noclip`, `fly`, `give`, or an `sv_` setting changed from its default show "not counted" and save nothing.
- **Again:** Enter, or a button on phones. While the summary shows, Enter means "again" instead of "next goal". Wave 1 starts about 2 seconds later.
- **Where you come back:** killed by heads, you get up where you fell. Any other death puts you back at your ship as today, and the run restarts there. **[my call]**
- Health is 100 and all guns are full on "again". Online the server may remember a recent wound for up to 6 seconds. That is accepted.
- **Health online:** damage from heads is counted apart from the server's number. Shown health is the server's number minus head damage, and at 0 the player dies by heads, in the browser only. After 6 seconds without any damage head damage is back to 0. So nobody gains health by being hit. **[my call]**
- The summary leaves movement and mouse free. It goes away after 15 seconds, by walking 10 m, or by getting into the ship. Then calm heads drift back as today.
- A death with no run going shows no summary.

## 6. Phones

- Add a **KICK** button, shown while on foot. There is none today and armoured heads need it. **[my call]**
- The summary button is at least 44 px high and clear of the stick and FIRE.
- Low mode uses fewer globs, sparks and bombs drawn, but the same damage.

## 7. Building it

- **Pure rules apart from drawing.** What is in a wave, health by wave, which crates are offered, level limits and record keeping go in a module that needs no page, so `npm test` can check it. `horde.js` is already dense: crates and the summary should get files of their own. Names and split are the builder's choice.
- `ALIENS = false` must still leave out all of it, and the sentry gun must still work.
- Sentries, the rocket tracker, blasts and the BFG all ask `mpx.drones()` for targets. Crates have to be hit by the player's guns without becoming targets for sentries or keeping the rocket tracker busy.
- New sounds: reuse what is there at another pitch.
- **Work in progress by someone else:** on 2026-12-22 at 20:44 the main folder had uncommitted changes in `gun.js`, `horde.js`, `arena.js`, `app.js`, `near.js`, `style.css` and a new `debris.js`, saved minutes earlier. These are the files this work needs. Wait until that work is finished and committed, then build in a separate copy (git worktree) on its own branch. Do not commit, undo or edit that work.

## 8. Checking it

Automatic, without a page: wave contents for waves 1 to 30 on both kinds of world, special heads at most half, boss every fifth, crate offers never repeat or go over the top level, records saved per set, broken saved data, cheated runs.

In the real game (`test/play`): clear a wave and pick a crate with a bullet, a blast and a kick. Exactly one pick when a rocket hits between two. A sentry never picks. Kick a helmet off. Die by bite and by own rocket: summary, Enter, wave 1. Reload the page: record still there. Two players: an upgraded rocket does the same damage to a pilot as a plain one. Bitten online, then hit by your own rocket: health never goes up. Sit in the ship during a wave: nothing moves and no sentry clears it. Plain jumps never set off Ground pound, a double jump does, on Earth and on the Moon. Existing tests still pass.

By hand: 10 waves on Uranus and on the Moon, on a computer and in phone size, with frame rate compared to today at wave 10.

## Left to the builder

Exact looks of crates, helmet and globs, sparks, boss name, wording of hints, order of work, and all **[tune]** numbers within the intent described.
