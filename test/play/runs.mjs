// runs.mjs v1.0 - a run of the horde starts, pauses, ends and is remembered
import { spawn } from 'child_process'; import { rig, land as down, ok } from './rig.mjs'; const land = p => down(p, ['mercury', 20, 30]);          // a world where runs happen: the Moon is silent (hive.js)
 const g = await rig(1), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a);
const stored = () => E(() => localStorage.getItem('axle.horde')), sum = () => E(() => { const e = document.querySelector('#hsum'); return e?.getClientRects().length ? e.innerText.replace(/\s+/g, ' ') : ''; }), popped = () => E(() => document.querySelector('#hpop').textContent), bar = () => E(() => document.querySelector('#horde').innerText.replace(/\s+/g, ' ')), toasts = () => E(() => document.querySelector('#toasts').textContent);
const run = () => E(() => { const R = AX.RN.RUN; return { on: R.on, wave: R.wave, kills: R.kills, combo: R.combo, best: R.best, cheat: R.cheat, hp: AX.RN.shown(), heads: AX.HO.H.heads.length, sentries: AX.SG.L.length }; });
const wave = (w, ms = 5000) => p.waitForFunction(w => AX.RN.RUN.on && AX.RN.RUN.wave >= w, w, { timeout: ms }).then(() => true, () => false), start = async w => { await E(w => AX.HO.start(w), w); const r = await wave(w); await W(200); return r; };
const coming = n => p.waitForFunction(n => AX.HO.H.heads.filter(h => h.angry).length >= n, n, { timeout: 12000 }).then(() => true, () => false);
const clearWave = to => E(async to => { for (let i = 0; i < 220 && AX.RN.RUN.wave < to; i++) { for (const h of [...AX.HO.H.heads]) if (h.angry) AX.HO.damage(h, 99, 'you'); await zz(100); } await zz(150); return AX.RN.RUN.wave; }, to);
const die = async () => { await E(() => AX.RN.bite(200)); await W(250); return sum(); };
const boot = async () => { await p.waitForFunction(() => window.AX && !document.querySelector('#go')?.disabled, null, { timeout: 40000 }); await p.addScriptTag({ path: 'test/play/help.js' }); await p.click('#go'); await W(700); return land(p); };
try {
  await p.click('#go'); await W(700); ok('on foot on the Moon', await down(p) === 'WALK');
  let m = await E(async () => { const { HO, RN } = AX; await zz(2500); const none = HO.H.heads.length; HO.H.visit = -1; await zz(5500); const one = HO.H.heads.length; HO.damage(HO.H.heads[0], 99, 'you'); await zz(3500); return { none, one, on: RN.RUN.on, left: HO.H.heads.length, popped: RN.RUN.kills, bar: document.querySelector('#horde').getClientRects().length }; });
  ok('on the Moon nobody loiters, one head drops by, and bursting it starts nothing', m.none === 0 && m.one === 1 && !m.on && m.left === 0 && !m.bar, m);
  ok('on foot on Mercury', await land(p) === 'WALK'); await W(500); await E(() => { for (let i = 0; i < 5; i++) AX.HO.visit(); }); await E(() => localStorage.removeItem('axle.horde'));
  // Enter with no summary is what it always was
  await p.keyboard.press('Enter'); await W(400); ok('Enter with no summary sets the next course', !await E(() => AX.RN.RUN.on) && await E(() => !!AX.S.target));
  // with no run going, only a burst on foot starts one
  let q = await E(() => { const { S, HO, RN, SG } = AX, H = HO.H.heads, n = H.length; SG.build(); S.mode = 'LANDED'; HO.damage(H[0], 99, 'you'); HO.damage(H[0], 99, 'sentry'); HO.damage(H[0], 99, 'you'); return { n, left: H.length, on: RN.RUN.on, popped: RN.RUN.kills, sentries: SG.L.length }; });
  ok('from the ship, heads burst one after another and no run starts', !q.on && q.left === q.n - 3 && q.popped - m.popped === 3 && q.sentries === 1, q);
  await E(() => tpl('mercury', 20, 30, 3)); await W(600); q = await E(() => ({ sentries: AX.SG.L.length, t: document.querySelector('#toasts').textContent })); ok('and flying off ends nothing and takes no sentry', q.sentries === 1 && !/Run over/.test(q.t), q);
  await E(() => AX.SG.clear(AX.S.F.b)); await land(p); await W(600); q = await E(() => { AX.HO.visit(); const before = AX.RN.RUN.on; AX.HO.damage(AX.HO.H.heads[0], 99, 'you'); return { before, on: AX.RN.RUN.on, kills: AX.RN.RUN.kills }; }); ok('on foot the first burst starts a run', !q.before && q.on && q.kills === 1, q);
  // a wave, then the next
  await E(() => AX.HO.start(1)); ok('bursting the wave brings wave 2', await clearWave(2) === 2, await run()); ok('no NEW RECORD on the first run', !/RECORD/.test(await popped()), await popped());
  // killed by heads
  let r = await E(async () => { const m = AX.S.man, at = m.pos.clone(); AX.RN.bite(200); await zz(600); return { up: AX.RN.showing(), on: AX.RN.RUN.on, heads: AX.HO.H.heads.length, moved: at.distanceTo(m.pos) * 1000, hp: AX.RN.shown() }; }), s = await sum();
  ok('killed by heads: the summary', r.up && /THE HEADS GOT YOU/.test(s) && /WAVE 2 your first record/.test(s) && /popped [1-9]\d* best combo x\d+/.test(s) && /\[ENTER\] AGAIN/i.test(s), s);
  ok('the run is over, the heads are gone, you are up where you fell with 100', !r.on && r.heads === 0 && r.moved < 1 && r.hp === 100, r);
  const bh = await E(() => document.querySelector('#hsum button').getBoundingClientRect().height); ok('the button is at least 44 px', bh >= 44, bh);
  // Enter only when nothing is open
  r = await E(async () => { const o = {}; AX.action('map'); await zz(200); AX.action('Enter'); o.map = AX.RN.RUN.on; AX.action('KeyM'); AX.con.open(); AX.action('Enter'); o.con = AX.RN.RUN.on; AX.con.close(); AX.chat.open(); AX.action('Enter'); o.chat = AX.RN.RUN.on; AX.chat.close(); AX.action('help'); AX.action('Enter'); o.help = AX.RN.RUN.on; AX.action('help'); await zz(200); o.up = AX.RN.showing(); return o; });
  ok('Enter with the map, console, chat or help open does not start a run', !r.map && !r.con && !r.chat && !r.help && r.up, r);
  await p.keyboard.press('Enter'); ok('Enter starts again: wave 1, nothing popped', await wave(1, 4000) && (await run()).kills === 0, await run()); ok('and the summary is gone', !await sum());
  // my own rocket
  await p.keyboard.press('3'); await W(1500);
  r = await E(async () => { const { S } = AX, hp = []; let shots = 0; while (AX.RN.RUN.on && shots < 4) { shots++; AX.A.harm(2, 26); await zz(300); hp.push(AX.RN.shown()); } await zz(1500); return { shots, hp, ship: S.man.pos.distanceTo(S.pos) * 1000 }; }); s = await sum();
  ok('own rockets end it: YOUR RUN IS OVER', r.shots >= 2 && /YOUR RUN IS OVER/.test(s) && /WAVE 1 your best is 2/.test(s), { s, ...r }); ok('and I am back at the ship, as before', r.ship < 14, r);
  let rec = JSON.parse(await stored()); ok('saved under other, with the world', rec.other?.wave === 2 && rec.other.world === 'Mercury' && !rec.uranus, rec);
  await p.waitForFunction(() => !AX.S.dead, null, { timeout: 30000 }); await W(800); await land(p); await start(1); await die();          // a real death puts you down somewhere else
  await p.click('#hsum button'); ok('the button starts again', await wave(1, 4000), await run());
  // the summary goes away
  await die(); await E(() => { const m = AX.S.man; m.pos.addScaledVector(m.h, .011); m.pos.setLength(AX.M.groundAt(m.pos)); }); await W(400); ok('walking 10 m puts it away', !await sum() && !await E(() => AX.RN.showing()));
  await E(() => { AX.HO.H.visit = -1; }); await W(9000); r = await run(); ok('then, some time, a calm head drops by again', r.heads === 1 && !r.on, r);
  await start(1); await die(); await E(() => { AX.S.mode = 'LANDED'; }); await W(300); ok('getting into the ship puts it away', !await sum()); await E(() => { AX.S.mode = 'WALK'; });
  await start(1); await die(); await W(13000); const at13 = await sum(); await W(3000); ok('and so do 15 seconds', !!at13 && !await sum(), at13);
  // remembered
  await p.reload(); ok('reload', await boot() === 'WALK'); await start(1); ok('the bar shows the best after a reload', /WAVE 1 · best 2/.test(await bar()), await bar());
  await start(3); ok('passing the best says NEW RECORD', /NEW RECORD/.test(await popped()) && /best 3/.test(await bar()), [await popped(), await bar()]);
  ok('only once a run', await clearWave(4) === 4 && !/RECORD/.test(await popped()), await popped()); s = await die(); ok('the summary says what the best was', /WAVE 4 NEW RECORD, best was 2/.test(s), s);
  // cheats
  let before = await stored(); await start(9); const during = await stored(); await E(async () => { AX.S.god = 1; await zz(200); AX.S.god = 0; }); s = await die(); ok('god once in a run: not counted', /WAVE 9 not counted/.test(s), s); ok('and nothing is saved', during !== before && await stored() === before, [before, during, await stored()]);
  await start(1); await E(() => AX.RN.bite(30)); await p.say('give health'); r = await run(); ok('give counts as cheating, and it does heal', r.cheat && r.hp === 100, r);
  await start(1); await p.say('sv_gravity 400'); await W(100); ok('so does a changed sv_ setting', (await run()).cheat); await p.say('sv_gravity 800'); await E(() => AX.RN.bite(200));
  // in the ship the run waits
  await start(1); await E(() => AX.RN.bite(200)); await W(300); await E(() => AX.SG.build()); await W(2600); await E(() => AX.SG.build()); await W(2600); ok('two sentries up', (await run()).sentries === 2, await run()); await start(6); await coming(5);
  r = await E(async () => { const { S, M, HO, RN } = AX, m = S.man; HO.H.heads.forEach((h, i) => { h.p.copy(m.pos).addScaledVector(m.h, (14 + i * 2) / 1000); h.p.setLength(M.groundAt(h.p) + h.alt / 1000); }); RN.bite(10); S.hpT = S.time - 5; S.mode = 'LANDED';          // close enough for the sentries, so only the pause can save them
    const snap = () => HO.H.heads.map(h => [h.hp, ...h.p.toArray()].join()).join(';'), a = snap(), n = HO.H.heads.length, q = HO.H.queue.length; await zz(3000); const same = snap() === a && HO.H.queue.length === q; HO.damage(HO.H.heads[0], 99, 'you'); const o = { same, n, q, after: HO.H.heads.length, hp: RN.shown() }; S.mode = 'WALK'; await zz(1500); o.moved = snap() !== a; o.hp2 = RN.shown(); return o; });
  ok('in the ship nothing moves, spawns, dies or heals', r.same && r.n >= 5 && r.after === r.n && r.hp === 90, r); ok('back on foot it goes on', r.moved && r.hp2 === 100, r);
  await die(); r = await E(() => ({ sentries: AX.SG.L.filter(s => s.body.key === 'mercury').length, wait: AX.SG.wait() })); ok('the run takes the sentries with it', r.sentries === 0 && r.wait === 0, r);
  // who gets the credit
  await start(6); await coming(8); r = await E(() => { const H = AX.HO.H, R = AX.RN.RUN; for (const h of H.heads.slice(0, 5)) AX.HO.damage(h, 99, 'sentry'); const a = [R.kills, R.combo]; for (const h of H.heads.slice(0, 3)) AX.HO.damage(h, 99, 'you'); return { a, b: [R.kills, R.combo, R.best] }; });
  ok('sentry bursts are popped but build no combo', r.a.join() === '5,0' && r.b.join() === '8,3,3', r);
  for (const [by, want] of [['you', '2,2'], ['boon', '2,2'], ['sentry', '2,0']]) { await start(1); await coming(3); r = await E(async by => { const { S, M, HO, RN } = AX, m = S.man, [a, b] = HO.H.heads; for (const [h, d] of [[a, 30], [b, 31.6]]) { h.p.copy(m.pos).addScaledVector(m.h, d / 1000); h.alt = h.want = 2; h.p.setLength(M.groundAt(h.p) + .002); } b.hp = 1; HO.damage(a, 99, by); await zz(400); return [RN.RUN.kills, RN.RUN.combo].join(); }, by); ok('a chain belongs to whoever started it: ' + by, r === want, r); }
  // other deaths, and the two kinds of damage
  await start(1); r = await E(() => { AX.RN.bite(60); const a = AX.RN.shown(); AX.A.harm(20, 45); return { a, on: AX.RN.RUN.on }; }); s = await sum(); ok('hurting myself counts the bites, and it is no heads death', r.a === 40 && !r.on && /YOUR RUN IS OVER/.test(s), { s, ...r });
  if (await E(() => AX.S.dead > 0)) { await p.waitForFunction(() => !AX.S.dead, null, { timeout: 30000 }); await W(800); await land(p); } await start(1); r = await E(() => { AX.RN.bite(60); AX.A.struck(50); return { on: AX.RN.RUN.on, hp: AX.RN.shown(), dead: AX.S.dead, god: AX.S.god, mode: AX.S.mode, bit: AX.S.bit }; }); s = await sum(); ok('online: the server number less the bites at 0 is a heads death', !r.on && r.hp === 100 && /THE HEADS GOT YOU/.test(s), { s, ...r });
  await start(1); r = await E(() => { const none = AX.RN.val('suit'); Object.assign(AX.RN.RUN.lv, { split: 2, suit: 1 }); AX.RN.bite(20); return { none, suit: AX.RN.val('suit'), hp: AX.RN.shown() }; }); s = await die();
  ok('upgrades: the suit softens bites and the summary lists them', r.none === null && r.suit === .65 && Math.abs(r.hp - 87) < .01 && /Split rockets 2 · Thick suit 1/.test(s) && await E(() => AX.RN.val('suit')) === null, { s, ...r });
  // leaving
  await start(1); await E(() => tpl('mercury', 20, 30, 3)); await W(600); const best = JSON.parse(await stored()).other.wave, t = await toasts(); ok('flying off ends it with a toast, no summary', !(await run()).on && !await sum() && t.includes('Run over at wave 1') && t.includes(`Your best is ${best}.`), t);
  // online the server never hears of bites or of the pause, so its number must not hand health back. A real server, which heals on the first hit after 6 quiet seconds
  const url = p.url(), srv = spawn(process.execPath, ['server/mp.mjs'], { env: { ...process.env, PORT: '8981', ORIGINS: '*', FAST: '1' }, stdio: 'ignore' });
  try {
    await W(700); await p.goto(url.replace('mp=off', 'mp=ws://127.0.0.1:8981')); ok('online on Mercury', await boot() === 'WALK' && await E(() => AX.mp.on)); await E(() => { AX.S.gun = false; });      // gun away, so no drones come
    const hurt = async (w, n) => { await E(([w, n]) => AX.A.harm(w, n), [w, n]); await W(500); return E(() => AX.RN.shown()); }, quiet = () => E(async () => { for (let i = 0; i < 13; i++) { AX.RN.bite(0); await zz(500); } });      // bite(0): the client is kept from healing, as by bites
    let a = await hurt(2, 60); ok('with no bites the server number is taken as it is', a === 40, a); a = await E(() => { for (let i = 0; i < 3; i++) AX.RN.bite(8); return AX.RN.shown(); }); ok('three bites', a === 16, a);
    await quiet(); a = await hurt(2, 10); ok('a hit after the server healed takes off its damage, never adds', a === 6, a); a = await hurt(20, 5); ok('and so does the next one', a === 1, a);
    await start(1); await quiet(); await E(() => { AX.S.hpT = 0; }); await W(300); a = await hurt(2, 60); ok('healed again, a hit is the server number', a === 40, a);
    const wait = () => E(async () => { AX.S.mode = 'LANDED'; await zz(6500); AX.S.mode = 'WALK'; await zz(1400); });      // alone, the server hears where you are once a second
    await wait(); a = await hurt(2, 10); ok('after sitting in the ship in a run, a hit does not raise health', a === 30, a); await wait(); a = await hurt(2, 20); ok('and takes off the whole of a bigger one', a === 10, a);
  } finally { srv.kill(); }
  await p.goto(url); await boot();
  // no records, never an error
  await E(() => localStorage.setItem('axle.horde', '{')); await p.reload(); ok('loads with a broken save', await boot() === 'WALK'); await start(1); s = await die(); ok('a broken save counts as none', /your first record/.test(s), s);
  await p.addInitScript(() => { Storage.prototype.getItem = Storage.prototype.setItem = () => { throw new Error('no storage'); }; }); await p.reload(); ok('loads with no storage', await boot() === 'WALK'); ok('a run starts', await start(1)); s = await die(); ok('and ends', /THE HEADS GOT YOU/.test(s), s);
} catch (e) { ok('the test ran to the end', false, String(e).slice(0, 600)); }
ok('no page errors', !g.log.some(l => /PAGEERROR/.test(l)));
await g.end();
