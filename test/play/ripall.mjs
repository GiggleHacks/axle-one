// ripall.mjs v1.0 - the giant rocket at every world there is, giants and stars too: afloat before it, trigger held, it flies, it hits, the world blows up. Time is run by hand. node test/play/ripall.mjs [worlds]
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a), errs = []; p.on('pageerror', e => errs.push(e.message + (e.stack || '').slice(0, 300))); await p.click('#go'); await W(900);
const snaps = new Set((process.env.SNAP || 'earth,jupiter,sun').split(',')), all = await E(() => Object.values(AX.bodies).filter(b => b && ['planet', 'moon', 'star'].includes(b.type)).map(b => b.key)), L = process.argv[2] ? process.argv[2].split(',') : all, bad = [];
await E(() => { window.fwd = async s => { for (let i = 0; i < s * 25; i++) { AX.step(.04); if (i % 10 === 0) await zz(0); } }; });
for (const k of L) {
  const r = await E(async k => { const { S, M, A, AR, RIP, bodies, world } = AX, b = bodies[k], V = S.pos.constructor; AX.I.locked = true; for (const q of RIP.RIP.gone.values()) q.until = 0; await fwd(.2); A.jump(b, false, new V(.55, .3, .78).normalize().multiplyScalar(b.R * 4), new V()); S.dead = 0; await fwd(.2); if (S.mode !== 'EVA') { AX.action('eva'); await fwd(.4); }
    const m = S.man, i = AR.addWeaponToInv(13, 3, false); S.gun = true; S.view = 1; M.gun.pickSpecial(i); const d = world.rel(b, S.F, M.camW, m.pos.clone()).normalize(); if (S.F.rot) d.applyQuaternion(S.F.b.qInv); m.q.setFromUnitVectors(new V(0, 0, -1), d); await fwd(.3); return { mode: S.mode, target: RIP.RIP.target }; }, k);
  if (r.mode !== 'EVA' && k === L[0]) { await p.keyboard.press('KeyJ'); await W(1500); }
  const o = await E(async k => { const R = AX.RIP.RIP; AX.I.lmb = true; for (let i = 0; i < 12 && !R.shots.length; i++) await fwd(1); AX.I.lmb = false; return { target: R.target, shot: R.shots.at(-1)?.b.key, T: R.shots.at(-1)?.T }; }, k);
  if (snaps.has(k)) for (const [i, t] of [.3, 1.2, 2, 3, 2.5].entries()) { await E(t => fwd(t), t); await p.snap(`${k}_f${i}`); }
  const e = await E(async k => { const R = AX.RIP.RIP, b = AX.bodies[k]; for (let i = 0; i < 60 && !b.gone; i++) { await fwd(.4); if (R.shots[0] && R.shots[0].t > R.shots[0].T + .4 && !window.mid) { window.mid = 1; break; } } return !!b.gone; }, k); if (snaps.has(k)) await p.snap(`${k}_hit`);
  const f = e || await E(async k => { window.mid = 0; for (let i = 0; i < 60 && !AX.bodies[k].gone; i++) await fwd(.2); return !!AX.bodies[k].gone; }, k); if (snaps.has(k)) for (const t of [1.5, 5, 6]) { await E(t => fwd(t), t); await p.snap(`${k}_b${t}`); }
  if (o.shot !== k || !f) { bad.push([k, r, o, f]); console.log('  bad', JSON.stringify([k, r, o, f])); } await E(() => { AX.RIP.RIP.shots.forEach(q => q.t = 1e6); AX.AR.AR.inv.length = 0; });
}
ok(`every one of ${L.length} worlds blows up`, !bad.length, bad.map(b => b[0])); ok('no errors', !errs.length, [...new Set(errs)].slice(0, 4)); await g.end();
