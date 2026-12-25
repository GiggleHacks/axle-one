// Every heart, photographed at the middle and from high up, against the tunnel's limits: middle brightness at most .32, bright 26 %, burnt out 3 %, and no darker than a tunnel (.03).
// Prints the exposure each one needs, for EXPO in src/cores/index.js. node test/play/coreexp.mjs [world,world,...]
import { rig, land, ok } from './rig.mjs'; const keys = (process.argv[2] || 'moon,mars,mercury,venus,earth,phobos,deimos,ceres,vesta,jupiter,io,europa,ganymede,callisto,saturn,mimas,enceladus,tethys,dione,rhea,titan,iapetus,uranus,miranda,ariel,umbriel,titania,oberon,neptune,triton,pluto,charon,proximab,t1b,t1c,t1d,t1e,t1f,t1g,t1h').split(','), g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a), errs = []; p.on('pageerror', e => errs.push(e.message));
await p.click('#go'); await W(600); await E(() => { window.fwd = async s => { for (let i = 0; i < s * 25; i++) { AX.step(.04); if (i % 5 === 0) await zz(0); } }; });
const read = async () => { const b = await p.screenshot({ type: 'jpeg', quality: 88 }); return E(async s => { const i = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + s)).blob()), c = new OffscreenCanvas(320, 180), x = c.getContext('2d'); x.drawImage(i, 0, 0, 320, 180); const d = x.getImageData(0, 0, 320, 180).data, y = []; for (let k = 0; k < d.length; k += 4) y.push((d[k] * .2126 + d[k + 1] * .7152 + d[k + 2] * .0722) / 255); y.sort((a, b) => a - b); const n = y.length, at = v => +(100 * y.filter(q => q > v).length / n).toFixed(1); return { mid: +y[n >> 1].toFixed(3), bright: at(.6), blown: at(.95) }; }, b.toString('base64')); };
const table = {};
for (const k of keys) {
  if (await land(p, [k, 8, 20]) !== 'WALK') { ok(k + ': on foot', false); continue; }
  await E(() => { AX.S.god = true; AX.S.view = 1; AX.S.gun = false; AX.CO.visit('chamber'); }); await E(() => fwd(1)); await E(() => AX.CO.visit('core')); await E(() => fwd(1.5));
  await E(() => { const m = AX.S.man, u = m.pos.clone().normalize(), t = u.clone().set(.1, .2, -1); t.addScaledVector(u, -t.dot(u)).normalize(); m.h.copy(t); m.pitch = .32; AX.S.cut = true; AX.S.ui = false; AX.S.gun = false; document.body.classList.add('noui'); });
  const stand = await E(() => ({ p: AX.S.man.pos.toArray(), h: AX.S.man.h.toArray() }));
  const view = async (b, ex) => { await E(async ([b, st, k, ex]) => { AX.CO.EXPO[k] = ex; const m = AX.S.man; m.pos.fromArray(st.p); m.h.fromArray(st.h); m.v.set(0, 0, 0); m.vz = 0; m.pitch = .32; if (b) { m.h.applyAxisAngle(m.pos.clone().normalize(), 2.2); m.pitch = .75; } AX.S.cut = true; await fwd(2.4); }, [b, stand, k, ex]); await W(150); return read(); };
  let ex = await E(k => AX.CO.EXPO[k] ?? 1, k), a, b, tries = 0;
  for (;;) {
    a = await view(0, ex); b = await view(1, ex);
    const mid = Math.max(a.mid, b.mid), bright = Math.max(a.bright, b.bright), blown = Math.max(a.blown, b.blown), over = Math.max(mid / .3, bright / 24, blown / 2.6);
    if (++tries >= 7) break;
    if (over > 1) ex = +(ex * Math.max(.5, Math.min(.85, 1 / over ** 1.1))).toFixed(3);
    else if (mid < .07 && ex < 1.9) ex = +(ex * 1.3).toFixed(3); else break;
  }
  const inside = await E(k => { const i = AX.CO.info(); return !!i?.inside && i.key === k; }, k);
  await view(0, ex); await p.snap(`e_${k}_a`); await view(1, ex); await p.snap(`e_${k}_b`);
  const fine = v => v.mid <= .32 && v.bright <= 26 && v.blown <= 3 && v.mid > .03;
  ok(`${k} x${ex}`, inside && fine(a) && fine(b), { a, b, inside }); if (ex !== 1) table[k] = ex; await E(() => { AX.S.ui = true; });
}
console.log('EXPO ' + JSON.stringify(table)); ok('no errors', !errs.length, [...new Set(errs)].slice(0, 3)); await g.end();
