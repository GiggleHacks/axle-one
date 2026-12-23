// pace.test.mjs - the picture gets softer only when the graphics card is what holds the game up
import test from 'node:test'; import assert from 'node:assert/strict'; import { Pace } from '../src/frame.js';
// full: ms the card needs for a sharp picture. hz: the screen. cpu: ms the processor needs. timer: does the browser tell how long the card took
function play({ full, hz = 60, cpu = 3, timer = true, secs = 60, max = 1.5 }) {
  const env = { pr: max, prMax: max, bloom: { enabled: true } }, P = new Pace({ getContext: () => ({ getExtension: () => timer ? {} : null }) }); let changes = 0, late = 0;
  for (let t = 0, i = 0; t < secs * 1000; i++) { const g = full * (env.pr / max) ** 2, slot = 1000 / hz, raw = Math.max(slot, Math.max(g, cpu)), was = env.pr; if (timer) P.gpu = P.gpu ? P.gpu + (g - P.gpu) * .2 : g; P.tick(raw, raw / 1000, env, false); if (env.pr !== was) changes++; if (t > secs * 700) late = Math.max(late, raw); t += raw; }
  return { pr: env.pr, changes, late };
}
test('a fast card stays sharp', () => assert.equal(play({ full: 6 }).pr, 1.5));
test('a card that keeps up at 60 Hz stays sharp, even with a long time on its stopwatch', () => assert.equal(play({ full: 15 }).pr, 1.5));
test('a slow card gets a softer picture and 60 frames', () => { const r = play({ full: 30 }); assert.ok(r.late < 17.5, `${r.late}`); assert.ok(r.pr >= .55 && r.changes < 6, `${r.pr} ${r.changes}`); });
test('a slow processor does not blur the picture', () => assert.equal(play({ full: 5, cpu: 30 }).pr, 1.5));
test('a 50 Hz screen does not blur the picture', () => assert.equal(play({ full: 6, hz: 50 }).pr, 1.5));
test('without a stopwatch it still gets to 60 and settles', () => { const r = play({ full: 26, timer: false }); assert.ok(r.late < 19 && r.changes < 14, `${r.late} ${r.changes}`); });
