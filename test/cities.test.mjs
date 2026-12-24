// cities, cars and special guns: nothing shoots through a wall, blown up cars fly the same way for everybody, and found weapons get likelier the deeper you dig
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { cast } from '../src/sight.js'; import { pace } from '../src/spawns.js'; import { launch } from '../src/traffic.js'; import { kept, PLACES } from '../src/sites.js';
const V = THREE.Vector3, at = x => new V(x / 1000, 0, 0), wall = (a, b) => p => p.x * 1000 >= a && p.x * 1000 <= b;          // metres along a line
test('a shot stops at the first wall, however far it starts and however thin the house', () => {
  for (const [a, b] of [[10, 13], [200, 203], [1000, 1003]]) { const k = cast(at(0), at(1300), wall(a, b), 1300, .8, 2.5); assert.ok(Math.abs(k * 1300 - a) < .05, `wall at ${a}: ${k * 1300}`); }
  assert.equal(cast(at(0), at(280), wall(300, 310)), -1); assert.equal(cast(at(0), at(280), () => false), -1);
  assert.equal(cast(at(0), at(280), wall(100, 110), 50), -1, 'looks no further than asked');
});
test('Bakersfield gets aliens far more often than the rest of the Earth, and more at once', () => {
  for (const r of [0, .5, 1]) { const b = pace('earth', true, r), e = pace('earth', false, r); assert.ok(b.first < e.first / 2 && b.next < e.next / 4 && b.cap > e.cap * 2); }
  assert.equal(pace('pluto', false).cap, 1);
});
test('a blown up car goes high, turns over, and does the same on every screen', () => {
  for (let i = 0; i < 200; i++) { const a = launch('c2621/6540_' + i, 1), b = launch('c2621/6540_' + i, 1); assert.deepEqual(a, b); assert.ok(a.up >= 13 && a.up < 19.1, 'up ' + a.up); assert.ok(a.push >= 5 && a.push < 11.1); assert.ok(Math.abs(a.flip) >= 4.5); }
  assert.ok(launch('x', 3).up < launch('x', 1).up && launch('x', 3).up > 8, 'heavy ones go less high, but they do go');
});
test('downtown Bakersfield can be blown up', () => {
  const s = PLACES[0], D = Math.PI / 180, r = 6371.1; assert.ok(!kept({ x: r * Math.cos(s.lat * D) * Math.cos(s.lon * D), y: r * Math.sin(s.lat * D), z: -r * Math.cos(s.lat * D) * Math.sin(s.lon * D) }));
});
