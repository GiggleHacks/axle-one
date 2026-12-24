// the referee's rules for friends, the dead and the arrested, against a real server
import test from 'node:test'; import assert from 'node:assert/strict'; import { spawn } from 'node:child_process'; import WebSocket from 'ws'; import { fileURLToPath } from 'node:url';
import { SPAWNS, vec } from '../src/front.js'; import { faceToFace } from '../src/net.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), ROOT = fileURLToPath(new URL('..', import.meta.url));
async function server(port) {
  const p = spawn(process.execPath, ['server/mp.mjs'], { cwd: ROOT, env: { ...process.env, PORT: String(port), ORIGINS: '*', STORE: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  for (let i = 0; i < 50; i++) { try { const w = await open(port); w.close(); return p; } catch { await wait(100); } } p.kill(); throw new Error('the server did not come up');
}
const open = port => new Promise((ok, no) => { const w = new WebSocket(`ws://127.0.0.1:${port}`); w.m = []; w.on('message', d => w.m.push(JSON.parse(d))); w.on('open', () => ok(w)); w.on('error', no); });
const tx = (w, o) => w.send(JSON.stringify(o)), all = (w, t) => w.m.filter(x => x.t === t), last = (w, t) => all(w, t).pop();
async function join(port, name) { const w = await open(port); tx(w, { t: 'hi', name }); await wait(80); w.id = last(w, 'you').id; w.T = 0; return w; }
// on foot (mode 2) at p, on the moon or in Bakersfield
const stand = (w, p, body = 'moon', mode = 2) => tx(w, { t: 's', s: [++w.T, body, 1, mode, ...p, 0, 0, 0, 1, 0, 0, 0, 0, ...p, 0, 0, 0, 1, 1, 1, 0, 1, 0, 0] });
const shoot = (a, b) => { tx(a, { t: 'fire', w: 10, r: 7, p: [1, 2, 3], d: [0, 0, 1] }); tx(a, { t: 'hit', id: b.id, w: 10, n: 1, s: 0 }); };
const G = 1737, A = [G, 0, 0], B = [G, .003, 0], FAR = [G, .5, 0];

test('friends cannot shoot each other, others still can', async () => {
  const srv = await server(8991);
  try {
    const a = await join(8991, 'Ann'), b = await join(8991, 'Bob'), c = await join(8991, 'Cat'); stand(a, A); stand(b, B); stand(c, [G, 0, .003]); await wait(80);
    shoot(a, b); await wait(80); assert.equal(all(b, 'hp').length, 1, 'before: a hit counts');
    tx(a, { t: 'friend', id: b.id }); await wait(60); assert.equal(last(b, 'asked')?.id, a.id); assert.equal(all(a, 'friends').length + all(b, 'friends').length, 0, 'one side is not enough');
    await wait(150); shoot(a, b); await wait(80); assert.equal(all(b, 'hp').length, 2, 'asked is not yet friends');
    tx(b, { t: 'friend', id: a.id }); await wait(60); assert.equal(last(a, 'friends')?.id, b.id); assert.equal(last(b, 'friends')?.id, a.id);
    await wait(150); shoot(a, b); shoot(b, a); await wait(80); assert.equal(all(b, 'hp').length, 2); assert.equal(all(a, 'hp').length, 0);
    shoot(c, b); await wait(80); assert.equal(all(b, 'hp').length, 3, 'a third can still shoot them');
    stand(c, FAR); await wait(60); tx(a, { t: 'friend', id: c.id }); await wait(60); assert.equal(last(c, 'asked')?.id, a.id, 'the map\'s menu asks from any distance on the same world'); stand(c, [6371, 0, 0], 'earth'); await wait(60); const n = all(b, 'asked').length; tx(c, { t: 'friend', id: b.id }); await wait(60); assert.equal(all(b, 'asked').length, n, 'not from another world');
    for (const w of [a, b, c]) w.close();
  } finally { srv.kill(); }
});

test('the dead and the arrested cannot be hurt, and cannot shoot', async () => {
  const srv = await server(8992);
  try {
    const a = await join(8992, 'Ann'), b = await join(8992, 'Bob'); stand(a, A); stand(b, B); await wait(80);
    tx(b, { t: 'down' }); await wait(60); assert.equal(last(a, 'down')?.id, b.id); shoot(a, b); await wait(80); assert.equal(all(b, 'hp').length, 0, 'down: nothing lands');
    await wait(1600); stand(b, B); await wait(60); await wait(150); shoot(a, b); await wait(80); assert.equal(all(b, 'hp').length, 1, 'back up: it does again');
    const at = vec(...SPAWNS[0]), by = [at[0], at[1] + .002, at[2]]; stand(a, at, 'earth'); stand(b, by, 'earth'); await wait(100);
    tx(b, { t: 'held', s: 1 }); await wait(60); assert.equal(last(a, 'held')?.s, 1);
    shoot(a, b); shoot(b, a); await wait(80); assert.equal(all(b, 'hp').length, 1); assert.equal(all(a, 'hp').length, 0); assert.equal(all(a, 'fire').length, 0, 'cuffed hands fire nothing');
    tx(b, { t: 'held', s: 0 }); await wait(60); assert.equal(last(a, 'held')?.s, 0); tx(b, { t: 'held', s: 1 }); await wait(60); assert.equal(all(a, 'held').length, 2, 'no second arrest straight away');
    a.close(); b.close();
  } finally { srv.kill(); }
});

test('face to face: both have to be looking', () => {
  const a = { x: 0, y: 0, z: 0 }, b = { x: .002, y: 0, z: 0 }, east = { x: 1, y: 0, z: 0 }, west = { x: -1, y: 0, z: 0 }, north = { x: 0, y: 0, z: 1 };
  assert.ok(faceToFace(a, east, b, west)); assert.ok(!faceToFace(a, east, b, east), 'one looks at the other\'s back'); assert.ok(!faceToFace(a, north, b, west)); assert.ok(!faceToFace(a, east, a, west), 'on the very same spot there is no facing');
});
