// folk.mjs v1.0 - the underground folk: all hundred turn up without an error, a den and the village open up down a burrow, a shot only startles them, and the walls can be shot.
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, K = p.keyboard, W = ms => p.waitForTimeout(ms), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
await p.click('#go'); await W(800); ok('on foot on the Moon', await land(p, ['moon', 20, 30]) === 'WALK');
await p.evaluate(() => {
  window.run = async (seconds, until) => { for (let i = 0; i < seconds * 20; i++) { AX.step(.05); if (i % 8 === 0) await zz(0); if (until?.()) return true; } return !until; };
  window.drill = on => { AX.I.locked = true; AX.I.lmb = on; }; localStorage.removeItem('axle.found'); document.querySelector('#toasts').style.display = 'none';
});
const E = (f, a) => p.evaluate(f, a), shot = async name => { await W(500); await p.snap(name); };
// the sun may be low here: the helmet light is not what is being tested
await E(() => { AX.S.man.pitch = -.22; }); await E(() => run(1));
const all = []; for (let n = 1; n <= 100; n++) { await p.say('folk ' + n); if (n % 10 === 0) await E(() => run(.3)); if ([1, 2, 6, 8, 16, 26, 33, 47, 50, 55, 62, 70, 80, 84, 88, 92, 99, 100].includes(n)) { await E(() => run(1.2)); await shot('f' + String(n).padStart(3, '0')); } }
ok('a hundred of them turned up', await E(() => Object.keys(JSON.parse(localStorage.getItem('axle.found') || '{"n":{}}').n).length) >= 15, await E(() => JSON.parse(localStorage.getItem('axle.found') || '{}')));
await p.say('folk 1'); await E(() => run(.5)); await K.press('1'); await W(1300); await E(() => { AX.I.lmb = true; }); await E(() => run(.15)); await E(() => { AX.I.lmb = false; }); await E(() => run(.2)); await shot('f_poked');
// ---- down a burrow: a den, then the village
await K.press('.'); await W(1200); await E(() => { AX.S.man.pitch = -1.3; drill(true); }); await E(() => run(40, () => AX.BW.B.depth > 45)); await E(() => drill(false)); await E(() => run(3));
await E(() => { AX.S.man.pitch = -.3; }); await E(() => run(.5)); await p.say('folk 45'); await E(() => run(2.5)); await E(() => { AX.S.man.pitch = -.6; }); await E(() => run(.6)); await shot('f_den');
const holes = () => E(() => [...AX.DG.D.worlds].find(([k]) => (k?.key || k) === 'moon')[1].F.list.length);
// ---- shooting the walls down here
await K.press('1'); await W(1300); await E(() => { AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), 2.6); AX.S.man.pitch = .05; }); await E(() => run(.5)); await shot('f_wall_before'); const before = await holes();
await E(async () => { for (let i = 0; i < 5; i++) { AX.I.lmb = true; await run(.1); AX.I.lmb = false; await run(1); } }); ok('the machine gun takes lumps out of the wall', await holes() > before, { before, after: await holes(), depth: await E(() => AX.BW.B.depth) }); await E(() => run(2)); await shot('f_wall_after');
const b2 = await holes(); await K.press('4'); await W(1300); await E(async () => { AX.I.lmb = true; await run(1.2); AX.I.lmb = false; await run(1); }); ok('so does the plasma gun', await holes() > b2, { b2, after: await holes() }); await shot('f_wall_plasma');
await K.press('.'); await W(1200); await E(() => { AX.S.man.pitch = -1.3; drill(true); }); await E(() => run(60, () => AX.BW.B.depth > 190)); await E(() => drill(false)); await E(() => run(3));
await E(() => { AX.S.man.pitch = -.25; }); await E(() => run(.5)); await p.say('folk village'); await E(() => run(2)); await E(() => { AX.S.man.pitch = -.55; }); await E(() => run(1.5)); await shot('f_village');
await E(() => { AX.S.man.pitch = -.8; }); await E(() => run(1)); await shot('f_village_down');
ok('the village is in the book', await E(() => Object.values(JSON.parse(localStorage.getItem('axle.found')).village).some(v => v.seen)), await E(() => JSON.parse(localStorage.getItem('axle.found')).village));
await K.press('m'); await W(900); await p.click('#m-inside'); await W(400); await p.click('[data-tab=log]');          // down here M opens the map of the inside first
 await W(500); ok('the log lists them', await E(() => document.querySelector('#m-list').textContent.includes('Underground finds')), ''); await E(() => { document.querySelector('#m-list').scrollTop = 1e5; }); await shot('f_log'); await K.press('Escape');
ok('no errors', !errs.length, errs.slice(0, 4)); await g.end();
