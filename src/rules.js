// rules.js v1.1 - the horde's numbers: what comes in each wave, how tough it is, what a shot does to it, what a crate offers and what gets remembered. No page and no three.js, so node can test it.
const kind = (hp, size, speed, from, hr) => ({ hp, size, speed, from, hr });     // from: the first wave it comes in. hr: hit radius, metres
export const KINDS = { floater: kind(4, 1, 1, 1, 1.05), sprinter: kind(2, .6, 1.8, 2, .8), armoured: kind(6, 1.1, .8, 4, 1.05), spitter: kind(4, 1, 1, 6, 1.05), splitter: kind(8, 1.5, .8, 8, 1.3), boss: kind(600, 4.4, 1, 5, 1.7) };

// ---------------------------------------------------------------- waves
export const waveSize = (w, home) => home ? Math.min(60, 2 + 3 * w + Math.floor(w * w / 3)) : Math.min(8, 2 + w);      // a few on most worlds, a horde at home
export const isBoss = w => w % 5 === 0;
export function waveOf(w, home, rnd = Math.random) {
  const boss = isBoss(w), n = boss ? Math.floor(waveSize(w, home) / 2) : waveSize(w, home);      // the boss brings half the company
  const odd = Object.keys(KINDS).filter(k => k !== 'floater' && k !== 'boss' && KINDS[k].from <= w), fresh = odd.find(k => KINDS[k].from === w), old = odd.filter(k => KINDS[k].from < w);
  let special = odd.length ? Math.min(Math.floor(n / 2), Math.round(n * Math.min(.5, .1 + .04 * w))) : 0;
  if (fresh) special = Math.max(1, special);
  const first = fresh ? Array(n < 12 ? 1 : 2).fill(fresh) : [];                 // a new head comes first, so you meet it before the crowd does
  const rest = Array.from({ length: n - first.length }, (_, i) => i < special - first.length && old.length ? old[Math.floor(rnd() * old.length)] : 'floater');
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [...(boss ? ['boss'] : []), ...first, ...rest];
}

// ---------------------------------------------------------------- health and damage
export const hpMul = (w, home) => 1 + .08 * Math.max(0, w - (home ? 10 : 6));   // added up, not multiplied, so late waves stay killable
export const headHp = (k, w, home) => k === 'boss' ? 600 * (1 + .5 * (w / 5 - 1)) * (home ? 1 : .6) : KINDS[k].hp * hpMul(w, home);
export const headDmg = (weapon, n) => ({ 0: n, 2: 6 * n, 3: 2.5, 5: 2.5, 8: 4, 9: 2.2, 10: 2.2, 11: 5 * n, 12: 20 * n, 13: 4 * n, 14: 3 })[weapon] ?? n;
export function soak(h, dmg, weapon, n) {
  const direct = weapon === 12 && n >= 2;                                       // the ball itself: its blast passes n of 1 or less
  if (h.kind === 'boss') return { dmg: direct ? h.max / 4 : weapon === 12 || weapon === 13 ? Math.min(dmg, h.max / 4) : dmg, pop: false };
  if (!h.helm) return { dmg, pop: false };
  return direct || weapon === 14 ? { dmg: 0, pop: true } : { dmg: dmg * .15, pop: false };
}

// ---------------------------------------------------------------- upgrades
const up = (name, line, ...v) => ({ name, line, v });                          // v[level - 1] is the value, so v.length is the top level
export const UPGRADES = {
  split: up('Split rockets', 'Rockets throw out small bombs', 3, 5),             // bombs
  chain: up('Big chain', 'Bursting heads reach further', 4.5, 6),               // metres
  bounce: up('Bouncing bullets', 'Shotgun and Ripper hits jump to the next head', 1, 2),      // jumps
  arc: up('Arc plasma', 'Plasma zaps heads nearby', 2, 4),                      // heads
  frost: up('Frost', 'Heads you hit slow down', .35, .6),
  boot: up('Heavy boot', 'Kicked heads fly and burst what they hit', { x: 3, dmg: 4 }, { x: 5, dmg: 8 }),
  pound: up('Ground pound', 'Land hard to hurt heads around you', { dmg: 3, r: 5 }, { dmg: 6, r: 7 }),
  bomb: up('Combo bomb', 'Every 10 in a row sets off a blast', 6, 12),
  jump: up('Double jump', 'Jump again in the air', 1),
  suit: up('Thick suit', 'Bites and spit hurt less', .65, .4),                  // of the damage
  rocket: up('Rocket sentries', 'Sentries also fire rockets', 4, 2.5),          // seconds
  quick: up('Quick sentries', 'The next sentry comes sooner', .6, .35),         // of the wait
};
export function offer(lv, rnd = Math.random) {
  const open = Object.keys(UPGRADES).filter(id => (lv[id] || 0) < UPGRADES[id].v.length);
  return Array.from({ length: Math.min(3, open.length) }, () => open.splice(Math.floor(rnd() * open.length), 1)[0]);      // taken out as drawn, so never twice
}
export const take = (lv, id, by = 1) => lv[id] = Math.min(UPGRADES[id].v.length, (lv[id] || 0) + by);

// ---------------------------------------------------------------- records
const count = x => Number.isFinite(x) && x >= 0;
const rec = r => count(r?.wave) && count(r.kills) && count(r.combo) ? { wave: r.wave, kills: r.kills, combo: r.combo, world: typeof r.world === 'string' ? r.world : '' } : null;
export function readRecords(text) {
  let o = null; try { o = JSON.parse(text); } catch {}                          // a half written or hand edited save must not stop the game
  return { uranus: rec(o?.uranus), other: rec(o?.other) };
}
export function better(recs, set, run) {
  const old = recs[set], higher = !old || run.wave > old.wave;                  // each best stands on its own; the world goes with the best wave
  const now = { wave: higher ? run.wave : old.wave, kills: Math.max(run.kills, old?.kills ?? 0), combo: Math.max(run.combo, old?.combo ?? 0), world: higher ? run.world : old.world };
  return { recs: { ...recs, [set]: now }, record: !!old && higher, first: !old };      // a first run is no record: there was nothing to beat
}
