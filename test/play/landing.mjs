// touching down where there is hardly any gravity: the ship settles at once instead of floating off, and the wreck of a dive into the ground is not thrown back into space
import { rig, ok } from './rig.mjs'; const g = await rig(1, { query: '&noaliens' }), p = g.pg, W = ms => p.waitForTimeout(ms); await p.click('#go'); await W(900);
for (const k of ['moon', 'enceladus', 'ceres']) {
  const r = await p.evaluate(async k => {
    const S = AX.S, s = sub(k), until = async (f, ms) => { const t = performance.now(); while (performance.now() - t < ms) { await new Promise(requestAnimationFrame); if (f()) return (performance.now() - t) / 1000; } return null; }, h = () => (S.pos.length() - AX.M.groundAt(S.pos)) * 1000;
    tpl(k, s[0] + 10, s[1] + 15, 2, -.1); await zz(2200); S.pos.setLength(AX.M.groundAt(S.pos) + .08); await zz(300); AX.action('act'); const down = await until(() => S.mode === 'LANDED', 9000); let top = 0; await until(() => { top = Math.max(top, S.h); }, 2500); const rest = S.h;
    S.mode = 'FLY'; S.k = 0; const up = S.pos.clone().normalize(); S.pos.setLength(AX.M.groundAt(S.pos) + .05); S.vel.copy(up).multiplyScalar(-.24); S.loose = 1; S.imp = -.24; await zz(700); let high = 0; const again = await until(() => { if (S.mode === 'LANDED') high = Math.max(high, h()); return AX.BU.ready(); }, 24000); const end = h(); AX.BU.clear(); return { down, top, rest, high, again, end };
  }, k); ok(`${k}: lands and stays down`, r.down !== null && r.top < 2 && r.rest < .3, r); ok(`${k}: a dive ends on the ground, without the wheels`, r.again !== null && r.high < 30 && r.end < 6, [r.high, r.again, r.end]);
}
await g.end();
