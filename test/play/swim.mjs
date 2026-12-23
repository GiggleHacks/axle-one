// floating on the sea: the key list says how to dive, F calls the ship, C dives and does not call it
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, errs = [], W = ms => p.waitForTimeout(ms), E = f => p.evaluate(f); p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text().slice(0, 200))); await p.click('#go'); await W(800);
await E(() => { AX.S.god = 1; AX.I.locked = true; tpl('earth', 5, -110, .05, -.2); }); await W(2000);
await E(() => { const S = AX.S, m = S.man, u = S.pos.clone().normalize(), n = new u.constructor(0, 1, 0).addScaledVector(u, -u.y).normalize(); S.mode = 'WALK'; S.view = 1; m.pos.copy(S.pos).addScaledVector(n, .15).setLength(6371); m.h.copy(n); const t = performance.now(), id = setInterval(() => { m.pos.setLength(AX.M.groundAt(m.pos)); m.vz = 0; if (performance.now() - t > 1200) clearInterval(id); }, 5); /* stay on the water while the real sea level loads: a long fall dives by itself */ }); await W(1700);
const t = await E(() => document.querySelector('#keys').innerText); ok('the key list says how to dive', /dive/i.test(t), t); await p.snap('swim_top');
await p.keyboard.press('f'); await W(150); ok('F calls the ship', await E(() => !!AX.S.rec)); await W(6000);
await E(() => { const S = AX.S, m = S.man, u = m.pos.clone().normalize(); m.pos.addScaledVector(m.h, .3).setLength(6371); S.rec = null; }); await W(500);
await p.keyboard.down('c'); await W(1500); await p.keyboard.up('c'); const r = await E(() => [!!AX.S.sea, !!AX.S.rec, AX.OC.O.phase]); ok('C dives and leaves the ship alone', r[0] && !r[1], r); await p.snap('swim_under');
ok('no errors', !errs.length, errs.slice(0, 3)); await g.end();
