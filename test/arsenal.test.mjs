// arsenal.test.mjs - the eight guns everybody carries, the digging relics and the Ripper, and the creatures (tools/curate_monsters.py)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs';
import { MODELS } from '../src/armory/index.js';
const gunSrc = fs.readFileSync('src/gun.js', 'utf8'), weapons = JSON.parse(fs.readFileSync('public/arsenal/weapons.json', 'utf8')), monsters = JSON.parse(fs.readFileSync('public/arsenal/monsters.json', 'utf8')), have = n => fs.existsSync(`public/snd/${n}.mp3`);

test('the eight guns, each with its own model', () => {
  const names = gunSrc.match(/NAMES = \[([^\]]+)\]/)[1].match(/'[^']+'/g).map(s => s.slice(1, -1));
  assert.deepEqual(names, ['MACHINE GUN', 'SNIPER', 'ROCKET LAUNCHER', 'SHOTGUN', 'BFG', 'DIGGING GUN', 'GRENADE LAUNCHER', 'EARTHBREAKER']); assert.equal(MODELS[5].id, 'drill', 'burrow.js wants the digging gun at 5'); assert.ok(MODELS.length >= names.length + weapons.length); assert.equal(new Set(MODELS.map(m => m.id)).size, MODELS.length);
});
test('every sound a gun asks for is there', () => { for (const f of ['gun', 'specials', 'arsenal', 'ripper', 'flow', 'find']) for (const [, n] of fs.readFileSync(`src/${f}.js`, 'utf8').matchAll(/'((?:arm|rel|rip|ui)_[a-z_]+)'/g)) assert.ok(have(n), `${f}.js plays ${n}`); });
test('the relics: few, all for digging, and the Ripper apart from them', () => {
  const rel = weapons.filter(w => w.kind !== 'ripper'); assert.ok(rel.length >= 4 && rel.length <= 8, 'rare means few'); assert.equal(weapons.filter(w => w.kind === 'ripper').length, 1); assert.equal(new Set(weapons.map(w => w.idx)).size, weapons.length);
  for (const w of weapons) { assert.equal(MODELS[w.vis].id, w.id, w.name + ' has its own model'); assert.ok(Number.isFinite(w.ammo) && w.ammo > 0 && w.unit && w.traits, w.name); assert.ok(fs.existsSync('public/' + w.icon), 'missing picture ' + w.icon); assert.ok(w.cr >= 2, w.name + ' digs'); assert.ok(w.idx < 250, 'the server takes no more'); }
  assert.ok([3, 4].includes(weapons.find(w => w.kind === 'ripper').ammo)); assert.equal(new Set(rel.map(w => w.kind)).size, rel.length, 'no two do the same');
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
