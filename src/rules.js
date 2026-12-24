// rules.js v2.0 - the horde's numbers: 20 doubling waves (4, 8, 16, ... 2,097,152), contact-only Rob Head kinds, upgrades and records. No page and no three.js, so node can test it.
const kind = (hp, size, speed, from, hr, tint = 0xffffff) => ({ hp, size, speed, from, hr, tint });     // from: the first wave it comes in. hr: hit radius, metres
export const MAX_WAVES = 20;
export const KINDS = {
  floater: kind(4, 1, 1, 1, 1.05, 0xffffff),
  sprinter: kind(3, .72, 1.75, 2, .8, 0xffd07a),
  armoured: kind(9, 1.22, .9, 3, 1.15, 0x99d6ff),
  charger: kind(6, 1.1, 2.05, 4, 1.05, 0xff7070),
  splitter: kind(12, 1.55, .88, 5, 1.4, 0x7eff9b),
  phantom: kind(10, 1.05, 2.25, 6, 1.05, 0xc792ff),
  titan: kind(28, 2.15, .95, 7, 1.9, 0xff9a52),
  boss: kind(600, 4.4, 1.1, 5, 1.7, 0xff3c5f),
};

// ---------------------------------------------------------------- waves: 4, 8, 16, 32 ... 2,097,152 (20 waves total)
export const waveSize = (w, home) => 4 * 2 ** Math.min(MAX_WAVES - 1, Math.max(0, (w | 0) - 1));
export const isBoss = w => w % 5 === 0;
export function pickKind(w, rnd = Math.random) {
  const fresh = Object.keys(KINDS).filter(k => k !== 'boss' && KINDS[k].from === w);
  const open = Object.keys(KINDS).filter(k => k !== 'boss' && KINDS[k].from <= w);
  if (fresh.length && rnd() < .65) return fresh[Math.floor(rnd() * fresh.length)];
  return open[Math.floor(rnd() * open.length)] || 'floater';
}
export function waveOf(w, home, rnd = Math.random) {
  const boss = isBoss(w), total = Math.min(256, waveSize(w, home)), n = boss ? Math.max(1, total - 1) : total;
  const odd = Object.keys(KINDS).filter(k => k !== 'floater' && k !== 'boss' && KINDS[k].from <= w), fresh = odd.find(k => KINDS[k].from === w), old = odd.filter(k => KINDS[k].from < w);
  let special = odd.length ? Math.min(Math.floor(n / 2), Math.round(n * Math.min(.5, .15 + .05 * w))) : 0;
  if (fresh) special = Math.max(1, special);
  const first = fresh ? Array(Math.min(n, n < 12 ? 1 : 2)).fill(fresh) : [];
  const rest = Array.from({ length: Math.max(0, n - first.length) }, (_, i) => i < special - first.length && old.length ? old[Math.floor(rnd() * old.length)] : 'floater');
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  return [...(boss ? ['boss'] : []), ...first, ...rest];
}

// ---------------------------------------------------------------- health and damage
export const hpMul = (w, home) => w <= 4 ? 1 + .1 * (w - 1) : Math.min(30, 1.3 * 1.25 ** (w - 4) * (home ? 1 : .85));
export const headHp = (k, w, home) => k === 'boss' ? 600 * (1 + .6 * Math.max(0, w / 5 - 1)) * (home ? 1 : .75) : (KINDS[k]?.hp || 4) * hpMul(w, home);
export const headDmg = (weapon, n) => ({ 0: n, 2: 6 * n, 3: 2.5, 5: 2.5, 8: 4, 9: 2.2, 10: 2.2, 11: 5 * n, 12: 20 * n, 13: 4 * n, 14: 3 })[weapon] ?? n;
export function soak(h, dmg, weapon, n) {
  const direct = weapon === 12 && n >= 2;
  if (h.kind === 'boss') return { dmg: direct ? h.max / 4 : weapon === 12 || weapon === 13 ? Math.min(dmg, h.max / 4) : dmg, pop: false };
  if (!h.helm) return { dmg, pop: false };
  return direct || weapon === 14 ? { dmg: 0, pop: true } : { dmg: dmg * .15, pop: false };
}

// ---------------------------------------------------------------- upgrades
const up = (name, line, ...v) => ({ name, line, v });
export const UPGRADES = {
  split: up('Split rockets', 'Rockets throw out small bombs', 3, 5),
  chain: up('Big chain', 'Bursting heads reach further', 4.5, 6),
  bounce: up('Bouncing bullets', 'Shotgun and Ripper hits jump to the next head', 1, 2),
  arc: up('Arc plasma', 'Plasma zaps heads nearby', 2, 4),
  frost: up('Frost', 'Heads you hit slow down', .35, .6),
  boot: up('Heavy boot', 'Kicked heads fly and burst what they hit', { x: 3, dmg: 4 }, { x: 5, dmg: 8 }),
  pound: up('Ground pound', 'Land hard to hurt heads around you', { dmg: 3, r: 5 }, { dmg: 6, r: 7 }),
  bomb: up('Combo bomb', 'Every 10 in a row sets off a blast', 6, 12),
  jump: up('Double jump', 'Jump again in the air', 1),
  suit: up('Thick suit', 'Bites hurt less', .65, .4),
  rocket: up('Rocket sentries', 'Sentries also fire rockets', 4, 2.5),
  quick: up('Quick sentries', 'The next sentry comes sooner', .6, .35),
};
export function offer(lv, rnd = Math.random) {
  const open = Object.keys(UPGRADES).filter(id => (lv[id] || 0) < UPGRADES[id].v.length);
  return Array.from({ length: Math.min(3, open.length) }, () => open.splice(Math.floor(rnd() * open.length), 1)[0]);
}
export const take = (lv, id, by = 1) => lv[id] = Math.min(UPGRADES[id].v.length, (lv[id] || 0) + by);

// ---------------------------------------------------------------- records
const count = x => Number.isFinite(x) && x >= 0;
const rec = r => count(r?.wave) && count(r.kills) && count(r.combo) ? { wave: r.wave, kills: r.kills, combo: r.combo, world: typeof r.world === 'string' ? r.world : '' } : null;
export function readRecords(text) {
  let o = null; try { o = JSON.parse(text); } catch {}
  return { uranus: rec(o?.uranus), other: rec(o?.other) };
}
export function better(recs, set, run) {
  const old = recs[set], higher = !old || run.wave > old.wave;
  const now = { wave: higher ? run.wave : old.wave, kills: Math.max(run.kills, old?.kills ?? 0), combo: Math.max(run.combo, old?.combo ?? 0), world: higher ? run.world : old.world };
  return { recs: { ...recs, [set]: now }, record: !!old && higher, first: !old };
}
