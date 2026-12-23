// join.mjs v1.0 - pressing the start button leaves you in space where you are; you only join the fight when you ask. node test/play/join.mjs
import { spawn } from 'child_process'; import { rig, ok } from './rig.mjs';
const PORT = 8972, srv = spawn(process.execPath, ['server/mp.mjs'], { env: { ...process.env, PORT: String(PORT), ORIGINS: '*', FAST: '1' }, stdio: 'ignore' }); process.on('exit', () => srv.kill()); await new Promise(r => setTimeout(r, 700));
const g = await rig(1, { mp: `ws://127.0.0.1:${PORT}` }), p = g.pg, W = ms => p.waitForTimeout(ms), E = f => p.evaluate(f);
const where = () => E(() => ({ body: AX.S.F.b.key, mode: AX.S.mode, alt: Math.round(AX.S.navAlt), online: AX.mp.on }));
await p.click('#go'); await W(600); const a = await where(); await W(12000); const b = await where();
ok('connected to the server', b.online, b);
ok('still flying over Earth 12 s after joining', b.body === 'earth' && b.mode === 'FLY' && Math.abs(b.alt - a.alt) < 50, [a, b]);
await p.snap('join');
await E(() => AX.action('fight')); await W(2500); const c0 = await where(); ok('one press only asks', c0.body === 'earth' && c0.alt > 500, c0); await E(() => AX.action('fight')); await W(2500); const c = await where();
ok('the FIGHT button still takes you there when you ask', c.body !== 'earth' || c.alt < 50, c);
await g.end();
