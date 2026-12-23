// spooky.mjs v1.0 - creatures, radar, building, jumping out and shooting from the wheel, with pictures in OUT
import { rig, land, ok } from './rig.mjs'; const g = await rig(1, { query: '&creatures' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
await p.click('#go'); await W(800); ok('on foot', await land(p, ['moon', 20, 30]) === 'WALK'); await E(() => { AX.I.locked = true; AX.S.man.pitch = -.08; AX.S.god = 1; }); await W(2500);
await E(() => { AX.CR.clear(); AX.CR.parade(); }); await W(600);   /* line them up afresh: the visitor leaves after 7 s of staring, and landing can take that long */
const n = await E(() => AX.CR.C.list.map(c => c.kind)); ok('every kind turned up', n.length >= 13, n); await p.snap('s1_parade');
await E(() => { AX.S.man.pitch = .25; }); await W(600); await p.snap('s2_parade_up');
await E(() => { AX.CR.clear(); }); await W(500);
// shooting one
await E(() => { AX.CR.spawn('moolump', 8, 0); AX.S.man.pitch = -.1; AX.M.gun.pick(4); }); await W(1500); await E(() => { AX.I.lmb = true; window.aim = setInterval(() => { const c = AX.CR.C.list.find(c => c.kind === 'moolump'), m = AX.S.man; if (!c) return; const u = m.pos.clone().normalize(), d = c.p.clone().sub(m.pos.clone().addScaledVector(u, .00162)).normalize(), v = d.dot(u); m.h.copy(d).addScaledVector(u, -v).normalize(); m.pitch = Math.asin(v); }, 8); }); await p.waitForFunction(() => !AX.CR.C.list.some(c => c.kind === 'moolump'), null, { timeout: 12000 }).catch(() => { }); await E(() => { AX.I.lmb = false; clearInterval(window.aim); }); ok('an animal can be shot', await E(() => !AX.CR.C.list.some(c => c.kind === 'moolump')), await E(() => AX.CR.C.list.map(c => c.kind + ' ' + c.hp)));
// the dark side: red eyes
await E(() => AX.action('act')); await W(1500); await E(() => AX.action('lift')); await W(800);
ok('dark side', await land(p, ['moon', -5, 180]) === 'WALK'); await E(() => { AX.S.man.pitch = -.05; AX.S.torch = false; }); await W(1500); await E(() => { AX.CR.clear(); for (const [k, d, a] of [['stalker', 7, -.3], ['stalker', 14, .25], ['skitter', 9, .5], ['watcher', 26, 0]]) AX.CR.spawn(k, d, a); }); await W(1200); ok('dark', await E(() => AX.CR.C.dark)); await p.snap('s3_dark'); await W(1500); await p.snap('s4_dark_later');
await E(() => { AX.S.torch = true; }); await W(700); await p.snap('s5_torch');
// build
await E(() => { AX.S.torch = false; AX.CR.clear(); AX.BD.B.pieces.slice().forEach(q => q.m.removeFromParent()); AX.BD.B.pieces.length = 0; }); await p.keyboard.press('b'); await W(900); ok('build mode', await E(() => AX.BD.B.on && AX.BD.B.on));
const put = async (k, turn, pitch) => { await p.keyboard.press(String(k)); await E(([t, q]) => { AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), t); AX.S.man.pitch = q; }, [turn, pitch]); await W(400); await E(() => AX.BD.place()); await W(300); };
await put(1, 0, -.22); await put(3, .6, -.25); await put(4, -1.2, -.2); await put(2, -.5, -.25); await E(() => { AX.S.man.h.applyAxisAngle(AX.S.man.pos.clone().normalize(), 1.1); AX.S.man.pitch = -.12; }); await W(600); ok('pieces placed', await E(() => AX.BD.B.pieces.length) === 4, await E(() => AX.BD.B.pieces.map(q => q.it.k))); await p.snap('s6_build');
await p.keyboard.press('b'); await W(1200); await p.snap('s7_built'); ok('build off, gun back', await E(() => !AX.BD.B.on));
// you cannot walk through a wall
const wall = await E(async () => { const { S, BD, M } = AX, q = BD.B.pieces.find(x => x.it.k === 'wall'), m = S.man, u = q.up; m.pos.copy(q.p).addScaledVector(q.h, -.003); m.pos.setLength(M.groundAt(m.pos)); m.h.copy(q.h); m.v.set(0, 0, 0); AX.I.hold.fwd = true; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'w' })); await zz(2000); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'w' })); return m.pos.clone().sub(q.p).dot(q.h) * 1000; }); ok('a wall stops you', wall < -.3 && wall > -2, wall);
// jump out from high up
await E(() => { AX.S.man.pos.copy(AX.S.pos); }); await E(() => AX.action('act')); await W(1500); ok('back aboard', await E(() => AX.S.mode === 'LANDED' || AX.S.mode === 'FLY'), await E(() => AX.S.mode));
await E(() => { tpl('earth', 36.1, -112.1, 4.5); }); await W(1500); await E(() => AX.action('eva')); await W(1500); const f = await E(() => [AX.S.mode, AX.S.navAlt]); ok('jumped, falling', f[0] === 'WALK' && f[1] > .2, f); await p.snap('s8_fall');
await p.waitForFunction(() => !AX.S.man.air && !AX.S.bail, null, { timeout: 90000 }).catch(() => { }); const la = await E(() => [AX.S.mode, AX.S.man.air, AX.S.navAlt, AX.S.hp]); ok('landed on your feet', la[0] === 'WALK' && !la[1], la); await W(5000); ok('the ship followed', await E(() => AX.S.man.pos.distanceTo(AX.S.pos) * 1000 < 40), await E(() => AX.S.man.pos.distanceTo(AX.S.pos) * 1000)); await p.snap('s9_down');
// drive and shoot
await E(() => { AX.S.man.pos.copy(AX.S.pos); }); await W(300); await E(() => AX.action('act')); await W(1500); ok('aboard on the ground', await E(() => AX.S.mode === 'LANDED'), await E(() => AX.S.mode));
await E(() => { AX.CR.clear(); AX.CR.spawn('fluff', 20, 0); AX.CR.spawn('snort', 24, .2); }); await W(800); await E(() => { AX.I.lmb = true; }); await W(300); await p.snap('s10_drive_shoot'); await W(1500); await E(() => { AX.I.lmb = false; }); ok('guns work from the wheel', await E(() => (AX.M.gun.shots || 0) > 3 && AX.CR.C.list.length < 2), await E(() => [AX.M.gun.shots, AX.CR.C.list.map(c => c.kind + ' ' + c.hp)]));
await g.end();
