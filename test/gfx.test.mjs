// the graphics settings: what is saved, what is read back, and that the picture is steered towards the frames you aim for
import test from 'node:test'; import assert from 'node:assert/strict'; import { PRESETS, read, write, which, pick } from '../src/gfx.js'; import { cv } from '../src/cvar.js'; import { Pace } from '../src/frame.js';
test('a choice survives being saved, and leaves the other settings alone', () => {
  const old = 'bind "f" "impulse 3"\nfov "110"\nr_scale "0.9"', t = write(old, PRESETS.fastest); assert.deepEqual(read(t), PRESETS.fastest); assert.match(t, /^bind "f" "impulse 3"$/m); assert.match(t, /^fov "110"$/m);
  assert.equal(write(t, PRESETS.best), 'bind "f" "impulse 3"\nfov "110"');          // the default is not written down
  assert.deepEqual(read(''), PRESETS.best); assert.deepEqual(read('r_scale "abc"\nr_fps'), PRESETS.best);
});
test('which choice it is, and a mix of your own is none of them', () => { for (const n in PRESETS) { assert.ok(pick(n)); assert.equal(which(), n); } cv.r_scale = .65; assert.equal(which(), ''); pick('best'); assert.equal(pick('nonsense'), false); });
// a graphics card whose time goes with the number of pixels. full: ms at full sharpness
const play = (full, hz, sec = 60, timer = true) => {
  let pr = 1; const env = { prMax: 1, get pr() { return pr; }, set pr(v) { pr = v; } }, p = new Pace({ getContext: () => ({ getExtension: () => timer ? {} : null }) }); let sum = 0, n = 0;
  for (let t = 0; t < sec * 1000;) { const g = full * pr * pr, f = Math.max(1000 / hz, g); if (timer) p.gpu = p.gpu ? p.gpu + (g - p.gpu) * .2 : g; p.tick(f, Math.min(.05, f / 1000), env); t += f; if (t > sec * 500) { sum += f; n++; } } return { fps: 1000 * n / sum, pr };
};
test('aiming for 100 gets 100 from a card that did 50, on a screen that can show it', () => { pick('fast'); const a = play(20, 144); pick('best'); const b = play(20, 144); assert.ok(a.fps > 97, 'fps ' + a.fps); assert.ok(b.fps > 55 && b.fps < 97 && b.pr > a.pr, JSON.stringify([a, b])); });
test('a 60 Hz screen is not a reason to blur the picture', () => { pick('fast'); for (const timer of [true, false]) { const a = play(4, 60, 60, timer); assert.ok(a.pr > .99, 'sharpness ' + a.pr); } pick('best'); });
