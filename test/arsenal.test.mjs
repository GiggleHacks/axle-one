// arsenal.test.mjs - verifies all-3D non-Doom default loadout, 209 non-Doom 3D arsenal guns from 13 games, monsters, and 9-wave progression.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';

const gunSrc = fs.readFileSync('src/gun.js', 'utf8');
const monSrc = fs.readFileSync('src/monsters.js', 'utf8');
const weapons = JSON.parse(fs.readFileSync('public/arsenal/weapons.json', 'utf8'));
const monsters = JSON.parse(fs.readFileSync('public/arsenal/monsters.json', 'utf8'));

test('default spawn loadout is 10 all-3D non-Doom weapons', () => {
  const names = gunSrc.match(/NAMES = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  assert.deepEqual(names, ['LMG', 'AWP', 'RPG-7', 'PLASMA GUN', 'BFG10K', 'GAUNTLET', 'GRENADE LAUNCHER', 'FLAMETHROWER', 'AK-47', 'LASER MINE']);
  assert.ok(!/guns\.png|guns2\.png|guns3\.webp/.test(gunSrc), 'gun.js must not load Doom sprite sheets');
  assert.ok(!names.some(n => /BFG 9000|ROCKET LAUNCHER/i.test(n)), 'old Doom sprite weapons must be removed');
});

test('all 209 non-Doom 3D arsenal guns: zero Doom guns, valid models, textures, icons, and non-Doom audio', () => {
  assert.equal(weapons.length, 209);
  assert.equal(new Set(weapons.map(w => w.idx)).size, weapons.length);
  assert.equal(new Set(weapons.map(w => w.id)).size, weapons.length);
  assert.ok(!weapons.some(w => w.gid === 'bd3d' || /doom/i.test(w.mod || '')), 'no Doom guns allowed');
  const games = new Set(), kinds = new Set();
  for (const w of weapons) {
    assert.ok(w.ammo >= 25 && Number.isFinite(w.ammo), `${w.name} ammo must be generous & finite`);
    assert.ok(w.model && fs.existsSync('public/' + w.model), `missing model ${w.model}`);
    assert.ok(w.icon && fs.existsSync('public/' + w.icon), `missing icon ${w.icon}`);
    assert.ok(w.snd && fs.existsSync('public/' + w.snd), `missing sound ${w.snd}`);
    assert.ok(!/\/bd_/.test(w.snd), `${w.name} must not use Doom bd_* audio: ${w.snd}`);
    const model = JSON.parse(fs.readFileSync('public/' + w.model, 'utf8'));
    assert.equal(model.game, 'packed3d');
    for (const s of model.s) {
      if (s.tex) assert.ok(fs.existsSync('public/' + s.tex), `missing tex ${s.tex} for ${w.id}`);
    }
    games.add(w.gid);
    kinds.add(w.kind);
  }
  assert.equal(games.size, 13, `expected 13 non-Doom games, got ${games.size}`);
  assert.ok(kinds.size >= 7, `expected variety of weapon kinds, got ${kinds.size}`);
  assert.ok(weapons.some(w => w.cr >= 3), 'some weapons blow massive holes in terrain');
  assert.ok(weapons.some(w => w.op === 1), 'some weapons are overpowered');
  assert.ok(weapons.some(w => w.ammo >= 400), 'rapid-fire weapons have high sustained ammo');
});

test('the monsters: about 200 of the 500 are left, each with its own pictures, its own three sounds, a hitbox off its pictures, 4 behaviors, surface/underground/deep habitats', () => {
  assert.ok(monsters.length >= 170 && monsters.length <= 210); monsters.forEach((m, i) => assert.equal(m.idx, i));
  const voices = monsters.flatMap(m => [m.s.see, m.s.atk, m.s.die]); assert.equal(new Set(voices).size, voices.length, 'nobody shares a voice');
  for (const m of monsters) assert.ok(!/\b(imp|cacodemon|revenant|mancubus|arachnotron|baron|hell knight|lost soul|pain elemental|archvile|spectre|cyberdemon|pinky|zombieman|shotgun)\b/i.test(m.name), m.name);
  for (const m of monsters) { const [x0, x1, y0, y1] = m.hb; assert.ok(x1 - x0 > .1 && y1 - y0 > .1 && x0 >= 0 && y1 <= 1, m.name); assert.ok(m.fb[m.idle] || Object.keys(m.fb).length); assert.ok(m.sh || m.d.length >= 3, `${m.name} has no way to die`); }
  const sprs = new Set(), behs = new Set(), habs = new Set();
  for (const m of monsters) {
    assert.ok(fs.existsSync('public/' + m.spr), `missing monster sprite ${m.spr}`);
    assert.ok(m.s.see && fs.existsSync('public/' + m.s.see), `missing see sound for ${m.name}`);
    assert.ok(m.s.atk && fs.existsSync('public/' + m.s.atk), `missing atk sound for ${m.name}`);
    assert.ok(m.s.die && fs.existsSync('public/' + m.s.die), `missing die sound for ${m.name}`);
    sprs.add(m.spr);
    behs.add(m.beh);
    habs.add(m.hab);
  }
  assert.equal(sprs.size, monsters.length, 'unique monster sprite sheets');
  assert.deepEqual([...behs].sort(), ['aggressive', 'charger', 'indifferent', 'passive']);
  assert.deepEqual([...habs].sort(), ['deep', 'surface', 'ultra_rare', 'underground']);
});

import { MAX_WAVES, SIZES } from '../src/gnosis-waves.js';

test('20-wave doubling progression matches exact counts (4..2,097,152)', () => {
  assert.equal(MAX_WAVES, 20);
  assert.equal(SIZES.length, 20);
  assert.equal(SIZES[0], 4);
  assert.equal(SIZES[1], 8);
  assert.equal(SIZES[2], 16);
  assert.equal(SIZES[3], 32);
  for (let i = 1; i < SIZES.length; i++) assert.equal(SIZES[i], SIZES[i - 1] * 2);
  assert.equal(SIZES[19], 2097152);
  assert.match(monSrc, /SIZES as WAVES/);
});
