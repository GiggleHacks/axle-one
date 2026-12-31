import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLD_KEYS, LAYERS, layersFor, layerAt, layerColors } from '../src/layers.js';
import { LIST as CORE_WORLDS } from '../src/cores/worlds/index.js';

const HEX_RE = /^#[0-9a-f]{6}$/i;
const WEATHERS = new Set(['none', 'dust', 'sparks', 'snow', 'ash', 'spores', 'rain', 'embers', 'rings', 'static']);
const KITS = new Set(['pillar', 'crystal', 'mushroom', 'arch', 'totem', 'orb', 'pipe', 'ring', 'vine', 'boulder']);
const SHOTS = new Set(['geode', 'beacon', 'pod', 'node', 'barrel']);

function hexRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

test('WORLD_KEYS includes all 41 core worlds plus gnosis (42 total)', () => {
  assert.equal(WORLD_KEYS.length, 42);
  assert.equal(new Set(WORLD_KEYS).size, 42);
  for (const w of CORE_WORLDS) {
    assert.ok(WORLD_KEYS.includes(w.key), `missing core world key: ${w.key}`);
  }
  assert.ok(WORLD_KEYS.includes('gnosis'), 'missing gnosis');
  assert.equal(Object.keys(LAYERS).length, 42);
});

test('all 42 worlds have exactly 10 valid layers with unique names (420 unique)', () => {
  const allNames = new Set();
  for (const key of WORLD_KEYS) {
    const arr = layersFor(key);
    assert.equal(arr.length, 10, `${key} should have 10 layers`);

    for (let i = 0; i < 10; i++) {
      const l = arr[i];
      assert.equal(l.idx, i, `${key}[${i}].idx`);
      assert.equal(l.from, +(i * 0.1).toFixed(1), `${key}[${i}].from`);
      assert.equal(l.to, +((i + 1) * 0.1).toFixed(1), `${key}[${i}].to`);
      if (i > 0) assert.equal(arr[i - 1].to, l.from, `${key} continuity ${i - 1}->${i}`);

      assert.equal(typeof l.name, 'string');
      assert.ok(l.name.length >= 4, `${key}[${i}] name too short`);
      assert.ok(!allNames.has(l.name), `duplicate layer name: "${l.name}" (${key}[${i}])`);
      allNames.add(l.name);

      assert.equal(typeof l.short, 'string');
      assert.ok(l.short.length >= 2 && l.short.length <= 20, `${key}[${i}] short invalid: "${l.short}"`);

      for (const ck of ['rock', 'rock2', 'vein', 'fog', 'amb', 'light']) {
        assert.match(l[ck], HEX_RE, `${key}[${i}].${ck} invalid hex: ${l[ck]}`);
      }
      assert.equal(typeof l.fogD, 'number');
      assert.ok(l.fogD > 0 && l.fogD < 0.05, `${key}[${i}].fogD out of range: ${l.fogD}`);
      assert.ok(WEATHERS.has(l.weather), `${key}[${i}].weather invalid: ${l.weather}`);
      assert.equal(l.weird, i + 1, `${key}[${i}].weird`);
      assert.ok(l.tall >= 24 && l.tall <= 140, `${key}[${i}].tall out of range: ${l.tall}`);

      assert.equal(typeof l.monsters.count, 'number');
      assert.ok(Array.isArray(l.monsters.kinds));
      assert.match(l.monsters.color, HEX_RE);
      assert.ok(l.monsters.scale > 0);

      assert.ok(KITS.has(l.props.kit), `${key}[${i}].props.kit invalid: ${l.props.kit}`);
      assert.ok(l.props.count > 0);
      assert.match(l.props.color, HEX_RE);
      assert.ok(l.props.glow >= 0 && l.props.glow <= 1);

      assert.ok(SHOTS.has(l.shootables.kind), `${key}[${i}].shootables.kind invalid: ${l.shootables.kind}`);
      assert.ok(l.shootables.count > 0);
      assert.match(l.shootables.color, HEX_RE);
      assert.ok(l.shootables.gems > 0);
    }

    // Progressive craziness checks
    assert.equal(arr[0].from, 0);
    assert.equal(arr[9].to, 1);
    assert.equal(arr[0].monsters.count, 0, `${key} layer 1 should be quiet`);
    assert.equal(arr[0].weather, 'none', `${key} layer 1 weather should be none`);
    assert.ok(arr[1].monsters.count > 0, `${key} layer 2 should introduce monsters`);
    assert.ok(arr[2].props.glow > arr[0].props.glow, `${key} layer 3 should glow more than layer 1`);
    assert.ok(arr[9].tall > arr[0].tall, `${key} layer 10 should be taller than layer 1`);

    // Layer 10 crimson nuke center
    const core = arr[9];
    assert.equal(core.nuke, true, `${key}[9].nuke should be true`);
    assert.equal(core.rock, '#3a0408', `${key}[9].rock`);
    assert.equal(core.vein, '#ff1e1e', `${key}[9].vein`);
    for (const ck of ['rock', 'vein', 'fog', 'amb', 'light']) {
      const [r, g, b] = hexRgb(core[ck]);
      assert.ok(r > g && r > b, `${key}[9].${ck} (${core[ck]}) should be red-dominant`);
    }
    for (let i = 0; i < 9; i++) {
      assert.equal(arr[i].nuke, undefined, `${key}[${i}] should not have nuke`);
    }
  }
  assert.equal(allNames.size, 420);
});

test('layersFor, layerAt, and layerColors work cleanly including edges and unknown keys', () => {
  assert.equal(layersFor('MARS'), LAYERS.mars);
  assert.equal(layerAt('mars', -0.5).idx, 0);
  assert.equal(layerAt('mars', 0).idx, 0);
  assert.equal(layerAt('mars', 0.099).idx, 0);
  assert.equal(layerAt('mars', 0.1).idx, 1);
  assert.equal(layerAt('mars', 0.54).idx, 5);
  assert.equal(layerAt('mars', 0.9).idx, 9);
  assert.equal(layerAt('mars', 1.0).idx, 9);
  assert.equal(layerAt('mars', 2.5).idx, 9);
  assert.equal(layerAt('mars', Number.NaN).idx, 0);

  const colors = layerColors('europa');
  assert.equal(colors.length, 10);
  for (const c of colors) assert.match(c, HEX_RE);
  assert.equal(colors[9], '#ff1e1e');

  // Unknown key deterministic procedural fallback
  const a = layersFor('kepler-452b');
  const b = layersFor('kepler-452b');
  assert.deepEqual(a, b);
  assert.equal(a.length, 10);
  assert.equal(a[9].nuke, true);
  assert.equal(a[9].vein, '#ff1e1e');
  assert.equal(new Set(a.map(l => l.name)).size, 10);
  assert.notEqual(layersFor('exo-alpha')[0].name, layersFor('exo-beta')[0].name);
  assert.equal(layerColors('kepler-452b')[9], '#ff1e1e');
});
