// folk.test.mjs - the hundred underground folk: a hundred of them, no two alike, and every line of the table one the builder and the voice understand
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'fs'; import { TABLE } from '../src/folktable.js';
const src = f => fs.readFileSync(f, 'utf8'), bodies = src('src/bodies.js'), folk = src('src/folk.js');
const keys = name => { const s = bodies.slice(bodies.indexOf(`const ${name} = {`)), end = s.indexOf('\n};'); return new Set([...s.slice(0, end).matchAll(/^ {2}(\w+)\(/gm)].map(m => m[1])); };
test('a hundred, each with its own name, look, voice and nature', () => {
  assert.equal(TABLE.length, 100);
  for (const k of ['name', 'voice', 'line']) assert.equal(new Set(TABLE.map(c => c[k])).size, 100, k);
  assert.equal(new Set(TABLE.map(c => [c.body, ...c.c, ...c.has].join())).size, 100, 'looks');
  for (const m of 'cks') assert.ok(TABLE.filter(c => c.mood === m).length >= 15, `some of mood ${m}`);
});
test('every one can be built, moves and speaks', () => {
  const B = keys('BODY'), H = keys('HATS'), O = keys('HOLD');
  for (const c of TABLE) {
    assert.ok(B.has(c.body), `${c.name}: body ${c.body}`);
    for (const x of c.has) { if (x.startsWith('hat:')) assert.ok(H.has(x.slice(4)), `${c.name}: ${x}`); if (x.startsWith('hold:')) assert.ok(O.has(x.slice(5)), `${c.name}: ${x}`); }
    assert.ok(folk.includes(`'${c.act}'`), `${c.name}: does ${c.act}`);
    const [wave, pitch, notes, len] = c.voice.split(' '); assert.ok('stqwz'.includes(wave) && +pitch > 0 && notes.split(',').every(n => Number.isFinite(+n)) && +len > 0, `${c.name}: voice ${c.voice}`);
    assert.ok(c.c.length === 2 && c.c.every(Number.isFinite), `${c.name}: colours`);
  }
});
