// open sea is not ground: setting the ship down on it, any way at all, takes you under. Dry land still holds you
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, errs = [], W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a); p.on('pageerror', e => errs.push(e.message)); await p.click('#go'); await W(800);
const at = async (la, lo, alt) => { await E(() => { if (AX.S.sea || AX.OC.O.phase) AX.OC.shut?.(); }); await E(([la, lo, alt]) => { AX.S.god = 1; AX.I.locked = true; AX.S.loose = AX.S.imp = 0; tpl('earth', la, lo, alt, -.1); }, [la, lo, alt]); await W(1800); };
const settle = () => E(async () => { const t = performance.now(); while (performance.now() - t < 12000) { await new Promise(requestAnimationFrame); if (AX.S.sea && AX.OC.O.phase === 'swim') return 'under'; if (performance.now() - t > 4000 && AX.S.mode === 'LANDED' && !AX.S.sea) return 'on top'; } return AX.S.sea ? 'sinking' : AX.S.mode; });
await at(5, -140, .05); await p.keyboard.press('f'); let r = await settle(); ok('landing on the ocean takes you under', r === 'under', r); await p.snap('set_f');
await E(() => AX.OC.rise()); await W(6000); ok('and back up again', await E(() => !AX.S.sea && AX.S.mode === 'FLY'), await E(() => [AX.S.sea, AX.S.mode]));
await at(-10, -130, .004); await E(() => { AX.S.loose = 1; AX.S.imp = -.003; }); r = await settle(); ok('so does drifting down onto it', r === 'under', r);
await E(() => AX.OC.rise()); await W(6000); await at(15, 101, 2); await W(4000); await E(() => AX.S.pos.setLength(AX.M.groundAt(AX.S.pos) + .05)); await W(400); await p.keyboard.press('f'); r = await settle(); ok('dry land still holds the ship', r === 'on top', r);
await at(5, -140, .004); await E(() => { AX.S.vt.set(0, 0, 0); AX.S.h = 0; AX.S.mode = 'LANDED'; }); r = await settle(); ok('driving in goes under too', r === 'under', r);
ok('no errors', !errs.length, errs.slice(0, 3)); await g.end();
