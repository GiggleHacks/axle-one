// leaning on Shift shows speed even near a planet, where the real numbers stay small; a gentle cruise does not
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = f => p.evaluate(f); await p.click('#go'); await W(800);
await E(() => { AX.I.locked = true; tpl('earth', 10, 100, 400, .35); }); await W(1500);
await p.keyboard.down('w'); await W(3000); let s = await E(() => [AX.S.fast, AX.S.speed]); ok('no streaks without Shift', s[0] < .2, s);
await p.keyboard.down('Shift'); await W(5000); s = await E(() => [AX.S.fast, AX.S.speed]); ok('streaks with Shift held', s[0] > .6, s); await p.snap('shift_warp');
await p.keyboard.up('Shift'); await p.keyboard.up('w'); await W(5000); s = await E(() => [AX.S.fast, AX.S.speed]); ok('and they go when you let go', s[0] < .15, s); await g.end();
