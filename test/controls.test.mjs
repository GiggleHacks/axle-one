// controls.test.mjs - gravity by world, the jetpack's jump-then-hold, the brakes, and how dark it is
import test from 'node:test'; import assert from 'node:assert/strict'; import { Vector3 as V } from 'three';
import * as Q from '../src/quake.js'; import { darkness, torchDark } from '../src/dark.js';
const near = (a, b, e = .01) => assert.ok(Math.abs(a - b) <= e, `${a} is not ${b}`);
test('gravity is the world\'s own, but a giant planet or a star jumps like Earth, and a tiny moon still pulls a little', () => {
  near(Q.footG(1.62, 1737), 1.62); near(Q.footG(3.71, 3390), 3.71); near(Q.footG(9.81, 6371), 9.81);
  near(Q.footG(24.79, 69911), 9.81); near(Q.footG(10.44, 58232), 9.81); near(Q.footG(274, 695700), 9.81); near(Q.footG(8.87, 25362), 9.81); near(Q.footG(15, 12800), 9.81);
  near(Q.footG(.0057, 11), .6); near(Q.footG(.28, 470), .6); near(Q.footG(0, 1), .6);
});
const run = (st, secs, up, air, o = {}) => { let on = false; for (let i = 0; i < secs * 100; i++) on = Q.jetHold(st, up, typeof air === 'function' ? air(i / 100) : air, .01, o); return on; };
test('jetpack: jump, keep holding, and it lights in the air and stays on', () => {
  const st = {}; assert.equal(run(st, .1, true, false), false, 'not on the ground'); assert.equal(run(st, .1, true, true), false, 'not at once'); assert.equal(run(st, .2, true, true), true);
  assert.equal(run(st, 30, true, true), true, 'never cuts out by itself'); assert.equal(run(st, .5, true, false), true, 'brushing the ground does not put it out');
  assert.equal(run(st, .02, false, true), false, 'letting go does'); assert.equal(run(st, .1, false, false), false);
});
test('jetpack: a tap is only a jump, and pressing again high up lights it at once', () => {
  const st = {}; run(st, .1, true, false); assert.equal(run(st, .5, false, true), false); assert.equal(run(st, .01, true, true, { high: true }), true);
});
test('jetpack: pressing just before you land is still only the next hop', () => {
  const st = {}; assert.equal(run(st, .4, true, true), false, 'falling'); assert.equal(run(st, .05, true, false), false, 'the hop'); assert.equal(run(st, .4, true, true), false); assert.equal(run(st, .1, true, true), true, 'held on: it lights');
});
test('jetpack: a press the parachute or the hook took lights nothing however long it is held', () => {
  const st = {}; assert.equal(run(st, .01, true, true, { taken: true }), false); assert.equal(run(st, 3, true, true), false); run(st, .02, false, true); assert.equal(run(st, .5, true, true), true);
});
test('brakes stop the ship: rolling to rest by herself, sooner on the brake, never backwards', () => {
  const stop = (v, hard) => { let t = 0; while (v !== 0 && t < 30) { v = Q.slow(v, 1 / 60, hard); t += 1 / 60; } return t; };
  assert.ok(stop(34, false) < 3.5); assert.ok(stop(240, false) < 5); assert.ok(stop(34, true) < 1.2); assert.ok(stop(110, true) < 1.6); assert.ok(Q.slow(-13, 1 / 60, false) > -13 && Q.slow(-13, 1 / 60, false) <= 0); assert.equal(Q.slow(.01, .1, false), 0);
});
test('floating over a tiny moon you can still steer and stop', () => {
  const R = 11, KM = Q.KM, flat = { ground: () => R, normal: p => p.clone().normalize(), block: () => null }, C = o => ({ wish: new V(0, 0, -1), speed: 320, jump: false, jet: false, down: false, g: .6, ...o });
  const m = { pos: new V(0, R + 3000 * KM, 0), v: new V(), vz: 0, air: true, jh: false }; for (let i = 0; i < 72; i++) Q.move(m, C(), flat, 1 / 72); assert.ok(m.v.length() > 200, 'steers ' + m.v.length());
  for (let i = 0; i < 144; i++) Q.move(m, C({ speed: 0 }), flat, 1 / 72); assert.ok(m.v.length() < 40, 'stops ' + m.v.length());
});
test('dark: night, an eclipse and caves; never out in space', () => {
  near(darkness({ sun: .6, lit: 1, under: 0, alt: 0 }), 0); near(darkness({ sun: -.5, lit: 1, under: 0, alt: 0 }), 1); near(darkness({ sun: .6, lit: 0, under: 0, alt: 0 }), 1); near(darkness({ sun: .6, lit: 1, under: 20, alt: 0 }), 1); near(darkness({ sun: -.5, lit: 1, under: 0, alt: 80 }), 0);
  assert.equal(torchDark({ sun: .6, lit: 1, under: 0 }), false); assert.equal(torchDark({ sun: .08, lit: 1, under: 0 }), true); assert.equal(torchDark({ sun: .6, lit: .1, under: 0 }), true); assert.equal(torchDark({ sun: .6, lit: 1, under: 5 }), true);
});
