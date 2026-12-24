// arsenal.test.mjs - the ten guns everybody has, the found weapons (tools/curate_guns.py) and that none of them is out of line, the creatures (tools/curate_monsters.py)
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

test('the found weapons: few and all different, animated, no pistols, own picture and sound, finite ammo', () => {
  assert.ok(weapons.length >= 25 && weapons.length <= 45, 'quality over quantity: ' + weapons.length); assert.equal(new Set(weapons.map(w => w.idx)).size, weapons.length);
  assert.ok(!weapons.some(w => /uac\s*flamethrower/i.test(w.name || '') || w.id === 'bloom-flamethrower'), 'UAC FlameThrower must be removed');
  const sprs = new Set(), snds = new Set(), kinds = new Set();
  const pistolRe = /\b(pistol|revolver|handgun|glock|deagle|beretta|luger|derringer|sidearm|autoloader)\b/i;
  for (const w of weapons) {
    assert.ok(w.f.length >= 2, `${w.name} must be animated`);
    assert.ok(!pistolRe.test(w.name), `${w.name} must not be a pistol`);
    assert.ok(w.ammo >= 15 && Number.isFinite(w.ammo), `${w.name} ammo must be generous & finite`);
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
  assert.equal(new Set(weapons.map(w => w.name)).size, weapons.length, 'no two of the same name');
  for (const t of [0, 1, 2, 3]) assert.ok(weapons.filter(w => w.tier === t).length >= 5, 'enough of grade ' + t);
  assert.ok(weapons.filter(w => w.cr >= 2).length <= 4, 'only a few dig big holes');
});

test('no found weapon is out of line: what one does in a second goes by its grade', () => {
  const dps = w => w.dmg * w.cnt * 35 / w.rate, top = [215, 230, 300, 350];          // the LMG does about 150, the AK-47 230
  for (const w of weapons) { assert.ok(dps(w) <= top[w.tier], `${w.name}: ${dps(w) | 0} a second`); assert.ok(dps(w) >= 80, `${w.name}: ${dps(w) | 0} a second`); assert.ok(w.dmg * w.cnt <= 450, w.name); assert.ok(w.ammo * w.rate / 35 <= 150, `${w.name} never runs dry`); }
  const mean = t => { const L = weapons.filter(w => w.tier === t).map(dps); return L.reduce((a, b) => a + b, 0) / L.length; }; assert.ok(mean(0) < mean(1) && mean(1) < mean(2) && mean(2) < mean(3), [0, 1, 2, 3].map(mean).join());
});

test('the creatures: the good ones only, each with its own pictures, its own three sounds, a hitbox off its pictures, 4 behaviors, surface/underground/deep habitats', () => {
  assert.ok(monsters.length >= 60 && monsters.length <= 100); monsters.forEach((m, i) => assert.equal(m.idx, i));
  const voices = monsters.flatMap(m => [m.s.see, m.s.atk, m.s.die]); assert.equal(new Set(voices).size, voices.length, 'nobody shares a voice');
  for (const m of monsters) assert.ok(!/\b(imp|cacodemon|revenant|mancubus|arachnotron|baron|hell knight|lost soul|pain elemental|archvile|spectre|cyberdemon|pinky|zombieman|shotgun)\b/i.test(m.name), m.name);
  for (const m of monsters) { const [x0, x1, y0, y1] = m.hb; assert.ok(x1 - x0 > .1 && y1 - y0 > .1 && x0 >= 0 && y1 <= 1, m.name); assert.ok(m.fb[m.idle] || Object.keys(m.fb).length); assert.ok(m.sh || m.d.length >= 3, `${m.name} has no way to die`); }
  for (const m of monsters) assert.ok(m.hp >= 28 * m.h ** 2 - 5 && m.hp <= 70 * m.h ** 2 + 5, `${m.name}: ${m.hp} health at ${m.h} m`);          // a big one is hard to kill and a small one is not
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
