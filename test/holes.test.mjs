// holes.test.mjs - whoever comes later gets every hole of a world, on a slow line too: a tunnel with a gap in it is no way out
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { WebSocket } from 'ws'; import { HOLES } from '../src/law.js';
const wait = ms => new Promise(r => setTimeout(r, ms)), PORT = 23700 + process.pid % 200, N = HOLES('moon');
test('all the holes of a full world reach somebody on a slow line', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holes-')), now = Date.now(); fs.writeFileSync(path.join(dir, 'holes.json'), JSON.stringify({ v: 1, holes: { moon: Array.from({ length: N }, (_, i) => [now - 1e6 + i, [1000 + i / 1000, 12.345678, 1234.567891, 1234.5, 1 + i, 1]]) } }));
  const s = spawn(process.execPath, ['server/mp.mjs'], { env: { ...process.env, PORT, ORIGINS: '*', FAST: '1', STORE: dir }, stdio: 'ignore' });
  try {
    await wait(900); const w = new WebSocket(`ws://127.0.0.1:${PORT}`, { origin: 'http://x' }), got = new Set(); let most = 0; w.on('message', d => { const m = JSON.parse(d); if (m.t === 'digs') { most = Math.max(most, d.length); for (const e of m.L) got.add(e[4]); } });
    await new Promise((r, j) => { w.on('open', r); w.on('error', j); }); w.send(JSON.stringify({ t: 'hi', name: 'Slow' })); await wait(200); w.send(JSON.stringify({ t: 'digs', b: 'moon' }));
    // the line stands still again and again
    const t = Date.now(); while (got.size < N && Date.now() - t < 15000) { w._socket.pause(); await wait(60); w._socket.resume(); await wait(5); }
    assert.equal(got.size, N); assert.ok(most < 20000, 'in small pieces'); w.terminate();
  } finally { s.kill(); await wait(100); fs.rmSync(dir, { recursive: true, force: true }); }
});
