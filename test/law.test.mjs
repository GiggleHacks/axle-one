// law.test.mjs - how long digging to the middle of a world takes, the ways the jetpack finds, and where the glow sticks are
import test from 'node:test'; import assert from 'node:assert/strict'; import * as L from '../src/law.js';
const WORLDS = [6.2, 11, 263, 470, 1737, 3390, 6052, 6371];
// one picture after another, as the drill does it. mult: what flow.js makes of it
const dig = (R, mult, hollow = 45) => { let u = 0, t = 0, n = 0, last = 0; const D = R * 1000 - hollow; while (D - u > .5 && t < 4e4) { const v = L.paceAt(R, u, D - u) * mult; u += v * .1; t += .1; if (u - last > L.sizeAt(R, u, D - u) * 950) { last = u; n++; } } return { min: t / 60, n }; };
test('fast arcade pace: ~2-3 min with flow/upgrades, ~4-7 min holding the trigger', () => {
  for (const R of WORLDS.filter(r => r > 200)) { const good = dig(R, 2.6), idle = dig(R, 1), two = dig(R, 2.6 * 1.15); assert.ok(good.min > 1.5 && good.min < 3.6, `${R} km: ${good.min.toFixed(2)} min`); assert.ok(two.min < good.min && idle.min > 4.2 && idle.min < 7.5, `${R} km: ${idle.min.toFixed(2)} idle`); }
  for (const R of WORLDS.filter(r => r < 200)) { const good = dig(R, 2.1); assert.ok(good.min > 0.8 && good.min < 3.5, `${R} km: ${good.min.toFixed(2)} min`); }
});
test('it speeds up on the way and arrives slowly enough to stop in the hollow', () => { for (const R of WORLDS) { const D = R * 1000; assert.ok(L.paceAt(R, 0) === L.V0 && L.paceAt(R, D * .5, D * .5) >= L.paceAt(R, D * .1, D * .9)); assert.ok(L.paceAt(R, D - 10, 10) < 12, 'the last ten metres'); assert.ok(L.sizeAt(R, D - 10, 10) < .008); } });
test('steady rockets are no shortcut, the earthbreaker is worth its wait', () => {
  const down = (k, gap) => { const R = 1737, D = R * 1000 - 45; let u = 0, t = 0; while (D - u > 8 && t < 3e4) { u += L.bite(R, k, u, D - u, gap) * 1.25; t += gap; } return t / 60; }; const rocket = down(2, .8), breaker = down(30, 3.2); assert.ok(rocket > 2.5 && rocket < 10, rocket.toFixed(2)); assert.ok(breaker < rocket && breaker > 1.5, breaker.toFixed(2));
});
test('what is left of the way is a time that gets shorter', () => { const R = 1737, a = L.law(R); let was = Infinity; for (const f of [0, .1, .5, .9, .99, 1]) { const t = L.left(R * 1000, a, R * 1000 * f); assert.ok(t < was); was = t; } assert.ok(Math.abs(was) < 1e-6); });
test('four friends dig to a core and the way behind them stays', () => { for (const R of WORLDS.filter(r => r > 200)) { const n = dig(R, 2.1).n; assert.ok(n * 4 < L.HOLES('moon'), `${R} km: ${n} holes each`); } });
