// givegun.mjs - the console puts the Black Hole Ripper in your hands
import { rig, ok, land } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); await p.click('#go'); await W(800);
ok('on foot', await land(p, ['moon', 8, 20]) === 'WALK'); await p.keyboard.press('Backquote'); await W(400);
for (const c of ['sv_cheats 1', 'give space gun']) { await p.keyboard.type(c); await p.keyboard.press('Enter'); await W(400); }
await p.keyboard.press('Backquote'); await W(800);
const r = await E(() => ({ inv: AX.AR.AR.inv.map(w => [w.idx, w.ammo]), log: document.querySelector('#c-log').textContent.slice(-200) }));
ok('the space gun is in your pack', r.inv.some(w => w[0] === 13 && w[1] === 3), r); await g.end();
