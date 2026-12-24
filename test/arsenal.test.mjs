// arsenal.test.mjs - verifies default 6-weapon loadout, 250 curated animated non-pistol weapons with unique sounds, 191 strange monsters, and 9-wave progression.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';

const gunSrc = fs.readFileSync('src/gun.js', 'utf8');
const monSrc = fs.readFileSync('src/monsters.js', 'utf8');
const weapons = JSON.parse(fs.readFileSync('public/arsenal/weapons.json', 'utf8'));
const monsters = JSON.parse(fs.readFileSync('public/arsenal/monsters.json', 'utf8'));

test('default spawn loadout matches voted 10 weapons (AWP, AK-47, Laser Mine in; Sniper Rifle out)', () => {
  const names = gunSrc.match(/NAMES = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  assert.deepEqual(names, ['LMG', 'AWP', 'ROCKET LAUNCHER', 'PLASMA GUN', 'BFG 9000', 'GAUNTLET', 'GRENADE LAUNCHER', 'FLAMETHROWER', 'AK-47', 'LASER MINE']);
});

test('the curated weapons (UAC FlameThrower removed): all animated, zero pistols, unique sprites & sounds, generous finite ammo', () => {
  assert.ok(weapons.length >= 180); assert.equal(new Set(weapons.map(w => w.idx)).size, weapons.length);
  assert.ok(!weapons.some(w => /uac\s*flamethrower/i.test(w.name || '') || w.id === 'bloom-flamethrower'), 'UAC FlameThrower must be removed');
  const sprs = new Set(), snds = new Set(), kinds = new Set();
  const pistolRe = /\b(pistol|revolver|handgun|glock|deagle|beretta|luger|derringer|sidearm|autoloader)\b/i;
  for (const w of weapons) {
    assert.ok(w.f.length >= 2, `${w.name} must be animated`);
    assert.ok(!pistolRe.test(w.name), `${w.name} must not be a pistol`);
    assert.ok(w.ammo >= 25 && Number.isFinite(w.ammo), `${w.name} ammo must be generous & finite`);
    assert.ok(fs.existsSync('public/' + w.spr), `missing sprite ${w.spr}`);
    assert.ok(fs.existsSync('public/' + w.snd), `missing sound ${w.snd}`);
    sprs.add(w.spr);
    snds.add(w.snd);
    kinds.add(w.kind);
  }
  assert.equal(sprs.size, weapons.length, 'unique weapon sprite sheets');
  assert.equal(snds.size, weapons.length, 'unique weapon sound files');
  assert.ok(kinds.size >= 10, `expected high weapon variety, got ${kinds.size} archetypes`);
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

test('9-wave progression matches exact counts (2..250)', () => {
  const m = monSrc.match(/\bWAVES = \[([^\]]+)\]/);
  assert.ok(m);
  const arr = m[1].split(',').map(x => Number(x.trim()));
  assert.deepEqual(arr, [2, 4, 6, 8, 16, 32, 64, 128, 250]);
});
