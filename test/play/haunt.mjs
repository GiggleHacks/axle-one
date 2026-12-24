// haunt.mjs v1.1 - an ordinary landing in the dark, stood still: a quiet while, then one of them. Then the phone layout.
import { rig, land, ok } from './rig.mjs';
let g = await rig(1), p = g.pg; const E = (f, a) => p.evaluate(f, a), W = ms => p.waitForTimeout(ms);
await p.click('#go'); await W(800); ok('on foot, dark side', await land(p, ['moon', -5, 180]) === 'WALK');
const near = () => E(() => AX.CR.C.list.map(c => [c.kind, Math.round(c.foot.distanceTo(AX.S.man.pos) * 1000)]));
const age = await E(() => AX.S.time - AX.CR.C.stepped), first = await near(); console.log('on foot for', age.toFixed(1), 's'); ok('nothing hostile in the first 12 seconds, or on top of you', age > 14 || !first.some(([k, d]) => k === 'stalker' || k === 'skitter'), [age, first]);
let came = false, low = 100;
let early = false; for (const s of [15, 30, 45, 60, 75, 90, 105, 120, 135, 150]) { if (came) break; await W(15000); const L = await near(), hp = await E(() => AX.S.hp); came ||= L.some(([k]) => k === 'stalker' || k === 'skitter'); low = Math.min(low, hp); if (came && s <= 45) early = true; console.log(s + ' s', JSON.stringify(L), 'health', hp); await p.snap('haunt_' + s); }
ok('the first minute is quiet', !early); ok('then something comes looking', came); ok('standing still does not kill you', low > 30, low); ok('no page errors', !g.log.some(l => /PAGEERROR/.test(l)));
await g.end();
