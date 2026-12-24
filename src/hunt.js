// hunt.js v1.0 - the rules of the signal hunt, plain arithmetic: what the next signals are, what a find is worth, what you carry, what is safe in the ship, what you lose when you die and what it all unlocks. signals.js puts it into the world.
import { hash } from './climate.js';
// how far off the three signals are that you always have, metres: one near, one a walk away, one for the ship or a long run. Under water everything is closer
export const RINGS = [[130, 300], [450, 900], [1300, 2600]], SEA = [[38, 70], [90, 150], [170, 260]];
// worth: what it brings on top of the distance. Guarded ones call for help and are not alone
export const KINDS = { wreck: { name: 'wreck', worth: 0 }, buried: { name: 'buried', worth: 2 }, runner: { name: 'alive', worth: 2 }, guarded: { name: 'distress call', worth: 4 }, chest: { name: 'chest', worth: 1 }, relic: { name: 'old signal', worth: 6 } };
const LAND = ['wreck', 'buried', 'runner', 'wreck', 'buried', 'guarded'], FAR = [1, 3, 6];
export const UPGRADES = [{ id: 'scanner', at: 12, name: 'Scanner', what: 'every signal shows what it is' }, { id: 'hook', at: 35, name: 'Hook', what: 'the grappling hook works on every world' }, { id: 'jet', at: 80, name: 'Jetpack', what: 'much stronger, away from Earth' }];
export const fresh = () => ({ v: 1, seed: Math.floor(Math.random() * 1e9), n: 0, bank: 0, best: 0, haul: [], lost: null, got: {} });
const int = (v, lo = 0, hi = 1e9) => Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo;
const items = L => (Array.isArray(L) ? L : []).filter(x => x && KINDS[x.k]).slice(0, 200).map(x => ({ k: x.k, w: int(x.w, 1, 999) }));
// whatever stands in the browser's storage, made safe
export function read(o) {
  const s = fresh(); if (!o || typeof o !== 'object' || o.v !== 1) return s; s.seed = int(o.seed); s.n = int(o.n); s.bank = int(o.bank); s.best = int(o.best); s.haul = items(o.haul); for (const k in KINDS) if (o.got?.[k] > 0) s.got[k] = int(o.got[k]);
  const l = o.lost, L = items(l?.haul); if (L.length && typeof l.b === 'string' && Array.isArray(l.p) && l.p.length === 3 && l.p.every(Number.isFinite)) s.lost = { b: l.b, p: l.p, sea: !!l.sea, haul: L }; return s;
}
// the nth signal in slot 0, 1 or 2. The first few are the same for everybody, so that the start is always good: a wreck, then something to dig for, then something that runs
export function signal(s, n, slot, sea) {
  const id = `${s.seed}:${n}`, [a, b] = (sea ? SEA : RINGS)[slot], k = sea ? 'chest' : n < 3 ? ['wreck', 'buried', 'runner'][n] : LAND[Math.floor(hash(id, 1) * LAND.length)];
  return { id, n, slot, kind: k, dist: a + (b - a) * hash(id, 2), angle: hash(id, 3) * Math.PI * 2, seed: hash(id, 4), worth: FAR[slot] + KINDS[k].worth };
}
// every find you carry makes the next one worth more, up to three times. In the ship they are safe, and it starts again at one
export const times = n => Math.min(3, 1 + n * .25), sum = L => L.reduce((a, x) => a + x.w, 0);
export function take(s, kind, worth) { const w = Math.max(1, Math.round(worth * times(s.haul.length))); s.haul.push({ k: kind, w }); s.got[kind] = (s.got[kind] || 0) + 1; return w; }
// how many come after you when you pick up one more: nobody for the first two
export const hunters = n => Math.max(0, Math.min(4, n - 2));
export const has = (s, id) => s.bank >= UPGRADES.find(u => u.id === id).at, next = s => UPGRADES.find(u => s.bank < u.at) || null;
// one find goes into the ship. Says what that unlocked
export function store(s) { const x = s.haul.shift(); if (!x) return null; const was = next(s); s.bank += x.w; return { ...x, up: was && s.bank >= was.at ? was : null }; }
// dead: what you carried lies there. What lay somewhere else from the time before is gone
export function drop(s, b, p, sea) { if (!s.haul.length) return false; s.lost = { b, p, sea: !!sea, haul: s.haul }; s.haul = []; return true; }
export function recover(s) { if (!s.lost) return 0; const n = s.lost.haul.length; s.haul = [...s.lost.haul, ...s.haul]; s.lost = null; return n; }
