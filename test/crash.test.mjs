// crash.test.mjs v1.0 - a ship flown into the ground at full speed: the server kills whoever is near, believes the huge hole, and nothing of the kind from a slow crash
import test from 'node:test'; import assert from 'node:assert/strict'; import * as C from '../src/crater.js'; import { spawn } from 'node:child_process'; import WebSocket from 'ws';
const wait = ms => new Promise(r => setTimeout(r, ms)), PORT = 8997, of = (w, t) => w.log.filter(m => m.t === t);
const join = name => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${PORT}`, { origin: 'http://x' }); w.log = []; w.on('message', d => w.log.push(JSON.parse(d))); w.on('open', () => { w.send(JSON.stringify({ t: 'hi', name })); setTimeout(() => r(w), 120); }); });
const at = (w, p, mode) => w.send(JSON.stringify({ t: 's', s: [1, 'moon', 1, mode, ...p, 0, 0, 0, 1, 0, 0, 0, 0, ...p, 0, 0, 0, 1, 0, 1, 0, 3, 0, 0] }));
test('full speed: everybody near dies, the ones further off live, and the hole is a kilometre wide', async () => {
  const s = spawn(process.execPath, ['server/mp.mjs'], { env: { ...process.env, PORT, FAST: '1', ORIGINS: '*', STORE: '', STATE_DIRECTORY: '' } }); try {
    await new Promise(r => s.stdout.on('data', d => /multiplayer on/.test(d) && r())); const R = 1737.4, [a, b, c, d] = [await join('Ann'), await join('Bob'), await join('Cat'), await join('Dan')], id = w => of(w, 'you')[0].id;
    const all = () => { at(a, [R, 0, 0], 0); at(b, [R, .7, 0], 2); at(c, [R + .3, 0, .7], 0); at(d, [R, 4, 0], 2); }, hole = (v, k = 1) => { const u = { x: 1, y: 0, z: 0 }, D = C.dish(C.sizeOf(v) * k, u, 7); return [+(R + D.lift).toFixed(6), 0, 0, +(D.r * 1000).toFixed(2), D.seed, 1]; }; all(); await wait(100);
    // slow: a small hole, and the big one that comes with it is not believed
    a.send(JSON.stringify({ t: 'boom', b: 'moon', p: [R, 0, 0], v: 450, d: 1 })); await wait(60); a.send(JSON.stringify({ t: 'dig', d: hole(1200) })); a.send(JSON.stringify({ t: 'dig', d: hole(450) })); await wait(150);
    assert.deepEqual(of(d, 'dig').map(m => m.d), [hole(450)]); assert.equal(of(d, 'tag').length, 0, 'nobody stood that near'); for (let i = 0; i < 9; i++) { all(); await wait(480); }
    a.send(JSON.stringify({ t: 'boom', b: 'moon', p: [R, 0, 0], v: 1200, d: 1 })); await wait(60); a.send(JSON.stringify({ t: 'dig', d: hole(1200) })); await wait(200);
    const T = of(d, 'tag'); assert.deepEqual(T.map(m => m.id).sort(), [id(b), id(c)].sort(), 'on foot and in a ship'); assert.ok(T.every(m => m.by === id(a) && m.w === 32)); assert.deepEqual(of(d, 'dig')[1]?.d, hole(1200)); assert.ok(hole(1200)[3] > 700);
    for (const w of [a, b, c, d]) w.terminate();
  } finally { s.kill(); }
});
