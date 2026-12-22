// rules.js v1.0 - the horde's numbers: what comes in each wave, how tough it is, and what a shot does to it. No page and no three.js, so node can test it.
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
