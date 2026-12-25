// ripped.test.mjs - the Black Hole Ripper: what it can take apart, how it aims, and that the server keeps a world gone for everybody and brings it back
import test from 'node:test'; import assert from 'node:assert/strict'; import * as X from '../src/ripped.js'; import { spawn } from 'node:child_process'; import WebSocket from 'ws'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
test('up to the size of Earth, and nothing bigger', () => { for (const k of ['earth', 'moon', 'mars', 'venus', 'pluto', 'phobos', 'io', 'titan', 'proximab', 't1e']) assert.ok(X.canRip(k), k); for (const k of ['sun', 'jupiter', 'saturn', 'uranus', 'neptune', 'nowhere', '']) assert.ok(!X.canRip(k), k); });
test('it aims at what you point at, and at your own world only when you mean it', () => {
  const moon = { key: 'moon', R: 1737, d: 384000, ang: .03 }, jup = { key: 'jupiter', R: 71492, d: 6e8, ang: .01 }, earth = { key: 'earth', R: 6371, d: 6372, ang: 1.6, home: true };
  assert.equal(X.lock([earth, moon], -.5).key, 'moon'); assert.equal(X.lock([earth, moon], .1).why, 'ground'); assert.equal(X.lock([earth, moon], .9).key, 'earth'); assert.equal(X.lock([earth, { ...moon, ang: .4 }], -.5).why, 'none'); assert.equal(X.lock([earth, jup], -.5).why, 'big');
});
test('its way starts at you and ends in the middle of the world', () => { for (const h of [0, 1]) { assert.deepEqual(X.path(0, h).map(v => +v.toFixed(9)), [1, 0]); assert.ok(X.path(1, h).every(v => Math.abs(v) < 1e-6)); } assert.ok(X.path(.5, 1)[1] > .4, 'shot at your own feet it goes up first'); for (const d of [10, 1e5, 1e9, 1e12]) assert.ok(X.flight(d) >= 9 && X.flight(d) <= 15); });
test('it leaves the barrel slowly, and the blast goes on growing for a minute', () => { const l = 4e5, T = X.flight(l), km = t => l * (1 - X.path(t / T, 0, l)[0]); assert.ok(km(1) < .12 && km(1) > .01, km(1)); assert.ok(km(T / 2) < 1000); assert.ok(X.CHARGE >= 8); for (let t = 0; t < X.SHOW; t++) assert.ok(X.swell(t + 1) > X.swell(t)); assert.ok(X.swell(60) > 4.5); });
test.after(() => fs.rmSync(DIR, { recursive: true, force: true }));
const wait = ms => new Promise(r => setTimeout(r, ms)), DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'rip-'));
const server = async (port, rip) => { const p = spawn(process.execPath, ['server/mp.mjs'], { env: { ...process.env, PORT: port, FAST: '1', RIP: rip, ORIGINS: '*', STORE: DIR } }); await new Promise((r, j) => { p.stdout.on('data', d => /multiplayer on/.test(d) && r()); p.stderr.on('data', d => j(new Error(String(d)))); }); return p; };
const join = (port, name) => new Promise(r => { const w = new WebSocket(`ws://127.0.0.1:${port}`, { origin: 'http://x' }); w.log = []; w.on('message', d => w.log.push(JSON.parse(d))); w.on('open', () => { w.send(JSON.stringify({ t: 'hi', name })); setTimeout(() => r(w), 120); }); });
const stand = (w, b, p, gun = 14) => w.send(JSON.stringify({ t: 's', s: [1, b, 1, 2, ...p, 0, 0, 0, 1, 0, 0, 0, 0, ...p, 0, 0, 0, 1, 0, 1, 0, gun, 0, 0] })), of = (w, t) => w.log.filter(m => m.t === t);
test('one shot, and the world is gone for everybody, over a restart too, until its time is up', async () => {
  let s = await server(8996, 6); try {
    const a = await join(8996, 'Ann'), b = await join(8996, 'Bob'), c = await join(8996, 'Cat'); stand(a, 'moon', [1737.5, 0, 0]); stand(b, 'mars', [0, 3390, 0]); stand(c, 'mars', [0, 9000, 0]); await wait(80); assert.deepEqual(of(b, 'gones')[0].L, []);
    a.send(JSON.stringify({ t: 'rip', b: 'jupiter', p: [1e6, 0, 0], T: 4.5 })); await wait(80); assert.equal(of(b, 'rip').length, 0, 'too big');
    a.send(JSON.stringify({ t: 'rip', b: 'mars', p: [2e8, 0, 0], T: 4.5 })); await wait(100); for (const w of [a, b, c]) assert.equal(of(w, 'rip')[0]?.b, 'mars', 'everybody sees it coming'); assert.equal(of(b, 'gone').length, 0);
    for (let i = 0; i < 16; i++) { stand(b, 'mars', [0, 3390, 0]); stand(c, 'mars', [0, 9000, 0]); await wait(480); } assert.equal(of(c, 'gone')[0]?.b, 'mars'); const T = of(c, 'tag'); assert.equal(T.length, 1, 'who stood on it dies, who flew high above it does not'); assert.equal(T[0].w, 31); assert.equal(T[0].id, of(b, 'you')[0].id);
    const d = await join(8996, 'Dan'); assert.equal(of(d, 'gones')[0].L[0]?.b, 'mars', 'whoever comes later finds it gone'); await wait(1100); s.kill(); await wait(300); s = await server(8996, 6); const e = await join(8996, 'Eve'); const g = of(e, 'gones')[0].L; assert.ok(g.length === 1 && g[0].by === 'Ann' && g[0].left < 6000, JSON.stringify(g)); await wait(5200); assert.equal(of(e, 'back')[0]?.b, 'mars', 'and there it is again'); for (const w of [a, b, c, d, e]) w.terminate();
  } finally { s.kill(); }
});
test('whoever fires at the ground under their own feet is thrown clear, everybody else on it dies', async () => {
  const s = await server(8995, 30); try { const a = await join(8995, 'Ann'), b = await join(8995, 'Bob'); stand(a, 'moon', [1737.5, 0, 0]); stand(b, 'moon', [0, 1737.5, 0]); await wait(100); a.send(JSON.stringify({ t: 'rip', b: 'moon', p: [1738, 0, 0], T: 4.5, h: 1 }));
    for (let i = 0; i < 17; i++) { stand(a, 'moon', [1737.5, 0, 0]); stand(b, 'moon', [0, 1737.5, 0]); await wait(480); } assert.equal(of(b, 'gone')[0]?.b, 'moon'); assert.deepEqual(of(b, 'tag').map(t => t.id), [of(b, 'you')[0].id]); for (const w of [a, b]) w.terminate();
  } finally { s.kill(); }
});
