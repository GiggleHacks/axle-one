// tidy.mjs v1.0 - no panel on another one, in any window, wherever you are. It looks at what is really drawn, not at tidy.js's own list. node test/play/tidy.mjs
import { rig, land, ok } from './rig.mjs'; const PART = process.env.PART || '1', g = await rig(1, PART === '3' ? { mobile: true, w: 915, h: 412 } : {}), p = g.pg, W = ms => p.waitForTimeout(ms), QUICK = process.env.QUICK;
const SIZES = PART === '3' ? [[915, 412], [412, 860], [360, 640], [820, 1180]] : QUICK ? [[503, 453], [1280, 720]] : [[503, 453], [400, 700], [700, 420], [800, 600], [1024, 640], [1280, 720], [1600, 900], [2200, 1200]]; let before = 0, shots = 0;
await p.evaluate(() => {
  window.over = () => {
    const A = [], W = innerWidth, H = innerHeight, roots = [...document.body.children].flatMap(e => e.id === 'hud' ? [...e.children] : e.id === 'nukeui' || e.id === 'touch' ? [...e.children] : [e]);
    for (const r of roots) { if (/CANVAS|SCRIPT|STYLE/.test(r.tagName)) continue; for (const e of [r, ...r.querySelectorAll('*')]) {
      if (!e.checkVisibility({ visibilityProperty: true })) continue; let o = 1; for (let k = e; k && k !== document.body; k = k.parentElement) o *= +getComputedStyle(k).opacity; if (o < .06) continue;
      const s = getComputedStyle(e), text = [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()), solid = !/, 0\)$|transparent/.test(s.backgroundColor) || parseFloat(s.borderTopWidth) > 0 || /CANVAS|svg/i.test(e.tagName); if (!text && !solid) continue;
      let Q = [e.getBoundingClientRect()]; if (text && !solid) { const R = document.createRange(); R.selectNodeContents(e); Q = [...R.getClientRects()]; }
      for (const q of Q) { if (q.width < 2 || q.height < 2 || q.width * q.height > W * H * .7) continue; A.push({ r: r.id || r.className || r.tagName, q }); if (q.left < -2 || q.top < -2 || q.right > W + 2 || q.bottom > H + 2) A.out = (A.out || new Set()).add(r.id); } } }
    const L = new Set(); for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j]; if (a.r === b.r) continue; const w = Math.min(a.q.right, b.q.right) - Math.max(a.q.left, b.q.left), h = Math.min(a.q.bottom, b.q.bottom) - Math.max(a.q.top, b.q.top); if (w > 1.5 && h > 1.5) L.add([a.r, b.r].sort().join('+')); }
    return { L: [...L], out: [...(A.out || [])], seen: [...new Set(A.map(a => a.r))] };
  };
});
async function everywhere(name) {
  const bad = [], off = [], small = []; for (const [w, h] of SIZES) {
    await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => { AX.TIDY.T.on = false; AX.TIDY.arrange(); }); before += (await p.evaluate(() => over())).L.length;
    await p.evaluate(() => { AX.TIDY.T.on = true; }); await W(260); const o = await p.evaluate(() => { let L = []; return new Promise(r => { let n = 0; const f = () => { const o = over(); L.push(...o.L); if (++n < 4) setTimeout(f, 60); else r({ ...o, L: [...new Set(L)] }); }; f(); }); });
    if (o.L.length) bad.push(`${w}x${h} ${o.L}`); if (o.out.length) off.push(`${w}x${h} ${o.out}`); if (w === 503) small.push(...o.seen); if (w === 503 || w === 1280 || PART === '3' && w < 916 || o.L.length) await p.snap(`tidy_${name}_${w}`);
  } ok(name + ': nothing covers anything', !bad.length, bad.length ? bad : small); if (off.length) console.log('     off the edge', JSON.stringify(off));
}
if (PART === '1') {
await W(1500); ok('the title stands alone', !(await p.evaluate(() => over())).L.length, (await p.evaluate(() => over())).L); await p.click('#go'); await W(1200); await p.evaluate(() => { AX.S.god = 1; tpl('earth', 46, 8, 6, -.1); }); await W(1500); await everywhere('fly');
await p.evaluate(async () => { AX.action('view'); await zz(300); }); await everywhere('fly_other_view');
await p.evaluate(async () => { AX.S.view = 3; tpl('earth', 46, 8, .05); await zz(700); if (AX.S.mode === 'FLY') AX.action('act'); for (let i = 0; i < 200 && AX.S.mode !== 'LANDED'; i++) await zz(50); await zz(900); }); ok('parked in the ship', await p.evaluate(() => AX.S.mode) === 'LANDED', await p.evaluate(() => AX.S.mode)); await everywhere('landed'); await p.evaluate(async () => { tpl('mars', 20, 30, .05); await zz(500); AX.action('act'); });
await p.evaluate(async () => { await out(); for (const t of ['hello there', 'this is a longer line of talk to see what happens']) AX.con.print?.(t); AX.M.hud?.toast?.('x'); }); await everywhere('foot');
await p.evaluate(() => { AX.action('chat'); }); await everywhere('foot_talking'); await p.keyboard.press('Escape');
await p.evaluate(() => { AX.action('build'); }); await everywhere('foot_building'); await p.evaluate(() => { AX.action('build'); });
await p.evaluate(async () => { const { RV, S, M } = AX, r = RV.RV.list.find(r => r.k), m = S.man; if (!r) return; r.wait = 0; m.pos.copy(r.p).addScaledVector(r.h, -.003); m.pos.setLength(M.groundAt(m.pos)); M.still(m); await zz(2200); }); await everywhere('robot');
for (const m of ['map', 'help']) { await p.evaluate(m => AX.action(m), m); await W(400); const r = []; for (const [w, h] of SIZES) { await p.setViewportSize({ width: w, height: h }); await W(200); const o = await p.evaluate(() => over()); if (w === 503 || w === 1280) await p.snap(`tidy_${m}_${w}`); const s = await p.evaluate(() => { const e = document.querySelector('#dshop'); if (!e?.checkVisibility()) return []; const a = e.getBoundingClientRect(); return ['#map .of', '#map .ob button:last-child', '#map header', '#m-fly'].filter(q => { const k = document.querySelector(q); if (!k?.checkVisibility()) return 0; const b = k.getBoundingClientRect(); return a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1; }); }); if (o.seen.some(x => x !== m && x !== 'dshop') || s.length) r.push(`${w}x${h}: ${o.seen} ${s}`); } ok(m + ' open: everything else steps aside', !r.length, r); await p.keyboard.press('Escape'); await W(250); }
}
if (PART === '2') {          // the crowded moments
  await W(1200); await p.click('#go'); await W(900); await land(p, ['mars', 20, 30]); await p.evaluate(() => { AX.S.god = 1; AX.I.locked = true; AX.S.noShip = 1e9; }); await W(2500);
  await p.evaluate(() => document.querySelector('#sound').classList.remove('off')); await everywhere('sound_panel'); await p.evaluate(() => document.querySelector('#sound').classList.add('off'));
  await p.evaluate(() => { AX.TABP.update?.(true); document.querySelector('#tab-players')?.classList.remove('off'); }); await everywhere('player_list'); await p.evaluate(() => document.querySelector('#tab-players')?.classList.add('off'));
  await p.evaluate(async () => { const M = AX.MON, L = M.MON.live.filter(u => u.pack); for (const u of L) M.damageMonster(u, 1e6, 'you', 0); await zz(7000); }); ok('a wave is on', await p.evaluate(() => document.querySelector('#wavebar')?.checkVisibility())); await everywhere('wave');
  await p.evaluate(async () => { const m = AX.S.man; m.pitch = -1.34; gn(5); await zz(600); AX.I.hold.fire = true; await zz(6000); AX.I.hold.fire = false; }); console.log('     under', await p.evaluate(() => +AX.S.under.toFixed(1))); await everywhere('underground');
  await land(p, ['moon', 20, 30]); await W(1500); await p.evaluate(async () => { const { S, M } = AX; const m = S.man, u = m.pos.clone().normalize(); M.mpx.nuke(m.pos.clone().addScaledVector(u, .0016), m.h.clone().addScaledVector(u, 1.5).normalize()); await zz(500); }); console.log('     nuke', await p.evaluate(() => !!AX.S.nuke)); await everywhere('steering_a_nuke');
}
if (PART === '3') {          // a phone
  await W(1200); await p.tap('#go'); await W(900); await p.evaluate(() => { AX.S.god = 1; tpl('earth', 46, 8, 6, -.1); }); await W(1500); await everywhere('phone_fly'); await land(p, ['mars', 20, 30]); await W(2000); await everywhere('phone_foot');
}
ok('the check itself sees the old overlaps', before > 5, before); await g.end();
